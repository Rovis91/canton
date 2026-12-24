# Vite : mise à jour de 8.4.5 à 8.4.6

Date : 2026-12-24. Machine : Windows 11, Node 24.19. Cette note complète `outillage.md` § 1, qui reste valable : même ligne 8.4, mêmes options, mêmes commandes.

## Version (`npm view`, 2026-12-24)

- `npm view vite version` : 8.4.6, publiée le 2026-12-24 à 05:15 UTC (`npm view vite time`).
- `time.modified` (2026-12-24, 11:09 UTC) est l'heure de la pré-version 8.5.0-beta.0, sortie le même jour : écartée, ce n'est pas une version stable.
- Node exigé : `^20.19.0 || >=22.12.0`, inchangé. Vitest 5.1.2 accepte Vite `^8.0.0` (`outillage.md` § 3).
- Seule dépendance qui change : `rolldown`, de `~1.5.1` à `~1.6.0` (1.6.0 publiée le 2026-12-23).

## Notes de version

Sources : https://github.com/vitejs/vite/releases/tag/v8.4.6 et https://github.com/rolldown/rolldown/releases/tag/v1.6.0, lues en entier par `gh release view`. Le guide de migration de vite.dev porte sur le passage de la 7 à la 8 (`outillage.md` § 1) : une version de correction n'en a pas.

Vite 8.4.6 est une version de correction : neuf corrections, un remaniement interne, deux tests. Aucune rupture annoncée, aucune option retirée ni renommée.

| Correction | Touche le jeu ? |
|---|---|
| Assets : le cache des adresses construites tient compte du choix « intégré ou non » (#24384) ; un asset d'entrée n'est intégré que d'après le module chargé (#24278) | Peut-être : le jeu importe `arcade.glb?url` et `tir.wav`. Vérifié plus bas : les deux fichiers sortent dans `dist/assets` et se chargent |
| `preview.allowedHosts: true` gardé à la fusion des configurations (#24589) | Non : option absente de `vite.config.ts` |
| CSS : chemin rapide de la réécriture des `url()` sous Windows (#24510) | Non : `style.css` n'a aucun `url()` |
| Dépendances liées à Rolldown mises à jour (#24590) | Oui, voir Rolldown ci-dessous |
| Développement : pas de `require()` injecté dans un fichier sans import ni export (#24555) ; décorateurs standard abaissés par défaut (#24557) ; mise à jour à chaud non perdue quand une page se connecte après elle (#24560) ; identifiants de client retirés (#24579) | Non : serveur de développement seulement, et le code n'a pas de décorateur |
| WebAssembly : noms d'export réservés (#24549) | Non : le jeu n'importe aucun fichier `.wasm` ; Rapier et recast-navigation embarquent le leur dans leur JavaScript (`rapier.md`, `navigation.md`) |

Rolldown 1.6.0 est une version mineure : moins de mémoire à la construction, décorateurs standard compilés, paquet pour Cloudflare Workers, nouveau crochet `renderBundle`. Une rupture annoncée : dans une sortie CJS, IIFE ou UMD, un `export * from '<externe>'` d'un fichier d'entrée devient un export (#12256). Le jeu sort en modules ES et n'a aucun `export *` : non concerné.

## Vérifié après l'installation (2026-12-24)

- `package.json` : `"vite": "8.4.6"`, version exacte ; `npm ls vite rolldown` : `vite@8.4.6`, `rolldown@1.6.0`.
- `npm run typecheck`, `npm test` (106 tests) et `npm run build` passent.
- Jeu construit servi par `vite preview` : `arcade.glb` et `tir.wav` sont dans `dist/assets` et se chargent ; aucune erreur ni avertissement dans la console (ticket #11).

## Non vérifié

- Le serveur de développement (`npm run dev`) n'a pas été relancé avec la 8.4.6 : quatre des neuf corrections le concernent.
- Les notes de Rolldown 1.6.0 ont été lues pour leurs ruptures, pas correction par correction.
