// Ce qui se voit de chaque endroit du quartier, calculé une fois pour toutes (vuesCalcul.ts). Le jeu ne dessine que cela : sans lui, il envoyait à la carte
// graphique tout ce que les murs cachent, et une image prenait 20 ms au pied de la grue (2026-12-26).
// Le fichier : [empreinte du catalogue, empreinte du modèle, des sols et des réglages (relue par les essais seulement), poses, listes] en Uint32, le rang de la liste de chaque case en Uint16 (VIDE : aucune), puis un bit par pose et par liste.
import donneesQuartier from './modeles/quartier.json'

/**
 * Les cases de 4 m, en deux couches d'œil : au sol, accroupi, étals et caisses basses compris, et debout à l'étage. Ailleurs (accroupi à l'étage : à cette hauteur, l'œil qui saute d'une terrasse longe le mur, et des objets manquaient ; à terre quand le joueur meurt, escalier, haut perché, en l'air entre les deux,
 * sur le câble de l'arrivée) tout se dessine. `yeux` : les hauteurs calculées (le fichier du 2026-12-27 a eu en plus un œil à 5,25 : il montre un peu trop) ; `pas` : deux points voisins, en mètres ; `finesse` : points d'image par quart
 * de tour, autant que l'écran ; `leger` : une pièce d'aussi peu de triangles (mur, toit, sol) se dessine toujours. `version` : à augmenter si le calcul change.
 */
export const CASES = {
  version: 2,
  debut: -2,
  cote: 4,
  nombre: [32, 31],
  couches: [{ de: 0.7, a: 3.4, sol: [-0.6, 0.6], yeux: [0.75, 1.3, 2.2, 3.1] }, { de: 5.5, a: 7.8, sol: [4.4, 4.6], yeux: [5.6, 6.5, 7.5] }],
  pas: 2,
  finesse: 1536,
  leger: 400,
} as const
export const VIDE = 0xffff
const [NX, NZ] = CASES.nombre
export const NOMBRE = NX * NZ * CASES.couches.length

/** La case où est l'œil, ou -1 là où rien n'est calculé. */
export function caseDe(x: number, y: number, z: number) {
  const [i, j] = [Math.floor((x - CASES.debut) / CASES.cote), Math.floor((z - CASES.debut) / CASES.cote)]
  const n = CASES.couches.findIndex(({ de, a }) => y >= de && y < a)
  return i < 0 || j < 0 || i >= NX || j >= NZ || n < 0 ? -1 : (n * NZ + j) * NX + i
}

/** Chaque case voit aussi ce que voient les quatre qui la touchent : ce qu'un calcul par points manque au bout d'une fente. */
export const avecVoisines = (cases: (Uint8Array | null)[]) =>
  cases.map((vus, c) => {
    if (!vus) return null
    const [i, j] = [c % NX, Math.floor(c / NX) % NZ]
    const autour = [i > 0 && cases[c - 1], i < NX - 1 && cases[c + 1], j > 0 && cases[c - NX], j < NZ - 1 && cases[c + NX]].filter((v) => v instanceof Uint8Array)
    return vus.map((v, p) => +(v || autour.some((a) => a[p])))
  })

interface Decor { poses: number[][]; objets: Record<string, { triangles: number; forme?: string; volumes: unknown[] }>; papiers: number }
/** L'identité de chaque pose fixe : son modèle, la forme de celui-ci, sa place. Le rectangle de lumière n'y est pas. Le second de deux jumeaux exacts porte un autre numéro. */
function identites({ poses, objets, papiers }: Decor, formes: boolean) {
  const noms = Object.keys(objets), deja = new Map<string, number>()
  return poses.slice(0, papiers).map((p) => {
    const nom = noms[p[0]!]!, o = objets[nom]!
    const cle = JSON.stringify([nom, formes ? o.forme : [o.triangles, o.volumes], p.slice(1, 8)])
    deja.set(cle, (deja.get(cle) ?? 0) + 1)
    return `${cle}#${deja.get(cle)}`
  })
}
const comparables = (avant: Decor, apres: Decor) => {
  const formes = [avant, apres].every((d) => Object.values(d.objets).every((o) => o.forme))
  return [identites(avant, formes), identites(apres, formes)] as const
}

/** Les cases d'où quelque chose a pu se découvrir : autour des objets ôtés, déplacés ou refaits, là où ils étaient, d'autant plus loin qu'ils étaient gros. Un objet ajouté ne découvre rien. */
export function casesTouchees(avant: Decor, apres: Decor) {
  const [vieux, neufs] = comparables(avant, apres)
  const restent = new Set(neufs)
  const partis = avant.poses.slice(0, avant.papiers).filter((_, i) => !restent.has(vieux[i]!))
  const tailles = Object.values(avant.objets).map(({ volumes }) => Math.max(2, ...(volumes as { taille: number[] }[]).flatMap((v) => v.taille)))
  return new Set(Array.from({ length: NOMBRE }, (_, c) => c).filter((c) => {
    const [x, z] = [CASES.debut + CASES.cote * ((c % NX) + 0.5), CASES.debut + CASES.cote * ((Math.floor(c / NX) % NZ) + 0.5)]
    return partis.some((p) => Math.hypot(p[1]! - x, p[3]! - z) < 10 + 2 * tailles[p[0]!]!)
  }))
}

/** La liste de base mise à ce décor. On n'ôte jamais rien : ce qui se voyait reste vu, ce qui vient d'être calculé s'y ajoute, et un objet neuf ou déplacé se dessine de partout jusqu'au prochain calcul complet. */
export function completer(cases: (Uint8Array | null)[], voit: (ou: number, pose: number) => boolean, avant: Decor, apres: Decor) {
  const [vieux, neufs] = comparables(avant, apres)
  const rangs = new Map(vieux.map((c, i) => [c, i]))
  const dAvant = neufs.map((c) => rangs.get(c))
  return cases.map((vus, c) => vus && vus.map((v, p) => +(v || dAvant[p] === undefined || voit(c, dAvant[p]!))))
}

/** Ce dont dépend le calcul : la forme du quartier, l'endroit où l'on marche, les réglages. Au millionième : le navigateur qui calcule et node qui relit n'ont pas le même dernier chiffre d'une arctangente. */
export const marqueDuModele = (glb: Uint8Array, paves: unknown) => (hacher(glb) ^ hacher(new TextEncoder().encode(JSON.stringify([paves, CASES], (_, v) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v))))) >>> 0

export function hacher(octets: Uint8Array) {
  let h = 2166136261
  for (const o of octets) h = Math.imul(h ^ o, 16777619)
  return h >>> 0
}

/** Ce qui rattache le fichier à son décor : une pose changée sans refaire le calcul ferait disparaître des objets. */
export function empreinte({ poses, objets, papiers }: { poses: unknown; objets: object; papiers: number } = donneesQuartier) {
  return hacher(new TextEncoder().encode(JSON.stringify([poses, objets, papiers])))
}

/** null : le fichier ne va pas avec ce décor, et tout se dessine. voit(case, pose) : vrai aussi là où rien n'a été calculé. */
export function lireVues(octets: ArrayBuffer, attendue = empreinte()) {
  if (octets.byteLength < 16) return null
  const [lue, , poses, listes] = new Uint32Array(octets, 0, 4) as unknown as [number, number, number, number]
  const large = Math.ceil(poses / 8)
  if (lue !== attendue || octets.byteLength !== 16 + 2 * NOMBRE + listes * large) return null
  const [rangs, bits] = [new Uint16Array(octets, 16, NOMBRE), new Uint8Array(octets, 16 + 2 * NOMBRE)]
  return (ou: number, pose: number) => {
    const liste = ou < 0 ? VIDE : rangs[ou]!
    return liste === VIDE || (bits[liste * large + (pose >> 3)]! & (1 << (pose & 7))) !== 0
  }
}

export function ecrireVues(cases: (Uint8Array | null)[], poses: number, modele: number, marque = empreinte()) {
  const large = Math.ceil(poses / 8)
  const listes = new Map<string, { rang: number; bits: Uint8Array }>()
  const rangs = cases.map((vus) => {
    if (!vus) return VIDE
    const bits = new Uint8Array(large)
    for (let p = 0; p < poses; p++) if (vus[p]) bits[p >> 3]! |= 1 << (p & 7)
    const cle = bits.join()
    if (!listes.has(cle)) listes.set(cle, { rang: listes.size, bits })
    return listes.get(cle)!.rang
  })
  const octets = new Uint8Array(16 + 2 * NOMBRE + listes.size * large)
  octets.set(new Uint8Array(new Uint32Array([marque, modele, poses, listes.size]).buffer))
  octets.set(new Uint8Array(new Uint16Array(rangs).buffer), 16)
  for (const { rang, bits } of listes.values()) octets.set(bits, 16 + 2 * NOMBRE + rang * large)
  return octets
}

/** Sans ce fichier le jeu marche, plus lentement : son absence n'arrête pas le chargement. */
export const chargerVues = (url: string) => fetch(url).then(async (r) => (r.ok ? lireVues(await r.arrayBuffer()) : null)).catch(() => null)
