/// <reference types="vitest/config" />
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  // Les modèles 3D sont des fichiers à servir tels quels : https://vite.dev/config/shared-options#assetsinclude
  assetsInclude: ['**/*.glb'],
  // Le jeu tient en un seul fichier de 5 Mo, moteur physique compris : pas d'avertissement de taille dans la fenêtre du lanceur.
  build: { chunkSizeWarningLimit: 6000 },
  // Délai large : la machine du projet est lente quand plusieurs choses tournent, et les tests rejouent de longues parties.
  test: { environment: 'node', testTimeout: 120_000 },
})
