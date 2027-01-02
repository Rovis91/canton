// Ce qu'on entend d'une partie : `creerSuivi` lit son état à chaque image et en tire tous les bruits ; la partie n'en sait rien.
// Le jeu passe par `brancher.ts`.
import { FRAPPES } from '../partie/ouvertures.ts'
import { CHUTE as MORT } from '../jeu/mort.ts'
import type { NomArme } from '../partie/arme.ts'
import { distanceAuRayon, distanceAuVolume, endroit, type Decor, type Pave, type Volume } from '../partie/decor.ts'
import type { EtatEnnemi, TypeEnnemi } from '../partie/ennemis.ts'
import { PAS } from '../partie/pas.ts'
import type { CoupDuCrabe } from '../partie/lagune.ts'
import type { Etat, Evenement } from '../partie/partie.ts'
import { EVEIL } from '../partie/revenants.ts'
import { bruitDePas, foulee, PAS as FOULEES, type Endroit, type Position, type Sol } from './acoustique.ts'
import { type Choix, type NomSon } from './banque.ts'
import { DEHORS, type Lecture, type Moteur, type Voix } from './moteur.ts'

/** Ce que le jeu joue tant que le porteur n'a pas répondu ; « a » pour tout le reste. */
export const CHOIX_DU_JEU: Partial<Choix> = { 'recharge-chasse': 'a' }

const RECHARGES: Record<NomArme, NomSon> = { pistolet: 'recharge-pistolet', paire: 'recharge-pistolet', chasse: 'recharge-chasse', assaut: 'recharge-assaut', sulfateuse: 'recharge-chasse', precision: 'recharge-assaut' }
/** Le tir de chaque arme. La sulfateuse a ceux des autres, plus graves : le coup du fusil d'assaut, et au rechargement les pièces du fusil de chasse, ralenties. */
const TIRS: Record<NomArme, [NomSon, Lecture?]> = { pistolet: ['tir-pistolet'], paire: ['tir-pistolet'], chasse: ['tir-chasse'], assaut: ['tir-assaut'], sulfateuse: ['tir-assaut', { vitesse: 0.75, plus: 2 }], precision: ['tir-chasse', { vitesse: 1.25, plus: 2 }] }
/** Coups de sulfateuse qui sonnent à la fois : au-delà, une rafale prendrait la voix des goules (douze voix au plus). */
const RAFALE = 6
/** La voix de chaque type d'ennemi, par rapport à la goule. La sprinteuse et l'échafaudeur ont leur souffle, leurs cris et leurs pas ; le reste est celui d'une goule, plus aigu. Le pêcheur a la voix d'une goule, un peu plus grave : c'est son filet qui parle. La goule aquatique, le porteur de palanquin ou de dragon et le dragon lui-même ont celle d'une goule, telle quelle. */
const TIMBRES: Record<TypeEnnemi, { vitesse: number; plus: number }> = { goule: { vitesse: 1, plus: 0 }, brute: { vitesse: 0.75, plus: 3 }, sprinteuse: { vitesse: 1.2, plus: 0 }, echafaudeur: { vitesse: 1.35, plus: 0 }, pecheur: { vitesse: 0.9, plus: 0 }, boss: { vitesse: 0.6, plus: 7 }, chien: { vitesse: 1.6, plus: 0 }, aquatique: { vitesse: 1, plus: 0 }, moine: { vitesse: 0.8, plus: 0 }, porteur: { vitesse: 1, plus: 0 }, dragon: { vitesse: 1, plus: 0 } }
/** Secondes entre deux souffles, au moins et au plus. La sprinteuse halète presque sans arrêt : elle est sur toi en trois secondes. L'échafaudeur cliquette. Le chien ne s'arrête jamais : on l'entend venir. */
const REPIT = { goule: [4, 7], sprinteuse: [2.6, 3.2], echafaudeur: [2.5, 4.5], chien: [1.5, 1.7] } as const
// shortcut: des voix de la banque accélérées, sans un fichier de plus ; un vrai montage d'aboi si le porteur ne reconnaît pas un chien.
/** Le chien : il halète, il aboie quand il te voit, il gronde avant de mordre. */
export const DU_CHIEN = { repos: { nom: 'sprinteuse-repos', vitesse: 1.7, plus: 3 }, alerte: { nom: 'goule-attaque', vitesse: 2.1, plus: 0 }, attaque: { nom: 'goule-attaque', vitesse: 1.45, plus: 0 } } as const
/** Ce qu'on pose et qui n'a pas le bruit du bois d'une barricade ou d'un cassable. */
const SIENS: Partial<Record<string, Record<'frappe' | 'chute' | 'pose', NomSon>>> = {
  tourelle: { frappe: 'tourelle-coup', chute: 'tourelle-chute', pose: 'tourelle-reprise' },
}
/** Le claquoir d'une tourelle : secondes entre deux coups, l'ennemi le plus proche à ces mètres ou moins, et à ces mètres ou plus. Entre les deux, en proportion. */
const CLAQUOIR = { presse: { secondes: 0.2, metres: 2 }, lent: { secondes: 2.5, metres: 20 } }
const TEL_QUEL = { vitesse: 1, plus: 0 }
/** Ce que gagne le grattement de l'échafaudeur au mur (dB) : là-haut, on l'entend avant de le voir. */
const AU_MUR = 4
const YEUX = 1.6
/** À moins de tant de fois son rayon, une explosion assourdit un instant. */
const ASSOURDIT = 1.3
/** Au-delà, en un pas, on n'a pas marché : on a été replacé. */
const SAUT = 1
/** Pas sans toucher le sol à partir desquels la réception s'entend. */
const EN_LAIR = 10
/** Mètres au-delà desquels le souffle et les pas d'un ennemi, et le claquoir d'une tourelle, passent sous le vent : ils prendraient pour rien une des douze voix. */
const [SOUFFLE_AU_PLUS, PAS_AU_PLUS, CLAQUOIR_AU_PLUS] = [40, 30, 20]
/** De même pour les tirs d'une tourelle derrière un mur ; à découvert, ils portent partout. */
const TIR_ETOUFFE_AU_PLUS = 60
/** Secondes entre la mort et le bruit du corps, tant que la chute calculée ne donne pas son premier contact. */
const CHUTE = 0.5
/** Secondes d'un cliquetis de la chaîne du boss au suivant : la longueur du son. */
const CLIQUETIS = 2
/** Secondes entre la fin d'une vague et le panier posé : l'attente, puis la chaîne. */
const DESCENTE = 3.5
/** Secondes entre le dernier ennemi et le gong de la victoire : son râle finit, le vent reste seul, et le gong ouvre l'écran de fin (S19). */
const SILENCE = 3

/** Tout le village flottant est de planches ; tombé dedans, on patauge. */
const matiere = (la: Endroit & { niveau?: number }, village = false): Sol => (village || la.nature === 'pont' || (la.niveau ?? 0) > 1 ? 'bois' : 'pierre')

/** Un haut-parleur du quartier : le bout de son pavillon, et de quoi le placer dans le moteur. */
export interface Pavillon {
  point: readonly [x: number, y: number, z: number]
  placer: ReturnType<Moteur['pavillon']>
}

/**
 * Les bruits du village flottant (#121), tirés de la banque : l'eau est celle de la grenade qui y tombe, le crabe a la voix d'une goule très ralentie et le bruit de tout ce qui
 * casse. `dans`, `vitesse` et `plus` : quand, à quelle allure, et de combien plus fort (dB).
 */
// shortcut: pas un fichier de plus ; de vrais enregistrements d'eau et de carapace si le porteur ne les reconnaît pas.
type Bruit = readonly [NomSon, { vitesse?: number; plus?: number; dans?: number }]
const EAU_QUI_SAUTE: Bruit[] = [['grenade-plouf', { vitesse: 0.75, plus: 4 }]]
const GERBE: Bruit[] = [['grenade-plouf', { vitesse: 0.4, plus: 14 }], ['grenade-plouf', { vitesse: 0.55, plus: 10, dans: 0.25 }]]
const DU_CRABE: Partial<Record<Extract<Evenement, { type: 'crabe' }>['etape'], Bruit[]>> = {
  bulles: [['pas-eau', { vitesse: 0.5, plus: 22 }], ['pas-eau', { vitesse: 0.6, plus: 20, dans: 0.4 }], ['bidon-explosion', { vitesse: 0.3, plus: -4 }]],
  sort: [...GERBE, ['goule-attaque', { vitesse: 0.38, plus: 12, dans: 0.3 }], ['barricade-casse', { vitesse: 0.55, plus: 6 }]],
  plonge: GERBE,
  // Ses pinces grincent, puis claquent : c'est ce qui prévient.
  signal: [['rare-grincement', { vitesse: 1.5, plus: 14 }], ['plomb-coup', { vitesse: 0.5, plus: 8, dans: 0.35 }]],
  carapace: [['plomb-coup', { vitesse: 1.35 }]],
  touche: [['goule-touchee', { vitesse: 0.6, plus: 6 }]],
  ficelle: [['filet-lance', { vitesse: 1.6, plus: 8 }], ['goule-alerte', { vitesse: 0.42, plus: 12, dans: 0.15 }]],
  travee: [['barricade-casse', { vitesse: 0.6, plus: 10 }], ['barricade-casse', { vitesse: 0.75, plus: 8, dans: 0.3 }], ...GERBE],
  mort: [['goule-mort', { vitesse: 0.35, plus: 16 }], ['barricade-casse', { vitesse: 0.5, plus: 8, dans: 0.8 }], ['grenade-plouf', { vitesse: 0.35, plus: 16, dans: 1.4 }]],
}
const COUP_DU_CRABE: Record<CoupDuCrabe, Bruit[]> = {
  pince: [['barricade-casse', { vitesse: 0.8, plus: 6 }], ['plomb-tombe', { vitesse: 0.7, plus: 4 }]],
  balayage: [['geste', { vitesse: 0.5, plus: 20 }], ['barricade-coup', { vitesse: 0.6, plus: 8, dans: 0.1 }]],
  masse: [['bidon-explosion', { vitesse: 0.6, plus: -4 }], ['barricade-casse', { vitesse: 0.6, plus: 6 }]],
  jet: [['filet-lance', { vitesse: 0.7, plus: 6 }]],
  travee: [],
}
// La cloche s'entend de partout, à pleine force : au large, elle n'arrivait pas (porteur, 2026-12-31) ; à quai, elle sonne encore deux coups.
const CLOCHE_DU_BATEAU = [0, 0.75, 1.5, 2.6, 3.35, 4.1]
const DU_BATEAU = { cloche: [], amarre: [['vague-debut', { vitesse: 2.1 }], ['vague-debut', { vitesse: 2.1, dans: 0.75 }], ['barricade-coup', { vitesse: 0.6, plus: 4 }], ['panier-descend', { dans: 0.3 }]], part: [['panier-monte', {}]] } satisfies Record<string, Bruit[]>

/** Les bruits du temple (#123), de la même banque. */
type EtapesDe<T extends Evenement['type']> = Record<Extract<Evenement, { type: T; etape: string }>['etape'], Bruit[]>
const D_UN_SURVIVANT: EtapesDe<'survivant'> = {
  pris: [['joueur-touche', { vitesse: 1.2, plus: 14 }], ['joueur-touche', { vitesse: 1.32, plus: 12, dans: 0.7 }], ['joueur-touche', { vitesse: 1.15, plus: 12, dans: 1.8 }]],
  libre: [['joueur-touche', { vitesse: 0.95, plus: 4 }]],
  perdu: [['joueur-mort', { vitesse: 1.15, plus: 8 }]],
  part: [['pas-bois', { plus: 10 }]],
  sauve: [['barricade-coup', { vitesse: 0.8, plus: -2 }]],
}
const D_UN_GARDE: EtapesDe<'garde'> = { tombe: [['joueur-mort', { vitesse: 1, plus: 8 }], ['chute-corps', { plus: 6, dans: 0.4 }]] }
const D_UNE_PORTE: EtapesDe<'porte'> = {
  close: [['barricade-coup', { vitesse: 0.6, plus: 0, dans: 0.3 }]],
  ouverte: [['rare-grincement', { vitesse: 1.35, plus: 2 }]],
  cedee: [['barricade-casse', { vitesse: 0.6, plus: 12 }], ['barricade-casse', { vitesse: 0.8, plus: 8, dans: 0.2 }]],
}
const DU_PALANQUIN: EtapesDe<'palanquin'> = { vient: [['rare-grincement', { vitesse: 0.7, plus: 14 }], ['goule-alerte', { vitesse: 0.7, plus: 8, dans: 0.3 }]], tombe: [['barricade-casse', { vitesse: 0.55, plus: 10 }], ['plomb-tombe', { vitesse: 0.6, plus: 8 }]] }
const DES_PETARDS: EtapesDe<'petards'> = {
  pose: [['bidon-meche', { vitesse: 2, plus: 0 }]],
  // Des coups secs, serrés, jamais réguliers.
  claque: Array.from({ length: 34 }, (_, i): Bruit => ['tir-pistolet', { vitesse: 1.7 + 0.5 * ((i * 7) % 5) / 5, plus: -4 - 3 * (i % 3), dans: 0.2 * i + 0.07 * ((i * 5) % 3) }]),
  fin: [],
}
const DU_DRAGON: EtapesDe<'dragon'> = {
  vient: [['vague-debut', { vitesse: 0.55, plus: 6 }], ['goule-attaque', { vitesse: 0.45, plus: 14, dans: 0.5 }], ['bidon-explosion', { vitesse: 0.5, plus: -6, dans: 0.1 }]],
  pare: [['plomb-coup', { vitesse: 0.9, plus: 6 }]],
  perd: [['filet-tombe', { vitesse: 0.7, plus: 8 }], ['goule-alerte', { vitesse: 0.5, plus: 12, dans: 0.1 }]],
  avale: [['goule-attaque', { vitesse: 0.5, plus: 12 }], ['barricade-coup', { vitesse: 0.8, plus: 6, dans: 0.2 }]],
  lache: [['goule-touchee', { vitesse: 0.5, plus: 10 }]],
  seul: [['goule-alerte', { vitesse: 0.42, plus: 14 }], ['filet-tombe', { vitesse: 0.6, plus: 8 }]],
  mort: [['goule-mort', { vitesse: 0.4, plus: 16 }], ['filet-tombe', { vitesse: 0.5, plus: 12, dans: 0.6 }], ['barricade-casse', { vitesse: 0.6, plus: 6, dans: 0.9 }]],
}

/** Suit une partie, puis la suivante : il suffit de lui donner son état, avec les événements des pas joués depuis la fois d'avant. */
export function creerSuivi(moteur: Moteur, hasard = Math.random, pavillons: Pavillon[] = []) {
  interface Suivi {
    avant: EtatEnnemi
    marcher: ReturnType<Moteur['creerMarcheur']>
    voix?: Voix | undefined
    /** Le pas de la partie où il souffle de nouveau. */
    souffle: number
  }
  let commencee = false
  /** Le joueur est mort : son bruit est parti, une seule fois. */
  let mort = false
  let ennemis = new Map<number, Suivi>()
  let mesPas = moteur.creerMarcheur('joueur')
  let joueur = { x: 0, z: 0, auSol: true }
  /** Le dernier pas de la partie où il touchait le sol, et le dernier suivi. */
  let auSolAu = 0
  let dernier = 0
  const rafale: (Voix | undefined)[] = []
  let recharge: { reste: number; enMain?: number; voix?: Voix | undefined } = { reste: 0 }
  /** Par nom de bidon, par numéro de grenade. */
  const meches = new Map<string | number, Voix | undefined>()
  /** Les plombs du filet, ou la chaîne du boss, par ennemi : son bruit s'arrête avec lui. */
  const balancements = new Map<number, Voix | undefined>()
  /** Le boss tire le joueur : le dernier cliquetis de sa chaîne, et le pas où il est parti. */
  let traction: { voix: Voix | undefined; au: number } | null = null
  /** Les morts qui remuent, par numéro : leur râle, et le pas où il est parti. */
  const eveils = new Map<number, { voix: Voix | undefined; au: number }>()
  /** Les feux au sol, par numéro : ils ronflent tant qu'ils brûlent. */
  const feux = new Map<number, Voix | undefined>()
  let eau: Voix | undefined
  let poulie: Voix | undefined
  let gong: Voix | undefined
  /** Les grenades qui ont quitté la main, et le pas où le panier touche le sol. */
  let lancees = new Set<number>()
  let panierEnBas = 0
  /** Il est remonté avec une commande, avant la vague. */
  let panierParti = false
  /** Par tourelle : le pas de son dernier coup de claquoir, et l'écart du prochain à la cadence, qui n'est pas celle d'une horloge. */
  let claquoirs = new Map<string, { au: number; ecart: number }>()
  /** Au calme, ceux qui sont enfermés derrière la prochaine percée y cognent de temps en temps (#122) : le pas du prochain coup. */
  let cognent = 0
  let ici: Endroit = DEHORS
  let murs: Pave[] = []
  let eaux: Pave[] = []

  function commencer(etat: Etat, decor: Decor) {
    moteur.taire()
    commencee = true
    // Le son arrivé après sa mort, le temps de se charger, ne la raconte pas.
    mort = etat.finie
    ennemis = new Map()
    mesPas = moteur.creerMarcheur('joueur')
    joueur = etat.joueur
    auSolAu = dernier = etat.pas
    recharge = { reste: 0 }
    eau = poulie = gong = undefined
    lancees = new Set()
    panierEnBas = 0
    panierParti = false
    claquoirs = new Map()
    cognent = 0
    balancements.clear()
    feux.clear()
    eveils.clear()
    traction = null
    murs = decor.paves.filter((p) => ['mur', 'dalle', 'travee'].includes(p.type) && !p.pente && !p.penteNord)
    eaux = (decor.dessin ?? decor.paves).filter((p) => p.type === 'eau')
    moteur.fond(true)
    moteur.etouffer(false)
  }

  return {
    /** Une autre partie arrive : au prochain pas, tout se tait et repart. */
    recommencer: () => void (commencee = false),
    /** `auCable` : l'ouverture, où la partie attend et où seul le joueur bouge. */
    pas(etat: Etat, decor: Decor, lacet: number, auCable = false) {
      // Une partie reprise en cours de route, après la mesure : ses goules sont déjà là, elles n'arrivent pas.
      const reprise = !commencee && etat.pas > 1
      if (!commencee) commencer(etat, decor)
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
      const auVolume = ({ centre, taille }: Volume) => depuis(centre[0], centre[1] - taille[1] / 2, centre[2])

      const fendue = etat.moment === 'intermede' && !etat.finie ? etat.ouvertures?.fermetures.find((f) => f.etat === 'fendue') : undefined
      if (fendue && etat.pas >= cognent) {
        // Le premier vient avec la fente, plus fort.
        const la = auVolume(fendue.volume)
        moteur.jouer(cognent ? 'barricade-coup' : 'barricade-casse', { ...la, vitesse: 0.7, plus: cognent ? 6 : 8 })
        moteur.jouer('goule-repos', { ...la, dans: 0.5, plus: 6 })
        cognent = etat.pas + (5 + 5 * hasard()) / PAS
      } else if (!fendue) cognent = 0

      // Le joueur : ses pas, et ses pieds qui retombent.
      const metres = Math.hypot(x - joueur.x, z - joueur.z)
      const sol = etat.lagune?.dansLEau ? 'eau' : matiere(ici, !!decor.lagune)
      /** Une image lente couvre plusieurs pas de la partie. */
      const auPlus = SAUT * Math.max(1, etat.pas - dernier)
      const allure = metres / ((etat.pas - dernier) * PAS || Infinity)
      const tinte = Math.floor((etat.pas * PAS) / 1.8) > Math.floor((dernier * PAS) / 1.8)
      dernier = etat.pas
      mesPas(auSol && metres < auPlus ? (metres * FOULEES.joueur) / foulee(allure) : 0, sol)
      // Un vrai saut : une marche ou un bord de dalle ne fait perdre le sol que deux ou trois pas.
      if (auSol && etat.pas - auSolAu > EN_LAIR) moteur.jouer(bruitDePas('joueur', sol).nom, { plus: 8, vitesse: 0.9 })
      if (auSol) auSolAu = etat.pas
      // L'ouverture : la poulie roule tant qu'on pend au câble, puis les pieds touchent la pierre.
      const pend = auCable && pieds > 0.1
      if (pend && !poulie && metres > 0 && metres < SAUT) poulie = moteur.jouer('tyrolienne')
      if (!pend && poulie) {
        poulie.arreter()
        poulie = undefined
        moteur.jouer(bruitDePas('joueur', sol).nom, { plus: 8, vitesse: 0.9 })
      }
      joueur = etat.joueur

      const meurt = etat.finie && !etat.victoire && !mort
      if (meurt) {
        mort = true
        moteur.etouffer(true)
        moteur.jouer('joueur-mort')
        moteur.jouer('joueur-chute', { dans: MORT.auSol })
        // Celle qui est sur lui, sourde et plus grave, aussi forte que son corps malgré l'étouffement.
        const loin = ({ x: ex, z: ez }: EtatEnnemi) => Math.hypot(ex - x, ez - z)
        const elle = etat.ennemis.toSorted((a, b) => loin(a) - loin(b))[0]
        if (elle) moteur.jouer('goule-attaque', { ...depuis(elle.x, elle.pieds, elle.z), vitesse: 0.85, plus: 11, dans: MORT.auSol + 0.1 })
      }

      // Le rechargement dure ce que la partie dit (« Mains sûres »), et se tait si l'arme change de main.
      const { recharge: reste, enMain, portees } = etat.arme
      const debut = reste > 0 && (reste > recharge.reste || enMain !== recharge.enMain)
      if (debut || enMain !== recharge.enMain || (reste === 0 && recharge.reste > 1)) recharge.voix?.arreter()
      recharge = { reste, enMain, voix: debut ? moteur.jouer(RECHARGES[portees[enMain]!.nom], { duree: reste * PAS }) : recharge.voix }

      const frappes = new Set(etat.evenements.flatMap((e) => (e.type === 'touche' && e.cause === 'coup' ? [e.ennemi] : [])))
      const gongFrappe = etat.evenements.some((e) => e.type === 'gong')
      const sonnerLeGong = (lecture?: Lecture) => {
        gong?.arreter()
        gong = moteur.jouer('vague-debut', lecture)
      }
      // Du même pas que la dernière prime. L'événement entre dans la partie avec son ticket.
      const estVictoire = (e: { type: string }) => e.type === 'victoire'
      const gagnee = etat.evenements.some(estVictoire)
      if (gagnee) moteur.jouer('victoire', { dans: SILENCE })
      else if (etat.evenements.some((e) => e.type === 'prime')) panierEnBas = etat.pas + DESCENTE / PAS
      for (const e of etat.evenements) {
        const bruire = (bruits: readonly Bruit[], [px, py, pz]: readonly [number, number, number]) => {
          const la = depuis(px, py - 1, pz)
          for (const [nom, lecture] of bruits) moteur.jouer(nom, { ...la, ...lecture })
        }
        if (e.type === 'equipier') {
          if (e.rang === etat.rang) { if (e.geste === 'aTerre') moteur.jouer('joueur-chute') }
          else if (e.geste === 'tir') bruire([[TIRS[e.arme!][0], TIRS[e.arme!][1] ?? {}]], e.de!)
          else {
            const la = etat.equipiers[e.rang]?.joueur
            if (la && e.geste === 'coup') bruire([['geste', {}]], [la.x, la.pieds + 1, la.z])
            if (la && e.geste === 'aTerre') bruire([['joueur-touche', { vitesse: 0.9, plus: 4 }], ['chute-corps', { dans: 0.3 }]], [la.x, la.pieds + 1, la.z])
          }
        } else if (e.type === 'eau') {
          if (e.etape === 'froid') { if (!meurt) moteur.jouer('joueur-touche', { plus: -6 }) } else moteur.jouer('grenade-plouf', { vitesse: e.etape === 'entre' ? 0.7 : 1.1, plus: e.etape === 'entre' ? 6 : 0 })
        } else if (e.type === 'surgit' || e.type === 'plonge') bruire(EAU_QUI_SAUTE, e.point)
        else if (e.type === 'bulles') bruire([['pas-eau', { vitesse: 0.7, plus: 14 }], ['pas-eau', { vitesse: 0.8, plus: 14, dans: 0.35 }]], e.point)
        else if (e.type === 'tirAllie') bruire([['tir-chasse', { vitesse: 1.25, plus: e.auteur === 'compagnon' ? -6 : -2 }]], e.de)
        else if (e.type === 'crabe') bruire(e.etape === 'coup' ? COUP_DU_CRABE[e.sorte!] : DU_CRABE[e.etape] ?? [], e.point)
        else if (e.type === 'bateau' && e.etape === 'cloche') for (const dans of CLOCHE_DU_BATEAU) moteur.jouer('vague-debut', { vitesse: 2.1, dans })
        else if (e.type === 'bateau') bruire(DU_BATEAU[e.etape], [(etat.lagune ?? etat.sanctuaire)!.bateau.x, 1.5, (etat.lagune ?? etat.sanctuaire)!.bateau.z])
        else if (e.type === 'garde') bruire(D_UN_GARDE[e.etape], e.point)
        else if (e.type === 'survivant') bruire(D_UN_SURVIVANT[e.etape], e.point)
        else if (e.type === 'porte') bruire(D_UNE_PORTE[e.etape], e.point)
        else if (e.type === 'palanquin') bruire(DU_PALANQUIN[e.etape], e.point)
        else if (e.type === 'petards') bruire(DES_PETARDS[e.etape], e.point)
        else if (e.type === 'dragon') bruire(DU_DRAGON[e.etape], e.point)
        else if (e.type === 'hallebarde' && e.par === undefined) moteur.jouer('livraison-prise', { vitesse: 0.75 })
        else if (e.type === 'murRepare') bruire([['barricade-coup', { vitesse: 1.3, plus: 4 }], ['barricade-coup', { vitesse: 1.2, plus: 2, dans: 0.25 }]], e.point)
        else if (e.type === 'replique') moteur.jouer('geste', { vitesse: 1.4, plus: 2 })
        else if (e.type === 'parole') moteur.jouer('geste', { vitesse: 1.4, plus: 2 })
        else if (e.type === 'compagnon' && (e.etape === 'touche' || e.etape === 'aTerre' || e.etape === 'mort')) {
          const c = etat.lagune!.compagnon
          bruire([['joueur-touche', { vitesse: 0.9, plus: 2 }], ...(e.etape === 'touche' ? [] : [['chute-corps', { dans: 0.3 }] as const])], [c.x, c.pieds + 1, c.z])
          // Où qu'on soit, trois coups de cloche : il est tombé.
          if (e.etape === 'aTerre') for (const dans of [0, 0.3, 0.6]) moteur.jouer('vague-debut', { vitesse: 2.6, dans, plus: -4 })
        }
        if (e.type === 'cocktail') {
          // Le chiffon prend dans la main, le geste, puis le verre et l'essence.
          if (e.etape === 'allume') moteur.jouer('bidon-meche', { vitesse: 2.5, plus: -6 }) // une allumette
          else if (e.etape === 'lance') moteur.jouer('geste', { vitesse: 1.2 })
          else moteur.jouer('cocktail-brise', depuis(e.point[0], e.point[1] - 1, e.point[2]))
        } else if (e.type === 'grappin') {
          // Les bruits du filet et du plomb, en plus lourd ; rompue, la chaîne claque et retombe vite.
          const la = depuis(e.point[0], e.point[1] - 1, e.point[2])
          if (e.etape === 'lance') {
            balancements.get(e.ennemi)?.arreter()
            moteur.jouer('filet-lance', { ...la, vitesse: 0.8, plus: 2 })
          } else if (e.etape === 'prise') moteur.jouer('plomb-coup', { plus: 4 })
          else if (e.etape === 'rompu') moteur.jouer('plomb-tombe', { vitesse: 1.4 })
          else if (e.etape === 'retombe') moteur.jouer('filet-tombe', { ...la, vitesse: 0.7, plus: 3 })
        } else if (e.type === 'radiation') {
          // Un compteur qui crépite, plus serré plus loin dans la zone.
          const clics = Math.min(9, 2 + Math.round(3 * Math.sqrt(e.degats)))
          for (let i = 0; i < clics; i++) moteur.jouer('tir-pistolet', { vitesse: 3.4, plus: -24, dans: 0.5 * hasard() })
        } else if (e.type === 'brulure' && !meurt) moteur.jouer('joueur-touche', { plus: -4 })
        // Gagné : ni nappe ni panier, il n'y a plus de calme à annoncer.
        if (gagnee && e.type === 'prime') continue
        // Le palan : le panier remonte dès que la commande est payée, ou au plus tard quand la vague commence, et la rapporte quand elle finit.
        const panier = decor.pointsDAchat?.panier
        const auPanier = panier && depuis((panier.x[0] + panier.x[1]) / 2, panier.niveau, (panier.z[0] + panier.z[1]) / 2)
        if (e.type === 'prime') panierParti = false
        if (!panierParti && (e.type === 'vague' || e.type === 'commande')) {
          panierParti = true
          if (auPanier) moteur.jouer('panier-monte', { ...auPanier, dans: 1.5 })
        }
        if (auPanier && e.type === 'prime') moteur.jouer('panier-descend', { ...auPanier, dans: 1.5 })
        if (e.type === 'tir') {
          const { nom } = etat.arme.portees[etat.arme.enMain]!
          const coup = moteur.jouer(...TIRS[nom])
          if (nom === 'sulfateuse' && rafale.push(coup) > RAFALE) rafale.shift()?.arreter()
        }
        else if (e.type === 'coup') {
          // Le coup mortel a le sien.
          if (!meurt) moteur.jouer('joueur-touche')
        }
        // Le gong du début de vague : partout quand le compte à rebours la lance, à sa place quand on le frappe.
        // Un seul à la fois : martelé, il prendrait les places des tirs.
        else if (e.type === 'gong') sonnerLeGong({ ...depuis(e.point[0], e.point[1] - 1, e.point[2]), ...(e.cloche && { vitesse: 1.7 }) }) // la cloche du quai : le même bronze, plus petit
        // Une zone cède : on frappe à ses deux fermetures les plus proches, puis elles tombent.
        else if (e.type === 'zone') {
          const la = e.fermetures.map((nom) => decor.fermetures![nom]!.volume).sort((a, b) => distanceAuVolume(etat.joueur, a) - distanceAuVolume(etat.joueur, b)).slice(0, 2).map(auVolume)
          for (const [i, ou] of la.entries()) {
            if (e.etape === 'coups') for (const dans of FRAPPES) moteur.jouer('barricade-coup', { ...ou, dans: dans + 0.15 * i, vitesse: 0.75, plus: 12 })
            else moteur.jouer('barricade-casse', { ...ou, vitesse: 0.8, plus: 10 })
          }
        } else if (e.type === 'seisme') {
          // La terre gronde de partout, puis craque.
          for (const [dans, vitesse] of [[0, 0.35], [0.9, 0.45], [1.9, 0.4], [2.9, 0.55]] as const) moteur.jouer('bidon-explosion', { dans, vitesse, plus: 2 })
          for (const dans of [0.5, 1.4, 2.4]) moteur.jouer('barricade-casse', { dans, vitesse: 0.55, plus: 4 })
        } else if (e.type === 'passage') {
          const { volume } = (e.sorte === 'passage' ? decor.passages : decor.fermetures)![e.nom]!
          moteur.jouer(e.etape === 'debut' ? 'rare-grincement' : 'demontage', auVolume(volume))
        }
        else if (e.type === 'vague') {
          if (!gongFrappe) sonnerLeGong()
        } else if (e.type === 'corpsACorps') {
          moteur.jouer('geste')
          if (e.touche === 'cassable') moteur.jouer('barricade-coup', { plus: -4 })
        }
        else if (e.type === 'prime') moteur.jouer('vague-fin')
        else if (e.type === 'demontage') moteur.jouer('demontage', auVolume(e.volume))
        // Une caisse ou un accès scellé : le bois grince sous la main ; ouverte, le plomb casse et on fouille.
        else if (e.type === 'force' || e.type === 'descelle' || e.type === 'acces') {
          const la = auVolume((e.type === 'acces' ? etat.scelles.find((a) => a.nom === e.scelle) : etat.caisses.find((c) => c.nom === e.caisse))!.volume)
          if (e.type === 'force' || (e.type === 'acces' && e.etape === 'force')) moteur.jouer('rare-grincement', la)
          else {
            moteur.jouer('grenade-cordon', { ...la, plus: 8, vitesse: 0.7 })
            moteur.jouer('demontage', { ...la, vitesse: 0.8 })
          }
        } else if (e.type === 'plomb') {
          // Sourd, sans écho : l'oreille dit que la balle s'est écrasée ; puis que la plaque est par terre.
          moteur.jouer(e.tombe ? 'plomb-tombe' : 'plomb-coup', depuis(e.point[0], e.point[1] - 1, e.point[2]))
        } else if (e.type === 'filet') {
          // Il s'ouvre en soufflant, puis retombe, plombs au sol ou sur le joueur.
          const la = depuis(e.point[0], e.point[1] - 1, e.point[2])
          moteur.jouer(e.etape === 'lance' ? 'filet-lance' : 'filet-tombe', e.etape === 'prise' ? {} : la)
        } else if (e.type === 'materiau' || e.type === 'pistolet') moteur.jouer('livraison-prise', { plus: -6, vitesse: 1.3 })
        else if (e.type === 'butin') moteur.jouer('livraison-prise', { dans: 0.3 })
        else if (e.type === 'frappe' || e.type === 'chute' || e.type === 'pose' || e.type === 'reparation' || e.type === 'tirTourelle') {
          const piece = etat.emplacements.find((p) => p.nom === e.emplacement)
          // Posée puis enlevée dans la même image : on ne sait plus où.
          if (!piece) continue
          const la = auVolume(piece.volume)
          const sien = e.type === 'reparation' || e.type === 'tirTourelle' ? undefined : SIENS[piece.sorte ?? '']?.[e.type]
          if (e.type === 'tirTourelle') {
            if (la.degage || Math.hypot(la.position.x - x, la.position.z - z) < TIR_ETOUFFE_AU_PLUS) moteur.jouer('tir-assaut', la)
          }
          else if (sien) moteur.jouer(sien, la)
          else if (e.type === 'frappe') moteur.jouer('barricade-coup', la)
          else if (e.type === 'chute') moteur.jouer('barricade-casse', la)
          // Une planche qu'on met en place : le même bois, moins fort.
          else moteur.jouer('barricade-coup', { ...la, plus: -6, vitesse: 1.2 })
        }
        else if (e.type === 'allumage') {
          const bidon = etat.bidons.find((b) => b.nom === e.bidon)!
          meches.set(e.bidon, moteur.jouer('bidon-meche', depuis(bidon.x, bidon.pieds, bidon.z)))
        }
        // La mine n'a pas encore son bruit : la mèche du bidon, plus vive.
        else if (e.type === 'declic') meches.set(e.mine, moteur.jouer('bidon-meche', { ...depuis(e.point[0], e.point[1], e.point[2]), vitesse: 1.5 }))
        else if (e.type === 'explosion') {
          const allumee = e.bidon ?? e.mine
          if (allumee) meches.get(allumee)?.arreter()
          // Toute proche, elle couvre le reste un instant. Un mort n'entend déjà plus que de loin.
          const pres = mort ? 0 : 1 - Math.hypot(e.point[0] - oreilles.x, e.point[1] - oreilles.y, e.point[2] - oreilles.z) / (ASSOURDIT * e.rayon)
          moteur.jouer(e.bidon ? 'bidon-explosion' : 'grenade-explosion', { ...depuis(e.point[0], e.point[1], e.point[2]), ...(pres > 0 && { plein: true }) })
          if (pres > 0) moteur.assourdir(Math.min(1, 2 * pres))
        }
        // La grenade : la mèche part de la main et suit la grenade plus bas.
        else if (e.type === 'cordon') {
          if ((e.lanceur ?? 0) === etat.rang) moteur.jouer('grenade-cordon')
          meches.set(e.grenade, moteur.jouer('grenade-meche'))
        } else if (e.type === 'lancer') {
          lancees.add(e.grenade)
          moteur.jouer('geste', { vitesse: 1.2 })
        } else if (e.type === 'rebond') moteur.jouer('grenade-rebond', { ...depuis(e.point[0], e.point[1] - 1, e.point[2]), plus: 20 * Math.log10(Math.max(e.force, 0.1)) })
        else if (e.type === 'plouf') moteur.jouer('grenade-plouf', depuis(e.point[0], e.point[1] - 1, e.point[2]))
        // La commande : un trait de crayon par article écrit ou rayé ; payée, on signe et on met le tout dans le panier.
        else if (e.type === 'commande') {
          moteur.jouer('papier-crayon', { vitesse: 0.8 })
          moteur.jouer('livraison-prise', { plus: -4, vitesse: 1.15, dans: 0.35 })
        }
        else if (e.type === 'rature' || (e.type === 'achat' && e.point === 'panier')) moteur.jouer('papier-crayon')
        else if (e.type === 'achat' && (e.point === 'atelier' || e.point === 'ravitailleur')) moteur.jouer('livraison-prise', { vitesse: 0.8 })
        else if (e.type === 'refus') moteur.jouer('achat-refuse')
        // Celui qui attend déjà sous la grue : le panier descend d'abord.
        else if (e.type === 'livraison') moteur.jouer('livraison-prise', { dans: Math.max(0, (panierEnBas - etat.pas) * PAS) })
        else if (e.type === 'mort') {
          ennemis.get(e.ennemi)?.voix?.arreter()
          balancements.get(e.ennemi)?.arreter()
          const timbre = TIMBRES[e.sorte]
          const la = depuis(e.point[0], e.point[1], e.point[2])
          moteur.jouer('goule-mort', { ...la, ...timbre })
          if (e.cause === 'coup') moteur.jouer('mailloche-goule', la)
          moteur.jouer('chute-corps', { ...la, ...timbre, dans: CHUTE })
        }
      }

      // La cloche du moine, petite et fêlée, tant qu'il est debout : un seul à la fois, le plus proche.
      const moine = tinte ? etat.ennemis.filter((e) => e.type === 'moine').sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0] : undefined
      if (moine) moteur.jouer('vague-debut', { ...depuis(moine.x, moine.pieds, moine.z), vitesse: 2.8, plus: -4 })

      for (const { id, position } of etat.grenades) {
        const la = depuis(position[0], position[1] - 1, position[2])
        meches.get(id)?.placer(la.position, la.endroit, la.degage)
      }
      // Explosée, noyée ou passée par-dessus les murs : elle ne vole plus, sa mèche se tait.
      for (const id of lancees)
        if (!etat.grenades.some((g) => g.id === id)) {
          meches.get(id)?.arreter()
          lancees.delete(id)
        }

      // Eux aussi se taisent dans le silence de la victoire.
      const brulent = etat.victoire ? [] : etat.feux
      for (const [id, voix] of feux)
        if (!brulent.some((f) => f.id === id)) {
          voix?.arreter()
          feux.delete(id)
        }
      for (const f of brulent) {
        const la = depuis(f.x, f.pieds, f.z)
        const voix = feux.get(f.id)
        if (voix) voix.placer(la.position, la.endroit, la.degage)
        else feux.set(f.id, moteur.jouer('fond-feu', { ...la, boucle: true }))
      }

      // Tant qu'il tire, sa chaîne cliquette, du côté du boss.
      const tenu = etat.grappin
      if (tenu?.etape === 'tient' && !etat.finie && !etat.victoire) {
        const la = depuis(tenu.de[0], tenu.de[1] - 1, tenu.de[2])
        if (!traction || (etat.pas - traction.au) * PAS >= CLIQUETIS) traction = { voix: moteur.jouer('panier-monte', { ...la, plus: 8, vitesse: 0.9 }), au: etat.pas }
        else traction.voix?.placer(la.position, la.endroit, la.degage)
      } else if (traction) {
        traction.voix?.arreter()
        traction = null
      }

      // Un mort qui remue râle, du même cri que ceux qui arrivent, en plus lent : il va se relever, peut-être dans le dos.
      for (const [id, { voix }] of eveils)
        if (!etat.gisants.some((g) => g.ennemi === id)) {
          voix?.arreter()
          eveils.delete(id)
        }
      for (const { ennemi, type, eveil, x: gx, z: gz, pieds: gp } of etat.gisants) {
        if (!eveil) continue
        const la = depuis(gx, gp, gz)
        const rale = eveils.get(ennemi)
        if (rale && (etat.pas - rale.au) * PAS < EVEIL) rale.voix?.placer(la.position, la.endroit, la.degage)
        else {
          const { vitesse, plus } = TIMBRES[type]
          eveils.set(ennemi, { voix: moteur.jouer('goule-alerte', { ...la, vitesse: 0.7 * vitesse, plus }), au: etat.pas })
        }
      }

      const vus = new Map<number, Suivi>()
      for (const ennemi of etat.ennemis) {
        const nouveau = !ennemis.has(ennemi.id)
        const voix = ennemi.type === 'sprinteuse' || ennemi.type === 'echafaudeur' || ennemi.type === 'chien' ? ennemi.type : 'goule'
        const suivi = ennemis.get(ennemi.id) ?? { avant: ennemi, marcher: moteur.creerMarcheur(ennemi.type === 'boss' ? 'boss' : voix), souffle: etat.pas + (REPIT[voix][0] * hasard()) / PAS }
        vus.set(ennemi.id, suivi)
        const timbre = TIMBRES[ennemi.type]
        const la = depuis(ennemi.x, ennemi.pieds, ennemi.z)
        const lecture = { ...la, ...timbre }
        const sienne = voix === 'goule' ? lecture : { ...la, ...TEL_QUEL }
        const loin = Math.hypot(ennemi.x - x, ennemi.z - z)
        /** Une bouche : un cri fait taire le souffle. Chacun garde sa voix d'un cri à l'autre. */
        const crier = (nom: 'alerte' | 'attaque' | 'repos') => {
          suivi.voix?.arreter()
          const cri = voix === 'chien' ? DU_CHIEN[nom] : { nom: `${voix}-${nom}` as const, vitesse: sienne.vitesse, plus: sienne.plus }
          suivi.voix = moteur.jouer(cri.nom, { ...sienne, vitesse: cri.vitesse, plus: cri.plus, ...(nom !== 'repos' && { prise: ennemi.id }) })
          suivi.souffle = etat.pas + (REPIT[voix][0] + (REPIT[voix][1] - REPIT[voix][0]) * hasard()) / PAS
        }
        // La brique racle quand il s'engage dans un petit trou : on sait qu'on vient par là.
        if (ennemi.passage === 'trou' && suivi.avant.passage !== 'trou') moteur.jouer('mur-pose', { ...la, plus: 6, vitesse: 1.3 })
        suivi.voix?.placer(la.position, la.endroit, la.degage)
        // Le signal d'un coup passe avant tout : c'est le bruit qui prévient.
        if (ennemi.signal && (nouveau || !suivi.avant.signal)) crier('attaque')
        else if (nouveau && !reprise) crier('alerte')
        else if (etat.pas >= suivi.souffle && !ennemi.signal && loin < SOUFFLE_AU_PLUS) crier('repos')
        // Le filet se balance : ses plombs tintent avant le lancer, même dans le dos. La chaîne du boss de même, plus forte ; pas plus grave, elle culminerait après le lancer.
        const { geste } = ennemi
        if ((geste === 'balance' || geste === 'grappin') && (nouveau || suivi.avant.geste !== geste)) balancements.set(ennemi.id, moteur.jouer('filet-balance', geste === 'grappin' ? { ...la, plus: 4 } : la))
        balancements.get(ennemi.id)?.placer(la.position, la.endroit, la.degage)
        if (ennemi.vie < suivi.avant.vie) moteur.jouer(frappes.has(ennemi.id) ? 'mailloche-goule' : 'goule-touchee', lecture)
        const auMur = ennemi.passage === 'grimpe'
        const fait = Math.hypot(ennemi.x - suivi.avant.x, ennemi.z - suivi.avant.z, auMur ? ennemi.pieds - suivi.avant.pieds : 0)
        if (fait > 0 && fait < auPlus && (loin < PAS_AU_PLUS || ennemi.type === 'boss')) suivi.marcher(fait, auMur ? 'pierre' : matiere(la.endroit, !!decor.lagune), auMur ? { ...sienne, plus: AU_MUR } : ennemi.type === 'boss' ? la : sienne)
        suivi.avant = ennemi
      }
      ennemis = vus

      // Le claquoir des tourelles debout : lent au repos, pressé quand un ennemi approche ; muet dans le silence de la victoire.
      for (const { nom, sorte, solidite, proche, volume } of etat.emplacements) {
        if (sorte !== 'tourelle' || solidite <= 0 || etat.victoire) continue
        const { presse, lent } = CLAQUOIR
        const part = Math.min(Math.max(((proche ?? Infinity) - presse.metres) / (lent.metres - presse.metres), 0), 1)
        const claquoir = claquoirs.get(nom) ?? { au: etat.pas, ecart: 1 }
        claquoirs.set(nom, claquoir)
        if ((etat.pas - claquoir.au) * PAS < (presse.secondes + part * (lent.secondes - presse.secondes)) * claquoir.ecart) continue
        claquoirs.set(nom, { au: etat.pas, ecart: 0.6 + 0.8 * hasard() })
        if (Math.hypot(volume.centre[0] - x, volume.centre[2] - z) < CLAQUOIR_AU_PLUS) moteur.jouer('tourelle-claquoir', auVolume(volume))
      }

      // Les haut-parleurs se taisent aussi dans le silence de la victoire.
      for (const { point: [hx, hy, hz], placer } of pavillons) placer(etat.victoire ? undefined : depuis(hx, hy - 1, hz))

      // L'eau : une seule voix, au bord le plus proche. Au village, elle est partout sous les planches.
      if (decor.lagune) eau ??= moteur.jouer('fond-eau', { boucle: true, plus: -4 })
      else if (eaux.length) {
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
