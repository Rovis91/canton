// Ce qui se voit de chaque endroit du quartier (src/objets/vues.ts), à refaire après fabriquer.py : node outils/blender/decor/vues.mjs
// Ouvre Chrome sans fenêtre sur la vraie carte graphique, quelques minutes. Écrit src/objets/modeles/vues.bin.
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'vite'

const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const serveur = await createServer({ configFile: 'vite.objets.config.ts', server: { port: 4187, strictPort: true }, logLevel: 'warn' })
await serveur.listen()
const profil = mkdtempSync(join(tmpdir(), 'canton-vues-')), port = 9300 + Math.floor(Math.random() * 500)
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profil}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', 'about:blank'], { stdio: 'ignore' })
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))
let echec = 1
try {
  let page
  for (let i = 0; i < 60 && !page; i++) {
    await dodo(500)
    page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null)
  }
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((r) => (ws.onopen = r))
  const attente = new Map()
  let n = 0
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data)
    if (m.id) attente.get(m.id)?.(m)
    else if (m.method === 'Runtime.consoleAPICalled') console.log(m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300))
  }
  const dire = (method, params = {}) => new Promise((r) => { attente.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })) })
  await dire('Runtime.enable')
  await dire('Page.navigate', { url: 'http://localhost:4187/version.txt' })
  await dodo(1500)
  // Le premier import fait préparer three par Vite, qui recharge alors la page : on le laisse passer avant le vrai calcul.
  await dire('Runtime.evaluate', { awaitPromise: true, expression: "import('/src/objets/vuesCalcul.ts').then(() => 0)" })
  await dodo(4000)
  const { result, error } = await dire('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: "import('/src/objets/vuesCalcul.ts').then((m) => m.fabriquer())" })
  if (error) throw new Error(error.message)
  if (typeof result.result?.value !== 'string') throw new Error(result.exceptionDetails?.exception?.description ?? JSON.stringify(result))
  const octets = Buffer.from(result.result.value, 'base64')
  writeFileSync('src/objets/modeles/vues.bin', octets)
  console.log(`vues.bin : ${octets.length} octets`)
  echec = 0
  await dire('Browser.close').catch(() => {})
} catch (e) {
  console.error(e)
} finally {
  await dodo(800)
  chrome.kill()
  await serveur.close()
  await dodo(500)
  rmSync(profil, { recursive: true, force: true, maxRetries: 5 })
  process.exit(echec)
}
