// Les robots dans le quartier (spec E4, « Simulation de référence ») : ce que le décor leur dit, et la commande au panier.
import { expect, test } from 'vitest'
import { DECORS } from './decors.ts'
import { creerNavigation } from './navigation.ts'
import { COMMANDES_NEUTRES, creerPartie } from './partie.ts'
import { enPas } from './pas.ts'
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
  const barricades = Object.keys(XIGUAN.emplacements!).filter((nom) => !XIGUAN.cassables![nom])
  expect(new Set(recoins.map((r) => r.barricade))).toEqual(new Set(barricades))
  for (const [rang, { ou, devant, barricade }] of recoins.entries()) {
    expect(navigation.sol(ou, pres), `recoin ${rang}`).not.toBeNull()
    expect(navigation.sol(devant, pres), `devant ${rang}`).not.toBeNull()
    // Du pied de la grue au recoin, puis devant sa barricade : un chemin existe.
    expect(navigation.chemin({ x: XIGUAN.depart.x, y: 0, z: XIGUAN.depart.z }, ou), `recoin ${rang}`).not.toBeNull()
    expect(navigation.chemin(ou, devant), `devant ${rang}`).not.toBeNull()
    // Il pose de moins de 3 m, au niveau de l'emplacement.
    const { centre, taille } = XIGUAN.emplacements![barricade]!
    expect(Math.hypot(Math.max(0, Math.abs(devant.x - centre[0]) - taille[0] / 2), Math.max(0, Math.abs(devant.z - centre[2]) - taille[2] / 2)), `devant ${rang}`).toBeLessThan(3)
    expect(devant.y, `devant ${rang}`).toBeCloseTo(centre[1] - taille[1] / 2, 5)
  }
  navigation.liberer()
})

test('au panier, un robot ne recommande pas ce qui est déjà sur son ticket, payé, en route ou à prendre', async () => {
  const partie = await creerPartie({ decor: XIGUAN, difficulte: { ...B, argentDeDepart: 5000 }, ennemis: [] })
  const { etat } = partie
  const voulus: string[] = []
  // Il inscrit ce que sa liste demande, article après article, sans refus.
  for (let article = articleVoulu('econome', etat, B.prix); article && voulus.length < 12; article = articleVoulu('econome', etat, B.prix)) {
    voulus.push(article)
    partie.avancer({ ...COMMANDES_NEUTRES, acheter: etat.liste!.articles.findIndex((a) => a.nom === article) })
    expect(etat.evenements.map((e) => e.type)).toEqual(['achat'])
  }
  expect(voulus).toEqual(['chasse', 'bricoleur', 'mainsSures', 'assaut', 'cuirEpais', 'armure'].toSorted((a, b) => (a === 'armure' ? 1 : b === 'armure' ? -1 : B.prix[a as 'chasse'] - B.prix[b as 'chasse'])))
  expect(etat.panier.ticket).toEqual(voulus)
  // Blessé, la réserve d'une arme payante vide : soins et munitions s'inscrivent une fois chacun, pas deux.
  const blesse = (ticket: string[]) => ({ ...etat, vie: 1, arme: { ...etat.arme, portees: [...etat.arme.portees, { ...etat.arme.portees[0]!, nom: 'chasse', reserve: 0 }] }, panier: { ...etat.panier, ticket } }) as typeof etat
  expect(articleVoulu('coureur', blesse([]), B.prix)).toBe('soins')
  expect(articleVoulu('coureur', blesse(['soins']), B.prix)).toBe('munitions')
  expect(articleVoulu('coureur', blesse(['soins', 'munitions']), B.prix)).toBeNull()
  partie.liberer()
})

test('le campeur du quartier commande un kit au panier, le prend à l’intermède suivant et pose sa barricade', async () => {
  // La graine 1 lui donne le recoin de rang 1, derrière le pont de l'auberge ; la vague 1 est vide : finie au pas où elle commence.
  // Il a de quoi payer une armure et deux kits : il n'en commande qu'un, celui de sa barricade.
  const essai = { ...B, argentDeDepart: 350, vagues: [{ goules: 0, brutes: 0, entrees: [0], cadence: 1 }, ...B.vagues] }
  const { etat } = await jouerPartie('campeur', XIGUAN, essai, 1, { vague: 99, pas: enPas(100) })
  const [premiere, deuxieme] = etat.journal.vagues
  expect(premiere!.achats.filter((a) => a.article === 'kit')).toEqual([{ article: 'kit', point: 'panier', prix: B.barricade.prix }])
  expect(deuxieme!.constructions).toEqual([{ geste: 'pose', emplacement: 'pontDeLAuberge', prix: 0 }])
  expect(etat.emplacements.find((e) => e.nom === 'pontDeLAuberge')!.etat).not.toBe('vide')
})

test.for(['econome', 'campeur'] as const)('%s : l’argent manque pour tout prendre ; il paie son ticket et repart, sans un refus', async (nom) => {
  const vague = { goules: 0, brutes: 0, entrees: [0], cadence: 1 }
  const difficulte = { ...B, argentDeDepart: 700, vagues: [vague, vague, vague] }
  const partie = await creerPartie({ decor: XIGUAN, difficulte })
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
