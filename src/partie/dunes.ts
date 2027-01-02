// Les tas de morts tels que les ennemis les sentent (#125) : une dune par endroit, sur une grille, que chaque mort nourrit et qui s'éboule
// jusqu'à sa pente. Ils marchent dessus, et passent par-dessus une construction quand la dune en approche le haut. L'image a ses propres
// corps (src/goules/monde.ts) ; volume et pente en sont mesurés. Logique pure.
import { auPlusPres, distanceAuVolume, tourne, type Volume } from './decor.ts'
import type { Point } from './navigation.ts'
import { HAUTEUR_JOUEUR, type Physique } from './physique.ts'

/** Le côté d'une case (m), ce qu'un mort ajoute au tas, vides compris (m³), et la pente où un tas tient : relevés sur quarante corps empilés, à découvert et dans un couloir. */
export const DUNE = { maille: 0.5, mort: 0.22, pente: 0.5 }
/** Ce que les pieds s'enfoncent dans les corps (m) : un seul mort fait déjà un pas à monter. */
const ENJAMBE = 0.1
/** À partir de cette épaisseur (m), traverser un tas coûte à un ennemi. */
const GENE = 0.25
/** Une construction s’escalade quand, debout sur la dune, une goule en attrape le haut bras levés : à cette distance de ses pieds (m), sur tant de cases à son pied. */
const [A_BOUT_DE_BRAS, DE_FRONT] = [1.8, 2]
/** Ce qu'une explosion emporte du tas (m³ au plus) et jusqu'où elle le rejette (m) : les derniers morts seulement, comme à l'image. */
const SOUFFLE = { volume: 10 * DUNE.mort, rayon: 1.5, rejet: 3.5 }
/** Deux cases d'une même colonne à moins de cela l'une de l'autre (m) sont du même étage. */
const ETAGE = 1.2
const ETAPES = 50_000

interface Case {
  x: number
  z: number
  sol: number
  haut: number
  /** De combien on peut s'y élever sans donner de la tête dans l'étage du dessus. */
  place: number
  /** La pièce debout qui s'y dresse. */
  piece?: string
  voisines?: { c: Case; ecart: number }[]
}

/** Les tas d'un instant, pour qui marche dessus : à chaque case `i,k,…`, la hauteur de ce qui porte les corps (sol, ou dessus d'une pièce), et leur épaisseur. */
export type Tas = Record<string, [number, number]>
/** Les mêmes, par colonne. */
export type Colonnes = ReadonlyMap<string, [number, number][]>
export function enColonnes(tas: Tas): Colonnes {
  const colonnes = new Map<string, [number, number][]>()
  for (const [cle, la] of Object.entries(tas)) {
    const colonne = cle.slice(0, cle.lastIndexOf(','))
    colonnes.set(colonne, [...(colonnes.get(colonne) ?? []), la])
  }
  return colonnes
}
/** De combien les morts élèvent, en ce point, qui se tient sur ce `sol`. */
export function epaisseur(colonnes: Colonnes, x: number, z: number, sol: number): number {
  const { maille } = DUNE
  const [i, k] = [Math.floor(x / maille), Math.floor(z / maille)]
  const [a, b] = [x / maille - i, z / maille - k]
  let somme = 0
  for (const [di, dk, p] of [[0, 0, (1 - a) * (1 - b)], [1, 0, a * (1 - b)], [0, 1, (1 - a) * b], [1, 1, a * b]] as const) {
    const [base, haut] = colonnes.get(`${i + di},${k + dk}`)?.find(([base]) => Math.abs(base - sol) < ETAGE) ?? [sol, 0]
    somme += p * Math.min(haut, Math.max(0, base + haut - sol))
  }
  return Math.max(0, somme - ENJAMBE)
}

export function creerDunes(solEn: (p: Point) => number | null, lancerRayon: Physique['lancerRayon']) {
  const { maille, pente } = DUNE
  /** Par colonne de la grille, une case par étage ; null : on n'y tient pas. */
  const cases = new Map<string, Case[]>()
  const vides = new Set<string>()
  /** Ce que `relief` a rendu, tant que rien n'a bougé. */
  let releve: { tas: Tas; colonnes: Colonnes } | null = null
  let pieces: ReadonlyMap<string, Volume> = new Map()
  /** Celles que les ennemis escaladent. */
  let franchies = new Set<string>()
  /** Cette pièce se dresse à l'étage de la case. */
  const auPied = (c: { sol: number }, { centre, taille }: Volume) => Math.abs(centre[1] - taille[1] / 2 - c.sol) < ETAGE
  const dans = (c: { x: number; z: number; sol: number }) => {
    for (const [nom, volume] of pieces) if (auPied(c, volume) && distanceAuVolume(c, volume) < maille / 2) return nom
    return undefined
  }
  /** En face de cette case, rien au-dessus de la pièce : le tas a beau être à ciel ouvert, une porte sous son linteau ne s'escalade pas. Visé 10 cm en dedans : le rayon raserait le bord. */
  const libreAuDessus = (c: Case, v: Volume) => {
    const [x, y, z] = auPlusPres([c.x, Infinity, c.z], { ...v, taille: [Math.max(0, v.taille[0] - 0.2), v.taille[1], Math.max(0, v.taille[2] - 0.2)] })
    return (lancerRayon([x, y + 0.05, z], [0, 1, 0], HAUTEUR_JOUEUR) ?? Infinity) >= HAUTEUR_JOUEUR
  }
  const connue = (i: number, k: number, y: number) => cases.get(`${i},${k}`)?.find((c) => Math.abs(c.sol - y) < ETAGE)
  function trouver(i: number, k: number, y: number): Case | null {
    const deja = connue(i, k, y)
    if (deja) return deja
    const vide = `${i},${k},${Math.round(y)}`
    if (vides.has(vide)) return null
    const [x, z] = [i * maille, k * maille]
    const sol = solEn({ x, y, z })
    if (sol === null) {
      vides.add(vide)
      return null
    }
    const piece = dans({ x, z, sol })
    // Depuis le dessus de la pièce : dans l'épaisseur d'une pièce pleine (une porte), le rayon la prendrait pour un plafond.
    const de = piece ? pieces.get(piece)!.taille[1] + 0.05 : 0.3
    const plafond = lancerRayon([x, sol + de, z], [0, 1, 0], 12)
    const c: Case = { x, z, sol, haut: 0, place: plafond === null ? Infinity : Math.max(0, plafond + de - HAUTEUR_JOUEUR), piece }
    cases.set(`${i},${k}`, [...(cases.get(`${i},${k}`) ?? []), c])
    return c
  }
  const rang = (v: number) => Math.round(v / maille)
  const dessus = (c: Case) => c.sol + c.haut + (c.piece ? pieces.get(c.piece)!.taille[1] : 0)
  const voisines = (c: Case) =>
    (c.voisines ??= [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].flatMap(([a, b]) => {
      const v = trouver(rang(c.x) + a!, rang(c.z) + b!, c.sol)
      return v ? [{ c: v, ecart: maille * Math.hypot(a!, b!) }] : []
    }))
  /** Rien du décor entre le haut de cette case et sa voisine : un tas ne traverse pas un mur mince. */
  const ouvert = (a: Case, b: Case, ecart: number) => lancerRayon([a.x, dessus(a) + 0.1, a.z], [(b.x - a.x) / ecart, 0, (b.z - a.z) / ecart], ecart) === null
  function ebouler(depart: Case[]) {
    releve = null
    // Un ensemble garde l'ordre d'entrée et ne prend une case qu'une fois. La borne n'est qu'une sécurité.
    const file = new Set(depart)
    let n = 0
    for (const c of file) {
      if (++n > ETAPES) break
      file.delete(c)
      for (const { c: v, ecart } of voisines(c)) {
        const trop = dessus(c) - dessus(v) - pente * ecart
        if (trop < 0.05 || c.haut <= 0 || !ouvert(c, v, ecart)) continue
        // Un quart à la fois : un éboulement partagé entre les voisines reste rond.
        const part = Math.min(c.haut, trop / 4)
        c.haut -= part
        v.haut += part
        file.add(v).add(c)
      }
    }
  }
  /** Ajoute ce volume (m³) au tas, là. */
  function verser(x: number, z: number, y: number, volume: number) {
    const c = trouver(rang(x), rang(z), y)
    if (!c) return
    c.haut = Math.max(0, c.haut + volume / maille ** 2)
    ebouler([c])
  }
  const toutes = () => [...cases.values()].flat()
  /** Ce que cette case ajoute sous les pieds ; null : une pièce qu'on ne franchit pas. Une pièce porte à sa vraie hauteur, les corps s'enfoncent. */
  const monte = (c: Case, morts = false) => (c.piece && !morts ? (franchies.has(c.piece) ? c.haut + pieces.get(c.piece)!.taille[1] + ENJAMBE : null) : c.haut)

  const relief = () => {
    if (releve) return releve
    const tas: Tas = {}
    for (const [colonne, siennes] of cases)
      for (const c of siennes) if (c.haut > 0.01) tas[`${colonne},${Math.round(c.sol)}`] = [dessus(c) - c.haut, Math.min(c.haut, c.place)].map((v) => Math.round(v * 100) / 100) as [number, number]
    return (releve = { tas, colonnes: enColonnes(tas) })
  }

  return {
    verser,
    /** Les tas de maintenant ; le même objet tant qu'ils n'ont pas bougé. */
    relief: () => relief().tas,
    /** De combien les morts élèvent celui qui a ses pieds là : rien s'il est à côté ou plus haut qu'eux. */
    sous({ x, z, pieds }: { x: number; z: number; pieds: number }): number {
      if (!cases.size) return 0
      const loin = lancerRayon([x, pieds + 0.3, z], [0, -1, 0], 6, true)
      return loin === null ? 0 : Math.max(0, Math.min(loin - 0.3, epaisseur(relief().colonnes, x, z, pieds + 0.3 - loin)))
    },
    /** De combien les pieds sont au-dessus du sol `y`, en ce point ; `morts` : sur les corps seulement, sans la pièce qu'on escalade. */
    hauteur(x: number, z: number, y: number, morts = false): number {
      if (!cases.size) return 0
      const [i, k] = [Math.floor(x / maille), Math.floor(z / maille)]
      const [a, b] = [x / maille - i, z / maille - k]
      let [somme, poids] = [0, 0]
      for (const [di, dk, p] of [[0, 0, (1 - a) * (1 - b)], [1, 0, a * (1 - b)], [0, 1, (1 - a) * b], [1, 1, a * b]] as const) {
        const c = connue(i + di, k + dk, y)
        const h = c ? monte(c, morts) : 0
        if (h === null) continue
        somme += Math.min(h, (c?.place ?? 0) + ENJAMBE) * p
        poids += p
      }
      return poids > 0 ? Math.max(0, somme / poids - ENJAMBE) : 0
    },
    /** Une explosion, à cette hauteur `y`, rejette le haut du tas tout autour. */
    souffler(x: number, z: number, y: number) {
      let reste = SOUFFLE.volume
      const pris = toutes().filter((c) => c.haut > 0 && Math.abs(c.sol - y) < 3 && Math.hypot(c.x - x, c.z - z) < SOUFFLE.rayon).sort((a, b) => b.haut - a.haut)
      for (const c of pris) {
        const part = Math.min(c.haut / 2, reste / maille ** 2)
        c.haut -= part
        reste -= part * maille ** 2
      }
      const jete = (SOUFFLE.volume - reste) / 12
      if (jete > 0) for (let n = 0; n < 12; n++) verser(x + SOUFFLE.rejet * Math.cos((n * Math.PI) / 6), z + SOUFFLE.rejet * Math.sin((n * Math.PI) / 6), pris[0]!.sol, jete)
      ebouler(toutes().filter((c) => c.haut > 0 && Math.hypot(c.x - x, c.z - z) < 2 * SOUFFLE.rejet))
    },
    /** Ce qui se dresse en ce moment : les tas s'appuient dessus, et s'effondrent quand cela tombe. */
    dresser(debout: ReadonlyMap<string, Volume>) {
      pieces = debout
      vides.clear() // le décor a pu s'ouvrir
      for (const c of toutes()) {
        // Ceux qu'elle portait s'en vont avec elle, à l'image aussi (`dresser`, src/goules/monde.ts).
        if (c.piece && !debout.has(c.piece)) c.haut = 0
        c.piece = dans(c)
      }
      ebouler(toutes().filter((c) => c.haut > 0))
    },
    /** Les pièces que les tas permettent d'escalader : il s'en dresse un de l'autre côté qu'un joueur, et il reste au-dessus d'elles de quoi se tenir debout. */
    franchissables(joueurs: readonly { x: number; z: number }[]): ReadonlySet<string> {
      const deLAutreCote = (c: Case, { centre: [x, , z], taille, lacet = 0 }: Volume) => {
        const [a, b] = taille[0] < taille[2] ? tourne(1, 0, lacet) : tourne(0, 1, lacet)
        const cote = (p: { x: number; z: number }) => (p.x - x) * a + (p.z - z) * b
        return joueurs.some((j) => cote(j) * cote(c) < 0)
      }
      const pied = new Map<string, number>()
      for (const c of toutes()) {
        if (c.piece || c.haut < 1) continue
        for (const [nom, volume] of pieces) if (auPied(c, volume) && c.place >= volume.taille[1] && distanceAuVolume(c, volume) < 2.5 * maille && c.sol + c.haut > volume.centre[1] + volume.taille[1] / 2 - A_BOUT_DE_BRAS && deLAutreCote(c, volume) && libreAuDessus(c, volume)) pied.set(nom, (pied.get(nom) ?? 0) + 1)
      }
      return (franchies = new Set([...pied].filter(([, combien]) => combien >= DE_FRONT).map(([nom]) => nom)))
    },
    /** Le milieu de chaque case où l'on monte sur les morts. */
    tas: (): Point[] => toutes().filter((c) => (monte(c) ?? 0) > GENE).map((c) => ({ x: c.x, y: c.sol, z: c.z })),
  }
}
