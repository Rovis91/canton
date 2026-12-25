// L'échantillon de style (E3) : une page à part, `echantillon.html`, construite dans son propre dossier pour que son poids se
// mesure seul et que le jeu de `dist/` ne change pas. https://vite.dev/config/build-options#build-rolldownoptions
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { defineConfig, mergeConfig, type Plugin } from 'vite'
import { peser, textePoids } from './src/echantillon/poids.ts'
import jeu from './vite.config.ts'

const DOSSIER = 'dist-echantillon'

/** À la fin de la construction : pèse chaque fichier construit, brut et compressé, écrit `poids.json` et le dit dans le terminal. */
const poids = (): Plugin => ({
  name: 'canton-poids',
  apply: 'build',
  closeBundle() {
    const fichiers = readdirSync(DOSSIER, { recursive: true, withFileTypes: true })
      .filter((entree) => entree.isFile() && entree.name !== 'poids.json')
      .map((entree) => {
        const contenu = readFileSync(join(entree.parentPath, entree.name))
        return { nom: entree.name, brut: contenu.length, gzip: gzipSync(contenu).length }
      })
    const resultat = peser(fichiers)
    writeFileSync(join(DOSSIER, 'poids.json'), JSON.stringify({ ...resultat, fichiers }, null, 2))
    console.log(`\n${textePoids(resultat)}\n`)
  },
})

export default mergeConfig(jeu, defineConfig({ plugins: [poids()], build: { outDir: DOSSIER, rolldownOptions: { input: 'echantillon.html' } } }))
