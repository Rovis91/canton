// Les grenades dans la partie (ticket #67) : la réserve, le geste, l'explosion et le panier. Leur vol est essayé dans src/grenade/.
import { expect, test } from 'vitest'
import { GRENADE } from '../grenade/grenade.ts'
import { ARTICLES, GRENADES } from './achats.ts'
import type { Decor } from './decor.ts'
import { DIFFICULTES } from './difficulte.ts'
import { COMMANDES_NEUTRES, creerPartie, type Commandes, type Evenement, type Partie } from './partie.ts'
import { enPas } from './pas.ts'
import { XIGUAN } from './xiguan.ts'

const { B } = DIFFICULTES
/** Une goule qui ne blesse pas : seule la grenade compte. */
const DOUCE = { ...B, ennemis: { ...B.ennemis, goule: { ...B.ennemis.goule, degats: 0 } } }
const PLACE: Decor = {
  paves: [{ type: 'sol', centre: [0, -0.5, 0], taille: [40, 1, 40] }],
  depart: { x: 0, z: 0 },
  emplacements: { tas: { centre: [4, 0.6, 0], taille: [2, 1.2, 2] } },
  cassables: { tas: 'tas' },
  surfaces: { tas: { min: [2.3, -0.5, -1.7], max: [5.7, 2, 1.7] } },
  bidons: { fut: { centre: [-4, 0.45, 0], taille: [0.6, 0.9, 0.6] } },
}
/** Joue ces pas et rend tous leurs événements, chacun avec son pas. */
function jouer(partie: Partie, pas: number, commandes: Partial<Commandes> = {}) {
  const tous: (Evenement & { pas: number })[] = []
  for (let n = 0; n < pas; n++) {
    partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
    tous.push(...partie.etat.evenements.map((e) => ({ ...e, pas: partie.etat.pas })))
  }
  return tous
}
const des = (evenements: Evenement[], ...types: Evenement['type'][]) => evenements.filter((e) => types.includes(e.type)).map((e) => e.type)

test('une grenade par lancer, ôtée de la réserve au cordon ; sans réserve, plus rien ne part', async () => {
  const partie = await creerPartie({ ennemis: [] })
  expect(partie.etat).toMatchObject({ reserveDeGrenades: GRENADES.depart, grenades: [] })
  expect(des(jouer(partie, 1, { lancer: true }), 'cordon', 'lancer')).toEqual(['cordon'])
  expect(partie.etat.reserveDeGrenades).toBe(GRENADES.depart - 1)
  // Le geste : la touche ne tire pas un second cordon, et la grenade quitte la main à sa fin.
  expect(des(jouer(partie, enPas(GRENADE.geste) - 1, { lancer: true }), 'cordon')).toEqual([])
  jouer(partie, 2)
  expect(partie.etat.grenades).toHaveLength(1)
  const suite = jouer(partie, enPas(10), { lancer: true })
  expect(des(suite, 'cordon')).toHaveLength(GRENADES.depart - 1)
  expect(des(suite, 'explosion')).toHaveLength(GRENADES.depart)
  expect(partie.etat).toMatchObject({ reserveDeGrenades: 0, grenades: [] })
  partie.liberer()
})

test('le lancer interrompt le rechargement ; le temps du geste, ni tir ni coup ; pendant un coup, pas de lancer', async () => {
  const partie = await creerPartie({ ennemis: [] })
  jouer(partie, 1, { tir: true })
  jouer(partie, 1, { recharger: true })
  expect(partie.etat.arme.recharge).toBeGreaterThan(0)
  jouer(partie, 1, { lancer: true })
  expect(partie.etat.arme.recharge).toBe(0)
  // Un clic par pas : le pistolet tirerait.
  const geste = Array.from({ length: enPas(GRENADE.geste) - 1 }, (_, n) => jouer(partie, 1, { tir: n % 2 === 0, frapper: n % 2 === 0 })).flat()
  expect(des(geste, 'tir', 'corpsACorps')).toEqual([])
  jouer(partie, 2)
  expect(des(jouer(partie, 1, { frapper: true }), 'corpsACorps')).toHaveLength(1)
  expect(des(jouer(partie, 1, { lancer: true }), 'cordon')).toEqual([])
  partie.liberer()
})

test('l’explosion tue la goule, blesse le joueur, entame le cassable et allume le bidon', async () => {
  const partie = await creerPartie({ decor: PLACE, difficulte: DOUCE, ennemis: [{ type: 'goule', x: 0, z: -4 }], armure: 100 })
  // Lâchée à ses pieds ; la goule vient au contact.
  jouer(partie, 1, { lancer: true, tangage: -1.5 })
  const tous = jouer(partie, enPas(GRENADE.delai), { tangage: -1.5 })
  const [mort, explosion] = [tous.find((e) => e.type === 'mort')!, tous.find((e) => e.type === 'explosion')!]
  expect(mort).toMatchObject({ cause: 'explosion', zone: null })
  expect(tous.indexOf(explosion)).toBeGreaterThan(tous.indexOf(mort))
  if (explosion.type !== 'explosion') throw new Error()
  expect(explosion).toMatchObject({ bidon: null, grenade: 0, rayon: GRENADE.rayon })
  expect(explosion.degats).toBeGreaterThan(0)
  expect(100 - partie.etat.vie + 100 - partie.etat.armure).toBeCloseTo(explosion.degats)
  const tas = partie.etat.emplacements[0]!
  expect(tas.solidite).toBeGreaterThan(0)
  expect(tas.solidite).toBeLessThan(B.cassables.tas)
  expect(partie.etat.bidons[0]!.etat).toBe('allume')
  partie.liberer()
})

test('au panier : deux grenades par article, deux articles au plus, et jamais plus de quatre sur soi', async () => {
  const vague = { goules: 0, brutes: 0, entrees: [0], cadence: 1 }
  const partie = await creerPartie({ decor: XIGUAN, difficulte: { ...B, argentDeDepart: 5000, vagues: [vague, vague] } })
  const acheter = ARTICLES.panier.indexOf('grenades')
  jouer(partie, 1, { acheter })
  jouer(partie, 1, { acheter })
  expect(partie.etat.liste!.total).toBe(2 * B.prix.grenades)
  expect(jouer(partie, 1, { acheter })).toMatchObject([{ type: 'refus', article: 'grenades', raison: 'inscrit' }])
  jouer(partie, 1, { valider: true })
  expect(partie.etat.reserveDeGrenades).toBe(GRENADES.depart)
  jouer(partie, 40, { ecourter: true })
  expect(partie.etat).toMatchObject({ vague: 1, reserveDeGrenades: GRENADES.auPlus })
  partie.liberer()
})
