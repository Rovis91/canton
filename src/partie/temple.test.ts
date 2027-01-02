// Le temple (#123) : on peut aller partout, un seul côté pour les assauts, trois murs, et chaque règle de la garde tient.
import { beforeAll, expect, test } from 'vitest'
import { DECORS } from './decors.ts'
import { distanceAuVolume } from './decor.ts'
import { creerNavigation, type Navigation, type Point } from './navigation.ts'
import { DE_QUOI_COMMENCER } from '../jeu/niveaux.ts'
import { sansDegat } from './difficulte.ts'
import { COMMANDES_NEUTRES, PAS, creerPartie, type Commandes, type Evenement, type Options, type Partie } from './partie.ts'
import { BATEAU, DRAGON, MUR, PETARDS, RADIATION, REPARATION, REPIT, irradiation, placeAuRefuge } from './sanctuaire.ts'
import { SAUVE } from './score.ts'
import { OBJETS, SANCTUAIRE, TEMPLE, TERRASSE } from './temple.ts'

const { depart, robots, atelier, caisses, materiaux } = TEMPLE
let navigation: Navigation
beforeAll(async () => void (navigation = await creerNavigation(TEMPLE)))

const milieu = ({ x, z, niveau }: { x: readonly [number, number]; z: readonly [number, number]; niveau: number }): Point => ({ x: (x[0] + x[1]) / 2, y: niveau, z: (z[0] + z[1]) / 2 })
const DEPART: Point = { x: depart.x, y: 0, z: depart.z }
const atteint = (nom: string, vers: Point, de = DEPART) => {
  const fin = navigation.trajet(de, vers)?.at(-1)
  expect(fin && Math.hypot(fin.x - vers.x, fin.z - vers.z), nom).toBeLessThan(1.6)
  expect(Math.abs(fin!.y - vers.y), nom).toBeLessThan(1.2)
}
/** Le milieu de la grande salle. */
const COEUR = { x: 50, y: TERRASSE, z: 166 }
const HABITANTS = [...SANCTUAIRE.restent, ...SANCTUAIRE.groupes.flatMap((g) => g.gens)]
/** Toutes les places des trois refuges, comme sanctuaire.ts les distribue. */
const REFUGES = SANCTUAIRE.lignes.flatMap(({ refuge }) => HABITANTS.map((_, i) => placeAuRefuge(refuge, i)))
const places = () => navigation.places.filter((p) => SANCTUAIRE.front.some((z) => p.x >= z.x[0] && p.x <= z.x[1] && p.z >= z.z[0] && p.z <= z.z[1] && Math.abs(p.y - z.niveau) < 0.6))

test('on va à pied partout où l’on a quelque chose à faire', () => {
  atteint('bateau', milieu(SANCTUAIRE.escale.carre))
  atteint('atelier', milieu(atelier!.carre))
  atteint('coeur', COEUR)
  atteint('étal', milieu(SANCTUAIRE.etal))
  for (const a of SANCTUAIRE.accueil) atteint(`accueil ${a.phrase}`, a)
  for (const { nom, devant } of SANCTUAIRE.lignes) atteint(`devant ${nom}`, devant)
  for (const [i, h] of REFUGES.entries()) atteint(`refuge ${i}`, h)
  for (const h of HABITANTS) atteint(h.nom, h)
  for (const g of SANCTUAIRE.gardes) for (const [i, p] of g.postes.entries()) atteint(`${g.nom} ${i}`, p)
  for (const [i, p] of robots!.boucle.entries()) atteint(`boucle ${i}`, p)
  for (const r of robots!.recoins) atteint('recoin', r.ou)
  for (const [nom, { volume: { centre: [x, y, z], taille } }] of Object.entries(caisses!)) atteint(nom, { x, y: y - taille[1] / 2, z })
  for (const [nom, { x, z, pieds }] of Object.entries(materiaux!)) atteint(nom, { x, y: pieds, z })
})

test('les assauts naissent sur l’avenue, reliés à la salle', () => {
  expect(places().length).toBeGreaterThan(60)
  for (const p of places()) atteint(`${p.x},${p.z}`, COEUR, p)
})

test('personne ne vit dans un meuble ni dans un mur', () => {
  for (const { nom, x, y, z } of [...HABITANTS, ...SANCTUAIRE.accueil.map((a) => ({ nom: a.phrase, ...a })), ...REFUGES.map((p) => ({ nom: 'refuge', ...p })), { nom: 'départ', ...DEPART }])
    for (const pave of TEMPLE.paves.filter((p) => ['caisse', 'mur', 'pilier'].includes(p.type) && Math.abs(p.centre[1] - y - 0.9) < p.taille[1] / 2 + 0.8)) expect(distanceAuVolume({ x, z }, pave), nom).toBeGreaterThan(0.25)
})

/** Ce qui tient au mur, à une rampe ou dans un autre objet parce que c'est sa place. */
/** Les coins d'un objet long, posé droit ; les autres comptent par leur milieu. */
const coins = (nom: string, x: number, z: number) => (nom.startsWith('potager') ? [-2.5, 0, 2.5].flatMap((a) => [-1.1, 1.1].map((b) => ({ x: x + a, z: z + b }))) : [{ x, z }])
const CONTRE = /^(lampions-table|cadres|socques|planches-kit|tabouret-table|clochettes|petites?-)/
test('aucun objet ni aucune plante n’est planté dans un mur ou dans un escalier', () => {
  const pris = OBJETS.flatMap(([nom, x, z, , , niveau = 0]) =>
    CONTRE.test(nom) ? [] : TEMPLE.paves.filter((p) => !p.ajoure && ['mur', 'pilier', 'rampe', 'garde-corps'].includes(p.type) && p.centre[1] + p.taille[1] / 2 > niveau + 0.15 && p.centre[1] - p.taille[1] / 2 < niveau + 1.2 && coins(nom, x, z).some((c) => distanceAuVolume(c, p) < (p.type === 'rampe' && !nom.startsWith('potager') ? 1.2 : 0.25))).map((p) => `${nom} (${x} ; ${z}) dans ${p.type}`))
  expect(pris).toEqual([])
})

test('mur après mur : ses portes fermées, on ne le passe plus', () => {
  for (const { nom, portes } of SANCTUAIRE.lignes) {
    for (const p of portes) navigation.fermer(p, true)
    const route = navigation.trajet({ x: 50, y: 0, z: 40 }, COEUR)
    for (const p of portes) navigation.fermer(p, false)
    expect(route, nom).toBeNull()
  }
})

test('aucune barque ni aucun objet sur la route du bateau', () => {
  for (const route of [SANCTUAIRE.escale.route, SANCTUAIRE.escale.retour])
    for (const [i, [x, z]] of route.slice(0, -1).entries()) {
      const [a, b] = route[i + 1]!
      const l = Math.hypot(a - x, b - z)
      for (const [nom, ox, oz] of OBJETS) {
        const t = Math.max(0, Math.min(1, ((ox - x) * (a - x) + (oz - z) * (b - z)) / l ** 2))
        expect(Math.hypot(x + t * (a - x) - ox, z + t * (b - z) - oz), nom).toBeGreaterThan(3)
      }
    }
})

test('quinze assauts au plus, et le dragon au dernier', () => {
  for (const d of Object.values(DECORS.temple.difficultes)) {
    expect(d.vagues).toHaveLength(15)
    expect(d.derniere).toBe(15)
    expect(d.vagues[14]!.dragon).toBe(true)
  }
})

const difficulte = DECORS.temple.difficultes.B
const creer = (plus: Options = {}) => creerPartie({ decor: TEMPLE, difficulte, graine: 7, equipement: DE_QUOI_COMMENCER, ...plus })
/** Joue ces secondes, et rend tout ce qui s'est passé. */
function jouer(partie: Partie, secondes: number, commandes: Partial<Commandes> | (() => Partial<Commandes>) = {}, jusqua: () => boolean = () => false) {
  const vus: Evenement[] = []
  for (let i = 0; i < secondes / PAS && !partie.etat.finie && !jusqua(); i++) {
    partie.avancer({ ...COMMANDES_NEUTRES, ...(typeof commandes === 'function' ? commandes() : commandes) })
    vus.push(...partie.etat.evenements)
  }
  return vus
}
const T = COEUR.y
/** Sans ennemis à combattre : l'assaut commence et finit aussitôt. */
const VIDE = { ...difficulte, vagues: difficulte.vagues.map((v) => ({ goules: 0, brutes: 0, cadence: v.cadence })) }
/** Une seule goule, que les gardes n'abattent pas. */
const VIVACE = sansDegat({ ...difficulte, vagues: [{ goules: 1, brutes: 0, cadence: 1 }], derniere: 15, ennemis: { ...difficulte.ennemis, goule: { ...difficulte.ennemis.goule, vie: 5000 } } })
const gens = (partie: Partie) => partie.etat.sanctuaire!.survivants
const groupe = (nom: string) => SANCTUAIRE.groupes.findIndex((g) => g.nom === nom)
const etapes = (vus: Evenement[], type: Evenement['type']) => vus.filter((e) => e.type === type).map((e) => (e as { etape?: string }).etape)

test('les assauts viennent tout seuls, compte à rebours à l’appui ; chez eux, les habitants continuent leur vie', async () => {
  const partie = await creer({ difficulte: VIDE })
  const { etat } = partie
  const s = etat.sanctuaire!
  jouer(partie, REPIT.premier - 1)
  expect(etat.vague).toBe(0)
  jouer(partie, 1.5)
  expect(etat.vague).toBe(1)
  expect(gens(partie).filter((v) => v.groupe !== null && v.ou === 'chez lui').length).toBeGreaterThanOrEqual(21)
  expect(s.portes.every((p) => p.etape === 'close')).toBe(true)
  jouer(partie, REPIT.entre + 2, {}, () => etat.vague === 2)
  expect(etat.vague).toBe(2)
  partie.liberer()
}, 30_000)

test('le vieux sonneur mène du quai au premier mur, et attend qu’on le suive', async () => {
  const partie = await creer()
  const sonneur = gens(partie).find((v) => v.role === 'sonneur')!
  const dits = (vus: Evenement[]) => vus.flatMap((e) => (e.type === 'replique' && e.phrase !== 'repli' ? [e.phrase] : []))
  expect(dits(jouer(partie, 25))).toEqual(['arrivee'])
  expect(sonneur.z).toBeLessThan(190)
  const vus = jouer(partie, 90, () => {
    const j = partie.etat.joueur
    // Tout droit derrière lui, par le chemin des siens.
    const suivant = navigation.trajet({ x: j.x, y: j.pieds, z: j.z }, { x: sonneur.x, y: sonneur.pieds, z: sonneur.z })?.[1]
    return suivant && Math.hypot(sonneur.x - j.x, sonneur.z - j.z) > 3 ? { lacet: Math.atan2(-(suivant.x - j.x), -(suivant.z - j.z)), avant: 1, sprint: true } : {}
  })
  expect(dits(vus)).toEqual(['boutique', 'murs'])
  partie.liberer()
}, 30_000)

test('une goule qui entre empoigne quelqu’un et le traîne dehors ; tuée avant, elle le lâche et il revient', async () => {
  for (const tuer of [false, true]) {
    const partie = await creer({ difficulte: sansDegat({ ...difficulte, ennemis: { ...difficulte.ennemis, goule: { ...difficulte.ennemis.goule, vie: 5 } } }), depart: tuer ? { x: 53.6, z: 146, pieds: 3.2 } : { x: 50, z: 208 }, ennemis: Array.from({ length: 6 }, (_, i) => ({ type: 'goule' as const, x: 47 + i, z: 158, pieds: T })) })
    // Sans les gardes, et tous à l'abri.
    for (const g of partie.etat.sanctuaire!.gardes) g.etape = 'tombe'
    for (const [i, v] of gens(partie).entries()) Object.assign(v, { x: 44 + (i % 6) * 2, z: 166 + Math.floor(i / 6), pieds: T, ou: 'refuge', etape: 'la' })
    // Les trois murs sont tombés.
    jouer(partie, 0.1)
    for (const { portes } of SANCTUAIRE.lignes) {
      for (const e of partie.etat.emplacements) if (portes.includes(e.nom)) e.solidite = 1e-17
      jouer(partie, PAS)
    }
    jouer(partie, 0.1)
    for (const v of gens(partie)) Object.assign(v, { ou: 'refuge', etape: 'la', x: v.x, z: v.z })
    const avant = jouer(partie, 30, {}, () => gens(partie).some((v) => v.etape === 'traine'))
    expect(etapes(avant, 'survivant')).toContain('pris')
    const pris = gens(partie).find((v) => v.etape === 'traine')!
    const debut = partie.etat.pas
    if (tuer) {
      const elle = () => partie.etat.ennemis.find((e) => e.id === pris.par)
      jouer(partie, 20, () => {
        const [e, moi] = [elle(), partie.etat.joueur]
        partie.etat.arme.portees[partie.etat.arme.enMain]!.balles = 20
        return e ? { lacet: Math.atan2(-(e.x - moi.x), -(e.z - moi.z)), tangage: Math.atan2(e.pieds + 1.1 - moi.pieds - 1.6, Math.hypot(e.x - moi.x, e.z - moi.z)) - (partie.etat.arme.recul * Math.PI) / 180, tir: true, viser: true } : {}
      }, () => pris.etape !== 'traine')
      expect([pris.etape, pris.ou]).toEqual(['va', 'refuge']) // sa maison est perdue
    } else {
      jouer(partie, 60, {}, () => pris.etape !== 'traine')
      expect(pris.etape).toBe('perdu')
      expect((partie.etat.pas - debut) * PAS).toBeGreaterThan(2)
    }
    partie.liberer()
  }
}, 30_000)

test('la partie est perdue quand il ne reste personne à sauver, pas avant', async () => {
  const partie = await creer()
  jouer(partie, 1, { ecourter: true })
  expect(partie.etat.vague).toBe(1)
  for (const v of gens(partie).slice(1)) v.etape = 'perdu'
  jouer(partie, 0.1)
  expect(partie.etat.finie).toBe(false)
  gens(partie)[0]!.etape = 'perdu'
  jouer(partie, 0.1)
  expect(partie.etat).toMatchObject({ finie: true, victoire: false })
  partie.liberer()
})

/** Un assaut d'une goule, à mi-chemin du premier mur, et un seul habitant encore au village, qu'elle traîne. */
async function dernierTraine() {
  const partie = await creer({ difficulte: sansDegat({ ...difficulte, vagues: [{ goules: 1, brutes: 0, cadence: 1 }], derniere: 9 }), depart: { x: 50, z: 150, pieds: 3.2 } })
  const { etat } = partie
  for (const g of etat.sanctuaire!.gardes) g.etape = 'tombe'
  jouer(partie, 2, { ecourter: true }, () => etat.vague === 1)
  jouer(partie, 60, {}, () => etat.ennemis.length > 0 && etat.ennemis[0]!.z > 40)
  const lui = gens(partie).find((v) => v.groupe !== null)!
  for (const v of gens(partie)) if (v !== lui) v.etape = 'perdu'
  const { id, x, z, pieds } = etat.ennemis[0]!
  Object.assign(lui, { etape: 'traine', par: id, x, z, pieds })
  return { partie, etat, lui }
}

test('le dernier habitant, traîné, compte encore ; emporté, tout est perdu', async () => {
  const { partie, etat, lui } = await dernierTraine()
  jouer(partie, 0.2)
  expect([lui.etape, etat.finie]).toEqual(['traine', false])
  lui.etape = 'perdu'
  jouer(partie, 0.1)
  expect(etat).toMatchObject({ finie: true, victoire: false })
  partie.liberer()
}, 30_000)

const partis = (partie: Partie) => gens(partie).filter((v) => v.etape === 'sauve')

test('à chaque assaut le bateau vient seul, prend ses places et repart ; ceux qui ont perdu leur maison passent d’abord', async () => {
  const partie = await creer({ difficulte: VIDE })
  const { etat } = partie
  const s = etat.sanctuaire!
  const refugies = gens(partie).filter((v) => v.groupe === groupe('les maraîchers'))
  for (const v of refugies) Object.assign(v, { ou: 'refuge', x: 48, z: 141, pieds: 3.2 })
  jouer(partie, 40, {}, () => s.bateau.etape === 'absent')
  expect(partis(partie)).toHaveLength(0)
  const score = etat.score
  jouer(partie, 3, { ecourter: true }, () => etat.vague === 1)
  jouer(partie, 60, {}, () => partis(partie).length === BATEAU.places)
  expect(partis(partie).map((v) => v.nom)).toEqual(expect.arrayContaining(refugies.map((v) => v.nom)))
  expect(etat.score - score).toBeGreaterThanOrEqual(3 * SAUVE)
  partie.liberer()
}, 60_000)

test('un bateau de plus : deux voyages par assaut, et la nuit finit plus tôt', async () => {
  for (const achats of [0, 1]) {
    // Une seule goule, qui ne meurt pas : l'assaut dure le temps qu'il faut.
    const partie = await creer({ difficulte: VIVACE, depart: { ...milieu(SANCTUAIRE.etal), pieds: T } })
    const { etat } = partie
    const s = etat.sanctuaire!
    etat.argent = 9000
    if (achats) {
      jouer(partie, 0.1)
      jouer(partie, PAS, { acheter: etat.liste!.articles.findIndex((a) => a.nom === 'bateau') })
      expect(etat.argent).toBeLessThan(9000)
    }
    expect(s.bateaux).toBe(1 + achats)
    jouer(partie, 3, { ecourter: true }, () => etat.vague === 1)
    jouer(partie, 130)
    expect([etat.vague, partis(partie).length]).toEqual([1, BATEAU.places * (1 + achats)])
    // Il reste cinq habitants : deux bateaux les prennent d'un coup, un seul non.
    for (const v of gens(partie).filter((v) => v.groupe !== null && v.etape !== 'sauve').slice(5)) v.etape = 'sauve'
    partie.etat.sanctuaire!.gardes.forEach((g) => (g.etape = 'poste'))
    etat.vague = BATEAU.auMoins - 1 // jamais avant
    jouer(partie, 320, {}, () => etat.vague === BATEAU.auMoins)
    expect([etat.vague, s.dernier]).toEqual([BATEAU.auMoins, achats === 1])
    partie.liberer()
  }
}, 120_000)

test('une porte s’ouvre devant le joueur et se referme derrière lui ; les ennemis la trouvent close', async () => {
  const partie = await creer({ depart: { x: 50, z: 70, pieds: 0 }, difficulte: VIDE })
  const { etat } = partie
  const porte = etat.sanctuaire!.portes[0]!
  expect(porte.etape).toBe('close')
  jouer(partie, 3, { avant: 1 }, () => etat.joueur.z < 58)
  expect(etat.joueur.z).toBeLessThan(58)
  jouer(partie, 0.1)
  expect(porte.etape).toBe('close')
  expect(navigation.trajet({ x: 50, y: 0, z: 40 }, COEUR)).not.toBeNull()
  partie.liberer()
}, 30_000)

test('un mur a une seule vie pour ses deux portes ; il cède pour de bon, tous se replient, et ceux d’avant n’y retournent plus', async () => {
  const partie = await creer({ difficulte: VIDE, depart: { x: 50, z: 150, pieds: 3.2 } })
  const { etat } = partie
  const s = etat.sanctuaire!
  jouer(partie, 1)
  const [grande, petite] = SANCTUAIRE.lignes[0]!.portes.map((nom) => etat.emplacements.find((e) => e.nom === nom)!)
  const pleine = MUR.solidite[0]! * difficulte.barricade.solidite
  expect([grande!.solidite, petite!.solidite]).toEqual([pleine, pleine])
  grande!.solidite -= pleine / 4
  petite!.solidite -= pleine / 4
  jouer(partie, 0.1)
  expect(s.murs[0]).toBeCloseTo(0.5)
  expect(grande!.solidite).toBeCloseTo(petite!.solidite)
  // Le dernier coup tombe juste, à l'arrondi près.
  petite!.solidite = 1e-12
  const vus = jouer(partie, 0.1)
  expect([s.ligne, ...s.portes.slice(0, 2).map((p) => p.etape)]).toEqual([1, 'cedee', 'cedee'])
  expect(vus).toContainEqual({ type: 'replique', phrase: 'repli' })
  jouer(partie, 30)
  for (const nom of ['les maraîchers', 'les riziculteurs']) for (const v of gens(partie).filter((v) => v.groupe === groupe(nom) && v.etape !== 'sauve')) expect(v.z, v.nom).toBeGreaterThan(114)
  expect(gens(partie).filter((v) => v.groupe === groupe('les couturières')).every((v) => v.ou === 'chez lui')).toBe(true)
  for (const [i, g] of s.gardes.entries()) expect(Math.hypot(g.x - SANCTUAIRE.gardes[i]!.postes[1]!.x, g.z - SANCTUAIRE.gardes[i]!.postes[1]!.z), g.nom).toBeLessThan(1)
  partie.liberer()
}, 30_000)

test('un mur cédé laisse quelques secondes pour sortir de sa zone : les portes s’ouvrent aux siens, le sonneur ne reste pas dehors, qui y est encore est perdu', async () => {
  const partie = await creer({ difficulte: VIDE, depart: { x: 50, z: 150, pieds: 3.2 } })
  const { etat } = partie
  const s = etat.sanctuaire!
  // Le sonneur en est au premier mur quand l'assaut commence : il rentre.
  const sonneur = gens(partie).find((v) => v.role === 'sonneur')!
  Object.assign(sonneur, { x: 50, z: 70, pieds: 0, etape: 'la' })
  jouer(partie, 3, { ecourter: true }, () => etat.vague === 1)
  jouer(partie, 0.1)
  expect(sonneur.etape).toBe('va')
  const coince = gens(partie).find((v) => v.groupe === groupe('les maraîchers') && v.ou === 'chez lui')!
  const la = { x: coince.x, z: coince.z, pieds: coince.pieds }
  etat.emplacements.find((e) => e.nom === SANCTUAIRE.lignes[0]!.portes[0])!.solidite = 1e-9
  const vus = jouer(partie, MUR.repli - 0.5, () => (Object.assign(coince, la), {}))
  expect(s.ligne).toBe(1)
  expect(vus.some((e) => e.type === 'porte' && e.etape === 'ouverte' && SANCTUAIRE.lignes[1]!.portes.includes(e.nom))).toBe(true)
  expect(coince.etape).toBe('va')
  jouer(partie, 1, () => (Object.assign(coince, la), {}))
  expect(coince.etape).toBe('perdu')
  expect(gens(partie).filter((v) => v.etape === 'perdu')).toHaveLength(1)
  partie.liberer()
}, 30_000)

test('un bateau de plus ne se vend plus quand l’assaut qui vient est déjà le dernier', async () => {
  const partie = await creer({ difficulte: VIDE, depart: { ...milieu(SANCTUAIRE.etal), pieds: T } })
  const { etat } = partie
  etat.argent = 9000
  const bateau = () => etat.liste!.articles.find((a) => a.nom === 'bateau')!.etat
  jouer(partie, 0.1)
  expect(bateau()).toBe('disponible')
  for (const v of gens(partie).filter((v) => v.groupe !== null).slice(BATEAU.places)) v.etape = 'sauve'
  jouer(partie, 0.1)
  expect(bateau()).toBe('disponible')
  etat.vague = BATEAU.auMoins - 1
  jouer(partie, 0.1)
  expect(bateau()).toBe('plein')
  partie.liberer()
}, 30_000)

test('un garde tire entre les rondins sur qui frappe une porte', async () => {
  const partie = await creer({ difficulte: VIVACE, depart: { x: 50, z: 75, pieds: 0 } })
  const { etat } = partie
  const s = etat.sanctuaire!
  for (const g of s.gardes) g.etape = 'tombe'
  const { volume } = s.portes[0]!
  jouer(partie, 2, { ecourter: true }, () => etat.vague === 1)
  jouer(partie, 60, {}, () => etat.ennemis.some((e) => distanceAuVolume(e, volume) < 1))
  // Chacun à son tour, de son poste : tous ne la voient pas.
  for (const g of s.gardes) {
    g.etape = 'poste'
    expect(jouer(partie, 4).some((e) => e.type === 'tirAllie' && e.auteur === g.nom), g.nom).toBe(true)
    g.etape = 'tombe'
  }
  partie.liberer()
}, 30_000)

test('un garde tire par-dessus le mur, et tombe sous les coups', async () => {
  const partie = await creer({ depart: { x: 50, z: 150, pieds: 3.2 }, ennemis: [{ type: 'goule', x: 43, z: 44, pieds: 0 }] })
  const s = partie.etat.sanctuaire!
  for (const g of s.gardes.slice(1)) g.etape = 'tombe'
  const vus = jouer(partie, 20)
  expect(vus.some((e) => e.type === 'tirAllie' && e.auteur === s.gardes[0]!.nom)).toBe(true)
  partie.liberer()
  const autre = await creer({ depart: { x: 50, z: 150, pieds: 3.2 }, difficulte: { ...difficulte, ennemis: { ...difficulte.ennemis, brute: { ...difficulte.ennemis.brute, vie: 5000 } } }, ennemis: [{ type: 'brute', x: 45, z: 71, pieds: 0 }] })
  const garde = autre.etat.sanctuaire!.gardes[0]!
  Object.assign(garde, { x: 45.4, z: 69.6, pieds: 0 })
  jouer(autre, 30, {}, () => garde.etape === 'tombe')
  expect(garde.etape).toBe('tombe')
  autre.liberer()
}, 30_000)

test('un palanquin que personne n’arrête se pose devant le mur qui tient', async () => {
  const partie = await creer({ graine: 3, depart: { x: 50, z: 200, pieds: 0 }, difficulte: sansDegat({ ...difficulte, vagues: [{ goules: 0, brutes: 0, cadence: 1, palanquins: 1 }], derniere: 9 }) })
  const s = partie.etat.sanctuaire!
  jouer(partie, 1, { ecourter: true }, () => partie.etat.vague === 1)
  for (const g of s.gardes) g.etape = 'tombe'
  jouer(partie, 120, {}, () => s.palanquins[0]?.etape === 'tombe')
  const [p] = s.palanquins
  expect(p?.etape).toBe('tombe')
  expect(Math.hypot(p!.x - SANCTUAIRE.lignes[0]!.devant.x, p!.z - SANCTUAIRE.lignes[0]!.devant.z)).toBeLessThan(2)
  partie.liberer()
}, 30_000)

test('le palanquin arrête les balles de face, tombe quand deux porteurs sont morts, et reste en travers', async () => {
  const partie = await creer({ depart: { x: 50, z: 56, pieds: 0 }, difficulte: sansDegat({ ...difficulte, vagues: [{ goules: 0, brutes: 0, cadence: 1, palanquins: 1 }], derniere: 9 }) })
  const { etat } = partie
  const s = etat.sanctuaire!
  jouer(partie, 1, { ecourter: true }, () => etat.vague === 1)
  jouer(partie, 60, {}, () => s.palanquins.length > 0 && s.palanquins[0]!.z > 26)
  const [p] = s.palanquins as [(typeof s.palanquins)[0]]
  expect(p.etape).toBe('porte')
  const porteurs = etat.ennemis.filter((e) => e.type === 'porteur')
  expect(porteurs).toHaveLength(4)
  const vies = porteurs.map((e) => e.vie)
  const vise = () => ({ lacet: Math.atan2(-(p.x - etat.joueur.x), -(p.z - etat.joueur.z)), tangage: Math.atan2(p.pieds + 1.1 - etat.joueur.pieds - 1.6, Math.hypot(p.x - etat.joueur.x, p.z - etat.joueur.z)), viser: true })
  jouer(partie, 0.3, vise)
  const vus = jouer(partie, 1.2, () => ({ ...vise(), tir: true }))
  expect(vus.some((e) => e.type === 'tir')).toBe(true)
  expect(etat.ennemis.filter((e) => e.type === 'porteur').map((e) => e.vie)).toEqual(vies)
  jouer(partie, 40, {}, () => p.etape === 'tombe')
  expect(p.etape).toBe('tombe')
  expect(etat.ennemis.filter((e) => e.type === 'porteur' && e.vie > 0 && porteurs.some((a) => a.id === e.id))).toHaveLength(2)
  partie.liberer()
}, 30_000)

test('la hallebarde : prise au mur, elle fauche tous ceux de devant et les repousse, sauf la brute', async () => {
  const partie = await creer({ difficulte: sansDegat({ ...difficulte, ennemis: { ...difficulte.ennemis, goule: { ...difficulte.ennemis.goule, vie: 500 }, brute: { ...difficulte.ennemis.brute, vie: 500 } } }), depart: { x: 39.4, z: 169.4, pieds: T }, ennemis: [{ type: 'goule', x: 41.6, z: 168.8, pieds: T }, { type: 'goule', x: 41.6, z: 170.4, pieds: T }, { type: 'brute', x: 41.4, z: 167.4, pieds: T }] })
  const { etat } = partie
  const lacet = -Math.PI / 2
  jouer(partie, 0.1, { lacet: Math.PI / 2, interagir: true })
  expect(etat.sanctuaire!.hallebarde).toBe(true)
  const loin = () => etat.ennemis.map((e) => Math.hypot(e.x - etat.joueur.x, e.z - etat.joueur.z))
  const avant = loin()
  const vus = jouer(partie, 0.5, { lacet, frapper: true })
  expect(vus.filter((e) => e.type === 'touche' && e.cause === 'coup').length).toBeGreaterThanOrEqual(2)
  expect(vus.find((e) => e.type === 'corpsACorps')).toMatchObject({ hallebarde: true })
  const apres = loin()
  for (const [i, e] of etat.ennemis.entries()) if (e.type === 'goule') expect(apres[i]! - avant[i]!).toBeGreaterThan(1)
  partie.liberer()
})

test('les pétards : accrochés, ils claquent et attirent les goules proches, pas la brute', async () => {
  const partie = await creer({ kitsPetards: 1, equipement: { ...DE_QUOI_COMMENCER, kitsPetards: 1 }, difficulte: sansDegat(difficulte), depart: { x: 52, z: 30, pieds: 0 }, ennemis: [{ type: 'goule', x: 48, z: 18, pieds: 0 }, { type: 'goule', x: 53, z: 18, pieds: 0 }, { type: 'brute', x: 48, z: 22, pieds: 0 }] })
  const { etat } = partie
  const vus = jouer(partie, 0.1, { apercu: { lacet: 0, sorte: 'petards', ou: { x: 50, z: 27 } }, poser: true })
  expect(etapes(vus, 'petards')).toEqual(['pose'])
  expect(etat.kitsPetards).toBe(0)
  // Il s'éloigne : sans la guirlande, tous le suivraient.
  jouer(partie, 2, { avant: 1, lacet: Math.PI })
  jouer(partie, PETARDS.meche + PETARDS.claque - 2.5)
  expect(etat.sanctuaire!.petards[0]!.etape).toBe('claque')
  for (const e of etat.ennemis) {
    const [guirlande, joueur] = [Math.hypot(e.x - 50, e.z - 27), Math.hypot(e.x - etat.joueur.x, e.z - etat.joueur.z)]
    if (e.type === 'goule') expect(guirlande).toBeLessThan(2.5)
    else expect(joueur).toBeLessThan(guirlande)
  }
  jouer(partie, 1)
  expect(etat.sanctuaire!.petards).toHaveLength(0)
  partie.liberer()
})

test('un ennemi coincé repart de l’avenue, jamais de derrière les murs', async () => {
  // Au milieu du camion : il n'en sortira pas.
  const partie = await creer({ difficulte: sansDegat(difficulte), depart: { x: 52, z: 42, pieds: 0 }, ennemis: [{ type: 'brute', x: 44.6, z: 9, pieds: 0 }] })
  const { etat } = partie
  jouer(partie, 20, {}, () => etat.compteurs.replacements > 0)
  expect(etat.compteurs.replacements).toBe(1)
  expect(etat.ennemis[0]!.z).toBeLessThan(36.5)
  partie.liberer()
}, 30_000)

test('le dragon de toile : sa tête ne craint rien tant qu’on le porte ; chaque porteur tombé le raccourcit ; mort, tout s’arrête et le bateau revient', async () => {
  const partie = await creer({ sortie: true, depart: { x: 50, z: 58, pieds: 0 }, difficulte: sansDegat({ ...difficulte, vagues: [{ goules: 2, brutes: 0, cadence: 1, dragon: true }], derniere: 1 }) })
  const { etat } = partie
  const s = etat.sanctuaire!
  jouer(partie, 1, { ecourter: true }, () => etat.vague === 1)
  jouer(partie, 20, {}, () => s.dragon !== null)
  jouer(partie, 1)
  expect(s.dragon!.corps).toHaveLength(DRAGON.corps)
  const tete = () => etat.ennemis.find((e) => e.id === s.dragon!.tete)
  let garde = 0
  const vus: Evenement[] = []
  while (!etat.victoire && garde++ < 60 * 240) {
    const proche = etat.ennemis.filter((e) => e.id !== s.dragon?.tete || !s.dragon.corps.length).sort((a, b) => Math.hypot(a.x - etat.joueur.x, a.z - etat.joueur.z) - Math.hypot(b.x - etat.joueur.x, b.z - etat.joueur.z))[0]
    const vise = proche && { lacet: Math.atan2(-(proche.x - etat.joueur.x), -(proche.z - etat.joueur.z)), tangage: Math.atan2(proche.pieds + 1 - etat.joueur.pieds - 1.6, Math.hypot(proche.x - etat.joueur.x, proche.z - etat.joueur.z)) }
    etat.arme.portees[etat.arme.enMain]!.balles = 20
    partie.avancer({ ...COMMANDES_NEUTRES, ...vise, tir: !!vise, viser: true })
    vus.push(...etat.evenements)
    if (s.dragon!.corps.length && tete()) expect(tete()!.vie).toBe(difficulte.ennemis.dragon.vie)
  }
  expect(etapes(vus, 'dragon')).toEqual(expect.arrayContaining(['perd', 'seul', 'mort']))
  expect(etat.victoire).toBe(true)
  jouer(partie, 40, {}, () => s.depart !== null && etat.sortie !== null)
  expect(etat.sortie).toEqual(SANCTUAIRE.escale.carre)
  partie.liberer()
}, 60_000)

test('l’air irradié prend la vie de plus en plus vite vers le nord, et jamais au champ ; ses tas reviennent à chaque répit', async () => {
  const perdu = async (z: number) => {
    const partie = await creer({ difficulte: VIDE, depart: { x: 50, z, pieds: 0 } })
    const avant = partie.etat.vie
    jouer(partie, 2)
    const { vie } = partie.etat
    partie.liberer()
    return avant - vie
  }
  const [champ, rue, fond] = [await perdu(44), await perdu(18), await perdu(-10)]
  expect(champ).toBe(0)
  expect(rue).toBeGreaterThan(3)
  expect(fond).toBeGreaterThan(3 * rue)
  const partie = await creer({ difficulte: VIDE })
  const { etat } = partie
  const la = () => etat.materiaux.filter((t) => irradiation(SANCTUAIRE, t) > 0).length
  etat.materiaux = etat.materiaux.filter((t) => irradiation(SANCTUAIRE, t) === 0)
  jouer(partie, 2, { ecourter: true }, () => etat.vague === 1)
  jouer(partie, 2, {}, () => etat.moment === 'intermede')
  expect(la()).toBe(RADIATION.tas)
  partie.liberer()
}, 30_000)

test('un mur abîmé se répare, la touche tenue, contre du bois ; sans bois, non', async () => {
  const partie = await creer({ difficulte: VIDE, depart: { x: 50, z: 65.6, pieds: 0 } })
  const { etat } = partie
  const s = etat.sanctuaire!
  jouer(partie, 0.1)
  for (const e of etat.emplacements) if (e.nom === SANCTUAIRE.lignes[0]!.portes[0]) e.solidite /= 2
  jouer(partie, 0.1)
  etat.poches.bois = REPARATION.bois
  jouer(partie, REPARATION.duree + 0.2, { interagir: true })
  expect(s.murs[0]).toBeCloseTo(0.5 + REPARATION.part)
  expect(etat.poches.bois).toBe(0)
  jouer(partie, REPARATION.duree + 0.2, { interagir: true })
  expect(s.murs[0]).toBeCloseTo(0.5 + REPARATION.part)
  partie.liberer()
})

test('la marchande vend aussi pendant l’assaut, et le moine endurcit ceux qui l’entourent', async () => {
  const partie = await creer({ difficulte: VIVACE, depart: { ...milieu(SANCTUAIRE.etal), pieds: T } })
  jouer(partie, 2, { ecourter: true }, () => partie.etat.vague === 1)
  jouer(partie, 0.1)
  expect(partie.etat.liste?.point).toBe('ravitailleur')
  partie.liberer()
  const vie = async (moine: number) => {
    const partie = await creer({ difficulte: sansDegat(difficulte), depart: { x: 50, z: 50, pieds: 0 }, ennemis: [{ type: 'brute', x: 50, z: 44, pieds: 0 }, { type: 'moine', x: 50, z: moine, pieds: 0 }] })
    for (const g of partie.etat.sanctuaire!.gardes) g.etape = 'tombe'
    const vus = jouer(partie, 1, () => {
      const e = partie.etat.ennemis[0]
      return e ? { tir: true, viser: true, lacet: Math.atan2(-(e.x - partie.etat.joueur.x), -(e.z - partie.etat.joueur.z)) } : {}
    }, () => partie.etat.evenements.some((e) => e.type === 'touche'))
    partie.liberer()
    return (vus.find((e) => e.type === 'touche') as { degats: number }).degats
  }
  expect(await vie(40)).toBeCloseTo((await vie(20)) / 2)
}, 30_000)

test('un cortège de six palanquins : jamais plus de deux portés à la fois, et la partie continue', async () => {
  const partie = await creer({ depart: { ...milieu(SANCTUAIRE.etal), pieds: T }, difficulte: sansDegat({ ...difficulte, vagues: [{ goules: 8, brutes: 0, cadence: 0.1, palanquins: 6 }], derniere: 15 }) })
  const s = partie.etat.sanctuaire!
  jouer(partie, 2, { ecourter: true }, () => partie.etat.vague === 1)
  let portes = 0
  jouer(partie, 90, () => ((portes = Math.max(portes, s.palanquins.filter((p) => p.etape === 'porte').length)), {}))
  expect(s.palanquins.length).toBeGreaterThan(2)
  expect(portes).toBe(2)
  partie.liberer()
}, 60_000)
