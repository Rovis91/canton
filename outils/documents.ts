// Le verrou des documents : la table « Documents » de CLAUDE.md dit lesquels existent et leur taille ; `documents.test.ts`
// la fait respecter à chaque commit. Lancé tel quel par le hook PreToolUse de .claude/settings.json, ce fichier refuse la
// création d'un document hors de la table dès l'écriture.
// shortcut: le hook ne voit que l'outil Write, pas un fichier écrit par une commande ; le test, lui, le voit au commit. Une page
// .html ou un .txt hors de docs/ échappe aux deux : à la racine, ce sont les pages du jeu. À élargir si un document s'y glisse.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { isAbsolute, relative, resolve } from 'node:path'

/** Les documents de la table, avec leur taille au plus en octets (sans limite si la case est vide). */
export function table(claude: string): Map<string, number> {
  const lignes = claude.matchAll(/^\| `([^`]+)` \|[^|]*\| *(?:(\d+) Ko)? *\|$/gm)
  return new Map([...lignes].map(([, chemin, ko]) => [chemin!, ko ? Number(ko) * 1024 : Infinity]))
}

/** Un document : tout texte .md du dépôt et tout ce qui est sous docs/. `.claude/` porte les réglages et les copies de travail. */
export const estDocument = (chemin: string) => !chemin.startsWith('.claude/') && (/\.md$/i.test(chemin) || /^docs\//i.test(chemin))

/** La raison du refus d'écrire ce fichier, ou rien s'il est permis. */
export function refus(fichier: string, racine: string): string | undefined {
  const complet = resolve(racine, fichier).replaceAll('\\', '/')
  // Une copie de travail a sa propre table.
  racine = /^.*\/\.claude\/worktrees\/[^/]+(?=\/)/.exec(complet)?.[0] ?? racine
  const chemin = relative(racine, complet).replaceAll('\\', '/')
  if (chemin.startsWith('../') || isAbsolute(chemin) || !estDocument(chemin)) return
  const permis = table(readFileSync(resolve(racine, 'CLAUDE.md'), 'utf8'))
  // Table vide : une copie de travail d'avant cette règle.
  if (!permis.size || permis.has(chemin)) return
  try {
    // Ignoré par git (images de référence du porteur) : ce n'est pas un document du projet.
    execFileSync('git', ['check-ignore', '-q', chemin], { cwd: racine, stdio: 'ignore' })
    return
  } catch {
    return `${chemin} n'est pas dans la table « Documents » de CLAUDE.md : aucun nouveau document. Mets l'information dans le document qui la porte déjà, ou en commentaire de l'issue. Ajouter une ligne à la table demande l'accord du porteur.`
  }
}

if (import.meta.main) {
  const racine = process.env.CLAUDE_PROJECT_DIR ?? process.cwd()
  let raison: string | undefined
  try {
    raison = refus(JSON.parse(readFileSync(0, 'utf8')).tool_input.file_path, racine)
  } catch {
    // Entrée illisible : on laisse passer, le test du commit reste.
  }
  if (raison) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: raison } }))
}
