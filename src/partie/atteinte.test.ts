// Hors d'atteinte (spec E4, critère C26) : là où les ennemis ne vont pas, le joueur n'est pas à l'abri. Les cotes sont celles du
// plan du porteur (caisses de 1,70 m, étals de 1,30 m) ; les 30 s et les 8 m sont ceux du critère.
import { expect, test } from 'vitest'
import { DECORS } from './decors.ts'
import { ALLONGE } from './ennemis.ts'
import { COMMANDES_NEUTRES, PAS, creerPartie, type Commandes, type Partie } from './partie.ts'
import { XIGUAN } from './xiguan.ts'

const { B } = DECORS.xiguan.difficultes
type Lieu = { x: number; z: number; pieds: number }
/** Dix goules en deux rangs autour de ce point du sol, à 8 m du joueur au plus. */
const dixGoules = (x: number, z: number) => Array.from({ length: 10 }, (_, i) => ({ type: 'goule' as const, x: x - 2 + (i % 5), z: z + Math.floor(i / 5) }))
const ouvrir = (joueur: Lieu, goules: { x: number; z: number }) => creerPartie({ decor: XIGUAN, depart: joueur, ennemis: dixGoules(goules.x, goules.z), difficulte: B })
/** Joue jusqu'au premier coup reçu, 30 s au plus ; rend ce coup, ou rien. */
function premierCoup(partie: Partie, commandes: (pas: number) => Partial<Commandes> = () => ({}), secondes = 30) {
  for (let pas = 0; pas < secondes / PAS; pas++) {
    partie.avancer({ ...COMMANDES_NEUTRES, ...commandes(pas) })
    const coup = partie.etat.evenements.find((e) => e.type === 'coup')
    if (coup) return { ...coup, secondes: pas * PAS }
  }
  return undefined
}

test('l’allonge couvre le rebord le plus éloigné du sol des ennemis : jamais sous 2,1 m', () => {
  expect(ALLONGE).toBeGreaterThanOrEqual(2.1)
})

const IMMOBILE: [string, Lieu, { x: number; z: number }][] = [
  ['au milieu d’une caisse du quai', { x: 41, z: 14.5, pieds: 1.7 }, { x: 41, z: 18 }],
  ['au bord sud de la caisse des ateliers, contre le mur des logis', { x: 14, z: 39.8, pieds: 1.7 }, { x: 14, z: 33 }],
  ['au milieu d’un étal du marché', { x: 48, z: 49.5, pieds: 1.3 }, { x: 48, z: 54 }],
  ['sur un étal, à 1,1 m de son bord', { x: 48, z: 49.1, pieds: 1.3 }, { x: 48, z: 54 }],
  ['entre les deux caisses du quai ouest', { x: 16.5, z: 10, pieds: 0 }, { x: 16.5, z: 15 }],
  ['entre les deux caisses du quai est', { x: 102.5, z: 13, pieds: 0 }, { x: 102.5, z: 17 }],
  ['entre les deux caisses du sud de la place', { x: 68.5, z: 105.5, pieds: 0 }, { x: 68.5, z: 100 }],
]

test.for(IMMOBILE)('C26, immobile %s : les goules viennent au plus près et il reçoit un coup, précédé de son signal, en moins de 30 s', async ([, joueur, goules]) => {
  const partie = await ouvrir(joueur, goules)
  let signal = false
  const coup = premierCoup(partie, () => ((signal ||= partie.etat.ennemis.some((e) => e.signal)), {}))
  expect(coup, 'aucun coup en 30 s').toBeDefined()
  expect(signal).toBe(true)
  expect(partie.etat.joueur.pieds).toBeCloseTo(joueur.pieds, 1)
  expect(partie.etat.compteurs.replacements).toBe(0)
  partie.liberer()
})

test('C26, immobile au milieu du rebord de la trémie de D, sur le toit-terrasse : un coup à l’allonge, précédé de son signal, en moins de 30 s', async () => {
  const goules = Array.from({ length: 10 }, (_, i) => ({ type: 'goule' as const, x: 62.5 + (i % 5), z: 28 + Math.floor(i / 5), pieds: 4.5 }))
  const partie = await creerPartie({ decor: XIGUAN, depart: { x: 69.5, z: 31.4, pieds: 4.5 }, ennemis: goules, difficulte: B })
  let signal = false
  const coup = premierCoup(partie, () => ((signal ||= partie.etat.ennemis.some((e) => e.signal)), {}))
  expect(coup, 'aucun coup en 30 s').toMatchObject({ allonge: true })
  expect(signal).toBe(true)
  expect(partie.etat.joueur).toMatchObject({ auSol: true })
  expect(partie.etat.joueur.z).toBeCloseTo(31.4, 1)
  expect(partie.etat.compteurs.replacements).toBe(0)
  partie.liberer()
})

test('marcher sur un étal ne coûte pas cinq fois plus qu’au sol : le point au plus près se rejuge à chaque pas', async () => {
  // Allers-retours d'une seconde dans chaque sens, sur l'étal puis au sol à côté ; la plus courte de trois mesures, en alternance, laisse
  // de côté les à-coups d'une machine chargée. Mesuré : 2 avec la recherche depuis le point
  // (1,3 avant les objets solides du décor), 8 à 15 depuis l'entrée ; jusqu'à 3,1 sur une machine saturée.
  const duree = async (z: number, pieds: number) => {
    const partie = await creerPartie({ decor: XIGUAN, depart: { x: 46, z, pieds }, ennemis: [{ type: 'goule', x: 48, z: 58 }], difficulte: B })
    for (let pas = 0; pas < 60; pas++) partie.avancer(COMMANDES_NEUTRES)
    const debut = performance.now()
    for (let pas = 0; pas < 600; pas++) partie.avancer({ ...COMMANDES_NEUTRES, avant: 0.4, lacet: Math.floor(pas / 60) % 2 ? Math.PI / 2 : -Math.PI / 2 })
    expect(partie.etat.joueur.pieds).toBeCloseTo(pieds, 1)
    partie.liberer()
    return performance.now() - debut
  }
  let [auSol, surLEtal] = [Infinity, Infinity]
  for (let essai = 0; essai < 3; essai++) {
    auSol = Math.min(auSol, await duree(54, 0))
    surLEtal = Math.min(surLEtal, await duree(49.5, 1.3))
  }
  expect(surLEtal / auSol).toBeLessThan(5)
})

test.for([
  ['au milieu d’une caisse', { x: 41, z: 14.5, pieds: 1.7 }, { x: 41, z: 18 }],
  ['au milieu d’un étal du marché couvert, sous la mezzanine', { x: 48, z: 63.5, pieds: 1.3 }, { x: 48, z: 68 }],
] as [string, Lieu, { x: number; z: number }][])('C26, en saut tenu %s : il reçoit quand même un coup en moins de 30 s', async ([, joueur, goules]) => {
  const partie = await ouvrir(joueur, goules)
  expect(premierCoup(partie, () => ({ saut: true })), 'aucun coup en 30 s').toBeDefined()
  partie.liberer()
})

test('C26 : sur une caisse, c’est bien l’allonge qui frappe, la règle de E2 seule ne le pouvait pas', async () => {
  const partie = await ouvrir({ x: 41, z: 14.5, pieds: 1.7 }, { x: 41, z: 18 })
  expect(premierCoup(partie)).toMatchObject({ allonge: true })
  partie.liberer()
})

test('C26 : une goule derrière le mur des logis ne donne aucun signal au joueur du bord sud de la caisse des ateliers', async () => {
  const partie = await creerPartie({ decor: XIGUAN, depart: { x: 14, z: 39.8, pieds: 1.7 }, ennemis: [{ type: 'goule', x: 14, z: 41.95 }], difficulte: B })
  for (let pas = 0; pas < 3 / PAS; pas++) {
    partie.avancer(COMMANDES_NEUTRES)
    const [goule] = partie.etat.ennemis
    if (goule!.z > 41.2) expect(goule!.signal, `pas ${pas}`).toBe(false)
  }
  partie.liberer()
})

test('C26 : un joueur qui saute sur place au milieu de la place ne reçoit aucun coup d’allonge', async () => {
  const partie = await ouvrir({ x: 60, z: 88, pieds: 0 }, { x: 60, z: 93 })
  let coups = 0
  for (let pas = 0; pas < 15 / PAS; pas++) {
    partie.avancer({ ...COMMANDES_NEUTRES, saut: true })
    for (const e of partie.etat.evenements) if (e.type === 'coup') expect(e.allonge, `coup ${++coups}`).toBe(false)
    if (partie.etat.finie) break
  }
  // Au sol des ennemis, la règle de E2 le frappe comme avant.
  expect(coups).toBeGreaterThan(0)
  partie.liberer()
})

test('C26 : se décaler de 20 cm d’un côté puis de l’autre sur une caisse, une fois par seconde, n’annule pas le coup', async () => {
  const partie = await ouvrir({ x: 41, z: 14.5, pieds: 1.7 }, { x: 41, z: 18 })
  // Deux pas de marche vers l'est au début d'une seconde, deux vers l'ouest au début de la suivante.
  const coup = premierCoup(partie, (pas) => (pas % 60 < 2 ? { avant: 1, lacet: Math.floor(pas / 60) % 2 ? Math.PI / 2 : -Math.PI / 2 } : {}))
  expect(coup, 'aucun coup en 30 s').toBeDefined()
  expect(Math.abs(partie.etat.joueur.x - 41)).toBeLessThan(0.5)
  expect(partie.etat.joueur.pieds).toBeCloseTo(1.7, 1)
  partie.liberer()
})
