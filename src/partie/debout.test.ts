// Ennemis debout (spec E4, « Ennemis debout » ; critères C21, C23, C24 — C22 est dans ennemis.test.ts, avec la règle qui barre).
// Les hauteurs se lisent dans le code ; les 10 et 20 cm sont ceux des critères.
import { expect, test } from 'vitest'
import { STAND_DE_TIR, type Decor, type Pave } from './decor.ts'
import { DIFFICULTES } from './difficulte.ts'
import { GRILLE_VUE, TYPES } from './ennemis.ts'
import { creerNavigation } from './navigation.ts'
import { COMMANDES_NEUTRES, HAUTEUR_YEUX, creerPartie } from './partie.ts'
import { MESURES } from './zones.ts'

const { goule, brute } = TYPES
const { B } = DIFFICULTES

test('les gabarits : la goule fait 1,80 m, la brute 2,20 m, leurs rayons sont ceux de E2', () => {
  expect([goule.hauteur, brute.hauteur]).toEqual([1.8, 2.2])
  expect([goule.rayon, brute.rayon]).toEqual([0.4, 0.7])
})

/** Le haut du corps vu, pas celui du gabarit : une balle ne touche que ce que l'écran montre (#63, après C21). */
const sommet = (type: 'goule' | 'brute') => MESURES[type].tete.haut + MESURES[type].tete.rayon

test.for([
  ['au-dessus de la goule courbée (les yeux du joueur au sol)', HAUTEUR_YEUX, 'brute'],
  ['10 cm au-dessus de la brute', sommet('brute') + 0.1, null],
] as const)('C21 : une balle tirée à l’horizontale %s touche : %s', async ([, hauteur, touchee]) => {
  expect(HAUTEUR_YEUX).toBeGreaterThan(sommet('goule'))
  // Le joueur tire vers le nord, d'une estrade qui met ses yeux à cette hauteur ; la goule devant lui, la brute derrière elle.
  const pieds = hauteur - HAUTEUR_YEUX
  const estrade: Pave[] = pieds > 0 ? [{ type: 'estrade', centre: [0, pieds / 2, 8], taille: [2, pieds, 2] }] : []
  const partie = await creerPartie({
    decor: { ...STAND_DE_TIR, paves: [...STAND_DE_TIR.paves, ...estrade] },
    depart: { x: 0, z: 8, pieds },
    ennemis: [{ type: 'goule', x: 0, z: 4 }, { type: 'brute', x: 0, z: 1.5 }],
    hasard: () => 0,
  })
  partie.avancer(COMMANDES_NEUTRES)
  expect(partie.etat.joueur.pieds).toBeCloseTo(pieds, 2)
  partie.avancer({ ...COMMANDES_NEUTRES, lacet: 0, tangage: 0, tir: true })
  expect(partie.etat.evenements.map((e) => e.type)).toContain('tir')
  for (const ennemi of partie.etat.ennemis) expect(ennemi.vie < B.ennemis[ennemi.type].vie, ennemi.type).toBe(ennemi.type === touchee)
  partie.liberer()
})

test('un tir en biais qui passe 15 cm au-dessus de la tête d’une goule la manque ; un tir qui lui tourne le dos aussi', async () => {
  for (const [lacet, vise] of [[0, sommet('goule') + 0.15], [Math.PI, goule.hauteur / 2]] as const) {
    const partie = await creerPartie({ depart: { x: 0, z: 8 }, ennemis: [{ type: 'goule', x: 0, z: 4 }], hasard: () => 0 })
    partie.avancer(COMMANDES_NEUTRES)
    const { joueur, ennemis } = partie.etat
    const tangage = Math.atan2(vise - HAUTEUR_YEUX, joueur.z - ennemis[0]!.z)
    partie.avancer({ ...COMMANDES_NEUTRES, lacet, tangage, tir: true })
    expect(partie.etat.evenements.map((e) => e.type)).toContain('tir')
    expect(partie.etat.ennemis[0]!.vie, `lacet ${lacet}`).toBe(B.ennemis.goule.vie)
    partie.liberer()
  }
})

/** Un sol de 40 m sur 20 coupé en deux par un mur, percé d'une porte de 3 m sous un linteau à cette hauteur. */
const sousLinteau = (hauteur: number): Decor => ({
  paves: [
    { type: 'sol', centre: [0, -0.5, 0], taille: [40, 1, 20] },
    { type: 'mur', centre: [0, 2, -5.75], taille: [0.4, 4, 8.5] },
    { type: 'mur', centre: [0, 2, 5.75], taille: [0.4, 4, 8.5] },
    { type: 'mur', centre: [0, (hauteur + 4) / 2, 0], taille: [0.4, 4 - hauteur, 3] },
  ],
  depart: { x: 10, z: 0 },
})

test('C23 : un passage plus bas de 20 cm que la brute est fermé aux ennemis, un passage plus haut de 20 cm est ouvert', async () => {
  const [de, vers] = [{ x: -10, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }]
  const bas = await creerNavigation(sousLinteau(brute.hauteur - 0.2))
  expect(bas.chemin(de, vers)).toBeNull()
  bas.liberer()
  const haut = await creerNavigation(sousLinteau(brute.hauteur + 0.2))
  expect(haut.chemin(de, vers)).toBeCloseTo(20, 0)
  haut.liberer()
})

/** Deux entrées : l'une au nord derrière un muret de cette hauteur, que le joueur regarde ; l'autre dans son dos. */
const derriereUnMuret = (hauteur: number): Decor => ({
  paves: [
    { type: 'sol', centre: [0, -0.5, 0], taille: [20, 1, 60] },
    { type: 'mur', centre: [0, hauteur / 2, -17], taille: [20, hauteur, 0.4] },
  ],
  depart: { x: 0, z: 0 },
  entrees: [{ x: 0, z: -21, pieds: 0 }, { x: 0, z: 21, pieds: 0 }],
})

test('C24 : une entrée que seul le haut de la silhouette d’une brute rend visible par-dessus un muret compte comme vue', async () => {
  // La grille de la vue monte jusqu'à la tête de la brute, plus haut que la goule.
  expect(Math.max(...GRILLE_VUE.map((p) => p.hauteur))).toBeGreaterThan(goule.hauteur)
  const vague = { goules: 3, brutes: 0, entrees: [0], cadence: 0.5 }
  const apparus = async (muret: number) => {
    const partie = await creerPartie({ decor: derriereUnMuret(muret), difficulte: { ...B, vagues: [vague] } })
    // Il regarde l'entrée du nord, lance la vague et attend ses trois ennemis.
    for (let pas = 0; pas < 4 * 60; pas++) partie.avancer({ ...COMMANDES_NEUTRES, lacet: 0, ecourter: pas < 40 })
    const places = partie.etat.ennemis.map((e) => (e.z < 0 ? 'nord' : 'sud'))
    partie.liberer()
    return places
  }
  // Par-dessus un muret de 1,90 m, les yeux à 1,65 m ne voient de l'entrée que ce qui dépasse 1,92 m : le haut d'une brute.
  // Vue, l'entrée est écartée : la vague prend l'autre, dans son dos, alors même qu'elle n'envoie que des goules.
  expect(await apparus(1.9)).toEqual(['sud', 'sud', 'sud'])
  // Un mur plus haut que la brute la cache tout entière : les ennemis y apparaissent.
  expect(await apparus(brute.hauteur + 0.4)).toEqual(['nord', 'nord', 'nord'])
})

// Relecture du ticket #46 : la grille s'arrêtait à 1,95 m, et 10 cm de tête de brute au-dessus d'un muret de 2 m ne comptaient pas.
test('C24 : aucune brute n’apparaît là où le joueur voit le haut d’une brute par-dessus un muret de 1,95 m ou de 2 m', async () => {
  for (const muret of [1.95, 2]) {
    const partie = await creerPartie({ decor: derriereUnMuret(muret), difficulte: { ...B, vagues: [{ goules: 0, brutes: 3, entrees: [0], cadence: 0.5 }] } })
    for (let pas = 0; pas < 4 * 60; pas++) partie.avancer({ ...COMMANDES_NEUTRES, lacet: 0, ecourter: pas < 40 })
    expect(partie.etat.ennemis.map((e) => (e.z < 0 ? 'nord' : 'sud')), `muret de ${muret} m`).toEqual(['sud', 'sud', 'sud'])
    partie.liberer()
  }
})
