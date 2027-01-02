// Le quartier de Xiguan en blocs, bâti à partir du plan du porteur : docs/carte/Xiguan.json, dont les `parts` font foi.
// Rien n'est recopié à la main : une retouche du plan se reporte au chargement, et un plan que ce fichier ne sait pas lire
// l'arrête par une erreur. Le repère du plan est celui de decor.ts : origine au nord-ouest, x vers l'est, z vers le sud, en mètres.
//
// Les écarts que ce fichier impose au plan (spec E4, « Écarts » ; ceux qui attendent une réponse du porteur n'y sont pas encore) :
// - un escalier se dessine avec ses marches, et se monte par une rampe posée sur leurs nez (docs/recherche/bibliotheques.md, « Rapier ») ;
// - les sols, dalles, caisses et étals sont découpés en pavés de 4 m au plus, sans changer de forme (docs/recherche/bibliotheques.md, « Rapier ») ;
//   les rampes restent d'une pièce (mesuré : le joueur ne s'y enfonce pas) ;
// - le sol du plan n'a pas de bord : un mur de pourtour d'un mètre d'épaisseur, aussi haut que le plus haut mur du plan, ferme
//   chaque bord que le plan laisse ouvert ; il est dessiné en sombre, sauf le long du canal, où il ne se dessine pas ;
// - les marches ne sont pas orange mais beiges : l'orange est réservé aux interactions (GDD § 1).
// shortcut: un escalier ne se lit que s'il monte vers le nord, et une marche se reconnaît à son nom `<escalier>_<rang>` ; un plan
// qui fait autrement est refusé par une erreur, à étendre le jour où le porteur en dessine un.
// shortcut: le pourtour ne ferme que les bords du sol du rez-de-chaussée, et tout mur du plan y compte comme une fermeture quelle
// que soit sa hauteur ; les bords d'étage restent ceux du plan. À revoir si les mesures de la carte (C11, C37) trouvent une sortie.
import { PISTOLET } from './arme.ts'
import planDuPorteur from '../../docs/carte/Xiguan.json' with { type: 'json' }
import objetsDuDecor from '../../outils/blender/decor/emplacements.json' with { type: 'json' }
import { GRILLE, type Boite, type Decor, type Endroit, type Fermeture, type Lieu, type LieuDuTemple, type LieuDuVillage, type Nature, type Passage, type Pave, type Scelle, type SorteDeFermeture, type Surface, type TypePave, type Volume, type ZoneOuvrable } from './decor.ts'
import { RAYON_LARGE } from './navigation.ts'

export type Plan = typeof planDuPorteur
type Bloc = Plan['parts'][number]

/** Ce que devient chaque sorte de bloc du plan, et si le joueur marche dessus. */
const SORTES: Record<string, { type: TypePave; porte?: true; dessinSeul?: true }> = {
  open: { type: 'sol', porte: true },
  street: { type: 'sol', porte: true },
  floor: { type: 'sol', porte: true }, // 'dalle' à l'étage
  deck: { type: 'dalle', porte: true },
  bridge: { type: 'dalle', porte: true },
  step: { type: 'marche', porte: true },
  crate: { type: 'caisse', porte: true },
  stall: { type: 'etal', porte: true },
  wall: { type: 'mur' },
  rail: { type: 'garde-corps' },
  trunk: { type: 'pilier' },
  post: { type: 'pilier' },
  canopy: { type: 'feuillage' },
  water: { type: 'eau', dessinSeul: true },
  // Les toits et plafonds des retouches : le plan n'en a pas.
  roof: { type: 'dalle', porte: true },
}
export const TEINTE_MARCHE = '#c9b68f'
const TEINTE_TOIT = '#d9d2c2'
const TEINTE_POURTOUR = '#59656b'
const EPAISSEUR_POURTOUR = 1
/** Un escalier est ouvert dessous (porteur, 2026-12-26) : l'épaisseur de sa volée, à la verticale, et ses deux rambardes, posées sur ses bords.
 * Elles partent un mètre après le pied : couchées dans la pente, elles en dépasseraient, et fermeraient à D le tour du pied. */
const [VOLEE, RAMBARDE] = [0.3, { haut: 1.05, epaisseur: 0.1, retrait: 1 }]

const pave = (type: TypePave, min: number[], taille: number[], teinte?: string): Pave => ({
  type,
  centre: [min[0]! + taille[0]! / 2, min[1]! + taille[1]! / 2, min[2]! + taille[2]! / 2],
  taille: [taille[0]!, taille[1]!, taille[2]!],
  ...(teinte && { teinte }),
})

/** Le même pavé en morceaux égaux de 4 m au plus, vus de dessus. */
function decoupe(p: Pave): Pave[] {
  const [nx, nz] = [Math.ceil(p.taille[0] / GRILLE - 1e-9), Math.ceil(p.taille[2] / GRILLE - 1e-9)]
  const [dx, dz] = [p.taille[0] / nx, p.taille[2] / nz]
  const morceaux: Pave[] = []
  for (let i = 0; i < nx; i++)
    for (let k = 0; k < nz; k++)
      morceaux.push({ ...p, centre: [p.centre[0] - p.taille[0] / 2 + (i + 0.5) * dx, p.centre[1], p.centre[2] - p.taille[2] / 2 + (k + 0.5) * dz], taille: [dx, p.taille[1], dz] })
  return morceaux
}

const proche = (a: number, b: number) => Math.abs(a - b) < 1e-3

/**
 * Les pavés de collision d'un escalier : une rampe posée sur les nez de ses marches, rien dessous, une rambarde inclinée de chaque
 * côté, et sa dernière marche, qui est au niveau de l'étage. Le plan dit que ses escaliers montent vers le nord, marches égales :
 * un escalier fait autrement arrête le chargement.
 */
function rampe(id: string, marches: Bloc[]): Pave[] {
  const [premiere, derniere] = [marches[0]!, marches.at(-1)!]
  const giron = premiere.size[2]!
  const dessus = (m: Bloc) => m.min[1]! + m.size[1]!
  const hauteur = dessus(premiere)
  for (const [rang, m] of marches.entries()) {
    const attendu = proche(m.min[0]!, premiere.min[0]!) && proche(m.size[0]!, premiere.size[0]!)
      && proche(dessus(m), (rang + 1) * hauteur) && proche(m.size[2]!, giron) && proche(m.min[2]!, premiere.min[2]! - rang * giron)
    if (!attendu) throw new Error(`Plan : la marche ${m.id} de l'escalier ${id} n'est pas une marche égale aux autres, qui monte vers le nord.`)
  }
  const angle = Math.atan2(hauteur, giron)
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  // La ligne des nez : du sol, un giron avant la première marche, au nez de la dernière, qui est à l'étage.
  const [zBas, zHaut, haut] = [premiere.min[2]! + 2 * giron, derniere.min[2]! + giron, dessus(derniere)]
  const [ouest, largeur] = [premiere.min[0]!, premiere.size[0]!]
  /** Un pavé couché sur la ligne des nez, son milieu `ecart` mètres au-dessus d'elle à l'équerre, et qui part `retrait` mètres après son pied. */
  const incline = (type: TypePave, x: number, large: number, epaisseur: number, ecart: number, retrait = 0): Pave => ({
    type,
    centre: [x, haut / 2 + ecart * cos + (retrait / 2) * sin, (zBas + zHaut) / 2 + ecart * sin - (retrait / 2) * cos],
    taille: [large, epaisseur, (zBas - zHaut) / cos - retrait],
    penteNord: angle,
    ...(type === 'garde-corps' && { ajoure: true }),
  })
  const bord = RAMBARDE.epaisseur / 2
  return [
    incline('rampe', ouest + largeur / 2, largeur, VOLEE * cos, (-VOLEE * cos) / 2),
    ...[ouest + bord, ouest + largeur - bord].map((x) => incline('garde-corps', x, RAMBARDE.epaisseur, RAMBARDE.haut * cos, (RAMBARDE.haut * cos) / 2, RAMBARDE.retrait)),
    ...decoupe(pave('dalle', derniere.min, derniere.size)),
  ]
}

/**
 * Les murs de pourtour : un par bord du sol que le plan laisse ouvert sur le vide, posé hors du sol. Le long de l'eau il ne se
 * dessine pas : le canal reste en vue, et personne n'y tombe pour reparaître au départ.
 */
function pourtour(blocs: Bloc[], hauteur: number): { paves: Pave[]; dessin: Pave[] } {
  const sols = blocs.filter((b) => b.level === 0 && SORTES[b.kind]!.type === 'sol')
  const murs = blocs.filter((b) => b.level === 0 && b.kind === 'wall')
  const eaux = blocs.filter((b) => b.kind === 'water')
  const dans = (b: Bloc, x: number, z: number) => x > b.min[0]! && x < b.min[0]! + b.size[0]! && z > b.min[2]! && z < b.min[2]! + b.size[2]!
  // Les coupes : entre deux coupes voisines, rien ne change, ni le sol ni les murs.
  const coupes = (axe: 0 | 2) => [...new Set([...sols, ...murs].flatMap((b) => [b.min[axe]!, b.min[axe]! + b.size[axe]!]))].sort((a, b) => a - b)
  const [xs, zs] = [coupes(0), coupes(2)]
  const sol = (i: number, k: number) => i >= 0 && k >= 0 && i < xs.length - 1 && k < zs.length - 1 && sols.some((b) => dans(b, (xs[i]! + xs[i + 1]!) / 2, (zs[k]! + zs[k + 1]!) / 2))
  const paves: Pave[] = []
  const dessin: Pave[] = []
  const fermer = (x: [number, number], z: [number, number]) => {
    const [mx, mz] = [(x[0] + x[1]) / 2, (z[0] + z[1]) / 2]
    const mur = pave('mur', [x[0], 0, z[0]], [x[1] - x[0], hauteur, z[1] - z[0]], TEINTE_POURTOUR)
    paves.push(mur)
    if (!eaux.some((b) => dans(b, mx, mz))) dessin.push(mur)
  }
  const E = EPAISSEUR_POURTOUR
  for (let i = 0; i < xs.length - 1; i++)
    for (let k = 0; k < zs.length - 1; k++) {
      if (!sol(i, k)) continue
      const [x, z]: [[number, number], [number, number]] = [[xs[i]!, xs[i + 1]!], [zs[k]!, zs[k + 1]!]]
      // Un bord est déjà fermé si un mur du plan le longe en son milieu : à cheval sur le bord, ou posé juste dehors.
      const ouvert = (bx: number, bz: number, nx: number, nz: number) => ![0, 0.01].some((e) => murs.some((b) => dans(b, bx + nx * e, bz + nz * e)))
      if (!sol(i, k - 1) && ouvert((x[0] + x[1]) / 2, z[0], 0, -1)) fermer(x, [z[0] - E, z[0]])
      if (!sol(i, k + 1) && ouvert((x[0] + x[1]) / 2, z[1], 0, 1)) fermer(x, [z[1], z[1] + E])
      if (!sol(i - 1, k) && ouvert(x[0], (z[0] + z[1]) / 2, -1, 0)) fermer([x[0] - E, x[0]], z)
      if (!sol(i + 1, k) && ouvert(x[1], (z[0] + z[1]) / 2, 1, 0)) fermer([x[1], x[1] + E], z)
    }
  return { paves, dessin }
}

/**
 * Le partage du quartier entre les quatre lieux du GDD (§ 6), fixé par la spec de E4 (« Lieux », par les noms du plan) :
 * chaque groupe de sols du plan (ses blocs s'appellent `<groupe>_<rang>`), chaque rue et chaque pont appartient à un lieu.
 */
export const LIEUX: Record<Exclude<Lieu, LieuDuVillage | LieuDuTemple>, string[]> = {
  'quai et halle aux poissons': ['quai', 'depot', 'toit', 'poisson', 'street_0', 'street_1', 'street_2', 'street_3', 'street_7', 'Nord'],
  'place du marché': ['place', 'resto', 'hotel', 'chambres', 'terrasse', 'street_8', 'street_9', 'street_10'],
  'cour au banian': ['cour', 'atelier', 'logis', 'etage', 'balcon', 'street_5'],
  'marché et mezzanine': ['marche', 'mezz', 'Ouest', 'Est', 'street_4', 'street_6'],
}
/**
 * La nature d'un sol du plan, par sa sorte.
 * Un sol de bâtiment (`floor`) est couvert : le plan n'a pas de toits, les retouches les posent.
 */
const NATURES: Record<string, Nature> = { floor: 'couvert', open: 'ciel ouvert', street: 'rue', bridge: 'pont', deck: 'terrasse' }

/** Le décor d'un plan : ses pavés de collision, son dessin, bloc pour bloc celui du plan, et ses endroits. Sans départ : le plan n'en fixe pas. */
export function decorDuPlan(plan: Plan): Pick<Decor, 'paves' | 'dessin' | 'endroits'> {
  const paves: Pave[] = []
  const dessin: Pave[] = []
  const endroits: Endroit[] = []
  const rambardes: Pave[] = []
  const escaliers = new Map(plan.stairs.map((e) => [e.id, [] as Bloc[]]))
  for (const bloc of plan.parts) {
    if ([...bloc.min, ...bloc.size].filter(Number.isFinite).length !== 6) throw new Error(`Plan : le bloc ${bloc.id} n'a pas ses six cotes.`)
    const sorte = SORTES[bloc.kind]
    if (!sorte) throw new Error(`Plan : le bloc ${bloc.id} est d'une sorte inconnue, « ${bloc.kind} ».`)
    const type = bloc.kind === 'floor' && bloc.level > 0 ? 'dalle' : sorte.type
    const teinte = bloc.kind === 'step' ? TEINTE_MARCHE : bloc.kind === 'roof' ? TEINTE_TOIT : (plan.colors as Record<string, string>)[bloc.kind]
    const p = pave(type, bloc.min, bloc.size, teinte)
    // Dessinée en deux lisses de bois (outils/blender/decor/quartier.py) ; plus haut que 1,1 m, un parapet maçonné, plein.
    if (bloc.kind === 'rail' && bloc.size[1]! <= 1.1) p.ajoure = true
    dessin.push(p)
    const nature = NATURES[bloc.kind]
    if (nature) {
      const zone = /^street_\d+$/.test(bloc.id) ? bloc.id : bloc.id.replace(/_\d+$/, '')
      const lieu = (Object.keys(LIEUX) as (keyof typeof LIEUX)[]).find((nom) => LIEUX[nom].includes(zone))
      if (!lieu) throw new Error(`Plan : le sol ${bloc.id} n'appartient à aucun lieu.`)
      const [x, y, z] = bloc.min as [number, number, number]
      endroits.push({ x: [x, x + bloc.size[0]!], z: [z, z + bloc.size[2]!], niveau: y + bloc.size[1]!, lieu, nature, zone })
    }
    // Une marche est le bloc `<escalier>_<rang>` ; tout autre bloc de la sorte « step » est un palier, un bloc plein.
    const marche = bloc.kind === 'step' ? /^(.+)_(\d+)$/.exec(bloc.id) : null
    if (marche && escaliers.has(marche[1]!)) escaliers.get(marche[1]!)![Number(marche[2])] = bloc
    else if (!sorte.dessinSeul) paves.push(...(sorte.porte ? decoupe(p) : [p]))
  }
  for (const [id, marches] of escaliers) {
    if (marches.length !== plan.stairs.find((e) => e.id === id)!.steps || marches.includes(undefined as never)) throw new Error(`Plan : l'escalier ${id} n'a pas ses ${plan.stairs.find((e) => e.id === id)!.steps} marches, numérotées de 0 sans trou.`)
    const volee = rampe(id, marches)
    paves.push(...volee)
    rambardes.push(...volee.filter((p) => p.type === 'garde-corps'))
  }
  // Aussi haut que le plus haut mur du plan : de l'étage, un saut passe par-dessus un mur du rez-de-chaussée.
  const bords = pourtour(plan.parts, Math.max(...plan.parts.filter((b) => b.kind === 'wall').map((b) => b.min[1]! + b.size[1]!)))
  return { paves: [...paves, ...bords.paves], dessin: [...dessin, ...rambardes, ...bords.dessin], endroits }
}

export const PLAN: Plan = planDuPorteur

type Cotes = [number, number, number]
const ETAGE = 4.5
/** L'épaisseur d'un plancher du plan, sous l'étage, et la hauteur de ses murs d'étage. */
const [PLANCHER, MUR_HAUT] = [0.32, 3.4]
const SOUS_PLANCHER = ETAGE - PLANCHER
const piece = (id: string, kind: string, min: Cotes, size: Cotes): Bloc => ({ id, level: min[1] > 2 ? 1 : 0, kind, min, size })
const murHaut = (id: string, x: number, z: number, large: number, long: number) => piece(id, 'wall', [x, ETAGE, z], [large, MUR_HAUT, long])
const gardeCorps = (id: string, x: number, z: number, large: number, long: number, haut = 1.05) => piece(id, 'rail', [x, ETAGE, z], [large, haut, long])
const poteau = (id: string, x: number, z: number, cote: number, haut = SOUS_PLANCHER, bas = 0) => piece(id, 'post', [x, bas, z], [cote, haut, cote])
/** À la taille du modèle « etal-carrele » (outils/blender/decor/quartier.py), autour de son milieu. */
const etalCarrele = (id: string, x: number, z: number) => piece(id, 'stall', [x - 1.5, 0, z - 0.55], [3, 0.92, 1.1])
const toit = (id: string, bas: number, x: [number, number], z: [number, number]) => piece(id, 'roof', [x[0], bas, z[0]], [x[1] - x[0], PLANCHER, z[1] - z[0]])
/** Le plancher mené jusqu'au nu extérieur du mur du bas, là où aucun mur d'étage ne le fait : le seuil d'une brèche, un bord ouvert. */
const seuil = (id: string, x: number, z: number, large: number, long: number) => piece(id, 'wall', [x, SOUS_PLANCHER - 0.01, z], [large, PLANCHER + 0.01, long])

/**
 * La planche des logements au marché : son bord nord, sa largeur (deux planches côte à côte : une brute fait 1,4 m de large
 * et doit y passer, comme par les deux fenêtres) et son épaisseur.
 */
const PLANCHE = { z: 54.4, large: 1.6, epaisseur: 0.12 }
/**
 * Les trois traversées sont tombées (#113) : il en reste un moignon de chaque côté, et le joueur refait la travée du milieu avec du bois. Ce que chaque moignon avance
 * au-dessus du vide règle le saut : au sprint, le pont de l'auberge se franchit ; les deux autres demandent l'élan de plusieurs sauts enchaînés.
 */
const MOIGNON = { Nord: 0.7, Ouest: 0.6, Est: 1.6 }
const moignons = (id: keyof typeof MOIGNON, x: [number, number], z: [number, number], enX: boolean, epaisseur = PLANCHER): Bloc[] => {
  const long = MOIGNON[id]
  const bout = (rang: number, dx: [number, number], dz: [number, number]) => piece(`${id}_${rang}`, 'bridge', [dx[0], ETAGE - epaisseur, dz[0]], [dx[1] - dx[0], epaisseur, dz[1] - dz[0]])
  return enX ? [bout(0, [x[0], x[0] + long], z), bout(1, [x[1] - long, x[1]], z)] : [bout(0, x, [z[0], z[0] + long]), bout(1, x, [z[1] - long, z[1]])]
}
const PONTS = { Nord: { x: [57, 63], z: [32, 42] }, Ouest: { x: [31.21, 41], z: [PLANCHE.z, PLANCHE.z + PLANCHE.large] }, Est: { x: [79, 89], z: [69, 75] } } satisfies Record<string, { x: [number, number]; z: [number, number] }>

/**
 * Les escaliers du plan font 5 à 8 m de large : « beaucoup trop larges, ça fait des blocs de béton » (porteur, 2026-12-26). Chacun garde
 * son milieu et prend cette largeur, rambardes comprises : deux ennemis s'y croisent, une brute y passe. Ses bords ouest et est.
 */
const LARGEUR_ESCALIER = 2.6
const BORDS = Object.fromEntries(PLAN.stairs.map((e) => [e.id, [e.rect[0]! + (e.rect[2]! - LARGEUR_ESCALIER) / 2, e.rect[0]! + (e.rect[2]! + LARGEUR_ESCALIER) / 2]])) as Record<'A' | 'B' | 'C' | 'D', [number, number]>
/** Ce qu'une marche dépasse sous celle d'avant : l'épaisseur de la volée qu'on voit. */
const SOUS_LA_MARCHE = 0.06

/**
 * Les petits trous (#91), au bas de six murs du plan : où est leur milieu, le long du mur, leur largeur et leur hauteur. On y passe accroupi.
 * Trois passages de contrebande mènent du quai aux maisons, un quatrième à la halle ; les deux larges sont des pans de mur tombés.
 */
const CONTREBANDE = { large: 1, haut: 1 }
const MUR_TOMBE = { large: 2, haut: 1.1 }
const TROUS: Record<string, { au: number; large: number; haut: number }> = {
  wall_22: { au: 8, ...CONTREBANDE },
  wall_28: { au: 10, ...CONTREBANDE },
  wall_53: { au: 29, ...CONTREBANDE },
  wall_40: { au: 92, ...CONTREBANDE },
  wall_37: { au: 29, ...MUR_TOMBE },
  wall_66: { au: 60, ...MUR_TOMBE },
}
/**
 * Les fenêtres d'étage ouvertes sur la rue (#105), là où le joueur aime se retrancher : l'échafaudeur y grimpe, la goule n'y saute pas, faute
 * de hauteur. Où est leur milieu, le long du mur ; toutes ont ces cotes, celles des fenêtres à verres de l'étage.
 */
const FENETRE = { large: 2, appui: 0.9, haut: 2.5 }
const FENETRES: Record<string, number> = {
  wall_259: 47.2,
  wall_247: 46.3,
  wall_234: 71.5,
  wall_236_1: 62.3,
}
/**
 * Un mur percé : `<mur>` avant le trou, `<mur>_1` après, et `<mur>_trou`, le linteau au-dessus, d'après lequel le décor dessine le trou.
 * Une fenêtre : `<mur>` avant, `<mur>_2` après, `<mur>_allege` dessous et `<mur>_fenetre` au-dessus.
 */
function percer(mur: Bloc): Bloc[] {
  const fenetre = FENETRES[mur.id]
  const trou = fenetre ? { au: fenetre, large: FENETRE.large, haut: FENETRE.haut } : TROUS[mur.id]
  if (!trou) return [mur]
  const long = mur.size[0]! > mur.size[2]! ? 0 : 2
  const [de, a] = [trou.au - trou.large / 2, trou.au + trou.large / 2]
  const morceau = (id: string, debut: number, fin: number, bas = 0): Bloc => {
    const [min, size] = [[...mur.min], [...mur.size]]
    min[long] = debut
    size[long] = fin - debut
    min[1]! += bas
    size[1]! -= bas
    return { ...mur, id, min, size }
  }
  const [debut, fin] = [mur.min[long]!, mur.min[long]! + mur.size[long]!]
  if (fenetre) {
    const allege = morceau(`${mur.id}_allege`, de, a)
    allege.size[1] = FENETRE.appui
    return [morceau(mur.id, debut, de), morceau(`${mur.id}_2`, a, fin), allege, morceau(`${mur.id}_fenetre`, de, a, trou.haut)]
  }
  return [morceau(mur.id, debut, de), morceau(`${mur.id}_1`, a, fin), morceau(`${mur.id}_trou`, de, a, trou.haut)]
}

/**
 * Les retouches du plan, après l'essai du porteur du 2026-12-25 (« réfléchis d'un point de vue architectural sur pourquoi les
 * choses sont là ») : les blocs du plan qu'elles remplacent, par leur nom (une liste vide : le bloc est retiré)…
 */
const REFAITS: Record<string, Bloc[]> = {
  // Les logements hauts sont un appartement (porteur, 2026-12-25) : pas de balcon ni de pont. La dalle de 13 m sur 10, ses murs
  // posés sur le vide et le pont de 6 m disparaissent ; une planche jetée d'une fenêtre de sa façade est, par-dessus la rue, mène
  // à la mezzanine du marché, sans poteau ni garde-corps. Sa baie sud, qui donnait sur le balcon, garde un garde-corps.
  balcon_0: [],
  wall_252: [],
  wall_248: [],
  rail_251: [],
  rail_225: [],
  rail_226: [],
  wall_247: [murHaut('wall_247', 30.79, 41, 0.42, PLANCHE.z - 41), murHaut('wall_247_1', 30.79, PLANCHE.z + PLANCHE.large, 0.42, 59 - PLANCHE.z - PLANCHE.large)],
  Ouest: moignons('Ouest', PONTS.Ouest.x, PONTS.Ouest.z, true, PLANCHE.epaisseur),
  Nord: moignons('Nord', PONTS.Nord.x, PONTS.Nord.z, false),
  Est: moignons('Est', PONTS.Est.x, PONTS.Est.z, true),
  rail_228: [],
  rail_229: [],
  rail_231: [],
  rail_232: [],
  // Le mur ouest de la mezzanine s'ouvre devant la planche et se referme sur l'ancienne ouverture du pont.
  wall_236: [murHaut('wall_236', 40.79, 42, 0.42, PLANCHE.z - 42), murHaut('wall_236_1', 40.79, PLANCHE.z + PLANCHE.large, 0.42, 67 - PLANCHE.z - PLANCHE.large)],
  // La terrasse de l'auberge : ses murs sans rien dessous deviennent des garde-corps.
  wall_259: [murHaut('wall_259', 88.79, 45, 0.42, 20), gardeCorps('rail_259', 88.79, 65, 0.42, 4, 1.15)],
  wall_260: [gardeCorps('rail_260', 88.79, 75, 0.42, 2, 1.15)],
  wall_265: [gardeCorps('rail_265', 101.79, 70, 0.42, 7, 1.15)],
  // Le palier de la terrasse était un cube de béton de 4,5 m : c'est un plancher sur poteaux, on passe dessous (porteur, 2026-12-26).
  B_landing: [piece('B_landing', 'step', [102, SOUS_PLANCHER, 65], [6, PLANCHER, 5])],
  // L'étage se referme autour des escaliers étroits, dans les logements et sur le toit-terrasse.
  etage_2: [piece('etage_2', 'floor', [6, SOUS_PLANCHER, 45], [BORDS.C[0] - 6, PLANCHER, 11])],
  etage_3: [piece('etage_3', 'floor', [BORDS.C[1], SOUS_PLANCHER, 45], [31 - BORDS.C[1], PLANCHER, 11])],
  toit_1: [piece('toit_1', 'deck', [44, SOUS_PLANCHER, 29], [32, PLANCHER, 3])],
  toit_2: [piece('toit_2', 'deck', [44, SOUS_PLANCHER, 21], [BORDS.D[0] - 44, PLANCHER, 8])],
  toit_3: [piece('toit_3', 'deck', [BORDS.D[1], SOUS_PLANCHER, 21], [76 - BORDS.D[1], PLANCHER, 8])],
  // Deux culs-de-sac ouverts : une brèche de 3 m par où sauter dans la rue, au toit-terrasse (côté opposé à l'escalier D) et
  // à l'auberge haute (mur nord, côté de l'eau).
  wall_256: [murHaut('wall_256', 43.79, 19, 0.42, 9), murHaut('wall_256_1', 43.79, 31, 0.42, 1)],
  wall_258: [murHaut('wall_258', 89, 44.79, 8, 0.42), murHaut('wall_258_1', 100, 44.79, 10, 0.42)],
  // Les deux étals carrelés du marché n'arrêtent que ce qu'on en voit (« leur hitbox est 2 fois plus grande », porteur, 2026-12-28).
  stall_89: [etalCarrele('stall_89', 72, 49.5)],
  stall_92: [etalCarrele('stall_92', 48, 75.5)],
  // Entre le gong et le mur aux impacts, la place est nue : deux tas de caisses reculent vers les bords (#85).
  crate_85: [piece('crate_85', 'crate', [56.2, 0, 105.6], [4, 1.7, 3])],
  crate_86: [piece('crate_86', 'crate', [71, 0, 105.6], [4, 1.7, 3])],
}
/** … et les blocs qu'elles ajoutent. */
const AJOUTS: Bloc[] = [
  // Les bords du vide autour des escaliers (« il n'y a pas de rambarde », porteur, 2026-12-26) : la mezzanine de part et d'autre de
  // A, le palier de B, les trémies de C et de D.
  gardeCorps('rail_A_ouest', 56, 49.79, BORDS.A[0] - 56, 0.42, 1.15),
  gardeCorps('rail_A_est', BORDS.A[1], 49.79, 64 - BORDS.A[1], 0.42, 1.15),
  gardeCorps('rail_B_ouest', 102.21, 69.8, BORDS.B[0] - 102.21, 0.2),
  gardeCorps('rail_B_est', BORDS.B[1], 69.8, 108 - BORDS.B[1], 0.2),
  gardeCorps('rail_palier', 107.8, 65, 0.2, 4.8),
  gardeCorps('rail_chambres', 108, 64.9, 1.81, 0.2),
  ...[102.3, 107.5].map((x, i) => poteau(`post_B_${i}`, x, 69.4, 0.4)),
  gardeCorps('rail_C_ouest', BORDS.C[0] - 0.2, 45, 0.2, 11.2),
  gardeCorps('rail_C_est', BORDS.C[1], 45, 0.2, 11.2),
  gardeCorps('rail_C_sud', BORDS.C[0], 56, BORDS.C[1] - BORDS.C[0], 0.2),
  gardeCorps('rail_D_ouest', BORDS.D[0] - 0.2, 21, 0.2, 8.2),
  gardeCorps('rail_D_est', BORDS.D[1], 21, 0.2, 8.2),
  gardeCorps('rail_D_sud', BORDS.D[0], 29, BORDS.D[1] - BORDS.D[0], 0.2),
  // La baie sud des logements hauts, qui donnait sur le balcon : un garde-corps, par-dessus lequel on saute dans la cour.
  gardeCorps('rail_logis_sud', 21, 58.8, 6, 0.2),
  seuil('seuil_logis_sud', 21, 58.79, 6, 0.42),
  // Le seuil de la fenêtre d'où part la planche, sur le mur du bas.
  seuil('seuil_planche', 30.79, PLANCHE.z, 0.42, PLANCHE.large),
  // Ce qui porte : les piliers de la terrasse de l'auberge.
  ...[89.3, 95.25, 101.2].flatMap((x, i) => [70.75, 76.2].map((z, k) => poteau(`post_terrasse_${i}${k}`, x, z, 0.5))),
  // Les plafonds : un toit plat sur les trois bâtiments sans étage, un toit sur les trois étages fermés. Chacun couvre ses murs.
  toit('toit_atelier', SOUS_PLANCHER, [5.79, 31.21], [21.79, 41.21]),
  toit('toit_resto', SOUS_PLANCHER, [8.79, 34.21], [86.79, 109.21]),
  toit('toit_poisson', SOUS_PLANCHER, [88.79, 113.21], [22.79, 40.21]),
  toit('toit_mezz', ETAGE + MUR_HAUT, [40.79, 79.21], [41.79, 81.21]),
  toit('toit_etage', ETAGE + MUR_HAUT, [5.79, 31.21], [40.79, 59.21]),
  toit('toit_chambres', ETAGE + MUR_HAUT, [88.79, 110.21], [44.79, 65.21]),
  // Le fronton de la halle aux poissons : sa façade sud monte 2 m au-dessus du toit et arrête le saut au sprint depuis la brèche
  // de l'auberge haute, par où l'on se mettait hors d'atteinte sur le toit. Mesuré : un garde-corps de 1,05 m, et même 1,5 m, se
  // franchit ; 1,85 m arrête. Décision prise sans le porteur (2026-12-25) : ôter cette ligne rouvre le saut.
  piece('fronton_halle', 'wall', [88.79, ETAGE, 39.79], [24.42, 2, 0.42]),
  seuil('seuil_toit', 43.79, 28, 0.42, 3),
  seuil('seuil_chambres', 97, 44.79, 3, 0.42),
  // L'auberge haute est ouverte au sud sur le palier de l'escalier B : son plancher va au nu du mur, un poteau porte l'angle du toit.
  seuil('seuil_palier', 102, 64.79, 8.21, 0.42),
  poteau('post_chambres', 109.81, 64.81, 0.4, MUR_HAUT, ETAGE),
  // La grue du quai, repère du lieu, devant la porte de l'entrepôt : un mât et une flèche tendue vers l'autre rive. Le joueur
  // arrive à son pied par le câble (GDD § 4).
  poteau('grue_mat', 63, 4.4, 1.2, 14),
  piece('grue_fleche', 'post', [63.2, 13, -6], [0.8, 1, 14]),
  // Le toit de la mezzanine porte, côté place, sur six poteaux posés sur le mur du marché.
  ...[40.8, 48.3, 55.8, 63.8, 71.3, 78.8].map((x, i) => poteau(`post_mezz_${i}`, x, 80.8, 0.4, MUR_HAUT, ETAGE)),
]

/**
 * Les objets du décor (lits, étals, camion…), solides comme des caisses. Leur liste est celle de la session des objets, qui les
 * dessine à ces places : ce qu'on voit et ce qui arrête restent d'accord.
 * shortcut: un objet posé de biais compte pour le rectangle droit qui l'entoure, ses coins arrêtent donc dans le vide ; à découper s'il gêne en jeu.
 */
export const OBJETS: Bloc[] = objetsDuDecor.map(({ objet, min, size }, i) => piece(`objet_${objet}_${i}`, 'crate', min as Cotes, size as Cotes))
/** Ceux qui volent en éclats (#125) : des cassables, à leur place dans le décor. Rien n'est posé dessus. Trois restent solides : la corbeille 168, aucun ennemi ne passe où elle est, la navigation ne saurait l'ouvrir ; la 50, sa casse ouvrait un raccourci par une marche d'où nul ne l'atteint, et le boss y restait coincé ; la jarre 262, son bord marqué coupait un recoin du reste. À l'étage aussi : leur bord marqué, plus large qu'eux, y fermait un passage, et un grimpeur y restait coincé. */
const FRAGILES = /^objet_(jarres|corbeilles|cages|valises|malles)_/
const MOBILIER = OBJETS.filter(({ id, min }) => FRAGILES.test(id) && min[1]! < 1 && !['objet_corbeilles_168', 'objet_corbeilles_50', 'objet_jarres_262'].includes(id))

/**
 * Le plan retouché. Le fichier du porteur n'est pas touché : tout se fait ici, au chargement.
 * - L'escalier D (accord du porteur du 2026-12-25, issue #45) : ses 24 marches tiennent en 9 m au
 *   lieu de 10, le haut inchangé, pour que les ennemis passent entre son pied et le mur de l'entrepôt.
 * - Chaque escalier à `LARGEUR_ESCALIER`, ses marches minces au lieu de pleines jusqu'au sol.
 * - `REFAITS` et `AJOUTS`, ci-dessus.
 * - Le sillon : le plan arrête ses planchers au milieu des murs, ce qui laisse voir leur tranche en façade entre le mur du bas
 *   et celui du haut. Sous chaque mur d'étage et chaque garde-corps épais, un bandeau de mur remplit l'épaisseur du plancher.
 */
export function retoucher(plan: Plan): Plan {
  const d = plan.stairs.find((e) => e.id === 'D')!
  const [, nord, , longueur] = d.rect as [number, number, number, number]
  const z = (cote: number) => nord + ((cote - nord) * 9) / longueur
  const marches = Math.max(...plan.stairs.map((e) => e.steps))
  const marche = (b: Bloc): Bloc => {
    const [ouest, est] = BORDS[b.id[0] as keyof typeof BORDS]
    const enD = b.id[0] === 'D'
    const haut = b.size[1]!
    // La dernière est au niveau de l'étage, dont elle a l'épaisseur.
    const epais = haut > ETAGE - 0.01 ? PLANCHER : Math.min(haut, ETAGE / marches + SOUS_LA_MARCHE)
    return { ...b, min: [ouest, haut - epais, enD ? z(b.min[2]!) : b.min[2]!], size: [est - ouest, epais, enD ? (b.size[2]! * 9) / longueur : b.size[2]!] }
  }
  const absent = Object.keys({ ...REFAITS, ...TROUS }).find((id) => !plan.parts.some((b) => b.id === id))
  if (absent) throw new Error(`Retouche : le plan n'a plus le bloc ${absent}.`)
  const parts = [
    ...plan.parts.flatMap((b) => REFAITS[b.id] ?? [/^[A-D]_\d+$/.test(b.id) ? marche(b) : b]).flatMap(percer),
    ...AJOUTS,
    ...EBOULEMENTS,
    ...OBJETS.filter((b) => !MOBILIER.includes(b)),
  ]
  // 1 cm plus bas que le plancher : vu d'en dessous, au-dessus d'une porte, le bandeau ne partage aucune face avec lui.
  const bandeaux = parts
    .filter((b) => proche(b.min[1]!, ETAGE) && (b.kind === 'wall' || (b.kind === 'rail' && Math.min(b.size[0]!, b.size[2]!) > 0.3)))
    .map((b) => piece(`bandeau_${b.id}`, 'wall', [b.min[0]!, SOUS_PLANCHER - 0.01, b.min[2]!], [b.size[0]!, PLANCHER + 0.01, b.size[2]!]))
  return {
    ...plan,
    stairs: plan.stairs.map((e) => ({ ...e, rect: [BORDS[e.id as keyof typeof BORDS][0], e.rect[1]!, LARGEUR_ESCALIER, e === d ? 9 : e.rect[3]!], ...(e === d && { foot: [e.foot[0]!, e.foot[1]!, z(e.foot[2]!)] }) })),
    parts: [...parts, ...bandeaux],
  }
}

/** Les quatre ouvertures que le robot campeur ferme, de deux pièces côte à côte, posées juste devant leur mur. Le joueur, lui, pose où il veut. */
const EN_TRAVERS = Math.PI / 2
const BARRAGES = {
  fenetreDesLogis: [{ x: 21.5, z: 58.5, lacet: 0 }, { x: 24.5, z: 58.5, lacet: 0 }],
  pontDeLAuberge: [{ x: 78.4, z: 70.5, lacet: EN_TRAVERS }, { x: 78.4, z: 73.5, lacet: EN_TRAVERS }],
  porteDuRestaurant: [{ x: 33.4, z: 96.5, lacet: EN_TRAVERS }, { x: 33.4, z: 99.5, lacet: EN_TRAVERS }],
  porteDeLaHalle: [{ x: 89.6, z: 34, lacet: EN_TRAVERS }, { x: 89.6, z: 37, lacet: EN_TRAVERS }],
}
const volume = ({ min, max }: Boite): Volume => ({ centre: [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2], taille: [max[0] - min[0], max[1] - min[1], max[2] - min[2]] })

/** Les cassables (spec E4, « Objets cassables ») : quatre tas de caisses de 2 m sur 2 m et 1,2 m de haut, en terrain ouvert : leur centre [x, z]. */
const TAS: Record<string, { centre: [number, number] }> = {
  tasDuQuai: { centre: [30, 12] },
  tasDeLaPlace: { centre: [50, 100] },
  tasDeLaCour: { centre: [22, 70] },
  tasDeLaRue: { centre: [84, 60] },
}
const [COTE_TAS, HAUTEUR_TAS] = [2, 1.2]
const tas = ([x, z]: [number, number], marge: number, bas: number, haut: number): Boite => ({
  min: [x - COTE_TAS / 2 - marge, bas, z - COTE_TAS / 2 - marge],
  max: [x + COTE_TAS / 2 + marge, haut, z + COTE_TAS / 2 + marge],
})
/** La boîte d'un bloc du plan ; avec une marge, celle de sa surface marquée. */
const autour = ({ min: [x, y, z], size: [l, h, p] }: Bloc, marge = 0): Boite => ({ min: [x! - marge, y! - (marge && 0.5), z! - marge], max: [x! + l! + marge, y! + h! + (marge && 0.8), z! + p! + marge] })
/**
 * Les six caisses scellées (#90), deux par ancien poste de l'armée, là où tombe le soleil (#108) : sous une fenêtre ou sur le toit, dos au mur, 12 cm de jour derrière pour le couvercle rabattu : le milieu
 * au sol [x, z], et où elles s'ouvrent (0 : le sud).
 */
const CAISSES = Object.fromEntries(
  Object.entries({
    logements: [[30.37, 46.6, -Math.PI / 2], [29.4, 58.37, Math.PI]],
    auberge: [[96.3, 45.63, 0], [103.6, 45.63, 0]],
    toit: [[44.63, 21.5, Math.PI / 2], [70, 31.37, Math.PI]],
  }).flatMap(([poste, places]) => places.map(([x, z, lacet], i) => [`caisse_${poste}_${i + 1}`, { poste, volume: { centre: [x!, ETAGE + 0.3, z!] as [number, number, number], taille: [1.1, 0.6, 0.6] as [number, number, number], lacet: lacet! } }])),
)

/**
 * Les bidons explosifs : 0,6 m sur 0,6 m au sol, 0,9 m de haut, le centre [x, z]. En terrain ouvert, là où passent le plus d'ennemis et où
 * le joueur les voit de loin (#110) : leur plan de marche en fait le tour, et il reste de quoi passer pour une brute de chaque côté.
 */
const BIDONS: Record<string, [number, number]> = {
  bidonDuQuai: [35.5, 11.5],
  /** À côté de la porte nord du marché, hors de sa chute : elle tombe sur quatre mètres. */
  bidonDuMarche: [53, 38.9],
  /** Entre la porte sud du marché et le gong. */
  bidonDeLaPlace: [61.5, 83.5],
  /** Où la rue croise celle du pont de l'auberge. */
  bidonDeLaRue: [82.2, 66.8],
  /** Là où l'on se bat le plus (porteur, #113) : un de plus sur la place, un dans la cour. */
  bidonDeLEst: [85.5, 93],
  bidonDeLaCour: [27.5, 69],
}

/**
 * Les places des matériaux (#103, #108), trois au moins par secteur, sur tout le quartier et ses deux niveaux, le restaurant excepté : c'est là qu'on
 * les apporte. Leur milieu [x, z, niveau du sol], et la hauteur du meuble que le décor y pose (quartier.py) : tables de tri, étals carrelés, table de pierre.
 * Au sol, le bois surtout, un peu de ferraille ; la poudre, au sec, toujours sur un meuble.
 */
const [TABLE, CARREAUX, PIERRE] = [0.78, 0.92, 0.78]
const MATERIAUX: Record<string, [number, number, number, number?][]> = {
  quaiOuest: [[22.5, 18, 0], [40.5, 3.5, 0], [45.2, 18.36, 0, TABLE], [15.5, 11.5, 0]],
  quaiEst: [[97.5, 12.5, 0], [110.5, 4, 0], [103.9, 22.36, 0, TABLE], [88, 6.5, 0]],
  entrepot: [[53.5, 20.5, 0], [74, 30, 0], [59.7, 31.36, 0, TABLE], [49.5, 25, 0]],
  toitTerrasse: [[48.5, 30, ETAGE], [66, 20.5, ETAGE], [57.5, 19.75, ETAGE, TABLE], [54.5, 31, ETAGE]],
  ateliers: [[8.5, 39.5, 0], [28.5, 24, 0], [22.5, 22.64, 0, TABLE], [14.5, 36.5, 0]],
  logements: [[18.5, 43.5, 0], [28.5, 54, 0], [30.36, 46.2, 0, TABLE], [14.5, 58, 0]],
  logementsHauts: [[8, 48.5, ETAGE], [28, 49, ETAGE], [15.6, 41.64, ETAGE, TABLE], [24, 42, ETAGE]],
  cour: [[12.5, 84, 0], [29.5, 70.5, 0], [19.9, 78.2, 0, PIERRE], [9.5, 74, 0]],
  placeOuest: [[37.5, 108, 0], [44, 90, 0], [34.64, 105.6, 0, TABLE], [53, 112.5, 0]],
  placeEst: [[74, 101.5, 0], [92.5, 98, 0], [84.5, 112.36, 0, TABLE], [90.5, 109, 0]],
  marche: [[44, 70.5, 0], [75.5, 46, 0], [41.65, 50.4, 0, TABLE], [78.35, 65.6, 0, TABLE], [72.2, 49.5, 0, CARREAUX], [47.8, 75.5, 0, CARREAUX], [44.5, 62, 0]],
  mezzanine: [[43.4, 61.5, ETAGE], [74.5, 70.5, ETAGE], [78.35, 51, ETAGE, TABLE], [41.65, 52.4, ETAGE, TABLE], [60, 79, ETAGE]],
  halleAuxPoissons: [[98.5, 37.5, 0], [110.5, 36.5, 0], [93.5, 26.32, 0, CARREAUX], [108.3, 31.88, 0, CARREAUX], [106.7, 26.72, 0, CARREAUX], [105.8, 31.6, 0, CARREAUX], [109.2, 27, 0, CARREAUX], [95.5, 32, 0]],
  auberge: [[106.5, 54, 0], [98, 62.5, 0], [109.35, 57.2, 0, TABLE], [109, 63.5, 0]],
  aubergeHaute: [[95.2, 48.6, ETAGE], [103.5, 63, ETAGE], [94.5, 45.65, ETAGE, TABLE], [90, 62, ETAGE]],
  rueDeLAuberge: [[87, 48.5, 0], [107, 79, 0], [88.36, 49.4, 0, TABLE], [109.5, 71.5, 0]],
}
/**
 * Les réserves de planches (#113), et ce que chacune donne : celle des ateliers complète la passerelle, celle du marché paie la planche, celle des logements le pont
 * de l'auberge. La règle, tenue par zones.quartier.test.ts : avant les ateliers, tout ramasser ne paie pas la passerelle ; avec eux, si.
 */
const RESERVES: Record<string, [number, number, number, number]> = {
  ateliers: [11, 33, 0, 10],
  mezzanine: [43.5, 58.5, ETAGE, 5],
  logements: [24.5, 50, 0, 8],
}
/** Les quatre accès scellés (#103), un par coin du quartier : [x, z] au bord du sol pour une porte, au milieu pour une bouche. */
const bouche = (x: number, z: number): Scelle => ({ sorte: 'egout', volume: { centre: [x, 0.03, z], taille: [1.6, 0.06, 1.6] } })
/** Une porte adossée au mur de pourtour. */
const porte = (x: number, z: number, lacet: number): Scelle => ({
  sorte: 'porte',
  volume: { centre: [x + 0.13 * Math.sin(lacet), 1.3, z + 0.13 * Math.cos(lacet)], taille: [2.2, 2.6, 0.25], lacet },
})
const SCELLES: Record<string, Scelle> = {
  egoutDuQuai: bouche(100, 7),
  egoutDeLaRue: bouche(37.5, 29.5),
  porteDeLaCour: porte(9, 81, Math.PI / 2),
  // Au milieu de la maison-boutique que le décor y dessine.
  porteDeLaPlace: porte(96, 103, -Math.PI / 2),
}

/** Les zones (#113), dans l'ordre où elles s'ouvrent. Une rue que deux zones se partagent est coupée à ces z : là se dresse une fermeture ou un éboulement. */
const ZONES: Record<string, ZoneOuvrable> = {
  quai: { vague: 1, sols: { quai: null, street_0: null, street_1: null, street_3: null, street_2: [22, 25] } },
  halle: { vague: 2, sols: { poisson: null, street_2: [25, 32], street_4: null, street_7: null, street_5: [42, 43], street_6: [42, 45] } },
  entrepot: { vague: 3, sols: { depot: null, toit: null, Nord: null } },
  ateliers: { vague: 4, sols: { atelier: null } },
  marche: { vague: 5, dedans: true, sols: { marche: null, mezz: null, Ouest: null, Est: null, street_5: [43, 64], street_6: [45, 81] } },
  logements: { vague: 6, dedans: true, sols: { logis: null, etage: null } },
  cour: { vague: 7, sols: { cour: null, street_5: [64, 81], street_9: null } },
  restaurant: { vague: 8, sols: { resto: null } },
  place: { vague: 9, sols: { place: null } },
  // On y tombe de la terrasse : sans `dedans`, qui y saute au calme n'en sortirait plus.
  auberge: { vague: 10, dedans: true, sols: { hotel: null, street_8: null, street_10: null } },
  // On y monte par l'escalier du canal, ou par le pont.
  etage: { vague: 11, dedans: true, sols: { chambres: null, terrasse: null, palier: null } },
}
/** Une rue barrée : son épaisseur, sa hauteur ; jusqu'où un corps ne passe pas par-dessus, plus haut que tout mur. */
const RUE = { epais: 1.6, haut: 2.8, plafond: 9 }
const EPAISSEUR_MUR = 0.42
/** Ce qui ferme cette ouverture, d'un coin [x, z] à l'autre, du sol au plafond ; une rue, à hauteur d'homme, et rien ne passe par-dessus. */
const fermer = (sorte: SorteDeFermeture, entre: [string, string], cle: 'percee' | 'suit' | 'jamais' | string, [x0, z0]: [number, number], [x1, z1]: [number, number], [bas, haut] = [0, SOUS_PLANCHER]): Fermeture => {
  const rue = sorte === 'rue' || sorte === 'ligne'
  const epais = rue ? RUE.epais : EPAISSEUR_MUR
  const bloc = (de: number, a: number): Volume => ({ centre: [(x0 + x1) / 2, (de + a) / 2, (z0 + z1) / 2], taille: [x1 - x0 || epais, a - de, z1 - z0 || epais] })
  return { sorte, entre, ...(cle === 'percee' || cle === 'suit' || cle === 'jamais' ? { mode: cle } : { mode: 'barree', cle }), volume: bloc(bas, rue ? RUE.haut : haut), ...(rue && { dessus: bloc(RUE.haut, RUE.plafond) }) }
}
/** Un petit trou rebouché : il se débouche du dedans. */
const auTrou = (mur: keyof typeof TROUS, entre: [string, string], x: number, z: number): Fermeture => {
  const { large, haut } = TROUS[mur]!
  return fermer('bouchon', entre, entre[1], mur === 'wall_37' ? [x, z - large / 2] : [x - large / 2, z], mur === 'wall_37' ? [x, z + large / 2] : [x + large / 2, z], [0, haut])
}
const ETAGE_HAUT: [number, number] = [ETAGE, ETAGE + MUR_HAUT]
/**
 * Tout ce qui sépare deux zones. Une seule oubliée, et la zone s'atteint avant l'heure : zones.quartier.test.ts les éprouve toutes. Le troisième mot dit comment elle s'ouvre
 * (#122) : une percée par zone, enfoncée par ceux qui y sont enfermés ; les autres se débarrent du côté de la zone nommée, là où leur barre est dessinée, ou restent là
 * toute la partie. Celles qui suivent tombent d'elles-mêmes, leurs deux zones ouvertes : la ligne des soldats, qu'on ne débarre pas, et ce qui bouche l'entrée par chaque pont
 * (porteur, 2027-01-02 : on arrivait à l'auberge avant l'heure). Une porte barrée s'ouvre depuis la zone qui vient de s'ouvrir : c'est un raccourci vers celle d'où l'on vient.
 */
const FERMETURES: Record<string, Fermeture> = {
  halleNord: fermer('porte', ['quai', 'halle'], 'percee', [95, 23], [101, 23]),
  entrepotNord: fermer('porte', ['quai', 'entrepot'], 'percee', [56, 19], [63, 19]),
  entrepotTrou: auTrou('wall_37', ['quai', 'entrepot'], 76, 29),
  entrepotSud: fermer('porte', ['halle', 'entrepot'], 'entrepot', [51, 32], [57, 32]),
  ateliersNord: fermer('briques', ['quai', 'ateliers'], 'percee', [14, 22], [20, 22]),
  ateliersTrou: auTrou('wall_22', ['quai', 'ateliers'], 8, 22),
  ateliersEst: fermer('porte', ['halle', 'ateliers'], 'ateliers', [31, 29], [31, 35]),
  marcheNord: fermer('porte', ['halle', 'marche'], 'percee', [55, 42], [64, 42]),
  rueOuest: fermer('rue', ['halle', 'marche'], 'jamais', [31, 43], [41, 43]),
  rueEst: fermer('rue', ['halle', 'marche'], 'jamais', [79, 46], [89, 46]),
  logementsNord: fermer('bambous', ['ateliers', 'logements'], 'percee', [19, 41], [25, 41]),
  logementsTrou: auTrou('wall_28', ['ateliers', 'logements'], 10, 41),
  logementsEst: fermer('porte', ['marche', 'logements'], 'logements', [31, 48], [31, 54]),
  logementsSud: fermer('porte', ['logements', 'cour'], 'cour', [20, 59], [26, 59]),
  logementsBaie: fermer('bambous', ['logements', 'cour'], 'logements', [21, 59], [27, 59], ETAGE_HAUT),
  marcheOuest: fermer('porte', ['marche', 'cour'], 'percee', [41, 69], [41, 75]),
  restaurantNord: fermer('porte', ['cour', 'restaurant'], 'percee', [16, 87], [23, 87]),
  restaurantTrou: auTrou('wall_53', ['cour', 'restaurant'], 29, 87),
  restaurantEst: fermer('porte', ['restaurant', 'place'], 'place', [34, 95], [34, 101]),
  rueDeLaCour: fermer('rue', ['cour', 'place'], 'jamais', [34, 81.8], [41, 81.8]),
  passageDeLaCour: fermer('rue', ['cour', 'place'], 'jamais', [34, 81], [34, 87]),
  marcheSud: fermer('porte', ['marche', 'place'], 'place', [56, 81], [64, 81]),
  mezzanine: fermer('bambous', ['marche', 'place'], 'marche', [41, 81], [79, 81], ETAGE_HAUT),
  rueDuSud: fermer('rue', ['marche', 'place'], 'percee', [79, 81.8], [89, 81.8]),
  aubergeNord: fermer('porte', ['halle', 'auberge'], 'auberge', [96, 45], [102, 45]),
  aubergeOuest: fermer('porte', ['marche', 'auberge'], 'percee', [89, 52], [89, 58]),
  lignes: fermer('ligne', ['place', 'auberge'], 'suit', [96, 81], [96, 97]),
  palier: fermer('bambous', ['auberge', 'etage'], 'percee', [102.2, 70], [108, 70], ETAGE_HAUT),
  boutDeLaPasserelle: fermer('bambous', ['entrepot', 'marche'], 'suit', [PONTS.Nord.x[0], PONTS.Nord.z[1]], [PONTS.Nord.x[1], PONTS.Nord.z[1]], ETAGE_HAUT),
  boutDeLaPlanche: fermer('bambous', ['marche', 'logements'], 'suit', [31, PONTS.Ouest.z[0]], [31, PONTS.Ouest.z[1]], ETAGE_HAUT),
  boutDuPont: fermer('bambous', ['marche', 'etage'], 'suit', [PONTS.Est.x[0], PONTS.Est.z[0]], [PONTS.Est.x[0], PONTS.Est.z[1]], ETAGE_HAUT),
}
/** Les passages à fabriquer : la travée du milieu, d'un moignon à l'autre, assez large pour une brute, et son prix en bois (la règle : materiaux.ts). */
const travee = (id: keyof typeof PONTS, entre: [string, string], bois: number, enX: boolean, large: number, epaisseur = 0.2): Passage => {
  const { x, z } = PONTS[id]
  const long = (enX ? x[1] - x[0] : z[1] - z[0]) - 2 * MOIGNON[id]
  return { entre, bois, volume: { centre: [(x[0] + x[1]) / 2, ETAGE - epaisseur / 2, (z[0] + z[1]) / 2], taille: enX ? [long, epaisseur, large] : [large, epaisseur, long] } }
}
const PASSAGES: Record<string, Passage> = {
  passerelle: travee('Nord', ['entrepot', 'marche'], 14, false, 2.4),
  planche: travee('Ouest', ['marche', 'logements'], 5, true, PLANCHE.large, PLANCHE.epaisseur),
  pontDeLAuberge: travee('Est', ['marche', 'etage'], 9, true, 2.4),
}
/**
 * Ce qui barre une rue pour toute la partie (#113) : le tour du marché et celui de l'entrepôt ne sont plus des boucles. Des façades couchées à l'ouest ; à l'est, les murs que l'armée a
 * montés quand elle a fermé le quartier (#122) : entre la halle et l'entrepôt, et le long du canal, sous la terrasse de l'auberge. Ce qu'on voit, plein ;
 * au-dessus, rien que des corps qu'on arrête, comme à une rue barrée.
 */
const EBOULEMENTS: Bloc[] = [
  piece('eboulement_nord_ouest', 'wall', [31, 0, 24], [13, 2.8, 2]),
  piece('eboulement_ouest', 'wall', [31, 0, 63], [10, 2.8, 2]),
  piece('eboulement_cour', 'wall', [31, 0, 59], [1.6, 2.8, 4]),
  piece('muraille_ruelle', 'wall', [76, 0, 31], [13, 3.2, 0.42]),
  piece('muraille_terrasse', 'wall', [88.79, 0, 65.2], [0.42, SOUS_PLANCHER - 0.01, 11.6]),
  piece('muraille_canal', 'wall', [88.79, 0, 76.8], [0.42, 3.2, 4.42]),
  piece('muraille_sud', 'wall', [89.21, 0, 80.8], [6.79, 3.2, 0.42]),
]

const carre = (x: number, z: number, niveau = 0): Surface => ({ x: [x - GRILLE / 2, x + GRILLE / 2], z: [z - GRILLE / 2, z + GRILLE / 2], niveau })

const bati = decorDuPlan(retoucher(PLAN))
/** Au-dessus d'un éboulement qui ne monte pas au plafond : un corps n'y passe pas, une balle et le regard si. */
const surLesEboulements = EBOULEMENTS.filter((b) => b.size[1]! < 4).map((b): Pave => ({ ...pave('mur', [b.min[0]!, b.size[1]!, b.min[2]!], [b.size[0]!, RUE.plafond - b.size[1]!, b.size[2]!]), ajoure: true }))
/** Une travée refaite est un pont, pour le son : tant qu'elle manque, personne ne se tient à cette hauteur. */
const surLesPonts = Object.entries(PONTS).map(([zone, { x, z }]): Endroit => ({ x, z, niveau: ETAGE, lieu: zone === 'Nord' ? 'quai et halle aux poissons' : 'marché et mezzanine', nature: 'pont', zone }))
/** Le palier de l'escalier du canal n'est pas un sol du plan : sans lui, on n'y serait nulle part. */
const palier: Endroit = { x: [102, 108], z: [65, 70], niveau: ETAGE, lieu: 'place du marché', nature: 'terrasse', zone: 'palier' }
/** Le panier du câble, posé au pied de la grue sous sa flèche, et le câble qui l'y descend (dessiné seulement). */
const panier = pave('borne', [63.1, 0, 6.2], [1, 0.8, 1])
const cable = pave('pilier', [63.56, 0.8, 6.66], [0.08, 12.2, 0.08])
/**
 * L'estrade de la place (#85) : son milieu, son côté, sa hauteur, et ses marches devant et derrière, sur lesquelles une rampe est posée, comme
 * aux escaliers. Du type « caisse » : rien ne se pose dessus (pose.ts). Dessinée par outils/blender/decor/objets_place.py, aux mêmes cotes.
 */
const ESTRADE = { x: 65, z: 96, cote: 5, haut: 0.72, marches: { nombre: 4, giron: 0.34, large: 4 } }
const estrade = (() => {
  const { x, z, cote, haut, marches: { nombre, giron, large } } = ESTRADE
  const long = nombre * giron
  const angle = Math.atan2(haut, long)
  const epais = 0.2
  const volee = (sens: 1 | -1): Pave => ({
    type: 'rampe',
    centre: [x, haut / 2 - (epais / 2) * Math.cos(angle), z + sens * (cote / 2 + long / 2 - (epais / 2) * Math.sin(angle))],
    taille: [large, epais, Math.hypot(haut, long)],
    penteNord: sens * angle,
  })
  return [...decoupe(pave('caisse', [x - cote / 2, 0, z - cote / 2], [cote, haut, cote])), volee(1), volee(-1)]
})()
/**
 * Le gong (#84), sur son portique, au milieu de l'estrade, le disque face au nord : on le voit dès la sortie du marché.
 * Ajouré : on voit à travers le portique, donc aucune goule ne naît derrière lui sous les yeux du joueur. Les balles passent aussi.
 */
/**
 * La cloche d'alarme du poste de l'armée, sur le quai (#113, porteur : « lancer les vagues depuis le quai ») : le gong est sur la place, fermée
 * jusqu'à la neuvième vague. Entre les sacs de sable, tournée vers l'eau.
 */
const cloche = { ...pave('borne', [85.2, 0, 11.75], [0.8, 2.3, 0.4]), ajoure: true as const, lacet: Math.PI }
/**
 * Le pistolet du soldat mort, dans la halle, avec de quoi tenir la deuxième vague ; et le second, au restaurant, pour en avoir un dans chaque main (#113, porteur :
 * « on récupère la première arme […] et de façon facultative une deuxième »).
 */
const PISTOLETS: NonNullable<Decor['pistolets']> = {
  soldat: { x: 99.6, z: 27.4, pieds: 0, balles: 9 * PISTOLET.chargeur, depart: true },
  restaurant: { x: 16.6, z: 103.6, pieds: 0, haut: 0.76, balles: 2 * PISTOLET.chargeur },
}
/**
 * La porte blindée du bout du quai (#121) : on la voit du départ, à 55 m ; à la dernière vague le boss y cogne puis l'enfonce, et c'est par là qu'on quitte le quartier.
 * Ses deux piliers et son linteau restent ; dessinée par outils/blender/decor/objets_blindee.py, aux mêmes cotes.
 */
const CADRE = [pave('mur', [113.4, 0, 3], [1.6, 7.4, 1.2]), pave('mur', [113.4, 0, 11.8], [1.6, 7.4, 1.2]), pave('mur', [113.4, 6.4, 4.2], [1.6, 1, 7.6])]
const BLINDEE: NonNullable<Decor['blindee']> = {
  volume: { centre: [114.05, 3.2, 8], taille: [7.6, 6.4, 0.3], lacet: -Math.PI / 2 },
  boss: { x: 112, z: 8 },
  sortie: { x: [112.8, 115], z: [4.4, 11.6], niveau: 0 },
}
/** Les goules de la première vague, couchées parmi les morts du quai, à plus de 20 m de la cloche. */
const COUCHES = [[56.5, 11.5], [50, 7.5], [57.5, 16]]
const gong = { ...pave('borne', [ESTRADE.x - 1.1, ESTRADE.haut, 96.05], [2.2, 3.5, 0.7]), ajoure: true as const, lacet: Math.PI }

/**
 * Le quartier où le jeu se joue (spec E4, « Ce que le plan ne fixe pas », accord du porteur du 2026-12-25) : le plan retouché,
 * le départ au pied de la grue du quai et le panier du câble. Les barricades se posent où l'on veut (pose.ts).
 */
export const XIGUAN: Decor = {
  nom: 'Xiguan',
  ...bati,
  paves: [...bati.paves, ...surLesEboulements, ...estrade, panier, gong, cloche, ...CADRE],
  endroits: [...bati.endroits!, ...surLesPonts, palier],
  dessin: [...bati.dessin!, ...estrade, panier, cable],
  // Au pied de la grue : la partie et chaque relance y démarrent (porteur, 2026-12-25, GDD § 4).
  depart: { x: 61, z: 8.5 },
  // Du pylône de l'autre rive au mur nord de l'entrepôt, à l'est de la grue, que le câble ne touche plus (porteur, 2026-12-26).
  gong,
  cloche,
  blindee: BLINDEE,
  tourelles: 3,
  pistolets: PISTOLETS,
  couches: COUCHES.map(([x, z]) => ({ x: x!, z: z! })),
  tyrolienne: { de: [64, 14.6, -72], a: [67, 3.75, 18.75], fleche: 2, arrivee: { x: 67, z: 17.7 } },
  // La surface marquée déborde du cassable du rayon du plus large des ennemis.
  surfaces: Object.fromEntries([...Object.entries(TAS).map(([nom, { centre }]) => [nom, tas(centre, RAYON_LARGE, -0.5, 2)] as const), ...MOBILIER.map((b) => [b.id, autour(b, RAYON_LARGE)] as const)]),
  emplacements: Object.fromEntries([...Object.entries(TAS).map(([nom, { centre }]) => [nom, volume(tas(centre, 0, 0, HAUTEUR_TAS))] as const), ...MOBILIER.map((b) => [b.id, volume(autour(b))] as const)]),
  cassables: Object.fromEntries([...Object.keys(TAS).map((nom) => [nom, 'tas'] as const), ...MOBILIER.map((b) => [b.id, 'mobilier'] as const)]),
  zones: ZONES,
  fermetures: FERMETURES,
  passages: PASSAGES,
  bidons: Object.fromEntries(Object.entries(BIDONS).map(([nom, [x, z]]) => [nom, { centre: [x, 0.45, z], taille: [0.6, 0.9, 0.6] }])),
  trous: retoucher(PLAN).parts.filter((b) => b.id.endsWith('_trou')).map(({ min, size }) => {
    const enX = size[0]! < size[2]!
    return { x: min[0]! + size[0]! / 2, z: min[2]! + size[2]! / 2, axe: enX ? ('x' as const) : ('z' as const), epaisseur: size[enX ? 0 : 2]! }
  }),
  caisses: CAISSES,
  materiaux: Object.fromEntries([...Object.entries(RESERVES).map(([secteur, [x, z, pieds, lot]]) => [`planches_${secteur}`, { x, z, pieds, secteur, lot }] as const), ...Object.entries(MATERIAUX).flatMap(([secteur, places]) => places.map(([x, z, pieds, haut], i) => [`${secteur}_${i + 1}`, { x, z, pieds, secteur, ...(haut ? { haut } : { sortes: i ? ['bois', 'ferraille'] : ['bois'] }) }] as const))]),
  // Au fond du restaurant, dos au mur sud (porteur, 2026-12-28 : « parce qu'en fait personne n'y va jamais »).
  atelier: { volume: { centre: [20.6, 0.475, 108.25], taille: [2.4, 0.95, 0.8], lacet: Math.PI }, carre: carre(20.6, 105.8) },
  scelles: SCELLES,
  // La commande au panier remplace l'armurerie et l'infirmerie (porteur, 2026-12-25, GDD § 4) : son carré est au pied
  // de la grue, le joueur y commence.
  pointsDAchat: { panier: carre(62, 8) },
  aLEcran: {
    titre: 'Xiguan',
    dans: 'le quartier',
  },
  // Ce que les robots savent du quartier (spec E4, « Simulation de référence »). La boucle fait le tour du marché couvert par
  // les quatre rues qui le bordent. Les recoins du campeur : le côté abrité de chaque emplacement de barricade, puis le
  // toit-terrasse, la terrasse de l'auberge, les logements hauts et le bout du quai, chacun avec la barricade la plus proche.
  robots: {
    boucle: [[36, 37], [60, 37], [84, 37], [86.5, 60], [84, 86], [60, 92], [37, 86], [36, 60]].map(([x, z]) => ({ x: x!, y: 0, z: z! })),
    recoins: [
      { ou: { x: 23, y: 0, z: 52 }, regard: { x: 23, z: 59 }, barricade: BARRAGES.fenetreDesLogis, devant: { x: 23, y: 0, z: 57 } },
      { ou: { x: 72, y: ETAGE, z: 72 }, regard: { x: 79, z: 72 }, barricade: BARRAGES.pontDeLAuberge, devant: { x: 77, y: ETAGE, z: 72 } },
      { ou: { x: 22, y: 0, z: 98 }, regard: { x: 34, z: 98 }, barricade: BARRAGES.porteDuRestaurant, devant: { x: 32, y: 0, z: 98 } },
      { ou: { x: 104, y: 0, z: 36 }, regard: { x: 89, z: 35.5 }, barricade: BARRAGES.porteDeLaHalle, devant: { x: 91, y: 0, z: 35.5 } },
      { ou: { x: 55, y: ETAGE, z: 26 }, regard: { x: 60, z: 32 }, barricade: BARRAGES.porteDeLaHalle, devant: { x: 87, y: 0, z: 35.5 } },
      { ou: { x: 95, y: ETAGE, z: 71 }, regard: { x: 89, z: 72 }, barricade: BARRAGES.pontDeLAuberge, devant: { x: 81, y: ETAGE, z: 72 } },
      { ou: { x: 20, y: ETAGE, z: 50 }, regard: { x: 12.5, z: 46 }, barricade: BARRAGES.fenetreDesLogis, devant: { x: 23, y: 0, z: 57 } },
      { ou: { x: 100, y: 0, z: 9 }, regard: { x: 60, z: 10 }, barricade: BARRAGES.porteDeLaHalle, devant: { x: 87, y: 0, z: 35.5 } },
    ],
  },
  // Le circuit du robot de mesure : un tour du quai, devant l'entrepôt.
  circuit: () => [
    { x: 47, z: 8, sprint: true },
    { x: 47, z: 16, sprint: true },
    { x: 69, z: 16, sprint: true },
    { x: 69, z: 8, sprint: true },
  ],
}
