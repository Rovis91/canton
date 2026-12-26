// La page des goules : une page à part, `goules.html`, construite dans son propre dossier comme l'échantillon
// (vite.echantillon.config.ts), pour que son poids se mesure seul et que le jeu de `dist/` ne change pas.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { defineConfig, mergeConfig, type Plugin } from 'vite'
import { FAMILLES, peser } from './src/echantillon/poids.ts'
import jeu from './vite.config.ts'

const DOSSIER = 'dist-goules'
const mo = (octets: number) => `${(octets / 1e6).toFixed(2).replace('.', ',')} Mo`

/** À la fin de la construction : pèse chaque fichier construit, brut et compressé, écrit `poids.json` et le dit dans le terminal. */
const poids = (): Plugin => ({
  name: 'canton-poids-goules',
  apply: 'build',
  closeBundle() {
    const fichiers = readdirSync(DOSSIER, { recursive: true, withFileTypes: true })
      .filter((entree) => entree.isFile() && entree.name !== 'poids.json')
      .map((entree) => {
        const contenu = readFileSync(join(entree.parentPath, entree.name))
        return { nom: entree.name, brut: contenu.length, gzip: gzipSync(contenu).length }
      })
    const { familles, total } = peser(fichiers)
    writeFileSync(join(DOSSIER, 'poids.json'), JSON.stringify({ familles, total, fichiers }, null, 2))
    console.log(`\nPoids de la page des goules, compressé : ${mo(total.gzip)}\n${FAMILLES.map((nom) => `${nom} ${mo(familles[nom].gzip)}`).join(' — ')}\n`)
  },
})

export default mergeConfig(jeu, defineConfig({ plugins: [poids()], build: { outDir: DOSSIER, rolldownOptions: { input: 'goules.html' } } }))
