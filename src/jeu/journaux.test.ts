// Ticket #17, critère C30 de la spec E2 : la fonction qui range les journaux, et ce que le jeu y ajoute.
import { expect, test } from 'vitest'
import type { Journal } from '../partie/journal.ts'
import { MAX_JOURNAUX, journalDuJeu, lireJournaux, lireRecords, rangerJournal, rangerRecord, type JournalDuJeu } from './journaux.ts'

const journal = (rang: number, vagueDeMort: number | null = 1): Journal => ({
  rang, date: '2026-12-25T10:00:00.000Z', version: 'essai', decor: 'arène', difficulte: 'tendu', graine: rang, vagueDeMort, victoire: false, duree: 600,
  argentGagne: 0, argentDepense: 0, partConstructions: 0, toutAchete: null, score: 0, acces: [],
  vagues: [1, 2].map((numero) => ({ numero, duree: 300, entreDeuxDerniers: null, tuesParTourelle: 0, achats: [], constructions: [], detruites: [], casses: [], degats: [], replacements: 0 })),
})
const duJeu = (rang: number, relance = false): JournalDuJeu => journalDuJeu(journal(rang), [], relance)

/** Un stockage de navigateur qui marche, tenu en mémoire. */
function navigateur() {
  const cles = new Map<string, string>()
  return { cles, stockage: () => ({ getItem: (cle: string) => cles.get(cle) ?? null, setItem: (cle: string, valeur: string) => void cles.set(cle, valeur) }) }
}
const refuse = (): never => {
  throw new DOMException('Le stockage est refusé', 'SecurityError')
}

test('le journal du jeu : celui de la partie, copié, avec la relance et les images de chaque vague', () => {
  const partie = journal(3)
  const copie = journalDuJeu(partie, [{ images: 1800, imagesEnRetard: 12 }], true)
  expect(copie).toEqual({ ...partie, relance: true, vagues: [{ ...partie.vagues[0], images: 1800, imagesEnRetard: 12 }, { ...partie.vagues[1], images: 0, imagesEnRetard: 0 }] })
  // Une copie : la partie continue d'écrire son journal sans toucher à celui qui est rangé.
  partie.vagues[0]!.detruites.push('pont')
  expect(copie.vagues[0]!.detruites).toEqual([])
})

test(`C30 : les journaux rangés se relisent après un rechargement ; au-delà de ${MAX_JOURNAUX} parties, les plus anciens sortent`, () => {
  const { stockage } = navigateur()
  expect(lireJournaux(stockage)).toEqual([])
  let journaux: JournalDuJeu[] = []
  for (let rang = 1; rang <= MAX_JOURNAUX; rang++) journaux = rangerJournal(journaux, duJeu(rang), stockage)
  expect(journaux.map((j) => j.rang)).toEqual(Array.from({ length: MAX_JOURNAUX }, (_, i) => i + 1))
  // Rechargement : rien en mémoire, tout vient du navigateur.
  expect(lireJournaux(stockage)).toEqual(journaux)
  for (const rang of [MAX_JOURNAUX + 1, MAX_JOURNAUX + 2]) journaux = rangerJournal(lireJournaux(stockage), duJeu(rang), stockage)
  expect(journaux).toHaveLength(MAX_JOURNAUX)
  expect(journaux.map((j) => j.rang)).toEqual(Array.from({ length: MAX_JOURNAUX }, (_, i) => i + 3))
  expect(lireJournaux(stockage)).toEqual(journaux)
})

test('la même partie rangée de nouveau (pause, mort, relance notée) remplace son journal au lieu de s’ajouter', () => {
  const { stockage } = navigateur()
  let journaux = rangerJournal(rangerJournal([], duJeu(1), stockage), duJeu(2), stockage)
  journaux = rangerJournal(journaux, duJeu(2, true), stockage)
  expect(journaux.map((j) => [j.rang, j.relance])).toEqual([[1, false], [2, true]])
  expect(lireJournaux(stockage)).toEqual(journaux)
})

test('C30 : un navigateur qui refuse le stockage, ou dont le stockage est plein, ne provoque aucune erreur ; les journaux restent en mémoire', () => {
  expect(lireJournaux(refuse)).toEqual([])
  const plein = () => ({ getItem: () => null, setItem: refuse })
  for (const stockage of [refuse, plein]) {
    const journaux = rangerJournal(rangerJournal([], duJeu(1), stockage), duJeu(2, true), stockage)
    expect(journaux).toEqual([duJeu(1), duJeu(2, true)])
  }
})

test('un stockage abîmé ne bloque pas le jeu : ce qui n’est pas une liste de journaux est ignoré', () => {
  const { cles, stockage } = navigateur()
  rangerJournal([], duJeu(1), stockage)
  const [cle] = [...cles.keys()]
  for (const contenu of ['{', '"texte"', '{"rang":1}', 'null']) {
    cles.set(cle!, contenu)
    expect(lireJournaux(stockage), contenu).toEqual([])
  }
  cles.set(cle!, JSON.stringify([null, 3, { rang: 'x' }, duJeu(4)]))
  expect(lireJournaux(stockage)).toEqual([duJeu(4)])
})

test('le record : le meilleur score de chaque difficulté, retrouvé à la visite suivante ; un stockage refusé ou illisible ne l’empêche pas de tenir la page', () => {
  const { cles, stockage } = navigateur()
  const records = lireRecords(stockage)
  expect(records).toEqual({})
  expect([1240, 900, 1300].map((score) => rangerRecord(records, 'tendu', score, stockage))).toEqual([0, 1240, 1240])
  expect(rangerRecord(records, 'rude', 50, stockage)).toBe(0)
  expect(lireRecords(stockage)).toEqual({ tendu: 1300, rude: 50 })
  cles.set('canton-records', '{"tendu":"beaucoup","rude":7}')
  expect(lireRecords(stockage)).toEqual({ rude: 7 })
  for (const abime of ['{', 'null', '3']) {
    cles.set('canton-records', abime)
    expect(lireRecords(stockage)).toEqual({})
  }
  const enMemoire = lireRecords(refuse)
  expect([rangerRecord(enMemoire, 'tendu', 10, refuse), rangerRecord(enMemoire, 'tendu', 5, refuse)]).toEqual([0, 10])
})
