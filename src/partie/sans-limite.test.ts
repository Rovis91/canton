// Poser sans limite (#109) : bien plus de pièces que Detour n'a de numéros d'aire, et des ennemis qui les voient toutes, chacune pour elle-même.
import { expect, test, vi } from 'vitest'
import { arriverPar, imposer } from './arrivees.ts'
import { seRecouvrent, type Decor, type Volume } from './decor.ts'
import { DIFFICULTES } from './difficulte.ts'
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

test('deux pièces qui se touchent n’ont jamais le même numéro ; deux cents collées tiennent dans les 58', () => {
  const volumes = Array.from({ length: 200 }, (_, i) => piece((i % 4) * 3, Math.floor(i / 4) * 0.4, 0))
  const numeros = numeroter(volumes, 9)
  expect(Math.min(...numeros)).toBe(9)
  expect(Math.max(...numeros)).toBeLessThanOrEqual(58)
  // Peu nombreuses, chacune a le sien, donc son prix.
  expect(new Set(numeros.slice(0, 50)).size).toBe(50)
  const larges = volumes.map((v): Volume => ({ ...v, taille: [v.taille[0] + 1, v.taille[1], v.taille[2] + 1] }))
  for (const i of volumes.keys()) for (let j = 0; j < i; j++) if (numeros[i] === numeros[j]) expect(seRecouvrent(larges[i]!, larges[j]!), `${i}, ${j}`).toBe(false)
})

test('cent vingt pièces : chacune ferme sa rangée, la percée la nomme, et tombée elle seule se rouvre', async () => {
  const navigation = await creerNavigation(COULOIR)
  const rangees = Array.from({ length: 40 }, (_, r) => r)
  navigation.refaire(Object.fromEntries(rangees.flatMap((r) => [0, 1, 2].map((c) => [`p${r}-${c}`, piece((c - 1) * 3, -3 - 3 * r)]))))
  for (const r of rangees) {
    const [de, vers] = [-1.5, -4.5].map((z) => ({ y: 0, z: z - 3 * r })) as [{ y: number; z: number }, { y: number; z: number }]
    expect(navigation.chemin({ x: 0, ...de }, { x: 0, ...vers }), `rangée ${r}`).toBeNull()
    const percer = (c: number) => navigation.percee({ x: (c - 1) * 3, ...de }, { x: (c - 1) * 3, ...vers })?.fermees
    for (const c of [0, 1, 2]) expect(percer(c)).toEqual([`p${r}-${c}`])
    navigation.fermer(`p${r}-0`, false)
    expect(navigation.chemin({ x: -3, ...de }, { x: -3, ...vers }), `rangée ${r}`).toBeCloseTo(3, 0)
    // Sa voisine tient.
    expect(percer(0)).toEqual([])
    expect(navigation.chemin({ x: 0, ...de }, { x: 0, ...vers }), `rangée ${r}`).toBeGreaterThan(5)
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
/** Il s'éloigne en posant une rangée derrière lui tous les 3 m, puis sonne : une goule et un chien arrivent en `z`. */
async function barrer(rangees: number, colonnes: (rangee: number) => number[], z: number) {
  const partie = await creerPartie({ decor: COULOIR, difficulte: { ...B, barricade: { ...B.barricade, solidite: 10 * B.ennemis.goule.degats }, vagues: [{ goules: 2, chiens: 1, brutes: 0, cadence: 1 }] }, kits: 400 })
  arriverPar({ x: 0, z, pieds: 0 })
  for (let r = 0; r < rangees; r++) {
    while (partie.etat.joueur.z > -3 * r - 2) jouer(partie, 1, { avant: 1 })
    for (const c of colonnes(r)) jouer(partie, 1, { poser: true, apercu: { lacet: 0, ou: { x: 3 * c, z: -3 * r + 0.5 } } })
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
