// Le son du jeu suivi sur de vraies parties, avec un moteur qui ne fait que noter ; puis les cas qu'une partie donne rarement.
import { beforeEach, expect, test, vi } from 'vitest'
import type { Decor } from '../partie/decor.ts'
import { DECORS } from '../partie/decors.ts'
import type { EtatEnnemi } from '../partie/ennemis.ts'
import { creerPartie, type Etat, type Evenement } from '../partie/partie.ts'
import { creerRobotJoueur } from '../partie/robots.ts'
import type { Lecture, Moteur } from './moteur.ts'
import type { ImageDuJeu } from '../jeu/modules.ts'
import { brancher } from './brancher.ts'
import { creerSuivi } from './jeu.ts'

interface Note extends Lecture {
  nom: string
  arretee?: boolean
}
let notes: Note[] = []
let marches: { qui: string; metres: number; sol: string; lecture?: Lecture | undefined }[] = []
let appels: string[] = []
const moteur = {
  jouer(nom: string, lecture: Lecture = {}) {
    const note: Note = { nom, ...lecture }
    notes.push(note)
    return { placer: (position: Lecture['position'], endroit: Lecture['endroit'], degage?: boolean) => Object.assign(note, { position, endroit, degage }), arreter: () => (note.arretee = true) }
  },
  creerMarcheur: (qui: string) => (metres: number, sol: string, lecture?: Lecture) => void marches.push({ qui, metres, sol, lecture }),
  charger: async () => [],
  etat: {},
  ...Object.fromEntries(['ecouter', 'taire', 'danger', 'avancer', 'choisir'].map((nom) => [nom, () => void appels.push(nom)])),
  ...Object.fromEntries(['fond', 'volumeGeneral'].map((nom) => [nom, (valeur: unknown) => void appels.push(`${nom} ${String(valeur)}`)])),
} as unknown as Moteur
vi.mock('./moteur.ts', async (vrai) => ({ ...(await vrai<object>()), creerMoteur: () => moteur }))
beforeEach(() => void ([notes, marches, appels] = [[], [], []]))
const joues = (nom: string) => notes.filter((n) => n.nom === nom)

const { decor, difficultes } = DECORS.xiguan

test('une vraie partie : chaque événement a son bruit, et tout ce qui n’est pas du joueur a une place et un endroit', async () => {
  const partie = await creerPartie({ decor, difficulte: difficultes.B, graine: 3 })
  const robot = await creerRobotJoueur('campeur', difficultes.B, 3, decor)
  const suivi = creerSuivi(moteur, () => 0.5)
  const vus: Partial<Record<Evenement['type'], number>> = {}
  let signaux = 0
  let avant: EtatEnnemi[] = []
  // Deux vagues au plus : assez pour des tirs, des rechargements, des morts et des coups.
  while (partie.etat.pas < 60 * 150 && !partie.etat.finie && partie.etat.vague < 3) {
    const commandes = robot.commandes(partie.etat)
    partie.avancer(commandes)
    suivi.pas(partie.etat, decor, commandes.lacet)
    for (const { type } of partie.etat.evenements) vus[type] = (vus[type] ?? 0) + 1
    signaux += partie.etat.ennemis.filter((e) => e.signal && !avant.find((a) => a.id === e.id)?.signal).length
    avant = partie.etat.ennemis
  }
  robot.liberer()
  partie.liberer()
  expect(vus.tir).toBeGreaterThan(10)
  expect(vus.mort).toBeGreaterThan(3)
  expect(notes.filter((n) => n.nom.startsWith('tir-'))).toHaveLength(vus.tir!)
  expect(joues('goule-mort')).toHaveLength(vus.mort!)
  expect(joues('chute-corps')).toHaveLength(vus.mort!)
  expect(joues('joueur-touche')).toHaveLength(vus.coup ?? 0)
  expect(joues('vague-debut')).toHaveLength(vus.vague!)
  expect(joues('vague-fin')).toHaveLength(vus.prime ?? 0)
  expect(joues('panier-monte')).toHaveLength(vus.vague!)
  // Le bruit qui prévient : un par signal, aucun d'oublié.
  expect(signaux).toBeGreaterThan(0)
  expect(joues('goule-attaque')).toHaveLength(signaux)
  expect(notes.filter((n) => n.nom.startsWith('recharge-')).length).toBeGreaterThan(0)
  for (const n of notes.filter(({ nom }) => /^(goule|barricade|chute|fond|panier|bidon)/.test(nom))) expect(n, n.nom).toMatchObject({ position: { x: expect.any(Number) }, endroit: { lieu: expect.any(String) } })
  for (const n of notes.filter(({ nom }) => /^(tir|recharge|pas|joueur|vague)/.test(nom))) expect(n.position, n.nom).toBeUndefined()
  // Les pas : le joueur et les goules, ces dernières toujours placées.
  expect(marches.filter((m) => m.qui === 'joueur' && m.metres > 0).length).toBeGreaterThan(60)
  expect(marches.filter((m) => m.qui === 'goule').length).toBeGreaterThan(60)
  for (const m of marches) if (m.qui === 'goule') expect(m.lecture?.position).toBeDefined()
  // L'eau du canal : une seule voix.
  expect(joues('fond-eau')).toHaveLength(1)
})

// Un décor de poche : deux salles que sépare un mur, et une barricade.
const POCHE = {
  depart: { x: 0, z: 0 },
  paves: [{ type: 'mur', centre: [5, 2, 0], taille: [0.4, 4, 10] }],
  emplacements: { porte: { centre: [0, 1, -4], taille: [2, 2, 0.4] } },
  pointsDAchat: { panier: { x: [6, 8], z: [6, 8], niveau: 0 } },
  endroits: [{ x: [-10, 10], z: [-10, 10], niveau: 0, lieu: 'cour au banian', nature: 'couvert' }],
} as unknown as Decor
const goule = (id: number, plus: Partial<EtatEnnemi> = {}): EtatEnnemi => ({ id, type: 'goule', x: 2, z: 0, pieds: 0, vie: 60, signal: false, vise: null, touche: false, ...plus }) as EtatEnnemi
function partieDePoche() {
  const suivi = creerSuivi(moteur, () => 0)
  const nouvelle = () => ({ pas: 0, joueur: { x: 0, z: 0, pieds: 0, auSol: true }, arme: { portees: [{ nom: 'pistolet' }, { nom: 'chasse' }], enMain: 0, recharge: 0 }, ennemis: [], evenements: [], finie: false }) as unknown as Etat
  let etat = nouvelle()
  return {
    /** Un pas de la partie, avec ce qui change. */
    pas(plus: Partial<Etat> = {}, arme: Partial<Etat['arme']> = {}) {
      Object.assign(etat, { evenements: [] }, plus, { pas: etat.pas + 1, arme: { ...etat.arme, ...arme } })
      suivi.pas(etat, POCHE, 0)
    },
    rejouer() {
      etat = nouvelle()
      suivi.recommencer()
    },
  }
}

test('le rechargement dure ce que dit la partie, va à son bout, et se tait si l’arme change de main', () => {
  const partie = partieDePoche()
  partie.pas({}, { recharge: 66 })
  expect(notes.at(-1)).toMatchObject({ nom: 'recharge-pistolet', duree: 1.1 })
  partie.pas({}, { recharge: 1 })
  partie.pas({}, { recharge: 0 })
  expect(notes).toHaveLength(1)
  expect(notes[0]!.arretee).toBeUndefined()
  // « Mains sûres » : plus court.
  partie.pas({}, { recharge: 40 })
  expect(notes.at(-1)!.duree).toBeCloseTo(40 / 60)
  partie.pas({}, { recharge: 39 })
  partie.pas({}, { recharge: 0, enMain: 1 })
  expect(notes.at(-1)!.arretee).toBe(true)
  partie.pas({}, { recharge: 120 })
  expect(notes.at(-1)).toMatchObject({ nom: 'recharge-chasse', duree: 2 })
})

test('une goule : son cri en arrivant, son coup annoncé même contre une barricade, une seule bouche', () => {
  const partie = partieDePoche()
  partie.pas({ ennemis: [goule(0)] })
  expect(notes.map((n) => n.nom)).toEqual(['goule-alerte'])
  partie.pas({ ennemis: [goule(0, { signal: true, vise: 'porte', x: 2.05 })] })
  expect(notes.map((n) => n.nom)).toEqual(['goule-alerte', 'goule-attaque'])
  expect(notes[0]!.arretee).toBe(true)
  // Le même signal ne crie qu'une fois ; la voix suit la goule.
  partie.pas({ ennemis: [goule(0, { signal: true, x: 2.1 })] })
  expect(notes).toHaveLength(2)
  expect(notes[1]!.position!.x).toBe(2.1)
  // Touchée : un bruit par pas, même si la marque de la balle d'avant se voit encore.
  partie.pas({ ennemis: [goule(0, { vie: 45, touche: true, x: 2.1 })] })
  partie.pas({ ennemis: [goule(0, { vie: 45, touche: true, x: 2.1 })] })
  partie.pas({ ennemis: [goule(0, { vie: 30, touche: true, x: 2.1 })] })
  expect(joues('goule-touchee')).toHaveLength(2)
  // Au repos, elle souffle 4 s après son dernier cri.
  for (let i = 0; i < 60 * 4; i++) partie.pas({ ennemis: [goule(0, { vie: 30, x: 2.1 })] })
  expect(joues('goule-repos')).toHaveLength(1)
  partie.pas({ ennemis: [], evenements: [{ type: 'mort', ennemi: 0, sorte: 'brute', point: [2, 0, 0], cause: 'joueur' } as unknown as Evenement] })
  expect(joues('goule-repos')[0]!.arretee).toBe(true)
  expect(joues('goule-mort')[0]).toMatchObject({ vitesse: 0.75, plus: 3 })
  expect(joues('chute-corps')[0]!.dans).toBeGreaterThan(0)
})

test('un mur entre les deux étouffe, une ligne libre non ; un ennemi replacé ne marche pas', () => {
  const partie = partieDePoche()
  partie.pas({ ennemis: [goule(0, { x: 3 }), goule(1, { x: 8 })] })
  expect(notes.map((n) => n.degage)).toEqual([true, false])
  partie.pas({ ennemis: [goule(0, { x: 3.05 }), goule(1, { x: -8 })] })
  const pas = marches.filter((m) => m.qui === 'goule')
  expect(pas).toHaveLength(1)
  expect(pas[0]!.metres).toBeCloseTo(0.05)
})

test('trop loin, ni souffle ni pas ; le cri et le coup, toujours', () => {
  const partie = partieDePoche()
  for (let i = 0; i < 60 * 8; i++) partie.pas({ ennemis: [goule(0, { x: -45 + i * 0.001 })] })
  expect(notes.map((n) => n.nom)).toEqual(['goule-alerte'])
  expect(marches.filter((m) => m.qui === 'goule')).toEqual([])
  partie.pas({ ennemis: [goule(0, { x: -44, signal: true })] })
  expect(notes.at(-1)!.nom).toBe('goule-attaque')
})

test('barricades : le coup, la casse et la pose viennent de leur emplacement', () => {
  const partie = partieDePoche()
  const evenements = ['frappe', 'chute', 'pose'].map((type) => ({ type, emplacement: 'porte' })) as unknown as Evenement[]
  partie.pas({ evenements })
  expect(notes.map((n) => n.nom)).toEqual(['barricade-coup', 'barricade-casse', 'barricade-coup'])
  for (const n of notes) expect(n).toMatchObject({ position: { x: 0, y: 1, z: -4 }, endroit: { nature: 'couvert' } })
})

test('un bidon : sa mèche là où il est, coupée par l’explosion', () => {
  const partie = partieDePoche()
  const bidons = [{ nom: 'a', x: 3, z: 0, pieds: 0, etat: 'allume' }] as Etat['bidons']
  partie.pas({ bidons, evenements: [{ type: 'allumage', bidon: 'a' }] })
  expect(notes[0]).toMatchObject({ nom: 'bidon-meche', position: { x: 3, z: 0 }, degage: true })
  partie.pas({ bidons, evenements: [{ type: 'explosion', bidon: 'a', point: [3, 0.5, 0], rayon: 5, degats: 0 }] })
  expect(notes[0]!.arretee).toBe(true)
  expect(notes[1]).toMatchObject({ nom: 'bidon-explosion', position: { x: 3 } })
})

test('le panier : le crayon à la commande et à la rature, le palan à chaque bout de la vague, à sa place', () => {
  const partie = partieDePoche()
  partie.pas({ evenements: [{ type: 'achat', article: 'soins', point: 'panier', prix: 1 }, { type: 'rature', article: 'soins', prix: 1 }, { type: 'achat', article: 'soins', point: 'infirmerie', prix: 1 }] })
  expect(joues('papier-crayon')).toHaveLength(2)
  partie.pas({ evenements: [{ type: 'vague', numero: 1 }] })
  partie.pas({ evenements: [{ type: 'prime', montant: 1 }] })
  for (const nom of ['panier-monte', 'panier-descend']) expect(joues(nom)[0]).toMatchObject({ position: { x: 7, z: 7 }, endroit: { lieu: 'cour au banian' } })
})

test('rejouer : tout se tait, le fond repart, et la goule 0 de la nouvelle partie crie à son tour', () => {
  const partie = partieDePoche()
  partie.pas({ ennemis: [goule(0)] })
  appels.length = 0
  partie.rejouer()
  partie.pas({ ennemis: [goule(0)] })
  expect(appels.slice(0, 2)).toEqual(['taire', 'fond true'])
  expect(joues('goule-alerte')).toHaveLength(2)
})

const image = (plus: Partial<Etat> = {}, ecoule = 1 / 60) =>
  ({ etat: { pas: 1, joueur: { x: 0, z: 0, pieds: 0, auSol: true }, arme: { portees: [{ nom: 'pistolet' }], enMain: 0, recharge: 0 }, ennemis: [], evenements: [], finie: false, ...plus }, vue: { lacet: 0, tangage: 0 }, ecoule }) as unknown as ImageDuJeu
const TIR = { type: 'tir' } as Evenement
async function branche() {
  const contexte = { currentTime: 0, state: 'running', suspend: vi.fn(), resume: vi.fn() }
  vi.stubGlobal('AudioContext', function () { return contexte })
  const son = await brancher({ decor: POCHE })
  // Avant le premier clic, rien ne casse.
  son.volume(0.5)
  son.evenement(TIR)
  son.image(image())
  expect(son.etat).toMatchObject({ contexte: 'absent', volume: 0.5 })
  son.demarrer()
  son.demarrer()
  await Promise.resolve()
  expect(appels.filter((a) => a.startsWith('volumeGeneral'))).toEqual(['volumeGeneral 0.5'])
  contexte.resume.mockClear()
  return { son, contexte }
}

test('branché au jeu : tous les tirs d’une image de plusieurs pas, une seule fois', async () => {
  const { son } = await branche()
  son.evenement(TIR)
  son.evenement(TIR)
  son.image(image())
  son.image(image())
  expect(joues('tir-pistolet')).toHaveLength(2)
})

test('pause : le son se suspend et reprend ; après la mort il finit sa phrase, puis se tait, et une nouvelle partie le rend', async () => {
  const { son, contexte } = await branche()
  son.image(image())
  son.pause(true)
  marches.length = 0
  son.image(image({}, 0))
  son.image(image({}, 0))
  expect(contexte.suspend).toHaveBeenCalledTimes(1)
  expect(marches).toEqual([])
  son.pause(false)
  son.image(image())
  expect(contexte.resume).toHaveBeenCalledTimes(1)
  // Le jeu rend la souris à la mort : la pause arrive juste après le dernier coup.
  son.evenement({ type: 'coup' } as Evenement)
  son.image(image({ finie: true }, 0))
  son.pause(true)
  appels.length = 0
  contexte.currentTime = 1.9
  son.image(image({ finie: true }, 0))
  expect(joues('joueur-touche')).toHaveLength(1)
  expect(contexte.suspend).toHaveBeenCalledTimes(1)
  expect(appels).toEqual([])
  contexte.currentTime = 2.1
  son.image(image({ finie: true }, 0))
  expect(appels).toEqual(['taire'])
  expect(contexte.suspend).toHaveBeenCalledTimes(2)
  son.pause(false)
  son.nouvellePartie()
  son.image(image())
  expect(contexte.resume).toHaveBeenCalledTimes(2)
  expect(appels).toContain('fond true')
})

test('un défaut du son n’arrête pas le jeu', async () => {
  const { son, contexte } = await branche()
  const erreur = vi.spyOn(console, 'error').mockImplementation(() => {})
  son.evenement({ type: 'frappe', emplacement: 'inconnu' } as unknown as Evenement)
  expect(() => son.image(image())).not.toThrow()
  son.image(image())
  expect(erreur).toHaveBeenCalledTimes(1)
  expect(contexte.suspend).toHaveBeenCalled()
  erreur.mockRestore()
})
