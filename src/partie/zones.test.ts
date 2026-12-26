import { expect, test } from 'vitest'
import { ARMES } from './arme.ts'
import { DIFFICULTES } from './difficulte.ts'
import { TYPES, type TypeEnnemi } from './ennemis.ts'
import { COMMANDES_NEUTRES, creerPartie, type Evenement } from './partie.ts'
import { HAUTEUR_YEUX, type Triplet } from './physique.ts'
import { MESURES, distanceTete, zoneDuCorps } from './zones.ts'

const LES_TYPES: TypeEnnemi[] = ['goule', 'brute']
/** Ce que touche une balle venue du sud, à dix mètres, à cette hauteur et à cet écart de l'axe d'un ennemi tourné vers ce cap. */
const zone = (type: TypeEnnemi, haut: number, ecart = 0, cap = 0) => {
  const [origine, direction]: Triplet[] = [[ecart, haut, 10], [0, 0, -1]]
  return distanceTete(origine!, direction!, [0, 0, 0], type, cap) !== null ? 'tete' : zoneDuCorps(origine!, direction!, [0, 0, 0], type)
}

test.for(LES_TYPES)('%s : tête, buste, bras et jambes sont là où le corps les montre', (type) => {
  const { tete, bassin, buste } = MESURES[type]
  expect(zone(type, tete.haut)).toBe('tete')
  expect(zone(type, tete.haut, tete.rayon * 1.1)).not.toBe('tete')
  expect(zone(type, bassin + 0.1)).toBe('buste')
  expect(zone(type, bassin + 0.1, buste * 1.1)).toBe('bras')
  expect(zone(type, bassin - 0.1)).toBe('jambes')
  // La tête penche vers où l'ennemi va : vue de côté, elle est devant l'axe du corps, et plus dessus.
  expect(zone(type, tete.haut, tete.avance, Math.PI / 2)).toBe('tete')
  expect(zone(type, tete.haut, -tete.avance, Math.PI / 2)).not.toBe('tete')
  expect(tete.haut + tete.rayon).toBeLessThanOrEqual(TYPES[type].hauteur)
})

test('une balle tirée à l’opposé ou qui part de l’intérieur de la tête ne donne pas de distance négative', () => {
  expect(distanceTete([0, 1.55, 10], [0, 0, 1], [0, 0, 0], 'goule', 0)).toBeNull()
  expect(distanceTete([0, 1.55, 0.25], [0, 0, 1], [0, 0, 0], 'goule', 0)).toBe(0)
})

/** Un tir, ou un coup, vers le milieu de la tête ou du buste de l'ennemi, qui court vers le joueur. */
async function frapper(type: TypeEnnemi, vise: 'tete' | 'buste', par: 'tir' | 'frapper') {
  const partie = await creerPartie({ depart: { x: 0, z: 8 }, ennemis: [{ type, x: 0, z: par === 'tir' ? 0 : 6.4 }], hasard: () => 0 })
  for (let pas = 0; pas < (par === 'tir' ? 30 : 1); pas++) partie.avancer(COMMANDES_NEUTRES)
  const { joueur } = partie.etat
  const e = partie.etat.ennemis[0]!
  const { tete, bassin } = MESURES[type]
  const [haut, avance] = vise === 'tete' ? [tete.haut, tete.avance] : [bassin + 0.1, 0]
  const loin = Math.hypot(joueur.x - e.x, joueur.z - e.z)
  partie.avancer({ ...COMMANDES_NEUTRES, lacet: Math.atan2(joueur.x - e.x, joueur.z - e.z), tangage: Math.atan2(haut - HAUTEUR_YEUX - joueur.pieds, loin - avance), [par]: true })
  const touche = partie.etat.evenements.find((x): x is Extract<Evenement, { type: 'touche' }> => x.type === 'touche')!
  const perdu = DIFFICULTES.B.ennemis[type].vie - (partie.etat.ennemis[0]?.vie ?? 0)
  partie.liberer()
  return { touche, perdu }
}

test.for(LES_TYPES)('%s : une balle à la tête retire le double, et l’événement dit où, combien, dans quel sens', async (type) => {
  const { degats } = ARMES.pistolet
  const tete = await frapper(type, 'tete', 'tir')
  expect(tete.touche).toMatchObject({ zone: 'tete', degats: 2 * degats, cause: 'balle', sorte: type })
  expect(tete.perdu).toBe(2 * degats)
  expect(tete.touche.direction[2]).toBeLessThan(-0.9)
  expect(tete.touche.point[1]).toBeCloseTo(MESURES[type].tete.haut, 0)
  const buste = await frapper(type, 'buste', 'tir')
  expect(buste.touche).toMatchObject({ zone: 'buste', degats })
  expect(buste.perdu).toBe(degats)
})

test('au corps à corps, viser la tête compte double aussi', async () => {
  expect((await frapper('brute', 'tete', 'frapper')).perdu).toBe(2 * DIFFICULTES.B.corpsACorps.degats)
  expect((await frapper('brute', 'buste', 'frapper')).perdu).toBe(DIFFICULTES.B.corpsACorps.degats)
})
