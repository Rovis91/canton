# Canton, étape 2 : la partie en arène — mode d'emploi

Une arène en blocs gris (une place, une halle avec son étage, un pont, une terrasse, une rue) où tu joues une vraie partie : des vagues d'ennemis, de l'argent, des achats, des barricades, la mort, et on recommence. Elle sert à juger si la boucle donne envie de rejouer. Ce document remplace celui de l'étape 1, qui décrit l'ancien stand de tir.

## Lancer

Double-clique sur `Lancer Canton.cmd`, dans le dossier du projet. Une fenêtre noire s'ouvre (laisse-la ouverte), prépare le jeu pendant une minute au plus, puis l'ouvre dans ton navigateur. Si elle affiche un message en français au lieu d'ouvrir le jeu, rapporte-le tel quel. Pour arrêter : ferme la fenêtre noire.

Le jeu n'est pas encore en ligne. Le jour où tu veux un lien à donner à quelqu'un : le document « Mettre la version de test en ligne » (`docs/MISE_EN_LIGNE.md`), deux réglages que toi seul peux faire.

## Les touches

Elles sont rappelées sur l'écran de départ et dans la pause.

| Touche | Effet |
|---|---|
| Z Q S D | se déplacer (W A S D sur un clavier américain : mêmes touches) |
| Souris | regarder |
| Clic gauche | tirer |
| Clic droit tenu | viser |
| R | recharger |
| 1, 2, 3 ou la molette | changer d'arme : 1 le pistolet, 2 et 3 les armes achetées (chiffres du haut du clavier, sans Maj) |
| 1 à 5, debout dans un carré orange | acheter l'article de la liste affichée |
| E tenue, devant un cadre orange | poser une barricade, ou réparer celle qui est entamée (une seconde et demie) |
| F tenue une demi-seconde | lancer la vague sans attendre la fin de l'intermède |
| Maj gauche | sprinter, en avançant (pas en tirant, en visant ni en rechargeant) |
| Espace | sauter |
| Échap | pause : reprendre, difficulté, sensibilité de la souris, mesure, « Exporter le journal » |

Windows ouvre une fenêtre « touches rémanentes » après cinq appuis rapides sur Maj : réponds Non.

## Une partie

1. **Le départ.** Tu es au milieu de la place, face à la halle. « Cliquer pour jouer » prend la souris. En haut de l'écran : « Intermède : 45 s ». En bas : ta vie, ton armure, ton argent à gauche ; ton arme et tes munitions (chargeur / réserve) à droite.
2. **L'intermède** (45 secondes entre deux vagues, ou moins avec F). C'est le seul moment où l'on achète et où l'on construit.
   - **Les deux points d'achat** sont des carrés orange au sol, avec une borne orange au milieu. L'armurerie est dans un coin de la place, derrière toi à gauche au départ : fusil à pompe, fusil d'assaut, munitions. Une arme achetée s'ajoute à celles que tu portes : tu gardes le pistolet et toutes tes armes achetées, et « munitions » les remplit toutes d'un coup. L'infirmerie est à l'étage, sur la terrasse : soins, armure, et trois atouts gardés jusqu'à la mort (« Mains sûres », « Cuir épais », « Bricoleur »). Entre dans le carré : la liste s'affiche avec les prix, et dit ce qui est « trop cher » ou « possédé ».
   - **Les barricades** se posent sur trois passages entourés d'un cadre orange. Approche-toi : l'écran dit « E tenue : poser la barricade » et le prix. Si tu lis « Recule pour poser », tu es dans le passage. Une barricade arrête les ennemis et toi, pas tes balles.
3. **La vague.** Les ennemis sortent des carrés rouges marqués au sol, leurs entrées. Aucun n'apparaît à une entrée que tu regardes : il sort d'une autre, hors de ta vue, sauf si tu les vois toutes. Les boules violettes sont lentes et nombreuses ; les boules blindées, plus grosses et bleu sombre, arrivent à la vague 4. Avant de frapper, un ennemi devient jaune et le bord de l'écran s'allume : recule. Touché, l'écran rougit ; l'armure prend la moitié du coup. Chaque ennemi tué rapporte de l'argent, et parfois une boîte orange de munitions pour tes armes achetées, à ramasser en passant dessus.
4. **Les ennemis et tes barricades.** Si le détour est court, ils contournent ; s'il est long, ils cassent. L'écran te prévient : « Barricade attaquée », puis « Barricade détruite », avec son nom. Dès le premier coup reçu, elle se répare à l'intermède suivant pour la moitié du prix ; à moitié cassée, elle perd des planches.
5. **La fin de la vague** verse une prime, et l'intermède recommence. Les dix premières vagues sont de plus en plus dures ; ensuite la dixième revient, encore plus dure.
6. **La mort.** L'écran donne la vague atteinte et la durée. « Rejouer » relance tout de suite, même difficulté.

**Trois difficultés**, à choisir sur l'écran de départ, dans la pause ou à l'écran de fin : A « clément », B « tendu », C « rude ». En changer commence une nouvelle partie. Le jeu retient ton choix ; la première fois, c'est B.

## À savoir avant de jouer

- Dans le carré de l'armurerie, les touches 1 à 5 achètent : pour changer d'arme à cet endroit, c'est la molette.
- Tes armes sont toujours rangées dans le même ordre : pistolet, fusil à pompe, fusil d'assaut. Avec le seul fusil d'assaut, il est sur la touche 2 ; avec les deux, le fusil à pompe est sur 2 et le fusil d'assaut sur 3. En bas à droite, l'écran montre les munitions de l'arme que tu as en main.
- Entouré d'ennemis, tu ne sors qu'en tuant ou en sautant par-dessus une boule. Et quand tu pousses dans un coin entre un mur et une boule, ou entre deux boules, tu restes arrêté une demi-seconde à une seconde.
- Les trois armes ont le même son : le travail du son vient plus tard, comme tu l'as demandé.
- Les prix et les vagues ont été réglés par des robots sur la difficulté B seulement. A est très clémente. La solidité des barricades (cinq fois plus qu'à la première livraison) et les réserves de munitions (doublées) viennent de tes retours.
- Une partie jouée à la main s'exporte en journal, mais ne se rejoue pas : je ne peux pas la refaire tourner de mon côté pour retrouver un défaut. Décris-moi ce que tu as vu, et à quelle vague.

## Les cinq parties

Pas forcément d'une traite : tu peux jouer, me faire un retour, puis rejouer après une correction.

1. **B, sans consigne.** Découvre.
2. **B, en construisant.** Trouve les trois cadres orange sans aide, pose au moins une barricade et regarde ce que les ennemis en font.
3. **A.**
4. **C.**
5. **Celle que tu préfères**, en jouant pour aller le plus loin possible.

Puis la mesure (une fois) et l'export du journal (une fois, à la fin).

## Exporter le journal, mesurer

- **Le journal.** Dans la pause ou à l'écran de fin, « Exporter le journal » enregistre un fichier `canton-journal-…json` dans tes téléchargements. Il contient tes cinquante dernières parties jouées à la même adresse : un seul export à la fin suffit, ou un par adresse si tu joues aussi par le lien en ligne. Envoie-moi ce fichier, j'en tire les chiffres.
- **La mesure.** Échap, puis « Mesurer les images en retard (30 s) ». Ne change pas d'onglet pendant ces 30 secondes. Le résultat s'affiche sous le bouton et y reste. Recopie la ligne « Images en retard », ou envoie une capture d'écran.

## Le joueur extérieur

Une fois le jeu en ligne, envoie-lui le lien et dis-lui seulement ceci : « C'est un essai en blocs gris, sur ordinateur, au clavier et à la souris. Les touches sont sur l'écran de départ. Joue deux ou trois parties. À la fin, clique sur "Exporter le journal" et envoie-moi le fichier. » Ne lui explique rien d'autre : ce qu'il ne comprend pas seul est un retour utile.

## Ce que je te demande

- **P1. As-tu joué cinq parties et exporté ton journal ?** Les cinq parties ci-dessus, puis l'export. Réponse : oui ou non, avec le fichier.
- **P2. Quelle difficulté gardes-tu ?** Après les parties 2, 3 et 4. Réponse : A, B ou C.
- **P3. As-tu relancé une partie sans y être invité ?** Au-delà de cette liste, parce que tu en avais envie. Réponse : oui ou non (le journal le dit aussi).
- **P4. Tes barricades t'ont-elles servi sans être obligatoires ?** Pense à la partie 2 : gagnais-tu du temps avec elles, et pouvais-tu tenir sans ? Réponse : oui ou non. Ton journal me donne trois chiffres en plus : la part de ton argent passée en barricades (attendue entre 10 % et 50 %), les coups reçus sans signal (attendus à 0), et le temps entre les deux derniers ennemis tués d'une vague (attendu sous 10 secondes).
- **P5. As-tu reconnu chaque emplacement de barricade sans aide ?** Il y en a trois ; ce document ne dit pas où. Réponse : oui ou non, et lequel t'a échappé.
- **P6. Un joueur extérieur a-t-il ouvert le lien et t'a-t-il envoyé son journal ?** Après la mise en ligne. Réponse : oui ou non, avec son fichier.
- **P7. Images en retard sur ta machine : 5 % ou moins ?** La mesure ci-dessus, dans ton navigateur habituel. Réponse : la ligne « Images en retard ».
- **P8. Vois-tu un signal d'arrêt ?** La liste est ci-dessous. Réponse : non, ou lequel et à quel moment.
- **P9. « Exporter le journal » enregistre-t-il bien un fichier sur ta machine ?** Réponse : oui ou non.
- **P10. Le lien en ligne ouvre-t-il le jeu, avec le bon numéro de version ?** Après la mise en ligne : le numéro est écrit en bas de l'écran de départ, je t'annonce celui qui est attendu. Réponse : oui ou non.

Pour tout le reste, dis-le avec tes mots, en classant chaque remarque : **Bloquant** (je ne valide pas tant que ce n'est pas corrigé), **Gênant**, ou **Idée**.

## Les signaux d'arrêt

Un seul suffit à rendre une remarque Bloquant.

- **Ennemis « sacs à points de vie »** : les tuer est long et ennuyeux, sans danger.
- **Morts injustes** : tu meurs sans avoir vu venir le coup.
- **Économie cassée** : tu peux tout acheter, ou tu ne peux jamais rien acheter.
- **Armes interchangeables** : aucune raison de prendre l'une plutôt que l'autre.
- **Recoin imprenable** : un endroit où tu restes sans risque.
- **Promenade infinie** : tourner en rond devant les ennemis suffit à survivre.
- **Construction inutile ou obligatoire** : une barricade ne change rien, ou on ne peut pas tenir sans.
- **Chutes d'images sous pression** : le jeu saccade quand ça s'agite (la mesure donne le chiffre).
- **Éléments dont on devine la provenance** : un son ou une forme qui rappelle un jeu existant.

## Ce qui n'est pas à juger

L'apparence (blocs, teintes, quadrillage, ennemis en boules), le son unique des armes, l'absence de musique. Tout cela vient aux étapes suivantes.
