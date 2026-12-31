# Canton

Univers, noms, créatures et visuels originaux : les jeux cités par le porteur sont des inspirations d'ambiance, tout ce qui entre dans le jeu est une création propre.

## Porteur du projet

Il ne code pas et n'est pas du métier du jeu vidéo. Lui écrire en français courant, résultat d'abord, sans jargon.

## Mémoire

`docs/ETAT.md` est la seule mémoire entre sessions : le lire en premier, le mettre à jour avant de s'arrêter.

## Où chercher

- Développer quoi que ce soit (spec, ticket, code, revue, livraison) → `docs/WORKFLOW.md`.
- Installer ou mettre à jour une dépendance, écrire du code Three.js, physique ou lumière → `docs/WORKFLOW.md`, « Technologies à jour ».
- Objet du décor déplacé, ajouté ou ôté, réglage de lumière → `docs/WORKFLOW.md`, « Quel contrôle » : pas de calcul hors d’une grosse réunion ou d’une demande du porteur.
- Blender, assets 3D, photo du décor, Chrome piloté, toute tâche lourde → `docs/WORKFLOW.md`, « Outils de la machine ».
- Idée ou changement d'avis hors de l'étape en cours → `docs/WORKFLOW.md`, « Changements ».
- Tout le reste → la table ci-dessous.

## Documents

**Une information vit à un seul endroit ; ailleurs, on y renvoie.**

- **Un chiffre ou une règle du jeu vit dans le code.** Un document dit l'intention et nomme le fichier.
- **Aucun nouveau document.** Plan, proposition, relevé, compte rendu, verdict : en commentaire de l'issue. `npm test` refuse un document absent de cette table ou trop gros, et un renvoi vers un document qui n'existe pas.
- **On remplace, on n'empile pas.** Ce qu'un changement rend faux sort dans le même commit ; git garde l'ancien. À court de place, ôter des lignes entières, en commençant par ce que le code montre déjà ; ne jamais raccourcir les mots du porteur.
- Ajouter une ligne à cette table, ou relever une taille : seulement avec l'accord du porteur.

| Document | La seule chose qu'il contient | Taille max |
|---|---|---|
| `CLAUDE.md` | Où chercher, et cette table | 7 Ko |
| `docs/ETAT.md` | Le présent : où on en est, la suite, ce qui attend le porteur, défauts connus | 14 Ko |
| `docs/GDD.md` | Le jeu voulu : vision, piliers, boucle, règles en mots, critères ; presque jamais modifié | 28 Ko |
| `docs/DECISIONS.md` | Les choix encore valables et leur raison, ceux du porteur et ceux pris sans lui | 45 Ko |
| `docs/IDEES.md` | Les idées en attente | 8 Ko |
| `GLOSSARY.md` | Un sens par mot du projet | 26 Ko |
| `docs/HISTOIRE.md` | L'histoire du quartier, du joueur et des goules | 40 Ko |
| `docs/EPOQUE.md` | La règle des décors ; d'où vient chaque objet, sources et interdits | 70 Ko |
| `docs/STYLE.md` | L'aspect commun au décor, aux armes et aux corps | 10 Ko |
| `docs/OBJETS_3D.md` | La fiche de chaque objet, écrite par `outils/blender/decor/lister.py` | |
| `docs/SONS.md` | L'origine et la licence de chaque son | |
| `docs/ASSETS.md` | L'origine et la licence de chaque image, modèle et mouvement | |
| `docs/MODE_D_EMPLOI.md` | Pour le porteur : lancer, jouer, juger | 10 Ko |
| `docs/MISE_EN_LIGNE.md` | Publier le jeu | 8 Ko |
| `docs/WORKFLOW.md` | La méthode de travail | 16 Ko |
| `docs/agents/sceptique.md` | Les moyens de l'agent sceptique | 6 Ko |
| `docs/agents/issue-tracker.md` | Créer, lire, commenter, fermer une issue GitHub de `Rovis91/canton` | 6 Ko |
| `docs/agents/triage-labels.md` | Les étiquettes de tri des issues | 2 Ko |
| `docs/agents/domain.md` | Quoi lire avant d'explorer le code ou de nommer un concept du jeu | 2 Ko |
| `docs/carte/Xiguan.md` | Le plan du quartier, écrit par le porteur | 14 Ko |
| `docs/carte/Xiguan.json` | Le même plan, lu par le jeu | |
| `docs/carte/Xiguan.glb` | Le même plan, en 3D | |
| `docs/recherche/bibliotheques.md` | Les pièges des bibliothèques que le code ne montre pas | 20 Ko |
| `docs/recherche/mesures-objets.md` | Le dernier relevé de poids et de fluidité | 6 Ko |
| `docs/recherche/objets-epoque-canton.md` | Les sources des objets et des armes | 12 Ko |
| `outils/blender/decor/affiches/PROMPTS.md` | Les textes qui servent à générer les affiches | |
