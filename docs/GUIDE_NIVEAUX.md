# Canton — Guide de conception des niveaux

Jeu de survie à la première personne sous Three.js. Plusieurs décennies après la guerre nucléaire, l’eau contaminée façonne les déplacements dans le vieux Canton.

## 1. Qu’est-ce qui fait une bonne carte ?

1. **Un repère visible.** Dès le départ, montrer une silhouette que le joueur retrouvera aux carrefours, comme la tour de Xiguan.
2. **Des choix lisibles.** Avant chaque bifurcation importante, donner un indice du risque. À Xiguan, le joueur voit l’eau du marché et les planches fragiles des balcons.
3. **Une hauteur utile.** Depuis un étage, permettre de repérer une sortie, de surveiller une menace ou de contourner un obstacle.
4. **Un rythme varié.** Alterner passages étroits, espaces ouverts et endroits où reprendre son souffle. Après une traversée dangereuse, offrir un abri pour préparer la suite.
5. **Un retour qui évolue.** Relier les chemins en boucle. Récompenser un détour par une action durable, comme vider la halle avant de revenir chargé.

## 2. Style graphique — Réalisme rétro

- **Volumes** — Proportions crédibles, silhouettes franches, façades modulaires. Réserver les détails aux objets proches du joueur.
- **Matières** — Textures sobres et réutilisables. Ajouter localement coulures, suie, rouille et traces de crue.
- **Couleurs** — Vert jade désaturé, gris béton, noir charbon et lumière ivoire. Réserver l’orange vif aux interactions, aux dangers et aux repères importants.
- **Lumière** — Ciel couvert, ombres profondes, brume verte au loin. Privilégier l’éclairage précalculé et les reflets localisés. Pas de contours BD ni de tramage visible.

## 3. Environnement — Canton après la guerre

- **Identité locale** — Arcades des maisons traditionnelles *qilou*, volets de bois, marchés couverts, canaux et racines de banians.
- **Climat** — Chaleur humide, flaques stagnantes, mousse au pied des murs et végétation dans les fissures. Aucune neige.
- **Destruction** — Distinguer le souffle initial, qui a éventré les étages, des décennies d’abandon, qui ont rongé les structures.
- **Présence humaine** — Donner à chaque lieu une trace de vie interrompue. Du linge pend encore au-dessus du marché désert.

**Premier test dans Three.js** — Avec des volumes simples, vérifier sans mini-carte que le joueur retrouve son objectif, comprend les deux chemins et perçoit l’effet de son détour.

![Xiguan — plan des parcours et quatre vues à hauteur de joueur](Canton-Xiguan.png)
