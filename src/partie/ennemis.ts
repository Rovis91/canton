// Les ennemis : la goule, la brute, la sprinteuse, l'échafaudeur, le pêcheur au filet, le chien et le boss (spec E2, « Ennemis » et « Joueur » ; spec E4, « Ennemis debout »). Poursuite, détour ou destruction,
// signal, coup sur le joueur ou sur une barricade, points de vie et mort, replacement, et la règle qui leur fait barrer le
// passage du joueur. Qui apparaît et quand, et ce qu'un coup retire : c'est la partie qui le décide ; où : apparition.ts.
import { DUNE, creerDunes } from './dunes.ts'
import { DETOURS_AU_PLUS, TOUT_PRES, creerAcces, type Acces } from './acces.ts'
import { AU_MOINS, choisirPlace } from './apparition.ts'
import { BOSS, PLAQUES, plaqueSoufflee, plaqueTouchee, type Plaque } from './boss.ts'
import { HALLEBARDE, devant } from './corpsACorps.ts'
import { auPlusPres as pointDuVolume, distanceAuVolume, type Volume } from './decor.ts'
import { GRAPPIN } from './grappin.ts'
import { FILET } from './filet.ts'
import { RAMPER, RENVERSE, SONNE, couche, partDuCoup, perd, rampe, type Membre, type Renverse } from './membres.ts'
import { GABARITS, HAUTEUR_HAUTE, MAX_ENNEMIS, RAYON_LARGE, type Agent, type Allure, type Navigation, type Point } from './navigation.ts'
import { PAS, enPas } from './pas.ts'
import { HAUTEUR_JOUEUR, HAUTEUR_YEUX, RAYON_JOUEUR, type Physique, type Triplet } from './physique.ts'
import { BARBELE, type SorteDePiece } from './pose.ts'
import { LEVER, type Gisant } from './revenants.ts'
import { FACTEUR, MESURES, croiserCouche, distanceTete, teteSupposee, zoneDuCorps, type Tetes, type Zone } from './zones.ts'

/**
 * Les types d'ennemis, debout : des cylindres droits, des pieds à la tête (la tête à part : zones.ts). Rayon et hauteur sont fixés
 * par la spec ; le reste est valeur de sensation :
 * vitesse en m/s (la goule à 4 m/s est le choix du porteur, DECISIONS.md du 2026-12-24 ; la sprinteuse, plus vite que lui quand il marche,
 * se sème « en courant », même pressée par `HATE` : jamais 7,3 ou plus, 2026-12-26), puis les deux portées, mesurées au sol
 * du bord de l'ennemi au centre du joueur : celle où il donne le signal, celle où son coup porte. `allure` : tous sautent
 * d'un étage plutôt que d'en redescendre par l'escalier (porteur, 2026-12-27), la sprinteuse, l'échafaudeur et le chien passent en plus par les petits trous (#91), et l'échafaudeur grimpe (#87). Points de vie et dégâts
 * dépendent du préréglage de difficulté, et l'allure des plus lents y est relevée en B et en C (#103) : difficulte.ts.
 */
export const TYPES = {
  goule: { ...GABARITS.goule, vitesse: 4, portee: 1.2, frappe: 1.6, allure: 'saut' },
  brute: { ...GABARITS.brute, vitesse: 2.5, portee: 1.2, frappe: 1.6, allure: 'saut' },
  sprinteuse: { ...GABARITS.sprinteuse, vitesse: 7, portee: 1.2, frappe: 1.6, allure: 'glisse' },
  echafaudeur: { ...GABARITS.echafaudeur, vitesse: 6.5, portee: 1.2, frappe: 1.6, allure: 'grimpe' },
  // De loin, il lance son filet (`FILET`, filet.ts) ; au contact, c'est une goule.
  pecheur: { ...GABARITS.pecheur, vitesse: 3.5, portee: 1.2, frappe: 1.6, allure: 'saut' },
  // Le plus rapide (#111), loin du sprint du joueur (11 m/s) : il ne se hâte donc jamais (`presser`). Bas, il passe les petits trous sans ralentir.
  chien: { ...GABARITS.chien, vitesse: 9, portee: 1.2, frappe: 1.6, allure: 'glisse' },
  // Lente à terre, rapide dans l'eau, où elle n'est pas un ennemi en jeu (`AQUATIQUE`, lagune.ts).
  aquatique: { ...GABARITS.aquatique, vitesse: 2.6, portee: 1.2, frappe: 1.6, allure: 'saut' },
  // Avec tout son plomb ; il accélère à chaque plaque perdue (`BOSS`, boss.ts). Son coup vaut autant de fois sur tout ce qui est construit.
  boss: { ...GABARITS.boss, vitesse: 2.5, portee: 1.4, frappe: 1.9, allure: 'saut' },
  // Il marche derrière les autres, et sa cloche les endurcit (`CLOCHE`).
  moine: { ...GABARITS.moine, vitesse: 3.1, portee: 1.2, frappe: 1.6, allure: 'saut' },
  // Il porte le palanquin ou le corps du dragon (sanctuaire.ts) ; lâché, c'est une goule.
  porteur: { ...GABARITS.porteur, vitesse: 4, portee: 1.2, frappe: 1.6, allure: 'saut' },
  // Celui qui tient la tête du dragon de toile : il mène le cortège, et ne descend que par les marches.
  dragon: { ...GABARITS.dragon, vitesse: 3.4, portee: 1.5, frappe: 2.3, allure: 'marche' },
} satisfies Record<string, { allure: Allure } & Record<string, unknown>>
export type TypeEnnemi = keyof typeof TYPES
/** La cloche du moine : autour de lui (m), les autres ne reçoivent que cette part des coups ; lui et les autres moines les reçoivent entiers. */
export const CLOCHE = { rayon: 8, part: 0.5 }
/** Sa hauteur, debout ou à terre. */
export const hauteurDe = (e: { type: TypeEnnemi; perdus?: readonly Membre[]; renverse?: Renverse }) => (couche(e) ? RAMPER.hauteur : TYPES[e.type].hauteur)
/**
 * Ce que le coup d'un ennemi de ce type retire à une pièce de cette sorte : cinq fois plus pour les deux géants ; à une barricade, un dixième,
 * sauf d'une brute (porteur, 2026-12-31 : aussi résistante que l'était le mur).
 */
export const coupSur = (sorte: SorteDePiece | undefined, type: TypeEnnemi, degats: number) =>
  degats * (type === 'boss' || type === 'dragon' ? 5 : sorte === 'barricade' && type !== 'brute' ? 0.1 : 1)
/**
 * Quand il ne reste que ce nombre d'ennemis dans la vague, ils vont tant de fois plus vite : une goule va alors aussi vite que le
 * joueur qui marche, un peu plus en B et en C, loin de son sprint (11 m/s). Valeurs de sensation, réglées par la simulation.
 */
export const [DERNIERS, HATE] = [3, 1.5]

/**
 * Hors d'atteinte (spec E4) : là où les ennemis ne vont pas (sur une caisse, un étal, entre deux caisses serrées), le joueur
 * n'est pas à l'abri. Ils vont au point de leur sol le plus proche de lui, et celui qui y est arrivé le frappe quand même :
 * cette allonge de plus en plan, sans regarder l'écart de hauteur, si rien ne coupe le rayon lancé de la hauteur d'une tête
 * au milieu du corps du joueur. Valeur de sensation, jamais sous 2,1 m (spec E4).
 */
export const ALLONGE = 2.2
/** Un ennemi est au plus près quand il est à cette distance du point, hauteur comprise. */
const AU_PLUS_PRES = 0.5
/** D'où part le rayon de l'allonge, au-dessus des pieds de l'ennemi, quel que soit son type. */
const TETE = 1.8
/** Le joueur tient pour posé sur le sol des ennemis quand ce sol est à moins d'un mètre en plan et de 50 cm en hauteur : la bande le long des murs, où la règle de E2 frappe déjà. */
const SUR_LE_SOL = { x: 1, y: 0.5, z: 1 }
/** Une place est libre si le sol des ennemis est ouvert là même : à côté ne compte pas. */
const ICI = { x: 0.1, y: 0.5, z: 0.1 }
/** Où le point au plus près se cherche : jusqu'à 4 m en plan, de 5 m sous les pieds du joueur à 2,5 m au-dessus, tous les 50 cm. */
const RECHERCHE = { plan: 4, dessous: 5, dessus: 2.5, maille: 0.5 }
/** Un ennemi bloqué casse une barricade debout à moins de cette distance du joueur : celle qui peut l'en séparer. */
const AUTOUR_DU_JOUEUR = 4
/** Le joueur qui s'est déplacé de plus que cela, un ennemi buté compare de nouveau. */
const BOUGE = 1.5
/** Le joueur collé à une pièce : à moins de cet écart entre le détour et la percée, le boss est du même côté que lui. */
const MEME_COTE = 1
/** Le joueur dans un passage trop étroit pour eux : d'aussi loin, le bras de tous les types l'atteint encore. Plus loin, ils cassent. */
const AU_BOUT_DU_PASSAGE = 3
/** Le point se rejuge quand le joueur a bougé de cette distance, et au moins deux fois par seconde : une barricade a pu fermer son sol. */
const REJUGER = { distance: 0.1, pas: 30 }

/** Écart de hauteur maximal entre les pieds du joueur et ceux de l'ennemi pour un signal ou un coup. */
const ECART_HAUTEUR = 1.5
/** L'ennemi s'arrête quand son bord est à cette distance du centre du joueur, au sol : il reste hors du corps du joueur. */
export const DISTANCE_ARRET = 0.6
/** Le chien freine d'autant plus tôt (m) : lancé, il lui faut 30 cm pour s'arrêter, et il finirait dans le corps du joueur. */
const FREINE_TOT = 0.17
/** Les ennemis barrent : le joueur ne s'approche pas de l'axe d'un ennemi à moins de la somme de leurs rayons plus cette marge. */
const MARGE_BARRAGE = 0.05
/**
 * Ce que la règle tolère sous cette marge. La déviation vise la marge et la physique rend le déplacement à quelques centièmes
 * de millimètre près : sur le plat, son écart avec la demande est sous 0,01 mm 24 fois sur 25 et de 0,3 mm au pire (7 680
 * demandes mesurées). Un dixième de millimètre, cinq cents fois moins que la marge : ce bruit ne coûte pas un tour de plus.
 */
const TOLERANCE_BARRAGE = 1e-4
/**
 * Tours de déviation avant de raccourcir, et passages sur les ennemis à chaque tour. En montant une rampe, la physique ne rend
 * que les quatre cinquièmes d'une correction : chaque tour divise l'excès par cinq. Mesuré sur les rampes au milieu de la horde
 * (40 000 pas déviés) : quatre tours suffisent à un pas dévié sur trois, six à deux sur trois, huit à 96 sur 100 ; pour les
 * autres, le long d'un mur en biais surtout, raccourcir prend le relais.
 */
const TOURS_BARRAGE = 8
/**
 * Deux ennemis se recoupent quand leurs centres sont plus proches que cette part de la somme de leurs rayons. Celui des deux
 * qui est le plus loin du joueur s'arrête alors : sans cela, autour d'un joueur dans un coin, la horde presse ses premiers rangs
 * les uns dans les autres (essais du ticket #13, trente ennemis : centres à 0,4 fois la somme des rayons sans cette règle, 0,8 avec).
 */
const RECOUPEMENT = 0.95
/** Au-delà, il ne le gêne plus ; entre les deux, il ralentit à mesure : s'arrêter net puis repartir à fond faisait avancer les foules par à-coups (porteur, 2026-12-31). Au plus lent, cette part de son allure. */
const [LIBRE, AU_PLUS_LENT] = [1.15, 0.08]
/** Sortir de l'eau (s) : il s'accroche au bord, se hisse la moitié du temps et plus, puis passe par-dessus. `bas` : d'où il part, sous les planches (m). */
export const SORTIE_DE_L_EAU = { duree: 1.35, hisse: 0.68, bas: -1.75, recul: 0.42 }
/** Ce qui survit à une explosion titube : à ces points reçus il recule d'autant (m) et reste sonné `SONNE` secondes ; à moins de points, d'autant moins ; à plus, pas davantage. Valeurs de sensation. */
export const TITUBE = { degats: 40, recul: 1.5 }
/** Sa tête montrée plus bas que cela (m), celui qu'on renverse est couché ; avant, il tombe encore et se touche comme debout. */
const A_PLAT = 0.8
export const PAS_SIGNAL = enPas(0.4)
const signalDe = (type: TypeEnnemi) => (type === 'boss' ? enPas(BOSS.signal) : type === 'dragon' ? enPas(0.8) : PAS_SIGNAL)
/** Pas sans signal après la fin d'un signal : avec le pas où le signal reprend et ses 24 pas, deux coups sont séparés de 60 pas au moins. */
export const PAS_REPOS = 35
/**
 * Pas qu'un ennemi met, seul, à détruire une barricade de cette solidité quand chacun de ses coups lui en retire tant : le
 * signal de chaque coup, et entre deux coups le repos et le pas où le signal reprend.
 */
export const pasPourDetruire = (solidite: number, degats: number) => PAS_SIGNAL + (Math.ceil(solidite / degats) - 1) * (PAS_SIGNAL + PAS_REPOS + 1)
/** Fixé par la spec : hors apparition et changement d'état d'une construction, un ennemi compare détour et percée une fois par seconde. */
const PAS_DECISION = enPas(1)
const PAS_REPLACEMENT = enPas(5)
/** Tous les combien de pas la foule arrêtée se recompte. */
const PAS_DE_FOULE = enPas(0.5)
/** Où le sol d'une case d'une dune se cherche ; et ce qu'un ennemi s'élève au plus vite (m/s), et ce qui l'en fait retomber (m/s²). */
const SOUS_UNE_CASE = { x: 0.25, y: 0.7, z: 0.25 }
const [MONTEE, PESANTEUR] = [3, 14]
/** Freiné sous cette part de son allure par ceux de devant, il est bloqué ; au-dessus de la seconde, il repart. */
const [COINCE, REPART] = [0.4, 0.8]
/** Ce que compte pour chaque type le temps de casser une construction (#125) : la brute n'y voit presque pas d'obstacle, le boss aucun. */
const MALUS: Partial<Record<TypeEnnemi, number>> = { brute: 0.05, boss: 0 }
/** Sur place depuis ce temps derrière un pêcheur, dans un passage étroit, un ennemi le fait avancer. */
const BLOQUE = enPas(1)
const DEPLACEMENT_MINIMAL = 0.5
/** Durée pendant laquelle un ennemi touché par une balle, ou une barricade frappée, marque le coup. */
export const PAS_MARQUE = 6
/**
 * L'angle, autour de l'axe horizontal de sa vue, dans lequel le joueur voit un ennemi : 65 degrés (amendement 1 de la spec E2).
 * Il couvre le champ de la caméra, 75 degrés à la verticale (`CHAMP` d'affichage.ts), jusqu'à un écran 21:9, où le bord de l'image
 * est à 61 degrés de l'axe.
 */
export const ANGLE_DE_VUE = (65 * Math.PI) / 180

interface Corps {
  x: number
  z: number
  /** Hauteur des pieds. */
  pieds: number
}

/** Le joueur et l'axe horizontal de sa vue : le lacet de ses commandes du pas. Le tangage ne compte pas. */
export type Regard = Corps & { lacet: number; /** Sa place parmi les joueurs ; sans lui, 0. */ rang?: number; /** Faux : il est en l'air. Sans lui : au sol. */ auSol?: boolean; /** Hauteur de ses yeux, plus bas accroupi. Sans elle : debout. */ yeux?: number; /** Déjà pris, dans un filet ou au grappin. */ pris?: boolean; /** Le grappin du boss est dehors : en vol, ou accroché à lui. */ grappin?: boolean }

/** Où et sous quel type un ennemi est posé. */
export interface Depart extends Omit<Corps, 'pieds'> {
  type: TypeEnnemi
  /** Sans elle, le sol : 0. */
  pieds?: number
}

export interface EtatEnnemi extends Corps {
  /** Son rang d'apparition dans la partie : il le garde jusqu'à sa mort. */
  id: number
  type: TypeEnnemi
  /** Points de vie restants. */
  vie: number
  /** Il donne le signal : son coup tombe à la fin. */
  signal: boolean
  /** La barricade que vise son signal en cours, ou sinon celle qu'il a choisi de casser ; null : le joueur. */
  vise: string | null
  /** Il vient d'être touché par une balle. */
  touche: boolean
  /** Il ne se tient plus : repoussé, une jambe arrachée, ou pas encore relevé. S'il se déplace, ce n'est pas de lui-même. Absent : il va où il veut. */
  sonne?: true
  /** Tombé sans mourir : à terre, fauché ou soufflé, puis il se relève. Absent : debout. */
  renverse?: Renverse
  /** Il saute d'un étage, grimpe (et tombe, s'il y est touché) ou se glisse dans un petit trou : pour son mouvement. null : au sol. */
  passage: 'saut' | 'grimpe' | 'trou' | null
  /** Un pêcheur seulement : il balance son filet avant de le lancer, puis le reprend ; null : il l'a sur l'épaule. Le boss, lui, balance son `grappin`. */
  geste?: 'balance' | 'reprise' | 'grappin' | null
  /** Les membres qu'il a perdus ; sans jambe, il rampe. Absent : il est entier. */
  perdus?: readonly Membre[]
  /** Un revenant : le numéro (`id`) qu'il avait avant de mourir. */
  revenu?: number
  /** Le boss seulement : les plaques qu'il a encore. Lui et le dragon : vers où il est tourné (radians autour de y, 0 : +z). */
  plaques?: Plaque[]
  cap?: number
  /** En coop : le rang du joueur qu'il poursuit. */
  proie?: number
}
/** Son coup se prépare contre ce joueur, pas contre une pièce ni un coéquipier. */
export const contreLui = (e: Pick<EtatEnnemi, 'signal' | 'vise' | 'proie'>, rang: number) => e.signal && e.vise === null && (e.proie ?? rang) === rang

/** Une barricade telle que la partie la donne aux ennemis à chaque pas : son emplacement, sa solidité (0 : l'emplacement est vide) et son état. */
export interface Barricade {
  nom: string
  solidite: number
  etat: 'vide' | 'intacte' | 'abimee'
  /** Ce que le joueur a posé là, une pièce sortie d'un kit seulement : une tourelle attire les ennemis plus près d'elle que de lui. */
  sorte?: SorteDePiece
}

/** À portée de coup d'une barricade : du bord de l'ennemi à son volume, au sol, et au même niveau qu'elle. */
function aPorteeDuVolume(ennemi: Corps, rayon: number, volume: Volume, portee: number): boolean {
  return distanceAuVolume(ennemi, volume) <= rayon + portee && Math.abs(ennemi.pieds - (volume.centre[1] - volume.taille[1] / 2)) <= ECART_HAUTEUR
}

/**
 * À portée : du bord de l'ennemi au centre du joueur, au sol ; 1,5 m au plus entre leurs pieds ; rien sur le rayon lancé vers le
 * centre du joueur depuis le bas du corps de l'ennemi, à un rayon du sol comme à E2.
 */
export function aPortee(ennemi: Corps, rayon: number, joueur: Corps, portee: number, lancerRayon: Physique['lancerRayon']): boolean {
  const sol = Math.hypot(joueur.x - ennemi.x, joueur.z - ennemi.z)
  if (sol > rayon + portee || Math.abs(joueur.pieds - ennemi.pieds) > ECART_HAUTEUR) return false
  const de: Triplet = [ennemi.x, ennemi.pieds + rayon, ennemi.z]
  const vers: Triplet = [joueur.x - de[0], joueur.pieds + HAUTEUR_JOUEUR / 2 - de[1], joueur.z - de[2]]
  const longueur = Math.hypot(...vers)
  return longueur === 0 || lancerRayon(de, [vers[0] / longueur, vers[1] / longueur, vers[2] / longueur], longueur) === null
}

/** Chaque ennemi que le joueur recoupe en hauteur : la direction au sol vers son axe, sa distance, et ce que la règle en dit. */
function* barrages(joueur: Corps, ennemis: (Corps & { type: TypeEnnemi; perdus?: readonly Membre[] })[]) {
  for (const e of ennemis) {
    const { rayon } = TYPES[e.type]
    if (joueur.pieds >= e.pieds + hauteurDe(e) || joueur.pieds + HAUTEUR_JOUEUR <= e.pieds) continue
    const distance = Math.hypot(e.x - joueur.x, e.z - joueur.z)
    if (distance === 0) continue // exactement dans l'axe : toute direction l'en éloigne
    const libre = RAYON_JOUEUR + rayon + MARGE_BARRAGE
    yield {
      versX: (e.x - joueur.x) / distance,
      versZ: (e.z - joueur.z) / distance,
      distance,
      /** Ce dont le joueur peut encore s'approcher de l'axe. */
      permis: Math.max(0, distance - libre),
      // La distance à l'axe sous laquelle un déplacement ne doit pas l'amener : celle de la règle, tolérance prise sur la marge ;
      // déjà plus près, sa distance d'avant, sans tolérance : sinon il gagnerait la tolérance à chaque pas.
      plancher: Math.min(distance, libre - TOLERANCE_BARRAGE),
    }
  }
}

/**
 * Les ennemis barrent (spec E2, « Joueur ») : rend le déplacement au sol à demander à la physique pour que le déplacement
 * réel du joueur, celui que `prevoir` rend pour une demande, ne l'amène pas à moins de la somme des rayons plus 5 cm de l'axe
 * d'un ennemi qu'il recoupe en hauteur, ni plus près de cet axe s'il y est déjà. La règle se juge sur la position d'arrivée, et
 * sur le déplacement réel : le décor dévie le joueur le long d'un mur, et raccourcit son pas en montant une pente.
 * Il glisse le long d'un ennemi, passe par-dessus quand ses pieds sont plus haut que lui, en sort en s'éloignant s'il est dedans.
 */
export function barrer(dx: number, dz: number, joueur: Corps, ennemis: (Corps & { type: TypeEnnemi; perdus?: readonly Membre[] })[], prevoir: (dx: number, dz: number) => { x: number; z: number }): [number, number] {
  const obstacles = [...barrages(joueur, ennemis)]
  /** À partir de cette demande, une demande dont le déplacement réel tient la règle ; aucune : undefined. */
  const chercher = (dx: number, dz: number): [number, number] | undefined => {
    let reel = prevoir(dx, dz)
    // Barré, le joueur ne va pas plus loin que sa demande ne le menait : une demande déviée contre un mur peut grossir.
    const longueur = Math.max(Math.hypot(dx, dz), Math.hypot(reel.x, reel.z)) + TOLERANCE_BARRAGE
    const tient = (m: { x: number; z: number }) => Math.hypot(m.x, m.z) <= longueur && obstacles.every((o) => Math.hypot(o.distance * o.versX - m.x, o.distance * o.versZ - m.z) >= o.plancher)
    // Dévier : retirer du déplacement réel la part qui rapproche trop de chaque ennemi, corriger la demande d'autant, et consulter
    // de nouveau la physique, qui ne rend pas tout ce qu'on lui demande (en montant une rampe, les quatre cinquièmes ; contre
    // un mur, ce qui le longe).
    for (let tour = 0; tour < TOURS_BARRAGE && !tient(reel); tour++) {
      let { x, z } = reel
      // À chaque passage, chaque ennemi rend ce qu'il avait retiré puis retire ce qu'il faut : retirer pour l'un puis pour
      // l'autre sans rien rendre ne laisserait rien d'un déplacement qui longe l'un jusqu'à la marge de l'autre.
      const retire = obstacles.map(() => 0)
      for (let passage = 0; passage < TOURS_BARRAGE; passage++)
        for (const [i, o] of obstacles.entries()) {
          x += retire[i]! * o.versX
          z += retire[i]! * o.versZ
          retire[i] = Math.max(0, x * o.versX + z * o.versZ - o.permis)
          x -= retire[i]! * o.versX
          z -= retire[i]! * o.versZ
        }
      dx += x - reel.x
      dz += z - reel.z
      reel = prevoir(dx, dz)
    }
    if (tient(reel)) return [dx, dz]
    // Dévier n'a pas suffi : un mur ou un autre ennemi ramène le joueur vers celui-ci. Raccourcir le dernier essai, à la plus
    // grande de ces parts qui tienne : celle qui l'amène à la distance permise si son trajet est droit, ou son début, moitié,
    // quart ou huitième (il glisse le long de l'ennemi jusqu'au mur).
    const part = Math.min(...obstacles.map((o) => o.permis / Math.max(o.permis, reel.x * o.versX + reel.z * o.versZ, 1e-9)))
    for (const p of [part, 1 / 2, 1 / 4, 1 / 8].sort((a, b) => b - a)) if (p > 0 && tient(prevoir(dx * p, dz * p))) return [dx * p, dz * p]
  }
  // Dernier recours : ne pas bouger au sol ce pas-là. Cette demande nulle est déviée elle aussi : sur une pente, la physique fait
  // glisser le joueur immobile de quelques centièmes de millimètre par pas, vers l'ennemi s'il est en contrebas.
  return chercher(dx, dz) ?? chercher(0, 0) ?? [0, 0]
}

/**
 * La grille des points que le joueur peut voir d'un ennemi qui apparaîtrait. Elle couvre la silhouette du plus gros type d'ennemi (les autres sont dedans) : neuf points sur sa largeur, un tous les 30 cm sur sa hauteur,
 * le dernier à un centimètre sous son sommet : une tête qui dépasse d'un muret compte.
 */
export const GRILLE_VUE = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].flatMap((s) =>
  Array.from({ length: Math.ceil(HAUTEUR_HAUTE / 0.3) }, (_, rang) => ({ cote: s * RAYON_LARGE, hauteur: Math.min((3 * rang + 1.5) / 10, HAUTEUR_HAUTE - 0.01) })),
)

/**
 * Distance à laquelle le rayon (direction unitaire) entre dans le cylindre debout sur ces pieds, ou null s'il le manque.
 * Derrière le tireur : manqué. Le tireur dedans : touché à bout portant.
 */
function distanceCylindre(origine: Triplet, direction: Triplet, pieds: Triplet, rayon: number, hauteur: number): number | null {
  const [x, y, z] = [origine[0] - pieds[0], origine[1] - pieds[1], origine[2] - pieds[2]]
  const [dx, dy, dz] = direction
  // Le rayon est dans le cylindre tant qu'il est à la fois entre ses deux bouts et dans son disque vu de dessus.
  let [entree, sortie] = [0, Infinity]
  if (Math.abs(dy) < 1e-9) {
    if (y < 0 || y > hauteur) return null
  } else {
    const [a, b] = [-y / dy, (hauteur - y) / dy]
    ;[entree, sortie] = [Math.max(entree, Math.min(a, b)), Math.min(sortie, Math.max(a, b))]
  }
  const auSol = dx ** 2 + dz ** 2
  if (auSol < 1e-12) {
    if (x ** 2 + z ** 2 > rayon ** 2) return null
  } else {
    const demi = x * dx + z * dz
    const delta = demi ** 2 - auSol * (x ** 2 + z ** 2 - rayon ** 2)
    if (delta < 0) return null
    ;[entree, sortie] = [Math.max(entree, (-demi - Math.sqrt(delta)) / auSol), Math.min(sortie, (-demi + Math.sqrt(delta)) / auSol)]
  }
  return entree <= sortie ? entree : null
}

/** Distance entre deux ennemis, d'axe à axe, l'écart de leurs pieds compris : l'un peut passer sous le pont où marche l'autre. */
export function entreCentres(a: { type: TypeEnnemi; corps: Corps }, b: { type: TypeEnnemi; corps: Corps }): number {
  return Math.hypot(a.corps.x - b.corps.x, a.corps.pieds - b.corps.pieds, a.corps.z - b.corps.z)
}

/** Ce que la horde sait d'un joueur, à part pour chacun. */
interface Suivi {
  /** Où il touchait le sol pour la dernière fois : en l'air, tout se juge là, et sauter sur place ne déplace rien. */
  quitte: Corps | null
  /** Le point du sol des ennemis où ils vont quand il n'est pas dessus ; null : il y est, la règle de E2 reste seule. */
  auPlusPres: Point | null
  juge: { ou: Corps; pas: number } | null
  acces: ReturnType<typeof creerAcces>
}
/** En coop, il ne quitte son joueur que pour un autre nettement plus près : cette part de la distance. */
const PLUS_PRES = 0.7
/** Les pas gardés en mémoire pour juger le tir d'un invité sur ce que son écran montrait : deux tiers de seconde. */
export const MEMOIRE = 40

interface Ennemi {
  id: number
  /** Le rang du joueur qu'il poursuit ; null : pas encore choisi. */
  proie: number | null
  type: TypeEnnemi
  agent: Agent
  /** Il est des derniers de la vague : il se hâte. */
  presse: boolean
  /** Il est pris dans des barbelés. */
  gene: boolean
  /** De 1 à presque 0 : ce que celui de devant lui laisse de son allure. */
  frein: number
  corps: Corps
  vie: number
  /** Sa vie en arrivant, ce que ses bras et ses jambes ont pris depuis, les membres qu'il a perdus, et les pas qu'il lui reste à s'en remettre. */
  vieDeDepart: number
  subis: Record<Zone, number>
  perdus: readonly Membre[]
  /** Ceux que les coups de ce pas lui arrachent : il les perd au pas suivant, sans quoi les derniers plombs d'un même tir passeraient au-dessus de lui. */
  perdra: Membre[]
  /** Un revenant : le numéro qu'il avait. */
  revenu?: number
  sonne: number
  /** Renversé : comment, et depuis combien de pas. `fauche` : il l'a déjà été dans sa course, il ne le sera plus. */
  renverse?: Renverse
  aTerre: number
  fauche: boolean
  /** Ce qu'il avance (m/s), au dernier pas. */
  va: number
  /** Il sort de l'eau : d'où, au pied du bord, et depuis combien de pas ; sa place l'attend sur les planches. */
  hisse: { x: number; z: number; pas: number } | null
  signal: number
  /** Vers où il est tourné, en radians autour de y (0 : +z) : là où il avance, ou le joueur quand il s'arrête. Dit où est sa tête. */
  cap: number
  /** Ce que vise le signal en cours : une barricade, ou le joueur (null). */
  signalSur: string | null
  /** Son signal en cours a commencé au plus près du joueur hors d'atteinte : son coup portera à l'allonge. */
  allonge: boolean
  repos: number
  marque: number
  /** Il monte, descend ou tombe le long d'un mur : même une jambe en moins, il y est droit. À la crête et au pied, il rampe, comme à l'image (src/goules/grimpe.ts). */
  dresse: boolean
  /** Dernier endroit d'où il a bougé de 0,5 m, et depuis combien de pas. */
  repere: { x: number; z: number }
  pasSurPlace: number
  /** Détour ou destruction : la barricade qu'il a choisi de casser et le point d'où il la frappe ; null, il va au joueur. */
  cible: { barricade: string; attaque: Point } | null
  /** Pris dans la foule : depuis combien de pas, et la construction à portée de bras sur laquelle il se rabat en attendant. */
  coince: number
  /** De combien il est monté sur les morts (m), et à quelle allure il en redescend (m/s). */
  surLeTas: number
  descend: number
  /** Devant un rebord de sa dune, il se hisse au lieu d’avancer. */
  grimpe: boolean
  rabat: string | null
  /** Bloqué, il casse sa cible sans plus comparer le détour, tant que le joueur reste où il était alors ; null : pas bloqué. */
  bute: { x: number; z: number } | null
  /** Pas avant sa prochaine comparaison du détour et de la percée. */
  decision: number
  /** Ce qu'il attaque à ce pas : une barricade par son nom, le joueur (null), ou rien (undefined). */
  attaque?: string | null
  /** Le dernier point que la navigation a accepté comme but. */
  but: Point | null
  /** L'accès par où il vient, compté pour partager les autres ; `vias` : où il va d'abord, l'un après l'autre ; vide quand il y est passé. */
  acces: Acces | null
  vias: Point[]
  /** Combien de fois il a déjà choisi un accès ; un grimpeur recompte quand le joueur s'installe ailleurs, là. */
  detours: number
  installe: Point | null
  /** Un pêcheur : les pas qu'il reste à son balancement, puis à la reprise de son filet ; et s'il tient sa place, d'où il peut lancer. */
  balance: number
  reprise: number
  enPlace: boolean
  /** Le boss : ce qu'il reste à chacune de ses plaques encore debout. */
  plomb?: Map<Plaque, number>
  /** Il porte quelque chose : la partie dit où il est à chaque pas. */
  tenu: (Corps & { cap: number }) | null
  /** Son allure, imposée (m/s) : il traîne quelqu'un, ou mène le dragon. */
  impose: number | null
  /** Rien ne le blesse. */
  garde: boolean
  /** La hallebarde ou une explosion le repousse : ce qu'il lui reste à reculer (m), et vers où. */
  recul: { reste: number; dx: number; dz: number } | null
}

/**
 * @param hasard Tire au sort la place de chaque apparition.
 * @param emplacements Le volume de chaque barricade du décor, par son nom.
 * @param forces Ce qu'un coup de chaque type retire à une barricade : sert à estimer le temps d'une percée. Et son allure, si le préréglage en change.
 */
export type Ennemis = ReturnType<typeof creerEnnemis>
/** Celui qu'un ennemi peut prendre pour cible à la place du joueur (#121) : ceux qui l'assiègent, et `combien` d'autres au plus, plus près de lui que du joueur. */
export interface Leurre extends Corps {
  assiegeants: ReadonlySet<number>
  combien: number
}
/** Ce que vise un ennemi qui s'en prend à lui, à la place du nom d'une barricade. */
export const COMPAGNON_VISE = 'compagnon'
/** Ce que la partie désigne à un ennemi à la place du joueur (#123) : un survivant, une issue, des pétards. `droit` : rien ne l'en détourne. */
export interface Cible extends Corps {
  nom: string
  droit?: true
}
/** D'où il l'attire (m). */
const ATTIRE = 6

const tous = <T extends object>(un: T | readonly T[]) => (Array.isArray(un) ? un : [un]) as readonly T[]

export function creerEnnemis(
  navigation: Navigation,
  lancerRayon: Physique['lancerRayon'],
  hasard: () => number,
  emplacements: Record<string, Volume> = {},
  forces?: Record<TypeEnnemi, { degats: number; vitesse?: number }>,
  /** À combien du joueur ils apparaissent, au moins (m). */
  auMoins = AU_MOINS,
) {
  /** Les ennemis en jeu, dans l'ordre de leur apparition. */
  const horde: Ennemi[] = []
  /** Les grimpeurs tués au mur, d'où ils tombent et depuis combien de pas. */
  let chutes: (Corps & { pas: number })[] = []
  let apparus = 0
  /** Les états des barricades au pas précédent : quand l'un change, chaque ennemi compare de nouveau détour et percée. */
  let etats = ''
  let dressees = ''
  const dunes = creerDunes((p) => navigation.sol(p, SOUS_UNE_CASE, true)?.y ?? null, lancerRayon)
  /** Les pièces debout rouvertes aux ennemis parce qu'une dune en approche le haut. */
  const escaladees = new Set<string>()
  /** Le numéro du pas en cours, et pour chaque cible (une barricade par son nom, le joueur : null) le dernier pas où un ennemi l'attaquait. */
  let pas = 0
  const attaquee = new Map<string | null, number>()
  const suivis = new Map<number, Suivi>()
  /** Celui du joueur dont on parle. */
  let suivi!: Suivi
  function suivre(rang = 0) {
    suivi = suivis.get(rang) ?? { quitte: null, auPlusPres: null, juge: null, acces: creerAcces(navigation) }
    suivis.set(rang, suivi)
  }
  suivre()
  /** Où étaient les ennemis à la fin des derniers pas, en coop seulement. */
  const passe: Map<number, Pick<Ennemi, 'corps' | 'cap' | 'dresse' | 'renverse'>>[] = []
  /**
   * Ceux qui se partagent les accès du joueur : pas la brute ni le boss, qui vont droit (GDD), ni les derniers de la vague, qui se pressent.
   * L'échafaudeur, même dernier, cherche le dos du joueur (#102).
   */
  const seRepartit = ({ type }: { type: TypeEnnemi }) => type === 'echafaudeur' || (type !== 'brute' && type !== 'boss' && type !== 'dragon' && horde.length > DERNIERS)
  /** Ce point est hors du champ du joueur, en plan. */
  const horsDuChamp = ({ x, z, lacet }: Regard, p: { x: number; z: number }) => -Math.sin(lacet) * (p.x - x) - Math.cos(lacet) * (p.z - z) <= Math.cos(ANGLE_DE_VUE) * Math.hypot(p.x - x, p.z - z)
  /** La ligne de vue d'un coup : un pavé du décor l'arrête, une barricade debout aussi. */
  const vue: Physique['lancerRayon'] = (origine, direction, portee) => lancerRayon(origine, direction, portee, true)
  const point = (c: Corps): Point => ({ x: c.x, y: c.pieds, z: c.z })

  /** Rien, ni pavé ni barricade debout, entre la tête d'un ennemi posé là et le milieu du corps du joueur. */
  const teteLibre = (pieds: Point, joueur: Corps) => {
    const de: Triplet = [pieds.x, pieds.y + TETE, pieds.z]
    const [dx, dy, dz] = [joueur.x - de[0], joueur.pieds + HAUTEUR_JOUEUR / 2 - de[1], joueur.z - de[2]]
    const longueur = Math.hypot(dx, dy, dz)
    return longueur < 1e-6 || vue(de, [dx / longueur, dy / longueur, dz / longueur], longueur) === null
  }
  /** Relié au reste de leur sol, toutes surfaces marquées ouvertes : le dessus d'un toit ou d'une caisse n'est pas le sol des ennemis. */
  // Cherché depuis le point : sur l'îlot d'un toit ou d'une caisse la recherche s'épuise tout de suite, alors que depuis l'autre bout
  // elle parcourait tout le quartier avant d'échouer (20 ms par pas sur le toit de la halle, relecture du ticket #47).
  const relie = (p: Point) => !navigation.places[0] || navigation.chemin(p, navigation.places[0], true) !== null
  /** Juge où est le joueur : sur le sol des ennemis, ou hors de ce sol, avec le point où ils iront. */
  function juger(joueur: Regard) {
    if (joueur.auSol !== false || !suivi.quitte) suivi.quitte = { x: joueur.x, z: joueur.z, pieds: joueur.pieds }
    const { quitte, juge } = suivi
    if (juge && pas - juge.pas < REJUGER.pas && Math.hypot(quitte.x - juge.ou.x, quitte.pieds - juge.ou.pieds, quitte.z - juge.ou.z) < REJUGER.distance) return
    suivi.juge = { ou: quitte, pas }
    const ici = point(quitte)
    // Le sol au pied d'une barricade debout, fermé aux ennemis, reste leur sol : `decider` dit s'ils l'y atteignent.
    const dessous = navigation.sol(ici, SUR_LE_SOL, true)
    const surLeSien = dessous !== null && relie(dessous)
    // Sauf entre deux pièces, ou une pièce et un mur, trop serrées pour eux : rien d'ouvert à un mètre. D'un bout du passage, ils tendent le bras.
    if (surLeSien && navigation.sol(ici, SUR_LE_SOL)) return void (suivi.auPlusPres = null)
    // Les points du sol des ennemis autour de lui, sur deux tranches de hauteur : son niveau, puis celui d'en dessous.
    const { plan, dessous: bas, dessus, maille } = RECHERCHE
    const tranches = [{ y: ici.y + (dessus - 1.5) / 2, demi: (dessus + 1.5) / 2 }, { y: ici.y - (bas + 1.5) / 2, demi: (bas - 1.5) / 2 }]
    const candidats: { p: Point; distance: number }[] = []
    for (let x = -plan; x <= plan; x += maille)
      for (let z = -plan; z <= plan; z += maille) {
        if (Math.hypot(x, z) > plan) continue
        for (const { y, demi } of tranches) {
          const p = navigation.sol({ x: ici.x + x, y, z: ici.z + z }, { x: maille / 2, y: demi, z: maille / 2 })
          if (p) candidats.push({ p, distance: Math.hypot(p.x - ici.x, p.y - ici.y, p.z - ici.z) })
        }
      }
    // Le plus proche d'où la tête d'un ennemi le voit : jamais un point derrière un mur. Sans aucun, la règle de E2 reste seule.
    suivi.auPlusPres = candidats.sort((a, b) => a.distance - b.distance).find(({ p, distance }) => (!surLeSien || distance <= AU_BOUT_DU_PASSAGE) && teteLibre(p, quitte) && relie(p))?.p ?? null
  }

  /** Le sol à un mètre de cette pièce, d'abord du côté de `depuis`, puis tout autour : le plus proche peut être un trou entre deux pièces. */
  function* abords({ centre: [cx, , cz], ...reste }: Volume, depuis: { x: number; z: number }, y: number, demi = ECART_HAUTEUR, aTravers = false) {
    for (const ecart of [0, 1, -1, 2, -2, 3, -3, 4]) {
      const angle = Math.atan2(depuis.x - cx, depuis.z - cz) + (ecart * Math.PI) / 4
      const [dx, dz] = [Math.sin(angle), Math.cos(angle)]
      const [x, , z] = pointDuVolume([cx + 10 * dx, y, cz + 10 * dz], { centre: [cx, y, cz], ...reste })
      const sol = navigation.sol({ x: x + dx, y, z: z + dz }, { x: 0.4, y: demi, z: 0.4 }, aTravers)
      if (sol) yield sol
    }
  }
  /** Ni décor ni mur entre un ennemi debout là et cette pièce : le rayon est à plat, un mètre au-dessus du pied de la pièce. */
  const decouverte = (volume: Volume, { x, z }: { x: number; z: number }) => {
    const haut = volume.centre[1] - volume.taille[1] / 2 + 1
    const [a, , c] = pointDuVolume([x, haut, z], volume)
    const l = Math.hypot(a - x, c - z)
    return l < 1e-6 || lancerRayon([x, haut, z], [(a - x) / l, 0, (c - z) / l], l) === null
  }
  /** À un autre niveau que cette pièce (un escalier, un pont), rien, ni plancher ni mur, entre ses épaules et elle : on ne frappe pas à travers un étage (porteur, 2026-12-31). */
  const sansPlancher = (volume: Volume, { x, z, pieds }: Corps) => {
    const pied = volume.centre[1] - volume.taille[1] / 2
    if (Math.abs(pieds - pied) < 0.4) return true
    const de: Triplet = [x, pieds + 1.3, z]
    const [a, b, c] = pointDuVolume([x, Math.max(pied + 0.4, pieds + 1.3), z], volume)
    const v: Triplet = [a - x, b - de[1], c - z]
    const l = Math.hypot(...v)
    return l < 0.06 || lancerRayon(de, [v[0] / l, v[1] / l, v[2] / l], l - 0.05) === null
  }
  /**
   * D'où une goule peut frapper cette tourelle, sans mur entre elles, au niveau de son pied.
   */
  function* abordsDeLaTourelle(volume: Volume, depuis: { x: number; z: number }) {
    const pied = volume.centre[1] - volume.taille[1] / 2
    // Les huit mêmes points d'où que vienne la goule, ceux que vérifie la pose : au bord du vide, un angle entre deux n'en trouverait aucun.
    const huitieme = Math.PI / 4
    const cap = Math.round(Math.atan2(depuis.x - volume.centre[0], depuis.z - volume.centre[2]) / huitieme) * huitieme
    depuis = { x: volume.centre[0] + Math.sin(cap), z: volume.centre[2] + Math.cos(cap) }
    for (const sol of abords(volume, depuis, pied, 0.4, true)) if (decouverte(volume, sol)) yield sol
  }
  /**
   * La tourelle que cet ennemi rejoint par un trajet plus court que `limite` (S14), et ce qu'il casse pour cela : elle, ou la pièce qui
   * lui barre le chemin si le détour est plus long à marcher. null : aucune.
   */
  function versUneTourelle(p: Ennemi, limite: number, debout: Map<string, Barricade>): Ennemi['cible'] {
    const boss = p.type === 'boss'
    let choix: Ennemi['cible'] = null
    for (const { nom, sorte } of debout.values()) {
      if (sorte !== 'tourelle') continue
      for (const attaque of abordsDeLaTourelle(emplacements[nom]!, p.corps)) {
        const percee = navigation.percee(sousLui(p), attaque, prixPour(p, debout), TYPES[p.type].allure)
        if (!percee) continue
        if (percee.longueur < limite) {
          limite = percee.longueur
          const [premiere] = percee.fermees
          const { arrivee } = percee
          // Le détour finit au point ouvert le plus proche : il ne compte que si elle s'y frappe, pas de l'autre côté d'une barricade.
          const touche = arrivee === undefined || (arrivee !== null && aPorteeDuVolume({ x: arrivee.x, z: arrivee.z, pieds: arrivee.y }, TYPES[p.type].rayon, emplacements[nom]!, TYPES[p.type].portee))
          const detour = touche && premiere && premiere !== nom ? navigation.cout(sousLui(p), attaque, TYPES[p.type].allure) : null
          const contourne = !boss && detour !== null && detour / vitesseDe(p) <= tempsDeLaPercee(p, percee, debout)
          choix = !premiere || contourne ? { barricade: nom, attaque } : percee.attaque && { barricade: premiere, attaque: percee.attaque }
        }
        break
      }
    }
    return choix
  }
  /** Les secondes que compte cet ennemi pour casser cette construction, avec ceux qui la frappent déjà. */
  function tempsDeCasse(p: Ennemi, nom: string, debout: Map<string, Barricade>) {
    const piece = debout.get(nom)
    if (!piece) return 0
    const aDeux = 1 + horde.filter((q) => q !== p && q.attaque === nom).length
    const seul = pasPourDetruire(piece.solidite, coupSur(piece.sorte, p.type, (forces?.[p.type].degats ?? 0) * partDuCoup(p.perdus))) * PAS
    // Borné : un coup qui ne retire rien donnerait un temps infini, et la recherche de chemin, un prix indéfini, ne finirait jamais.
    return (Math.min(2e4, seul) / aDeux) * (MALUS[p.type] ?? 1)
  }
  /** Le même temps en mètres courus, l'unité des chemins. */
  const prixPour = (p: Ennemi, debout: Map<string, Barricade>) => (nom: string) => tempsDeCasse(p, nom, debout) * vitesseDe(p)
  /** Les secondes que met cet ennemi à prendre ce chemin en cassant ce qui le ferme. */
  const tempsDeLaPercee = (p: Ennemi, { cout, fermees }: { cout: number; fermees: string[] }, debout: Map<string, Barricade>) =>
    fermees.reduce((temps, nom) => temps + tempsDeCasse(p, nom, debout), cout / vitesseDe(p))

  /**
   * Détour ou destruction (spec E2, #125) : tout chemin a un coût, en secondes de sa marche. Le détour, où toute barricade debout est
   * infranchissable, contre la percée, le chemin le moins cher à travers elles, chacune au temps de la casser. La foule arrêtée alourdit les
   * deux. Le moins cher des deux ; à égalité, le détour ; sans détour, il casse. Le joueur collé à une barricade, le détour finit au point ouvert le plus proche de lui : il ne
   * compte que si l'ennemi l'y touche, sinon une barricade en travers d'un coin rendrait le joueur intouchable. Sans chemin du
   * tout (joueur en l'air, hors du maillage), il garde sa dernière cible.
   * Le boss va d'abord à la tourelle debout la plus proche, où qu'elle soit (#89) ; sans tourelle, il va comme la brute.
   * La brute compare aussi, mais casser ne lui coûte presque rien (`MALUS`) : elle ne contourne que si c'est à quelques pas. Le boss va tout droit,
   * sauf le joueur collé à une pièce, du même côté que lui, qu'il atteint donc sans rien traverser.
   */
  function decider(p: Ennemi, joueur: Regard, debout: Map<string, Barricade>) {
    choisirSaCible(p, joueur, debout)
    const { acces } = suivi
    const [ici, la, { allure }] = [sousLui(p), suivi.auPlusPres ?? point(joueur), TYPES[p.type]]
    const direct = navigation.chemin(ici, la, false, allure)
    if (p.cible || !seRepartit(p)) p.acces = null // il va au plus court : il ne compte pour aucun accès
    if (p.cible || !seRepartit(p) || direct === null) return void (p.vias = [])
    // En route vers une ouverture, il est près du joueur par le mur bien avant d'y être : il ne la quitte que si le joueur est à deux pas de lui.
    const vaOuvrir = p.acces?.par && p.vias.length > 0
    if (vaOuvrir ? Math.hypot(la.x - ici.x, (la.y - ici.y) * 2, la.z - ici.z) < TOUT_PRES / 3 : direct < TOUT_PRES) return void (p.vias = [])
    if (p.acces && acces.encore(allure, p.acces)) return
    const installe = allure === 'grimpe' ? acces.installe(allure) : null
    if (installe && installe !== p.installe) [p.installe, p.detours] = [installe, 0]
    // Le joueur qui court change d'accès sans cesse : sans fin, le suivre de détour en détour le mettrait à l'abri.
    const choix = p.detours >= DETOURS_AU_PLUS ? null : acces.choisir(allure, ici, la, direct, horde.flatMap((q) => (q !== p && q.acces ? [q.acces] : [])), (d) => horsDuChamp(joueur, d))
    p.acces = choix?.acces ?? null
    p.vias = choix?.vias ?? []
    if (choix) p.detours++
  }
  function choisirSaCible(p: Ennemi, joueur: Corps, debout: Map<string, Barricade>, pres = suivi.auPlusPres, detourne = true) {
    if (p.bute && Math.hypot(joueur.x - p.bute.x, joueur.z - p.bute.z) < BOUGE && p.cible && debout.has(p.cible.barricade) && autour(p.cible.barricade, joueur)) return
    p.bute = null
    // Le joueur hors de leur sol, c'est au point au plus près qu'ils vont.
    if (pres) joueur = { x: pres.x, z: pres.z, pieds: pres.y }
    const percee = navigation.percee(sousLui(p), point(joueur), prixPour(p, debout), TYPES[p.type].allure)
    if (!percee) return
    // Une tourelle plus près de lui que le joueur, en marchant (S14) : il s'en prend à elle. La brute ne se détourne pas.
    const droit = p.type === 'boss'
    const tourelle = p.type === 'brute' || p.type === 'dragon' || !detourne ? null : versUneTourelle(p, p.type === 'boss' ? Infinity : percee.longueur, debout)
    if (tourelle) return void (p.cible = tourelle)
    const [premiere] = percee.fermees
    if (!premiere || !percee.attaque) return void (p.cible = null)
    const { rayon, portee } = TYPES[p.type]
    const { arrivee } = percee
    const touche = arrivee === undefined || (arrivee !== null && aPortee({ x: arrivee.x, z: arrivee.z, pieds: arrivee.y }, rayon, joueur, portee, vue))
    const detour = touche ? navigation.cout(sousLui(p), point(joueur), TYPES[p.type].allure) : null
    const memeCote = arrivee !== undefined && percee.fermees.length === 1 && detour !== null && detour <= percee.cout + MEME_COTE
    const contourne = droit ? memeCote : detour !== null && detour / vitesseDe(p) <= tempsDeLaPercee(p, percee, debout)
    p.cible = contourne ? null : { barricade: premiere, attaque: percee.attaque }
  }

  const autour = (barricade: string, { x, z, pieds }: Corps) => {
    const [a, b, c] = pointDuVolume([x, pieds, z], emplacements[barricade]!)
    return Math.hypot(a - x, b - pieds, c - z) <= AUTOUR_DU_JOUEUR
  }
  /**
   * La barricade que casse un ennemi arrêté sans rien pouvoir frapper : la plus proche de lui, près du joueur et qu'il peut
   * rejoindre. Le détour ou la percée peuvent finir à quelques centimètres de la portée, ou manquer : il ne reste pas planté là.
   */
  function buter(p: Ennemi, joueur: Corps, debout: Map<string, Barricade>): boolean {
    const proches = [...debout.keys()].filter((nom) => autour(nom, joueur)).sort((a, b) => distanceAuVolume(p.corps, emplacements[a]!) - distanceAuVolume(p.corps, emplacements[b]!))
    for (const barricade of proches)
      for (const attaque of abords(emplacements[barricade]!, p.corps, sousLui(p).y)) {
        if (navigation.chemin(sousLui(p), attaque, false, TYPES[p.type].allure) === null) continue
        ;[p.cible, p.bute] = [{ barricade, attaque }, { x: joueur.x, z: joueur.z }]
        return true
      }
    return false
  }

  /** Vers la construction qu'il frappe. */
  function versLaPiece({ corps: { x, z, pieds }, signalSur, cap }: Ennemi) {
    const volume = emplacements[signalSur!]
    if (!volume) return cap
    const [a, , c] = pointDuVolume([x, pieds, z], volume)
    return Math.hypot(a - x, c - z) < 0.05 ? cap : Math.atan2(a - x, c - z)
  }
  /** La construction que cet ennemi a sous la main, entre lui et ce qu'il poursuit ; null : aucune. */
  function pieceSousLaMain(p: Ennemi, but: { x: number; z: number }, debout: Map<string, Barricade>): string | null {
    const { x, z, pieds } = p.corps
    const { rayon, portee } = TYPES[p.type]
    for (const { nom, sorte } of debout.values()) {
      const volume = emplacements[nom]!
      if (sorte === 'tourelle' || !navigation.estFermee(nom) || !aPorteeDuVolume(p.corps, rayon, volume, portee)) continue
      const [a, , c] = pointDuVolume([x, pieds, z], volume)
      if ((a - x) * (but.x - x) + (c - z) * (but.z - z) > 0 && sansPlancher(volume, p.corps)) return nom
    }
    return null
  }

  /** Ce coup sur cette plaque du boss : elle le prend tout entier, saute si elle n'en peut plus, et il accélère. */
  function surLePlomb(p: Ennemi, plaque: Plaque, coup: number) {
    const reste = p.plomb!.get(plaque)! - coup
    const tombe = reste <= 0
    if (tombe) p.plomb!.delete(plaque)
    else p.plomb!.set(plaque, reste)
    p.agent.presser(allureDe(p))
    return { plaque, tombe }
  }
  const debout = (type: TypeEnnemi) => forces?.[type].vitesse ?? TYPES[type].vitesse
  /** Son allure, hors de toute gêne : debout, ou à terre. */
  const vitesseDe = (p: Ennemi) => (rampe(p) ? Math.max(RAMPER.auMoins, debout(p.type) * RAMPER.part) : debout(p.type))
  const allureDe = (p: Ennemi) => (p.impose !== null ? p.impose : vitesseDe(p) * (p.presse ? HATE : 1) + (p.plomb ? (PLAQUES.length - p.plomb.size) * BOSS.parPlaque : 0)) * (p.gene ? BARBELE.frein : 1) * p.frein

  /** La part des coups que lui laisse un moine debout près de lui. Le boss et le dragon ont leurs propres défenses. */
  const endurci = (p: Ennemi) => (p.type !== 'moine' && p.type !== 'dragon' && p.type !== 'boss' && horde.some((m) => m.type === 'moine' && Math.hypot(m.corps.x - p.corps.x, m.corps.z - p.corps.z) < CLOCHE.rayon && Math.abs(m.corps.pieds - p.corps.pieds) < 3) ? CLOCHE.part : 1)

  /**
   * Cet ennemi reçoit ces dégâts sur cette zone, qui les double si c'est la tête ; à zéro point de vie il meurt et sort du jeu.
   * `de` : le côté d'où vient le coup, depuis son axe ; `surPlomb` : la part qu'en prend une plaque du boss, s'il en a une là : lui n'a rien.
   */
  function blesser(p: Ennemi, zone: Zone, coup: number, de: readonly [number, number], surPlomb: number, facteur = FACTEUR) {
    if (p.garde) return { mort: false, zone, degats: 0, id: p.id, type: p.type, corps: p.corps, perdus: p.perdus, revenu: p.revenu, plomb: null }
    const plaque = p.plomb && plaqueTouchee(zone, de, p.cap)
    if (plaque && p.plomb!.has(plaque)) return { mort: false, zone, degats: 0, id: p.id, type: p.type, corps: p.corps, perdus: p.perdus, revenu: p.revenu, plomb: surLePlomb(p, plaque, coup * surPlomb) }
    const degats = coup * facteur[zone] * endurci(p)
    p.marque = PAS_MARQUE
    p.vie -= degats
    const mort = p.vie <= 0
    if (!mort) {
      p.agent.tomber()
      p.subis[zone] += degats
      arracher(p, zone, p.subis[zone], de)
      if (zone === 'jambes' && !p.fauche && !p.perdra.length && p.va >= RENVERSE.allure && !p.recul && renversable(p)) {
        renverser(p, 'fauche', Math.sin(p.cap), Math.cos(p.cap), p.va * RENVERSE.glisse)
        p.fauche = true
      }
    } else {
      lacher(p)
      p.agent.retirer()
      horde.splice(horde.indexOf(p), 1)
    }
    return { mort, zone, degats, id: p.id, type: p.type, corps: p.corps, perdus: p.perdus, revenu: p.revenu, plomb: null }
  }
  /** Ce qu'il a pris à cet endroit lui coûte peut-être un membre, du côté touché. Jamais le boss, ni un chien. */
  function arracher(p: Ennemi, zone: Zone, subis: number, [x, z]: readonly [number, number]) {
    const membre = p.type === 'boss' || p.type === 'chien' || p.type === 'dragon' || p.tenu ? null : perd([...p.perdus, ...p.perdra], zone, subis, p.vieDeDepart, x * Math.cos(p.cap) - z * Math.sin(p.cap))
    if (membre) p.perdra.push(membre)
  }
  /** Il peut tomber sans mourir : ni les lourds, ni le chien, ni qui rampe, porte quelqu'un, sort de l'eau ou passe quelque part. */
  const renversable = (p: Ennemi) => !['brute', 'boss', 'dragon', 'chien'].includes(p.type) && !p.renverse && !p.garde && !p.hisse && p.tenu === null && !rampe(p) && !p.agent.passage()
  /** Il s'étale, emporté de tant de mètres dans ce sens, et son coup commencé est perdu. */
  function renverser(p: Ennemi, comment: Renverse, dx: number, dz: number, loin: number) {
    Object.assign(p, { renverse: comment, aTerre: 0, sonne: enPas(RENVERSE.terre + RENVERSE.leve), signal: 0, balance: 0, reprise: 0, enPlace: false, recul: { reste: loin, dx, dz } })
  }
  /** Un grimpeur meurt au mur : son corps tombe sur ceux d'en dessous. */
  function lacher(p: Ennemi) {
    const { x, y, z } = sousLui(p)
    dunes.verser(x, z, y, DUNE.mort)
    if (p.agent.passage() === 'grimpe') chutes.push({ ...p.corps, pas: 0 })
  }
  /** Les corps qui tombent d'un mur renversent ceux qu'ils atteignent, le temps d'arriver à leur tête. */
  function ecraser() {
    for (const c of chutes) {
      const tombe = (pas: number) => 4.9 * (pas * PAS) ** 2
      c.pas++
      for (const p of horde) {
        const [dx, dz, haut] = [p.corps.x - c.x, p.corps.z - c.z, c.pieds - p.corps.pieds - hauteurDe(p)]
        const l = Math.hypot(dx, dz)
        if (haut < RENVERSE.haut || l > RENVERSE.pres || tombe(c.pas - 1) > haut || tombe(c.pas) <= haut || !renversable(p)) continue
        if (vue([p.corps.x, c.pieds - haut, p.corps.z], [0, 1, 0], haut) === null) renverser(p, 'souffle', l > 1e-3 ? dx / l : 1, l > 1e-3 ? dz / l : 0, 0.4)
      }
    }
    chutes = chutes.filter((c) => c.pas < enPas(2))
  }
  /** Le souffle le fait reculer, `force` de 0 à 1, et son coup commencé est perdu. Une brute encaisse sans reculer, comme sous la hallebarde. Le recul s'arrête où finit son sol (`avancer`). */
  function tituber(p: Ennemi, [cx, , cz]: Triplet, force: number) {
    const [dx, dz] = [p.corps.x - cx, p.corps.z - cz]
    const l = Math.hypot(dx, dz) || 1
    if (force === 1 && renversable(p)) return renverser(p, 'souffle', dx / l, dz / l, TITUBE.recul)
    Object.assign(p, { sonne: Math.max(p.sonne, enPas(SONNE * force)), signal: 0, balance: 0, ...(p.type !== 'brute' && { recul: { reste: TITUBE.recul * force, dx: dx / l, dz: dz / l } }) })
  }
  /** Il perd ce que les coups lui ont arraché : il encaisse, et son coup commencé est perdu. */
  function perdre(p: Ennemi) {
    Object.assign(p, { perdus: [...p.perdus, ...p.perdra], perdra: [], sonne: Math.max(p.sonne, enPas(SONNE)), signal: 0, balance: 0, reprise: 0, enPlace: false })
    p.agent.presser(allureDe(p))
  }
  /** D'où il se tient, un pêcheur peut lancer : à portée, et rien entre ses mains et le joueur. Il laisse passer celui qu'il bloque. */
  function tenir(p: Ennemi, joueur: Corps) {
    if (p.perdus.length) return false // il lui faut ses deux bras, et ses jambes
    const de: Triplet = [p.corps.x, p.corps.pieds + FILET.mains, p.corps.z]
    const v: Triplet = [joueur.x - de[0], joueur.pieds + HAUTEUR_JOUEUR / 2 - de[1], joueur.z - de[2]]
    const loin = Math.hypot(...v)
    if (loin > FILET.portee || joueur.pieds - p.corps.pieds > FILET.montee || vue(de, [v[0] / loin, v[1] / loin, v[2] / loin], loin) !== null) return false
    const duJoueur = ({ corps }: Ennemi) => Math.hypot(joueur.x - corps.x, joueur.z - corps.z)
    return !horde.some((q) => q !== p && !q.enPlace && q.attaque === undefined && q.pasSurPlace > BLOQUE && duJoueur(q) > duJoueur(p) && entreCentres(p, q) < TYPES[p.type].rayon + TYPES[q.type].rayon + 0.7)
  }
  /** Le boss peut lancer son grappin au joueur : à bonne distance, à peu près à son niveau, et rien entre eux, ni sur la route du crochet ni sur celle du joueur ramené. */
  function peutAccrocher(p: Ennemi, joueur: Corps) {
    const libre = (duBoss: number, duJoueur: number) => {
      const de: Triplet = [p.corps.x, p.corps.pieds + duBoss, p.corps.z]
      const v: Triplet = [joueur.x - de[0], joueur.pieds + duJoueur - de[1], joueur.z - de[2]]
      const loin = Math.hypot(...v)
      return loin >= GRAPPIN.auMoins && loin <= GRAPPIN.portee && vue(de, [v[0] / loin, v[1] / loin, v[2] / loin], loin) === null
    }
    return Math.abs(joueur.pieds - p.corps.pieds) <= GRAPPIN.ecart && libre(GRAPPIN.mains, HAUTEUR_JOUEUR * 0.6) && libre(GRAPPIN.bas, GRAPPIN.bas)
  }
  const pieds = ({ corps }: Ennemi): Triplet => [corps.x, corps.pieds, corps.z]
  /** Où ce rayon entre dans le corps vu de cet ennemi, et la zone ; null s'il passe à côté. Le corps s'arrête à la tête, montrée ou supposée. */
  function croiser(p: Ennemi, origine: Triplet, direction: Triplet, tetes?: Tetes): { distance: number; zone: Zone } | null {
    const montree = tetes?.get(p.id)
    const bas = (couche(p) || (p.renverse === 'leve' && !!montree)) && !p.dresse
    const tete = montree ?? teteSupposee(p.type, p.cap, bas)
    // Renversé, il tombe où il veut : sa tête dit de quel côté il est couché, et s'il l'est déjà.
    if (bas && (rampe(p) || tete.ecart[1] < A_PLAT)) return croiserCouche(origine, direction, pieds(p), p.type, p.renverse && montree ? Math.atan2(tete.ecart[0], tete.ecart[2]) : p.cap, tete)
    const alaTete = distanceTete(origine, direction, pieds(p), tete)
    const auCorps = distanceCylindre(origine, direction, pieds(p), MESURES[p.type].corps, tete.ecart[1])
    if (alaTete !== null) return { distance: Math.min(alaTete, auCorps ?? Infinity), zone: 'tete' }
    return auCorps === null ? null : { distance: auCorps, zone: zoneDuCorps(origine, direction, pieds(p), p.type) }
  }

  /** Ses pieds sur le sol de la navigation, sous les morts où il marche. */
  const sousLui = (p: Ennemi): Point => ({ x: p.corps.x, y: p.corps.pieds - p.surLeTas, z: p.corps.z })
  /** Le joueur comme les chemins le cherchent : au sol, sous les morts où il se tient, ses yeux où ils sont. */
  const descendu = <T extends Omit<Regard, 'lacet'>>(j: T): T => {
    const haut = dunes.sous(j)
    return haut > 0 ? { ...j, pieds: j.pieds - haut, yeux: (j.yeux ?? HAUTEUR_YEUX) + haut } : j
  }
  /** L'ennemi sur un tas du même étage atteint ce joueur descendu là où il est vraiment, sur les morts lui aussi. */
  const releve = <T extends Corps>(p: Ennemi, joueur: T): T =>
    p.surLeTas > 0 && Math.abs(sousLui(p).y - joueur.pieds) <= ECART_HAUTEUR ? { ...joueur, pieds: joueur.pieds + dunes.hauteur(joueur.x, joueur.z, joueur.pieds, true) } : joueur
  const atteint = (p: Ennemi, joueur: Corps, portee: number) => [joueur, releve(p, joueur)].some((j) => aPortee(p.corps, TYPES[p.type].rayon, j, portee, vue))
  /** Il monte la dune où il est, ou en redescend : il la dévale au pas, et tombe si elle finit net. Devant un rebord, il se hisse avant d'avancer. */
  function gravir(p: Ennemi) {
    const { x, y, z } = p.agent.position()
    const h = p.hisse || p.agent.passage() ? 0 : dunes.hauteur(x, z, y)
    const raide = h > p.surLeTas + 0.25
    if (raide || p.grimpe) p.agent.hisser(raide)
    p.grimpe = raide
    if (h >= p.surLeTas) return void ([p.surLeTas, p.descend] = [Math.min(h, p.surLeTas + MONTEE * PAS), 0])
    p.descend += PESANTEUR * PAS
    p.surLeTas = Math.max(h, p.surLeTas - p.descend * PAS)
  }
  function lire(p: Ennemi) {
    const { x, z } = p.agent.position()
    const y = p.agent.position().y + p.surLeTas
    if (p.hisse) {
      const { duree, hisse, bas } = SORTIE_DE_L_EAU
      const part = p.hisse.pas / enPas(duree)
      const [haut, dessus] = [Math.min(1, part / hisse), Math.max(0, (part - hisse) / (1 - hisse))]
      return void (p.corps = { x: p.hisse.x + (x - p.hisse.x) * dessus, z: p.hisse.z + (z - p.hisse.z) * dessus, pieds: y + bas * (1 - haut) })
    }
    if (p.agent.passage()) return void (p.corps = { x, z, pieds: y })
    // Le maillage de navigation arrondit les hauteurs : les pieds exacts se lisent sur le décor, par un rayon vers le bas. Il part de sous les morts ;
    // dans le mur qu'on escalade, il ne mesure rien.
    const sol = lancerRayon([x, y - p.surLeTas + 1, z], [0, -1, 0], 3)
    p.corps = { x, z, pieds: sol ? y + 1 - sol : y }
  }

  /**
   * Le joueur verrait un ennemi debout là, où qu'il regarde (#112) : un des points de `GRILLE_VUE` n'est caché par aucun mur, plancher ni
   * escalier du quartier. L'arête d'un mur ne cache pas ce qui dépasse. Accroupi derrière un muret, il compte aussi comme debout.
   * shortcut: une fente plus étroite que la grille (18 cm en largeur, 30 en hauteur) peut encore montrer un bout de goule ; à revoir si le quartier en a de telles.
   */
  function voit(joueur: Regard, { x, y: pieds, z }: Point): boolean {
    const vu = (yeux: number, x: number, y: number, z: number) => {
      const v: Triplet = [x - joueur.x, y - joueur.pieds - yeux, z - joueur.z]
      const l = Math.hypot(...v)
      return lancerRayon([joueur.x, joueur.pieds + yeux, joueur.z], [v[0] / l, v[1] / l, v[2] / l], l, 'murs') === null
    }
    // De part et d'autre de la place, en travers de la ligne de vue.
    const d = Math.hypot(x - joueur.x, z - joueur.z) || 1
    const travers = [-(z - joueur.z) / d, (x - joueur.x) / d] as const
    const hauteurs = new Set([HAUTEUR_YEUX, joueur.yeux ?? HAUTEUR_YEUX])
    return [...hauteurs].some((yeux) => GRILLE_VUE.some(({ cote, hauteur }) => vu(yeux, x + travers[0] * cote, pieds + hauteur, z + travers[1] * cote)))
  }

  /** Ceux que le joueur a devant lui, à portée d'un coup et que rien ne cache, du plus proche au plus loin. */
  function sousLaMain(joueur: Regard, portee: number, angle?: number) {
    const yeux: Triplet = [joueur.x, joueur.pieds + (joueur.yeux ?? HAUTEUR_YEUX), joueur.z]
    const auBord = (p: Ennemi) => Math.hypot(p.corps.x - joueur.x, p.corps.z - joueur.z) - TYPES[p.type].rayon
    // Perché sur un tas, il atteint aussi ceux de la pente, qui l'atteignent.
    const bas = descendu(joueur).pieds
    return horde
      .filter((p) => {
        const hauteur = hauteurDe(p)
        if (auBord(p) > portee || bas >= p.corps.pieds + hauteur || joueur.pieds + HAUTEUR_JOUEUR <= p.corps.pieds || !devant(joueur, joueur.lacet, p.corps, angle)) return false
        // Son buste, ou le bas de son corps d'où part son coup à elle (`aPortee`) : au bord d'un auvent, l'un des deux est caché.
        return [hauteur * 0.7, TYPES[p.type].rayon].some((h) => {
          const v: Triplet = [p.corps.x - yeux[0], p.corps.pieds + h - yeux[1], p.corps.z - yeux[2]]
          const l = Math.hypot(...v)
          return l < 1e-6 || vue(yeux, [v[0] / l, v[1] / l, v[2] / l], l) === null
        })
      })
      .sort((a, b) => auBord(a) - auBord(b))
  }

  /** Où apparaît un ennemi de ce type (apparition.ts), caché de tous ces joueurs ; null : nulle part pour l'instant. */
  function placeLibre(type: TypeEnnemi, pour: Regard | readonly Regard[], sauf?: Ennemi, parmi = navigation.places): Corps | null {
    const [joueur, ...autres] = tous(pour)
    // Une pièce posée ferme le sol sous elle ; deux ennemis ne se recoupent pas.
    const libre = (p: Point) => {
      const lui = { type, corps: { x: p.x, z: p.z, pieds: p.y } }
      return horde.every((q) => q === sauf || entreCentres(lui, q) >= TYPES[type].rayon + TYPES[q.type].rayon) && navigation.sol(p, ICI) !== null && autres.every((j) => Math.hypot(p.x - j.x, p.z - j.z) > auMoins)
    }
    const place = choisirPlace(parmi, joueur!, hasard, libre, (p) => [joueur!, ...autres].some((j) => voit(j, p)), auMoins)
    return place && { x: place.x, z: place.z, pieds: place.y }
  }

  /** Le joueur que poursuit cet ennemi : le plus proche ; il n'en change ni pendant un coup, ni pour quelques pas de moins, et repart alors de zéro. */
  function choisirSaProie(p: Ennemi, joueurs: readonly Regard[]) {
    const sien = joueurs.find((j) => (j.rang ?? 0) === p.proie)
    if (sien && (joueurs.length === 1 || p.signal > 0 || p.balance > 0 || (p.type === 'boss' && sien.grappin))) return
    const loin = (j: Regard) => Math.hypot(j.x - p.corps.x, j.z - p.corps.z) + 2 * Math.abs(j.pieds - p.corps.pieds)
    const pres = joueurs.reduce((a, b) => (loin(b) < loin(a) ? b : a))
    if (sien && loin(pres) >= PLUS_PRES * loin(sien)) return
    if (p.proie !== null) Object.assign(p, { vias: [], acces: null, detours: 0, installe: null, cible: null, bute: null, decision: 0, signal: p.signalSur === null ? 0 : p.signal, balance: 0 })
    p.proie = pres.rang ?? 0
  }

  return {
    /** Le boss en jeu, et tout ce qu'il peut encore encaisser, plomb compris ; null : aucun, ou il est mort. */
    boss() {
      const p = horde.find(({ type }) => type === 'boss')
      return p ? { id: p.id, pieds: pieds(p), resistance: p.vie + [...(p.plomb?.values() ?? [])].reduce((a, b) => a + b, 0) } : null
    },
    /** Une tourelle posée là, une goule pourrait venir la frapper : elle n'est pas perchée hors de leur sol. */
    atteignable: (volume: Volume) => [...abordsDeLaTourelle(volume, { x: volume.centre[0], z: volume.centre[2] + 1 })].some(relie),
    /** `parmi` : ces places seulement. */
    placeLibre: (type: TypeEnnemi, joueur: Regard | readonly Regard[], parmi?: readonly Point[]) => placeLibre(type, joueur, undefined, parmi),
    /** Un ennemi de plus en jeu, à cet endroit, avec ces points de vie. Que la navigation le refuse (hors du maillage, groupe plein) est une erreur. */
    ajouter(type: TypeEnnemi, ou: Omit<Depart, 'type'>, vie: number, revenant?: Pick<Gisant, 'ennemi' | 'perdus'>) {
      const { rayon, hauteur, allure } = TYPES[type]
      const agent = navigation.ajouter(ou.x, ou.pieds ?? 0, ou.z, rayon, debout(type), hauteur, allure)
      const p: Ennemi = { id: apparus++, proie: null, type, agent, presse: false, gene: false, coince: 0, rabat: null, surLeTas: 0, descend: 0, grimpe: false, frein: 1, corps: { x: 0, z: 0, pieds: 0 }, vie, vieDeDepart: vie, subis: { tete: 0, buste: 0, bras: 0, jambes: 0 }, perdus: [], perdra: [], sonne: 0, aTerre: 0, fauche: false, va: 0, hisse: null, cap: 0, signal: 0, signalSur: null, allonge: false, repos: 0, marque: 0, dresse: false, repere: { x: 0, z: 0 }, pasSurPlace: 0, cible: null, bute: null, acces: null, vias: [], detours: 0, installe: null, tenu: null, impose: null, garde: false, recul: null, balance: 0, reprise: 0, enPlace: false, ...(type === 'boss' && { plomb: new Map(PLAQUES.map((plaque) => [plaque, BOSS.plaque])) }), decision: 0, but: null }
      lire(p)
      p.repere = { x: p.corps.x, z: p.corps.z }
      horde.push(p)
      if (!revenant) return
      Object.assign(p, { revenu: revenant.ennemi, perdus: revenant.perdus, sonne: enPas(LEVER) })
      p.agent.presser(allureDe(p))
    },
    /** Un ennemi se hisse hors de l'eau, de ce point au pied du bord jusqu'à cette place sur les planches. Rend son numéro. */
    surgir(type: TypeEnnemi, ou: Omit<Depart, 'type'>, vie: number, de: Pick<Corps, 'x' | 'z'>): number {
      this.ajouter(type, ou, vie)
      const p = horde.at(-1)!
      p.hisse = { x: de.x, z: de.z, pas: 0 }
      p.cap = Math.atan2(ou.x - de.x, ou.z - de.z)
      p.agent.arreter()
      lire(p)
      return p.id
    },
    /** Retire du jeu cet ennemi vivant, et rend ce qu'il lui reste de vie : il replonge. */
    oter(id: number): number {
      const p = horde.find((e) => e.id === id)
      if (!p) return 0
      p.agent.retirer()
      horde.splice(horde.indexOf(p), 1)
      return p.vie
    },
    /** Ce qu'il porte dit où il est ; null : il le lâche. */
    tenir(id: number, ou: (Corps & { cap: number }) | null) {
      const p = horde.find((e) => e.id === id)
      if (p) p.tenu = ou
    },
    /** Lui impose cette allure (m/s) ; null : la sienne. `garde` : rien ne le blesse. */
    mener(id: number, allure: number | null, garde = false) {
      const p = horde.find((e) => e.id === id)
      if (!p) return
      p.garde = garde
      if (p.impose === allure) return
      p.impose = allure
      p.agent.presser(allureDe(p))
    },
    /** Un choc bouscule ceux qui sont là : leur coup commencé est perdu. */
    repousser({ x, z }: { x: number; z: number }, rayon: number) {
      for (const p of horde) if (Math.hypot(p.corps.x - x, p.corps.z - z) < rayon) Object.assign(p, { sonne: Math.max(p.sonne, enPas(SONNE)), signal: 0 })
    },
    /** Remet ce mort en jeu là où il est tombé. Faux : la place est prise, une pièce posée la ferme, ou il y a trop d'ennemis en jeu. */
    relever({ ennemi, type, perdus, x, z, pieds: y }: Gisant, vie: number, joueurs: Corps | readonly Corps[], plafond = MAX_ENNEMIS): boolean {
      const { rayon, hauteur } = TYPES[type]
      const sol = navigation.sol({ x, y, z }, { x: 0.5, y: 0.6, z: 0.5 })
      if (!sol || horde.length >= plafond) return false
      const lui = { type, corps: { x: sol.x, z: sol.z, pieds: sol.y } }
      if (tous(joueurs).some((joueur) => joueur.pieds < sol.y + hauteur && joueur.pieds + HAUTEUR_JOUEUR > sol.y && Math.hypot(joueur.x - sol.x, joueur.z - sol.z) < rayon + RAYON_JOUEUR + MARGE_BARRAGE)) return false
      if (horde.some((q) => entreCentres(lui, q) < rayon + TYPES[q.type].rayon)) return false
      dunes.verser(sol.x, sol.z, sol.y, -DUNE.mort)
      this.ajouter(type, lui.corps, vie, { ennemi, perdus })
      return true
    },
    /** Les ennemis en jeu, pour l'état de la partie. */
    etat(): EtatEnnemi[] {
      return horde.map((p) => ({ ...p.corps, id: p.id, type: p.type, vie: p.vie, signal: p.signal > 0, vise: p.signal > 0 ? p.signalSur : (p.cible?.barricade ?? null), touche: p.marque > 0, passage: p.hisse ? 'grimpe' : p.agent.passage(), ...(p.sonne > 0 && { sonne: true as const }), ...(p.renverse && { renverse: p.renverse }), ...(p.perdus.length > 0 && { perdus: p.perdus }), ...(p.revenu !== undefined && { revenu: p.revenu }), ...(p.type === 'pecheur' && { geste: p.balance > 0 ? ('balance' as const) : p.reprise > 0 ? ('reprise' as const) : null }), ...(p.type === 'dragon' && { cap: p.cap }), ...(p.plomb && { plaques: [...p.plomb.keys()], cap: p.cap, geste: p.balance > 0 ? ('grappin' as const) : null }), ...(suivis.size > 1 && p.proie !== null && { proie: p.proie }) }))
    },
    /**
     * Une balle tirée : le premier ennemi sur son trajet, avant la distance donnée (celle du décor), la reçoit et perd ces
     * points de vie, le double à la tête sauf `facteur` contraire ; elle ne va pas plus loin. À zéro il meurt et sort du jeu. Rend la distance du point touché,
     * ce que le plomb du boss en a pris, la zone, le type de l'ennemi, où il se tient et s'il en meurt, ou null si elle n'en touche aucun.
     * shortcut: une balle qui traverse le buste puis la tête, tirée d'en dessous ou dans le haut du dos, compte à la tête.
     */
    tirer(origine: Triplet, direction: Triplet, portee: number, degats: number, tetes?: Tetes, facteur?: typeof FACTEUR, surPlomb: number = BOSS.balle) {
      let touche: Ennemi | undefined
      let zone: Zone = 'buste'
      let distance = portee
      for (const p of horde) {
        const vu = croiser(p, origine, direction, tetes)
        if (vu && vu.distance < distance) [touche, distance, zone] = [p, vu.distance, vu.zone]
      }
      if (!touche) return null
      const { x, z } = touche.corps
      return { distance, ...blesser(touche, zone, degats, [origine[0] + direction[0] * distance - x, origine[2] + direction[2] * distance - z], surPlomb, facteur) }
    },
    /**
     * Un coup du joueur, au corps à corps : le plus proche des ennemis devant lui, à portée et que rien ne cache, perd ces points
     * de vie. Le reste comme pour une balle ; null si le coup n'atteint personne.
     */
    cogner(joueur: Regard & { tangage: number }, degats: number, portee: number, tetes?: Tetes) {
      const yeux: Triplet = [joueur.x, joueur.pieds + (joueur.yeux ?? HAUTEUR_YEUX), joueur.z]
      const [touche] = sousLaMain(joueur, portee)
      if (!touche) return null
      // La zone est celle que croise le regard ; à côté du corps, le coup porte au buste.
      const cos = Math.cos(joueur.tangage)
      const regard: Triplet = [-Math.sin(joueur.lacet) * cos, Math.sin(joueur.tangage), -Math.cos(joueur.lacet) * cos]
      return blesser(touche, croiser(touche, yeux, regard, tetes)?.zone ?? 'buste', degats, [joueur.x - touche.corps.x, joueur.z - touche.corps.z], 1)
    },
    /** Un coup de hallebarde : tous ceux de devant le reçoivent ; ceux qui y survivent reculent, sauf les lourds et ceux qui portent. */
    faucher(joueur: Regard) {
      return sousLaMain(joueur, HALLEBARDE.portee, HALLEBARDE.angle).map((p) => {
        const [dx, dz] = [p.corps.x - joueur.x, p.corps.z - joueur.z]
        const l = Math.hypot(dx, dz) || 1
        const lourd = p.type === 'brute' || p.type === 'boss' || p.type === 'dragon' || p.tenu !== null
        const touche = blesser(p, 'buste', HALLEBARDE.degats, [-dx, -dz], 1)
        if (!touche.mort && !lourd) Object.assign(p, { recul: { reste: HALLEBARDE.recul, dx: dx / l, dz: dz / l }, sonne: Math.max(p.sonne, enPas(SONNE)), signal: 0, balance: 0 })
        return touche
      })
    },
    /**
     * Une explosion : chaque ennemi perd les points de vie qu'elle retire au milieu de son corps. Rend ceux qui en meurent, sortis
     * du jeu. `arrache` : elle peut emporter une jambe à qui y survit, et le fait tituber ; un feu, non.
     */
    souffler(retire: (cible: Triplet) => number, centre: Triplet, arrache = false) {
      const morts: { id: number; type: TypeEnnemi; corps: Corps; perdus: readonly Membre[]; revenu?: number }[] = []
      const plombs: { id: number; corps: Corps; plaque: Plaque; tombe: boolean }[] = []
      if (arrache) dunes.souffler(centre[0], centre[2], centre[1])
      for (const p of [...horde]) {
        const milieu: Triplet = [p.corps.x, p.corps.pieds + hauteurDe(p) / 2, p.corps.z]
        const degats = retire(milieu) * endurci(p)
        if (degats <= 0 || p.garde) continue
        // Tant qu'il a une plaque, le souffle s'y perd : une seule saute par explosion.
        const plaque = p.plomb && plaqueSoufflee(p.plomb, [centre[0] - p.corps.x, centre[2] - p.corps.z], p.cap)
        if (plaque) {
          plombs.push({ id: p.id, corps: p.corps, ...surLePlomb(p, plaque, degats) })
          continue
        }
        p.marque = PAS_MARQUE
        p.vie -= degats
        if (p.vie > 0) {
          // Au mur, dans un trou ou sorti de l'eau à moitié, il n'a pas de sol où reculer.
          const auSol = !p.agent.passage() && !p.hisse && p.tenu === null
          p.agent.tomber()
          if (arrache) arracher(p, 'jambes', degats, [centre[0] - p.corps.x, centre[2] - p.corps.z])
          if (arrache && auSol && p.type !== 'boss' && p.type !== 'dragon') tituber(p, centre, Math.min(1, degats / TITUBE.degats))
          continue
        }
        lacher(p)
        p.agent.retirer()
        horde.splice(horde.indexOf(p), 1)
        morts.push({ id: p.id, type: p.type, corps: p.corps, perdus: p.perdus, revenu: p.revenu })
      }
      return { morts, plombs }
    },
    /** Fait ce geste sur les ennemis tels qu'ils étaient il y a tant de pas : le tir d'un invité vaut pour ce que son écran montrait. */
    aRebours<T>(recul: number, geste: () => T): T {
      const alors = recul > 0 ? passe.at(-1 - Math.min(recul, passe.length - 1)) : undefined
      if (!alors) return geste()
      const presents = horde.flatMap((p) => (alors.has(p.id) ? [{ p, ici: { corps: p.corps, cap: p.cap, dresse: p.dresse, renverse: p.renverse } }] : []))
      for (const { p } of presents) Object.assign(p, alors.get(p.id))
      try {
        return geste()
      } finally {
        // Celui que ce tir renverse le reste.
        for (const { p, ici } of presents) Object.assign(p, ici, p.renverse !== alors.get(p.id)!.renverse && { renverse: p.renverse })
      }
    },
    /** Les derniers d'une vague pressent le pas : trop lents pour rejoindre un joueur qui tourne en rond, ils se faisaient attendre. */
    presser() {
      for (const p of horde)
        if (p.type !== 'boss' && p.type !== 'dragon' && p.type !== 'chien' && !p.presse) {
          p.presse = true
          p.agent.presser(allureDe(p))
        }
    },
    /** Les tas de morts, tels que le joueur les gravit. */
    tas: dunes.relief,
    descendu,
    /** Ceux-là, et eux seuls, sont pris dans des barbelés : ils n'avancent plus qu'à une part de leur allure. */
    gener(pris: ReadonlySet<number>) {
      for (const p of horde)
        if (p.gene !== pris.has(p.id)) {
          p.gene = !p.gene
          p.agent.presser(allureDe(p))
        }
    },
    /**
     * Un pas : poursuite, détour ou destruction, signaux, coups, replacements. En coop, chacun poursuit le plus proche des joueurs debout. Rend les coups portés au joueur et ceux portés à
     * une barricade, chacun avec son auteur, les filets lancés, et le nombre de replacements du pas.
     */
    avancer(debouts: Regard | readonly Regard[], barricades: Barricade[] = [], /** Enfermés derrière une percée : ils y restent. */ retenus = false, leurre: Leurre | null = null, /** Ce que chacun vise à la place du joueur, par son `id`. */ cibles: ReadonlyMap<number, Cible> = new Map(), /** D'où repart celui qui reste coincé. */ parmi = navigation.places) {
      const joueurs = tous(debouts).map(descendu)
      const coups: { /** Le rang du joueur touché. */ joueur: number; ennemi: number; type: TypeEnnemi; /** Porté à l'allonge, sur un joueur hors d'atteinte. */ allonge: boolean; /** Ce qui reste de ses dégâts, avec un bras en moins. */ part: number }[] = []
      const frappes: { ennemi: number; type: TypeEnnemi; barricade: string; part: number }[] = []
      const lancers: { ennemi: number; de: Triplet; vers: Triplet }[] = []
      const grappins: typeof lancers = []
      const balances: { ennemi: number; point: Triplet }[] = []
      let replacements = 0
      /** Ceux qui frappent le compagnon à ce pas. */
      const coupsAllie: { ennemi: number; type: TypeEnnemi; part: number; sur: string }[] = []
      const attires = new Map<Ennemi, Cible>()
      for (const p of horde) if (cibles.has(p.id)) attires.set(p, cibles.get(p.id)!)
      if (leurre) {
        const du = (p: Ennemi, c: Corps) => Math.hypot(p.corps.x - c.x, p.corps.z - c.z) + 2 * Math.abs(p.corps.pieds - c.pieds)
        const duPlusProche = (p: Ennemi) => Math.min(...joueurs.map((j) => du(p, j)))
        for (const p of horde) if (leurre.assiegeants.has(p.id) && duPlusProche(p) > 3) attires.set(p, { ...leurre, nom: COMPAGNON_VISE })
        const autres = horde.filter((p) => !attires.has(p) && p.type !== 'boss' && p.type !== 'pecheur' && (p.signalSur === COMPAGNON_VISE || p.signal === 0) && du(p, leurre) < ATTIRE && du(p, leurre) < 0.7 * duPlusProche(p))
        for (const p of autres.sort((a, b) => du(a, leurre) - du(b, leurre)).slice(0, leurre.combien)) attires.set(p, { ...leurre, nom: COMPAGNON_VISE })
      }
      const debout = new Map(barricades.filter((b) => b.solidite > 0).map((b) => [b.nom, b]))
      const passage = dressees !== (dressees = [...debout.keys()].join())
      const change = etats !== (etats = barricades.map((b) => b.etat).join()) || passage
      for (const p of horde) if (p.perdra.length) perdre(p)
      // Ceux qui n'avancent plus, qu'ils frappent ou attendent derrière : le sol qu'ils tiennent coûte plus cher aux autres.
      if (passage) dunes.dresser(new Map([...debout.keys()].map((nom) => [nom, emplacements[nom]!])))
      if (passage || pas % PAS_DE_FOULE === 0) {
        // Le tas arrive en haut d'une pièce : elle reste debout, mais on passe par-dessus.
        const franchies = dunes.franchissables(joueurs)
        for (const nom of franchies) if (navigation.estFermee(nom)) (escaladees.add(nom), navigation.fermer(nom, false))
        for (const nom of escaladees) if (!franchies.has(nom)) (escaladees.delete(nom), debout.has(nom) && navigation.fermer(nom, true))
        navigation.encombrer(horde.filter((p) => !p.tenu && !p.agent.passage() && (p.attaque !== undefined || p.coince > 0)).map(sousLui), dunes.tas())
      }
      navigation.avancer()
      pas++
      ecraser()
      for (const p of horde) choisirSaProie(p, joueurs)
      for (const j of joueurs) {
        suivre(j.rang)
        juger(j)
        suivi.acces.avancer(suivi.auPlusPres ?? point(j), new Set(horde.filter((p) => seRepartit(p) && p.proie === (j.rang ?? 0)).map((p) => TYPES[p.type].allure)), change)
      }
      /** Celui que poursuit cet ennemi. */
      const proieDe = (p: Ennemi) => joueurs.find((j) => (j.rang ?? 0) === p.proie)!
      for (const p of horde) {
        const leJoueur = proieDe(p)
        suivre(leJoueur.rang)
        const prochePoint = suivi.auPlusPres
        // Attiré, il fait du compagnon ce qu'il ferait du joueur.
        const attire = attires.get(p)
        const joueur: Regard = attire ? { ...leJoueur, x: attire.x, z: attire.z, pieds: attire.pieds, auSol: true } : leJoueur
        const auPlusPres = attire ? null : prochePoint
        const { rayon, portee, frappe } = TYPES[p.type]
        const hauteur = hauteurDe(p)
        const duJoueur = (c: Corps) => Math.hypot(joueur.x - c.x, joueur.z - c.z)
        const avant = p.corps
        if (p.tenu) {
          // Il est là où est ce qu'il porte ; son agent suit, pour que les autres s'écartent.
          const { cap, ...corps } = p.tenu
          Object.assign(p, { corps, cap, signal: 0, attaque: undefined, repere: { x: corps.x, z: corps.z }, pasSurPlace: 0, decision: 0 })
          if (p.marque > 0) p.marque--
          p.agent.fendre(true)
          const sol = navigation.sol(point(corps), { x: 0.4, y: 0.6, z: 0.4 })
          if (sol) p.agent.placer(sol.x, sol.y, sol.z)
          continue
        }
        if (p.recul && !p.agent.passage()) {
          const { x, y, z } = p.agent.position()
          // Renversé, il glisse de moins en moins vite, à partir de l'allure qu'il avait.
          const pas = Math.min(p.recul.reste, (p.renverse ? Math.min(9, 0.3 + Math.sqrt(p.recul.reste * 2 * RENVERSE.frotte)) : 9) * PAS)
          const sol = navigation.sol({ x: x + p.recul.dx * pas, y, z: z + p.recul.dz * pas }, { x: 0.05, y: 0.4, z: 0.05 })
          if (sol) p.agent.placer(sol.x, sol.y, sol.z)
          p.recul = sol && p.recul.reste > pas ? { ...p.recul, reste: p.recul.reste - pas } : null
        }
        if (p.hisse && ++p.hisse.pas >= enPas(SORTIE_DE_L_EAU.duree)) p.hisse = null
        gravir(p)
        lire(p)
        if (p.hisse) {
          if (p.marque > 0) p.marque--
          Object.assign(p, { attaque: undefined, decision: 0, repere: { x: p.corps.x, z: p.corps.z }, pasSurPlace: 0 })
          continue
        }
        const monte = p.corps.pieds - avant.pieds
        // Qui lâche prise part d'abord de côté, vers le pied du mur : il tombe droit, dès le premier pas.
        p.dresse = p.agent.passage() === 'grimpe' && (Math.abs(monte) > Math.hypot(p.corps.x - avant.x, p.corps.z - avant.z) || (monte < 0 && (p.dresse || p.marque > 0)))
        // Dans un petit trou, on passe un par un : le joueur au contact le barre, comme celui qui est devant lui ; il s'arrête là, et frappe de là.
        const barre = p.agent.passage() === 'trou' && duJoueur(p.corps) < duJoueur(avant) && ((duJoueur(p.corps) < rayon + RAYON_JOUEUR && Math.abs(joueur.pieds - p.corps.pieds) < hauteur)
          || horde.some((q) => q !== p && q.agent.passage() === 'trou' && duJoueur(q.corps) < duJoueur(p.corps) && entreCentres(p, q) < rayon + TYPES[q.type].rayon))
        if (barre) {
          p.agent.retenir()
          lire(p)
        }
        // Sinon, en l'air, sur un mur ou dans un trou : ni signal ni coup, et rien à décider avant d'être au sol. Son coup commencé au bord est perdu,
        // et son détour finit là, sauf s'il va vers une ouverture dont il n'a pas atteint le pied : le reprendre d'en haut pouvait lui faire refaire le même passage sans fin.
        if (p.agent.passage() && !barre) {
          const [dx, dz] = [p.corps.x - avant.x, p.corps.z - avant.z]
          if (Math.hypot(dx, dz) > 0.2 * PAS) p.cap = Math.atan2(dx, dz)
          if (p.marque > 0) p.marque--
          Object.assign(p, { signal: 0, balance: 0, enPlace: false, attaque: undefined, decision: 0, vias: p.vias.length > 1 ? p.vias : [], repere: { x: p.corps.x, z: p.corps.z }, pasSurPlace: 0 })
          continue
        }
        // Le groupe de navigation ne connaît pas le joueur : pressé par les autres, un ennemi glisserait dans son corps. Comme le joueur est
        // barré par lui, ce qui rapproche l'ennemi de l'axe du joueur en deçà de la somme de leurs rayons est retiré.
        // Déjà dans le joueur (il est retombé dans l'ennemi), il ne s'en rapproche pas davantage. À moins d'un millimètre, l'écart
        // compte pour entier : sinon l'ennemi gagnerait à chaque pas le dixième de millimètre toléré plus bas.
        const contact = rayon + RAYON_JOUEUR
        for (const lui of attire ? [joueur] : [joueur, ...joueurs.filter((j) => j !== joueur)]) {
          const deLui = (c: Corps) => Math.hypot(lui.x - c.x, lui.z - c.z)
          const permis = deLui(avant) < contact - 0.001 ? deLui(avant) : contact
          const distance = deLui(p.corps)
          if (distance >= permis - 1e-4 || distance <= 1e-6 || lui.pieds >= p.corps.pieds + hauteur || lui.pieds + HAUTEUR_JOUEUR <= p.corps.pieds) continue
          const recul = permis / distance
          p.agent.placer(lui.x + (p.corps.x - lui.x) * recul, p.corps.pieds - p.surLeTas, lui.z + (p.corps.z - lui.z) * recul)
          lire(p)
          // Au bord du maillage, le recul tombe dehors et la navigation le ramène dans le joueur : l'ennemi reste alors où il était.
          if (deLui(p.corps) < permis - 1e-4) {
            p.agent.placer(avant.x, avant.pieds - p.surLeTas, avant.z)
            lire(p)
          }
        }
        p.va = Math.hypot(p.corps.x - avant.x, p.corps.z - avant.z) / PAS
        if (p.renverse) {
          p.aTerre++
          if (p.aTerre >= enPas(RENVERSE.terre)) p.renverse = 'leve'
          if (p.aTerre >= enPas(RENVERSE.terre + RENVERSE.leve)) p.renverse = undefined
          if (p.marque > 0) p.marque--
          if (p.sonne > 0) p.sonne--
          // Il se relève face à celui qu'il poursuit, comme à l'écran.
          if (p.renverse === 'leve') p.cap = Math.atan2(joueur.x - p.corps.x, joueur.z - p.corps.z)
          Object.assign(p, { signal: 0, balance: 0, enPlace: false, attaque: undefined, decision: 0, repere: { x: p.corps.x, z: p.corps.z }, pasSurPlace: 0 })
          p.agent.arreter()
          continue
        }
        // Comme le corps à l'écran (src/goules/brancher.ts) : il se tourne en un dixième de seconde vers où il avance.
        const [dx, dz] = [p.corps.x - avant.x, p.corps.z - avant.z]
        // Repoussé, il garde son cap.
        const vers = p.signal === 0 && Math.hypot(dx, dz) > 0.2 * PAS ? (p.sonne > 0 ? p.cap : Math.atan2(dx, dz)) : p.signalSur !== null ? versLaPiece(p) : Math.atan2(joueur.x - p.corps.x, joueur.z - p.corps.z)
        p.cap += Math.atan2(Math.sin(vers - p.cap), Math.cos(vers - p.cap)) * (1 - Math.exp(-10 * PAS))
        if (p.marque > 0) p.marque--
        if (change || --p.decision <= 0) {
          if (attire) {
            Object.assign(p, { vias: [], acces: null })
            if (attire.nom === COMPAGNON_VISE) p.cible = null
            else choisirSaCible(p, attire, debout, null, !attire.droit)
          }
          else decider(p, joueur, debout)
          p.decision = PAS_DECISION
        }
        // La barricade qu'il a choisi de casser, tant qu'elle est debout, et s'il est à portée de coup d'elle.
        const mur = p.cible && debout.has(p.cible.barricade) ? p.cible : null
        const aLaTourelle = mur !== null && debout.get(mur.barricade)!.sorte === 'tourelle'
        // Bloqué par la foule contre une construction, son temps ne vaut plus rien : il tape dedans jusqu'à ce que la voie se libère (#125).
        if (p.frein > REPART || attire || p.type === 'pecheur') p.coince = 0
        else if (p.frein < COINCE || p.coince > 0) p.coince++
        if (p.rabat !== null && !debout.has(p.rabat)) p.rabat = null
        if (p.signal === 0) p.rabat = mur === null && p.coince >= BLOQUE ? pieceSousLaMain(p, joueur, debout) : null
        const auMur = mur !== null && aPorteeDuVolume(p.corps, rayon, emplacements[mur.barricade]!, portee) && sansPlancher(emplacements[mur.barricade]!, p.corps) && (!aLaTourelle || decouverte(emplacements[mur.barricade]!, p.corps))
        // Il attaque : le joueur s'il est à portée de coup, sans pavé ni barricade debout entre eux ; sinon la barricade qu'il casse.
        // Hors d'atteinte : arrivé au plus près, il frappe quand même, à l'allonge, si sa tête voit le joueur.
        const tendu = (jusqua: number) => auPlusPres !== null && duJoueur(p.corps) <= rayon + jusqua + ALLONGE && teteLibre(point(p.corps), joueur)
        const arrive = auPlusPres !== null && Math.hypot(p.corps.x - auPlusPres.x, sousLui(p).y - auPlusPres.y, p.corps.z - auPlusPres.z) <= AU_PLUS_PRES
        const aE2 = atteint(p, joueur, portee)
        const aLAllonge = !aE2 && arrive && tendu(portee)
        // Le pêcheur en place balance son filet, le lance là où est le joueur à cet instant, puis le reprend ; au contact, il frappe.
        if (p.type === 'pecheur') {
          if (p.reprise > 0) p.reprise--
          if (p.balance > 0 && --p.balance === 0) {
            lancers.push({ ennemi: p.id, de: [p.corps.x, p.corps.pieds + FILET.mains, p.corps.z], vers: [joueur.x, joueur.pieds + dunes.hauteur(joueur.x, joueur.z, joueur.pieds, true) + HAUTEUR_JOUEUR / 2, joueur.z] })
            p.reprise = enPas(FILET.reprise)
          }
          p.enPlace = p.balance > 0 || (p.signal === 0 && !aE2 && tenir(p, joueur))
          if (p.enPlace && p.balance === 0 && p.reprise === 0 && !joueur.pris) p.balance = enPas(FILET.balance)
        }
        // Le boss balance son grappin quand il voit le joueur d'assez loin, le lance là où il est à cet instant, puis reste en place tant qu'il est dehors ; à portée de coup, il frappe.
        if (p.type === 'boss') {
          if (p.reprise > 0 && !joueur.grappin) p.reprise--
          const lance = p.balance > 0 && --p.balance === 0
          if (lance) {
            grappins.push({ ennemi: p.id, de: [p.corps.x, p.corps.pieds + GRAPPIN.mains, p.corps.z], vers: [joueur.x, joueur.pieds + dunes.hauteur(joueur.x, joueur.z, joueur.pieds, true) + HAUTEUR_JOUEUR * 0.6, joueur.z] })
            p.reprise = enPas(GRAPPIN.reprise)
          } else if (p.balance === 0 && p.reprise === 0 && p.signal === 0 && !joueur.pris && !joueur.grappin && !aE2 && !auMur && peutAccrocher(p, joueur)) {
            p.balance = enPas(GRAPPIN.balance)
            balances.push({ ennemi: p.id, point: pieds(p) })
          }
          // Au pas du lancer aussi : un seul pas en avant, près d'un bord, et il saute de l'étage, le joueur au bout de la chaîne.
          p.enPlace = p.balance > 0 || lance || (!!joueur.grappin && !aE2)
        }
        if (p.sonne > 0) p.sonne--
        p.attaque = p.enPlace || p.sonne > 0 ? undefined : attire ? (aE2 ? attire.nom : auMur ? mur.barricade : undefined) : aE2 || aLAllonge ? null : auMur ? mur.barricade : (p.rabat ?? undefined)
        if (p.attaque !== undefined) attaquee.set(p.attaque, pas)
        if (p.signal > 0) {
          if (--p.signal === 0) {
            const volume = p.signalSur !== null && debout.has(p.signalSur) ? emplacements[p.signalSur] : undefined
            // Le coup d'allonge tombe même si le point a changé pendant le signal : se décaler de quelques centimètres ne l'annule pas.
            const porte = atteint(p, joueur, frappe)
            const vise = attire?.nom === p.signalSur ? attire : p.signalSur === COMPAGNON_VISE ? leurre : null
            if (vise && atteint(p, vise, frappe)) coupsAllie.push({ ennemi: p.id, type: p.type, part: partDuCoup(p.perdus), sur: p.signalSur! })
            if (p.signalSur === null && (porte || (p.allonge && tendu(frappe)))) coups.push({ joueur: p.proie!, ennemi: p.id, type: p.type, allonge: !porte, part: partDuCoup(p.perdus) })
            if (p.signalSur !== null && volume && aPorteeDuVolume(p.corps, rayon, volume, frappe) && sansPlancher(volume, p.corps)) frappes.push({ ennemi: p.id, type: p.type, barricade: p.signalSur, part: partDuCoup(p.perdus) })
            p.repos = PAS_REPOS
          }
        } else if (p.repos > 0) p.repos--
        else if (p.attaque !== undefined) [p.signal, p.signalSur, p.allonge] = [signalDe(p.type), p.attaque, aLAllonge]

        // Il va au joueur, ou au point d'où il frappe sa barricade ; celui qui la frappe s'arrête, les autres attendent derrière.
        const reste = (c: Corps) => (mur ? Math.hypot(mur.attaque.x - c.x, mur.attaque.z - c.z) : auPlusPres ? Math.hypot(auPlusPres.x - c.x, auPlusPres.z - c.z) : duJoueur(c))
        // Au même niveau seulement : sous un pont ou une galerie où se tient le joueur, il continue vers l'escalier.
        const auNiveau = [joueur, releve(p, joueur)].some(({ pieds }) => Math.abs(pieds - p.corps.pieds) <= ECART_HAUTEUR)
        // Il ne pousse pas : tant qu'il recoupe un ennemi plus proche que lui de là où il va, il cesse d'avancer.
        // Sauf le boss qui marche sur une pièce à casser : des goules arrivées avant lui le tiendraient hors de portée.
        // Le dragon non plus ne s'arrête pas : ceux qui portent son corps sont dans ses pas.
        const fend = (p.type === 'boss' && mur !== null) || p.type === 'dragon'
        p.agent.fendre(fend)
        let laisse = 1
        if (!fend) for (const q of horde) {
          if (q === p || q.enPlace || q.tenu) continue
          const ecart = entreCentres(p, q) / (rayon + TYPES[q.type].rayon)
          if (ecart < LIBRE && reste(q.corps) < reste(p.corps)) laisse = Math.min(laisse, (ecart - RECOUPEMENT) / (LIBRE - RECOUPEMENT))
        }
        laisse = Math.max(AU_PLUS_LENT, laisse)
        // Il freine vite, et ne reprend son allure que peu à peu.
        const frein = p.frein + (laisse - p.frein) * (laisse < p.frein ? 0.3 : 0.12)
        p.frein = frein > 0.99 ? 1 : frein
        p.agent.presser(allureDe(p), allureDe(p) / p.frein)
        const [via] = p.vias
        if (via && Math.hypot(via.x - p.corps.x, via.y - sousLui(p).y, via.z - p.corps.z) < 3) p.vias = p.vias.slice(1)
        const but = mur ? mur.attaque : (p.vias[0] ?? auPlusPres ?? point(joueur))
        if (p.enPlace) {
          const d = duJoueur(p.corps)
          const [x, z] = [p.corps.x, p.corps.z].map((c, axe) => c + ((c - [joueur.x, joueur.z][axe]!) / d) * 2) as [number, number]
          const derriere = p.type === 'pecheur' && p.balance === 0 && d < FILET.recul && navigation.sol({ x, y: sousLui(p).y, z }, { x: 0.5, y: 0.5, z: 0.5 })
          if (!derriere || !p.agent.viser(derriere.x, derriere.y, derriere.z)) p.agent.arreter()
        } else if (p.sonne > 0 || p.rabat !== null || (mur ? auMur : auNiveau && duJoueur(p.corps) < rayon + DISTANCE_ARRET + (p.type === 'chien' ? FREINE_TOT : 0))) p.agent.arreter()
        else if (p.agent.viser(but.x, but.y, but.z)) p.but = but
      }

      // Replacement (spec E2) : moins de 0,5 m en 5 s, sauf s'il attaque ou s'il attend son tour. Il est jugé au pas où les 5 s
      // sont écoulées ; épargné, il est jugé de nouveau 5 s plus tard.
      let complet = false
      for (const p of horde) {
        const leJoueur = proieDe(p)
        // Une barricade vient d'être posée ou de tomber : les chemins ont changé, la mesure des 5 s repart pour tous. Sans cela,
        // celui qui attendait derrière elle serait replacé juste après sa chute, avant d'avoir pu avancer.
        // De même pour celui qui tient sa place : à la fin d'une longue prise au grappin, le boss repartait d'ailleurs.
        if (passage || p.enPlace) [p.repere, p.pasSurPlace] = [{ x: p.corps.x, z: p.corps.z }, 0]
        // Autour d'un survivant, il attend son tour : personne ne disparaît sous les yeux du joueur.
        const attire = attires.get(p)
        if (retenus || p.tenu || p.type === 'dragon' || (attire && Math.hypot(attire.x - p.corps.x, attire.z - p.corps.z) < 7)) p.pasSurPlace = 0
        if (Math.hypot(p.corps.x - p.repere.x, p.corps.z - p.repere.z) < DEPLACEMENT_MINIMAL && ++p.pasSurPlace < PAS_REPLACEMENT) continue
        const surPlace = p.pasSurPlace >= PAS_REPLACEMENT
        p.repere = { x: p.corps.x, z: p.corps.z }
        p.pasSurPlace = 0
        if (!surPlace || p.attaque !== undefined || p.enPlace || (p.type === 'boss' && teteLibre(point(p.corps), leJoueur))) continue
        // Il attend son tour (amendement 1 de la spec E2) : un ennemi a attaqué la même cible que lui (le joueur, ou la barricade
        // qu'il veut casser) à un pas au moins de ces 5 s, et la navigation lui donne un chemin complet vers elle ou, le joueur
        // hors du maillage, vers le dernier point où il le visait. Lue au seul pas du jugement, la règle replaçait un ennemi de
        // la file entre la mort de celui qui frappait et l'arrivée du suivant (simulation du ticket #23, campeur, graine 586).
        const mur = p.cible && debout.has(p.cible.barricade) ? p.cible : null
        const cibles = mur ? [mur.attaque] : [point(leJoueur), p.but]
        const attaqueDe = (cible: string | null) => attaquee.get(cible) ?? -Infinity
        // Celui qui va à une tourelle attend aussi derrière ceux qui frappent le joueur, en travers de son chemin.
        const derniere = Math.max(attaqueDe(mur ? mur.barricade : null), mur && debout.get(mur.barricade)!.sorte === 'tourelle' ? attaqueDe(null) : -Infinity)
        if (pas - derniere < PAS_REPLACEMENT && cibles.some((c) => c && navigation.chemin(sousLui(p), c, false, TYPES[p.type].allure) !== null)) continue
        // Juste derrière un autre qui frappe, il attend aussi son tour, même s'il vise autre chose.
        if (horde.some((q) => q !== p && q.attaque !== undefined && entreCentres(p, q) < TYPES[p.type].rayon + TYPES[q.type].rayon + 0.7)) continue
        // Une barricade le retient peut-être : il la casse. Déjà buté et toujours bloqué, il repart.
        if (!p.bute && buter(p, leJoueur, debout)) continue
        p.bute = null
        // Il repart d'où les autres apparaissent ; sans place pour l'instant, il est jugé de nouveau au pas suivant, et personne d'autre ne cherche à ce pas-ci.
        const ou = complet ? null : placeLibre(p.type, joueurs, p, parmi)
        if (!ou) {
          complet = true
          p.pasSurPlace = PAS_REPLACEMENT
          continue
        }
        p.agent.placer(ou.x, ou.pieds, ou.z)
        p.surLeTas = 0
        lire(p)
        p.repere = { x: p.corps.x, z: p.corps.z }
        Object.assign(p, { decision: 0, acces: null, vias: [] })
        replacements++
      }
      if (joueurs.length > 1 || passe.length) {
        passe.push(new Map(horde.map(({ id, corps, cap, dresse, renverse }) => [id, { corps, cap, dresse, renverse }])))
        if (passe.length > MEMOIRE) passe.shift()
      }
      return { coups, coupsAllie, frappes, lancers, grappins, balances, replacements }
    },
  }
}
