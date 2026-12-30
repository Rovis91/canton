import { expect, test } from 'vitest'
import { ARMES, PISTOLET } from './arme.ts'
import type { Decor } from './decor.ts'
import { DIFFICULTES } from './difficulte.ts'
import { TYPES, type TypeEnnemi } from './ennemis.ts'
import { COMMANDES_NEUTRES, creerPartie, type Evenement } from './partie.ts'
import { HAUTEUR_YEUX, type Triplet } from './physique.ts'
import { MESURES, distanceTete, teteSupposee, zoneDuCorps, type Tete } from './zones.ts'

const LES_TYPES = Object.keys(TYPES) as TypeEnnemi[]
/** Sans le boss, que son plomb couvre : boss.test.ts. */
const SANS_PLOMB = LES_TYPES.filter((type) => type !== 'boss')
/** Ce que touche une balle venue du sud, à dix mètres, à cette hauteur et à cet écart de l'axe d'un ennemi tourné vers ce cap. */
const zone = (type: TypeEnnemi, haut: number, ecart = 0, cap = 0) => {
  const [origine, direction]: Triplet[] = [[ecart, haut, 10], [0, 0, -1]]
  return distanceTete(origine!, direction!, [0, 0, 0], teteSupposee(type, cap)) !== null ? 'tete' : zoneDuCorps(origine!, direction!, [0, 0, 0], type)
}

test.for(LES_TYPES)('%s : tête, buste, bras et jambes sont là où le corps les montre', (type) => {
  const { tete, bassin, buste, corps } = MESURES[type]
  expect(zone(type, tete.haut)).toBe('tete')
  expect(zone(type, tete.haut, tete.rayon * 1.1)).not.toBe('tete')
  expect(zone(type, bassin + 0.1)).toBe('buste')
  expect(zone(type, bassin + 0.1, buste * 1.1)).toBe('bras')
  expect(zone(type, bassin - 0.1)).toBe('jambes')
  // La tête penche vers où l'ennemi va : vue de côté, elle est devant l'axe du corps, et plus dessus.
  expect(zone(type, tete.haut, tete.avance, Math.PI / 2)).toBe('tete')
  expect(zone(type, tete.haut, -tete.avance, Math.PI / 2)).not.toBe('tete')
  // Son gabarit enveloppe ce corps : il ne passe ni par le haut ni par les côtés.
  expect(tete.haut + tete.rayon).toBeLessThanOrEqual(TYPES[type].hauteur)
  expect(corps).toBeLessThanOrEqual(TYPES[type].rayon)
})

test('une balle tirée à l’opposé ou qui part de l’intérieur de la tête ne donne pas de distance négative', () => {
  const { haut, avance } = MESURES.goule.tete
  expect(distanceTete([0, haut, 10], [0, 0, 1], [0, 0, 0], teteSupposee('goule', 0))).toBeNull()
  expect(distanceTete([0, haut, avance], [0, 0, 1], [0, 0, 0], teteSupposee('goule', 0))).toBe(0)
})

/** Un tir, ou un coup, vers le milieu de la tête ou du buste de l'ennemi, qui court vers le joueur. */
async function frapper(type: TypeEnnemi, vise: 'tete' | 'buste', par: 'tir' | 'frapper') {
  // De quoi survivre au coup, quel que soit son type.
  const vie = 1000
  const { B } = DIFFICULTES
  const difficulte = { ...B, ennemis: { ...B.ennemis, [type]: { ...B.ennemis[type], vie } } }
  const partie = await creerPartie({ depart: { x: 0, z: 8 }, ennemis: [{ type, x: 0, z: par === 'tir' ? 0 : 6.4 }], difficulte, hasard: () => 0 })
  for (let pas = 0; pas < (par === 'tir' ? 30 : 1); pas++) partie.avancer(COMMANDES_NEUTRES)
  const { joueur } = partie.etat
  const e = partie.etat.ennemis[0]!
  const { tete, bassin } = MESURES[type]
  // Le buste se vise un peu à côté : de face, la tête de celui qui va à quatre pattes le cache.
  const [haut, avance, cote] = vise === 'tete' ? [tete.haut, tete.avance, 0] : [bassin + 0.03, 0, 0.13]
  const loin = Math.hypot(joueur.x - e.x, joueur.z - e.z)
  partie.avancer({ ...COMMANDES_NEUTRES, lacet: Math.atan2(joueur.x - e.x - cote, joueur.z - e.z), tangage: Math.atan2(haut - HAUTEUR_YEUX - joueur.pieds, loin - avance), [par]: true })
  const touche = partie.etat.evenements.find((x): x is Extract<Evenement, { type: 'touche' }> => x.type === 'touche')!
  const perdu = vie - partie.etat.ennemis[0]!.vie
  partie.liberer()
  return { touche, perdu }
}

test.for(SANS_PLOMB)('%s : une balle à la tête retire le double, et l’événement dit où, combien, dans quel sens', async (type) => {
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
  const { degats } = DIFFICULTES.B.corpsACorps
  for (const [vise, attendu] of [['tete', 2 * degats], ['buste', degats]] as const) {
    const { perdu, touche } = await frapper('brute', vise, 'frapper')
    expect([perdu, touche.degats], vise).toEqual([attendu, attendu])
  }
})

test.for(['tir', 'frapper'] as const)('%s : la tête qui compte est celle que l’écran montre, pas celle qu’on suppose', async (par) => {
  // Une brute à l'arrêt dont l'image penche la tête de 30 cm sur le côté.
  const penchee: Tete = { ecart: [0.3, 1.7, 0.1], rayon: 0.2 }
  for (const [vers, tetes, zone] of [[penchee.ecart, true, 'tete'], [penchee.ecart, false, 'autre'], [teteSupposee('brute', 0).ecart, true, 'autre']] as const) {
    const partie = await creerPartie({ depart: { x: 0, z: 8 }, ennemis: [{ type: 'brute', x: 0, z: par === 'tir' ? 0 : 6.4 }], hasard: () => 0 })
    partie.avancer(COMMANDES_NEUTRES)
    const { joueur } = partie.etat
    const e = partie.etat.ennemis[0]!
    const [x, y, z] = [e.x + vers[0] - joueur.x, e.pieds + vers[1] - HAUTEUR_YEUX - joueur.pieds, e.z + vers[2] - joueur.z]
    partie.avancer({ ...COMMANDES_NEUTRES, lacet: Math.atan2(-x, -z), tangage: Math.atan2(y, Math.hypot(x, z)), [par]: true }, tetes ? new Map([[e.id, penchee]]) : undefined)
    const touche = partie.etat.evenements.find((v): v is Extract<Evenement, { type: 'touche' }> => v.type === 'touche')!
    expect(touche.zone === 'tete' ? 'tete' : 'autre', `${vers} ${tetes}`).toBe(zone)
    partie.liberer()
  }
})

const du = <T extends Evenement['type']>(liste: Evenement[], type: T) => liste.filter((e): e is Extract<Evenement, { type: T }> => e.type === type)
/** Un muret d'un mètre entre le joueur et la goule : elle le longe, de profil. */
const MURET: Decor = { nom: 'essai', depart: { x: 10, z: 14 }, paves: [
  { type: 'sol', centre: [10, -0.5, 10], taille: [30, 1, 30] },
  { type: 'mur', centre: [10, 0.5, 10], taille: [10, 1, 0.4] },
] }
/** La zone que touche un tir vers cette hauteur, à cette avance devant une goule vue de profil. */
async function deProfil(haut: number, avance: number) {
  const partie = await creerPartie({ decor: MURET, ennemis: [{ type: 'goule', x: 10, z: 8 }], hasard: () => 0 })
  for (let n = 0; n < 45; n++) partie.avancer(COMMANDES_NEUTRES)
  const avant = partie.etat.ennemis[0]!
  partie.avancer(COMMANDES_NEUTRES)
  const e = partie.etat.ennemis[0]!
  const j = partie.etat.joueur
  const pas = Math.hypot(e.x - avant.x, e.z - avant.z)
  expect(Math.abs(e.x - avant.x) / pas).toBeGreaterThan(0.9)
  const x = e.x + ((e.x - avant.x) / pas) * avance - j.x
  const z = e.z + ((e.z - avant.z) / pas) * avance - j.z
  partie.avancer({ ...COMMANDES_NEUTRES, lacet: Math.atan2(-x, -z), tangage: Math.atan2(haut - HAUTEUR_YEUX - j.pieds, Math.hypot(x, z)), tir: true })
  const { evenements } = partie.etat
  partie.liberer()
  return du(evenements, 'touche')[0]!.zone
}

test('de profil, la tête est devant l’ennemi, pas derrière ; le bord du corps est un bras', async () => {
  const { haut, avance } = MESURES.goule.tete
  expect(await deProfil(haut, avance)).toBe('tete')
  expect(await deProfil(haut, 0)).not.toBe('tete')
  expect(await deProfil(MESURES.goule.bassin + 0.1, -(MESURES.goule.corps + MESURES.goule.buste) / 2)).toBe('bras')
})

test.for(SANS_PLOMB)('%s : une balle ne touche que le corps vu, ni au-dessus de la tête, ni à côté des bras', async (type) => {
  const { tete, bassin, corps } = MESURES[type]
  // Tirée d'en haut, une balle qui frôle la tête du chien lui prendrait la croupe, aussi haute et loin derrière.
  const auDessus = tete.haut + tete.rayon + (type === 'chien' ? 0.1 : 0.05)
  for (const [haut, ecart, touche] of [[tete.haut + tete.rayon - 0.05, 0, true], [auDessus, 0, false], [bassin + 0.1, corps - 0.05, true], [bassin + 0.1, corps + 0.05, false]] as const) {
    const partie = await creerPartie({ depart: { x: 0, z: 8 }, ennemis: [{ type, x: 0, z: 4 }], hasard: () => 0 })
    partie.avancer(COMMANDES_NEUTRES)
    const { joueur } = partie.etat
    const e = partie.etat.ennemis[0]!
    const loin = joueur.z - e.z - (ecart ? 0 : tete.avance)
    partie.avancer({ ...COMMANDES_NEUTRES, lacet: Math.atan2(joueur.x - e.x - ecart, loin), tangage: Math.atan2(e.pieds + haut - HAUTEUR_YEUX - joueur.pieds, Math.hypot(loin, ecart)), tir: true })
    expect(du(partie.etat.evenements, 'touche').length, `${haut} ${ecart}`).toBe(touche ? 1 : 0)
    partie.liberer()
  }
})

test.for(['tir', 'frapper'] as const)('%s : la mort suit sa touche et dit la même zone et la même direction', async (par) => {
  // Une balle à la tête suffit à la tuer.
  const difficulte = { ...DIFFICULTES.B, ennemis: { ...DIFFICULTES.B.ennemis, goule: { ...DIFFICULTES.B.ennemis.goule, vie: 2 * PISTOLET.degats } } }
  const partie = await creerPartie({ difficulte, depart: { x: 0, z: 8 }, ennemis: [{ type: 'goule', x: 0, z: 6.4 }], hasard: () => 0 })
  partie.avancer(COMMANDES_NEUTRES)
  const e = partie.etat.ennemis[0]!
  const { tete } = MESURES.goule
  partie.avancer({ ...COMMANDES_NEUTRES, tangage: Math.atan2(tete.haut - HAUTEUR_YEUX, 8 - e.z - tete.avance), [par]: true })
  const { evenements } = partie.etat
  partie.liberer()
  const [touche, mort] = [du(evenements, 'touche')[0]!, du(evenements, 'mort')[0]!]
  expect(evenements.indexOf(mort)).toBe(evenements.indexOf(touche) + 1)
  expect(touche).toMatchObject({ zone: 'tete', cause: par === 'tir' ? 'balle' : 'coup' })
  expect(mort).toMatchObject({ zone: 'tete', direction: touche.direction })
  expect(mort.direction[2]).toBeLessThan(-0.9)
})

test('le corps s’arrête à la tête que l’écran montre : penchée bas, rien ne reste au-dessus d’elle', async () => {
  for (const [haut, touche] of [[0.7, true], [1.25, false]] as const) {
    const partie = await creerPartie({ depart: { x: 0, z: 8 }, ennemis: [{ type: 'goule', x: 0, z: 4 }], hasard: () => 0 })
    partie.avancer(COMMANDES_NEUTRES)
    const { joueur } = partie.etat
    const e = partie.etat.ennemis[0]!
    partie.avancer({ ...COMMANDES_NEUTRES, tangage: Math.atan2(haut - HAUTEUR_YEUX, joueur.z - e.z), tir: true }, new Map([[e.id, { ecart: [0, 0.9, 0], rayon: 0.17 }]]))
    expect(du(partie.etat.evenements, 'touche').length, String(haut)).toBe(touche ? 1 : 0)
    partie.liberer()
  }
})
