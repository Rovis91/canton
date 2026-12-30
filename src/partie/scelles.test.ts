// Les accès scellés et le score (#103) : on ouvre entre deux vagues, sans retour ; chacun ajoute des ennemis, multiplie les points et donne des matériaux.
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
const a = (nom: string, options: Options = {}) => creerPartie({ decor: XIGUAN, ouvert: true, difficulte: sansDegat({ ...B, vagues: [{ goules: 20, brutes: 0, cadence: 0.1 }, ...B.vagues.slice(1)] }), depart: devant(nom), ...options })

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

test('chaque accès ouvert ajoute un dixième d’ennemis, un au moins, comme ceux de la vague ; ceux d’avant gardent leur ordre', () => {
  for (const difficulte of [A, B, C])
    for (let numero = 1; numero <= 17; numero++) {
      const avant = composerVague(difficulte, numero).ennemis
      for (const ouverts of [1, 4]) {
        const { ennemis } = composerVague(difficulte, numero, ouverts)
        expect(ennemis).toHaveLength(avant.length + ouverts * Math.max(1, Math.round(avant.length * 0.1)))
        // Ceux d'avant s'y retrouvent, dans l'ordre ; les autres sont à leur image, jamais un boss de plus.
        let suivis = 0
        for (const e of ennemis) if (avant[suivis] && e.type === avant[suivis]!.type && e.vie === avant[suivis]!.vie) suivis++
        expect(suivis).toBe(avant.length)
        for (const { type, vie } of ennemis) expect(avant.some((e) => e.type === type && e.vie === vie)).toBe(true)
        expect(ennemis.filter((e) => e.type === 'boss')).toHaveLength(avant.filter((e) => e.type === 'boss').length)
        // Le boss et son escorte ferment toujours la vague.
        const fin = avant.findIndex((e) => e.type === 'boss')
        if (fin >= 0) expect(ennemis.slice(fin - avant.length)).toEqual(avant.slice(fin))
        expect(ballesPourLaVague(difficulte, numero, ouverts)).toBeGreaterThanOrEqual(ballesPourLaVague(difficulte, numero))
      }
    }
  expect(ballesPourLaVague(B, 1, 4)).toBeGreaterThan(ballesPourLaVague(B, 1))
})

test('l’accès ouvert, la vague suivante compte ses ennemis de plus ; ils arrivent comme les autres, loin de lui aussi', async () => {
  const partie = await a('egoutDuQuai')
  jouer(partie, DUREE + 1, E)
  expect(partie.etat.scelles.filter((s) => s.ouvert)).toHaveLength(1)
  jouer(partie, 30, { ecourter: true })
  const { centre } = XIGUAN.scelles!.egoutDuQuai!.volume
  const nes = new Set<number>()
  for (let n = 0; n < 400; n++) {
    jouer(partie, 1)
    // À plus de 20 m du joueur, resté devant la bouche : rien n'en sort.
    for (const e of partie.etat.ennemis) if (!nes.has(e.id) && nes.add(e.id)) expect(Math.hypot(e.x - centre[0], e.z - centre[2])).toBeGreaterThan(15)
  }
  expect(partie.etat.restants).toBe(22)
  expect(nes.size).toBeGreaterThan(0)
  partie.liberer()
})

test('le score : les points de chaque ennemi tué et de chaque vague finie, multipliés par les accès ouverts à ce moment-là', async () => {
  const vagues = [{ goules: 0, brutes: 0, cadence: 1 }, { goules: 0, brutes: 0, cadence: 1 }, ...B.vagues.slice(2)]
  const partie = await creerPartie({ decor: XIGUAN, ouvert: true, difficulte: { ...B, vagues }, depart: devant('egoutDuQuai') })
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

test('un accès scellé ne gêne pas la pose : plus rien n’en sort', async () => {
  const physique = await creerPhysique(XIGUAN.paves, XIGUAN.depart, [])
  for (const [nom] of SCELLES) {
    const { x, z } = devant(nom, 1.5)
    expect(viserLaPose(physique, XIGUAN, { x: x + 1, z, pieds: 0 }, { lacet: 0, tangage: 0 }, 1.65, { lacet: 0, sorte: 'mine', ou: { x, z } }).refus, nom).toBeNull()
  }
  physique.liberer()
})

test('les balles suivent les ennemis en plus, que l’accès s’ouvre avant ou après le passage au panier', async () => {
  const difficulte = { ...B, vagues: [{ goules: 0, brutes: 0, cadence: 1 }, { goules: 30, brutes: 0, cadence: 1 }, ...B.vagues.slice(2)] }
  const auPanier = { x: XIGUAN.depart.x, z: XIGUAN.depart.z }
  for (const ordre of [['panier', 'acces'], ['acces', 'panier']]) {
    const partie = await creerPartie({ decor: XIGUAN, ouvert: true, difficulte, depart: devant('egoutDuQuai', 0.5) })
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
    const plancher = ballesPourLaVague(difficulte, 2, 1)
    expect(plancher).toBeGreaterThan(ballesPourLaVague(difficulte, 2))
    expect(etat.arme.portees[0]!.reserve, ordre.join()).toBe(plancher)
    partie.liberer()
  }
})
