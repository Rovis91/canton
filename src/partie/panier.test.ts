// La commande au panier du câble (cahier v0.12 § 4 ; réponses du porteur du 2026-12-25) : on commande au pied de la grue pendant
// l'intermède, tout arrive à l'intermède suivant et attend le joueur, la pose d'une barricade demande un kit, rien ne se répare.
import { expect, test } from 'vitest'
import { ARTICLES, ATOUTS, KITS_PAR_COMMANDE, type Article } from './achats.ts'
import { ARMES } from './arme.ts'
import { creerConstruction } from './construction.ts'
import { DECORS } from './decors.ts'
import { COMMANDES_NEUTRES, PAS, creerPartie, type Commandes, type Etat, type Options, type Partie } from './partie.ts'
import { XIGUAN } from './xiguan.ts'

const { B } = DECORS.xiguan.difficultes
const vague = (goules: number) => ({ goules, brutes: 0, entrees: [0], cadence: 1 })
/** Riche ; la vague 1 est vide (finie au pas où elle commence), la vague 2 est une goule sans dégât venue du bout du quai. */
const ESSAI = { ...B, argentDeDepart: 5000, vagues: [vague(0), vague(1)], ennemis: { ...B.ennemis, goule: { ...B.ennemis.goule, degats: 0 } } }
const creer = (options: Options = {}) => creerPartie({ decor: XIGUAN, difficulte: ESSAI, ...options })
const avancer = (partie: Partie, secondes: number, commandes: Partial<Commandes> = {}) => {
  for (let pas = 0; pas < secondes / PAS; pas++) partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
}
const touche = (partie: Partie, article: Article) => partie.avancer({ ...COMMANDES_NEUTRES, acheter: ARTICLES.panier.indexOf(article) })
const ligne = (partie: Partie, article: Article) => partie.etat.liste!.articles.find((a) => a.nom === article)!
const SUD = Math.PI

test('au départ du quartier le joueur est au panier : neuf articles, le kit au prix de la barricade ; inscrire paie et ne donne rien, rayer rend', async () => {
  const partie = await creer()
  expect(partie.etat.liste!.point).toBe('panier')
  expect(partie.etat.liste!.articles.map((a) => a.nom)).toEqual(ARTICLES.panier)
  expect(ligne(partie, 'kit').prix).toBe(B.barricade.prix)
  // Sans arme payante portée, des munitions ne serviraient à rien ; à pleine vie les soins se commandent quand même, pour la vague.
  expect(ligne(partie, 'munitions').etat).toBe('plein')
  expect(ligne(partie, 'soins').etat).toBe('disponible')
  touche(partie, 'chasse')
  expect(partie.etat.argent).toBe(5000 - B.prix.chasse)
  expect(partie.etat.arme.portees).toHaveLength(1)
  expect(ligne(partie, 'chasse')).toMatchObject({ etat: 'inscrit', inscrits: 1 })
  // Une arme commandée arrive réserve pleine : pas de munitions à commander avec elle.
  expect(ligne(partie, 'munitions').etat).toBe('plein')
  touche(partie, 'chasse')
  expect(partie.etat.evenements).toContainEqual({ type: 'rature', article: 'chasse', prix: B.prix.chasse })
  expect(partie.etat.argent).toBe(5000)
  expect(partie.etat.journal.argentDepense).toBe(0)
  expect(ligne(partie, 'chasse')).toMatchObject({ etat: 'disponible', inscrits: 0 })
  partie.liberer()
})

test('une arme portée est « possédée » au panier ; le kit compte comme une construction au journal, au prix que Bricoleur baisse', async () => {
  const partie = await creer({ seconde: 'chasse' })
  expect(ligne(partie, 'chasse').etat).toBe('possede')
  expect(ligne(partie, 'munitions').etat).toBe('disponible')
  touche(partie, 'kit')
  expect(partie.etat.journal).toMatchObject({ argentDepense: B.barricade.prix, partConstructions: 1 })
  touche(partie, 'bricoleur')
  avancer(partie, 0.6, { ecourter: true })
  // La vague 1, vide, a fini : le joueur, resté au panier, a pris l'atout et le kit.
  expect(partie.etat).toMatchObject({ vague: 1, moment: 'intermede', kits: 1, atouts: ['bricoleur'] })
  expect(ligne(partie, 'bricoleur').etat).toBe('possede')
  expect(ligne(partie, 'kit').prix).toBe(Math.round(B.barricade.prix * (1 - ATOUTS.bricoleur.rabais)))
  partie.liberer()
})

test('un papier porte quatre kits au plus ; la touche de trop, ou celle qu’on ne peut plus payer, les raye tous', async () => {
  const partie = await creer()
  expect(KITS_PAR_COMMANDE).toBe(4)
  for (let n = 1; n <= KITS_PAR_COMMANDE; n++) {
    touche(partie, 'kit')
    expect(ligne(partie, 'kit').inscrits).toBe(n)
  }
  expect(ligne(partie, 'kit').etat).toBe('inscrit')
  touche(partie, 'kit')
  expect(ligne(partie, 'kit').inscrits).toBe(0)
  expect(partie.etat.argent).toBe(5000)
  partie.liberer()
  const pauvre = await creerPartie({ decor: XIGUAN, difficulte: { ...ESSAI, argentDeDepart: B.barricade.prix + 1 } })
  touche(pauvre, 'kit')
  expect(ligne(pauvre, 'kit')).toMatchObject({ etat: 'inscrit', inscrits: 1 })
  expect(ligne(pauvre, 'chasse').etat).toBe('tropCher')
  pauvre.liberer()
})

test('la commande part quand la vague commence, revient à l’intermède suivant et attend le joueur au pied de la grue, même pendant une vague', async () => {
  const partie = await creer()
  const commande: Article[] = ['chasse', 'kit', 'kit', 'armure']
  for (const article of commande) touche(partie, article)
  // Le joueur s'éloigne du panier, puis lance la vague 1, vide : le panier remonte et redescend sans lui.
  avancer(partie, 1.5, { avant: 1, lacet: SUD })
  expect(partie.etat.liste).toBeNull()
  expect(partie.etat.panier).toMatchObject({ papier: commande.map((nom) => ({ nom })), enRoute: [], arrivee: [] })
  avancer(partie, 0.6, { ecourter: true })
  expect(partie.etat).toMatchObject({ vague: 1, moment: 'intermede', kits: 0, armure: 0, panier: { papier: [], enRoute: [], arrivee: commande } })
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
  expect(partie.etat).toMatchObject({ moment: 'vague', kits: 2, panier: { papier: [], enRoute: [], arrivee: [] } })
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
  for (const article of commande) touche(partie, article)
  expect(partie.etat.arme.portees[1]!.reserve).toBe(reserve)
  avancer(partie, 0.6, { ecourter: true })
  avancer(partie, 2)
  expect(partie.etat).toMatchObject({ vague: 1, moment: 'vague', kits: 0, armure: 0, panier: { papier: [], enRoute: commande, arrivee: [] } })
  expect(partie.etat.arme.portees[1]!.reserve).toBe(reserve)
  partie.liberer()
})

test('les soins aussi attendent une vague : inscrits, puis partis avec le panier, ils n’ont encore rien rendu', async () => {
  const partie = await creer()
  // Le Cuir épais, livré après la vague 1 (vide), laisse de la vie à rendre : 100 sur 150.
  touche(partie, 'cuirEpais')
  avancer(partie, 0.6, { ecourter: true })
  const { vie, vieMax } = partie.etat
  expect(vie).toBeLessThan(vieMax)
  touche(partie, 'soins')
  expect(partie.etat.vie).toBe(vie)
  avancer(partie, 0.6, { ecourter: true })
  avancer(partie, 2)
  expect(partie.etat).toMatchObject({ vague: 2, moment: 'vague', vie, panier: { enRoute: ['soins'], arrivee: [] } })
  partie.liberer()
})

test('soins et Cuir épais sur le même papier, dans cet ordre : la livraison rend toute la vie, la nouvelle comprise', async () => {
  const partie = await creer()
  touche(partie, 'soins')
  touche(partie, 'cuirEpais')
  avancer(partie, 0.6, { ecourter: true })
  expect(partie.etat).toMatchObject({ vague: 1, moment: 'intermede', panier: { arrivee: [] } })
  expect(partie.etat.vieMax).toBeGreaterThan(100)
  expect(partie.etat.vie).toBe(partie.etat.vieMax)
  partie.liberer()
})

test('poser une barricade demande un kit et ne coûte rien sur place', async () => {
  const devant = { x: 23, z: 61.5 }
  const sans = await creer({ depart: devant })
  expect(sans.etat.invite).toMatchObject({ emplacement: 'fenetreDesLogis', action: 'poser', prix: 0, refus: 'sansKit' })
  sans.liberer()
  const partie = await creer({ depart: devant, kits: 1 })
  expect(partie.etat.invite).toMatchObject({ action: 'poser', prix: 0, refus: null })
  avancer(partie, B.barricade.pose + 0.1, { interagir: true })
  expect(partie.etat.emplacements.find((e) => e.nom === 'fenetreDesLogis')!.etat).toBe('intacte')
  expect(partie.etat).toMatchObject({ kits: 0, argent: 5000 })
  partie.liberer()
})

test('avec le panier une barricade abîmée ne se répare pas ; tombée, elle se repose avec un kit', () => {
  const emplacement = { nom: 'porte', solidite: B.barricade.solidite / 4, etat: 'abimee', touche: false }
  const etat = { joueur: { x: 0, z: 2, pieds: 0, auSol: true }, moment: 'intermede', kits: 1, argent: 5000, rabais: 0, emplacements: [emplacement], evenements: [], invite: null } as unknown as Etat
  const volume = { centre: [0, 1.5, 0], taille: [4, 3, 0.4] } as const
  const construction = (enKit: boolean) => creerConstruction(etat, [['porte', { centre: [...volume.centre], taille: [...volume.taille] }]], B, { barricade: () => {} }, { fermer: () => {} }, () => {}, enKit)
  expect(construction(false).inviter()).toMatchObject({ action: 'reparer' })
  expect(construction(true).inviter()).toBeNull()
  emplacement.solidite = 0
  expect(construction(true).inviter()).toMatchObject({ action: 'poser', prix: 0, refus: null })
})
