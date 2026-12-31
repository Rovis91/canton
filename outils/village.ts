// Donne à Blender la carte des niveaux bâtis à la main : src/partie/village.ts et temple.ts → outils/blender/decor/village.json et temple.json. `npm run village`, à chaque changement de l'une ; un essai le rappelle.
import { writeFileSync } from 'node:fs'
import { MUSIQUE } from '../src/objets/musiqueDuVillage.ts'
import { PLAN_DU_TEMPLE } from '../src/partie/temple.ts'
import { PLAN_DU_VILLAGE } from '../src/partie/village.ts'

for (const [nom, plan] of Object.entries({ village: { musique: MUSIQUE, ...PLAN_DU_VILLAGE }, temple: PLAN_DU_TEMPLE }))
  writeFileSync(`outils/blender/decor/${nom}.json`, JSON.stringify(plan, (_, v) => (typeof v === 'number' ? +v.toFixed(4) : v)) + '\n')
