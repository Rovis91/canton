// Le quartier qui s'ouvre zone par zone (#113) : ce qui est joignable, ce qui reste fermé, et ce qui ouvre. Les prix et les places se lisent dans xiguan.ts.
import { AFFICHES, COLLAGE } from '../objets/fermetures.ts'
import { afterAll, expect, test } from 'vitest'
import { ARTICLES } from './achats.ts'
import { AU_MOINS } from './apparition.ts'
import { PISTOLET } from './arme.ts'
import { garnir } from './caisses.ts'
import { distanceAuVolume, type Volume } from './decor.ts'
import { DECORS } from './decors.ts'
import { repandre } from './materiaux.ts'
import { composerVague, sansDegat } from './difficulte.ts'
import { creerNavigation } from './navigation.ts'
import { ACCES } from './scelles.ts'
import { COUPS, SANS_LUI, creerOuvertures, zoneEn } from './ouvertures.ts'
import { COMMANDES_NEUTRES, HAUTEUR_YEUX, creerPartie, type Commandes, type Evenement, type Partie } from './partie.ts'
import { creerHasard, enPas } from './pas.ts'
import { creerPhysique } from './physique.ts'
import { PREMIERS } from './vagues.ts'
import { XIGUAN } from './xiguan.ts'
import { PASSAGES as NOMS_DES_PASSAGES } from '../interface/textes.ts'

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

test('une percée ne tombe que si ses deux zones sont ouvertes ; une porte barrée ou une rue murée, jamais d’elle-même ; chaque zone a une seule percée', () => {
  const ouvertures = creerOuvertures(XIGUAN)
  // L'auberge, ouverte en avance par le joueur qui y met le pied pendant la vague 1 : la place reste fermée.
  expect(ouvertures.avancer(1, 'auberge')).toMatchObject({ zones: ['auberge'], tombees: [], parJoueur: true })
  for (const essai of [ouvertures, creerOuvertures(XIGUAN, DERNIERE)])
    for (const f of essai.etat.fermetures) {
      const { mode, entre } = XIGUAN.fermetures![f.nom]!
      expect(f.etat === 'ouverte', f.nom).toBe(mode === 'percee' && entre.every((z) => essai.etat.zones.has(z)))
    }
  for (const [nom, { vague }] of ZONES) if (vague > 1) expect(Object.values(XIGUAN.fermetures!).filter((f) => f.mode === 'percee' && f.entre[1] === nom), nom).toHaveLength(1)
})

test('la halle s’ouvre à la deuxième vague : ils poussent derrière la porte, qui tombe quand le joueur la regarde, et ils en sortent', async () => {
  const vide = { goules: 0, brutes: 0, cadence: 0.1 }
  const { centre: [x, , z] } = XIGUAN.fermetures!.halleNord!.volume
  partie = await creerPartie({ decor: XIGUAN, difficulte: { ...sansDegat(B), vagues: [vide, { ...vide, goules: 4 }] }, depart: { x, z: z - 9 } })
  expect([...partie.etat.ouvertures.zones]).toEqual(['quai'])
  jouer(enPas(0.6), { ecourter: true })
  expect(partie.etat).toMatchObject({ vague: 1, moment: 'intermede' })
  expect(partie.etat.ouvertures.fermetures.filter((f) => f.etat === 'fendue').map((f) => f.nom)).toEqual(['halleNord'])
  expect(jouer(enPas(0.6), { ecourter: true })).toContainEqual(expect.objectContaining({ type: 'zone', etape: 'coups', zones: ['halle'] }))
  expect(partie.etat.ouvertures.cogne).toBe('halleNord')
  // Déjà là, derrière, dans la halle.
  expect(partie.etat.ennemis).toHaveLength(4)
  // Il regarde l'eau : les coups reprennent, la porte tient et personne ne passe.
  const ailleurs = jouer(enPas(3 * COUPS))
  expect(ailleurs.filter((e) => e.type === 'zone').map((e) => e.type === 'zone' && e.etape)).toEqual(['coups', 'coups', 'coups'].slice(0, ailleurs.filter((e) => e.type === 'zone').length))
  expect(ailleurs.some((e) => e.type === 'zone' && e.etape === 'ouverte')).toBe(false)
  for (const e of partie.etat.ennemis) {
    expect(zoneEn(XIGUAN, e)).toBe('halle')
    expect(Math.hypot(e.x - x, e.z - z)).toBeLessThan(8)
  }
  // Il se retourne : elle tombe, et ils sortent.
  expect(jouer(3, { lacet: Math.PI })).toContainEqual(expect.objectContaining({ type: 'zone', etape: 'ouverte', de: 'vague', zones: ['halle'], fermetures: ['halleNord'] }))
  expect(partie.etat.ouvertures.cogne).toBeNull()
  jouer(enPas(3), { lacet: Math.PI })
  expect(partie.etat.ennemis.some((e) => e.z < z - 1)).toBe(true)
  partie.liberer()
})

test.for(ZONES.filter(([, { vague }]) => vague > 1))('percée de %s : le nez dessus, à son bout comme en son milieu, il la fait tomber ; d’ici là, ceux qu’elle enferme restent contre elle', { timeout: 30_000 }, async ([zone, { vague }]) => {
  const [, f] = Object.entries(XIGUAN.fermetures!).find(([, { mode, entre }]) => mode === 'percee' && entre[1] === zone)!
  const { centre: [x, y, z], taille } = f.volume
  const enX = taille[0] >= taille[2]
  const difficulte = { ...sansDegat(B), vagues: B.vagues.map(() => ({ goules: 4, brutes: 1, cadence: 0.1 })) }
  // L'escalier du canal est plus étroit que son palier.
  for (const bout of [0, zone === 'etage' ? 0.15 : 0.35]) {
    // Du côté ouvert, à deux mètres.
    const depart = [-1, 1].map((s) => (enX ? { x: x + bout * taille[0], z: z + s * (taille[2] / 2 + 2) } : { x: x + s * (taille[0] / 2 + 2), z: z + bout * taille[2] })).map((p) => ({ ...p, pieds: y - taille[1] / 2 })).find((p) => zoneEn(XIGUAN, p) === f.entre[0])!
    const lacet = enX ? (depart.z > z ? 0 : Math.PI) : depart.x > x ? Math.PI / 2 : -Math.PI / 2
    partie = await creerPartie({ decor: XIGUAN, difficulte, depart, ouvert: vague - 1 })
    partie.etat.vague = vague - 1
    // Le dos tourné, le temps qu'ils se pressent.
    for (let n = 0; n < 60 && !partie.etat.ouvertures.cogne; n++) jouer(1, { ecourter: true, lacet: lacet + Math.PI })
    jouer(enPas(6), { lacet: lacet + Math.PI })
    expect(partie.etat.ouvertures.cogne, `${bout}`).not.toBeNull()
    expect(partie.etat.compteurs.coupsRecus).toBe(0)
    for (const e of partie.etat.ennemis) expect(Math.hypot(e.x - x, e.z - z), `${bout}, ${e.type}`).toBeLessThan(6)
    expect(jouer(5, { lacet }).some((e) => e.type === 'zone' && e.etape === 'ouverte'), `${bout}`).toBe(true)
    partie.liberer()
  }
})

test('il entre par le haut pendant les coups : la percée tombe, plus rien ne cogne, et la vague continue', () => {
  const ouvertures = creerOuvertures(XIGUAN, 5)
  ouvertures.annoncer(6)
  expect(ouvertures.etat.cogne).not.toBeNull()
  // Une porte barrée ouverte entre-temps ne fait cogner que ce qui va tomber.
  expect(ouvertures.aTomber().fermetures).toEqual([ouvertures.etat.cogne])
  expect(ouvertures.avancer(6, 'logements', false)).toMatchObject({ zones: ['logements'], parJoueur: true })
  expect([ouvertures.etat.cogne, ouvertures.enAttente()]).toEqual([null, false])
})

test('sans lui, la percée finit par tomber : la vague ne se bloque pas', async () => {
  const vide = { goules: 0, brutes: 0, cadence: 0.1 }
  partie = await creerPartie({ decor: XIGUAN, difficulte: { ...sansDegat(B), vagues: [vide, { ...vide, goules: 2 }] }, depart: { x: 12, z: 6 } })
  jouer(enPas(0.6), { ecourter: true })
  jouer(enPas(0.6), { ecourter: true })
  expect(jouer(enPas(SANS_LUI - 2)).some((e) => e.type === 'zone' && e.etape === 'ouverte')).toBe(false)
  expect(jouer(enPas(3))).toContainEqual(expect.objectContaining({ type: 'zone', etape: 'ouverte', de: 'vague' }))
  partie.liberer()
})

test('une porte barrée s’ouvre du côté de sa barre, à tout moment, et pour la partie ; une rue murée, jamais', () => {
  for (const [nom, { mode, cle, entre, volume: { centre: [x, y, z], taille } }] of Object.entries(XIGUAN.fermetures!)) {
    const ouvertures = creerOuvertures(XIGUAN, DERNIERE)
    const enX = taille[0] >= taille[2]
    const cotes = [-1, 1].map((s) => ({ x: x + (enX ? 0 : s * (taille[0] / 2 + 0.8)), z: z + (enX ? s * (taille[2] / 2 + 0.8) : 0), pieds: y - taille[1] / 2 }))
    for (const la of cotes) {
      const ici = zoneEn(XIGUAN, la)
      const devant = ouvertures.devant(la, ici, false)
      expect(devant?.objet.nom === nom, `${nom}, depuis ${ici}`).toBe(mode === 'barree' && ici === cle)
      if (!devant || mode !== 'barree') continue
      for (let n = 0; n < enPas(4) && ouvertures.debout(nom); n++) ouvertures.forcer(devant, true, ici, DERNIERE)
      expect(ouvertures.debout(nom), nom).toBe(false)
      ouvertures.finir(DERNIERE)
      expect(ouvertures.debout(nom), nom).toBe(false)
    }
    if (mode === 'barree') expect(entre).toContain(cle)
  }
})

test('une porte barrée montre sa barre et s’ouvre depuis la zone qu’on vient d’ouvrir ; chaque porte a son affiche à elle', () => {
  for (const [nom, { sorte, mode, cle, entre }] of Object.entries(XIGUAN.fermetures!)) if (sorte === 'porte' && mode === 'barree') expect(cle, nom).toBe(entre[1])
  expect(new Set(AFFICHES).size).toBe(AFFICHES.length)
  expect(Object.values(XIGUAN.fermetures!).filter((f) => f.sorte in COLLAGE).length).toBeLessThanOrEqual(AFFICHES.length)
})

test('rien ne se dresse là où une porte tombe : ni baril, ni tas, ni caisse', () => {
  const debout = Object.entries({ ...XIGUAN.bidons, ...XIGUAN.emplacements, ...Object.fromEntries(Object.entries(XIGUAN.caisses!).map(([nom, c]) => [nom, c.volume])) })
  for (const [porte, { sorte, mode, cle, entre, volume: { centre: [x, y, z], taille: [l, h, p] } }] of Object.entries(XIGUAN.fermetures!)) {
    if ((sorte !== 'porte' && sorte !== 'bambous') || mode === 'jamais') continue
    const enX = l > p
    const cote = [-1, 1].find((s) => zoneEn(XIGUAN, { x: x + (enX ? 0 : 1.5 * s), z: z + (enX ? 1.5 * s : 0), pieds: y - h / 2 }) !== (cle ?? entre[1]))!
    const [cx, cz] = [x + (enX ? 0 : (cote * h) / 2), z + (enX ? (cote * h) / 2 : 0)]
    for (const [nom, { centre, taille }] of debout) {
      if (Math.abs(centre[1] - taille[1] / 2 - (y - h / 2)) > 1) continue
      const dessous = Math.abs(centre[0] - cx) < ((enX ? l : h) + taille[0]) / 2 && Math.abs(centre[2] - cz) < ((enX ? h : p) + taille[2]) / 2
      expect(dessous, `${nom} sous ${porte}`).toBe(false)
    }
  }
})

test('dès qu’il est en haut, près du trou, et qu’il le regarde, la passerelle se montre', async () => {
  const { centre: [x, , z] } = XIGUAN.passages!.passerelle!.volume
  partie = await creerPartie({ decor: XIGUAN, difficulte: B, ouvert: 3, depart: { x, z: z - 10, pieds: 4.55 } })
  jouer(2, { lacet: Math.PI })
  expect(partie.etat.passageVu).toBe('passerelle')
  jouer(2)
  expect(partie.etat.passageVu).toBeNull()
  partie.liberer()
})

test('de l’intérieur, au calme, la touche tenue ouvre la zone pour la partie ; de dehors, rien', () => {
  const ouvertures = creerOuvertures(XIGUAN, 2)
  // La porte principale du marché : la halle au nord, ouverte ; le marché au sud.
  const [nom, { volume: { centre: [x, , z] } }] = Object.entries(XIGUAN.fermetures!).find(([, f]) => f.sorte === 'porte' && f.entre.includes('marche') && f.entre.includes('halle'))!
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

test('le bois : avant les ateliers, tout ramasser et ouvrir les égouts ne paie pas la passerelle ; avec eux, si ; et chaque zone atteinte par un passage paie le suivant', () => {
  const { passerelle, planche, pontDeLAuberge } = XIGUAN.passages! as Record<string, { bois: number }>
  const egouts = Object.values(XIGUAN.scelles!).filter(({ volume: { centre: [x, , z] } }) => ['quai', 'halle', 'entrepot'].includes(zoneEn(XIGUAN, { x, z, pieds: 0 })!)).length
  expect(egouts).toBe(2)
  for (let graine = 1; graine <= 100; graine++) {
    const tas = repandre(XIGUAN.materiaux!, creerHasard(graine))
    const bois = (...zones: string[]) => tas.filter((t) => t.sorte === 'bois' && zones.includes(zoneEn(XIGUAN, t)!)).reduce((n, t) => n + (t.lot ?? 1), 0)
    const avant = bois('quai', 'halle', 'entrepot')
    expect(avant + egouts * ACCES.materiaux, `graine ${graine}`).toBeLessThan(passerelle!.bois)
    expect(avant + bois('ateliers'), `graine ${graine}`).toBeGreaterThanOrEqual(passerelle!.bois)
    expect(bois('marche'), `graine ${graine}`).toBeGreaterThanOrEqual(planche!.bois)
    expect(bois('logements'), `graine ${graine}`).toBeGreaterThanOrEqual(pontDeLAuberge!.bois)
  }
})

test('la passerelle se fabrique touche tenue, avec assez de bois, et une goule la traverse', async () => {
  const { volume: { centre: [x, , z] }, bois } = XIGUAN.passages!.passerelle!
  const surLeToit = { x, z: 31.5, pieds: 4.55 }
  partie = await creerPartie({ decor: XIGUAN, difficulte: B, ouvert: 5, depart: surLeToit })
  const { etat } = partie
  etat.poches.bois = bois - 1
  jouer(enPas(4), { interagir: true })
  expect(etat.passageDevant).toMatchObject({ sorte: 'passage', nom: 'passerelle', manque: 1 })
  expect(etat.poches.bois).toBe(bois - 1)
  etat.poches.bois = bois
  jouer(1)
  expect(jouer(enPas(3.5), { interagir: true }).filter((e) => e.type === 'passage').map((e) => e.etape)).toEqual(['debut', 'fait'])
  expect(etat.poches.bois).toBe(0)
  jouer(enPas(1.6), { avant: 1, lacet: Math.PI })
  expect(etat.joueur.z, 'le joueur passe').toBeGreaterThan(z)
  expect(etat.joueur.pieds).toBeGreaterThan(4)
  partie.liberer()
  partie = await creerPartie({ decor: XIGUAN, difficulte: sansDegat(B), ouvert: true, depart: { x, z: 46, pieds: 4.55 }, ennemis: [{ type: 'goule', x, z: 27, pieds: 4.55 }] })
  const pas: number[] = []
  for (let n = 0; n < enPas(12); n++) {
    partie.avancer(COMMANDES_NEUTRES)
    const [goule] = partie.etat.ennemis
    if (goule && Math.abs(goule.x - x) < 1.5 && goule.z > 33 && goule.z < 41 && goule.pieds > 4) pas.push(goule.z)
  }
  expect(Math.max(...pas) - Math.min(...pas), 'la goule passe dessus').toBeGreaterThan(6)
  partie.liberer()
})

test('sans pistolet au départ, on frappe, on achète, on pose ; il se prend dans la halle ouverte, et le second met un pistolet dans chaque main', async () => {
  const { soldat, restaurant } = XIGUAN.pistolets!
  expect([zoneEn(XIGUAN, soldat!), zoneEn(XIGUAN, restaurant!)]).toEqual(['halle', 'restaurant'])
  partie = await creerPartie({ decor: XIGUAN, difficulte: B })
  const { arme } = partie.etat
  expect([arme.portees, partie.etat.pistolets.length]).toEqual([[], 2])
  // Tirer, viser, recharger, changer d'arme : rien, sans erreur.
  jouer(20, { tir: true, viser: true, recharger: true, prendre: 0 })
  expect([arme.vise, arme.recul]).toEqual([false, 0])
  expect(jouer(2, { frapper: true })).toContainEqual(expect.objectContaining({ type: 'corpsACorps' }))
  partie.avancer({ ...COMMANDES_NEUTRES, acheter: ARTICLES.panier.indexOf('munitions'), valider: true })
  expect(partie.etat.panier.enRoute).toEqual(['munitions'])
  partie.liberer()

  // Les balles reçues avant lui l'attendent ; puis il se prend d'un appui.
  const vide = { goules: 0, brutes: 0, cadence: 0.1 }
  const devant = (p: { x: number; z: number; pieds: number }) => ({ x: p.x - 1.3, z: p.z, pieds: p.pieds })
  partie = await creerPartie({ decor: XIGUAN, difficulte: { ...B, vagues: [vide] }, ouvert: 9, depart: devant(soldat!), kits: 1 })
  const { etat } = partie
  jouer(20, { apercu: { lacet: 0, sorte: 'barricade' }, tangage: -0.5 })
  jouer(enPas(2), { apercu: { lacet: 0, sorte: 'barricade' }, poser: true, tangage: -0.5, lacet: -Math.PI / 2 })
  expect(etat.kits, 'une barricade posée').toBe(0)
  jouer(1)
  expect(etat.pistoletDevant).toBe('soldat')
  expect(jouer(1, { interagir: true })).toContainEqual({ type: 'pistolet', nom: 'pistolet' })
  expect(etat.arme).toMatchObject({ enMain: 0, portees: [{ nom: 'pistolet', balles: PISTOLET.chargeur, reserve: soldat!.balles }] })
  expect(etat.pistolets.map((p) => p.nom)).toEqual(['restaurant'])
  partie.liberer()

  // Le second est sur une table : quelque part autour, à portée de main.
  for (let i = 0; i < 16 && !etat.arme.portees.some((p) => p.nom === 'paire'); i++) {
    const angle = (i * Math.PI) / 8
    partie = await creerPartie({ decor: XIGUAN, difficulte: B, ouvert: true, depart: { x: restaurant!.x + 1.5 * Math.sin(angle), z: restaurant!.z + 1.5 * Math.cos(angle), pieds: 0 } })
    expect(partie.etat.pistolets.map((p) => p.nom)).toEqual(['restaurant'])
    jouer(2)
    if (jouer(1, { interagir: true }).some((e) => e.type === 'pistolet')) etat.arme = partie.etat.arme
    partie.liberer()
  }
  expect(etat.arme).toMatchObject({ enMain: 0, portees: [{ nom: 'paire', balles: 2 * PISTOLET.chargeur, reserve: soldat!.balles + restaurant!.balles }] })
})

test('les trous : au sprint, seul le pont de l’auberge se franchit ; avec l’élan de sauts enchaînés, tous', async () => {
  // Le bord d'où l'on saute, et le cap.
  const TROUS = { passerelle: { bord: [60, 32.6], vers: [0, 1] }, planche: { bord: [40.5, 55.2], vers: [-1, 0] }, pontDeLAuberge: { bord: [80.5, 72], vers: [1, 0] } } as const
  const reussis = { sprint: [] as string[], elan: [] as string[] }
  for (const [nom, { bord: [bx, bz], vers: [vx, vz] }] of Object.entries(TROUS)) {
    const { centre, taille } = XIGUAN.passages![nom]!.volume
    const lacet = Math.atan2(-vx, -vz)
    const arrive = () => {
      const { x, z, pieds, auSol } = partie!.etat.joueur
      return auSol && pieds > 4 && (x - centre[0]) * vx + (z - centre[2]) * vz > (vx ? taille[0] : taille[2]) / 2
    }
    // Au sprint, le saut lancé à tous les endroits du dernier mètre.
    let sprint = false
    for (let retard = 0; retard < 12; retard++) {
      partie = await creerPartie({ decor: XIGUAN, difficulte: B, ouvert: 9, depart: { x: bx - 5 * vx, z: bz - 5 * vz, pieds: 4.55 } })
      const auBord = () => (partie!.etat.joueur.x - bx) * vx + (partie!.etat.joueur.z - bz) * vz
      for (let n = 0; n < enPas(1.6) && !arrive(); n++) partie.avancer({ ...COMMANDES_NEUTRES, avant: 1, sprint: true, lacet, saut: auBord() > -retard * 0.15 })
      sprint ||= arrive()
      partie.liberer()
    }
    if (sprint) reussis.sprint.push(nom)
    // De rebond en rebond, entre le bord et six mètres en arrière, puis au-dessus du trou.
    partie = await creerPartie({ decor: XIGUAN, difficulte: B, ouvert: 9, depart: { x: bx - 6 * vx, z: bz - 6 * vz, pieds: 4.55 } })
    let [rebonds, enLAir] = [0, true]
    for (let n = 0; n < enPas(14) && !arrive(); n++) {
      const { x, z, auSol } = partie.etat.joueur
      if (auSol && enLAir) rebonds++
      enLAir = !auSol
      const recul = rebonds % 2 ? 0 : 6
      const [tx, tz] = [bx - recul * vx - x, bz - recul * vz - z]
      const lance = rebonds > 7 && rebonds % 2 === 0
      partie.avancer({ ...COMMANDES_NEUTRES, avant: 1, sprint: true, saut: true, lacet: lance ? lacet : Math.atan2(-tx, -tz) })
    }
    if (arrive()) reussis.elan.push(nom)
    partie.liberer()
  }
  expect(reussis).toEqual({ sprint: ['pontDeLAuberge'], elan: Object.keys(TROUS) })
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
async function forcer(vague: number, depart: { x: number; z: number; pieds: number }, pas: number, commandes: (n: number) => Partial<Commandes>, decor = XIGUAN) {
  const essai = await creerPartie({ decor, difficulte: B, depart, ouvert: vague })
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

test('l’étage de l’auberge ouvert en avance, tout le reste fermé : de la terrasse, on ne saute que dans le bas de l’auberge, dont une porte se débarre', { tags: ['long'], timeout: 240_000 }, async () => {
  const vague = 5
  const decor = { ...XIGUAN, zones: { ...XIGUAN.zones!, etage: { ...XIGUAN.zones!.etage!, vague } } }
  // Le pont refait : c'est par lui qu'on y est entré.
  navigation.barrer(creerOuvertures(decor, vague).absents().filter((v) => v !== XIGUAN.passages!.pontDeLAuberge!.volume))
  const places = navigation.places.filter((p) => zoneEn(XIGUAN, { x: p.x, z: p.z, pieds: p.y }) === 'etage')
  const terrasse = places.filter((p) => p.y > 4 && p.z > 65)
  expect(Math.min(places.length, terrasse.length)).toBeGreaterThan(10)
  const hasard = creerHasard(9)
  const entrees: string[] = []
  for (let n = 0; n < 120; n++) {
    const d = n % 2 ? terrasse : places
    const p = d[Math.floor(hasard() * d.length)]!
    let lacet = 0
    // Une fois sur trois, droit au sud, vers la place.
    const entree = await forcer(vague, { x: p.x, z: p.z, pieds: p.y + 0.05 }, enPas(6), (pas) => {
      if (pas % 70 === 0) lacet = hasard() < 0.33 ? Math.PI : 2 * Math.PI * hasard()
      return { avant: 1, sprint: true, saut: true, lacet }
    }, decor)
    if (entree) entrees.push(entree)
  }
  expect(entrees.filter((e) => !e.endsWith(': auberge'))).toEqual([])
  expect(XIGUAN.zones!.auberge!.dedans).toBe(true)
})

test('le jeu sait nommer chaque passage', () => {
  expect(Object.keys(NOMS_DES_PASSAGES).sort()).toEqual(Object.keys(XIGUAN.passages!).sort())
})

/** Critère 4 : le joueur tient au pied de la cloche, à la mailloche ; tout ennemi meurt d'un coup. La place s'ouvre à la neuvième vague : jusque-là, seule la cloche appelle. */
test('une partie va de la première vague à la victoire sur le boss de la seizième, lancée par la cloche, sans se bloquer', { tags: ['long'], timeout: 600_000 }, async () => {
  // Leurs coups comptent, sinon une brute taperait sans fin dans un tas de caisses ; le joueur, lui, est remis sur pied à chaque pas.
  const facile = { ...B, ennemis: Object.fromEntries(Object.entries(B.ennemis).map(([type, e]) => [type, { ...e, vie: 1 }])) as typeof B.ennemis }
  partie = await creerPartie({ decor: XIGUAN, difficulte: facile, depart: { x: XIGUAN.cloche!.centre[0], z: XIGUAN.cloche!.centre[2] - 1.2 } })
  const { etat } = partie
  const [x, z] = [XIGUAN.cloche!.centre[0], XIGUAN.cloche!.centre[2] - 1.2]
  let etape = { x, z }
  /** Un pas vers là, par le plus court chemin à pied. */
  const aller = (la: { x: number; z: number; pieds: number }, n: number) => {
    const { joueur } = etat
    if (n % 10 === 0) etape = navigation.trajet({ x: joueur.x, y: joueur.pieds, z: joueur.z }, { x: la.x, y: la.pieds, z: la.z })?.find((p) => Math.hypot(p.x - joueur.x, p.z - joueur.z) > 0.3) ?? la
    return { avant: 1, sprint: Math.hypot(la.x - joueur.x, la.z - joueur.z) > 3, lacet: Math.atan2(joueur.x - etape.x, joueur.z - etape.z) }
  }
  const durees: number[] = []
  const ouvertes: string[][] = []
  while (!etat.finie && etat.vague <= 16) {
    const depuis = etat.pas
    navigation.barrer(creerOuvertures(XIGUAN, Math.max(1, etat.vague + 1)).absents())
    for (let n = 0; etat.moment === 'intermede' && Math.hypot(etat.joueur.x - x, etat.joueur.z - z) > 0.4 && n < enPas(60); n++) partie.avancer({ ...COMMANDES_NEUTRES, ...aller({ x, z, pieds: 0 }, n) })
    for (let n = 0; etat.moment === 'intermede' && n < enPas(3); n++) {
      partie.avancer({ ...COMMANDES_NEUTRES, frapper: n % 2 === 0, lacet: Math.PI })
      if (n > 1 && etat.moment === 'intermede') expect(n, `vague ${etat.vague + 1} : la cloche ne sonne pas`).toBeLessThan(enPas(2))
    }
    for (let n = 0; etat.moment === 'vague' && !etat.finie; n++) {
      if (n > enPas(400)) throw new Error(`vague ${etat.vague} bloquée : ${JSON.stringify({ restants: etat.restants, ennemis: etat.ennemis.map((e) => [e.type, e.x.toFixed(1), e.z.toFixed(1), e.pieds.toFixed(1)]), gisants: etat.gisants.length })}`)
      etat.vie = etat.vieMax
      // Le pêcheur garde ses distances : passé une minute, il va chercher les derniers, qui n'arrivent que deux par deux.
      partie.avancer({ ...COMMANDES_NEUTRES, frapper: n % 2 === 0, ...versLePlusProche(), ...(n > enPas(60) && etat.ennemis[0] && (etat.restants <= 3 || etat.ennemis.every((e) => e.type === 'pecheur')) && aller(etat.ennemis[0], n)) })
    }
    durees.push(Math.round((etat.pas - depuis) / 60))
    ouvertes.push([...etat.ouvertures.zones])
  }
  partie.liberer()
  expect(etat, `durées : ${durees.join()}`).toMatchObject({ vague: 16, victoire: true })
  for (const [i, zones] of ouvertes.entries()) expect(zones.sort(), `vague ${i + 1}`).toEqual(ZONES.filter(([, z]) => z.vague <= i + 1).map(([nom]) => nom).sort())
})
