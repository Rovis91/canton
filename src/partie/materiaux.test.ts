import { expect, test } from 'vitest'
import { ARTICLES, COCKTAILS, GRENADES, RECETTES, TOURELLE_DES_LA_VAGUE, prixDuKit, tourellesPayees } from './achats.ts'
import { COINS_DU_QUARTIER } from './arrivees.ts'
import { garnir } from './caisses.ts'
import { MATERIAUX, STAND_DE_TIR, distanceAuVolume, seRecouvrent, type Decor, type Volume } from './decor.ts'
import { creerNavigation } from './navigation.ts'
import { DECORS } from './decors.ts'
import { PORTEE_DU_TAS, TAS_PAR_MATERIAU, repandre } from './materiaux.ts'
import { COMMANDES_NEUTRES, creerPartie, type Commandes, type Partie } from './partie.ts'
import { creerHasard } from './pas.ts'
import { creerPhysique } from './physique.ts'
import { viserLaPose } from './pose.ts'
import { XIGUAN } from './xiguan.ts'

const PLACES = Object.entries(XIGUAN.materiaux!)
const SCELLES = Object.entries(XIGUAN.scelles!)
/** Où l'on se tient pour l'ouvrir : devant, à un pas. */
const devantLAcces = ({ centre: [x, , z], taille, lacet = 0 }: Volume) => ({ x: x + Math.sin(lacet) * (taille[2] / 2 + 1), z: z + Math.cos(lacet) * (taille[2] / 2 + 1) })

test('les places des matériaux, l’établi et les accès scellés sont libres, sur un sol plat, et se rejoignent à pied', async () => {
  const { depart, bidons = {}, emplacements = {}, atelier } = XIGUAN
  const debout = [...Object.values(emplacements), ...Object.values(bidons)]
  // Sans l'établi, qui remplit sa propre place ; le plan de marche, lui, le connaît.
  const physique = await creerPhysique(garnir({ ...XIGUAN, atelier: undefined }).paves, depart, debout)
  for (const rang of debout.keys()) physique.barricade(rang, true)
  const navigation = await creerNavigation(garnir(XIGUAN))
  const libre = (nom: string, { centre: [x, , z], taille, lacet }: Volume, pieds: number) => {
    expect(physique.encombre({ centre: [x, pieds + 0.05 + taille[1] / 2, z], taille, lacet }), `${nom} : place prise`).toBe(false)
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const)
      expect(physique.lancerRayon([x + (dx * taille[0]) / 2, pieds + 0.5, z + (dz * taille[2]) / 2], [0, -1, 0], 1), `${nom} : sol`).toBeCloseTo(0.5, 1)
  }
  const mene = (x: number, z: number, pieds: number) => {
    const sol = navigation.sol({ x, y: pieds, z }, { x: 0.9, y: 0.5, z: 0.9 }, true)
    return sol && navigation.chemin({ x: depart.x, y: 0, z: depart.z }, sol, true)
  }
  const aPied = (nom: string, x: number, z: number, pieds: number) => expect(mene(x, z, pieds), `${nom} : hors de portée`).not.toBeNull()
  for (const [nom, { x, z, pieds, haut = 0 }] of PLACES) {
    libre(nom, { centre: [x, 0, z], taille: haut ? [0.7, 0.8, 0.5] : [0.9, 0.8, 0.9] }, pieds + haut)
    if (!haut) aPied(nom, x, z, pieds)
    // Sur un meuble : le joueur tient debout quelque part autour, à portée de main.
    else expect(Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8).some((a) => {
      const la = { x: x + (PORTEE_DU_TAS - 0.1) * Math.sin(a), z: z + (PORTEE_DU_TAS - 0.1) * Math.cos(a) }
      return !physique.encombre({ centre: [la.x, pieds + 0.95, la.z], taille: [0.7, 1.7, 0.7] }) && mene(la.x, la.z, pieds) !== null
    }), `${nom} : hors de portée`).toBe(true)
  }
  libre('atelier', atelier!.volume, 0)
  aPied('atelier', atelier!.volume.centre[0], (atelier!.carre.z[0] + atelier!.carre.z[1]) / 2, 0)
  for (const [nom, { sorte, volume }] of SCELLES) {
    const la = devantLAcces(volume)
    if (sorte === 'egout') libre(nom, volume, 0)
    else expect(physique.encombre({ ...volume, centre: [volume.centre[0], volume.centre[1] + 0.05, volume.centre[2]] }), nom).toBe(false)
    libre(nom, { centre: [la.x, 0, la.z], taille: [1.4, 1.8, 1.4] }, 0)
    aPied(nom, la.x, la.z, 0)
  }
  // L'établi et les portes tournent le dos à un mur, tout contre ; ce qu'on y fait est devant.
  const adosse = (nom: string, { centre: [x, y, z], taille, lacet = 0 }: Volume, devant: { x: number; z: number }) => {
    const [sin, cos] = [Math.sin(lacet), Math.cos(lacet)]
    // Un peu à côté de l'axe : au milieu, le rayon peut passer dans le joint de deux murs.
    expect(physique.lancerRayon([x + 0.3 * cos, y, z - 0.3 * sin], [-sin, 0, -cos], taille[2] / 2 + 0.25), `${nom} : pas dos au mur`).not.toBeNull()
    const loin = (devant.x - x) * sin + (devant.z - z) * cos
    expect(loin, `${nom} : devant`).toBeGreaterThan(taille[2] / 2)
    expect(loin, `${nom} : devant`).toBeLessThan(3)
    expect(Math.abs((devant.x - x) * cos - (devant.z - z) * sin), `${nom} : de côté`).toBeLessThan(0.5)
  }
  const { x, z } = atelier!.carre
  adosse('atelier', atelier!.volume, { x: (x[0] + x[1]) / 2, z: (z[0] + z[1]) / 2 })
  for (const [nom, { sorte, volume }] of SCELLES) if (sorte === 'porte') adosse(nom, volume, devantLAcces(volume))
  navigation.liberer()
  physique.liberer()
})

test('partout : de quoi poser au sol et sur un meuble dans chaque secteur, des secteurs aux quatre coins et aux deux étages, aucune sur l’atelier ni sur un accès', () => {
  for (const secteur of new Set(PLACES.map(([, p]) => p.secteur))) {
    const ici = PLACES.filter(([, p]) => p.secteur === secteur)
    expect([ici.some(([, p]) => p.haut), ici.some(([, p]) => !p.haut)], secteur).toEqual([true, true])
    // Au sol, jamais de poudre : elle se garde au sec.
    for (const [nom, p] of ici) if (!p.haut && !p.lot) expect(p.sortes, nom).not.toContain('poudre')
  }
  for (const ouest of [true, false]) for (const nord of [true, false]) {
    const quart = PLACES.filter(([, p]) => p.x < 60 === ouest && p.z < 57 === nord)
    expect(new Set(quart.map(([, p]) => p.secteur)).size).toBeGreaterThanOrEqual(3)
    expect(SCELLES.filter(([, { volume: { centre: [x, , z] } }]) => x < 60 === ouest && z < 57 === nord), 'un accès scellé par coin').toHaveLength(1)
  }
  expect(new Set(PLACES.filter(([, p]) => p.pieds > 4).map(([, p]) => p.secteur)).size).toBe(4)
  for (const [nom, { x, z, pieds }] of PLACES) {
    if (pieds > 1) continue
    expect(distanceAuVolume({ x, z }, XIGUAN.atelier!.volume), nom).toBeGreaterThan(3)
    for (const [, { volume }] of SCELLES) {
      expect(seRecouvrent(volume, { centre: [x, 0, z], taille: [0.9, 0.8, 0.9] }), nom).toBe(false)
      expect(distanceAuVolume({ x, z }, volume), nom).toBeGreaterThan(3)
    }
  }
})

test('quatre accès scellés, deux bouches d’égout et deux portes, tous fermés au début d’une partie', async () => {
  const partie = await creerPartie({ decor: XIGUAN, ennemis: [] })
  expect(partie.etat.scelles.map(({ nom, sorte, ouvert, force }) => [nom, sorte, ouvert, force])).toEqual(SCELLES.map(([nom, { sorte }]) => [nom, sorte, false, 0]))
  expect(SCELLES.map(([, { sorte }]) => sorte).sort()).toEqual(['egout', 'egout', 'porte', 'porte'])
  partie.liberer()
})

const { B } = DECORS.xiguan.difficultes
const milieu = ({ x, z }: { x: [number, number]; z: [number, number] }) => ({ x: (x[0] + x[1]) / 2, z: (z[0] + z[1]) / 2 })
const A_L_ATELIER = milieu(XIGUAN.atelier!.carre)
/** Riche ; la vague 1 est vide : finie au pas où elle commence. */
const ESSAI = { ...B, argentDeDepart: 5000, vagues: [{ goules: 0, brutes: 0, cadence: 1 }, ...B.vagues.slice(1)] }
const pas = (partie: Partie, commandes: Partial<Commandes> = {}, combien = 1) => {
  for (let n = 0; n < combien; n++) partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
}
const RANG = (nom: keyof typeof RECETTES) => ARTICLES.atelier.indexOf(nom)
const fabriquer = (partie: Partie, nom: keyof typeof RECETTES) => pas(partie, { acheter: RANG(nom) })
const ligne = (partie: Partie, nom: keyof typeof RECETTES) => partie.etat.liste!.articles[RANG(nom)]!

test('à chaque tirage : autant de chaque matériau, partagés entre les secteurs, toutes les places servent, et la même graine rend les mêmes', () => {
  const secteurs = [...new Set(PLACES.map(([, p]) => p.secteur))]
  const vus = new Set<string>()
  const reserves = PLACES.filter(([, p]) => p.lot)
  for (let graine = 1; graine <= 60; graine++) {
    const tas = repandre(XIGUAN.materiaux!, creerHasard(graine))
    for (const sorte of MATERIAUX) expect(tas.filter((t) => t.sorte === sorte && !t.lot)).toHaveLength(TAS_PAR_MATERIAU)
    expect(tas.filter((t) => t.lot).map((t) => [t.nom, t.sorte])).toEqual(reserves.map(([nom]) => [nom, 'bois']))
    expect(new Set(tas.map((t) => t.nom)).size, 'deux tas à la même place').toBe(tas.length)
    for (const secteur of secteurs) expect(tas.some((t) => XIGUAN.materiaux![t.nom]!.secteur === secteur), secteur).toBe(true)
    expect(tas).toEqual(repandre(XIGUAN.materiaux!, creerHasard(graine)))
    for (const t of tas) vus.add(t.nom)
  }
  expect(vus.size).toBe(PLACES.length)
})

test('une place ne reçoit que ce qu’elle accepte, à sa hauteur, et chaque matériau a quand même tous ses tas', () => {
  // Juste assez de places pour la poudre, le double pour la ferraille, le triple en tout.
  const places: NonNullable<Decor['materiaux']> = Object.fromEntries(Array.from({ length: 3 * TAS_PAR_MATERIAU }, (_, i) => [`p${i}`, { x: i, z: 0, pieds: 1, secteur: `s${i % 5}`, ...(i % 3 === 0 ? { sortes: ['poudre', 'ferraille', 'bois'], haut: 0.8 } : i % 3 === 1 ? { sortes: ['ferraille', 'bois'] } : { sortes: ['bois'] }) }]))
  for (let graine = 1; graine <= 40; graine++) {
    const tas = repandre(places, creerHasard(graine))
    for (const sorte of MATERIAUX) expect(tas.filter((t) => t.sorte === sorte), sorte).toHaveLength(TAS_PAR_MATERIAU)
    for (const t of tas) {
      const place = places[t.nom]!
      expect(place.sortes).toContain(t.sorte)
      expect([t.pieds, t.haut]).toEqual([1, place.haut ?? 0])
    }
  }
  // Trop peu de places : moins de tas, sans blocage.
  expect(repandre({ seule: { x: 0, z: 0, pieds: 0, secteur: 's', sortes: ['poudre'] } }, creerHasard(1))).toMatchObject([{ nom: 'seule', sorte: 'poudre' }])
})

test('un tas ne se ramasse que d’un appui, un par appui ; la fin d’une vague n’en rend aucun', async () => {
  // Au sol : une table arrêterait la marche avant le tas.
  const premier = repandre(XIGUAN.materiaux!, creerHasard(1 ^ 0x7a5de)).find((t) => !t.haut && !t.lot)!
  const partie = await creerPartie({ decor: XIGUAN, ouvert: true, difficulte: ESSAI, depart: { x: premier.x + 1.6, z: premier.z, pieds: premier.pieds } })
  const { etat } = partie
  const avant = etat.materiaux.map((t) => t.nom)
  expect(avant).toHaveLength(3 * TAS_PAR_MATERIAU + PLACES.filter(([, p]) => p.lot).length)
  expect(avant).toContain(premier.nom)
  pas(partie)
  expect(etat.poches).toEqual({ bois: 0, ferraille: 0, poudre: 0 })
  // Vers l'ouest, jusque sur le tas : marcher dessus ne prend rien.
  for (let n = 0; n < 60 && etat.joueur.x > premier.x + 0.1; n++) pas(partie, { avant: 1, lacet: Math.PI / 2 })
  expect([etat.materiaux.length, etat.tasDevant]).toEqual([avant.length, premier.nom])
  // Une pièce en main : l'invite est la sienne, et la touche ne prend rien.
  pas(partie, { interagir: true, apercu: { lacet: 0, sorte: 'barricade' } })
  expect([etat.materiaux.length, etat.tasDevant]).toEqual([avant.length, null])
  pas(partie)
  // Un second tas à côté attend un second appui, même la touche tenue.
  etat.materiaux.push({ ...premier, nom: 'voisin', x: premier.x + 1.2 })
  pas(partie, { interagir: true })
  expect(etat.evenements).toContainEqual({ type: 'materiau', sorte: premier.sorte })
  expect(etat.poches).toEqual({ bois: 0, ferraille: 0, poudre: 0, [premier.sorte]: 1 })
  expect(etat.tasDevant).toBe('voisin')
  pas(partie, { interagir: true }, 30)
  expect(etat.poches[premier.sorte]).toBe(1)
  pas(partie)
  pas(partie, { interagir: true })
  expect([etat.poches[premier.sorte], etat.tasDevant]).toEqual([2, null])
  // Une réserve de planches donne tout son lot.
  etat.materiaux.push({ ...premier, nom: 'planches', sorte: 'bois', lot: 5 })
  const { bois } = etat.poches
  pas(partie)
  pas(partie, { interagir: true })
  expect(etat.poches.bois).toBe(bois + 5)
  pas(partie, { ecourter: true }, 30)
  expect([etat.vague, etat.moment]).toEqual([1, 'intermede'])
  expect(etat.materiaux.map((t) => t.nom)).toEqual(avant.filter((nom) => nom !== premier.nom))
  partie.liberer()
})

test('un tas se prend sur une table, pas à travers un mur, ni d’un étage à l’autre, ni de trop loin', async () => {
  const decor = { ...STAND_DE_TIR, materiaux: {} }
  const partie = await creerPartie({ decor, ennemis: [], depart: { x: 0, z: 0 } })
  const { etat } = partie
  const { x, z } = etat.joueur
  const avec = (tas: object) => {
    etat.materiaux = [{ nom: 't', sorte: 'bois', x: x + 1.4, z, pieds: 0, ...tas }]
    pas(partie)
    return etat.tasDevant
  }
  expect(avec({})).toBe('t')
  expect(avec({ haut: 0.9 })).toBe('t')
  expect(avec({ pieds: 3 })).toBeNull()
  expect(avec({ x: x + PORTEE_DU_TAS + 0.1 })).toBeNull()
  partie.liberer()
  const mure = await creerPartie({ decor: { ...decor, paves: [...decor.paves, { type: 'mur', centre: [x + 0.8, 1.5, z], taille: [0.2, 3, 3] }] }, ennemis: [], depart: { x, z } })
  mure.etat.materiaux = [{ nom: 't', sorte: 'bois', x: x + 1.4, z, pieds: 0 }]
  pas(mure)
  expect(mure.etat.tasDevant).toBeNull()
  mure.liberer()
})

test('devant une caisse et un accès, les tas passent d’abord ; l’appui qui en prend un n’ouvre rien, le suivant ouvre', async () => {
  const [nom, { volume }] = Object.entries(XIGUAN.caisses!)[0]!
  const [cx, cy, cz] = volume.centre
  const [sin, cos] = [Math.sin(volume.lacet ?? 0), Math.cos(volume.lacet ?? 0)]
  const depart = { x: cx + 1.2 * sin, z: cz + 1.2 * cos, pieds: cy - volume.taille[1] / 2 }
  const partie = await creerPartie({ decor: XIGUAN, ouvert: true, difficulte: ESSAI, depart })
  const { etat } = partie
  etat.materiaux = ['t', 'u'].map((nom) => ({ nom, sorte: 'poudre' as const, ...depart }))
  pas(partie)
  expect([etat.caisseDevant, etat.tasDevant]).toEqual([nom, 't'])
  for (const [reste, devant] of [[1, 'u'], [0, null]] as const) {
    pas(partie, { interagir: true })
    expect([etat.materiaux.length, etat.tasDevant]).toEqual([reste, devant])
    expect(etat.evenements.map((e) => e.type)).toEqual(['materiau'])
    pas(partie, { interagir: true }, 200)
    expect([etat.materiaux.length, etat.caisses.some((c) => c.ouverte || c.force > 0)]).toEqual([reste, false])
    pas(partie)
  }
  pas(partie, { interagir: true }, 200)
  expect(etat.caisses.find((c) => c.nom === nom)!.ouverte).toBe(true)
  partie.liberer()
  const [x, , z] = XIGUAN.scelles!.egoutDuQuai!.volume.centre
  const auQuai = await creerPartie({ decor: XIGUAN, ouvert: true, difficulte: ESSAI, depart: { x: x + 1.5, z } })
  auQuai.etat.materiaux = ['t', 'u'].map((nom) => ({ nom, sorte: 'bois', x: x + 1.5, z, pieds: 0 }))
  const SUR_L_EGOUT = { lacet: Math.PI / 2, tangage: -0.8 }
  pas(auQuai, SUR_L_EGOUT)
  expect(auQuai.etat.scelleDevant).toBe('egoutDuQuai')
  pas(auQuai, { ...SUR_L_EGOUT, interagir: true }, 400)
  expect([auQuai.etat.materiaux.length, auQuai.etat.scelles.some((a) => a.ouvert)]).toEqual([1, false])
  // La touche déjà tenue en arrivant à portée d'un tas : ni ramassage, ni ouverture.
  const reste = auQuai.etat.materiaux
  auQuai.etat.materiaux = []
  pas(auQuai, SUR_L_EGOUT)
  pas(auQuai, { ...SUR_L_EGOUT, interagir: true })
  expect(auQuai.etat.scelles.some((a) => a.force > 0)).toBe(true)
  auQuai.etat.materiaux = reste
  pas(auQuai, { ...SUR_L_EGOUT, interagir: true }, 400)
  expect([auQuai.etat.materiaux.length, auQuai.etat.scelles.some((a) => a.ouvert || a.force > 0)]).toEqual([1, false])
  auQuai.liberer()
})

test('à l’atelier : seuls les matériaux partent, jamais l’argent, et l’objet est aussitôt en main ; le panier le vend toujours', async () => {
  const partie = await creerPartie({ decor: XIGUAN, ouvert: true, difficulte: { ...ESSAI, argentDeDepart: 0 }, depart: A_L_ATELIER })
  const { etat } = partie
  pas(partie)
  expect(etat.liste).toMatchObject({ point: 'atelier', articles: ARTICLES.atelier.filter((nom) => nom !== 'kitPetards').map((nom) => ({ nom })) })
  // Les pétards, au temple seulement (#123).
  for (const nom of ARTICLES.atelier.filter((nom) => nom !== 'kitPetards')) expect(ARTICLES.panier).toContain(nom)
  // Les poches vides, rien ne se fabrique et rien n'est retiré.
  fabriquer(partie, 'kit')
  expect(etat.evenements).toContainEqual({ type: 'refus', article: 'kit', raison: 'manque' })
  expect(etat.kits).toBe(0)
  Object.assign(etat.poches, { bois: 20, ferraille: 20, poudre: 20 })
  Object.assign(etat, { reserveDeGrenades: 0, reserveDeCocktails: 0 })
  const poches = { ...etat.poches }
  for (const [nom, compte] of [['kit', 'kits'], ['kitMine', 'kitsMine'], ['kitBarbele', 'kitsBarbele'], ['grenades', 'reserveDeGrenades'], ['cocktails', 'reserveDeCocktails']] as const) {
    pas(partie)
    expect(ligne(partie, nom)).toMatchObject({ prix: 0, etat: 'disponible' })
    fabriquer(partie, nom)
    for (const sorte of MATERIAUX) poches[sorte] -= RECETTES[nom][sorte] ?? 0
    expect(etat[compte], nom).toBe(nom === 'grenades' ? GRENADES.lot : nom === 'cocktails' ? COCKTAILS.lot : 1)
    expect([etat.argent, etat.poches], nom).toEqual([0, poches])
  }
  expect(etat.panier.enRoute).toEqual([])
  expect([etat.journal.argentDepense, etat.journal.partConstructions]).toEqual([0, 0])
  expect(etat.journal.vagues[0]!.achats).toHaveLength(5)
  expect(etat.journal.vagues[0]!.achats.every((a) => a.point === 'atelier' && a.prix === 0)).toBe(true)
  // Des balles seulement s'il en manque : pleines, elles prendraient les matériaux pour rien.
  for (const p of etat.arme.portees) p.reserve = 9999
  pas(partie)
  expect(ligne(partie, 'munitions')).toMatchObject({ etat: 'plein' })
  // Pas plus de grenades ici que du panier.
  Object.assign(etat.poches, { ferraille: 9, poudre: 9 })
  etat.reserveDeGrenades = GRENADES.auPlus - 1
  pas(partie)
  expect(ligne(partie, 'grenades').etat).toBe('plein')
  // Un lot payé au panier prend déjà sa place.
  etat.reserveDeGrenades = 0
  etat.panier.enRoute.push('grenades', 'grenades')
  pas(partie)
  expect(ligne(partie, 'grenades').etat).toBe('plein')
  partie.liberer()
})

test('la tourelle ne se fabrique pas avant la vague où elle se commande, même pendant celle d’avant, et une tourelle fabriquée fait monter le prix des suivantes au panier', async () => {
  const partie = await creerPartie({ decor: XIGUAN, ouvert: true, difficulte: ESSAI, depart: A_L_ATELIER })
  const { etat } = partie
  Object.assign(etat.poches, RECETTES.kitTourelle)
  etat.vague = TOURELLE_DES_LA_VAGUE - 2
  pas(partie)
  expect(ligne(partie, 'kitTourelle').etat).toBe('tropTot')
  pas(partie, { ecourter: true }, 40)
  expect([etat.vague, etat.moment]).toEqual([TOURELLE_DES_LA_VAGUE - 1, 'vague'])
  expect(ligne(partie, 'kitTourelle').etat).toBe('tropTot')
  etat.moment = 'intermede'
  pas(partie)
  fabriquer(partie, 'kitTourelle')
  expect([etat.kitsTourelle, etat.poches]).toEqual([1, { bois: 0, ferraille: 0, poudre: 0 }])
  expect(prixDuKit('kitTourelle', B, 0, tourellesPayees(etat.journal))).toBeGreaterThan(B.tourelle.prix)
  partie.liberer()
})

test('les tas de la partie suffisent à chaque objet', () => {
  for (const nom of ARTICLES.atelier) expect(Math.max(...Object.values(RECETTES[nom])), nom).toBeLessThanOrEqual(TAS_PAR_MATERIAU)
  // Le porteur, 2026-12-30 : « juste en craftant quelques munitions et une tourelle, ça m'a pris toutes les ressources ».
  const panoplie = { kitTourelle: 2, munitions: 2, kitMine: 2, kitBarbele: 2, grenades: 2 }
  for (const sorte of MATERIAUX) {
    const somme = Object.entries(panoplie).reduce((n, [nom, combien]) => n + combien * (RECETTES[nom as keyof typeof panoplie][sorte] ?? 0), 0)
    expect(somme, sorte).toBeLessThanOrEqual(TAS_PAR_MATERIAU)
    if (sorte !== 'bois') expect(RECETTES.kitTourelle[sorte], sorte).toBeLessThanOrEqual(TAS_PAR_MATERIAU / 4)
  }
})

test('pendant une vague, l’atelier sert encore, avec ce qu’on a en poche ; le panier, non', async () => {
  const partie = await creerPartie({ decor: XIGUAN, ouvert: true, difficulte: B, depart: A_L_ATELIER })
  const { etat } = partie
  pas(partie, { ecourter: true }, 40)
  expect(etat.moment).toBe('vague')
  Object.assign(etat.poches, RECETTES.kitMine)
  pas(partie)
  fabriquer(partie, 'kitMine')
  expect(etat.kitsMine).toBe(1)
  fabriquer(partie, 'kitMine')
  expect(etat.kitsMine).toBe(1)
  expect(etat.evenements).toContainEqual({ type: 'refus', article: 'kitMine', raison: 'manque' })
  partie.liberer()
  const auPanier = await creerPartie({ decor: XIGUAN, ouvert: true, difficulte: B })
  pas(auPanier)
  expect(auPanier.etat.liste?.point).toBe('panier')
  pas(auPanier, { ecourter: true }, 40)
  expect([auPanier.etat.moment, auPanier.etat.liste]).toEqual(['vague', null])
  auPanier.liberer()
})

test('l’établi arrête le joueur, et rien ne se pose devant', async () => {
  const partie = await creerPartie({ decor: XIGUAN, ennemis: [{ type: 'goule', ...COINS_DU_QUARTIER[0]! }], depart: A_L_ATELIER })
  const { etat } = partie
  pas(partie)
  // L'établi est au sud du carré.
  pas(partie, { avant: 1, lacet: Math.PI }, 180)
  const { centre, taille } = XIGUAN.atelier!.volume
  expect(etat.joueur.z).toBeLessThan(centre[2] - taille[2] / 2)
  expect(etat.joueur.z).toBeGreaterThan(centre[2] - taille[2] / 2 - 0.6)
  partie.liberer()
  const physique = await creerPhysique(garnir(XIGUAN).paves, XIGUAN.depart, [])
  const refus = viserLaPose(physique, XIGUAN, { ...A_L_ATELIER, pieds: 0 }, { lacet: 0, tangage: 0 }, 1.65, { lacet: 0, sorte: 'mine', ou: A_L_ATELIER }).refus
  expect(refus).toBe('atelier')
  physique.liberer()
})

test('un ticket qu’une tourelle fabriquée a rendu trop cher ne se paie pas à découvert ; on en raye, et il part', async () => {
  const partie = await creerPartie({ decor: XIGUAN, ouvert: true, difficulte: { ...ESSAI, argentDeDepart: B.tourelle.prix + B.barricade.prix } })
  const { etat } = partie
  etat.vague = TOURELLE_DES_LA_VAGUE - 1
  pas(partie)
  for (const nom of ['kit', 'kitTourelle'] as const) pas(partie, { acheter: ARTICLES.panier.indexOf(nom) })
  // Celle qu'il fabrique avant de revenir payer.
  etat.journal.vagues[0]!.achats.push({ article: 'kitTourelle', point: 'atelier', prix: 0 })
  pas(partie)
  const { argent } = etat
  pas(partie, { valider: true })
  expect([etat.argent, etat.panier.ticket.length, etat.panier.enRoute.length]).toEqual([argent, 2, 0])
  pas(partie, { retirer: ARTICLES.panier.indexOf('kitTourelle') })
  pas(partie, { valider: true })
  expect([etat.argent, etat.panier.enRoute]).toEqual([argent - B.barricade.prix, ['kit']])
  partie.liberer()
})
