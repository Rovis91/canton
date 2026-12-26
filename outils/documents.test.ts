// Une information vit à un seul endroit (CLAUDE.md, « Documents ») : les documents du dépôt sont ceux de la table, à leur
// taille, et tout renvoi vers un document mène quelque part.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { expect, test } from 'vitest'

/** Les documents de la table, avec leur taille au plus en octets (sans limite si la case est vide). */
const lignes = readFileSync('CLAUDE.md', 'utf8').matchAll(/^\| `([^`]+)` \|[^|]*\| *(?:(\d+) Ko)? *\|\r?$/gm)
const permis = new Map([...lignes].map(([, chemin, ko]) => [chemin!, ko ? Number(ko) * 1024 : Infinity]))

/** Un document : tout texte .md du dépôt et tout ce qui est sous docs/. `.claude/` porte les réglages. */
const estDocument = (chemin: string) => !chemin.startsWith('.claude/') && (/\.md$/i.test(chemin) || /^docs\//i.test(chemin))

const suivis = execFileSync('git', ['-c', 'core.quotepath=off', 'ls-files'], { encoding: 'utf8' }).split('\n').filter((f) => f && existsSync(f))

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
    .filter((f) => /\.(md|ts|mjs|py|html|css|json|yml|cmd)$/.test(f) && f !== 'outils/documents.test.ts')
    .flatMap((f) => {
      const texte = readFileSync(f, 'utf8').replace(/https?:\/\/\S+/g, '')
      const cites = [...texte.matchAll(/[\w./-]*\w\.md\b|\bdocs\/[\w./-]+\.\w+/g)].map(([cite]) => cite!)
      return cites
        .filter((cite) => (cite.includes('/') ? !['', 'docs', dirname(f)].some((d) => existsSync(join(d, cite))) : !noms.has(cite)))
        .map((cite) => `${f} : ${cite}`)
    })
  expect(morts).toEqual([])
})
