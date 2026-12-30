// Les six situations de la page d'écoute, jouées par le vrai moteur dans un quartier de poche. Ses endroits ont la forme de ceux
// de la carte (E4) : le joueur y marche, le moteur ne sait rien de plus que ce que le jeu lui dira.
import type { Ecouteur, Endroit, Marcheur, Position, Sol } from './acoustique.ts'
import type { NomSon } from './banque.ts'
import type { Moteur, Voix } from './moteur.ts'
import type { Groupe } from './zones.ts'

const HALLE: Endroit = { lieu: 'marché et mezzanine', nature: 'couvert', zone: 'marche' }
const RUE: Endroit = { lieu: 'marché et mezzanine', nature: 'rue', zone: 'street_6' }
export const LIEUX = {
  rue: { nom: 'Dans la rue', endroit: RUE },
  cour: { nom: 'Dans une cour', endroit: { lieu: 'cour au banian', nature: 'ciel ouvert', zone: 'cour' } },
  piece: { nom: 'Dans une petite pièce', endroit: { ...HALLE, echo: { taille: 'petite pièce', matiere: 'dur' } } },
  halle: { nom: 'Dans la halle', endroit: HALLE },
  pont: { nom: 'Sur un pont', endroit: { ...RUE, nature: 'pont', zone: 'Est' } },
  terrasse: { nom: 'Sur une terrasse', endroit: { lieu: 'cour au banian', nature: 'terrasse', zone: 'terrasse' } },
} satisfies Record<string, { nom: string; endroit: Endroit }>
export type Lieu = keyof typeof LIEUX
export type Arme = 'pistolet' | 'chasse' | 'assaut'
/** Ce qu'on peut faire sonner dans chaque endroit. */
export type Bruit = Arme | 'pas' | 'goule'

const OREILLES: Ecouteur = { x: 0, y: 1.6, z: 0, lacet: 0 }
/** Mètres par seconde. */
const ALLURE: Record<Marcheur, number> = { joueur: 6, goule: 1.5, sprinteuse: 8, echafaudeur: 6.5, boss: 2.5, chien: 9 }
const SOLS: Sol[] = ['pierre', 'bois', 'eau', 'sable']
const TIC = 0.05
/** D'où part la goule, et à combien elle frappe, en mètres. */
const DEPART = 28
const PORTEE_DU_COUP = 1.5

/** « 14 m, à ta gauche » : le joueur regarde vers le nord. */
export function direction({ x, z }: Pick<Position, 'x' | 'z'>): string {
  const cote = Math.abs(x) > Math.abs(z) ? (x < 0 ? 'à ta gauche' : 'à ta droite') : z < 0 ? 'devant toi' : 'derrière toi'
  return `${Math.round(Math.hypot(x, z))} m, ${cote}`
}

export interface Essai {
  candidat: string
  /** Ce qui s'affiche pendant l'écoute. */
  titre: string
  /** Le candidat à remettre dans les situations quand l'écoute s'arrête ; il a pu changer entre-temps. */
  retenu(): string
}

/**
 * Lancer une situation arrête la précédente. `dire` écrit en direct ce qui se passe ; `approche` dit si une goule vient, donc si
 * « Je l'entends » a un sens.
 */
export function creerSituations(moteur: Moteur, dire: (texte: string) => void, approche: (vient: boolean) => void = () => {}) {
  let arret = new AbortController()
  /** La situation « Le fond du monde » est en cours : on y change de lieu sans tout relancer. */
  let auFond = false
  /** Le candidat qu'on écoute. Le son retenu revient à l'arrêt, toujours avant qu'un autre bruit parte : sinon B et C rejoueraient A. */
  let essai: { nom: NomSon; retenu(): string } | undefined
  let goule: Position | undefined

  const attendre = (secondes: number, signal: AbortSignal) =>
    new Promise<void>((ok, non) => {
      const minuterie = setTimeout(ok, secondes * 1000)
      signal.addEventListener('abort', () => (clearTimeout(minuterie), non(signal.reason)), { once: true })
    })

  function arreter() {
    arret.abort()
    goule = undefined
    auFond = false
    moteur.taire()
    if (essai) moteur.choisir({ [essai.nom]: essai.retenu() })
    essai = undefined
    approche(false)
    dire('')
  }

  async function lancer(suite: (signal: AbortSignal) => Promise<void>) {
    arreter()
    const { signal } = (arret = new AbortController())
    try {
      await suite(signal)
      if (!signal.aborted) arreter()
    } catch (erreur) {
      if (!signal.aborted) throw erreur
    }
  }

  const { jouer } = moteur
  /** Le joueur est là, et le lieu a le temps de s'installer. */
  async function aller(lieu: Lieu | Endroit, signal: AbortSignal) {
    moteur.ecouter(OREILLES, typeof lieu === 'string' ? LIEUX[lieu].endroit : lieu)
    await attendre(0.6, signal)
  }
  async function tirer(arme: Arme, signal: AbortSignal, d_ou?: { position: Position; endroit: Endroit }) {
    // Le fusil d'assaut par trois, à la cadence d'une rafale.
    for (let i = 0; i < (arme === 'assaut' ? 3 : 1); i++) {
      jouer(`tir-${arme}`, d_ou)
      await attendre(0.11, signal)
    }
  }
  let coule: Voix | undefined
  const eau = () => void (coule = jouer('fond-eau', { position: { x: -8, y: 0, z: 0 }, endroit: RUE, boucle: true }))

  return {
    arreter,

    /** Un son vient d'être coché : il sert aussitôt, ou à la fin de l'écoute si c'est lui qu'on écoute. */
    retenir(nom: NomSon, candidat: string) {
      if (essai?.nom === nom) return
      moteur.choisir({ [nom]: candidat })
      // L'eau tourne en boucle : elle repart avec le nouveau son. Le vent, le moteur s'en charge.
      if (nom === 'fond-eau' && auFond) {
        coule?.arreter()
        eau()
      }
    },

    /** Le même bruit dans chaque zone ; seul l'écho compte ici, donc la nature importe peu. */
    partout: (quoi: Bruit, groupes: Groupe[]) =>
      lancer(async (signal) => {
        for (const { nom, taille, matiere, zones } of groupes) {
          dire(`${nom} : ${taille}, ${matiere}`)
          const endroit: Endroit = { lieu: nom, nature: 'rue', zone: zones[0]! }
          await aller(endroit, signal)
          if (quoi === 'pas')
            for (let i = 0; i < 4; i++) {
              jouer('pas-pierre')
              await attendre(0.5, signal)
            }
          else if (quoi === 'goule') jouer('goule-alerte', { position: { x: 3, y: 1.6, z: -3 }, endroit })
          else await tirer(quoi, signal)
          await attendre(quoi === 'goule' ? 4 : quoi === 'pas' ? 0.8 : 2, signal)
        }
      }),

    /** Toujours à 12 m devant ; seul le mur change. */
    mur: (quoi: Arme | 'goule-alerte', murs: boolean[]) =>
      lancer(async (signal) => {
        for (const mur of murs) {
          dire(mur ? 'Tu es dans la rue, le bruit est dans la halle, derrière le mur' : 'Tu es dans la rue, le bruit aussi')
          await aller('rue', signal)
          const d_ou = { position: { x: 0, y: 1.6, z: -12 }, endroit: mur ? HALLE : RUE }
          if (quoi === 'goule-alerte') jouer(quoi, d_ou)
          else await tirer(quoi, signal, d_ou)
          await attendre(3.4, signal)
        }
      }),

    pas: (qui: Marcheur) =>
      lancer(async (signal) => {
        await aller('rue', signal)
        const marcher = moteur.creerMarcheur(qui)
        const metres = { joueur: 18, goule: 6, sprinteuse: 20, echafaudeur: 16, boss: 10, chien: 22 }[qui]
        for (const sol of SOLS) {
          dire(`${{ joueur: 'Tu marches', goule: 'Une goule marche, à 4 m de toi,', sprinteuse: 'Une sprinteuse court, à 4 m de toi,', echafaudeur: 'Un échafaudeur court, à 4 m de toi,', boss: 'Le boss marche, à 4 m de toi,', chien: 'Un chien court, à 4 m de toi,' }[qui]} sur ${{ pierre: 'la pierre', bois: 'le bois', eau: 'l’eau', sable: 'le sable' }[sol]}`)
          for (let m = 0; m < metres; m += ALLURE[qui] * TIC) {
            marcher(ALLURE[qui] * TIC, sol, qui === 'joueur' ? undefined : { position: { x: -3 + (6 * m) / metres, y: 0, z: -3 } })
            await attendre(TIC, signal)
          }
        }
      }),

    /** Elle part de la halle, derrière le mur, entre dans la rue à mi-chemin et vient frapper. */
    goule: () =>
      lancer(async (signal) => {
        approche(true)
        await aller('rue', signal)
        moteur.fond(true)
        dire('Elle est quelque part. Appuie sur « Je l’entends » dès que tu l’entends.')
        const angle = Math.random() * 2 * Math.PI
        const marcher = moteur.creerMarcheur('goule')
        let respire: Voix | undefined
        let prochain = 0
        for (let d = DEPART; d > PORTEE_DU_COUP; d -= ALLURE.goule * TIC) {
          goule = { x: d * Math.cos(angle), y: 1.5, z: d * Math.sin(angle) }
          const ici = { position: goule, endroit: d > DEPART / 2 ? HALLE : RUE }
          respire?.placer(goule, ici.endroit)
          if ((prochain -= TIC) <= 0) {
            respire = jouer('goule-repos', ici)
            prochain = 4 + 3 * Math.random()
          }
          marcher(ALLURE.goule * TIC, 'pierre', ici)
          await attendre(TIC, signal)
        }
        respire?.arreter()
        jouer('goule-attaque', { position: goule!, endroit: RUE })
        await attendre(0.9, signal)
        jouer('joueur-touche')
        goule = undefined
        approche(false)
        await attendre(1.2, signal)
      }),
    /** Où elle était quand il l'a entendue ; arrête la situation. */
    entendue(): string | undefined {
      const la = goule
      if (!la) return undefined
      arreter()
      return direction(la)
    },

    /** Le fond, sans fin, jusqu'à « Tout arrêter ». */
    fond: (lieu: Lieu) => {
      if (!auFond) {
        arreter()
        auFond = true
        arret = new AbortController()
        eau()
      }
      moteur.ecouter(OREILLES, LIEUX[lieu].endroit)
      moteur.fond(true)
      dire(`Le fond, ${LIEUX[lieu].nom.toLowerCase()}. Il continue jusqu’à « Tout arrêter ».`)
    },

    vague: (moment: 'debut' | 'fin') =>
      lancer(async (signal) => {
        await aller('rue', signal)
        moteur.fond(true)
        dire(moment === 'debut' ? 'Une vague commence' : 'La vague est finie')
        await attendre(1.5, signal)
        jouer(`vague-${moment}`)
        await attendre(10, signal)
      }),

    /** Un candidat seul, dans la rue ; un pas s'entend par quatre. */
    essayer: (nom: NomSon, { candidat, titre, retenu }: Essai) =>
      lancer(async (signal) => {
        moteur.choisir({ [nom]: candidat })
        essai = { nom, retenu }
        dire(titre)
        await aller('rue', signal)
        if (nom === 'fond-vent') moteur.fond(true)
        else if (nom === 'fond-eau') eau()
        else if (nom === 'fond-radio') coule = jouer(nom, { boucle: true })
        else
          for (let i = 0; i < (nom.includes('pas-') || nom === 'echafaudeur-gratte' || nom === 'boss-pas' ? 4 : 1); i++) {
            jouer(nom)
            await attendre(nom.startsWith('goule-pas') || nom === 'boss-pas' ? 0.95 : nom.startsWith('sprinteuse-pas') || nom === 'echafaudeur-gratte' ? 0.28 : 0.5, signal)
          }
        // Le tonnerre dure treize secondes.
        await attendre(nom === 'rare-orage' ? 13 : nom.startsWith('fond-') ? 8 : 5, signal)
      }),
  }
}
