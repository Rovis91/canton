import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Moteur } from './moteur.ts'
import { creerSituations, direction } from './situations.ts'
import { GROUPES } from './zones.ts'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

/** Un moteur muet qui note ce qu'on lui demande. */
function carnet() {
  const notes: string[] = []
  const la: (string | undefined)[] = []
  const cris: (string | undefined)[] = []
  const choix: Record<string, string> = {}
  let vient = false
  const moteur = {
    choisir: (nouveau: Record<string, string>) => void Object.assign(choix, nouveau),
    jouer: (nom: string, lecture?: { endroit?: { zone?: string } }) => (nom === 'goule-alerte' && cris.push(lecture?.endroit?.zone), notes.push(choix[nom] ? `${nom}-${choix[nom]}` : nom), { placer() {}, arreter: () => void notes.push(`fin de ${nom}`) }),
    ecouter: (_: unknown, endroit?: { zone?: string }) => void la.push(endroit?.zone),
    fond: (actif: boolean) => void notes.push(actif ? 'fond' : 'fin du fond'),
    taire: () => void notes.push('taire'),
    creerMarcheur: () => () => void notes.push('pas'),
  }
  const jeu = creerSituations(moteur as unknown as Moteur, () => {}, (oui) => void (vient = oui))
  return { notes, la, cris, choix, jeu, vient: () => vient }
}

test('lancer une situation fait taire la précédente, l’approche de la goule comprise', async () => {
  const { notes, jeu } = carnet()
  void jeu.goule()
  await vi.advanceTimersByTimeAsync(3000)
  expect(notes).toContain('goule-repos')
  notes.length = 0
  jeu.fond('halle')
  expect(notes).toEqual(['taire', 'fond-eau', 'fond'])
  await vi.advanceTimersByTimeAsync(30_000)
  expect(notes).not.toContain('goule-attaque')
  // Changer de lieu pendant le fond ne relance rien.
  notes.length = 0
  jeu.fond('pont')
  expect(notes).toEqual(['fond'])
})

test('« Je l’entends » dit où était la goule, et seulement pendant qu’elle approche', async () => {
  const { notes, jeu, vient } = carnet()
  expect(jeu.entendue()).toBeUndefined()
  void jeu.goule()
  // Trop tôt : rien à répondre, mais elle vient toujours.
  expect(jeu.entendue()).toBeUndefined()
  await vi.advanceTimersByTimeAsync(5000)
  expect(vient()).toBe(true)
  expect(jeu.entendue()).toMatch(/^\d+ m, (devant|derrière) toi$|^\d+ m, à ta (gauche|droite)$/)
  expect(vient()).toBe(false)
  await vi.advanceTimersByTimeAsync(30_000)
  expect(notes).not.toContain('goule-attaque')
  expect(direction({ x: -5, z: 1 })).toBe('5 m, à ta gauche')
  expect(direction({ x: 0, z: 3 })).toBe('3 m, derrière toi')
})

test('la goule va jusqu’au coup, puis tout se tait', async () => {
  const { notes, jeu, vient } = carnet()
  void jeu.goule()
  await vi.advanceTimersByTimeAsync(30_000)
  expect(notes.slice(-3)).toEqual(['goule-attaque', 'joueur-touche', 'taire'])
  expect(vient()).toBe(false)
})

test.each([300, 1500, 9000])('A, B puis C écoutés à %i ms d’écart jouent bien A, B et C, et le son retenu revient', async (ecart) => {
  const { notes, choix, jeu } = carnet()
  let retenu = 'a'
  for (const candidat of ['a', 'b', 'c']) {
    void jeu.essayer('tir-pistolet', { candidat, titre: '', retenu: () => retenu })
    // Coché pendant l'écoute de C.
    if (candidat === 'c') retenu = 'b'
    await vi.advanceTimersByTimeAsync(ecart)
  }
  await vi.advanceTimersByTimeAsync(9000)
  const joues = notes.filter((n) => n.startsWith('tir-'))
  // À 300 ms, les deux premiers sont interrompus avant d'être partis.
  expect(joues).toEqual(ecart === 300 ? ['tir-pistolet-c'] : ['tir-pistolet-a', 'tir-pistolet-b', 'tir-pistolet-c'])
  expect(choix['tir-pistolet']).toBe('b')
  // Une situation lancée pendant une écoute reprend le son retenu.
  void jeu.essayer('tir-pistolet', { candidat: 'c', titre: '', retenu: () => retenu })
  await vi.advanceTimersByTimeAsync(100)
  void jeu.partout('pistolet', GROUPES.slice(0, 1))
  await vi.advanceTimersByTimeAsync(1000)
  expect(notes.at(-1)).toBe('tir-pistolet-b')
})

test('cocher pendant une écoute ne change pas ce qu’on écoute ; un autre bruit, lui, change aussitôt', async () => {
  const { notes, choix, jeu } = carnet()
  let retenu = 'c'
  void jeu.essayer('pas-pierre', { candidat: 'c', titre: '', retenu: () => retenu })
  await vi.advanceTimersByTimeAsync(900)
  retenu = 'a'
  jeu.retenir('pas-pierre', 'a')
  jeu.retenir('tir-pistolet', 'b')
  expect(choix['tir-pistolet']).toBe('b')
  await vi.advanceTimersByTimeAsync(9000)
  expect(notes.filter((n) => n.startsWith('pas-'))).toEqual(Array.from({ length: 4 }, () => 'pas-pierre-c'))
  expect(choix['pas-pierre']).toBe('a')
})

test('cocher une autre eau pendant le fond du monde la change aussitôt, et seulement pendant le fond', () => {
  const { notes, jeu } = carnet()
  jeu.retenir('fond-eau', 'a')
  expect(notes).toEqual([])
  jeu.fond('rue')
  notes.length = 0
  jeu.retenir('fond-eau', 'b')
  expect(notes).toEqual(['fin de fond-eau', 'fond-eau-b'])
  jeu.arreter()
  notes.length = 0
  jeu.retenir('fond-eau', 'c')
  expect(notes).toEqual([])
})

test('partout : chaque groupe s’écoute dans l’une de ses zones, l’un après l’autre', async () => {
  const { la, cris, jeu } = carnet()
  void jeu.partout('chasse', GROUPES)
  await vi.advanceTimersByTimeAsync(120_000)
  const zones = GROUPES.map((g) => g.zones[0])
  expect(la.filter((zone, i) => zone && zone !== la[i - 1])).toEqual(zones)
  // La goule crie dans la zone, elle aussi : c'est la source qui donne l'écho.
  void jeu.partout('goule', GROUPES)
  await vi.advanceTimersByTimeAsync(120_000)
  expect(cris).toEqual(zones)
})
