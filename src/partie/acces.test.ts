// Les ennemis se partagent les accès du joueur (#96) : la situation du porteur, posé dans la pièce aux caisses, à l'étage de l'auberge.
import { expect, test } from 'vitest'
import { DIFFICULTES, sansDegat } from './difficulte.ts'
import type { TypeEnnemi } from './ennemis.ts'
import { COMMANDES_NEUTRES, creerPartie } from './partie.ts'
import { XIGUAN } from './xiguan.ts'

const PIECE_AUX_CAISSES = { x: 99, z: 55, pieds: 4.5 }
type Lieu = 'escalier' | 'pont' | 'brèche'

/** Par où chacun entre, posés tour à tour aux entrées de l'ouest et du nord : l'escalier et le pont y sont à peu près aussi loin. */
async function entrer(types: TypeEnnemi[]) {
  const entrees = [0, 2, 6, 7, 8].map((rang) => XIGUAN.entrees![rang]!)
  const ennemis = types.map((type, i) => ({ type, ...entrees[i % entrees.length]!, x: entrees[i % entrees.length]!.x + 1.5 * Math.floor(i / entrees.length) }))
  const partie = await creerPartie({ decor: XIGUAN, difficulte: sansDegat(DIFFICULTES.B), depart: PIECE_AUX_CAISSES, ennemis })
  const par = new Map<number, Lieu>()
  for (let n = 0; n < 60 * 60 && par.size < types.length; n++) {
    partie.avancer(COMMANDES_NEUTRES)
    for (const { id, x, z, pieds, passage } of partie.etat.ennemis) {
      if (par.has(id)) continue
      if (passage === 'grimpe' && z < 45 && x > 90) par.set(id, 'brèche')
      else if (pieds > 4 && x > 80 && x < 88 && z > 69) par.set(id, 'pont')
      else if (pieds > 1 && x > 103 && z > 70 && z < 80) par.set(id, 'escalier')
    }
  }
  partie.liberer()
  const combien = (lieu: Lieu) => [...par.values()].filter((l) => l === lieu).length
  return { escalier: combien('escalier'), pont: combien('pont'), breche: combien('brèche') }
}

test('le joueur dans la pièce aux caisses : les goules se partagent l’escalier de la terrasse et le pont du marché', async () => {
  const { escalier, pont, breche } = await entrer(Array<TypeEnnemi>(15).fill('goule'))
  expect(escalier + pont).toBe(15)
  expect(Math.min(escalier, pont)).toBeGreaterThanOrEqual(5)
  expect(breche).toBe(0)
})

test('les échafaudeurs montent par derrière et entrent par la brèche du mur nord ; la brute va toujours au plus court', async () => {
  expect(await entrer(Array<TypeEnnemi>(5).fill('echafaudeur'))).toEqual({ escalier: 0, pont: 0, breche: 5 })
  const brutes = await entrer(Array<TypeEnnemi>(4).fill('brute'))
  expect(brutes.breche).toBe(0)
})

test('le joueur sur la place : aucun ne refait sans fin le même passage', async () => {
  const types: TypeEnnemi[] = Array.from({ length: 12 }, (_, i) => (i % 3 === 2 ? 'goule' : 'echafaudeur'))
  for (const depart of [{ x: 55, z: 80 }, { x: 52, z: 82 }]) {
    const partie = await creerPartie({ decor: XIGUAN, difficulte: sansDegat(DIFFICULTES.B), depart, ennemis: types.map((type, i) => ({ type, ...XIGUAN.entrees![i % XIGUAN.entrees!.length]! })) })
    const passages = new Map<number, number>()
    let avant = new Set<number>()
    for (let n = 0; n < 45 * 60; n++) {
      partie.avancer(COMMANDES_NEUTRES)
      const dedans = new Set(partie.etat.ennemis.filter((e) => e.passage).map((e) => e.id))
      for (const id of dedans) if (!avant.has(id)) passages.set(id, (passages.get(id) ?? 0) + 1)
      avant = dedans
    }
    partie.liberer()
    expect(Math.max(0, ...passages.values())).toBeLessThan(6)
  }
})
