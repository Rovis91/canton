// Ticket #17, critère C29 de la spec E2 : le journal que la partie tient d'elle-même, par l'interface de la partie, et les
// mesures qui s'y lisent. Les valeurs de sensation (prix, gains, prime, dégâts, durée du signal) se lisent dans le code.
import { beforeEach, expect, test, vi } from 'vitest'
import { arriverPar, imposer } from './arrivees.ts'
import { ATOUTS, type Article } from './achats.ts'
import { ARMES, PISTOLET, estPistolet } from './arme.ts'
import type { Decor, Pave } from './decor.ts'
import { DIFFICULTES, type Difficulte } from './difficulte.ts'
import { PAS_SIGNAL, TYPES } from './ennemis.ts'
import { mesurerJournaux, type Journal, type JournalVague } from './journal.ts'
import { COMMANDES_NEUTRES, HAUTEUR_YEUX, creerPartie, type Commandes, type Partie } from './partie.ts'
import { PAS, enPas } from './pas.ts'

vi.mock('./apparition.ts', async (vrai) => imposer(await vrai()))
beforeEach(() => arriverPar({ x: -6, z: 0, pieds: 0 }))

const { B } = DIFFICULTES
const DEMI_SECONDE = 30
const SUD = Math.PI
const avancer = (partie: Partie, pas: number, commandes: Partial<Commandes> = {}) => {
  for (let n = 0; n < pas; n++) partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
}

const bloc = (type: Pave['type'], x: [number, number], y: [number, number], z: [number, number]): Pave => ({
  type,
  centre: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2],
  taille: [x[1] - x[0], y[1] - y[0], z[1] - z[0]],
})
/**
 * Une salle de 16 m sur 8, coupée par un mur en x = 0 où s'ouvre, sur 4 m, la porte de l'emplacement « porte » : les ennemis
 * entrent à l'ouest et n'ont pas d'autre passage. À l'est, le joueur part dans le carré de l'armurerie, à portée de pose de la
 * porte ; deux mètres plus au sud, il est dans celui de l'infirmerie.
 */
const SALLE: Decor = {
  nom: 'salle du journal',
  paves: [
    ...[-8, -4, 0, 4].flatMap((x) => [-4, 0].map((z) => bloc('sol', [x, x + 4], [-1, 0], [z, z + 4]))),
    bloc('mur', [-9, -8], [0, 4], [-5, 5]),
    bloc('mur', [8, 9], [0, 4], [-5, 5]),
    bloc('mur', [-8, 8], [0, 4], [-5, -4]),
    bloc('mur', [-8, 8], [0, 4], [4, 5]),
    bloc('mur', [-0.2, 0.2], [0, 4], [-4, -2]),
    bloc('mur', [-0.2, 0.2], [0, 4], [2, 4]),
  ],
  depart: { x: 2.5, z: -1 },
  emplacements: { porte: { centre: [0, 1.5, 0], taille: [0.4, 3, 4] } },
  surfaces: { porte: { min: [-0.2 - TYPES.brute.rayon, -0.5, -2], max: [0.2 + TYPES.brute.rayon, 2, 2] } },
  pointsDAchat: { armurerie: { x: [2, 6], z: [-4, -0.01], niveau: 0 }, infirmerie: { x: [2, 6], z: [0.01, 4], niveau: 0 } },
}

/** Le préréglage B avec de quoi tout payer, des ennemis qu'une balle de pistolet tue, et ces vagues, toutes par l'ouest. */
const essai = (solidite: number, ...goules: number[]): Difficulte => ({
  ...B,
  argentDeDepart: 10 * Object.values(B.prix).reduce((somme, prix) => somme + prix),
  ennemis: { ...B.ennemis, goule: { ...B.ennemis.goule, vie: PISTOLET.degats }, brute: { ...B.ennemis.brute, vie: PISTOLET.degats } },
  barricade: { ...B.barricade, solidite },
  vagues: goules.map((nombre) => ({ goules: nombre, brutes: 0, cadence: 0.2 })),
})

/** Un pas où le joueur, immobile, tire au pistolet sur l'ennemi le plus proche, en retranchant ce qu'il reste du recul. */
function tirer(partie: Partie) {
  const { joueur, ennemis, arme } = partie.etat
  const auSol = (e: { x: number; z: number }) => Math.hypot(e.x - joueur.x, e.z - joueur.z)
  const e = ennemis.toSorted((a, b) => auSol(a) - auSol(b))[0]
  if (!e) return avancer(partie, 1)
  avancer(partie, 1, {
    lacet: Math.atan2(joueur.x - e.x, joueur.z - e.z),
    tangage: Math.atan2(e.pieds + TYPES[e.type].rayon - (joueur.pieds + HAUTEUR_YEUX), auSol(e)) - (arme.recul * Math.PI) / 180,
    tir: partie.etat.pas % 2 === 0,
    prendre: arme.enMain === 0 ? null : 0,
  })
}

/** Demande l'article par sa touche dans la liste affichée. */
function acheter(partie: Partie, article: Article) {
  const rang = partie.etat.liste!.articles.findIndex((a) => a.nom === article)
  expect(rang, article).toBeGreaterThanOrEqual(0)
  avancer(partie, 1, { acheter: rang })
}

/**
 * Ce qu'un témoin relève en regardant la partie de l'extérieur, par ses événements et son état : c'est à cela que le journal
 * est comparé. Une vague du journal va de la prime de la précédente à la sienne.
 */
function temoin(partie: Partie, difficulte: Difficulte) {
  const vagues: Omit<JournalVague, 'duree' | 'replacements'>[] = [{ numero: 1, entreDeuxDerniers: null, tuesParTourelle: 0, achats: [], constructions: [], detruites: [], casses: [], degats: [] }]
  /** Les pas où un ennemi a quitté le jeu depuis la dernière prime. */
  let tues: number[] = []
  /** Pour chaque ennemi, depuis combien de pas de suite l'état le montre donnant un signal au joueur. */
  const teintes = new Map<number, number>()
  let gagne = 0
  const jouer = partie.avancer
  partie.avancer = (commandes) => {
    const avant = partie.etat.ennemis
    jouer(commandes)
    const vague = vagues.at(-1)!
    // Un ennemi ne quitte le jeu que tué : chacun verse le gain de son type.
    for (const e of avant) {
      if (partie.etat.ennemis.some((a) => a.id === e.id)) continue
      gagne += difficulte.ennemis[e.type].gain
      tues.push(partie.etat.pas)
    }
    for (const e of partie.etat.evenements) {
      if (e.type === 'achat') vague.achats.push({ article: e.article, point: e.point, prix: e.prix })
      if (e.type === 'pose' || e.type === 'reparation') vague.constructions.push({ geste: e.type, emplacement: e.emplacement, prix: e.prix })
      if (e.type === 'chute') vague.detruites.push(e.emplacement)
      if (e.type === 'coup') vague.degats.push({ points: e.degats, signal: teintes.get(e.ennemi) ?? 0 })
      if (e.type === 'prime') {
        gagne += e.montant
        vague.entreDeuxDerniers = tues.at(-1)! - tues.at(-2)!
        tues = []
        vagues.push({ numero: vagues.length + 1, entreDeuxDerniers: null, tuesParTourelle: 0, achats: [], constructions: [], detruites: [], casses: [], degats: [] })
      }
    }
    for (const e of partie.etat.ennemis) teintes.set(e.id, e.signal && e.vise === null ? (teintes.get(e.id) ?? 0) + 1 : 0)
  }
  return { vagues, gagne: () => gagne }
}

test('C29 : le journal d’une partie porte tous les champs de la spec ; la somme des prix de ses achats, poses et réparations égale l’argent dépensé ; chaque dégât porte ses pas de signal', async () => {
  const { degats } = B.ennemis.goule
  // Quatre coups pour détruire la barricade ; trois vagues de goules.
  const difficulte = essai(4 * degats, 2, 3, 6)
  const identite = { rang: 12, date: '2026-12-25T10:00:00.000Z', version: 'essai' }
  const partie = await creerPartie({ decor: SALLE, difficulte, graine: 5, ...identite })
  const { journal } = partie.etat
  // Avant le premier pas : la première vague est ouverte, rien n'est encore relevé.
  expect(journal).toEqual({
    ...identite, decor: 'salle du journal', difficulte: B.nom, graine: 5, vagueDeMort: null, victoire: false, duree: 0, argentGagne: 0, argentDepense: 0, partConstructions: 0, toutAchete: null, score: 0, acces: [],
    vagues: [{ numero: 1, duree: 0, entreDeuxDerniers: null, tuesParTourelle: 0, achats: [], constructions: [], detruites: [], casses: [], degats: [], replacements: 0 }],
  })
  const vu = temoin(partie, difficulte)
  const jusqua = (fin: () => boolean, pas: () => void = () => avancer(partie, 1)) => {
    for (let n = 0; n < 3000 && !fin(); n++) pas()
    expect(fin()).toBe(true)
  }
  const evenement = (type: string) => partie.etat.evenements.some((e) => e.type === type)
  const ecourter = () => avancer(partie, DEMI_SECONDE, { ecourter: true })

  // Premier intermède : une arme, puis la barricade de la porte.
  acheter(partie, 'chasse')
  jusqua(() => evenement('pose'), () => avancer(partie, 1, { interagir: true }))
  // Vague 1 : sans autre passage, les goules cassent ; au premier coup sur la barricade, le joueur les tue à travers elle.
  ecourter()
  jusqua(() => evenement('frappe'))
  jusqua(() => partie.etat.moment === 'intermede', () => tirer(partie))
  expect(partie.etat.emplacements[0]!.etat).not.toBe('vide')
  // Deuxième intermède : il la répare, puis achète l'autre arme.
  jusqua(() => evenement('reparation'), () => avancer(partie, 1, { interagir: true }))
  acheter(partie, 'assaut')
  // Vague 2 : il laisse tomber la barricade, reçoit deux coups, puis tue tout.
  ecourter()
  jusqua(() => partie.etat.compteurs.coupsRecus >= 2)
  jusqua(() => partie.etat.moment === 'intermede', () => tirer(partie))
  // Vague 3 : il se laisse tuer.
  ecourter()
  jusqua(() => partie.etat.finie)

  // Les champs de la partie.
  const prix = journal.vagues.flatMap((v) => [...v.achats, ...v.constructions]).map((a) => a.prix)
  const construit = journal.vagues.flatMap((v) => v.constructions).reduce((somme, c) => somme + c.prix, 0)
  expect(journal).toMatchObject({ ...identite, decor: 'salle du journal', difficulte: B.nom, graine: 5, vagueDeMort: 3, duree: partie.etat.pas, toutAchete: null })
  expect(prix.length).toBeGreaterThanOrEqual(4)
  expect(journal.argentDepense).toBe(prix.reduce((somme, p) => somme + p))
  expect(journal.argentGagne).toBe(vu.gagne())
  expect(partie.etat.argent).toBe(difficulte.argentDeDepart + journal.argentGagne - journal.argentDepense)
  expect(construit).toBeGreaterThan(0)
  expect(journal.partConstructions).toBeCloseTo(construit / journal.argentDepense, 12)

  // Vague par vague : ce que le témoin a relevé.
  expect(journal.vagues.map(({ duree, replacements, ...releve }) => releve)).toEqual(vu.vagues)
  const [premiere, deuxieme, troisieme] = journal.vagues
  expect(journal.vagues).toHaveLength(3)
  expect(premiere).toMatchObject({ achats: [{ article: 'chasse', point: 'armurerie', prix: difficulte.prix.chasse }], constructions: [{ geste: 'pose', emplacement: 'porte', prix: difficulte.barricade.prix }], detruites: [], casses: [], degats: [] })
  expect(deuxieme).toMatchObject({
    achats: [{ article: 'assaut', point: 'armurerie', prix: difficulte.prix.assaut }],
    constructions: [{ geste: 'reparation', emplacement: 'porte', prix: Math.round(difficulte.barricade.prix * difficulte.barricade.partReparation) }],
    detruites: ['porte'],
  })
  // Chaque dégât porte ses pas de signal : le signal complet de son ennemi, et ce que le coup retire.
  const recus = journal.vagues.flatMap((v) => v.degats)
  expect(recus).toHaveLength(partie.etat.compteurs.coupsRecus)
  expect(deuxieme!.degats.length).toBeGreaterThanOrEqual(2)
  expect(troisieme!.degats.length).toBeGreaterThan(0)
  for (const recu of recus) expect(recu).toEqual({ points: degats, signal: PAS_SIGNAL })
  // Durées : une vague finie dit le temps entre ses deux derniers tués ; celle où le joueur meurt ne le dit pas.
  for (const vague of journal.vagues) expect(vague.duree).toBeGreaterThan(0)
  expect(journal.vagues.reduce((somme, v) => somme + v.duree, 0)).toBeLessThan(journal.duree)
  expect(premiere!.entreDeuxDerniers).toBeGreaterThan(0)
  expect(premiere!.entreDeuxDerniers).toBeLessThan(premiere!.duree)
  expect(deuxieme!.entreDeuxDerniers).toBeGreaterThan(0)
  expect(troisieme!.entreDeuxDerniers).toBeNull()
  // Le journal passe par un fichier JSON sans rien perdre : ni nombre infini, ni valeur absente.
  expect(JSON.parse(JSON.stringify(journal))).toEqual(journal)
  partie.liberer()
})

test('C29, « tout est acheté » : toutes les armes payantes achetées au moins une fois et les trois atouts possédés, à la vague du journal où le dernier est acheté', async () => {
  const tout = [...Object.keys(ARMES).filter((nom) => !estPistolet(nom)), ...Object.keys(ATOUTS)] as Article[]
  expect(tout).toHaveLength(6)
  const [armes, atouts] = [tout.slice(0, 3), tout.slice(3)]
  // Chaque arme payante compte : quelle que soit celle achetée en dernier, c'est elle qui fait « tout est acheté ».
  for (const derniere of armes) {
    const premieres = armes.filter((nom) => nom !== derniere)
    const partie = await creerPartie({ decor: SALLE, difficulte: essai(B.barricade.solidite, 1) })
    const { journal } = partie.etat
    // Premier intermède, à l'armurerie : toutes les armes sauf une.
    for (const nom of premieres) acheter(partie, nom)
    expect(journal.toutAchete).toBeNull()
    // Une vague d'une goule, tuée ; puis, au second intermède, deux mètres plus au sud, l'infirmerie.
    avancer(partie, DEMI_SECONDE, { ecourter: true })
    for (let n = 0; n < 1200 && partie.etat.moment === 'vague'; n++) tirer(partie)
    expect(partie.etat).toMatchObject({ moment: 'intermede', vague: 1 })
    for (let n = 0; n < 120 && partie.etat.liste?.point !== 'infirmerie'; n++) avancer(partie, 1, { avant: 1, lacet: SUD })
    // Ce qui se rachète sans fin ne compte pas ; les trois atouts sans l'autre arme ne suffisent pas.
    acheter(partie, 'armure')
    for (const atout of atouts) acheter(partie, atout)
    expect(journal.toutAchete, `sans ${derniere}`).toBeNull()
    // Chaque achat porte le point où il s'est fait.
    expect(journal.vagues[1]!.achats.map((a) => [a.article, a.point])).toEqual(['armure', ...atouts].map((article) => [article, 'infirmerie']))
    // Revenu à l'armurerie : l'autre arme, et tout est acheté à cette vague du journal.
    for (let n = 0; n < 240 && partie.etat.liste?.point !== 'armurerie'; n++) avancer(partie, 1, { avant: 1, lacet: 0 })
    acheter(partie, derniere)
    expect(journal.toutAchete).toBe(2)
    expect(journal.vagues[1]!.achats.at(-1)).toMatchObject({ article: derniere, point: 'armurerie' })
    expect(journal.vagues[0]).toMatchObject({ duree: expect.any(Number), entreDeuxDerniers: null, tuesParTourelle: 0, achats: premieres.map((article) => ({ article, point: 'armurerie' })) })
    partie.liberer()
  }
  // Chaque atout compte ; et un achat fait à une vague suivante ne déplace pas le numéro noté.
  for (const dernier of atouts) {
    const partie = await creerPartie({ decor: SALLE, difficulte: essai(B.barricade.solidite, 1) })
    const { journal } = partie.etat
    for (const arme of armes) acheter(partie, arme)
    for (let n = 0; n < 120 && partie.etat.liste?.point !== 'infirmerie'; n++) avancer(partie, 1, { avant: 1, lacet: SUD })
    for (const atout of atouts.filter((a) => a !== dernier)) acheter(partie, atout)
    expect(journal.toutAchete, `sans ${dernier}`).toBeNull()
    acheter(partie, dernier)
    expect(journal.toutAchete).toBe(1)
    avancer(partie, DEMI_SECONDE, { ecourter: true })
    for (let n = 0; n < 1200 && partie.etat.moment === 'vague'; n++) tirer(partie)
    acheter(partie, 'armure')
    expect(journal.vagues[1]!.achats).toMatchObject([{ article: 'armure', point: 'infirmerie' }])
    expect(journal.toutAchete).toBe(1)
    partie.liberer()
  }
})

// --- Les mesures du cahier § 6 qui se lisent dans les journaux ---

const vague = (numero: number, ajouts: Partial<JournalVague> = {}): JournalVague => ({ numero, duree: 600, entreDeuxDerniers: null, tuesParTourelle: 0, achats: [], constructions: [], detruites: [], casses: [], degats: [], replacements: 0, ...ajouts })
const journalDe = (ajouts: Partial<Journal & { relance: boolean }> = {}) => ({
  rang: 1, date: null, version: null, decor: 'arène', difficulte: B.nom, graine: 1, vagueDeMort: 1, victoire: false, duree: 3600, argentGagne: 0, argentDepense: 0, partConstructions: 0, toutAchete: null, score: 0, acces: [], vagues: [vague(1)], ...ajouts,
})

test('les mesures lues dans les journaux : dégâts sans signal complet, médiane du temps entre les deux derniers tués, médiane de la part des constructions, relances', () => {
  const complet = { points: 10, signal: PAS_SIGNAL }
  const mesures = mesurerJournaux([
    journalDe({ relance: true, argentDepense: 100, partConstructions: 0.2, vagues: [vague(1, { entreDeuxDerniers: enPas(2), degats: [complet, { points: 10, signal: PAS_SIGNAL - 1 }] }), vague(2, { entreDeuxDerniers: enPas(12), degats: [complet] })] }),
    journalDe({ relance: false, argentDepense: 100, partConstructions: 0.6, vagues: [vague(1, { entreDeuxDerniers: enPas(4), degats: [{ points: 10, signal: 0 }] }), vague(2)] }),
    journalDe({ relance: true, argentDepense: 100, partConstructions: 0.4 }),
    // Une partie où rien n'est dépensé ne dit rien de la part des constructions.
    journalDe({ argentDepense: 0, partConstructions: 0 }),
  ])
  expect(mesures).toEqual({ parties: 4, degats: 4, degatsSansSignal: 2, vaguesFinies: 3, entreDeuxDerniers: enPas(4) * PAS, partConstructions: 0.4, relances: 2 })
  // Sans partie, ou sans vague finie ni dépense : rien à dire, sans erreur.
  expect(mesurerJournaux([])).toEqual({ parties: 0, degats: 0, degatsSansSignal: 0, vaguesFinies: 0, entreDeuxDerniers: null, partConstructions: null, relances: 0 })
  expect(mesurerJournaux([journalDe()])).toMatchObject({ parties: 1, entreDeuxDerniers: null, partConstructions: null })
  // Un nombre pair de valeurs : la médiane est la moyenne des deux du milieu, pas celle des extrêmes.
  const pair = mesurerJournaux([
    journalDe({ argentDepense: 100, partConstructions: 0.05, vagues: [vague(1, { entreDeuxDerniers: enPas(1) })] }),
    journalDe({ argentDepense: 100, partConstructions: 0.95, vagues: [vague(1, { entreDeuxDerniers: enPas(40) })] }),
    journalDe({ argentDepense: 100, partConstructions: 0.1, vagues: [vague(1, { entreDeuxDerniers: enPas(8) })] }),
    journalDe({ argentDepense: 100, partConstructions: 0.6, vagues: [vague(1, { entreDeuxDerniers: enPas(12) })] }),
  ])
  expect(pair.entreDeuxDerniers).toBeCloseTo(10, 9)
  expect(pair.partConstructions).toBeCloseTo(0.35, 9)
})
