# Canton — Guide de conception des niveaux

Jeu de survie à la première personne sous Three.js. Plusieurs décennies après la guerre nucléaire, dans le vieux Canton. Annexe du cahier des charges, alignée le 2026-12-24 sur le plan V3 du porteur, `carte/Xiguan.md`, qui fait foi pour la forme de la carte : le canal borde le quartier, la pluie et les flaques font l’ambiance, l’eau ne décide pas des trajets.

## 1. Qu’est-ce qui fait une bonne carte ?

1. **Un repère par lieu.** Donner à chaque lieu une silhouette que le joueur reconnaît depuis les carrefours : la grue du quai, le banian de la cour, la bannière du marché, le linge des logis.
2. **Des choix lisibles.** Avant chaque bifurcation importante, donner un indice du risque. À Xiguan, depuis la place, le joueur voit l’escalier A du marché et le pont de l’auberge ; une barricade abîmée se lit de loin.
3. **Une hauteur utile.** Depuis un étage, permettre de repérer une sortie, de surveiller une menace ou de contourner un obstacle.
4. **Un rythme varié.** Alterner passages étroits, espaces ouverts et endroits où reprendre son souffle. Après une traversée dangereuse, offrir un abri pour préparer la suite.
5. **Un retour qui évolue.** Relier les chemins en boucle. Récompenser un détour par une action durable, comme relever une barricade avant de revenir chargé. Aucun cul-de-sac, aucun couloir forcé de plus de 10 m sans autre issue.

## 2. Style graphique — Réalisme rétro

- **Volumes** — Proportions crédibles, silhouettes franches, façades modulaires. Réserver les détails aux objets proches du joueur.
- **Matières** — Textures sobres et réutilisables. Ajouter localement coulures, suie, rouille et traces de crue.
- **Couleurs** — Vert jade désaturé, gris béton, noir charbon et lumière ivoire. Réserver l’orange vif aux interactions et aux dangers.
- **Lumière** — Ciel couvert, ombres profondes, brume verte au loin. Privilégier l’éclairage précalculé et les reflets localisés. Pas de contours BD ni de tramage visible.

## 3. Environnement — Canton après la guerre

- **Identité locale** — Arcades des maisons traditionnelles *qilou*, volets de bois, marchés couverts, canaux et racines de banians.
- **Climat** — Chaleur humide, flaques stagnantes, mousse au pied des murs et végétation dans les fissures. Aucune neige.
- **Destruction** — Distinguer le souffle initial, qui a éventré les étages, des décennies d’abandon, qui ont rongé les structures.
- **Présence humaine** — Donner à chaque lieu une trace de vie interrompue. Du linge pend encore au-dessus de la cour déserte.

## 4. Emplacements de construction

- **Prévus par la carte.** On ne construit que sur un emplacement : une fenêtre, un passage, une baie, un socle. Le plan V3 en propose trois pour le quartier : tourelle sur la terrasse B, fenêtre barricadable des logis C, mur à la baie de livraison D. Ceux de l’arène de E2 sont dans sa spec.
- **Reconnaissables sans aide.** Proposition de l’auteur, à valider par le porteur à E2 : un emplacement vide se voit à son cadre au sol et sur les montants, dans l’orange réservé aux interactions ; une construction montre son état, intacte, abîmée ou détruite.
- **Jamais une position invincible.** Chaque emplacement a son risque après rupture, comme dans le tableau du plan ; aucun ne ferme le seul accès d’un lieu.

**Premier test dans Three.js** — Celui du plan V3 : construire en volumes simples la place, l’escalier A, le pont de l’auberge et l’escalier B ; descendre dans la rue, repasser sous le même pont et revenir au marché sans interface.
