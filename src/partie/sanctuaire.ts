// Le temple à garder (#123) : ceux qui s'y abritent, le bateau qui les emmène, les portes à barrer, d'où viennent les assauts, les palanquins, les pétards et le dragon de toile.
// La partie l'appelle à chaque pas ; rien ici ne s'affiche. Les lieux sont dans temple.ts, les assauts dans decors.ts.
import { distanceAuRayon, distanceAuVolume, type Decor, type Surface, type Volume } from './decor.ts'
import type { Difficulte } from './difficulte.ts'
import type { Equipe, Place } from './equipe.ts'
import { TYPES, type Cible, type Ennemis, type TypeEnnemi } from './ennemis.ts'
import type { Escale } from './lagune.ts'
import type { Agent, Navigation, Point } from './navigation.ts'
import type { Etat } from './partie.ts'
import { PAS, enPas } from './pas.ts'
import type { Physique, Triplet } from './physique.ts'
import { SAUVE } from './score.ts'
import { MESURES } from './zones.ts'

type Ici = { x: number; z: number }
export type NomDeCote = 'sud' | 'est' | 'ouest' | 'nord'
export type Role = 'sonneur' | 'soigneuse' | 'charpentier' | 'veilleur'
export interface Cote {
  /** Comment on le dit au joueur. */
  ou: string
  porte: string
  /** Où tintent les clochettes qui annoncent ce côté. */
  clochettes: Triplet
  /** Les sols d'où ils viennent. */
  zones: Surface[]
  /** Où ils traînent celui qu'ils ont pris : là, il est perdu. */
  sortie: Point
}
export interface Sanctuaire {
  salle: Surface
  coeur: Point
  cotes: Record<NomDeCote, Cote>
  /** Les portes à claire-voie, qui sont aussi des emplacements du décor. */
  portes: Record<string, Volume>
  berges: Point[]
  escale: Escale
  hallebarde: Ici & { pieds: number; haut: number }
  cloche: Ici
  survivants: (Ici & { nom: string; role?: Role })[]
}

// Tout ce qui suit est valeur de sensation.
/** L'argent emporté du niveau d'avant, au plus : il paierait sinon trop de tourelles d'entrée. */
export const BOURSE = 1500
/** Le calme, en secondes. `depart` : ce qu'il faut à quelqu'un pour rejoindre le bateau. `seuls` : à ce compte, ceux sans rôle partent sans qu'on les désigne. */
export const CALME = { duree: 60, depart: 15, seuls: 24 }
/** Combien partent à chaque calme, et après quel assaut le bateau commence à en prendre : avant, il fait la navette pour ceux de la rive. */
export const BATEAU = { allure: 11, places: 2, des: 3, taille: [9.4, 2.2, 3.4] as Triplet }
/** Les survivants : leur allure, celle de qui les traîne (m/s), combien au plus sont traînés à la fois, d'où on les désigne. */
export const SURVIVANT = { allure: 4.6, traine: 2.2, ensemble: 3, pres: 2.4 }
/** Ce que font ceux qui ont un rôle : soigner (points par seconde, d'où, après combien de temps sans coup), et tirer. */
const ROLES = { soin: 3, pres: 4, repos: 4, tir: { delai: 2.2, portee: 22, degats: 20 } }
/** Une porte se barre ou se rouvre en tenant la touche ces secondes, d'aussi près. */
export const PORTE = { geste: 1.2, pres: 2.6 }
/** Ce qu'ils visent en arrivant : la part de chaque type qui va à la salle ; blessé, ou le joueur sous la main, c'est à lui qu'ils en veulent. */
const VERS_LA_SALLE: Record<TypeEnnemi, number> = { goule: 0.7, sprinteuse: 0.7, echafaudeur: 0.8, aquatique: 0.8, brute: 0.5, porteur: 0.8, pecheur: 0, chien: 0, boss: 0, dragon: 0 }
const SOUS_LA_MAIN = 3
/** Ceux qui peuvent traîner quelqu'un. */
const TRAINEURS: readonly TypeEnnemi[] = ['goule', 'sprinteuse', 'echafaudeur', 'aquatique', 'brute', 'porteur', 'dragon']
/** Une salve vient d'un seul côté : combien ils sont, et les secondes entre ses clochettes et le premier. */
const SALVE = { taille: 9, annonce: 2.5, patience: 4 }
/** Les pétards : la mèche et la salve (s), d'où elles attirent (m). */
export const PETARDS = { meche: 2, claque: 7, rayon: 15 }
/** Le palanquin : son allure, ses quatre porteurs (à droite, devant), ceux qui le suivent à l'abri, ce qui arrête les balles, et combien de porteurs morts le font tomber. */
export const PALANQUIN = {
  allure: 2.4,
  porteurs: [[-1.15, 0.75], [1.15, 0.75], [-1.15, -0.75], [1.15, -0.75]] as [number, number][],
  suite: 3,
  /** Il se pose à cette distance du cœur (m), devant la salle : dedans, il couvrirait ceux qui s'y abritent. */
  seuil: 14.5,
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
  pieds: number
  cap: number
  marche: boolean
  etape: 'abri' | 'traine' | 'revient' | 'part' | 'sauve' | 'perdu'
  /** L'ennemi qui le traîne. */
  par: number | null
}
export interface EtatPorte {
  nom: string
  cote: NomDeCote
  volume: Volume
  etape: 'ouverte' | 'barree' | 'cedee'
  geste: number
}
export interface EtatPalanquin extends Ici {
  id: number
  pieds: number
  cap: number
  etape: 'porte' | 'tombe'
}
export interface EtatSanctuaire {
  survivants: EtatSurvivant[]
  /** Combien peuvent encore monter ; 0 : le bateau n'est pas là, ou plein. */
  places: number
  bateau: Ici & { etape: 'absent' | 'arrive' | 'amarre' | 'part'; cap: number }
  portes: EtatPorte[]
  /** Ce que la touche ferait ici : partir pour ce survivant (son rang), cette porte, ou prendre la hallebarde. */
  readonly devant: { sorte: 'survivant'; rang: number } | { sorte: 'porte'; nom: string } | { sorte: 'hallebarde' } | null
  readonly hallebarde: boolean
  /** Les côtés d'où vient l'assaut en cours. */
  cotes: readonly NomDeCote[]
  palanquins: EtatPalanquin[]
  petards: (Ici & { id: number; pieds: number; etape: 'meche' | 'claque'; reste: number })[]
  /** `corps` : ceux qui portent encore, de la tête à la queue ; `gueule` : le rang de celui qu'il emporte ; `vie` : de 1 à 0. */
  dragon: { tete: number; corps: number[]; gueule: number | null; vie: number; mort: boolean } | null
  /** Tous ceux qui restaient sont morts : la partie est perdue. */
  perdu: boolean
  depart: Surface | null
}
export type Replique = 'arrivee' | 'reste' | 'bateau' | 'pris' | 'dernier' | 'dragon' | 'aube'
export type EvenementSanctuaire =
  | { type: 'clochettes'; cote: NomDeCote; point: Triplet }
  | { type: 'survivant'; etape: 'pris' | 'libre' | 'perdu' | 'part' | 'sauve'; qui: string; point: Triplet }
  | { type: 'porte'; etape: 'barree' | 'ouverte' | 'cedee'; nom: string; point: Triplet }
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
  /** Dresse cette porte, ou la rouvre. */
  porte(nom: string, barree: boolean): void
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
const COTES: readonly NomDeCote[] = ['sud', 'est', 'ouest', 'nord']
/** Le côté d'où vient toujours ce type, quand l'assaut s'y prête. */
const CHEZ_SOI: Partial<Record<TypeEnnemi, NomDeCote>> = { aquatique: 'ouest', echafaudeur: 'nord', sprinteuse: 'est', chien: 'est' }

export function creerSanctuaire(jeu: Jeu) {
  const { etat, equipe, decor, difficulte, navigation, physique, ennemis, hasard } = jeu
  const lieu = decor.sanctuaire
  const dire = (e: EvenementSanctuaire | { type: 'bateau'; etape: 'cloche' | 'amarre' | 'part'; escale: string }) => void etat.evenements.push(e)
  const places = Object.fromEntries(COTES.map((cote) => [cote, navigation.places.filter((p) => lieu.cotes[cote].zones.some((z) => p.x >= z.x[0] && p.x <= z.x[1] && p.z >= z.z[0] && p.z <= z.z[1] && Math.abs(p.y - z.niveau) < 0.6))])) as unknown as Record<NomDeCote, Point[]>

  /** Ce que la touche ferait, pour chaque joueur. */
  const devants: EtatSanctuaire['devant'][] = []
  /** Ceux qui ont pris la hallebarde : chacun la sienne, comme les armes. */
  const hallebardes: boolean[] = []
  const s: EtatSanctuaire = {
    survivants: lieu.survivants.map(({ nom, role, x, z }) => ({ nom, ...(role && { role }), x, z, pieds: lieu.salle.niveau, cap: Math.atan2(lieu.coeur.x - x, lieu.coeur.z - z), marche: false, etape: 'abri', par: null })),
    places: 0,
    bateau: { etape: 'absent', x: 0, z: 0, cap: 0 },
    portes: Object.entries(lieu.portes).map(([nom, volume]) => ({ nom, volume, cote: COTES.find((c) => lieu.cotes[c].porte === nom)!, etape: 'ouverte', geste: 0 })),
    get devant() { return devants[equipe.rang()] ?? null },
    get hallebarde() { return hallebardes[equipe.rang()] ?? false },
    cotes: [],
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
  const presents = () => s.survivants.filter((v) => ['abri', 'traine', 'revient', 'part'].includes(v.etape))
  const derniere = () => etat.vague === difficulte.derniere

  // --- Les survivants : ils restent, sont traînés, reviennent, ou descendent au bateau ---
  const routes = new Map<EtatSurvivant, Point[]>()
  const versLeBateau = { x: lieu.escale.carre.x[1] - 0.6, y: lieu.escale.carre.niveau, z: lieu.escale.carre.z[1] - 0.6 }
  function envoyer(v: EtatSurvivant, vers: Point) {
    // shortcut: au calme, une porte est rouverte à qui part ; barrée pendant un assaut, qui revient la traverse, on ne l'enferme pas dehors.
    routes.set(v, navigation.trajet({ x: v.x, y: v.pieds, z: v.z }, vers)?.slice(1) ?? [vers])
  }
  /** Le sonneur ne se laisse prendre qu'au dernier assaut, ou resté seul. */
  const prenable = (v: EtatSurvivant) => (v.etape === 'abri' || v.etape === 'revient') && (v.role !== 'sonneur' || derniere() || presents().length === 1)
  function designer(v: EtatSurvivant) {
    v.etape = 'part'
    s.places--
    envoyer(v, versLeBateau)
    dire({ type: 'survivant', etape: 'part', qui: v.nom, point: ici(v, 1.4) })
  }
  function lacher(v: EtatSurvivant) {
    v.etape = 'revient'
    v.par = null
    const place = lieu.survivants[s.survivants.indexOf(v)]!
    envoyer(v, { x: place.x, y: lieu.salle.niveau, z: place.z })
    dire({ type: 'survivant', etape: 'libre', qui: v.nom, point: ici(v, 1.4) })
  }
  function vivreLesSurvivants() {
    for (const [rang, v] of s.survivants.entries()) {
      const avant = { x: v.x, z: v.z }
      if (v.etape === 'traine') {
        const e = vivant(v.par!)
        if (!e) lacher(v)
        else {
          const [dx, dz] = [e.x - v.x, e.z - v.z]
          const d = Math.hypot(dx, dz) || 1
          if (d > 0.9) Object.assign(v, { x: e.x - (dx / d) * 0.9, z: e.z - (dz / d) * 0.9 })
          v.pieds += (e.pieds - v.pieds) * Math.min(1, 8 * PAS)
          v.cap = Math.atan2(dx, dz)
          const but = issues.get(v.par!)!
          if (plan(e, but) < 2 && Math.abs(e.pieds - but.y) < 1.5) {
            v.etape = 'perdu'
            dire({ type: 'survivant', etape: 'perdu', qui: v.nom, point: ici(v, 1.4) })
            if (s.dragon?.gueule === rang) s.dragon.gueule = null
            else ennemis.mener(e.id, null)
            issues.delete(e.id)
            v.par = null
          }
        }
      } else if (v.etape === 'revient' || v.etape === 'part') {
        const route = routes.get(v)!
        for (let reste = SURVIVANT.allure * PAS; reste > 0 && route.length; ) {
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
        if (!route.length) {
          if (v.etape === 'part') {
            v.etape = 'sauve'
            etat.score += SAUVE
            dire({ type: 'survivant', etape: 'sauve', qui: v.nom, point: ici(v, 1.4) })
          } else Object.assign(v, { etape: 'abri', cap: Math.atan2(lieu.coeur.x - v.x, lieu.coeur.z - v.z) })
        }
      }
      v.marche = plan(v, avant) > 0.3 * PAS
      if (v.marche && v.etape !== 'traine') v.cap = versCap(v.cap, Math.atan2(v.x - avant.x, v.z - avant.z), 9 * PAS)
    }
    if (etat.vague > 0 && !presents().length && !etat.victoire) s.perdu = true
  }

  /** La tête du dragon, tant qu'on le porte : ni une tourelle ni le veilleur n'y gâchent leurs balles. */
  const invulnerable = (id: number) => id === s.dragon?.tete && s.dragon.corps.length > 0
  // --- Ceux qui ont un rôle ---
  let tirer = 0
  /** De chaque joueur : ses coups reçus, et depuis combien de pas il n'en reçoit plus. */
  const soignes: { coups: number; tranquille: number }[] = []
  function servir() {
    const du = (role: Role) => s.survivants.find((v) => v.role === role && v.etape === 'abri')
    const soigneuse = du('soigneuse')
    for (const { rang, joueur, coupsRecus } of equipe.debouts()) {
      const lui = (soignes[rang] ??= { coups: 0, tranquille: 0 })
      if (coupsRecus !== lui.coups) Object.assign(lui, { coups: coupsRecus, tranquille: 0 })
      else lui.tranquille++
      if (soigneuse && lui.tranquille > enPas(ROLES.repos) && plan(soigneuse, joueur) < ROLES.pres && Math.abs(soigneuse.pieds - joueur.pieds) < 1.5) equipe.pour(rang, () => void (etat.vie > 0 && (etat.vie = Math.min(etat.vieMax, etat.vie + ROLES.soin * PAS))))
    }
    const veilleur = du('veilleur')
    if (!veilleur || --tirer > 0) return
    tirer = enPas(0.3)
    const de = ici(veilleur, 1.4)
    for (const e of etat.ennemis.filter((x) => !invulnerable(x.id)).sort((a, b) => plan(a, veilleur) - plan(b, veilleur))) {
      const v: Triplet = [e.x - de[0], e.pieds + MESURES[e.type].bassin + 0.15 - de[1], e.z - de[2]]
      const l = Math.hypot(...v)
      if (l > ROLES.tir.portee) break
      const direction: Triplet = [v[0] / l, v[1] / l, v[2] / l]
      if (physique.lancerRayon(de, direction, l) !== null || croiser(de, direction, l)) continue
      tirer = enPas(ROLES.tir.delai)
      veilleur.cap = Math.atan2(v[0], v[2])
      const touche = ennemis.tirer(de, direction, l + 1, ROLES.tir.degats)
      etat.evenements.push({ type: 'tirAllie', auteur: 'veilleur', de, vers: [e.x, de[1] + v[1], e.z] })
      if (touche) jeu.atteindre(touche, de, direction)
      return
    }
  }

  // --- Les portes ---
  const porteDe = (nom: string) => s.portes.find((p) => p.nom === nom)!
  function mettre(p: EtatPorte, barree: boolean) {
    p.etape = barree ? 'barree' : 'ouverte'
    p.geste = 0
    jeu.porte(p.nom, barree)
    dire({ type: 'porte', etape: p.etape, nom: p.nom, point: p.volume.centre })
  }
  /** Celles que les coups ont fait céder. */
  function veillerAuxPortes() {
    for (const p of s.portes)
      if (p.etape === 'barree' && etat.emplacements.find((e) => e.nom === p.nom)!.solidite <= 0) {
        p.etape = 'cedee'
        dire({ type: 'porte', etape: 'cedee', nom: p.nom, point: p.volume.centre })
      }
  }

  // --- Le bateau ---
  const { bateau: quai, nom: escale, carre } = lieu.escale
  const coque = physique.ajouter({ centre: [quai.x, BATEAU.taille[1] / 2 - 1, quai.z], taille: BATEAU.taille, lacet: quai.cap - Math.PI / 2 }, true)
  const tracer = (route: [number, number][]) => {
    const longueurs = route.slice(1).map(([x, z], i) => Math.hypot(x - route[i]![0], z - route[i]![1]))
    return { route, longueurs, total: longueurs.reduce((a, b) => a + b, 0) }
  }
  const [aller, retour] = [tracer(lieu.escale.route), tracer(lieu.escale.retour)]
  let abscisse = 0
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
    Object.assign(s.bateau, { etape: 'arrive', ...surSaRoute(aller, 0) })
    dire({ type: 'bateau', etape: 'cloche', escale })
  }
  function naviguer() {
    const b = s.bateau
    if (b.etape === 'absent') return
    if (b.etape === 'amarre') {
      // Il attend ceux qui descendent encore.
      if (etat.moment !== 'vague' || s.survivants.some((v) => v.etape === 'part')) return
      s.places = 0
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
    physique.barricade(coque, true)
    dire({ type: 'bateau', etape: 'amarre', escale })
    if (etat.victoire) s.depart = carre
    else if (etat.moment === 'intermede' && etat.vague >= BATEAU.des) {
      s.places = BATEAU.places
      parler('bateau')
    }
  }
  /** Personne n'a été désigné : ceux sans rôle descendent d'eux-mêmes. */
  function remplir() {
    if (!s.places || etat.moment !== 'intermede' || etat.victoire || etat.compteARebours > enPas(CALME.seuls)) return
    const suivant = s.survivants.find((v) => v.etape === 'abri' && !v.role)
    if (suivant) designer(suivant)
  }

  // --- D'où ils viennent ---
  let salve: { cote: NomDeCote; reste: number; delai: number; attend: number } | null = null
  let tour = 0
  function suivre() {
    const cote = s.cotes[tour++ % s.cotes.length]!
    salve = { cote, reste: SALVE.taille, delai: enPas(SALVE.annonce), attend: 0 }
    dire({ type: 'clochettes', cote, point: lieu.cotes[cote].clochettes })
  }
  function entrer({ type, vie }: { type: TypeEnnemi; vie: number }): boolean {
    if (!s.cotes.length) return false
    if (!salve || salve.reste <= 0) suivre()
    if (salve!.delai > 0) return false
    const chezSoi = CHEZ_SOI[type]
    // Rien ne l'y cache depuis un moment : il vient avec les autres.
    const cote = chezSoi && s.cotes.includes(chezSoi) && salve!.attend < enPas(SALVE.patience) / 2 ? chezSoi : salve!.cote
    if (type === 'aquatique' && cote === 'ouest') {
      const libres = lieu.berges.filter((b) => tousALEcart((j) => plan(b, j) > 7) && etat.ennemis.every((e) => plan(e, b) > 1))
      const berge = libres[Math.floor(hasard() * libres.length)]
      if (berge) {
        const id = ennemis.surgir(type, { x: berge.x, z: berge.z, pieds: berge.y }, vie, { x: berge.x - 1.3, z: berge.z })
        etat.evenements.push({ type: 'surgit', ennemi: id, point: [berge.x, berge.y, berge.z] })
        return compter()
      }
    }
    const la = ennemis.placeLibre(type, regards(), places[cote])
    if (la) {
      ennemis.ajouter(type, la, vie)
      return compter()
    }
    // Le joueur est de ce côté, rien ne les y cache : le suivant prend la relève.
    if (++salve!.attend > enPas(SALVE.patience)) salve = null
    return false
  }
  const compter = () => {
    salve!.reste--
    salve!.attend = 0
    return true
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
  }
  const palanquins: Palanquin[] = []
  let [aVenir, prochain, nes] = [0, 0, 0]
  const auRepere = ({ x, z, pieds, cap }: EtatPalanquin, droite: number, devant: number) => ({ x: x + Math.cos(cap) * droite + Math.sin(cap) * devant, z: z - Math.sin(cap) * droite + Math.cos(cap) * devant, pieds })
  const volumesDe = (p: EtatPalanquin): Volume[] => {
    const ecran = auRepere(p, 0, PALANQUIN.ecran.devant)
    return [{ centre: [ecran.x, p.pieds + 1.15, ecran.z], taille: PALANQUIN.ecran.taille, lacet: p.cap }, { centre: [p.x, p.pieds + 1.15, p.z], taille: PALANQUIN.caisse, lacet: p.cap }]
  }
  const couche = (p: EtatPalanquin): Volume => ({ centre: [p.x, p.pieds + 0.75, p.z], taille: [1.7, 1.5, 1.8], lacet: p.cap })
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
    const cote = s.cotes.includes('sud') ? 'sud' : s.cotes[0]!
    const ou = ennemis.placeLibre('brute', regards(), places[cote])
    if (!ou) return
    const vu: EtatPalanquin = { id: ++nes, x: ou.x, z: ou.z, pieds: ou.pieds, cap: Math.atan2(lieu.coeur.x - ou.x, lieu.coeur.z - ou.z), etape: 'porte' }
    const p: Palanquin = { vu, porteurs: [], suite: [], agent: navigation.ajouter(ou.x, ou.pieds, ou.z, 0.7, PALANQUIN.allure, 2.2, 'marche'), immobile: 0, rang: null, vague: etat.vague }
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
      p.agent.viser(lieu.coeur.x, lieu.coeur.y, lieu.coeur.z)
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
      if (morts >= PALANQUIN.tombe || plan(vu, lieu.coeur) < PALANQUIN.seuil || p.immobile > enPas(5)) poserLePalanquin(p)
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
    const ou = ennemis.placeLibre('dragon', regards(), places.sud)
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
        issues.delete(d.tete)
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
  /** Où celui qui traîne quelqu'un l'emmène. */
  const issues = new Map<number, Point>()
  function cibles(): Map<number, Cible> {
    const vus = new Map<number, Cible>()
    const parTourelle = new Set(etat.evenements.flatMap((e) => (e.type === 'touche' && e.cause === 'tourelle' ? [e.ennemi] : [])))
    const proies = s.survivants.filter(prenable)
    const debouts = equipe.debouts()
    const claquent = s.petards.filter((p) => p.etape === 'claque')
    const abris = new Map(palanquins.flatMap((p) => (p.agent ? p.suite.map((id, i) => [id, auRepere(p.vu, (i - (PALANQUIN.suite - 1) / 2) * 1, -2.4)] as const) : [])))
    for (const e of etat.ennemis) {
      if (!versLaSalle.has(e.id)) versLaSalle.set(e.id, hasard() < VERS_LA_SALLE[e.type])
      if (e.vie < (vies.get(e.id) ?? e.vie) && !parTourelle.has(e.id)) versLaSalle.set(e.id, false)
      vies.set(e.id, e.vie)
      const issue = issues.get(e.id)
      if (issue) {
        vus.set(e.id, { nom: 'issue', x: issue.x, z: issue.z, pieds: issue.y, droit: true })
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
  /** Un ennemi a porté son coup sur ce qu'il visait : un survivant, il l'empoigne. */
  function saisir(id: number, type: TypeEnnemi, sur: string) {
    const v = sur.startsWith('survivant:') ? s.survivants[Number(sur.slice(10))] : undefined
    if (!v || !prenable(v) || issues.has(id) || !TRAINEURS.includes(type) || s.survivants.filter((a) => a.etape === 'traine').length >= SURVIVANT.ensemble) return
    // Par le côté resté ouvert le plus proche.
    const ouverts = COTES.filter((c) => porteDe(lieu.cotes[c].porte).etape !== 'barree')
    const [cote] = (ouverts.length ? ouverts : [...COTES]).sort((a, b) => plan(lieu.cotes[a].sortie, v) - plan(lieu.cotes[b].sortie, v))
    Object.assign(v, { etape: 'traine', par: id })
    routes.delete(v)
    issues.set(id, lieu.cotes[cote!].sortie)
    if (type === 'dragon') {
      s.dragon!.gueule = s.survivants.indexOf(v)
      dire({ type: 'dragon', etape: 'avale', point: ici(v, 1.4) })
    } else ennemis.mener(id, SURVIVANT.traine)
    dire({ type: 'survivant', etape: 'pris', qui: v.nom, point: ici(v, 1.4) })
    if (v.role === 'sonneur') parler('pris')
  }

  /** Ce que la touche ferait ici, pour ce joueur. */
  function regarder({ rang: qui, joueur: { x, z, pieds }, lacet }: Place): EtatSanctuaire['devant'] {
    if (!hallebardes[qui] && plan(lieu.hallebarde, { x, z }) < 2.2 && Math.abs(pieds - lieu.hallebarde.pieds) < 1.5) return { sorte: 'hallebarde' }
    if (s.places > 0 && etat.moment === 'intermede' && etat.compteARebours > enPas(CALME.depart)) {
      const [proche] = s.survivants
        .map((v, rang) => ({ v, rang, loin: plan(v, { x, z }) }))
        .filter(({ v, loin }) => v.etape === 'abri' && v.role !== 'sonneur' && loin < SURVIVANT.pres && Math.abs(v.pieds - pieds) < 1.5 && (loin < 0.7 || (-Math.sin(lacet) * (v.x - x) - Math.cos(lacet) * (v.z - z)) / loin > 0.6))
        .sort((a, b) => a.loin - b.loin)
      if (proche) return { sorte: 'survivant', rang: proche.rang }
    }
    const porte = s.portes.find((p) => p.etape !== 'cedee' && distanceAuVolume({ x, z }, p.volume) < PORTE.pres && Math.abs(p.volume.centre[1] - p.volume.taille[1] / 2 - pieds) < 1.5 && (p.etape === 'barree' || etat.moment === 'intermede'))
    return porte ? { sorte: 'porte', nom: porte.nom } : null
  }

  /** De chaque joueur : la touche déjà enfoncée au pas d'avant. */
  const appuyait: boolean[] = []
  return {
    etat: s,
    /** Le carré où l'on achète, le bateau à quai. */
    carre: () => (s.bateau.etape === 'amarre' ? carre : null),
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
    assaut() {
      const { cotes = COTES, palanquins: combien = 0, dragon: vient } = difficulte.vagues[etat.vague - 1] ?? {}
      s.cotes = cotes
      s.places = 0
      ;[salve, aVenir, prochain] = [null, combien, enPas(8)]
      // Le charpentier barre une porte de plus, d'abord de ceux d'où l'on vient.
      if (s.survivants.some((v) => v.role === 'charpentier' && v.etape === 'abri')) {
        const porte = [...cotes, ...COTES].map((c) => porteDe(lieu.cotes[c].porte)).find((p) => p.etape === 'ouverte' && tousALEcart((j) => distanceAuVolume(j, p.volume) > 1))
        if (porte) mettre(porte, true)
      }
      if (vient) {
        dragon = { trace: [], reculs: new Map(), attend: enPas(DRAGON.entre), proie: 'joueur', tour: 0, pare: -Infinity }
        parler('dernier')
      }
    },
    /** Le calme : les portes encore bonnes se rouvrent, le bateau vient. */
    accalmie() {
      s.cotes = []
      for (const p of s.portes) if (p.etape === 'barree') mettre(p, false)
      // Les palanquins d'avant l'assaut qui finit ont été débités : l'escalier reste libre.
      const vieux = palanquins.filter((p) => !p.agent && p.vague < etat.vague && tousALEcart((j) => plan(p.vu, j) > 12))
      for (const p of vieux) {
        palanquins.splice(palanquins.indexOf(p), 1)
        s.palanquins.splice(s.palanquins.indexOf(p.vu), 1)
      }
      if (vieux.length) jeu.barrer()
      if (etat.vague === 1) parler('reste')
      appeler()
    },
    partir() {
      parler('aube')
      appeler()
    },
    /** Un pas, après les ennemis. `appuie` : ce joueur tient la touche, et rien d'autre ne la prend. */
    avancer(appuie: (rang: number) => boolean) {
      if (salve && salve.delai > 0) salve.delai--
      if (etat.pas === enPas(3)) parler('arrivee')
      veillerAuxPortes()
      if (etat.moment === 'vague' && !etat.victoire) porterLesPalanquins()
      claquer()
      if (!etat.victoire) menerLeDragon()
      vivreLesSurvivants()
      servir()
      naviguer()
      remplir()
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
        } else if (devant?.sorte === 'survivant' && neuf) designer(s.survivants[devant.rang]!)
        else if (devant?.sorte === 'porte' && appui) tenues.add(porteDe(devant.nom))
      }
      for (const porte of s.portes) {
        if (!tenues.has(porte)) porte.geste = 0
        else if (porte.geste >= 0) {
          porte.geste += 1 / enPas(PORTE.geste)
          // Personne dedans : elle ne se referme pas sur un corps.
          if (porte.geste >= 1 && (porte.etape === 'barree' || (tousALEcart((j) => distanceAuVolume(j, porte.volume) > 0.4) && etat.ennemis.every((e) => distanceAuVolume(e, porte.volume) > TYPES[e.type].rayon)))) {
            mettre(porte, porte.etape !== 'barree')
            // Il faut relâcher : tenue, la touche ne la rouvre pas aussitôt.
            porte.geste = -1
          }
        }
      }
    },
  }
}
