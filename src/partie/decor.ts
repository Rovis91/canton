// Un décor : une liste de pavés, lue par la physique, la navigation et l'affichage. Ici, le stand de tir de E1, gardé pour les tests ;
// l'arène de E2 est dans arene.ts.
// Repère : x vers l'est, y vers le haut, z vers le sud ; 1 unité = 1 m ; sol à y = 0.

// L'attribut de type : sans lui, Node ne charge pas la partie hors de Vite (docs/recherche/bibliotheques.md, « Vite, TypeScript, Vitest, Node »).
import arcade from './module-arcade.json' with { type: 'json' }
import type { PointDAchat } from './achats.ts'
import type { Lagune } from './lagune.ts'
import type { Point } from './navigation.ts'
import type { Sanctuaire } from './sanctuaire.ts'

export const GRILLE = 4
export const DEMI_SALLE = 12 // la salle fait 24 m × 24 m
/** Les murs du stand de tir ; ceux de l'arène ont leur hauteur dans arene.ts. */
const HAUTEUR_MUR_DU_STAND = 4

export type TypePave = 'sol' | 'mur' | 'pilier' | 'estrade' | 'rampe' | 'dalle' | 'travee' | 'garde-corps' | 'etal' | 'borne' | 'marche' | 'caisse' | 'feuillage' | 'eau' | /** Le fond de l'eau, que rien ne montre : on y patauge, les ennemis n'y vont pas. */ 'fond'

export interface Pave {
  type: TypePave
  centre: [number, number, number]
  taille: [number, number, number]
  /** Rotation autour de l'axe z, en radians : positive, le pavé monte vers l'est (une rampe est-ouest). */
  pente?: number
  /** Rotation autour de l'axe x, en radians : positive, le pavé monte vers le nord (une rampe nord-sud). Jamais avec `pente`. */
  penteNord?: number
  /** Sa couleur à l'écran, quand le plan d'un décor la donne : « #rrvvbb ». Sans elle, la teinte de son type. */
  teinte?: string
  /** Une rambarde à barreaux : elle arrête les corps et les coups, pas les balles ni le regard. */
  ajoure?: true
  /** Un mur en hauteur, sans fenêtre : il cache aussi ceux qui apparaissent (physique.ts). */
  aveugle?: true
}

/** Une boîte alignée sur les axes : ses deux coins opposés, [x, y, z]. */
export interface Boite {
  min: [number, number, number]
  max: [number, number, number]
}

/** « Au même niveau » (spec E2) : 1,5 m au plus entre les pieds du joueur et le sol d'un carré d'achat, d'une boîte ou d'un emplacement. */
export const MEME_NIVEAU = 1.5

/** Le volume d'une barricade debout, posé sur son sol : un pavé droit, tourné de `lacet` radians autour de la verticale (0 : aligné sur les axes). */
export type Volume = Pick<Pave, 'centre' | 'taille'> & { lacet?: number }

/** Un vecteur au sol tourné de cet angle, dans le sens de `rotation.y` de Three.js. */
export const tourne = (x: number, z: number, angle: number): [number, number] => [Math.cos(angle) * x + Math.sin(angle) * z, Math.cos(angle) * z - Math.sin(angle) * x]

/** Le point d'un volume le plus proche de cet endroit. */
export function auPlusPres([x, y, z]: readonly number[], { centre, taille, lacet = 0 }: Volume): [number, number, number] {
  const borne = (v: number, axe: 0 | 1 | 2) => Math.min(Math.max(v, -taille[axe] / 2), taille[axe] / 2)
  const [lx, lz] = tourne(x! - centre[0], z! - centre[2], -lacet)
  const [dx, dz] = tourne(borne(lx, 0), borne(lz, 2), lacet)
  return [centre[0] + dx, centre[1] + borne(y! - centre[1], 1), centre[2] + dz]
}

/** Les quatre coins au sol d'un volume, grossi de `marge` tout autour, dans l'ordre du tour. */
export const coins = ({ centre, taille, lacet = 0 }: Volume, marge = 0): [number, number][] =>
  ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([sx, sz]) => {
    const [x, z] = tourne(sx * (taille[0] / 2 + marge), sz * (taille[2] / 2 + marge), lacet)
    return [centre[0] + x, centre[2] + z]
  })

/** Distance au sol d'un point au volume d'une barricade : 0 à sa verticale. */
export function distanceAuVolume({ x, z }: { x: number; z: number }, volume: Volume): number {
  const [px, , pz] = auPlusPres([x, 0, z], volume)
  return Math.hypot(x - px, z - pz)
}

/** Vrai si deux volumes se recouvrent au sol, hauteurs mises à part ; se toucher ne compte pas. */
export function seRecouvrent(a: Volume, b: Volume): boolean {
  const [ca, cb] = [coins(a, -0.05), coins(b, -0.05)]
  // Deux rectangles sont séparés si, vus le long d'un de leurs côtés, leurs ombres le sont.
  return [a.lacet ?? 0, b.lacet ?? 0].flatMap((l) => [tourne(1, 0, l), tourne(0, 1, l)]).every(([x, z]) => {
    const [oa, ob] = [ca, cb].map((c) => c.map(([cx, cz]) => cx * x + cz * z)) as [number[], number[]]
    return Math.max(...oa) > Math.min(...ob) && Math.max(...ob) > Math.min(...oa)
  })
}

/** La distance à laquelle une demi-droite entre dans un volume, ou null si elle le manque ; 0 quand elle part de dedans. */
export function distanceAuRayon(origine: readonly number[], direction: readonly number[], { centre, taille, lacet = 0 }: Volume): number | null {
  // Dans le repère du volume : son milieu à l'origine, ses côtés le long des axes.
  const [cos, sin] = [Math.cos(lacet), Math.sin(lacet)]
  const tourner = ([x, y, z]: number[]) => [x! * cos - z! * sin, y!, x! * sin + z! * cos]
  const depuis = tourner(centre.map((c, axe) => origine[axe]! - c))
  const vers = tourner([...direction])
  let [entree, sortie] = [0, Infinity]
  for (const axe of [0, 1, 2]) {
    const [bas, haut] = [-taille[axe]! / 2 - depuis[axe]!, taille[axe]! / 2 - depuis[axe]!]
    if (Math.abs(vers[axe]!) < 1e-12) {
      if (bas > 0 || haut < 0) return null
      continue
    }
    const [a, b] = [bas / vers[axe]!, haut / vers[axe]!]
    entree = Math.max(entree, Math.min(a, b))
    sortie = Math.min(sortie, Math.max(a, b))
  }
  return entree <= sortie ? entree : null
}

/**
 * Les sortes de cassable (spec E4, « Objets cassables ») : une cloison fine et une palissade ferment une ouverture, un tas de
 * caisses et le mobilier du marché (jarres, corbeilles, cages…) encombrent un terrain ouvert. Un cassable est debout au début de la partie ; les balles, les explosions et les ennemis
 * le cassent, il ne se répare pas.
 */
export type SorteDeCassable = 'cloison' | 'palissade' | 'tas' | 'mobilier'

/** Un rectangle au sol : ses bornes en x et en z, et la hauteur de son sol. */
export interface Surface {
  x: [number, number]
  z: [number, number]
  niveau: number
}

/** Ce qu'un endroit est pour le son et la lumière de l'habillage (E6) : dans un bâtiment, dehors, dans une rue, sur un pont, sur une terrasse. */
export type Nature = 'couvert' | 'ciel ouvert' | 'rue' | 'pont' | 'terrasse'

/** Les quatre lieux du quartier (GDD § 6), chacun avec son repère. */
export type Lieu = 'quai et halle aux poissons' | 'place du marché' | 'cour au banian' | 'marché et mezzanine' | LieuDuVillage | LieuDuTemple
/** Ceux du village flottant (#121). */
export type LieuDuVillage = 'le quai' | 'l’arrivée' | 'le bateau-restaurant' | 'la jonque échouée' | 'les maisons flottantes' | 'la ferme à poissons' | 'le chantier de bateaux'

/** Ceux du temple (#123). */
export type LieuDuTemple = 'l’avenue' | 'les jardins' | 'la cour du temple' | 'la grande salle' | 'le quai du canal'

/** Un endroit du décor : un rectangle de sol, le lieu auquel il appartient et sa nature. */
export interface Endroit extends Surface {
  lieu: Lieu
  nature: Nature
  /** Le nom de sa zone sur le plan (« quai », « resto », « street_4 ») : le son en tire son écho. */
  zone?: string
}

/** Ce qui se ramasse pour fabriquer à l'atelier (#103). */
export const MATERIAUX = ['bois', 'ferraille', 'poudre'] as const
export type Materiau = (typeof MATERIAUX)[number]

/**
 * Un accès scellé (#103) : une bouche d'égout, à plat au sol, ou une porte vers l'extérieur, que le joueur peut ouvrir. Rien n'y est solide.
 * Son `volume` est celui de ce qu'on voit fermé (`lacet` : où la porte regarde, 0 le sud).
 */
export interface Scelle {
  sorte: 'egout' | 'porte'
  volume: Volume
}

/** Une zone du quartier (#113) : la vague qui l'ouvre, et ses sols, par le nom d'une zone du plan ; un sol partagé, entre ces deux z. `dedans` : ses fermetures s'ouvrent aussi de l'intérieur. */
export interface ZoneOuvrable {
  vague: number
  sols: Record<string, [number, number] | null>
  dedans?: true
}
/** Ce qui ferme le passage entre deux zones, tant que l'une des deux l'est : `volume`, plein, ce qu'on en voit ; `dessus`, jusqu'où un corps ne passe pas, sans rien cacher ni arrêter d'autre. */
export interface Fermeture {
  volume: Volume
  dessus?: Volume
  entre: [string, string]
  /**
   * Comment elle s'ouvre (#122). `percee` : les ennemis enfermés dans la seconde zone l'enfoncent, à sa vague ; une seule par zone. `barree` : le joueur la débarre du côté de `cle`,
   * à tout moment ; personne d'autre. `suit` : elle tombe d'elle-même dès que ses deux zones sont ouvertes, sans qu'on y cogne. `jamais` : elle reste toute la partie.
   */
  mode: 'percee' | 'barree' | 'suit' | 'jamais'
  cle?: string
  /** Le modèle qui l'habille. */
  sorte: SorteDeFermeture
}
export type SorteDeFermeture = 'porte' | 'briques' | 'bambous' | 'rue' | 'ligne' | 'bouchon'
/** Un passage à fabriquer sur place, d'un bout ou de l'autre, une fois ouvertes les deux zones qu'il relie : son tablier, et le bois qu'il demande. */
export interface Passage {
  entre: [string, string]
  volume: Volume
  bois: number
}

export interface Decor {
  /** Son nom, que la partie recopie dans son journal. */
  nom?: string
  paves: Pave[]
  /** Ce que l'affichage dessine à la place des pavés de collision, quand les deux diffèrent (les marches d'un escalier, monté par une rampe). */
  dessin?: Pave[]
  /** Où le joueur commence, et où il recommence s'il sort du décor ; `pieds` est la hauteur de son sol, 0 sans elle. */
  depart: { x: number; z: number; pieds?: number }
  /**
   * Les surfaces marquées du maillage de navigation, par leur nom : ce qui s'y trouve se ferme et se rouvre aux ennemis
   * sans rien régénérer (les emplacements des barricades, les liaisons de l'arène).
   */
  surfaces?: Record<string, Boite>
  /** Les emplacements des barricades et des cassables, par leur nom : le volume de chacun. Chacun a sa surface marquée, du même nom. */
  emplacements?: Record<string, Volume>
  /** Ceux des emplacements qui portent un cassable, et sa sorte : le joueur n'y pose ni n'y répare rien. */
  cassables?: Record<string, SorteDeCassable>
  /** Les bidons explosifs, par leur nom : le volume de chacun ; les ennemis en font le tour. */
  bidons?: Record<string, Volume>
  /** Les petits trous au bas des murs, où l'on passe accroupi : leur milieu au sol, l'axe où on les traverse et l'épaisseur du mur. */
  trous?: { x: number; z: number; axe: 'x' | 'z'; epaisseur: number; /** La hauteur du sol, 0 sans elle. */ pieds?: number }[]
  /** Les caisses scellées, par leur nom : leur volume, solide, et l'ancien poste de l'armée où elles sont (caisses.ts). */
  caisses?: Record<string, { volume: Volume; poste: string }>
  /**
   * Les places où un matériau peut se trouver, par leur nom : le milieu, le sol dessous (`pieds`), la hauteur du tas au-dessus de ce sol, s'il est
   * sur un meuble (`haut`, 0 sans elle), ce que la place accepte (`sortes`, tout sans elles), et le secteur du quartier : les tas se partagent entre eux (materiaux.ts).
   */
  materiaux?: Record<string, { x: number; z: number; pieds: number; secteur: string; haut?: number; sortes?: Materiau[]; /** Une réserve de planches : toujours là, elle donne autant de bois d'un coup. */ lot?: number }>
  /** L'atelier (#103) : l'établi, dos à un mur, solide (`garnir`) mais à part de `paves`, et le carré devant lui d'où l'on fabrique. */
  atelier?: { volume: Volume; carre: Surface }
  /** Les zones qui s'ouvrent vague après vague, ce qui les ferme, et les passages à fabriquer entre leurs étages (ouvertures.ts). Sans elles, tout est ouvert. */
  zones?: Record<string, ZoneOuvrable>
  fermetures?: Record<string, Fermeture>
  passages?: Record<string, Passage>
  /** Les accès scellés, par leur nom. */
  scelles?: Record<string, Scelle>
  /** Les carrés des points d'achat : le joueur y achète quand ses pieds sont dedans, au niveau du carré. */
  pointsDAchat?: Partial<Record<PointDAchat, Surface>>
  /** Les sols du décor, chacun avec son lieu et sa nature : `endroit` les lit. */
  endroits?: Endroit[]
  /** Le gong qu'on frappe pour appeler la vague, son volume, solide ; son `lacet` dit où regarde le disque (0 : le sud). Avec lui, rien d'autre ne la lance ; sans lui, c'est le compte à rebours. */
  gong?: Volume
  /** Les pistolets à prendre (#113) : le premier trouvé arme le joueur, l'autre en met un dans chaque main. `balles` : ce qui l'accompagne. `depart` : celui qu'il a déjà quand tout est ouvert dès le début. */
  pistolets?: Record<string, { x: number; z: number; pieds: number; haut?: number; balles: number; depart?: true }>
  /** Une cloche qui appelle la vague comme lui, ailleurs dans le décor (#113). */
  cloche?: Volume
  /** Combien de tourelles peuvent y être debout ensemble ; sans limite sans lui (porteur, 2026-12-31). */
  tourelles?: number
  /** L'eau et tout ce qui en vient, au village flottant (lagune.ts). */
  lagune?: Lagune
  /** Le temple à garder et ceux qui s'y abritent (sanctuaire.ts). */
  sanctuaire?: Sanctuaire
  /** La porte blindée du quai (#121) : fermée toute la partie, le boss l'enfonce pour entrer, à `boss` ; lui mort, on sort par `sortie`. */
  blindee?: { volume: Volume; boss: { x: number; z: number }; sortie: Surface }
  /** Des morts couchés dès le début, qui se relèvent à la première vague et en sont les premiers ennemis (porteur : « Oui, devant moi »). */
  couches?: { x: number; z: number }[]
  /**
   * La tyrolienne par où l'on arrive : son câble, du point `de` au point `a`, et sa flèche au milieu, en mètres ; où il pose le
   * joueur. Dessinée et jouée par l'ouverture ; la partie, elle, n'en connaît que le départ qu'on lui donne.
   */
  tyrolienne?: { de: [number, number, number]; a: [number, number, number]; fleche: number; arrivee: { x: number; z: number } }
  /** Ce que le jeu écrit de ce décor : son titre à l'écran de départ, son nom dans une phrase (« dans l'arène »), celui de chaque emplacement. */
  aLEcran?: { titre: string; dans: string }
  /** Ce que les robots joueurs savent du décor (spec E2, « Robots »). */
  robots?: {
    /** La boucle que suivent l'économe et le coureur, chaque point à la hauteur de son sol. */
    boucle: Point[]
    /** Les recoins du campeur : où il se tient, ce qu'il regarde, la barricade qu'il entretient et d'où il la pose. Sa graine choisit le sien. */
    recoins: { ou: Point; regard: { x: number; z: number }; /** Un emplacement du décor, ou les pièces qu'il pose lui-même. */ barricade: string | { x: number; z: number; lacet: number }[]; devant: Point }[]
  }
  /** Le circuit du robot de mesure, tour par tour (le premier porte le numéro 0). */
  circuit?: (tour: number) => Jalon[]
}

/** Un point du circuit d'un robot. */
export interface Jalon {
  x: number
  z: number
  /** Hauteur minimale des pieds pour que le point compte comme atteint (estrade, dalle). */
  pieds?: number
  sprint?: boolean
  saut?: boolean
  /** Pousser vers le point jusqu'à rester immobile ce nombre de pas, puis passer au suivant : sert à buter contre un obstacle. */
  pousser?: number
}

/**
 * L'endroit où se tiennent ces pieds, ceux du joueur ou d'un ennemi : le plus haut sol du décor sous eux, à un demi-mètre près
 * (sur un escalier, une caisse ou en plein saut, c'est le sol d'en dessous). Null hors de tout sol, et dans un décor sans endroits.
 */
export function endroit({ endroits = [] }: Pick<Decor, 'endroits'>, x: number, pieds: number, z: number): Endroit | null {
  let trouve: Endroit | null = null
  for (const e of endroits)
    if (x >= e.x[0] && x <= e.x[1] && z >= e.z[0] && z <= e.z[1] && e.niveau <= pieds + 0.5 && (!trouve || e.niveau > trouve.niveau)) trouve = e
  return trouve
}

/** Hors du décor : sous le sol, ou à la verticale d'aucun pavé de sol (au-delà des murs du pourtour). */
export function horsDuDecor({ paves, lagune }: Pick<Decor, 'paves' | 'lagune'>, x: number, pieds: number, z: number): boolean {
  if (pieds < (lagune ? -2.5 : -0.5)) return true
  return !paves.some((p) => (p.type === 'sol' || p.type === 'fond') && Math.abs(x - p.centre[0]) <= p.taille[0] / 2 && Math.abs(z - p.centre[2]) <= p.taille[2] / 2)
}

const EPAISSEUR_RAMPE = 0.2
const LONGUEUR_RAMPE = Math.hypot(GRILLE, 1)
const ANGLE_RAMPE = Math.atan2(1, GRILLE)

function sol(): Pave[] {
  // Dalles de 4 m, jamais une dalle unique : le contrôleur de Rapier s'enfonce au centre d'un grand pavé (docs/recherche/bibliotheques.md, « Rapier »).
  const dalles: Pave[] = []
  for (let x = -DEMI_SALLE + GRILLE / 2; x < DEMI_SALLE; x += GRILLE)
    for (let z = -DEMI_SALLE + GRILLE / 2; z < DEMI_SALLE; z += GRILLE)
      dalles.push({ type: 'sol', centre: [x, -0.5, z], taille: [GRILLE, 1, GRILLE] })
  return dalles
}

/** Centres au sol des trois travées d'arcade, adossées au mur nord : [x, z]. */
export const TRAVEES: [number, number][] = [
  [-10, -10],
  [-6, -10],
  [-2, -10],
]

/** Les pavés de collision d'une travée : les blocs du module d'arcade, que le script Blender lit aussi. */
function travee([x, z]: [number, number]): Pave[] {
  return arcade.blocs.map(({ centre, taille }) => ({
    type: 'travee',
    centre: [centre[0]! + x, centre[1]!, centre[2]! + z],
    taille: [taille[0]!, taille[1]!, taille[2]!],
  }))
}

export const STAND_DE_TIR: Decor = {
  nom: 'stand de tir',
  depart: { x: 0, z: 0 },
  paves: [
  ...sol(),
  // murs extérieurs
  { type: 'mur', centre: [0, 2, -12.5], taille: [26, HAUTEUR_MUR_DU_STAND, 1] },
  { type: 'mur', centre: [0, 2, 12.5], taille: [26, HAUTEUR_MUR_DU_STAND, 1] },
  { type: 'mur', centre: [-12.5, 2, 0], taille: [1, HAUTEUR_MUR_DU_STAND, 24] },
  { type: 'mur', centre: [12.5, 2, 0], taille: [1, HAUTEUR_MUR_DU_STAND, 24] },
  // murs intérieurs
  { type: 'mur', centre: [-6, 2, 2], taille: [4, HAUTEUR_MUR_DU_STAND, 0.5] },
  { type: 'mur', centre: [4, 2, 4], taille: [0.5, HAUTEUR_MUR_DU_STAND, 8] },
  // piliers
  { type: 'pilier', centre: [-4, 2, -4], taille: [1, HAUTEUR_MUR_DU_STAND, 1] },
  { type: 'pilier', centre: [4, 2, -4], taille: [1, HAUTEUR_MUR_DU_STAND, 1] },
  // estrade de 1 m dans l'angle sud-ouest, et sa rampe qui monte de x = -4 à x = -8
  { type: 'estrade', centre: [-10, 0.5, 10], taille: [GRILLE, 1, GRILLE] },
  {
    type: 'rampe',
    centre: [-6 - (EPAISSEUR_RAMPE / 2) * Math.sin(ANGLE_RAMPE), 0.5 - (EPAISSEUR_RAMPE / 2) * Math.cos(ANGLE_RAMPE), 10],
    taille: [LONGUEUR_RAMPE, EPAISSEUR_RAMPE, 2],
    pente: -ANGLE_RAMPE,
  },
  // dalle basse de 25 cm dans l'angle sud-est
  { type: 'dalle', centre: [10, 0.125, 10], taille: [GRILLE, 0.25, GRILLE] },
  ...TRAVEES.flatMap(travee),
  ],
}
