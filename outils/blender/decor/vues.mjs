// Ce qui se voit de chaque endroit du quartier (src/objets/vues.ts), à refaire après fabriquer.py. D'ordinaire par `npm run lumiere` ; seul et en entier : npm run tour -- node outils/blender/decor/vues.mjs
//   --partiel [branche]   seulement autour de ce qui a bougé depuis le décor enregistré sur `main` (ou cette branche) : une à deux minutes. Code 3 si ce n'est pas possible
// Ouvre Chrome sans fenêtre sur la vraie carte graphique, trois quarts d'heure. Écrit src/objets/modeles/vues.bin. Arrêté en route, il reprend à la relance.
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { createServer } from 'vite'

const drapeau = process.argv.indexOf('--partiel'), partiel = drapeau > 0, reference = process.argv[drapeau + 1] ?? 'main'
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const serveur = await createServer({ appType: 'custom', configFile: 'vite.objets.config.ts', server: { port: 4187, strictPort: true }, logLevel: 'warn' })
// Une page vide : le jeu ne démarre pas à côté du calcul.
serveur.middlewares.use('/vide', (_, reponse) => reponse.setHeader('Content-Type', 'text/html').end('<!doctype html>'))
// Le décor et la liste d'avant, tels qu'enregistrés : toujours d'accord entre eux sur `main`, les essais y veillent.
serveur.middlewares.use('/base', (demande, reponse) => {
  try {
    reponse.end(execFileSync('git', ['show', `${reference}:src/objets/modeles/${basename(demande.url)}`], { maxBuffer: 2 ** 28, stdio: ['ignore', 'pipe', 'ignore'] }))
  } catch (e) { console.error(`base illisible, ${demande.url} : ${e.message}`); reponse.end() }
})
// Le calcul en cours, gardé toutes les cinquante cases ; écrit à côté puis renommé, pour n'être jamais lu à moitié.
let reprise
serveur.middlewares.use('/reprise', async (demande, reponse) => {
  reprise = join(tmpdir(), `canton-vues-${basename(demande.url)}.bin`)
  if (demande.method === 'POST') {
    const morceaux = []
    for await (const m of demande) morceaux.push(m)
    writeFileSync(reprise + '.tmp', Buffer.concat(morceaux))
    renameSync(reprise + '.tmp', reprise)
    reponse.end()
  } else reponse.end(existsSync(reprise) ? readFileSync(reprise) : undefined)
})
await serveur.listen()
const profil = mkdtempSync(join(tmpdir(), 'canton-vues-')), port = 9300 + Math.floor(Math.random() * 500)
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profil}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', 'about:blank'], { stdio: 'ignore' })
let perdu
const mort = new Promise((_, non) => { perdu = non })
mort.catch(() => {})
chrome.on('error', perdu)
chrome.on('exit', () => perdu(new Error('Chrome s’est arrêté')))
process.on('SIGINT', () => perdu(new Error('interrompu')))
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))
let echec = 1
try {
  let page
  for (let i = 0; i < 60 && !page; i++) {
    await dodo(500)
    page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null)
  }
  if (!page) throw new Error('Chrome ne répond pas')
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((r) => (ws.onopen = r))
  const attente = new Map()
  let n = 0
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data)
    if (m.id) attente.get(m.id)?.(m)
    else if (m.method === 'Runtime.consoleAPICalled') console.log(m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300))
  }
  const dire = (method, params = {}) => Promise.race([mort, new Promise((r) => { attente.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })) })])
  await dire('Runtime.enable')
  const vide = async () => { await dire('Page.navigate', { url: 'http://localhost:4187/vide' }); await dodo(1500) }
  await vide()
  // Le premier import fait préparer three par Vite ; la page est reprise à neuf ensuite.
  await dire('Runtime.evaluate', { awaitPromise: true, expression: "import('/src/objets/vuesCalcul.ts').then(() => 0)" })
  await dodo(4000)
  await vide()
  const { result, error } = await dire('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `import('/src/objets/vuesCalcul.ts').then((m) => m.fabriquer(${partiel}))` })
  if (error) throw new Error(error.message)
  if (typeof result.result?.value !== 'string') throw new Error(result.exceptionDetails?.exception?.description ?? JSON.stringify(result))
  const octets = Buffer.from(result.result.value, 'base64')
  writeFileSync('src/objets/modeles/vues.bin', octets)
  console.log(`vues.bin : ${octets.length} octets`)
  if (reprise) rmSync(reprise, { force: true })
  echec = 0
  await dire('Browser.close').catch(() => {})
} catch (e) {
  console.error(e)
  if (/partiel impossible/.test(e.message)) echec = 3
} finally {
  await dodo(800)
  chrome.kill()
  await serveur.close()
  await dodo(500)
  // Windows tient parfois encore ce dossier : le code de sortie doit rester celui du calcul.
  try { rmSync(profil, { recursive: true, force: true, maxRetries: 5 }) } catch (e) { console.error(`dossier temporaire resté : ${e.message}`) }
  process.exit(echec)
}
