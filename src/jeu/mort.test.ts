// La mort du joueur, vue par ses yeux (#83).
import { expect, test } from 'vitest'
import { DIFFICULTES } from '../partie/difficulte.ts'
import { COMMANDES_NEUTRES, HAUTEUR_YEUX, creerPartie } from '../partie/partie.ts'
import { CHUTE, figer, tomber } from './mort.ts'

const VUE = { lacet: 1, tangage: -0.6 }

test('la vue part de celle du joueur, tombe sans jamais remonter et finit couchée au ras du sol, avant le noir', () => {
  expect(tomber(0, VUE, HAUTEUR_YEUX)).toEqual({ vue: { ...VUE, roulis: 0, baisse: 0 }, noir: 0 })
  let avant = tomber(0, VUE, HAUTEUR_YEUX)
  for (let t = 0; t <= CHUTE.ecran + 1; t += 1 / 60) {
    const ici = tomber(t, VUE, HAUTEUR_YEUX)
    expect(ici.vue.lacet).toBe(VUE.lacet)
    expect(ici.vue.baisse!).toBeGreaterThanOrEqual(avant.vue.baisse!)
    expect(ici.vue.baisse!).toBeLessThan(HAUTEUR_YEUX - 0.1)
    expect(ici.noir).toBeGreaterThanOrEqual(avant.noir)
    avant = ici
  }
  const { vue, noir } = tomber(CHUTE.auSol, VUE, HAUTEUR_YEUX)
  expect(vue.baisse).toBeGreaterThan(1)
  expect(vue.roulis).toBeGreaterThan(1)
  // Le regard sur les goules debout, ni au sol ni au ciel ; à mi-chute, il est encore plus près de sa hauteur que du sol.
  expect(vue.tangage).toBeGreaterThan(0)
  expect(vue.tangage).toBeLessThan(0.3)
  expect(tomber(CHUTE.auSol / 2, VUE, HAUTEUR_YEUX).vue.baisse!).toBeLessThan(vue.baisse! / 3)
  // Deux secondes en tout : une mort ne fait pas attendre.
  expect(CHUTE.ecran).toBeLessThanOrEqual(2)
  expect(noir).toBe(0)
  expect(tomber(CHUTE.ecran, VUE, HAUTEUR_YEUX)).toEqual({ vue, noir: 1 })
})

test('la partie arrêtée ne rejoue pas son dernier pas : ni secousse, ni papier de commande, ni pièce en main ; le reste est là', async () => {
  const partie = await creerPartie({ decor: { paves: [{ type: 'sol', centre: [0, -0.5, 0], taille: [40, 1, 40] }], depart: { x: 0, z: 0 } }, difficulte: DIFFICULTES.B, ennemis: [{ type: 'goule', x: 0, z: -4 }], kits: 1 })
  partie.avancer({ ...COMMANDES_NEUTRES, apercu: { lacet: 0, ou: { x: 3, z: 0 } }, poser: true })
  partie.avancer({ ...COMMANDES_NEUTRES, apercu: { lacet: 0, ou: { x: -3, z: 0 } } })
  const { ennemis, emplacements, apercu } = partie.etat
  expect([ennemis.length, emplacements.length, apercu === null]).toEqual([1, 1, false])
  const etat = { ...partie.etat, ennemis: ennemis.map((e) => ({ ...e, touche: true })), emplacements: emplacements.map((e) => ({ ...e, touche: true })) }
  expect(figer(etat)).toEqual({ ...partie.etat, ennemis, emplacements: emplacements.map((e) => ({ ...e, touche: false })), liste: null, apercu: null })
  partie.liberer()
})
