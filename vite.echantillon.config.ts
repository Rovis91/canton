// L'échantillon de style (E3) : une page à part, `echantillon.html`, construite dans son propre dossier pour que son poids se
// mesure seul et que le jeu de `dist/` ne change pas. https://vite.dev/config/build-options#build-rolldownoptions
import { defineConfig, mergeConfig } from 'vite'
import jeu from './vite.config.ts'

export default mergeConfig(jeu, defineConfig({ build: { outDir: 'dist-echantillon', rolldownOptions: { input: 'echantillon.html' } } }))
