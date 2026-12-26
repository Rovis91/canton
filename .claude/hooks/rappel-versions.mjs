// Hook PreToolUse : rappelle la règle « Technologies à jour » quand une commande installe ou met à jour un paquet.
// Node démarre lentement sur cette machine : settings.json ne lance ce script que si la commande nomme un gestionnaire de paquets.
import { readFileSync } from 'node:fs';

// install/add suivi d'un argument (un `npm install` nu réinstalle le lockfile : pas de rappel), toute mise à jour, ou création de projet.
// shortcut: ne voit pas `npm --prefix x install y`, `npm -C x install y`, `pnpm --filter x add y`, `npm pkg set`, `npx sv create`, ni un package.json édité à la main ; le sceptique couvre ces cas en revue.
export const INSTALLE =
  /\b(npm|pnpm|yarn|bun)(\.cmd|\.exe)?\s+(-\S+\s+)*((i|install|add)\s+(?![&|;>#)]|\d*>)\S|(update|up|upgrade)\b)|\b(npm|pnpm|yarn|bun)(\.cmd|\.exe)?\s+(create|init)\s+[^-\s]|\b(npx|bunx|(npm|pnpm|yarn)(\.cmd)?\s+(dlx|exec))\s+(-\S+\s+)*create-|\bnpm(\.cmd)?\s+audit\s+fix\b|\b(ncu|npm-check-updates)\b/i;

const RAPPEL =
  "Installation ou mise à jour de paquet détectée. Applique docs/WORKFLOW.md, section « Technologies à jour » : " +
  "dernière version stable, notes de version lues, résumé en commentaire de l'issue (aucun nouveau document) avant d'installer ; verdict du sceptique avant de s'en servir. " +
  "Si c'est déjà fait pour ce paquet dans cette session, continue.";

if (process.argv.includes('--selftest')) {
  const oui = [
    'npm install three', 'npm i -D vitest', 'pnpm add three', 'yarn add three', 'bun add three',
    'npm create vite@latest canton', 'npx -y create-vite .', 'cd x && npm install three@0.188.0',
    'npm update three', 'pnpm up --latest', 'yarn upgrade three', 'NPM INSTALL three',
    'npm.cmd install three', 'npm -D install vitest', 'yarn dlx create-vite', 'npm exec create-vite .',
    'npm install 3d-tiles-renderer', 'npm audit fix --force', 'npx npm-check-updates -u', 'bun update', 'npm update',
  ];
  const non = [
    'npm install', 'npm ci', 'npm run build', 'npm view three version', 'npm install && npm test',
    'npm install > log.txt', 'npm install 2>&1', 'npm init -y', 'git add .', 'ls',
  ];
  for (const c of oui) if (!INSTALLE.test(c)) throw new Error(`devrait déclencher : ${c}`);
  for (const c of non) if (INSTALLE.test(c)) throw new Error(`ne devrait pas déclencher : ${c}`);
  console.log(`selftest OK (${oui.length + non.length} cas)`);
} else {
  let commande = '';
  try {
    commande = JSON.parse(readFileSync(0, 'utf8')).tool_input?.command ?? '';
  } catch {
    // entrée illisible : on laisse passer sans rappel
  }
  if (INSTALLE.test(commande)) {
    console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext: RAPPEL } }));
  }
}
