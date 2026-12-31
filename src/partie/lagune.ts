// Ce que le village flottant a de plus que le quartier (#121) : l'eau, d'où l'on se hisse et d'où les goules grimpent, le bateau ravitailleur, le poids des pontons, la goule aquatique
// tant qu'elle nage, le compagnon, les tireurs des barques, le crabe. Logique pure : la partie l'appelle à chaque pas, et garde l'argent et le journal.
import { distanceAuVolume, type Decor, type Surface, type Volume } from './decor.ts'
import type { Difficulte } from './difficulte.ts'
import { lePlusPres, type Equipe, type Place } from './equipe.ts'
import { SORTIE_DE_L_EAU, type Ennemis, type TypeEnnemi } from './ennemis.ts'
import { couche } from './membres.ts'
import type { Agent, Navigation } from './navigation.ts'
import type { Etat } from './partie.ts'
import { PAS, enPas, irregulier } from './pas.ts'
import { HAUTEUR_JOUEUR, type Physique, type Triplet } from './physique.ts'
import { MESURES } from './zones.ts'

/** Un ponton, et combien de constructions il porte. */
export interface Ponton extends Surface {
  nom: string
  charge: number
}
/** Une escale du bateau ravitailleur : où il s'amarre, le carré d'où l'on achète, son chemin sur l'eau depuis le large, et celui qui l'y ramène, l'avant devant. */
export interface Escale {
  nom: string
  lieu: string
  bateau: { x: number; z: number; cap: number }
  carre: Surface
  route: [number, number][]
  retour: [number, number][]
}
type Ici = { x: number; z: number }
export interface Lagune {
  /** La hauteur de l'eau. */
  eau: number
  pontons: Ponton[]
  escales: Escale[]
  compagnon: Ici & { assiegeants: number[][] }
  vigies: (Ici & { nom: string; haut: number })[]
  crabe: { travees: Record<string, Volume>; affuts: Ici[]; sortie: Ici; /** La travée qu'il brise à sa deuxième ficelle, puis à la troisième, et d'où. */ brise: { travee: string; affut: Ici }[] }
  depart: { escale: string }
}

// Tout ce qui suit est valeur de sensation.
/** Dans l'eau : l'allure (m/s) ; ce que retirent la chute, puis le froid à chaque tic (s) ; à quelle distance d'un bord on s'y accroche (m), et le temps de s'y hisser (s). */
export const NAGE = { allure: 3.2, chute: 12, froid: 8, tic: 1, prise: 1.5, hisser: 0.8 }
/** L'argent qu'on emporte au village, au plus. */
export const RATION = { argent: 500 }
/** L'accalmie, en secondes, et ce qu'il en reste après un achat au bateau ; face au crabe, combien d'ennemis il y a toujours, et toutes les combien de secondes il en vient un. */
export const ACCALMIE = { duree: 45, servi: 10, avecLeCrabe: 4, renfort: 5 }
/** D'où ils viennent : à quelle distance du joueur ceux qui marchent se hissent sur un bord, ceux de l'eau aussi (m) ; la part qui vient de la ville à pied, moindre loin du quai ; de combien un bord vaut mieux dans son dos, et sous ses yeux pour celles de l'eau, qu'on doit voir surgir (porteur, 2026-12-31) ; combien de bords ne resservent pas aussitôt, et à combien l'un de l'autre. */
const ABORDS = { marcheurs: [6, 18], nageuses: [3.5, 14], ville: 0.4, villeDeLoin: 0.15, loinDuQuai: 75, /** Sur le quai, tout se pose : ils viennent moitié des rues, moitié de la rivière, et plus serrés (porteur, 2026-12-31). */ quai: 0.5, presse: 0.6, dos: 4, face: 2, frais: 9, ecart: 5 } as const
const BATEAU = { allure: 10, taille: [9.4, 2.2, 3.4] as Triplet }
/** La goule aquatique : son allure dans l'eau, les secondes de bulles avant qu'elle sorte ou morde, d'où elle replonge, et ce qu'elle attend à terre avant. */
export const AQUATIQUE = { allure: 8, bulles: 1.2, loin: 16, aTerre: 4, morsure: 1.5 }
/** Sa vie ne remonte seule qu'au calme, jamais pendant un assaut ; il est soigné et protégé quand le joueur l'est (porteur, 2026-12-31). `pare` : la part d'un coup que prend son armure. */
export const COMPAGNON = { vie: 160, armure: 120, pare: 0.6, allure: 7, portee: 24, delai: 1, degats: 5, aTerre: 45, relever: 3, /** Au calme, ces secondes lui rendent toute sa vie. */ repos: 25, pres: 2.2, leurres: 2, /** Il se poste entre ces distances du joueur (m), change de place après tant de secondes, et rejoint au-delà ; un ennemi plus près que `large`, il s'écarte. */ poste: [3.5, 11], bouge: [1.6, 3.6], rejoint: 14, large: 5.5 } as const
const VIGIE = { delai: [16, 30] as const, foule: 14, portee: 70, degats: 220 }
/**
 * Le crabe ficelé. Dans son repère (droite, haut, avant), il porte quatre ficelles, un ventre et une carapace qui arrête tout. `coups` : les secondes de signal,
 * le rayon, et la part des dégâts d'une goule que chacun retire.
 */
export const CRABE = {
  ficelles: [[-2.1, 1.7, 1.9], [2.1, 1.7, 1.9], [-2.75, 1.3, -0.2], [2.75, 1.3, -0.2]] as Triplet[],
  rayonFicelle: 0.6,
  ventre: [0, 1.1, 1.6] as Triplet,
  rayonVentre: 1.05,
  carapace: { centre: [0, 1.9, 0] as Triplet, rayons: [3.3, 1.5, 2.1] as Triplet },
  dehors: -0.7,
  fond: -4.8,
  allure: 10,
  portee: 9,
  coups: { pince: { signal: 0.95, rayon: 2, part: 1.6 }, balayage: { signal: 1.1, rayon: 9, part: 1.2 }, masse: { signal: 1.2, rayon: 3.8, part: 1.1 }, jet: { signal: 1.1, rayon: 2.3, part: 1 }, travee: { signal: 1.8, rayon: 5.5, part: 1 } },
  /** Entre deux coups, selon ce qu'il a perdu de ficelles. */
  delais: [2.4, 2, 1.6, 1.3, 0.9],
  bulles: 1.4,
}
export type CoupDuCrabe = keyof typeof CRABE.coups

export type Parole = 'secours' | 'merci' | 'frere' | 'derriere' | 'releve' | 'debout' | 'eau' | 'bateau' | 'large' | 'crabe' | 'cordes' | 'corde' | 'ventre' | 'jet' | 'fini'
export interface EtatCompagnon extends Ici {
  pieds: number
  cap: number
  etape: 'encercle' | 'suit' | 'aTerre' | 'mort'
  /** De 0 à 1, comme son armure. */
  vie: number
  armure: number
  /** À terre : les secondes qu'il lui reste, et la part du geste qui le relève. */
  reste: number
  geste: number
  /** Le joueur est assez près pour le relever ; en coop, celui dont l'état parle. */
  readonly devant: boolean
  marche: boolean
}
export interface EtatCrabe extends Ici {
  etape: 'nage' | 'bulles' | 'dehors' | 'etourdi' | 'plonge' | 'mort'
  y: number
  cap: number
  /** Ce qu'il reste de chaque ficelle, de 0 à 1 ; de même du ventre, et du tout. */
  ficelles: number[]
  ventre: number
  vie: number
  /** Son coup en préparation : où il tombera, et la part du signal déjà donnée. */
  coup: { sorte: CoupDuCrabe; x: number; y: number; z: number; part: number; cote: -1 | 1; travee?: string } | null
}
export interface EtatLagune {
  /** Ceci et `hisse` : du joueur dont l'état parle. */
  readonly dansLEau: boolean
  /** Il se hisse sur un bord : la part déjà faite, de 0 à 1. */
  readonly hisse: number | null
  /** `absent` : à l'ancre, au large, bien en vue. */
  bateau: { etape: 'absent' | 'arrive' | 'amarre' | 'part'; escale: string; x: number; z: number; cap: number }
  /** Celles qui nagent ; `bulles` : la part de l'annonce déjà donnée, 0 en route. */
  nageuses: (Ici & { id: number; cap: number; bulles: number; vers: Ici | null })[]
  compagnon: EtatCompagnon
  crabe: EtatCrabe | null
  /** Ce que le crabe a lancé, en l'air : un mort ou un rocher (porteur, 2026-12-31). */
  jets: { id: number; sorte: 'mort' | 'rocher'; de: Triplet; vers: Triplet; part: number }[]
  /** Les travées qu'il a brisées. */
  brisees: string[]
  /** Où aller pour partir, la partie gagnée. */
  depart: Surface | null
}
export type EvenementLagune =
  | { type: 'eau'; etape: 'entre' | 'hisse' | 'sort' | 'froid'; point: Triplet }
  | { /** Un ennemi sort de l'eau, ou y retourne. */ type: 'surgit' | 'plonge'; ennemi: number; point: Triplet }
  | { type: 'bulles'; point: Triplet }
  | { type: 'bateau'; etape: 'cloche' | 'amarre' | 'part'; escale: string }
  | { type: 'tirAllie'; auteur: string; de: Triplet; vers: Triplet }
  | { type: 'parole'; phrase: Parole }
  | { type: 'compagnon'; etape: 'secouru' | 'touche' | 'aTerre' | 'releve' | 'mort' }
  | { type: 'crabe'; etape: 'bulles' | 'sort' | 'plonge' | 'signal' | 'coup' | 'carapace' | 'touche' | 'ficelle' | 'travee' | 'mort'; point: Triplet; sorte?: CoupDuCrabe; ficelle?: number }

const versCap = (de: number, vers: number, pas: number) => {
  const ecart = Math.atan2(Math.sin(vers - de), Math.cos(vers - de))
  return de + Math.max(-pas, Math.min(pas, ecart))
}
const plan = (a: Ici, b: Ici) => Math.hypot(a.x - b.x, a.z - b.z)
/** Un point du crabe, de son repère à celui de la carte. */
export function duCrabe({ x, y, z, cap }: Pick<EtatCrabe, 'x' | 'y' | 'z' | 'cap'>, [droite, haut, avant]: Triplet): Triplet {
  return [x - droite * Math.cos(cap) + avant * Math.sin(cap), y + haut, z + droite * Math.sin(cap) + avant * Math.cos(cap)]
}
/** Où cette demi-droite entre dans cette boule aplatie, tournée comme le crabe ; null si elle la manque. */
function entrer(origine: Triplet, direction: Triplet, centre: Triplet, [rx, ry, rz]: Triplet, cap: number): number | null {
  const tourner = (v: Triplet): Triplet => [(-v[0] * Math.cos(cap) + v[2] * Math.sin(cap)) / rx, v[1] / ry, (v[0] * Math.sin(cap) + v[2] * Math.cos(cap)) / rz]
  const [o, d] = [tourner([origine[0] - centre[0], origine[1] - centre[1], origine[2] - centre[2]]), tourner(direction)]
  const [a, b, c] = [d[0] ** 2 + d[1] ** 2 + d[2] ** 2, o[0] * d[0] + o[1] * d[1] + o[2] * d[2], o[0] ** 2 + o[1] ** 2 + o[2] ** 2 - 1]
  const delta = b * b - a * c
  if (delta < 0) return null
  const t = (-b - Math.sqrt(delta)) / a
  return t >= 0 ? t : c < 0 ? 0 : null
}

interface Jeu {
  etat: Etat
  equipe: Equipe
  decor: Decor
  difficulte: Difficulte
  navigation: Navigation
  physique: Physique
  ennemis: Ennemis
  hasard: () => number
  /** Le joueur perd ces points, après tant de pas de signal. */
  blesser(degats: number, signal: number): void
  /** Une balle alliée a touché cet ennemi. */
  atteindre(touche: NonNullable<ReturnType<Ennemis['tirer']>>, origine: Triplet, direction: Triplet): void
  /** Ce coup sur cette pièce posée. */
  abimer(nom: string, degats: number): void
  /** Une travée vient de tomber : le plan de marche la perd. */
  barrer(): void
  /** Tous ceux qui restent meurent avec le crabe. */
  balayer(centre: Triplet): void
}

/**
 * Près de qui arrive le suivant, et de combien l'écart entre deux arrivées se resserre. `presse` : cet écart pour chacun, 1 d'ordinaire ;
 * à plusieurs, celui qui est sur le quai en a plus, et les autres pas un de plus.
 */
export function creerArrivees<J extends { rang: number }>(presse: (j: J) => number) {
  const dus = new Map<number, number>()
  const total = (joueurs: readonly J[]) => joueurs.reduce((n, j) => n + 1 / presse(j), 0)
  return {
    presse: (joueurs: readonly J[]) => joueurs.length / total(joueurs),
    suivant(joueurs: readonly J[]) {
      const du = (j: J) => dus.get(j.rang) ?? 0
      for (const j of joueurs) dus.set(j.rang, du(j) + 1 / presse(j))
      const lui = joueurs.reduce((a, b) => (du(b) > du(a) ? b : a))
      dus.set(lui.rang, du(lui) - total(joueurs))
      return lui
    },
  }
}

export function creerLagune(jeu: Jeu) {
  const { etat, equipe, decor, difficulte, navigation, physique, ennemis, hasard, blesser } = jeu
  const lieu = decor.lagune!
  const dire = (e: EvenementLagune) => void etat.evenements.push(e)
  const force = difficulte.ennemis.goule.degats
  const sols = decor.paves.filter((p) => p.type === 'sol' || (p.type === 'dalle' && p.centre[1] < 1.6)) // les planches, et le pont de la jonque
  const sur = ({ x, z }: Ici, { centre, taille }: Volume) => Math.abs(x - centre[0]) < taille[0] / 2 && Math.abs(z - centre[2]) < taille[2] / 2
  const travee = (p: Ici) => Object.entries(lieu.crabe.travees).find(([, volume]) => sur(p, volume))?.[0]
  const surUnPonton = (p: Ici) => sols.some((s) => sur(p, s))
  /** Le bord des pontons, tous les mètres et demi : un pied sur les planches, et l'eau juste devant. C'est par là que tout sort de l'eau. */
  const tousLesBords = [...sols, ...Object.values(lieu.crabe.travees)].flatMap(({ centre: [x, y, z], taille: [l, h, p] }) =>
    ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).flatMap(([dx, dz]) => {
      const long = dx ? p : l
      return Array.from({ length: Math.max(1, Math.round(long / 1.5)) }, (_, i, tous = Math.max(1, Math.round(long / 1.5))) => {
        const u = ((i + 0.5) / tous - 0.5) * long
        const bord = { x: x + (dx ? (dx * l) / 2 : u), z: z + (dz ? (dz * p) / 2 : u) }
        const [dedans, dehors] = [{ x: bord.x - dx * 0.75, z: bord.z - dz * 0.75 }, { x: bord.x + dx * 0.9, z: bord.z + dz * 0.9 }]
        return { dedans, dehors, haut: y + h / 2, sur: travee(dedans), sous: travee(dehors) }
      })
    }),
  ).filter(({ dedans, dehors, haut }) => {
    // Un mur au ras de l'eau ne se traverse pas ; un garde-corps s'enjambe.
    const l = plan(dedans, dehors)
    return haut < 2 && !surUnPonton(dehors) && navigation.sol({ x: dedans.x, y: haut, z: dedans.z }, { x: 0.3, y: 0.4, z: 0.3 }) !== null && physique.lancerRayon([dehors.x, haut + 1.35, dehors.z], [(dedans.x - dehors.x) / l, 0, (dedans.z - dehors.z) / l], l) === null
  })
  /** Ceux d'une travée tombent avec elle, et ouvrent ceux qui la touchaient. */
  const debout = (nom: string | undefined) => nom !== undefined && !etatLagune.brisees.includes(nom)
  const bords = () => tousLesBords.filter((b) => (!b.sur || debout(b.sur)) && !debout(b.sous))
  const libre = (p: Ici, ecart = 0.9) => etat.ennemis.every((e) => plan(e, p) > ecart)
  /** Les fonds de ruelle, au bout de la ville : ceux qui viennent à pied y naissent, sans qu'on les voie. */
  const ruelles = navigation.places.filter(({ x }) => x < lieu.pontons.find((p) => p.nom === 'quai')!.x[0] - 1)
  const frais: Ici[] = []
  /** Un bord au hasard à cette distance du joueur, dans son dos de préférence, et jamais deux fois de suite au même endroit ; null : aucun. */
  function choisirUnBord({ joueur, lacet }: Place, [auMoins, auPlus]: readonly [number, number], pris: (p: Ici) => boolean = () => false, faceALui = false) {
    const { lagune } = etat
    const debouts = equipe.debouts()
    const parmi = bords().filter(({ dedans, haut }) => {
      if (haut > 0.1) return false
      const d = plan(dedans, joueur)
      return debouts.every((j) => plan(dedans, j.joueur) > auMoins) && d < auPlus && nePasGener(dedans) && !pris(dedans) && (lagune!.compagnon.etape !== 'encercle' || plan(dedans, lagune!.compagnon) > 6)
    })
    const neufs = parmi.filter(({ dedans }) => frais.every((f) => plan(f, dedans) > ABORDS.ecart))
    const liste = neufs.length ? neufs : parmi
    const poids = liste.map(({ dedans: d }) => (-Math.sin(lacet) * (d.x - joueur.x) - Math.cos(lacet) * (d.z - joueur.z) < 0 !== faceALui ? (faceALui ? ABORDS.face : ABORDS.dos) : 1))
    let tirage = hasard() * poids.reduce((a, b) => a + b, 0)
    const bord = liste[poids.findIndex((p) => (tirage -= p) <= 0)]
    if (!bord) return null
    frais.push(bord.dedans)
    if (frais.length > ABORDS.frais) frais.shift()
    return bord
  }
  const nePasGener = (p: Ici) => libre(p) && navigation.sol({ x: p.x, y: 0, z: p.z }, { x: 0.3, y: 0.4, z: 0.3 }) !== null

  // --- Ce qui est solide et change : les travées, le bateau à chaque escale ---
  const travees = Object.entries(lieu.crabe.travees).map(([nom, volume]) => ({ nom, volume, rang: physique.ajouter(volume, true) }))
  for (const { rang } of travees) physique.barricade(rang, true)
  const coques = lieu.escales.map(({ bateau: { x, z, cap } }) => physique.ajouter({ centre: [x, BATEAU.taille[1] / 2 - 1, z], taille: BATEAU.taille, lacet: cap - Math.PI / 2 }, true))

  const { x: cx, z: cz } = lieu.compagnon
  /** Ce que l'eau sait de chaque joueur. */
  const nageurs: { dansLEau: boolean; hisse: number | null; froid: number; prise: { de: Triplet; bord: (typeof tousLesBords)[number]; pas: number } | null }[] = []
  const nageur = (rang = equipe.rang()) => (nageurs[rang] ??= { dansLEau: false, hisse: null, froid: 0, prise: null })
  const pres = (c: Ici & { pieds: number }, { joueur }: Pick<Place, 'joueur'>) => plan(c, joueur) < COMPAGNON.pres && Math.abs(joueur.pieds - c.pieds) < 1.5
  const etatLagune: EtatLagune = {
    get dansLEau() { return nageur().dansLEau },
    get hisse() { return nageur().hisse },
    bateau: { etape: 'absent', escale: lieu.escales[0]!.nom, x: lieu.escales[0]!.route[0]![0], z: lieu.escales[0]!.route[0]![1], cap: -Math.PI / 2 },
    nageuses: [],
    compagnon: { x: cx, z: cz, pieds: 0, cap: 0, etape: 'encercle', vie: 1, armure: 1, reste: 0, geste: 0, get devant() { return this.etape === 'aTerre' && pres(this, etat) }, marche: false },
    crabe: null,
    jets: [],
    brisees: [],
    depart: null,
  }

  // --- L'eau ---
  function mouiller() {
    const { x, z, pieds } = etat.joueur
    const lui = nageur()
    const avant = lui.dansLEau
    const ici = (lui.dansLEau = pieds < lieu.eau - 0.2)
    if (ici !== avant) dire({ type: 'eau', etape: ici ? 'entre' : 'sort', point: [x, lieu.eau, z] })
    const froid = (lui.froid = ici ? lui.froid + 1 : 0)
    if (!ici || etat.victoire || lui.hisse !== null || (froid !== 1 && froid % enPas(NAGE.tic))) return
    etat.vie = Math.max(0, etat.vie - (froid === 1 ? NAGE.chute : NAGE.froid))
    dire({ type: 'eau', etape: 'froid', point: [x, lieu.eau, z] })
  }

  /** Il nage contre un bord, n'importe lequel : il s'y accroche et s'y hisse. Rend où il est à ce pas, ou null s'il ne se hisse pas. */
  function hisser(vx: number, vz: number): Triplet | null {
    const { x, z, pieds } = etat.joueur
    const lui = nageur()
    const allure = Math.hypot(vx, vz)
    if (!lui.prise && lui.dansLEau && allure > 0.1) {
      const [bord] = bords()
        .filter(({ dedans, dehors, haut }) => {
          const [dx, dz] = [dedans.x - dehors.x, dedans.z - dehors.z]
          return plan({ x, z }, { x: dedans.x - dx / 2, z: dedans.z - dz / 2 }) < NAGE.prise && (vx * dx + vz * dz) / allure / Math.hypot(dx, dz) > 0.3 && navigation.sol({ x: dedans.x, y: haut, z: dedans.z }, { x: 0.3, y: 0.4, z: 0.3 }) !== null
            // Ni sous une pièce posée au bord : il la traverserait.
            && !etat.emplacements.some((e) => e.solidite > 0 && Math.abs(e.volume.centre[1] - haut) < 3 && distanceAuVolume(dedans, e.volume) < 0.35)
        })
        .sort((a, b) => plan(a.dedans, { x, z }) - plan(b.dedans, { x, z }))
      if (bord) {
        lui.prise = { de: [x, pieds, z], bord, pas: 0 }
        dire({ type: 'eau', etape: 'hisse', point: [x, lieu.eau, z] })
      }
    }
    const { prise } = lui
    if (!prise) return null
    const part = Math.min(1, ++prise.pas / enPas(NAGE.hisser))
    const { de, bord: { dedans, dehors, haut: planches } } = prise
    // D'abord droit vers le haut, contre le bord ; puis par-dessus, un genou sur les planches.
    const doux = (t: number) => t * t * (3 - 2 * t)
    const [haut, dessus] = [doux(Math.min(1, part / 0.65)), doux(Math.max(0, (part - 0.45) / 0.55))]
    const pied = { x: de[0] + (dehors.x + (dedans.x - dehors.x) * 0.25 - de[0]) * haut * 0.6, z: de[2] + (dehors.z + (dedans.z - dehors.z) * 0.25 - de[2]) * haut * 0.6 }
    lui.hisse = part < 1 ? part : null
    if (part >= 1) lui.prise = null
    return [pied.x + (dedans.x - pied.x) * dessus, de[1] + (planches + 0.02 - de[1]) * haut, pied.z + (dedans.z - pied.z) * dessus]
  }

  // --- Le bateau ravitailleur ---
  let [escale, abscisse, suivante] = [lieu.escales[0]!, 0, 0]
  const longueurs = (route: [number, number][]) => route.slice(1).map(([x, z], i) => Math.hypot(x - route[i]![0], z - route[i]![1]))
  /** Où il est après tant de mètres de sa route ; au bout, il se met à quai. */
  function surSaRoute(route: [number, number][], d: number) {
    for (const [i, l] of longueurs(route).entries()) {
      const [[x, z], [a, b]] = [route[i]!, route[i + 1]!]
      if (d <= l) return { x: x + ((a - x) * d) / l, z: z + ((b - z) * d) / l, cap: Math.atan2(a - x, b - z) }
      d -= l
    }
    const [[a, b], [x, z]] = [route.at(-2)!, route.at(-1)!]
    return { x, z, cap: Math.atan2(x - a, z - b) }
  }
  /** Où on l'attend, dès qu'il est revenu à l'ancre. */
  let appele: Escale | null = null
  const appeler = (vers: Escale) => void (appele = vers)
  function lever(vers: Escale) {
    ;[escale, abscisse, appele] = [vers, 0, null]
    Object.assign(etatLagune.bateau, { etape: 'arrive', escale: vers.nom })
    dire({ type: 'bateau', etape: 'cloche', escale: vers.nom })
  }
  /** Pas encore à quai quand l'assaut commence : il rejoint son chemin de retour par le point le plus proche. */
  function retourner(ici: Ici) {
    const total = longueurs(escale.retour).reduce((a, b) => a + b, 0)
    let [mieux, d] = [0, Infinity]
    for (let a = 0; a <= total; a += 1) {
      const e = plan(surSaRoute(escale.retour, a), ici)
      if (e < d) [mieux, d] = [a, e]
    }
    abscisse = mieux
  }
  function naviguer() {
    const { bateau } = etatLagune
    if (bateau.etape === 'absent' && appele) lever(appele)
    if (bateau.etape === 'absent' || bateau.etape === 'amarre') return
    const route = bateau.etape === 'arrive' ? escale.route : escale.retour
    const total = longueurs(route).reduce((a, b) => a + b, 0)
    // Toujours l'avant devant : il regarde où sa route le mène, et ralentit tant qu'il n'y est pas tourné ; il s'approche et repart doucement.
    const devant = surSaRoute(route, Math.min(total, abscisse + 3.5))
    const vers = Math.hypot(devant.x - bateau.x, devant.z - bateau.z) > 0.5 && total - abscisse > (bateau.etape === 'arrive' ? 5 : 0) ? Math.atan2(devant.x - bateau.x, devant.z - bateau.z) : bateau.etape === 'arrive' ? escale.bateau.cap : devant.cap
    bateau.cap = versCap(bateau.cap, vers, 1.3 * PAS)
    abscisse = Math.min(total, abscisse + BATEAU.allure * PAS * Math.max(0.12, Math.cos(vers - bateau.cap)) * Math.max(0.2, Math.min(1, (total - abscisse) / 14, (abscisse + 3) / 10)))
    const { x, z } = surSaRoute(route, abscisse)
    Object.assign(bateau, { x, z })
    if (bateau.etape === 'part' && total - abscisse < 0.3) bateau.etape = 'absent'
    if (bateau.etape !== 'arrive' || total - abscisse > 0.3) return
    Object.assign(bateau, escale.bateau, { etape: 'amarre' })
    // Un nageur sous sa coque remonte sur le ponton.
    for (const { rang, joueur } of equipe.debouts()) if (distanceAuVolume(joueur, { centre: [bateau.x, 0, bateau.z], taille: BATEAU.taille, lacet: bateau.cap - Math.PI / 2 }) < 0.6 && joueur.pieds < 0) equipe.pour(rang, () => equipe.deplacer((escale.carre.x[0] + escale.carre.x[1]) / 2, (escale.carre.z[0] + escale.carre.z[1]) / 2))
    physique.barricade(coques[lieu.escales.indexOf(escale)]!, true)
    dire({ type: 'bateau', etape: 'amarre', escale: escale.nom })
    if (etat.victoire) etatLagune.depart = escale.carre
    else if (etatLagune.compagnon.etape === 'suit') parler('bateau')
  }

  // --- Les goules aquatiques, tant qu'elles nagent ---
  let nees = 0
  const nageuses: (EtatLagune['nageuses'][number] & { vie: number; attente: number; bord: (typeof tousLesBords)[number] | null; /** Où était le joueur quand elle a choisi son bord. */ choix: Ici })[] = []
  /** Les pas passés à terre par chacune, par son `id` d'ennemi. */
  const aTerre = new Map<number, number>()
  function plonger(ou: Ici, vie: number) {
    nageuses.push({ id: ++nees, x: ou.x, z: ou.z, cap: 0, bulles: 0, vers: null, vie, attente: enPas(hasard()), bord: null, choix: ou })
  }
  function nager() {
    const debouts = equipe.debouts()
    const dansLEau = debouts.filter((j) => nageur(j.rang).dansLEau)
    for (const n of [...nageuses]) {
      const proie = dansLEau.length > 0
      const lui = lePlusPres(proie ? dansLEau : debouts, n)
      const { joueur } = lui
      if (n.bulles === 0) {
        // Vers un bord près du joueur : jamais deux au même.
        const pris = (p: Ici) => nageuses.some((a) => a !== n && a.vers && plan(a.vers, p) < 1.5)
        if (!proie && (!n.vers || (plan(n.vers, joueur) > AQUATIQUE.loin && plan(n.choix, joueur) > 5))) {
          n.bord = choisirUnBord(lui, ABORDS.nageuses, pris, true) ?? choisirUnBord(lui, [2.2, 30], pris, true) ?? choisirUnBord(lui, [2.2, 60], pris, true)
          n.choix = { x: joueur.x, z: joueur.z }
          n.vers = n.bord?.dedans ?? null
        }
        const but = proie ? joueur : n.bord?.dehors
        if (!but) continue
        const d = plan(n, but)
        if (d > (proie ? 1 : 0.3)) {
          n.cap = Math.atan2(but.x - n.x, but.z - n.z)
          const pas = Math.min(d, AQUATIQUE.allure * PAS)
          n.x += Math.sin(n.cap) * pas
          n.z += Math.cos(n.cap) * pas
          continue
        }
        if (--n.attente > 0) continue
        dire({ type: 'bulles', point: [n.x, lieu.eau, n.z] })
        if (etatLagune.compagnon.etape === 'suit' && hasard() < 0.35) parler('eau')
      }
      n.bulles = Math.min(1, n.bulles + 1 / enPas(AQUATIQUE.bulles))
      if (n.bulles < 1) continue
      n.bulles = 0
      n.attente = enPas(1)
      if (proie) {
        if (plan(n, joueur) < AQUATIQUE.morsure && !etat.victoire) {
          equipe.pour(lui.rang, () => {
            etat.evenements.push({ type: 'coup', ennemi: -n.id, degats: difficulte.ennemis.aquatique.degats, allonge: false })
            blesser(difficulte.ennemis.aquatique.degats, enPas(AQUATIQUE.bulles))
          })
        }
        continue
      }
      const ou = n.bord
      n.vers = n.bord = null
      if (!ou || !nePasGener(ou.dedans) || debouts.some((j) => plan(ou.dedans, j.joueur) < 1) || ennemis.etat().length >= etat.plafond) continue
      nageuses.splice(nageuses.indexOf(n), 1)
      sortir('aquatique', ou, n.vie)
    }
    // Trop loin du joueur, une goule aquatique à terre replonge au premier bord.
    for (const e of etat.ennemis) {
      if (e.type !== 'aquatique' || e.passage) continue
      const depuis = (aTerre.get(e.id) ?? 0) + 1
      aTerre.set(e.id, depuis)
      if (depuis < enPas(AQUATIQUE.aTerre) || e.signal || e.renverse || Math.abs(e.pieds) > 0.5 || debouts.some((j) => plan(e, j.joueur) < AQUATIQUE.loin)) continue
      const bord = bords().find(({ dedans }) => plan(dedans, e) < 1.6)
      const vie = bord && ennemis.oter(e.id)
      if (!bord || !vie) continue
      dire({ type: 'plonge', ennemi: e.id, point: [bord.dehors.x, lieu.eau, bord.dehors.z] })
      plonger(bord.dehors, vie)
    }
    etatLagune.nageuses = nageuses.map(({ id, x, z, cap, bulles, vers }) => ({ id, x, z, cap, bulles, vers }))
  }
  /** Il s'accroche au bord et se hisse : on le voit monter. */
  function sortir(type: TypeEnnemi, { dedans, dehors }: (typeof tousLesBords)[number], vie: number) {
    const l = plan(dedans, dehors)
    const { recul } = SORTIE_DE_L_EAU
    const de = { x: dehors.x + ((dedans.x - dehors.x) / l) * (0.9 - recul), z: dehors.z + ((dedans.z - dehors.z) / l) * (0.9 - recul) }
    const id = ennemis.surgir(type, { x: dedans.x, z: dedans.z, pieds: 0 }, vie, de)
    aTerre.set(id, 0)
    dire({ type: 'surgit', ennemi: id, point: [de.x, lieu.eau, de.z] })
  }

  // --- Le compagnon ---
  const agent: Agent = navigation.ajouter(cx, 0, cz, 0.4, COMPAGNON.allure, HAUTEUR_JOUEUR, 'saut')
  agent.arreter()
  const assiegeants = new Set<number>()
  let armureDuCompagnon: number = COMPAGNON.armure
  let [tirer, derniereParole, avertit] = [0, -Infinity, -Infinity]
  /** Les pas qu'il reste à ce poste. */
  let poste = 0
  /** Ce qu'il a encore à dire, une phrase après l'autre. */
  let suite: Parole[] = []
  const raconter = (...phrases: Parole[]) => void (suite = phrases)
  function parler(phrase: Parole, sansAttendre = false) {
    if (!sansAttendre && suite.length) return
    if (!sansAttendre && etat.pas - derniereParole < enPas(3)) return
    derniereParole = etat.pas
    dire({ type: 'parole', phrase })
  }
  /** Le premier ennemi que rien ne cache d'ici, du plus proche au plus loin. */
  function viser(de: Triplet, portee: number, parmi = etat.ennemis) {
    const candidats = parmi.map((e) => {
      const v: Triplet = [e.x - de[0], e.pieds + (couche(e) ? 0 : MESURES[e.type].bassin) + 0.15 - de[1], e.z - de[2]]
      const l = Math.hypot(...v) || 1e-6
      return { e, l, direction: [v[0] / l, v[1] / l, v[2] / l] as Triplet }
    })
    return candidats.filter((c) => c.l < portee).sort((a, b) => a.l - b.l).find((c) => physique.lancerRayon(de, c.direction, c.l) === null) ?? null
  }
  function faireFeu(auteur: string, de: Triplet, direction: Triplet, l: number, degats: number) {
    const touche = ennemis.tirer(de, direction, l + 1, degats)
    dire({ type: 'tirAllie', auteur, de, vers: [de[0] + direction[0] * l, de[1] + direction[1] * l, de[2] + direction[2] * l] })
    if (touche) jeu.atteindre(touche, de, direction)
  }
  const dedans = (p: Ponton, ici: Ici) => ici.x >= p.x[0] && ici.x <= p.x[1] && ici.z >= p.z[0] && ici.z <= p.z[1]
  /** Le béton du quai et de ses ruelles, le seul sol qui porte tout : tout ce qui est à l'ouest de l'eau. */
  const surLeQuai = (ici: Ici) => ici.x <= lieu.pontons.find((p) => p.nom === 'quai')!.x[1]
  function accompagner(appuie: (rang: number) => boolean) {
    const c = etatLagune.compagnon
    if (c.etape === 'mort') return
    const debouts = equipe.debouts()
    const { joueur, lacet } = lePlusPres(debouts, c)
    const { x, y, z } = agent.position()
    c.marche = Math.hypot(x - c.x, z - c.z) > 0.3 * PAS
    if (c.marche) c.cap = versCap(c.cap, Math.atan2(x - c.x, z - c.z), 9 * PAS)
    const dessous = physique.lancerRayon([x, y + 1, z], [0, -1, 0], 3)
    Object.assign(c, { x, z, pieds: dessous === null ? y : y + 1 - dessous })
    const loin = plan(c, joueur)
    if (c.etape === 'encercle') {
      if (etat.pas === enPas(2)) parler('secours', true)
      if ([...assiegeants].some((id) => etat.ennemis.some((e) => e.id === id)) || etat.pas < 2) return tirerDeLui(c)
      c.etape = 'suit'
      dire({ type: 'compagnon', etape: 'secouru' })
      parler('merci', true)
      raconter('frere')
    }
    if (c.etape === 'aTerre') {
      agent.arreter()
      c.reste -= PAS
      c.geste = debouts.some((j) => appuie(j.rang) && pres(c, j)) ? c.geste + 1 / enPas(COMPAGNON.relever) : 0
      if (etat.pas % enPas(11) === 0) parler('releve')
      if (c.geste >= 1) {
        Object.assign(c, { etape: 'suit', geste: 0, reste: 0, vie: 0.6 })
        dire({ type: 'compagnon', etape: 'releve' })
        parler('debout', true)
      } else if (c.reste <= 0 && !etat.victoire) {
        Object.assign(c, { etape: 'mort', geste: 0, vie: 0 })
        agent.retirer()
        dire({ type: 'compagnon', etape: 'mort' })
      }
      return
    }
    if (suite.length && etat.pas - derniereParole > enPas(6.4)) parler(suite.shift()!, true)
    // Trop loin, il rejoint le joueur. Sinon il va de poste en poste autour de lui, là où rien ne le serre, et change dès qu'on l'approche.
    const presse = etat.ennemis.some((e) => plan(e, c) < COMPAGNON.large)
    if (loin > COMPAGNON.rejoint || Math.abs(joueur.pieds - c.pieds) > 1.5) {
      agent.viser(joueur.x, Math.max(0, joueur.pieds), joueur.z)
      poste = 0
    }
    else if (--poste <= 0 || (presse && poste < enPas(COMPAGNON.bouge[1] - 0.6))) {
      const [a, b]: readonly [number, number] = COMPAGNON.poste
      // Loin d'eux, et sans les traverser pour y aller.
      const ecart = (p: Ici) => Math.min(12, ...etat.ennemis.map((e) => plan(e, p)), ...etat.ennemis.map((e) => 1.5 * plan(e, { x: (p.x + c.x) / 2, z: (p.z + c.z) / 2 })))
      const places = Array.from({ length: 12 }, () => {
        const [angle, r] = [hasard() * 2 * Math.PI, a + (b - a) * hasard()]
        return navigation.sol({ x: joueur.x + r * Math.sin(angle), y: joueur.pieds, z: joueur.z + r * Math.cos(angle) }, { x: 0.8, y: 1, z: 0.8 })
      }).filter((p) => p !== null)
      const [mieux] = places.sort((p, q) => ecart(q) - ecart(p))
      if (mieux) agent.viser(mieux.x, mieux.y, mieux.z)
      poste = presse ? enPas(COMPAGNON.bouge[1]) : enPas(COMPAGNON.bouge[0] + (COMPAGNON.bouge[1] - COMPAGNON.bouge[0]) * hasard())
    }
    // Il reprend des forces au calme, jamais pendant un assaut (porteur, 2026-12-31).
    if (etat.moment === 'intermede') c.vie = Math.min(1, c.vie + PAS / COMPAGNON.repos)
    // Il prévient d'un ennemi dans le dos du joueur, pas trop souvent.
    if (etat.pas - avertit > enPas(12)) {
      const derriere = etat.ennemis.some((e) => plan(e, joueur) < 5 && -Math.sin(lacet) * (e.x - joueur.x) - Math.cos(lacet) * (e.z - joueur.z) < -1)
      if (derriere) {
        avertit = etat.pas
        parler('derriere')
      }
    }
    tirerDeLui(c)
  }
  function tirerDeLui(c: EtatCompagnon) {
    if (--tirer > 0) return
    const de: Triplet = [c.x, c.pieds + 1.4, c.z]
    const cible = viser(de, COMPAGNON.portee)
    if (cible) {
      c.cap = Math.atan2(cible.direction[0], cible.direction[2])
      tirer = enPas(COMPAGNON.delai * irregulier(hasard) * (c.etape === 'encercle' ? 2.5 : 1))
      return faireFeu('compagnon', [de[0] + Math.sin(c.cap) * 0.5, de[1], de[2] + Math.cos(c.cap) * 0.5], cible.direction, cible.l, c.etape === 'encercle' ? 1 : COMPAGNON.degats)
    }
    // Personne : une ficelle du crabe, pour montrer où tirer, puis son ventre.
    if (etatLagune.crabe?.etape !== 'dehors') return
    const trouve = crabe!.ficelles.findIndex((f) => f > 0)
    const rang = trouve < 0 ? null : trouve
    const point = duCrabe(etatLagune.crabe, rang === null ? CRABE.ventre : CRABE.ficelles[rang]!)
    const v: Triplet = [point[0] - de[0], point[1] - de[1], point[2] - de[2]]
    const l = Math.hypot(...v)
    if (l > 40 || physique.lancerRayon(de, [v[0] / l, v[1] / l, v[2] / l], l) !== null) return
    tirer = enPas(COMPAGNON.delai * irregulier(hasard) * 1.5)
    dire({ type: 'tirAllie', auteur: 'compagnon', de, vers: point })
    entamer(rang, COMPAGNON.degats, point)
  }

  // --- Les tireurs des barques ---
  const attentes = lieu.vigies.map((_, i) => enPas(8 + 4 * i))
  function veiller() {
    if (etat.vague < 1 || etat.victoire) return
    for (const [i, { nom, x, z, haut }] of lieu.vigies.entries()) {
      if ((attentes[i]! -= etat.ennemis.length >= VIGIE.foule ? 2 : 1) > 0) continue
      const de: Triplet = [x, haut, z]
      // Jamais celui que le joueur a sous la main, ni un gros.
      const cible = viser(de, VIGIE.portee, etat.ennemis.filter((e) => e.type !== 'brute' && equipe.debouts().every((j) => plan(e, j.joueur) > 4)))
      attentes[i] = enPas(cible ? VIGIE.delai[0] + (VIGIE.delai[1] - VIGIE.delai[0]) * hasard() : 1)
      if (cible) faireFeu(nom, de, cible.direction, cible.l, VIGIE.degats)
    }
  }

  // --- Le crabe ---
  let { ficelle: vieFicelle, ventre: vieVentre } = difficulte.crabe
  let crabe: { ficelles: number[]; ventre: number; t: number; vers: Ici; delai: number; dehors: number; cote: -1 | 1; signal: number } | null = null
  const cassees = () => crabe!.ficelles.filter((f) => f <= 0).length
  /** À la deuxième ficelle, puis à la troisième, il va briser une travée de la ferme. */
  const aBriser = () => lieu.crabe.brise.slice(0, Math.max(0, cassees() - 1)).find((b) => !etatLagune.brisees.includes(b.travee))
  const centreDuCrabe = (): Triplet => duCrabe(etatLagune.crabe!, [0, 1.5, 1])
  function appelerLeCrabe() {
    ;[vieFicelle, vieVentre] = [difficulte.crabe.ficelle * equipe.renfort(), difficulte.crabe.ventre * equipe.renfort()]
    crabe = { ficelles: CRABE.ficelles.map(() => vieFicelle), ventre: vieVentre, t: 0, vers: lieu.crabe.sortie, delai: 0, dehors: 0, cote: 1, signal: 0 }
    etatLagune.crabe = { etape: 'bulles', ...lieu.crabe.sortie, y: CRABE.fond, cap: 0, ficelles: CRABE.ficelles.map(() => 1), ventre: 1, vie: 1, coup: null }
    dire({ type: 'crabe', etape: 'bulles', point: [lieu.crabe.sortie.x, lieu.eau, lieu.crabe.sortie.z] })
    if (etatLagune.compagnon.etape === 'suit') {
      parler('crabe', true)
      raconter('cordes')
    }
  }
  function passer(etape: EtatCrabe['etape']) {
    etatLagune.crabe!.etape = etape
    etatLagune.crabe!.coup = null
    crabe!.t = 0
  }
  /** Cette ficelle, ou le ventre (`null`), reçoit ces dégâts. */
  function entamer(rang: number | null, degats: number, point: Triplet) {
    const [c, e] = [crabe!, etatLagune.crabe!]
    if (e.etape === 'mort') return
    if (rang === null) c.ventre = Math.max(0, c.ventre - degats)
    else c.ficelles[rang] = Math.max(0, c.ficelles[rang]! - degats)
    e.ficelles = c.ficelles.map((f) => f / vieFicelle)
    e.ventre = c.ventre / vieVentre
    e.vie = (c.ficelles.reduce((a, b) => a + b, 0) + c.ventre) / (4 * vieFicelle + vieVentre)
    if (rang !== null && c.ficelles[rang] === 0) {
      dire({ type: 'crabe', etape: 'ficelle', point, ficelle: rang })
      etat.score += 100
      if (etatLagune.compagnon.etape === 'suit') parler(cassees() === 4 ? 'ventre' : 'corde', true)
      passer('etourdi')
    } else if (rang === null && c.ventre === 0) {
      passer('mort')
      dire({ type: 'crabe', etape: 'mort', point: centreDuCrabe() })
      jeu.balayer(centreDuCrabe())
      if (etatLagune.compagnon.etape === 'suit') parler('fini', true)
      nageuses.length = 0
    } else dire({ type: 'crabe', etape: 'touche', point, ...(rang !== null && { ficelle: rang }) })
  }
  /** À quel endroit cette balle le touche. */
  function croiser(origine: Triplet, direction: Triplet, portee: number): { distance: number; rang: number | null | 'carapace' } | null {
    const e = etatLagune.crabe
    if (!e || !crabe || e.y < -3 || e.etape === 'mort') return null
    const touches: { distance: number | null; rang: number | null | 'carapace' }[] = [
      { distance: entrer(origine, direction, duCrabe(e, CRABE.carapace.centre), CRABE.carapace.rayons, e.cap), rang: 'carapace' },
      ...CRABE.ficelles.flatMap((f, rang) => (crabe!.ficelles[rang]! > 0 ? [{ distance: entrer(origine, direction, duCrabe(e, f), [CRABE.rayonFicelle, CRABE.rayonFicelle, CRABE.rayonFicelle], e.cap), rang }] : [])),
      ...(cassees() === 4 ? [{ distance: entrer(origine, direction, duCrabe(e, CRABE.ventre), [CRABE.rayonVentre, CRABE.rayonVentre, CRABE.rayonVentre], e.cap), rang: null }] : []),
    ]
    return (touches.filter((t) => t.distance !== null && t.distance < portee) as { distance: number; rang: number | null | 'carapace' }[]).sort((a, b) => a.distance - b.distance)[0] ?? null
  }
  function choisirUnAffut() {
    const suite = aBriser()
    if (suite) return suite.affut
    const { joueur } = lePlusPres(equipe.debouts(), etatLagune.crabe!)
    const [premier, second] = lieu.crabe.affuts.filter((a) => plan(a, etatLagune.crabe!) > 1).sort((a, b) => plan(a, joueur) - plan(b, joueur))
    return hasard() < 0.7 ? premier! : second!
  }
  let [jete, prevenu] = [0, 0]
  const jets: (EtatLagune['jets'][number] & { pas: number; duree: number })[] = []
  function frapper(rang: number, degats: number, signal: number) {
    if (etat.victoire) return
    equipe.pour(rang, () => {
      etat.evenements.push({ type: 'coup', ennemi: -1000, degats, allonge: false })
      blesser(degats, signal)
    })
  }
  function assener() {
    const e = etatLagune.crabe!
    const { sorte, x, y, z, travee } = e.coup!
    const { rayon, part, signal } = CRABE.coups[sorte]
    const degats = Math.round(force * part)
    dire({ type: 'crabe', etape: 'coup', sorte, point: [x, y, z] })
    e.coup = null
    if (sorte === 'jet') {
      const de = duCrabe(e, [0, 1.6, 2.2])
      const v: Triplet = [x - de[0], y - de[1], z - de[2]]
      const l = Math.hypot(...v)
      const mur = physique.lancerRayon(de, [v[0] / l, v[1] / l, v[2] / l], l, true)
      const k = mur === null ? 1 : mur / l
      jets.push({ id: ++jete, sorte: jete % 2 ? 'mort' : 'rocher', de, vers: [de[0] + v[0] * k, de[1] + v[1] * k, de[2] + v[2] * k], part: 0, pas: 0, duree: enPas((l * k) / 20 + 0.45) })
      return
    }
    if (travee) return briser(travee)
    for (const { rang, joueur } of equipe.debouts()) {
      const [loin, aCote] = [plan(joueur, e), plan(joueur, { x, z })]
      const devant = Math.sin(e.cap) * (joueur.x - e.x) + Math.cos(e.cap) * (joueur.z - e.z) > 0.3 * loin
      // Au ras des planches, le balayage et le choc se sautent.
      const touche = sorte === 'pince' ? aCote < rayon && Math.abs(joueur.pieds - y) < 2.2 : joueur.pieds < 0.45 && (sorte === 'balayage' ? loin < rayon && devant : aCote < rayon)
      if (touche) frapper(rang, degats, enPas(signal))
    }
    if (sorte !== 'balayage') for (const { nom, volume, posee, solidite } of [...etat.emplacements]) if (posee && solidite > 0 && distanceAuVolume({ x, z }, volume) < rayon && Math.abs(volume.centre[1] - y) < 2.5) jeu.abimer(nom, 150)
    // Il ne distingue pas les siens.
    if (sorte === 'pince') ennemis.repousser({ x, z }, rayon)
  }
  /** La travée s'effondre : son sol, ce qui s'y tient, et le chemin des ennemis. */
  function briser(nom: string) {
    const { volume, rang } = travees.find((t) => t.nom === nom)!
    etatLagune.brisees = [...etatLagune.brisees, nom]
    physique.barricade(rang, false)
    for (const { nom: piece, volume: v, posee, solidite } of [...etat.emplacements]) if (posee && solidite > 0 && distanceAuVolume({ x: v.centre[0], z: v.centre[2] }, volume) < 1) jeu.abimer(piece, Infinity)
    dire({ type: 'crabe', etape: 'travee', point: [volume.centre[0], 0, volume.centre[2]] })
    for (const { rang, joueur } of equipe.debouts()) if (distanceAuVolume(joueur, volume) < 0.3 && joueur.pieds < 1) frapper(rang, force, enPas(CRABE.coups.travee.signal))
    jeu.barrer()
  }
  function menerLeCrabe() {
    for (const j of [...jets]) {
      j.part = Math.min(1, ++j.pas / j.duree)
      if (j.part < 1) continue
      jets.splice(jets.indexOf(j), 1)
      dire({ type: 'crabe', etape: 'coup', sorte: 'jet', point: j.vers })
      for (const { rang, joueur } of equipe.debouts()) if (Math.hypot(joueur.x - j.vers[0], joueur.pieds + 0.9 - j.vers[1], joueur.z - j.vers[2]) < CRABE.coups.jet.rayon) frapper(rang, Math.round(force * CRABE.coups.jet.part), enPas(CRABE.coups.jet.signal))
    }
    etatLagune.jets = jets.map(({ id, sorte, de, vers, part }) => ({ id, sorte, de, vers, part }))
    const [c, e] = [crabe, etatLagune.crabe]
    if (!c || !e) return
    c.t++
    const { joueur } = lePlusPres(equipe.debouts(), e)
    const versLeJoueur = Math.atan2(joueur.x - e.x, joueur.z - e.z)
    const monter = (vers: number, allure: number) => (e.y += Math.max(-allure * PAS, Math.min(allure * PAS, vers - e.y)))
    // Mort, il lève les pattes, puis coule tout droit.
    if (e.etape === 'mort') return void (c.t > enPas(1.4) && monter(CRABE.fond - 1.5, Math.min(1.5, (c.t * PAS - 1.4) * 0.8)))
    if (e.etape === 'nage') {
      monter(CRABE.fond, 6)
      const d = plan(e, c.vers)
      if (d > 0.1) {
        const pas = Math.min(d, CRABE.allure * PAS)
        e.x += ((c.vers.x - e.x) / d) * pas
        e.z += ((c.vers.z - e.z) / d) * pas
        return
      }
      passer('bulles')
      return dire({ type: 'crabe', etape: 'bulles', point: [e.x, lieu.eau, e.z] })
    }
    if (e.etape === 'bulles') {
      e.cap = versLeJoueur
      if (c.t < enPas(CRABE.bulles)) return
      passer('dehors')
      ;[c.dehors, c.delai] = [0, enPas(1.2)]
      return dire({ type: 'crabe', etape: 'sort', point: [e.x, lieu.eau, e.z] })
    }
    if (e.etape === 'plonge') {
      monter(CRABE.fond, 7)
      if (c.t < enPas(0.8)) return
      c.vers = choisirUnAffut()
      return passer('nage')
    }
    monter(CRABE.dehors, 6)
    if (e.etape === 'etourdi') {
      if (c.t < enPas(1.8)) return
      dire({ type: 'crabe', etape: 'plonge', point: [e.x, lieu.eau, e.z] })
      return passer('plonge')
    }
    c.dehors++
    const perdues = cassees()
    if (e.coup) {
      const total = enPas(CRABE.coups[e.coup.sorte].signal)
      e.coup.part = Math.min(1, ++c.signal / total)
      if (c.signal >= total) {
        assener()
        c.delai = enPas(CRABE.delais[perdues]!)
      }
      return
    }
    e.cap = versCap(e.cap, versLeJoueur, 2.2 * PAS)
    const loin = plan(e, joueur)
    // Le joueur parti, il plonge et ressort près de lui ; sinon il change de place de temps en temps.
    const suite = aBriser()
    if (!suite && c.t > enPas(2) && (loin > 24 || c.dehors > enPas(cassees() === 4 ? 14 : 11))) {
      dire({ type: 'crabe', etape: 'plonge', point: [e.x, lieu.eau, e.z] })
      return passer('plonge')
    }
    if (--c.delai > 0) return
    const preparer = (sorte: CoupDuCrabe, ou: Ici, y: number, travee?: string) => {
      c.signal = 0
      c.cote = c.cote === 1 ? -1 : 1
      e.coup = { sorte, x: ou.x, y, z: ou.z, part: 0, cote: c.cote, ...(travee && { travee }) }
      dire({ type: 'crabe', etape: 'signal', sorte, point: [ou.x, y, ou.z] })
      if (sorte === 'jet' && etatLagune.compagnon.etape === 'suit' && prevenu++ % 4 === 0) parler('jet')
    }
    if (suite) {
      if (plan(e, suite.affut) > 1) return passer('plonge')
      const [x, , z] = lieu.crabe.travees[suite.travee]!.centre
      return preparer('travee', { x, z }, 0, suite.travee)
    }
    if (loin > CRABE.portee || joueur.pieds > 2.2) return preparer('jet', joueur, joueur.pieds + 0.9)
    if (perdues === 0 || (perdues < 2 && hasard() < 0.4)) return preparer('masse', { x: e.x + Math.sin(e.cap) * 4.2, z: e.z + Math.cos(e.cap) * 4.2 }, 0)
    if (perdues >= 2 && hasard() < 0.35) return preparer('balayage', { x: e.x + Math.sin(e.cap) * 4, z: e.z + Math.cos(e.cap) * 4 }, 0)
    preparer('pince', joueur, Math.max(-1, joueur.pieds))
  }

  let renfort = enPas(ACCALMIE.renfort)
  const arrivees = creerArrivees<Place>((j) => (surLeQuai(j.joueur) ? ABORDS.presse : 1))
  return {
    etat: etatLagune,
    hisser,
    /** Le carré où l'on achète, le bateau à quai. */
    carre: () => (etatLagune.bateau.etape === 'amarre' ? escale.carre : null),
    /** Ce volume alourdirait trop son ponton ; ou il gênerait l'accostage. */
    refuser(volume: Volume, deplace?: string): 'poids' | 'escale' | null {
      const [x, , z] = volume.centre
      if (lieu.escales.some(({ carre }) => distanceAuVolume({ x: Math.max(carre.x[0], Math.min(carre.x[1], x)), z: Math.max(carre.z[0], Math.min(carre.z[1], z)) }, volume) < 0.1)) return 'escale'
      const sur = lieu.pontons.find((p) => dedans(p, { x, z }))
      if (!sur) return null
      const portees = etat.emplacements.filter((e) => e.posee && e.solidite > 0 && e.nom !== deplace && dedans(sur, { x: e.volume.centre[0], z: e.volume.centre[2] })).length
      return portees >= sur.charge ? 'poids' : null
    },
    /** Les travées tombées : elles ne sont plus du sol. */
    absents: () => travees.filter(({ nom }) => etatLagune.brisees.includes(nom)).map(({ volume }) => volume),
    travees,
    debout: (nom: string) => travees.some((t) => t.nom === nom) && !etatLagune.brisees.includes(nom),
    /** L'assaut est repoussé quand il ne reste personne, ni sur les planches ni dans l'eau. */
    finie: () => (crabe ? etatLagune.crabe!.etape === 'mort' : etat.ennemis.length + nageuses.length === 0),
    nageuses: () => nageuses.length,
    presse: () => arrivees.presse(equipe.debouts()),
    /** Fait entrer cet ennemi : à pied, d'une ruelle de la ville ; sinon de l'eau, par un bord. Une goule aquatique nage d'abord. Faux : pas de place à ce pas. */
    entrer({ type, vie }: { type: TypeEnnemi; vie: number }): boolean {
      // Compté sur l'instant : plusieurs peuvent sortir de l'eau au même pas.
      if (ennemis.etat().length >= etat.plafond) return false
      const debouts = equipe.debouts()
      const pour = arrivees.suivant(debouts)
      const { joueur } = pour
      if (type === 'aquatique') {
        const loin = bords().filter(({ dedans, haut }) => haut < 0.1 && plan(dedans, joueur) > ABORDS.nageuses[0] && plan(dedans, joueur) < 55)
        const bord = loin[Math.floor(hasard() * loin.length)]
        if (bord) plonger(bord.dehors, vie)
        return !!bord
      }
      // Une brute nage mal : elle vient plus souvent du quai.
      const part = (surLeQuai(joueur) ? ABORDS.quai : joueur.x < ABORDS.loinDuQuai ? ABORDS.ville : ABORDS.villeDeLoin) * (type === 'brute' ? 2 : 1)
      const place = hasard() < part ? ennemis.placeLibre(type, debouts.map((j) => ({ ...j.joueur, lacet: j.lacet })), ruelles) : null
      if (place) ennemis.ajouter(type, place, vie)
      else {
        const bord = choisirUnBord(pour, ABORDS.marcheurs)
        if (!bord) return false
        sortir(type, bord, vie)
      }
      return true
    },
    croiser,
    toucher({ rang }: NonNullable<ReturnType<typeof croiser>>, degats: number, point: Triplet) {
      if (rang === 'carapace') dire({ type: 'crabe', etape: 'carapace', point })
      else entamer(rang, degats, point)
    },
    /** Une explosion ou un feu : il en prend la part de chaque ficelle, du ventre une fois libre ; celles qui nagent près d'elle en meurent. */
    souffler(retire: (cible: Triplet) => number) {
      const e = etatLagune.crabe
      if (crabe && e && e.y > -2) {
        const rangs = cassees() === 4 ? [null] : [0, 1, 2, 3].filter((r) => crabe!.ficelles[r]! > 0)
        for (const rang of rangs) {
          const point = duCrabe(e, rang === null ? CRABE.ventre : CRABE.ficelles[rang]!)
          const degats = retire(point)
          if (degats > 0) entamer(rang, degats, point)
        }
      }
      for (const n of [...nageuses]) if (retire([n.x, lieu.eau, n.z]) > 0) nageuses.splice(nageuses.indexOf(n), 1)
    },
    /** Celui que les ennemis peuvent prendre pour cible à la place du joueur. */
    leurre: () => (['encercle', 'suit'].includes(etatLagune.compagnon.etape) ? { ...etatLagune.compagnon, assiegeants, combien: etatLagune.compagnon.etape === 'encercle' ? Infinity : COMPAGNON.leurres } : null),
    /** Sa vie, ou son armure, n'est pas pleine : ce que prend le joueur lui sert aussi. */
    blesse: () => etatLagune.compagnon.etape === 'suit' && etatLagune.compagnon.vie < 1,
    decouvert: () => etatLagune.compagnon.etape === 'suit' && armureDuCompagnon < COMPAGNON.armure,
    /** Le joueur se soigne, lui aussi. */
    soigner() {
      if (etatLagune.compagnon.etape === 'suit') etatLagune.compagnon.vie = 1
    },
    armer() {
      if (etatLagune.compagnon.etape === 'mort') return
      armureDuCompagnon = COMPAGNON.armure
      etatLagune.compagnon.armure = 1
    },
    /** Un coup sur lui. */
    frapperLeCompagnon(degats: number) {
      const c = etatLagune.compagnon
      if (c.etape !== 'suit' || etat.victoire) return
      const pare = Math.min(armureDuCompagnon, degats * COMPAGNON.pare)
      armureDuCompagnon -= pare
      c.armure = armureDuCompagnon / COMPAGNON.armure
      c.vie = Math.max(0, c.vie - (degats - pare) / COMPAGNON.vie)
      if (c.vie > 0) return dire({ type: 'compagnon', etape: 'touche' })
      Object.assign(c, { etape: 'aTerre', reste: COMPAGNON.aTerre, geste: 0, vie: 0 })
      dire({ type: 'compagnon', etape: 'aTerre' })
      parler('releve', true)
    },
    /** Les goules qui l'encerclent, au premier pas. */
    encercler() {
      for (const [x, z] of lieu.compagnon.assiegeants) {
        const sol = navigation.sol({ x: x!, y: 0, z: z! }, { x: 1, y: 0.5, z: 1 })
        if (!sol) continue
        ennemis.ajouter('goule', { x: sol.x, z: sol.z, pieds: 0 }, difficulte.ennemis.goule.vie)
        assiegeants.add(ennemis.etat().at(-1)!.id)
      }
    },
    /** Un assaut commence : le bateau s'en va ; au dernier, le crabe vient. */
    assaut(crabeVient: boolean) {
      if (etatLagune.bateau.etape !== 'absent' && etatLagune.bateau.etape !== 'part') {
        if (etatLagune.bateau.etape === 'amarre') physique.barricade(coques[lieu.escales.indexOf(escale)]!, false)
        // Surpris en route, il finit sa manœuvre de l'autre côté : son retour part de l'escale.
        const la = etatLagune.bateau
        if (la.etape === 'arrive') retourner(la)
        else abscisse = 0
        la.etape = 'part'
        if (etatLagune.compagnon.etape === 'suit') parler('large')
        dire({ type: 'bateau', etape: 'part', escale: escale.nom })
      }
      if (crabeVient) appelerLeCrabe()
    },
    /** Une accalmie commence : le bateau vient à une autre escale. */
    accalmie: () => appeler(lieu.escales[suivante++ % lieu.escales.length]!),
    /** Le crabe est mort : le bateau vient chercher le joueur. */
    partir: () => appeler(lieu.escales.find((e) => e.nom === lieu.depart.escale)!),
    /** Il tombe, ou on le met ailleurs : ni dans l'eau, ni en train de s'en hisser. Rend le bord le plus proche s'il y était : on l'y ramène, où on peut le relever. */
    sortirDeLEau(): Triplet | null {
      const { dansLEau, hisse } = nageur()
      const la = etat.joueur
      delete nageurs[equipe.rang()]
      if (!dansLEau && hisse === null && la.pieds >= lieu.eau - 0.2) return null
      const [bord] = bords().filter(({ haut }) => haut < 1).sort((a, b) => plan(a.dedans, la) - plan(b.dedans, la))
      return bord ? [bord.dedans.x, bord.haut, bord.dedans.z] : null
    },
    /** Un pas, après les ennemis. `appuie` : ce joueur tient la touche, et rien d'autre ne la prend. */
    avancer(appuie: (rang: number) => boolean) {
      for (const { rang } of equipe.debouts()) equipe.pour(rang, mouiller)
      naviguer()
      nager()
      accompagner(appuie)
      veiller()
      menerLeCrabe()
      // Le crabe seul en jeu : d'autres sortent de l'eau, un abri qu'il n'atteint pas ne tient pas.
      if (etatLagune.crabe && etatLagune.crabe.etape !== 'mort' && etat.ennemis.length + nageuses.length < ACCALMIE.avecLeCrabe && --renfort <= 0) {
        renfort = enPas(ACCALMIE.renfort)
        const type = hasard() < 0.5 ? 'goule' : 'echafaudeur'
        this.entrer({ type, vie: difficulte.ennemis[type].vie })
      }
    },
  }
}
export type CreerLagune = ReturnType<typeof creerLagune>
