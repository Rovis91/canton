// Ticket #15 : points d'achat, argent dépensé, atouts et munitions lâchées, par l'interface de la partie. Critères de la spec E2 :
// C21 bis (toutes les armes achetées restent portées), C23 (achats), C24, C25 et C25 bis (sans barricade). Les armes elles-mêmes : arme.test.ts.
// Prix, effets des atouts, chance et part des munitions lâchées se lisent dans le code ; le mètre du ramassage, le 1,5 m du
// « même niveau » et la demi-seconde de la touche qui écourte l'intermède sont fixés par la spec.
import { expect, test } from 'vitest'
import { ARTICLES, ATOUTS, type Article } from './achats.ts'
import { ARENE, ETAGE, POINTS_D_ACHAT } from './arene.ts'
import { ARMES, PART_BOITE, PISTOLET, estPistolet, type NomArme } from './arme.ts'
import { STAND_DE_TIR, type Decor, type Pave } from './decor.ts'
import { DEPLACEMENT } from './deplacement.ts'
import { DIFFICULTES, sansDegat, type Difficulte } from './difficulte.ts'
import { TYPES, type EtatEnnemi } from './ennemis.ts'
import { COMMANDES_NEUTRES, HAUTEUR_YEUX, JOUEUR, creerPartie, type Commandes, type Options, type Partie } from './partie.ts'
import { enPas } from './pas.ts'

const { B } = DIFFICULTES
const DEMI_SECONDE = 30
const MEME_NIVEAU = 1.5
/** De quoi tout acheter, plusieurs fois. */
const RICHE = 10 * Object.values(B.prix).reduce((somme, prix) => somme + prix)
const avancer = (partie: Partie, pas: number, commandes: Partial<Commandes> = {}) => {
  for (let n = 0; n < pas; n++) partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
}
const ecourter = (partie: Partie) => avancer(partie, DEMI_SECONDE, { ecourter: true })
const auSol = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)

/** Dans le carré de ce point d'achat de l'arène, à un mètre de son coin : à côté de sa borne. */
const dans = (point: keyof typeof POINTS_D_ACHAT) => ({ x: POINTS_D_ACHAT[point].x[0] + 1, z: POINTS_D_ACHAT[point].z[0] + 1, pieds: POINTS_D_ACHAT[point].niveau })
/** Une partie retenue dans son premier intermède, le joueur dans le carré de ce point d'achat avec cet argent ; les coups n'y retirent rien. */
const au = (point: keyof typeof POINTS_D_ACHAT, argentDeDepart = RICHE, options: Options = {}) =>
  creerPartie({ decor: ARENE, depart: dans(point), ennemis: [], difficulte: { ...sansDegat(B), argentDeDepart }, ...options })
/** Demande l'article par sa touche dans la liste affichée ; rend ce que la partie en dit. */
function acheter(partie: Partie, article: Article) {
  const rang = partie.etat.liste!.articles.findIndex((a) => a.nom === article)
  expect(rang).toBeGreaterThanOrEqual(0)
  avancer(partie, 1, { acheter: rang })
  return partie.etat.evenements.filter((e) => e.type === 'achat' || e.type === 'refus')
}
const etats = (partie: Partie) => Object.fromEntries(partie.etat.liste!.articles.map((a) => [a.nom, a.etat]))
/** Ce qu'un achat peut changer. */
const avoirs = ({ etat }: Partie) => structuredClone({ argent: etat.argent, vie: etat.vie, vieMax: etat.vieMax, armure: etat.armure, atouts: etat.atouts, rabais: etat.rabais, arme: etat.arme })
/** Neuve ; le pistolet de ce décor, où il ne se trouve pas, a des munitions sans fin. */
const neuve = (nom: NomArme) => ({ nom, balles: ARMES[nom].chargeur, reserve: nom === 'pistolet' ? Infinity : ARMES[nom].reserve })

// --- La liste ---

test('les articles : à l’armurerie toutes les armes payantes et les munitions, à l’infirmerie soins, armure et les trois atouts, cinq touches au plus ; au panier tout cela, les quatre kits, les grenades et les cocktails', () => {
  expect(new Set(ARTICLES.armurerie)).toEqual(new Set([...Object.keys(ARMES).filter((nom) => !estPistolet(nom) && nom in B.prix), 'munitions']))
  expect(new Set(ARTICLES.infirmerie)).toEqual(new Set(['soins', 'armure', ...Object.keys(ATOUTS)]))
  expect(Object.keys(ATOUTS)).toHaveLength(3)
  for (const articles of [ARTICLES.armurerie, ARTICLES.infirmerie]) expect(articles.length).toBeLessThanOrEqual(5)
  expect(ARTICLES.panier).toHaveLength(15)
  expect(ARTICLES.atelier.length).toBeLessThanOrEqual(9)
  expect(ARTICLES.panier).toEqual([...ARTICLES.armurerie, 'grenades', 'cocktails', ...ARTICLES.infirmerie, 'kit', 'kitTourelle', 'kitMine', 'kitBarbele'])
})

test.for(Object.entries(DIFFICULTES))('préréglage %s : avant le premier pas, dans le carré, la liste donne chaque article dans l’ordre de sa touche, avec son prix et son état', async ([, difficulte]) => {
  for (const point of ['armurerie', 'infirmerie'] as const) {
    // Sans arme payante, en pleine vie : munitions et soins n'ont rien à remplir.
    const plein = (article: Article) => article === 'munitions' || article === 'soins'
    for (const [argentDeDepart, sinon] of [[RICHE, 'disponible'], [0, 'tropCher']] as const) {
      const partie = await creerPartie({ decor: ARENE, depart: dans(point), difficulte: { ...difficulte, argentDeDepart } })
      expect(partie.etat.pas).toBe(0)
      expect(partie.etat.liste).toEqual({ point, total: 0, reste: argentDeDepart, articles: ARTICLES[point].map((nom) => ({ nom, prix: difficulte.prix[nom], etat: plein(nom) ? 'plein' : sinon, inscrits: 0, somme: 0 })) })
      partie.liberer()
    }
  }
})

// --- C24 : seulement pendant l'intermède, dans le carré, à son niveau ---

test('C24 : hors du carré d’un point d’achat, pas de liste, et la touche n’achète rien', async () => {
  const { x, z } = POINTS_D_ACHAT.armurerie
  // Au milieu de la place, puis à 30 cm du bord est du carré, puis de son bord nord.
  for (const depart of [ARENE.depart, { x: x[1] + 0.3, z: z[0] + 1 }, { x: x[0] + 1, z: z[0] - 0.3 }]) {
    const partie = await creerPartie({ decor: ARENE, depart, ennemis: [], difficulte: { ...B, argentDeDepart: RICHE } })
    expect(partie.etat.liste).toBeNull()
    const avant = avoirs(partie)
    for (const rang of ARTICLES.infirmerie.keys()) {
      avancer(partie, 1, { acheter: rang })
      expect(partie.etat.evenements).toEqual([])
      expect(partie.etat.liste).toBeNull()
    }
    expect(avoirs(partie)).toEqual(avant)
    partie.liberer()
  }
})

test('C24 : le carré vaut à son niveau ; à sa verticale, un étage plus bas, pas de liste', async () => {
  const carre = { x: [0, 4] as [number, number], z: [6, 10] as [number, number] }
  for (const [niveau, affichee] of [[0, true], [ETAGE, false]] as const) {
    const decor: Decor = { ...STAND_DE_TIR, pointsDAchat: { armurerie: { ...carre, niveau } } }
    const partie = await creerPartie({ decor, depart: { x: 2, z: 8 }, ennemis: [], difficulte: { ...B, argentDeDepart: RICHE } })
    avancer(partie, 30)
    expect(partie.etat.liste !== null).toBe(affichee)
    avancer(partie, 1, { acheter: 0 })
    expect(partie.etat.arme.portees).toHaveLength(affichee ? 2 : 1)
    expect(partie.etat.argent).toBe(affichee ? RICHE - B.prix[ARTICLES.armurerie[0]] : RICHE)
    partie.liberer()
  }
})

/** Un pas où le joueur, immobile, tire sur l'ennemi le plus proche, en retranchant ce qu'il reste du recul. */
function tirerSurLePlusProche(partie: Partie) {
  const { joueur, ennemis, arme } = partie.etat
  const e = ennemis.toSorted((a, b) => auSol(a, joueur) - auSol(b, joueur))[0]
  if (!e) return avancer(partie, 1)
  avancer(partie, 1, {
    lacet: Math.atan2(joueur.x - e.x, joueur.z - e.z),
    tangage: Math.atan2(e.pieds + TYPES[e.type].rayon - (joueur.pieds + HAUTEUR_YEUX), auSol(e, joueur)) - (arme.recul * Math.PI) / 180,
    tir: partie.etat.pas % 2 === 0,
  })
}
/** Le préréglage B avec ces vagues, où une balle de cette arme suffit à tuer et où les coups ne retirent rien. */
const fragiles = (arme: NomArme, vagues: Difficulte['vagues'], chanceMunitions: number = B.chanceMunitions): Difficulte => ({
  ...B,
  ennemis: { ...B.ennemis, goule: { ...B.ennemis.goule, vie: ARMES[arme].degats, degats: 0 }, brute: { ...B.ennemis.brute, vie: ARMES[arme].degats, degats: 0 } },
  vagues,
  chanceMunitions,
})
/** Joue la vague en cours jusqu'à l'intermède, en tirant sur le plus proche ; à chaque pas, donne les ennemis morts à ce pas, là où ils étaient. */
function viderLaVague(partie: Partie, chaquePas: (morts: EtatEnnemi[]) => void) {
  for (let n = 0; partie.etat.moment === 'vague' && n < 6000; n++) {
    const avant = partie.etat.ennemis
    tirerSurLePlusProche(partie)
    chaquePas(avant.filter((a) => !partie.etat.ennemis.some((e) => e.id === a.id)))
  }
  expect(partie.etat.moment).toBe('intermede')
}

test('C24 : pendant la vague, pas de liste et la touche n’achète rien ; l’intermède revenu, on achète', async () => {
  // Une goule seule, d'où elle veut.
  const difficulte = { ...fragiles('pistolet', [{ goules: 1, brutes: 0, cadence: 1 }]), argentDeDepart: RICHE }
  const partie = await creerPartie({ decor: ARENE, depart: dans('armurerie'), difficulte, hasard: () => 0 })
  expect(partie.etat.liste).toMatchObject({ point: 'armurerie' })
  ecourter(partie)
  expect(partie.etat).toMatchObject({ moment: 'vague', liste: null })
  const avant = avoirs(partie)
  for (const rang of ARTICLES.armurerie.keys()) {
    avancer(partie, 1, { acheter: rang })
    expect(partie.etat.evenements.filter((e) => e.type === 'achat' || e.type === 'refus')).toEqual([])
  }
  expect(partie.etat).toMatchObject({ moment: 'vague', liste: null })
  expect(avoirs(partie)).toEqual(avant)
  viderLaVague(partie, () => expect(partie.etat.arme.portees).toHaveLength(1))
  expect(partie.etat.liste).toMatchObject({ point: 'armurerie' })
  expect(acheter(partie, 'chasse')).toMatchObject([{ type: 'achat', article: 'chasse' }])
  expect(partie.etat.arme.portees).toHaveLength(2)
  partie.liberer()
})

// --- C23 : le prix ---

/** Les articles qui s'achètent d'emblée, sans rien avoir à remplir. */
const D_EMBLEE = (['armurerie', 'infirmerie'] as const).flatMap((point) => ARTICLES[point].filter((a) => a !== 'munitions' && a !== 'soins').map((article) => [point, article] as const))

test.for(D_EMBLEE)('C23, %s, %s : à un point d’argent près, l’achat est refusé, le dit et ne retire rien ; au prix juste il est fait, le dit, et l’argent tombe à zéro, jamais dessous', async ([point, article]) => {
  const prix = B.prix[article]
  expect(prix).toBeGreaterThan(0)
  const pauvre = await au(point, prix - 1)
  expect(etats(pauvre)[article]).toBe('tropCher')
  const avant = avoirs(pauvre)
  expect(acheter(pauvre, article)).toEqual([{ type: 'refus', article, raison: 'tropCher' }])
  expect(avoirs(pauvre)).toEqual(avant)
  pauvre.liberer()

  const juste = await au(point, prix)
  expect(etats(juste)[article]).toBe('disponible')
  expect(acheter(juste, article)).toEqual([{ type: 'achat', article, point, prix }])
  expect(juste.etat.argent).toBe(0)
  // Plus un sou : tout le reste est trop cher, et le redemander ne retire rien.
  for (const autre of juste.etat.liste!.articles) {
    acheter(juste, autre.nom)
    expect(juste.etat.argent).toBe(0)
  }
  juste.liberer()
})

// --- C21 bis : toutes les armes achetées restent portées ---

/** L'ordre fixe des armes portées (amendement 1 de la spec) : la touche « 1 » prend la première portée, et ainsi de suite. */
const ORDRE: NomArme[] = ['pistolet', 'chasse', 'assaut']

test.for([['chasse', 'assaut'], ['assaut', 'chasse']] as const)('C21 bis, %s puis %s : l’arme achetée vient en main, neuve, rechargement annulé ; la première reste portée avec son chargeur, sa réserve et son délai de tir ; les armes portées se prennent par leur rang parmi elles, à deux comme à trois ; une arme portée ne se rachète pas', async ([premiere, autre]) => {
  const partie = await au('armurerie')
  const a = ARMES[premiere]
  expect(partie.etat.arme.portees).toEqual([neuve('pistolet')])
  expect(acheter(partie, premiere)).toEqual([{ type: 'achat', article: premiere, point: 'armurerie', prix: B.prix[premiere] }])
  expect(partie.etat.arme).toMatchObject({ enMain: 1, recharge: 0, portees: [neuve('pistolet'), neuve(premiere)] })
  expect(etats(partie)).toMatchObject({ [premiere]: 'possede', [autre]: 'disponible' })
  // À deux armes, le rang se compte parmi les armes portées : l'arme payante est au rang 1, fusil d'assaut compris ; le rang 2 n'a pas d'arme.
  for (const [rang, enMain] of [[0, 0], [2, 0], [1, 1], [2, 1]] as const) {
    avancer(partie, 1, { prendre: rang })
    expect(partie.etat.arme.enMain).toBe(enMain)
  }
  // Entamée : un tir, le chargeur refait, encore un tir, et un rechargement en cours au moment d'acheter l'autre.
  avancer(partie, 1, { tir: true })
  avancer(partie, enPas(a.rechargement) + 1, { recharger: true })
  avancer(partie, enPas(a.delai))
  avancer(partie, 1, { tir: true })
  avancer(partie, 1, { recharger: true })
  const entamee = { nom: premiere, balles: a.chargeur - 1, reserve: a.reserve - 1 }
  expect(partie.etat.arme.portees).toEqual([neuve('pistolet'), entamee])
  expect(partie.etat.arme.recharge).toBeGreaterThan(0)

  expect(acheter(partie, autre)).toEqual([{ type: 'achat', article: autre, point: 'armurerie', prix: B.prix[autre] }])
  expect(partie.etat.argent).toBe(RICHE - B.prix[premiere] - B.prix[autre])
  expect(partie.etat.arme.portees).toEqual(ORDRE.map((nom) => (nom === premiere ? entamee : neuve(nom))))
  expect(partie.etat.arme).toMatchObject({ enMain: ORDRE.indexOf(autre), recharge: 0 })
  // Reprise trois pas après son dernier tir, la première n'a pas fini son délai : l'achat de l'autre ne l'a pas raccourci.
  expect(enPas(a.delai)).toBeGreaterThan(3)
  avancer(partie, 1, { prendre: ORDRE.indexOf(premiere), tir: true })
  expect(partie.etat.arme.portees[ORDRE.indexOf(premiere)]).toEqual(entamee)
  for (const nom of [premiere, autre]) {
    expect(etats(partie)[nom]).toBe('possede')
    expect(acheter(partie, nom)).toEqual([{ type: 'refus', article: nom, raison: 'possede' }])
  }
  expect(partie.etat.argent).toBe(RICHE - B.prix[premiere] - B.prix[autre])
  // Chaque rang prend son arme ; un rang sans arme ne change rien.
  for (const rang of [2, 0, 1, 2, 3, -1]) {
    avancer(partie, 1, { prendre: rang })
    expect(partie.etat.arme.enMain).toBe(ORDRE[rang] ? rang : 2)
  }
  expect(partie.etat.arme.portees.map((p) => p.nom)).toEqual(ORDRE)
  partie.liberer()
})

// --- C24 : remplir ---

test('C24 : armure et soins remplissent, pour leur prix ; pleins, l’achat est refusé et ne retire rien', async () => {
  const partie = await au('infirmerie', RICHE, { armure: JOUEUR.armure / 4 })
  expect(etats(partie)).toMatchObject({ armure: 'disponible', soins: 'plein' })
  expect(acheter(partie, 'armure')).toEqual([{ type: 'achat', article: 'armure', point: 'infirmerie', prix: B.prix.armure }])
  expect(partie.etat).toMatchObject({ armure: JOUEUR.armure, argent: RICHE - B.prix.armure })
  let avant = avoirs(partie)
  for (const article of ['armure', 'soins'] as const) expect(acheter(partie, article)).toEqual([{ type: 'refus', article, raison: 'plein' }])
  expect(avoirs(partie)).toEqual(avant)
  // « Cuir épais » relève la vie maximale sans rendre de vie : les soins ont alors de quoi remplir.
  acheter(partie, 'cuirEpais')
  expect(partie.etat.vie).toBeLessThan(partie.etat.vieMax)
  expect(etats(partie).soins).toBe('disponible')
  const { argent } = partie.etat
  expect(acheter(partie, 'soins')).toEqual([{ type: 'achat', article: 'soins', point: 'infirmerie', prix: B.prix.soins }])
  expect(partie.etat).toMatchObject({ vie: partie.etat.vieMax, argent: argent - B.prix.soins })
  avant = avoirs(partie)
  expect(acheter(partie, 'soins')).toEqual([{ type: 'refus', article: 'soins', raison: 'plein' }])
  expect(avoirs(partie)).toEqual(avant)
  partie.liberer()
})

test.for(Object.keys(ARMES).filter((nom) => !estPistolet(nom)) as NomArme[])('C24, %s : les munitions refont toute la réserve, pas le chargeur, pour son prix ; pleine, ou sans arme payante, l’achat est refusé', async (nom) => {
  const a = ARMES[nom]
  const sans = await au('armurerie')
  expect(acheter(sans, 'munitions')).toEqual([{ type: 'refus', article: 'munitions', raison: 'plein' }])
  expect(sans.etat.argent).toBe(RICHE)
  sans.liberer()

  const partie = await au('armurerie', RICHE, { seconde: nom })
  expect(acheter(partie, 'munitions')).toEqual([{ type: 'refus', article: 'munitions', raison: 'plein' }])
  // Toute la réserve tirée, jusqu'au dernier chargeur refait, puis un tir : la réserve est vide, il manque une balle au chargeur.
  const seconde = () => partie.etat.arme.portees[1]!
  for (let n = 0; n < 20_000 && (seconde().reserve > 0 || partie.etat.arme.recharge > 0); n++) avancer(partie, 1, { tir: n % 2 === 0 })
  avancer(partie, enPas(a.delai))
  avancer(partie, 1, { tir: true })
  const { balles } = seconde()
  expect(balles).toBeGreaterThan(0)
  expect(balles).toBeLessThan(a.chargeur)
  expect(seconde().reserve).toBe(0)
  expect(etats(partie).munitions).toBe('disponible')
  expect(acheter(partie, 'munitions')).toEqual([{ type: 'achat', article: 'munitions', point: 'armurerie', prix: B.prix.munitions }])
  expect(partie.etat.arme.portees).toEqual([neuve('pistolet'), { nom, balles, reserve: a.reserve }])
  expect(partie.etat.argent).toBe(RICHE - B.prix.munitions)
  partie.liberer()
})

/** Tire devant soi, l'arme de ce rang en main, tant que `encore` le dit, puis laisse finir le rechargement ; un clic chargeur vide le refait. */
function vider(partie: Partie, rang: number, encore: () => boolean) {
  for (let n = 0; n < 20_000 && (encore() || partie.etat.arme.recharge > 0); n++) avancer(partie, 1, { prendre: rang, lacet: Math.PI, tir: n % 2 === 0 })
  expect(encore()).toBe(false)
}

test('C25 bis : les munitions refont la réserve de chaque arme payante portée, pas son chargeur, pour un prix unique ; elles sont « plein » quand toutes les réserves le sont', async () => {
  const partie = await au('armurerie')
  acheter(partie, 'chasse')
  acheter(partie, 'assaut')
  const portee = (nom: NomArme) => partie.etat.arme.portees[ORDRE.indexOf(nom)]!
  expect(etats(partie).munitions).toBe('plein')
  // Un chargeur refait puis un tir, pour le fusil d'assaut d'abord : dès qu'une réserve est entamée, il y a de quoi remplir.
  for (const nom of ['assaut', 'chasse'] as const) {
    vider(partie, ORDRE.indexOf(nom), () => portee(nom).reserve === ARMES[nom].reserve)
    avancer(partie, enPas(ARMES[nom].delai))
    avancer(partie, 1, { tir: true })
    expect(portee(nom)).toEqual({ nom, balles: ARMES[nom].chargeur - 1, reserve: ARMES[nom].reserve - ARMES[nom].chargeur })
    expect(etats(partie).munitions).toBe('disponible')
  }
  const { argent } = partie.etat
  expect(acheter(partie, 'munitions')).toEqual([{ type: 'achat', article: 'munitions', point: 'armurerie', prix: B.prix.munitions }])
  expect(partie.etat.arme.portees).toEqual(ORDRE.map((nom) => ({ ...neuve(nom), balles: ARMES[nom].chargeur - (nom === 'pistolet' ? 0 : 1) })))
  expect(partie.etat.argent).toBe(argent - B.prix.munitions)
  expect(acheter(partie, 'munitions')).toEqual([{ type: 'refus', article: 'munitions', raison: 'plein' }])
  expect(partie.etat.argent).toBe(argent - B.prix.munitions)
  partie.liberer()
})

// --- C24 : les atouts ---

test('C24, « Mains sûres » : le rechargement de chaque arme dure le facteur du code, moins qu’avant', async () => {
  const facteur = ATOUTS.mainsSures.rechargement
  expect(facteur).toBeGreaterThan(0)
  expect(facteur).toBeLessThan(1)
  const partie = await au('infirmerie', RICHE, { seconde: 'chasse' })
  /** Tire une balle de l'arme de ce rang, la recharge à la touche, et rend les pas que cela prend jusqu'au chargeur plein. */
  const recharger = (rang: number) => {
    const a = ARMES[partie.etat.arme.portees[rang]!.nom]
    avancer(partie, enPas(a.delai))
    avancer(partie, 1, { prendre: rang, tir: true })
    expect(partie.etat.arme.portees[rang]!.balles).toBe(a.chargeur - 1)
    avancer(partie, 1, { recharger: true })
    const pas = partie.etat.arme.recharge
    avancer(partie, pas - 1)
    expect(partie.etat.arme).toMatchObject({ recharge: 1, enMain: rang })
    expect(partie.etat.arme.portees[rang]!.balles).toBe(a.chargeur - 1)
    avancer(partie, 1)
    expect(partie.etat.arme.recharge).toBe(0)
    expect(partie.etat.arme.portees[rang]!.balles).toBe(a.chargeur)
    return pas
  }
  expect([recharger(0), recharger(1)]).toEqual([enPas(PISTOLET.rechargement), enPas(ARMES.chasse.rechargement)])
  expect(acheter(partie, 'mainsSures')).toMatchObject([{ type: 'achat' }])
  expect([recharger(0), recharger(1)]).toEqual([enPas(PISTOLET.rechargement * facteur), enPas(ARMES.chasse.rechargement * facteur)])
  expect(enPas(PISTOLET.rechargement * facteur)).toBeLessThan(enPas(PISTOLET.rechargement))
  partie.liberer()
})

test('C24, « Cuir épais » et « Bricoleur » : la vie maximale monte des points du code ; le rabais du code est porté par l’état', async () => {
  const partie = await au('infirmerie')
  expect(ATOUTS.cuirEpais.vie).toBeGreaterThan(0)
  expect(ATOUTS.bricoleur.rabais).toBeGreaterThan(0)
  expect(ATOUTS.bricoleur.rabais).toBeLessThan(1)
  expect(partie.etat).toMatchObject({ vie: JOUEUR.vie, vieMax: JOUEUR.vie, rabais: 0, atouts: [] })
  acheter(partie, 'cuirEpais')
  expect(partie.etat).toMatchObject({ vie: JOUEUR.vie, vieMax: JOUEUR.vie + ATOUTS.cuirEpais.vie, rabais: 0, atouts: ['cuirEpais'] })
  acheter(partie, 'bricoleur')
  expect(partie.etat).toMatchObject({ vieMax: JOUEUR.vie + ATOUTS.cuirEpais.vie, rabais: ATOUTS.bricoleur.rabais, atouts: ['cuirEpais', 'bricoleur'] })
  partie.liberer()
})

test('C24 : chaque atout ne s’achète qu’une fois ; le second achat est refusé et ne retire rien', async () => {
  const partie = await au('infirmerie')
  const atouts = Object.keys(ATOUTS) as (keyof typeof ATOUTS)[]
  let argent = RICHE
  for (const atout of atouts) {
    expect(etats(partie)[atout]).toBe('disponible')
    expect(acheter(partie, atout)).toEqual([{ type: 'achat', article: atout, point: 'infirmerie', prix: B.prix[atout] }])
    argent -= B.prix[atout]
    expect(partie.etat.argent).toBe(argent)
    expect(etats(partie)[atout]).toBe('possede')
  }
  expect(partie.etat.atouts).toEqual(atouts)
  const avant = avoirs(partie)
  for (const atout of atouts) expect(acheter(partie, atout)).toEqual([{ type: 'refus', article: atout, raison: 'possede' }])
  expect(avoirs(partie)).toEqual(avant)
  partie.liberer()
})

// --- C25 : munitions lâchées ---

test('C25 : sans arme payante rien ne tombe ; avec, la boîte tombe où l’ennemi est mort, y reste pendant la vague et l’intermède, et disparaît à la fin de cet intermède', async () => {
  // Deux vagues, des deux types. Tirage nul : toujours sous la chance, et sans dispersion.
  const vagues = [{ goules: 4, brutes: 1, cadence: 0.5 }, { goules: 1, brutes: 0, cadence: 0.5 }]
  const sans = await creerPartie({ decor: ARENE, difficulte: fragiles('pistolet', vagues, 1), hasard: () => 0 })
  ecourter(sans)
  viderLaVague(sans, () => expect(sans.etat.boites).toEqual([]))
  expect(sans.etat.compteurs.tues).toBe(5)
  sans.liberer()

  // Chance nulle : rien non plus.
  const jamais = await creerPartie({ decor: ARENE, seconde: 'assaut', difficulte: fragiles('assaut', vagues, 0), hasard: () => 0 })
  ecourter(jamais)
  viderLaVague(jamais, () => expect(jamais.etat.boites).toEqual([]))
  expect(jamais.etat.compteurs.tues).toBe(5)
  jamais.liberer()

  const partie = await creerPartie({ decor: ARENE, seconde: 'assaut', difficulte: fragiles('assaut', vagues, 1), hasard: () => 0 })
  ecourter(partie)
  const attendues: { x: number; z: number; pieds: number }[] = []
  viderLaVague(partie, (morts) => {
    for (const { x, z, pieds } of morts) attendues.push({ x, z, pieds })
    expect(partie.etat.boites).toEqual(attendues)
  })
  expect(attendues).toHaveLength(5)
  // Toutes hors de portée du joueur, qui n'a pas bougé : aucune n'a pu être ramassée.
  for (const boite of attendues) expect(auSol(boite, partie.etat.joueur)).toBeGreaterThan(1)
  // L'intermède suivant : elles y sont jusqu'à son dernier pas.
  avancer(partie, DEMI_SECONDE - 1, { ecourter: true })
  expect(partie.etat).toMatchObject({ moment: 'intermede', vague: 1, boites: attendues })
  avancer(partie, 1, { ecourter: true })
  expect(partie.etat).toMatchObject({ moment: 'vague', vague: 2, boites: [] })
  partie.liberer()
})

test('C25 : le tirage des munitions lâchées suit la graine', async () => {
  // Une chance sur deux, seize goules : à chaque ennemi tué, une boîte est-elle tombée ?
  const difficulte = fragiles('assaut', [{ goules: 16, brutes: 0, cadence: 0.3 }], 0.5)
  async function jouer(graine: number) {
    const partie = await creerPartie({ decor: ARENE, seconde: 'assaut', difficulte, graine })
    ecourter(partie)
    const tombees: boolean[] = []
    let boites = 0
    viderLaVague(partie, (morts) => {
      expect(morts.length).toBeLessThanOrEqual(1)
      if (morts.length) tombees.push(partie.etat.boites.length > boites)
      boites = partie.etat.boites.length
    })
    partie.liberer()
    return tombees
  }
  const a = await jouer(3)
  expect(a).toHaveLength(16)
  expect(new Set(a)).toEqual(new Set([true, false]))
  expect(await jouer(3)).toEqual(a)
  expect(await jouer(4)).not.toEqual(a)
})

/** Marche droit vers la boîte tant qu'elle est au sol ; `chaquePas` est appelé avant chaque pas. */
function allerA(partie: Partie, boite: { x: number; z: number }, chaquePas: () => void = () => {}) {
  const auSolEncore = () => partie.etat.boites.some((b) => b.x === boite.x && b.z === boite.z)
  for (let n = 0; n < 600 && auSolEncore(); n++) {
    chaquePas()
    const { joueur } = partie.etat
    avancer(partie, 1, { avant: 1, lacet: Math.atan2(joueur.x - boite.x, joueur.z - boite.z) })
  }
  expect(auSolEncore()).toBe(false)
}

test('C25 : la boîte est ramassée à moins d’un mètre et rend à la réserve la part du code, sans la faire déborder', async () => {
  const a = ARMES.assaut
  const don = Math.ceil(PART_BOITE * a.reserve)
  expect(don).toBeGreaterThan(0)
  expect(don).toBeLessThan(a.reserve)
  // Deux goules au nord du joueur, dans le stand de tir, tuées d'une balle chacune : deux boîtes, sur son chemin.
  const partie = await creerPartie({ depart: { x: 2, z: 8 }, seconde: 'assaut', hasard: () => 0, difficulte: fragiles('assaut', B.vagues, 1), ennemis: [{ type: 'goule', x: 2, z: 2 }, { type: 'goule', x: 2, z: -4 }] })
  const seconde = () => partie.etat.arme.portees[1]!
  avancer(partie, 1)
  for (let n = 0; n < 60 && partie.etat.ennemis.length; n++) tirerSurLePlusProche(partie)
  expect(partie.etat.boites).toHaveLength(2)
  const [proche, loin] = partie.etat.boites.toSorted((b, c) => auSol(b, partie.etat.joueur) - auSol(c, partie.etat.joueur))
  // Le chargeur refait : il manque à la réserve les balles tirées, moins que le don d'une boîte.
  const tirees = a.chargeur - seconde().balles
  avancer(partie, enPas(a.rechargement) + 1, { recharger: true })
  expect(seconde()).toEqual({ nom: 'assaut', balles: a.chargeur, reserve: a.reserve - tirees })
  expect(tirees).toBeLessThan(don)

  /** Va à la boîte : tant qu'elle est là le joueur est à un mètre ou plus et la réserve ne bouge pas ; elle disparaît au pas où il passe sous le mètre. */
  const ramasser = (boite: { x: number; z: number }) => {
    const avant = seconde().reserve
    allerA(partie, boite, () => {
      expect(auSol(boite, partie.etat.joueur)).toBeGreaterThanOrEqual(1)
      expect(seconde().reserve).toBe(avant)
    })
    expect(auSol(boite, partie.etat.joueur)).toBeLessThan(1)
    expect(auSol(boite, partie.etat.joueur)).toBeGreaterThan(1 - DEPLACEMENT.marche / 60 - 0.01)
    return seconde().reserve - avant
  }
  // La première ne rend que ce qui manque : la réserve ne dépasse pas son plein.
  expect(ramasser(proche!)).toBe(tirees)
  expect(seconde().reserve).toBe(a.reserve)
  expect(partie.etat.boites).toEqual([loin])
  // Des chargeurs vidés jusqu'à ce qu'il manque plus d'un don à la réserve : la seconde rend la part du code, pas le plein.
  while (seconde().reserve >= a.reserve - don) {
    for (let n = 0; n < 2 * a.chargeur * enPas(a.delai) && seconde().balles > 0; n++) avancer(partie, 1, { tir: n % 2 === 0 })
    avancer(partie, enPas(a.rechargement) + 1, { recharger: true })
  }
  expect(ramasser(loin!)).toBe(don)
  expect(seconde().reserve).toBeLessThan(a.reserve)
  expect(partie.etat.boites).toEqual([])
  expect(seconde().balles).toBe(a.chargeur)
  partie.liberer()
})

test('C25 bis : une boîte ramassée rend sa part du code à la réserve de chaque arme payante portée', async () => {
  // Le stand de tir avec une armurerie sous les pieds du joueur, et une goule au nord qu'une balle du fusil d'assaut tue : sa boîte, sur son chemin.
  const decor: Decor = { ...STAND_DE_TIR, pointsDAchat: { armurerie: { x: [0, 4], z: [6, 10], niveau: 0 } } }
  const partie = await creerPartie({ decor, depart: { x: 2, z: 8 }, hasard: () => 0, difficulte: { ...fragiles('assaut', B.vagues, 1), argentDeDepart: RICHE }, ennemis: [{ type: 'goule', x: 2, z: 2 }] })
  avancer(partie, 1)
  acheter(partie, 'chasse')
  acheter(partie, 'assaut')
  for (let n = 0; n < 60 && partie.etat.ennemis.length; n++) tirerSurLePlusProche(partie)
  expect(partie.etat.boites).toHaveLength(1)
  const [boite] = partie.etat.boites
  // Des chargeurs vidés, dos à la boîte, jusqu'à ce qu'il manque à chaque réserve au moins le don d'une boîte.
  const payantes = (['chasse', 'assaut'] as const).map((nom) => ({ nom, don: Math.ceil(PART_BOITE * ARMES[nom].reserve), portee: () => partie.etat.arme.portees[ORDRE.indexOf(nom)]! }))
  for (const { nom, don, portee } of payantes) vider(partie, ORDRE.indexOf(nom), () => portee().reserve > ARMES[nom].reserve - don)
  const avant = payantes.map(({ portee }) => ({ ...portee() }))
  allerA(partie, boite!, () => expect(payantes.map(({ portee }) => portee())).toEqual(avant))
  expect(payantes.map(({ portee }) => portee())).toEqual(avant.map((portee, rang) => ({ ...portee, reserve: portee.reserve + payantes[rang]!.don })))
  expect(partie.etat.boites).toEqual([])
  partie.liberer()
})

test('C25 : la boîte se ramasse au même niveau ; à sa verticale, deux mètres plus haut, elle reste au sol', async () => {
  // Une plate-forme de 2 m de haut dont le bord est est en x = 0 ; le joueur dessus, une goule au sol, à son pied.
  const sols: Pave[] = [-6, -2, 2, 6].flatMap((x) => [-6, -2, 2, 6].map((z): Pave => ({ type: 'sol', centre: [x, -0.5, z], taille: [4, 1, 4] })))
  const decor: Decor = { depart: { x: 4, z: 0 }, paves: [...sols, { type: 'estrade', centre: [-2, 1, 0], taille: [4, 2, 4] }] }
  const partie = await creerPartie({ decor, depart: { x: -0.5, z: 0, pieds: 2 }, seconde: 'assaut', hasard: () => 0, difficulte: fragiles('assaut', B.vagues, 1), ennemis: [{ type: 'goule', x: 0.75, z: 0 }] })
  avancer(partie, 1)
  for (let n = 0; n < 30 && partie.etat.ennemis.length; n++) tirerSurLePlusProche(partie)
  expect(partie.etat.boites).toHaveLength(1)
  const [boite] = partie.etat.boites
  expect(boite!.pieds).toBeCloseTo(0, 1)
  let dessus = 0
  allerA(partie, boite!, () => {
    // Encore là alors qu'il est à moins d'un mètre d'elle au sol : c'est qu'il est plus haut qu'elle de plus de 1,5 m.
    if (auSol(boite!, partie.etat.joueur) >= 1) return
    expect(partie.etat.joueur.pieds - boite!.pieds).toBeGreaterThan(MEME_NIVEAU)
    dessus++
  })
  expect(dessus).toBeGreaterThan(3)
  // Tombé de la plate-forme, il la ramasse dès qu'il est à son niveau, compté depuis le mort où elle est tombée (moins de 25 cm).
  expect(auSol(boite!, partie.etat.joueur)).toBeLessThan(1)
  expect(partie.etat.joueur.pieds - boite!.pieds).toBeLessThanOrEqual(MEME_NIVEAU + 0.25)
  expect(partie.etat.joueur.pieds - boite!.pieds).toBeGreaterThan(MEME_NIVEAU - 0.3)
  partie.liberer()
})
