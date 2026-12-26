import { beforeEach, expect, test, vi } from 'vitest'
import { creerMenu } from './menu.ts'

let joues: { nom: string; quand: number; gain: number }[] = []
class Noeud {
  options: { buffer?: string; gain?: number }
  constructor(_: unknown, options: Noeud['options']) {
    this.options = options
  }
  suite?: Noeud
  connect(cible: Noeud) {
    return (this.suite = cible)
  }
  start(quand: number) {
    joues.push({ nom: /([a-z-]+)-a\d\.ogg/.exec(this.options.buffer!)![1]!, quand, gain: this.suite!.options.gain! })
  }
}
const contextes: unknown[] = []
const activation = { hasBeenActive: true }
async function monter() {
  const menu = creerMenu()
  await vi.waitFor(() => expect(decodes).toBeGreaterThanOrEqual(attendus))
  await Promise.resolve()
  return menu
}
let [decodes, attendus] = [0, 0]
beforeEach(() => {
  joues = []
  contextes.length = decodes = attendus = 0
  activation.hasBeenActive = true
  vi.stubGlobal('navigator', { userActivation: activation })
  vi.stubGlobal('fetch', async (adresse: string) => (attendus++, { arrayBuffer: async () => adresse }))
  vi.stubGlobal('OfflineAudioContext', class { decodeAudioData = async (a: string) => (decodes++, a) })
  vi.stubGlobal('AudioContext', class { currentTime = 0; destination = {}; resume = async () => {}; constructor() { contextes.push(this) } })
  vi.stubGlobal('GainNode', Noeud)
  vi.stubGlobal('AudioBufferSourceNode', Noeud)
})
const noms = () => joues.splice(0).map((j) => j.nom)

test('chaque geste a son bruit ; revenir n’a que la page', async () => {
  const menu = await monter()
  for (const geste of ['survol', 'choix', 'cran', 'retour', 'refus'] as const) menu.bruit(geste)
  expect(noms()).toEqual(['menu-bois', 'menu-tampon', 'menu-crayon', 'achat-refuse'])
  expect(contextes).toHaveLength(1)
})

test('une page tourne quand un écran s’ouvre, après le tampon s’il l’ouvre ; ni en jeu, ni à la fin de la partie', async () => {
  const menu = await monter()
  menu.ecran('accueil')
  menu.bruit('choix')
  menu.ecran('reglages')
  expect(joues.map(({ nom, quand }) => [nom, quand > 0])).toEqual([['menu-page', false], ['menu-tampon', false], ['menu-page', true]])
  joues = []
  menu.ecran(null)
  menu.ecran('fin')
  expect(noms()).toEqual([])
  menu.ecran('reglages')
  menu.ecran('fin')
  expect(noms()).toEqual(['menu-page', 'menu-page'])
})

test('avant le premier geste, rien, et aucune sortie ouverte ; le volume est celui des réglages', async () => {
  const menu = await monter()
  activation.hasBeenActive = false
  menu.bruit('survol')
  expect([joues, contextes]).toEqual([[], []])
  // Un navigateur qui ne sait pas le dire : une erreur ici débrancherait tout le son du jeu.
  vi.stubGlobal('navigator', {})
  menu.bruit('choix')
  expect([joues, contextes]).toEqual([[], []])
  vi.stubGlobal('navigator', { userActivation: activation })
  activation.hasBeenActive = true
  menu.bruit('choix')
  menu.volume(0.5)
  menu.bruit('choix')
  expect(joues[1]!.gain).toBeCloseTo(joues[0]!.gain / 2)
})
