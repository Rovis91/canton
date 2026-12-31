import { expect, test } from 'vitest'
import { MUNITIONS } from './achats.ts'
import { PART_BOITE } from './arme.ts'
import { CONTENUS, OUVERTURE, creerCaisses, garnir, remplirLesCaisses } from './caisses.ts'
import { distanceAuVolume } from './decor.ts'
import { DIFFICULTES } from './difficulte.ts'
import { creerNavigation } from './navigation.ts'
import { COMMANDES_NEUTRES, PAS, creerPartie, type Commandes, type Evenement, type Options, type Partie } from './partie.ts'
import { creerHasard } from './pas.ts'
import { creerPhysique } from './physique.ts'
import { VILLAGE } from './village.ts'
import { XIGUAN } from './xiguan.ts'

const CAISSES = Object.entries(XIGUAN.caisses!)
/** Un mètre devant la caisse, là où l'on se tient pour l'ouvrir. */
const devant = ({ centre: [x, y, z], taille, lacet = 0 }: (typeof CAISSES)[number][1]['volume'], recul = 0.9) => ({ x: x + Math.sin(lacet) * (taille[2] / 2 + recul), z: z + Math.cos(lacet) * (taille[2] / 2 + recul), pieds: y - taille[1] / 2 })

/** Joue tant de secondes et rend tout ce qui s'est passé. */
function jouer(partie: Partie, secondes: number, commandes: Partial<Commandes> = {}) {
  const vus: Evenement[] = []
  for (let n = 0; n < Math.round(secondes / PAS); n++) {
    partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
    vus.push(...partie.etat.evenements)
  }
  return vus
}
/** Une partie dans le quartier, au pied de la première caisse qui contient cela. */
async function auPiedDe(contenu: string, options: Options = {}) {
  for (let graine = 1; ; graine++) {
    const sorts = remplirLesCaisses(XIGUAN.caisses!, creerHasard(graine ^ 0x5ce11e))
    const nom = Object.keys(sorts).find((n) => sorts[n] === contenu)
    if (!nom) continue
    const partie = await creerPartie({ decor: XIGUAN, ennemis: [], graine, depart: devant(XIGUAN.caisses![nom]!.volume), ...options })
    jouer(partie, 0.2)
    return { partie, caisse: partie.etat.caisses.find((c) => c.nom === nom)! }
  }
}

test('contenu : six caisses dans trois postes, deux de munitions au moins, une mine au plus par poste, différent d’une graine à l’autre, le même pour la même', () => {
  expect(CAISSES).toHaveLength(6)
  const postes = [...new Set(CAISSES.map(([, { poste }]) => poste))]
  expect(postes).toHaveLength(3)
  const vus = new Set<string>()
  const sortis = new Set<string>()
  for (let graine = 1; graine <= 400; graine++) {
    const sorts = remplirLesCaisses(XIGUAN.caisses!, creerHasard(graine))
    expect(remplirLesCaisses(XIGUAN.caisses!, creerHasard(graine))).toEqual(sorts)
    expect(Object.values(sorts).filter((c) => c === 'munitions').length).toBeGreaterThanOrEqual(2)
    for (const poste of postes) expect(CAISSES.filter(([nom, c]) => c.poste === poste && sorts[nom] === 'mine').length).toBeLessThanOrEqual(1)
    vus.add(JSON.stringify(sorts))
    for (const c of Object.values(sorts)) sortis.add(c)
  }
  expect(vus.size).toBeGreaterThan(100)
  expect([...sortis].sort()).toEqual(['grenades', 'mine', 'munitions', 'soins'])
})

test('ce que valent les six caisses ne remplace pas une commande : moins que ce que rapporte une vague du milieu de partie', () => {
  for (const { prix, prime, ennemis, vagues } of Object.values(DIFFICULTES)) {
    // Au plus cher, aux prix du panier : une part d'article pour chacune.
    const valeur = Math.max((prix.munitions * 2 * PART_BOITE) / MUNITIONS.part, (prix.grenades / 2) * CONTENUS.grenades, (prix.soins * CONTENUS.soins) / 100)
    const { goules, brutes = 0 } = vagues[6]!
    expect(6 * valeur).toBeLessThan(goules * ennemis.goule.gain + brutes * ennemis.brute.gain + prime)
  }
})

test('chaque caisse tient dos au mur, sur son sol, sans rien toucher ; un ennemi et le joueur arrivent devant', async () => {
  const physique = await creerPhysique(XIGUAN.paves, XIGUAN.depart)
  const navigation = await creerNavigation(garnir(XIGUAN))
  const { x, z } = XIGUAN.depart
  for (const [nom, { volume }] of CAISSES) {
    const { centre: [cx, cy, cz], taille, lacet = 0 } = volume
    expect(physique.encombre({ ...volume, centre: [cx, cy + 0.02, cz] }), nom).toBe(false)
    expect(physique.lancerRayon([cx, cy, cz], [0, -1, 0], 1), nom).toBeCloseTo(taille[1] / 2, 2)
    // Le jour derrière elle : celui du couvercle rabattu, pas davantage.
    const dos = physique.lancerRayon([cx, cy, cz], [-Math.sin(lacet), 0, -Math.cos(lacet)], 3)! - taille[2] / 2
    expect(dos, nom).toBeGreaterThan(0.11)
    expect(dos, nom).toBeLessThan(0.15)
    const la = devant(volume)
    expect(navigation.chemin({ x, y: 0, z }, { x: la.x, y: la.pieds, z: la.z }), nom).toBeLessThan(400)
  }
  navigation.liberer()
  physique.liberer()
})

test('la touche tenue trois secondes l’ouvre une fois sans rien prendre ; un nouvel appui prend les munitions, et elle ne se remplit plus', async () => {
  const { partie, caisse } = await auPiedDe('munitions')
  expect(partie.etat.caisseDevant).toBe(caisse.nom)
  const avant = partie.etat.arme.portees[0]!.reserve
  const debut = jouer(partie, OUVERTURE.duree - 0.1, { interagir: true })
  expect(debut.filter((e) => e.type === 'force')).toHaveLength(1)
  expect([caisse.ouverte, caisse.force > 0.9]).toEqual([false, true])
  const pris = (vus: Evenement[]) => vus.filter((e) => e.type === 'descelle' || e.type === 'butin')
  // Tenue bien après l'ouverture, puis lâchée : le contenu attend.
  expect(pris(jouer(partie, 2, { interagir: true }))).toEqual([{ type: 'descelle', caisse: caisse.nom }])
  expect(pris(jouer(partie, 1))).toEqual([])
  expect(caisse).toMatchObject({ ouverte: true, reste: 1 })
  expect(partie.etat.arme.portees[0]!.reserve).toBe(avant)
  // Une pièce en main, l'appui ne prend rien non plus.
  expect(pris(jouer(partie, PAS, { interagir: true, apercu: { lacet: 0 } }))).toEqual([])
  jouer(partie, PAS)
  expect(pris(jouer(partie, PAS, { interagir: true }))).toEqual([{ type: 'butin', caisse: caisse.nom, contenu: 'munitions', combien: 1 }])
  const apres = partie.etat.arme.portees[0]!.reserve
  expect(apres).toBeGreaterThan(avant)
  jouer(partie, 4, { interagir: true })
  jouer(partie, PAS)
  jouer(partie, PAS, { interagir: true })
  expect(partie.etat.arme.portees[0]!.reserve).toBe(apres)
  expect(caisse).toMatchObject({ ouverte: true, reste: 0 })
  partie.liberer()
})

test('un appui ne prend qu’une chose : le tas d’abord, puis le contenu de la caisse ; la touche gardée tenue ne prend plus rien', async () => {
  const { partie, caisse } = await auPiedDe('mine')
  const { etat } = partie
  jouer(partie, 3.2, { interagir: true })
  jouer(partie, PAS)
  etat.materiaux = [{ nom: 't', sorte: 'bois', ...devant(caisse.volume) }]
  jouer(partie, 1, { interagir: true })
  expect([etat.poches.bois, etat.kitsMine, caisse.reste]).toEqual([1, 0, 1])
  jouer(partie, PAS)
  jouer(partie, PAS, { interagir: true })
  expect([etat.poches.bois, etat.kitsMine, caisse.reste]).toEqual([1, 1, 0])
  partie.liberer()
})

test('relâcher, s’éloigner, tirer, frapper, poser ou recevoir un coup fait reprendre du début, sans rien perdre', async () => {
  const { partie, caisse } = await auPiedDe('soins', { kits: 1, seconde: 'assaut' })
  for (const geste of [{}, { interagir: true, tir: true }, { interagir: true, frapper: true }, { interagir: true, lancer: true }, { interagir: true, apercu: { lacet: 0 } }] satisfies Partial<Commandes>[]) {
    jouer(partie, 2, { interagir: true })
    expect(caisse.force).toBeGreaterThan(0.3)
    jouer(partie, PAS, geste)
    expect(caisse, JSON.stringify(geste)).toMatchObject({ force: 0, ouverte: false })
    jouer(partie, 1.5)
  }
  // Il s'éloigne, dos à elle, la touche toujours tenue.
  const lacet = caisse.volume.lacet! + Math.PI
  jouer(partie, 1, { interagir: true, avant: 1, lacet })
  expect([partie.etat.caisseDevant, caisse.force, caisse.ouverte]).toEqual([null, 0, false])
  partie.liberer()

  // Une goule au contact : chaque coup reçu fait recommencer, et la caisse reste scellée.
  const { volume } = caisse
  const { x, z, pieds } = devant(volume)
  const attaque = await creerPartie({ decor: XIGUAN, depart: { x, z, pieds }, ennemis: [{ type: 'goule', x: x + Math.cos(volume.lacet!), z: z - Math.sin(volume.lacet!), pieds }] })
  const la = attaque.etat.caisses.find((c) => c.nom === caisse.nom)!
  let coups = 0
  for (let n = 0; n < 20 / PAS && coups < 2 && !la.ouverte; n++) {
    attaque.avancer({ ...COMMANDES_NEUTRES, interagir: true })
    if (!attaque.etat.evenements.some((e) => e.type === 'coup')) continue
    coups++
    expect(la.force).toBe(0)
  }
  expect(coups).toBe(2)
  attaque.liberer()

  // Sa propre grenade à ses pieds aussi : la touche tenue sans arrêt, il ne l'ouvre que trois secondes après l'explosion.
  const souffle = await creerPartie({ decor: XIGUAN, depart: { x, z, pieds }, ennemis: [] })
  const elle = souffle.etat.caisses.find((c) => c.nom === caisse.nom)!
  jouer(souffle, PAS, { lancer: true, tangage: -1.5 })
  let depuis: number | null = null
  for (let n = 0; n < 12 / PAS && !elle.ouverte; n++) {
    souffle.avancer({ ...COMMANDES_NEUTRES, interagir: true, tangage: -1.5 })
    if (depuis !== null) depuis++
    if (souffle.etat.evenements.some((e) => e.type === 'explosion' && e.degats > 0)) depuis = 0
  }
  expect(depuis).toBeGreaterThanOrEqual(OUVERTURE.duree / PAS - 1)
  expect(elle.ouverte).toBe(true)
  souffle.liberer()
})

test('ce qui ne rentre pas y reste : la vie pleine laisse les soins, blessé un appui les prend ; de même une grenade', async () => {
  const appuyer = (partie: Partie) => [jouer(partie, PAS), jouer(partie, PAS, { interagir: true })]
  const soins = await auPiedDe('soins')
  jouer(soins.partie, 3.2, { interagir: true })
  appuyer(soins.partie)
  expect(soins.caisse).toMatchObject({ ouverte: true, reste: CONTENUS.soins })
  soins.partie.etat.vie -= 10
  jouer(soins.partie, 1)
  expect(soins.caisse.reste).toBe(CONTENUS.soins)
  appuyer(soins.partie)
  expect([soins.partie.etat.vie, soins.caisse.reste]).toEqual([soins.partie.etat.vieMax, CONTENUS.soins - 10])
  soins.partie.etat.vie -= 60
  appuyer(soins.partie)
  expect([soins.partie.etat.vieMax - soins.partie.etat.vie, soins.caisse.reste]).toEqual([30, 0])
  soins.partie.liberer()

  const grenades = await auPiedDe('grenades')
  grenades.partie.etat.reserveDeGrenades = 4
  jouer(grenades.partie, 3.2, { interagir: true })
  appuyer(grenades.partie)
  expect([grenades.partie.etat.reserveDeGrenades, grenades.caisse.reste]).toEqual([4, 1])
  grenades.partie.etat.reserveDeGrenades = 3
  appuyer(grenades.partie)
  expect([grenades.partie.etat.reserveDeGrenades, grenades.caisse.reste]).toEqual([4, 0])
  grenades.partie.liberer()

  const mine = await auPiedDe('mine')
  jouer(mine.partie, 3.2, { interagir: true })
  expect(mine.partie.etat.kitsMine).toBe(0)
  appuyer(mine.partie)
  expect(mine.partie.etat.kitsMine).toBe(1)
  mine.partie.liberer()
})

test('au village, la vie pleine donne les soins au compagnon blessé : la caisse se vide de ce qu’il reçoit', async () => {
  const graine = [1, 2, 3, 4, 5, 6, 7, 8].find((g) => Object.values(remplirLesCaisses(VILLAGE.caisses!, creerHasard(g ^ 0x5ce11e))).includes('soins'))!
  const sorts = remplirLesCaisses(VILLAGE.caisses!, creerHasard(graine ^ 0x5ce11e))
  const nom = Object.keys(sorts).find((n) => sorts[n] === 'soins')!
  const partie = await creerPartie({ decor: VILLAGE, ennemis: [], graine, depart: devant(VILLAGE.caisses![nom]!.volume) })
  const caisse = partie.etat.caisses.find((c) => c.nom === nom)!
  jouer(partie, 0.2)
  jouer(partie, 3.2, { interagir: true })
  jouer(partie, PAS)
  const compagnon = partie.etat.lagune!.compagnon
  expect([caisse.ouverte, compagnon.etape]).toEqual([true, 'suit'])
  compagnon.vie = 0.9
  jouer(partie, PAS, { interagir: true })
  expect([caisse.reste, compagnon.vie]).toEqual([expect.closeTo(CONTENUS.soins - 10), 1])
  jouer(partie, PAS)
  jouer(partie, PAS, { interagir: true })
  expect(caisse.reste).toBeCloseTo(CONTENUS.soins - 10)
  partie.liberer()
})

test('aucune ne s’ouvre à travers un mur : de partout où elle est à portée de main, rien n’est entre elle et le joueur', async () => {
  const physique = await creerPhysique(XIGUAN.paves, XIGUAN.depart)
  const { devant: aPortee } = creerCaisses(XIGUAN.caisses, 1)
  for (const [nom, { volume: { centre: [cx, , cz], taille, lacet = 0 } }] of CAISSES) {
    let vues = 0
    for (let x = cx - 2; x <= cx + 2; x += 0.1) for (let z = cz - 2; z <= cz + 2; z += 0.1) {
      if (aPortee({ x, z, pieds: 4.5 })?.nom !== nom || physique.encombre({ centre: [x, 5.5, z], taille: [0.6, 1.8, 0.6] })) continue
      // Vers le devant du couvercle.
      const v = [cx + (Math.sin(lacet) * taille[2]) / 2 - x, cz + (Math.cos(lacet) * taille[2]) / 2 - z] as const
      const loin = Math.hypot(...v)
      expect(physique.lancerRayon([x, 5.2, z], [v[0] / loin, 0, v[1] / loin], loin), `${nom} depuis ${x.toFixed(1)} ; ${z.toFixed(1)}`).toBeNull()
      vues++
    }
    expect(vues, nom).toBeGreaterThan(100)
  }
  // De la terrasse de l'auberge, collé au mur derrière elle.
  expect(aPortee({ x: 91.88, z: 65.61, pieds: 4.5 })).toBeUndefined()
  physique.liberer()
})

test('elle arrête le joueur et les balles, sans barrer le passage ni faire un perchoir imprenable', async () => {
  const [, { volume }] = CAISSES[0]!
  const depart = devant(volume)
  const partie = await creerPartie({ decor: XIGUAN, depart, ennemis: [] })
  jouer(partie, 1, { avant: 1, lacet: volume.lacet! })
  expect(distanceAuVolume(partie.etat.joueur, volume)).toBeGreaterThan(0.2)
  partie.liberer()
  // Perché dessus, le joueur se fait frapper.
  const [x, , z] = volume.centre
  const perche = await creerPartie({ decor: XIGUAN, depart: { x, z, pieds: volume.centre[1] + volume.taille[1] / 2 }, ennemis: [{ type: 'goule', x: 24, z: 56, pieds: 4.5 }] })
  expect(jouer(perche, 12).some((e) => e.type === 'coup')).toBe(true)
  expect(perche.etat.joueur.pieds).toBeCloseTo(5.1, 1)
  perche.liberer()
})
