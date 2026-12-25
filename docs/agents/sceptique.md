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

Outils `mcp__Claude_Browser__*`, sur le jeu construit de ton clone servi par `npx vite preview --port <port libre>` (4173 et 5173 sont à l'auteur). Arrête ton serveur à la fin.

Ce volet refuse le verrou du pointeur et, quand il est caché, ne dessine aucune image (aucun `requestAnimationFrame`, minuteries normales). Recette vérifiée à E1 (`f00e1d5`), étape 2 corrigée à E2 (`432acfc`) :

1. Navigue vers une ressource non-HTML de la même origine (le `.wav` de `dist/assets/`).
2. Dans la console, avant de charger la page : force `document.hidden` à `false` et `document.visibilityState` à `'visible'` (`Object.defineProperty` sur `document`, avec un getter), puis remplace `window.requestAnimationFrame` par une file de rappels vidée par l'horloge d'un `Worker` : le `Worker`, créé depuis un `Blob`, fait `setInterval(() => postMessage(0), 16)` ; à chaque message, la page appelle les rappels en attente avec `performance.now()`. Un simple `setTimeout` à la place de `requestAnimationFrame` ne fait plus avancer le jeu dans le volet caché (relevé à E2, `432acfc`).
3. `history.replaceState(null, '', '/')`, ou `'/?robot=20'` pour le robot sur circuit.
4. Récupère `/` par `fetch`, pose son DOM (`DOMParser`, `document.importNode`, remplacement de `document.documentElement`) et recrée les balises `<script>` pour qu'elles s'exécutent.
5. Attends que `window.canton` existe et que le bouton `#jouer` soit actif.
6. Bouchonne le verrou du pointeur : `document.pointerLockElement` (getter), `canvas#scene.requestPointerLock` (pose le verrou et émet `pointerlockchange` sur `document`), `document.exitPointerLock`.
7. Fabrique les événements : `KeyboardEvent` sur `window` avec `code` (codes de `src/jeu/touches.ts`), `MouseEvent` `mousedown` et `mouseup` sur `document` (bouton 0 : tir), `mousemove` avec `movementX`.

`window.canton` est l'objet `diagnostic` de `src/jeu/main.ts`.

Hors de portée ici, donc questions au porteur : rythme réel des images, son entendu, capture réelle de la souris.

## Rapport

`VERDICT <artefact> : PASS|FAIL`, puis dans l'ordre : constats bloquants, constats mineurs, « vérifié sans défaut » avec les chiffres, « non vérifié », ménage fait.

Chaque constat porte sa preuve (`docs/WORKFLOW.md`, « Verdict ») et la plus petite correction, essayée si possible.

Budget dépassé : rends ce que tu as, le reste en « non vérifié ».
