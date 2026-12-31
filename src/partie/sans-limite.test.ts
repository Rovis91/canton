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

test('deux pièces qui se touchent n’ont jamais le même numéro, un mur jamais celui d’une barricade ; deux cents collées tiennent dans les 58', () => {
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
    const percer = (c: number, eviter: boolean) => navigation.percee({ x: (c - 1) * 3, ...de }, { x: (c - 1) * 3, ...vers }, (nom) => (eviter && estUnMur(+nom.slice(1).split('-')[0]!, +nom.at(-1)!) ? 1000 : 0))?.fermees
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
/** Il s'éloigne en posant une rangée derrière lui tous les 3 m, barricades et murs en alternance, puis sonne : une goule et un chien arrivent en `z`. */
async function barrer(rangees: number, colonnes: (rangee: number) => number[], z: number) {
  const mur = { ...B.mur, solidite: 5 * coupSur('mur', 'goule', B.ennemis.goule.degats) }
  const partie = await creerPartie({ decor: COULOIR, difficulte: { ...B, mur, barricade: { ...B.barricade, solidite: 15 * B.ennemis.goule.degats }, vagues: [{ goules: 2, chiens: 1, brutes: 0, cadence: 1 }] }, kits: 200, kitsMur: 200 })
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
/** Jusqu'à ce que la goule et le chien aient tous deux frappé le joueur. */
function attendre(partie: Partie, secondes: number) {
  const vus: Evenement[] = []
  const frappeurs = new Set<string>()
  for (let n = 0; n < enPas(secondes) && frappeurs.size < 2; n++) {
    partie.etat.vie = 100
    for (const e of jouer(partie, 1)) {
      vus.push(e)
      if (e.type === 'coup') frappeurs.add(partie.etat.ennemis.find(({ id }) => id === e.ennemi)!.type)
    }
  }
  return { chutes: vus.filter((e) => e.type === 'chute').length, premier: vus.find((e) => e.type === 'chute' || e.type === 'coup')?.type, frappeurs: [...frappeurs].sort() }
}

test('quatre-vingts pièces en chicane : goule et chien en font le tour sans rien casser, jusqu’au joueur', async () => {
  const { partie, posees } = await barrer(40, (r) => (r % 2 ? [-1, 0] : [0, 1]), 5)
  expect(posees).toBe(80)
  expect(attendre(partie, 150)).toEqual({ chutes: 0, premier: 'coup', frappeurs: ['chien', 'goule'] })
  expect(partie.etat.compteurs.replacements).toBe(0)
  partie.liberer()
})

test('quatre-vingt-dix pièces en travers : la dernière rangée cède sous les coups, et goule et chien atteignent le joueur', async () => {
  const { partie, posees } = await barrer(30, () => [-1, 0, 1], -3 * 28 - 1)
  expect(posees).toBe(90)
  expect(attendre(partie, 90)).toEqual({ chutes: 1, premier: 'chute', frappeurs: ['chien', 'goule'] })
  expect(partie.etat.compteurs.replacements).toBe(0)
  partie.liberer()
})
