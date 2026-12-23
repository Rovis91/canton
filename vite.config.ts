/// <reference types="vitest/config" />
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  // Les modèles 3D sont des fichiers à servir tels quels : https://vite.dev/config/shared-options#assetsinclude
  assetsInclude: ['**/*.glb'],
  // Délai large : la machine du projet est lente quand plusieurs choses tournent, et les tests rejouent de longues parties.
  test: { environment: 'node', testTimeout: 120_000 },
})
