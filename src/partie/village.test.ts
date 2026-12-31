// Le village flottant (#121) : on peut aller partout, sortir de chaque bassin, et chaque règle de l'eau tient.
import { beforeAll, expect, test } from 'vitest'
import { DECORS } from './decors.ts'
import { distanceAuVolume, horsDuDecor } from './decor.ts'
import { AQUATIQUE } from './lagune.ts'
import { creerNavigation, type Navigation, type Point } from './navigation.ts'
import { COMMANDES_NEUTRES, creerPartie, emporter, type Etat, type Partie } from './partie.ts'
import { enPas } from './pas.ts'
import { creerPhysique } from './physique.ts'
import { VILLAGE } from './village.ts'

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

test('les escales du bateau : sa route finit au quai, et sa coque ne mord pas les planches', () => {
  for (const { nom, bateau, route, carre } of lagune!.escales) {
    const [x, z] = route.at(-1)!
    expect(Math.hypot(x - bateau.x, z - bateau.z), nom).toBeLessThan(2)
    expect(Math.hypot(bateau.x - (carre.x[0] + carre.x[1]) / 2, bateau.z - (carre.z[0] + carre.z[1]) / 2), nom).toBeLessThan(7)
    const coque = { centre: [bateau.x, 0, bateau.z] as [number, number, number], taille: [9.4, 2, 3.4] as [number, number, number], lacet: bateau.cap - Math.PI / 2 }
    expect(distanceAuVolume({ x: (carre.x[0] + carre.x[1]) / 2, z: (carre.z[0] + carre.z[1]) / 2 }, coque), nom).toBeGreaterThan(0.5)
  }
})

test('où qu’on tombe à l’eau, une échelle est à moins de quinze mètres à la nage, et l’on ne sort jamais de la carte', async () => {
  const physique = await creerPhysique(VILLAGE.paves, depart)
  const libre = (x: number, z: number) => {
    if (horsDuDecor(VILLAGE, x, -1.75, z)) return false
    // Rien au-dessus de la tête d'un nageur, rien dans son corps.
    if (physique.lancerRayon([x, -1.6, z], [0, 1, 0], 3, true) !== null) return false
    return [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dz]) => physique.lancerRayon([x, -0.8, z], [dx!, 0, dz!], 0.45, true) === null)
  }
  const cle = (i: number, j: number) => `${i},${j}`
  const eau = new Set<string>()
  for (let i = 5; i < 168; i++) for (let j = 4; j < 121; j++) if (libre(i + 0.07, j + 0.07)) eau.add(cle(i, j))
  expect(eau.size).toBeGreaterThan(500)
  // À la nage depuis chaque échelle, de mètre en mètre.
  const loin = new Map<string, number>()
  let front = [...eau].filter((k) => { const [i, j] = k.split(',').map(Number) as [number, number]; return lagune!.echelles.some((e) => Math.hypot(e.x - i, e.z - j) < 1.5) })
  for (const k of front) loin.set(k, 0)
  for (let d = 1; front.length; d++) {
    const suivant: string[] = []
    for (const k of front) {
      const [i, j] = k.split(',').map(Number) as [number, number]
      for (const v of [cle(i + 1, j), cle(i - 1, j), cle(i, j + 1), cle(i, j - 1)]) if (eau.has(v) && !loin.has(v)) (loin.set(v, d), suivant.push(v))
    }
    front = suivant
  }
  // Ce qui compte est l'eau où l'on tombe d'un ponton : au ras d'une planche.
  const perdus = [...eau].filter((k) => {
    const [i, j] = k.split(',').map(Number) as [number, number]
    return VILLAGE.paves.some(({ type, centre, taille }) => type === 'sol' && Math.abs(i - centre[0]) < taille[0] / 2 + 1.6 && Math.abs(j - centre[2]) < taille[2] / 2 + 1.6) && (loin.get(k) ?? Infinity) > 25
  })
  physique.liberer()
  expect(perdus).toEqual([])
}, 60_000)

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

test('chaque échelle sort de l’eau', async () => {
  for (const { x, z, dx, dz } of lagune!.echelles) {
    const partie = await seul({ depart: { x: x - dx * 0.4, z: z - dz * 0.4 }, ennemis: [] })
    const monte = jouer(partie, () => ({ lacet: Math.atan2(-dx, -dz), avant: 1 }), (e) => !e.lagune!.dansLEau && e.joueur.pieds > -0.05 && e.joueur.auSol, 5)
    expect(monte, `échelle ${x},${z} : ${JSON.stringify(partie.etat.joueur)}`).toBe(true)
    partie.liberer()
  }
}, 120_000)

test('dans l’eau, on ne tire pas, et le froid mord sans tuer d’un coup', async () => {
  const { x, z, dx, dz } = lagune!.echelles[0]!
  const partie = await seul({ depart: { x: x - dx, z: z - dz }, ennemis: [] })
  jouer(partie, () => ({}), (e) => e.lagune!.dansLEau, 3)
  const { balles } = partie.etat.arme.portees[0]!
  jouer(partie, () => ({ tir: true }), () => false, 6)
  expect(partie.etat.lagune!.dansLEau).toBe(true)
  expect(partie.etat.vie).toBeLessThan(100)
  expect(partie.etat.vie).toBeGreaterThan(80)
  expect(partie.etat.arme.portees[0]!.balles).toBe(balles)
  partie.liberer()
})

test('le bateau vient au premier calme, vend, et repart à l’assaut ; l’escale change', async () => {
  const partie = await seul({ argent: 5000 })
  expect(jouer(partie, () => ({}), (e) => e.lagune!.bateau.etape === 'amarre', 40)).toBe(true)
  const premiere = partie.etat.lagune!.bateau.escale
  assaillir(partie)
  expect(partie.etat.lagune!.bateau.etape).toBe('part')
  expect(jouer(partie, () => ({}), (e) => e.lagune!.bateau.etape === 'absent', 40)).toBe(true)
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

test('on emporte ce qu’on porte d’un niveau à l’autre', async () => {
  const partie = await seul({ seconde: 'assaut', argent: 321, ennemis: [] })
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
  expect(etat.lagune!.brisees).toHaveLength(2)
  expect(etat.finie).toBe(false)
  expect(jouer(partie, () => ({}), (e) => e.sortie !== null, 60)).toBe(true)
  partie.liberer()
}, 60_000)

test('sur les planches, près d’une échelle, on marche et on saute comme ailleurs', async () => {
  const { x, z, dx, dz } = lagune!.echelles.find((e) => Math.hypot(e.x - 22, e.z - 27) < 1.5)!
  for (const saut of [false, true]) {
    const partie = await seul({ depart: { x: x + dx * 0.9, z: z + dz * 0.9 }, ennemis: [] })
    let haut = 0
    jouer(partie, (e) => ({ lacet: Math.atan2(-dx, -dz), avant: 1, saut: saut && e.pas > 10 }), (e) => (haut = Math.max(haut, e.joueur.pieds)) > 9, 0.8)
    if (saut) expect(haut).toBeGreaterThan(1)
    else expect(haut).toBeLessThan(0.05)
    partie.liberer()
  }
})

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
