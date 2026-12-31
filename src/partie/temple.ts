// Le temple sur la colline, le niveau 3 (#123) : un village bâti dans un temple, trois murs entre lui et la ville morte. Posé à la main, en mètres, repère de decor.ts.
// Du nord au sud : le faubourg d'où l'on vient, le premier mur, les jardins en trois terrasses, le deuxième mur, la cour, la porte de la grande salle, puis le quai du canal.
// Chaque bloc porte son `habit`, ce que Blender en fait : la carte ne s'écrit qu'ici.
import { creerChantier, type Bornes } from './batir.ts'
import { GRILLE, type Decor, type Lieu, type Pave, type Volume } from './decor.ts'
import type { Sanctuaire } from './sanctuaire.ts'

/** Les hauteurs : le faubourg, le premier jardin et le quai sont à 0. */
export const [MARCHE, COUR, TERRASSE] = [1.6, 3.2, 4.2]
/** L'eau des rizières, où l'on a pied, et celle du canal. */
export const [RIZIERE, RIVIERE] = [MARCHE - 0.2, -0.55]
const PLAFOND = TERRASSE + 4.6
const FAITE = PLAFOND + 3.2
/** Où passent les trois murs. */
export const [MUR1, MUR2, MUR3] = [64, 112, 156]
const [REMPART, ENCEINTE] = [2.9, 3.6]
/** Derrière un mur, une passerelle d'où l'on tire par-dessus : tant sous sa crête. */
const PARAPET = 1.15

const { blocs, endroits, bloc, plancher, mur, garde, rampe, lieuDe } = creerChantier()
const [FAUBOURG, JARDINS, COURS, SALLE, QUAI]: Lieu[] = ['le faubourg', 'les jardins', 'la cour du temple', 'la grande salle', 'le quai du canal']

// --- Le faubourg : la route, des maisons éventrées de part et d'autre, l'ancien marché ---
plancher('route', [44, 56], [4, MUR1], 0)
plancher('terre', [2, 44], [4, MUR1], 0)
plancher('terre', [56, 98], [4, MUR1], 0)
lieuDe([2, 98], [4, MUR1], 0, FAUBOURG!, 'ciel ouvert', 'faubourg')
/** Une maison sans toit : ses murs, tombés à des hauteurs différentes, et ses ouvertures. */
function ruine(x: Bornes, z: Bornes, portes: { nord?: Bornes[]; sud?: Bornes[]; ouest?: Bornes[]; est?: Bornes[] }, haut: [number, number, number, number] = [3.4, 2.7, 3.8, 3]) {
  mur('mur-ruine', 'x', z[0], ...x, 0, haut[0], portes.nord, 0.3, 9)
  mur('mur-ruine', 'x', z[1], ...x, 0, haut[1], portes.sud, 0.3, 9)
  mur('mur-ruine', 'z', x[0], z[0] + 0.15, z[1] - 0.15, 0, haut[2], portes.ouest, 0.3, 9)
  mur('mur-ruine', 'z', x[1], z[0] + 0.15, z[1] - 0.15, 0, haut[3], portes.est, 0.3, 9)
}
ruine([8, 20], [9, 19], { est: [[12, 15]], sud: [[11, 14]] })
ruine([9, 21], [27, 37], { est: [[30, 33]], nord: [[15, 18]] }, [2.6, 3.6, 3.4, 3.2])
ruine([28, 39], [15, 25], { est: [[18, 21.4]], ouest: [[20, 23]], sud: [[34, 37]] }, [3.8, 2.4, 3, 3.4])
ruine([61, 73], [9, 19], { ouest: [[12, 15.4]], sud: [[67, 70]] }, [3.6, 3, 3.2, 2.4])
ruine([80, 92], [15, 25], { ouest: [[18, 21]], sud: [[84, 87]] }, [3, 2.6, 3.6, 3.8])
ruine([80, 91], [36, 46], { ouest: [[39, 42]], nord: [[84, 87]] }, [2.6, 3.4, 3, 3.6])
for (const x of [61, 67, 73]) for (const z of [30, 36, 42]) bloc('poteau', 'pilier', [x - 0.15, x + 0.15], [0, 3.3], [z - 0.15, z + 0.15])
bloc('toit-halle', 'dalle', [60.4, 73.6], [3.3, 3.55], [35.4, 42.6])
// Les façades qui le ferment : on ne passe pas, on n'en voit pas la fin.
for (const [x, z, h] of [[[-6, 2], [4, 22], 9], [[-6, 2], [22, 40], 7], [[-6, 2], [40, MUR1], 10], [[98, 106], [4, 26], 8], [[98, 106], [26, 44], 11], [[98, 106], [44, MUR1], 7.5], [[2, 24], [-4, 4], 10], [[24, 44], [-4, 4], 8], [[56, 78], [-4, 4], 11], [[78, 98], [-4, 4], 8.5]] as [Bornes, Bornes, number][])
  bloc('facade', 'mur', x, [0, h], z)
bloc('eboulement', 'mur', [44, 56], [0, 4.2], [0, 4])

// --- Le premier mur : charrettes, portes de maisons et tôles, dressé par ceux d'ici ---
const [PORTE1, POTERNE1, PORTE2, POTERNE2, PORTE3]: Bornes[] = [[47, 53], [19.5, 24.5], [47, 53], [73.5, 78.5], [47.5, 52.5]]
mur('rempart', 'x', MUR1, 2, 98, 0, REMPART, [PORTE1!, POTERNE1!], 0.4, 9)
/** La passerelle derrière un mur, et sa rampe du côté des siens. */
function passerelle(z: number, x: Bornes, montee: Bornes, bas: number, haut: number) {
  const niveau = bas + haut - PARAPET
  const bord = z + 2.8
  plancher('echafaudage', x, [z + 0.2, bord], niveau, 0.2, 'dalle')
  rampe('echafaudage', 'z', bord + (niveau - bas) * 3, bord, montee, bas, niveau)
  for (const [a, b] of [[x[0], montee[0]], [montee[1], x[1]]] as Bornes[]) garde('x', bord - 0.1, a, b, niveau, 'garde-bambou')
  for (const c of [x[0] + 0.1, x[1] - 0.1]) garde('z', c, z + 0.2, bord - 0.2, niveau, 'garde-bambou')
}
// Elles vont jusqu'au bord des portes : de là, on voit ceux qui les frappent.
passerelle(MUR1, [25, 46.6], [32, 35], 0, REMPART)
passerelle(MUR1, [53.4, 72], [65, 68], 0, REMPART)

// --- Les jardins : trois terrasses, le potager, les rizières, les séchoirs ---
const JARDIN: Bornes = [8, 92]
export const RIZIERES: [Bornes, Bornes][] = [[[60, 72], [84, 92]], [[75, 89], [82.6, 92]]]
plancher('terre', JARDIN, [MUR1, 80], 0)
plancher('terre', [JARDIN[0], 60], [80, 96], MARCHE)
plancher('terre', [60, JARDIN[1]], [92, 96], MARCHE)
plancher('terre', [60, 75], [80, 82.6], MARCHE)
plancher('terre', [75, JARDIN[1]], [80, 82.6], MARCHE)
plancher('terre', [60, 72], [82.6, 84], MARCHE)
plancher('terre', [72, 75], [82.6, 92], MARCHE)
plancher('terre', [89, JARDIN[1]], [82.6, 92], MARCHE)
plancher('terre', JARDIN, [96, MUR2], COUR)
for (const [z, bas] of [[80, 0], [96, MARCHE]] as const) {
  const montees: Bornes[] = [[14, 18], [46, 54], [80, 84]]
  let de = JARDIN[0]
  for (const [a, b] of montees) {
    bloc('soutenement', 'mur', [de, a], [bas, bas + MARCHE - 0.02], [z, z + 0.4])
    rampe('chemin', 'z', z - 5, z, [a, b], bas, bas + MARCHE, 0.3)
    de = b
  }
  bloc('soutenement', 'mur', [de, JARDIN[1]], [bas, bas + MARCHE - 0.02], [z, z + 0.4])
}
for (const x of JARDIN) for (const [z, bas] of [[[MUR1 + 0.2, 80], 0], [[80, 96], MARCHE], [[96, MUR2], COUR]] as [Bornes, number][]) bloc('palissade', 'mur', [x - 0.15, x + 0.15], [bas, bas + 2.6], z)
lieuDe(JARDIN, [MUR1, 80], 0, JARDINS!, 'ciel ouvert', 'jardins')
lieuDe(JARDIN, [80, 96], MARCHE, JARDINS!, 'ciel ouvert', 'jardins')
lieuDe(JARDIN, [96, MUR2], COUR, JARDINS!, 'ciel ouvert', 'jardins')

/** Une petite maison habitée : ses murs, ses portes, son toit de tuiles. */
function maison(nom: string, lieu: Lieu, x: Bornes, z: Bornes, portes: { nord?: Bornes[]; sud?: Bornes[]; ouest?: Bornes[]; est?: Bornes[] }) {
  mur('mur-brique', 'x', z[0], x[0], x[1], COUR, 3.4, portes.nord)
  mur('mur-brique', 'x', z[1], x[0], x[1], COUR, 3.4, portes.sud)
  mur('mur-brique', 'z', x[0], z[0] + 0.15, z[1] - 0.15, COUR, 3.4, portes.ouest)
  mur('mur-brique', 'z', x[1], z[0] + 0.15, z[1] - 0.15, COUR, 3.4, portes.est)
  bloc('toit-pavillon', 'dalle', [x[0] - 0.6, x[1] + 0.6], [COUR + 3.4, COUR + 3.7], [z[0] - 0.6, z[1] + 0.6])
  lieuDe(x, z, COUR, lieu, 'couvert', nom)
}
maison('ferme', JARDINS!, [24, 34], [101, 108], { est: [[103, 105.8]], nord: [[27, 29.8]] })

// --- Le deuxième mur : l'enceinte du temple ; derrière, la cour ---
const [OUEST, EST] = [14, 86]
mur('enceinte', 'x', MUR2, JARDIN[0], JARDIN[1], COUR, ENCEINTE, [PORTE2!, POTERNE2!], 0.4, 3)
passerelle(MUR2, [30, 46.6], [34, 37], COUR, ENCEINTE)
passerelle(MUR2, [53.4, 73], [63, 66], COUR, ENCEINTE)
plancher('dalles', [OUEST, EST], [MUR2, 151], COUR)
plancher('dalles', [OUEST, 32], [151, 192], COUR)
plancher('dalles', [68, EST], [151, 192], COUR)
plancher('dalles', [32, 68], [181, 192], COUR)
for (const x of [OUEST, EST]) mur('enceinte', 'z', x, MUR2 + 0.2, 192, COUR, ENCEINTE, [], 0.4)
lieuDe([OUEST, EST], [MUR2, MUR3], COUR, COURS!, 'ciel ouvert', 'cour')
lieuDe([OUEST, EST], [MUR3, 192], COUR, SALLE!, 'ciel ouvert', 'enclos')
maison('atelier', COURS!, [18, 28], [122, 131], { est: [[125, 128]], sud: [[21, 24]] })
maison('infirmerie', COURS!, [72, 82], [122, 131], { ouest: [[125, 128]], sud: [[76, 79]] })
maison('cuisine', COURS!, [18, 27], [138, 146], { est: [[140.4, 143.6]], nord: [[21, 24]] })
maison('boutique', COURS!, [73, 82], [138, 146], { ouest: [[139.8, 144.2]], nord: [[76, 79]] })

// --- La grande salle sur sa terrasse, et le troisième mur dans son prolongement : on n'entre que par sa porte ---
plancher('terrasse', [32, 68], [151, 181], TERRASSE, 1)
lieuDe([32, 68], [151, 181], TERRASSE, SALLE!, 'terrasse', 'terrasse')
rampe('marches', 'z', 148.6, 151, [43, 57], COUR, TERRASSE)
rampe('marches', 'z', 183.4, 181, [44, 56], COUR, TERRASSE)
rampe('marches', 'x', 29.6, 32, [161, 169], COUR, TERRASSE)
rampe('marches', 'x', 70.4, 68, [161, 169], COUR, TERRASSE)
for (const [axe, place, de, a] of [['x', 180.9, 32, 44], ['x', 180.9, 56, 68], ['x', 151.1, 32, 43], ['x', 151.1, 57, 68], ['z', 32.1, 151, 161], ['z', 32.1, 169, 181], ['z', 67.9, 151, 161], ['z', 67.9, 169, 181]] as ['x' | 'z', number, number, number][]) garde(axe, place, de, a, TERRASSE)
mur('enceinte', 'x', MUR3, OUEST + 0.2, 32, COUR, ENCEINTE + 1, [], 0.4)
mur('enceinte', 'x', MUR3, 68, EST - 0.2, COUR, ENCEINTE + 1, [], 0.4)
mur('enceinte', 'x', MUR3, 32, 36.8, TERRASSE, ENCEINTE, [], 0.4)
mur('enceinte', 'x', MUR3, 63.2, 68, TERRASSE, ENCEINTE, [], 0.4)
{
  const [x, z]: [Bornes, Bornes] = [[37, 63], [MUR3, 175]]
  const haut = PLAFOND - TERRASSE
  mur('mur-brique', 'x', z[0], x[0] - 0.2, x[1] + 0.2, TERRASSE, haut, [PORTE3!], 0.4, 3)
  mur('mur-brique', 'x', z[1], ...x, TERRASSE, haut, [[39, 44], [56, 61]], 0.4, 3.4)
  mur('mur-brique', 'z', x[0], z[0] + 0.2, z[1] - 0.2, TERRASSE, haut, [[162.5, 167.5]], 0.4, 3)
  mur('mur-brique', 'z', x[1], z[0] + 0.2, z[1] - 0.2, TERRASSE, haut, [[162.5, 167.5]], 0.4, 3)
  const colonne = (cx: number, cz: number) => bloc('colonne', 'pilier', [cx - 0.25, cx + 0.25], [TERRASSE, PLAFOND], [cz - 0.25, cz + 0.25])
  for (const cx of [43.4, 56.6]) for (const cz of [161, 170]) colonne(cx, cz)
  for (const cx of [34.4, 45.4, 54.6, 65.6]) for (const cz of [153.4, 178.6]) colonne(cx, cz)
  // Deux pans de tuiles, où l'on marche ; leur bord dépasse les colonnes.
  rampe('toit', 'z', 152.4, 166, [33.4, 66.6], PLAFOND, FAITE, 0.3)
  rampe('toit', 'z', 179.6, 166, [33.4, 66.6], PLAFOND, FAITE, 0.3)
  for (const px of [37, 63]) for (const [a, b, h] of [[157, 161, 1.1], [161, 171, 2.2], [171, 175, 1.1]] as [number, number, number][]) bloc('pignon', 'mur', [px - 0.2, px + 0.2], [PLAFOND, PLAFOND + h - 0.35], [a, b])
  lieuDe(x, z, TERRASSE, SALLE!, 'couvert', 'salle')
}

// --- Le quai du canal, en bas du grand escalier ---
plancher('dalles', [OUEST, EST], [192, 214], 0)
lieuDe([OUEST, EST], [192, 214], 0, QUAI!, 'ciel ouvert', 'embarcadere')
rampe('escalier', 'z', 201, 192, [44, 56], 0, COUR, 0.3)
rampe('chemin', 'z', 202, 192, [81, 85.6], 0, COUR, 0.3)
mur('soutenement', 'x', 192.3, OUEST, EST, 0, COUR - 0.55, [], 0.4)
for (const x of [44, 56]) for (const [de, a, h] of [[192, 195, COUR + 0.6], [195, 198, 2.7], [198, 201, 1.6]] as [number, number, number][]) bloc('limon', 'mur', [x - 0.25, x + 0.25], [0, h], [de, a])
bloc('limon', 'mur', [80.7, 81], [0, 2.4], [192.5, 197])
for (const [de, a] of [[OUEST, 44], [56, 81]] as Bornes[]) garde('x', 192, de, a, COUR)
for (const [nom, x] of [['hangar-ouest', [20, 30]], ['hangar-est', [66, 76]]] as [string, Bornes][]) {
  mur('mur-planches', 'x', 198, ...x, 0, 3.2, [[x[0] + 3.6, x[0] + 6.4]])
  mur('mur-planches', 'x', 205, ...x, 0, 3.2, [[x[0] + 1, x[0] + 3.6]])
  mur('mur-planches', 'z', x[0], 198.15, 204.85, 0, 3.2, [[200, 202.6]])
  mur('mur-planches', 'z', x[1], 198.15, 204.85, 0, 3.2, [[200, 202.6]])
  bloc('toit-hangar', 'dalle', [x[0] - 0.4, x[1] + 0.4], [3.2, 3.45], [197.6, 205.4])
  lieuDe(x, [198, 205], 0, QUAI!, 'couvert', nom)
}

/**
 * Les objets posés : modèle de Blender, x, z, cap en degrés, et l'emprise au sol (x, z) et la hauteur de ce qui arrête, déjà tournées. Sans emprise, on passe au travers : l'herbe, les plantes, ce qui pend.
 * Aucun à moins de 1,6 m d'un autre obstacle : une brute passe partout.
 */
type Objet = [modele: string, x: number, z: number, cap: number, emprise?: [number, number, number] | undefined, niveau?: number]
export const OBJETS: Objet[] = [
  // Le faubourg. La route de ceux qui ont fui vers le temple, et n'y sont pas tous entrés : camion, voitures et valises laissés sur place.
  ['camion', 50.5, 17, 84, [2.6, 6.2, 2.5], 0], ['berline', 47, 38, 60, [3.6, 4.2, 1.6], 0], ['epave', 26, 48.5, 8, [6.8, 2.4, 2], 0], ['cyclo', 55, 33, 200, [2.6, 2.2, 1.1], 0], ['triporteur', 76, 50, 30, [2.8, 2, 1], 0],
  ['charrette', 41, 51, 70, [1.8, 3, 1.3], 0], ['charrette', 60, 54, 110, [1.8, 3, 1.3], 0], ['caisses', 34, 55, 0, [4, 3.1, 1.7], 0], ['tas-caisses', 88, 54, 20, [2.4, 2.4, 1.2], 0],
  ['valises', 53.6, 45, 40, undefined, 0], ['valises', 46, 53, 160, undefined, 0], ['valises', 47.6, 23, 250, undefined, 0], ['jouets', 52.4, 41, 20, undefined, 0], ['menage', 48, 48, 70, undefined, 0], ['velo', 57.2, 24, 100, undefined, 0], ['pas-nus', 50, 58, 0, undefined, 0], ['pas-nus', 21, 58, 0, undefined, 0],
  // les maisons : ce qui reste d'une chambre, d'une cuisine, d'une échoppe
  ['lit', 10.6, 16.6, 0, undefined, 0], ['gravats', 15.4, 11.2, 30, undefined, 0], ['buffet', 12, 36.4, 180, undefined, 0], ['table-renversee', 14.6, 31.6, 40, undefined, 0], ['malles', 37, 23.4, 200, undefined, 0], ['platras-a', 33, 19, 0, undefined, 0], ['comptoir', 65, 12, 100, undefined, 0], ['briques-a', 69, 16, 0, undefined, 0],
  ['cuisine', 88.6, 17.2, 180, undefined, 0], ['platras-b', 85, 20, 90, undefined, 0], ['buffet', 87.6, 45.4, 180, undefined, 0], ['briques-b', 83, 40, 60, undefined, 0], ['chute-toit', 34, 17.6, 20, undefined, 0], ['pan-tombe', 23.2, 31, 90, undefined, 0], ['pan-tombe', 77.6, 21, 270, undefined, 0],
  // la halle : les étals sont restés dressés
  ['vente-vaisselle', 64, 39, 0, undefined, 0], ['vente-sechoir', 70, 33, 180, undefined, 0], ['paniers-hisses', 64, 36.4, 0, undefined, 0], ['balance-cassee', 70, 40.6, 90, undefined, 0],
  // la nature reprend la route
  ...([[6, 26], [24, 6.6], [42, 11], [58, 8], [77, 30], [95, 30], [94, 50], [58, 47], [5, 44], [40, 33], [76, 12]] as const).map(([x, z]): Objet => ['arbuste', x, z, (x * 47) % 360, undefined, 0]),
  ...([[45, 14], [56, 17], [44, 41], [57, 60], [30, 60], [16, 23], [80, 32], [92, 34], [49, 30], [66, 47], [14, 41], [84, 60], [38, 28], [62, 25], [52, 50], [8, 52]] as const).map(([x, z]): Objet => ['herbe-haute', x, z, (x * 31) % 360, undefined, 0]),
  // devant le mur, ce que les gardes ont planté
  ['chevaux-de-frise', 42, 59.6, 4, undefined, 0], ['chevaux-de-frise', 58.4, 59, 176, undefined, 0], ['chevaux-de-frise', 31, 60, 0, undefined, 0], ['chevaux-de-frise', 70, 60, 8, undefined, 0],

  // Les jardins. Le potager : des planches de légumes sur la vase portée à dos d'homme, un puits, un épouvantail en casque.
  ...([[13, 70, 0], [13, 74.6, 1], [20, 70, 2], [20, 74.6, 0], [27.4, 75.6, 1], [60, 75, 2], [84, 70, 0], [84, 74.4, 1], [77, 75, 2], [27.4, 70.4, 0], [34, 76.4, 2], [66, 71, 1], [67, 76.4, 0], [73, 70.6, 2]] as const).map(([x, z, k]): Objet => [`potager-${'abc'[k]}`, x, z, 0, undefined, 0]),
  ['epouvantail', 16.6, 72.4, 200, undefined, 0], ['epouvantail', 80.6, 72.4, 160, undefined, 0], ['puits', 39.6, 74.4, 0, [1.3, 1.3, 0.9], 0], ['palanche', 41.6, 75.4, 30, undefined, 0], ['outils-jardin', 9, 77.6, 90, undefined, 0], ['jarres', 58, 77.6, 180, undefined, 0], ['corbeilles', 24, 72.8, 30, undefined, 0], ['corbeilles', 81, 77.4, 200, undefined, 0],
  // ce que les gardes ont sous la main au premier mur
  ['poste-lit', 40.6, 68.6, 0, undefined, 0], ['poste-popote', 42.4, 70, 40, undefined, 0], ['poste-munitions', 60.4, 68.6, 180, undefined, 0], ['sacs-de-sable', 38, 66.9, 0, undefined, 0], ['pile-planches', 76, 67.4, 0, [4, 1.4, 1.2], 0],
  // la terrasse du milieu : les poules à l'ouest, le riz à l'est
  ['poulailler', 27, 90.6, 0, [3.2, 2, 1.9], MARCHE], ['poules', 30.6, 88.6, 0, undefined, MARCHE], ['poules', 34, 84.6, 130, undefined, MARCHE], ['cages', 24, 93, 90, undefined, MARCHE], ['linge', 38, 89, 20, undefined, MARCHE], ['potager-b', 15, 88, 90, undefined, MARCHE], ['potager-a', 20, 86, 90, undefined, MARCHE], ['potager-c', 41, 92, 0, undefined, MARCHE],
  ['baquets', 74, 93.6, 0, undefined, MARCHE], ['palanche', 72.9, 94.4, 80, undefined, MARCHE], ['bambou', 9.6, 82.6, 0, undefined, MARCHE], ['bambou', 90.8, 94.6, 40, undefined, MARCHE], ['banian-pot', 57.4, 88, 0, undefined, MARCHE],
  ...([[14, 92.6, 1], [34, 93.4, 0], [40.6, 84, 2], [14, 84, 0], [12.6, 100, 2], [12.6, 104.4, 0], [15, 108.6, 1], [40.6, 108.6, 0], [40.6, 100.4, 2], [88.4, 99.6, 1], [88.6, 108.6, 0]] as const).map(([x, z, k]): Objet => [`potager-${'abc'[k]}`, x, z, 0, undefined, z > 96 ? COUR : MARCHE]),
  // la terrasse du haut : la ferme, le riz qui sèche sur les nattes, le mortier où on le bat
  ['claies-riz', 62, 102, 0, undefined, COUR], ['claies-riz', 68, 104, 4, undefined, COUR], ['claies-riz', 74.6, 102, 355, undefined, COUR], ['mortier-riz', 58.6, 105, 20, undefined, COUR], ['meule', 84, 104, 0, [2.6, 2.6, 2.4], COUR], ['coffre-riz', 79, 107.6, 180, undefined, COUR], ['corbeilles', 70.6, 100, 60, undefined, COUR],
  ['lit', 25.6, 103.4, 90, undefined, COUR], ['fourneau-terre', 32.8, 107.2, 180, undefined, COUR], ['buffet', 25, 101.4, 0, undefined, COUR], ['tabouret-table', 29, 104.4, 0, undefined, COUR], ['linge', 20, 103, 90, undefined, COUR], ['bacs-plantes', 37, 102, 90, undefined, COUR], ['jarres', 36, 106.4, 270, undefined, COUR], ['outils-jardin', 23.5, 104.6, 90, undefined, COUR],

  // La cour. Au milieu, là où brûlait l'encens, on tient conseil, on joue aux dames, on se chauffe.
  ['brule-encens', 50, 136, 0, [2.2, 2.2, 2.6], COUR], ['tambour', 22, 117.4, 0, [1.4, 1.4, 1.8], COUR], ['table-pierre', 42, 140.2, 0, undefined, COUR], ['banian', 37, 139, 40, undefined, COUR], ['banc-ecoute', 55.4, 137, 90, undefined, COUR], ['stele', 60, 133.4, 0, undefined, COUR],
  // ceux arrivés les derniers logent sous des voiles, autour ; on a levé des dalles pour planter
  ['guirlande', 50, 117, 0, undefined, COUR], ['guirlande', 50, 128.6, 0, undefined, COUR], ['guirlande', 50, 144.6, 0, undefined, COUR], ['guirlande', 33, 133.4, 90, undefined, COUR], ['guirlande', 67, 139, 90, undefined, COUR],
  ['abri-toile', 36, 124.4, 90, undefined, COUR], ['nattes', 35.6, 125.4, 90, undefined, COUR], ['malles', 34.8, 122.8, 90, undefined, COUR], ['poste-popote', 37.8, 126.2, 40, undefined, COUR],
  ['abri-toile', 64.4, 146.4, 180, undefined, COUR], ['nattes', 65.4, 147, 0, undefined, COUR], ['valises', 63, 147.2, 20, undefined, COUR], ['tabouret-table', 63.6, 144.8, 30, undefined, COUR],
  ['abri-toile', 35.4, 147.6, 180, undefined, COUR], ['cages', 34, 148.4, 0, undefined, COUR], ['corbeilles', 36.6, 148, 70, undefined, COUR], ['poules', 38.4, 145.4, 20, undefined, COUR],
  ['abri-toile', 63.6, 137.6, 270, undefined, COUR], ['nattes', 64.4, 137, 90, undefined, COUR], ['couture', 63.2, 139, 100, undefined, COUR], ['chaises-bambou', 61.4, 141.4, 240, undefined, COUR],
  ['jardin-cour', 57.4, 126.4, 90, undefined, COUR], ['jardin-cour', 58, 143.6, 90, undefined, COUR], ['jardin-cour', 44, 121, 90, undefined, COUR], ['jardin-cour', 34, 117.6, 0, undefined, COUR], ['jardin-cour', 70, 134.4, 0, undefined, COUR], ['jardin-cour', 25, 134.4, 0, undefined, COUR],
  ['linge-cour', 29, 119, 0, undefined, COUR], ['linge-cour', 72, 116.6, 0, undefined, COUR], ['linge-cour', 44.6, 147.4, 0, undefined, COUR], ['jarres', 38.6, 131.6, 90, undefined, COUR], ['baquets', 66.8, 142.2, 0, undefined, COUR], ['velo', 47, 114.6, 100, undefined, COUR], ['charrette', 56.6, 115.4, 80, undefined, COUR], ['outils-jardin', 27.4, 135.8, 180, undefined, COUR],
  // l'atelier : on y refond le plomb des gouttières en balles
  ['forge', 21, 129.6, 180, undefined, COUR], ['enclume', 22.4, 127.6, 30, undefined, COUR], ['etabli', 24.6, 123, 0, undefined, COUR], ['fourneau-terre', 26.8, 124, 270, undefined, COUR], ['ratelier', 27, 130.2, 180, undefined, COUR], ['estagnons', 19, 125.6, 90, undefined, COUR], ['poste-munitions', 30, 123, 90, undefined, COUR], ['tuiles-plomb', 30.4, 129.6, 0, undefined, COUR],
  // l'infirmerie : trois lits, les herbes qui sèchent au mur
  ['lit', 80, 123, 0, undefined, COUR], ['lit', 80, 126.4, 0, undefined, COUR], ['lit', 77.6, 129.8, 180, undefined, COUR], ['remedes', 75, 122.6, 0, undefined, COUR], ['paravent', 77.6, 125, 90, undefined, COUR], ['cuivres', 73.4, 129.8, 0, undefined, COUR], ['claies-herbes', 70, 121, 0, undefined, COUR], ['claies-herbes', 67.6, 127.6, 90, undefined, COUR], ['baquets', 70.4, 130.6, 0, undefined, COUR],
  // la cuisine commune et sa longue table, dehors
  ['fourneau-brique', 20.6, 145, 180, undefined, COUR], ['cuivres', 23.6, 145.2, 180, undefined, COUR], ['coffre-riz', 19, 141.4, 90, undefined, COUR], ['jarres', 25.4, 139, 0, undefined, COUR], ['table-longue', 32.4, 141.6, 90, [1.2, 4.4, 0.9], COUR], ['fagots', 16.4, 141, 90, undefined, COUR], ['fagots', 16.4, 144, 90, undefined, COUR], ['lampions-table', 32.4, 141.6, 90, undefined, COUR],
  // la marchande : ce que le bateau rapporte de la ville
  ['etal-marchande', 76, 142, 270, undefined, COUR], ['etagere', 80.4, 145.4, 180, undefined, COUR], ['malles', 80.6, 142, 270, undefined, COUR], ['colis', 77.6, 139, 0, undefined, COUR], ['sacs-jute', 78.6, 144.8, 0, undefined, COUR],
  // les charpentiers : ils rebâtissent les portes à chaque calme
  ['pile-planches', 65.4, 118.4, 90, undefined, COUR], ['treteaux', 59.6, 120.4, 0, undefined, COUR], ['copeaux', 60, 122, 0, undefined, COUR], ['planches-kit', 57, 122.4, 30, undefined, COUR], ['porte-en-chantier', 62.6, 124.6, 90, undefined, COUR],
  ['bacs-plantes', 16, 134, 90, undefined, COUR], ['bacs-plantes', 84.4, 134, 90, undefined, COUR], ['banian-pot', 40, 148.6, 0, undefined, COUR], ['banian-pot', 60.6, 149, 90, undefined, COUR], ['camp-sonneur-a', 40.6, 122.4, 200, undefined, COUR], ['mailloches', 40.6, 128.6, 90, undefined, COUR],

  // Les enclos, de part et d'autre de la salle. À l'ouest, le linge et la couture ; à l'est, le bois, l'eau de pluie et la toilette.
  ['couture', 23, 164.4, 70, undefined, COUR], ['couture', 27, 166.2, 250, undefined, COUR], ['vente-tissus', 18, 163, 90, undefined, COUR], ['linge', 21.6, 171.4, 0, undefined, COUR], ['linge', 21.6, 174.6, 0, undefined, COUR], ['linge', 26, 178, 80, undefined, COUR], ['baquets', 24.4, 170.4, 0, undefined, COUR], ['chaises-bambou', 25, 162, 200, undefined, COUR], ['bambou', 16, 184, 0, undefined, COUR], ['bambou', 16.4, 160, 90, undefined, COUR],
  ['fagots', 84, 160, 90, undefined, COUR], ['fagots', 84, 163, 90, undefined, COUR], ['billot', 80.6, 161.6, 20, undefined, COUR], ['jarres', 73, 172, 90, undefined, COUR], ['jarres', 73, 175, 90, undefined, COUR], ['cabine-toilette', 82.6, 170, 270, [2, 3, 2.2], COUR], ['baquets', 79.4, 173, 90, undefined, COUR], ['potager-a', 80, 186, 90, undefined, COUR], ['banian-pot', 74, 186, 0, undefined, COUR], ['banian-pot', 26, 187, 0, undefined, COUR],

  // La grande salle : l'autel au fond, sans aucune statue ; autour, le dortoir de tout le village, une famille par paravent.
  ['autel', 50, 173.4, 180, [4.4, 1.2, 1.3], TERRASSE], ['jarres', 61.4, 158, 270, [1.5, 1.8, 1.2], TERRASSE], ['coffres', 39.6, 158, 0, [2, 1.6, 1.2], TERRASSE], ['ratelier-hallebarde', 38, 169.4, 90, [0.6, 1.8, 2], TERRASSE],
  ['nattes', 40, 161.4, 90, undefined, TERRASSE], ['nattes', 40.4, 166.6, 80, undefined, TERRASSE], ['nattes', 44.6, 172.4, 180, undefined, TERRASSE], ['nattes', 59.8, 162, 270, undefined, TERRASSE], ['nattes', 60, 167, 260, undefined, TERRASSE], ['nattes', 45.6, 160, 90, undefined, TERRASSE], ['nattes', 54.4, 161.4, 270, undefined, TERRASSE], ['nattes', 45.4, 168.4, 90, undefined, TERRASSE], ['nattes', 55, 168, 270, undefined, TERRASSE], ['valises', 43.6, 160.4, 90, undefined, TERRASSE], ['corbeilles', 52.4, 164.6, 30, undefined, TERRASSE], ['menage', 53.8, 171.6, 200, undefined, TERRASSE], ['paravent', 42, 164, 90, undefined, TERRASSE], ['paravent', 58, 164.6, 90, undefined, TERRASSE], ['malles', 61.9, 164.4, 270, undefined, TERRASSE], ['malles', 38, 163.6, 90, undefined, TERRASSE],
  ['socques', 45.8, 157.4, 0, undefined, TERRASSE], ['socques', 54.4, 157.6, 40, undefined, TERRASSE], ['cadres', 56, 172.8, 180, undefined, TERRASSE], ['fourneau-terre', 47.6, 164, 0, undefined, TERRASSE], ['etal-marchande', 60.6, 173.4, 180, undefined, TERRASSE],

  // Le quai. Les rameurs radoubent sous les hangars ; la grue du temple décharge encore ; les barques sont tirées au sec, loin de la route du bateau.
  ['caisses', 34.6, 211.6, 0, [4, 3.1, 1.7], 0], ['sacs-jute', 62.4, 211.4, 0, [2, 1.3, 0.9], 0], ['cordages', 57, 212, 0, undefined, 0], ['grue-bois', 39.6, 213.2, 180, undefined, 0], ['barque', 24, 211.4, 100, [2, 5.4, 1.3], 0], ['barque', 78, 211.4, 80, [2, 5.4, 1.3], 0],
  ['etabli', 28.4, 203.6, 180, undefined, 0], ['pots-peinture', 22, 198.6, 0, undefined, 0], ['pile-planches', 25, 203.9, 0, undefined, 0], ['sechoir-filets', 71, 199.4, 0, undefined, 0], ['nasses', 74, 203.9, 180, undefined, 0], ['tonneaux', 67.8, 199.4, 0, undefined, 0],
  ['sechoir-filets', 72, 209, 10, undefined, 0], ['sechoir-poisson', 65, 212.6, 0, undefined, 0], ['bacs-plantes', 42, 193.3, 0, undefined, 0], ['bacs-plantes', 58, 193.3, 0, undefined, 0], ['valises', 45, 204, 20, undefined, 0], ['valises', 56.6, 203.4, 170, undefined, 0], ['banc-ecoute', 41.6, 202.6, 0, undefined, 0],
]
const solides = OBJETS.flatMap(([, x, z, , emprise, niveau = 0]): Pave[] => (emprise ? [{ type: 'caisse', centre: [x, niveau + emprise[2] / 2, z], taille: [emprise[0], emprise[2], emprise[1]] }] : []))

// --- Le fond des rizières, et autour de tout un mur qu'on ne voit pas ---
const fond: Pave[] = []
for (const [x, z] of RIZIERES) for (let a = x[0]; a < x[1]; a += GRILLE) {
  const b = Math.min(x[1], a + GRILLE)
  for (let c = z[0]; c < z[1]; c += GRILLE) {
    const d = Math.min(z[1], c + GRILLE)
    fond.push({ type: 'fond', centre: [(a + b) / 2, MARCHE - 0.95, (c + d) / 2], taille: [b - a, 1, d - c] })
  }
}
const large: Pave[] = ([[[1, 2], [0, MUR1]], [[98, 99], [0, MUR1]], [[2, 98], [3, 4]], [[7, 8], [MUR1, MUR2]], [[92, 93], [MUR1, MUR2]], [[13, 14], [MUR2, 214]], [[86, 87], [MUR2, 214]], [[13, 87], [214, 215]], [[2, 8], [MUR1, MUR1 + 1]], [[92, 98], [MUR1, MUR1 + 1]], [[8, 14], [MUR2, MUR2 + 1]], [[86, 92], [MUR2, MUR2 + 1]]] as [Bornes, Bornes][]).map(([x, z]) => ({
  type: 'fond', centre: [(x[0] + x[1]) / 2, 8, (z[0] + z[1]) / 2], taille: [x[1] - x[0], 26, z[1] - z[0]], ajoure: true,
}))

const porte = ([a, b]: Bornes, z: number, niveau: number): Volume => ({ centre: [(a + b) / 2, niveau + 1.5, z], taille: [b - a, 3, 0.4] })
/** Les portes à claire-voie : des rondins qui coulissent, on voit et l'on tire au travers. */
const PORTES: Record<string, Volume> = { porteDuFaubourg: porte(PORTE1!, MUR1, 0), poterneDesJardins: porte(POTERNE1!, MUR1, 0), porteDeLaCour: porte(PORTE2!, MUR2, COUR), poterneDeLaCour: porte(POTERNE2!, MUR2, COUR), porteDeLaSalle: porte(PORTE3!, MUR3, TERRASSE) }
const seuil = ({ centre: [x, y, z], taille: [l] }: Volume) => ({ min: [x - l / 2, y - 2, z - 0.7] as [number, number, number], max: [x + l / 2, y - 0.3, z + 0.7] as [number, number, number] })
/** La cloche du temple, sous son portique, à l'entrée de la cour : on la frappe quand on est prêt. */
const CLOCHE: Volume = { centre: [42, COUR + 1.3, 126], taille: [1.6, 2.6, 1.6], lacet: Math.PI }

const [H, T] = [COUR, TERRASSE]
export const SANCTUAIRE: Sanctuaire = {
  salle: { x: [37.4, 62.6], z: [MUR3 + 0.4, 174.6], niveau: TERRASSE },
  coeur: { x: 50, y: TERRASSE, z: 166 },
  front: [{ x: [4, 96], z: [5, 36], niveau: 0 }],
  sortie: { x: 50, y: COUR, z: 117 },
  lignes: [
    { nom: 'jardins', portes: ['porteDuFaubourg', 'poterneDesJardins'], devant: { x: 50, y: 0, z: 53 } },
    { nom: 'cour', portes: ['porteDeLaCour', 'poterneDeLaCour'], devant: { x: 50, y: COUR, z: 102 } },
    { nom: 'salle', portes: ['porteDeLaSalle'], devant: { x: 50, y: COUR, z: 143 } },
  ],
  portes: PORTES,
  escale: { nom: 'temple', lieu: 'le quai du canal', bateau: { x: 50, z: 216.6, cap: Math.PI / 2 }, carre: { x: [46.6, 53.4], z: [209.6, 213.4], niveau: 0 }, route: [[-70, 250], [-20, 238], [18, 221], [36, 216.8], [50, 216.6]], retour: [[50, 216.6], [64, 216.9], [82, 221], [120, 238], [170, 250]] },
  etals: [{ x: [69.4, 72.6], z: [140, 144], niveau: COUR }, { x: [58.6, 61.8], z: [170.6, 173.8], niveau: TERRASSE }],
  hallebarde: { x: 38, z: 169.4, pieds: TERRASSE, haut: 1.2 },
  /** Du quai au premier mur : où le vieux sonneur s'arrête, et ce qu'il y dit. */
  accueil: [
    { x: 53, y: 0, z: 205, phrase: 'arrivee' }, { x: 53, y: COUR, z: 186, phrase: 'village' }, { x: 45.6, y: COUR, z: 129, phrase: 'cloche' }, { x: 46, y: COUR, z: 99, phrase: 'jardins' }, { x: 45.4, y: 0, z: 70, phrase: 'murs' },
  ],
  groupes: [
    { nom: 'les anciens', apport: null, quai: { x: 34, z: 207 }, gens: [
      { nom: 'l’ancien sonneur', x: 40.6, y: H, z: 140, cap: 90, geste: 'assis' }, { nom: 'la vieille batelière', x: 43.4, y: H, z: 140, cap: -90, geste: 'assis' }, { nom: 'le joueur de dames', x: 42, y: H, z: 141.6, cap: 180, geste: 'debout' }] },
    { nom: 'les couturières', apport: null, quai: { x: 40, z: 205.6 }, gens: [
      { nom: 'la couturière', x: 24, y: H, z: 164, cap: 90, geste: 'coud' }, { nom: 'la raccommodeuse', x: 26, y: H, z: 165.4, cap: -120, geste: 'coud' }, { nom: 'la lavandière', x: 21.4, y: H, z: 170, cap: 0, geste: 'etend' }] },
    { nom: 'les rameurs', apport: 'argent', quai: { x: 41, z: 210.4 }, gens: [
      { nom: 'le rameur', x: 33, y: 0, z: 208, cap: 180, geste: 'martele' }, { nom: 'le pêcheur', x: 60, y: 0, z: 213, cap: 0, geste: 'assis' }, { nom: 'le vannier', x: 68, y: 0, z: 207.4, cap: 30, geste: 'coud' }] },
    { nom: 'l’infirmerie', apport: 'gardes', quai: { x: 59.6, z: 205.6 }, gens: [
      { nom: 'la soigneuse', role: 'soigneuse', x: 75, y: H, z: 126, cap: 90, geste: 'remue' }, { nom: 'l’herboriste', x: 70, y: H, z: 119.6, cap: 0, geste: 'etend' }, { nom: 'le blessé', x: 79.6, y: H, z: 124, cap: 0, geste: 'couche' }] },
    { nom: 'les maraîchers', apport: 'soin', quai: { x: 59.4, z: 209.6 }, gens: [
      { nom: 'la maraîchère', x: 16, y: 0, z: 73, cap: 90, geste: 'bine' }, { nom: 'le porteur d’eau', x: 24, y: 0, z: 75, cap: -60, geste: 'bine' }, { nom: 'l’éleveuse de poules', x: 30, y: MARCHE, z: 87, cap: 20, geste: 'seme' }] },
    { nom: 'les riziculteurs', apport: 'soin', quai: { x: 65, z: 208 }, gens: [
      { nom: 'le riziculteur', x: 73.4, y: MARCHE, z: 86, cap: -90, geste: 'bine' }, { nom: 'la repiqueuse', x: 73.6, y: MARCHE, z: 89.4, cap: 90, geste: 'bine' }, { nom: 'la sécheuse de riz', x: 62, y: H, z: 104, cap: 0, geste: 'seme' }] },
    { nom: 'l’atelier', apport: 'munitions', quai: { x: 36, z: 203 }, gens: [
      { nom: 'le forgeron', x: 21, y: H, z: 127, cap: 0, geste: 'martele' }, { nom: 'la fondeuse de balles', x: 24.6, y: H, z: 124.6, cap: 180, geste: 'remue' }, { nom: 'l’armurier', x: 25.4, y: H, z: 129, cap: -90, geste: 'coud' }] },
    { nom: 'les charpentiers', apport: 'portes', quai: { x: 64, z: 203.4 }, gens: [
      { nom: 'le charpentier', x: 58, y: H, z: 119.6, cap: 90, geste: 'martele' }, { nom: 'la scieuse', x: 61, y: H, z: 121.6, cap: -90, geste: 'bine' }, { nom: 'l’apprenti', x: 60.6, y: H, z: 124, cap: 180, geste: 'martele' }] },
  ],
  restent: [{ nom: 'le vieux sonneur', role: 'sonneur', x: 44.4, y: H, z: 126.6, cap: 180, geste: 'debout' }, { nom: 'la marchande', role: 'marchande', x: 74.6, y: H, z: 142, cap: -90, geste: 'debout' }],
  // Leurs trois postes, du premier mur à la grande salle.
  gardes: [
    [[45.7, 1.75, 65.4], [45.7, H + 2.45, 113.4], [45.6, T, 158.4]], [[54.3, 1.75, 65.4], [54.3, H + 2.45, 113.4], [54.4, T, 158.4]], [[25.9, 1.75, 65.4], [32, H + 2.45, 113.6], [41.6, T, 159.6]], [[70, 1.75, 65.6], [72.1, H + 2.45, 113.4], [58.4, T, 159.6]],
    [[38.6, 1.75, 65.6], [39.6, H + 2.45, 113.6], [43.4, T, 164]], [[61.4, 1.75, 65.6], [60.4, H + 2.45, 113.6], [56.6, T, 164]],
  ].map((postes, i) => ({ nom: ['le garde borgne', 'la garde au chapeau', 'l’ancien soldat', 'la tireuse', 'le guetteur', 'le grand garde'][i]!, postes: postes.map(([x, y, z]) => ({ x: x!, y: y!, z: z! })) })),
}

const TABLE = 0.78
const MATERIAUX: Record<string, [number, number, number, number?][]> = {
  faubourg: [[11, 11, 0], [18, 17, 0], [12, 29, 0], [31, 23, 0], [37, 17, 0], [63, 11, 0], [71, 17, 0], [82, 23, 0], [90, 17, 0], [82, 38, 0], [89, 44, 0], [64, 33, 0], [70, 39, 0]],
  jardins: [[10, 66.4, 0], [89, 67, 0], [11, 94, MARCHE], [55, 82, MARCHE], [26, 107, H], [90, 99, H], [12, 110, H]],
  cour: [[19.4, 123.4, H], [80.6, 129.6, H], [19.6, 144.6, H], [80.6, 139.4, H], [16, 116, H], [84, 116, H], [30, 150, H], [70, 150, H]],
  salle: [[61.6, 160.8, T], [38.6, 173.6, T], [33.6, 171, T], [66.4, 159, T], [16, 188, H], [84, 176, H]],
  embarcadere: [[28.6, 199.4, 0], [21.4, 204, 0], [74.6, 199.4, 0], [67.4, 204, 0], [16, 211, 0], [84, 211, 0]],
}
const BIDONS: Record<string, [number, number, number]> = { bidonDeLaRoute: [44.8, 34, 0], bidonDuMarche: [58.6, 41, 0], bidonDesRuines: [26, 46, 0], bidonDuTalus: [57, 98, H], bidonDesTerrasses: [40, 77, 0], bidonDuPerron: [60, 146, H] }
const caisse = (x: number, z: number, niveau: number, lacet: number): Volume => ({ centre: [x, niveau + 0.3, z], taille: [1.1, 0.6, 0.6], lacet })

export const TEMPLE: Decor = {
  nom: 'Temple',
  paves: [...blocs.map((b): Pave => (b.type === 'mur' ? { ...b, aveugle: true } : b)), ...solides, ...fond, ...large],
  dessin: [...blocs, ...solides],
  endroits,
  depart: { x: 50, z: 210 },
  sanctuaire: SANCTUAIRE,
  cloche: CLOCHE,
  emplacements: PORTES,
  surfaces: Object.fromEntries(Object.entries(PORTES).map(([nom, volume]) => [nom, seuil(volume)])),
  bidons: Object.fromEntries(Object.entries(BIDONS).map(([nom, [x, z, y]]) => [nom, { centre: [x, y + 0.45, z], taille: [0.6, 0.9, 0.6] }])),
  caisses: {
    caisse_ferme: { poste: 'temple', volume: caisse(29, 107.2, COUR, Math.PI) },
    caisse_enclos: { poste: 'temple', volume: caisse(78, 184, COUR, Math.PI) },
    caisse_hangar: { poste: 'embarcadere', volume: caisse(73, 204.2, 0, Math.PI) },
  },
  materiaux: Object.fromEntries(Object.entries(MATERIAUX).flatMap(([secteur, places]) => places.map(([x, z, pieds, haut], i) => [`${secteur}_${i + 1}`, { x, z, pieds, secteur, ...(haut && { haut }) }]))),
  atelier: { volume: { centre: [31.4, COUR + TABLE / 2 + 0.085, 134], taille: [2.4, 0.95, 0.8], lacet: Math.PI / 2 }, carre: { x: [32, 34.8], z: [132.6, 135.6], niveau: COUR } },
  aLEcran: { titre: 'Le temple', dans: 'le temple', emplacements: { porteDuFaubourg: 'la porte du faubourg', poterneDesJardins: 'la poterne des jardins', porteDeLaCour: 'la porte de la cour', poterneDeLaCour: 'la poterne de la cour', porteDeLaSalle: 'la porte de la grande salle' } },
  robots: {
    boucle: ([[50, 116, COUR], [40, 119, COUR], [32, 119, COUR], [32, 136, COUR], [40, 145, COUR], [60, 145, COUR], [68, 136, COUR], [68, 118, COUR]] as const).map(([x, z, y]) => ({ x, y, z })),
    // Un par mur, du premier au dernier.
    recoins: [
      { ou: { x: 44.4, y: REMPART - PARAPET, z: 65.4 }, regard: { x: 50, z: 30 }, barricade: [], devant: { x: 50, y: 0, z: 58 } },
      { ou: { x: 44.4, y: COUR + ENCEINTE - PARAPET, z: 113.4 }, regard: { x: 50, z: 90 }, barricade: [], devant: { x: 50, y: COUR, z: 106 } },
      { ou: { x: 50, y: TERRASSE, z: 164 }, regard: { x: 50, z: 140 }, barricade: [], devant: { x: 50, y: TERRASSE, z: 159 } },
    ],
  },
  circuit: () => [{ x: 50, z: 188, sprint: true }, { x: 34, z: 150, sprint: true }, { x: 50, z: 118, sprint: true }, { x: 50, z: 72, sprint: true }, { x: 50, z: 40, sprint: true }],
}

/** Ce que Blender lit pour habiller la carte. */
export const PLAN_DU_TEMPLE = { blocs, objets: OBJETS, portes: PORTES, cloche: CLOCHE, rizieres: RIZIERES, eauDesRizieres: RIZIERE, riviere: RIVIERE, marche: MARCHE, terrasse: TERRASSE, cour: COUR, murs: [MUR1, MUR2, MUR3] }
