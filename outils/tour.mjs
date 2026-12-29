// La file d'attente des tâches lourdes de la machine, commune à toutes les sessions : une seule à la fois.
//   npm run tour -- <commande> [arguments]        attend son tour et 3 Go libres, lance, rend le tour
//   npm run tour -- --go 4 <commande> [arguments]  4 Go
// Le tour est un port local tenu ouvert : le système le rend tout seul si la commande ou la session meurt.
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { freemem } from 'node:os'

const PORT = Number(process.env.TOUR_PORT ?? 4399)
const args = process.argv.slice(2)
const go = args[0] === '--go' ? Number(args.splice(0, 2)[1]) : 3
if (!args.length || !(go >= 0)) throw Error('attendu : npm run tour -- [--go N] <commande> [arguments]')
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))
const prendre = () => new Promise((oui) => {
  const s = createServer()
  s.once('error', () => oui(null))
  s.listen({ port: PORT, host: '127.0.0.1', exclusive: true }, () => oui(s))
})

let tour
for (let dit = false; !(tour = await prendre()); dit = true) {
  if (!dit) console.log('tour : une autre tâche lourde tourne, j’attends')
  await dodo(5000)
}
for (let dit = false; freemem() < go * 2 ** 30; dit = true) {
  if (!dit) console.log(`tour : ${(freemem() / 2 ** 30).toFixed(1)} Go libres, j’en attends ${go}`)
  await dodo(10_000)
}
// Sous Windows, `npm` et les .cmd demandent l'interpréteur ; les arguments à espaces y sont remis entre guillemets.
const windows = process.platform === 'win32'
const fils = windows ? spawn(args.map((a) => (/[\s&|<>^]/.test(a) ? `"${a}"` : a)).join(' '), { stdio: 'inherit', shell: true }) : spawn(args[0], args.slice(1), { stdio: 'inherit' })
fils.on('exit', (code) => process.exit(code ?? 1))
fils.on('error', (e) => { console.error(e.message); process.exit(1) })
