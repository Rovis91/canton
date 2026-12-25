// La construction de la page des objets 3D, à part de celle du jeu : même réglages (vite.config.ts), autre page, autre dossier.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { defineConfig, mergeConfig, type Plugin } from 'vite'
import { peserObjets } from './src/objets/poids.ts'
import jeu from './vite.config.ts'

const DOSSIER = 'dist-objets'

/** À la fin de la construction : pèse chaque fichier, écrit `poids.json` (lu par la page) et le dit dans le terminal. */
const poids = (): Plugin => ({
  name: 'canton-poids-objets',
  apply: 'build',
  closeBundle() {
    const fichiers = readdirSync(DOSSIER, { recursive: true, withFileTypes: true })
      .filter((entree) => entree.isFile() && entree.name !== 'poids.json')
      .map((entree) => {
        const contenu = readFileSync(join(entree.parentPath, entree.name))
        return { nom: entree.name, brut: contenu.length, gzip: gzipSync(contenu).length }
      })
    const resultat = peserObjets(fichiers)
    writeFileSync(join(DOSSIER, 'poids.json'), JSON.stringify({ ...resultat, fichiers }, null, 2))
    console.log(`\n${resultat.texte}\n`)
  },
})

export default mergeConfig(jeu, defineConfig({ plugins: [poids()], publicDir: false, build: { outDir: DOSSIER, rolldownOptions: { input: 'objets.html' } } }))
