// Hors du sol : les sauts d'un étage à l'autre (porteur, 2026-12-27) et ce que grimpe l'échafaudeur (#87).
import { expect, test, vi } from 'vitest'
import { COINS_DU_QUARTIER, arriverPar, imposer } from './arrivees.ts'
import { garnir } from './caisses.ts'
import { distanceAuVolume, type Decor, type Pave } from './decor.ts'
import { DIFFICULTES, sansDegat, type Difficulte } from './difficulte.ts'
import { TYPES, creerEnnemis, type EtatEnnemi, type TypeEnnemi } from './ennemis.ts'
import type { Lien } from './liens.ts'
import { creerNavigation, type Navigation, type Point } from './navigation.ts'
import { COMMANDES_NEUTRES, creerPartie, type Partie } from './partie.ts'
import { PIECE } from './pose.ts'
import type { Tetes } from './zones.ts'
import { XIGUAN } from './xiguan.ts'

vi.mock('./apparition.ts', async (vrai) => imposer(await vrai()))

/** Sans dégât, et des ennemis qu'une balle ne tue pas. */
const B: Difficulte = sansDegat(DIFFICULTES.B)
const LES_TYPES = Object.keys(TYPES) as TypeEnnemi[]
/** Un saut du marché vers la rue, par-dessus un garde-corps : là-haut à 4,5 m, l'escalier est loin. */
const HAUT = { x: 51, z: 21, pieds: 4.5 }
const RUE = { x: 51, z: 17, pieds: 0 }

/** Suit le premier ennemi jusqu'à son signal : par où il est passé, et en combien de secondes ; Infinity : jamais. */
function suivre(partie: Partie, secondes: number, voir: (e: EtatEnnemi) => void = () => {}) {
  const passages = new Set<EtatEnnemi['passage']>()
  let avant: EtatEnnemi | undefined
  let bond = 0
  for (let n = 1; n <= secondes * 60; n++) {
    partie.avancer(COMMANDES_NEUTRES)
    const e = partie.etat.ennemis[0]!
    if (avant) bond = Math.max(bond, Math.hypot(e.x - avant.x, e.pieds - avant.pieds, e.z - avant.z))
    avant = e
    if (e.passage) {
      passages.add(e.passage)
      expect(e.signal).toBe(false)
    }
    voir(e)
    if (e.signal) return { passages: [...passages], temps: n / 60, bond }
  }
  return { passages: [...passages], temps: Infinity, bond }
}

// Le pêcheur, lui, lance son filet de l'étage.
test.for(LES_TYPES.filter((type) => type !== 'pecheur' && type !== 'dragon'))('%s : le joueur dans la rue, il saute de l’étage au lieu de reprendre l’escalier, et ne prévient qu’une fois au sol', async (type) => {
  const partie = await creerPartie({ decor: XIGUAN, difficulte: B, depart: RUE, ennemis: [{ type, ...HAUT }] })
  const navigation = await creerNavigation(XIGUAN)
  const parLEscalier = navigation.chemin({ ...HAUT, y: HAUT.pieds }, { ...RUE, y: 0 })! / TYPES[type].vitesse
  const { passages, temps, bond } = suivre(partie, 20)
  expect(passages).toEqual(['saut'])
  expect(temps).toBeLessThan(Math.min(4, parLEscalier / 2))
  // Jamais d'un coup d'un endroit à l'autre.
  expect(bond).toBeLessThan(0.4)
  partie.liberer()
  navigation.liberer()
})

test('le joueur à l’étage : la goule prend l’escalier, l’échafaudeur monte par le mur et arrive bien avant', async () => {
  const monter = async (type: TypeEnnemi) => {
    const partie = await creerPartie({ decor: XIGUAN, difficulte: B, depart: HAUT, ennemis: [{ type, ...RUE }] })
    const suite = suivre(partie, 60)
    partie.liberer()
    return suite
  }
  const [goule, grimpeur] = [await monter('goule'), await monter('echafaudeur')]
  expect(goule.passages).toEqual([])
  expect(grimpeur.passages).toContain('grimpe')
  expect(grimpeur.temps).toBeLessThan((goule.temps * TYPES.goule.vitesse) / TYPES.echafaudeur.vitesse - 2)
  expect(grimpeur.bond).toBeLessThan(0.4)
})

test('quartier : chaque passage relie deux endroits d’où l’on revient à pied, et se prend jusqu’au bout, sans rester en chemin', async () => {
  const navigation = await creerNavigation(XIGUAN)
  const { x, z, pieds } = COINS_DU_QUARTIER[0]!
  const liens = navigation.liens()
  expect(liens.filter((l) => l.sorte === 'saut').length).toBeGreaterThan(40)
  const pris = { saut: 0, grimpe: 0, trou: 0 }
  const prendre = (l: Lien, de: Point, vers: Point) => {
    const agent = navigation.ajouter(de.x, de.y, de.z, 0.4, 6, 1, 'grimpe')
    let avant = agent.position()
    let vu = false
    let n = 0
    for (; n < 20 * 60 && Math.hypot(avant.x - vers.x, avant.y - vers.y, avant.z - vers.z) > 0.5; n++) {
      agent.viser(vers.x, vers.y, vers.z)
      navigation.avancer()
      const la = agent.position()
      expect(Math.hypot(la.x - avant.x, la.y - avant.y, la.z - avant.z)).toBeLessThan(0.4)
      avant = la
      vu ||= agent.passage() !== null
    }
    expect(n, JSON.stringify(l)).toBeLessThan(20 * 60)
    if (vu) pris[l.sorte]++
    agent.retirer()
  }
  for (const l of liens) {
    for (const bout of [l.de, l.vers]) expect(navigation.chemin({ x, y: pieds, z }, bout, true), JSON.stringify(l)).not.toBeNull()
    prendre(l, l.de, l.vers)
    if (l.sorte !== 'saut') prendre(l, l.vers, l.de)
  }
  expect(pris.saut).toBe(liens.filter((l) => l.sorte === 'saut').length)
  expect(pris.trou).toBe(2 * XIGUAN.trous!.length)
  expect(pris.grimpe).toBeGreaterThan(liens.filter((l) => l.sorte === 'grimpe').length)
  navigation.liberer()
})

/** Un couloir de 3 m de large, que ferme une pièce posée en travers ; `plafond` : à cette hauteur. */
const couloir = (plafond: number): Decor => ({
  paves: [
    { type: 'sol', centre: [0, -0.5, 0], taille: [12, 1, 30] },
    ...[-2, 2].map((x): Pave => ({ type: 'mur', centre: [x, 5, 0], taille: [1, 10, 30] })),
    { type: 'dalle', centre: [0, plafond + 0.25, 0], taille: [3, 0.5, 30] },
  ],
  depart: { x: 0, z: 8 },
})
async function murer(type: 'goule' | 'echafaudeur', plafond: number) {
  const vagues = [{ goules: 1, echafaudeurs: +(type === 'echafaudeur'), brutes: 0, cadence: 1 }]
  arriverPar({ x: 0, z: -12, pieds: 0 })
  const partie = await creerPartie({ decor: couloir(plafond), difficulte: { ...B, vagues }, kitsMur: 1 })
  partie.avancer({ ...COMMANDES_NEUTRES, apercu: { lacet: 0, ou: { x: 0, z: 5.3 }, sorte: 'mur' }, poser: true })
  expect(partie.etat.emplacements).toHaveLength(1)
  // Le plan de marche tient compte des pièces à partir de la vague.
  for (let n = 0; n < 1200 && !partie.etat.ennemis.length; n++) partie.avancer({ ...COMMANDES_NEUTRES, ecourter: true })
  expect(partie.etat.ennemis).toMatchObject([{ type }])
  let vise: string | null = null
  const suite = suivre(partie, 12, (e) => (vise = e.signal ? e.vise : vise))
  partie.liberer()
  return { ...suite, vise }
}
test('un mur posé en travers : l’échafaudeur passe par-dessus et vient au joueur, la goule le frappe ; bouché jusqu’en haut, il arrête les deux', async () => {
  expect(PIECE[1]).toBe(3)
  expect(await murer('echafaudeur', 4.5)).toMatchObject({ passages: ['grimpe'], vise: null })
  expect(await murer('goule', 4.5)).toMatchObject({ passages: [], vise: 'pose-1' })
  expect(await murer('echafaudeur', 3.4)).toMatchObject({ passages: [], vise: 'pose-1' })
})

test('une pièce posée au bord ferme le saut qui la traversait ; retirée, il revient', async () => {
  const navigation = await creerNavigation(XIGUAN)
  const ici = (l: Lien) => l.sorte === 'saut' && Math.abs(l.de.x - 51) < 0.5 && Math.abs(l.de.z - 20) < 0.5
  const saut = navigation.liens().find(ici)!
  expect(saut).toBeDefined()
  navigation.refaire({ 'pose-1': { centre: [saut.de.x, saut.de.y + 1.5, (saut.de.z + saut.vers.z) / 2 + 0.6], taille: [...PIECE] } })
  expect(navigation.liens().some(ici)).toBe(false)
  navigation.refaire({})
  expect(navigation.liens().some(ici)).toBe(true)
  navigation.liberer()
})

/** Un échafaudeur qui commence à monter vers le marché, et de quoi le toucher. */
async function auMur(navigation: Navigation, vie: number, hauteur: number) {
  const lien = navigation.liens().find((l) => l.sorte === 'grimpe' && l.de.y > 4 && l.vers.y < 1)!
  const ennemis = creerEnnemis(navigation, () => null, () => 0)
  ennemis.ajouter('echafaudeur', { x: lien.vers.x, z: lien.vers.z, pieds: lien.vers.y }, vie)
  const joueur = { x: lien.de.x, z: lien.de.z, pieds: lien.de.y, lacet: 0 }
  for (let n = 0; n < 300 && !(ennemis.etat()[0]!.pieds > hauteur); n++) ennemis.avancer(joueur)
  const [lui] = ennemis.etat()
  expect(lui).toMatchObject({ passage: 'grimpe' })
  const tirer = () => ennemis.tirer([lui!.x - 5, lui!.pieds + 0.5, lui!.z], [1, 0, 0], 10, 10)
  return { ennemis, joueur, tirer, pied: lien.vers.y, haut: lui!.pieds }
}
test('sur un mur, l’axe de l’échafaudeur est à 42 cm de la face ; sa tête, redressée au-dessus de son gabarit, compte double si l’écran la montre là', async () => {
  const navigation = await creerNavigation(XIGUAN)
  const murs = [...XIGUAN.paves, ...Object.values(XIGUAN.emplacements!)].filter((v) => !('pente' in v && v.pente) && !('penteNord' in v && v.penteNord))
  const ecarts = navigation.liens().filter((l) => l.sorte === 'grimpe').flatMap(({ de, vers, par, contre }) =>
    ([[contre![0]!, de.y], [contre!.at(-1)!, vers.y]] as const).filter(([, pied]) => par - pied > 1).map(([p, pied]) =>
      Math.min(...murs.filter(({ centre: [, y], taille: [, h] }) => y + h / 2 > pied + 0.36 && y - h / 2 < par).map((v) => distanceAuVolume(p, v))))).sort((a, b) => a - b)
  expect(ecarts.length).toBeGreaterThan(40)
  expect(ecarts[0]).toBeGreaterThan(0.35)
  expect(ecarts[Math.floor(ecarts.length * 0.95)]).toBeLessThan(0.46)

  const { ennemis } = await auMur(navigation, 100, 2)
  const [lui] = ennemis.etat()
  const { id, x, z, pieds } = lui!
  const balle = (tetes?: Tetes) => ennemis.tirer([x - 5, pieds + 1.1, z], [1, 0, 0], 10, 10, tetes)
  expect(balle()).toBeNull()
  expect(balle(new Map([[id, { ecart: [0, 1.1, 0], rayon: 0.17 }]]))).toMatchObject({ zone: 'tete', degats: 20 })
  navigation.liberer()
})

test.for([2, 5.2])('touché sur un mur, à %s m, l’échafaudeur en tombe, au pied du mur, puis il remonte', async (hauteur) => {
  const navigation = await creerNavigation(XIGUAN)
  const { ennemis, joueur, tirer, pied, haut } = await auMur(navigation, 100, hauteur)
  expect(tirer()).toMatchObject({ mort: false })
  const hauteurs: number[] = []
  for (let n = 0; n < 90 && ennemis.etat()[0]!.passage; n++) {
    ennemis.avancer(joueur)
    hauteurs.push(ennemis.etat()[0]!.pieds)
  }
  expect(hauteurs.length).toBeLessThan(60)
  expect(Math.max(...hauteurs)).toBeLessThanOrEqual(haut)
  expect(hauteurs.at(-1)).toBeCloseTo(pied, 1)
  let remonte = false
  for (let n = 0; n < 300; n++) {
    ennemis.avancer(joueur)
    remonte ||= ennemis.etat()[0]!.pieds > 4
  }
  expect(remonte).toBe(true)
  navigation.liberer()
})

test('tué en l’air, sa boîte de munitions tombe au sol, dessous', async () => {
  const partie = await creerPartie({ decor: XIGUAN, difficulte: { ...DIFFICULTES.B, chanceMunitions: 1 }, hasard: () => 0, seconde: 'chasse', depart: RUE, ennemis: [{ type: 'goule', ...HAUT }] })
  partie.avancer(COMMANDES_NEUTRES)
  let mort: Point | undefined
  for (let n = 0; n < 900 && !mort; n++) {
    const [e] = partie.etat.ennemis
    const { x, z, yeux } = partie.etat.joueur
    const v = [e!.x - x, e!.pieds + 0.7 - (partie.etat.joueur.pieds + yeux), e!.z - z] as const
    const enLAir = e!.passage !== null && e!.pieds > 1.5 && e!.pieds < 3.8
    partie.avancer({ ...COMMANDES_NEUTRES, lacet: Math.atan2(-v[0], -v[2]), tangage: Math.atan2(v[1], Math.hypot(v[0], v[2])), tir: enLAir })
    for (const f of partie.etat.evenements) if (f.type === 'mort') mort = { x: f.point[0], y: f.point[1], z: f.point[2] }
  }
  expect(mort!.y).toBeGreaterThan(1.5)
  expect(partie.etat.boites).toHaveLength(1)
  expect(partie.etat.boites[0]).toMatchObject({ x: mort!.x, z: mort!.z })
  expect(partie.etat.boites[0]!.pieds).toBeCloseTo(0, 1)
  partie.liberer()
})

test('tué au pas même où il s’engage, il ne laisse pas son passage à celui qui prend sa place', async () => {
  const navigation = await creerNavigation(XIGUAN)
  const { de, vers } = navigation.liens().find((l) => l.sorte === 'saut')!
  const agent = navigation.ajouter(de.x, de.y, de.z, 0.4, 4, 1.8, 'saut')
  for (let n = 0; n < 60 && !agent.passage(); n++) {
    agent.viser(vers.x, vers.y, vers.z)
    navigation.avancer()
  }
  expect(agent.passage()).toBe('saut')
  agent.retirer()
  const { x, z, pieds } = COINS_DU_QUARTIER[0]!
  const neuf = navigation.ajouter(x, pieds, z, 0.4, 4, 1.8, 'saut')
  for (let n = 0; n < 60; n++) navigation.avancer()
  const la = neuf.position()
  expect(Math.hypot(la.x - x, la.z - z)).toBeLessThan(0.1)
  navigation.liberer()
})

// Le défaut trouvé en jouant ce lot : l'étape de vingt mètres se posait sous le palier, dans la rue, et l'ennemi y tournait sans fin.
test('le joueur loin, à l’étage : une route qui passe par un escalier puis un long palier se suit jusqu’au bout', async () => {
  const partie = await creerPartie({ decor: XIGUAN, difficulte: B, depart: { x: 60, z: 25, pieds: 4.5 }, ennemis: [{ type: 'sprinteuse', x: 57.5, z: 60 }] })
  expect(suivre(partie, 20).temps).toBeLessThan(15)
  partie.liberer()
})

/** Une maison à étage, sa rampe au sud, et dans son mur nord une fenêtre d'un mètre, à cet endroit ; `porte` : sous elle, le mur du bas est ouvert. */
function maison(au: number, porte: boolean): Decor {
  const F = 4.5
  const mur = (x0: number, x1: number, y0: number, y1: number): Pave => ({ type: 'mur', centre: [(x0 + x1) / 2, (y0 + y1) / 2, -5], taille: [x1 - x0, y1 - y0, 0.42] })
  const [a, long] = [Math.atan2(F, 12), Math.hypot(F, 12)]
  return {
    paves: [
      { type: 'sol', centre: [0, -0.5, 0], taille: [40, 1, 50] },
      { type: 'dalle', centre: [0, F - 0.16, 0], taille: [12, 0.32, 10] },
      { type: 'dalle', centre: [0, F + 3.56, 0], taille: [12.42, 0.32, 10.42] },
      { type: 'rampe', centre: [0, F / 2 - 0.16 * Math.cos(a), 11], taille: [3, 0.32, long], penteNord: a },
      ...[-6, 6].map((x): Pave => ({ type: 'mur', centre: [x, F + 1.7, 0], taille: [0.42, 3.4, 10.4] })),
      ...(porte ? [mur(-6, -2, 0, F), mur(2, 6, 0, F)] : [mur(-6, 6, 0, F)]),
      mur(-6, au - 0.5, F, F + 3.4), mur(au + 0.5, 6, F, F + 3.4), mur(au - 0.5, au + 0.5, F, F + 0.9), mur(au - 0.5, au + 0.5, F + 2.2, F + 3.4),
    ],
    depart: { x: 0, z: 0, pieds: F },
  }
}
test.for([false, true])('une fenêtre d’un mètre, n’importe où dans la façade, se grimpe depuis la rue ; une porte dessous : %s', async (porte) => {
  for (let au = -5; au <= 5; au += 0.7) {
    const navigation = await creerNavigation(maison(au, porte))
    const parLa = navigation.liens().filter((l) => l.sorte === 'grimpe' && [l.de, l.vers].some((p) => p.y > 4 && Math.abs(p.x - au) < 0.5) && Math.min(l.de.y, l.vers.y) < 1)
    expect(parLa.length, `fenêtre en ${au.toFixed(1)}`).toBeGreaterThan(0)
    navigation.liberer()
  }
})

test('monté à la terrasse de l’auberge, l’échafaudeur va droit au joueur, sans ressauter dans la rue pour remonter', async () => {
  const navigation = await creerNavigation(garnir(XIGUAN))
  const joueur = { x: 98, y: 4.6, z: 60 }
  const agent = navigation.ajouter(102.63, 0.1, 71.4, TYPES.echafaudeur.rayon, TYPES.echafaudeur.vitesse, TYPES.echafaudeur.hauteur, 'grimpe')
  let [passages, avant] = [0, false]
  for (let n = 0; n < 8 * 60; n++) {
    agent.viser(joueur.x, joueur.y, joueur.z)
    navigation.avancer()
    const dedans = agent.passage() !== null
    if (dedans && !avant) passages++
    avant = dedans
  }
  const { x, z } = agent.position()
  expect(Math.hypot(x - joueur.x, z - joueur.z)).toBeLessThan(1)
  expect(passages).toBe(1)
  navigation.liberer()
})

test('l’échafaudeur enjambe les garde-corps et les appuis, il ne passe jamais au travers', async () => {
  const decor = garnir(XIGUAN)
  const navigation = await creerNavigation(decor)
  const { rayon, vitesse, hauteur } = TYPES.echafaudeur
  const murs = decor.paves.filter((p) => p.type !== 'sol' && !p.pente && !p.penteNord)
  let pris = 0
  for (const { de, vers } of navigation.liens().filter((l) => l.sorte === 'grimpe'))
    for (const [a, b] of [[de, vers], [vers, de]] as const) {
      const agent = navigation.ajouter(a.x, a.y, a.z, rayon, vitesse, hauteur, 'grimpe')
      let grimpe = false
      for (let n = 0; n < 7 * 60; n++) {
        agent.viser(b.x, b.y, b.z)
        navigation.avancer()
        const p = agent.position()
        if (agent.passage() === 'grimpe') {
          grimpe = true
          const dedans = murs.find((m) => m.centre[1] + m.taille[1] / 2 >= p.y + 0.3 && m.centre[1] - m.taille[1] / 2 <= p.y + 1 && distanceAuVolume(p, m) < 0.02)
          expect(dedans, JSON.stringify({ a, b, p })).toBeUndefined()
        } else if (Math.hypot(p.x - b.x, p.y - b.y, p.z - b.z) < 0.8) break
      }
      pris += +grimpe
      agent.retirer()
    }
  expect(pris).toBeGreaterThan(200)
  navigation.liberer()
})
