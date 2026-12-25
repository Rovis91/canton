import { expect, test } from 'vitest'
import { PAS_SIGNAL, TYPES, type EtatEnnemi } from '../partie/ennemis.ts'
import { PAS } from '../partie/pas.ts'
import { DUREES, REPOS_DU_CORPS, creerHorde } from './goule.ts'

const ennemi = (x: number, signal = false, type: EtatEnnemi['type'] = 'boule'): EtatEnnemi => ({ id: 7, type, x, z: 0, pieds: 0, vie: 10, signal, vise: null, touche: false })
const JOUEUR = { x: 10, z: 0 }
const seule = (horde: ReturnType<typeof creerHorde>) => horde.goules[0]!

test('immobile, la goule attend ; en déplacement, elle court à une cadence proportionnelle à sa vitesse', () => {
  const horde = creerHorde()
  horde.pas([ennemi(0)], () => JOUEUR)
  horde.pas([ennemi(0)], () => JOUEUR)
  expect(seule(horde).mouvement).toBe('attente')
  for (const [type, part] of [['boule', 1], ['boule', 0.5], ['blindee', 1]] as const) {
    const allure = creerHorde()
    allure.pas([ennemi(0, false, type)], () => JOUEUR)
    allure.pas([ennemi(TYPES[type].vitesse * part * PAS, false, type)], () => JOUEUR)
    expect(seule(allure).mouvement).toBe('marche')
    expect(seule(allure).cadence).toBeCloseTo(part)
    // Elle est tournée vers là où elle va : +x.
    expect(seule(allure).cap).toBeCloseTo(Math.PI / 2)
  }
})

test('le signal dure celui du moteur, puis vient la frappe, puis la goule reprend', () => {
  expect(DUREES.signal).toBeCloseTo(PAS_SIGNAL * PAS)
  const horde = creerHorde()
  horde.pas([ennemi(0)], () => JOUEUR)
  for (let n = 0; n < PAS_SIGNAL; n++) {
    horde.pas([ennemi(0, true)], () => ({ x: 0, z: -5 }))
    expect(seule(horde).mouvement).toBe('signal')
    expect(seule(horde).depuis).toBeCloseTo(n * PAS)
  }
  // Pendant le signal, elle fait face à ce qu'elle frappe : ici le nord (−z).
  expect(Math.abs(seule(horde).cap)).toBeCloseTo(Math.PI)
  let pasDeFrappe = 0
  for (; pasDeFrappe < 100; pasDeFrappe++) {
    horde.pas([ennemi(0)], () => ({ x: 0, z: -5 }))
    if (seule(horde).mouvement !== 'frappe') break
  }
  expect(pasDeFrappe).toBe(Math.round(DUREES.frappe / PAS))
  expect(seule(horde).mouvement).toBe('attente')
})

test('l’ennemi disparu, sa goule tombe sur place, reste au sol, puis est retirée', () => {
  const horde = creerHorde()
  horde.pas([ennemi(0)], () => JOUEUR)
  horde.pas([ennemi(0.05)], () => JOUEUR)
  horde.pas([], () => JOUEUR)
  expect(seule(horde)).toMatchObject({ mouvement: 'mort', depuis: 0, x: 0.05, dx: 0 })
  const reste = Math.ceil((DUREES.mort + REPOS_DU_CORPS) / PAS)
  for (let n = 0; n < reste - 2; n++) horde.pas([], () => JOUEUR)
  expect(seule(horde).mouvement).toBe('mort')
  for (let n = 0; n < 3; n++) horde.pas([], () => JOUEUR)
  expect(horde.goules).toEqual([])
})
