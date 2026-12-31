// Le temple sur la colline, le niveau 3 (#123) : une grande salle à garder, au milieu de quatre côtés d'où l'on vient. Posé à la main, en mètres, repère de decor.ts.
// L'embarcadère est à 0, la cour à COUR, la terrasse de la grande salle à TERRASSE. Chaque bloc porte son `habit`, ce que Blender en fait : la carte ne s'écrit qu'ici.
import { creerChantier, type Bornes } from './batir.ts'
import { GRILLE, type Decor, type Lieu, type Pave, type Surface, type Volume } from './decor.ts'
import type { Sanctuaire } from './sanctuaire.ts'

export const [COUR, TERRASSE] = [5, 6]
/** L'étang et la rivière : leur eau ; dans l'étang on a pied. */
export const [ETANG, RIVIERE] = [COUR - 0.25, -0.55]
const PLAFOND = TERRASSE + 4.6
const FAITE = PLAFOND + 3.2
const ENCEINTE = 3.6

const { blocs, endroits, bloc, plancher, mur, garde, rampe, lieuDe } = creerChantier()
const [SALLE, COURS, QUAI, BAMBOUS, EAU, CHANTIER]: Lieu[] = ['la grande salle', 'la cour du temple', 'l’embarcadère', 'la bambouseraie', 'l’étang', 'les échafaudages']
const TOUT = { x: [4, 96] as Bornes, z: [12, 114] as Bornes }

// --- Les sols ---
plancher('terre', TOUT.x, [12, 28], COUR)
plancher('terre', [4, 22], [28, 36], COUR)
plancher('terre', [78, 96], [28, 88], COUR)
plancher('terre', [4, 8], [36, 80], COUR)
plancher('terre', [18, 22], [36, 80], COUR)
plancher('terre', [4, 22], [80, 88], COUR)
plancher('dalles', TOUT.x, [88, 92], COUR)
plancher('dalles', [22, 78], [28, 40], COUR)
plancher('dalles', [22, 32], [40, 70], COUR)
plancher('dalles', [68, 78], [40, 70], COUR)
plancher('dalles', [22, 78], [70, 88], COUR)
plancher('dalles', TOUT.x, [92, 114], 0)
plancher('terrasse', [32, 68], [40, 70], TERRASSE, 1)
for (const [x, z, zone] of [[TOUT.x, [12, 28], 'nord'], [[4, 22], [28, 92], 'ouest'], [[78, 96], [28, 92], 'est'], [[22, 78], [88, 92], 'parvis']] as [Bornes, Bornes, string][])
  lieuDe(x, z, COUR, zone === 'nord' ? CHANTIER! : zone === 'ouest' ? EAU! : zone === 'est' ? BAMBOUS! : COURS!, 'ciel ouvert', zone)
lieuDe([22, 78], [28, 88], COUR, COURS!, 'ciel ouvert', 'cour')
lieuDe(TOUT.x, [92, 114], 0, QUAI!, 'ciel ouvert', 'embarcadere')
lieuDe([32, 68], [40, 70], TERRASSE, SALLE!, 'terrasse', 'terrasse')

// --- La terrasse : quatre volées de marches, une balustrade entre elles ---
for (const [de, a, x] of [[72.4, 70, [44, 56]], [37.6, 40, [43, 57]]] as [number, number, Bornes][]) rampe('marches', 'z', de, a, x, COUR, TERRASSE)
rampe('marches', 'x', 29.6, 32, [50, 58], COUR, TERRASSE)
rampe('marches', 'x', 70.4, 68, [50, 58], COUR, TERRASSE)
for (const [axe, place, de, a] of [['x', 69.9, 32, 44], ['x', 69.9, 56, 68], ['x', 40.1, 32, 43], ['x', 40.1, 57, 68], ['z', 32.1, 40, 50], ['z', 32.1, 58, 70], ['z', 67.9, 40, 50], ['z', 67.9, 58, 70]] as ['x' | 'z', number, number, number][]) garde(axe, place, de, a, TERRASSE)

// --- La grande salle : ouverte au sud entre ses colonnes, deux larges portes à l'est et à l'ouest, deux au nord de part et d'autre de l'autel ---
{
  const [x, z]: [Bornes, Bornes] = [[37, 63], [45, 64]]
  const haut = PLAFOND - TERRASSE
  mur('mur-brique', 'x', z[1], ...x, TERRASSE, haut, [[39, 44], [47, 53], [56, 61]], 0.4, 3.4)
  mur('mur-brique', 'x', z[0], ...x, TERRASSE, haut, [[41, 44], [56, 59]], 0.4, 3)
  mur('mur-brique', 'z', x[0], z[0] + 0.2, z[1] - 0.2, TERRASSE, haut, [[51.5, 56.5]], 0.4, 3)
  mur('mur-brique', 'z', x[1], z[0] + 0.2, z[1] - 0.2, TERRASSE, haut, [[51.5, 56.5]], 0.4, 3)
  const colonne = (cx: number, cz: number) => bloc('colonne', 'pilier', [cx - 0.25, cx + 0.25], [TERRASSE, PLAFOND], [cz - 0.25, cz + 0.25])
  for (const cx of [43.4, 56.6]) for (const cz of [50, 59]) colonne(cx, cz)
  for (const cx of [34.4, 45.4, 54.6, 65.6]) for (const cz of [42.4, 67.6]) colonne(cx, cz)
  // Deux pans de tuiles, où l'on marche ; leur bord dépasse les colonnes.
  rampe('toit', 'z', 41.4, 55, [33.4, 66.6], PLAFOND, FAITE, 0.3)
  rampe('toit', 'z', 68.6, 55, [33.4, 66.6], PLAFOND, FAITE, 0.3)
  // Les pignons, sous les pans.
  for (const px of [37, 63]) for (const [a, b, h] of [[46, 50, 1.1], [50, 60, 2.2], [60, 64, 1.1]] as [number, number, number][]) bloc('pignon', 'mur', [px - 0.2, px + 0.2], [PLAFOND, PLAFOND + h - 0.35], [a, b])
  lieuDe(x, z, TERRASSE, SALLE!, 'couvert', 'salle')
}

// --- L'enceinte et ses quatre portes ; à l'est, deux brèches au ras du sol ---
export const TROUS = [40, 74].map((z) => ({ x: 78, z, axe: 'x' as const, epaisseur: 0.4 }))
{
  const [w, e, n, s] = [22, 78, 28, 88]
  mur('enceinte', 'x', n, w - 0.2, e + 0.2, COUR, ENCEINTE, [[47.5, 52.5]], 0.4, 3)
  mur('enceinte', 'x', s, w - 0.2, e + 0.2, COUR, ENCEINTE, [[47, 53]], 0.4, 3)
  mur('enceinte', 'z', w, n + 0.2, s - 0.2, COUR, ENCEINTE, [[55, 60]], 0.4, 3)
  let de = n + 0.2
  for (const { z } of TROUS) {
    if (z > 60) mur('enceinte', 'z', e, de, z - 0.6, COUR, ENCEINTE, [[55, 60]], 0.4, 3)
    else mur('enceinte', 'z', e, de, z - 0.6, COUR, ENCEINTE, [], 0.4)
    bloc('breche', 'mur', [e - 0.2, e + 0.2], [COUR + 1.15, COUR + ENCEINTE], [z - 0.6, z + 0.6])
    de = z + 0.6
  }
  mur('enceinte', 'z', e, de, s - 0.2, COUR, ENCEINTE, [], 0.4)
}

// --- Les quatre petits bâtiments de la cour : deux portes au moins chacun ---
function pavillon(nom: string, x: Bornes, z: Bornes, portes: { nord?: Bornes[]; sud?: Bornes[]; ouest?: Bornes[]; est?: Bornes[] }) {
  mur('mur-brique', 'x', z[0], x[0], x[1], COUR, 3.4, portes.nord)
  mur('mur-brique', 'x', z[1], x[0], x[1], COUR, 3.4, portes.sud)
  mur('mur-brique', 'z', x[0], z[0] + 0.15, z[1] - 0.15, COUR, 3.4, portes.ouest)
  mur('mur-brique', 'z', x[1], z[0] + 0.15, z[1] - 0.15, COUR, 3.4, portes.est)
  bloc('toit-pavillon', 'dalle', [x[0] - 0.6, x[1] + 0.6], [COUR + 3.4, COUR + 3.7], [z[0] - 0.6, z[1] + 0.6])
  lieuDe(x, z, COUR, COURS!, 'couvert', nom)
}
pavillon('tambour', [26, 34], [76, 83.4], { nord: [[28.6, 31.2]], est: [[78.4, 81]] })
pavillon('atelier', [66, 74], [76, 83.4], { nord: [[68.8, 71.4]], ouest: [[78.4, 81]] })
pavillon('cuisine', [25, 33], [30.4, 36], { sud: [[27.6, 30.2]], est: [[31.6, 34.2]] })
pavillon('reserve', [67, 75], [30.4, 36], { sud: [[69.8, 72.4]], ouest: [[31.6, 34.2]] })

// --- Au nord : l'échafaudage des couvreurs, de la cour au bord du toit, puis la falaise ---
rampe('echafaudage', 'x', 38.4, 47, [36.4, 39], COUR, 8)
plancher('echafaudage', [47, 49.4], [34, 39], 8, 0.2, 'dalle')
rampe('echafaudage', 'x', 49.4, 57, [34, 36.6], 8, PLAFOND + 0.2)
plancher('echafaudage', [57, 60], [34, 41.8], PLAFOND + 0.2, 0.2, 'dalle')
garde('x', 34.1, 47, 49.4, 8, 'garde-bambou')
garde('z', 47.1, 34, 36.4, 8, 'garde-bambou')
garde('z', 59.9, 34, 41.4, PLAFOND + 0.2, 'garde-bambou')
garde('x', 34.1, 57, 60, PLAFOND + 0.2, 'garde-bambou')
lieuDe([47, 60], [34, 41.8], 8, CHANTIER!, 'terrasse', 'echafaudage')
bloc('falaise', 'mur', [3, 97], [-1, 19], [9, 12.4])
bloc('rocher', 'mur', [28, 36], [COUR, 9.4], [12.4, 20])
bloc('rocher', 'mur', [66, 72], [COUR, 8.6], [12.4, 19])
bloc('rocher', 'mur', [84.6, 90], [COUR, 8.6], [22, 27])
bloc('rocher', 'mur', [10, 15.4], [COUR, 8.4], [23, 28.4])

// --- À l'est, les bambous serrés autour de rochers ; à l'ouest, l'étang et son petit pavillon ---
bloc('rocher', 'mur', [85.4, 91], [COUR, 8.4], [40, 46.4])
bloc('rocher', 'mur', [84.6, 89.6], [COUR, 8.6], [66, 72])
for (const z of [36, 80]) garde('x', z, 8, 18, COUR, 'margelle')
garde('z', 8, 36, 80, COUR, 'margelle')
garde('z', 18, 36, 50, COUR, 'margelle')
garde('z', 18, 65, 80, COUR, 'margelle')
bloc('rocher', 'mur', [11, 15], [COUR - 0.6, 7.6], [44, 49])

// --- Au sud : le grand escalier, ses deux rampes de service, le mur de soutènement, deux hangars ---
rampe('escalier', 'z', 106, 92, [44, 56], 0, COUR, 0.3)
rampe('chemin', 'z', 106, 92, [8, 14], 0, COUR, 0.3)
rampe('chemin', 'z', 106, 92, [86, 92], 0, COUR, 0.3)
mur('soutenement', 'x', 92.3, TOUT.x[0], TOUT.x[1], 0, COUR - 0.55, [], 0.4)
for (const x of [44, 56]) for (const [de, a, h] of [[92, 96.7, COUR + 0.6], [96.7, 101.4, 3.9], [101.4, 106, 2.2]] as [number, number, number][]) bloc('limon', 'mur', [x - 0.25, x + 0.25], [0, h], [de, a])
for (const x of [8, 14, 86, 92]) for (const [de, a, h] of [[92.5, 97, 4.6], [97, 101.5, 3], [101.5, 105, 1.4]] as [number, number, number][]) bloc('limon', 'mur', [x - 0.15, x + 0.15], [0, h], [de, a])
for (const [de, a] of [[4, 8], [14, 44], [56, 86], [92, 96]] as Bornes[]) garde('x', 92, de, a, COUR)
for (const [nom, x] of [['hangar-ouest', [20, 30]], ['hangar-est', [70, 80]]] as [string, Bornes][]) {
  mur('mur-planches', 'x', 98, ...x, 0, 3.2, [[x[0] + 3.6, x[0] + 6.4]])
  mur('mur-planches', 'x', 105, ...x, 0, 3.2, [[x[0] + 1, x[0] + 3.6]])
  mur('mur-planches', 'z', x[0], 98.15, 104.85, 0, 3.2, [[100, 102.6]])
  mur('mur-planches', 'z', x[1], 98.15, 104.85, 0, 3.2, [[100, 102.6]])
  bloc('toit-hangar', 'dalle', [x[0] - 0.4, x[1] + 0.4], [3.2, 3.45], [97.6, 105.4])
  lieuDe(x, [98, 105], 0, QUAI!, 'couvert', nom)
}

/**
 * Les objets posés : modèle de Blender, x, z, cap en degrés, et l'emprise au sol (x, z) et la hauteur de ce qui arrête, déjà tournées. Sans emprise, on passe au travers.
 * Aucun à moins de 1,6 m d'un autre obstacle : une brute passe partout.
 */
type Objet = [modele: string, x: number, z: number, cap: number, emprise?: [number, number, number], niveau?: number]
export const OBJETS: Objet[] = [
  // la grande salle : l'autel au nord, sans aucune statue ; de quoi dormir et boire pour ceux qui s'y cachent
  ['autel', 50, 46.2, 0, [4.4, 1.2, 1.3], TERRASSE], ['nattes', 40.6, 47.6, 0, undefined, TERRASSE], ['nattes', 60, 48.4, 90, undefined, TERRASSE], ['nattes', 40.4, 60.6, 0, undefined, TERRASSE],
  ['jarres', 61.4, 61.6, 270, [1.5, 1.8, 1.2], TERRASSE], ['coffres', 39.6, 50, 0, [2, 1.6, 1.2], TERRASSE], ['cloche-temple', 58.6, 60.8, 0, [1.6, 1.6, 2.6], TERRASSE], ['ratelier-hallebarde', 38, 58.4, 90, [0.6, 1.8, 2], TERRASSE],
  // la terrasse et la cour
  ['brule-encens', 50, 77, 0, [2.2, 2.2, 2.6], COUR], ['bacs-plantes', 36, 68.4, 0, [2, 0.8, 0.8], TERRASSE], ['bacs-plantes', 64, 68.4, 0, [2, 0.8, 0.8], TERRASSE],
  ['banian-pot', 40, 80, 0, [1.8, 1.8, 1.4], COUR], ['banian-pot', 60, 80, 0, [1.8, 1.8, 1.4], COUR], ['charrette', 26, 64, 90, [1.6, 3, 1.3], COUR], ['pile-tuiles', 74.4, 46, 90, [1.4, 3, 1.2], COUR], ['pile-tuiles', 64, 32, 0, [3, 1.4, 1.2], COUR],
  ['pile-planches', 37, 31.4, 0, [4, 1.4, 1.2], COUR], ['pile-planches', 73, 64, 90, [1.4, 4, 1.2], COUR], ['jarres', 25.4, 45, 0, [1.8, 1.6, 1.2], COUR], ['tambour', 32, 81.4, 0, [1.4, 1.4, 1.8], COUR],
  // hors de l'enceinte
  ['pile-tuiles', 46, 22, 0, [3, 1.4, 1.2], COUR], ['pile-planches', 57, 20.4, 0, [4, 1.4, 1.2], COUR], ['stele', 24, 90, 0, [1.4, 0.6, 2], COUR], ['stele', 76, 90, 0, [1.4, 0.6, 2], COUR],
  ['bambous', 81.6, 34, 0, [2, 2, 3], COUR], ['bambous', 93, 52, 0, [2, 2, 3], COUR], ['bambous', 82, 78, 0, [2, 2, 3], COUR], ['bambous', 93.4, 62, 0, [2, 2, 3], COUR], ['bambous', 92.6, 82, 0, [2, 2, 3], COUR], ['bambous', 93, 32, 0, [2, 2, 3], COUR],
  // l'embarcadère
  ['caisses', 36, 110, 0, [4, 3, 1.7], 0], ['sacs-jute', 63, 111, 0, [2, 1.2, 0.9], 0], ['tonneaux', 66, 96, 0, [1.9, 1.2, 1.1], 0], ['cordages', 57, 112, 0], ['barque', 72, 117.6, 80], ['barque', 26, 117.4, 96], ['charrette', 40, 98, 0, [3, 1.6, 1.3], 0],
]
const solides = OBJETS.flatMap(([, x, z, , emprise, niveau = 0]): Pave[] => (emprise ? [{ type: 'caisse', centre: [x, niveau + emprise[2] / 2, z], taille: [emprise[0], emprise[2], emprise[1]] }] : []))

// --- Le fond de l'étang, et autour de tout un mur qu'on ne voit pas ---
const fond: Pave[] = []
for (let x = 8; x < 18; x += 5) for (let z = 36; z < 80; z += GRILLE) fond.push({ type: 'fond', centre: [x + 2.5, COUR - 1.1, z + 2], taille: [5, 1, GRILLE] })
const large: Pave[] = ([[[TOUT.x[0] - 1, TOUT.x[0]], TOUT.z], [[TOUT.x[1], TOUT.x[1] + 1], TOUT.z], [TOUT.x, [TOUT.z[1], TOUT.z[1] + 1]]] as [Bornes, Bornes][]).map(([x, z]) => ({ type: 'fond', centre: [(x[0] + x[1]) / 2, 8, (z[0] + z[1]) / 2], taille: [x[1] - x[0], 26, z[1] - z[0]], ajoure: true }))

const porte = (x: number, z: number, large: number, axe: 'x' | 'z'): Volume => ({ centre: [x, COUR + 1.5, z], taille: axe === 'x' ? [large, 3, 0.4] : [0.4, 3, large] })
/** Les portes à claire-voie, une par côté : des rondins qui coulissent, on voit et l'on tire au travers. */
const PORTES: Record<string, Volume> = { porteSud: porte(50, 88, 6, 'x'), porteEst: porte(78, 57.5, 5, 'z'), porteOuest: porte(22, 57.5, 5, 'z'), porteNord: porte(50, 28, 5, 'x') }
const seuil = ({ centre: [x, , z], taille: [l, , p] }: Volume) => {
  const [a, b] = [Math.max(l, 1.4) / 2, Math.max(p, 1.4) / 2]
  return { min: [x - a, COUR - 0.5, z - b] as [number, number, number], max: [x + a, COUR + 1.2, z + b] as [number, number, number] }
}
const zone = (x: Bornes, z: Bornes, niveau = COUR): Surface => ({ x, z, niveau })

export const SANCTUAIRE: Sanctuaire = {
  salle: { x: [37.4, 62.6], z: [45.4, 63.6], niveau: TERRASSE },
  coeur: { x: 50, y: TERRASSE, z: 55 },
  cotes: {
    sud: { ou: 'au sud, par le grand escalier', porte: 'porteSud', clochettes: [50, 3, 96], zones: [zone([5, 43], [93.4, 113], 0), zone([57, 95], [93.4, 113], 0)], sortie: { x: 50, y: COUR, z: 90.4 } },
    est: { ou: 'à l’est, par les bambous', porte: 'porteEst', clochettes: [82, 8, 57.5], zones: [zone([79, 95.4], [29, 90])], sortie: { x: 81, y: COUR, z: 57.5 } },
    ouest: { ou: 'à l’ouest, par l’étang', porte: 'porteOuest', clochettes: [18, 7, 57.5], zones: [zone([4.6, 21.4], [28, 40]), zone([4.6, 21.4], [76, 91.4])], sortie: { x: 20, y: COUR, z: 57.5 } },
    nord: { ou: 'au nord, par les échafaudages', porte: 'porteNord', clochettes: [50, 9, 25], zones: [zone([5, 95], [13, 27])], sortie: { x: 50, y: COUR, z: 25.6 } },
  },
  portes: PORTES,
  // Où les goules de l'étang mettent pied à terre, entre les deux bouts de la margelle.
  berges: [51, 53, 55, 57, 59, 61, 63].map((z) => ({ x: 19, y: COUR, z })),
  escale: { nom: 'temple', lieu: 'l’embarcadère', bateau: { x: 50, z: 116.6, cap: Math.PI / 2 }, carre: { x: [46.6, 53.4], z: [109.6, 113.4], niveau: 0 }, route: [[-70, 150], [-20, 138], [18, 121], [36, 116.8], [50, 116.6]], retour: [[50, 116.6], [64, 116.9], [82, 121], [120, 138], [170, 150]] },
  hallebarde: { x: 38, z: 58.4, pieds: TERRASSE, haut: 1.2 },
  cloche: { x: 57, z: 59.6 },
  survivants: [
    { nom: 'le vieux sonneur', role: 'sonneur', x: 56.8, z: 60.2 }, { nom: 'la soigneuse', role: 'soigneuse', x: 46, z: 48.6 }, { nom: 'le charpentier', role: 'charpentier', x: 41.4, z: 53.6 }, { nom: 'le veilleur', role: 'veilleur', x: 54.6, z: 57.4 },
    { nom: 'la batelière', x: 44.8, z: 52.6 }, { nom: 'le rameur', x: 47.4, z: 51.4 }, { nom: 'la marchande de nattes', x: 53, z: 49 }, { nom: 'le pêcheur', x: 58.6, z: 53 }, { nom: 'la couturière', x: 52.6, z: 52.6 },
    { nom: 'l’ancien sonneur', x: 42, z: 57.4 }, { nom: 'le vannier', x: 45.8, z: 58.4 }, { nom: 'la cuisinière', x: 60, z: 50.6 }, { nom: 'le porteur d’eau', x: 49, z: 60 }, { nom: 'la raccommodeuse', x: 55.4, z: 50 },
  ],
}

const TABLE = 0.78
const MATERIAUX: Record<string, [number, number, number, number?][]> = {
  salle: [[61.6, 46.4, TERRASSE], [38.6, 62.6, TERRASSE], [46.6, 46.2, TERRASSE], [33.6, 60, TERRASSE], [66.4, 48, TERRASSE]],
  cour: [[27.4, 82, COUR], [33, 77.4, COUR], [72.6, 77.4, COUR], [26.4, 31.6, COUR], [31.8, 35, COUR], [68.4, 35, COUR], [73.8, 31.6, COUR], [24, 86.4, COUR], [76, 86.4, COUR], [76.4, 50, COUR], [24, 50.4, COUR]],
  dehors: [[80, 88.6, COUR], [92.6, 44, COUR], [94, 70, COUR], [6, 82, COUR], [6, 60, COUR], [20, 32, COUR], [40, 14.6, COUR], [62, 16, COUR], [92, 16, COUR]],
  embarcadere: [[28.6, 99.4, 0], [21.4, 104, 0], [78.6, 99.4, 0], [71.4, 104, 0], [34, 94, 0], [84, 110, 0], [16, 110, 0]],
}
const BIDONS: Record<string, [number, number, number]> = { bidonDuParvis: [58, 90.2, COUR], bidonDesBambous: [84, 60, COUR], bidonDeLaBerge: [20, 66.6, COUR], bidonDuChantier: [54.6, 24, COUR], bidonDuQuai: [60, 98, 0], bidonDesHangars: [33, 104, 0] }
const caisse = (x: number, z: number, niveau: number, lacet: number): Volume => ({ centre: [x, niveau + 0.3, z], taille: [1.1, 0.6, 0.6], lacet })

export const TEMPLE: Decor = {
  nom: 'Temple',
  paves: [...blocs.map((b): Pave => (b.type === 'mur' ? { ...b, aveugle: true } : b)), ...solides, ...fond, ...large],
  dessin: [...blocs, ...solides],
  endroits,
  depart: { x: 50, z: 108 },
  sanctuaire: SANCTUAIRE,
  trous: TROUS.map(({ x, z, axe, epaisseur }) => ({ x, z, axe, epaisseur, pieds: COUR })),
  emplacements: PORTES,
  surfaces: Object.fromEntries(Object.entries(PORTES).map(([nom, volume]) => [nom, seuil(volume)])),
  bidons: Object.fromEntries(Object.entries(BIDONS).map(([nom, [x, z, y]]) => [nom, { centre: [x, y + 0.45, z], taille: [0.6, 0.9, 0.6] }])),
  caisses: {
    caisse_tambour: { poste: 'temple', volume: caisse(29, 82.7, COUR, Math.PI) },
    caisse_reserve: { poste: 'temple', volume: caisse(73.4, 35.2, COUR, Math.PI) },
    caisse_hangar: { poste: 'embarcadere', volume: caisse(77, 104.2, 0, Math.PI) },
  },
  materiaux: Object.fromEntries(Object.entries(MATERIAUX).flatMap(([secteur, places]) => places.map(([x, z, pieds, haut], i) => [`${secteur}_${i + 1}`, { x, z, pieds, secteur, ...(haut && { haut }) }]))),
  atelier: { volume: { centre: [72.9, COUR + TABLE / 2 + 0.085, 80.6], taille: [2.4, 0.95, 0.8], lacet: -Math.PI / 2 }, carre: { x: [69.6, 72.4], z: [79.2, 82.2], niveau: COUR } },
  aLEcran: { titre: 'Le temple', dans: 'le temple', emplacements: { porteSud: 'la porte sud', porteEst: 'la porte est', porteOuest: 'la porte ouest', porteNord: 'la porte nord' } },
  robots: {
    boucle: ([[50, 73.6, COUR], [62, 73.6, COUR], [73, 72, COUR], [73, 54, COUR], [73, 41, COUR], [62, 38, COUR], [50, 54, TERRASSE], [40, 41.4, TERRASSE], [34, 34, COUR], [27, 40, COUR], [27, 54, COUR], [27, 72, COUR], [38, 73.6, COUR]] as const).map(([x, z, y]) => ({ x, y, z })),
    recoins: [
      { ou: { x: 50, y: TERRASSE, z: 56 }, regard: { x: 50, z: 70 }, barricade: [], devant: { x: 50, y: TERRASSE, z: 62 } },
      { ou: { x: 48, y: TERRASSE, z: 56 }, regard: { x: 34, z: 54 }, barricade: [], devant: { x: 50, y: TERRASSE, z: 62 } },
    ],
  },
  circuit: () => [{ x: 50, z: 96, sprint: true }, { x: 50, z: 80, sprint: true }, { x: 50, z: 55, sprint: true }, { x: 73, z: 54, sprint: true }, { x: 73, z: 73, sprint: true }],
}

/** Ce que Blender lit pour habiller la carte. */
export const PLAN_DU_TEMPLE = { blocs, objets: OBJETS, portes: PORTES, trous: TROUS, etang: ETANG, riviere: RIVIERE, terrasse: TERRASSE, cour: COUR }
