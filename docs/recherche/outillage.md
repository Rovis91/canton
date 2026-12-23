# Outillage : Vite 8, TypeScript 7, Vitest 5

Date : 2026-12-23. Machine : Windows 11, Node 24.19, npm 11.17, Git for Windows 2.49.0.

## Versions vérifiées (`npm view`, 2026-12-23)

| Paquet | Version `latest` | Publiée le | Node exigé (`engines`) |
|---|---|---|---|
| `vite` | 8.4.5 | 2026-12-21 | `^20.19.0 \|\| >=22.12.0` |
| `typescript` | 7.1.2 | 2026-12-17 | `>=16.20.0` |
| `vitest` | 5.1.2 | 2026-11-25 | `^22.12.0 \|\| ^24.0.0 \|\| >=26.0.0` |
| `@types/node` | 26.6.12 (`latest`) ; ligne Node 24 : 24.19.5 | — | — |
| `create-vite` (gabarits officiels) | 9.4.2 | — | — |

Sources, citées plus bas par leur sigle :
- **[npm]** registre npm (`npm view`) ; **[paquet]** fichiers des archives `npm pack`, lus sans rien exécuter.
- **[gabarit]** `create-vite@9.4.2`, dossiers `template-vanilla-ts` et `template-react-ts`.
- **[V-…]** vite.dev : `guide/`, `guide/migration`, `guide/cli`, `guide/build`, `guide/assets`, `guide/features`, `guide/env-and-mode`, `guide/static-deploy`, `config/`, `config/shared-options` ; v7.vite.dev `guide/migration`.
- **[TS-7.0]** / **[TS-7.1]** devblogs.microsoft.com/typescript, `announcing-typescript-7-0` (8 juillet 2026) et `announcing-typescript-7-1` (17 décembre 2026) ; **[TS-ref]** typescriptlang.org/tsconfig ; **[TS-cli]** typescriptlang.org/docs/handbook/compiler-options.html.
- **[VT-…]** vitest.dev : `guide/`, `guide/migration`, `guide/cli`, `config/`, `config/environment`, `config/globals` ; v4.vitest.dev `guide/migration`.
- **[git]** documentation livrée avec Git 2.49.0 (`git-config`, `githooks`, `gitattributes`, `git-update-index`) et git-scm.com/docs/githooks.

## 1. Vite 8

- **Node** : 20.19+ ou 22.12+ ; Node 24.19 convient. [V-guide] [npm]
- **Changement de fond** : Vite 8 remplace esbuild et Rollup par Rolldown et Oxc. `rolldown` et `lightningcss` sont des dépendances directes, `esbuild` n'est plus qu'un pair optionnel. [V-migration] [npm]
- **Options renommées** : `build.rollupOptions` → `build.rolldownOptions` ; `worker.rollupOptions` → `worker.rolldownOptions` ; `esbuild` → `oxc` ; `optimizeDeps.esbuildOptions` → `optimizeDeps.rolldownOptions` ; `transformWithEsbuild` → `transformWithOxc`. Les anciens noms sont marqués obsolètes. [V-migration]
- **Options sans effet ou supprimées** : `build.commonjsOptions` (sans effet), forme objet de `output.manualChunks` (supprimée, forme fonction obsolète), formats de sortie `system` et `amd`. [V-migration]
- **Minification** : JS par Oxc, CSS par Lightning CSS, par défaut. [V-migration]
- **Navigateurs visés par défaut** : `build.target` = `'baseline-widely-available'`, soit Chrome 111, Edge 111, Firefox 114, Safari 16.4 au minimum. [V-migration] [V-build]
- **Déjà vrai depuis Vite 7** : la cible `'modules'` n'existe plus ; l'ancienne API Sass et `splitVendorChunkPlugin` sont supprimés. [v7 migration]
- **Commandes** : `vite` (serveur de développement, port 5173), `vite build` (sortie dans `dist`), `vite preview` (sert `dist` sur le port 4173, pour vérifier en local, pas un serveur de production). [V-guide] [V-static-deploy] [paquet `dist/node/cli.js`]
- **Options** : `--host [host]`, `--port <port>`, `--open [path]`, `--strictPort` (s'arrête si le port est pris) existent pour `vite` et pour `vite preview`, pas pour `vite build`. [V-cli] [paquet]
- **`base: './'`** : valeur admise, prévue pour un site dont on ne connaît pas le chemin d'hébergement (« embedded deployment »). Défaut : `/`. [V-shared-options] [V-build]
- **Assets** : importer un fichier renvoie son URL finale ; `?url` force ce comportement pour un type non reconnu ; `?raw` donne le contenu en texte ; `?inline` / `?no-inline` forcent ou interdisent l'intégration en base64 (seuil `assetsInlineLimit`, 4096 octets). [V-assets] [V-cli]
- **`public/`** : servi à la racine en développement, copié tel quel dans `dist`. S'y réfère par chemin absolu (`public/icon.png` → `/icon.png`). La doc conseille d'importer les assets plutôt que d'utiliser `public/`, sauf besoin précis. Attention : un chemin absolu `/…` ne suit pas `base: './'` dans le code — préférer l'import, ou préfixer par `import.meta.env.BASE_URL`. [V-assets] ; la dernière phrase est une déduction, **non vérifiée**.
- **`.wasm`** : trois voies documentées. `import init from './x.wasm?init'` (fonction qui renvoie une promesse d'instance) ; import direct `import … from './x.wasm'` (exige `await` au niveau module) ; `?url` puis `WebAssembly.instantiateStreaming(fetch(url))`. Sous `assetsInlineLimit`, le fichier est intégré en base64. [V-features] [paquet `client.d.ts`]
- **`import.meta.env`** : `MODE`, `BASE_URL`, `PROD`, `DEV`, `SSR` ; seules les variables préfixées `VITE_` des fichiers `.env` arrivent dans le code. Types fournis par `vite/client`. [V-env-and-mode]
- **Config** : `vite.config.ts` avec `defineConfig` ; Vite la charge en la regroupant avec Rolldown, sans vérifier les types. [V-config]
- **TypeScript dans Vite** : Vite transforme les `.ts` avec Oxc et ne vérifie pas les types ; la doc demande de lancer `tsc --noEmit` à part et de mettre `isolatedModules: true`. Vite ignore le `target` du `tsconfig.json`. [V-features]

## 2. TypeScript 7

- **Compilateur natif** : oui. TypeScript 7 est le portage en Go. [TS-7.0]
- **Binaire** : toujours `tsc`, installé par `npm install -D typescript`. `bin/tsc` est un petit lanceur Node qui exécute le programme natif du paquet `@typescript/typescript-win32-x64`, livré en dépendance optionnelle : ne jamais installer avec `--omit=optional`. [TS-7.0] [paquet `bin/tsc`, `lib/tsc.js`, `package.json`]
- **Défauts changés** (repris de la 6.0) : `strict` = `true` ; `types` = `[]` (plus d'inclusion automatique des `@types/*`) ; `module` = `esnext` ; `target` = dernière version stable (`es2026` en 7.1) ; `moduleResolution` = `bundler` sauf si `module` vaut `node16`/`node18`/`nodenext` ; `noUncheckedSideEffectImports` = `true` ; `rootDir` = dossier du `tsconfig.json`. [TS-7.0] [TS-ref] [paquet `schemas/tsconfig.schema.json`]
- **Supprimé** : `baseUrl` (écrire les `paths` relatifs à la racine) ; `moduleResolution` `node`, `node10`, `classic` ; `module` `amd`, `umd`, `system`, `none` ; `target: es5` ; `downlevelIteration` ; `esModuleInterop: false` ; `alwaysStrict: false`. [TS-7.0] [TS-ref]
- **API de programmation** : l'ancienne (`import ts from 'typescript'`) n'existe plus ; la 7.1 en livre une nouvelle, différente (`typescript/sync`, `typescript/async`, `typescript/ast`). Un outil qui dépend de l'ancienne API demande le paquet `@typescript/typescript6` à côté. Aucun des trois paquets retenus n'en dépend. [TS-7.0] [TS-7.1] [paquet `exports`]
- **7.1 par rapport à 7.0** : nouvelle API, `import source` (WebAssembly), `--target es2026` ; types conditionnels distributifs plus stricts ; aucune option de `tsconfig` retirée. [TS-7.1]
- **Réglages pour un projet Vite** : le gabarit officiel écrit `moduleResolution: "bundler"`, `module: "esnext"`, `noEmit`, `allowImportingTsExtensions`, `verbatimModuleSyntax`, `moduleDetection: "force"`, `erasableSyntaxOnly`, `types: ["vite/client"]`, `skipLibCheck`. Il n'écrit pas `strict`, vrai par défaut. Le guide TypeScript pour un bundler donne la même base. [gabarit] [typescriptlang.org/docs/handbook/modules/guides/choosing-compiler-options.html]
- **`erasableSyntaxOnly`** interdit `enum`, `namespace` avec code, propriétés déclarées dans les paramètres d'un constructeur, `import =`. Le code du jeu s'écrit sans. [TS-ref]
- **Compatibilité déclarée** : ni `vite@8.4.5` ni `vitest@5.1.2` ne déclarent `typescript` en dépendance ou en pair : aucune plage n'est annoncée. Indice favorable : les gabarits `create-vite@9.4.2` écrivent `typescript ~7.1.2` avec `vite ^8.4.5`. Pour Vitest 5 avec TypeScript 7, **non vérifié** au-delà de l'absence de dépendance. [npm] [gabarit]

## 3. Vitest 5

- **Exigences** : Vite ≥ 6.4.0, Node ≥ 22.12.0. `vite` est un pair obligatoire (`^6.4.0 || ^7.0.0 || ^8.0.0`). [VT-guide] [npm]
- **Configuration** : Vitest lit `vite.config.*` ; on y ajoute une clé `test`, avec `/// <reference types="vitest/config" />` en première ligne pour les types. Un `vitest.config.ts` séparé est possible et prend alors le dessus. [VT-config]
- **Environnement** : `node` par défaut ; `jsdom` et `happy-dom` demandent un paquet en plus. Changement par fichier avec un commentaire `@vitest-environment`. [VT-environment] [paquet]
- **Fichiers de test** : nom contenant `.test.` ou `.spec.`. Pas de fonctions globales par défaut : écrire `import { test, expect } from 'vitest'`. [VT-guide] [VT-globals]
- **Commandes** : `vitest` surveille les fichiers en local et s'exécute une fois en CI ou hors terminal interactif ; `vitest run` s'exécute toujours une seule fois. [VT-cli]
- **Ruptures de la 5.0 qui touchent un projet neuf** [VT-migration] :
  - `clearMocks` vaut `true` par défaut ;
  - une assertion asynchrone non attendue (`resolves`, `rejects`) fait échouer le test ;
  - `vi.mock`, `vi.unmock`, `vi.hoisted` doivent être au niveau module ;
  - `test.sequential` et `describe.sequential` supprimés (`concurrent: false`) ;
  - les rapports `json`, `junit`, `html` s'écrivent dans un dossier `.vitest` ; la config n'est plus cherchée dans les dossiers parents ;
  - entrées `vitest/coverage`, `vitest/reporters`, `vitest/environments`, `vitest/snapshot`, `vitest/runners`, `vitest/suite` supprimées ; API `bench` réécrite.
- **Déjà vrai depuis la 4.0** [v4 migration] : fichier `vitest.workspace` remplacé par l'option `projects` ; `poolOptions`, `minWorkers`, `environmentMatchGlobs`, `poolMatchGlobs`, `deps.inline`, `coverage.all` supprimés ; options de test en 2ᵉ argument de `test()`, plus en 3ᵉ ; `dist` n'est plus exclu par défaut de la recherche de tests ; une fonction fléchée ne peut plus servir de constructeur simulé.

## 4. Gabarit conseillé

Voir « Recommandation » : il reprend `template-vanilla-ts` (pour `src`) et le `tsconfig.node.json` de `template-react-ts` (pour `vite.config.ts`). Le gabarit officiel écrit `~7.1.2` et `^8.4.5` : ici les versions sont exactes, comme le veut `.npmrc` (`save-exact=true`). [gabarit]

## 5. `@types/node`

- **Nécessaire** dès qu'on vérifie les types de `vite.config.ts` : les types de Vite commencent par `/// <reference types="node" />`, et le gabarit officiel qui a un `vite.config.ts` installe `@types/node` avec `"types": ["node"]`. Comme `types` vaut `[]` par défaut en TypeScript 7, il faut l'écrire. [paquet `dist/node/index.d.ts`] [gabarit `template-react-ts`] [TS-7.0]
- **Pas nécessaire** pour le code du jeu ni pour des tests de logique pure : `tsconfig.json` ne charge que `vite/client`, ce qui évite de mêler les types Node à ceux du navigateur.
- **Version** : `24.19.5`, dernière de la ligne 24 (`npm view @types/node@24 version`). `latest` (26.6.12) décrit Node 26 : les numéros majeur et mineur d'un paquet `@types` suivent ceux de la bibliothèque décrite. Raison à noter dans `DECISIONS.md`. Plages acceptées : Vite `^20.19.0 || >=22.12.0`, Vitest `^22.0.0 || >=24.0.0`. [npm] [README de DefinitelyTyped]

## 6. Hook pre-commit sans dépendance

- `git config core.hooksPath .githooks` : Git cherche alors ses hooks dans ce dossier versionné. Un chemin relatif part du dossier où le hook s'exécute, c'est-à-dire la racine du dépôt. Le réglage est local : à refaire après chaque clonage. [git `git-config`, `githooks`]
- `pre-commit` s'exécute avant la saisie du message ; un code de sortie non nul annule le commit ; `git commit --no-verify` le contourne. [git `githooks`]
- **Essai fait le 2026-12-23** dans un dépôt jetable, Git for Windows 2.49.0 : un fichier `.githooks/pre-commit` sans extension, commençant par `#!/bin/sh`, s'exécute à la racine du dépôt et bloque le commit s'il sort en erreur. Aucun `chmod` n'a été nécessaire sous Windows.
- Hors Windows, la doc dit qu'un hook sans bit exécutable est ignoré : `git update-index --chmod=+x .githooks/pre-commit`. Fins de ligne : `.gitattributes` avec `.githooks/* text eol=lf`. [git `githooks`, `git-update-index`, `gitattributes`]

## Recommandation

Installer : `npm install -D vite@8.4.5 typescript@7.1.2 vitest@5.1.2 @types/node@24.19.5`. Fichier `package.json` :
```json
{
  "name": "canton",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "npm run typecheck && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "typecheck": "tsc && tsc --project tsconfig.node.json"
  },
  "devDependencies": {
    "@types/node": "24.19.5",
    "typescript": "7.1.2",
    "vite": "8.4.5",
    "vitest": "5.1.2"
  }
}
```

`tsconfig.json` (code du jeu et tests, dans `src`)
```json
{
  "compilerOptions": {
    "target": "es2023",
    "module": "esnext",
    "lib": ["ES2023", "DOM"],
    "types": ["vite/client"],
    "allowArbitraryExtensions": true,
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "isolatedModules": true,
    "moduleDetection": "force",
    "noEmit": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "erasableSyntaxOnly": true,
    "noFallthroughCasesInSwitch": true
  },
  "include": ["src"]
}
```
Seul écart avec le gabarit : `isolatedModules`, demandé par la doc de Vite.

`tsconfig.node.json` (quatrième fichier, pour que `vite.config.ts` soit vérifié)
```json
{
  "compilerOptions": {
    "target": "es2023",
    "lib": ["ES2023"],
    "types": ["node"],
    "skipLibCheck": true,
    "module": "nodenext",
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "moduleDetection": "force",
    "noEmit": true,
    "erasableSyntaxOnly": true
  },
  "include": ["vite.config.ts"]
}
```

`vite.config.ts`
```ts
/// <reference types="vitest/config" />
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  test: { environment: 'node' },
})
```

## À ne pas utiliser (obsolète)

- Vite : `build.rollupOptions`, `worker.rollupOptions`, `esbuild`, `optimizeDeps.esbuildOptions`, `transformWithEsbuild`, `build.commonjsOptions`, `manualChunks` en objet, `build.target: 'modules'`, `splitVendorChunkPlugin`.
- TypeScript : `baseUrl`, `moduleResolution: "node"` / `"node10"` / `"classic"`, `target: "es5"`, `downlevelIteration`, `esModuleInterop: false`, `module: "amd"` / `"umd"` / `"system"`, `enum` et `namespace` (interdits par `erasableSyntaxOnly`), `import ts from 'typescript'`.
- Vitest : `vitest.workspace.*`, `poolOptions`, `environmentMatchGlobs`, `deps.inline`, `coverage.all`, `test.sequential`, options en 3ᵉ argument de `test()`.

## Non vérifié

- Rien n'a été installé ni exécuté : `npm run typecheck`, `build` et `test` restent à faire tourner une première fois, en particulier `tsc --project tsconfig.node.json` avec la ligne `/// <reference types="vitest/config" />`.
- Aucune compatibilité avec TypeScript 7 n'est déclarée par Vite 8 ni par Vitest 5 (pas de pair `typescript`).
- Le guide TypeScript « I'm using a bundler » déconseille `"type": "module"` et ne mentionne pas TypeScript 7 ; le gabarit de Vite l'écrit. Le gabarit a été suivi.
- vite.dev affichait « v8.4.2 » pour un paquet en 8.4.5. git-scm.com documente Git 2.98.0 ; la machine a la 2.49.0, dont la doc locale a servi de référence. Le hook n'a été essayé que sous Windows.
- Les pages web ont été lues par un outil qui résume : les noms d'options ont été recoupés avec les fichiers des paquets quand c'était possible, pas les phrases mot à mot.

Revue note de recherche : PASS le 2026-12-23. Le gabarit a été installé et exécuté par le sceptique dans un dossier jetable : `typecheck`, `test` et `build` passent. Mineurs laissés ouverts :

- le `tsconfig.node.json` proposé retire quatre options de celui de `template-react-ts` (`tsBuildInfoFile`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`), et ce gabarit installe `@types/node ^26.6.12` ;
- `import ts from 'typescript'` se résout encore, mais n'expose plus que le numéro de version ;
- Vitest s'exécute aussi une seule fois quand un agent le lance.
