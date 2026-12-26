// La page d'écoute (E3, son) : `son.html`, construite dans son propre dossier pour que le jeu de `dist/` ne change pas.
// https://vite.dev/config/build-options#build-rolldownoptions
import { defineConfig, mergeConfig } from 'vite'
import jeu from './vite.config.ts'

export default mergeConfig(jeu, defineConfig({ build: { outDir: 'dist-son', rolldownOptions: { input: 'son.html' } } }))
