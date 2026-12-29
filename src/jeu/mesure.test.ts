import { expect, test } from 'vitest'
import { ARENE, EMPLACEMENTS } from '../partie/arene.ts'
import { distanceAuVolume } from '../partie/decor.ts'
import { DIFFICULTES } from '../partie/difficulte.ts'
import { DISTANCE_ARRET, TYPES } from '../partie/ennemis.ts'
import { MAX_ENNEMIS } from '../partie/navigation.ts'
import { COMMANDES_NEUTRES, JOUEUR, creerPartie } from '../partie/partie.ts'
import { creerRobot } from '../partie/robot.ts'
import { compterImages, nomCarte, partieDeMesure, texteMesure, creerVeille } from './mesure.ts'

const PARTIE_DE_MESURE = await partieDeMesure(ARENE, DIFFICULTES.B)
const circuitArene = ARENE.circuit!

/** Horodatages (ms) d'images séparées par ces intervalles. */
function images(intervalles: number[]) {
  let t = 1000
  return [t, ...intervalles.map((i) => (t += i))]
}

test('20 ms pile n’est pas une image en retard, 20,1 ms en est une', () => {
  expect(compterImages(images([20, 20, 20])).enRetard).toBe(0)
  expect(compterImages(images([20, 20.1, 20])).enRetard).toBe(1)
})

test('la part se compte sur les intervalles, et le seuil est tenu à 5 % pile', () => {
  const pile = compterImages(images([...Array(19).fill(16), 30]))
  expect(pile.images).toBe(20)
  expect(pile.enRetard).toBe(1)
  expect(pile.part).toBeCloseTo(0.05)
  expect(pile.seuilTenu).toBe(true)
  const audessus = compterImages(images([...Array(18).fill(16), 30, 30]))
  expect(audessus.part).toBeCloseTo(0.1)
  expect(audessus.seuilTenu).toBe(false)
})

test('la fréquence de l’écran vient de la médiane des intervalles', () => {
  // Écran à 144 Hz avec quelques images lentes : la médiane les ignore.
  expect(compterImages(images([...Array(50).fill(1000 / 144), 40, 40, 40])).frequence).toBe(144)
  expect(compterImages(images(Array(30).fill(1000 / 60))).frequence).toBe(60)
  expect(compterImages(images([10, 10, 20, 30, 30])).frequence).toBe(50)
})

test('sans image, la mesure ne divise pas par zéro', () => {
  expect(compterImages([])).toEqual({ images: 0, enRetard: 0, part: 0, seuilTenu: true, frequence: 0, peuFiable: false })
})

test('une fréquence estimée sous 55 Hz est signalée comme peu fiable', () => {
  expect(compterImages(images(Array(30).fill(1000 / 50))).peuFiable).toBe(true)
  expect(compterImages(images(Array(30).fill(1000 / 54))).peuFiable).toBe(true)
  expect(compterImages(images(Array(30).fill(1000 / 54.6))).peuFiable).toBe(true) // affichée « 55 Hz », mais sous le seuil
  expect(compterImages(images(Array(30).fill(1000 / 55))).peuFiable).toBe(false)
  expect(compterImages(images(Array(30).fill(1000 / 60))).peuFiable).toBe(false)
})

test('le nom de la carte vient de RENDERER s’il nomme une carte, sinon de l’extension, sinon « inconnue »', () => {
  expect(nomCarte('ANGLE (NVIDIA GeForce)', 'autre')).toBe('ANGLE (NVIDIA GeForce)')
  expect(nomCarte('WebKit WebGL', 'ANGLE (Intel UHD)')).toBe('ANGLE (Intel UHD)')
  expect(nomCarte('', 'ANGLE (Intel UHD)')).toBe('ANGLE (Intel UHD)')
  expect(nomCarte('WebKit WebGL', null)).toBe('inconnue')
  expect(nomCarte(null, '  ')).toBe('inconnue')
})

test('le résultat dit la part, le nombre, le seuil, la carte, la fréquence, les deux résolutions et le temps joué', () => {
  const compte = compterImages(images([...Array(19).fill(16), 30]))
  const texte = texteMesure('l’arène', compte, 'ANGLE (Intel UHD)', [1920, 1080], [1280, 720], 312.4, new Date(2026, 11, 23, 22, 10))
  expect(texte).toContain('mesure dans l’arène')
  expect(texte).toContain('Images en retard : 5,0 % (1 sur 20) — seuil 5 % : tenu')
  expect(texte).toContain('Carte graphique : ANGLE (Intel UHD)')
  expect(texte).toContain('63 Hz')
  expect(texte).toContain('Rendu de la mesure : 1920 × 1080 — rendu du jeu : 1280 × 720')
  expect(texte).toContain('Temps joué : 312 s')
  expect(texte).not.toContain('pas fiable')
  const lent = texteMesure('l’arène', compterImages(images(Array(30).fill(25))), 'inconnue', [1920, 1080], [1280, 720], 0, new Date())
  expect(lent).toContain('seuil 5 % : dépassé')
  expect(lent).toContain('pas fiable')
})

// --- La partie de la mesure (ticket #17, spec E2, « Mesure ») ---

test('la partie de la mesure : 30 s dans l’arène, trente ennemis des trois sortes en jeu, le robot du circuit avance au milieu d’elles sans recevoir de dégât ni traverser de mur', async () => {
  const partie = await creerPartie(PARTIE_DE_MESURE)
  const robot = creerRobot(circuitArene)
  const depart = { ...partie.etat.joueur }
  let auPlusLoin = 0
  for (let n = 0; n < 30 * 60; n++) {
    partie.avancer(robot.commandes(partie.etat))
    expect(partie.etat.ennemis).toHaveLength(MAX_ENNEMIS)
    auPlusLoin = Math.max(auPlusLoin, Math.hypot(partie.etat.joueur.x - depart.x, partie.etat.joueur.z - depart.z))
  }
  expect(partie.etat.journal.decor).toBe(ARENE.nom)
  expect(new Set(partie.etat.ennemis.map((e) => e.type))).toEqual(new Set(['goule', 'brute', 'sprinteuse']))
  // Les ennemis le rejoignent et le frappent, sans rien lui retirer : il est encore en vie à la fin, et la partie n'a pas lancé de vague.
  expect(partie.etat.compteurs.coupsRecus).toBeGreaterThan(0)
  expect(partie.etat).toMatchObject({ vie: JOUEUR.vie, finie: false, vague: 0 })
  expect(partie.etat.compteurs).toMatchObject({ mursTraverses: 0, sorties: 0 })
  expect(auPlusLoin).toBeGreaterThan(10)
  partie.liberer()
})

test('la mesure laisse intacte la partie du joueur qui attend : après la création, l’avance et la libération de la partie de mesure, aucun ennemi ne traverse sa barricade debout', async () => {
  // Le joueur est dans la halle, derrière la barricade de la porte est ; une goule arrive par la rue du canal, de l'autre côté.
  // Cette barricade est incassable (les coups ne retirent rien) : la goule n'a que le détour, par la place et la porte sud-est.
  const partie = await creerPartie({ ...PARTIE_DE_MESURE, depart: { x: 22, z: 10 }, barricades: ['porteEst'], ennemis: [{ type: 'goule', x: 28, z: 10 }] })
  const { rayon } = TYPES.goule
  const avancer = (pas: number, avant = 0) => {
    for (let n = 0; n < pas; n++) {
      partie.avancer({ ...COMMANDES_NEUTRES, avant })
      // Son corps ne recoupe jamais le volume de la barricade.
      expect(distanceAuVolume(partie.etat.ennemis[0]!, EMPLACEMENTS.porteEst), `pas ${partie.etat.pas}`).toBeGreaterThanOrEqual(rayon)
    }
  }
  avancer(30)
  // Pendant que cette partie attend, la mesure joue la sienne sur la même arène, puis la libère.
  const mesure = await creerPartie(PARTIE_DE_MESURE)
  const robot = creerRobot(circuitArene)
  for (let n = 0; n < 120; n++) mesure.avancer(robot.commandes(mesure.etat))
  mesure.liberer()
  // À la reprise, le joueur fait un mètre vers le nord : la goule redemande son chemin. Elle finit par le rejoindre, par le détour.
  avancer(10, 1)
  avancer(15 * 60)
  const { joueur, ennemis } = partie.etat
  expect(Math.hypot(ennemis[0]!.x - joueur.x, ennemis[0]!.z - joueur.z)).toBeLessThan(rayon + DISTANCE_ARRET + 0.5)
  expect(ennemis[0]!.x).toBeLessThan(EMPLACEMENTS.porteEst.centre[0])
  expect(partie.etat.emplacements.find((e) => e.nom === 'porteEst')).toMatchObject({ etat: 'intacte' })
  partie.liberer()
})

test(`la partie de mesure répartit ses ${MAX_ENNEMIS} ennemis dans tout le décor qu’on lui donne, à l’étage aussi`, async () => {
  const { decor, ennemis } = await partieDeMesure({ ...ARENE, nom: 'essai' }, DIFFICULTES.B)
  expect(decor!.nom).toBe('essai')
  expect(ennemis).toHaveLength(MAX_ENNEMIS)
  expect(new Set(ennemis!.map((e) => `${e.x} ; ${e.z}`)).size).toBe(MAX_ENNEMIS)
  for (const quart of [[0, 0], [1, 0], [0, 1], [1, 1]]) expect(ennemis!.some((e) => +(e.x > 22) === quart[0] && +(e.z > 20) === quart[1]), quart.join()).toBe(true)
  expect(ennemis!.some((e) => e.pieds! > 3)).toBe(true)
})

test('la veille n’alerte que si plus du quart de 300 images sont en retard', () => {
  const jouer = (retards: number) => {
    const veille = creerVeille()
    return Array.from({ length: 300 }, (_, i) => veille(i < retards ? 40 : 16)).filter(Boolean).length
  }
  expect([jouer(0), jouer(75), jouer(76)]).toEqual([0, 0, 1])
})
