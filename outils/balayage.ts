// `npm run balayage` : balaie le déplacement sur l'arène, ou sur la liste de pavés d'un fichier JSON donné en argument
// (`npm run balayage -- chemin/vers/paves.json`). Sans affichage, graine fixe ; sort en erreur si un invariant casse.
import { readFileSync } from 'node:fs'
import { ARENE } from '../src/partie/arene.ts'
import { balayer } from '../src/partie/balayage.ts'
import type { Decor } from '../src/partie/decor.ts'

const DEPARTS = 1000
const GRAINE = 1

const triplet = (t: unknown) => Array.isArray(t) && t.length === 3 && t.every((n) => typeof n === 'number')
function lire(fichier: string): Decor {
  const paves: unknown = JSON.parse(readFileSync(fichier, 'utf8'))
  if (!Array.isArray(paves) || !paves.every((p) => triplet(p?.centre) && triplet(p?.taille)))
    throw new Error(`${fichier} : attendu une liste de pavés, chacun avec « type », « centre » [x, y, z] et « taille » [x, y, z].`)
  return { paves, depart: { x: 0, z: 0 } }
}

const fichier = process.argv[2]
const debut = performance.now()
const defauts = await balayer(fichier ? lire(fichier) : ARENE, DEPARTS, GRAINE)
const duree = ((performance.now() - debut) / 1000).toFixed(0)
console.log(`Balayage de ${fichier ?? 'l’arène'} : ${DEPARTS} départs, graine ${GRAINE}, ${duree} s.`)
for (const invariant of ['mur traversé', 'suspension', 'pas sans déplacement'] as const) {
  const trouves = defauts.filter((d) => d.invariant === invariant)
  console.log(`- ${invariant} : ${trouves.length}`)
  for (const d of trouves.slice(0, 20)) console.log(`    départ ${d.depart}, pas ${d.pas} : x ${d.x.toFixed(2)}, pieds ${d.pieds.toFixed(2)}, z ${d.z.toFixed(2)}`)
}
if (defauts.length > 0) {
  console.error('Balayage : un invariant casse.')
  process.exitCode = 1
}
