# Xiguan — Le marché des passerelles

**Canton fictif · Plan V3 · FPS de survie solo par vagues · Three.js**

Sous la pluie, une banderole promet des récoltes abondantes au-dessus de comptoirs pillés. Depuis la mezzanine, on aperçoit le quai entre deux enseignes. Un bruit de planches qui cèdent oblige à choisir entre la passerelle de l’auberge et l’escalier des logements.

![Concept généré. En haut, le quai et le marché. En bas, la cour au banian et la terrasse de l’auberge.](images/canton.png)

*Direction retenue — réalisme rétro des FPS des années 2000, Canton commerçant des années 1950 et ironie environnementale inspirée de Fallout. La pluie relie les quatre scènes. Chaque lieu garde son propre repère.*

## 01 / Lire le quartier

![Plan V3 en vue oblique. Rez-de-chaussée à gauche, mezzanine et trois passerelles à droite. Les lettres A à D relient les niveaux.](images/plan.png)

**Le plan V3 fait foi pour les connexions.** Les images générées guident les matières, la lumière et le cadrage. L’emprise de 120 × 120 m reste une cible de prototype. Le canal borde le haut du plan.

Avant les frappes, les bateaux livraient les entrepôts du quai. Les porteurs traversaient la rue pour approvisionner la halle. Les clients arrivaient par la place, les familles habitaient derrière les ateliers et l’auberge accueillait les voyageurs. Cette organisation explique les trois espaces ouverts et les liaisons de service.

| Lieu | Ce que le joueur peut faire | Ce qui limite la position |
|---|---|---|
| Quai et halle aux poissons | Voir arriver une vague de loin, contourner les piles de caisses. | Le canal ferme un côté. Les abris interrompent la vue sur les arrivées latérales. |
| Place du marché | Regrouper les poursuivants puis bifurquer vers le restaurant ou la rue. | Les étals décalés empêchent de tirer sur toute la place depuis une porte. |
| Cour au banian | Casser la ligne de vue derrière le tronc, rejoindre les logis ou le restaurant. | Les arcades masquent la prochaine arrivée. |
| Halle et mezzanine | Traverser entre les comptoirs ou surveiller l’escalier depuis le balcon. | Le vide central expose le joueur aux attaques depuis le côté opposé. |

### Deux niveaux, trois traversées

Le marché est indépendant. **Au sol, on passe sous les ponts. À l’étage, on franchit les rues.** Les rues laissent voir le ciel et offrent des échappatoires quand la halle tombe.

- **A → B · Auberge.** Depuis la place, monter l’escalier central A. Suivre la mezzanine à droite, franchir le pont vers la terrasse et redescendre par B. On retrouve la rue sans repasser au milieu de la horde.
- **A → C · Logements.** Rejoindre le balcon ouest, traverser les logis et prendre C vers la cour. Le linge suspendu permet d’identifier la sortie depuis la halle.
- **D → A · Livraisons.** Depuis le quai, entrer dans l’entrepôt, monter par D et traverser le toit-terrasse vers le marché. Prévoir une ancienne ouverture de manutention côté halle pour expliquer ce pont.

### Défendre sans position invincible

Toute la carte est ouverte dès le départ. Le seul objectif est de survivre. Entre les vagues, le joueur dépense une monnaie unique en équipement ou en constructions destructibles sur des emplacements prédéfinis.

| Emplacement proposé | Gain | Risque après rupture |
|---|---|---|
| Tourelle sur la terrasse B | Couvre la passerelle. | L’escalier extérieur reste hors de son axe. |
| Fenêtre barricadable des logis C | Retarde une entrée depuis la cour. | La brèche menace le repli vers le balcon. |
| Mur à la baie de livraison D | Ralentit les assaillants du quai. | Sa chute rouvre l’accès à l’escalier de l’entrepôt. |

**Règle d’IA à prototyper.** Comparer le temps du détour au temps de destruction de l’obstacle. Annoncer la rupture par des impacts, des fissures et un bruit distinct. Présenter le démolisseur seul avant de l’associer aux sprinteurs.

## 02 / Moodboard — De la rue vivante à la ville abandonnée

Les images de cette section sont les références fournies pour le projet. Les photos d’époque guident les usages et les proportions, sans supposer que chaque rue photographiée se situe à Canton.

### La rue commerçante avant les frappes

| Devantures | Enseignes en saillie | Transports et réseaux |
|---|---|---|
| ![Échoppes et étages habités](images/facades.webp) | ![Enseignes perpendiculaires aux façades](images/enseignes.webp) | ![Vélo-taxi, berline et câbles aériens](images/transport.webp) |
| Répéter une travée de boutique sous un logement. Varier les volets et les ferronneries. | Suspendre les panneaux à différentes profondeurs. Laisser un cadre vide après une enseigne arrachée. | Aligner poteaux, fils et lampes sur la rue. Placer un vélo-taxi rouillé près du contrôle du quai. |

**Kit modulaire** — Une travée d’arcade, un angle, une baie à volets, un balcon ajouré, une marquise et trois supports d’enseigne. Les silhouettes doivent rester lisibles depuis la terrasse opposée. Faire relire les inscriptions chinoises avant intégration.

### Le discours officiel et la vie réelle

| Affiche militaire | Composition collective |
|---|---|
| ![Référence de portrait militaire imprimé](images/soldat.webp) | ![Référence de composition rayonnante et hiérarchie des figures](images/propagande.webp) |
| Dans la cour, une sentinelle imprimée protège symboliquement une famille qui dort désormais sous une bâche. | Dans la halle, une récolte triomphante surplombe une balance cassée. Une seule grande bannière, à droite de A. |

Créer des illustrations originales en aplats ocre, charbon et papier jauni. Poser les affiches murales en **décalcomanies** (*decals*), avec bords arrachés et tags ajoutés après coup. Pour la bannière, utiliser une toile en volume avec un masque de découpe (*alpha test*). Les tags varient selon le lieu.

### Fallout — Composer les traces de la catastrophe

| Vie quotidienne interrompue | Matières intérieures |
|---|---|
| ![Pièce administrative devenue dortoir](images/refuge.webp) | ![Enduits décollés et mobilier abîmé](images/interieur.webp) |
| Un matelas, des tiroirs fouillés et des boîtes vides racontent une occupation improvisée. Sous le banian, traduire cette idée avec une bâche, une marmite et un tricycle. | Concentrer l’usure aux pieds des murs et sous les fuites. Sur la terrasse, une chaise renversée et un plateau fendu suffisent. |

| Sols et profondeur | Trace du souffle | Repère singulier |
|---|---|---|
| ![Rue fissurée et silhouettes à contre-jour](images/rue.webp) | ![Chaussée encombrée et structures éventrées](images/frappe.webp) | ![Objet industriel enfoncé dans le sol](images/cratere.webp) |
| Garder les grandes cassures de chaussée. Remplacer la poussière sèche par des flaques dans les creux. | Orienter les dégâts d’une même façade dans une direction cohérente. Garder les décombres hors des issues jouables. | Donner au quai une grue reconnaissable depuis plusieurs rues. Réserver les grandes silhouettes aux lieux utiles. |

## 03 / Recette de rendu Three.js

**Palette de travail** — Charbon `#172321`, jade `#40594F`, béton `#788177`, ciel ivoire `#D0D0B8`, rouille `#915038`. L’orange sodium `#FF792E` attire l’œil sur un signal actif. Les anciennes affiches restent mates et délavées.

| Effet recherché | Mise en œuvre proposée |
|---|---|
| Profondeur humide | Commencer avec `THREE.FogExp2` gris-vert, densité `0.009` si une unité vaut un mètre. Depuis B, vérifier que les ennemis se détachent du fond de rue. |
| Lumière diffuse | Ciel couvert, lumière hémisphérique et une directionnelle. Précalculer les ombres statiques en *lightmaps* avec UV dédiés. Garder les défenses mobiles hors de ces textures. |
| Sol mouillé | Sur `MeshStandardMaterial`, piloter la rugosité par masque. Tester 0,25 dans les flaques et 0,8 sur le béton sec. Utiliser une réflexion d’environnement atténuée. |
| Matières crédibles | Textures répétables de 512 px pour le prototype. Ajouter des coulures localisées, des joints sombres et une ligne de crue commune. Réserver les reliefs géométriques aux cassures visibles de profil. |
| Pluie et verrière | Concentrer les particules autour du joueur. Les masquer sous les toits intacts. Sous la verrière brisée, aligner la pluie, les flaques et les taches de lumière. |
| Cohérence rétro | Étalonnage global par LUT, noirs légèrement verts et hautes lumières peu saturées. Sans contours BD ni tramage visible. Préserver la lisibilité des ennemis dans l’ombre. |
| Budget navigateur | Réutiliser les éléments répétés avec `InstancedMesh`, regrouper les enseignes en atlas et simplifier les façades lointaines avec des niveaux de détail (*LOD*). Mesurer sur la machine cible. |

### Premier test jouable

1. **Construire en volumes simples** la place, A, le pont de l’auberge et B. Descendre dans la rue, repasser sous le même pont et revenir au marché sans interface.
2. **Vérifier le plan complet** avec les collisions. Aucun cul-de-sac naturel, aucune section de couloir forcé de plus de 10 m sans alternative. Tester ensuite la perte de chaque défense.
3. **Rejouer une vague identique** en courant autour du marché, en tenant B puis en défendant D, à budget égal. Comparer vie perdue, dépenses et replis forcés. Si une stratégie domine partout, revoir les accès.

*Statut — Plan conceptuel et références d’ambiance. Les positions de défense, les dimensions et les réglages de rendu restent à valider dans le prototype. Les visuels de référence conservent leurs marques d’origine et servent à l’étude visuelle.*
