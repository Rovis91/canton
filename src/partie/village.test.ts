// Le village flottant (#121) : on peut aller partout, sortir de chaque bassin, et chaque règle de l'eau tient.
import { beforeAll, expect, test } from 'vitest'
import { DECORS } from './decors.ts'
import { distanceAuVolume } from './decor.ts'
import { AQUATIQUE, NAGE, RATION, creerArrivees } from './lagune.ts'
import { creerNavigation, type Navigation, type Point } from './navigation.ts'
import { COMMANDES_NEUTRES, creerPartie, emporter, type Etat, type Partie } from './partie.ts'
import { enPas } from './pas.ts'
import { BARQUES, OBJETS, VILLAGE } from './village.ts'

const difficulte = DECORS.village.difficultes.B
const { lagune, depart, pointsDAchat, caisses, atelier, robots } = VILLAGE
let navigation: Navigation
beforeAll(async () => void (navigation = await creerNavigation(VILLAGE)))

const atteint = (nom: string, vers: Point) => {
  const chemin = navigation.trajet({ x: depart.x, y: 0, z: depart.z }, vers)
  const fin = chemin?.at(-1)
  expect(fin && Math.hypot(fin.x - vers.x, fin.z - vers.z), nom).toBeLessThan(1.6)
}
const milieu = ({ x, z, niveau }: { x: [number, number]; z: [number, number]; niveau: number }): Point => ({ x: (x[0] + x[1]) / 2, y: niveau, z: (z[0] + z[1]) / 2 })

test('on va à pied partout où l’on a quelque chose à faire', () => {
  for (const e of lagune!.escales) atteint(`escale ${e.nom}`, milieu(e.carre))
  for (const [nom, c] of Object.entries(pointsDAchat ?? {})) if (c) atteint(nom, milieu(c))
  if (atelier) atteint('atelier', milieu(atelier.carre))
  for (const [i, p] of robots!.boucle.entries()) atteint(`boucle ${i}`, p)
  for (const [i, r] of robots!.recoins.entries()) atteint(`recoin ${i}`, r.ou)
  for (const p of lagune!.pontons) atteint(`ponton ${p.nom}`, milieu(p))
  atteint('compagnon', { x: lagune!.compagnon.x, y: 0, z: lagune!.compagnon.z })
  for (const [nom, { volume: { centre: [x, y, z], taille } }] of Object.entries(caisses ?? {})) atteint(`caisse ${nom}`, { x, y: y - taille[1] / 2, z })
  for (const [x, z] of lagune!.compagnon.assiegeants) expect(navigation.sol({ x: x!, y: 0, z: z! }, { x: 1, y: 0.5, z: 1 }), `assiégeant ${x},${z}`).not.toBeNull()
})

test('rien n’est posé de travers : les coques dans l’eau, les objets sur leur sol et hors des murs', () => {
  type Boite = { nom: string; x: number; z: number; l: number; p: number; cap: number }
  const coins = ({ x, z, l, p, cap }: Boite) => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([u, w]) => [x + (u! * l * Math.cos(cap) + w! * p * Math.sin(cap)) / 2, z + (w! * p * Math.cos(cap) - u! * l * Math.sin(cap)) / 2])
  /** Deux rectangles tournés se recoupent : aucun de leurs quatre axes ne les sépare. */
  const mordent = (a: Boite, b: Boite) => [a.cap, a.cap + Math.PI / 2, b.cap, b.cap + Math.PI / 2].every((cap) => {
    const [m, n] = [a, b].map((q) => coins(q).map(([x, z]) => x! * Math.cos(cap) - z! * Math.sin(cap)))
    return Math.max(...m!) > Math.min(...n!) + 0.02 && Math.max(...n!) > Math.min(...m!) + 0.02
  })
  const plat = (nom: string, { centre: [x, , z], taille: [l, , p] }: { centre: readonly number[]; taille: readonly number[] }): Boite => ({ nom, x: x!, z: z!, l: l!, p: p!, cap: 0 })
  const coques = BARQUES.map(([x, z, cap], i): Boite => ({ nom: `pirogue ${i} (${x}, ${z})`, x, z, l: 3.9, p: 0.9, cap: (cap * Math.PI) / 180 }))
  const fixes = [
    ...VILLAGE.paves.filter((p) => p.type === 'sol' || (p.type === 'mur' && p.centre[1] - p.taille[1] / 2 < 0)).map((p) => plat('un sol', p)),
    ...lagune!.vigies.map((v): Boite => ({ nom: v.nom, x: v.x, z: v.z, l: 6, p: 3.4, cap: 0 })),
    ...lagune!.escales.map((e): Boite => ({ nom: `le bateau à ${e.nom}`, x: e.bateau.x, z: e.bateau.z, l: 9.4, p: 3.4, cap: 0 })),
  ]
  const fautes = coques.flatMap((a, i) => [...fixes, ...coques.slice(i + 1)].filter((b) => mordent(a, b)).map((b) => `${a.nom} mord ${b.nom}`))
  const [dalles, murs] = [VILLAGE.paves.filter((p) => ['sol', 'dalle', 'travee'].includes(p.type) || p.type === 'rampe'), VILLAGE.paves.filter((p) => p.type === 'mur' || p.type === 'pilier')]
  for (const [nom, x, z, , emprise, niveau = 0] of OBJETS) {
    if (!emprise) continue
    const boite = { centre: [x, niveau + emprise[2] / 2, z], taille: emprise }
    const lui: Boite = { nom, x, z, l: emprise[0] - 0.04, p: emprise[1] - 0.04, cap: 0 }
    // Chaque coin porte sur un sol à son niveau.
    for (const [u, w] of coins(lui)) if (!dalles.some(({ centre, taille }) => Math.abs(centre[1] + taille[1] / 2 - niveau) < 0.06 && Math.abs(u! - centre[0]) <= taille[0] / 2 && Math.abs(w! - centre[2]) <= taille[2] / 2)) fautes.push(`${nom} (${x}, ${z}) dépasse de son sol en ${u!.toFixed(1)}, ${w!.toFixed(1)}`)
    for (const m of murs) if (Math.abs(m.centre[1] - boite.centre[1]!) < (m.taille[1] + emprise[2]) / 2 - 0.05 && mordent(lui, plat('mur', m))) fautes.push(`${nom} (${x}, ${z}) dans un mur`)
    for (const [autre, a, b, , e, n = 0] of OBJETS) if (e && Math.abs(n - niveau) < 1 && (a !== x || b !== z) && a >= x && mordent(lui, { nom: autre, x: a, z: b, l: e[0], p: e[1], cap: 0 })) fautes.push(`${nom} (${x}, ${z}) dans ${autre}`)
  }
  expect(fautes).toEqual([])
})

test('les escales du bateau : sa route finit au quai, et sa coque ne mord pas les planches', () => {
  for (const { nom, bateau, route, retour, carre } of lagune!.escales) {
    expect(retour[0], nom).toEqual(route.at(-1))
    expect(retour.at(-1), nom).toEqual(route[0])
    const [x, z] = route.at(-1)!
    expect(Math.hypot(x - bateau.x, z - bateau.z), nom).toBeLessThan(2)
    expect(Math.hypot(bateau.x - (carre.x[0] + carre.x[1]) / 2, bateau.z - (carre.z[0] + carre.z[1]) / 2), nom).toBeLessThan(7)
    const coque = { centre: [bateau.x, 0, bateau.z] as [number, number, number], taille: [9.4, 2, 3.4] as [number, number, number], lacet: bateau.cap - Math.PI / 2 }
    expect(distanceAuVolume({ x: (carre.x[0] + carre.x[1]) / 2, z: (carre.z[0] + carre.z[1]) / 2 }, coque), nom).toBeGreaterThan(0.5)
  }
})

const seul = (plus: object = {}) => creerPartie({ decor: VILLAGE, difficulte, graine: 7, ...plus })
/** Joue ces commandes jusqu'à ce que la condition soit vraie ; faux si elle ne l'est jamais. */
function jouer(partie: Partie, commandes: (e: Etat) => object, jusqua: (e: Etat) => boolean, secondes: number) {
  for (let i = 0; i < enPas(secondes); i++) {
    partie.avancer({ ...COMMANDES_NEUTRES, ...commandes(partie.etat) })
    if (jusqua(partie.etat)) return true
  }
  return false
}

const assaillir = (partie: Partie) => expect(jouer(partie, () => ({ ecourter: true }), (e) => e.moment === 'vague', 5)).toBe(true)

/** Le milieu de chaque côté de chaque ponton qui donne sur l'eau, l'arche trop haute et le mur du château de la jonque à part, à la nage : d'où l'on regarde les planches. */
const AU_BORD = lagune!.pontons.flatMap(({ nom, x, z }) => {
  const [cx, cz] = [(x[0] + x[1]) / 2, (z[0] + z[1]) / 2]
  return [[x[1] + 1.1, cz, -1, 0], [x[0] - 1.1, cz, 1, 0], [cx, z[1] + 1.1, 0, -1], [cx, z[0] - 1.1, 0, 1]].map(([a, b, dx, dz]) => ({ nom, x: a!, z: b!, dx: dx!, dz: dz! }))
}).filter(({ nom, x, z }) => nom !== 'arche' && x < 154 && x > 5 && !lagune!.pontons.some((p) => x > p.x[0] - 0.6 && x < p.x[1] + 0.6 && z > p.z[0] - 0.6 && z < p.z[1] + 0.6))

test('de l’eau, on se hisse sur n’importe quel bord en nageant vers lui, et on en paie le prix', async () => {
  expect(AU_BORD.length).toBeGreaterThan(20)
  const rates: string[] = []
  for (const { nom, x, z, dx, dz } of AU_BORD) {
    const partie = await seul({ depart: { x, z, pieds: -1.8 }, ennemis: [] })
    // Un pilier, un mur ou un toit au milieu du côté : un nageur va un peu plus loin.
    const sorti = jouer(partie, (e) => ({ lacet: Math.atan2(-dx, -dz), avant: 1, droite: e.pas > 90 ? (e.pas % 420 < 210 ? 1 : -1) : 0 }), (e) => e.joueur.pieds > -0.05 && e.joueur.auSol && e.lagune!.hisse === null, 11)
    if (!sorti) rates.push(`${nom} ${x},${z} : ${JSON.stringify(partie.etat.joueur)}`)
    else expect(partie.etat.vie, nom).toBeLessThanOrEqual(100 - NAGE.chute)
    partie.liberer()
  }
  expect(rates).toEqual([])
}, 180_000)

test('dans l’eau, on ne tire pas, et le froid tue vite', async () => {
  const partie = await seul({ depart: { x: 30, z: 112, pieds: -1.8 }, ennemis: [] })
  expect(jouer(partie, () => ({}), (e) => e.lagune!.dansLEau, 3)).toBe(true)
  const { balles } = partie.etat.arme.portees[0]!
  jouer(partie, () => ({ tir: true }), () => false, 5)
  expect(partie.etat.vie).toBeLessThan(65)
  expect(partie.etat.vie).toBeGreaterThan(30)
  expect(partie.etat.arme.portees[0]!.balles).toBe(balles)
  partie.liberer()
})

test('les ennemis grimpent de partout, dans le dos surtout, ou viennent de la ville ; l’assaut ne finit qu’au dernier', async () => {
  const nuee = { ...difficulte, vagues: [{ goules: 40, brutes: 0, cadence: 0.4 }], derniere: 3 }
  const partie = await seul({ difficulte: nuee, armure: 1e6 })
  assaillir(partie)
  const vus = new Map<number, { x: number; z: number; bas: boolean; dos: boolean }>()
  let saute = 0
  const avant = new Map<number, { x: number; z: number; pieds: number }>()
  jouer(partie, () => ({}), (e) => {
    e.vie = 100
    for (const a of e.ennemis) {
      const la = avant.get(a.id)
      if (la) saute = Math.max(saute, Math.hypot(a.x - la.x, a.z - la.z, a.pieds - la.pieds))
      avant.set(a.id, { x: a.x, z: a.z, pieds: a.pieds })
      if (!vus.has(a.id)) vus.set(a.id, { x: a.x, z: a.z, bas: a.pieds < -1, dos: a.x < e.joueur.x })
    }
    return vus.size >= 30
  }, 60)
  const grimpes = [...vus.values()].filter((v) => v.bas)
  expect(grimpes.length).toBeGreaterThan(8)
  expect(new Set(grimpes.map((v) => `${Math.round(v.x / 3)},${Math.round(v.z / 3)}`)).size).toBeGreaterThan(5)
  expect([...vus.values()].filter((v) => !v.bas && v.x < -10).length).toBeGreaterThan(3)
  // On les voit monter : aucun n'apparaît d'un coup sur les planches.
  expect(saute).toBeLessThan(0.5)
  expect(partie.etat.moment).toBe('vague')
  partie.liberer()
}, 60_000)

test('cinq tourelles au village, pas une de plus ; l’argent du quartier ne suit pas', async () => {
  const modele = await seul({ seconde: 'assaut', ennemis: [] })
  const sac = { ...emporter(modele.etat), argent: 9000, kitsTourelle: 8 }
  modele.liberer()
  const partie = await creerPartie({ decor: { ...VILLAGE, depart: { x: 30, z: 21 } }, difficulte, graine: 7, equipement: sac, ennemis: [] })
  expect(partie.etat.argent).toBe(RATION.argent)
  // D'est en ouest depuis le premier ponton : chacun n'en porte que quelques-unes.
  const refus = new Set<string | null>()
  for (let n = 0; n < 200 && !refus.has('tourelles'); n++) {
    const ou = { x: 46 - 2.1 * Math.floor(n / 5), z: 17.5 + 2 * (n % 5) }
    partie.avancer({ ...COMMANDES_NEUTRES, apercu: { sorte: 'tourelle', lacet: 0, ou }, poser: true })
    refus.add(partie.etat.apercu?.refus ?? null)
  }
  expect(partie.etat.emplacements.filter((p) => p.sorte === 'tourelle' && p.solidite > 0), [...refus].join()).toHaveLength(5)
  expect(refus).toContain('tourelles')
  partie.liberer()
})

test('le bateau vient au premier calme, vend, et repart à l’assaut ; l’escale change', async () => {
  const partie = await seul({ argent: 5000 })
  expect(jouer(partie, () => ({}), (e) => e.lagune!.bateau.etape === 'amarre', 40)).toBe(true)
  const premiere = partie.etat.lagune!.bateau.escale
  assaillir(partie)
  expect(partie.etat.lagune!.bateau.etape).toBe('part')
  // Jamais à reculons, et jamais dans les planches ni dans une barque.
  let avant = { ...partie.etat.lagune!.bateau }
  const touches = new Set<string>()
  const suivre = (e: Etat) => {
    e.vie = 100
    const { x, z, cap } = e.lagune!.bateau
    expect((x - avant.x) * Math.sin(avant.cap) + (z - avant.z) * Math.cos(avant.cap)).toBeGreaterThan(-0.01)
    avant = { ...e.lagune!.bateau }
    const coque = { x: [x - 0.1, x + 0.1], z: [z - 0.1, z + 0.1] }
    for (const [a, b] of [[4.2, 0], [2, 1.3], [2, -1.3], [-2, 1.3], [-2, -1.3], [-4.2, 0]] as const) {
      const [px, pz] = [x + a * Math.sin(cap) + b * Math.cos(cap), z + a * Math.cos(cap) - b * Math.sin(cap)]
      for (const p of lagune!.pontons) if (p.niveau < 3 && px > p.x[0] && px < p.x[1] && pz > p.z[0] && pz < p.z[1]) touches.add(`${p.nom} ${Math.round(coque.x[0]!)},${Math.round(coque.z[0]!)}`)
      for (const [bx, bz] of BARQUES) if (Math.hypot(px - bx, pz - bz) < 1) touches.add(`barque ${bx},${bz}`)
    }
  }
  expect(jouer(partie, () => ({}), (e) => (suivre(e), e.lagune!.bateau.etape === 'absent'), 40)).toBe(true)
  expect([...touches]).toEqual([])
  expect(premiere).toBe(lagune!.escales[0]!.nom)
  partie.liberer()
})

test('les goules aquatiques sortent de l’eau près du joueur, après leurs bulles', async () => {
  const eau = { ...difficulte, vagues: [{ goules: 6, brutes: 0, aquatiques: 6, cadence: 0.5 }] }
  const partie = await seul({ difficulte: eau })
  assaillir(partie)
  let bulles = 0
  const sortie = jouer(partie, () => ({}), (e) => {
    if (e.evenements.some((v) => v.type === 'bulles')) bulles ||= e.pas
    return e.evenements.some((v) => v.type === 'surgit' && e.ennemis.some((a) => a.id === v.ennemi && a.type === 'aquatique'))
  }, 40)
  expect(sortie).toBe(true)
  expect(bulles).toBeGreaterThan(0)
  expect(partie.etat.pas - bulles).toBeGreaterThanOrEqual(enPas(AQUATIQUE.bulles) - 2)
  partie.liberer()
})

test('au fond d’une ruelle, loin de tout bord, les goules aquatiques sortent quand même : l’assaut peut finir', async () => {
  const eau = { ...difficulte, vagues: [{ goules: 6, brutes: 0, aquatiques: 6, cadence: 0.2 }], derniere: 3 }
  const partie = await seul({ difficulte: eau, armure: 1e6, depart: { x: -18, z: 9 } })
  assaillir(partie)
  const sorties = new Set<number>()
  expect(jouer(partie, () => ({}), (e) => {
    for (const a of e.ennemis) if (a.type === 'aquatique') sorties.add(a.id)
    return sorties.size >= 6
  }, 60)).toBe(true)
  partie.liberer()
})

test('trente à la fois au plus, même si plusieurs sortent de l’eau au même pas', async () => {
  const eau = { ...difficulte, vagues: [{ goules: 90, brutes: 0, aquatiques: 90, cadence: 0.02 }], derniere: 3 }
  const foules: number[] = []
  for (const graine of [1, 2, 3]) {
    const partie = await seul({ difficulte: eau, graine, armure: 1e7, depart: { x: 72.5, z: 60 } })
    assaillir(partie)
    let foule = 0
    // Il tire en tournant, une seconde sur deux : des places se libèrent sans cesse. Un ennemi de trop lève une erreur, et la partie s'arrêtait.
    jouer(partie, (e) => ({ tir: e.pas % 120 < 60, lacet: e.pas / 40 }), (e) => {
      for (const p of e.arme.portees) p.balles = 30
      return (foule = Math.max(foule, e.ennemis.length)) < 0
    }, 40)
    foules.push(foule)
    expect(foule).toBeLessThanOrEqual(partie.etat.plafond)
    partie.liberer()
  }
  // Le plafond a bien été touché de près.
  expect(Math.max(...foules)).toBeGreaterThan(27)
}, 60_000)

test('le compagnon délivré suit le joueur, tombe, se relève', async () => {
  const { x, z } = lagune!.compagnon
  const partie = await seul({ depart: { x: x + 2, z: z + 1 } })
  partie.avancer(COMMANDES_NEUTRES)
  expect(partie.etat.ennemis.length).toBeGreaterThan(2)
  expect(partie.etat.lagune!.compagnon.etape).toBe('encercle')
  partie.liberer()
  const calme = await seul({ depart: { x: x + 2, z: z + 1 }, ennemis: [] })
  expect(jouer(calme, () => ({}), (e) => e.lagune!.compagnon.etape === 'suit', 2)).toBe(true)
  calme.liberer()
})

test('le compagnon reprend des forces au calme, jamais pendant l’assaut ; il ne tire pas à intervalle fixe', async () => {
  const { x, z } = lagune!.compagnon
  const partie = await seul({ depart: { x: x + 2, z: z + 1 }, ennemis: [] })
  jouer(partie, () => ({}), (e) => e.lagune!.compagnon.etape === 'suit', 2)
  const ami = partie.etat.lagune!.compagnon
  const apres = (secondes: number) => (jouer(partie, () => ({}), (e) => ((e.vie = 100), false), secondes), ami.vie)
  ami.vie = 0.2
  expect(apres(5)).toBeCloseTo(0.4, 1)
  // Sans ennemi, l'assaut finirait aussitôt.
  ami.vie = 0.2
  for (let n = 0; n < enPas(1); n++) partie.avancer(Object.assign(partie.etat, { moment: 'vague' }) && COMMANDES_NEUTRES)
  expect(ami.vie).toBe(0.2)
  partie.liberer()

  const cible = await seul({ depart: { x: x + 2, z: z + 1 }, difficulte: { ...difficulte, ennemis: { ...difficulte.ennemis, goule: { ...difficulte.ennemis.goule, vie: 1e6 } } } })
  const tirs: number[] = []
  jouer(cible, () => ({}), (e) => ((e.vie = 100), e.evenements.some((v) => v.type === 'tirAllie') && tirs.push(e.pas), tirs.length > 6), 40)
  expect(new Set(tirs.slice(1).map((pas, i) => pas - tirs[i]!)).size).toBeGreaterThan(3)
  cible.liberer()
})

test('sur le quai, le béton porte tout, et ils viennent de près, des rues et de la rivière à la fois ; dehors, le ponton a sa limite', async () => {
  const quai = lagune!.pontons.find((p) => p.nom === 'quai')!
  expect(lagune!.pontons.filter((p) => p.charge === Infinity)).toEqual([quai])
  const partie = await seul({ depart: { x: 0, z: 66 }, armure: 1e6, kits: 10, difficulte: { ...difficulte, vagues: [{ goules: 60, brutes: 0, cadence: 0.4 }], derniere: 3 } })
  partie.avancer(COMMANDES_NEUTRES)
  // Bien plus que n'en porte aucun ponton.
  const refus = new Set<unknown>()
  const { joueur } = partie.etat
  expect(Math.max(...lagune!.pontons.filter((p) => p !== quai).map((p) => p.charge))).toBeLessThan(10)
  for (const ecart of [-3, -2.5, -2, -1.5, -1, 1, 1.5, 2, 2.5, 3]) {
    partie.avancer({ ...COMMANDES_NEUTRES, poser: true, apercu: { lacet: 0, sorte: 'barricade', ou: { x: joueur.x - 0.5, z: joueur.z + ecart } } })
    refus.add(partie.etat.apercu?.refus)
  }
  expect([partie.etat.kits, refus.has('poids')]).toEqual([0, false])
  assaillir(partie)
  const venus = new Map<number, { loin: number; rue: boolean }>()
  jouer(partie, () => ({}), (e) => {
    e.vie = 100
    for (const a of e.ennemis) if (!venus.has(a.id)) venus.set(a.id, { loin: Math.hypot(a.x - e.joueur.x, a.z - e.joueur.z), rue: a.pieds > -0.5 })
    return venus.size >= 30
  }, 60)
  const [rues, eau] = [[...venus.values()].filter((v) => v.rue), [...venus.values()].filter((v) => !v.rue)]
  expect([rues.length > 7, eau.length > 7]).toEqual([true, true])
  expect(Math.min(...rues.map((v) => v.loin))).toBeLessThan(20)
  partie.liberer()
}, 60_000)

test('à plusieurs, celui du quai en attire davantage, et les autres pas un de plus', () => {
  const [ponton, quai] = [{ rang: 0, presse: 1 }, { rang: 1, presse: 0.6 }]
  const arrivees = creerArrivees((j: typeof quai) => j.presse)
  const choisis = Array.from({ length: 80 }, () => arrivees.suivant([ponton, quai]).rang)
  expect(choisis.filter((r) => r === quai.rang)).toHaveLength(50)
  // En quatre-vingts écarts ordinaires de moins : celui du ponton en voit autant que si personne n'était au quai.
  expect(80 * arrivees.presse([ponton, quai])).toBeCloseTo(60)
  expect([arrivees.presse([ponton]), arrivees.presse([quai])]).toEqual([1, 0.6])
})

test('un achat au bateau rapproche l’assaut, et aucun ne le repousse', async () => {
  const { carre } = lagune!.escales[0]!
  const partie = await seul({ argent: 50000, depart: { x: (carre.x[0] + carre.x[1]) / 2, z: (carre.z[0] + carre.z[1]) / 2 } })
  expect(jouer(partie, () => ({}), (e) => ((e.vie = 100), (e.argent = 50000), e.lagune!.bateau.etape === 'amarre'), 40)).toBe(true)
  partie.avancer({ ...COMMANDES_NEUTRES, interagir: true })
  const rang = partie.etat.liste!.articles.findIndex((a) => a.nom === 'kit')
  const prevu = partie.etat.pas + partie.etat.compteARebours
  const acheter = () => (partie.avancer({ ...COMMANDES_NEUTRES, acheter: rang }), partie.etat.evenements.some((e) => e.type === 'achat'))
  expect(acheter()).toBe(true)
  expect(partie.etat.compteARebours).toBeLessThanOrEqual(enPas(10))
  // On rachète sans arrêt : l'assaut part quand même à l'heure de l'accalmie.
  expect(jouer(partie, () => ({ acheter: rang }), (e) => ((e.argent = 50000), (e.vie = 100), e.moment === 'vague'), 60)).toBe(true)
  expect(partie.etat.pas).toBeLessThanOrEqual(prevu + 2)
  partie.liberer()
})

test('on emporte ce qu’on porte d’un niveau à l’autre', async () => {
  const partie = await seul({ seconde: 'assaut', argent: 321, ennemis: [] })
  partie.etat.arme.portees[0]!.reserve = 100
  partie.avancer(COMMANDES_NEUTRES)
  const sac = emporter(partie.etat)
  partie.liberer()
  const suite = await seul({ equipement: sac, ennemis: [] })
  expect(emporter(suite.etat)).toEqual(sac)
  expect(suite.etat.arme.portees.map((p) => p.nom)).toContain('assaut')
  suite.liberer()
})

test('le crabe : ses ficelles, ses travées, puis son ventre ; lui mort, on part en bateau', async () => {
  const facile = { ...difficulte, vagues: [{ goules: 1, brutes: 0, cadence: 1, crabe: true }], derniere: 1, crabe: { ficelle: 1, ventre: 1 } }
  const partie = await seul({ difficulte: facile, depart: { x: 38.5, z: 88 }, sortie: true, armure: 1e6 })
  const etat = partie.etat
  assaillir(partie)
  const { duCrabe, CRABE } = await import('./lagune.ts')
  const viser = (e: Etat) => {
    e.vie = 100
    const c = e.lagune!.crabe
    if (!c || c.etape !== 'dehors') return {}
    const rang = c.ficelles.findIndex((f) => f > 0)
    const [x, y, z] = duCrabe(c, rang < 0 ? CRABE.ventre : CRABE.ficelles[rang]!)
    const [dx, dy, dz] = [x - e.joueur.x, y - e.joueur.pieds - 1.6, z - e.joueur.z]
    return { lacet: Math.atan2(-dx, -dz), tangage: Math.atan2(dy, Math.hypot(dx, dz)) - (e.arme.recul * Math.PI) / 180, viser: true, tir: e.pas % 20 === 0, recharger: e.arme.portees[0]!.balles === 0 }
  }
  const gagnee = jouer(partie, viser, (e) => e.victoire, 240)
  expect(gagnee, JSON.stringify(etat.lagune!.crabe)).toBe(true)
  expect(etat.lagune!.brisees.length).toBeGreaterThan(0)
  expect(etat.finie).toBe(false)
  expect(jouer(partie, () => ({}), (e) => e.sortie !== null, 60)).toBe(true)
  partie.liberer()
}, 60_000)

test('à sec face au crabe, on reçoit des balles quand il sort ; bien fourni, rien', async () => {
  const facile = { ...difficulte, vagues: [{ goules: 1, brutes: 0, cadence: 1, crabe: true }], derniere: 1 }
  const modele = await seul({ seconde: 'assaut', ennemis: [] })
  const sac = emporter(modele.etat)
  modele.liberer()
  for (const reserve of [0, 500]) {
    const partie = await seul({ difficulte: facile, equipement: { ...sac, portees: sac.portees.map((p) => ({ ...p, balles: 0, reserve })) }, armure: 1e6 })
    assaillir(partie)
    let lancees = false
    const sorti = jouer(partie, () => ({}), (e) => {
      e.vie = 100
      lancees ||= e.evenements.some((v) => v.type === 'livraison' && v.lancees === true)
      return e.evenements.some((v) => v.type === 'crabe' && v.etape === 'sort')
    }, 120)
    expect([reserve, sorti, lancees]).toEqual([reserve, true, reserve === 0])
    partie.liberer()
  }
}, 60_000)
