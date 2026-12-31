// La commande au panier du câble (GDD § 4 ; réponses du porteur du 2026-12-25) : on commande au pied de la grue pendant
// l'intermède, tout arrive à l'intermède suivant et attend le joueur, la pose d'une barricade demande un kit, rien ne se répare.
import { expect, test } from 'vitest'
import { ARTICLES, ATOUTS, KITS_PAR_COMMANDE, MURS_PAR_COMMANDE, MUNITIONS, type Article } from './achats.ts'
import { ARMES, PISTOLET, type Portee } from './arme.ts'
import { DECORS } from './decors.ts'
import { DEPLACEMENT } from './deplacement.ts'
import { composerVague } from './difficulte.ts'
import { CHANCE } from './revenants.ts'
import { COMMANDES_NEUTRES, PAS, creerPartie, type Commandes, type Etat, type Options, type Partie } from './partie.ts'
import { XIGUAN } from './xiguan.ts'

const { B } = DECORS.xiguan.difficultes
const vague = (goules: number) => ({ goules, brutes: 0, cadence: 1 })
/** Riche ; la vague 1 est vide (finie au pas où elle commence), la vague 2 est une goule sans dégât venue du bout du quai. */
const ESSAI = { ...B, argentDeDepart: 5000, vagues: [vague(0), vague(1)], ennemis: { ...B.ennemis, goule: { ...B.ennemis.goule, degats: 0 } } }
const creer = (options: Options = {}) => creerPartie({ decor: XIGUAN, ouvert: true, difficulte: ESSAI, ...options })
const avancer = (partie: Partie, secondes: number, commandes: Partial<Commandes> = {}) => {
  for (let pas = 0; pas < secondes / PAS; pas++) partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
}
const touche = (partie: Partie, article: Article) => partie.avancer({ ...COMMANDES_NEUTRES, acheter: (ARTICLES.panier as readonly Article[]).indexOf(article) })
const enleve = (partie: Partie, article: Article) => partie.avancer({ ...COMMANDES_NEUTRES, retirer: (ARTICLES.panier as readonly Article[]).indexOf(article) })
const paie = (partie: Partie) => partie.avancer({ ...COMMANDES_NEUTRES, valider: true })
const commander = (partie: Partie, ...articles: Article[]) => {
  for (const article of articles) touche(partie, article)
  paie(partie)
}
const ligne = (partie: Partie, article: Article) => partie.etat.liste!.articles.find((a) => a.nom === article)!
const SUD = Math.PI

test('au départ du quartier le joueur est au panier : tous les articles, le kit au prix de la barricade ; le ticket fait la somme et ne coûte rien avant d’être payé', async () => {
  const partie = await creer()
  expect(partie.etat.liste!.point).toBe('panier')
  expect(partie.etat.liste!.articles.map((a) => a.nom)).toEqual(ARTICLES.panier)
  expect(ligne(partie, 'kit').prix).toBe(B.barricade.prix)
  // Les munitions servent même sans arme payante ; à pleine vie les soins se commandent quand même, pour la vague.
  expect(ligne(partie, 'munitions').etat).toBe('disponible')
  expect(ligne(partie, 'soins').etat).toBe('disponible')
  for (const article of ['chasse', 'kit', 'kit'] as const) touche(partie, article)
  const total = B.prix.chasse + 2 * B.barricade.prix
  expect(partie.etat.liste).toMatchObject({ total, reste: 5000 - total })
  expect(partie.etat.argent).toBe(5000)
  expect(ligne(partie, 'chasse')).toMatchObject({ etat: 'inscrit', inscrits: 1 })
  // Enlever : un kit à la fois, et rien sur une ligne vide.
  enleve(partie, 'kit')
  expect(partie.etat.evenements).toEqual([{ type: 'rature', article: 'kit', prix: B.barricade.prix }])
  expect(ligne(partie, 'kit').inscrits).toBe(1)
  enleve(partie, 'soins')
  expect(partie.etat.evenements).toEqual([])
  touche(partie, 'kit')
  paie(partie)
  expect(partie.etat.evenements).toEqual([{ type: 'commande', lignes: [{ nom: 'chasse', quantite: 1, prix: B.prix.chasse }, { nom: 'kit', quantite: 2, prix: 2 * B.barricade.prix }], total }])
  expect(partie.etat.argent).toBe(5000 - total)
  expect(partie.etat.panier).toEqual({ ticket: [], enRoute: ['chasse', 'kit', 'kit'], arrivee: [] })
  expect(partie.etat.arme.portees).toHaveLength(1)
  // Payé : l'arme ne se recommande pas, le kit jusqu'à quatre ; un ticket vide ne se paie pas.
  expect(ligne(partie, 'chasse')).toMatchObject({ etat: 'commande', inscrits: 0 })
  touche(partie, 'chasse')
  expect(partie.etat.evenements).toEqual([{ type: 'refus', article: 'chasse', raison: 'commande' }])
  expect(ligne(partie, 'kit').etat).toBe('disponible')
  paie(partie)
  expect(partie.etat.evenements).toEqual([])
  expect(partie.etat.argent).toBe(5000 - total)
  partie.liberer()
})

test('un ticket oublié n’est ni payé ni envoyé : la vague part sans lui, il attend au panier à l’intermède suivant', async () => {
  const partie = await creer()
  touche(partie, 'armure')
  avancer(partie, 0.6, { ecourter: true })
  expect(partie.etat).toMatchObject({ vague: 1, moment: 'intermede', armure: 0, panier: { ticket: ['armure'], enRoute: [], arrivee: [] } })
  expect(partie.etat.journal.argentDepense).toBe(0)
  expect(ligne(partie, 'armure').inscrits).toBe(1)
  // Loin du panier, rien ne se paie ni ne s'enlève.
  avancer(partie, 1.5, { avant: 1, lacet: SUD })
  expect(partie.etat.liste).toBeNull()
  paie(partie)
  enleve(partie, 'armure')
  expect(partie.etat.panier.ticket).toEqual(['armure'])
  partie.liberer()
})

test('une arme portée est « possédée » au panier ; le kit compte comme une construction au journal, au prix que Bricoleur baisse', async () => {
  const partie = await creer({ seconde: 'chasse' })
  expect(ligne(partie, 'chasse').etat).toBe('possede')
  expect(ligne(partie, 'munitions').etat).toBe('disponible')
  commander(partie, 'kit')
  expect(partie.etat.journal).toMatchObject({ argentDepense: B.barricade.prix, partConstructions: 1 })
  commander(partie, 'bricoleur')
  avancer(partie, 0.6, { ecourter: true })
  // La vague 1, vide, a fini : le joueur, resté au panier, a pris l'atout et le kit.
  expect(partie.etat).toMatchObject({ vague: 1, moment: 'intermede', kits: 1, atouts: ['bricoleur'] })
  expect(ligne(partie, 'bricoleur').etat).toBe('possede')
  expect(ligne(partie, 'kit').prix).toBe(Math.round(B.barricade.prix * (1 - ATOUTS.bricoleur.rabais)))
  partie.liberer()
})

test('la sulfateuse se commande dans les trois difficultés, plus chère que toute autre arme ; livrée, elle est en main, chargée, tire en continu et empêche de courir', async () => {
  for (const d of Object.values(DECORS.xiguan.difficultes)) expect(d.prix.sulfateuse).toBeGreaterThan(Math.max(d.prix.chasse, d.prix.assaut))
  const partie = await creer()
  commander(partie, 'sulfateuse')
  expect(partie.etat.argent).toBe(5000 - B.prix.sulfateuse)
  expect(partie.etat.arme.portees).toHaveLength(1)
  avancer(partie, 0.6, { ecourter: true })
  const { chargeur, reserve } = ARMES.sulfateuse
  expect(partie.etat.arme).toMatchObject({ enMain: 1, portees: [{ nom: 'pistolet' }, { nom: 'sulfateuse', balles: chargeur, reserve }] })
  expect(ligne(partie, 'sulfateuse').etat).toBe('possede')
  avancer(partie, 1, { tir: true })
  expect(partie.etat.arme.portees[1]!.balles).toBeLessThan(chargeur - 8)
  avancer(partie, 0.6, { avant: 1, lacet: SUD, sprint: true })
  const { x, z } = partie.etat.joueur
  avancer(partie, 0.5, { avant: 1, lacet: SUD, sprint: true })
  const parcouru = Math.hypot(partie.etat.joueur.x - x, partie.etat.joueur.z - z)
  expect(parcouru / 0.5).toBeGreaterThan(DEPLACEMENT.marche * 0.9)
  expect(parcouru / 0.5).toBeLessThan(DEPLACEMENT.marche * 1.05)
  partie.liberer()
})

test('S8 : quatre kits de mur au plus par commande, à leur prix que Bricoleur baisse, comptés en construction, livrés à part des barricades', async () => {
  const partie = await creer()
  commander(partie, 'bricoleur')
  const { argent } = partie.etat
  for (let n = 0; n < 5; n++) touche(partie, 'kitMur')
  expect(MURS_PAR_COMMANDE).toBe(4)
  expect(partie.etat.evenements).toEqual([{ type: 'refus', article: 'kitMur', raison: 'inscrit' }])
  paie(partie)
  expect(partie.etat.argent).toBe(argent - 4 * B.mur.prix)
  expect(partie.etat.journal.partConstructions).toBeCloseTo((4 * B.mur.prix) / (4 * B.mur.prix + B.prix.bricoleur))
  avancer(partie, 0.6, { ecourter: true })
  expect(partie.etat).toMatchObject({ vague: 1, moment: 'intermede', kits: 0, kitsMur: 4 })
  expect(ligne(partie, 'kitMur').prix).toBe(Math.round(B.mur.prix * (1 - ATOUTS.bricoleur.rabais)))
  partie.liberer()
})

test('S8 : autant de tourelles qu’on veut, chacune plus chère que celle d’avant, même détruite entre-temps', async () => {
  const partie = await creer({ difficulte: { ...ESSAI, vagues: [vague(0)], argentDeDepart: 100_000 } })
  partie.etat.vague = 9 // le calme avant la dixième
  partie.avancer(COMMANDES_NEUTRES)
  const { prix } = B.tourelle
  const cout = (rang: number) => Math.round(prix * (1 + rang / 2))
  for (let rang = 0; rang < 3; rang++) {
    expect(ligne(partie, 'kitTourelle')).toMatchObject({ prix: cout(rang), inscrits: rang, etat: 'disponible' })
    touche(partie, 'kitTourelle')
  }
  expect(partie.etat.liste!.total).toBe(cout(0) + cout(1) + cout(2))
  // Ôtée du ticket, c'est la dernière, la plus chère.
  enleve(partie, 'kitTourelle')
  expect(partie.etat.evenements).toEqual([{ type: 'rature', article: 'kitTourelle', prix: cout(2) }])
  paie(partie)
  expect(partie.etat.evenements).toMatchObject([{ type: 'commande', lignes: [{ quantite: 2, prix: cout(0) + cout(1) }], total: cout(0) + cout(1) }])
  expect(partie.etat.argent).toBe(100_000 - cout(0) - cout(1))
  expect(partie.etat.journal.vagues[0]!.achats.map((a) => a.prix)).toEqual([cout(0), cout(1)])
  // Payées, elles comptent pour la suite, à l'intermède d'après aussi, sans aucune debout.
  expect(ligne(partie, 'kitTourelle')).toMatchObject({ prix: cout(2), inscrits: 0, etat: 'disponible' })
  avancer(partie, 0.6, { ecourter: true })
  expect(partie.etat).toMatchObject({ vague: 10, moment: 'intermede', kitsTourelle: 2 })
  expect(ligne(partie, 'kitTourelle').prix).toBe(cout(2))
  partie.liberer()
})

test('la tourelle ne se commande pas avant le calme de la vague 10, même riche, et le refus le dit', async () => {
  const partie = await creer({ difficulte: { ...ESSAI, argentDeDepart: 100_000 } })
  for (const vague of [0, 8]) {
    partie.etat.vague = vague
    partie.avancer(COMMANDES_NEUTRES)
    expect(ligne(partie, 'kitTourelle').etat).toBe('tropTot')
    touche(partie, 'kitTourelle')
    expect(partie.etat.evenements).toEqual([{ type: 'refus', article: 'kitTourelle', raison: 'tropTot' }])
    expect(partie.etat.panier.ticket).toEqual([])
  }
  partie.etat.vague = 9
  partie.avancer(COMMANDES_NEUTRES)
  touche(partie, 'kitTourelle')
  expect(partie.etat.panier.ticket).toEqual(['kitTourelle'])
  partie.liberer()
})

test('huit kits au plus par intermède, ticket et panier ensemble ; un article que le reste ne paie pas se refuse', async () => {
  const partie = await creer()
  expect(KITS_PAR_COMMANDE).toBe(8)
  commander(partie, 'kit', 'kit', 'kit', 'kit', 'kit', 'kit')
  for (let n = 1; n <= 2; n++) {
    touche(partie, 'kit')
    expect(ligne(partie, 'kit').inscrits).toBe(n)
  }
  touche(partie, 'kit')
  expect(partie.etat.evenements).toEqual([{ type: 'refus', article: 'kit', raison: 'inscrit' }])
  expect(ligne(partie, 'kit').inscrits).toBe(2)
  partie.liberer()
  // De quoi payer deux kits, pas trois : le troisième est trop cher à cause des deux premiers.
  const pauvre = await creerPartie({ decor: XIGUAN, ouvert: true, difficulte: { ...ESSAI, argentDeDepart: 2 * B.barricade.prix + 1 } })
  for (let n = 0; n < 3; n++) touche(pauvre, 'kit')
  expect(pauvre.etat.evenements).toEqual([{ type: 'refus', article: 'kit', raison: 'tropCher' }])
  expect(pauvre.etat.liste).toMatchObject({ total: 2 * B.barricade.prix, reste: 1 })
  paie(pauvre)
  expect(pauvre.etat.argent).toBe(1)
  pauvre.liberer()
})

test('la commande part dès qu’elle est payée, revient à l’intermède suivant et attend le joueur au pied de la grue, même pendant une vague', async () => {
  const partie = await creer()
  const commande: Article[] = ['chasse', 'kit', 'kit', 'armure']
  commander(partie, ...commande)
  // Le joueur s'éloigne du panier, puis lance la vague 1, vide : le panier, déjà parti, redescend sans lui.
  avancer(partie, 1.5, { avant: 1, lacet: SUD })
  expect(partie.etat.liste).toBeNull()
  expect(partie.etat.panier).toMatchObject({ ticket: [], enRoute: commande, arrivee: [] })
  avancer(partie, 0.6, { ecourter: true })
  expect(partie.etat).toMatchObject({ vague: 1, moment: 'intermede', kits: 0, armure: 0, panier: { enRoute: [], arrivee: commande } })
  expect(partie.etat.arme.portees).toHaveLength(1)
  expect(partie.etat.journal.vagues[0]!.achats.map((a) => [a.article, a.point])).toEqual(commande.map((article) => [article, 'panier']))
  // Pendant la vague 2, il revient au panier : il prend tout.
  avancer(partie, 0.6, { ecourter: true })
  expect(partie.etat).toMatchObject({ vague: 2, moment: 'vague' })
  let livraison: Etat['evenements'] = []
  for (let pas = 0; pas < 1.5 / PAS; pas++) {
    partie.avancer({ ...COMMANDES_NEUTRES, avant: 1, lacet: 0 })
    livraison = [...livraison, ...partie.etat.evenements.filter((e) => e.type === 'livraison')]
  }
  expect(livraison).toEqual([{ type: 'livraison', articles: commande }])
  expect(partie.etat).toMatchObject({ moment: 'vague', kits: 2, panier: { enRoute: [], arrivee: [] } })
  expect(partie.etat.armure).toBeGreaterThan(0)
  expect(partie.etat.arme.portees.map((p) => p.nom)).toContain('chasse')
  // Pendant une vague on ne commande pas : la liste ne s'affiche qu'à l'intermède.
  expect(partie.etat.liste).toBeNull()
  partie.liberer()
})

test('tout attend une vague : pendant qu’elle dure, la commande est en route et le joueur, resté au panier, n’a rien reçu, pas même les munitions', async () => {
  // Une goule sans dégât, venue du bout du quai : la vague 1 dure.
  const partie = await creer({ seconde: 'assaut', difficulte: { ...ESSAI, vagues: [vague(1)] } })
  // Il vide une part de son chargeur vers l'eau et recharge : sa réserve n'est plus pleine.
  avancer(partie, 1, { tir: true })
  avancer(partie, ARMES.assaut.rechargement + 0.5, { recharger: true })
  const reserve = partie.etat.arme.portees[1]!.reserve
  expect(reserve).toBeLessThan(ARMES.assaut.reserve)
  const commande: Article[] = ['munitions', 'soins', 'armure', 'kit']
  commander(partie, ...commande)
  expect(partie.etat.arme.portees[1]!.reserve).toBe(reserve)
  avancer(partie, 0.6, { ecourter: true })
  avancer(partie, 2)
  expect(partie.etat).toMatchObject({ vague: 1, moment: 'vague', kits: 0, armure: 0, panier: { enRoute: commande, arrivee: [] } })
  expect(partie.etat.arme.portees[1]!.reserve).toBe(reserve)
  partie.liberer()
})

test('les soins aussi attendent une vague : inscrits, puis partis avec le panier, ils n’ont encore rien rendu', async () => {
  const partie = await creer()
  // Le Cuir épais, livré après la vague 1 (vide), laisse de la vie à rendre : 100 sur 150.
  commander(partie, 'cuirEpais')
  avancer(partie, 0.6, { ecourter: true })
  const { vie, vieMax } = partie.etat
  expect(vie).toBeLessThan(vieMax)
  commander(partie, 'soins')
  expect(partie.etat.vie).toBe(vie)
  avancer(partie, 0.6, { ecourter: true })
  avancer(partie, 2)
  expect(partie.etat).toMatchObject({ vague: 2, moment: 'vague', vie, panier: { enRoute: ['soins'], arrivee: [] } })
  partie.liberer()
})

test('soins et Cuir épais sur le même papier, dans cet ordre : la livraison rend toute la vie, la nouvelle comprise', async () => {
  const partie = await creer()
  commander(partie, 'soins', 'cuirEpais')
  avancer(partie, 0.6, { ecourter: true })
  expect(partie.etat).toMatchObject({ vague: 1, moment: 'intermede', panier: { arrivee: [] } })
  expect(partie.etat.vieMax).toBeGreaterThan(100)
  expect(partie.etat.vie).toBe(partie.etat.vieMax)
  partie.liberer()
})

test('le ticket gardé suit le prix du jour : le Bricoleur livré entre-temps baisse le kit, et le total affiché est ce qui se paie', async () => {
  const partie = await creer()
  commander(partie, 'bricoleur')
  touche(partie, 'kit')
  touche(partie, 'kit')
  avancer(partie, 0.6, { ecourter: true })
  const { argent, liste } = partie.etat
  expect(liste!.total).toBe(2 * Math.round(B.barricade.prix * (1 - ATOUTS.bricoleur.rabais)))
  paie(partie)
  expect(partie.etat.evenements).toMatchObject([{ type: 'commande', total: liste!.total }])
  expect(partie.etat.argent).toBe(argent - liste!.total)
  partie.liberer()
})

test('ajouter et payer au même pas : l’article ajouté est payé avec le reste', async () => {
  const partie = await creer()
  partie.avancer({ ...COMMANDES_NEUTRES, acheter: ARTICLES.panier.indexOf('kit'), valider: true })
  expect(partie.etat.panier).toMatchObject({ ticket: [], enRoute: ['kit'] })
  expect(partie.etat.argent).toBe(5000 - B.barricade.prix)
  partie.liberer()
})

test('aucune balle n’est offerte : ni à la fin d’une vague, ni par un ennemi mort ; le panier ne rapporte que la commande, huit lots de munitions au plus', async () => {
  const partie = await creer({ difficulte: { ...ESSAI, vagues: [vague(0), vague(0), vague(4)], ennemis: { ...ESSAI.ennemis, goule: { ...ESSAI.ennemis.goule, vie: 1 } } }, hasard: () => 0 })
  const pistolet = () => partie.etat.arme.portees[0]!
  const { reserve } = pistolet()
  const vus: Etat['evenements'] = []
  const jouer = (secondes: number, commandes: () => Partial<Commandes> = () => ({})) => {
    for (let pas = 0; pas < secondes / PAS; pas++) (partie.avancer({ ...COMMANDES_NEUTRES, ...commandes() }), vus.push(...partie.etat.evenements))
  }
  jouer(0.6, () => ({ ecourter: true }))
  expect(partie.etat).toMatchObject({ vague: 1, moment: 'intermede' })
  expect([pistolet().reserve, vus.filter((e) => e.type === 'livraison')]).toEqual([reserve, []])
  for (let n = 0; n < MUNITIONS.parCommande; n++) touche(partie, 'munitions')
  expect(ligne(partie, 'munitions')).toMatchObject({ etat: 'inscrit', inscrits: MUNITIONS.parCommande, somme: MUNITIONS.parCommande * B.prix.munitions })
  paie(partie)
  expect(pistolet().reserve).toBe(reserve)
  jouer(0.6, () => ({ ecourter: true }))
  expect(vus.filter((e) => e.type === 'livraison')).toEqual([{ type: 'livraison', articles: Array(MUNITIONS.parCommande).fill('munitions') }])
  expect(pistolet().reserve).toBe(reserve + MUNITIONS.parCommande * MUNITIONS.balles)
  partie.liberer()
  for (const { chanceMunitions } of Object.values(DECORS.xiguan.difficultes)) expect(chanceMunitions).toBe(0)
})

test('un lot de munitions sert tout ce qu’il porte : des balles de pistolet, et un tiers de la réserve de chaque arme payante, sans dépasser son plein', async () => {
  const partie = await creer({ seconde: 'assaut', difficulte: { ...ESSAI, vagues: [vague(0), vague(0)] } })
  const [pistolet, assaut] = partie.etat.arme.portees as [Portee, Portee]
  const balles = pistolet.reserve
  assaut.reserve = 0
  commander(partie, 'munitions', 'munitions')
  avancer(partie, 0.6, { ecourter: true })
  expect(MUNITIONS.balles).toBe(12 * PISTOLET.chargeur)
  expect([pistolet.reserve, assaut.reserve]).toEqual([balles + 2 * MUNITIONS.balles, 2 * Math.ceil(ARMES.assaut.reserve / 3)])
  commander(partie, 'munitions', 'munitions')
  avancer(partie, 0.6, { ecourter: true })
  expect(assaut.reserve).toBe(ARMES.assaut.reserve)
  partie.liberer()
})

/**
 * Le critère 9 (#113) : le joueur qui n'a que son pistolet, manque un tir sur deux et ne frappe jamais. La commande payée avant une vague arrive après elle : à chaque
 * calme, il paie ce qu'il lui faudra pour la vague d'après celle qui vient, avec l'argent des ennemis déjà tués.
 */
test.for(Object.entries(DECORS.xiguan.difficultes))('les balles, préréglage %s : de la vague 2 à la 8, celles du soldat et celles qu’il achète suffisent, et lui laissent plus de la moitié de son argent', ([, d]) => {
  const besoin = (numero: number) => {
    const tirs = composerVague(d, numero).ennemis.reduce((somme, { vie }) => somme + Math.ceil(vie / PISTOLET.degats), 0)
    return Math.ceil(2 * tirs * (1 + CHANCE)) // quelques-uns se relèvent
  }
  const gain = (numero: number) => d.prime + composerVague(d, numero).ennemis.reduce((somme, { type }) => somme + d.ennemis[type].gain, 0)
  let [balles, argent, gagne, paye] = [XIGUAN.pistolets!.soldat!.balles + PISTOLET.chargeur, d.argentDeDepart, d.argentDeDepart, 0]
  argent += gain(1)
  gagne += gain(1)
  for (let numero = 2; numero <= 8; numero++) {
    // Avant cette vague : ce qui manquera à la suivante.
    const reste = balles - besoin(numero)
    expect(reste, `vague ${numero}`).toBeGreaterThanOrEqual(0)
    const lots = numero < 8 ? Math.max(0, Math.ceil((besoin(numero + 1) - reste) / MUNITIONS.balles)) : 0
    expect(lots, `vague ${numero}, dans une commande`).toBeLessThanOrEqual(MUNITIONS.parCommande)
    argent -= lots * d.prix.munitions
    paye += lots * d.prix.munitions
    expect(argent, `vague ${numero}, argent`).toBeGreaterThanOrEqual(0)
    balles = reste + lots * MUNITIONS.balles
    argent += gain(numero)
    gagne += gain(numero)
  }
  expect(paye / gagne).toBeLessThan(0.5)
})

test('la dernière vague tenue, ce qu’on commande avant de sortir arrive tout de suite : aucune vague ne le ramènerait', async () => {
  const partie = await creer({ sortie: true, difficulte: { ...ESSAI, derniere: 1 } })
  avancer(partie, 1, { ecourter: true })
  expect([partie.etat.victoire, partie.etat.finie]).toEqual([true, false])
  commander(partie, 'kit')
  avancer(partie, 0.1)
  expect(partie.etat).toMatchObject({ kits: 1, panier: { enRoute: [], arrivee: [] } })
  partie.liberer()
})
