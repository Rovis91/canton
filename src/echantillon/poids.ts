// Le poids de l'échantillon (spec E3, « Mesures ») : ce que pèse chaque famille de fichiers, et ce que chaque traitement
// téléchargerait s'il était seul, face au budget du jeu (cahier § 6 : 15 Mo compressés).
export const BUDGET = 15_000_000

export interface Fichier {
  /** Nom du fichier construit, sans dossier : Vite y ajoute huit caractères d'empreinte avant l'extension. */
  nom: string
  brut: number
  gzip: number
}
interface Taille {
  brut: number
  gzip: number
}
export const FAMILLES = ['moteur', 'modeles', 'textures', 'sons', 'page'] as const
export type Famille = (typeof FAMILLES)[number]
export interface Poids {
  familles: Record<Famille, Taille>
  total: Taille
  /** Ce que chaque traitement téléchargerait seul, et sa part du budget (de 0 à 1, en compressé). */
  traitements: Record<'A' | 'B' | 'C', Taille & { part: number }>
  budget: number
}

const EXTENSIONS: Record<string, Famille> = { js: 'moteur', wasm: 'moteur', glb: 'modeles', jpg: 'textures', webp: 'textures', png: 'textures', wav: 'sons' }
export const famille = (nom: string): Famille => EXTENSIONS[nom.split('.').pop()!.toLowerCase()] ?? 'page'

// Le décor de chaque traitement : `coin-a.glb` pour A seul ; `coin.glb` et les images de matière pour B et C ; l'image de
// lumière pour C seul. Tout le reste (moteur, goules, barricade, sons, page) sert aux trois.
const EMPREINTE = '-[\\w-]{8}'
const fichier = (nom: string, extension: string) => new RegExp(`^${nom}(${EMPREINTE})?\\.${extension}$`)
const SEULS: [RegExp, string][] = [
  [fichier('coin-a', 'glb'), 'A'],
  [fichier('coin', 'glb'), 'BC'],
  [fichier('coin-lumiere', 'webp'), 'C'],
  [/\.jpg$/, 'BC'],
]
/** Les traitements qui emploient ce fichier. */
export const traitementsDe = (nom: string) => SEULS.find(([motif]) => motif.test(nom))?.[1] ?? 'ABC'

export function peser(fichiers: Fichier[]): Poids {
  const somme = (liste: Fichier[]): Taille => ({ brut: liste.reduce((s, f) => s + f.brut, 0), gzip: liste.reduce((s, f) => s + f.gzip, 0) })
  const seul = (traitement: string) => {
    const taille = somme(fichiers.filter((f) => traitementsDe(f.nom).includes(traitement)))
    return { ...taille, part: taille.gzip / BUDGET }
  }
  return {
    familles: Object.fromEntries(FAMILLES.map((nom) => [nom, somme(fichiers.filter((f) => famille(f.nom) === nom))])) as Record<Famille, Taille>,
    total: somme(fichiers),
    traitements: { A: seul('A'), B: seul('B'), C: seul('C') },
    budget: BUDGET,
  }
}

const mo = (octets: number) => `${(octets / 1e6).toFixed(2).replace('.', ',')} Mo`
const NOMS: Record<Famille, string> = { moteur: 'moteur', modeles: 'modèles', textures: 'images', sons: 'sons', page: 'page' }

/** Le poids en texte, à lire dans le panneau et dans le terminal. Les chiffres sont des poids compressés (gzip). */
export function textePoids(poids: Poids): string {
  return [
    `Poids de l’échantillon, compressé : ${mo(poids.total.gzip)} sur un budget de ${mo(poids.budget)} pour le jeu entier`,
    FAMILLES.map((nom) => `${NOMS[nom]} ${mo(poids.familles[nom].gzip)}`).join(' — '),
    ...(['A', 'B', 'C'] as const).map((t) => `Traitement ${t} seul : ${mo(poids.traitements[t].gzip)}, soit ${(poids.traitements[t].part * 100).toFixed(1).replace('.', ',')} % du budget`),
  ].join('\n')
}
