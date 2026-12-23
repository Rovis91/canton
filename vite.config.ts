/// <reference types="vitest/config" />
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  // Les modèles 3D sont des fichiers à servir tels quels : https://vite.dev/config/shared-options#assetsinclude
  assetsInclude: ['**/*.glb'],
  test: { environment: 'node' },
})
