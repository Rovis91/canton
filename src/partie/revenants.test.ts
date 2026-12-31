// Les revenants (#102) : qui revient, quand, où, ce qui prévient, et des vagues qui finissent toujours.
import { expect, test } from 'vitest'
import { ARENE } from './arene.ts'
import { DECORS } from './decors.ts'
import { DIFFICULTES, sansDegat, type Difficulte } from './difficulte.ts'
import type { Ennemis, EtatEnnemi, TypeEnnemi } from './ennemis.ts'
import { TYPES, creerEnnemis } from './ennemis.ts'
import { RAMPER } from './membres.ts'
import { MAX_ENNEMIS, creerNavigation } from './navigation.ts'
import { COMMANDES_NEUTRES, HAUTEUR_YEUX, creerPartie, type Commandes, type Etat, type Partie } from './partie.ts'
import { creerHasard, enPas } from './pas.ts'
import { creerPhysique } from './physique.ts'
import { STAND_DE_TIR } from './decor.ts'
import { XIGUAN } from './xiguan.ts'
import { ATTENTE, CHANCE, EVEIL, LEVER, PATIENCE, creerRevenants } from './revenants.ts'
import { creerVagues } from './vagues.ts'

const mort = (type: TypeEnnemi = 'goule', ennemi = 0) => ({ ennemi, type, x: 1, z: 2, pieds: 0, perdus: [] })

test('un mort sur vingt revient, une ou deux vagues plus tard ; jamais sans tête, ni le boss, ni après la dernière vague', () => {
  const N = 40_000
  const revenants = creerRevenants(creerHasard(3), 15)
  let combien = 0
  for (let i = 0; i < N; i++) if (revenants.tomber(mort('goule', i), 4, false)) combien++
  expect(CHANCE).toBe(0.05)
  expect(combien / N).toBeCloseTo(0.05, 2)
  expect(revenants.enAttente(4)).toBe(0)
  expect(revenants.enAttente(5) + revenants.enAttente(6)).toBe(combien)
  for (const vague of [5, 6]) expect(revenants.enAttente(vague) / combien).toBeCloseTo(0.5, 1)

  const tous = creerRevenants(creerHasard(3), 15, 1)
  for (let i = 0; i < 50; i++) {
    expect(tous.tomber(mort(), 4, true)).toBe(false)
    expect(tous.tomber(mort('boss'), 4, false)).toBe(false)
    expect(tous.tomber(mort(), 15, false)).toBe(false)
    tous.tomber(mort(), 14, false)
  }
  expect(tous.enAttente(15)).toBeGreaterThan(10)
  expect(tous.enAttente(16)).toBe(0)
  expect(tous.etat()).toHaveLength(tous.enAttente(15))
})

test('il remue tout le temps dit avant de se relever ; sa place prise, il attend, puis renonce ; seul attendu, il n’attend pas son heure', () => {
  const essayer = (seuls: boolean, libre: (pas: number) => boolean) => {
    const revenants = creerRevenants(creerHasard(1), 15, 1)
    revenants.tomber(mort(), 1, false)
    const vague = revenants.enAttente(2) ? 2 : 3
    let [remue, essais, leve] = [0, 0, null as number | null]
    let n = 0
    for (; n < 3000 && revenants.enAttente(vague); n++) {
      revenants.avancer(vague, seuls, () => (essais++, libre(n)) && ((leve = n), true))
      if (revenants.etat()[0]?.eveil === 1) remue = n
      if (!essais) expect(revenants.etat()[0]!.eveil).toBeLessThanOrEqual(enPas(EVEIL))
    }
    return { remue, essais, leve, fin: n }
  }
  const libre = essayer(false, () => true)
  expect(libre.remue).toBeGreaterThanOrEqual(enPas(ATTENTE[0]) - 2)
  expect(libre.remue).toBeLessThanOrEqual(enPas(ATTENTE[1]))
  expect(libre.leve! - libre.remue).toBe(enPas(EVEIL))
  expect(essayer(true, () => true)).toMatchObject({ remue: 0, leve: enPas(EVEIL) })
  expect(essayer(true, (n) => n > 300).leve).toBe(301)
  const jamais = essayer(true, () => false)
  expect(jamais.leve).toBeNull()
  expect(jamais.fin).toBeLessThanOrEqual(enPas(EVEIL + PATIENCE) + 1)
})

test.each(['A', 'B', 'C'] as const)('les seize vagues du quartier, difficulté %s : même si tout mort revient, chacune finit, et la dernière donne la victoire sans personne en attente', (nom) => {
  const difficulte = DECORS.xiguan.difficultes[nom]
  expect(difficulte.derniere).toBe(16)
  for (const placeLibre of [true, false]) {
    const etat = { moment: 'intermede', vague: 0, compteARebours: 0, victoire: false, ennemis: [] as EtatEnnemi[], evenements: [] } as unknown as Etat
    const revenants = creerRevenants(creerHasard(5), difficulte.derniere!, 1)
    let [id, releves] = [0, 0]
    const naitre = (type: TypeEnnemi, revenu?: number) => void etat.ennemis.push({ id: id++, type, revenu } as unknown as EtatEnnemi)
    const vagues = creerVagues(etat, difficulte, { placeLibre: () => ({}), ajouter: (type: TypeEnnemi) => naitre(type) } as unknown as Ennemis, false, undefined, revenants.enAttente)
    let seuls = 0
    for (let n = 0; n < 60 * 60 * 30 && !etat.victoire; n++) {
      if (etat.moment === 'intermede') vagues.lancer(true)
      vagues.apparaitre({} as Parameters<typeof vagues.apparaitre>[0])
      // Chacun meurt aussitôt ; ce que la vague n'attend plus que d'un revenant est compté.
      for (const { id: ennemi, type, revenu } of etat.ennemis.splice(0)) revenants.tomber(mort(type, ennemi), etat.vague, revenu !== undefined)
      seuls = etat.moment === 'vague' && vagues.vide() ? seuls + 1 : 0
      expect(seuls, `vague ${etat.vague}`).toBeLessThanOrEqual(enPas(EVEIL + PATIENCE) + 2)
      if (etat.moment === 'vague') revenants.avancer(etat.vague, vagues.vide(), (g) => (placeLibre && (releves++, naitre(g.type, g.ennemi)), placeLibre))
      vagues.finir()
    }
    expect(etat).toMatchObject({ victoire: true, vague: 16 })
    expect(revenants.etat()).toEqual([])
    expect(releves > 100).toBe(placeLibre)
  }
})

test('il ne s’arrête plus de remuer, même si un autre entre en jeu', () => {
  const revenants = creerRevenants(creerHasard(1), 15, 1)
  revenants.tomber(mort(), 1, false)
  const vague = revenants.enAttente(2) ? 2 : 3
  let leve = 0
  for (let n = 1; n <= enPas(EVEIL) + 1; n++) revenants.avancer(vague, n < 10, () => (leve = n) > 0)
  expect(leve).toBe(enPas(EVEIL) + 1)
})

test('il ne se relève ni dans un autre ennemi, ni hors de ce qui se parcourt, ni quand trente sont en jeu', async () => {
  const physique = await creerPhysique(STAND_DE_TIR.paves, STAND_DE_TIR.depart)
  const navigation = await creerNavigation(STAND_DE_TIR)
  const ennemis = creerEnnemis(navigation, physique.lancerRayon, () => 0)
  const loin = { x: 0, z: 12, pieds: 0 }
  const gisant = (x: number, z: number) => ({ ennemi: 99, type: 'goule' as const, x, z, pieds: 0, perdus: [], eveil: 1 })
  ennemis.ajouter('goule', { x: 0, z: 0 }, 100)
  expect(ennemis.relever(gisant(0.3, 0), 100, loin)).toBe(false)
  expect(ennemis.relever(gisant(1000, 0), 100, loin)).toBe(false)
  expect(ennemis.relever(gisant(3, 0), 100, loin)).toBe(true)
  expect(ennemis.etat().at(-1)).toMatchObject({ revenu: 99, x: expect.closeTo(3, 0), z: expect.closeTo(0, 0) })
  while (ennemis.etat().length < MAX_ENNEMIS) ennemis.ajouter('goule', { x: 0, z: 0 }, 100)
  expect(ennemis.relever(gisant(-3, 0), 100, loin)).toBe(false)
  expect(ennemis.etat()).toHaveLength(MAX_ENNEMIS)
})

test.each(['A', 'B', 'C'] as const)('difficulté %s : qui entre en jeu, qui se relève et qui se relève sans jambe vont à l’allure du préréglage', async (nom) => {
  const { ennemis: table }: Difficulte = DIFFICULTES[nom]
  const decor = { paves: [{ type: 'sol' as const, centre: [0, -0.5, 0] as [number, number, number], taille: [20, 1, 80] as [number, number, number] }], depart: { x: 0, z: 35 } }
  const physique = await creerPhysique(decor.paves, decor.depart)
  const joueur = { x: 0, z: 35, pieds: 0, lacet: 0 }
  for (const type of ['goule', 'brute', 'sprinteuse', 'echafaudeur', 'pecheur'] as const) {
    const voulue = table[type].vitesse ?? TYPES[type].vitesse
    for (const [comment, allure] of [['entre', voulue], ['se relève', voulue], ['sans jambe', Math.max(RAMPER.auMoins, voulue * RAMPER.part)]] as const) {
      const ennemis = creerEnnemis(await creerNavigation(decor), physique.lancerRayon, () => 0, {}, table)
      const ou = { x: 0, z: -35, pieds: 0 }
      if (comment === 'entre') ennemis.ajouter(type, ou, 100)
      else expect(ennemis.relever({ ...ou, ennemi: 9, type, eveil: 0, perdus: comment === 'sans jambe' ? ['jambe_g'] : [] }, 100, joueur)).toBe(true)
      for (let n = 0; n < enPas(LEVER) + 60; n++) ennemis.avancer(joueur)
      const depart = ennemis.etat()[0]!.z
      for (let n = 0; n < 60; n++) ennemis.avancer(joueur)
      // À 3 % près : l'écart entre deux préréglages est de 7 % au moins.
      expect((ennemis.etat()[0]!.z - depart) / allure, `${type} ${comment}`).toBeCloseTo(1, 1.2)
    }
  }
})

test('tué au passage d’une fenêtre, il gît au sol dessous, et c’est de là qu’il se relèvera', async () => {
  const partie = await creerPartie({ decor: XIGUAN, depart: { x: 49.2, z: 22, pieds: 4.5 }, difficulte: { ...TROIS, ennemis: { ...TROIS.ennemis, echafaudeur: { ...TROIS.ennemis.echafaudeur, vie: 1, degats: 0 } } }, ennemis: [{ type: 'echafaudeur', x: 49.2, z: 17 }], revenants: 1 })
  Object.assign(partie.etat, { moment: 'vague', vague: 1 }) // des ennemis posés d'avance tiennent lieu de vagues
  let point: readonly number[] | undefined
  for (let n = 0; n < 1200 && !point; n++) {
    const lui = partie.etat.ennemis.find((e) => e.type === 'echafaudeur')
    if (lui?.passage === 'grimpe' && lui.pieds > 4.8 && lui.z > 19.3) tirer(partie, 0.4)
    else avancer(partie)
    point = partie.etat.evenements.flatMap((e) => (e.type === 'mort' && e.sorte === 'echafaudeur' ? [e.point] : []))[0]
  }
  expect(point?.[1]).toBeGreaterThan(4.8)
  expect(partie.etat.gisants[0]!.pieds).toBeCloseTo(4.5, 1)
  partie.liberer()
})

/** Trois vagues d'ennemis fragiles, sans dégât, la dernière gagne ; tout mort qui le peut revient. */
const TROIS: Difficulte = { ...sansDegat(DIFFICULTES.B), derniere: 3, ennemis: { ...sansDegat(DIFFICULTES.B).ennemis, goule: { ...DIFFICULTES.B.ennemis.goule, degats: 0, vie: 1 } }, vagues: [1, 2, 3].map(() => ({ ...DIFFICULTES.B.vagues[0]!, goules: 3 })) }
const avancer = (partie: Partie, commandes: Partial<Commandes> = {}) => partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
/** Un pas où le joueur, immobile, tire sur le plus proche, à cette hauteur. */
function tirer(partie: Partie, haut = 0.35) {
  const { joueur, ennemis, arme } = partie.etat
  const loin = (e: { x: number; z: number }) => Math.hypot(e.x - joueur.x, e.z - joueur.z)
  const e = ennemis.toSorted((a, b) => loin(a) - loin(b))[0]
  if (!e) return avancer(partie)
  avancer(partie, { lacet: Math.atan2(joueur.x - e.x, joueur.z - e.z), tangage: Math.atan2(e.pieds + haut - joueur.pieds - HAUTEUR_YEUX, loin(e)) - (arme.recul * Math.PI) / 180, tir: loin(e) < 10 && partie.etat.pas % 12 === 0 })
}

test('dans la partie : il se relève là où il est tombé, après avoir remué, sans bouger ni frapper le temps de se lever, une seule fois ; chaque vague finit et la partie se gagne', async () => {
  const partie = await creerPartie({ decor: ARENE, difficulte: TROIS, revenants: 1 })
  const tombes = new Map<number, { x: number; z: number; vague: number; remue: number }>()
  const leves = new Map<number, { ennemi: number; n: number; x: number; z: number }>()
  let [n, revenus] = [0, 0]
  for (; n < 60 * 400 && !partie.etat.victoire; n++) {
    if (partie.etat.moment === 'intermede') avancer(partie, { ecourter: true })
    else tirer(partie)
    const { evenements, gisants, ennemis, vague, moment } = partie.etat
    for (const e of evenements) {
      if (e.type !== 'mort') continue
      const etaitRevenu = leves.has(e.ennemi)
      if (etaitRevenu) expect(e.revient).toBeUndefined()
      if (e.zone === 'tete') expect(e.revient).toBeUndefined()
      expect(gisants.some((g) => g.ennemi === e.ennemi)).toBe(!!e.revient)
      if (e.revient) tombes.set(e.ennemi, { x: e.point[0], z: e.point[2], vague, remue: 0 })
    }
    for (const g of gisants) {
      if (g.eveil) tombes.get(g.ennemi)!.remue++
      if (moment === 'intermede') expect(g.eveil).toBe(0)
    }
    for (const e of ennemis) {
      if (e.revenu === undefined) continue
      if (!leves.has(e.id)) {
        const la = tombes.get(e.revenu)!
        revenus++
        leves.set(e.id, { ennemi: e.revenu, n, x: e.x, z: e.z })
        expect(la.remue).toBeGreaterThanOrEqual(enPas(EVEIL))
        expect([1, 2]).toContain(vague - la.vague)
        expect(Math.hypot(e.x - la.x, e.z - la.z)).toBeLessThan(0.6)
        expect(gisants.some((g) => g.ennemi === e.revenu)).toBe(false)
      }
      const { n: debout, x, z } = leves.get(e.id)!
      if (n - debout < enPas(LEVER) - 2) expect([Math.hypot(e.x - x, e.z - z) < 0.1, e.signal]).toEqual([true, false])
    }
    // Celui qu'on attend encore se compte parmi ceux qui restent.
    if (moment === 'vague' && gisants.some((g) => g.eveil)) expect(partie.etat.restants).toBeGreaterThan(ennemis.length)
  }
  expect(partie.etat).toMatchObject({ victoire: true, vague: 3, gisants: [] })
  expect(revenus).toBeGreaterThan(2)
  expect(partie.etat.compteurs.tues).toBe(TROIS.vagues.length * 3 + revenus)
  partie.liberer()
})

test('au village, où le compagnon tient une place, il attend sous un plafond plus bas', async () => {
  const navigation = await creerNavigation(DECORS.village.decor)
  const ennemis = creerEnnemis(navigation, () => null, () => 0)
  const g = { ennemi: 1, type: 'goule' as const, perdus: [], x: 24, z: 22, pieds: 0, eveil: 1 }
  const loin = { x: 80, z: 98, pieds: 0 }
  ennemis.ajouter('goule', { x: 40, z: 20 }, 10)
  expect(ennemis.relever(g, 10, loin, 1)).toBe(false)
  expect(ennemis.relever(g, 10, loin, 2)).toBe(true)
  navigation.liberer()
})

test('le joueur debout sur le corps : personne ne se relève, et la vague finit quand même', async () => {
  const partie = await creerPartie({ decor: ARENE, difficulte: { ...TROIS, vagues: TROIS.vagues.map((v) => ({ ...v, goules: 1 })) }, revenants: 1 })
  let [renonce, fini] = [false, 0]
  for (let n = 0; n < 60 * 300 && partie.etat.vague < 3; n++) {
    const { moment, gisants: [g], joueur, ennemis } = partie.etat
    const loin = g ? Math.hypot(g.x - joueur.x, g.z - joueur.z) : 0
    if (moment === 'intermede' && (!g || loin < 0.25)) avancer(partie, { ecourter: true })
    else if (g && !ennemis.length && loin >= 0.25) avancer(partie, { avant: 1, lacet: Math.atan2(joueur.x - g.x, joueur.z - g.z) })
    else tirer(partie)
    if (g && !partie.etat.gisants.some((la) => la.ennemi === g.ennemi) && !partie.etat.ennemis.some((e) => e.revenu !== undefined)) renonce = true
    if (partie.etat.vague === 2 && partie.etat.moment === 'intermede') fini++
  }
  expect([renonce, fini > 0]).toEqual([true, true])
  partie.liberer()
})

test('qui meurt d’une balle à la tête ne revient jamais', async () => {
  const partie = await creerPartie({ decor: ARENE, difficulte: TROIS, revenants: 1 })
  const zones: Record<string, boolean[]> = {}
  for (let n = 0; n < 60 * 300 && !partie.etat.victoire; n++) {
    if (partie.etat.moment === 'intermede') avancer(partie, { ecourter: true })
    else tirer(partie, 1.62)
    for (const e of partie.etat.evenements) if (e.type === 'mort' && partie.etat.vague < 2) (zones[e.zone!] ??= []).push(!!e.revient)
  }
  expect(zones.tete?.length).toBeGreaterThan(0)
  expect(zones.tete).not.toContain(true)
  partie.liberer()
})

test('soufflé par une explosion, il ne revient jamais ; tué d’une balle au même endroit, si', async () => {
  const reviennent = async (souffle: boolean) => {
    const partie = await creerPartie({ decor: ARENE, difficulte: TROIS, revenants: 1 })
    const vus: unknown[] = []
    for (let n = 0; n < 60 * 120 && !vus.length; n++) {
      const { joueur, ennemis: [e] } = partie.etat
      if (partie.etat.moment === 'intermede') avancer(partie, { ecourter: true })
      else if (!souffle) tirer(partie)
      else {
        partie.etat.reserveDeGrenades = 3
        avancer(partie, { lacet: e ? Math.atan2(joueur.x - e.x, joueur.z - e.z) : 0, tangage: -0.4, lancer: !!e && Math.hypot(e.x - joueur.x, e.z - joueur.z) < 9 && n % 30 === 0 })
      }
      for (const e of partie.etat.evenements) if (e.type === 'mort') vus.push([e.cause, !!e.revient])
    }
    partie.liberer()
    return vus[0]
  }
  expect(await reviennent(false)).toEqual(['balle', true])
  expect(await reviennent(true)).toEqual(['explosion', false])
})

test('les revenants ont leur propre tirage : ils ne prennent rien à celui des munitions et de la dispersion', async () => {
  // Avec le tirage de la partie, toujours au plus haut, personne ne reviendrait.
  const partie = await creerPartie({ decor: ARENE, difficulte: TROIS, revenants: 0.9, hasard: () => 0.99 })
  for (let n = 0; n < 60 * 120 && partie.etat.vague < 2 && !partie.etat.gisants.length; n++) partie.etat.moment === 'intermede' ? avancer(partie, { ecourter: true }) : tirer(partie)
  expect(partie.etat.gisants.length).toBeGreaterThan(0)
  partie.liberer()
})

test('un estropié revient estropié', async () => {
  const partie = await creerPartie({ decor: ARENE, difficulte: { ...TROIS, ennemis: { ...TROIS.ennemis, goule: { ...TROIS.ennemis.goule, vie: 30 } }, vagues: TROIS.vagues.map((v) => ({ ...v, goules: 1 })) }, revenants: 1 })
  let [vu, revenu]: [readonly string[] | undefined, boolean] = [undefined, false]
  for (let n = 0; n < 60 * 300 && !revenu && !partie.etat.victoire; n++) {
    if (partie.etat.moment === 'intermede') avancer(partie, { ecourter: true })
    else tirer(partie, 0.3)
    const lui = partie.etat.ennemis.find((e) => e.revenu !== undefined)
    if (lui) [vu, revenu] = [lui.perdus, true]
  }
  expect(vu?.some((m) => m.startsWith('jambe'))).toBe(true)
  partie.liberer()
})
