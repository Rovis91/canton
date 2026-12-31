// Le jeu tel qu'il sera publié, construit en mémoire : son poids (GDD § 6) et les droits de la musique des haut-parleurs (#82).
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { build } from 'vite'
import { beforeAll, expect, test, vi } from 'vitest'

/** Mo. */
const AVANT_DE_JOUER = 20
const EN_TOUT = 35
/** Ce que GitHub Pages sert compressé (relevé le 2026-12-24) ; le reste compte pour sa taille. */
const COMPRESSES = /\.(js|css|html|txt|glb)$/
/** Celle des haut-parleurs, et tout son posé dans `public/` : ceux du jeu sont dans `src/son/sons/`. */
const estMusique = (chemin: string) => /^radio\/|^public\/.*(radio\/|\.(ogg|opus|mp3|m4a|wav|flac)$)/i.test(chemin)
/** Ce que chaque niveau ne télécharge pas : il ne l'attend pas pour commencer (src/style/ambiance.ts). */
const DU_QUARTIER = /\/(quartier\.(glb|json)|lumiere\.webp|sondes\.webp|vues\.bin|papiers\.webp)$/
const DU_VILLAGE = /(^|\/|-)(village|tireur|crabe)\b/
const DU_TEMPLE = /(^|\/|-)(temple|vivante|ancien)\b/
const AILLEURS = [[DU_VILLAGE, DU_TEMPLE, /-(aquatique|compagnon)\b/], [DU_QUARTIER, DU_TEMPLE], [DU_QUARTIER, DU_VILLAGE]]
/** Les licences qui permettent de la redistribuer dans le jeu. */
const LIBRE = /\b(CC0|CC BY(-SA)? \d|domaine public)/

let fichiers: { nom: string; origine: string; mo: number }[]
beforeAll(async () => {
  // Sans cela, la construction croit servir aux essais et n'est plus celle qu'on publie.
  vi.stubEnv('NODE_ENV', 'production')
  const construit = (await build({ logLevel: 'error', build: { write: false } })) as { output: ({ fileName: string } & ({ type: 'chunk'; code: string } | { type: 'asset'; source: string | Uint8Array; originalFileNames: string[] }))[] }
  vi.unstubAllEnvs()
  const mo = (nom: string, contenu: string | Uint8Array) => (COMPRESSES.test(nom) ? gzipSync(contenu).length : Buffer.byteLength(contenu)) / 1e6
  fichiers = [
    ...construit.output.map((f) => ({ nom: f.fileName, origine: f.type === 'asset' ? (f.originalFileNames[0] ?? '') : '', mo: mo(f.fileName, f.type === 'asset' ? f.source : f.code) })),
    // Vite recopie `public/` tel quel, même ce que git ignore.
    ...readdirSync('public', { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => {
      const chemin = join(f.parentPath, f.name).replaceAll('\\', '/')
      return { nom: f.name, origine: chemin, mo: mo(f.name, readFileSync(chemin)) }
    }),
  ]
}, 120_000)

test('moins de 20 Mo avant de pouvoir jouer à chaque niveau, moins de 35 Mo pour tout le jeu publié', () => {
  const poids = (lesquels: typeof fichiers) => lesquels.reduce((somme, f) => somme + f.mo, 0)
  // La construction a bien rendu le jeu entier.
  expect(fichiers.map((f) => f.nom)).toEqual(expect.arrayContaining(['index.html', 'licences-autres.txt', expect.stringMatching(/quartier.*\.glb$/)]))
  for (const ailleurs of AILLEURS) {
    for (const lieu of ailleurs) expect(fichiers.some((f) => lieu.test(f.origine))).toBe(true)
    expect(poids(fichiers.filter((f) => !estMusique(f.origine) && !ailleurs.some((lieu) => lieu.test(f.origine) || lieu.test(f.nom))))).toBeLessThan(AVANT_DE_JOUER)
  }
  expect(poids(fichiers)).toBeLessThan(EN_TOUT)
})

// La mise en ligne part de ce que git suit (`.github/workflows/en-ligne.yml`) : la musique posée dans `radio/`, que git ignore, ne joue que
// sur cette machine et n'est pas contrôlée. Elle compte dans le poids.
test('chaque musique suivie par git ou posée dans `public/` a sa ligne dans SONS.md, avec une licence qui permet de la publier et sa source, reprise dans le fichier de licences', () => {
  const suivis = execFileSync('git', ['ls-files', '-z', 'radio', 'public'], { encoding: 'utf8' }).split('\0')
  const lignes = readFileSync('docs/SONS.md', 'utf8').split(/\r?\n/)
  const licences = readFileSync('public/licences-autres.txt', 'utf8')
  const inscrite = (chemin: string) =>
    lignes.some((ligne) => {
      const source = /https:\/\/[^\s>|)]+/.exec(ligne)?.[0]
      return ligne.startsWith(`| \`${chemin}\` |`) && LIBRE.test(ligne.split('|').at(-2)!) && source && licences.includes(source)
    })
  expect([...suivis, ...fichiers.map((f) => f.origine).filter((o) => o.startsWith('public/'))].filter((chemin) => estMusique(chemin) && !inscrite(chemin))).toEqual([])
})
