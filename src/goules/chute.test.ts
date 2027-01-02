import { Quaternion, Vector3 } from 'three'
import { expect, test } from 'vitest'
import { decrireChute, formeBasse, plusBas, type Description, type Os, type Pose, type Triplet } from './chute.ts'
import { EN_TAS, PAS_CHUTE, creerChute, creerMonde, preparerChute, type Chute, type Monde, type Solide } from './monde.ts'
import { pousser } from './coups.ts'

// Le squelette de la goule de base au repos, arrondi au millimètre (relevé dans goule-base.glb).
const os = (nom: string, parent: string | null, tete: Triplet, direction: Triplet): Os => ({ nom, parent, tete, direction })
const cote = (c: 'g' | 'd'): Os[] => {
  const s = c === 'g' ? 1 : -1
  return [
    os(`cuisse_${c}`, 'bassin', [s * 0.088, 0.86, 0], [s * 0.02, -0.999, 0.03]),
    os(`jambe_${c}`, `cuisse_${c}`, [s * 0.096, 0.46, 0.012], [s * 0.005, -0.998, -0.064]),
    os(`pied_${c}`, `jambe_${c}`, [s * 0.098, 0.085, -0.012], [s * 0.114, -0.37, 0.922]),
    os(`epaule_${c}`, 'poitrine', [s * 0.025, 1.36, -0.008], [s * 0.96, -0.279, 0]),
    os(`bras_${c}`, `epaule_${c}`, [s * 0.156, 1.322, -0.008], [s * 0.375, -0.927, 0]),
    os(`avantbras_${c}`, `bras_${c}`, [s * 0.257, 1.072, -0.008], [s * 0.371, -0.918, 0.139]),
    os(`main_${c}`, `avantbras_${c}`, [s * 0.346, 0.851, 0.025], [s * 0.371, -0.918, 0.139]),
  ]
}
const SQUELETTE: Os[] = [
  os('bassin', null, [0, 0.9, 0], [0, 1, 0]),
  os('ventre', 'bassin', [0, 1.02, 0], [0, 1, -0.025]),
  os('poitrine', 'ventre', [0, 1.18, -0.004], [0, 1, -0.009]),
  os('cou', 'poitrine', [0, 1.4, 0], [0, 0.97, 0.243]),
  os('tete', 'cou', [0, 1.48, 0.02], [0, 1, 0]),
  os('machoire', 'tete', [0, 1.505, 0.01], [0, -0.473, 0.881]),
  ...cote('g'),
  ...cote('d'),
]
const RAYONS: Record<string, number> = { bassin: 0.176, ventre: 0.165, poitrine: 0.156, cou: 0.067, tete: 0.096, machoire: 0.058 }
for (const c of ['g', 'd']) Object.assign(RAYONS, { [`epaule_${c}`]: 0.07, [`bras_${c}`]: 0.062, [`avantbras_${c}`]: 0.037, [`main_${c}`]: 0.045, [`cuisse_${c}`]: 0.107, [`jambe_${c}`]: 0.085, [`pied_${c}`]: 0.069 })

const description = decrireChute(SQUELETTE, RAYONS)
const debout = (d: Description): Record<string, Pose> => Object.fromEntries(d.corps.map(({ os: nom }) => [nom, { position: SQUELETTE.find((o) => o.nom === nom)!.tete, rotation: [0, 0, 0, 1] }]))

test('douze corps, les parents d’abord, chaque os dans le corps de son meneur', () => {
  expect(description.corps.map((c) => c.os)).toEqual(['bassin', 'ventre', 'cuisse_g', 'cuisse_d', 'poitrine', 'jambe_g', 'jambe_d', 'cou', 'bras_g', 'bras_d', 'avantbras_g', 'avantbras_d'])
  const formes = Object.fromEntries(description.corps.map((c) => [c.os, c.formes.length]))
  // La poitrine porte les deux épaules ; le cou, la tête et la mâchoire ; la jambe, le pied ; l'avant-bras, la main.
  expect(formes).toMatchObject({ bassin: 1, poitrine: 3, cou: 3, jambe_g: 2, avantbras_d: 2, cuisse_g: 1 })
  expect(description.corps.reduce((s, c) => s + c.formes.length, 0)).toBe(SQUELETTE.length)
})

test('une forme va de la tête de l’os à celle de son enfant ; un os du bout est long de deux rayons', () => {
  const [cuisse] = description.corps.find((c) => c.os === 'cuisse_g')!.formes
  expect(cuisse!.a).toEqual([0, 0, 0])
  expect(cuisse!.b[1]).toBeCloseTo(0.46 - 0.86, 2)
  const tete = description.corps.find((c) => c.os === 'cou')!.formes[1]!
  expect(tete.b[1] - tete.a[1]).toBeCloseTo(2 * 0.096)
})

test('onze articulations, attachées là où l’os commence ; coudes et genoux ne plient que d’un côté ; la droite en miroir', () => {
  const par = Object.fromEntries(description.articulations.map((a) => [a.os, a]))
  expect(Object.keys(par)).toHaveLength(11)
  expect(par.bras_g!.parent).toBe('poitrine')
  expect(par.bras_g!.ancre.map((v) => +v.toFixed(3))).toEqual([0.156, 0.142, -0.004])
  // Le genou plie vers l'arrière (angle positif), le coude vers l'avant (angle négatif) : presque rien dans l'autre sens.
  for (const c of ['g', 'd']) {
    expect(par[`jambe_${c}`]!.pivot![0]).toBeGreaterThan(-0.1)
    expect(par[`jambe_${c}`]!.pivot![1]).toBeGreaterThan(2)
    expect(par[`avantbras_${c}`]!.pivot![1]).toBeLessThan(0.1)
    expect(par[`avantbras_${c}`]!.pivot![0]).toBeLessThan(-2)
  }
  const [gauche, droite] = [par.cuisse_g!.butees!, par.cuisse_d!.butees!]
  expect(droite[0]).toEqual(gauche[0])
  for (const axe of [1, 2]) expect(droite[axe]!.map((v) => +v.toFixed(6))).toEqual([-gauche[axe]![1], -gauche[axe]![0]].map((v) => +v.toFixed(6)))
  // La cuisse gauche s'écarte du corps plus qu'elle ne le croise.
  expect(gauche[2][1]).toBeGreaterThan(-gauche[2][0])
})

test('un os sans rayon arrête la description', () => {
  expect(() => decrireChute(SQUELETTE, { ...RAYONS, tete: 0 })).toThrow('tete')
})

/** L'angle dont un corps a tourné par rapport à celui qui le porte, autour de l'axe qui traverse la goule. */
function pli(chute: Chute, nom: string, parent: string) {
  const q = (n: string) => new Quaternion().copy(chute.corps.get(n)!.rotation())
  const relatif = q(parent).invert().multiply(q(nom))
  return 2 * Math.atan2(relatif.x, relatif.w)
}

test.each([['de face', [0, 0, -1]], ['de dos', [0, 0, 1]], ['de côté', [-1, 0, 0]]] as [string, Triplet][])('tir %s : le corps tombe, ne passe pas sous le sol, ne plie pas à l’envers, se fige et reste bas', async (_, tir) => {
  await preparerChute()
  const chute = creerChute(description, debout(description), [0, 0, 0], pousser('buste', tir, 0))
  let [genou, coude] = [Infinity, -Infinity]
  while (!chute.figee) {
    chute.avancer(1 / 60)
    for (const c of ['g', 'd']) {
      genou = Math.min(genou, pli(chute, `jambe_${c}`, `cuisse_${c}`))
      coude = Math.max(coude, pli(chute, `avantbras_${c}`, `bras_${c}`))
    }
    for (const { a, b } of chute.formes()) for (const v of [...a, ...b]) expect(Number.isFinite(v)).toBe(true)
  }
  // Figée au plus tard au délai, à un pas près.
  expect(chute.temps).toBeLessThanOrEqual(EN_TAS.delai + 2 * PAS_CHUTE)
  // Une butée cède un instant sous un choc : dix degrés de marge.
  expect(genou).toBeGreaterThan(-0.18)
  expect(coude).toBeLessThan(0.18)
  // À terre, le corps ne se vrille pas : hanches, dos, cou et épaules restent près de ce que leurs butées permettent (30° de marge).
  for (const { os, parent, butees } of description.articulations) {
    if (!butees) continue
    const q = (n: string) => new Quaternion().copy(chute.corps.get(n)!.rotation())
    const relatif = q(parent).invert().multiply(q(os))
    const permis = 2 * Math.acos(Math.min(1, butees.reduce((c, b) => c * Math.cos(Math.max(-b[0], b[1]) / 2), 1)))
    expect(2 * Math.acos(Math.min(1, Math.abs(relatif.w))), os).toBeLessThan(permis + Math.PI / 6)
  }
  const formes = chute.formes()
  // Aucune forme ne s'enfonce de plus de 5 cm dans le sol.
  for (const forme of formes) expect(plusBas(forme), forme.os).toBeGreaterThan(-0.05)
  // Le tir l'a poussée dans son sens.
  const bassin = chute.corps.get('bassin')!.translation()
  expect(bassin.x * tir[0] + bassin.z * tir[2]).toBeGreaterThan(0.1)
  const { taille } = formeBasse(formes)
  expect(taille[1]).toBeLessThan(0.6)
  expect(taille[0]).toBeGreaterThan(0.8)
  // Figée, elle ne bouge plus.
  const avant = JSON.stringify(formes)
  chute.avancer(1)
  expect(JSON.stringify(chute.formes())).toBe(avant)
  chute.liberer()
})

test('le point le plus bas d’une capsule debout, couchée, et d’une boule', () => {
  expect(plusBas({ a: [0, 0, 0], b: [0, 1, 0], rayon: 0.1 })).toBeCloseTo(0)
  expect(plusBas({ a: [0, 0.3, 0], b: [1, 0.3, 0], rayon: 0.1 })).toBeCloseTo(0.2)
  expect(plusBas({ a: [0, 0.5, 0], b: [0, 0.7, 0], rayon: 0.1 })).toBeCloseTo(0.5)
})

test('la forme basse : une boîte posée au sol, tournée dans la longueur du corps', () => {
  const { centre, taille, cap } = formeBasse([{ a: [0, 0.1, 0], b: [1, 0.1, 1], rayon: 0.1 }, { a: [0.5, 0.1, 0.5], b: [0.5, 0.2, 0.5], rayon: 0.1 }])
  expect(cap).toBeCloseTo(Math.PI / 4)
  expect(centre.map((v) => +v.toFixed(3))).toEqual([0.5, 0.15, 0.5])
  expect(taille.map((v) => +v.toFixed(3))).toEqual([+(Math.SQRT2 + 0.2).toFixed(3), 0.3, 0.2])
})

test('un membre arraché, posé au bord d’un étage, n’arrête pas le tronc qui tombe', async () => {
  await preparerChute()
  const solides = [
    { centre: [1.05, -0.5, 0], demi: [1, 0.5, 2], rotation: [0, 0, 0, 1] },
    { centre: [0, -35, 0], demi: [50, 5, 50], rotation: [0, 0, 0, 1] },
  ] as Solide[]
  const coupee = { ...description, articulations: description.articulations.filter(({ os }) => os !== 'jambe_g') }
  const chute = creerChute(coupee, debout(description), [-3, 0, 0], { jambe_g: [4, 0, 0] }, solides)
  while (!chute.figee) chute.avancer(1 / 60)
  expect(chute.corps.get('jambe_g')!.translation().y).toBeGreaterThan(-0.1)
  const tronc = chute.corps.get('ventre')!.translation().y
  expect([tronc > -30.1, tronc < -29]).toEqual([true, true])
  chute.liberer()
})

const SOL: Solide = { centre: [0, -0.5, 0], demi: [50, 0.5, 50], rotation: [0, 0, 0, 1] }
/** Une goule debout, les pieds en ce point, tournée de tant. */
const en = ([x, y, z]: Triplet, lacet: number) => {
  const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), lacet)
  return Object.fromEntries(Object.entries(debout(description)).map(([os, { position }]) => {
    const p = new Vector3(...position).applyQuaternion(q)
    return [os, { position: [p.x + x, p.y + y, p.z + z], rotation: q.toArray() }]
  })) as Record<string, Pose>
}
/** Vingt goules abattues l'une après l'autre au même endroit, puis le temps que tout s'arrête. */
function entasser(monde: Monde, combien = 20) {
  const tas: Chute[] = []
  for (let i = 0; i < combien; i++) {
    const angle = 2.4 * i
    tas.push(monde.tomber(description, en([0.35 * Math.cos(angle), 0, 0.35 * Math.sin(angle)], 1.7 * i), [0, 0, 0], pousser('buste', [Math.sin(i), 0, Math.cos(i)], 0)))
    for (let t = 0; t < 0.4; t += PAS_CHUTE) monde.avancer(PAS_CHUTE)
  }
  for (let t = 0; t < 16 && monde.compte().enChute; t += PAS_CHUTE) monde.avancer(PAS_CHUTE)
  return tas
}
const bassin = (c: Chute) => c.corps.get('bassin')!.translation()

test('les morts s’empilent : le tas monte, personne n’est dans personne, et aucun ne reste en l’air', async () => {
  await preparerChute()
  const monde = creerMonde([SOL])
  const tas = entasser(monde)
  expect(monde.compte()).toMatchObject({ enChute: 0, figees: 20 })
  expect(Math.max(...tas.map((c) => bassin(c).y))).toBeGreaterThan(0.45)
  for (const c of tas) for (const forme of c.formes()) expect(plusBas(forme), forme.os).toBeGreaterThan(-0.08)
  // Deux bassins au même endroit : deux corps l'un dans l'autre.
  for (const [i, a] of tas.entries()) for (const b of tas.slice(i + 1)) expect(Math.hypot(bassin(a).x - bassin(b).x, bassin(a).y - bassin(b).y, bassin(a).z - bassin(b).z)).toBeGreaterThan(0.1)
  // Réveillés sans rien qui les pousse, ils tiennent où ils étaient : chacun reposait sur quelque chose.
  const avant = tas.map((c) => bassin(c).y)
  tas[0]!.reveiller()
  for (let i = 0; i < 20; i++) monde.avancer(PAS_CHUTE)
  const descendus = tas.map((c, i) => avant[i]! - bassin(c).y)
  expect(descendus.filter((d) => d > 0.1).length).toBeLessThanOrEqual(1)
  monde.liberer()
})

test('un corps ôté du dessous, une barricade abattue : ce qui s’y appuyait tombe', async () => {
  await preparerChute()
  const monde = creerMonde([SOL])
  const oter = monde.dresser({ centre: [0, 0.5, 0], demi: [1.6, 0.5, 1.6], rotation: [0, 0, 0, 1] })
  const dessus = monde.tomber(description, en([0, 1, 0], 0), [0, 0, 0], {})
  for (let t = 0; t < 8 && !dessus.figee; t += PAS_CHUTE) monde.avancer(PAS_CHUTE)
  const haut = bassin(dessus).y
  oter()
  expect(dessus.figee).toBe(false)
  for (let t = 0; t < 8 && !dessus.figee; t += PAS_CHUTE) monde.avancer(PAS_CHUTE)
  expect(haut).toBeGreaterThan(1)
  expect(bassin(dessus).y).toBeLessThan(0.6)
  const second = monde.tomber(description, en([0.1, 0.5, 0], 0), [0, 0, 0], {})
  for (let t = 0; t < 8 && !second.figee; t += PAS_CHUTE) monde.avancer(PAS_CHUTE)
  dessus.liberer()
  expect(second.figee).toBe(false)
  monde.liberer()
})

test('un mort cuit couché sur une barricade s’en va avec elle ; celui d’à côté et celui de l’étage au-dessus restent', async () => {
  await preparerChute()
  const monde = creerMonde([SOL, { ...SOL, centre: [0, 3.9, 0], demi: [3, 0.1, 3] }])
  const oter = monde.dresser({ centre: [0, 0.5, 0], demi: [1.6, 0.5, 1.6], rotation: [0, 0, 0, 1] })
  const partis: string[] = []
  for (const [nom, lieu] of [['dessus', [0, 1, 0]], ['devant', [5, 0, 0]], ['étage', [0, 4, 0]]] as const) {
    const mort = monde.tomber(description, en([...lieu], 0), [0, 0, 0], {})
    for (let t = 0; t < 8 && !mort.figee; t += PAS_CHUTE) monde.avancer(PAS_CHUTE)
    mort.abandonner(() => partis.push(nom))
  }
  oter()
  expect(partis).toEqual(['dessus'])
  expect(monde.compte().socles).toBe(2)
  monde.liberer()
})

test('fauchée au bord d’un étage, la vivante ne tombe pas dans la rue sans la partie : elle revient à sa place', async () => {
  await preparerChute()
  const monde = creerMonde([SOL, { centre: [0, 3.9, -4.7], demi: [5, 0.1, 5], rotation: [0, 0, 0, 1] }])
  for (const lacet of [-0.4, 0, 0.4]) {
    const corps = monde.tomber(description, en([0, 4, 0], lacet), [0, 0, 5], pousser('jambes', [0, 0, -1], 1))
    for (let t = 0; t < 1.1; t += PAS_CHUTE) (corps.attirer({ x: 0, z: 0, pieds: 4 }, PAS_CHUTE), monde.avancer(PAS_CHUTE))
    expect(bassin(corps).y).toBeGreaterThan(3.7)
    expect(Math.hypot(bassin(corps).x, bassin(corps).z)).toBeLessThan(0.9)
    corps.liberer()
  }
  monde.liberer()
})

test('une explosion renvoie un mort en l’air, il retombe et se fige ; un mort cuit porte encore les autres', async () => {
  await preparerChute()
  const monde = creerMonde([SOL])
  const [a, b] = entasser(monde, 2) as [Chute, Chute]
  a.abandonner()
  b.reveiller(Object.fromEntries([...b.corps.keys()].map((os) => [os, [2, 6, 0] as Triplet])))
  let haut = 0
  for (let t = 0; t < 10 && !b.figee; t += PAS_CHUTE) (monde.avancer(PAS_CHUTE), (haut = Math.max(haut, bassin(b).y)))
  expect(haut).toBeGreaterThan(1.2)
  expect(b.figee).toBe(true)
  expect(bassin(b).y).toBeLessThan(0.5)
  expect(monde.compte()).toMatchObject({ enChute: 0, figees: 1, socles: 1 })
  monde.vider()
  expect(monde.compte()).toEqual({ enChute: 0, figees: 0, socles: 0, debris: 0 })
  monde.liberer()
})

test('une brique jetée rebondit et s’arrête au sol ; un mur arrête un souffle', async () => {
  await preparerChute()
  const monde = creerMonde([SOL, { centre: [2, 1, 0], demi: [0.1, 1, 2], rotation: [0, 0, 0, 1] }])
  const points = new Float32Array([-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].flatMap((z) => [0.12 * x, 0.04 * y, 0.06 * z]))))
  const brique = monde.jeter({ points, position: [0, 1, 0], rotation: [0, 0, 0, 1], vitesse: [0, 3, 0], tour: [4, 1, 0] })!
  for (let i = 0; i < 300; i++) monde.avancer(PAS_CHUTE)
  expect(brique.corps.translation().y).toBeGreaterThan(0.02)
  expect(brique.corps.translation().y).toBeLessThan(0.15)
  brique.oter()
  expect(monde.jeter({ points: new Float32Array(9), position: [0, 1, 0], rotation: [0, 0, 0, 1], vitesse: [0, 0, 0], tour: [0, 0, 0] })).toBeNull()
  expect([monde.libre([0, 0.3, 0], [1.5, 0.2, 0]), monde.libre([0, 0.3, 0], [3, 0.2, 0])]).toEqual([true, false])
  monde.liberer()
})
