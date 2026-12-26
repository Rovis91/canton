# Agent sceptique : recettes

Les règles du verdict sont dans `docs/WORKFLOW.md`, « Agent sceptique ». Ce fichier donne les moyens.

## Clone de travail

Le dépôt principal reste intact : aucun fichier modifié, aucun commit, rien posté sur GitHub, aucune configuration git changée, rien installé.

Pour relire du code :

- Travaille dans un `git clone` local du dépôt, dans le dossier temporaire que donne la consigne, sur le commit à relire (`git checkout <commit>`). `git worktree` écrit dans le `.git` du dépôt principal : passe par un clone.
- `node_modules` du clone est une jonction vers celui du dépôt principal, créée dans l'outil Bash avec des chemins complets : `cmd //c "mklink /J <clone>\node_modules <dépôt principal>\node_modules"`. Dans PowerShell, cette commande et celle du retrait s'écrivent `cmd /c`.
- À la fin, retire la jonction (`cmd //c "rmdir <clone>\node_modules"`), vérifie que `<clone>\node_modules` n'existe plus, puis supprime le clone. Dans cet ordre : supprimer le clone avec sa jonction peut effacer, selon l'outil, les vrais `node_modules`.
- Pour une mutation, lance le seul fichier de test concerné.

## Navigateur d'essai

Outils `mcp__Claude_Browser__*`, sur le jeu construit de ton clone servi par `npx vite preview --port <port libre>` (4173, 4183 et 5173 sont à l'auteur). Arrête ton serveur à la fin.

Ce volet refuse le verrou du pointeur et, quand il est caché, ne dessine aucune image (aucun `requestAnimationFrame`). Recette vérifiée à E1 (`f00e1d5`), étape 2 corrigée à E2 (`432acfc`) :

1. Navigue vers une ressource non-HTML de la même origine (le `.wav` de `dist/assets/`).
2. Dans la console, avant de charger la page, rends-la « visible » et donne-lui une horloge d'images tenue par un `Worker` (un simple `setTimeout` à la place de `requestAnimationFrame` n'a plus fait avancer le jeu à E2, cause non établie) :

   ```js
   for (const [nom, valeur] of [['hidden', false], ['visibilityState', 'visible']]) Object.defineProperty(document, nom, { get: () => valeur, configurable: true })
   let file = [], numero = 0
   window.requestAnimationFrame = (rappel) => (file.push(rappel), ++numero)
   window.cancelAnimationFrame = () => {}
   const horloge = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 16)'])))
   horloge.onmessage = () => { const rappels = file; file = []; for (const rappel of rappels) rappel(performance.now()) }
   ```
3. `history.replaceState(null, '', '/')`, ou `'/?robot=20'` pour le robot sur circuit.
4. Récupère `/` par `fetch`, pose son DOM (`DOMParser`, `document.importNode`, remplacement de `document.documentElement`) et recrée les balises `<script>` pour qu'elles s'exécutent.
5. Attends que `window.canton` existe et que le bouton `#jouer` soit actif : jusqu'à 30 s ; au-delà, c'est un constat, la page ne démarre pas.
6. Bouchonne le verrou du pointeur : `document.pointerLockElement` (getter), `canvas#scene.requestPointerLock` (pose le verrou et émet `pointerlockchange` sur `document`), `document.exitPointerLock`.
7. Fabrique les événements : `KeyboardEvent` sur `window` avec `code` (codes de `src/jeu/touches.ts`), `MouseEvent` `mousedown` et `mouseup` sur `document` (bouton 0 : tir), `mousemove` avec `movementX`.

Un Chrome piloté hors du volet se lance sans fenêtre, reçoit le bouchon de l'étape 6 avant le chargement de la page (`Page.addScriptToEvaluateOnNewDocument`) et se ferme dès l'essai fini : sous Windows, le vrai verrou enferme la souris du porteur dans le coin de son écran.

`window.canton` est l'objet `diagnostic` de `src/jeu/main.ts`.

Pour l'échantillon de E3, même recette avec trois changements, vérifiés le 2026-12-25 : le serveur est `npx vite preview --config vite.echantillon.config.ts --port <port libre>` après `npm run echantillon` ; la ressource non-HTML de l'étape 1 est `/version.txt` et la page des étapes 3 et 4 est `/echantillon.html` ; l'objet attendu à l'étape 5 est `window.echantillon` (`diagnostic` de `src/echantillon/main.ts`).

Hors de portée ici, donc questions au porteur : rythme réel des images, son entendu, capture réelle de la souris.

## Rapport

`VERDICT <artefact> : PASS|FAIL`, puis dans l'ordre : constats bloquants, constats mineurs, « vérifié sans défaut » avec les chiffres, « non vérifié », ménage fait.

Chaque constat porte sa preuve (`docs/WORKFLOW.md`, « Verdict ») et la plus petite correction, essayée si possible.

Budget dépassé : rends ce que tu as, le reste en « non vérifié ».
