// Donne à Blender la carte du village flottant : src/partie/village.ts → outils/blender/decor/village.json. `npm run village`, à chaque changement de la carte ; un essai le rappelle.
import { writeFileSync } from 'node:fs'
import { PLAN_DU_VILLAGE } from '../src/partie/village.ts'

writeFileSync('outils/blender/decor/village.json', JSON.stringify(PLAN_DU_VILLAGE, (_, v) => (typeof v === 'number' ? +v.toFixed(4) : v)) + '\n')
