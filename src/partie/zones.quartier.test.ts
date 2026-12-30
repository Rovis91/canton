// Le quartier qui s'ouvre zone par zone (#113) : ce qui est joignable, ce qui reste fermé, et ce qui ouvre. Les prix et les places se lisent dans xiguan.ts.
import { afterAll, expect, test } from 'vitest'
import { AU_MOINS } from './apparition.ts'
import { garnir } from './caisses.ts'
import { distanceAuVolume, type Volume } from './decor.ts'
import { DECORS } from './decors.ts'
import { composerVague, sansDegat } from './difficulte.ts'
import { creerNavigation } from './navigation.ts'
import { COUPS, creerOuvertures, zoneEn } from './ouvertures.ts'
import { COMMANDES_NEUTRES, HAUTEUR_YEUX, creerPartie, type Commandes, type Evenement, type Partie } from './partie.ts'
import { creerHasard, enPas } from './pas.ts'
import { creerPhysique } from './physique.ts'
import { PREMIERS } from './vagues.ts'
import { XIGUAN } from './xiguan.ts'

const { B } = DECORS.xiguan.difficultes
const ZONES = Object.entries(XIGUAN.zones!)
const DERNIERE = Math.max(...ZONES.map(([, { vague }]) => vague))
const PANIER = { x: 62, y: 0, z: 8 }
const navigation = await creerNavigation(XIGUAN)
afterAll(() => navigation.liberer())

let partie: Partie | undefined
const jouer = (pas: number, commandes: Partial<Commandes> = {}) => {
  const vus: Evenement[] = []
  for (let n = 0; n < pas; n++) {
    partie!.avancer({ ...COMMANDES_NEUTRES, ...commandes })
    vus.push(...partie!.etat.evenements)
  }
  return vus
}

test('à chaque étape, toute place ouverte se joint à pied depuis le panier, et aucune n’est dans une zone fermée ni dans un barrage', () => {
  for (let vague = 1; vague <= DERNIERE; vague++) {
    const ouvertures = creerOuvertures(XIGUAN, vague)
    expect([...ouvertures.etat.zones].sort(), `vague ${vague}`).toEqual(ZONES.filter(([, z]) => z.vague <= vague).map(([nom]) => nom).sort())
    navigation.barrer(ouvertures.absents())
    const { places } = navigation
    expect(places.length, `vague ${vague}`).toBeGreaterThan(100)
    const ailleurs = places.filter((p) => !ouvertures.etat.zones.has(zoneEn(XIGUAN, { x: p.x, z: p.z, pieds: p.y }) ?? '') && !surUnPassage(p))
    expect(ailleurs, `vague ${vague}, hors des zones ouvertes`).toEqual([])
    expect(places.filter((p) => ouvertures.absents().some((v) => dans(p, v))), `vague ${vague}, dans un barrage`).toEqual([])
    expect(places.filter((p) => navigation.chemin(p, PANIER) === null), `vague ${vague}, sans chemin`).toEqual([])
  }
})
const dans = (p: { x: number; y: number; z: number }, v: Volume) => distanceAuVolume(p, v) === 0 && Math.abs(p.y - v.centre[1]) < v.taille[1] / 2
/** Un pont n'est d'aucune zone. */
const surUnPassage = (p: { x: number; y: number; z: number }) => Object.values(XIGUAN.passages!).some(({ volume }) => distanceAuVolume(p, volume) < 2.5 && p.y > 4)

test('une fermeture ne tombe que si ses deux zones sont ouvertes', () => {
  const ouvertures = creerOuvertures(XIGUAN)
  // L'auberge, ouverte en avance par le joueur qui y met le pied pendant la vague 1 : la place reste fermée.
  expect(ouvertures.avancer(1, 'auberge')).toMatchObject({ zones: ['auberge'], tombees: [], parJoueur: true })
  for (const f of ouvertures.etat.fermetures) expect(f.etat === 'ouverte', f.nom).toBe(XIGUAN.fermetures![f.nom]!.entre.every((z) => ouvertures.etat.zones.has(z)))
})

test('la halle s’ouvre à la deuxième vague, après les coups ; rien n’apparaît avant', async () => {
  const vide = { goules: 0, brutes: 0, cadence: 0.1 }
  partie = await creerPartie({ decor: XIGUAN, difficulte: { ...sansDegat(B), vagues: [vide, { ...vide, goules: 3 }] } })
  expect([...partie.etat.ouvertures.zones]).toEqual(['quai'])
  jouer(enPas(0.6), { ecourter: true })
  expect(partie.etat).toMatchObject({ vague: 1, moment: 'intermede' })
  const fendues = () => partie!.etat.ouvertures.fermetures.filter((f) => f.etat === 'fendue').map((f) => XIGUAN.fermetures![f.nom]!.entre)
  expect(new Set(fendues().flat())).toEqual(new Set(['quai', 'halle']))
  const debut = jouer(enPas(0.6), { ecourter: true })
  expect(debut).toContainEqual(expect.objectContaining({ type: 'zone', etape: 'coups', zones: ['halle'] }))
  expect(partie.etat.ennemis).toEqual([])
  const suite = jouer(enPas(COUPS))
  expect(suite).toContainEqual(expect.objectContaining({ type: 'zone', etape: 'ouverte', de: 'vague', zones: ['halle'] }))
  jouer(enPas(2))
  expect(partie.etat.ennemis.length).toBeGreaterThan(0)
  partie.liberer()
})

test('de l’intérieur, au calme, la touche tenue ouvre la zone pour la partie ; de dehors, rien', () => {
  const ouvertures = creerOuvertures(XIGUAN, 2)
  // La porte principale du marché : la halle au nord, ouverte ; le marché au sud.
  const [nom, { volume: { centre: [x, , z] } }] = Object.entries(XIGUAN.fermetures!).find(([, f]) => f.sorte === 'volets' && f.entre.includes('marche') && f.entre.includes('halle'))!
  const [dehors, dedans] = [{ x, z: z - 1.2, pieds: 0 }, { x, z: z + 1.2, pieds: 0 }]
  expect([dehors, dedans].map((p) => zoneEn(XIGUAN, p))).toEqual(['halle', 'marche'])
  expect(ouvertures.devant(dehors, 'halle', true)).toBeNull()
  expect(ouvertures.devant(dedans, 'marche', false)).toBeNull()
  const devant = ouvertures.devant(dedans, 'marche', true)
  expect(devant).toMatchObject({ sorte: 'fermeture', objet: { nom } })
  let tombees: string[] | undefined
  for (let n = 0; n < enPas(4) && !tombees; n++) tombees = ouvertures.forcer(devant, true, 'marche', 2)?.tombees
  expect(tombees).toContain(nom)
  expect([...ouvertures.etat.zones].sort()).toEqual(['halle', 'marche', 'quai'])
  // Celle qui donne sur une zone encore fermée tient.
  expect(tombees!.every((f) => XIGUAN.fermetures![f]!.entre.every((zone) => ['halle', 'marche', 'quai'].includes(zone)))).toBe(true)
})

test('aucune zone fermée n’abrite : la vague lancée, celle où se tient le joueur cède aussitôt', async () => {
  partie = await creerPartie({ decor: XIGUAN, difficulte: sansDegat(B), depart: { x: 60, z: 60 } })
  expect(jouer(enPas(0.6), { ecourter: true })).toContainEqual(expect.objectContaining({ type: 'zone', etape: 'ouverte', de: 'joueur', zones: ['marche'] }))
  partie.liberer()
})

test('au calme, une fermeture arrête le joueur ; ouverte, il passe', async () => {
  const [nom, { volume: { centre: [x, , z] } }] = Object.entries(XIGUAN.fermetures!).find(([, f]) => f.sorte === 'porte' && f.entre.includes('quai') && f.entre.includes('halle'))!
  for (const ouvert of [undefined, true as const]) {
    partie = await creerPartie({ decor: XIGUAN, difficulte: B, depart: { x, z: z - 3 }, ...(ouvert && { ouvert }) })
    jouer(enPas(3), { avant: 1, sprint: true, lacet: Math.PI })
    expect(partie.etat.joueur.z > z, `${nom}, ouvert : ${ouvert}`).toBe(!!ouvert)
    partie.liberer()
  }
})

test.for(Object.entries(DECORS.xiguan.difficultes))('vague 1, préréglage %s : les morts du quai se relèvent après la cloche, autant que la table, et la vague finit', async ([, difficulte]) => {
  const combien = composerVague(difficulte, 1).ennemis.length
  expect([2, 3]).toContain(combien)
  partie = await creerPartie({ decor: XIGUAN, difficulte: sansDegat(difficulte), depart: { x: XIGUAN.cloche!.centre[0], z: XIGUAN.cloche!.centre[2] - 1.2 } })
  const { etat } = partie
  expect(etat.gisants).toHaveLength(combien)
  for (const g of etat.gisants) {
    expect(zoneEn(XIGUAN, g)).toBe('quai')
    expect(Math.hypot(g.x - etat.joueur.x, g.z - etat.joueur.z)).toBeGreaterThan(20)
  }
  const la = etat.gisants.map(({ x, z }) => ({ x, z }))
  jouer(enPas(5))
  expect(etat.ennemis).toEqual([])
  // Un coup de mailloche dans la cloche, du côté de l'eau.
  expect(jouer(2, { frapper: true, lacet: Math.PI })).toContainEqual(expect.objectContaining({ type: 'gong', cloche: true }))
  expect(etat).toMatchObject({ vague: 1, moment: 'vague' })
  const nes: { x: number; z: number }[] = []
  for (let n = 0; n < enPas(12); n++) {
    partie.avancer(COMMANDES_NEUTRES)
    for (const e of etat.ennemis) nes[e.id] ??= { x: e.x, z: e.z }
  }
  expect(nes).toHaveLength(combien)
  for (const [i, ou] of nes.entries()) expect(Math.hypot(ou.x - la[i]!.x, ou.z - la[i]!.z)).toBeLessThan(0.6)
  expect(etat.gisants).toEqual([])
  for (let n = 0; n < enPas(120) && etat.moment === 'vague'; n++) partie.avancer({ ...COMMANDES_NEUTRES, frapper: n % 2 === 0, ...versLePlusProche() })
  expect(etat).toMatchObject({ moment: 'intermede', vague: 1 })
  partie.liberer()
})
const versLePlusProche = () => {
  const { joueur, ennemis } = partie!.etat
  const [e] = ennemis.toSorted((a, b) => Math.hypot(a.x - joueur.x, a.z - joueur.z) - Math.hypot(b.x - joueur.x, b.z - joueur.z))
  return e ? { lacet: Math.atan2(joueur.x - e.x, joueur.z - e.z) } : {}
}

test.for(Object.entries(DECORS.xiguan.difficultes))('vagues 3 et 4, préréglage %s : une brute et un ou deux échafaudeurs', ([, difficulte]) => {
  for (const numero of [3, 4]) {
    const types = composerVague(difficulte, numero).ennemis.map((e) => e.type)
    expect(types.filter((t) => t === 'brute')).toHaveLength(1)
    expect([1, 2]).toContain(types.filter((t) => t === 'echafaudeur').length)
  }
})

test('à chaque vague qui ouvre une zone, ses premiers ennemis y naissent, la brute en tête', async () => {
  for (let vague = 2; vague <= DERNIERE; vague++) {
    const [neuve] = ZONES.find(([, z]) => z.vague === vague)!
    // Une seule vague, qui se croit la bonne : les zones d'avant sont ouvertes.
    partie = await creerPartie({ decor: XIGUAN, difficulte: { ...sansDegat(B), vagues: [{ goules: 6, brutes: vague === 3 ? 1 : 0, cadence: 0.2 }] }, ouvert: vague - 1 })
    partie.etat.vague = vague - 1
    const nes: { type: string; zone: string | null }[] = []
    for (let n = 0; n < enPas(15) && nes.length < 4; n++) {
      partie.avancer({ ...COMMANDES_NEUTRES, ecourter: n < enPas(0.6) })
      for (const e of partie.etat.ennemis) nes[e.id] ??= { type: e.type, zone: zoneEn(XIGUAN, e) }
    }
    expect(nes.slice(0, PREMIERS).map((e) => e.zone), `vague ${vague}`).toEqual(Array(PREMIERS).fill(neuve))
    if (vague === 3) expect(nes[0]!.type).toBe('brute')
    partie.liberer()
  }
})

/** Tous les 3 m du sol ouvert où se tenir, étages compris : les places d'où un ennemi peut venir sans être vu existent partout (critère 3). */
test('à chaque étape, où que soit le joueur, une place cachée à plus de 20 m l’attend', { tags: ['long'], timeout: 240_000 }, async () => {
  const physique = await creerPhysique(garnir(XIGUAN).paves, XIGUAN.depart, [])
  const rangs = Object.fromEntries(Object.entries(XIGUAN.fermetures!).map(([nom, f]) => [nom, physique.ajouter(f.volume, 'mur')]))
  const nus: string[] = []
  for (let vague = 2; vague <= DERNIERE; vague++) {
    const ouvertures = creerOuvertures(XIGUAN, vague)
    for (const [nom, rang] of Object.entries(rangs)) physique.barricade(rang, ouvertures.debout(nom))
    navigation.barrer(ouvertures.absents())
    const { places } = navigation
    const vus = new Set<string>()
    for (const p of places) {
      const case3 = `${Math.floor(p.x / 3)} ${Math.floor(p.z / 3)} ${Math.round(p.y)}`
      if (vus.has(case3)) continue
      vus.add(case3)
      const cachee = (q: { x: number; y: number; z: number }) => {
        const [dx, dy, dz] = [q.x - p.x, q.y + 1 - (p.y + HAUTEUR_YEUX), q.z - p.z]
        const loin = Math.hypot(dx, dy, dz)
        return Math.hypot(dx, dz) > AU_MOINS && physique.lancerRayon([p.x, p.y + HAUTEUR_YEUX, p.z], [dx / loin, dy / loin, dz / loin], loin, 'murs') !== null
      }
      if (!places.some(cachee)) nus.push(`vague ${vague} : ${p.x.toFixed(1)} ; ${p.z.toFixed(1)} ; ${p.y.toFixed(1)}`)
    }
  }
  physique.liberer()
  expect(nus).toEqual([])
})

// --- Personne n'entre avant l'heure (critère 2) : à l'élan, en sautant, accroupi, du haut d'une pièce posée, d'un étage ---

const debout = Object.values(XIGUAN.passages!)
/** Les trois entrées par le haut, voulues : là, on saute. */
const parLeHaut = (p: { x: number; z: number; pieds: number }) => p.pieds > 3 && debout.some(({ volume }) => distanceAuVolume(p, volume) < 2.5)
/** Joue ces commandes et rend l'endroit où le joueur est entré dans une zone fermée, ou monté là où il n'y a pas de sol du plan ; null sinon. */
async function forcer(vague: number, depart: { x: number; z: number; pieds: number }, pas: number, commandes: (n: number) => Partial<Commandes>) {
  const essai = await creerPartie({ decor: XIGUAN, difficulte: B, depart, ouvert: vague })
  const { etat } = essai
  let [entree, ailleurs]: [string | null, number] = [null, 0]
  for (let n = 0; n < pas && !entree; n++) {
    const avant = etat.joueur
    essai.avancer({ ...COMMANDES_NEUTRES, ...commandes(n) })
    if (parLeHaut(avant)) break
    const zone = zoneEn(XIGUAN, etat.joueur)
    ailleurs = zone === null && etat.joueur.auSol ? ailleurs + 1 : 0
    if ((zone && !etat.ouvertures.zones.has(zone)) || ailleurs > 30)
      entree = `vague ${vague}, de ${[depart.x, depart.z, depart.pieds].map((v) => v.toFixed(1))} à ${[etat.joueur.x, etat.joueur.z, etat.joueur.pieds].map((v) => v.toFixed(1))} : ${zone ?? 'hors du plan'}`
  }
  essai.liberer()
  return entree
}

test('aucune fermeture ni aucun éboulement ne se franchit, accroupi, à l’élan, en sautant, ni du haut d’une pièce', { tags: ['long'], timeout: 240_000 }, async () => {
  const entrees: string[] = []
  for (const [nom, { volume: { centre: [x, y, z], taille }, dessus, entre }] of Object.entries(XIGUAN.fermetures!)) {
    const enX = taille[0] > taille[2]
    const [long, sol] = [enX ? taille[0] : taille[2], y - taille[1] / 2 > 3 ? 4.5 : 0]
    const vague = Math.max(...entre.map((zone) => XIGUAN.zones![zone]!.vague)) - 1
    // Du haut d'une pièce de 3 m : le haut de son saut dans une rue ; dans une porte, la tête au plafond.
    for (const cote of [-1, 1]) for (const part of [-0.4, 0, 0.4]) for (const geste of ['saut', 'accroupi', 'piece'] as const) {
      const la = { x: enX ? x + part * long : x + cote * 2.2, z: enX ? z + cote * 2.2 : z + part * long, pieds: geste !== 'piece' ? sol : dessus ? 3.9 : y + taille[1] / 2 - 1.95 }
      const zone = zoneEn(XIGUAN, { ...la, pieds: sol })
      if (!zone || XIGUAN.zones![zone]!.vague > vague) continue
      const lacet = enX ? (cote > 0 ? 0 : Math.PI) : cote > 0 ? Math.PI / 2 : -Math.PI / 2
      const entree = await forcer(vague, la, enPas(2.5), () => ({ avant: 1, sprint: geste !== 'accroupi', accroupi: geste === 'accroupi', saut: geste !== 'accroupi', lacet }))
      if (entree) entrees.push(`${nom}, ${geste} : ${entree}`)
    }
  }
  expect(entrees).toEqual([])
})

test('à chaque étape, des courses et des sauts au hasard, de partout, étages compris, ne mènent dans aucune zone fermée', { tags: ['long'], timeout: 240_000 }, async () => {
  const hasard = creerHasard(113)
  const entrees: string[] = []
  for (let vague = 1; vague < DERNIERE; vague++) {
    navigation.barrer(creerOuvertures(XIGUAN, vague).absents())
    const { places } = navigation
    for (let n = 0; n < 40; n++) {
      const p = places[Math.floor(hasard() * places.length)]!
      let lacet = 0
      const entree = await forcer(vague, { x: p.x, z: p.z, pieds: p.y + 0.05 }, enPas(8), (pas) => {
        if (pas % 80 === 0) lacet = 2 * Math.PI * hasard()
        return { avant: 1, sprint: true, saut: true, lacet }
      })
      if (entree) entrees.push(entree)
    }
  }
  expect(entrees).toEqual([])
})
