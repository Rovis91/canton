// Ce qui passe d'un ordinateur à l'autre (#124) : d'un état au suivant, seulement ce qui a changé. L'ordre d'arrivée est garanti par la liaison (liaison.ts) : chacun garde de son côté le dernier état connu.
export type Arbre = null | boolean | number | string | Arbre[] | { [cle: string]: Arbre }
/** `[valeur]` : la nouvelle valeur ; 0 : la clé s'en va ; un objet : l'écart de chaque clé, et `#` la longueur d'une liste. */
export type Ecart = [Arbre] | 0 | { [cle: string]: Ecart | number }

const INFINI = '∞'
/** Une copie que JSON sait porter : au millième près, ou à la finesse voulue ; un ensemble devient une liste. */
export function aplatir(v: unknown, finesse = 1000): Arbre {
  if (typeof v === 'number') return v === Infinity ? INFINI : Number.isFinite(v) ? Math.round(v * finesse) / finesse : null
  if (v === null || v === undefined || typeof v === 'function') return null
  if (typeof v !== 'object') return v as Arbre
  if (Array.isArray(v) || v instanceof Set) return [...v].map((x) => aplatir(x, finesse))
  const copie: { [cle: string]: Arbre } = {}
  for (const cle of Object.keys(v)) {
    const valeur = (v as Record<string, unknown>)[cle]
    if (valeur !== undefined) copie[cle] = aplatir(valeur, finesse)
  }
  return copie
}
const estObjet = (v: unknown): v is Record<string, never> => typeof v === 'object' && v !== null

/** De `a` à `b` ; undefined : rien n'a changé. */
export function ecart(a: Arbre | undefined, b: Arbre): Ecart | undefined {
  if (a === b) return undefined
  if (!estObjet(a) || !estObjet(b) || Array.isArray(a) !== Array.isArray(b)) return [b]
  const [de, vers] = [a as unknown as Record<string, Arbre>, b as unknown as Record<string, Arbre>]
  const liste = Array.isArray(b)
  const e: Record<string, Ecart | number> = {}
  let rien = true
  for (const cle of Object.keys(vers)) {
    const change = ecart(Object.hasOwn(de, cle) ? de[cle] : undefined, vers[cle]!)
    if (change === undefined) continue
    e[cle] = change
    rien = false
  }
  if (liste) {
    if ((a as unknown as Arbre[]).length !== b.length) {
      e['#'] = b.length
      rien = false
    }
  } else for (const cle of Object.keys(de)) if (!Object.hasOwn(vers, cle)) {
    e[cle] = 0
    rien = false
  }
  return rien ? undefined : e
}

/** Ce qui arrive d'un autre ordinateur finit parfois dans la page : une balise n'y entre pas. */
export const relever = (v: Arbre): Arbre => (v === INFINI ? Infinity : typeof v === 'string' ? v.replace(/[<>&"]/g, '') : Array.isArray(v) ? v.map(relever) : estObjet(v) ? Object.fromEntries(Object.entries(v).map(([cle, valeur]) => [cle, relever(valeur)])) : v)
/** L'état d'après. Ce qui n'a pas changé reste le même objet ; l'ancien n'est pas touché. */
export function appliquer(a: Arbre | undefined, e: Ecart): Arbre {
  if (e === 0) return null
  if (Array.isArray(e)) return relever(e[0])
  if (Array.isArray(a)) {
    const copie = [...a]
    const { '#': longueur = a.length, ...rangs } = e
    // Une longueur folle ne remplit pas la mémoire : un écart honnête apporte chaque élément qu'il ajoute.
    copie.length = Math.min(Math.max(0, Math.floor(Number(longueur)) || 0), a.length + Object.keys(rangs).length)
    for (const [rang, change] of Object.entries(rangs)) if (Number(rang) < copie.length) copie[Number(rang)] = appliquer(a[Number(rang)], change as Ecart)
    return copie
  }
  const copie: Record<string, Arbre> = { ...(estObjet(a) ? (a as Record<string, Arbre>) : {}) }
  for (const [cle, change] of Object.entries(e)) {
    if (change === 0) delete copie[cle]
    else if (cle !== '__proto__') copie[cle] = appliquer(copie[cle], change as Ecart)
  }
  return copie
}

const [LIEUX, ANGLES] = [new Set(['x', 'y', 'z', 'pieds', 'yeux']), new Set(['cap', 'lacet', 'tangage'])]
const POINTS = new Set(['position', 'rotation', 'bout'])
/** Plus loin que ça d'un état au suivant (m), il a été mis ailleurs : on ne le montre pas traverser le décor. */
const SAUT = 3
const melerListe = (a: readonly number[], b: readonly number[], part: number) => (a.length === b.length && a.every((v, i) => Math.abs(b[i]! - v) < SAUT) ? a.map((v, i) => v + (b[i]! - v) * part) : a)
/** Entre deux états, à cette part du chemin : les places et les angles se suivent, le reste est celui de `a`. Dans une liste, chacun se retrouve par son `id`, son `rang` ou son `nom`. */
export function entre<T>(a: T, b: unknown, part: number): T {
  if (!estObjet(a) || !estObjet(b) || a === b) return a
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || !estObjet(a[0])) return a
    const qui = (o: Record<string, unknown>) => o['id'] ?? o['rang'] ?? o['nom']
    const suivants = new Map((b as Record<string, unknown>[]).map((o, i) => [qui(o) ?? i, o]))
    return a.map((o, i) => entre(o, suivants.get(qui(o) ?? i), part)) as T
  }
  const [de, vers] = [a as Record<string, unknown>, b as Record<string, unknown>]
  const loin = Math.hypot(Number(vers['x'] ?? 0) - Number(de['x'] ?? 0), Number(vers['z'] ?? 0) - Number(de['z'] ?? 0)) > SAUT
  const copie: Record<string, unknown> = {}
  for (const cle of Object.keys(de)) {
    const [v, w] = [de[cle], vers[cle]]
    if (typeof v === 'number' && typeof w === 'number' && LIEUX.has(cle)) copie[cle] = loin ? v : v + (w - v) * part
    else if (typeof v === 'number' && typeof w === 'number' && ANGLES.has(cle)) copie[cle] = v + Math.atan2(Math.sin(w - v), Math.cos(w - v)) * part
    else if (POINTS.has(cle) && Array.isArray(v) && Array.isArray(w)) copie[cle] = melerListe(v, w, part)
    else copie[cle] = entre(v, w, part)
  }
  return copie as T
}
