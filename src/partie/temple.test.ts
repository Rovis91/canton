// Le temple (#123) : on peut aller partout, un seul côté pour les assauts, trois murs, et chaque règle de la garde tient.
import { beforeAll, expect, test } from 'vitest'
import { DECORS } from './decors.ts'
import { distanceAuVolume } from './decor.ts'
import { creerNavigation, type Navigation, type Point } from './navigation.ts'
import { DE_QUOI_COMMENCER } from '../jeu/niveaux.ts'
import { sansDegat } from './difficulte.ts'
import { COMMANDES_NEUTRES, PAS, creerPartie, type Commandes, type Evenement, type Options, type Partie } from './partie.ts'
import { DRAGON, PETARDS } from './sanctuaire.ts'
import { SAUVE } from './score.ts'
import { OBJETS, SANCTUAIRE, TEMPLE } from './temple.ts'

const { depart, robots, atelier, caisses, materiaux, cloche } = TEMPLE
let navigation: Navigation
beforeAll(async () => void (navigation = await creerNavigation(TEMPLE)))

const milieu = ({ x, z, niveau }: { x: readonly [number, number]; z: readonly [number, number]; niveau: number }): Point => ({ x: (x[0] + x[1]) / 2, y: niveau, z: (z[0] + z[1]) / 2 })
const DEPART: Point = { x: depart.x, y: 0, z: depart.z }
const atteint = (nom: string, vers: Point, de = DEPART) => {
  const fin = navigation.trajet(de, vers)?.at(-1)
  expect(fin && Math.hypot(fin.x - vers.x, fin.z - vers.z), nom).toBeLessThan(1.6)
  expect(Math.abs(fin!.y - vers.y), nom).toBeLessThan(1.2)
}
const HABITANTS = [...SANCTUAIRE.restent, ...SANCTUAIRE.groupes.flatMap((g) => g.gens)]
const places = () => navigation.places.filter((p) => SANCTUAIRE.front.some((z) => p.x >= z.x[0] && p.x <= z.x[1] && p.z >= z.z[0] && p.z <= z.z[1] && Math.abs(p.y - z.niveau) < 0.6))

test('on va à pied partout où l’on a quelque chose à faire', () => {
  atteint('bateau', milieu(SANCTUAIRE.escale.carre))
  atteint('atelier', milieu(atelier!.carre))
  atteint('cloche', { x: cloche!.centre[0], y: 3.2, z: cloche!.centre[2] + 1.6 })
  atteint('coeur', SANCTUAIRE.coeur)
  atteint('sortie', SANCTUAIRE.sortie)
  for (const etal of SANCTUAIRE.etals) atteint('étal', milieu(etal))
  for (const a of SANCTUAIRE.accueil) atteint(`accueil ${a.phrase}`, a)
  for (const { nom, devant } of SANCTUAIRE.lignes) atteint(`devant ${nom}`, devant)
  for (const { nom, quai } of SANCTUAIRE.groupes) atteint(`quai ${nom}`, { ...quai, y: 0 })
  for (const h of HABITANTS) atteint(h.nom, h)
  for (const g of SANCTUAIRE.gardes) for (const [i, p] of g.postes.entries()) atteint(`${g.nom} ${i}`, p)
  for (const [i, p] of robots!.boucle.entries()) atteint(`boucle ${i}`, p)
  for (const r of robots!.recoins) atteint('recoin', r.ou)
  for (const [nom, { volume: { centre: [x, y, z], taille } }] of Object.entries(caisses!)) atteint(nom, { x, y: y - taille[1] / 2, z })
  for (const [nom, { x, z, pieds }] of Object.entries(materiaux!)) atteint(nom, { x, y: pieds, z })
})

test('les assauts naissent au faubourg, reliés à la salle', () => {
  expect(places().length).toBeGreaterThan(60)
  for (const p of places()) atteint(`${p.x},${p.z}`, SANCTUAIRE.coeur, p)
})

test('personne ne vit dans un meuble ni dans un mur', () => {
  for (const { nom, x, y, z } of [...HABITANTS, ...SANCTUAIRE.accueil.map((a) => ({ nom: a.phrase, ...a })), ...SANCTUAIRE.groupes.map((g) => ({ nom: g.nom, ...g.quai, y: 0 })), { nom: 'départ', ...DEPART }])
    for (const pave of TEMPLE.paves.filter((p) => ['caisse', 'mur', 'pilier'].includes(p.type) && Math.abs(p.centre[1] - y - 0.9) < p.taille[1] / 2 + 0.8)) expect(distanceAuVolume({ x, z }, pave), nom).toBeGreaterThan(0.25)
})

test('mur après mur : ses portes barrées, on ne le passe plus', () => {
  for (const { nom, portes } of SANCTUAIRE.lignes) {
    for (const p of portes) navigation.fermer(p, true)
    const route = navigation.trajet({ x: 50, y: 0, z: 40 }, SANCTUAIRE.coeur)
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

test('neuf assauts, et le dragon au dernier', () => {
  for (const d of Object.values(DECORS.temple.difficultes)) {
    expect(d.vagues).toHaveLength(9)
    expect(d.derniere).toBe(9)
    expect(d.vagues[8]!.dragon).toBe(true)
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
const T = SANCTUAIRE.salle.niveau
/** Sans ennemis à combattre : l'assaut commence et finit aussitôt. */
const VIDE = { ...difficulte, vagues: difficulte.vagues.map((v) => ({ goules: 0, brutes: 0, cadence: v.cadence })) }
/** Une seule goule, que les gardes n'abattent pas. */
const VIVACE = sansDegat({ ...difficulte, vagues: [{ goules: 1, brutes: 0, cadence: 1 }], derniere: 9, ennemis: { ...difficulte.ennemis, goule: { ...difficulte.ennemis.goule, vie: 5000 } } })
const gens = (partie: Partie) => partie.etat.sanctuaire!.survivants
const groupe = (nom: string) => SANCTUAIRE.groupes.findIndex((g) => g.nom === nom)
const etapes = (vus: Evenement[], type: Evenement['type']) => vus.filter((e) => e.type === type).map((e) => (e as { etape?: string }).etape)

test('rien ne commence avant la cloche ; frappée, chacun court à la salle et les portes se ferment', async () => {
  const [x, , z] = cloche!.centre
  const partie = await creer({ depart: { x, z: z - 1.6, pieds: 3.2 }, difficulte: { ...difficulte, ennemis: { ...difficulte.ennemis, goule: { ...difficulte.ennemis.goule, vie: 5000 } } } })
  const { etat } = partie
  jouer(partie, 90)
  expect(etat.vague).toBe(0)
  expect(etat.ennemis).toHaveLength(0)
  expect(etat.sanctuaire!.portes.every((p) => p.etape === 'ouverte')).toBe(true)
  jouer(partie, 0.5, { lacet: Math.PI, frapper: true })
  expect(etat.vague).toBe(1)
  jouer(partie, 1)
  // Le premier mur se ferme ; derrière, on peut encore se replier.
  expect(etat.sanctuaire!.portes.map((p) => p.etape)).toEqual(['barree', 'barree', 'ouverte', 'ouverte', 'ouverte'])
  jouer(partie, 35)
  for (const v of gens(partie).filter((v) => v.role !== 'marchande')) expect([v.ou, v.etape], v.nom).toEqual(['salle', 'la'])
  partie.liberer()
}, 30_000)

test('le vieux sonneur mène du quai au premier mur, et attend qu’on le suive', async () => {
  const partie = await creer()
  const sonneur = gens(partie).find((v) => v.role === 'sonneur')!
  const dits = (vus: Evenement[]) => vus.flatMap((e) => (e.type === 'replique' ? [e.phrase] : []))
  expect(dits(jouer(partie, 25))).toEqual(['arrivee'])
  expect(sonneur.z).toBeLessThan(190)
  const vus = jouer(partie, 90, () => {
    const j = partie.etat.joueur
    // Tout droit derrière lui, par le chemin des siens.
    const suivant = navigation.trajet({ x: j.x, y: j.pieds, z: j.z }, { x: sonneur.x, y: sonneur.pieds, z: sonneur.z })?.[1]
    return suivant && Math.hypot(sonneur.x - j.x, sonneur.z - j.z) > 3 ? { lacet: Math.atan2(-(suivant.x - j.x), -(suivant.z - j.z)), avant: 1, sprint: true } : {}
  })
  expect(dits(vus)).toEqual(['village', 'cloche', 'jardins', 'murs'])
  partie.liberer()
}, 30_000)

test('une goule qui entre empoigne quelqu’un et le traîne dehors ; tuée avant, elle le lâche et il revient', async () => {
  for (const tuer of [false, true]) {
    const partie = await creer({ difficulte: sansDegat({ ...difficulte, ennemis: { ...difficulte.ennemis, goule: { ...difficulte.ennemis.goule, vie: 5 } } }), depart: tuer ? { x: 53.6, z: 146, pieds: 3.2 } : { x: 50, z: 208 }, ennemis: Array.from({ length: 6 }, (_, i) => ({ type: 'goule' as const, x: 47 + i, z: 158, pieds: T })) })
    // Sans les gardes, et tous à l'abri.
    for (const g of partie.etat.sanctuaire!.gardes) g.etape = 'tombe'
    for (const [i, v] of gens(partie).entries()) Object.assign(v, { x: 44 + (i % 6) * 2, z: 166 + Math.floor(i / 6), pieds: T, ou: 'salle', etape: 'la' })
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
      expect([pris.etape, pris.ou]).toEqual(['va', 'chez lui']) // aucun assaut : il rentre
    } else {
      jouer(partie, 60, {}, () => pris.etape !== 'traine')
      expect(pris.etape).toBe('perdu')
      expect((partie.etat.pas - debut) * PAS).toBeGreaterThan(8)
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

test('lâché pendant l’assaut, il court à la salle ; lâché par la dernière goule, au quai, où le bateau vient le prendre', async () => {
  const { partie, etat, lui } = await dernierTraine()
  const elle = lui.par
  lui.par = -1
  jouer(partie, 0.1)
  expect([etat.moment, lui.etape, lui.ou]).toEqual(['vague', 'va', 'salle'])
  // Elle a sauté ailleurs, replacée : il ne la suit pas.
  Object.assign(lui, { etape: 'traine', par: elle, x: 50, z: 80, pieds: 0 })
  jouer(partie, 0.1)
  expect([lui.etape, lui.ou, lui.z > 79]).toEqual(['va', 'salle', true])
  const { x, z, pieds } = etat.ennemis[0]!
  Object.assign(lui, { etape: 'traine', par: elle, x, z, pieds })
  for (const g of etat.sanctuaire!.gardes) g.etape = 'poste'
  jouer(partie, 90, {}, () => lui.etape !== 'traine')
  jouer(partie, 0.1)
  expect([etat.moment, etat.sanctuaire!.choix, lui.etape, lui.ou]).toEqual(['intermede', true, 'va', 'quai'])
  partie.liberer()
}, 60_000)

test('le bateau : un groupe par assaut, celui qu’on désigne ; les autres retournent chez eux', async () => {
  const eux = SANCTUAIRE.groupes[groupe('les maraîchers')]!
  const partie = await creer({ depart: { x: eux.quai.x + 1.6, z: eux.quai.z + 1.6, pieds: 0 }, difficulte: VIDE })
  const { etat } = partie
  const s = etat.sanctuaire!
  jouer(partie, 40, {}, () => s.bateau.etape === 'absent')
  expect(s.bateau.etape).toBe('absent')
  jouer(partie, 3, { ecourter: true }, () => etat.vague === 1 && etat.moment === 'intermede')
  jouer(partie, 60, {}, () => s.bateau.etape === 'amarre' && s.survivants.filter((v) => v.groupe !== null).every((v) => v.ou === 'quai' && v.etape === 'la'))
  expect(s.bateau.etape).toBe('amarre')
  expect(s.choix).toBe(true)
  jouer(partie, 0.1)
  expect(s.devant).toEqual({ sorte: 'groupe', rang: groupe('les maraîchers') })
  const score = etat.score
  jouer(partie, 0.1, { interagir: true })
  expect(s.choix).toBe(false)
  jouer(partie, 60, {}, () => s.bateau.etape === 'absent')
  expect(s.survivants.filter((v) => v.etape === 'sauve').map((v) => v.nom)).toEqual(eux.gens.map((g) => g.nom))
  expect(etat.score - score).toBe(3 * SAUVE)
  jouer(partie, 40)
  expect(s.survivants.filter((v) => v.etape === 'la' && v.ou === 'chez lui')).toHaveLength(HABITANTS.length - 3)
  partie.liberer()
}, 60_000)

test('le groupe désigné avant que le bateau soit là l’attend au bord du quai', async () => {
  const eux = SANCTUAIRE.groupes[groupe('les rameurs')]!
  const partie = await creer({ depart: { x: eux.quai.x + 1.6, z: eux.quai.z, pieds: 0 }, difficulte: VIDE })
  const { etat } = partie
  const s = etat.sanctuaire!
  jouer(partie, 40, {}, () => s.bateau.etape === 'absent')
  jouer(partie, 3, { ecourter: true }, () => etat.vague === 1 && etat.moment === 'intermede')
  jouer(partie, 40, {}, () => s.devant?.sorte === 'groupe')
  expect(s.bateau.etape).toBe('arrive')
  jouer(partie, 0.1, { interagir: true })
  expect(s.choix).toBe(false)
  jouer(partie, 40, {}, () => s.bateau.etape === 'amarre')
  expect(s.survivants.filter((v) => v.etape === 'sauve')).toHaveLength(0)
  // Ils attendaient au bord : on les voit monter avant qu'il reparte.
  jouer(partie, 2)
  expect(s.bateau.etape).toBe('amarre')
  jouer(partie, 40, {}, () => s.bateau.etape === 'part')
  expect(s.survivants.filter((v) => v.etape === 'sauve')).toHaveLength(3)
  partie.liberer()
}, 60_000)

test('barrées à l’assaut, les portes se rouvrent au calme ; cédée, elle ne se referme plus', async () => {
  const partie = await creer({ depart: { x: 50, z: 66, pieds: 0 }, difficulte: sansDegat({ ...difficulte, vagues: [{ goules: 1, brutes: 0, cadence: 1 }], derniere: 9 }) })
  const { etat } = partie
  const { portes } = etat.sanctuaire!
  jouer(partie, 2, { ecourter: true }, () => etat.vague === 1)
  jouer(partie, 1)
  expect(portes.map((p) => p.etape)).toEqual(['barree', 'barree', 'ouverte', 'ouverte', 'ouverte'])
  jouer(partie, 90, {}, () => etat.moment === 'intermede')
  jouer(partie, 0.1)
  expect(portes.map((p) => p.etape)).toEqual(['ouverte', 'ouverte', 'ouverte', 'ouverte', 'ouverte'])
  portes[0]!.etape = 'cedee'
  expect(etapes(jouer(partie, 2, { interagir: true }), 'porte')).toEqual([])
  expect(portes[0]!.etape).toBe('cedee')
  partie.liberer()
}, 60_000)

test('la cloche frappée sans qu’on ait choisi : partent ceux qui n’apportent rien', async () => {
  const partie = await creer({ difficulte: VIDE })
  const { etat } = partie
  jouer(partie, 3, { ecourter: true }, () => etat.vague === 1 && etat.moment === 'intermede')
  jouer(partie, 45)
  jouer(partie, 3, { ecourter: true }, () => etat.vague === 2)
  jouer(partie, 40)
  expect(gens(partie).filter((v) => v.etape === 'sauve').map((v) => v.groupe)).toEqual([0, 0, 0])
  partie.liberer()
}, 60_000)

test('une porte se barre et se débarre en plein assaut ; cédée, c’est pour de bon, et son mur avec', async () => {
  const partie = await creer({ difficulte: sansDegat(DECORS.temple.difficultes.B), depart: { x: 50, z: 66, pieds: 0 } })
  const { etat } = partie
  const s = etat.sanctuaire!
  const porte = s.portes.find((p) => p.nom === 'porteDuFaubourg')!
  jouer(partie, 2, { ecourter: true }, () => etat.vague === 1)
  jouer(partie, 1)
  expect(porte.etape).toBe('barree')
  jouer(partie, 2, { avant: 1 })
  expect(etat.joueur.z).toBeGreaterThan(64)
  expect(etapes(jouer(partie, 1.2, { interagir: true }), 'porte')).toEqual(['ouverte'])
  jouer(partie, 0.2)
  expect(etapes(jouer(partie, 1.2, { interagir: true }), 'porte')).toEqual(['barree'])
  etat.emplacements.find((e) => e.nom === 'porteDuFaubourg')!.solidite = 0
  const vus = jouer(partie, 0.1)
  expect(porte.etape).toBe('cedee')
  expect(s.ligne).toBe(1)
  expect(vus).toContainEqual({ type: 'replique', phrase: 'repli' })
  expect(s.portes.filter((p) => p.ligne === 1).every((p) => p.etape === 'ouverte')).toBe(true)
  jouer(partie, 25)
  expect(s.portes.filter((p) => p.ligne === 1 && p.etape === 'ouverte')).toHaveLength(0)
  for (const [i, g] of s.gardes.entries()) if (g.etape !== 'tombe') expect(Math.hypot(g.x - SANCTUAIRE.gardes[i]!.postes[1]!.x, g.z - SANCTUAIRE.gardes[i]!.postes[1]!.z), g.nom).toBeLessThan(1)
  partie.liberer()
}, 30_000)

test('une porte ne se referme pas sur le joueur ; son mur perdu entre-temps, elle reste ouverte, et E débarre celle qui ne l’est pas', async () => {
  const { centre: [x, y, z], taille } = SANCTUAIRE.portes[SANCTUAIRE.lignes[0]!.portes[1]!]!
  const partie = await creer({ difficulte: VIVACE, depart: { x, z, pieds: y - taille[1] / 2 } })
  const { etat } = partie
  const s = etat.sanctuaire!
  const poterne = s.portes[1]!
  jouer(partie, 2, { ecourter: true }, () => etat.vague === 1)
  jouer(partie, 1)
  expect(s.portes.map((p) => p.etape).slice(0, 2)).toEqual(['barree', 'ouverte'])
  etat.emplacements.find((e) => e.nom === s.portes[0]!.nom)!.solidite = 0
  jouer(partie, 1)
  jouer(partie, 2, { lacet: Math.PI, avant: 1 }, () => distanceAuVolume(etat.joueur, poterne.volume) > 0.6)
  jouer(partie, 0.5)
  expect(distanceAuVolume(etat.joueur, poterne.volume)).toBeGreaterThan(0.5)
  expect([s.ligne, poterne.etape]).toEqual([1, 'ouverte'])
  // Barrée à la main avant que son mur tombe : on peut encore l'ouvrir.
  s.ligne = 0
  jouer(partie, 0.2)
  expect(etapes(jouer(partie, 1.2, { interagir: true }), 'porte')).toEqual(['barree'])
  s.ligne = 2
  jouer(partie, 0.2)
  expect(etapes(jouer(partie, 1.2, { interagir: true }), 'porte')).toEqual(['ouverte'])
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

test('chaque calme rapporte ce que l’on tient encore : les jardins perdus ne soignent plus, l’atelier fournit toujours', async () => {
  for (const ligne of [0, 1, 2]) {
    const partie = await creer({ difficulte: VIDE })
    const { etat } = partie
    const s = etat.sanctuaire!
    s.ligne = ligne
    etat.vie = 10
    Object.assign(s.gardes[0]!, { etape: 'tombe', vie: 0 })
    s.portes.find((p) => p.nom === 'porteDeLaSalle')!.solidite = 50
    const vus = jouer(partie, 3, { ecourter: true }, () => etat.vague === 1 && etat.moment === 'intermede')
    const quoi = vus.flatMap((e) => (e.type === 'apport' ? [e.quoi] : []))
    expect(quoi, `mur ${ligne}`).toEqual(ligne === 0 ? ['soin', 'munitions', 'portes', 'gardes', 'argent'] : ligne === 1 ? ['munitions', 'portes', 'gardes', 'argent'] : ['argent'])
    expect(etat.vie > 50).toBe(ligne === 0)
    expect(s.gardes[0]!.etape === 'tombe').toBe(ligne === 2)
    expect(s.portes.find((p) => p.nom === 'porteDeLaSalle')!.solidite > 100).toBe(ligne < 2)
    partie.liberer()
  }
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
  const partie = await creer({ kitsPetards: 1, equipement: { ...DE_QUOI_COMMENCER, kitsPetards: 1 }, difficulte: sansDegat(difficulte), depart: { x: 52, z: 30, pieds: 0 }, ennemis: [{ type: 'goule', x: 45, z: 18, pieds: 0 }, { type: 'goule', x: 56, z: 18, pieds: 0 }, { type: 'brute', x: 45, z: 22, pieds: 0 }] })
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

test('un ennemi coincé repart du faubourg, jamais de derrière les murs', async () => {
  // Au milieu du camion : il n'en sortira pas.
  const partie = await creer({ difficulte: sansDegat(difficulte), depart: { x: 52, z: 42, pieds: 0 }, ennemis: [{ type: 'brute', x: 51, z: 16, pieds: 0 }] })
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
