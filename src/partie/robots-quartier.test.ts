// Les robots dans le quartier (spec E4, « Simulation de référence ») : ce que le décor leur dit, et la commande au panier.
import { expect, test } from 'vitest'
import { DECORS } from './decors.ts'
import { creerNavigation } from './navigation.ts'
import { COMMANDES_NEUTRES, creerPartie } from './partie.ts'
import { enPas } from './pas.ts'
import { HAUTEUR_YEUX, creerPhysique } from './physique.ts'
import { viserLaPose } from './pose.ts'
import { articleVoulu, creerRobotJoueur } from './robots.ts'
import { jouerPartie } from './simulation.ts'
import { XIGUAN } from './xiguan.ts'

const { B } = DECORS.xiguan.difficultes

test('la boucle et les recoins du quartier sont sur le sol des ennemis, cassables debout ; la boucle se suit d’un point au suivant sans rien casser', async () => {
  const navigation = await creerNavigation(XIGUAN)
  for (const nom of Object.keys(XIGUAN.cassables!)) navigation.fermer(nom, true)
  const { boucle, recoins } = XIGUAN.robots!
  const pres = { x: 0.5, y: 0.5, z: 0.5 }
  for (const [rang, point] of boucle.entries()) {
    expect(navigation.sol(point, pres), `boucle ${rang}`).not.toBeNull()
    // D'un point au suivant, à peine plus que la ligne droite : la boucle suit les rues.
    const suivant = boucle[(rang + 1) % boucle.length]!
    expect(navigation.chemin(point, suivant), `boucle ${rang}`).toBeLessThan(1.3 * Math.hypot(suivant.x - point.x, suivant.z - point.z) + 2)
  }
  // Au moins huit recoins, un par lieu au moins, dont le côté abrité de chaque emplacement de barricade.
  expect(recoins.length).toBeGreaterThanOrEqual(8)
  const physique = await creerPhysique(XIGUAN.paves, XIGUAN.depart)
  for (const [rang, { ou, devant, barricade }] of recoins.entries()) {
    expect(navigation.sol(ou, pres), `recoin ${rang}`).not.toBeNull()
    expect(navigation.sol(devant, pres), `devant ${rang}`).not.toBeNull()
    // Du pied de la grue au recoin, puis devant sa barricade : un chemin existe.
    expect(navigation.chemin({ x: XIGUAN.depart.x, y: 0, z: XIGUAN.depart.z }, ou), `recoin ${rang}`).not.toBeNull()
    expect(navigation.chemin(ou, devant), `devant ${rang}`).not.toBeNull()
    // De là, chacune de ses pièces se pose.
    if (typeof barricade === 'string') throw new Error('Le quartier n’a plus d’emplacement fixe')
    for (const { x, z, lacet } of barricade) expect(viserLaPose(physique, XIGUAN, { ...devant, pieds: devant.y }, { lacet: 0, tangage: 0 }, HAUTEUR_YEUX, { lacet, ou: { x, z } }).refus, `pièce en ${x}, ${z}`).toBeNull()
  }
  physique.liberer()
  navigation.liberer()
})

test('au panier, un robot ne recommande pas ce qui est déjà sur son ticket, payé, en route ou à prendre', async () => {
  const partie = await creerPartie({ decor: XIGUAN, difficulte: { ...B, argentDeDepart: 7000 }, ennemis: [] })
  const { etat } = partie
  const voulus: string[] = []
  // Il inscrit ce que sa liste demande, article après article, sans refus.
  for (let article = articleVoulu('econome', etat, B.prix); article && voulus.length < 12; article = articleVoulu('econome', etat, B.prix)) {
    voulus.push(article)
    partie.avancer({ ...COMMANDES_NEUTRES, acheter: etat.liste!.articles.findIndex((a) => a.nom === article) })
    expect(etat.evenements.map((e) => e.type)).toEqual(['achat'])
  }
  expect(voulus).toEqual(['chasse', 'bricoleur', 'mainsSures', 'assaut', 'sulfateuse', 'cuirEpais', 'armure'].toSorted((a, b) => (a === 'armure' ? 1 : b === 'armure' ? -1 : B.prix[a as 'chasse'] - B.prix[b as 'chasse'])))
  expect(etat.panier.ticket).toEqual(voulus)
  // Blessé, la réserve d'une arme payante vide : les soins s'inscrivent une fois, les munitions jusqu'à la remplir.
  const blesse = (ticket: string[]) => ({ ...etat, vie: 1, arme: { ...etat.arme, portees: [...etat.arme.portees, { ...etat.arme.portees[0]!, nom: 'chasse', reserve: 0 }] }, panier: { ...etat.panier, ticket } }) as typeof etat
  expect(articleVoulu('coureur', blesse([]), B.prix)).toBe('soins')
  expect(articleVoulu('coureur', blesse(['soins']), B.prix)).toBe('munitions')
  expect(articleVoulu('coureur', blesse(['soins', 'munitions']), B.prix)).toBe('munitions')
  expect(articleVoulu('coureur', blesse(['soins', 'munitions', 'munitions', 'munitions']), B.prix)).toBeNull()
  partie.liberer()
})

test('le campeur du quartier commande un kit au panier, le prend à l’intermède suivant et pose sa barricade', { tags: ['long'] }, async () => {
  // La graine 1 lui donne le recoin de rang 1, derrière le pont de l'auberge ; la vague 1 est vide : finie au pas où elle commence.
  // Il ferme le pont de deux pièces, une barricade et un mur : un kit de chaque.
  // L'armure hors de prix : il la prendrait avant ses kits.
  const essai = { ...B, argentDeDepart: 620, prix: { ...B.prix, armure: 9999 }, vagues: [{ goules: 0, brutes: 0, cadence: 1 }, ...B.vagues] }
  const { etat } = await jouerPartie('campeur', XIGUAN, essai, 1, { vague: 99, pas: enPas(100) })
  const [premiere, deuxieme] = etat.journal.vagues
  expect(premiere!.achats.map((a) => a.article).filter((a) => a.startsWith('kit'))).toEqual(['kit', 'kitMur'])
  expect(deuxieme!.constructions).toMatchObject([{ geste: 'pose', sorte: 'barricade' }, { geste: 'pose', sorte: 'mur' }])
  expect(etat.emplacements.filter((e) => e.posee && Math.abs(e.volume.centre[0] - 78.4) < 0.1)).toHaveLength(2)
})

test('le campeur riche commande une fois chacun de ses kits, après ses armes, et ses deux tourelles une fois en vente', { tags: ['long'] }, async () => {
  // Une goule par vague : il a de quoi tout payer, rien ne casse ce qu'il pose. La partie commence au calme de la dixième, où les tourelles sont en vente.
  const essai = { ...B, argentDeDepart: 20_000, facteur: 1, vagues: [{ goules: 1, brutes: 0, cadence: 1 }] }
  const partie = await creerPartie({ decor: XIGUAN, ouvert: true, difficulte: essai, graine: 1 })
  const robot = await creerRobotJoueur('campeur', essai, 1, XIGUAN)
  const { etat } = partie
  etat.vague = 9
  while (etat.vague < 13 && etat.pas < enPas(400)) partie.avancer(robot.commandes(etat))
  expect(etat.vague).toBe(13)
  const articles = etat.journal.vagues.flatMap((v) => v.achats.map((a): string => a.article))
  expect(articles.filter((a) => a.startsWith('kit'))).toEqual(['kit', 'kitMur', 'kitTourelle', 'kitTourelle'])
  expect(articles.indexOf('assaut')).toBeLessThan(articles.indexOf('kit'))
  expect(etat.emplacements.filter((e) => e.sorte === 'tourelle' && e.solidite > 0)).toHaveLength(2)
  robot.liberer()
  partie.liberer()
})

test.for(XIGUAN.robots!.recoins.map((_, rang) => rang))('le campeur du recoin %i ferme sa porte et pose deux tourelles autour de lui, sans emplacement prévu', async (rang) => {
  // Une vague vide, puis il pose ce qu'il porte.
  const partie = await creerPartie({ decor: XIGUAN, ouvert: true, difficulte: { ...B, argentDeDepart: 0, vagues: [{ goules: 0, brutes: 0, cadence: 1 }, ...B.vagues] }, kits: 1, kitsMur: 1, kitsTourelle: 2 })
  const robot = await creerRobotJoueur('campeur', B, rang, XIGUAN)
  const { etat } = partie
  while (etat.vague === 0 && etat.pas < enPas(70)) partie.avancer(robot.commandes(etat))
  const { ou } = XIGUAN.robots!.recoins[rang]!
  const debout = etat.emplacements.filter((e) => e.posee && e.solidite > 0)
  expect(debout.map((e) => e.sorte)).toEqual(['barricade', 'mur', 'tourelle', 'tourelle'])
  for (const { volume } of debout.slice(2)) expect(Math.hypot(volume.centre[0] - ou.x, volume.centre[2] - ou.z)).toBeLessThan(4)
  robot.liberer()
  partie.liberer()
})

test.for(['econome', 'campeur'] as const)('%s : l’argent manque pour tout prendre ; il paie son ticket et repart, sans un refus', async (nom) => {
  const vague = { goules: 0, brutes: 0, cadence: 1 }
  const difficulte = { ...B, argentDeDepart: 700, vagues: [vague, vague, vague] }
  const partie = await creerPartie({ decor: XIGUAN, ouvert: true, difficulte })
  const robot = await creerRobotJoueur(nom, difficulte, 1, XIGUAN)
  const vus: string[] = []
  for (let pas = 0; pas < enPas(30); pas++) {
    partie.avancer(robot.commandes(partie.etat))
    vus.push(...partie.etat.evenements.map((e) => e.type))
  }
  expect(vus).toContain('commande')
  expect(vus).not.toContain('refus')
  expect(partie.etat.panier.ticket).toEqual([])
  robot.liberer()
  partie.liberer()
})

test.for(['campeur', 'econome', 'coureur'] as const)('%s : entre deux vagues, une boîte hors d’atteinte ne le retient pas ; à bout de patience, il va sonner', async (nom) => {
  const partie = await creerPartie({ decor: XIGUAN, difficulte: B, ennemis: [] })
  const robot = await creerRobotJoueur(nom, B, 1, XIGUAN)
  const { joueur, arme } = partie.etat
  // Il n'avance pas : la boîte reste deux mètres au nord, le gong est au sud.
  const etat = { ...partie.etat, argent: 0, boites: [{ x: joueur.x, z: joueur.z - 2, pieds: joueur.pieds }], arme: { ...arme, portees: [...arme.portees, { ...arme.portees[0]!, nom: 'chasse' as const, reserve: 1 }] } }
  const versLeSud = () => {
    const { lacet, avant, droite } = robot.commandes(etat)
    return -Math.cos(lacet) * avant - Math.sin(lacet) * droite
  }
  expect(versLeSud()).toBeLessThan(-0.9)
  for (let i = 0; i < enPas(46); i++) robot.commandes(etat)
  expect(versLeSud()).toBeGreaterThan(0)
  robot.liberer()
  partie.liberer()
})
