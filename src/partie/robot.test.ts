// Critères C4, C5 et C6 de la spec E1 : le robot sur circuit, sans affichage, dans le stand de tir. Critère C4 de la spec E2 : dans l'arène.
import { expect, test } from 'vitest'
import type { ArticleAPrix } from './achats.ts'
import { ARENE, ETAGE, LIAISONS, POINTS_D_ACHAT, ZONES, type Surface } from './arene.ts'
import { ARMES, type NomArme } from './arme.ts'
import { STAND_DE_TIR, TRAVEES } from './decor.ts'
import { DIFFICULTES, sansDegat, type Difficulte } from './difficulte.ts'
import { COMMANDES_NEUTRES, JOUEUR, creerPartie, type Commandes, type Etat, type Options } from './partie.ts'
import { enPas } from './pas.ts'
import { CIRCUIT, creerRobot, type Point } from './robot.ts'
import { creerRobotJoueur, type NomRobot } from './robots.ts'
import { jouerPartie, limitesDe } from './simulation.ts'

async function parcourir(tours: number, circuit?: Point[], pasMax = 20_000, observer?: (commandes: Commandes, etat: Etat) => void) {
  const partie = await creerPartie({ ennemis: [] })
  const robot = creerRobot(circuit)
  while (robot.tours < tours && partie.etat.pas < pasMax) {
    const commandes = robot.commandes(partie.etat)
    observer?.(commandes, partie.etat)
    partie.avancer(commandes)
  }
  const etat = structuredClone(partie.etat)
  partie.liberer()
  return { etat, tours: robot.tours, blocages: robot.blocages }
}

test('trois tours de circuit, 0 blocage, 0 mur traversé', async () => {
  const { etat, tours, blocages } = await parcourir(3)
  expect(tours).toBe(3)
  expect(blocages).toBe(0)
  expect(etat.compteurs).toMatchObject({ mursTraverses: 0, sorties: 0 })
})

test('par tour, 1 s de sprint arrêté contre chaque mur, et un saut pris arrêté contre l’estrade', async () => {
  // Le joueur (rayon 0,4 m) bute à 11,6 m du centre contre un mur extérieur, et à z = 7,6 contre l'estrade.
  const contact = { nord: 0, est: 0, sud: 0, ouest: 0 }
  const decollages: number[] = []
  let avant = { x: NaN, z: NaN }
  await parcourir(1, undefined, 20_000, ({ sprint, saut }, { joueur }) => {
    const arrete = Math.hypot(joueur.x - avant.x, joueur.z - avant.z) < 0.001
    avant = { x: joueur.x, z: joueur.z }
    if (sprint) {
      if (joueur.z < -11.59) contact.nord++
      if (joueur.x > 11.59) contact.est++
      if (joueur.z > 11.59) contact.sud++
      if (joueur.x < -11.59) contact.ouest++
    }
    if (saut && joueur.auSol && joueur.pieds < 0.01) decollages.push(arrete ? joueur.z : NaN)
  })
  for (const pas of Object.values(contact)) expect(pas).toBeGreaterThanOrEqual(60)
  expect(decollages).toHaveLength(1)
  expect(decollages[0]).toBeGreaterThan(7.59)
})

test('le circuit monte sur l’estrade par la rampe et par un saut, et sur la dalle sans sauter', () => {
  expect(CIRCUIT.filter((p) => p.pieds === 1).map((p) => p.saut ?? false)).toEqual([false, true])
  expect(CIRCUIT.some((p) => p.pieds === 0.25 && !p.saut)).toBe(true)
  expect(CIRCUIT.filter((p) => p.pousser && p.sprint)).toHaveLength(4)
})

test('le circuit passe sous les trois travées', () => {
  expect(TRAVEES).toHaveLength(3)
  for (const [x, z] of TRAVEES) expect(CIRCUIT.some((p) => p.x === x && p.z === z)).toBe(true)
})

test('le même circuit joué deux fois donne le même état final', async () => {
  const a = await parcourir(1)
  const b = await parcourir(1)
  expect(a).toEqual(b)
  expect(a.tours).toBe(1)
})

test('un point de circuit inatteignable donne un blocage au bout de 10 s (600 pas)', async () => {
  // Le seul point du circuit est dans le mur intérieur : le délai court dès le premier pas.
  const circuit = [{ x: -6, z: 2 }]
  const avant = await parcourir(1, circuit, 600)
  expect(avant.blocages).toBe(0)
  const apres = await parcourir(1, circuit, 601)
  expect(apres.blocages).toBe(1)
  expect(apres.etat.compteurs.mursTraverses).toBe(0)
})

test('un point est atteint à moins de 0,4 m, pas à 0,5 m', async () => {
  // Arrêté contre le mur nord, le joueur est à z = -11,6.
  const proche = await parcourir(1, [{ x: 6, z: -6 }, { x: 6, z: -11.95 }], 900)
  expect(proche).toMatchObject({ tours: 1, blocages: 0 })
  const loin = await parcourir(1, [{ x: 6, z: -6 }, { x: 6, z: -12.1 }], 900)
  expect(loin.blocages).toBe(1)
})

test('un point en hauteur n’est pas atteint depuis le sol', async () => {
  const { blocages } = await parcourir(1, [{ x: 0, z: 3 }, { x: 0, z: 6, pieds: 1 }], 900)
  expect(blocages).toBe(1)
})

// Où est le joueur dans l'arène : sur une liaison, sinon dans une zone, sinon nulle part (en l'air au-dessus d'un autre niveau).
function zoneOuLiaison({ x, z, pieds }: Etat['joueur']): string | null {
  const enHaut = pieds > ETAGE - 0.1
  // Une porte est un segment : on y est à moins de 0,2 m de son mur, l'épaisseur de celui-ci.
  const sur = (s: Pick<Surface, 'x' | 'z'>) => x >= s.x[0] - 0.2 && x <= s.x[1] + 0.2 && z >= s.z[0] - 0.2 && z <= s.z[1] + 0.2
  for (const [nom, liaison] of Object.entries(LIAISONS)) {
    // Un escalier est plein dessous : sur sa rampe à toute hauteur, sur son palier à l'étage seulement (on passe sous celui de l'escalier A).
    if ('palier' in liaison) {
      if (sur(liaison) || (sur(liaison.palier) && enHaut)) return nom
    } else if (sur(liaison) && enHaut === (liaison.niveau === ETAGE)) return nom
  }
  const { vide } = ZONES.mezzanine
  for (const [nom, zone] of Object.entries(ZONES))
    if (sur(zone) && enHaut === (zone.niveau === ETAGE) && !(nom === 'mezzanine' && x > vide.x[0] && x < vide.x[1] && z > vide.z[0] && z < vide.z[1])) return nom
  return null
}

test('arène, trois tours de circuit : 0 blocage, 0 mur traversé, les cinq zones et les sept liaisons dans l’ordre, le garde-corps de la terrasse sauté au deuxième tour', async () => {
  const partie = await creerPartie({ decor: ARENE, ennemis: [] })
  const robot = creerRobot(ARENE.circuit!)
  expect(partie.etat.joueur).toMatchObject(ARENE.depart)
  const trajets: string[][] = [[], [], []]
  while (robot.tours < 3 && partie.etat.pas < 30_000) {
    const trajet = trajets[robot.tours]!
    const ou = zoneOuLiaison(partie.etat.joueur)
    if (ou && ou !== trajet.at(-1)) trajet.push(ou)
    partie.avancer(robot.commandes(partie.etat))
  }
  expect(robot).toMatchObject({ tours: 3, blocages: 0 })
  expect(partie.etat.compteurs).toMatchObject({ mursTraverses: 0, sorties: 0 })
  const debut = ['place', 'porteSudOuest', 'halle', 'escalierA', 'mezzanine', 'pont', 'terrasse']
  const fin = ['rue', 'porteEst', 'halle', 'porteSudEst', 'place']
  expect(trajets[0]).toEqual([...debut, 'escalierB', 'place', 'debouche', ...fin])
  expect(trajets[1]).toEqual([...debut, ...fin])
  expect(trajets[2]).toEqual(trajets[0])
  expect(new Set(trajets[0])).toEqual(new Set([...Object.keys(ZONES), ...Object.keys(LIAISONS)]))
  partie.liberer()
})

// Ticket #18 : les trois robots qui jouent des parties entières (spec E2, « Robots »), et le critère C8. Les prix et les
// valeurs se lisent dans le préréglage donné à la partie ; ceux des essais sont fabriqués ici.
const { B } = DIFFICULTES
const UNE_FOIS: ArticleAPrix[] = ['chasse', 'assaut', 'sulfateuse', 'mainsSures', 'cuirEpais', 'bricoleur']
const parPrix = (prix: Difficulte['prix']) => UNE_FOIS.toSorted((a, b) => prix[a] - prix[b])
const surLaTerrasse = ({ x, z, pieds }: Etat['joueur']) => x > ZONES.terrasse.x[0] && x < ZONES.terrasse.x[1] && z > ZONES.terrasse.z[0] && z < ZONES.terrasse.z[1] && Math.abs(pieds - ETAGE) < 0.1

/** Un robot joue dans l'arène jusqu'à ce que `fini` le dise, ou la mort, ou `pasMax` ; `observer` voit l'état après chaque pas. */
async function faireJouer(nom: NomRobot, options: Options, fini: (etat: Etat) => boolean, observer?: (etat: Etat) => void, pasMax = 20_000) {
  const partie = await creerPartie({ decor: ARENE, graine: 1, ...options })
  const robot = await creerRobotJoueur(nom, options.difficulte ?? B, 1, options.decor ?? ARENE)
  while (!partie.etat.finie && !fini(partie.etat) && partie.etat.pas < pasMax) {
    partie.avancer(robot.commandes(partie.etat))
    observer?.(partie.etat)
  }
  const etat = structuredClone(partie.etat)
  robot.liberer()
  partie.liberer()
  return etat
}

test('C8 : deux parties de l’économe, même graine et même préréglage, jusqu’à la fin de la vague 3 ou la mort : même état final, même journal ; une autre graine donne une autre partie', async () => {
  const limites = { ...limitesDe(B), vague: 3 }
  const a = await jouerPartie('econome', ARENE, B, 1, limites)
  const b = await jouerPartie('econome', ARENE, B, 1, limites)
  expect(a.etat.journal).toEqual(b.etat.journal)
  expect(a).toEqual(b)
  // La partie a bien été jouée : des vagues, des ennemis tués, de l'argent gagné.
  expect(a.etat.journal.vagues.length).toBeGreaterThan(1)
  expect(a.etat.compteurs.tues).toBeGreaterThan(0)
  expect(a.etat.compteurs).toMatchObject({ mursTraverses: 0, sorties: 0 })
  const autre = await jouerPartie('econome', ARENE, B, 2, limites)
  expect(autre.etat.joueur).not.toEqual(a.etat.joueur)
})

test('une partie simulée dit comment elle s’arrête : gagnée quand la difficulté a une dernière vague, arrêtée à la dernière écrite sinon, mort, ou plafond', async () => {
  const facile: Difficulte = { ...B, vagues: [{ goules: 1, brutes: 0, entrees: [0], cadence: 1 }] }
  expect((await jouerPartie('campeur', ARENE, { ...facile, derniere: 1 }, 1)).fin).toBe('victoire')
  expect((await jouerPartie('campeur', ARENE, facile, 1)).fin).toBe('vague')
  const mortel = { ...facile, derniere: 1, ennemis: { ...B.ennemis, goule: { ...B.ennemis.goule, vie: 1e6, degats: 1000 } } }
  expect((await jouerPartie('campeur', ARENE, mortel, 1)).fin).toBe('mort')
  expect((await jouerPartie('campeur', ARENE, facile, 1, { vague: 1, pas: 100 })).fin).toBe('plafond')
  expect([limitesDe({ ...B, derniere: 15 }).vague, limitesDe(B).vague]).toEqual([15, B.vagues.length])
})

test('l’économe achète dans l’ordre de la spec : soins sous la moitié de la vie, munitions réserve vide, puis armes et atouts jamais achetés du moins cher au plus cher, puis armure ; il ne construit rien', async () => {
  // Une vague fabriquée, et de l'argent pour tout : une goule dont le coup retire plus de la moitié de la vie, puis, bien après,
  // une brute qui encaisse plus que tout le fusil d'assaut. Le test joue le début : il lance la vague et attend le coup
  // sans bouger ; le robot joue la suite.
  const riche: Difficulte = {
    ...B,
    argentDeDepart: 100_000,
    chanceMunitions: 0,
    ennemis: { ...B.ennemis, goule: { vie: 1, degats: JOUEUR.vie / 2 + 10, gain: 0 }, brute: { vie: 2 * (ARMES.assaut.chargeur + ARMES.assaut.reserve) * ARMES.assaut.degats, degats: 0, gain: 0 } },
    vagues: [{ goules: 1, brutes: 1, entrees: [1], cadence: 20 }],
  }
  const partie = await creerPartie({ decor: ARENE, graine: 1, difficulte: riche, seconde: 'assaut' })
  const robot = await creerRobotJoueur('econome', riche, 1, ARENE)
  const { etat } = partie
  while (etat.vie >= etat.vieMax / 2 && etat.pas < 5000) partie.avancer({ ...COMMANDES_NEUTRES, ecourter: true })
  expect(etat.vie).toBeGreaterThan(0)
  expect(etat.vie).toBeLessThan(etat.vieMax / 2)
  while (!etat.finie && etat.moment === 'vague' && etat.pas < 20_000) partie.avancer(robot.commandes(etat))
  // La vague 1 est finie : la vie est toujours sous la moitié, la réserve est vide.
  expect(etat).toMatchObject({ finie: false, moment: 'intermede', vague: 1 })
  expect(etat.vie).toBeLessThan(etat.vieMax / 2)
  expect(etat.arme.portees[1]).toMatchObject({ nom: 'assaut', reserve: 0 })
  while (!etat.finie && etat.moment === 'intermede') partie.avancer(robot.commandes(etat))
  // Le fusil d'assaut, porté dès le début, ne se rachète pas.
  expect(etat.journal.vagues[1]!.achats.map((a) => a.article)).toEqual(['soins', 'munitions', ...parPrix(riche.prix).filter((article) => article !== 'assaut'), 'armure'])
  expect(etat.journal.vagues.flatMap((v) => v.constructions)).toEqual([])
  robot.liberer()
  partie.liberer()
})

test.for([['chasse', 'assaut'], ['assaut', 'chasse']] as const)('robots, %s puis %s : il tient la dernière arme payante achetée tant qu’il lui reste des munitions, sinon l’autre, sinon le pistolet ; dès qu’une réserve n’est plus pleine il va à la boîte, et vide, l’économe veut des munitions', async ([premiere, derniere]) => {
  // Dans le carré de l'armurerie, retenu dans le premier intermède, sans ennemi : le test achète et tire, le robot dit ce qu'il ferait.
  const { x, z, niveau } = POINTS_D_ACHAT.armurerie
  const difficulte: Difficulte = { ...B, argentDeDepart: 100_000 }
  const partie = await creerPartie({ decor: ARENE, depart: { x: x[0] + 1, z: z[0] + 1, pieds: niveau }, ennemis: [], difficulte })
  const robot = await creerRobotJoueur('econome', difficulte, 1, ARENE)
  const { etat } = partie
  const portee = (nom: NomArme) => etat.arme.portees.find((p) => p.nom === nom)!
  /** L'arme que le robot prend ou garde en main à ce pas, et l'article qu'il achète. */
  const tenue = () => etat.arme.portees[robot.commandes(etat).prendre ?? etat.arme.enMain]!.nom
  const voulu = () => etat.liste!.articles[robot.commandes(etat).acheter ?? -1]?.nom
  /** Une boîte posée à deux mètres au sud, à l'opposé de l'infirmerie où ses achats l'appellent : y marche-t-il ? */
  const vaALaBoite = () => {
    const boite = { x: etat.joueur.x, z: etat.joueur.z + 2, pieds: etat.joueur.pieds }
    const { lacet, avant, droite } = robot.commandes({ ...etat, boites: [boite] })
    return -Math.cos(lacet) * avant - Math.sin(lacet) * droite > 0.9
  }
  const jouer = (commandes: Partial<Commandes>) => partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
  /** Tire cette arme tant que `encore` le dit, puis laisse finir le rechargement. */
  const vider = (nom: NomArme, encore: () => boolean) => {
    for (let n = 0; n < 20_000 && (encore() || etat.arme.recharge > 0); n++) jouer({ prendre: etat.arme.portees.indexOf(portee(nom)), tir: n % 2 === 0 })
    expect(encore()).toBe(false)
  }
  for (const article of [premiere, derniere]) jouer({ acheter: etat.liste!.articles.findIndex((a) => a.nom === article) })
  expect(etat.arme.portees.map((p) => p.nom)).toEqual(['pistolet', 'chasse', 'assaut'])

  // Quelle que soit l'arme en main, il prend la dernière achetée ; rien n'est vide, il ne veut pas de munitions.
  for (const enMain of [0, 1, 2]) {
    jouer({ prendre: enMain })
    expect(tenue()).toBe(derniere)
  }
  expect(voulu()).not.toBe('munitions')
  expect(vaALaBoite()).toBe(false)
  // Sa réserve vide, il lui reste un chargeur : il la tient encore, et veut des munitions, l'autre réserve fût-elle pleine.
  vider(derniere, () => portee(derniere).reserve > 0)
  expect(portee(derniere).balles).toBeGreaterThan(0)
  expect(portee(premiere)).toMatchObject({ reserve: ARMES[premiere].reserve })
  expect(tenue()).toBe(derniere)
  expect(voulu()).toBe('munitions')
  expect(vaALaBoite()).toBe(true)
  // Plus une balle : l'autre arme payante, tant qu'elle en a ; puis le pistolet.
  vider(derniere, () => portee(derniere).balles > 0)
  expect(tenue()).toBe(premiere)
  jouer({ prendre: 0 })
  expect(tenue()).toBe(premiere)
  vider(premiere, () => portee(premiere).balles + portee(premiere).reserve > 0)
  expect(tenue()).toBe('pistolet')
  jouer({ prendre: 0 })
  expect(tenue()).toBe('pistolet')
  robot.liberer()
  partie.liberer()
})

test('le campeur achète comme l’économe, pose la barricade du pont avec ce qui reste, et tient la terrasse pendant la vague', async () => {
  // De quoi payer l'armure, que la liste de l'économe lui fait acheter d'abord, et la barricade : rien de plus.
  const juste: Difficulte = { ...B, argentDeDepart: B.prix.armure + B.barricade.prix }
  const pas: Record<string, number> = {}
  let horsDeLaTerrasse = 0
  const etat = await faireJouer('campeur', { difficulte: juste }, (e) => e.vague === 1 && e.moment === 'intermede', (e) => {
    for (const { type } of e.evenements) pas[type] ??= e.pas
    if (e.moment === 'vague' && !surLaTerrasse(e.joueur)) horsDeLaTerrasse++
  })
  expect(etat.journal.vagues[0]!.achats.map((a) => a.article)).toEqual(['armure'])
  expect(etat.journal.vagues[0]!.constructions).toEqual([{ geste: 'pose', emplacement: 'pont', prix: juste.barricade.prix }])
  expect(pas.pose).toBeGreaterThan(pas.achat!)
  // Il écourte l'intermède une fois revenu, et ne quitte pas la terrasse de toute la vague.
  expect(pas.vague).toBeGreaterThan(pas.pose!)
  expect(pas.vague).toBeLessThan(enPas(45))
  expect(horsDeLaTerrasse).toBe(0)
  expect(etat.journal.vagues[0]!.duree).toBeGreaterThan(0)

  // Avec un sou de moins, l'armure passe d'abord et il ne reste pas de quoi poser.
  const court = await faireJouer('campeur', { difficulte: { ...juste, argentDeDepart: juste.argentDeDepart - 1 } }, (e) => e.moment === 'vague')
  expect(court.journal.vagues[0]!.achats.map((a) => a.article)).toEqual(['armure'])
  expect(court.journal.vagues[0]!.constructions).toEqual([])
  expect(surLaTerrasse(court.joueur)).toBe(true)
})

test('le coureur parcourt la boucle de l’arène, zones et liaisons dans l’ordre, en tuant, et n’achète que des soins et des munitions', async () => {
  const trajet: string[] = []
  const tour = ['place', 'porteSudOuest', 'halle', 'escalierA', 'mezzanine', 'pont', 'terrasse', 'escalierB', 'place', 'debouche', 'rue', 'porteEst', 'halle', 'porteSudEst', 'place']
  /** Le tour est fait quand ses zones et ses liaisons se retrouvent, dans l'ordre, dans le trajet. */
  const tourFait = () => tour.reduce((depuis, ou) => (depuis < 0 ? -1 : trajet.indexOf(ou, depuis)), 0) >= 0
  // Des coups qui ne retirent rien : le coureur meurt vite, et le test porte sur son trajet.
  const etat = await faireJouer('coureur', { difficulte: sansDegat(B) }, tourFait, (e) => {
    const ou = zoneOuLiaison(e.joueur)
    if (ou && ou !== trajet.at(-1)) trajet.push(ou)
  })
  expect(tourFait(), trajet.join(' → ')).toBe(true)
  expect(etat.compteurs.tues).toBeGreaterThan(0)
  expect(etat.compteurs).toMatchObject({ mursTraverses: 0, sorties: 0 })
  for (const { article } of etat.journal.vagues.flatMap((v) => v.achats)) expect(['soins', 'munitions']).toContain(article)
})

test('les robots lisent le décor de la partie : le campeur tient le recoin que le décor lui donne, et un décor sans boucle ni recoin les refuse', async () => {
  // Un autre recoin que celui de l'arène : au fond de la halle, derrière la porte sud-ouest.
  const recoin = { ou: { x: 6, y: 0, z: 8 }, regard: { x: 6, z: 16 }, barricade: 'porteSudOuest', devant: { x: 6, y: 0, z: 13.5 } }
  const decor = { ...ARENE, robots: { ...ARENE.robots!, recoins: [recoin] } }
  const juste: Difficulte = { ...B, argentDeDepart: B.prix.armure + B.barricade.prix }
  const etat = await faireJouer('campeur', { decor, difficulte: juste }, (e) => e.moment === 'vague')
  expect(etat.journal.vagues[0]!.constructions).toEqual([{ geste: 'pose', emplacement: 'porteSudOuest', prix: juste.barricade.prix }])
  expect(Math.hypot(etat.joueur.x - recoin.ou.x, etat.joueur.z - recoin.ou.z)).toBeLessThan(1)

  await expect(creerRobotJoueur('econome', B, 1, STAND_DE_TIR)).rejects.toThrow('Le décor « stand de tir » n\'a ni boucle ni recoin pour les robots')
})
