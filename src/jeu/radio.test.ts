// La lecture des haut-parleurs (#82), sous un faux navigateur qui note. Les morceaux sont inventés : aucune musique dans le dépôt.
import { beforeEach, expect, test, vi } from 'vitest'
import { creerRadio } from './radio.ts'

class Noeud {
  declare buffer: { duration: number; nom: string }
  declare loop?: boolean
  declare onended?: () => void
  depart?: { quand: number; ou: number }
  arret?: number
  vers?: Noeud
  fondus: [number, number][] = []
  montees: [number, number][] = []
  gain = {
    setTargetAtTime: (v: number, quand: number) => void this.fondus.push([v, quand]),
    cancelScheduledValues: (des: number) => void (this.fondus = this.fondus.filter(([, quand]) => quand < des)),
    setValueAtTime: (v: number, quand: number) => void this.montees.push([v, quand]),
    linearRampToValueAtTime: (v: number, quand: number) => void this.montees.push([v, quand]),
  }
  constructor(_: unknown, options: object = {}) {
    Object.assign(this, options)
    noeuds.push(this)
  }
  connect(cible: Noeud) {
    return (this.vers = cible)
  }
  debranche = false
  disconnect() {
    this.debranche = true
  }
  start(quand = 0, ou = 0) {
    this.depart = { quand, ou }
  }
  stop(quand = 0) {
    this.arret = quand
  }
}
vi.stubGlobal('GainNode', Noeud)
vi.stubGlobal('AudioBufferSourceNode', Noeud)

let noeuds: Noeud[] = []
/** Ceux du souffle : son volume est le nœud créé juste après la sortie. */
const fondus = () => noeuds[1]!.fondus
const contexte = { currentTime: 0 }
beforeEach(() => ((noeuds = []), (contexte.currentTime = 0)))

const DUREES: Record<string, number> = { a: 100, b: 200, c: 60 }
/** Le nom, le moment et l'endroit de chaque morceau posé. */
const poses = () => noeuds.filter((n) => n.depart && !n.loop).map((n) => [n.buffer.nom, n.depart!.quand, n.depart!.ou])
function creer({ tirages = [0], morceaux = Object.keys(DUREES), panne = () => false, reseau }: { tirages?: number[]; morceaux?: string[]; panne?: () => boolean; reseau?: Promise<void> } = {}) {
  const demandes: string[] = []
  const charger = async (nom: string) => {
    demandes.push(nom)
    await reseau
    if (panne()) throw new Error('réseau')
    return { nom, duration: DUREES[nom]! } as unknown as AudioBuffer
  }
  let n = 0
  const radio = creerRadio(contexte as unknown as BaseAudioContext, { souffle: { nom: 'souffle' } as unknown as AudioBuffer, morceaux, charger, hasard: () => tirages[n++ % tirages.length]! })
  /** Une image à cet instant, et ce qu'elle a demandé arrive. */
  const image = async (temps: number) => {
    contexte.currentTime = temps
    for (const s of noeuds) if (s.depart && !s.loop && s.onended && s.depart.quand + s.buffer.duration - s.depart.ou <= temps) (s.onended(), (s.onended = undefined))
    radio.avancer()
    await new Promise((suite) => setTimeout(suite))
  }
  return { radio, demandes, image }
}

test('rien ne se télécharge avant la première image jouée ; d’ici là, le souffle', async () => {
  const { demandes, image } = creer()
  await new Promise((suite) => setTimeout(suite))
  expect(demandes).toEqual([])
  expect(noeuds.filter((n) => n.loop && n.depart).map((n) => n.buffer.nom)).toEqual(['souffle'])
  expect(fondus()).toEqual([])
  await image(0)
  expect(demandes).toEqual(['a'])
  expect(fondus()).toEqual([[0, 0]])
})

test('un morceau et un instant au hasard, puis les suivants dans l’ordre, sans trou, un seul à la fois, et on recommence', { tags: ['long'] }, async () => {
  const { demandes, image } = creer({ tirages: [0.4, 0.25] })
  await image(5)
  // Entré au quart de b, il finit à 155 s.
  expect(poses()).toEqual([['b', 5, 50]])
  for (let t = 6; t < 125; t++) await image(t)
  expect(demandes).toEqual(['b'])
  for (let t = 125; t < 420; t++) await image(t)
  expect(poses()).toEqual([['b', 5, 50], ['c', 155, 0], ['a', 215, 0], ['b', 315, 0]])
  // Le souffle n'est jamais revenu entre deux morceaux.
  expect(fondus().every(([valeur]) => valeur === 0)).toBe(true)
})

test('deux parties n’entrent pas au même endroit ; ce que l’ancienne attendait ne se joue pas dans la nouvelle', async () => {
  const { radio, demandes, image } = creer({ tirages: [0, 0, 0.9, 0.5] })
  await image(0)
  radio.recommencer()
  expect(noeuds.filter((n) => n.arret !== undefined).map((n) => n.buffer.nom)).toEqual(['a'])
  radio.avancer()
  radio.recommencer()
  await image(10)
  await image(11)
  expect(demandes).toEqual(['a', 'c', 'a'])
  expect(poses()).toEqual([['a', 0, 0], ['a', 11, 0]])
})

test('une nouvelle partie pendant qu’un morceau attend son tour : son fondu est annulé, le souffle revient', async () => {
  const { radio, image } = creer()
  await image(0)
  await image(80)
  expect(fondus()).toEqual([[0, 0], [0, 100]])
  radio.recommencer()
  expect(noeuds.filter((n) => n.arret !== undefined).map((n) => n.buffer.nom)).toEqual(['a', 'b'])
  expect(fondus()).toEqual([[0, 0], [1, 80]])
})

test('entré ou coupé au milieu d’une onde, le son monte et descend au lieu de claquer ; d’un morceau au suivant, rien', async () => {
  const { radio, image } = creer({ tirages: [0, 0.5] })
  await image(0)
  await image(30)
  const [entre, suivant] = noeuds.filter((n) => n.depart && !n.loop)
  expect([entre!.vers!.montees, suivant!.vers!.montees]).toEqual([[[0, 0], [1, 0.05]], []])
  radio.recommencer()
  expect(entre!.vers!.fondus).toEqual([[0, 30]])
  expect(entre!.arret).toBeCloseTo(30.05)
})

test('réseau lent : une seule demande à la fois, même en relançant la partie', async () => {
  let arriver = () => {}
  const { radio, demandes, image } = creer({ reseau: new Promise((suite) => (arriver = suite)) })
  for (let t = 0; t < 10; t++) {
    await image(t)
    if (t % 3 === 2) radio.recommencer()
  }
  expect(demandes).toEqual(['a'])
  arriver()
  await image(10)
  await image(11)
  expect(demandes).toEqual(['a', 'a'])
  expect(poses()).toEqual([['a', 11, 0]])
})

test('la sortie est mono, et un morceau fini se débranche', async () => {
  const { image } = creer()
  expect(noeuds[0]).toMatchObject({ channelCount: 1, channelCountMode: 'explicit' })
  for (const t of [0, 70, 100]) await image(t)
  expect(noeuds.filter((n) => n.depart && !n.loop).map((n) => n.vers!.debranche)).toEqual([true, false])
})

test('la partie ne connaît ni la musique ni les haut-parleurs : rien ne peut y attirer une goule', () => {
  const sources = Object.entries(import.meta.glob<string>(['../{partie,grenade}/*.ts', '!../**/*.test.ts'], { query: '?raw', import: 'default', eager: true }))
  expect(sources.length).toBeGreaterThan(20)
  expect(sources.filter(([, texte]) => /from '[^']*\/(son|jeu|objets)\/|parleur/i.test(texte)).map(([nom]) => nom)).toEqual([])
})

test('réseau tombé : le souffle, sans erreur, une demande toutes les vingt secondes au plus, et la musique revient avec lui', async () => {
  let panne = false
  const { demandes, image } = creer({ panne: () => panne })
  await image(0)
  panne = true
  for (let t = 1; t <= 160; t++) await image(t)
  expect(fondus().at(-1)).toEqual([1, 100])
  expect(demandes.length).toBeLessThanOrEqual(6)
  panne = false
  for (let t = 161; t <= 181; t++) await image(t)
  expect(poses().length).toBe(2)
  expect(fondus().at(-1)![0]).toBe(0)
})

test('sans aucun morceau, comme dans la version publiée tant que les droits ne sont pas inscrits : le souffle seul', async () => {
  const { radio, demandes, image } = creer({ morceaux: [] })
  await image(0)
  radio.recommencer()
  await image(60)
  expect([demandes, poses()]).toEqual([[], []])
  expect(fondus().every(([valeur]) => valeur === 1)).toBe(true)
})
