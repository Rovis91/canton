// Le coin de rue de l'échantillon (E3) tient dans le moteur de la partie : les trente goules s'y posent et s'y déplacent, les deux
// barricades debout arrêtent le joueur, la barricade cassée le laisse entrer dans la boutique.
import { expect, test } from 'vitest'
import { DIFFICULTES, sansDegat } from '../partie/difficulte.ts'
import { TYPES } from '../partie/ennemis.ts'
import { MAX_ENNEMIS, creerNavigation } from '../partie/navigation.ts'
import { COMMANDES_NEUTRES, creerPartie, type Commandes } from '../partie/partie.ts'
import { BOUTIQUE, COIN, DEPARTS, ENTREES, PORTES } from './coin.ts'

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
  for (const e of ennemis) expect(Math.hypot(e.x - joueur.x, e.z - joueur.z)).toBeLessThan(8)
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
