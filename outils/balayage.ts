// `npm run balayage` : balaie le déplacement sur le décor du jeu, ou sur la liste de pavés d'un fichier JSON donné en argument
// (`npm run balayage -- chemin/vers/paves.json`). Sans affichage, quatre graines fixes ; sort en erreur si un invariant casse.
import { readFileSync } from 'node:fs'
import { balayer } from '../src/partie/balayage.ts'
import type { Decor } from '../src/partie/decor.ts'
import { DECORS, DECOR_DES_OUTILS } from '../src/partie/decors.ts'

const DEPARTS = 1000
const GRAINES = [1, 2, 3, 4]

const triplet = (t: unknown) => Array.isArray(t) && t.length === 3 && t.every((n) => typeof n === 'number')
function lire(fichier: string): Decor {
  const paves: unknown = JSON.parse(readFileSync(fichier, 'utf8'))
  if (!Array.isArray(paves) || !paves.every((p) => typeof p?.type === 'string' && triplet(p.centre) && triplet(p.taille)))
    throw new Error(`${fichier} : attendu une liste de pavés, chacun avec « type », « centre » [x, y, z] et « taille » [x, y, z].`)
  return { paves, depart: { x: 0, z: 0 } }
}

const fichier = process.argv[2]
const decor: Decor = fichier ? lire(fichier) : DECORS[DECOR_DES_OUTILS].decor
for (const graine of GRAINES) {
  const debut = performance.now()
  const defauts = await balayer(decor, DEPARTS, graine)
  const duree = ((performance.now() - debut) / 1000).toFixed(0)
  console.log(`Balayage de ${fichier ?? decor.aLEcran?.dans ?? decor.nom} : ${DEPARTS} départs, graine ${graine}, ${duree} s.`)
  for (const invariant of ['mur traversé', 'suspension', 'pas sans déplacement'] as const) {
    const trouves = defauts.filter((d) => d.invariant === invariant)
    console.log(`- ${invariant} : ${trouves.length}`)
    for (const d of trouves.slice(0, 20)) console.log(`    départ ${d.depart}, pas ${d.pas} : x ${d.x.toFixed(2)}, pieds ${d.pieds.toFixed(2)}, z ${d.z.toFixed(2)}`)
  }
  if (defauts.length > 0) process.exitCode = 1
}
if (process.exitCode) console.error('Balayage : un invariant casse.')
