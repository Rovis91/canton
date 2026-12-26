// Le son du jeu : une seule fonction, `creerSonDuJeu`, que `src/jeu/` appelle en quatre endroits. Elle lit l'état de la partie à
// chaque pas et en tire tout ce qu'on entend ; la partie n'en sait rien.
//
//   const son = creerSonDuJeu()
//   son.demarrer()                         dans le clic qui lance la partie : le navigateur n'autorise le son qu'après un geste
//   son.pas(partie.etat, decor, vue.lacet) après chaque `partie.avancer`
//   son.image(enJeu)                       à chaque image, en jeu ou pas : c'est elle qui met le son en pause
//   son.volume(0.8)                        quand le joueur bouge le réglage, de 0 à 1 ; avant `demarrer` aussi
import tirDuJeu from '../jeu/tir.wav'
import type { NomArme } from '../partie/arme.ts'
import { distanceAuRayon, endroit, type Decor, type Pave } from '../partie/decor.ts'
import type { EtatEnnemi } from '../partie/ennemis.ts'
import { PAS } from '../partie/pas.ts'
import type { Etat } from '../partie/partie.ts'
import { bruitDePas, type Endroit, type Position, type Sol } from './acoustique.ts'
import { BANQUE, type Choix, type NomSon } from './banque.ts'
import { creerMoteur, DEHORS, type Lecture, type Moteur, type Voix } from './moteur.ts'

// Le porteur refuse que l'on remplace le tir du pistolet (2026-12-25) : le fichier d'origine passe par le moteur, avec sa sonie mesurée.
BANQUE['tir-pistolet'].jeu = [{ adresse: tirDuJeu, sonie: -23.1 }]
/** Ce que le jeu joue tant que le porteur n'a pas répondu ; « a » pour tout le reste. */
export const CHOIX_DU_JEU: Partial<Choix> = { 'tir-pistolet': 'jeu', 'recharge-chasse': 'a' }

// Le fusil d'assaut a celui du pistolet, faute de mieux.
const RECHARGES: Record<NomArme, NomSon> = { pistolet: 'recharge-pistolet', chasse: 'recharge-chasse', assaut: 'recharge-pistolet' }
/** La voix de chaque type d'ennemi, par rapport à la goule. */
const TIMBRES: Record<string, { vitesse: number; plus: number }> = { goule: { vitesse: 1, plus: 0 }, brute: { vitesse: 0.75, plus: 3 }, sprinteuse: { vitesse: 1.2, plus: 0 } }
const YEUX = 1.6
/** Au-delà, en un pas, on n'a pas marché : on a été replacé. */
const SAUT = 1
/** Mètres au-delà desquels le souffle et les pas d'un ennemi passent sous le vent : ils prendraient pour rien une des douze voix. */
const [SOUFFLE_AU_PLUS, PAS_AU_PLUS] = [40, 30]
/** Secondes entre la mort et le bruit du corps, tant que la chute calculée ne donne pas son premier contact. */
const CHUTE = 0.5

const matiere = (la: Endroit & { niveau?: number }): Sol => (la.nature === 'pont' || (la.niveau ?? 0) > 1 ? 'bois' : 'pierre')

/** Suit une partie, puis la suivante : il suffit de lui donner l'état de chaque pas. */
export function creerSuivi(moteur: Moteur, hasard = Math.random) {
  interface Suivi {
    avant: EtatEnnemi
    marcher: ReturnType<Moteur['creerMarcheur']>
    voix?: Voix | undefined
    /** Le pas de la partie où il souffle de nouveau. */
    souffle: number
  }
  let partie: Etat | undefined
  let ennemis = new Map<number, Suivi>()
  let mesPas = moteur.creerMarcheur('joueur')
  let joueur = { x: 0, z: 0, auSol: true }
  let recharge: { reste: number; voix?: Voix | undefined } = { reste: 0 }
  const meches = new Map<string, Voix | undefined>()
  let eau: Voix | undefined
  let ici: Endroit = DEHORS
  let murs: Pave[] = []
  let eaux: Pave[] = []

  function recommencer(etat: Etat, decor: Decor) {
    moteur.taire()
    partie = etat
    ennemis = new Map()
    mesPas = moteur.creerMarcheur('joueur')
    joueur = etat.joueur
    recharge = { reste: 0 }
    eau = undefined
    murs = decor.paves.filter((p) => ['mur', 'dalle', 'travee'].includes(p.type) && !p.pente && !p.penteNord)
    eaux = (decor.dessin ?? decor.paves).filter((p) => p.type === 'eau')
    moteur.fond(true)
  }

  return {
    pas(etat: Etat, decor: Decor, lacet: number) {
      if (etat !== partie) recommencer(etat, decor)
      const { x, z, pieds, auSol } = etat.joueur
      const oreilles: Position = { x, y: pieds + YEUX, z }
      ici = endroit(decor, x, pieds, z) ?? ici
      moteur.ecouter({ ...oreilles, lacet }, ici)

      /** D'où vient un bruit, un mètre au-dessus de ces pieds : sa place, son endroit, et si un mur coupe la ligne jusqu'au joueur. */
      const depuis = (sx: number, sp: number, sz: number) => {
        const position = { x: sx, y: sp + 1, z: sz }
        const ligne = [position.x - oreilles.x, position.y - oreilles.y, position.z - oreilles.z]
        const degage = !murs.some((mur) => (distanceAuRayon([oreilles.x, oreilles.y, oreilles.z], ligne, mur) ?? 1) < 1)
        return { position, endroit: endroit(decor, sx, sp, sz) ?? ici, degage } satisfies Lecture
      }
      const surEmplacement = (nom: string) => {
        const { centre, taille } = decor.emplacements![nom]!
        return depuis(centre[0], centre[1] - taille[1] / 2, centre[2])
      }

      // Le joueur : ses pas, et ses pieds qui retombent.
      const metres = Math.hypot(x - joueur.x, z - joueur.z)
      const sol = matiere(ici)
      mesPas(auSol && metres < SAUT ? metres : 0, sol)
      if (auSol && !joueur.auSol && etat.pas > 1) moteur.jouer(bruitDePas('joueur', sol).nom, { plus: 4, vitesse: 0.9 })
      joueur = etat.joueur

      // Le rechargement dure ce que la partie dit (« Mains sûres »), et se tait si l'arme change de main.
      const reste = etat.arme.recharge
      if (reste > recharge.reste) {
        const { nom } = etat.arme.portees[etat.arme.enMain]!
        recharge.voix?.arreter()
        recharge.voix = moteur.jouer(RECHARGES[nom], { duree: reste * PAS })
      } else if (reste === 0 && recharge.reste > 1) recharge.voix?.arreter()
      recharge.reste = reste

      for (const e of etat.evenements) {
        // Le palan : le panier remonte avec la commande quand la vague commence, et la rapporte quand elle finit.
        const panier = decor.pointsDAchat?.panier
        const auPanier = panier && depuis((panier.x[0] + panier.x[1]) / 2, panier.niveau, (panier.z[0] + panier.z[1]) / 2)
        if (auPanier && e.type === 'vague') moteur.jouer('panier-monte', { ...auPanier, dans: 1.5 })
        if (auPanier && e.type === 'prime') moteur.jouer('panier-descend', { ...auPanier, dans: 1.5 })
        if (e.type === 'tir') moteur.jouer(`tir-${etat.arme.portees[etat.arme.enMain]!.nom}`)
        else if (e.type === 'coup') moteur.jouer('joueur-touche')
        else if (e.type === 'vague') moteur.jouer('vague-debut')
        else if (e.type === 'prime') moteur.jouer('vague-fin')
        else if (e.type === 'frappe') moteur.jouer('barricade-coup', surEmplacement(e.emplacement))
        else if (e.type === 'chute') moteur.jouer('barricade-casse', surEmplacement(e.emplacement))
        // Une planche qu'on met en place : le même bois, moins fort.
        else if (e.type === 'pose' || e.type === 'reparation') moteur.jouer('barricade-coup', { ...surEmplacement(e.emplacement), plus: -6, vitesse: 1.2 })
        else if (e.type === 'allumage') {
          const bidon = etat.bidons.find((b) => b.nom === e.bidon)!
          meches.set(e.bidon, moteur.jouer('bidon-meche', depuis(bidon.x, bidon.pieds, bidon.z)))
        } else if (e.type === 'explosion') {
          meches.get(e.bidon)?.arreter()
          moteur.jouer('bidon-explosion', depuis(e.point[0], e.point[1], e.point[2]))
        }
        // La commande : un trait de crayon par article écrit ou rayé.
        else if (e.type === 'rature' || (e.type === 'achat' && e.point === 'panier')) moteur.jouer('papier-crayon')
        else if (e.type === 'mort') {
          ennemis.get(e.ennemi)?.voix?.arreter()
          const timbre = TIMBRES[e.sorte] ?? TIMBRES.goule!
          const la = depuis(e.point[0], e.point[1], e.point[2])
          moteur.jouer('goule-mort', { ...la, ...timbre })
          moteur.jouer('chute-corps', { ...la, ...timbre, dans: CHUTE })
        }
      }

      const vus = new Map<number, Suivi>()
      for (const ennemi of etat.ennemis) {
        const nouveau = !ennemis.has(ennemi.id)
        const suivi = ennemis.get(ennemi.id) ?? { avant: ennemi, marcher: moteur.creerMarcheur('goule'), souffle: 0 }
        vus.set(ennemi.id, suivi)
        const timbre = TIMBRES[ennemi.type] ?? TIMBRES.goule!
        const la = depuis(ennemi.x, ennemi.pieds, ennemi.z)
        const lecture = { ...la, ...timbre }
        const loin = Math.hypot(ennemi.x - x, ennemi.z - z)
        /** Une bouche : un cri fait taire le souffle. */
        const crier = (nom: 'goule-alerte' | 'goule-attaque' | 'goule-repos') => {
          suivi.voix?.arreter()
          suivi.voix = moteur.jouer(nom, lecture)
          suivi.souffle = etat.pas + (4 + 3 * hasard()) / PAS
        }
        suivi.voix?.placer(la.position, la.endroit, la.degage)
        // Le signal d'un coup passe avant tout : c'est le bruit qui prévient.
        if (ennemi.signal && (nouveau || !suivi.avant.signal)) crier('goule-attaque')
        else if (nouveau) crier('goule-alerte')
        else if (etat.pas >= suivi.souffle && !ennemi.signal && loin < SOUFFLE_AU_PLUS) crier('goule-repos')
        if (ennemi.vie < suivi.avant.vie) moteur.jouer('goule-touchee', lecture)
        const fait = Math.hypot(ennemi.x - suivi.avant.x, ennemi.z - suivi.avant.z)
        if (fait > 0 && fait < SAUT && loin < PAS_AU_PLUS) suivi.marcher(fait, matiere(la.endroit), lecture)
        suivi.avant = ennemi
      }
      ennemis = vus

      // L'eau : une seule voix, au bord le plus proche.
      if (eaux.length) {
        const bords = eaux.map(({ centre, taille }) => {
          const [bx, bz] = ([0, 2] as const).map((axe) => Math.min(Math.max(axe ? z : x, centre[axe] - taille[axe] / 2), centre[axe] + taille[axe] / 2)) as [number, number]
          return { x: bx, y: centre[1] + taille[1] / 2, z: bz }
        })
        const bord = bords.reduce((a, b) => (Math.hypot(a.x - x, a.z - z) <= Math.hypot(b.x - x, b.z - z) ? a : b))
        const dehors: Endroit = { lieu: ici.lieu, nature: 'rue' }
        if (eau) eau.placer(bord, dehors)
        else eau = moteur.jouer('fond-eau', { position: bord, endroit: dehors, boucle: true })
      }
    },
  }
}

export function creerSonDuJeu() {
  let contexte: AudioContext | undefined
  let moteur: Moteur | undefined
  let suivi: ReturnType<typeof creerSuivi> | undefined
  let echecs: string[] = []
  let volume = 1
  let joue = true
  /** L'instant où tout se tait après la mort du joueur : le dernier coup s'entend jusqu'au bout. */
  let silence = Infinity

  return {
    /** Le jeu marche sans attendre : le son arrive quand il est chargé, et un échec ne l'arrête pas. */
    async demarrer() {
      if (contexte) return
      contexte = new AudioContext()
      void contexte.resume()
      moteur = creerMoteur(contexte)
      moteur.choisir(CHOIX_DU_JEU)
      moteur.volumeGeneral(volume)
      echecs = await moteur.charger()
      suivi = creerSuivi(moteur)
    },
    pas(etat: Etat, decor: Decor, lacet: number) {
      suivi?.pas(etat, decor, lacet)
      silence = etat.finie && contexte ? contexte.currentTime + 2 : Infinity
    },
    image(enJeu: boolean) {
      if (!contexte || !moteur) return
      if (enJeu) moteur.avancer()
      if (contexte.currentTime > silence) {
        moteur.taire()
        silence = Infinity
      }
      // Suspendre le contexte arrête aussi le silence qui amène un bruit rare. Pas après la mort : le dernier cri finit.
      const veut = enJeu || silence < Infinity
      if (veut === joue) return
      joue = veut
      void (veut ? contexte.resume() : contexte.suspend())
    },
    volume(part: number) {
      volume = Math.min(1, Math.max(0, part))
      moteur?.volumeGeneral(volume)
    },
    /** Pour le diagnostic. */
    get etat() {
      return { ...moteur?.etat, contexte: contexte?.state ?? 'absent', echecs, volume }
    },
  }
}
