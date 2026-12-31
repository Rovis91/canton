// Le moteur de son par lieu, en Web Audio (docs/recherche/bibliotheques.md, « Son du navigateur »). Il ne connaît ni la partie ni three : le jeu lui
// dit où sont les oreilles, dans quel endroit, et ce qui fait du bruit. Il marche aussi hors temps réel (mesures.ts).
//
//   const moteur = creerMoteur(new AudioContext())   // dans un clic : le navigateur l'exige
//   await moteur.charger()
//   moteur.ecouter({ x, y, z, lacet }, endroit)       // à chaque image
//   moteur.jouer('tir-pistolet')                      // le joueur lui-même
//   moteur.jouer('goule-attaque', { position, endroit: celuiDeLaGoule })
//   moteur.fond(true) ; moteur.avancer()              // à chaque image : souffle du vent, bois, tôle, bruits rares
//   contexte.suspend() / contexte.resume()            // pause : sans cela, le silence des bruits rares continue de compter
//
// voix ─ passe-bas (mur) ─┬─ volume ─ gauche-droite ────────────────────────────────────┐
//                         └─ part d'écho ─ empreinte de l'endroit où il naît  ─ dosage ─┼─ volume général ─ limiteur ─ sortie
// vent (boucle, deux côtés décalés) ─ passe-bas (dedans) ───────────────────────────────┘
// À la mort du joueur, tout cela passe par un filtre sourd avant le volume général, sauf ce qui est `aSoi` (`etouffer`) ;
// une explosion toute proche l'y passe un instant, sauf elle-même (`assourdir`, `plein`).
//
// Rien n'est calculé mur par mur : une empreinte par type d'écho (taille de l'espace, matière des surfaces), préparée une seule fois ;
// chaque bruit emprunte celle de l'endroit où il naît.
import {
  bruitDePas, creerFoulee, creerRares, etouffement, forceEcho, NATURES, nomEcho, placer, quiCede, reponse, typeEcho, varier,
  type Ecouteur, type Endroit, type Marcheur, type Position, type Sol, type TypeEcho,
} from './acoustique.ts'
import { BANQUE, CHOIX_DE_DEPART, SONS, type Choix, type NomSon, type Son } from './banque.ts'
import { GROUPES } from './zones.ts'

/** Secondes pour faire les deux tiers du chemin vers un nouveau réglage : passage d'un lieu à l'autre, déplacement d'une source. */
const FONDU_LIEU = 0.15
const FONDU_SOURCE = 0.04
/** Un haut-parleur perd ses aigus avec la distance : en hertz tout près, et ce qu'il en reste à soixante mètres. */
const AIGUS_DU_PAVILLON = { pres: 4000, a60m: 0.4 }
/** Mètres par seconde : les haut-parleurs les plus lointains s'entendent un peu en retard. */
const VITESSE_DU_SON = 340

export interface Lecture {
  /** D'où vient le son ; sans position, du joueur. */
  position?: Position
  /** L'endroit de la source ; sans lui, celui du joueur. */
  endroit?: Endroit
  /** Le jeu sait s'il y a une ligne droite sans mur jusqu'au joueur. */
  degage?: boolean
  /** Tourne sans fin, hors de la limite des voix : l'eau du canal. */
  boucle?: boolean
  vitesse?: number
  /** Secondes que le son doit durer, à la place de `vitesse` : un rechargement finit avec celui de l'arme. */
  duree?: number
  /** Décibels de plus. */
  plus?: number
  /** Jamais assourdi : l'explosion qui assourdit tout le reste ; son écho, lui, l'est. */
  plein?: boolean
  /** Secondes à attendre avant de jouer. */
  dans?: number
  /** La variante à jouer, au nombre de variantes près ; sans elle, au hasard. */
  prise?: number
}

export interface Voix {
  /** La source a bougé, ou n'est plus dans le même endroit. */
  placer(position: Position, endroit?: Endroit, degage?: boolean): void
  arreter(): void
}

export const DEHORS: Endroit = { lieu: 'dehors', nature: 'rue' }

const TRAVAIL = ['travail-bois', 'travail-tole'] as const
const RARES = ['rare-choc', 'rare-grincement', 'rare-animal', 'rare-orage'] as const
export type BruitRare = (typeof RARES)[number]

export function creerMoteur(contexte: BaseAudioContext, { tampons = new Map<string, AudioBuffer>(), hasard = Math.random } = {}) {
  const gain = (volume: number, ...vers: AudioNode[]) => {
    const noeud = new GainNode(contexte, { gain: volume })
    for (const cible of vers) noeud.connect(cible)
    return noeud
  }
  const vers = (reglage: AudioParam, valeur: number, fondu: number) => void reglage.setTargetAtTime(valeur, contexte.currentTime, fondu)

  const limiteur = new DynamicsCompressorNode(contexte, { threshold: -3, knee: 0, ratio: 20, attack: 0.001, release: 0.1 })
  limiteur.connect(contexte.destination)
  const sortie = gain(1, limiteur)
  /** Tout ce qui n'est pas dans la tête du joueur ; à sa mort, `clair` se ferme et `sourd` s'ouvre. */
  const clair = gain(1, sortie)
  const sourd = gain(0, sortie)
  const aigusDuMonde = new BiquadFilterNode(contexte, { type: 'lowpass', frequency: 900, Q: 0 })
  aigusDuMonde.connect(new BiquadFilterNode(contexte, { type: 'lowpass', frequency: 1100, Q: 0 })).connect(sourd)
  const monde = gain(1, clair, aigusDuMonde)
  const dosage = gain(1, monde)

  const empreintes = new Map<string, ConvolverNode>()
  /** L'empreinte d'un type d'écho, fabriquée la première fois qu'il sert. */
  function empreinte(type: TypeEcho): ConvolverNode {
    const nom = nomEcho(type)
    let reverberation = empreintes.get(nom)
    if (!reverberation) {
      const [gauche, droite] = reponse(type, contexte.sampleRate, hasard)
      const buffer = new AudioBuffer({ length: gauche.length, numberOfChannels: 2, sampleRate: contexte.sampleRate })
      buffer.copyToChannel(gauche, 0)
      buffer.copyToChannel(droite, 1)
      reverberation = new ConvolverNode(contexte, { buffer, disableNormalization: true })
      reverberation.connect(dosage)
      empreintes.set(nom, reverberation)
    }
    return reverberation
  }

  const aigusDuVent = new BiquadFilterNode(contexte, { type: 'lowpass', frequency: 4000 })
  const vent = gain(0, monde)
  aigusDuVent.connect(vent)
  /** Les haut-parleurs du quartier se taisent avec le fond. */
  const pavillons = gain(0, monde)

  let ecouteur: Ecouteur = { x: 0, y: 0, z: 0, lacet: 0 }
  let ici: Endroit = DEHORS
  let choix: Choix = { ...CHOIX_DE_DEPART }
  let ventEnCours: { source: AudioBufferSourceNode; volume: GainNode }[] = []
  let fondActif = false
  let prochainSouffle = 0
  let prochainTravail = 0
  const rares = creerRares(hasard)
  const dernieres = new Map<NomSon, number>()

  interface Active {
    nom: NomSon
    importance: number
    volume: number
    boucle: boolean
    replacer(fondu?: number): void
    couper(): void
  }
  let voix: Active[] = []

  const priseDuVent = () => (BANQUE['fond-vent'][choix['fond-vent']] ?? BANQUE['fond-vent'].a)?.[0]

  function reglerVent(fondu: number, souffle = 1) {
    const { vent: force, aigusDuVent: aigus } = NATURES[ici.nature]
    vers(vent.gain, fondActif ? 10 ** ((SONS['fond-vent'].niveau - (priseDuVent()?.sonie ?? 0)) / 20) * force * souffle : 0, fondu)
    vers(aigusDuVent.frequency, aigus, FONDU_LIEU)
  }

  function jouer(nom: NomSon, { position, endroit, degage, boucle = false, vitesse = 1, duree, plus = 0, plein = false, dans = 0, prise: voulue }: Lecture = {}): Voix | undefined {
    const variantes = BANQUE[nom][choix[nom]] ?? BANQUE[nom].a ?? []
    const rang = voulue === undefined ? varier(variantes.length, dernieres.get(nom), hasard) : voulue % variantes.length
    const prise = variantes[rang]
    const tampon = prise && tampons.get(prise.adresse)
    if (!tampon) return undefined
    if (/^(tir|goule|sprinteuse|echafaudeur|filet|boss|plomb|bidon|cocktail)-/.test(nom)) rares.danger(contexte.currentTime + dans)

    const son: Son = SONS[nom]
    const calculer = () => placer(son.niveau - prise.sonie + plus, son, ecouteur, position, position ? etouffement(ici, endroit ?? ici, degage) : 0)
    let place = calculer()
    // Ce qu'on entend : deux prises d'un même son ont des gains différents pour la même force.
    const force = () => place.volume * 10 ** (prise.sonie / 20)
    if (!boucle) {
      const comptees = voix.filter((v) => !v.boucle)
      const cede = quiCede(comptees, { importance: son.importance, volume: force() })
      if (cede === 'aucune') return undefined
      if (cede !== undefined) comptees[cede]!.couper()
    }
    dernieres.set(nom, rang)

    const source = new AudioBufferSourceNode(contexte, { buffer: tampon, loop: boucle, playbackRate: duree ? tampon.duration / duree : vitesse })
    const mur = new BiquadFilterNode(contexte, { type: 'lowpass', frequency: place.coupure, Q: 0 })
    const direct = gain(place.volume)
    const echos = new Map<string, GainNode>()
    /** L'écho est celui de l'endroit où naît le bruit, où que soit le joueur ; s'il en change, l'ancien s'efface sous le nouveau. */
    function reglerEcho(fondu: number) {
      if (!son.famille) return
      const la = endroit ?? ici
      const type = typeEcho(la)
      const force = place.echo * forceEcho(son.famille, la)
      if (!echos.has(nomEcho(type))) {
        const echo = gain(echos.size ? 0 : force, empreinte(type))
        mur.connect(echo)
        echos.set(nomEcho(type), echo)
      }
      for (const [nom, echo] of echos) vers(echo.gain, nom === nomEcho(type) ? force : 0, fondu)
    }
    const cote = new StereoPannerNode(contexte, { pan: place.cote })
    source.connect(mur).connect(direct).connect(cote).connect(son.aSoi || plein ? sortie : monde)
    reglerEcho(0)

    const active: Active = {
      nom,
      importance: son.importance,
      volume: force(),
      boucle,
      replacer(fondu = FONDU_SOURCE) {
        // Une voix coupée finit de s'éteindre : la replacer la ferait claquer.
        if (!position || !voix.includes(active)) return
        place = calculer()
        active.volume = force()
        vers(direct.gain, place.volume, fondu)
        reglerEcho(fondu)
        vers(cote.pan, place.cote, fondu)
        vers(mur.frequency, place.coupure, fondu)
      },
      couper() {
        voix = voix.filter((v) => v !== active)
        vers(direct.gain, 0, 0.01)
        for (const echo of echos.values()) vers(echo.gain, 0, 0.01)
        source.stop(contexte.currentTime + 0.06)
      },
    }
    voix.push(active)
    source.onended = () => {
      voix = voix.filter((v) => v !== active)
      cote.disconnect()
      for (const echo of echos.values()) echo.disconnect()
    }
    source.start(contexte.currentTime + dans)
    return {
      placer(nouvelle, nouvelEndroit = endroit, nouveauDegage = degage) {
        position = nouvelle
        endroit = nouvelEndroit
        degage = nouveauDegage
        active.replacer()
      },
      arreter: () => {
        if (voix.includes(active)) active.couper()
      },
    }
  }

  /** Un bruit venu de quelque part autour du joueur. */
  const autour = (metres: number): Position => {
    const angle = hasard() * 2 * Math.PI
    return { x: ecouteur.x + metres * Math.cos(angle), y: ecouteur.y, z: ecouteur.z + metres * Math.sin(angle) }
  }
  const parmi = <T>(liste: readonly T[]) => liste[Math.floor(hasard() * liste.length)]!
  /** Les bruits rares viennent du dehors : dedans, un mur les étouffe. */
  const jouerRare = (nom: BruitRare = parmi(RARES)) => jouer(nom, { position: autour(15 + 15 * hasard()), endroit: { lieu: ici.lieu, nature: 'rue' } })

  return {
    tampons,

    /** Télécharge et décode les sons, tous ou ceux du choix en cours, et prépare les échos de la carte. Rend les adresses qui ont échoué : le reste se joue. */
    async charger(lesquels: 'tous' | 'choisis' = 'choisis'): Promise<string[]> {
      for (const type of [...GROUPES, ...Object.values(NATURES).map((n) => n.echo)]) empreinte(type)
      const adresses = Object.entries(BANQUE)
        .flatMap(([nom, candidats]) => (lesquels === 'tous' ? Object.values(candidats).flat() : (candidats[choix[nom as NomSon]] ?? candidats.a ?? [])))
        .map((prise) => prise.adresse)
      const echecs: string[] = []
      await Promise.all(
        adresses.filter((adresse) => !tampons.has(adresse)).map(async (adresse) => {
          try {
            const reponseHttp = await fetch(adresse)
            if (!reponseHttp.ok) throw new Error(`${reponseHttp.status}`)
            tampons.set(adresse, await contexte.decodeAudioData(await reponseHttp.arrayBuffer()))
          } catch {
            echecs.push(adresse)
          }
        }),
      )
      return echecs
    },

    /** Change les candidats retenus ; un candidat inconnu retombe sur A. */
    choisir(nouveau: Partial<Choix>) {
      choix = { ...choix, ...nouveau }
      if (nouveau['fond-vent'] && fondActif) {
        this.fond(false)
        this.fond(true)
      }
    },

    ecouter(nouveau: Ecouteur, endroit: Endroit) {
      const change = endroit.lieu !== ici.lieu || endroit.nature !== ici.nature || endroit.zone !== ici.zone || nomEcho(typeEcho(endroit)) !== nomEcho(typeEcho(ici))
      ecouteur = nouveau
      ici = endroit
      if (change) reglerVent(FONDU_LIEU)
      for (const v of voix) v.replacer(change ? FONDU_LIEU : FONDU_SOURCE)
    },

    jouer,
    jouerRare,

    /** Un marcheur : à chaque image, les mètres parcourus et la matière sous ses pieds ; pour un ennemi, toujours sa position. */
    creerMarcheur(qui: Marcheur) {
      const foulee = creerFoulee(qui)
      return (metres: number, sol: Sol, lecture?: Lecture) => {
        if (!foulee(metres)) return
        // Dans l'eau et le sable, ses pas portent le nom de ceux du joueur : `jouer` ne la reconnaîtrait pas.
        if (qui !== 'joueur') rares.danger(contexte.currentTime)
        const { nom, vitesse, plus } = bruitDePas(qui, sol)
        jouer(nom, { ...lecture, plus: plus + (lecture?.plus ?? 0), vitesse: vitesse * (lecture?.vitesse ?? 1) * (0.95 + 0.1 * hasard()) })
      }
    },

    /** Le vent, et avec `avancer` le bois, la tôle et les bruits rares. */
    fond(actif: boolean) {
      if (actif === fondActif) return
      fondActif = actif
      vers(pavillons.gain, actif ? 1 : 0, FONDU_LIEU / 3)
      if (actif) {
        const tampon = tampons.get(priseDuVent()?.adresse ?? '')
        // La même boucle de chaque côté, décalée de moitié : le vent entoure, sans fichier stéréo.
        ventEnCours = tampon
          ? [-0.8, 0.8].map((pan, i) => {
              const source = new AudioBufferSourceNode(contexte, { buffer: tampon, loop: true })
              const volume = gain(1, aigusDuVent)
              source.connect(new StereoPannerNode(contexte, { pan })).connect(volume)
              source.start(contexte.currentTime, (i * tampon.duration) / 2)
              return { source, volume }
            })
          : []
        // Le temps passé au menu n'est pas du silence.
        rares.danger(contexte.currentTime)
        prochainTravail = contexte.currentTime + 4 + 8 * hasard()
        prochainSouffle = 0
      } else {
        for (const { source, volume } of ventEnCours) {
          vers(volume.gain, 0, 0.15)
          source.stop(contexte.currentTime + 1.5)
        }
      }
      reglerVent(0.3)
    },

    /** À chaque image de jeu, pas en pause. */
    avancer() {
      if (!fondActif) return
      const temps = contexte.currentTime
      if (temps >= prochainSouffle) {
        reglerVent(1.5, 0.6 + 0.8 * hasard())
        prochainSouffle = temps + 3 + 4 * hasard()
      }
      if (temps >= prochainTravail) {
        if (ici.nature === 'couvert') jouer(parmi(TRAVAIL), { position: autour(6 + 6 * hasard()) })
        prochainTravail = temps + 8 + 17 * hasard()
      }
      if (rares.tour(temps)) jouerRare()
    },

    /**
     * Un haut-parleur de plus, qui joue `entree`, un son à -20 LUFS qui tourne ailleurs : tous le donnent en même temps, hors de la limite des voix.
     * Rend de quoi le placer, à chaque image ; sans lecture, il se tait.
     */
    pavillon(entree: AudioNode) {
      const retard = new DelayNode(contexte, { maxDelayTime: 1 })
      const mur = new BiquadFilterNode(contexte, { type: 'lowpass', frequency: AIGUS_DU_PAVILLON.pres, Q: 0 })
      const direct = gain(0)
      const cote = new StereoPannerNode(contexte, { pan: 0 })
      entree.connect(retard).connect(mur).connect(direct).connect(cote).connect(pavillons)
      return ({ position, endroit, degage }: Lecture = {}) => {
        if (!position) return vers(direct.gain, 0, 0.3)
        const son = SONS['fond-radio']
        const place = placer(son.niveau + 20, son, ecouteur, position, etouffement(ici, endroit ?? ici, degage))
        const metres = Math.hypot(position.x - ecouteur.x, position.y - ecouteur.y, position.z - ecouteur.z)
        vers(retard.delayTime, metres / VITESSE_DU_SON, FONDU_LIEU)
        vers(mur.frequency, Math.min(place.coupure, AIGUS_DU_PAVILLON.pres * AIGUS_DU_PAVILLON.a60m ** (metres / 60)), FONDU_LIEU)
        vers(direct.gain, place.volume, FONDU_LIEU)
        vers(cote.pan, place.cote, FONDU_SOURCE)
      }
    },

    /** Un danger que le moteur ne joue pas lui-même : le silence qui amène un bruit rare repart de zéro. */
    danger: () => rares.danger(contexte.currentTime),

    /** Le monde s'étouffe, comme quand on perd connaissance, ou redevient clair. Plus faible aussi : les cris sont graves, le filtre seul ne les baisserait pas. */
    etouffer(oui: boolean) {
      for (const { gain } of [clair, sourd]) gain.cancelScheduledValues(contexte.currentTime) // mort dans le souffle : le monde ne se rouvre pas
      vers(clair.gain, oui ? 0 : 1, 0.05)
      vers(sourd.gain, oui ? 0.6 : 0, 0.05)
    },

    /** Les oreilles sonnent : le même filtre sourd, un instant, puis tout se rouvre en une seconde. `force` de 0 à 1. */
    assourdir(force: number) {
      const la = contexte.currentTime
      for (const [{ gain }, creux, apres] of [[clair, 1 - 0.95 * force, 1], [sourd, 0.6 * force, 0]] as const) {
        gain.cancelScheduledValues(la)
        gain.setTargetAtTime(creux, la, 0.02)
        gain.setTargetAtTime(apres, la + 0.25, 0.25)
      }
    },

    /** Tout se tait : le fond, et chaque bruit en cours. */
    taire() {
      for (const v of voix) v.couper()
      this.fond(false)
    },

    /** Dose tous les échos à la fois : 0 aucun, 1 ceux des tables. */
    doserEcho: (part: number) => vers(dosage.gain, part, 0.05),

    volumeGeneral: (volume: number) => vers(sortie.gain, volume, 0.05),

    /** Pour le diagnostic. */
    get etat() {
      return { temps: contexte.currentTime, contexte: contexte.state, tampons: tampons.size, voix: voix.map((v) => v.nom), endroit: ici, fond: fondActif, choix, empreintes: [...empreintes.keys()] }
    },
  }
}
export type Moteur = ReturnType<typeof creerMoteur>
