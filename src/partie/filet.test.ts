// Le pêcheur au filet (#88) : il se tient à distance, prévient, lance là où l'on est, ralentit sans jamais arrêter.
import { expect, test } from 'vitest'
import { DECORS } from './decors.ts'
import type { Decor, Pave } from './decor.ts'
import { DEPLACEMENT } from './deplacement.ts'
import { DIFFICULTES, composerVague, sansDegat, type Difficulte } from './difficulte.ts'
import { TYPES } from './ennemis.ts'
import { FILET } from './filet.ts'
import { COMMANDES_NEUTRES, PAS, creerPartie, type Commandes, type Etat, type Options } from './partie.ts'
import { XIGUAN } from './xiguan.ts'

const B = sansDegat(DIFFICULTES.B)
const SOL: Pave = { type: 'sol', centre: [0, -0.5, 0], taille: [40, 1, 60] }
const mur = (z: number, haut: number, large = 40, x = 0): Pave => ({ type: 'mur', centre: [x, haut / 2, z], taille: [large, haut, 0.5] })
const place = (...paves: Pave[]): Decor => ({ paves: [SOL, ...paves], depart: { x: 0, z: 10 } })
const N = COMMANDES_NEUTRES

/** Joue ces secondes, et rend chaque pas : ce que le pêcheur fait et ce qui arrive. */
async function jouer(options: Options, secondes: number, commander: (etat: Etat, n: number) => Partial<Commandes> = () => ({})) {
  const partie = await creerPartie({ difficulte: B, ...options })
  const pas: { n: number; joueur: Etat['joueur']; ennemis: Etat['ennemis']; entrave: number; evenements: Etat['evenements']; filets: Etat['filets'] }[] = []
  for (let n = 0; n < secondes / PAS; n++) {
    partie.avancer({ ...N, ...commander(partie.etat, n) })
    const { joueur, ennemis, entrave, evenements, filets } = partie.etat
    pas.push({ n, joueur, ennemis, entrave, evenements, filets })
  }
  partie.liberer()
  const filet = (etape: string) => pas.filter((p) => p.evenements.some((e) => e.type === 'filet' && e.etape === etape))
  const loin = (p: (typeof pas)[number]) => Math.hypot(p.ennemis[0]!.x - p.joueur.x, p.ennemis[0]!.z - p.joueur.z)
  return { pas, filet, loin, dernier: pas.at(-1)! }
}
const pecheur = (z: number, x = 0) => [{ type: 'pecheur' as const, x, z }]

test('il s’arrête à portée, balance son filet plus d’une seconde, le lance ; pris, on perd le sprint et le saut 2 à 3 s, jamais la marche ni la vie', async () => {
  const { pas, filet, loin, dernier } = await jouer({ decor: place(), ennemis: pecheur(-15) }, 14, ({ entrave }) => (entrave ? { avant: 1, sprint: true, saut: true, lacet: Math.PI / 2 } : {}))
  const [lance] = filet('lance')
  const [prise] = filet('prise')
  const balance = pas.filter((p) => p.n < lance!.n && p.ennemis[0]!.geste === 'balance')
  expect(balance.length * PAS).toBeGreaterThan(1)
  for (const p of balance) expect(loin(p)).toBeLessThan(FILET.portee)
  expect(loin(lance!)).toBeGreaterThan(FILET.recul)
  expect(filet('retombe')).toEqual([])
  const captif = pas.filter((p) => p.n > prise!.n && p.n < prise!.n + 60 && p.entrave > 0)
  for (const [i, p] of captif.slice(5).entries()) {
    const avant = captif[i + 4]!
    expect(Math.hypot(p.joueur.x - avant.joueur.x, p.joueur.z - avant.joueur.z) / PAS).toBeCloseTo(FILET.allure, 1)
    expect(p.joueur.pieds).toBeLessThan(0.1)
  }
  const libre = pas.find((p) => p.n > prise!.n && p.entrave === 0)!
  expect((libre.n - prise!.n) * PAS).toBeGreaterThan(2)
  expect((libre.n - prise!.n) * PAS).toBeLessThan(3)
  expect(dernier.evenements.some((e) => e.type === 'coup')).toBe(false)
})

test('marcher de côté dès que le filet part suffit à l’éviter, de près comme de loin ; pris, on tire et on recharge', async () => {
  for (const z of [-1, 3]) {
    const { filet } = await jouer({ decor: place(), ennemis: pecheur(z) }, 5, ({ filets }) => (filets.length ? { droite: 1 } : {}))
    expect([filet('lance').length > 0, filet('prise').length], `à ${10 - z} m`).toEqual([true, 0])
  }
  const { pas } = await jouer({ decor: place(), ennemis: pecheur(0) }, 5, ({ entrave }, n) => (entrave ? { tir: n % 2 === 0, lacet: Math.PI } : {}))
  expect(pas.some((p) => p.entrave > 0 && p.evenements.some((e) => e.type === 'tir'))).toBe(true)
})

test('un second filet ne rallonge pas le premier, et personne n’en balance un vers un joueur déjà pris', async () => {
  const { pas } = await jouer({ decor: place(), ennemis: [...pecheur(0, -3), ...pecheur(0, 3), ...pecheur(1, 0)] }, 12)
  let duree = 0
  for (const p of pas) {
    duree = p.entrave ? duree + 1 : 0
    expect(duree * PAS).toBeLessThanOrEqual(FILET.prise + PAS)
  }
  expect(pas.some((p) => p.entrave > 0)).toBe(true)
  const commencent = pas.filter((p, i) => p.ennemis.some((e) => e.geste === 'balance' && pas[i - 1]?.ennemis.find(({ id }) => id === e.id)?.geste !== 'balance'))
  for (const p of commencent) expect(p.entrave).toBe(0)
})

test('un mur, une façade ou une pièce debout arrête le filet ; à couvert, le pêcheur vient au contact et frappe', async () => {
  // Il part, et le joueur se met derrière le pan de mur.
  const abri = place(mur(6, 3, 4, 3.5))
  const { filet } = await jouer({ decor: abri, ennemis: pecheur(0) }, 3.5, ({ joueur, ennemis }) => (ennemis[0]?.geste === 'balance' && joueur.x < 3 ? { droite: 1 } : {}))
  expect([filet('lance').length, filet('prise').length, filet('retombe').length]).toEqual([1, 0, 1])
  // Un muret plus haut que ses mains, entre eux : il en fait le tour.
  const ferme = await jouer({ decor: place(mur(9, 2.4, 4), mur(11, 2.4, 4), { type: 'mur', centre: [-2.25, 1.2, 10], taille: [0.5, 2.4, 2.5] }), ennemis: pecheur(10, -8), difficulte: DIFFICULTES.B }, 15)
  expect(ferme.pas.some((p) => p.evenements.some((e) => e.type === 'coup' || (e.type === 'filet' && e.etape === 'prise')))).toBe(true)
  // Un mur posé qui ferme un couloir : il ne lance rien à travers, il le frappe.
  // Il débouche au nord, où ses murs cachent de quoi apparaître.
  const couloir = place(...[-2, 2].map((x): Pave => ({ type: 'mur', centre: [x, 5, 7.5], taille: [1, 10, 45] })))
  // Le plan de marche tient compte des pièces à partir de la vague.
  const vagues = [{ goules: 1, pecheurs: 1, brutes: 0, cadence: 1 }]
  const pose = await jouer({ decor: couloir, difficulte: { ...B, vagues }, kitsMur: 1 }, 20, (_, n) => (n === 0 ? { apercu: { lacet: 0, ou: { x: 0, z: 7.3 }, sorte: 'mur' }, poser: true } : { ecourter: true }))
  expect([pose.filet('prise').length, pose.filet('lance').length]).toEqual([0, 0])
  expect(pose.pas.some((p) => p.evenements.some((e) => e.type === 'frappe'))).toBe(true)
})

test('approché, il recule sans courir ; rattrapé, il frappe comme une goule', async () => {
  const { pas, loin } = await jouer({ decor: place(), ennemis: pecheur(2), difficulte: DIFFICULTES.B }, 9, ({ filets, pas: n }) => (n > 90 && !filets.length ? { avant: 1 } : {}))
  const recule = pas.filter((p, i) => i > 0 && p.ennemis[0]!.geste === 'reprise' && p.ennemis[0]!.z < pas[i - 1]!.ennemis[0]!.z - 0.01)
  expect(recule.length).toBeGreaterThan(20)
  expect(Math.min(...pas.slice(100).map(loin))).toBeLessThan(1.7)
  const coup = pas.flatMap((p) => p.evenements).find((e) => e.type === 'coup')
  expect(coup).toMatchObject({ degats: DIFFICULTES.B.ennemis.goule.degats })
})

test('dans une ruelle où l’on ne se croise pas, il ne retient pas les goules derrière lui', async () => {
  const ruelle = place(...[-0.95, 0.95].map((x): Pave => ({ type: 'mur', centre: [x, 2, -8], taille: [0.5, 4, 24] })))
  const { pas } = await jouer({ decor: ruelle, difficulte: DIFFICULTES.B, ennemis: [...pecheur(0), ...[-2, -4].map((z) => ({ type: 'goule' as const, x: 0, z }))] }, 25)
  expect(pas.some((p) => p.evenements.some((e) => e.type === 'coup' && p.ennemis.find(({ id }) => id === e.ennemi)?.type === 'goule'))).toBe(true)
})

test('jamais plus de deux en jeu ; celui de trop laisse passer les goules, et la vague finit', { tags: ['long'] }, async () => {
  const essai: Difficulte = { ...B, vagues: [{ goules: 12, pecheurs: 6, brutes: 0, cadence: 0.2 }] }
  const partie = await creerPartie({ decor: XIGUAN, ouvert: true, difficulte: essai, depart: { x: 60, z: 60 } })
  let auPlus = 0
  const vus = new Set<number>()
  for (let n = 0; n < 60 / PAS && !(partie.etat.vague === 1 && partie.etat.moment === 'intermede'); n++) {
    partie.avancer({ ...N, ecourter: true })
    const { ennemis } = partie.etat
    auPlus = Math.max(auPlus, ennemis.filter((e) => e.type === 'pecheur').length)
    for (const e of ennemis) if (e.type === 'pecheur') vus.add(e.id)
    if (n === Math.round(8 / PAS)) expect([ennemis.length, partie.etat.restants]).toEqual([8, 12])
  }
  expect([auPlus, vus.size]).toEqual([2, 2])
  partie.liberer()
})

test('quartier : des pêcheurs dès la vague 8, après l’échafaudeur, à la place de goules : ni plus d’ennemis, ni plus d’argent', () => {
  for (const d of Object.values(DECORS.xiguan.difficultes)) {
    // Au contact, c'est une goule ; seule son allure est à lui.
    expect({ ...d.ennemis.pecheur, vitesse: 0 }).toEqual({ ...d.ennemis.goule, vitesse: 0 })
    for (const [rang, vague] of d.vagues.slice(0, 15).entries()) {
      const compte = (difficulte: Difficulte, type: string) => composerVague(difficulte, rang + 1).ennemis.filter((e) => e.type === type).length
      const sans = { ...d, vagues: d.vagues.map((v) => ({ ...v, pecheurs: 0 })) }
      expect(compte(d, 'pecheur') > 0, `vague ${rang + 1}`).toBe(rang >= 7 && rang !== 10)
      expect(compte(d, 'pecheur') + compte(d, 'goule')).toBe(compte(sans, 'goule'))
      expect(compte(d, 'pecheur')).toBe(vague.pecheurs)
    }
  }
  // Pris, on est rattrapé par tout ce qui marche, et s'accroupir n'y change rien ; jamais immobile.
  expect(FILET.allure).toBeLessThan(Math.min(DEPLACEMENT.accroupi, ...Object.values(TYPES).map((t) => t.vitesse)))
  expect(FILET.allure).toBeGreaterThan(1)
})
