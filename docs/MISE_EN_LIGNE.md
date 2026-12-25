# Mettre la version de test en ligne

Pour le porteur. Tout est prêt dans le dépôt, mais **rien n'est en ligne** tant que tu n'as pas fait les étapes 1 et 2. Ce sont les seules choses que toi seul peux faire : elles touchent aux réglages de ton compte GitHub.

Une fois en ligne, le jeu est visible par toute personne qui a l'adresse. La page demande aux moteurs de recherche de ne pas la référencer.

## 1. Autoriser la mise en ligne (une seule fois)

1. Connecté à ton compte GitHub, ouvre <https://github.com/Rovis91/canton/settings/pages>.
   (Par les menus : la page du dépôt, onglet « Settings », puis « Pages » dans la colonne de gauche.)
2. Sous « Build and deployment », ouvre le menu « Source » et choisis **« GitHub Actions »**.
3. GitHub propose alors des modèles : n'en choisis aucun, ne clique pas « Configure ». Le choix est enregistré tout seul, tu peux fermer la page.

## 2. Publier

À refaire à chaque fois que tu veux mettre en ligne la dernière version du dépôt. Envoyer des commits ne publie rien : seule cette étape publie.

1. Ouvre <https://github.com/Rovis91/canton/actions>.
2. Dans la colonne de gauche, clique « Version de test en ligne ».
3. À droite, clique le bouton « Run workflow », laisse la branche « main », puis clique le bouton vert « Run workflow ».
4. Une ligne apparaît dans la liste. Attends qu'elle porte une coche verte (quelques minutes). Une croix rouge veut dire que rien n'a été publié : rapporte-le à l'agent, la version en ligne précédente reste en place.

Tu peux aussi demander à l'agent de le faire : il lance la même publication par une commande, puis vérifie le numéro de version.

## 3. Voir le jeu

L'adresse, à ouvrir et à transmettre telle quelle, barre finale comprise :

**<https://rovis91.github.io/canton/>**

Le numéro de version est écrit en bas de l'écran de départ. Il doit être le même que celui de <https://rovis91.github.io/canton/version.txt>, et c'est aussi lui que porte chaque journal exporté. Après une publication, ton navigateur peut montrer l'ancienne version pendant dix minutes : recharge la page.

## 4. Retirer le jeu d'internet

1. Ouvre <https://github.com/Rovis91/canton/settings/pages>.
2. À côté du message « Your site is live at », clique les trois points, puis « Unpublish site ».

L'adresse ne répond plus. Rien n'est effacé dans le dépôt ; pour remettre le jeu en ligne, refais l'étape 2.

## Si le fichier de publication n'a pas pu être envoyé

La publication repose sur un fichier du dépôt, `.github/workflows/en-ligne.yml`. GitHub peut refuser que l'agent l'envoie depuis ta machine (il manque alors à l'outil le droit « workflow »). L'agent te le dira ; dans ce cas, à l'étape 2, « Version de test en ligne » n'apparaît pas dans la colonne de gauche. Tu ajoutes alors le fichier toi-même :

1. Sur ta machine, dans le dossier du projet, ouvre `.github\workflows\en-ligne.yml` avec le Bloc-notes. Sélectionne tout (Ctrl+A) et copie (Ctrl+C).
2. Ouvre <https://github.com/Rovis91/canton>. Au-dessus de la liste des fichiers, clique « Add file », puis « Create new file ».
3. Dans le champ du nom, tape exactement `.github/workflows/en-ligne.yml` (chaque `/` crée un dossier).
4. Colle le contenu (Ctrl+V) dans la grande zone de texte.
5. Clique « Commit changes… », laisse « Commit directly to the main branch », puis clique « Commit changes ».
6. Dis à l'agent que c'est fait : il remet le dépôt de ta machine d'accord avec GitHub, puis tu reprends à l'étape 2.

## Pour l'agent

- Lancer la publication, avec l'accord du porteur : `gh workflow run en-ligne.yml --ref main`. Le réglage de l'étape 1 doit être fait avant le premier lancement.
- Vérifier : `gh run list --workflow en-ligne.yml --limit 1 --json headSha,conclusion,url` rend `success` et le commit de `git rev-parse origin/main` ; `curl -s https://rovis91.github.io/canton/version.txt` rend ses sept premiers caractères. Puis le relevé du critère C42 sur l'adresse publique, à ajouter en commentaire de l'issue #10.
- Le flux refuse de publier si un test échoue, si l'un des deux fichiers de licences manque, ou si le numéro de version du jeu construit n'est pas celui du commit.
- Le numéro de version vient de `vite.config.ts` : l'empreinte courte du commit, suivie de « + » si des fichiers suivis ont été modifiés depuis, ou « inconnue » sans git. Le lanceur local l'affiche de la même façon.
- Licences : `dist/licences.txt` est écrit par la construction ; `public/licences-autres.txt` est tenu à la main et gardé par `outils/mise-en-ligne.test.ts`. L'inventaire qui le fonde est en commentaire de l'issue #19 ; il est à refaire quand Rapier ou recast-navigation changent de version.
- Marche, sources et ce qui n'a jamais été exécuté : `docs/recherche/hebergement.md`.
