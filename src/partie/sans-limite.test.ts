// Poser sans limite (#109) : bien plus de pièces que Detour n'a de numéros d'aire, et des ennemis qui les voient toutes, chacune pour elle-même.
import { expect, test, vi } from 'vitest'
import { arriverPar, imposer } from './arrivees.ts'
import { seRecouvrent, type Decor, type Volume } from './decor.ts'
import { DIFFICULTES } from './difficulte.ts'
import { coupSur } from './ennemis.ts'
import { creerNavigation, numeroter } from './navigation.ts'
import { COMMANDES_NEUTRES, creerPartie, type Commandes, type Evenement, type Partie } from './partie.ts'
import { enPas } from './pas.ts'
import { PIECE } from './pose.ts'

vi.mock('./apparition.ts', async (vrai) => imposer(await vrai()))

const { B } = DIFFICULTES
/** Un couloir de 9 m de large : trois pièces le ferment. */
const COULOIR: Decor = {
  paves: [
    { type: 'sol', centre: [0, -0.5, -70], taille: [9.8, 1, 160] },
    ...[-4.7, 4.7].map((x) => ({ type: 'mur' as const, centre: [x, 2, -70] as [number, number, number], taille: [0.4, 4, 160] as [number, number, number] })),
  ],
  depart: { x: 0, z: 0 },
}
const piece = (x: number, z: number, lacet = 0): Volume => ({ centre: [x, 1.5, z], taille: PIECE, lacet })

test('deux pièces qui se touchent n’ont jamais le même numéro, un mur jamais celui d’une barricade ; deux cents collées tiennent dans les 62', () => {
  const volumes = Array.from({ length: 200 }, (_, i) => piece((i % 4) * 3, Math.floor(i / 4) * 0.4, 0))
  const murs = volumes.map((_, i) => i % 3 === 0)
  const numeros = numeroter(volumes, murs, 9)
  expect(Math.min(...numeros)).toBe(9)
  expect(Math.max(...numeros)).toBeLessThan(31)
  const larges = volumes.map((v): Volume => ({ ...v, taille: [v.taille[0] + 1, v.taille[1], v.taille[2] + 1] }))
  for (const i of volumes.keys()) for (let j = 0; j < i; j++) if (numeros[i] === numeros[j]) expect([seRecouvrent(larges[i]!, larges[j]!), murs[i] === murs[j]], `${i}, ${j}`).toEqual([false, true])
})

test('cent vingt pièces : chacune ferme sa rangée, la percée la nomme, et tombée elle seule se rouvre', async () => {
  const navigation = await creerNavigation(COULOIR)
  const rangees = Array.from({ length: 40 }, (_, r) => r)
  const noms = rangees.flatMap((r) => [0, 1, 2].map((c) => `p${r}-${c}`))
  // Barricades et murs en damier.
  const estUnMur = (r: number, c: number) => (r + c) % 2 === 1
  navigation.refaire(Object.fromEntries(rangees.flatMap((r) => [0, 1, 2].map((c) => [`p${r}-${c}`, piece((c - 1) * 3, -3 - 3 * r)]))), noms.filter((_, i) => estUnMur(Math.floor(i / 3), i % 3)))
  for (const r of rangees) {
    const [de, vers] = [-1.5, -4.5].map((z) => ({ y: 0, z: z - 3 * r })) as [{ y: number; z: number }, { y: number; z: number }]
    expect(navigation.chemin({ x: 0, ...de }, { x: 0, ...vers }), `rangée ${r}`).toBeNull()
    const percer = (c: number, eviter: boolean) => navigation.percee({ x: (c - 1) * 3, ...de }, { x: (c - 1) * 3, ...vers }, eviter)?.fermees
    for (const c of [0, 1, 2]) {
      expect(percer(c, false)).toEqual([`p${r}-${c}`])
      // Qui évite les murs passe par une barricade voisine.
      const [par] = percer(c, true)!
      expect([par!.startsWith(`p${r}-`), estUnMur(r, +par!.at(-1)!)], `${r}, ${c}`).toEqual([true, false])
    }
    navigation.fermer(`p${r}-0`, false)
    expect(navigation.chemin({ x: -3, ...de }, { x: -3, ...vers }), `rangée ${r}`).toBeCloseTo(3, 0)
    // Son voisin tient ; et un mur tombé ne coûte plus rien à qui évite les murs, même quand d'autres portent son numéro.
    expect([percer(1, false), percer(0, true)]).toEqual([[`p${r}-1`], []])
  }
  expect(navigation.chemin({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -125 })).toBeGreaterThan(124)
  navigation.liberer()
})

function jouer(partie: Partie, pas: number, commandes: Partial<Commandes> = {}) {
  const vus: Evenement[] = []
  for (let n = 0; n < pas; n++) {
    partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
    vus.push(...partie.etat.evenements)
  }
  return vus
}
/** Il s'éloigne en posant une rangée derrière lui tous les 3 m, barricades et murs en alternance, puis sonne : deux goules arrivent en `z`. */
async function barrer(rangees: number, colonnes: (rangee: number) => number[], z: number) {
  const mur = { ...B.mur, solidite: 5 * coupSur('mur', 'goule', B.ennemis.goule.degats) }
  const partie = await creerPartie({ decor: COULOIR, difficulte: { ...B, mur, barricade: { ...B.barricade, solidite: 15 * B.ennemis.goule.degats }, vagues: [{ goules: 2, brutes: 0, cadence: 1 }] }, kits: 200, kitsMur: 200 })
  arriverPar({ x: 0, z, pieds: 0 })
  for (let r = 0; r < rangees; r++) {
    while (partie.etat.joueur.z > -3 * r - 2) jouer(partie, 1, { avant: 1 })
    for (const c of colonnes(r)) jouer(partie, 1, { poser: true, apercu: { lacet: 0, sorte: (r + c) % 2 ? 'mur' : 'barricade', ou: { x: 3 * c, z: -3 * r + 0.5 } } })
  }
  const posees = partie.etat.emplacements.length
  jouer(partie, 40, { ecourter: true })
  expect(partie.etat.moment).toBe('vague')
  return { partie, posees }
}

test('quatre-vingts pièces en chicane : les goules en font le tour sans rien casser, jusqu’au joueur', async () => {
  const { partie, posees } = await barrer(40, (r) => (r % 2 ? [-1, 0] : [0, 1]), 5)
  expect(posees).toBe(80)
  const vus: Evenement['type'][] = []
  for (let n = 0; n < enPas(150) && !vus.includes('coup'); n++) vus.push(...jouer(partie, 1).map((e) => e.type))
  expect([vus.includes('coup'), vus.includes('chute'), partie.etat.compteurs.replacements]).toEqual([true, false, 0])
  partie.liberer()
})

test('quatre-vingt-dix pièces en travers : la dernière rangée cède sous les coups, et les goules atteignent le joueur', async () => {
  const { partie, posees } = await barrer(30, () => [-1, 0, 1], -3 * 28 - 1)
  expect(posees).toBe(90)
  const vus: Evenement['type'][] = []
  for (let n = 0; n < enPas(90) && !vus.includes('coup'); n++) vus.push(...jouer(partie, 1).map((e) => e.type))
  expect(vus.filter((type) => type === 'chute' || type === 'coup')).toEqual(['chute', 'coup'])
  expect(partie.etat.compteurs.replacements).toBe(0)
  partie.liberer()
})
