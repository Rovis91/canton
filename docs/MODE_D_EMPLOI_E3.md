# Canton, étape 3 : l'échantillon de style — mode d'emploi

Un coin de rue de Xiguan où tu te promènes : une rue, une galerie d'arcades à boutiques, une ruelle. Il sert à choisir à quoi ressemblera tout le jeu. Ce n'est pas une partie : les trente goules te suivent et frappent sans te blesser, rien ne s'achète, rien ne se construit.

## Ouvrir

Double-clique sur `Lancer Echantillon.cmd`, dans le dossier `.claude\worktrees\e3-echantillon-de-style-3fe707` du projet (une copie de travail à part : ce n'est pas le dossier où tu lances d'habitude `Lancer Canton.cmd`). Une fenêtre noire s'ouvre (laisse-la ouverte), prépare l'échantillon, puis l'ouvre dans ton navigateur. Si elle affiche un message en français à la place, rapporte-le tel quel. Pour arrêter : ferme la fenêtre noire. Il peut tourner en même temps que `Lancer Canton.cmd`.

L'échantillon n'est pas mis en ligne : il ne sert qu'à toi, sur ta machine.

## Les touches

| Touche | Effet |
|---|---|
| 1, 2, 3 (haut du clavier, sans Maj) | changer de traitement, sans bouger : A, B, C |
| Z Q S D, souris, Maj, Espace | se déplacer, regarder, sprinter, sauter |
| Clic gauche, clic droit tenu, R | tirer, viser, recharger |
| Molette | changer d'arme : pistolet ou fusil à pompe |
| V | changer le son de l'arme en main : A, B, C |
| Échap | pause : mesure, poids, sensibilité de la souris |

Si tu restes immobile une dizaine de secondes, les goules t'encerclent et tu ne peux plus avancer : tue-les (elles ne reviennent pas ; F5 recharge la page et les trente), ou sprinte en sautant (Maj + Espace) pour te dégager. Pour regarder les barricades de près, tue-les d'abord.

## Quoi regarder

1. **Les trois traitements.** Du point de départ, appuie sur 1, 2, 3 : la même image trois fois. A, des aplats de couleur sans image. B, des matières (enduit, brique, pavé, bois, tôle). C, les matières de B sous la pluie, sol mouillé, flaques, brume plus épaisse. Puis promène-toi dans chacun.
2. **La barricade.** Sous la galerie, trois portes : « Neuve », « Abîmée », « Cassée » (du point de départ, un pilier cache l'étiquette « Neuve » : un pas de côté la découvre). Les deux premières arrêtent le passage et laissent passer les balles ; la troisième se traverse.
3. **Les goules.** Vingt-quatre goules et six goules blindées, plus grosses, à plaques. Elles marchent, se cabrent en jaune avant de frapper (le signal), frappent, meurent quand tu tires dessus. Elles sont basses : de près, vise vers le sol, un tir à l'horizontale passe au-dessus.
4. **Les sons.** Tire au pistolet et au fusil à pompe, et change de son avec V : trois enregistrements par arme.
5. **Les mesures.** Échap, puis « Mesurer les images en retard (30 s) », sans changer d'onglet. À refaire dans chaque traitement : reprends, appuie sur 1, 2 ou 3, Échap, mesure. Les trois résultats restent affichés, avec le poids de l'échantillon.

## Ce que tu dois me dire

Les lettres A, B, C désignent à la fois les traitements et les sons : réponds « traitement B », « pistolet A ».

1. Quel traitement pour tout le jeu : A, B ou C ? Si tu en choisis un, recopie cette phrase : **« Je choisis le traitement … et j'accepte que le jeu fini ressemble à ça. »**
2. La brume cache-t-elle assez le fond de la rue : oui / non ? Vois-tu encore la silhouette des immeubles au-delà, et est-ce ce que tu veux : oui / non ?
3. Distingues-tu les trois états de la barricade depuis le départ : oui / non ? Et du milieu de la rue, en face de chaque porte : oui / non ?
4. La goule te convient-elle : oui / non ? La goule blindée : oui / non ?
5. Acceptes-tu qu'elle soit basse et ramassée (0,8 m de haut, 1,4 m pour la blindée), à la taille qu'elle a dans les règles du jeu : oui / non ?
6. Cabrée pendant le signal, elle dépasse cette taille (1,4 m, et 2,4 m pour la blindée) et les balles traversent ce qui dépasse. L'acceptes-tu : oui / non ?
7. Le signal se lit-il : oui / non ? Les goules se détachent-elles du décor dans le traitement que tu choisis : oui / non ?
8. Quel son pour le pistolet : A, B, C ou aucun ? Pour le fusil à pompe : A, B, C ou aucun ?
9. Tes trois chiffres d'images en retard, un par traitement (recopie les lignes affichées). Si le traitement que tu préfères dépasse 5 %, dis-le : je l'allège, ou je te propose le suivant.
10. Devines-tu d'où vient un élément (décor, goule, son) : oui, lequel / non ?
11. Les images chutent-elles quand les trente goules sont là : oui / non ?
12. Le prix du changement que tu as demandé (des goules à la place de machines, le son commencé dès maintenant). Rien n'a été jeté. Les goules n'entrent dans le jeu qu'à l'étape 6 : d'ici là, ses ennemis restent des sphères. À l'étape 6, chaque type d'ennemi coûtera environ le double de travail (un corps et ses mouvements, là où une machine n'aurait demandé qu'un corps). Et rien n'est sorti du jeu en échange de la recherche sur les sons. L'acceptes-tu : oui / non ?

## Ce que tu dois savoir

- **Seul le tir des deux armes est fait.** Rechargement, pas, coups des goules, ambiance : la note `docs/recherche/sons-v1.md` dit où les trouver, ils viendront avec le jeu.
- **Origine des sons proposés.** Les six tirs viennent d'une banque donnée au domaine public par ses auteurs (`docs/SONS.md`). Réserve : le site des auteurs est fermé ; cette licence n'a été lue que sur la page d'OpenGameArt, déposée par un administrateur de ce site, pas dans l'archive elle-même. Les enregistrements saturent un peu à l'origine : écoute si cela te gêne.
- **Le tir actuel du jeu est à remplacer.** Le son du pistolet de l'étape 1 (`src/jeu/tir.wav`) a une origine douteuse et il est déjà dans le dépôt public. À remplacer par celui que tu choisis ici avant toute mise en ligne du jeu.
- **Ce qui est du goût, donc à toi.** Teintes, densité de la brume, force des lumières, allure des goules : tout se règle, dis ce qui te gêne.
- **La pluie de C** tombe sur la rue et la ruelle, pas sous la galerie. Les lampes sont peintes dans le décor, elles n'éclairent pas les goules.

## Ce que j'ai vérifié, et ce que je n'ai pas pu juger

- Vérifié : la page s'ouvre sans erreur ; les trois traitements s'affichent et se changent sans rechargement ni déplacement ; les barricades sont à leur porte et suivent les règles de l'étape 2 ; trente goules marchent, signalent, frappent et meurent ; chaque tir joue le bon enregistrement ; le poids (3,4 Mo sur 15, soit 18 à 22 % selon le traitement) ; les images en retard sur la machine du projet : 1,2 à 1,5 % dans les trois traitements (`docs/recherche/mesures-e3.md`).
- Captures prises par l'agent dans son navigateur d'essai (fenêtre en hauteur) : `docs/captures-e3/`.
- Pas pu juger : si c'est beau, si la goule fait peur, si les sons sonnent juste. Je n'entends pas, et je ne vois que des captures fixes. Mon relevé d'images en retard a été pris sans personne devant l'écran : le tien fait foi.
