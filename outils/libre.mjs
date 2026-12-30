// Attend que la machine ait assez de mémoire libre avant une tâche lourde (docs/WORKFLOW.md, « Outils de la machine »).
// Sans file d'attente : d'ordinaire, `npm run tour -- <commande>` (tour.mjs) attend la mémoire et son tour.
//   npm run libre && <commande>          3 Go, vingt-cinq minutes au plus
//   npm run libre -- 4 60                4 Go, soixante minutes au plus
import { freemem } from 'node:os'

const [go = 3, minutes = 25] = process.argv.slice(2).map(Number)
if (!(go > 0 && minutes >= 0)) throw Error('attendu : npm run libre -- [Go] [minutes]')
const libre = () => freemem() / 2 ** 30
const fin = Date.now() + minutes * 60_000
while (libre() < go && Date.now() < fin) await new Promise((r) => setTimeout(r, 10_000))
console.log(`${libre().toFixed(1)} Go libres, ${go} demandés`)
process.exitCode = libre() < go ? 1 : 0
