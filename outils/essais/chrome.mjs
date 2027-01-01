// Le jeu servi et un Chrome sans fenêtre pour le piloter : interface.mjs et photo.mjs s'en servent.  NIVEAU=2 : le second niveau. ACCUEIL=1 : s'arrêter à l'accueil, où rien n'est encore chargé. RELAIS=1 : à plusieurs, ne passer que par le relais.
import { spawn } from 'node:child_process'
import { rmSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, preview } from 'vite'
import { SANS_SOURIS } from '../sans-souris.mjs'

export const attendre = (ms) => new Promise((r) => setTimeout(r, ms))

/** Sans adresse, construit le jeu à part et le sert. Ouvre la page dans Chrome ; `fermer` arrête tout ce qui a été lancé. */
export async function ouvrir(adresseDonnee, port = 4197) {
  const profil = await mkdtemp(join(tmpdir(), 'canton-chrome-'))
  let serveur
  let adresse = adresseDonnee
  if (!adresse) {
    // Hors de `dist/` : le lanceur du porteur peut être en train de le servir.
    const dossier = { build: { outDir: join(profil, 'jeu') }, logLevel: 'error' }
    try {
      await build(dossier)
      serveur = await preview({ ...dossier, preview: { port } })
    } catch (erreur) {
      rmSync(profil, { recursive: true, force: true })
      throw erreur
    }
    adresse = serveur.resolvedUrls.local[0]
  }
  const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profil}`, '--window-size=1366,768', '--mute-audio', '--no-first-run', 'about:blank'], { stdio: 'ignore' })
  const fermeture = new Promise((r) => chrome.on('exit', r).on('error', r))
  // Une page plantée ne répond plus : Chrome se ferme quand même.
  setTimeout(() => { console.error('Chrome : plus de trois minutes, abandon.'); chrome.kill(); try { rmSync(profil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) } finally { process.exit(1) } }, 180_000).unref()
  let ws
  const fermer = async () => {
    ws?.send(JSON.stringify({ id: 0, method: 'Browser.close' }))
    setTimeout(() => chrome.kill(), 3000).unref()
    await fermeture
    await serveur?.close()
    await rm(profil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {})
  }
  try {
    let page
    for (let i = 0; i < 60 && !page; i++) {
      await attendre(250)
      // Le port que ce Chrome-ci a pris : jamais celui d'une autre session.
      const pris = (await readFile(join(profil, 'DevToolsActivePort'), 'utf8').catch(() => '')).split('\n')[0]
      page = pris && await fetch(`http://127.0.0.1:${pris}/json`).then((r) => r.json()).then((l) => l.find((p) => p.type === 'page')).catch(() => null)
    }
    ws = new WebSocket(page.webSocketDebuggerUrl)
    await new Promise((r) => (ws.onopen = r))
    const attentes = new Map()
    const [exceptions, avertis] = [[], []]
    ws.onmessage = ({ data }) => {
      const m = JSON.parse(data)
      if (m.id) attentes.get(m.id)(m)
      else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'warning') avertis.push(m.params.args.map((x) => x.value).join(' '))
      else if (m.method === 'Runtime.exceptionThrown') exceptions.push(m.params.exceptionDetails.exception?.description)
    }
    let numero = 0
    const cmd = (method, params = {}) => new Promise((r) => { attentes.set(++numero, r); ws.send(JSON.stringify({ id: numero, method, params })) })
    const dire = async (expression) => {
      const { result } = await cmd('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
      if (result.exceptionDetails) throw Error(`${expression} : ${result.exceptionDetails.exception?.description}`)
      return result.result.value
    }
    await cmd('Page.enable')
    await cmd('Runtime.enable')
    await cmd('Emulation.setFocusEmulationEnabled', { enabled: true })
    await cmd('Page.addScriptToEvaluateOnNewDocument', { source: SANS_SOURIS + (process.env.RELAIS ? ';RTCPeerConnection = class extends RTCPeerConnection { constructor(c) { super({ ...c, iceTransportPolicy: "relay" }) } }' : '') })
    await cmd('Page.navigate', { url: `${adresse}${adresse.includes('?') ? '&' : '?'}${process.env.ACCUEIL ? '' : 'entrer=1&'}${process.env.NIVEAU ? `niveau=${process.env.NIVEAU}` : ''}` })
    return { cmd, dire, exceptions, avertis, fermer }
  } catch (erreur) {
    await fermer()
    throw erreur
  }
}
