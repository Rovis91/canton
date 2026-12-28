// Ticket #17, critère C29 de la spec E2 : la commande de lecture d'un fichier exporté affiche, sur un fichier d'essai, les
// quatre mesures. Le test lance la vraie commande.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import type { JournalDuJeu } from '../src/jeu/journaux.ts'
import { PAS_SIGNAL } from '../src/partie/ennemis.ts'
import { enPas } from '../src/partie/pas.ts'

type Vague = JournalDuJeu['vagues'][number]
const vague = (numero: number, ajouts: Partial<Vague> = {}): Vague => ({ numero, duree: 600, entreDeuxDerniers: null, tuesParTourelle: 0, achats: [], constructions: [], detruites: [], casses: [], degats: [], replacements: 0, images: 600, imagesEnRetard: 0, ...ajouts })
const journal = (rang: number, ajouts: Partial<JournalDuJeu>): JournalDuJeu => ({
  rang, date: '2026-12-25T10:00:00.000Z', version: 'essai', decor: 'arène', difficulte: 'tendu', graine: rang, vagueDeMort: 2, victoire: false, duree: 3600,
  argentGagne: 200, argentDepense: 100, partConstructions: 0, toutAchete: null, score: 0, acces: [], relance: false, vagues: [vague(1)], ...ajouts,
})

function lancer(contenu: string) {
  const dossier = mkdtempSync(join(tmpdir(), 'canton-journal-'))
  const fichier = join(dossier, 'essai.json')
  try {
    writeFileSync(fichier, contenu)
    return execFileSync(process.execPath, ['outils/journal.ts', fichier], { encoding: 'utf8', stdio: 'pipe' })
  } finally {
    rmSync(dossier, { recursive: true })
  }
}

test('C29 : sur un fichier d’essai, la commande de lecture affiche les quatre mesures', () => {
  const complet = { points: 10, signal: PAS_SIGNAL }
  const sortie = lancer(
    JSON.stringify([
      journal(1, { relance: true, partConstructions: 0.2, vagues: [vague(1, { entreDeuxDerniers: enPas(2), degats: [complet, { points: 10, signal: PAS_SIGNAL - 1 }] }), vague(2, { entreDeuxDerniers: enPas(12) })] }),
      journal(2, { relance: true, partConstructions: 0.6, vagues: [vague(1, { entreDeuxDerniers: enPas(4.5), degats: [complet] }), vague(2)] }),
      journal(3, { partConstructions: 0.35 }),
    ]),
  )
    expect(sortie).toContain('Dégâts reçus sans signal complet : 1 sur 3')
  expect(sortie).toContain('médiane : 4,5 s sur 3 vagues finies')
  expect(sortie).toContain('médiane des parties : 35 %')
  expect(sortie).toContain('Relances : 2 sur 3 parties')
})

test('un fichier qui n’est pas un export du jeu est refusé avec un message, sans mesure', () => {
  for (const contenu of ['{"parties":[]}', '[{"rang":1}]', '[{"vagues":[{}]}]']) expect(() => lancer(contenu), contenu).toThrow('attendu la liste de journaux')
})
