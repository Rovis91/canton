// Les accès scellés et le score (#103) : on ouvre entre deux vagues, sans retour ; chacun fait sortir des ennemis de plus, multiplie les points et donne des matériaux.
import { expect, test } from 'vitest'
import { OUVERTURE } from './caisses.ts'
import { MATERIAUX } from './decor.ts'
import { DECORS } from './decors.ts'
import { ballesPourLaVague, composerVague, sansDegat } from './difficulte.ts'
import { COMMANDES_NEUTRES, creerPartie, type Commandes, type Evenement, type Options, type Partie } from './partie.ts'
import { enPas } from './pas.ts'
import { creerPhysique } from './physique.ts'
import { viserLaPose } from './pose.ts'
import { ACCES, creerAcces } from './scelles.ts'
import { POINTS } from './score.ts'
import { XIGUAN } from './xiguan.ts'

const { A, B, C } = DECORS.xiguan.difficultes
const SCELLES = Object.entries(XIGUAN.scelles!)
const DUREE = enPas(OUVERTURE.duree)
const E = { interagir: true }
const jouer = (partie: Partie, pas: number, commandes: Partial<Commandes> = {}) => {
  const vus: Evenement[] = []
  for (let n = 0; n < pas; n++) {
    partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
    vus.push(...partie.etat.evenements)
  }
  return vus
}
/** Devant une porte ou un égout, là d'où l'on l'ouvre : à un mètre, vers la salle. */
const devant = (nom: string, recul = 1) => {
  const { volume: { centre, lacet = 0 } } = XIGUAN.scelles![nom]!
  return { x: centre[0] + recul * Math.sin(lacet), z: centre[2] + recul * Math.cos(lacet) }
}
/** Une partie qu'aucun coup n'arrête, le joueur devant cet accès. */
const a = (nom: string, options: Options = {}) => creerPartie({ decor: XIGUAN, difficulte: sansDegat({ ...B, vagues: [{ goules: 20, brutes: 0, entrees: [0], cadence: 0.1 }, ...B.vagues.slice(1)] }), depart: devant(nom), ...options })

test.each(SCELLES.map(([nom]) => nom))('%s : E tenue trois secondes l’ouvre, une fois pour toutes, et donne aussitôt des matériaux', async (nom) => {
  const partie = await a(nom)
  const { etat } = partie
  jouer(partie, 5)
  expect(etat.scelleDevant).toBe(nom)
  const acces = etat.scelles.find((s) => s.nom === nom)!
  // Lâchée en route, on reprend du début ; en tirant, rien ne commence.
  expect(jouer(partie, DUREE - 1, E).filter((e) => e.type === 'acces')).toEqual([{ type: 'acces', etape: 'force', scelle: nom }])
  expect(acces.force).toBeGreaterThan(0.9)
  jouer(partie, 1)
  jouer(partie, DUREE, { ...E, tir: true })
  jouer(partie, DUREE - 1, E)
  expect([acces.ouvert, etat.poches.bois, etat.multiplicateur]).toEqual([false, 0, 1])
  expect(jouer(partie, 1, E)).toContainEqual({ type: 'acces', etape: 'ouvert', scelle: nom })
  expect(etat.scelles.filter((s) => s.ouvert).map((s) => s.nom)).toEqual([nom])
  expect(etat.poches).toEqual(Object.fromEntries(MATERIAUX.map((sorte) => [sorte, ACCES.materiaux])))
  expect(etat.multiplicateur).toBe(1 + ACCES.score)
  // Sans retour, et rien de plus à la rouvrir.
  jouer(partie, 2 * DUREE, E)
  expect([acces.ouvert, etat.poches.bois, etat.multiplicateur]).toEqual([true, ACCES.materiaux, 1 + ACCES.score])
  expect(etat.journal.acces).toEqual([{ nom, vague: 1 }])
  partie.liberer()
})

test('pendant une vague, un accès ne s’ouvre pas ; une porte non plus par derrière, un égout de tous les côtés', async () => {
  const partie = await a('egoutDuQuai')
  jouer(partie, 30, { ecourter: true })
  expect(partie.etat.moment).toBe('vague')
  jouer(partie, DUREE + 10, E)
  expect([partie.etat.scelleDevant, partie.etat.scelles.some((s) => s.ouvert)]).toEqual([null, false])
  partie.liberer()
  const dos = await a('egoutDuQuai', { depart: devant('egoutDuQuai', -1.5) })
  jouer(dos, 5)
  expect(dos.etat.scelleDevant).toBe('egoutDuQuai')
  dos.liberer()
  const { devant: aPortee } = creerAcces(XIGUAN.scelles)
  for (const [nom, { sorte }] of SCELLES) {
    expect(aPortee({ ...devant(nom, 1), pieds: 0 })?.nom, nom).toBe(nom)
    expect(aPortee({ ...devant(nom, -1), pieds: 0 })?.nom, nom).toBe(sorte === 'porte' ? undefined : nom)
  }
})

test('chaque accès ouvert ajoute un dixième d’ennemis, un au moins, tous par lui et comme ceux de la vague ; ceux d’avant ne changent pas', () => {
  for (const difficulte of [A, B, C])
    for (let numero = 1; numero <= 17; numero++) {
      const avant = composerVague(difficulte, numero)
      for (const ouverts of [[90], [90, 91, 92, 93]]) {
        const { ennemis, entrees } = composerVague(difficulte, numero, ouverts)
        expect(ennemis.filter((e) => e.entree < 90)).toEqual(avant.ennemis)
        expect(entrees).toEqual([...avant.entrees, ...ouverts])
        for (const rang of ouverts) {
          const siens = ennemis.filter((e) => e.entree === rang)
          expect(siens).toHaveLength(Math.max(1, Math.round(avant.ennemis.length * 0.1)))
          for (const { type, vie } of siens) expect(avant.ennemis.some((e) => e.type === type && e.vie === vie && type !== 'boss')).toBe(true)
        }
        // Le boss et son escorte ferment toujours la vague.
        const fin = avant.ennemis.findIndex((e) => e.type === 'boss')
        if (fin >= 0) expect(ennemis.slice(fin - avant.ennemis.length)).toEqual(avant.ennemis.slice(fin))
        expect(ballesPourLaVague(difficulte, numero, ouverts)).toBeGreaterThanOrEqual(ballesPourLaVague(difficulte, numero))
      }
    }
  expect(ballesPourLaVague(B, 1, [90, 91, 92, 93])).toBeGreaterThan(ballesPourLaVague(B, 1))
})

test('la vague suivante les fait sortir par l’accès ouvert, et par aucun de ceux qui sont fermés', async () => {
  const partie = await a('egoutDuQuai')
  jouer(partie, DUREE + 1, E)
  expect(partie.etat.scelles.filter((s) => s.ouvert)).toHaveLength(1)
  // Le joueur s'en va d'où il verrait la bouche : il n'en sort rien sous ses yeux.
  const loin = { ...partie.etat.joueur, x: XIGUAN.depart.x, z: XIGUAN.depart.z }
  Object.defineProperty(partie.etat, 'joueur', { get: () => loin, set() {} })
  const nes = new Map<number, { x: number; z: number }>()
  for (let n = 0; n < 400; n++) {
    jouer(partie, 1, { ecourter: true })
    for (const e of partie.etat.ennemis) if (!nes.has(e.id)) nes.set(e.id, { x: e.x, z: e.z })
  }
  const par = (nom: string) => [...nes.values()].filter((e) => Math.hypot(e.x - XIGUAN.scelles![nom]!.entree.x, e.z - XIGUAN.scelles![nom]!.entree.z) < 3).length
  expect(nes.size).toBe(22)
  expect(SCELLES.map(([nom]) => par(nom))).toEqual(SCELLES.map(([nom]) => (nom === 'egoutDuQuai' ? 2 : 0)))
  partie.liberer()
})

test('le score : les points de chaque ennemi tué et de chaque vague finie, multipliés par les accès ouverts à ce moment-là', async () => {
  const vagues = [{ goules: 0, brutes: 0, entrees: [0], cadence: 1 }, { goules: 0, brutes: 0, entrees: [0], cadence: 1 }, ...B.vagues.slice(2)]
  const partie = await creerPartie({ decor: XIGUAN, difficulte: { ...B, vagues }, depart: devant('egoutDuQuai') })
  const { etat } = partie
  jouer(partie, 30, { ecourter: true })
  expect([etat.vague, etat.moment, etat.score]).toEqual([1, 'intermede', POINTS.vague])
  jouer(partie, DUREE, E)
  // Ouvrir ne recompte pas les points d'avant.
  expect([etat.multiplicateur, etat.score]).toEqual([1.25, POINTS.vague])
  jouer(partie, 30, { ecourter: true })
  expect([etat.vague, etat.score]).toEqual([2, POINTS.vague + 1.25 * 2 * POINTS.vague])
  expect(etat.journal.score).toBe(etat.score)
  partie.liberer()

  // Une goule à un pas, abattue à la mailloche.
  const duel = await creerPartie({ decor: XIGUAN, difficulte: sansDegat(B), ennemis: [{ type: 'goule', x: XIGUAN.depart.x, z: XIGUAN.depart.z - 1.2, pieds: 0 }] })
  duel.etat.multiplicateur = 1.5
  for (let n = 0; n < 600 && !duel.etat.compteurs.tues; n++) {
    const [e] = duel.etat.ennemis
    const { x, z } = duel.etat.joueur
    jouer(duel, 1, { frapper: n % 2 === 0, lacet: e ? Math.atan2(x - e.x, z - e.z) : 0 })
  }
  expect([duel.etat.compteurs.tues, duel.etat.score]).toEqual([1, 1.5 * POINTS.goule])
  duel.liberer()
})

test('rien ne se pose à moins de 3 m d’un accès scellé, même fermé', async () => {
  const physique = await creerPhysique(XIGUAN.paves, XIGUAN.depart, [])
  for (const [nom, { entree: { x, z } }] of SCELLES) expect(viserLaPose(physique, XIGUAN, { x: x + 1, z, pieds: 0 }, { lacet: 0, tangage: 0 }, 1.65, { lacet: 0, sorte: 'mine', ou: { x, z } }).refus, nom).toBe('entree')
  physique.liberer()
})

test('les balles suivent les ennemis en plus, que l’accès s’ouvre avant ou après le passage au panier', async () => {
  const difficulte = { ...B, vagues: [{ goules: 0, brutes: 0, entrees: [0], cadence: 1 }, { goules: 30, brutes: 0, entrees: [0], cadence: 1 }, ...B.vagues.slice(2)] }
  const auPanier = { x: XIGUAN.depart.x, z: XIGUAN.depart.z }
  for (const ordre of [['panier', 'acces'], ['acces', 'panier']]) {
    const partie = await creerPartie({ decor: XIGUAN, difficulte, depart: devant('egoutDuQuai', 0.5) })
    const { etat } = partie
    jouer(partie, 30, { ecourter: true })
    // Il est mis à chaque endroit, le temps d'y faire ce qu'il a à y faire.
    let ou = { ...etat.joueur }
    Object.defineProperty(etat, 'joueur', { get: () => ou, set() {} })
    for (const lieu of ordre) {
      ou = { ...ou, ...(lieu === 'panier' ? auPanier : devant('egoutDuQuai', 0.5)) }
      jouer(partie, DUREE + 1, E)
    }
    expect(etat.scelles.filter((s) => s.ouvert), ordre.join()).toHaveLength(1)
    expect(etat.panier.balles).toBe(false)
    const plancher = ballesPourLaVague(difficulte, 2, [90])
    expect(plancher).toBeGreaterThan(ballesPourLaVague(difficulte, 2))
    expect(etat.arme.portees[0]!.reserve, ordre.join()).toBe(plancher)
    partie.liberer()
  }
})
