// Le temple à garder (#123) : ceux qui y vivent, les trois murs et leurs portes, les gardes, les bateaux qui les emmènent, les palanquins, les pétards et le dragon de toile.
// La partie l'appelle à chaque pas ; rien ici ne s'affiche. Les lieux sont dans temple.ts, les assauts dans decors.ts.
import { distanceAuRayon, distanceAuVolume, type Decor, type Surface, type Volume } from './decor.ts'
import type { Difficulte } from './difficulte.ts'
import { type Cible, type Ennemis, type TypeEnnemi } from './ennemis.ts'
import { lePlusPres, type Equipe } from './equipe.ts'
import type { Escale } from './lagune.ts'
import type { Agent, Navigation, Point } from './navigation.ts'
import type { Etat } from './partie.ts'
import { PAS, enPas } from './pas.ts'
import type { Physique, Triplet } from './physique.ts'
import { SAUVE } from './score.ts'
import { MESURES } from './zones.ts'

type Ici = { x: number; z: number }
export type Role = 'sonneur' | 'marchande'
/** Ce que fait quelqu'un quand tout est calme. */
export type Geste = 'debout' | 'assis' | 'couche' | 'bine' | 'seme' | 'martele' | 'remue' | 'coud' | 'etend'
/** Où il vit : `cap` en degrés, 0 vers le sud. */
export interface Habitant extends Point {
  nom: string
  role?: Role
  cap: number
  geste: Geste
}
export type Refuge = Point & { ecart: [number, number]; rangs?: [number, number] }
/** La place de ce rang dans un refuge. Plus de monde que de places : ils se serrent. */
export function placeAuRefuge({ x, y, z, ecart, rangs: [large, combien] = [6, 5] }: Refuge, rang: number): Point {
  const n = rang % (large * combien)
  return { x: x + ecart[0] * (n % large), y, z: z + ecart[1] * Math.floor(n / large) }
}
export interface Sanctuaire {
  /** Au nord de cette ligne (z), l'air est irradié, de plus en plus. */
  irradie: number
  /** Les sols d'où viennent les assauts : un seul côté. */
  front: Surface[]
  /** Du premier mur au dernier : ses portes, où se pose un palanquin devant lui, et où l'on se réfugie quand il tombe, par rangs (écarts en x et z ; `rangs` : combien par rang, et combien de rangs ; six et cinq sans lui). */
  lignes: { nom: string; portes: string[]; devant: Point; refuge: Refuge }[]
  /** Les portes à claire-voie, qui sont aussi des emplacements du décor. */
  portes: Record<string, Volume>
  escale: Escale
  /** Où l'on achète, dans la grande salle. */
  etal: Surface
  hallebarde: Ici & { pieds: number; haut: number }
  accueil: (Point & { phrase: Replique })[]
  /** Dans l'ordre où ils embarquent. */
  groupes: { nom: string; gens: Habitant[] }[]
  restent: Habitant[]
  gardes: { nom: string; postes: Point[] }[]
}

// Tout ce qui suit est valeur de sensation.
/** L'air irradié : ce qu'il retire par seconde à `repere` mètres dans la zone, quatre fois plus deux fois plus loin, armure ou pas ; tous les combien il mord (s) ; combien de tas y reviennent à chaque répit. */
export const RADIATION = { degats: 10, repere: 36, tic: 0.5, tas: 9 }
/** À quel point l'air est irradié ici : 0 hors de la zone, 1 à `repere` mètres. Ceux d'en face n'en souffrent plus. */
export const irradiation = (lieu: Pick<Sanctuaire, 'irradie'> | undefined, { z }: { z: number }) => (lieu ? Math.max(0, (lieu.irradie - z) / RADIATION.repere) : 0)
/** Réparer un mur debout, la touche tenue devant une de ses portes : les secondes, le bois, la part de vie rendue. */
export const REPARATION = { duree: 2.5, bois: 2, part: 0.2 }
/** L'argent emporté du niveau d'avant, au plus : il paierait sinon trop de tourelles d'entrée. */
export const BOURSE = 1500
/** Le bateau : `reste` : combien de secondes il s'attarde après avoir déposé le joueur ; `montee` : au moins, à chaque accostage, le temps qu'on les voie monter ; `places` : combien il en prend ; `auPlus` : combien de bateaux en tout ; `auMoins` : le dragon ne vient pas avant cet assaut. */
export const BATEAU = { allure: 11, reste: 6, montee: 3, places: 4, auPlus: 2, auMoins: 10, taille: [9.4, 2.2, 3.4] as Triplet }
/** Les gens : leur allure, celle de qui les traîne (m/s), combien au plus sont traînés à la fois. */
export const SURVIVANT = { allure: 4.6, traine: 2.2, ensemble: 3 }
/** Le vieux sonneur mène le joueur : il marche, attend qu'il soit à cette distance (m), lui parle, et repart après ces secondes. */
export const ACCUEIL = { allure: 4.2, pres: 7, pause: 4.5 }
/** Les assauts s'enchaînent seuls : les secondes avant le premier, le temps de la visite, puis entre deux. */
export const REPIT = { premier: 75, entre: 25 }
/** Un palanquin par terre : un obstacle. */
export const couche = (p: EtatPalanquin): Volume => ({ centre: [p.x, p.pieds + 0.75, p.z], taille: [1.7, 1.5, 1.8], lacet: p.cap })
/** Un garde (seuls, ils perdent le premier mur au deuxième assaut : ils aident, ils ne remplacent pas le joueur) : sa vie, son vieux fusil, d'où une goule s'en prend à lui, d'où elle y renonce, et de si près d'une porte il la voit entre les rondins (m). */
export const GARDE = { vie: 120, delai: 4, portee: 34, degats: 9, allure: 5.2, prend: 3.5, lache: 7, auxPortes: 2.5 }
/** Un mur : ce que chacun encaisse, du faubourg à la salle, en fois une barricade, toutes ses portes ensemble (le premier, à deux portes et à ciel ouvert, est celui que l'on défend le moins bien) ; d'où une porte s'ouvre devant le joueur et les siens (m), les ennemis la trouvant toujours fermée ; la part de vie où l'on dit qu'il cède ; lui tombé, les secondes qu'on a pour quitter sa zone. */
export const MUR = { solidite: [18, 13, 7], passe: 2.4, cede: 0.35, repli: 15 }
/** Ceux qui attendent encore un bateau, hors ceux qui partent avec le joueur, et combien d'assauts restent après celui-là, le dragon compris. */
export const aEmmener = (s: EtatSanctuaire) => s.survivants.filter((v) => v.groupe !== null && (v.etape === 'la' || v.etape === 'va' || v.etape === 'traine'))
export const assautsEncore = (s: EtatSanctuaire, vague: number) => Math.max(1, BATEAU.auMoins - vague, Math.ceil(aEmmener(s).length / (BATEAU.places * s.bateaux)))
/** Ce qu'ils visent : la part de chaque type qui va à ceux de la salle ; blessé, ou le joueur sous la main, c'est à lui qu'ils en veulent. */
const VERS_LA_SALLE: Record<TypeEnnemi, number> = { goule: 0.7, sprinteuse: 0.6, echafaudeur: 0.5, aquatique: 0.8, brute: 0.8, porteur: 0.8, moine: 0, pecheur: 0, chien: 0, boss: 0, dragon: 0 }
const SOUS_LA_MAIN = 3
/** Ceux qui peuvent traîner quelqu'un. */
const TRAINEURS: readonly TypeEnnemi[] = ['goule', 'sprinteuse', 'echafaudeur', 'aquatique', 'brute', 'porteur', 'dragon']
/** Les pétards : la mèche et la salve (s), d'où elles attirent (m). */
export const PETARDS = { meche: 2, claque: 7, rayon: 15 }
/** Le palanquin : son allure, ses quatre porteurs (à droite, devant), ceux qui le suivent à l'abri, ce qui arrête les balles, et combien de porteurs morts le font tomber. */
export const PALANQUIN = {
  allure: 2.4,
  porteurs: [[-1.15, 0.75], [1.15, 0.75], [-1.15, -0.75], [1.15, -0.75]] as [number, number][],
  suite: 3,
  /** Arrivé à cette distance (m) de l'endroit visé, devant le mur qui tient, il se pose : les autres s'y abritent. */
  seuil: 1.5,
  ecran: { devant: 1.35, taille: [3, 2, 0.3] as Triplet },
  caisse: [1.6, 1.9, 1.7] as Triplet,
  tombe: 2,
  toutLes: 26,
  auMoins: 6,
}
/** Le dragon de toile : combien portent son corps, d'un porteur au suivant (m), son allure à neuf, ce que chaque mort y ajoute, et les secondes qu'il passe sur une proie. */
export const DRAGON = { corps: 8, ecart: 1.7, allure: 3.3, parMort: 0.42, proie: 13, entre: 5 }

export interface EtatSurvivant extends Ici {
  nom: string
  role?: Role
  /** Le rang de son groupe ; null : il ne part pas. */
  groupe: number | null
  geste: Geste
  pieds: number
  cap: number
  marche: boolean
  /** Où il est, ou va s'il marche. */
  ou: 'chez lui' | 'refuge' | 'bateau'
  etape: 'la' | 'va' | 'traine' | 'sauve' | 'perdu'
  /** L'ennemi qui le traîne. */
  par: number | null
}
export interface EtatPorte {
  nom: string
  /** Le rang de son mur. */
  ligne: number
  volume: Volume
  /** Ouverte : devant le joueur, le temps qu'il passe. */
  etape: 'close' | 'ouverte' | 'cedee'
}
export interface EtatGarde extends Ici {
  nom: string
  pieds: number
  cap: number
  vie: number
  etape: 'poste' | 'va' | 'tombe'
}
export interface EtatPalanquin extends Ici {
  id: number
  pieds: number
  cap: number
  etape: 'porte' | 'tombe'
}
export interface EtatSanctuaire {
  survivants: EtatSurvivant[]
  gardes: EtatGarde[]
  /** Combien de murs sont tombés : 0, les trois tiennent. */
  ligne: number
  /** Le vieux sonneur fait visiter. */
  accueil: boolean
  /** Combien de bateaux se relaient : autant de voyages par assaut. */
  bateaux: number
  /** C'est le dernier assaut : ceux qui restent partent avec le joueur. */
  dernier: boolean
  /** Ce qui reste à chaque mur, de 1 à 0. */
  murs: number[]
  bateau: Ici & { etape: 'absent' | 'arrive' | 'amarre' | 'part'; cap: number }
  portes: EtatPorte[]
  /** La touche prendrait la hallebarde, pour le joueur dont l'état parle. */
  readonly devant: boolean
  readonly hallebarde: boolean
  palanquins: EtatPalanquin[]
  petards: (Ici & { id: number; pieds: number; etape: 'meche' | 'claque'; reste: number })[]
  /** `corps` : ceux qui portent encore, de la tête à la queue ; `gueule` : le rang de celui qu'il emporte ; `vie` : de 1 à 0. */
  dragon: { tete: number; corps: number[]; gueule: number | null; vie: number; mort: boolean } | null
  /** Il ne reste personne à sauver : la partie est perdue. */
  perdu: boolean
  depart: Surface | null
}
export type Replique = 'arrivee' | 'boutique' | 'murs' | 'repli' | 'repliSalle' | 'repliQuai' | 'pris' | 'dernier' | 'dragon' | 'aube'
export type EvenementSanctuaire =
  | { type: 'survivant'; etape: 'pris' | 'libre' | 'perdu' | 'part' | 'sauve'; qui: string; point: Triplet }
  | { type: 'garde'; etape: 'tombe'; qui: string; point: Triplet }
  | { type: 'porte'; etape: 'close' | 'ouverte' | 'cedee'; nom: string; point: Triplet }
  | { type: 'palanquin'; etape: 'vient' | 'tombe'; point: Triplet }
  | { type: 'petards'; etape: 'pose' | 'claque' | 'fin'; point: Triplet }
  | { type: 'dragon'; etape: 'vient' | 'pare' | 'perd' | 'avale' | 'lache' | 'seul' | 'mort'; point: Triplet }
  | { type: 'hallebarde' }
  | { type: 'replique'; phrase: Replique }

interface Jeu {
  etat: Etat
  equipe: Equipe
  decor: Decor & { sanctuaire: Sanctuaire }
  difficulte: Difficulte
  navigation: Navigation
  physique: Pick<Physique, 'ajouter' | 'barricade' | 'lancerRayon'>
  ennemis: Ennemis
  hasard: () => number
  atteindre(touche: NonNullable<ReturnType<Ennemis['tirer']>>, origine: Triplet, direction: Triplet): void
  /** Donne cette solidité à cette porte : 0, elle est tombée. */
  porte(nom: string, solidite: number): void
  /** Laisse passer le joueur, et lui seul, par cette porte debout. */
  entrouvrir(nom: string, ouverte: boolean): void
  /** Le plan de marche se refait : un palanquin est tombé. */
  barrer(): void
  /** Le dragon mort, tous les autres tombent avec lui. */
  balayer(centre: Triplet): void
}

const plan = (a: Ici, b: Ici) => Math.hypot(a.x - b.x, a.z - b.z)
const ecartDe = (a: Ici & { pieds: number }, b: Ici & { pieds: number }) => plan(a, b) + 2 * Math.abs(a.pieds - b.pieds)
const versCap = (cap: number, vers: number, auPlus: number) => {
  const d = Math.atan2(Math.sin(vers - cap), Math.cos(vers - cap))
  return cap + Math.max(-auPlus, Math.min(auPlus, d))
}

export function creerSanctuaire(jeu: Jeu) {
  const { etat, equipe, decor, difficulte, navigation, physique, ennemis, hasard } = jeu
  const lieu = decor.sanctuaire
  const dire = (e: EvenementSanctuaire | { type: 'bateau'; etape: 'cloche' | 'amarre' | 'part'; escale: string }) => void etat.evenements.push(e)
  const places = navigation.places.filter((p) => lieu.front.some((z) => p.x >= z.x[0] && p.x <= z.x[1] && p.z >= z.z[0] && p.z <= z.z[1] && Math.abs(p.y - z.niveau) < 0.6))
  const pleine = (ligne: number) => MUR.solidite[ligne]! * difficulte.barricade.solidite

  /** Chacun, son groupe, et où il vit. */
  const habitants = [...lieu.restent.map((h) => ({ h, groupe: null as number | null })), ...lieu.groupes.flatMap(({ gens }, groupe) => gens.map((h) => ({ h, groupe })))]
  const cap = (degres: number) => (degres * Math.PI) / 180
  /** La hallebarde est à portée de main, pour chaque joueur. */
  const devants: boolean[] = []
  /** Ceux qui ont pris la hallebarde : chacun la sienne, comme les armes. */
  const hallebardes: boolean[] = []
  const s: EtatSanctuaire = {
    survivants: habitants.map(({ h, groupe }) => ({ nom: h.nom, ...(h.role && { role: h.role }), groupe, geste: h.geste, x: h.x, z: h.z, pieds: h.y, cap: cap(h.cap), marche: false, ou: 'chez lui', etape: 'la', par: null })),
    gardes: lieu.gardes.map(({ nom, postes: [p] }) => ({ nom, x: p!.x, z: p!.z, pieds: p!.y, cap: Math.PI, vie: GARDE.vie, etape: 'poste' })),
    ligne: 0,
    accueil: true,
    bateaux: 1,
    dernier: false,
    murs: lieu.lignes.map(() => 1),
    bateau: { etape: 'amarre', ...lieu.escale.bateau },
    portes: lieu.lignes.flatMap(({ portes }, ligne) => portes.map((nom): EtatPorte => ({ nom, ligne, volume: lieu.portes[nom]!, etape: 'close' }))),
    get devant() { return devants[equipe.rang()] ?? false },
    get hallebarde() { return hallebardes[equipe.rang()] ?? false },
    palanquins: [],
    petards: [],
    dragon: null,
    perdu: false,
    depart: null,
  }
  const ici = (o: Ici & { pieds: number }, haut = 0): Triplet => [o.x, o.pieds + haut, o.z]
  /** Chacun, debout, tel que l'apparition le regarde. */
  const regards = () => equipe.debouts().map((j) => ({ ...j.joueur, lacet: j.lacet }))
  const tousALEcart = (faire: (joueur: Etat['joueur']) => boolean) => equipe.debouts().every((j) => faire(j.joueur))
  const vivant = (id: number) => etat.ennemis.find((e) => e.id === id)
  const parler = (phrase: Replique) => dire({ type: 'replique', phrase })
  const presents = () => s.survivants.filter((v) => v.etape === 'la' || v.etape === 'va' || v.etape === 'traine')
  /** L'assaut qui vient est-il le dernier : ceux qui restent tiennent dans les bateaux. */
  const auBout = () => assautsEncore(s, etat.vague) <= 1 || etat.vague + 1 >= difficulte.derniere!

  // --- Marcher ---
  const routes = new Map<object, Point[]>()
  function envoyer(v: Ici & { pieds: number }, vers: Point) {
    // Les siens passent les portes sans les ouvrir aux autres.
    routes.set(v, navigation.trajet({ x: v.x, y: v.pieds, z: v.z }, vers, 'marche', true)?.slice(1) ?? [vers])
  }
  /** Avance d'un pas sur sa route ; vrai : arrivé. */
  function marcher(v: Ici & { pieds: number; cap: number }, allure: number): boolean {
    const avant = { x: v.x, z: v.z }
    const route = routes.get(v) ?? []
    for (let reste = allure * PAS; reste > 0 && route.length; ) {
      const [p] = route as [Point]
      const d = plan(v, p)
      if (d <= reste) {
        Object.assign(v, { x: p.x, z: p.z, pieds: p.y })
        route.shift()
        reste -= Math.max(d, 1e-6)
      } else {
        Object.assign(v, { x: v.x + ((p.x - v.x) / d) * reste, z: v.z + ((p.z - v.z) / d) * reste, pieds: v.pieds + ((p.y - v.pieds) / d) * reste })
        break
      }
    }
    const sol = physique.lancerRayon([v.x, v.pieds + 1, v.z], [0, -1, 0], 2.5)
    if (sol !== null) v.pieds += 1 - sol
    if (plan(v, avant) > 0.3 * PAS) v.cap = versCap(v.cap, Math.atan2(v.x - avant.x, v.z - avant.z), 9 * PAS)
    return !route.length
  }

  // --- Ceux qui vivent ici : chez eux tant que leur mur tient, puis derrière le suivant ; au bateau quand vient leur tour ---
  const murDe = (ligne: number) => lieu.portes[lieu.lignes[ligne]!.portes[0]!]!.centre[2]
  /** Ce lieu est devant le mur qui tient. */
  const perdu = (z: number) => s.ligne > 0 && z < (s.ligne >= lieu.lignes.length ? Infinity : murDe(s.ligne))
  const chezLui = (v: EtatSurvivant) => habitants[s.survivants.indexOf(v)]!.h
  function mener(v: EtatSurvivant, ou: EtatSurvivant['ou']) {
    const rang = s.survivants.indexOf(v)
    if (ou === 'chez lui' && perdu(chezLui(v).z)) ou = 'refuge'
    Object.assign(v, { ou, etape: 'va' })
    const { carre } = lieu.escale
    const refuge = lieu.lignes[Math.max(0, s.ligne - 1)]!.refuge
    envoyer(v, ou === 'chez lui' ? chezLui(v)
      : ou === 'refuge' ? placeAuRefuge(refuge, rang)
      : { x: carre.x[1] - 0.6, y: carre.niveau, z: carre.z[1] - 0.6 })
  }
  /** Le sonneur et la marchande ne se laissent prendre qu'à la fin, ou restés seuls. */
  const prenable = (v: EtatSurvivant) => (v.etape === 'la' || v.etape === 'va') && v.ou !== 'bateau' && (v.groupe !== null || s.dernier || !aEmmener(s).length)
  function lacher(v: EtatSurvivant) {
    Object.assign(v, { etape: 'va', par: null })
    mener(v, etat.victoire || (v.ou === 'bateau' && (s.bateau.etape === 'arrive' || s.bateau.etape === 'amarre')) ? 'bateau' : 'chez lui')
    dire({ type: 'survivant', etape: 'libre', qui: v.nom, point: ici(v, 1.4) })
  }
  /** Où ils traînent celui qu'ils ont pris : la porte du dernier mur tombé ; passé là, il est perdu. */
  const sortie = (): Point => {
    const { centre: [x, y, z], taille } = lieu.portes[lieu.lignes[Math.max(0, s.ligne - 1)]!.portes[0]!]!
    return { x, y: y - taille[1] / 2, z: z - 1.5 }
  }
  function vivreLesSurvivants() {
    for (const [rang, v] of s.survivants.entries()) {
      const avant = { x: v.x, z: v.z }
      if (v.etape === 'traine') {
        const e = vivant(v.par!)
        if (!e) lacher(v)
        else if (plan(e, v) > 4) {
          // Coincée, elle est repartie du faubourg : sa proie reste là.
          ennemis.mener(e.id, null)
          emportent.delete(e.id)
          lacher(v)
        } else {
          const [dx, dz] = [e.x - v.x, e.z - v.z]
          const d = Math.hypot(dx, dz) || 1
          if (d > 0.9) Object.assign(v, { x: e.x - (dx / d) * 0.9, z: e.z - (dz / d) * 0.9 })
          v.pieds += (e.pieds - v.pieds) * Math.min(1, 8 * PAS)
          v.cap = Math.atan2(dx, dz)
          const la = sortie()
          if (plan(e, la) < 2 && Math.abs(e.pieds - la.y) < 1.5) {
            Object.assign(v, { etape: 'perdu', par: null })
            dire({ type: 'survivant', etape: 'perdu', qui: v.nom, point: ici(v, 1.4) })
            if (s.dragon?.gueule === rang) s.dragon.gueule = null
            else ennemis.mener(e.id, null)
            emportent.delete(e.id)
          }
        }
      } else if (v.etape === 'va' && marcher(v, v.role === 'sonneur' && guide ? ACCUEIL.allure : SURVIVANT.allure)) {
        if (v.ou === 'bateau') {
          // Arrivé avant lui, il l'attend au bord.
          if (s.bateau.etape !== 'amarre') continue
          v.etape = 'sauve'
          // À l'aube, tous ceux qui restent sont déjà comptés.
          if (!etat.victoire) etat.score += SAUVE
          dire({ type: 'survivant', etape: 'sauve', qui: v.nom, point: ici(v, 1.4) })
        } else {
          v.etape = 'la'
          v.cap = v.ou === 'chez lui' && !guide ? cap(chezLui(v).cap) : Math.PI
        }
      }
      v.marche = plan(v, avant) > 0.3 * PAS
    }
    if (etat.vague > 0 && !presents().length && !etat.victoire) s.perdu = true
  }

  /** L'accueil : le vieux sonneur mène le joueur du quai au premier mur, en s'arrêtant où il y a quelque chose à dire. null : c'est fini. */
  let guide: { rang: number; dit: boolean; reste: number } | null = { rang: 0, dit: false, reste: 0 }
  const sonneur = s.survivants.find((v) => v.role === 'sonneur')!
  Object.assign(sonneur, { x: lieu.accueil[0]!.x, z: lieu.accueil[0]!.z, pieds: lieu.accueil[0]!.y, cap: 0 })
  function accueillir() {
    if (!guide || sonneur.etape !== 'la') return
    const debouts = equipe.debouts()
    if (!debouts.length) return
    const { joueur } = lePlusPres(debouts, sonneur)
    sonneur.cap = versCap(sonneur.cap, Math.atan2(joueur.x - sonneur.x, joueur.z - sonneur.z), 5 * PAS)
    if (!guide.dit) {
      if (plan(sonneur, joueur) > ACCUEIL.pres || etat.pas < enPas(1.5)) return
      parler(lieu.accueil[guide.rang]!.phrase)
      Object.assign(guide, { dit: true, reste: enPas(ACCUEIL.pause) })
    } else if (--guide.reste <= 0) {
      const suivant = lieu.accueil[guide.rang + 1]
      if (!suivant) {
        guide = null
        s.accueil = false
        return mener(sonneur, 'chez lui')
      }
      guide = { rang: guide.rang + 1, dit: false, reste: 0 }
      sonneur.etape = 'va'
      envoyer(sonneur, suivant)
    }
  }

  // --- Les gardes ---
  /** La tête du dragon, tant qu'on le porte : ni une tourelle ni un garde n'y gâche ses balles. */
  const invulnerable = (id: number) => id === s.dragon?.tete && s.dragon.corps.length > 0
  const posteDe = (g: EtatGarde) => lieu.gardes[s.gardes.indexOf(g)]!.postes[Math.min(s.ligne, 2)]!
  const tirs = s.gardes.map((_, i) => enPas(0.4 * i))
  function garder() {
    for (const [i, g] of s.gardes.entries()) {
      if (g.etape === 'tombe') continue
      if (g.etape === 'va') {
        if (marcher(g, GARDE.allure)) Object.assign(g, { etape: 'poste', cap: Math.PI })
        continue
      }
      if (--tirs[i]! > 0) continue
      tirs[i] = enPas(0.4)
      const de = ici(g, 1.45)
      for (const e of etat.ennemis.filter((x) => !invulnerable(x.id)).sort((a, b) => plan(a, g) - plan(b, g)).slice(0, 5)) {
        const v: Triplet = [e.x - de[0], e.pieds + MESURES[e.type].bassin + 0.15 - de[1], e.z - de[2]]
        const l = Math.hypot(...v)
        if (l > GARDE.portee) break
        const direction: Triplet = [v[0] / l, v[1] / l, v[2] / l]
        // Celui qui frappe une porte est sous le mur, hors de vue : ils tirent entre les rondins.
        const auxPortes = s.portes.some((p) => p.etape !== 'cedee' && distanceAuVolume(e, p.volume) < GARDE.auxPortes)
        if (!auxPortes && (physique.lancerRayon(de, direction, l) !== null || croiser(de, direction, l))) continue
        tirs[i] = enPas(GARDE.delai * (0.85 + 0.3 * hasard()))
        g.cap = Math.atan2(v[0], v[2])
        const touche = ennemis.tirer(de, direction, l + 1, GARDE.degats)
        etat.evenements.push({ type: 'tirAllie', auteur: g.nom, de, vers: [e.x, de[1] + v[1], e.z] })
        if (touche) jeu.atteindre(touche, de, direction)
        break
      }
    }
  }

  // --- Les murs : fermés aux ennemis tant qu'ils tiennent, ouverts devant le joueur et les siens ---
  function mettre(p: EtatPorte, etape: EtatPorte['etape']) {
    p.etape = etape
    if (etape !== 'cedee') jeu.entrouvrir(p.nom, etape === 'ouverte')
    dire({ type: 'porte', etape, nom: p.nom, point: p.volume.centre })
  }
  /** Les pas qui restent pour quitter la zone du mur qui vient de céder. */
  let repli = 0
  function veillerAuxMurs() {
    if (repli > 0 && --repli === 0 && !etat.victoire)
      for (const v of s.survivants) if ((v.etape === 'la' || v.etape === 'va') && perdu(v.z)) {
        v.etape = 'perdu'
        dire({ type: 'survivant', etape: 'perdu', qui: v.nom, point: ici(v, 1.4) })
      }
    const enRoute = [...s.gardes, ...s.survivants].filter((v) => v.etape === 'va')
    for (const p of s.portes) {
      if (p.etape === 'cedee') continue
      const bas = p.volume.centre[1] - p.volume.taille[1] / 2
      // Ouverte aussi tant qu'un coéquipier à terre est dessous : elle ne se referme pas sur un corps.
      const devant = equipe.debouts().some(({ joueur }) => distanceAuVolume(joueur, p.volume) < MUR.passe && Math.abs(joueur.pieds - bas) < 1.5) || enRoute.some((v) => distanceAuVolume(v, p.volume) < MUR.passe && Math.abs(v.pieds - bas) < 1.5) || etat.equipiers.some((e) => e.present && e.chute?.etape === 'aTerre' && distanceAuVolume(e.joueur, p.volume) < 0.4)
      if (devant !== (p.etape === 'ouverte')) mettre(p, devant ? 'ouverte' : 'close')
    }
    const debout = s.portes.filter((p) => p.ligne === s.ligne)
    if (!debout.length) return
    // Ses portes partagent la même vie : un coup sur l'une compte pour toutes.
    const vie = s.murs[s.ligne]! * pleine(s.ligne)
    // Au millionième près : des coups qui tombent juste laisseraient un mur sans vie que rien n'arrête plus, et qui n'aurait pas cédé.
    const coups = debout.reduce((n, p) => n + vie - etat.emplacements.find((e) => e.nom === p.nom)!.solidite, 0)
    if (coups < 1e-6) return
    const reste = vie - coups > 1e-6 ? vie - coups : 0
    s.murs[s.ligne] = reste / pleine(s.ligne)
    for (const p of debout) jeu.porte(p.nom, reste)
    if (reste) return
    for (const p of debout) mettre(p, 'cedee')
    s.ligne++
    // Le dernier mur tombé, le quai est tout ce qui reste : personne n'est derrière.
    repli = s.ligne < lieu.lignes.length ? enPas(MUR.repli) : 0
    parler((['repli', 'repliSalle', 'repliQuai'] as const)[s.ligne - 1]!)
    for (const g of s.gardes) if (g.etape !== 'tombe') {
      g.etape = 'va'
      envoyer(g, posteDe(g))
    }
    // Ceux dont la maison vient d'être perdue courent derrière le mur suivant ; les autres continuent leur vie.
    for (const v of s.survivants) if ((v.etape === 'la' || v.etape === 'va') && v.ou !== 'bateau' && (perdu(v.z) || (v.ou === 'chez lui' && perdu(chezLui(v).z)))) mener(v, 'refuge')
  }

  // --- Les bateaux : à chaque assaut, chacun vient prendre quatre habitants ; on n'en voit jamais qu'un à quai ---
  const { bateau: quai, nom: escale, carre } = lieu.escale
  const coque = physique.ajouter({ centre: [quai.x, BATEAU.taille[1] / 2 - 1, quai.z], taille: BATEAU.taille, lacet: quai.cap - Math.PI / 2 }, true)
  physique.barricade(coque, true)
  const tracer = (route: [number, number][]) => {
    const longueurs = route.slice(1).map(([x, z], i) => Math.hypot(x - route[i]![0], z - route[i]![1]))
    return { route, longueurs, total: longueurs.reduce((a, b) => a + b, 0) }
  }
  const [aller, retour] = [tracer(lieu.escale.route), tracer(lieu.escale.retour)]
  let abscisse = 0
  /** Combien de pas il s'attarde encore à quai. */
  let attarde = enPas(BATEAU.reste)
  /** Les voyages encore attendus : celui qui est là finit d'abord le sien. */
  let voyages = 0
  function surSaRoute({ route, longueurs }: typeof aller, d: number) {
    for (const [i, l] of longueurs.entries()) {
      const [[x, z], [a, b]] = [route[i]!, route[i + 1]!]
      if (d <= l) return { x: x + ((a - x) * d) / l, z: z + ((b - z) * d) / l, cap: Math.atan2(a - x, b - z) }
      d -= l
    }
    return quai
  }
  function appeler() {
    abscisse = 0
    voyages--
    // D'abord ceux qui n'ont plus de maison ; le dernier bateau, lui, attend le joueur.
    if (!s.dernier) for (const v of aEmmener(s).filter((v) => v.etape !== 'traine').sort((a, b) => +(b.ou === 'refuge') - +(a.ou === 'refuge') || a.groupe! - b.groupe!).slice(0, BATEAU.places)) {
      mener(v, 'bateau')
      dire({ type: 'survivant', etape: 'part', qui: v.nom, point: ici(v, 1.4) })
    }
    Object.assign(s.bateau, { etape: 'arrive', ...surSaRoute(aller, 0) })
    dire({ type: 'bateau', etape: 'cloche', escale })
  }
  function naviguer() {
    const b = s.bateau
    if (b.etape === 'absent') {
      if (voyages > 0) appeler()
      return
    }
    if (b.etape === 'amarre') {
      if (etat.victoire) s.depart = carre
      // Il attend ceux qui montent encore ; celui qui a amené le joueur repart à vide.
      if (etat.victoire || (s.dernier && !voyages) || --attarde > 0 || s.survivants.some((v) => v.ou === 'bateau' && v.etape === 'va')) return
      physique.barricade(coque, false)
      ;[b.etape, abscisse] = ['part', 0]
      return dire({ type: 'bateau', etape: 'part', escale })
    }
    const arrive = b.etape === 'arrive'
    const trajet = arrive ? aller : retour
    const { total } = trajet
    // Toujours l'avant devant ; il s'approche et repart doucement.
    abscisse = Math.min(total, abscisse + BATEAU.allure * PAS * Math.max(0.22, Math.min(1, (arrive ? total - abscisse + 1 : abscisse + 3) / 16)))
    const la = surSaRoute(trajet, abscisse)
    Object.assign(b, { x: la.x, z: la.z, cap: versCap(b.cap, la.cap, 1.6 * PAS) })
    if (!arrive && abscisse >= total) b.etape = 'absent'
    if (!arrive || total - abscisse > 0.3) return
    Object.assign(b, { ...quai, etape: 'amarre' })
    attarde = Math.max(attarde, enPas(BATEAU.montee))
    physique.barricade(coque, true)
    dire({ type: 'bateau', etape: 'amarre', escale })
  }
  /** D'où ils viennent : du faubourg, hors de la vue du joueur. */
  function entrer({ type, vie }: { type: TypeEnnemi; vie: number }): boolean {
    const la = ennemis.placeLibre(type, regards(), places)
    if (la) ennemis.ajouter(type, la, vie)
    return !!la
  }

  // --- Les palanquins ---
  interface Palanquin {
    vu: EtatPalanquin
    porteurs: (number | null)[]
    suite: number[]
    agent: Agent | null
    immobile: number
    rang: number | null
    vague: number
    /** Devant le mur qui tenait quand il est parti. */
    but: Point
  }
  const palanquins: Palanquin[] = []
  let [aVenir, prochain, nes, entre] = [0, 0, 0, 0]
  const auRepere = ({ x, z, pieds, cap }: EtatPalanquin, droite: number, devant: number) => ({ x: x + Math.cos(cap) * droite + Math.sin(cap) * devant, z: z - Math.sin(cap) * droite + Math.cos(cap) * devant, pieds })
  const volumesDe = (p: EtatPalanquin): Volume[] => {
    const ecran = auRepere(p, 0, PALANQUIN.ecran.devant)
    return [{ centre: [ecran.x, p.pieds + 1.15, ecran.z], taille: PALANQUIN.ecran.taille, lacet: p.cap }, { centre: [p.x, p.pieds + 1.15, p.z], taille: PALANQUIN.caisse, lacet: p.cap }]
  }
  /** Ce qui arrête une balle avant cette portée : un palanquin debout. */
  function croiser(origine: Triplet, direction: Triplet, portee: number): number | null {
    let pres: number | null = null
    for (const p of s.palanquins) if (p.etape === 'porte') for (const v of volumesDe(p)) {
      const d = distanceAuRayon(origine, direction, v)
      if (d !== null && d < (pres ?? portee)) pres = d
    }
    return pres
  }
  function amenerUnPalanquin() {
    // Chacun tient une place parmi ceux qui marchent, et l'état n'en réserve que deux au-dessus du plafond (partie.ts) : une de plus arrêterait la partie.
    if (!aVenir || --prochain > 0 || palanquins.filter((p) => p.agent).length >= 2 || ennemis.etat().length + PALANQUIN.porteurs.length + PALANQUIN.suite > etat.plafond) return
    const ou = ennemis.placeLibre('brute', regards(), places)
    if (!ou) return
    const vu: EtatPalanquin = { id: ++nes, x: ou.x, z: ou.z, pieds: ou.pieds, cap: 0, etape: 'porte' }
    const p: Palanquin = { vu, porteurs: [], suite: [], agent: navigation.ajouter(ou.x, ou.pieds, ou.z, 0.7, PALANQUIN.allure, 2.2, 'marche'), immobile: 0, rang: null, vague: etat.vague, but: lieu.lignes[Math.min(s.ligne, 2)]!.devant }
    const naitre = (type: TypeEnnemi) => {
      ennemis.ajouter(type, { x: ou.x, z: ou.z, pieds: ou.pieds }, difficulte.ennemis[type].vie)
      return ennemis.etat().at(-1)!.id
    }
    p.porteurs = PALANQUIN.porteurs.map(() => naitre('porteur'))
    p.suite = Array.from({ length: PALANQUIN.suite }, () => naitre('goule'))
    // Ses porteurs marchent où il est : il ne s'en écarte pas.
    p.agent!.fendre(true)
    palanquins.push(p)
    s.palanquins.push(vu)
    aVenir--
    prochain = entre
    dire({ type: 'palanquin', etape: 'vient', point: ici(vu, 1) })
  }
  function poserLePalanquin(p: Palanquin) {
    p.vu.etape = 'tombe'
    p.agent!.retirer()
    p.agent = null
    for (const id of p.porteurs) if (id !== null) ennemis.tenir(id, null)
    p.rang = physique.ajouter(couche(p.vu), true)
    // Le joueur debout dedans n'y reste pas coincé : il ne devient solide que dégagé.
    dire({ type: 'palanquin', etape: 'tombe', point: ici(p.vu, 0.8) })
    jeu.barrer()
  }
  function porterLesPalanquins() {
    for (const p of palanquins) {
      const { vu } = p
      if (!p.agent) {
        if (p.rang !== null && tousALEcart((j) => distanceAuVolume(j, couche(vu)) > 0.5)) {
          physique.barricade(p.rang, true)
          p.rang = null
        }
        continue
      }
      p.porteurs = p.porteurs.map((id) => (id !== null && vivant(id) ? id : null))
      p.agent.viser(p.but.x, p.but.y, p.but.z)
      const { x, y, z } = p.agent.position()
      const avance = Math.hypot(x - vu.x, z - vu.z)
      p.immobile = avance < 0.2 * PAS ? p.immobile + 1 : 0
      if (avance > 0.2 * PAS) vu.cap = versCap(vu.cap, Math.atan2(x - vu.x, z - vu.z), 1.8 * PAS)
      const sol = physique.lancerRayon([x, y + 1, z], [0, -1, 0], 3)
      Object.assign(vu, { x, z, pieds: sol === null ? y : y + 1 - sol })
      for (const [i, id] of p.porteurs.entries()) {
        if (id === null) continue
        const ou = auRepere(vu, ...PALANQUIN.porteurs[i]!)
        const dessous = physique.lancerRayon([ou.x, ou.pieds + 1.2, ou.z], [0, -1, 0], 3)
        ennemis.tenir(id, { ...ou, pieds: dessous === null ? ou.pieds : ou.pieds + 1.2 - dessous, cap: vu.cap })
      }
      const morts = p.porteurs.filter((id) => id === null).length
      if (morts >= PALANQUIN.tombe || plan(vu, p.but) < PALANQUIN.seuil || p.immobile > enPas(5)) poserLePalanquin(p)
    }
    // Après les autres : ses porteurs ne sont dans l'état qu'au pas suivant.
    amenerUnPalanquin()
  }

  // --- Les pétards ---
  let accroches = 0
  function claquer() {
    for (const p of s.petards) {
      p.reste -= PAS
      if (p.reste > 0) continue
      if (p.etape === 'meche') {
        Object.assign(p, { etape: 'claque', reste: PETARDS.claque })
        dire({ type: 'petards', etape: 'claque', point: ici(p, 1) })
      } else dire({ type: 'petards', etape: 'fin', point: ici(p, 1) })
    }
    s.petards = s.petards.filter((p) => p.reste > 0)
  }

  // --- Le dragon de toile ---
  let [vieDuCorps, vieDeLaTete] = [difficulte.dragon.porteur, difficulte.ennemis.dragon.vie]
  let dragon: { trace: Point[]; reculs: Map<number, number>; attend: number; proie: 'joueur' | 'salle'; tour: number; pare: number } | null = null
  const longueurDuDragon = DRAGON.corps * DRAGON.ecart + 1
  function lacherLeDragon() {
    const ou = ennemis.placeLibre('dragon', regards(), places)
    if (!ou) return
    ;[vieDuCorps, vieDeLaTete] = [Math.round(difficulte.dragon.porteur * equipe.renfort()), Math.round(difficulte.ennemis.dragon.vie * equipe.renfort())]
    ennemis.ajouter('dragon', ou, vieDeLaTete)
    const tete = ennemis.etat().at(-1)!.id
    const corps = Array.from({ length: DRAGON.corps }, () => {
      ennemis.ajouter('porteur', ou, vieDuCorps)
      return ennemis.etat().at(-1)!.id
    })
    dragon!.trace = [{ x: ou.x, y: ou.pieds, z: ou.z }]
    dragon!.reculs = new Map(corps.map((id) => [id, 0]))
    s.dragon = { tete, corps, gueule: null, vie: 1, mort: false }
    ennemis.mener(tete, DRAGON.allure, true)
    dire({ type: 'dragon', etape: 'vient', point: ici(ou, 1.8) })
    parler('dragon')
  }
  function menerLeDragon() {
    if (!dragon) return
    if (!s.dragon) return void (--dragon.attend <= 0 && lacherLeDragon())
    const d = s.dragon
    if (d.mort) return
    const tete = vivant(d.tete)
    if (!tete) {
      Object.assign(d, { mort: true, vie: 0, corps: [] })
      const la = dragon.trace[0]!
      dire({ type: 'dragon', etape: 'mort', point: [la.x, la.y + 1, la.z] })
      return jeu.balayer([la.x, la.y + 1, la.z])
    }
    const [dernier] = dragon.trace
    if (!dernier || Math.hypot(tete.x - dernier.x, tete.pieds - dernier.y, tete.z - dernier.z) > 0.15) dragon.trace.unshift({ x: tete.x, y: tete.pieds, z: tete.z })
    if (dragon.trace.length > (longueurDuDragon / 0.15) * 1.2) dragon.trace.pop()
    // Ceux qui sont tombés le raccourcissent, et il accélère.
    const restent = d.corps.filter((id) => vivant(id))
    if (restent.length < d.corps.length) {
      dire({ type: 'dragon', etape: restent.length ? 'perd' : 'seul', point: ici(tete, 1.8) })
      d.corps = restent
      if (d.gueule !== null) {
        const v = s.survivants[d.gueule]!
        d.gueule = null
        emportent.delete(d.tete)
        lacher(v)
        dire({ type: 'dragon', etape: 'lache', point: ici(tete, 1.8) })
        dragon.proie = 'joueur'
        dragon.tour = 0
      }
    }
    ennemis.mener(d.tete, DRAGON.allure + DRAGON.parMort * (DRAGON.corps - d.corps.length), d.corps.length > 0)
    for (const [i, id] of d.corps.entries()) {
      const vise = (i + 1) * DRAGON.ecart
      const avant = dragon.reculs.get(id)!
      const recul = avant + Math.max(-5 * PAS, Math.min(8 * PAS, vise - avant))
      dragon.reculs.set(id, recul)
      const ou = surLaTrace(dragon.trace, recul)
      ennemis.tenir(id, { x: ou.x, z: ou.z, pieds: ou.y, cap: ou.cap })
    }
    d.vie = (d.corps.reduce((v, id) => v + vivant(id)!.vie, 0) + tete.vie) / (DRAGON.corps * vieDuCorps + vieDeLaTete)
    if (++dragon.tour > enPas(DRAGON.proie) && d.gueule === null) {
      dragon.tour = 0
      dragon.proie = dragon.proie === 'joueur' ? 'salle' : 'joueur'
    }
  }
  /** Le point de la trace à tant de mètres derrière la tête. */
  function surLaTrace(trace: Point[], recul: number): Point & { cap: number } {
    for (let i = 0; i + 1 < trace.length; i++) {
      const [a, b] = [trace[i]!, trace[i + 1]!]
      const l = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
      if (l >= recul) {
        const t = l > 0 ? recul / l : 0
        return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, cap: Math.atan2(a.x - b.x, a.z - b.z) }
      }
      recul -= l
    }
    const fin = trace.at(-1)!
    const avant = trace.at(-2) ?? fin
    return { ...fin, cap: Math.atan2(avant.x - fin.x, avant.z - fin.z) }
  }

  // --- Ce que chacun vise ---
  const versLaSalle = new Map<number, boolean>()
  const vies = new Map<number, number>()
  /** Ceux qui traînent quelqu'un dehors. */
  const emportent = new Set<number>()
  /** Qui s'en prend à quel garde. */
  const acharnes = new Map<number, EtatGarde>()
  function cibles(): Map<number, Cible> {
    const vus = new Map<number, Cible>()
    const parUnAutre = new Set(etat.evenements.flatMap((e) => (e.type === 'touche' && e.cause === 'tourelle' ? [e.ennemi] : [])))
    const proies = s.survivants.filter(prenable)
    const debouts = equipe.debouts()
    const claquent = s.petards.filter((p) => p.etape === 'claque')
    const debout = s.gardes.filter((g) => g.etape !== 'tombe')
    const abris = new Map(palanquins.flatMap((p) => (p.agent ? p.suite.map((id, i) => [id, auRepere(p.vu, (i - (PALANQUIN.suite - 1) / 2) * 1, -2.4)] as const) : [])))
    for (const e of etat.ennemis) {
      if (!versLaSalle.has(e.id)) versLaSalle.set(e.id, hasard() < VERS_LA_SALLE[e.type])
      if (e.vie < (vies.get(e.id) ?? e.vie) && !parUnAutre.has(e.id)) versLaSalle.set(e.id, false)
      vies.set(e.id, e.vie)
      if (emportent.has(e.id)) {
        vus.set(e.id, { nom: 'issue', x: sortie().x, z: sortie().z, pieds: sortie().y, droit: true })
        continue
      }
      if (e.type === 'dragon') {
        if (dragon?.proie !== 'salle' || !proies.length) continue
      } else {
        const petard = e.type === 'brute' ? undefined : claquent.find((p) => ecartDe(p, e) < PETARDS.rayon)
        if (petard) {
          vus.set(e.id, { nom: 'petards', x: petard.x, z: petard.z, pieds: petard.pieds, droit: true })
          continue
        }
        if (debouts.some((j) => ecartDe(e, j.joueur) < SOUS_LA_MAIN)) continue
        const garde = TRAINEURS.includes(e.type) ? debout.find((g) => ecartDe(g, e) < (acharnes.get(e.id) === g ? GARDE.lache : GARDE.prend)) : undefined
        if (garde) {
          acharnes.set(e.id, garde)
          vus.set(e.id, { nom: `garde:${s.gardes.indexOf(garde)}`, x: garde.x, z: garde.z, pieds: garde.pieds })
          continue
        }
        const abri = abris.get(e.id)
        if (abri) {
          vus.set(e.id, { nom: 'palanquin', ...abri, droit: true })
          continue
        }
        if (!versLaSalle.get(e.id)) continue
      }
      let [proie, pres] = [undefined as EtatSurvivant | undefined, Infinity]
      for (const v of proies) if (ecartDe(v, e) < pres) [proie, pres] = [v, ecartDe(v, e)]
      if (proie) vus.set(e.id, { nom: `survivant:${s.survivants.indexOf(proie)}`, x: proie.x, z: proie.z, pieds: proie.pieds })
    }
    return vus
  }
  /** Un ennemi a porté son coup sur ce qu'il visait : un garde le reçoit, un habitant est empoigné. */
  function saisir(id: number, type: TypeEnnemi, sur: string, part: number) {
    const g = sur.startsWith('garde:') ? s.gardes[Number(sur.slice(6))] : undefined
    if (g && g.etape !== 'tombe') {
      g.vie -= difficulte.ennemis[type].degats * part
      if (g.vie > 0) return
      Object.assign(g, { vie: 0, etape: 'tombe' })
      routes.delete(g)
      return dire({ type: 'garde', etape: 'tombe', qui: g.nom, point: ici(g, 1.4) })
    }
    const v = sur.startsWith('survivant:') ? s.survivants[Number(sur.slice(10))] : undefined
    if (!v || !prenable(v) || emportent.has(id) || !TRAINEURS.includes(type) || s.survivants.filter((a) => a.etape === 'traine').length >= SURVIVANT.ensemble) return
    Object.assign(v, { etape: 'traine', par: id })
    routes.delete(v)
    emportent.add(id)
    if (type === 'dragon') {
      s.dragon!.gueule = s.survivants.indexOf(v)
      dire({ type: 'dragon', etape: 'avale', point: ici(v, 1.4) })
    } else ennemis.mener(id, SURVIVANT.traine)
    dire({ type: 'survivant', etape: 'pris', qui: v.nom, point: ici(v, 1.4) })
    if (v.role === 'sonneur') parler('pris')
  }

  /** Avant le premier pas, la partie prête : tous les murs debout. */
  let dresses = false
  /** De chaque joueur : la touche déjà enfoncée au pas d'avant. */
  const appuyait: boolean[] = []
  return {
    etat: s,
    /** Le carré où l'on achète, tant que la grande salle tient. */
    carre: () => (s.ligne < lieu.lignes.length ? lieu.etal : null),
    /** Un bateau de plus, qui se paie : la nuit finit plus tôt. */
    bateauDePlus: { possible: () => s.bateaux < BATEAU.auPlus && !s.dernier && !auBout(), ajouter: () => void s.bateaux++ },
    dernier: auBout,
    /** Le mur abîmé dont une porte est sous la main, son nom ; null : aucun. */
    aReparer: (ou: Ici & { pieds: number }) => (s.murs[s.ligne]! < 1 ? s.portes.find((p) => p.ligne === s.ligne && p.etape !== 'cedee' && distanceAuVolume(ou, p.volume) < MUR.passe && Math.abs(ou.pieds - (p.volume.centre[1] - p.volume.taille[1] / 2)) < 1.5)?.nom : null) ?? null,
    reparer() {
      s.murs[s.ligne] = Math.min(1, s.murs[s.ligne]! + REPARATION.part)
      for (const p of s.portes) if (p.ligne === s.ligne) jeu.porte(p.nom, s.murs[s.ligne]! * pleine(s.ligne))
    },
    /** Rien ne se pose dans une porte, ni où le bateau accoste. */
    refuser(volume: Volume): 'escale' | 'porte' | null {
      if (distanceAuVolume({ x: (carre.x[0] + carre.x[1]) / 2, z: (carre.z[0] + carre.z[1]) / 2 }, volume) < 2) return 'escale'
      return s.portes.some((p) => distanceAuVolume({ x: volume.centre[0], z: volume.centre[2] }, p.volume) < 1.2) ? 'porte' : null
    },
    /** Les palanquins tombés : on en fait le tour. */
    absents: () => palanquins.filter((p) => !p.agent).map((p) => couche(p.vu)),
    croiser,
    invulnerable,
    /** L'assaut finit quand il ne reste personne ; le dernier, quand le dragon est mort. */
    finie: () => (dragon ? !!s.dragon?.mort : !aVenir && etat.ennemis.length === 0),
    /** Combien d'ennemis attendent encore de paraître, hors de la troupe de l'assaut. */
    enAttente: () => aVenir * (PALANQUIN.porteurs.length + PALANQUIN.suite) + (dragon && !s.dragon ? DRAGON.corps + 1 : 0),
    entrer,
    /** D'où ils viennent tous : le faubourg. */
    places,
    cibles,
    saisir,
    /** Une balle a sonné sur la tête du dragon, que ses porteurs protègent encore. */
    parer(id: number) {
      if (!dragon || s.dragon?.tete !== id || !s.dragon.corps.length || etat.pas - dragon.pare < enPas(4)) return
      dragon.pare = etat.pas
      dire({ type: 'dragon', etape: 'pare', point: ici(vivant(id)!, 1.8) })
    },
    accrocher({ centre: [x, y, z], taille }: Volume) {
      const pieds = y - taille[1] / 2
      s.petards.push({ id: ++accroches, x, z, pieds, etape: 'meche', reste: PETARDS.meche })
      dire({ type: 'petards', etape: 'pose', point: [x, pieds, z] })
      return `petards-${accroches}`
    },
    /** L'assaut commence : les bateaux viennent. `dernier` : c'est celui du dragon. */
    assaut(dernier: boolean) {
      const { palanquins: combien = 0 } = difficulte.vagues[(dernier ? difficulte.derniere! : etat.vague) - 1] ?? {}
      s.dernier = dernier
      if (guide && sonneur.etape !== 'traine') mener(sonneur, 'chez lui')
      voyages = dernier ? 1 : voyages + s.bateaux
      ;[aVenir, prochain, guide, s.accueil] = [Math.round(combien * equipe.renfort()), enPas(8), null, false]
      // Un cortège de six n'étire pas l'assaut : plus il y en a, plus ils se suivent.
      entre = enPas(Math.max(PALANQUIN.auMoins, PALANQUIN.toutLes / Math.max(1, aVenir / 2)))
      if (dernier) {
        dragon = { trace: [], reculs: new Map(), attend: enPas(DRAGON.entre), proie: 'salle', tour: 0, pare: -Infinity }
        parler('dernier')
      }
    },
    /** Le répit : les gardes debout se remettent. */
    accalmie() {
      for (const g of s.gardes) if (g.etape !== 'tombe') g.vie = GARDE.vie
      // Les palanquins d'avant l'assaut qui finit ont été débités : la route reste libre.
      const vieux = palanquins.filter((p) => !p.agent && p.vague < etat.vague && tousALEcart((j) => plan(p.vu, j) > 12))
      for (const p of vieux) {
        palanquins.splice(palanquins.indexOf(p), 1)
        s.palanquins.splice(s.palanquins.indexOf(p.vu), 1)
      }
      if (vieux.length) jeu.barrer()
    },
    partir() {
      parler('aube')
      voyages = s.bateau.etape === 'absent' || s.bateau.etape === 'part' ? 1 : 0
      etat.score += SAUVE * presents().length
      for (const v of presents()) if (v.etape !== 'traine') mener(v, 'bateau')
    },
    /** Un pas, après les ennemis. `appuie` : ce joueur tient la touche, et rien d'autre ne la prend. */
    avancer(appuie: (rang: number) => boolean) {
      if (!dresses) for (const p of s.portes) jeu.porte(p.nom, pleine(p.ligne))
      dresses = true
      veillerAuxMurs()
      if (etat.moment === 'vague' && !etat.victoire) porterLesPalanquins()
      claquer()
      if (!etat.victoire) menerLeDragon()
      accueillir()
      vivreLesSurvivants()
      garder()
      naviguer()
      devants.length = 0
      for (const { rang, joueur } of equipe.debouts()) {
        devants[rang] = !hallebardes[rang] && plan(lieu.hallebarde, joueur) < 2.2 && Math.abs(joueur.pieds - lieu.hallebarde.pieds) < 1.5
        const appui = appuie(rang)
        if (devants[rang] && appui && !appuyait[rang]) {
          hallebardes[rang] = true
          equipe.pour(rang, () => dire({ type: 'hallebarde' }))
        }
        appuyait[rang] = appui
      }
    },
  }
}
