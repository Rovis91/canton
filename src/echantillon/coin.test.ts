// Le coin de rue de l'échantillon (E3) tient dans le moteur de la partie : les trente goules s'y posent et s'y déplacent, les deux
// barricades debout arrêtent le joueur, la barricade cassée le laisse entrer dans la boutique.
import { expect, test } from 'vitest'
import { DIFFICULTES, sansDegat } from '../partie/difficulte.ts'
import { TYPES } from '../partie/ennemis.ts'
import { MAX_ENNEMIS, creerNavigation } from '../partie/navigation.ts'
import { COMMANDES_NEUTRES, creerPartie, type Commandes } from '../partie/partie.ts'
import { BOUTIQUE, COIN, DEPARTS, ENTREES, GALERIE, PORTES, RUE, RUELLE } from './coin.ts'
import { commandesEchantillon } from './commandes.ts'

const echantillon = (depart?: { x: number; z: number }) =>
  creerPartie({ decor: COIN, depart, ennemis: DEPARTS, difficulte: sansDegat(DIFFICULTES.B), barricades: ['neuve', 'abimee'], seconde: 'pompe' })
const milieu = ([a, b]: [number, number]) => (a + b) / 2

test('trente goules, dont six blindées, posées sans se recouper', async () => {
  expect(DEPARTS).toHaveLength(MAX_ENNEMIS)
  expect(DEPARTS.filter((d) => d.type === 'blindee')).toHaveLength(6)
  for (const [i, a] of DEPARTS.entries())
    for (const b of DEPARTS.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(TYPES[a.type].rayon + TYPES[b.type].rayon - 1e-9)
  const partie = await echantillon()
  partie.avancer(COMMANDES_NEUTRES)
  expect(partie.etat.ennemis).toHaveLength(MAX_ENNEMIS)
  partie.liberer()
})

test('les goules marchent vers le joueur, sans replacement, et aucune ne reste à son entrée', async () => {
  const partie = await echantillon()
  for (let n = 0; n < 600; n++) partie.avancer(COMMANDES_NEUTRES)
  const { joueur, ennemis, compteurs } = partie.etat
  expect(compteurs.replacements).toBe(0)
  expect(ennemis).toHaveLength(MAX_ENNEMIS)
  for (const e of ennemis) expect(Math.hypot(e.x - joueur.x, e.z - joueur.z)).toBeLessThan(5)
  partie.liberer()
})

test('chaque entrée et la boutique se rejoignent à pied depuis le départ', async () => {
  const navigation = await creerNavigation(COIN)
  const depart = { x: COIN.depart.x, y: 0, z: COIN.depart.z }
  for (const { x, z } of ENTREES) expect(navigation.chemin(depart, { x, y: 0, z }, true)).not.toBeNull()
  expect(navigation.chemin(depart, { x: milieu(BOUTIQUE.x), y: 0, z: milieu(BOUTIQUE.z) }, true)).not.toBeNull()
  navigation.liberer()
})

test('le joueur ne traverse ni la barricade neuve ni l’abîmée, et passe par la cassée', async () => {
  const versLeNord: Commandes = { ...COMMANDES_NEUTRES, avant: 1 }
  for (const [nom, passe] of [['neuve', false], ['abimee', false], ['cassee', true]] as const) {
    const partie = await echantillon({ x: milieu(PORTES[nom]), z: -6 })
    for (let n = 0; n < 120; n++) partie.avancer(versLeNord)
    expect(partie.etat.joueur.z < -8.5, nom).toBe(passe)
    expect(partie.etat.compteurs.mursTraverses, nom).toBe(0)
    partie.liberer()
  }
})

test('la touche de construction ne pose rien : la porte de la cassée reste ouverte', async () => {
  expect(commandesEchantillon(new Set(['KeyE', 'KeyF', 'KeyW']))).toMatchObject({ avant: 1, interagir: false, ecourter: false, acheter: null })
  const partie = await echantillon({ x: 6, z: -10 })
  for (let n = 0; n < 120; n++) partie.avancer({ ...COMMANDES_NEUTRES, ...commandesEchantillon(new Set(['KeyE'])) })
  expect(partie.etat.emplacements.find((e) => e.nom === 'cassee')!.solidite).toBe(0)
  partie.liberer()
})

test('une balle tirée à travers la barricade neuve touche le mur du fond de la boutique', async () => {
  const partie = await creerPartie({ decor: COIN, depart: { x: milieu(PORTES.neuve), z: -6 }, ennemis: [], difficulte: sansDegat(DIFFICULTES.B), barricades: ['neuve', 'abimee'] })
  const impacts: number[] = []
  for (let n = 0; n < 30; n++) {
    partie.avancer({ ...COMMANDES_NEUTRES, tir: n % 10 === 0 })
    for (const evenement of partie.etat.evenements) if (evenement.type === 'impact') impacts.push(evenement.point[2])
  }
  expect(impacts.length).toBeGreaterThan(0)
  for (const z of impacts) expect(z).toBeCloseTo(BOUTIQUE.z[0], 1)
  partie.liberer()
})

// Chaque fermeture et chaque façade : d'où l'on part, et vers où l'on marche (dx, dz).
const MARCHES: [string, number, number, number, number][] = [
  ['bout ouest de la rue', -17, 0, -1, 0],
  ['bout est de la rue', 17, 0, 1, 0],
  ['fond de la ruelle', 0, 17, 0, 1],
  ['mur ouest de la ruelle', 0, 12, -1, 0],
  ['mur est de la ruelle', 0, 12, 1, 0],
  ['façade sud-ouest', -12, 0, 0, 1],
  ['façade sud-est', 12, 0, 0, 1],
  ['bout ouest de la galerie', -17, -6, -1, 0],
  ['bout est de la galerie', 17, -6, 1, 0],
  ['mur des boutiques, à l’ouest', -16, -6, 0, -1],
  ['mur des boutiques, entre la neuve et l’abîmée', -6, -6, 0, -1],
  ['mur des boutiques, entre l’abîmée et la cassée', 2, -6, 0, -1],
  ['mur des boutiques, à l’est', 14, -6, 0, -1],
  ['fond de la boutique', -2, -10, 0, -1],
  ['mur ouest de la boutique', -9, -10, -1, 0],
  ['mur est de la boutique', 6, -10, 1, 0],
  ['la neuve, de l’intérieur', -10, -10.5, 0, 1],
  ['l’abîmée, de l’intérieur', -2, -10.5, 0, 1],
  ['coin nord-ouest de la rue', -18, -6, -1, -1],
  ['coin sud-est de la rue', 17, 2, 1, 1],
  ['coin sud-ouest de la ruelle', -2, 18, -1, 1],
  ['un pilier de la galerie', 4, -2, 0, -1],
]

test('5 s contre chaque fermeture et chaque façade : le joueur ne sort pas de la pièce d’où il part', async () => {
  // La pièce, et pas seulement le coin de rue : derrière le mur des boutiques il y a la boutique, où un joueur passé à travers serait encore « dedans ».
  const pieceDe = (x: number, z: number) => [RUE, RUELLE, GALERIE, BOUTIQUE].find((r) => x >= r.x[0] && x <= r.x[1] && z >= r.z[0] && z <= r.z[1])
  for (const [nom, x, z, dx, dz] of MARCHES) {
    const partie = await creerPartie({ decor: COIN, depart: { x, z }, ennemis: [], difficulte: sansDegat(DIFFICULTES.B), barricades: ['neuve', 'abimee'] })
    // En sprint et en sautant : le plus dur à contenir.
    const commandes: Commandes = { ...COMMANDES_NEUTRES, avant: 1, lacet: Math.atan2(-dx, -dz), sprint: true, saut: true }
    let sorti = false
    for (let n = 0; n < 300; n++) {
      partie.avancer(commandes)
      const { x: jx, z: jz, pieds } = partie.etat.joueur
      sorti ||= pieceDe(jx, jz) !== pieceDe(x, z) || pieds < -0.05 || pieds > 2
    }
    expect(sorti, nom).toBe(false)
    expect(partie.etat.compteurs.mursTraverses, nom).toBe(0)
    expect(partie.etat.compteurs.sorties, nom).toBe(0)
    partie.liberer()
  }
})
