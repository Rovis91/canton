// Le village de pêcheurs flottant, le niveau 2 (#121) : cinq lieux autour d'un bassin ouvert, posés à la main, en mètres. Repère de decor.ts ; le dessus des pontons est à 0.
// Chaque bloc porte son `habit`, ce que Blender en fait (outils/blender/decor/village.py) : la carte ne s'écrit qu'ici, et `npm run village` la lui donne.
import { GRILLE, type Decor, type Endroit, type Lieu, type Nature, type Pave, type Surface, type TypePave, type Volume } from './decor.ts'
import type { Escale, Lagune, Ponton } from './lagune.ts'

/** L'étage du restaurant, le pont de la jonque, l'échafaudage du chantier, le tablier du pont en arc. */
const [ETAGE, PONT_JONQUE, ECHAFAUDAGE, ARCHE] = [4, 1.6, 2.6, 4.2]
const EPAIS = 0.35
/** Le niveau de l'eau, et le fond où l'on patauge : la tête en sort. */
export const [EAU, FOND] = [-0.55, -1.75]
const [MUR, HAUT] = [0.24, 3.2]

type Bornes = [number, number]
interface Bloc extends Pave {
  habit: string
}
const blocs: Bloc[] = []
const endroits: Endroit[] = []
const pontons: Ponton[] = []

const bloc = (habit: string, type: TypePave, x: Bornes, y: Bornes, z: Bornes, plus: Partial<Pave> = {}) =>
  void blocs.push({ habit, type, centre: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2], taille: [x[1] - x[0], y[1] - y[0], z[1] - z[0]], ...plus })
/** Un sol, en dalles de 4 m au plus (physique.ts). */
function plancher(habit: string, x: Bornes, z: Bornes, niveau = 0, epais = EPAIS, type: TypePave = niveau ? 'dalle' : 'sol') {
  const [nx, nz] = [Math.ceil((x[1] - x[0]) / GRILLE - 1e-9), Math.ceil((z[1] - z[0]) / GRILLE - 1e-9)]
  const [dx, dz] = [(x[1] - x[0]) / nx, (z[1] - z[0]) / nz]
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) bloc(habit, type, [x[0] + i * dx, x[0] + (i + 1) * dx], [niveau - epais, niveau], [z[0] + k * dz, z[0] + (k + 1) * dz])
}
const lieuDe = (x: Bornes, z: Bornes, niveau: number, lieu: Lieu, nature: Nature, zone: string) => void endroits.push({ x, z, niveau, lieu, nature, zone })
/** Un ponton : son sol, son endroit, et ce qu'il porte de constructions. */
function ponton(nom: string, lieu: Lieu, x: Bornes, z: Bornes, charge: number, nature: Nature = 'pont') {
  plancher('ponton', x, z)
  lieuDe(x, z, 0, lieu, nature, nom)
  pontons.push({ nom, x, z, niveau: 0, charge })
}
/** Un mur droit, percé de portes : `portes` donne leurs bords le long du mur ; au-dessus de 2,5 m, un linteau. */
function mur(habit: string, axe: 'x' | 'z', place: number, de: number, a: number, bas: number, haut: number, portes: Bornes[] = []) {
  const poser = (u: Bornes, y: Bornes, sorte = habit) => u[1] - u[0] > 0.01 && (axe === 'x' ? bloc(sorte, 'mur', u, y, [place - MUR / 2, place + MUR / 2]) : bloc(sorte, 'mur', [place - MUR / 2, place + MUR / 2], y, u))
  let u = de
  for (const [p, q] of portes.toSorted((m, n) => m[0] - n[0])) {
    poser([u, p], [bas, bas + haut])
    if (haut > 2.6) poser([p, q], [bas + 2.5, bas + haut], 'linteau')
    u = q
  }
  poser([u, a], [bas, bas + haut])
}
const garde = (axe: 'x' | 'z', place: number, de: number, a: number, niveau = 0) =>
  axe === 'x' ? bloc('rambarde', 'garde-corps', [de, a], [niveau, niveau + 1], [place - 0.06, place + 0.06], { ajoure: true }) : bloc('rambarde', 'garde-corps', [place - 0.06, place + 0.06], [niveau, niveau + 1], [de, a], { ajoure: true })
/** Une rampe de planches, large de `travers`, qui monte de `bas` à `haut` entre `de` et `a` le long de l'axe. */
function rampe(habit: string, axe: 'x' | 'z', de: number, a: number, travers: Bornes, bas: number, haut: number) {
  const long = Math.abs(a - de)
  const angle = Math.atan2(haut - bas, long)
  const epais = 0.2
  const [cy, recul] = [(bas + haut) / 2 - (epais / 2) * Math.cos(angle), (epais / 2) * Math.sin(angle)]
  const [milieu, sens] = [(de + a) / 2, Math.sign(a - de)]
  const longueur = Math.hypot(long, haut - bas)
  const t = (travers[0] + travers[1]) / 2
  const large = travers[1] - travers[0]
  if (axe === 'x') blocs.push({ habit, type: 'rampe', centre: [milieu + sens * recul, cy, t], taille: [longueur, epais, large], pente: sens * angle })
  // `penteNord` positive : elle monte vers le nord, quand `a` est plus petit que `de`.
  else blocs.push({ habit, type: 'rampe', centre: [t, cy, milieu + sens * recul], taille: [large, epais, longueur], penteNord: -sens * angle })
}
/** Une maison de planches : quatre murs, ses portes, son toit. */
function maison(nom: string, lieu: Lieu, x: Bornes, z: Bornes, portes: { nord?: Bornes[]; sud?: Bornes[]; ouest?: Bornes[]; est?: Bornes[] }, bas = 0, haut = HAUT, toit = 'toit-tole') {
  mur('mur-planches', 'x', z[0] + MUR / 2, x[0], x[1], bas, haut, portes.nord)
  mur('mur-planches', 'x', z[1] - MUR / 2, x[0], x[1], bas, haut, portes.sud)
  mur('mur-planches', 'z', x[0] + MUR / 2, z[0] + MUR, z[1] - MUR, bas, haut, portes.ouest)
  mur('mur-planches', 'z', x[1] - MUR / 2, z[0] + MUR, z[1] - MUR, bas, haut, portes.est)
  bloc(toit, 'dalle', [x[0] - 0.35, x[1] + 0.35], [bas + haut, bas + haut + 0.25], [z[0] - 0.35, z[1] + 0.35])
  lieuDe(x, z, bas, lieu, 'couvert', nom)
}

const [ARRIVEE, RESTAURANT, JONQUE, MAISONS, FERME, CHANTIER]: Lieu[] = ['l’arrivée', 'le bateau-restaurant', 'la jonque échouée', 'les maisons flottantes', 'la ferme à poissons', 'le chantier de bateaux']

// --- Les pontons ---
ponton('arrivee', ARRIVEE!, [15, 43], [15, 27], 6, 'ciel ouvert')
ponton('arrivee-restaurant', ARRIVEE!, [43, 57], [18, 23], 2)
ponton('restaurant', RESTAURANT!, [57, 101], [12, 32], 8, 'terrasse')
ponton('restaurant-jonque', RESTAURANT!, [101, 124], [18, 23], 3)
ponton('jonque-ouest', JONQUE!, [124, 128], [17, 29], 2)
ponton('jonque', JONQUE!, [124, 157], [29, 37], 5, 'ciel ouvert')
ponton('pied-nord', JONQUE!, [137, 143], [37, 50], 2)
ponton('pied-sud', CHANTIER!, [137, 143], [82, 94], 2)
ponton('pont-chantier', CHANTIER!, [122, 137], [88, 94], 2)
ponton('chantier', CHANTIER!, [80, 122], [88, 110], 8, 'ciel ouvert')
ponton('ferme-chantier', CHANTIER!, [62, 80], [98, 103], 2)
ponton('arrivee-maisons', ARRIVEE!, [27, 32], [27, 46], 2)
ponton('maisons-ferme', MAISONS!, [27, 32], [71, 88], 2)
ponton('restaurant-sud', RESTAURANT!, [70, 75], [32, 98], 5)
ponton('maisons-travers', MAISONS!, [46, 70], [56, 61], 3)
// Les maisons flottantes : un seul radeau, percé d'une cour d'eau.
for (const [nom, x, z] of [['maisons-nord', [14, 46], [46, 55]], ['maisons-ouest', [14, 27], [55, 62]], ['maisons-est', [34, 46], [55, 62]], ['maisons-sud', [14, 46], [62, 71]]] as [string, Bornes, Bornes][]) ponton(nom, MAISONS!, x, z, 3, 'rue')
// La ferme : un quadrillage autour des bassins. Les deux travées du milieu sont celles que le crabe brise.
for (const [rang, z] of ([[88, 92], [97, 101], [106, 110]] as Bornes[]).entries())
  for (const [col, x] of ([[14, 33], [44, 48], [58, 62]] as Bornes[]).entries()) ponton(`ferme-${rang}-${col}`, FERME!, x, z, 2, 'ciel ouvert')
for (const [rang, z] of ([[88, 92], [106, 110]] as Bornes[]).entries()) for (const [col, x] of ([[33, 44], [48, 58]] as Bornes[]).entries()) ponton(`ferme-bord-${rang}-${col}`, FERME!, x, z, 2, 'ciel ouvert')
for (const [col, x] of ([[14, 18], [29, 33], [44, 48], [58, 62]] as Bornes[]).entries()) for (const [rang, z] of ([[92, 97], [101, 106]] as Bornes[]).entries()) ponton(`ferme-colonne-${col}-${rang}`, FERME!, x, z, 1, 'ciel ouvert')
ponton('ferme-cabane', FERME!, [18, 29], [101, 106], 1, 'ciel ouvert')
/** Les travées que le crabe brise : sans elles, tout se rejoint encore par les bords. */
const travee = (x: Bornes): Volume => ({ centre: [(x[0] + x[1]) / 2, -EPAIS / 2, 99], taille: [x[1] - x[0], EPAIS, 4] })
const TRAVEES = { traveeOuest: travee([33, 44]), traveeEst: travee([48, 58]) }
for (const [nom, { centre, taille }] of Object.entries(TRAVEES)) lieuDe([centre[0] - taille[0] / 2, centre[0] + taille[0] / 2], [97, 101], 0, FERME!, 'pont', nom)

// --- Le pont en arc : on monte, on traverse au-dessus de la route du bateau, on redescend ---
rampe('arche', 'z', 50, 62, [138, 142], 0, ARCHE)
plancher('arche', [138, 142], [62, 70], ARCHE)
rampe('arche', 'z', 82, 70, [138, 142], 0, ARCHE)
for (const x of [138.06, 141.94]) {
  garde('z', x, 62, 70, ARCHE)
  // Le long des rampes, un garde-corps couché dans la pente.
  for (const [de, a] of [[50, 62], [82, 70]] as Bornes[]) {
    const angle = Math.atan2(ARCHE, 12)
    blocs.push({ habit: 'rambarde-pente', type: 'garde-corps', centre: [x, ARCHE / 2 + 0.5, (de + a) / 2], taille: [0.12, 1, Math.hypot(12, ARCHE)], penteNord: a > de ? -angle : angle, ajoure: true })
  }
}
lieuDe([138, 142], [50, 82], 0, JONQUE!, 'pont', 'arche')
lieuDe([138, 142], [62, 70], ARCHE, JONQUE!, 'pont', 'arche')
for (const z of [50.6, 61.5, 70.5, 81.4]) for (const x of [138.3, 141.7]) bloc('pieu', 'pilier', [x - 0.2, x + 0.2], [-2.5, z > 55 && z < 77 ? ARCHE - 0.4 : -0.3], [z - 0.2, z + 0.2])

// --- L'arrivée : une palissade à l'ouest, un séchoir pour s'abriter ---
mur('palissade', 'z', 15.12, 15, 27, 0, 3.4, [[19, 23.4]])
maison('sechoir', ARRIVEE!, [33.5, 41], [15.4, 17.6 + 2.6], { sud: [[36, 38.4]], ouest: [[16.6, 18.8]] })

// --- Le bateau-restaurant : une salle traversante, deux escaliers, un salon et sa galerie ---
{
  const [x, z]: [Bornes, Bornes] = [[60, 98], [16, 29]]
  mur('mur-laque', 'x', z[0] + MUR / 2, ...x, 0, ETAGE - 0.3, [[77.5, 80.5]])
  mur('mur-laque', 'x', z[1] - MUR / 2, ...x, 0, ETAGE - 0.3, [[70.5, 73.5], [84, 87]])
  mur('mur-laque', 'z', x[0] + MUR / 2, z[0] + MUR, z[1] - MUR, 0, ETAGE - 0.3, [[19.5, 23]])
  mur('mur-laque', 'z', x[1] - MUR / 2, z[0] + MUR, z[1] - MUR, 0, ETAGE - 0.3, [[19.5, 23]])
  // Les deux escaliers longent les murs, en sens contraire ; leurs trémies.
  const [nord, sud]: [Bornes, Bornes] = [[16.3, 18.5], [26.5, 28.7]]
  rampe('escalier', 'x', 62, 70.4, nord, 0, ETAGE)
  rampe('escalier', 'x', 96, 87.6, sud, 0, ETAGE)
  for (const [px, pz] of [[[60, 62], [16, 18.6]], [[70.4, 98], [16, 18.6]], [[60, 98], [18.6, 26.4]], [[60, 87.6], [26.4, 29]], [[96, 98], [26.4, 29]]] as [Bornes, Bornes][]) plancher('plancher', px, pz, ETAGE, 0.3)
  garde('x', 18.66, 62, 70.4, ETAGE)
  garde('x', 26.34, 87.6, 96, ETAGE)
  garde('z', 62, 16, 18.6, ETAGE)
  garde('z', 96, 26.4, 29, ETAGE)
  // La galerie : son garde-corps, ouvert au milieu de chaque long côté pour sauter dehors.
  garde('x', 16.06, 60, 77, ETAGE)
  garde('x', 16.06, 81, 98, ETAGE)
  garde('x', 28.94, 60, 71, ETAGE)
  garde('x', 28.94, 74, 98, ETAGE)
  garde('z', 60.06, 16, 29, ETAGE)
  garde('z', 97.94, 16, 29, ETAGE)
  mur('mur-laque', 'x', 19.72, 72, 86, ETAGE, HAUT, [[77.5, 80.5]])
  mur('mur-laque', 'x', 25.48, 72, 86, ETAGE, HAUT, [[75, 78], [81, 84]])
  mur('mur-laque', 'z', 72.12, 19.84, 25.36, ETAGE, HAUT, [[21, 24]])
  mur('mur-laque', 'z', 85.88, 19.84, 25.36, ETAGE, HAUT, [[21, 24]])
  bloc('toit-tuiles', 'dalle', [70.6, 87.4], [ETAGE + HAUT, ETAGE + HAUT + 0.3], [18.2, 27])
  // La cuisine, au bout de la salle.
  mur('cloison', 'z', 89.4, 16.24, 23.6, 0, ETAGE - 0.3, [[19.2, 21.8]])
  for (const px of [68, 76, 84]) for (const pz of [21, 25]) bloc('poteau', 'pilier', [px - 0.18, px + 0.18], [0, ETAGE - 0.3], [pz - 0.18, pz + 0.18])
  lieuDe(x, z, 0, RESTAURANT!, 'couvert', 'salle')
  lieuDe(x, z, ETAGE, RESTAURANT!, 'terrasse', 'galerie')
  lieuDe([72, 86], [19.6, 25.6], ETAGE, RESTAURANT!, 'couvert', 'salon')
}

// --- La jonque de l'armée : son pont surélevé, son château arrière, son mât penché ---
{
  plancher('pont-jonque', [128, 154], [17, 29], PONT_JONQUE, 0.3)
  // La coque, pleine sous le pont : on ne passe pas dessous.
  bloc('coque-jonque', 'mur', [128.02, 153.98], [-1.6, PONT_JONQUE - 0.3], [17.02, 28.98])
  rampe('passerelle', 'x', 124.2, 128, [20, 23], 0, PONT_JONQUE)
  rampe('passerelle', 'z', 33, 29, [131, 134], 0, PONT_JONQUE)
  rampe('passerelle', 'z', 33, 29, [142, 145], 0, PONT_JONQUE)
  for (const [axe, place, de, a] of [['x', 17.06, 128, 146], ['x', 28.94, 128, 131], ['x', 28.94, 134, 142], ['x', 28.94, 145, 154], ['z', 128.06, 17, 20], ['z', 128.06, 23, 29], ['z', 153.94, 17, 18], ['z', 153.94, 27, 29]] as ['x' | 'z', number, number, number][]) garde(axe, place, de, a, PONT_JONQUE)
  const toit = PONT_JONQUE + 2.7
  mur('mur-planches', 'x', 18.12, 146, 154, PONT_JONQUE, 2.45)
  mur('mur-planches', 'x', 26.88, 146, 154, PONT_JONQUE, 2.45, [[149, 151.4]])
  mur('mur-planches', 'z', 146.12, 18.24, 26.76, PONT_JONQUE, 2.45, [[22.6, 25]])
  mur('mur-planches', 'z', 153.88, 18.24, 26.76, PONT_JONQUE, 2.45)
  plancher('pont-jonque', [146, 154], [18, 27], toit, 0.25)
  rampe('escalier', 'x', 139.6, 146, [18.2, 20.4], PONT_JONQUE, toit)
  for (const [axe, place, de, a] of [['x', 18.06, 146, 154], ['x', 26.94, 146, 154], ['z', 153.94, 18, 27], ['z', 146.06, 20.6, 27]] as ['x' | 'z', number, number, number][]) garde(axe, place, de, a, toit)
  bloc('mat', 'pilier', [136.7, 137.3], [PONT_JONQUE, 13], [22.7, 23.3])
  lieuDe([128, 154], [17, 29], PONT_JONQUE, JONQUE!, 'ciel ouvert', 'pont')
  lieuDe([146, 154], [18, 27], PONT_JONQUE, JONQUE!, 'couvert', 'chateau')
  lieuDe([146, 154], [18, 27], toit, JONQUE!, 'terrasse', 'dunette')
}

// --- Les maisons flottantes : deux portes chacune, au moins ---
maison('maison-a', MAISONS!, [16, 25], [48, 54.6], { sud: [[17.6, 20]], est: [[50, 52.4]] })
maison('maison-b', MAISONS!, [35, 44.4], [48, 54.6], { ouest: [[50, 52.4]], sud: [[40.6, 43]] })
maison('maison-c', MAISONS!, [16, 25], [62.6, 69.6], { nord: [[21.6, 24]], est: [[66, 68.4]] })
maison('maison-d', MAISONS!, [35, 44.4], [62.6, 69.6], { ouest: [[64, 66.4]], nord: [[40, 42.4]] })
maison('maison-e', MAISONS!, [15, 21.4], [56.4, 61], { est: [[57.4, 59.8]], nord: [[16, 18.2]] })

// --- La ferme : la cabane du gardien, sur son bassin comblé ---
maison('cabane', FERME!, [19, 28], [101.6, 105.8], { nord: [[20.4, 22.8]], sud: [[24.4, 26.8]] })

// --- Le chantier : deux coques sur cales, un échafaudage qui fait le tour de la première, un hangar ---
{
  bloc('coque-cale', 'mur', [86.4, 98], [0, ECHAFAUDAGE - 0.3], [94.4, 99.4])
  plancher('echafaudage', [86, 98.4], [93, 100.6], ECHAFAUDAGE, 0.25)
  rampe('passerelle', 'x', 80.4, 86, [95.4, 98], 0, ECHAFAUDAGE)
  rampe('passerelle', 'x', 104, 98.4, [95.4, 98], 0, ECHAFAUDAGE)
  for (const [axe, place, de, a] of [['x', 93.06, 86, 98.4], ['x', 100.54, 86, 98.4]] as ['x' | 'z', number, number, number][]) garde(axe, place, de, a, ECHAFAUDAGE)
  bloc('coque-retournee', 'mur', [106, 117.6], [0, 2.3], [95.6, 99.8])
  maison('hangar', CHANTIER!, [107.4, 120.6], [103.4, 109.4], { nord: [[109, 112]], ouest: [[105, 107.6]], est: [[105, 107.6]] }, 0, 3.6)
  lieuDe([86, 98.4], [93, 100.6], ECHAFAUDAGE, CHANTIER!, 'terrasse', 'echafaudage')
}

/**
 * Les objets posés : modèle de Blender, x, z, cap en degrés, et l'emprise au sol (x, z) et la hauteur de ce qui arrête, déjà tournées. Sans emprise, on passe au travers.
 * Aucun à moins de 1,6 m d'un autre obstacle : une brute passe partout.
 */
type Objet = [modele: string, x: number, z: number, cap: number, emprise?: [number, number, number], niveau?: number]
export const OBJETS: Objet[] = [
  // l'arrivée
  ['caisses-poisson', 22.5, 16.6, 0, [3, 1.2, 1.6]], ['sechoir-filets', 24, 25.6, 0, [4, 0.7, 1.9]], ['nasses', 39.5, 25.6, 0, [2.6, 1.4, 1.3]], ['barque', 21, 29.6, 12], ['tonneaux', 17, 25.6, 0, [1.9, 1.2, 1.1]],
  ['caisses-poisson', 49.6, 18.9, 0, [3, 1.2, 1.6]], ['cordages', 45, 22.2, 0], ['sechoir-poisson', 29.4, 38, 90, [0.7, 3, 1.7]], ['barque', 36.6, 33, 78],
  // le restaurant
  ['table-ronde', 65, 23.4, 20, [1.5, 1.5, 0.9]], ['table-ronde', 72, 22, 50, [1.5, 1.5, 0.9]], ['table-renversee', 80.4, 23.4, 80, [1.6, 1.8, 1]], ['table-ronde', 72.6, 26.4, 10, [1.5, 1.5, 0.9]], ['table-ronde', 87.4, 22, 65, [1.5, 1.5, 0.9]],
  ['comptoir', 80, 27.6, 180, [2.5, 0.8, 1.1]], ['fourneau-brique', 93.4, 16.9, 0, [3, 1.1, 1]], ['jarres', 97, 18, 270, [1.5, 1.8, 1.2]], ['buffet', 89, 26, 90, [0.5, 1.2, 1.6]], ['corps-attable', 64.3, 23, 200],
  ['table-ronde', 76, 22.6, 30, [1.5, 1.5, 0.9], ETAGE], ['paravent', 82.4, 22.4, 74, [0.6, 2, 1.8], ETAGE], ['chaises-bambou', 92, 21, 160, [1.4, 1, 0.8], ETAGE], ['jarres', 66, 24, 0, [1.8, 1.6, 1.2], ETAGE], ['table-renversee', 92.6, 24, 10, [2, 1.6, 1.1], ETAGE],
  ['viviers', 63.6, 14, 0, [4, 1.2, 1]], ['viviers', 91, 13.6, 0, [4, 1.2, 1]], ['caisses-poisson', 66.4, 30.9, 0, [3, 1.2, 1.6]], ['tonneaux', 79.4, 30.9, 0, [1.9, 1.2, 1.1]], ['sacs-jute', 95, 30.9, 180, [2, 1.2, 0.9]], ['lanternes', 79, 28.95, 0, undefined, 3.1], ['lanternes', 66, 28.95, 0, undefined, 3.1], ['lanternes', 92, 28.95, 0, undefined, 3.1],
  ['caisses-poisson', 110, 18.9, 0, [3, 1.2, 1.6]], ['nasses', 117, 22, 0, [2.6, 1.4, 1.3]], ['barque', 113, 26.6, 4], ['cordages', 104, 19, 0],
  // la jonque
  ['poste-munitions', 131, 26.6, 180, [2.2, 1.3, 1.4], PONT_JONQUE], ['sacs-de-sable', 141, 26.4, 0, [3, 0.8, 1], PONT_JONQUE], ['sacs-de-sable', 133.4, 18.4, 0, [3, 0.8, 1], PONT_JONQUE], ['poste-lit', 152.6, 20, 90, [0.8, 2, 0.6], PONT_JONQUE], ['poste-popote', 148, 19.4, 20, undefined, PONT_JONQUE],
  ['corps-soldat', 143.6, 22.6, 40, undefined, PONT_JONQUE], ['caisses', 152.6, 34.6, 0, [4, 3, 1.7]], ['tonneaux', 128, 35.8, 0, [1.9, 1.2, 1.1]], ['sechoir-filets', 138.6, 31.6, 0, [4, 0.7, 1.9]], ['barbele', 149, 30.6, 8], ['caisses-poisson', 141.6, 43.4, 90, [1.2, 3, 1.6]], ['cordages', 138.4, 47, 40],
  // les maisons
  ['lit', 17.6, 50, 90, [1.1, 2, 1]], ['table-tri', 22.6, 53.6, 180, [1.5, 0.8, 0.8]], ['fourneau-terre', 23.6, 48.9, 0, [1.2, 0.8, 0.6]], ['lit', 42.9, 50, 270, [1.1, 2, 1]], ['buffet', 37, 48.6, 0, [1.2, 0.5, 1.6]], ['coffre-riz', 38, 53.8, 180, [1.8, 0.8, 0.9]],
  ['lit', 17.6, 67.4, 90, [1.1, 2, 1]], ['jarres', 18, 64, 0, [1.8, 1.6, 1.2]], ['table-tri', 21.6, 68.8, 180, [1.5, 0.8, 0.8]], ['lit', 42.9, 67.6, 270, [1.1, 2, 1]], ['autel', 39, 69, 180, [1.3, 0.5, 1.3]], ['menage', 37.4, 63.6, 30], ['couture', 16.2, 60.2, 90, [0.6, 0.9, 1]],
  ['linge', 29.4, 49.4, 90, [0.5, 3.5, 2]], ['nasses', 30, 64.4, 0, [2.6, 1.4, 1.3]], ['corbeilles', 38.8, 58.6, 0, [1.6, 1.2, 0.8]], ['barque', 11.6, 58, 88], ['barque', 48.6, 66.6, 96], ['bacs-plantes', 25.6, 56.8, 90, [0.8, 2, 0.8]],
  ['sechoir-filets', 55, 57, 0, [4, 0.7, 1.9]], ['tonneaux', 63, 60, 0, [1.9, 1.2, 1.1]], ['caisses-poisson', 31, 79, 90, [1.2, 3, 1.6]],
  ['caisses-poisson', 71, 42, 90, [1.2, 3, 1.6]], ['sechoir-poisson', 74, 52, 90, [0.7, 3, 1.7]], ['nasses', 71.2, 67, 90, [1.4, 2.6, 1.3]], ['caisses-poisson', 73.9, 78, 90, [1.2, 3, 1.6]], ['tonneaux', 71, 89, 90, [1.2, 1.9, 1.1]],
  // la ferme
  ['sechoir-filets', 24, 91.4, 0, [4, 0.7, 1.9]], ['caisses-poisson', 38, 88.9, 0, [3, 1.2, 1.6]], ['nasses', 53, 91.2, 0, [2.6, 1.4, 1.3]], ['tonneaux', 46.9, 99, 90, [1.2, 1.9, 1.1]], ['caisses-poisson', 39.6, 109, 0, [3, 1.2, 1.6]], ['sechoir-poisson', 53, 106.8, 0, [3, 0.7, 1.7]], ['baquets', 16, 99, 0, [1.6, 0.9, 0.5]], ['caisses-poisson', 60.9, 104, 90, [1.2, 3, 1.6]],
  ['lit', 20.4, 104.6, 0, [2, 1.1, 1]], ['filets', 26.8, 102.4, 0, [1.7, 0.8, 0.6]], ['bassin-filet', 23.5, 94.5, 0], ['bassin-filet', 38.5, 94.5, 0], ['bassin-filet', 53, 94.5, 0], ['bassin-filet', 53, 103.5, 0], ['bassin-filet', 38.5, 103.5, 0],
  ['sechoir-poisson', 71, 98.7, 0, [3, 0.7, 1.7]],
  // le chantier
  ['pile-planches', 84.6, 90.4, 0, [4, 1.4, 1.2]], ['pile-planches', 92, 104.6, 0, [4, 1.4, 1.2]], ['etabli', 101.4, 91.4, 0, [2, 0.9, 1]], ['enclume', 100.8, 103.6, 24, [0.8, 0.7, 0.9]], ['forge', 98.6, 108.8, 180, [1.9, 1.1, 2]], ['grue-bois', 101.6, 100.4, 0, [1.4, 1.4, 5]],
  ['pile-planches', 112, 90.4, 0, [4, 1.4, 1.2]], ['etabli', 117, 108.6, 180, [2, 0.9, 1]], ['pots-peinture', 119.2, 104.4, 0], ['tonneaux', 118.6, 102, 0, [1.9, 1.2, 1.1]], ['cordages', 84, 107, 0], ['caisses', 86.6, 107.4, 0, [4, 3, 1.7]], ['sacs-jute', 129, 89, 0, [2, 1.2, 0.9]], ['caisses-poisson', 141.8, 86.4, 90, [1.2, 3, 1.6]], ['nasses', 132, 93, 0, [2.6, 1.4, 1.3]],
]
const solides = OBJETS.flatMap(([, x, z, , emprise, niveau = 0]): Pave[] => (emprise ? [{ type: 'caisse', centre: [x, niveau + emprise[2] / 2, z], taille: [emprise[0], emprise[2], emprise[1]] }] : []))

// --- L'eau : son fond, où l'on patauge, et au large un mur qu'on ne voit pas ---
const LARGE = { x: [4, 168] as Bornes, z: [3, 121] as Bornes }
const fond: Pave[] = []
for (let x = LARGE.x[0]; x < LARGE.x[1]; x += GRILLE) for (let z = LARGE.z[0]; z < LARGE.z[1]; z += GRILLE) fond.push({ type: 'fond', centre: [x + 2, FOND - 0.5, z + 2], taille: [GRILLE, 1, GRILLE] })
const large: Pave[] = ([[[LARGE.x[0] - 1, LARGE.x[0]], LARGE.z], [[LARGE.x[1], LARGE.x[1] + 1], LARGE.z], [LARGE.x, [LARGE.z[0] - 1, LARGE.z[0]]], [LARGE.x, [LARGE.z[1], LARGE.z[1] + 1]]] as [Bornes, Bornes][]).map(([x, z]) => ({ type: 'fond', centre: [(x[0] + x[1]) / 2, 4, (z[0] + z[1]) / 2], taille: [x[1] - x[0], 14, z[1] - z[0]], ajoure: true }))

/** Les échelles : où l'on sort de l'eau, et vers où on la monte (`dx`, `dz`) ; une au moins par plan d'eau, bassins fermés compris. */
const ECHELLES = ([
  [22, 27, 0, -1], [23, 15, 0, 1], [36, 27, 0, -1], [27, 36, 1, 0], [32, 42, -1, 0], [50, 23, 0, -1], [50, 18, 0, 1], [62, 32, 0, -1], [82, 32, 0, -1], [98, 32, 0, -1], [70, 12, 0, 1], [90, 12, 0, 1], [112, 23, 0, -1], [112, 18, 0, 1],
  [130, 37, 0, -1], [148, 37, 0, -1], [157, 33, -1, 0], [137, 44, 1, 0], [143, 46, -1, 0], [14, 52, 1, 0], [14, 67, 1, 0], [46, 50, -1, 0], [46, 66, -1, 0], [30, 55, 0, -1], [30, 62, 0, 1], [27, 78, 1, 0], [32, 82, -1, 0],
  [58, 56, 0, 1], [58, 61, 0, -1], [70, 46, 1, 0], [75, 40, -1, 0], [75, 60, -1, 0], [75, 74, -1, 0], [70, 72, 1, 0], [75, 92, -1, 0], [70, 92, 1, 0], [88, 88, 0, 1], [106, 88, 0, 1], [118, 88, 0, 1], [130, 88, 0, 1], [130, 94, 0, -1], [137, 86, 1, 0], [143, 88, -1, 0],
  [86, 110, 0, -1], [110, 110, 0, -1], [70, 103, 0, -1], [70, 98, 0, 1], [14, 94, 1, 0], [14, 104, 1, 0], [24, 110, 0, -1], [50, 110, 0, -1], [40, 88, 0, 1], [54, 88, 0, 1], [18, 94, -1, 0], [33, 94, -1, 0], [44, 104, 1, 0], [48, 94, -1, 0], [58, 104, 1, 0], [80, 106, 1, 0],
] as const).map(([x, z, dx, dz]) => ({ x, z, dx, dz }))

/** Les escales : où le bateau s'amarre et son cap, son carré d'achat sur le ponton, et le chemin d'eau qui y mène depuis le large, sous le pont en arc. */
const carre = (x: number, z: number): Surface => ({ x: [x - 2.4, x + 2.4], z: [z - 1.4, z + 1.4], niveau: 0 })
const ESCALES: Escale[] = [
  { nom: 'restaurant', lieu: 'le bateau-restaurant', bateau: { x: 88, z: 34.5, cap: Math.PI / 2 }, carre: carre(88, 30.6), route: [[182, 66], [140, 66], [116, 62], [100, 44], [88, 34.5]] },
  { nom: 'jonque', lieu: 'la jonque', bateau: { x: 130.4, z: 39.5, cap: Math.PI / 2 }, carre: carre(130.4, 35.6), route: [[182, 66], [140, 66], [128, 60], [126, 46], [130.4, 39.5]] },
  { nom: 'chantier', lieu: 'le chantier', bateau: { x: 101, z: 85.5, cap: Math.PI / 2 }, carre: carre(101, 89.4), route: [[182, 66], [140, 66], [118, 72], [108, 82], [101, 85.5]] },
]

export const LAGUNE: Lagune = {
  eau: EAU,
  echelles: ECHELLES,
  pontons: [
    ...pontons,
    // Ce qui porte sans être un radeau : les travées, le pont en arc, la jonque.
    { nom: 'traveeOuest', x: [33, 44], z: [97, 101], niveau: 0, charge: 1 },
    { nom: 'traveeEst', x: [48, 58], z: [97, 101], niveau: 0, charge: 1 },
    { nom: 'arche', x: [138, 142], z: [50, 82], niveau: ARCHE, charge: 2 },
    { nom: 'pont-jonque', x: [128, 154], z: [17, 29], niveau: PONT_JONQUE, charge: 5 },
  ],
  escales: ESCALES,
  compagnon: { x: 37, z: 23.4, assiegeants: [[34.4, 22.6], [39.6, 22.4], [35.4, 25.2], [40, 24.2]] },
  // Trois barques hors d'atteinte, chacune avec son tireur en haut de sa vigie.
  vigies: [{ nom: 'vigie-bassin', x: 104, z: 66, haut: 6.2 }, { nom: 'vigie-ouest', x: 54, z: 42, haut: 6.2 }, { nom: 'vigie-sud', x: 50, z: 78, haut: 6.2 }],
  crabe: {
    travees: TRAVEES,
    // Où il peut sortir de l'eau : au bord de chaque ponton, assez au large pour ne pas le toucher.
    affuts: [[38.5, 94.5], [53, 94.5], [38.5, 103.5], [53, 103.5], [38, 83.5], [54, 83.5], [66.2, 93], [66, 107.6], [38, 114.6], [54, 114.6], [22, 114.6], [23.5, 94.5], [9.6, 98], [22, 83.6], [36.6, 77], [65.6, 80], [79.6, 80], [79.6, 66], [65.6, 68], [79.8, 48], [65.4, 48], [92, 83.4], [114, 83.4], [94, 114.4], [114, 114.4], [126.6, 98.6], [126.4, 83.4], [132.4, 80], [147.6, 86], [36.6, 38], [22.4, 37], [50, 27.6], [66, 36.6], [94, 36.6], [112, 27.6], [112, 13.4], [78, 7.6], [148, 41.6], [132.4, 45], [147.6, 45], [50, 52], [51, 66], [9.6, 52], [9.6, 66], [50, 13.4]].map(([x, z]) => ({ x: x!, z: z! })),
    sortie: { x: 38.5, z: 94.5 },
    brise: [{ travee: 'traveeOuest', affut: { x: 38.5, z: 94.5 } }, { travee: 'traveeEst', affut: { x: 53, z: 94.5 } }],
  },
  // Le bateau de la fin vient à l'escale du chantier, la plus proche de la ferme.
  depart: { escale: 'chantier' },
}

const TABLE = 0.78
const MATERIAUX: Record<string, [number, number, number, number?][]> = {
  arrivee: [[40, 16.6, 0], [18, 17, 0], [44.4, 20.8, 0]],
  restaurant: [[96.4, 24.6, 0], [61.4, 27.6, 0], [84.6, 20.6, ETAGE], [74, 24.4, ETAGE], [99.4, 14.4, 0]],
  jonque: [[152.4, 24.6, PONT_JONQUE], [129.6, 18.4, PONT_JONQUE], [152, 20, PONT_JONQUE + 2.7], [155.6, 31, 0], [126, 27.6, 0]],
  maisons: [[22.6, 53.6, 0, TABLE], [36.6, 53.4, 0], [21.6, 68.8, 0, TABLE], [36.4, 68.6, 0], [20.4, 60, 0], [45, 57, 0]],
  ferme: [[26.6, 105, 0], [16, 89.8, 0], [60, 89.4, 0], [15.6, 108.6, 0], [46, 108.6, 0]],
  chantier: [[119, 106.6, 0], [109.4, 108.4, 0], [117, 108.6, 0, 1], [101.4, 91.4, 0, 1], [92, 97, ECHAFAUDAGE], [82, 92.4, 0], [104.4, 108.4, 0], [120.6, 96, 0]],
}
const BIDONS: Record<string, [number, number]> = { bidonDeLArrivee: [30.6, 24.8], bidonDuRestaurant: [100, 25.4], bidonDeLaJonque: [146.6, 35.4], bidonDesMaisons: [44.8, 60.8], bidonDeLaFerme: [31, 90], bidonDuChantier: [104.6, 93.4], bidonDuHangar: [104, 105.4], bidonDuTravers: [66.8, 57.2] }
const caisse = (x: number, z: number, niveau: number, lacet: number): Volume => ({ centre: [x, niveau + 0.3, z], taille: [1.1, 0.6, 0.6], lacet })

export const VILLAGE: Decor = {
  nom: 'Village flottant',
  paves: [...blocs, ...solides, ...fond, ...large],
  dessin: [...blocs, ...solides],
  endroits,
  depart: { x: 18.4, z: 21.2 },
  lagune: LAGUNE,
  bidons: Object.fromEntries(Object.entries(BIDONS).map(([nom, [x, z]]) => [nom, { centre: [x, 0.45, z], taille: [0.6, 0.9, 0.6] }])),
  caisses: {
    caisse_jonque_1: { poste: 'jonque', volume: caisse(148.2, 26.3, PONT_JONQUE, Math.PI) },
    caisse_jonque_2: { poste: 'jonque', volume: caisse(138.6, 17.7, PONT_JONQUE, 0) },
    caisse_dunette: { poste: 'jonque', volume: caisse(153.3, 24.4, PONT_JONQUE + 2.7, -Math.PI / 2) },
    caisse_restaurant: { poste: 'restaurant', volume: caisse(79, 25, ETAGE, Math.PI) },
    caisse_ferme: { poste: 'ferme', volume: caisse(19.8, 102.2, 0, 0) },
    caisse_chantier: { poste: 'chantier', volume: caisse(114.6, 103.9, 0, 0) },
  },
  materiaux: Object.fromEntries(Object.entries(MATERIAUX).flatMap(([secteur, places]) => places.map(([x, z, pieds, haut], i) => [`${secteur}_${i + 1}`, { x, z, pieds, secteur, ...(haut ? { haut } : { sortes: i ? ['bois' as const, 'ferraille' as const] : ['bois' as const] }) }]))),
  atelier: { volume: { centre: [97.2, 0.475, 25.4], taille: [2.4, 0.95, 0.8], lacet: -Math.PI / 2 }, carre: { x: [93.2, 96.8], z: [23.8, 26.2], niveau: 0 } },
  aLEcran: { titre: 'Le village flottant', dans: 'le village flottant', emplacements: {} },
  robots: {
    boucle: [[22, 21], [50, 20.5], [72.5, 31], [72.5, 58.5], [72.5, 95], [84, 102], [72, 100.5], [60, 99], [60, 90], [30, 90], [29.5, 74], [30, 66], [45, 58], [30, 48], [29.5, 30]].map(([x, z]) => ({ x: x!, y: 0, z: z! })),
    recoins: [
      { ou: { x: 40, y: 0, z: 65 }, regard: { x: 35, z: 65.2 }, barricade: [{ x: 35.8, z: 65.2, lacet: Math.PI / 2 }], devant: { x: 37.4, y: 0, z: 65.6 } },
      { ou: { x: 79, y: ETAGE, z: 22.6 }, regard: { x: 72, z: 22.5 }, barricade: [{ x: 73, z: 22.5, lacet: Math.PI / 2 }], devant: { x: 75, y: ETAGE, z: 24.4 } },
    ],
  },
  circuit: () => [{ x: 40, z: 21, sprint: true }, { x: 56, z: 20.5, sprint: true }, { x: 66, z: 31, sprint: true }, { x: 56, z: 20.5, sprint: true }, { x: 22, z: 21, sprint: true }],
}

/** Ce que Blender lit pour habiller la carte (`npm run village`). */
export const PLAN_DU_VILLAGE = { blocs, pontons, objets: OBJETS, travees: TRAVEES, eau: EAU, echelles: ECHELLES, vigies: LAGUNE.vigies }
