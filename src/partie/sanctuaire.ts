// Le temple à garder (#123) : ceux qui y vivent, les trois murs et leurs portes, les gardes, le bateau qui emmène un groupe par assaut, les palanquins, les pétards et le dragon de toile.
// La partie l'appelle à chaque pas ; rien ici ne s'affiche. Les lieux sont dans temple.ts, les assauts dans decors.ts.
import { ARMES } from './arme.ts'
import { distanceAuRayon, distanceAuVolume, type Decor, type Surface, type Volume } from './decor.ts'
import type { Difficulte } from './difficulte.ts'
import { lePlusPres, type Equipe, type Place } from './equipe.ts'
import { TYPES, type Cible, type Ennemis, type TypeEnnemi } from './ennemis.ts'
import type { Escale } from './lagune.ts'
import type { Agent, Navigation, Point } from './navigation.ts'
import type { Etat } from './partie.ts'
import { PAS, enPas } from './pas.ts'
import type { Physique, Triplet } from './physique.ts'
import { SAUVE } from './score.ts'
import { MESURES } from './zones.ts'

type Ici = { x: number; z: number }
export type Role = 'sonneur' | 'soigneuse' | 'marchande'
/** Ce que fait quelqu'un quand tout est calme. */
export type Geste = 'debout' | 'assis' | 'couche' | 'bine' | 'seme' | 'martele' | 'remue' | 'coud' | 'etend'
/** Ce qu'un groupe apporte à chaque calme, tant qu'il est là et que son lieu tient. */
export type Apport = 'soin' | 'munitions' | 'portes' | 'gardes' | 'argent'
/** Où il vit : `cap` en degrés, 0 vers le sud. */
export interface Habitant extends Point {
  nom: string
  role?: Role
  cap: number
  geste: Geste
}
export interface Sanctuaire {
  salle: Surface
  coeur: Point
  /** Les sols d'où viennent les assauts : un seul côté. */
  front: Surface[]
  /** Où ils traînent celui qu'ils ont pris : là, il est perdu. */
  sortie: Point
  /** Du premier mur au dernier : ses portes, et où se pose un palanquin devant lui. */
  lignes: { nom: string; portes: string[]; devant: Point }[]
  /** Les portes à claire-voie, qui sont aussi des emplacements du décor. */
  portes: Record<string, Volume>
  escale: Escale
  /** Où tient la marchande : dans la cour, puis dans la grande salle quand la cour est perdue. */
  etals: [Surface, Surface]
  hallebarde: Ici & { pieds: number; haut: number }
  accueil: (Point & { phrase: Replique })[]
  /** `quai` : où ils attendent le bateau. */
  groupes: { nom: string; apport: Apport | null; quai: Ici; gens: Habitant[] }[]
  restent: Habitant[]
  gardes: { nom: string; postes: Point[] }[]
}

// Tout ce qui suit est valeur de sensation.
/** L'argent emporté du niveau d'avant, au plus : il paierait sinon trop de tourelles d'entrée. */
export const BOURSE = 1500
/** Le bateau : `reste` : combien de secondes il s'attarde après avoir déposé le joueur ; `montee` : au moins, à chaque accostage, le temps qu'on les voie monter. */
export const BATEAU = { allure: 11, reste: 6, montee: 3, taille: [9.4, 2.2, 3.4] as Triplet }
/** Les gens : leur allure, celle de qui les traîne (m/s), combien au plus sont traînés à la fois, d'où on s'adresse à un groupe (m). */
export const SURVIVANT = { allure: 4.6, traine: 2.2, ensemble: 3, pres: 3.4 }
/** Le vieux sonneur mène le joueur : il marche, attend qu'il soit à cette distance (m), lui parle, et repart après ces secondes. */
export const ACCUEIL = { allure: 4.2, pres: 7, pause: 4.5 }
/** Ce que chaque groupe apporte à chaque calme : une part de la vie, une part de la réserve de chaque arme, de l'argent. Tout soin et toute munition font le plein (porteur, 2026-12-31). */
export const APPORT = { soin: 1, munitions: 1, argent: 250 }
/** La soigneuse, d'aussi près : points par seconde, après combien de temps sans coup. */
const SOIN = { vitesse: 3, pres: 4, repos: 4 }
/** Un palanquin par terre : un obstacle. */
export const couche = (p: EtatPalanquin): Volume => ({ centre: [p.x, p.pieds + 0.75, p.z], taille: [1.7, 1.5, 1.8], lacet: p.cap })
/** Un garde : sa vie, son vieux fusil, d'où une goule s'en prend à lui, d'où elle y renonce, et de si près d'une porte il la voit entre les rondins (m). */
export const GARDE = { vie: 120, delai: 3.2, portee: 34, degats: 20, allure: 5.2, prend: 3.5, lache: 7, auxPortes: 2.5 }
/** Une porte se barre ou se débarre en tenant la touche ces secondes, d'aussi près ; ce qu'elle encaisse, en fois une barricade ; et quand son mur devient le premier, les secondes qu'elle laisse à ceux qui se replient. */
export const PORTE = { geste: 0.8, pres: 2.8, solidite: 6, repli: 10 }
/** Ce qu'ils visent : la part de chaque type qui va à ceux de la salle ; blessé, ou le joueur sous la main, c'est à lui qu'ils en veulent. */
const VERS_LA_SALLE: Record<TypeEnnemi, number> = { goule: 0.7, sprinteuse: 0.6, echafaudeur: 0.5, aquatique: 0.8, brute: 0.8, porteur: 0.8, pecheur: 0, chien: 0, boss: 0, dragon: 0 }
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
  ou: 'chez lui' | 'salle' | 'quai' | 'bateau'
  etape: 'la' | 'va' | 'traine' | 'sauve' | 'perdu'
  /** L'ennemi qui le traîne. */
  par: number | null
}
export interface EtatPorte {
  nom: string
  /** Le rang de son mur. */
  ligne: number
  volume: Volume
  etape: 'ouverte' | 'barree' | 'cedee'
  geste: number
  /** Ce qui lui reste, ouverte comme barrée, et ce qu'elle a neuve. */
  solidite: number
  pleine: number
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
  /** Le bateau attend qu'on dise quel groupe part. */
  choix: boolean
  bateau: Ici & { etape: 'absent' | 'arrive' | 'amarre' | 'part'; cap: number }
  portes: EtatPorte[]
  /** Ce que la touche ferait ici : faire partir ce groupe (son rang), une porte, ou prendre la hallebarde. */
  readonly devant: { sorte: 'groupe'; rang: number } | { sorte: 'porte'; nom: string } | { sorte: 'hallebarde' } | null
  readonly hallebarde: boolean
  palanquins: EtatPalanquin[]
  petards: (Ici & { id: number; pieds: number; etape: 'meche' | 'claque'; reste: number })[]
  /** `corps` : ceux qui portent encore, de la tête à la queue ; `gueule` : le rang de celui qu'il emporte ; `vie` : de 1 à 0. */
  dragon: { tete: number; corps: number[]; gueule: number | null; vie: number; mort: boolean } | null
  /** Il ne reste personne à sauver : la partie est perdue. */
  perdu: boolean
  depart: Surface | null
}
export type Replique = 'arrivee' | 'village' | 'cloche' | 'jardins' | 'murs' | 'bateau' | 'repli' | 'repliSalle' | 'pris' | 'dernier' | 'dragon' | 'aube'
export type EvenementSanctuaire =
  | { type: 'survivant'; etape: 'pris' | 'libre' | 'perdu' | 'part' | 'sauve'; qui: string; point: Triplet }
  | { type: 'garde'; etape: 'tombe' | 'releve'; qui: string; point: Triplet }
  | { type: 'porte'; etape: 'barree' | 'ouverte' | 'cedee'; nom: string; point: Triplet }
  | { type: 'apport'; quoi: Apport }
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
  /** Donne cette solidité à cette porte : 0, elle est ouverte. */
  porte(nom: string, solidite: number): void
  gagner(argent: number): void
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
  const PLEINE = PORTE.solidite * difficulte.barricade.solidite

  /** Chacun, son groupe, et où il vit. */
  const habitants = [...lieu.restent.map((h) => ({ h, groupe: null as number | null })), ...lieu.groupes.flatMap(({ gens }, groupe) => gens.map((h) => ({ h, groupe })))]
  const cap = (degres: number) => (degres * Math.PI) / 180
  /** Ce que la touche ferait, pour chaque joueur. */
  const devants: EtatSanctuaire['devant'][] = []
  /** Ceux qui ont pris la hallebarde : chacun la sienne, comme les armes. */
  const hallebardes: boolean[] = []
  const s: EtatSanctuaire = {
    survivants: habitants.map(({ h, groupe }) => ({ nom: h.nom, ...(h.role && { role: h.role }), groupe, geste: h.geste, x: h.x, z: h.z, pieds: h.y, cap: cap(h.cap), marche: false, ou: 'chez lui', etape: 'la', par: null })),
    gardes: lieu.gardes.map(({ nom, postes: [p] }) => ({ nom, x: p!.x, z: p!.z, pieds: p!.y, cap: Math.PI, vie: GARDE.vie, etape: 'poste' })),
    ligne: 0,
    accueil: true,
    choix: false,
    bateau: { etape: 'amarre', ...lieu.escale.bateau },
    portes: lieu.lignes.flatMap(({ portes }, ligne) => portes.map((nom): EtatPorte => ({ nom, ligne, volume: lieu.portes[nom]!, etape: 'ouverte', geste: 0, solidite: PLEINE, pleine: PLEINE }))),
    get devant() { return devants[equipe.rang()] ?? null },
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
  const derniere = () => etat.vague === difficulte.derniere

  // --- Marcher ---
  const routes = new Map<object, Point[]>()
  function envoyer(v: Ici & { pieds: number }, vers: Point) {
    // shortcut: les siens passent au travers des portes barrées, sinon un repli les laisserait dehors ; à revoir si l'on veut qu'une porte barrée trop tôt en condamne.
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

  // --- Ceux qui vivent ici : chez eux au calme, dans la salle pendant l'assaut, au quai quand le bateau vient ---
  const murDe = (ligne: number) => lieu.portes[lieu.lignes[ligne]!.portes[0]!]!.centre[2]
  /** Ce lieu est derrière un mur tombé. */
  const perduAvec = (z: number) => s.ligne > 0 && z < (s.ligne > 2 ? Infinity : murDe(s.ligne))
  const chezLui = (v: EtatSurvivant): Point & { cap: number } => {
    const { h } = habitants[s.survivants.indexOf(v)]!
    if (v.role === 'marchande' && s.ligne > 1) return { x: lieu.etals[1].x[1] + 0.5, y: lieu.etals[1].niveau, z: (lieu.etals[1].z[0] + lieu.etals[1].z[1]) / 2, cap: -90 }
    return h
  }
  function mener(v: EtatSurvivant, ou: EtatSurvivant['ou']) {
    const rang = s.survivants.indexOf(v)
    if (ou === 'chez lui' && v.role !== 'marchande' && perduAvec(chezLui(v).z)) ou = 'salle'
    if (v.ou === ou && v.etape === 'la' && ou !== 'chez lui') return
    Object.assign(v, { ou, etape: 'va' })
    const [k, n] = [rang % 6, Math.floor(rang / 6)]
    const { quai } = v.groupe === null ? { quai: lieu.coeur } : lieu.groupes[v.groupe]!
    const place = rang % 3
    envoyer(v, ou === 'chez lui' ? chezLui(v)
      // Serrés autour de l'autel, au fond de la salle.
      : ou === 'salle' ? { x: 42.6 + 2.9 * k + 0.5 * (n % 2), y: lieu.salle.niveau, z: 171.4 - 1.9 * n }
      : ou === 'quai' ? { x: quai.x + [0, 1.1, 0.4][place]!, y: lieu.escale.carre.niveau, z: quai.z + [0, 0.3, 1.2][place]! }
      : { x: lieu.escale.carre.x[1] - 0.6, y: lieu.escale.carre.niveau, z: lieu.escale.carre.z[1] - 0.6 })
  }
  /** Le sonneur ne se laisse prendre qu'au dernier assaut, ou resté seul. */
  const prenable = (v: EtatSurvivant) => (v.etape === 'la' || v.etape === 'va') && v.ou !== 'bateau' && (v.role !== 'sonneur' || derniere() || presents().length === 1)
  function lacher(v: EtatSurvivant) {
    Object.assign(v, { etape: 'va', par: null })
    mener(v, etat.moment === 'vague' ? 'salle' : s.choix && v.groupe !== null ? 'quai' : 'chez lui')
    dire({ type: 'survivant', etape: 'libre', qui: v.nom, point: ici(v, 1.4) })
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
          if (plan(e, lieu.sortie) < 2 && Math.abs(e.pieds - lieu.sortie.y) < 1.5) {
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
          etat.score += SAUVE
          dire({ type: 'survivant', etape: 'sauve', qui: v.nom, point: ici(v, 1.4) })
        } else {
          v.etape = 'la'
          v.cap = v.ou === 'chez lui' && !guide ? cap(chezLui(v).cap) : v.ou === 'salle' ? Math.PI : v.cap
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

  // --- Ce que chaque groupe apporte ---
  const la = (groupe: number) => s.survivants.some((v) => v.groupe === groupe && presents().includes(v))
  /** Un groupe apporte tant qu'il en reste un, et que le mur devant chez lui tient. */
  const apporte = (quoi: Apport) => lieu.groupes.filter(({ apport, gens }, i) => apport === quoi && la(i) && !perduAvec(gens[0]!.z)).length
  function apporter() {
    for (const quoi of ['soin', 'munitions', 'portes', 'gardes', 'argent'] as const) {
      const combien = apporte(quoi)
      if (!combien) continue
      // À plusieurs, chacun est soigné et rechargé.
      const chacun = (faire: () => void) => { for (const { rang } of equipe.debouts()) equipe.pour(rang, faire) }
      if (quoi === 'soin') chacun(() => void (etat.vie = Math.min(etat.vieMax, etat.vie + combien * APPORT.soin * etat.vieMax)))
      if (quoi === 'munitions') chacun(() => { for (const p of etat.arme.portees) p.reserve = Math.max(p.reserve, Math.min(ARMES[p.nom].reserve, Math.round(p.reserve + APPORT.munitions * ARMES[p.nom].reserve))) })
      if (quoi === 'portes') for (const p of s.portes) if (p.etape !== 'cedee') p.solidite = PLEINE
      if (quoi === 'argent') jeu.gagner(APPORT.argent)
      if (quoi === 'gardes')
        for (const g of s.gardes) {
          if (g.etape !== 'tombe') g.vie = GARDE.vie
          else {
            Object.assign(g, { vie: GARDE.vie, etape: 'va' })
            envoyer(g, posteDe(g))
            dire({ type: 'garde', etape: 'releve', qui: g.nom, point: ici(g, 1.4) })
          }
        }
      dire({ type: 'apport', quoi })
    }
  }
  /** De chaque joueur : ses coups reçus, et depuis combien de pas il n'en reçoit plus. */
  const soignes: { coups: number; tranquille: number }[] = []
  function soigner() {
    const soigneuse = s.survivants.find((v) => v.role === 'soigneuse' && v.etape === 'la')
    for (const { rang, joueur, coupsRecus } of equipe.debouts()) {
      const lui = (soignes[rang] ??= { coups: 0, tranquille: 0 })
      if (coupsRecus !== lui.coups) Object.assign(lui, { coups: coupsRecus, tranquille: 0 })
      else lui.tranquille++
      if (soigneuse && lui.tranquille > enPas(SOIN.repos) && plan(soigneuse, joueur) < SOIN.pres && Math.abs(soigneuse.pieds - joueur.pieds) < 1.5) equipe.pour(rang, () => void (etat.vie > 0 && (etat.vie = Math.min(etat.vieMax, etat.vie + SOIN.vitesse * PAS))))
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
        const auxPortes = s.portes.some((p) => p.etape === 'barree' && distanceAuVolume(e, p.volume) < GARDE.auxPortes)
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

  // --- Les portes ---
  const porteDe = (nom: string) => s.portes.find((p) => p.nom === nom)!
  /** Celles du mur qui tient, à fermer dès que plus personne n'est dedans ; celles de derrière restent ouvertes, pour qui se replie. */
  const aFermer = new Set<EtatPorte>()
  let sursis = 0
  const fermerLeMur = () => { for (const p of s.portes) if (p.ligne === s.ligne && p.etape === 'ouverte') aFermer.add(p) }
  /** Personne dedans : elle ne se referme pas sur un corps. */
  const degagee = (p: EtatPorte) => tousALEcart((j) => distanceAuVolume(j, p.volume) > 0.4) && etat.equipiers.every((e) => !e.present || e.chute?.etape !== 'aTerre' || distanceAuVolume(e.joueur, p.volume) > 0.4) && etat.ennemis.every((e) => distanceAuVolume(e, p.volume) > TYPES[e.type].rayon)
  function mettre(p: EtatPorte, barree: boolean) {
    p.etape = barree ? 'barree' : 'ouverte'
    p.geste = 0
    aFermer.delete(p)
    jeu.porte(p.nom, barree ? p.solidite : 0)
    dire({ type: 'porte', etape: p.etape, nom: p.nom, point: p.volume.centre })
  }
  /** Celles que les coups ont fait céder : leur mur est perdu, et ce qu'il gardait. */
  function veillerAuxPortes() {
    if (sursis > 0 && --sursis === 0 && etat.moment === 'vague') fermerLeMur()
    for (const p of aFermer) if (degagee(p)) mettre(p, true)
    for (const p of s.portes) {
      if (p.etape !== 'barree') continue
      p.solidite = etat.emplacements.find((e) => e.nom === p.nom)!.solidite
      if (p.solidite > 0) continue
      p.etape = 'cedee'
      dire({ type: 'porte', etape: 'cedee', nom: p.nom, point: p.volume.centre })
      if (p.ligne < s.ligne) continue
      s.ligne = p.ligne + 1
      aFermer.clear()
      // Le mur est passé : ses autres portes s'ouvrent, sinon une goule s'acharne sur l'une quand l'autre bée.
      for (const q of s.portes) if (q.ligne === p.ligne && q.etape === 'barree') mettre(q, false)
      sursis = enPas(PORTE.repli)
      if (s.ligne < 3) parler(s.ligne === 1 ? 'repli' : 'repliSalle')
      for (const g of s.gardes) if (g.etape !== 'tombe') {
        g.etape = 'va'
        envoyer(g, posteDe(g))
      }
      for (const v of s.survivants) if (v.role === 'marchande' && s.ligne === 2 && (v.etape === 'la' || v.etape === 'va')) mener(v, 'chez lui')
    }
  }

  // --- Le bateau : un aller-retour par assaut, un groupe à la fois ---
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
  /** On l'attend de nouveau : s'il est encore là, il finit d'abord son voyage. */
  let rappele = false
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
    rappele = false
    Object.assign(s.bateau, { etape: 'arrive', ...surSaRoute(aller, 0) })
    dire({ type: 'bateau', etape: 'cloche', escale })
  }
  const groupesLa = () => lieu.groupes.map((_, i) => i).filter((i) => s.survivants.some((v) => v.groupe === i && (v.etape === 'la' || v.etape === 'va') && v.ou !== 'bateau'))
  function naviguer() {
    const b = s.bateau
    if (b.etape === 'absent') {
      if (rappele) appeler()
      return
    }
    if (b.etape === 'amarre') {
      if (etat.victoire) s.depart = carre
      // Il attend qu'on lui dise qui il prend, puis ceux qui montent encore.
      if (etat.victoire || (s.choix && !rappele) || --attarde > 0 || s.survivants.some((v) => v.ou === 'bateau' && v.etape === 'va')) return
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
  /** Ce que coûterait son départ : rien pour ceux qui n'apportent plus rien. */
  const utile = (rang: number) => (lieu.groupes[rang]!.apport && !perduAvec(lieu.groupes[rang]!.gens[0]!.z) ? 1 : 0)
  /** Ce groupe embarque ; les autres retournent à leur vie. */
  function faireMonter(rang: number) {
    s.choix = false
    for (const v of s.survivants) {
      if (v.etape !== 'la' && v.etape !== 'va') continue
      if (v.groupe === rang) {
        mener(v, 'bateau')
        dire({ type: 'survivant', etape: 'part', qui: v.nom, point: ici(v, 1.4) })
      } else if (etat.moment === 'intermede') mener(v, 'chez lui')
    }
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
  let [aVenir, prochain, nes] = [0, 0, 0]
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
    if (!aVenir || --prochain > 0 || etat.ennemis.length + PALANQUIN.porteurs.length + PALANQUIN.suite > etat.plafond) return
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
    prochain = enPas(PALANQUIN.toutLes)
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
        vus.set(e.id, { nom: 'issue', x: lieu.sortie.x, z: lieu.sortie.z, pieds: lieu.sortie.y, droit: true })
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

  /** Ce que la touche ferait ici, pour ce joueur. */
  function regarder({ rang: qui, joueur: { x, z, pieds } }: Place): EtatSanctuaire['devant'] {
    if (!hallebardes[qui] && plan(lieu.hallebarde, { x, z }) < 2.2 && Math.abs(pieds - lieu.hallebarde.pieds) < 1.5) return { sorte: 'hallebarde' }
    if (s.choix) {
      const [proche] = groupesLa()
        .map((rang) => ({ rang, loin: Math.min(...s.survivants.filter((v) => v.groupe === rang && v.ou === 'quai' && v.etape === 'la' && Math.abs(v.pieds - pieds) < 1.5).map((v) => plan(v, { x, z }))) }))
        .filter(({ loin }) => loin < SURVIVANT.pres)
        .sort((a, b) => a.loin - b.loin)
      if (proche) return { sorte: 'groupe', rang: proche.rang }
    }
    const porte = s.portes.find((p) => p.etape !== 'cedee' && (p.ligne >= s.ligne || p.etape === 'barree') && distanceAuVolume({ x, z }, p.volume) < PORTE.pres && Math.abs(p.volume.centre[1] - p.volume.taille[1] / 2 - pieds) < 1.5)
    return porte ? { sorte: 'porte', nom: porte.nom } : null
  }

  /** De chaque joueur : la touche déjà enfoncée au pas d'avant. */
  const appuyait: boolean[] = []
  return {
    etat: s,
    /** Le carré où l'on achète, la marchande à son étal. */
    carre: () => (s.survivants.some((v) => v.role === 'marchande' && (v.etape === 'la' || v.etape === 'va')) ? lieu.etals[s.ligne > 1 ? 1 : 0] : null),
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
    /** La cloche a sonné : on se met à l'abri, les portes se ferment. */
    assaut() {
      const { palanquins: combien = 0, dragon: vient } = difficulte.vagues[etat.vague - 1] ?? {}
      ;[aVenir, prochain, guide, s.accueil] = [Math.round(combien * equipe.renfort()), enPas(8), null, false]
      fermerLeMur()
      // Le joueur n'a rien dit : le bateau prend ceux qui n'apportent plus rien, puis les autres.
      const [groupe] = groupesLa().sort((a, b) => utile(a) - utile(b))
      if (s.choix && groupe !== undefined) faireMonter(groupe)
      for (const v of s.survivants) if ((v.etape === 'la' || v.etape === 'va') && v.ou !== 'bateau' && v.role !== 'marchande') mener(v, 'salle')
      if (vient) {
        dragon = { trace: [], reculs: new Map(), attend: enPas(DRAGON.entre), proie: 'salle', tour: 0, pare: -Infinity }
        parler('dernier')
      }
    },
    /** Le calme : ce qu'on tient encore rapporte, les portes se rouvrent, le bateau vient. */
    accalmie() {
      aFermer.clear()
      apporter()
      for (const p of s.portes) if (p.etape === 'barree') mettre(p, false)
      // Les palanquins d'avant l'assaut qui finit ont été débités : la route reste libre.
      const vieux = palanquins.filter((p) => !p.agent && p.vague < etat.vague && tousALEcart((j) => plan(p.vu, j) > 12))
      for (const p of vieux) {
        palanquins.splice(palanquins.indexOf(p), 1)
        s.palanquins.splice(s.palanquins.indexOf(p.vu), 1)
      }
      if (vieux.length) jeu.barrer()
      // Celui qu'on traînait encore compte : il va être lâché.
      const restent = groupesLa().length > 0 || s.survivants.some((v) => v.groupe !== null && v.etape === 'traine')
      for (const v of s.survivants) if ((v.etape === 'la' || v.etape === 'va') && v.ou !== 'bateau') mener(v, v.groupe === null ? 'chez lui' : 'quai')
      if (!restent) return
      s.choix = rappele = true
      parler('bateau')
    },
    partir() {
      parler('aube')
      rappele = true
    },
    /** Un pas, après les ennemis. `appuie` : ce joueur tient la touche, et rien d'autre ne la prend. */
    avancer(appuie: (rang: number) => boolean) {
      veillerAuxPortes()
      if (etat.moment === 'vague' && !etat.victoire) porterLesPalanquins()
      claquer()
      if (!etat.victoire) menerLeDragon()
      accueillir()
      vivreLesSurvivants()
      soigner()
      garder()
      naviguer()
      devants.length = 0
      const tenues = new Set<EtatPorte>()
      for (const place of equipe.debouts()) {
        const { rang } = place
        const devant = (devants[rang] = regarder(place))
        const appui = appuie(rang)
        const neuf = appui && !appuyait[rang]
        appuyait[rang] = appui
        if (devant?.sorte === 'hallebarde' && neuf) {
          hallebardes[rang] = true
          equipe.pour(rang, () => dire({ type: 'hallebarde' }))
        } else if (devant?.sorte === 'groupe' && neuf) faireMonter(devant.rang)
        else if (devant?.sorte === 'porte' && appui) tenues.add(porteDe(devant.nom))
      }
      for (const porte of s.portes) {
        if (!tenues.has(porte)) porte.geste = 0
        else if (porte.geste >= 0) {
          porte.geste += 1 / enPas(PORTE.geste)
          if (porte.geste >= 1 && (porte.etape === 'barree' || degagee(porte))) {
            mettre(porte, porte.etape !== 'barree')
            // Il faut relâcher : tenue, la touche ne la rouvre pas aussitôt.
            porte.geste = -1
          }
        }
      }
    },
  }
}
