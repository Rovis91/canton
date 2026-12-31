// Le temple (#123) : on peut aller partout, chaque côté a ses arrivées, et chaque règle de la garde tient.
import { beforeAll, expect, test } from 'vitest'
import { DECORS } from './decors.ts'
import { distanceAuVolume } from './decor.ts'
import { creerNavigation, type Navigation, type Point } from './navigation.ts'
import { DE_QUOI_COMMENCER } from '../jeu/niveaux.ts'
import { sansDegat } from './difficulte.ts'
import { COMMANDES_NEUTRES, PAS, creerPartie, type Commandes, type Evenement, type Options, type Partie } from './partie.ts'
import { BATEAU, DRAGON, PETARDS } from './sanctuaire.ts'
import { SAUVE } from './score.ts'
import { SANCTUAIRE, TEMPLE } from './temple.ts'

const { depart, robots, atelier, caisses, materiaux } = TEMPLE
let navigation: Navigation
beforeAll(async () => void (navigation = await creerNavigation(TEMPLE)))

const milieu = ({ x, z, niveau }: { x: readonly [number, number]; z: readonly [number, number]; niveau: number }): Point => ({ x: (x[0] + x[1]) / 2, y: niveau, z: (z[0] + z[1]) / 2 })
const atteint = (nom: string, vers: Point, de: Point = { x: depart.x, y: 0, z: depart.z }) => {
  const fin = navigation.trajet(de, vers)?.at(-1)
  expect(fin && Math.hypot(fin.x - vers.x, fin.z - vers.z), nom).toBeLessThan(1.6)
  expect(Math.abs(fin!.y - vers.y), nom).toBeLessThan(1.2)
}

test('on va à pied partout où l’on a quelque chose à faire', () => {
  atteint('bateau', milieu(SANCTUAIRE.escale.carre))
  atteint('atelier', milieu(atelier!.carre))
  atteint('coeur', SANCTUAIRE.coeur)
  for (const [i, p] of robots!.boucle.entries()) atteint(`boucle ${i}`, p)
  for (const r of robots!.recoins) atteint('recoin', r.ou)
  for (const v of SANCTUAIRE.survivants) atteint(v.nom, { x: v.x, y: SANCTUAIRE.salle.niveau, z: v.z })
  for (const [nom, { sortie }] of Object.entries(SANCTUAIRE.cotes)) atteint(`sortie ${nom}`, sortie)
  for (const [nom, { volume: { centre: [x, y, z], taille } }] of Object.entries(caisses!)) atteint(nom, { x, y: y - taille[1] / 2, z })
  for (const [nom, { x, z, pieds }] of Object.entries(materiaux!)) atteint(nom, { x, y: pieds, z })
})

test('chaque côté a de quoi faire naître un assaut, relié à la salle', () => {
  for (const [nom, { zones }] of Object.entries(SANCTUAIRE.cotes)) {
    const places = navigation.places.filter((p) => zones.some((z) => p.x >= z.x[0] && p.x <= z.x[1] && p.z >= z.z[0] && p.z <= z.z[1] && Math.abs(p.y - z.niveau) < 0.6))
    expect(places.length, nom).toBeGreaterThan(12)
    for (const p of places) atteint(`${nom} ${p.x},${p.z}`, SANCTUAIRE.coeur, p)
  }
  for (const b of SANCTUAIRE.berges) expect(navigation.sol(b, { x: 0.3, y: 0.6, z: 0.3 }), `berge ${b.z}`).not.toBeNull()
})

test('aucun survivant ni aucun point de départ n’est dans un meuble', () => {
  for (const { nom, x, z } of [...SANCTUAIRE.survivants, { nom: 'départ', ...depart }])
    for (const pave of TEMPLE.paves.filter((p) => ['caisse', 'mur', 'pilier'].includes(p.type) && Math.abs(p.centre[1] - (nom === 'départ' ? 1 : 7)) < 1.6)) expect(distanceAuVolume({ x, z }, pave), nom).toBeGreaterThan(0.3)
})

test('les quatre portes barrées, on n’entre plus qu’en les passant ', () => {
  for (const nom of Object.keys(SANCTUAIRE.portes)) navigation.fermer(nom, true)
  const route = navigation.trajet({ x: 50, y: 5, z: 90 }, SANCTUAIRE.coeur)
  for (const nom of Object.keys(SANCTUAIRE.portes)) navigation.fermer(nom, false)
  expect(route).toBeNull()
})

test('neuf assauts, et le dragon au dernier', () => {
  for (const d of Object.values(DECORS.temple.difficultes)) {
    expect(d.vagues).toHaveLength(9)
    expect(d.derniere).toBe(9)
    expect(d.vagues[8]!.dragon).toBe(true)
    for (const v of d.vagues) expect(v.cotes!.length).toBeGreaterThan(0)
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
const etapes = (vus: Evenement[], type: Evenement['type']) => vus.filter((e) => e.type === type).map((e) => (e as { etape?: string }).etape)

test('une goule entre, empoigne quelqu’un et le traîne dehors ; tuée avant, elle le lâche et il revient', async () => {
  for (const tuer of [false, true]) {
    const partie = await creer({ difficulte: sansDegat(difficulte), depart: tuer ? { x: 50, z: 56, pieds: T } : { x: 50, z: 108 }, ennemis: Array.from({ length: 6 }, (_, i) => ({ type: 'goule' as const, x: 60 + i, z: 41.4, pieds: T })) })
    const s = partie.etat.sanctuaire!
    const avant = jouer(partie, 30, {}, () => s.survivants.some((v) => v.etape === 'traine'))
    expect(etapes(avant, 'survivant')).toContain('pris')
    const pris = s.survivants.find((v) => v.etape === 'traine')!
    const debut = partie.etat.pas
    if (tuer) {
      // De loin, on vise celle qui le tient, sans jamais pouvoir le blesser, lui.
      const elle = () => partie.etat.ennemis.find((e) => e.id === pris.par)
      jouer(partie, 20, () => {
        const [e, moi] = [elle(), partie.etat.joueur]
        partie.etat.arme.portees[partie.etat.arme.enMain]!.balles = 20
        return e ? { lacet: Math.atan2(-(e.x - moi.x), -(e.z - moi.z)), tangage: Math.atan2(e.pieds + 1.1 - moi.pieds - 1.6, Math.hypot(e.x - moi.x, e.z - moi.z)), tir: true, viser: true } : {}
      }, () => pris.etape !== 'traine')
      expect(pris.etape).toBe('revient')
      jouer(partie, 15, {}, () => pris.etape !== 'revient')
      expect(['abri', 'traine']).toContain(pris.etape)
    } else {
      jouer(partie, 40, {}, () => pris.etape !== 'traine')
      expect(pris.etape).toBe('perdu')
      expect((partie.etat.pas - debut) * PAS).toBeGreaterThan(5)
    }
    partie.liberer()
  }
})

test('la partie est perdue quand il ne reste personne au temple, pas avant', async () => {
  const partie = await creer()
  const s = partie.etat.sanctuaire!
  jouer(partie, 1, { ecourter: true })
  expect(partie.etat.vague).toBe(1)
  for (const v of s.survivants.slice(1)) v.etape = 'perdu'
  jouer(partie, 0.1)
  expect(partie.etat.finie).toBe(false)
  s.survivants[0]!.etape = 'perdu'
  jouer(partie, 0.1)
  expect(partie.etat).toMatchObject({ finie: true, victoire: false })
  partie.liberer()
})

test('le bateau n’en prend qu’après le troisième assaut, deux par calme ; celui qu’on désigne descend et compte au score', async () => {
  const partie = await creer({ depart: { x: 46, z: 54, pieds: T } })
  const { etat } = partie
  const s = etat.sanctuaire!
  jouer(partie, 20)
  expect(s.bateau.etape).toBe('amarre')
  expect(s.places).toBe(0)
  partie.liberer()
  const autre = await creer({ depart: { x: 46, z: 54, pieds: T }, difficulte: { ...difficulte, vagues: difficulte.vagues.map((v) => ({ ...v, goules: 0, brutes: 0, palanquins: 0, dragon: false })) } })
  const calme = autre.etat.sanctuaire!
  jouer(autre, 60, { ecourter: true }, () => autre.etat.vague === BATEAU.des && autre.etat.moment === 'intermede')
  jouer(autre, 30, {}, () => calme.places > 0)
  expect(calme.places).toBe(BATEAU.places)
  // Devant la batelière, un appui.
  const elle = calme.survivants.findIndex((v) => v.nom === 'la batelière')
  const lacet = () => Math.atan2(-(calme.survivants[elle]!.x - autre.etat.joueur.x), -(calme.survivants[elle]!.z - autre.etat.joueur.z))
  jouer(autre, 0.1, () => ({ lacet: lacet() }))
  expect(calme.devant).toEqual({ sorte: 'survivant', rang: elle })
  const score = autre.etat.score
  jouer(autre, 0.1, () => ({ lacet: lacet(), interagir: true }))
  expect(calme.survivants[elle]!.etape).toBe('part')
  jouer(autre, 25, {}, () => calme.survivants[elle]!.etape === 'sauve')
  expect(calme.survivants[elle]!.etape).toBe('sauve')
  expect(autre.etat.score - score).toBeGreaterThanOrEqual(SAUVE)
  // La seconde place se remplit seule, avec quelqu'un sans rôle.
  jouer(autre, 60, {}, () => autre.etat.moment === 'vague')
  const partis = calme.survivants.filter((v) => v.etape === 'sauve' || v.etape === 'part')
  expect(partis).toHaveLength(2)
  expect(partis.every((v) => !v.role)).toBe(true)
  autre.liberer()
}, 60_000)

test('une porte se barre en tenant la touche, arrête une goule, cède pour de bon', async () => {
  const partie = await creer({ depart: { x: 50, z: 85.6, pieds: 5 } })
  const { etat } = partie
  const sud = etat.sanctuaire!.portes.find((p) => p.nom === 'porteSud')!
  const vus = jouer(partie, 1.5, { interagir: true, lacet: Math.PI })
  expect(etapes(vus, 'porte')).toEqual(['barree'])
  expect(etat.emplacements.find((e) => e.nom === 'porteSud')!.solidite).toBeGreaterThan(0)
  jouer(partie, 3, { lacet: Math.PI, avant: 1 })
  expect(etat.joueur.z).toBeLessThan(88)
  // Relâchée puis tenue : elle se rouvre.
  expect(etapes(jouer(partie, 1.5, { interagir: true, lacet: Math.PI }), 'porte')).toEqual(['ouverte'])
  jouer(partie, 0.2)
  jouer(partie, 1.5, { interagir: true, lacet: Math.PI })
  expect(sud.etape).toBe('barree')
  etat.emplacements.find((e) => e.nom === 'porteSud')!.solidite = 0
  jouer(partie, 0.1)
  expect(sud.etape).toBe('cedee')
  expect(etat.sanctuaire!.devant).toBeNull()
  partie.liberer()
})

test('la hallebarde : prise au mur, elle fauche tous ceux de devant et les repousse, sauf la brute', async () => {
  const partie = await creer({ difficulte: sansDegat({ ...difficulte, ennemis: { ...difficulte.ennemis, goule: { ...difficulte.ennemis.goule, vie: 500 }, brute: { ...difficulte.ennemis.brute, vie: 500 } } }), depart: { x: 39.4, z: 58.4, pieds: T }, ennemis: [{ type: 'goule', x: 41.6, z: 57.8, pieds: T }, { type: 'goule', x: 41.6, z: 59.4, pieds: T }, { type: 'brute', x: 41.4, z: 56.4, pieds: T }] })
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
  const partie = await creer({ kitsPetards: 1, equipement: { ...DE_QUOI_COMMENCER, kitsPetards: 1 }, difficulte: sansDegat(difficulte), depart: { x: 72, z: 20, pieds: 5 }, ennemis: [{ type: 'goule', x: 50, z: 18, pieds: 5 }, { type: 'goule', x: 52, z: 16, pieds: 5 }] })
  const { etat } = partie
  const vus = jouer(partie, 0.1, { apercu: { lacet: 0, sorte: 'petards', ou: { x: 74, z: 22 } }, poser: true })
  expect(etapes(vus, 'petards')).toEqual(['pose'])
  expect(etat.kitsPetards).toBe(0)
  jouer(partie, PETARDS.meche + PETARDS.claque - 0.5)
  expect(etat.sanctuaire!.petards[0]!.etape).toBe('claque')
  jouer(partie, 1)
  expect(etat.sanctuaire!.petards).toHaveLength(0)
  partie.liberer()
})

test('le palanquin arrête les balles de face, tombe quand deux porteurs sont morts, et reste en travers', async () => {
  const partie = await creer({ depart: { x: 50, z: 80, pieds: 5 }, difficulte: sansDegat({ ...difficulte, vagues: [{ goules: 0, brutes: 0, cadence: 1, cotes: ['sud'], palanquins: 1 }], derniere: 9 }) })
  const { etat } = partie
  const s = etat.sanctuaire!
  jouer(partie, 1, { ecourter: true }, () => etat.vague === 1)
  jouer(partie, 60, {}, () => s.palanquins.length > 0 && s.palanquins[0]!.pieds > 4.5)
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
  partie.liberer()
}, 30_000)

test('un palanquin que personne n’arrête se pose devant la salle, jamais sur ceux qui s’y abritent', async () => {
  const partie = await creer({ graine: 3, depart: { x: 50, z: 110, pieds: 0 }, difficulte: sansDegat({ ...difficulte, vagues: [{ goules: 0, brutes: 0, cadence: 1, cotes: ['ouest'], palanquins: 1 }], derniere: 9 }) })
  const s = partie.etat.sanctuaire!
  jouer(partie, 1, { ecourter: true }, () => partie.etat.vague === 1)
  jouer(partie, 120, {}, () => s.palanquins[0]?.etape === 'tombe')
  const [p] = s.palanquins
  expect(p?.etape).toBe('tombe')
  for (const v of SANCTUAIRE.survivants) expect(Math.hypot(v.x - p!.x, v.z - p!.z), v.nom).toBeGreaterThan(2.5)
  partie.liberer()
}, 30_000)

test('le dragon de toile : sa tête ne craint rien tant qu’on le porte ; chaque porteur tombé le raccourcit ; mort, tout s’arrête et le bateau revient', async () => {
  const partie = await creer({ sortie: true, depart: { x: 50, z: 56, pieds: T }, difficulte: sansDegat({ ...difficulte, vagues: [{ goules: 2, brutes: 0, cadence: 1, cotes: ['sud'], dragon: true }], derniere: 1 }) })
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
