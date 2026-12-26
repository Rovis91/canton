// Une information vit à un seul endroit (CLAUDE.md, « Documents ») : les documents du dépôt sont ceux de la table, à leur
// taille, et tout renvoi vers un document mène quelque part.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { expect, test } from 'vitest'
import { estDocument, refus, table } from './documents.ts'

const suivis = execFileSync('git', ['-c', 'core.quotepath=off', 'ls-files'], { encoding: 'utf8' }).split('\n').filter((f) => f && existsSync(f))
const permis = table(readFileSync('CLAUDE.md', 'utf8'))

test('les documents du dépôt sont ceux de la table de CLAUDE.md, ni plus ni moins', () => {
  expect(suivis.filter(estDocument).sort()).toEqual([...permis.keys()].sort())
})

test('aucun document ne dépasse sa taille : retirer ce qui n’est plus vrai avant d’ajouter', () => {
  expect([...permis].filter(([chemin, max]) => statSync(chemin).size > max).map(([chemin]) => chemin)).toEqual([])
})

test('tout renvoi vers un document mène à un document qui existe', () => {
  // Les deux derniers ne sont pas des documents du dépôt : la licence d'un autre projet, le fichier temporaire d'un essai.
  const noms = new Set([...[...permis.keys()].map((chemin) => basename(chemin)), 'LICENSE.md', 'serie.md'])
  const morts = suivis
    .filter((f) => /\.(md|ts|mjs|py|html|css|json|yml|cmd)$/.test(f) && !f.startsWith('outils/documents'))
    .flatMap((f) => {
      const texte = readFileSync(f, 'utf8').replace(/https?:\/\/\S+/g, '')
      const cites = [...texte.matchAll(/[\w./-]*\w\.md\b|\bdocs\/[\w./-]+\.\w+/g)].map(([cite]) => cite!)
      return cites
        .filter((cite) => (cite.includes('/') ? !['', 'docs', dirname(f)].some((d) => existsSync(join(d, cite))) : !noms.has(cite)))
        .map((cite) => `${f} : ${cite}`)
    })
  expect(morts).toEqual([])
})

test('le hook refuse un document nouveau, et rien d’autre', () => {
  const racine = process.cwd()
  for (const f of ['docs/NOUVEAU.md', 'docs/page.html', 'NOTES.md', join(racine, 'docs', 'NOUVEAU.md')]) expect(refus(f, racine), f).toContain('CLAUDE.md')
  const copie = racine.replaceAll('\\', '/').includes('/.claude/worktrees/') ? racine : undefined
  if (copie) expect(refus(join(copie, 'docs', 'NOUVEAU.md'), join(copie, '../../..'))).toContain('CLAUDE.md')
  for (const f of ['docs/ETAT.md', 'src/jeu/main.ts', '../ailleurs.md', 'docs/carte/images/a.png', '.claude/skills/x/SKILL.md']) expect(refus(f, racine), f).toBeUndefined()
})
