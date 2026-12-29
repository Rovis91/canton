// Ticket #18 : la commande de simulation, lancée pour de vrai sur une toute petite série. Node y charge la partie sans Vite,
// dans le fil principal et dans des fils d'exécution : c'est ce test qui le garde. La vraie série est hors du hook.
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { ROBOTS } from '../src/partie/robots.ts'

test('une petite série, deux parties par robot plafonnées à dix secondes de jeu : rejeu identique, tableau par robot, et sortie en erreur avec la graine de la première partie au plafond', { tags: ['long'] }, () => {
  const dossier = mkdtempSync(join(tmpdir(), 'canton-simulation-'))
  try {
    const fichier = join(dossier, 'serie.md')
    const { status, stdout, stderr } = spawnSync(process.execPath, ['outils/simulation.ts', '--parties', '2', '--plafond', '10', '--fils', '2', '--sortie', fichier], { encoding: 'utf8' })
    expect(stderr).toBe('')
    for (const robot of ROBOTS) {
      expect(stdout).toContain(`Rejeu de la graine 1, ${robot} : deux journaux identiques`)
      expect(stdout).toContain(`## ${robot}`)
    }
    expect(stdout).toContain('N = 2 parties par robot, graines 1 à 2, 2 fils')
    expect(stdout.match(/Parties au plafond de durée : 2/g)).toHaveLength(ROBOTS.length)
    // En dix secondes personne ne meurt : le plafond de durée vaut échec pour le campeur et le coureur, et l'économe n'a pas de vague de mort.
    expect(stdout).toContain('campeur : la partie atteint le plafond de durée (2 parties, la première : graine 1)')
    expect(stdout).toContain('coureur : la partie atteint le plafond de durée (2 parties, la première : graine 1)')
    expect(stdout).toContain('econome : la vague de mort médiane n’est pas entre 3 et 9')
    expect(status).toBe(1)
    expect(readFileSync(fichier, 'utf8')).toBe(stdout)
  } finally {
    rmSync(dossier, { recursive: true })
  }
})
