# Hébergement de la version de test, licences à joindre, export du journal

Date : 2026-12-24. Machine : Windows 11, Node 24.19.0, npm 11.17.0, gh 2.97.0. Paquets installés : `vite` 8.4.5 (la 8.4.6 est sortie ce jour à 05 h 15 UTC, `npm view vite time --json` ; elle contient des corrections, un remaniement et des tests, rien sur `build.license` ni `base`), `rolldown` 1.5.1, `three` 0.188.0, `@dimforge/rapier3d-compat` 0.21.0, `recast-navigation` 0.44.0.

Rien n'a été modifié : ni le dépôt (hors cette note), ni GitHub, ni la configuration git. Les essais ont été faits dans un dossier temporaire.

## Sources, citées par leur sigle

Toutes lues le 2026-12-24.

- **[GH-limites]** docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits ; **[GH-quoi]** …/what-is-github-pages ; **[GH-créer]** …/creating-a-github-pages-site ; **[GH-source]** …/configuring-a-publishing-source-for-your-github-pages-site ; **[GH-flux]** …/using-custom-workflows-with-github-pages ; **[GH-https]** …/securing-your-github-pages-site-with-https.
- **[GH-REST-pages]** docs.github.com/en/rest/pages/pages ; **[GH-REST-flux]** docs.github.com/en/rest/actions/workflows ; **[GH-manuel]** docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow ; **[GH-événements]** docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows ; **[GH-facturation]** docs.github.com/en/billing/concepts/product-billing/github-actions ; **[GH-portées]** docs.github.com/en/apps/oauth-apps/building-oauth-apps/scopes-for-oauth-apps.
- **[action …]** fichiers `action.yml` et `README.md` des dépôts `actions/checkout`, `actions/setup-node`, `actions/upload-pages-artifact`, `actions/deploy-pages`, `actions/configure-pages`, lus à leur étiquette majeure par `gh api` ; **[GH-gabarit]** `actions/starter-workflows`, `pages/static.yml`.
- **[V-déploiement]** vite.dev/guide/static-deploy (page affichant « v8.4.6 ») et son fichier `docs/guide/static-deploy-github-pages.yaml` du dépôt `vitejs/vite` ; **[V-build]** vite.dev/guide/build ; **[V-assets]** vite.dev/guide/assets ; **[V-licence]** `docs/config/build-options.md` (« build.license ») et `docs/guide/features.md` (« License ») du dépôt `vitejs/vite`, branche `main`.
- **[RD-comments]** rolldown.rs/reference/OutputOptions.comments.
- **[paquet]** fichiers lus dans `node_modules` ; **[amont]** fichiers lus par `gh api` dans trois dépôts : celui de `recast-navigation` (champ `repository` de son `package.json`, branche `main`, dont la dernière étiquette est la 0.44.0), le dépôt dérivé de Recast que clone son `build.sh`, et le dépôt d'origine `recastnavigation/recastnavigation`.
- **[CF-pages]** developers.cloudflare.com/pages/ ; **[CF-limites-pages]** …/pages/platform/limits/ ; **[CF-git]** …/pages/get-started/git-integration/ ; **[CF-aperçus]** …/pages/configuration/preview-deployments/ ; **[CF-assets]** …/workers/static-assets/ ; **[CF-démarrer]** …/workers/static-assets/get-started/ ; **[CF-facturation]** …/workers/static-assets/billing-and-limitations/ ; **[CF-limites]** …/workers/platform/limits/ ; **[CF-entêtes]** …/workers/static-assets/headers/ ; **[CF-builds]** …/workers/ci-cd/builds/.
- **[NL-prix]** netlify.com/pricing/ ; **[NL-crédits]** docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/ ; **[NL-faq]** …/billing-faq-for-credit-based-plans/ ; **[NL-déployer]** docs.netlify.com/deploy/create-deploys/ ; **[NL-entêtes]** docs.netlify.com/manage/routing/headers/.
- **[itch]** itch.io/docs/creators/html5 : **page refusée au lecteur automatique (403)** ; les chiffres cités viennent du résumé qu'en donne le moteur de recherche. Voir « Non vérifié ».
- **[MDN-verrou]** developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API ; **[MDN-verrou-req]** …/Web/API/Element/requestPointerLock ; **[MDN-sûr]** …/Web/Security/Defenses/Secure_Contexts/features_restricted_to_secure_contexts ; **[MDN-activation]** …/Web/Security/Defenses/User_activation ; **[MDN-audio]** …/Web/API/Web_Audio_API/Best_practices ; **[MDN-lecture-auto]** …/Web/Media/Guides/Autoplay ; **[MDN-LS]** …/Web/API/Window/localStorage ; **[MDN-setItem]** …/Web/API/Storage/setItem ; **[MDN-quotas]** …/Web/API/Storage_API/Storage_quotas_and_eviction_criteria ; **[MDN-a]** …/Web/HTML/Reference/Elements/a ; **[MDN-créer]** …/Web/API/URL/createObjectURL_static ; **[MDN-révoquer]** …/Web/API/URL/revokeObjectURL_static ; **[MDN-Blob]** …/Web/API/Blob/Blob ; **[MDN-robots]** …/Web/HTML/Reference/Elements/meta/name/robots.
- **[RFC 9309]** rfc-editor.org/rfc/rfc9309.html, § 2.3 ; **[CC0]** creativecommons.org/publicdomain/zero/1.0/.
- **[dépôt]** `gh api` en lecture sur `Rovis91/canton` ; **[essai]** construction et service du jeu dans un dossier temporaire ; **[observé]** en-têtes relevés par `curl -I` sur des sites GitHub Pages de tiers (`google.github.io/styleguide`, `threejs.org`, `pages.github.com`).

## 0. État du dépôt distant [dépôt]

| Lu | Résultat |
|---|---|
| `gh api repos/Rovis91/canton` | public, branche par défaut `main`, `has_pages: false`, `permissions.admin: true` pour le compte connecté |
| `gh api repos/Rovis91/canton/pages` | 404 : Pages n'est pas activé |
| `…/actions/permissions` | `enabled: true`, `allowed_actions: "all"`, `sha_pinning_required: false` |
| `…/actions/permissions/workflow` | `default_workflow_permissions: "read"` |
| `…/actions/workflows`, `…/environments`, `…/deployments` | 0 flux, 0 environnement, 0 déploiement |
| `…/branches/main/protection` | 404 « Branch not protected » |
| `gh auth status` | portées du jeton de `gh` : `gist`, `read:org`, `repo` — **pas `workflow`** |
| `git config credential.helper` | `manager` : les envois `git push` passent par un autre jeton que celui de `gh` |

`https://rovis91.github.io/` répond 404 : le compte n'a pas de site personnel, donc pas de `robots.txt` à la racine du domaine. [observé]

Jeu construit ce jour (`dist`) : 6 fichiers, 5,8 Mo ; `index-*.js` 5 034 313 octets (1 849 ko en gzip d'après Vite), `recast-navigation.wasm-compat-*.js` 728 042 octets (220 ko en gzip), `.wav` 48 044, `.glb` 5 116. [essai]

## 1. Comparaison

### Ce dont le jeu a besoin

- **HTTPS** :
  - Verrou du pointeur : pas de bandeau « Secure context » sur [MDN-verrou] ni [MDN-verrou-req], et absent de la liste [MDN-sûr]. Il exige en revanche un geste du joueur (« Transient activation is required »). [MDN-verrou-req]
  - Son : Web Audio absent de la liste [MDN-sûr] ; il faut créer ou reprendre le contexte audio dans un geste. [MDN-audio] [MDN-activation]
  - `localStorage` : absent de la liste [MDN-sûr], pas de bandeau [MDN-LS]. Les données sont propres au protocole : celles de `http://` ne sont pas celles de `https://`. [MDN-LS]
  - **Presse-papiers** : « Async Clipboard API » est dans la liste [MDN-sûr]. Le bouton « Copier le résultat » (`navigator.clipboard.writeText`, `src/jeu/main.ts` ligne 235) ne marche donc qu'en HTTPS ou sur `localhost` ; ce bouton est retiré à E2 (cahier v0.6, § 5).
  - Conclusion : HTTPS n'est exigé ni par le verrou, ni par le son, ni par `localStorage`, et le bouton de copie, seul à l'exiger, sort du jeu : après son retrait, rien dans le jeu n'exige HTTPS. Les quatre hébergeurs comparés servent en HTTPS (documenté pour GitHub Pages [GH-https] ; pour les trois autres, voir « Non vérifié »).
- **En-têtes particuliers** : aucun. Le jeu n'utilise pas `SharedArrayBuffer` (aucune occurrence dans `src`), donc pas d'isolation d'origine à régler.
- **Poids** : 5,8 Mo, plus gros fichier 5,03 Mo.

### Tableau

| | GitHub Pages (par GitHub Actions) | Cloudflare (Workers avec fichiers statiques) | Netlify | itch.io (jeu HTML) |
|---|---|---|---|---|
| **Gratuit** | Oui pour un dépôt public avec GitHub Free [GH-créer] ; les exécuteurs standard de GitHub Actions sont gratuits dans les dépôts publics [GH-facturation] | Oui : « Requests to static assets are free and unlimited » [CF-facturation] | Offre Free à 0 $, 300 crédits par mois, limite dure [NL-prix] [NL-crédits] | non lu |
| **Limites** | Site ≤ 1 Go ; bande passante 100 Go par mois (limite souple) ; déploiement ≤ 10 min ; pas de limite par fichier sur la page ; réponse 429 possible [GH-limites] | 20 000 fichiers, 25 Mio par fichier [CF-limites] | Chaque mise en production coûte 15 crédits, la bande passante 20 crédits par Go, 2 crédits par 10 000 requêtes ; crédits épuisés : tous les sites du compte affichent « Site not available » jusqu'au cycle suivant [NL-crédits] [NL-faq]. Soit 20 mises en production par mois au plus (calcul de l'auteur) | Archive ZIP avec `index.html`, 1 000 fichiers au plus, 500 Mo décompressés, 200 Mo par fichier [itch, non lu directement] |
| **Compte à créer** | Non : le compte GitHub du porteur suffit | Oui, un compte Cloudflare | Oui (un dépôt de dossier sans compte existe, « no account required », durée de vie du site non précisée) [NL-déployer] | Oui (non lu) |
| **Ce que seul le propriétaire peut faire** | Un réglage : Settings → Pages → « Source » → « GitHub Actions » [GH-source] [V-déploiement] | Créer le compte, puis « Workers & Pages » → « Create application » → « GitHub » → s'authentifier chez GitHub → choisir le dépôt → « Save and Deploy » [CF-builds] | Créer le compte, relier le dépôt (OAuth ou application GitHub de Netlify) [NL-déployer] | Créer le compte, créer la page du jeu, téléverser le ZIP à chaque version (non lu) |
| **Ce que l'agent prépare dans le dépôt** | Le fichier de flux `.github/workflows/*.yml` ; rien d'autre | `wrangler.jsonc` (`name`, `compatibility_date`, `assets.directory`) [CF-assets] ; `_headers` dans le dossier servi [CF-entêtes] | `netlify.toml` ou `_headers` dans le dossier publié [NL-entêtes] | Rien dans le dépôt ; le ZIP de `dist` |
| **Adresse** | `https://<compte>.github.io/<dépôt>` [GH-quoi], ici `https://rovis91.github.io/canton/` | Sous-domaine `*.workers.dev` [CF-démarrer] | forme de l'adresse de production non lue | Page itch.io, le jeu dans un cadre (non lu) |
| **HTTPS** | Automatique sur `github.io` pour un site créé après le 15 juin 2016 [GH-https] ; `http://` renvoie en 301 vers `https://` [observé] | non lu | « Custom domains with SSL » cité dans l'offre [NL-prix] ; rien de lu sur l'adresse par défaut | non lu |
| **En-têtes réglables** | Aucune des pages lues ne le propose | Oui, fichier `_headers` [CF-entêtes] | Oui, `_headers` ou `netlify.toml` [NL-entêtes] | non lu |
| **Mise à jour** | Au choix dans le flux : à chaque envoi sur `main` (`push`) ou à la demande (`workflow_dispatch`) [GH-gabarit] [GH-manuel]. Jusqu'à 10 min pour paraître [GH-créer] | À chaque envoi sur le dépôt relié [CF-builds], ou `npx wrangler deploy` [V-déploiement] | À chaque envoi sur le dépôt relié [NL-déployer] | À la main, ZIP par ZIP |
| **Ne pas indexer** | Pas de réglage lu. `<meta name="robots" content="noindex">` dans `index.html` [MDN-robots]. Un `robots.txt` ne sert à rien ici : il doit être à la racine du domaine [RFC 9309], qui n'est pas celle du dépôt | `X-Robots-Tag: noindex` par `_headers`, exemple donné pour `workers.dev` [CF-entêtes] ; rien d'automatique d'après la page | En-tête par `_headers` ; rien de lu sur un `noindex` automatique [NL-entêtes] | non lu |
| **Écran ou bannière de l'hébergeur** | Aucune page lue n'en mentionne | Aucune page lue n'en mentionne | Aucune page lue n'en mentionne | Le jeu s'affiche dans une page itch.io (non lu) |

Compléments :

- **Cloudflare recommande aujourd'hui Workers, pas Pages**, pour un nouveau site : « For new static sites and full-stack applications, start with Cloudflare Workers ». Pages reste proposé (500 constructions par mois, 20 000 fichiers, 25 Mio par fichier en gratuit). [CF-pages] [CF-limites-pages]
- **Cloudflare Pages** : les déploiements d'aperçu portent `X-Robots-Tag: noindex` ; la page ne dit rien de tel pour l'adresse de production `*.pages.dev`. [CF-aperçus]
- **GitHub Pages** : un site Pages est public même si le dépôt est privé [GH-créer] ; GitHub enregistre l'adresse IP des visiteurs [GH-quoi] ; usage interdit comme hébergement gratuit d'une activité commerciale [GH-limites]. Un jeu gratuit n'est pas concerné.
- **GitHub Pages, relevé sur des sites de tiers** [observé] : `Cache-Control: max-age=600` ; `.js` et `.glb` servis en gzip ; `.txt` servi en `text/plain; charset=utf-8`, `.md` en `text/markdown`, un fichier sans extension en `application/octet-stream` ; l'adresse sans barre finale (`…/styleguide`) renvoie en 301 vers la même avec barre.
- **itch.io** : le jeu tourne dans un `<iframe>`. Un cadre « sandboxed » bloque le verrou du pointeur sans `allow-pointer-lock` [MDN-verrou] ; ce que fait itch.io n'a pas pu être lu.

## 2. Recommandation d'hébergeur

**GitHub Pages, déployé par GitHub Actions.**

- Aucun compte à créer, et un seul réglage que le porteur doit faire lui-même ; tout le reste est un fichier dans le dépôt.
- Limites sans rapport avec un site de 5,8 Mo (1 Go, 100 Go par mois). [GH-limites]
- HTTPS d'office [GH-https].
- La marche est celle de la documentation de Vite 8, flux d'exemple compris. [V-déploiement]

**Alternative écartée : Cloudflare Workers avec fichiers statiques.** Seul avantage utile ici : les en-têtes réglables (`noindex` par en-tête). Coût : un compte à créer, une autorisation d'accès au dépôt à donner à Cloudflare, six écrans au lieu d'un. À reconsidérer pour l'hébergement définitif (avant E7), pas pour un lien de test.

Écartés aussi : Netlify (15 crédits par mise en production, tous les sites coupés quand les 300 crédits sont épuisés, compte à créer) ; itch.io (compte, ZIP à téléverser à la main, jeu dans un cadre, documentation illisible ce jour).

## 3. Marche pour GitHub Pages

### a) Ce que l'agent ajoute au dépôt

**Versions des actions, vérifiées ce jour** (`gh api repos/actions/<nom>/releases/latest`, puis commit de l'étiquette majeure) :

| Action | Dernière version | Publiée le | Étiquette majeure | Commit de l'étiquette |
|---|---|---|---|---|
| `actions/checkout` | v7.0.1 | 2026-07-20 | `v7` | `3d3c42e5aac5ba805825da76410c181273ba90b1` |
| `actions/setup-node` | v7.2.0 | 2026-12-02 | `v7` | `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` |
| `actions/upload-pages-artifact` | v5.0.1 | 2026-12-17 | `v5` | `184611a949513b20f61dfa428290541c8711cfdf` |
| `actions/deploy-pages` | v5.0.1 | 2026-09-01 | `v5` | `368f82528645a54fb793d4d04e342629a3f51346` |

Ce sont les versions et les commits qu'épingle l'exemple de Vite. [V-déploiement] `checkout`, `setup-node` et `deploy-pages` tournent sur `node24`. [action]

**Fichier `.github/workflows/en-ligne.yml`** (contenu complet) :

```yaml
# Met le jeu construit en ligne sur GitHub Pages. Marche et sources : docs/recherche/hebergement.md
name: Version de test en ligne

on:
  workflow_dispatch:

permissions: {}

concurrency:
  group: pages
  cancel-in-progress: false

jobs:
  construire:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@v7
        with:
          persist-credentials: false
      - uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      # Les tests gardent aussi la liste des licences jointes (§ 4).
      - run: npm test
      - run: npm run build
      # Pas de mise en ligne sans les mentions de licence (§ 4).
      - run: test -s dist/licences.txt && test -s dist/licences-autres.txt
      # Le commit servi, pour vérifier la version en ligne (§ 3 c).
      - run: echo "$GITHUB_SHA" > dist/version.txt
      - uses: actions/upload-pages-artifact@v5
        with:
          path: dist

  publier:
    needs: construire
    runs-on: ubuntu-latest
    permissions:
      pages: write
      id-token: write
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v5
```

Choix, et d'où ils viennent :

- **Permissions minimales** : `deploy-pages` demande au minimum `pages: write` et `id-token: write`, dans l'environnement `github-pages` [action deploy-pages, README] [GH-flux]. Elles ne sont données qu'à la tâche `publier` ; la tâche qui exécute `npm ci` et le code des paquets n'a que `contents: read`. Deux tâches séparées : c'est ce que recommande le README de `deploy-pages` (« We recommend this action to be used in a dedicated job »). L'exemple de Vite et le gabarit de GitHub donnent, eux, les trois permissions à une tâche unique. [V-déploiement] [GH-gabarit]
- **`persist-credentials: false`** : entrée de `checkout`, vraie par défaut ; à faux, le jeton n'est pas laissé dans la configuration git pendant `npm ci`. [action checkout]
- **Pas d'`actions/configure-pages`** (présente dans les deux exemples officiels, v6.0.0 ce jour) : d'après son `action.yml`, elle sert à lire des métadonnées (`base_path`…) et à activer Pages avec un jeton autre que `GITHUB_TOKEN`. Le jeu se construit avec `base: './'` et n'a pas besoin de ce chemin. Écart assumé, **non vérifié par une exécution**.
- **`node-version: 24`** : la version de la machine du projet ; `cache: npm` s'appuie sur `package-lock.json`. [action setup-node, README]
- **`npm ci` sous Linux** : `package-lock.json` contient bien `@typescript/typescript-linux-x64`, `@rolldown/binding-linux-x64-gnu` et `lightningcss-linux-x64-gnu`. [paquet]
- **`upload-pages-artifact` écarte les fichiers et dossiers cachés** (`include-hidden-files: false` par défaut). Le fichier de licences de Vite s'écrit par défaut dans `.vite/` : il ne partirait pas en ligne. D'où le nom `licences.txt` au § 4. [action upload-pages-artifact]
- **`npm test` est dans le flux**, avant la construction : c'est lui qui refuse de publier si le texte d'une licence de l'inventaire manque dans `licences-autres.txt` (§ 4) ; `npm run build` refait la vérification de types.
- **`GITHUB_SHA`** vaut, pour `workflow_dispatch`, « Last commit on the GITHUB_REF branch or tag ». [GH-événements]
- **Déclenchement à la demande** (`workflow_dispatch`) plutôt qu'à chaque envoi : `main` reçoit les commits de tickets avant leur relecture, et `DECISIONS.md` (2026-12-24) veut que rien d'intermédiaire ne parte chez le porteur ; le joueur extérieur ne doit pas tomber sur un commit en cours. L'agent lance la mise en ligne à la livraison : `gh workflow run en-ligne.yml --ref main`. La portée `repo` du jeton de `gh` suffit [GH-REST-flux] ; le fichier doit être sur la branche par défaut [GH-manuel] [GH-événements]. Pour une mise en ligne à chaque envoi, ajouter sous `on:` les deux lignes `push:` et `branches: [main]`, comme dans l'exemple de Vite. À trancher dans la spec.
- L'environnement `github-pages` se crée tout seul s'il n'existe pas ; GitHub recommande une règle pour que seule la branche par défaut y déploie [GH-source], et le README de `deploy-pages` dit la poser par défaut quand la source est GitHub Actions. Un lancement depuis `main` la respecte.

**Autres ajouts au dépôt** (détail aux § 3 d et § 4) : une ligne dans `vite.config.ts` ; `public/licences-autres.txt` ; dans `index.html`, `<meta name="robots" content="noindex">` (à retirer à E7) et deux liens vers les fichiers de licences.

### b) Ce que le porteur fait lui-même

Voir la liste numérotée de la section « Ce que seul le porteur peut faire », en fin de note. L'ordre compte : le réglage d'abord, le premier lancement du flux ensuite.

### c) Vérifier que la version en ligne est celle du dernier commit

Par l'agent, après le lancement :

1. `gh run list --workflow en-ligne.yml --limit 1 --json headSha,conclusion,url` : `conclusion` vaut `success` et `headSha` est le résultat de `git rev-parse origin/main`. (Options vérifiées sur `gh` 2.97.0.)
2. `curl -s https://rovis91.github.io/canton/version.txt` rend le même identifiant de commit.
3. `gh api repos/Rovis91/canton/pages --jq '{html_url,build_type,https_enforced}'` : `build_type` vaut `workflow` et `html_url` donne l'adresse exacte à transmettre. [GH-REST-pages]

Délai : la doc annonce jusqu'à 10 minutes avant parution [GH-créer], et GitHub Pages sert avec `Cache-Control: max-age=600` [observé] : un navigateur qui a déjà ouvert le jeu peut garder l'ancienne page dix minutes. Les fichiers du jeu, eux, changent de nom à chaque construction (`index-<empreinte>.js`).

Pour le porteur, sans commande : la page `https://github.com/Rovis91/canton/actions` montre la dernière exécution et son commit. Proposition pour la spec : écrire l'identifiant du commit dans le journal exporté, pour savoir quelle version un joueur a jouée (moyen à choisir, **non vérifié**).

### d) `vite.config.ts`

**`base: './'` convient tel quel** à `https://rovis91.github.io/canton/`.

- Vite documente la base relative pour un chemin d'hébergement inconnu d'avance : toutes les adresses produites deviennent relatives à chaque fichier ; il faut le support d'`import.meta`. [V-build]
- Le guide « GitHub Pages » de Vite demande, lui, `base: '/<REPO>/'` [V-déploiement]. Inutile ici, et cela casserait le lanceur local, qui sert le jeu à la racine (`Lancer Canton.cmd`).
- **Essai** : le jeu construit, copié dans un dossier `canton/` et servi sous `http://localhost:4188/canton/`. L'adresse sans barre finale est renvoyée en 301 vers celle avec barre, comme le fait GitHub Pages [observé]. Résultat : `index.html`, le `.js`, le `.css`, le `.glb` et le second `.js` répondent 200 sous `/canton/assets/`, aucune erreur dans la console, bouton « Cliquer pour jouer » actif. Le `.wav` n'a pas été demandé pendant l'essai (aucun clic) ; son adresse est construite par `new URL('tir-….wav', import.meta.url)`, donc relative au fichier `.js`. [essai]
- Le lien doit être transmis **avec** sa barre finale ; sans elle, c'est le renvoi 301 de GitHub Pages qui rattrape. [observé]

Seul changement : dans `build`, ajouter `license: { fileName: 'licences.txt' }` (§ 4).

## 4. Mentions de licence à joindre au jeu construit

### Ce que disent les fichiers

| Composant | Licence | Fichier lu | Ce qu'elle oblige à joindre |
|---|---|---|---|
| `three` 0.188.0 | MIT | `node_modules/three/LICENSE` | La ligne de copyright et le texte de permission, « in all copies or substantial portions of the Software » |
| `@dimforge/rapier3d-compat` 0.21.0 | Apache-2.0 | `node_modules/@dimforge/rapier3d-compat/LICENSE` (201 lignes) | § 4 (a) : donner à qui reçoit l'œuvre une copie de la licence. § 4 (d) : reprendre le fichier `NOTICE` s'il y en a un ; le paquet n'en contient pas. § 4 (b) et (c) visent des fichiers modifiés et une diffusion sous forme source : sans objet |
| `recast-navigation`, `@recast-navigation/core`, `/generators`, `/wasm` 0.44.0 | MIT | quatre fichiers `LICENSE` identiques (même empreinte) | Comme `three` |
| Recast/Detour, le projet C++ compilé dans `@recast-navigation/wasm` | zlib | `License.txt` de `recastnavigation/recastnavigation` (texte entier) et du dépôt dérivé que clone `build.sh`, au commit `599fd0f` (cinq premières lignes, identiques) [amont] | Rien pour une diffusion compilée. Trois règles : ne pas se dire l'auteur ; marquer les versions sources modifiées ; ne pas retirer la notice d'une diffusion **source**. Une mention dans la documentation du produit « would be appreciated but is not required » |
| FastLZ, compilé dans le même fichier WebAssembly | MIT | en-tête de `RecastDemo/Contrib/fastlz/fastlz.c` [amont] | Comme `three` : copyright et texte de permission |
| Emscripten, dont le code d'exécution est dans le fichier `recast-navigation.wasm-compat-*.js` servi (chaîne `_emscripten_bind_`, `grep -o` sur le `dist`) | MIT / NCSA, au choix | `LICENSE` de `emscripten-core/emscripten` (lu par la revue, `gh api repos/emscripten-core/emscripten/license`) | Les deux demandent de joindre la notice |
| musl, la bibliothèque C qu'Emscripten lie dans le WebAssembly de `recast-navigation` (chaînes du `printf` de musl dans `recast-navigation.wasm.wasm`, relevées par la revue) | MIT | `system/lib/libc/musl/COPYRIGHT` d'`emscripten-core/emscripten` (lu par la revue) | Copyright et texte de permission |
| `src/jeu/tir.wav` | CC0 | `docs/SONS.md` (page relue le 2026-12-23) ; texte de [CC0] | Rien : « You can copy, modify, distribute and perform the work, even for commercial purposes, all without asking permission ». Ne pas laisser croire à un soutien de l'auteur. Mention facultative |
| `src/jeu/arcade.glb` | création du projet (`outils/module_arcade.py`) | — | Rien |

Deux constats :

- **Le paquet npm ne porte ni la licence de Recast/Detour ni celle de FastLZ** : aucune occurrence de « zlib » dans `node_modules/recast-navigation` ni `node_modules/@recast-navigation/*`. [paquet]
- **FastLZ est bien dans le jeu** : `CMakeLists.txt` du paquet `wasm` compile `RecastDemo/Contrib/fastlz/fastlz.c` (ligne 32), et le fichier livré `recast-navigation.wasm-compat.js` contient `FastLZCompressor`. [amont] [paquet] Sa licence MIT oblige à joindre sa notice, que rien ne joint aujourd'hui.

### Ce qui existe dans Vite 8 et Rolldown

- **`build.license`** (`boolean | { fileName?: string }`, faux par défaut) : écrit un fichier qui reprend la licence de chaque dépendance embarquée ; par défaut `.vite/license.md`. « It can be hosted to display and acknowledge the dependencies used by the app. » [V-licence] Présent dans la 8.4.5 installée (`node_modules/vite/dist/node/index.d.ts`, lignes 2834 et 3046). [paquet]
- **Essai** avec `license: { fileName: 'licences.txt' }` : `dist/licences.txt`, 17 010 octets, six rubriques avec leur texte entier (`@dimforge/rapier3d-compat`, `@recast-navigation/core`, `/generators`, `/wasm`, `recast-navigation`, `three`). Le fichier ne contient ni Recast/Detour, ni FastLZ, ni le son. [essai]
- **Commentaires de licence dans le code** : Vite 8 les retire dès qu'il minifie (`legal: !options.minify`, `node_modules/vite/dist/node/chunks/node.js`, lignes 36069 à 36073). Le `dist` actuel n'en contient aucun (`grep -c "@license"` : 0). Rolldown sait les garder : `output.comments.legal`, pour les commentaires contenant `@license`, `@preserve` ou commençant par `//!` ou `/*!` [RD-comments]. Essai avec `build.rolldownOptions.output.comments: { legal: true }` : deux commentaires reviennent, ceux de `three`, qui donnent le copyright et « SPDX-License-Identifier: MIT », pas le texte de permission ; Rapier et `recast-navigation` n'ont aucun commentaire de ce type. **Insuffisant seul.** [essai] [paquet]
- **`public/`** : « served at root path `/` during dev, and copied to the root of the dist directory as-is ». [V-assets]

### Le moyen le plus simple

1. `vite.config.ts` : `build.license: { fileName: 'licences.txt' }`. Le fichier suit tout seul les versions et les dépendances ajoutées. Nom sans point initial (sinon écarté de la mise en ligne, § 3 a) et en `.txt` (servi en `text/plain`, lisible dans le navigateur [observé]).
2. `public/licences-autres.txt`, écrit à la main, pour **tout ce qui est compilé dans les deux fichiers WebAssembly du jeu** et que les paquets ne portent pas. La règle n'est pas une liste fermée : c'est un inventaire, à établir dans le ticket de mise en ligne. Ce qui est connu à ce jour :
   - Recast/Detour : le texte entier de `License.txt`, recopié tel quel, avec une ligne disant que Recast et Detour sont compilés dans `recast-navigation` ;
   - FastLZ : l'en-tête de licence de `fastlz.c` (lignes 1 à 25), recopié tel quel ;
   - Emscripten : le texte entier de son `LICENSE` ;
   - musl : le texte entier de `system/lib/libc/musl/COPYRIGHT` d'Emscripten ;
   - le son : fichier, adresse de la page d'origine, CC0 (reprise de `docs/SONS.md`).

   Ce qui reste à relever, **et qui n'est pas fait** :
   - les autres bibliothèques système qu'Emscripten lie dans `recast-navigation` : libc++abi y est (symboles `__cxxabiv1` relevés par la revue dans le `.wasm` ; piste : `system/lib/libcxxabi/LICENSE.TXT` d'Emscripten, Apache 2.0 avec exceptions LLVM, à lire en entier) ; libc++, compiler-rt et dlmalloc : présence et licence à établir ;
   - les bibliothèques Rust compilées dans le WebAssembly de Rapier : la liste part du gabarit `builds/prepare_builds/templates/Cargo.toml.tera` de `dimforge/rapier.js` (`rapier3d`, `parry3d`, `nalgebra`, `wasm-bindgen`, `js-sys`, `serde`, `bincode`, `palette`, `ref-cast`), de leurs dépendances et de la bibliothèque standard de Rust ; elle se recoupe avec les chemins `cargo/registry` lisibles dans le WebAssembly servi, où la revue a lu aussi `ena`, `glam`, `glamx`, `hashbrown`, `once_cell`, `smallvec`, `web-time` (borne basse : seules les bibliothèques qui ont un message de panique y paraissent) ; pour chacune, son nom, sa licence et le texte de celle-ci, depuis son dépôt.
3. `index.html` : deux liens relatifs dans le panneau, `licences.txt` et `licences-autres.txt`. En développement (`npm run dev`), le premier n'existe pas : il n'est écrit qu'à la construction. Essai de la revue : les deux `href` sortent inchangés dans `dist/index.html` et les deux fichiers répondent 200 sous `/canton/`.
4. Deux gardes à la publication. La ligne `test -s` du flux refuse de publier si l'un des deux fichiers manque ou est vide (§ 3 a) ; elle ne dit rien du contenu. Un test du dépôt, lancé par `npm test` au commit et dans le flux, tient l'inventaire : pour chaque bibliothèque (Recast, FastLZ, Emscripten, musl, puis chacune du relevé), le test porte une phrase propre au texte de sa licence, et il échoue si l'une manque dans `public/licences-autres.txt`. Chercher le nom seul ne suffit pas (essai de la revue) : le `LICENSE` d'Emscripten cite musl, et le test passerait sans le texte de musl ; pour musl, la phrase est « musl as a whole is licensed under the following standard MIT license ». L'inventaire lui-même, c'est-à-dire qu'aucune bibliothèque compilée dans le jeu n'y manque, ne se prouve pas par un test : c'est un critère du ticket de mise en ligne, relu par le sceptique.

Écarté : un seul fichier écrit à la main dans `public/`. Il faudrait le resynchroniser à chaque mise à jour de paquet (la ligne de copyright de `three` porte l'année).

## 5. Export du journal de partie

### Enregistrer un fichier depuis la page

- **Fabriquer le fichier** : `new Blob([JSON.stringify(journal)], { type: 'application/json' })`. Une chaîne passée au `Blob` est encodée en UTF-8. [MDN-Blob]
- **Lui donner une adresse** : `URL.createObjectURL(blob)` rend une adresse `blob:` ; « To release an object URL, call `revokeObjectURL()` ». Pas de contexte sécurisé exigé. [MDN-créer]
- **Le proposer** : un lien `<a href="blob:…" download="canton-journal-….json">`. L'attribut `download` fait traiter l'adresse comme un téléchargement et propose ce nom de fichier ; `/` et `\` y sont remplacés par `_`. Il ne marche que pour une adresse de même origine, un `blob:` de même origine ou un `data:`. [MDN-a]
- **Libérer** : `URL.revokeObjectURL(adresse)` « when you've finished using an object URL » ; sans effet si l'adresse n'est pas une adresse d'objet active. [MDN-révoquer]

Le plus simple, sans clic simulé par le code : à la fin de la partie, quand le panneau s'affiche, préparer le lien ; le joueur clique dessus, c'est le « un clic » du cahier.

```ts
// Fin de partie : le panneau est affiché, la souris est libre.
URL.revokeObjectURL(lien.href) // l'adresse de la partie précédente ; sans effet la première fois
lien.href = URL.createObjectURL(new Blob([JSON.stringify(journal)], { type: 'application/json' }))
lien.download = `canton-journal-${horodatage}.json`
```

**Limites connues** [MDN-a] :

- Le navigateur décide de la suite : demander où enregistrer, enregistrer d'office dans le dossier des téléchargements, ou ouvrir le fichier. La page ne peut ni choisir l'emplacement ni savoir si l'enregistrement a eu lieu.
- Le nom proposé peut être corrigé par le navigateur.
- MDN ne donne aucun délai à respecter entre le clic et `revokeObjectURL` : ne révoquer qu'à la partie suivante, comme ci-dessus, évite la question. [MDN-révoquer]

**Avec le verrou du pointeur** :

- Tant que le verrou est actif, le curseur est caché et les événements de souris vont à l'élément verrouillé [MDN-verrou] : le lien ne peut pas être cliqué. Il se place donc sur le panneau de pause et de fin de partie, là où la souris est libre.
- À la mort du joueur, libérer la souris par `document.exitPointerLock()`. [MDN-verrou]
- Reprendre le verrou pour rejouer : il faut un nouveau geste [MDN-verrou-req]. Juste après une sortie par le geste par défaut (Échap), la demande échoue même avec un geste ; MDN ne décrit pas cet échec après un appel à `exitPointerLock()`. [MDN-verrou-req] La touche Échap ne compte pas comme geste. [MDN-activation]
- Écarté : `showSaveFilePicker` (choix de l'emplacement). « File System API » est réservé aux contextes sécurisés [MDN-sûr] et demande un geste [MDN-activation] ; sa disponibilité par navigateur n'a pas été lue.

### Garder les journaux d'une partie à l'autre : `localStorage`

- **Quota** : 5 Mio de `localStorage` par origine (10 Mio avec `sessionStorage`). Dépassé : exception `QuotaExceededError`, « which should be handled by using a `try...catch` block ». [MDN-quotas] [MDN-setItem]
- **Erreurs à attraper** :
  - `QuotaExceededError` sur `setItem`. [MDN-setItem]
  - `SecurityError` dès la lecture de `window.localStorage`, si le joueur a réglé son navigateur pour refuser le stockage ; bloquer les cookies a en général cet effet. [MDN-LS]
  - Une valeur relue peut être illisible : `JSON.parse` dans le même `try`.
- **Navigation privée** : les données sont effacées à la fermeture du dernier onglet privé [MDN-LS] ; les quotas peuvent y être différents [MDN-quotas].
- **Effacement par le navigateur** : le stockage est « best-effort » par défaut ; Safari, protection contre le pistage activée, efface les données créées par script d'une origine sans interaction depuis sept jours d'utilisation. [MDN-quotas]
- **Origine partagée** : une origine, c'est protocole, hôte et port. `https://rovis91.github.io/canton/` partage donc son `localStorage` et son quota avec tout autre site Pages du même compte [MDN-quotas]. Garder des clés préfixées par `canton` (c'est le cas de `canton` et `canton-mesure`, `src/jeu/main.ts`, lignes 49 à 57, 191 et 223, déjà dans des `try`).
- **Origines distinctes** : les parties jouées en local (`http://localhost:4173`) et en ligne ne partagent rien. [MDN-LS]

Conséquence pour la spec : le journal vit en mémoire et s'exporte depuis la mémoire, ce qui marche même si le stockage est refusé. `localStorage` n'est qu'une copie de confort pour retrouver les parties précédentes, bornée à un nombre de parties, écrite dans un `try`. Le fichier exporté est la seule copie sûre. Rien côté serveur.

## Recommandation

1. **Hébergeur de test : GitHub Pages, déployé par GitHub Actions**, à l'adresse `https://rovis91.github.io/canton/`. Alternative écartée : Cloudflare Workers avec fichiers statiques, à revoir pour l'hébergement définitif.
2. **Dépôt** : ajouter `.github/workflows/en-ligne.yml` (§ 3 a), lancé à la demande par `gh workflow run en-ligne.yml --ref main` à chaque livraison ; `base: './'` reste.
3. **Licences** : `build.license: { fileName: 'licences.txt' }` dans `vite.config.ts`, plus `public/licences-autres.txt` pour tout ce qui est compilé dans les deux WebAssembly : Recast/Detour (zlib), FastLZ (MIT), Emscripten (MIT / NCSA), musl (MIT), les autres bibliothèques système liées par Emscripten, les bibliothèques Rust compilées dans Rapier, et le son (CC0) ; deux liens dans le panneau ; le flux lance `npm test` et refuse de publier sans ces deux fichiers. **Décision à inscrire dans la spec** : l'inventaire n'est pas fini (bibliothèques système d'Emscripten autres que musl, bibliothèques Rust de Rapier) ; le finir est un critère du ticket de mise en ligne, un test du dépôt tient la liste des noms, et la version de test ne se publie pas tant qu'une bibliothèque compilée dans le jeu n'a pas sa licence relevée et jointe.
4. **Indexation** : `<meta name="robots" content="noindex">` dans `index.html`, à retirer à E7.
5. **Vite** : passer de 8.4.5 à 8.4.6, dernière stable, avant la mise en ligne (`WORKFLOW.md`, « Technologies à jour ») ; le flux construit avec la version de `package-lock.json`.
6. **Journal** : lien `<a download>` vers un `Blob` JSON, sur le panneau de fin de partie, souris libérée ; `localStorage` en copie de confort, clés préfixées, dans des `try`.

## Ce que seul le porteur peut faire

1. Ouvre `https://github.com/Rovis91/canton/settings/pages`, connecté à ton compte GitHub. (Même page par les menus : le dépôt, onglet « Settings », puis « Pages » dans la colonne de gauche, rubrique « Code, planning, and automation ».) Sous « Build and deployment », ouvre le menu « Source » et choisis « GitHub Actions ». GitHub propose alors des modèles de flux : n'en choisis aucun, ne clique pas « Configure », ferme la page. La documentation ne cite aucun bouton d'enregistrement à cliquer ensuite. [GH-source] [V-déploiement]
2. Dis à l'agent que c'est fait. Il envoie le fichier de flux, lance la mise en ligne et vérifie la version (§ 3 c).
3. Ouvre le lien que l'agent te donne, `https://rovis91.github.io/canton/`, puis envoie-le au joueur extérieur.

Seulement si l'agent te le demande :

4. Lancer toi-même une mise en ligne : page `https://github.com/Rovis91/canton/actions`, clique le nom du flux « Version de test en ligne » dans la colonne de gauche, puis le bouton « Run workflow », puis « Run workflow » dans le petit panneau qui s'ouvre. [GH-manuel]
5. Si l'envoi du fichier de flux par l'agent est refusé (voir « Non vérifié », premier point) : la marche reste à écrire à ce moment-là, avec `mattpocock-skills:wizard`.

Ce réglage relève du propriétaire : l'API qui active Pages exige un administrateur ou un mainteneur du dépôt [GH-REST-pages]. Le jeton de la machine en a techniquement le droit (`permissions.admin: true`), mais c'est un réglage du compte : il reste au porteur.

## Non vérifié

- **Envoi du fichier de flux** : ajouter ou modifier un fichier de `.github/workflows` demande la portée `workflow` [GH-portées]. Le jeton de `gh` ne l'a pas ; `git push` utilise un autre jeton (`credential.helper manager`), dont les portées n'ont pas été lues. L'envoi peut donc être refusé.
- **Le flux n'a jamais été exécuté** : ni sa syntaxe, ni l'absence d'`actions/configure-pages`, ni les permissions par tâche n'ont tourné. Premier lancement à surveiller.
- **Ordre des opérations** : aucune page lue ne dit ce qui se passe si le flux tourne avant le réglage de Pages. D'où l'ordre proposé : réglage d'abord.
- **itch.io** : `itch.io/docs/creators/html5` et `…/access-control` ont répondu 403 au lecteur automatique. Les limites citées viennent du résumé du moteur de recherche ; compte, cadre, visibilité (brouillon, accès restreint), indexation et bannière n'ont pas été lus.
- **Son `tir.wav`** : `opengameart.org/content/gunshots` a répondu 403 ce jour. La licence CC0 repose sur la relecture du 2026-12-23 notée dans `docs/SONS.md`.
- **Licences en profondeur** : l'inventaire de ce qui est compilé dans les deux WebAssembly n'est pas fini (§ 4 et « Recommandation », point 3 : rien ne se publie avant). `LICENSE` d'Emscripten et le `COPYRIGHT` de musl ont été lus par la revue, pas par l'auteur ; la revue a vérifié que le WebAssembly embarqué dans le fichier `.js` servi est identique, octet pour octet, au `.wasm` du paquet où musl a été trouvé.
- **`License.txt` du dépôt dérivé de Recast**, au commit épinglé : seules les cinq premières lignes ont été comparées au texte d'origine.
- **Bannière de l'hébergeur, en-têtes réglables sur GitHub Pages** : « aucune page lue n'en mentionne » n'est pas une preuve d'absence.
- **Cloudflare et Netlify** : HTTPS sur l'adresse par défaut, forme exacte de l'adresse, limites de construction de Cloudflare, limite de taille de fichier de Netlify, autorisation GitHub demandée : non lus. Netlify : la bascule vers les crédits vaut pour les comptes créés depuis le 4 septembre 2025 [NL-faq].
- **`noindex`** : seuls les robots coopératifs le respectent, et seulement après être repassés sur la page [MDN-robots]. Un lien de test peut donc apparaître un temps dans un moteur.
- **Cache de GitHub Pages** : `max-age=600` a été relevé sur des sites de tiers, pas sur celui du projet, qui n'existe pas encore. Aucun moyen de le contourner n'a été essayé.
- **Téléchargement du journal** : aucun essai dans un navigateur ; le comportement vient de MDN seul. Rien n'a été lu sur le blocage de téléchargements répétés.
- **Vite** : la documentation lue affiche la 8.4.6, le projet est en 8.4.5. Les notes de version de la 8.4.6 ont été lues (corrections, un remaniement, mise à jour des dépendances Rolldown ; rien sur `build.license` ni `base`) ; les essais `build.license` et commentaires de licence, faits en 8.4.5, sont à rejouer après le passage en 8.4.6.
- **Pages web lues par un outil qui résume** : les citations entre guillemets sont celles qu'il a rendues ; les fichiers des dépôts et des paquets (`action.yml`, README, licences, exemple de flux de Vite) ont été lus directement.

Revue note de recherche : FAIL le 2026-12-24 (un bloquant : liste des licences à joindre incomplète, Emscripten et bibliothèques Rust de Rapier, alors que le flux publierait). Corrigé ci-dessus, avec les six mineurs.

Revue note de recherche : FAIL le 2026-12-24, vérification limitée n° 1 (un bloquant : musl, lié par Emscripten, manquait à la liste et aucun garde ne l'arrêtait). Corrigé : la liste devient un inventaire à finir dans le ticket de mise en ligne, tenu par un test que le flux lance.

Revue note de recherche : PASS le 2026-12-24, vérification limitée n° 2 (aucun bloquant ; cinq mineurs, tous intégrés ci-dessus : le test des licences cherche une phrase du texte et non le nom, libc++abi présent, WebAssembly servi identique à celui du paquet, Vite 8.4.6, bibliothèques Rust lues dans le WebAssembly).

Mise en œuvre au ticket #19 (2026-12-25), avec trois écarts à cette note. Le fichier de flux épingle chaque action sur le commit du tableau du § 3 a, et non sur son étiquette majeure. `version.txt` est écrit par la construction (`vite.config.ts`) et porte l'empreinte courte, celle que le jeu affiche ; le flux vérifie qu'elle est celle du commit publié au lieu de l'écrire, et la vérification du § 3 c compare donc les sept premiers caractères. L'inventaire des licences du § 4 est fini : il est en commentaire de l'issue #19, et la marche pour le porteur est dans `docs/MISE_EN_LIGNE.md`. Les versions des quatre actions ont été relues ce jour : inchangées.
