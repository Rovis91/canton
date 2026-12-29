# Canton — l'époque : d'où vient chaque objet

À lire avant de fabriquer quoi que ce soit : décor, objet, arme, vêtement de goule, son. Ce fichier dit la règle des décors, ce qui existait à Canton à la fin des années 50, ce qui n'existait pas, et ce qui est arrivé depuis. L'histoire elle-même : `HISTOIRE.md`. La fiche des objets déjà fabriqués : `OBJETS_3D.md`.

## La règle des décors

**Chaque chose a une raison d'être.** Objet, trace, dégât, plante, lumière, brume : avant de la poser, on sait d'où elle vient et pourquoi elle est là. Sinon, on ne la pose pas. Les mots du porteur : « il faut réfléchir à d'où vient cet objet et pourquoi il est là. Que ce soit des raisons d'avant la guerre ou après la guerre ».

| Temps | Question | Ses exemples |
|---|---|---|
| **Avant** | Comment le quartier fonctionnait ? Qui vivait et travaillait ici ? | Des couteaux par terre : l'étal d'un poissonnier |
| **Pendant** | Que s'est-il passé ici pendant la guerre et les bombardements ? | Une voiture : quelqu'un s'est garé là pour fuir |
| **Après** | Qu'ont fait les survivants, puis le temps et la nature ? | La végétation : elle a muté et repris ses droits |

**Une ligne par objet**, ou par groupe d'objets de même raison, dans la spec ou le ticket : `quoi · où · de quel temps · pourquoi là`. Exemple : `couteaux par terre · halle aux poissons, au pied d'un étal · avant · l'étal d'un poissonnier`. Le sceptique refuse un décor dont un objet n'a pas sa ligne, ou dont la raison vaudrait pour n'importe quel endroit (« c'est la guerre »).

**Comment s'en servir.** (1) Cherche l'objet dans le catalogue (§ 4) ou dans les objets venus après (§ 5). (2) S'il y est, recopie sa ligne en l'adaptant au lieu. (3) S'il n'y est pas, vérifie qu'il n'est pas interdit (§ 6) et donne-lui sa ligne. (4) Un nom, une marque, une inscription : § 3 « L'écriture » et § 6. (5) Les modèles réels cités ici donnent une forme et une époque, jamais un nom dans le jeu.

**Fabriquer pour pouvoir changer d'avis.** Modèles et matières sortent de scripts pilotés par des variables : changer l'aspect, c'est bouger une variable et relancer le script.

**Ce que valent les sources.** Chaque fait porte une clef (liste en fin de fichier). `°` : connaissance générale, non vérifiée ; une ligne `°` est une piste, pas une preuve. `prop.` : invention proposée par l'auteur. « Non trouvé » : cherché, rien pour ni contre. Les chroniques locales (《广州市志》, 《荔湾区志》) n'ont pas pu être lues en ligne ; plusieurs sources sont des articles de presse qui les citent.

## 0. Les repères

- **Le calendrier.** L'histoire du jeu quitte l'histoire réelle en 1957 : une guerre commence au loin. Seule avance prise plus tôt : l'atome, maîtrisé quelques années avant l'heure (§ 5, « L'atome »). Bombes sur le port un matin de marché, vers 1959. Le jeu, quarante ans après. `HISTOIRE.md` ne donne pas d'année : celle-ci est un choix de travail (§ 8). Ce que l'année 1958 a réellement apporté à Canton (collecte du métal, cantines communes, commerces passés à l'État [B12, B18]) n'est pas repris, sauf la milice, que la guerre rend plus probable encore.
- **Cinq temps.** La colonne « temps » du catalogue dit quand l'objet a été fait ; quand un second temps l'a déplacé ou abîmé, elle le dit après un point-virgule. « Avant », sans précision : un objet qu'on fabriquait depuis toujours, impossible à dater à l'œil.

| Temps | Dates | Ce qui en vient |
|---|---|---|
| **Avant (ancien)** | avant 1911, fin de l'empire | les grandes maisons, les portes à trois vantaux, les puits, le dallage |
| **Avant (république)** | 1911 à 1949 | les arcades en béton, les enseignes, l'électricité, l'eau de ville, les autobus, les vélos-taxis |
| **Avant (1949-59)** | le régime nouveau | les coopératives, les haut-parleurs, les tickets, les uniformes, les armes de l'armée |
| **Pendant** | deux ans de guerre, le matin des bombes, la crue | le poste de l'armée, les valises, ce qui est cassé, brûlé, envasé |
| **Après** | quarante ans | le pillage, la pourriture, les racines, puis ce qui vient d'en face |

- **Le quartier est un mélange inventé.** Il emprunte au vrai Xiguan ses formes et ses matières. Aucune rue, boutique, maison ou personne réelle n'y figure.

## 1. La vie du quartier en trois temps

### Avant

- **Un faubourg marchand hors les murs.** Xiguan, « la porte de l'ouest », est le quartier des négociants. Ses grandes maisons datent de la fin de l'empire [A6, A3] ; ses rues à arcades, de 1918 à 1933, quand la ville abat ses murailles et perce des avenues [A1, A4, A5].
- **Un quartier bas, au bord de l'eau.** Des bras d'eau le traversent (le « ruisseau de Xiguan », environ 5 km, aujourd'hui couvert) [F2]. Il connaît les crues : en juillet 1915, la ville reste sept jours sous l'eau ; le fleuve monte à 3,48 m, niveau gravé sur un repère du quartier (une hauteur du fleuve, pas une marque sur les murs) ; les habitants réfugiés aux étages y cuisinent, des incendies partent, et la crue fait plus de dix mille morts dans la région [F1]. C'est un deuil réel (§ 7).
- **Un peuple sur l'eau.** À la veille de 1949, plus de 68 000 personnes vivent à Canton sur des bateaux-logis, plus de trente sortes de bateaux, avec des cabanes sur pilotis ; on commence à les reloger à terre en 1956 [C1]. En 1953 on compte 14 534 bateaux, dont 11 211 bateaux-logis et 2 633 jonques de charge [C2]. C'est un groupe longtemps méprisé [C1] : le jeu ne le caricature pas, et aucune goule n'est « des bateaux ».
- **Tout se porte à l'épaule.** Avant 1949 le port travaille surtout « en tirant et en portant » ; les grands portiques n'arrivent que dans les années 60 [C3]. Les jonques apportent sel, grain, charbon, tourteaux, sucre [C2].
- **L'eau.** L'usine des eaux ouvre en 1908 et dessert Xiguan, mais peu de familles ont un robinet : on tire l'eau du puits ou on paie un porteur d'eau [A9]. Quelques dizaines de bornes-fontaines publiques datent de la république [B2].
- **Le feu.** On cuisine au bois : une boutique de bois toutes les quelques rues, les bûches rangées par essence, fendues sur la dalle du seuil ; le bois est rationné de 1954 à 1958, le charbon poussé à partir de 1957, en boulettes roulées à la main [B1]. En 1949, beaucoup de logements s'éclairent encore au pétrole [B3].
- **La rue.** 6 782 vélos-taxis en 1949, le principal transport de personnes ; la grande charrette à bras ne sera interdite qu'en 1966 [C4]. Des autobus à caisse de bois sur châssis de camion américain, certains au charbon de bois [C5]. Les compagnies de taxis sont supprimées après 1949 ; en 1956 il reste deux parcs officiels de quelques dizaines de voitures, surtout des restes d'avant 1949 [C6]. Un vélo coûte deux mois de salaire [C7].
- **Depuis 1949.** Les prêteurs sur gages sont interdits ou passent en gestion mixte entre 1951 et 1954, selon les sources [A7, B14]. En janvier 1956, plus de 16 200 établissements de commerce, de services et de transport de Canton passent en gestion mixte, État et patron [B17] ; les artisans entrent en coopérative vers 1955-1956 [C14]. Les tickets de grain arrivent dans la province le 1ᵉʳ octobre 1955 ; à Canton, le ticket d'achat des habitants est d'abord différé [B7]. Un réseau de haut-parleurs à fil se monte dans tout le pays [A11]. En 1958 tout le monde est versé dans la milice, qui s'exerce souvent avec des fusils de bois [D4].
- **Les bombes, déjà.** Les arcades cessent de se construire avec les bombardements japonais de 1937 [A1] ; la ville est occupée de 1938 à 1945 `°`. Puis, le 3 mars 1950, un raid aérien frappe Huangsha et le fleuve : 259 morts, 347 blessés, 564 bâtiments détruits, près de cent bateaux coulés, selon la chronique de la ville citée par la presse [D6]. Huangsha est la berge de Xiguan : **le lieu réel du raid est celui du jeu**. Après lui viennent les consignes d'alerte [B16], des exercices en 1951 [D6], des caves réparées et des tranchées-abris [B16]. Le jeu n'en reprend ni les chiffres ni les circonstances (§ 7).

### Pendant

La guerre, les bombes, la crue : `HISTOIRE.md`, « Les trois temps ». La vase est grise, irradiée.

Ce que ce temps laisse comme objets : sacs de sable, fil barbelé, caisses de l'armée, un camion, des affiches et une bannière, des tickets, des valises et des ballots, des vitres tombées, des tuiles soufflées, tout ce qui flottait déposé par la crue contre les murs.

### Après

Le pillage, les goules, le départ : `HISTOIRE.md`, « Les trois temps ». Ensuite, quarante ans : le bois tendre pourrit, le fer rouille, les tuiles glissent, les banians prennent les murs.

## 2. Lieu par lieu

Les lieux sont ceux de `carte/Xiguan.json`. Ce qu'était chaque lieu est une proposition de l'auteur, bâtie sur le § 1 : le plan ne donne que les noms. Rien ici ne demande de changer la forme de la carte.

| Lieu (plan) | Avant | Ce qui lui est arrivé | Ce qu'on y trouve maintenant |
|---|---|---|---|
| **Canal** (bord nord) | Un bras d'eau bordé de granit, des marches qui descendent à l'eau, des bateaux-logis serrés bord à bord | Les bateaux sont partis les premiers ; le souffle a remonté le canal ; la crue en est sortie | L'eau à son niveau de toujours, la brume, l'autre rive ; quelques coques pourries prises dans la vase, hors d'usage |
| **Quai** | Le déchargement des jonques : planches de passerelle, porteurs à la perche, une grue, des bornes d'amarrage | Le poste de l'armée s'y installe ; le matin des bombes, la foule y reste bloquée avec ses bagages | La grue, qui tient le câble ; le panier ; les sacs de sable crevés du poste ; des valises ; des caisses jamais rentrées |
| **Entrepôt** | Le magasin d'un négociant, devenu magasin d'État : riz, sel, sucre, tourteaux, pétrole lampant | Réquisitionné pendant la guerre, puis pillé | Baie de manutention ; palan au quai ; caisses de l'armée ouvertes ; fûts ; sacs de jute réduits à leur trace |
| **Toit-terrasse** (sur l'entrepôt) | Une aire de séchage : nattes, claies, jarres | Le souffle a balayé ce qui était léger | Jarres cassées, claies pourries, herbes ; la vue sur le canal |
| **Halle aux poissons** | La vente en gros du poisson débarqué : baquets de bois, balances à fléau, billots, carreaux de faïence | Quittée en plein marché ; la crue y a laissé le plus de vase | Étals carrelés, couteaux dans la vase sèche, baquets disjoints, paniers pourris |
| **Ateliers** | Des artisans du cuivre battu, réunis en coopérative : enclumes, maillets, feuilles de cuivre | Vidés par les pillards : le métal se revend | Établis nus, fermetures forcées, chutes de cuivre vert-de-grisées, une forge froide |
| **Logements** et **logements hauts** | Des maisons étroites et profondes, une famille par pièce : porte à trois vantaux, cuisine au bois au fond, autel des ancêtres | Portes forcées ; certaines murées par les familles (le bol devant, `HISTOIRE.md`) | Lits de planches, moustiquaires en lambeaux, bassines d'émail, socques, l'autel renversé |
| **Cour au banian** | La cour commune : le puits, la lessive, une table de pierre sous l'arbre ; la milice s'y exerçait | Le linge est resté sur ses perches | Le banian qui avale une fenêtre ; le puits ; la table et ses tabourets de pierre ; des fusils de bois dans un râtelier |
| **Restaurant** | Une maison de thé : théières de grosse porcelaine, paniers à vapeur de bambou, tables rondes | Quitté d'un coup, puis pillé | Tables et tabourets renversés, fourneau de brique, vaisselle cassée, un boulier au comptoir |
| **Marché couvert** | La halle : légumes, viande, volaille en cages de bambou au sol | La verrière crevée par le souffle ; la bannière des récoltes est du temps de la guerre | Comptoirs vides, billots, crochets, verre au sol, fougères |
| **Mezzanine** | Les marchands de sec : riz, haricots, herbes, tissus, loin de l'humidité | Épargnée par la crue, pas par le pillage | Coffres à riz ouverts, mesures de bois, balances ; rien de mouillé : la crue n'est pas montée là |
| **Place du marché** | Le marché de plein air, les colporteurs, le point d'eau, le haut-parleur sur son poteau, le tableau des avis | Le pillage ; la pompe condamnée | La pompe au bol barré ; les étals aux auvents pourris ; le poteau penché, son pavillon de tôle ; un vélo |
| **Auberge** et **auberge haute** | Une auberge de bateliers et de marchands de passage | Les voyageurs sont partis sans leurs malles | Tableau de clefs, malles de bois et de cuir, lits de planches, thermos |
| **Terrasse** (sur la rue du canal) | Le séchoir de l'auberge et son coin frais du soir | Le souffle a tordu le garde-corps du côté du port | Perches à linge, chaises de bambou effondrées |
| **Rue du canal** | Une rue à arcades : herboristerie, ancienne boutique de prêteur sur gages, marchand de riz | Un étage éventré ; une voiture laissée là | Gravats de brique grise, enseignes pendantes, le meuble à tiroirs de l'herboriste |
| **Balcon** | Remplacé par une planche vers la mezzanine | — | Une planche neuve, donc venue d'en face (§ 5) |

Ce que les braises y font encore marcher, ou n'y font plus marcher, est au § 5, « L'atome ».

## 3. À quoi ressemblaient les bâtiments

### Trois sortes de maisons

| Type | Quand | Forme | Où dans le quartier |
|---|---|---|---|
| **Boutique à arcade** | 1918 à 1933 ; interdite ensuite sur certaines rues [A1, A5] | Rez-de-chaussée en retrait, le trottoir couvert par l'étage porté sur des piliers. Arcade profonde de 3 à 4,6 m [A5 ; A4 dit 2 à 3 m]. Piliers et poutres en béton armé, jusqu'à cinq étages permis [A5] ; exemples réels à trois et quatre étages [A1]. Largeur d'une travée : non trouvée pour Canton ; moins de 5 m à Hong Kong, limitée par la longueur des solives de sapin [A5] | Rue du canal, façade du marché, auberge |
| **Maison étroite et profonde** (« maison-tube ») | XIXᵉ siècle et après [A3] | 4 à 5 m de large, plus de 20 m de profondeur, presque sans fenêtre sur l'extérieur [A3] ; la lumière vient de petites cours intérieures `°`. Les reconstructions d'après 1911 ont deux ou trois étages et des fenêtres à chaque niveau [A2] | Logements, ateliers |
| **Grande maison de négociant** | Fin de l'empire [A6, A3] | Trois travées de front, 30 à 40 m de profondeur [A2] | Aucune sur le plan ; une seule façade peut border la cour au banian |

Le vrai quartier avait aussi des **tours de prêteur sur gages**, hautes de 20 à 30 m [A7, source faible]. Le plan n'en a pas, et le projet a sorti « la tour » (`DECISIONS.md`, 2026-12-24) : on n'en construit pas. Il reste une boutique de prêteur ordinaire, sous l'arcade.

### Matières et détails

- **Murs** : pied de granit, puis brique grise polie à joints fins, encadrement de porte en granit [A2, A6]. Les façades à arcade sont enduites : enduit lavé à gravillons, moulures, parfois un fronton [A1, A4]. Peu de couleur : gris de brique, gris d'enduit, bois sombre.
- **Porte à trois vantaux** (maisons) : dehors une demi-porte basse ; puis une grille coulissante de gros barreaux de bois horizontaux, en nombre impair, sur un rail ; puis la vraie porte, épaisse [A2, A6]. Elle laisse passer l'air sans laisser entrer.
- **Fenêtres** : croisées de bois à petits carreaux de verre de couleur (rouge, jaune, vert, bleu), verre gravé [A8, A2] ; grilles de fer forgé à motifs [A3]. Fenêtres à écailles d'huître : non trouvées dans le quartier.
- **Sol des rues** : dalles de granit posées en long : onze de large pour une grande rue, cinq pour une rue, trois pour une ruelle [A3].
- **Toits** : tuiles de terre cuite sur les maisons, toits-terrasses sur les arcades en béton `°`. Non trouvé.
- **Fermeture des boutiques** : non trouvée. Pistes `°` : des planches de devanture glissées une à une dans une rainure, ou une grille de fer pliante. Le rideau de fer roulant n'est ni confirmé ni exclu (§ 7).
- **Enseignes** : planches de bois encadrées, caractères peints ; quelques vieilles bannières de toile ont survécu jusqu'aux années 50 [B13]. Elles pendent sous l'arcade et aux piliers [A5].
- **Poteaux, lampes de rue, bouches d'incendie, boîtes aux lettres** : rien trouvé de daté pour Canton. Poteaux de bois à isolateurs de porcelaine et ampoule sous abat-jour d'émail : `°`. Ne pas inventer de boîte aux lettres.

### L'écriture

- **Caractères traditionnels sur toutes les enseignes.** Le premier lot de caractères simplifiés entre en usage le 1ᵉʳ février 1956 [A10]. Le texte qui range les caractères variants, en vigueur le même jour, vaut pour les journaux, les revues et les livres, et dit que les noms de boutique existants ne sont pas concernés [A12]. À quelle vitesse les enseignes ont changé : non trouvé. Règle pour le jeu : traditionnel partout.
- **Sens de lecture.** Vertical, de haut en bas ; ou horizontal **de droite à gauche**, qui persiste sur les enseignes `°`. L'horizontal de gauche à droite arrive par les journaux en 1955-1956 [A13] : le réserver à ce qui date du régime nouveau (bannière, plaque de coopérative).
- **Chiffres.** Sur une enseigne ou un prix, des chiffres chinois. Les chiffres arabes existaient (monnaie, plaques de véhicules) : ils sont permis sur le matériel de l'armée, peints au pochoir, et nulle part ailleurs.
- **Ce qu'on écrit.** Des mots de métier, jamais un nom de maison. Le chinois du jeu n'est pas relu (`DECISIONS.md`) : s'en tenir à cette liste. Sur une enseigne horizontale, on **peint** la troisième colonne ; elle se **lit** de droite à gauche, comme la première.

| Mot (sens moderne, ou vertical de haut en bas) | Sens | Peint sur une enseigne horizontale | Où |
|---|---|---|---|
| 米 | riz | 米 | mezzanine, rue du canal |
| 茶樓 | maison de thé | 樓茶 | restaurant |
| 藥 · 涼茶 | remèdes · tisane | 藥 · 茶涼 | herboristerie, rue du canal |
| 押 | prêt sur gage | 押 | boutique du prêteur, rue du canal (enseigne déjà vieille en 1959) [A7] |
| 魚欄 · 鮮魚 | vente du poisson en gros · poisson frais | 欄魚 · 魚鮮 | halle aux poissons |
| 客棧 | auberge | 棧客 | auberge |
| 銅器 | cuivres | 器銅 | ateliers |
| 鹽 · 柴炭 · 雜貨 | sel · bois et charbon · bazar | 鹽 · 炭柴 · 貨雜 | entrepôt, place |
| 合作社 | coopérative | 合作社 (gauche à droite : régime nouveau) | ateliers |
| 公私合營 | gestion mixte, État et patron | 公私合營 (idem) | petite plaque près d'une vieille enseigne ; la forme de ces plaques à Canton n'a pas été trouvée |

Aucune lettre latine (§ 6).

## 4. Catalogue des objets d'époque

Colonnes : `quoi (et sa forme) · où · de quel temps · pourquoi là`, puis la source. « Où » nomme un lieu du plan : la même ligne ne vaut pas ailleurs sans une autre raison.

### La rue

| Quoi | Où | Temps | Pourquoi là | Src |
|---|---|---|---|---|
| Dalles de granit en long, 3, 5 ou 11 de large | les rues, le quai | avant (ancien) ; fendues pendant | le pavage du quartier ; fendues sous un mur tombé | A3 |
| Puits commun à margelle de granit | cour au banian | avant (ancien) | l'eau de la cour : peu de robinets | A9 |
| Point d'eau de la place : « la pompe » de `HISTOIRE.md` | place du marché | avant (république) ; condamné après | l'eau du marché ; porte le bol barré. Forme : une borne-fontaine de fonte | A9, B2 |
| Seaux de bois cerclés et palanche de porteur d'eau | cour au banian, près du puits | avant | on payait un porteur pour monter l'eau aux étages | A9 |
| Poteau de bois, isolateurs de porcelaine, fils | devant les boutiques de la rue du canal | avant (république) ; penché pendant | le courant des boutiques | ° |
| Haut-parleur à pavillon de tôle, sur un poteau ou au mur | place du marché ; les autres : `HISTOIRE.md`, « Les objets de l'atome » | avant (1949-59) | la voix de l'État, par fil : discours, consignes, musique d'attente | A11 |
| Bancs de pierre : une dalle sur deux blocs | place du marché, devant le haut-parleur | avant | pour écouter ; trop lourds pour la crue | prop. |
| Clefs de fer, une planche à clous | place du marché, sous le tableau des avis | après | `HISTOIRE.md`, « Les clefs » | prop. |
| Estrade de granit, mur aux impacts, pieux sciés, galets | place | avant ; pendant ; après | `HISTOIRE.md`, « Les condamnés » | prop. |
| Radio, plan, fusils, casques, mitrailleuse, lits, tente | auberge, étage | après | `HISTOIRE.md`, « Auberge » | prop. |
| Squelettes en habits | partout | pendant, après | `HISTOIRE.md`, « Des squelettes » | prop. |
| Table de tri : planches, tréteaux | partout | après | les sonneurs y triaient, dos au mur | prop. |
| Égout boulonné, porte barrée | quai, rue, cour, place | pendant | `HISTOIRE.md`, « Accès scellés » | prop. |
| Tableau noir des avis, sur un mur | place du marché, mur du marché couvert | avant (1949-59) | les consignes du quartier, dont celles d'alerte | ° |
| Enseignes de bois encadrées, verticales | sous les arcades, rue du canal | avant (république) | une par boutique ; délavées, certaines tombées | A5, B13 |
| Auvent de toile sur perches de bambou | place du marché | avant | l'ombre des étals de plein air ; pourri | ° |
| Table et tabourets de pierre | cour au banian | avant (ancien) | les anciens y jouaient aux échecs sous l'arbre | ° |
| Paniers de bambou tressé, ronds, à deux anses de corde | place du marché, au pied des étals | avant | la charge d'un colporteur venu vendre, deux par perche | ° |
| Perches de porteur, en bambou | quai, au pied des planches de passerelle ; pendues haut au mur de l'entrepôt | avant ; lâchées pendant | posées là par les porteurs du déchargement, le matin des bombes | C3, ° pour la forme |
| Grande corbeille à ordures en bambou | place du marché | avant ; renversée après | les déchets du marché ; renversées par les pillards | ° |
| Échafaudage de bambou lié | une façade de la rue du canal | avant | une réfection jamais finie | B (rue), ° |
| Bûches rangées par essence, billot et hachoir | seuil des logements ; une boutique de la place | avant | on cuisinait au bois, fendu sur la dalle du seuil | B1 |
| Sacs de sable en jute | quai, au poste | pendant | le poste de l'armée ; crevés, le sable en tas | prop. |
| Fil barbelé sur piquets de bois | quai, côté ville | pendant | fermer le quai à la foule | prop. |
| Caisse scellée de l'armée : orange, à barres rouges (ce qui tire) ou vertes (soins) | logements, auberge, toit de l'entrepôt | pendant ; montée après | réserves au sec ; minées, jamais pillées | prop. |
| Jarre d'eau à boire et son bol d'émail à chaîne, marmite de cantine en fonte, balance de bois à fléau, abat-jour de tôle émaillée, traits de crue gravés dans le granit, chaise haute de bambou | marché couvert | avant, pendant ; jarre brisée après | `HISTOIRE.md`, « Les scènes du marché couvert » | ° |
| Affiche de la sentinelle, bannière des récoltes | arcade de la cour ; marché couvert | pendant | `HISTOIRE.md` et le plan ; dessins inventés, sans slogan réel | prop. |
| Gravats de brique grise, d'enduit et de poutres | sous chaque façade ouverte | pendant | le mur qui manque au-dessus | A2 |

### Le commerce

| Quoi | Où | Temps | Pourquoi là | Src |
|---|---|---|---|---|
| Étal maçonné carrelé de faïence blanche | halle aux poissons, marché couvert | avant (république) | se lave à grande eau | ° |
| Billot : tranche de tronc sur trois pieds | halle aux poissons ; étal du boucher, marché couvert | avant | on y coupe le poisson, la viande | ° |
| Couperet large à manche de bois | halle aux poissons, au pied d'un étal | avant ; au sol pendant | lâché par le poissonnier le matin des bombes | ° |
| Balance à fléau : tige de bois graduée, crochet, poids | halle aux poissons, une par étal ; marchand de riz, mezzanine | avant | le poisson et le riz se vendent au poids ; la livre fait seize onces jusqu'en 1959 | B9, ° pour la forme |
| Baquet de bois cerclé | halle aux poissons, quai | avant | le poisson se vendait vivant | ° |
| Cages à volaille en bambou, rondes et basses | marché couvert | avant | la volaille vivante | ° |
| Coffre à riz en bois, mesures de bois | mezzanine | avant | le marchand de riz, au sec | ° |
| Feuilles de lotus séchées, ficelle de paille | marché couvert, étal du boucher | avant | on y emballait la viande | ° |
| Meuble d'herboriste : mur de petits tiroirs à bouton | rue du canal | avant (ancien) ; tiroirs arrachés après | les remèdes ; pillé | ° |
| Deux grandes urnes de cuivre en forme de gourde, une rangée de bols | comptoir de l'herboristerie, rue du canal | avant (ancien) | la tisane vendue au bol ; les urnes ont été volées, il reste leurs socles et les bols | B10 |
| Théière de grosse porcelaine à grandes anses, tasse de terre | restaurant | avant | le thé de la maison de thé | B11 |
| Paniers à vapeur en bambou, empilés | restaurant | avant | les bouchées de la maison de thé | B11, ° pour le bambou |
| Fourneau de brique à grands trous pour les poêles | restaurant | avant | la cuisine | ° |
| Tables rondes, tabourets ronds de bois | restaurant | avant ; renversés pendant | la salle, quittée d'un coup | ° |
| Boulier | comptoir du restaurant, de l'auberge, du marchand de riz | avant | le compte de chaque comptoir | ° |
| Jarres de grès vernissé brun, à couvercle | entrepôt, toit-terrasse | avant | sauce et saumure du négociant, mises à mûrir au soleil | ° |
| Bocaux de verre à couvercle de fer | une boutique de bazar donnant sur la place du marché | avant | bonbons, épices et allumettes vendus au détail | ° |
| Ancienne boutique de prêteur : une travée d'arcade aux fenêtres à barreaux, enseigne 押 | rue du canal | avant (république) ; fermée avant 1955 | l'enseigne était déjà vieille le jour des bombes | A7, B14 |
| Plaque de coopérative | ateliers | avant (1949-59) | les artisans regroupés vers 1955-1956 | C14 |
| Tickets et carnets de rationnement | comptoirs de la mezzanine, au sol | avant (1949-59) et pendant | le grain se vend sur ticket dans la province depuis 1955, et la guerre du jeu l'étend à tout ; dessin inventé | B7 |
| Sacs de jute, caisses de bois clouées | entrepôt, quai | avant | la marchandise du négociant : sel, sucre, riz | C2, ° |

### La maison

| Quoi | Où | Temps | Pourquoi là | Src |
|---|---|---|---|---|
| Porte à trois vantaux | logements | avant (ancien) | l'entrée de chaque maison ; forcée, ou murée | A2 |
| Lit de planches sur tréteaux, natte, moustiquaire | logements, auberge haute | avant | on dort sur une natte, sous un voile | ° |
| Fourneau à bois, bas, en terre ou en brique | fond des logements | avant | la cuisine au bois | B1 |
| Boulettes de charbon mises à sécher sur une planche | seuil des logements | avant (1949-59) | le charbon imposé aux familles de trois et plus depuis 1957 | B1 |
| Bassine et gobelet d'émail | logements, cour au banian | avant (1949-59) | la toilette, là où il n'y a pas d'eau courante | B (résumé) |
| Thermos à enveloppe de bambou tressé ou de tôle | logements, auberge | avant | l'eau bouillie de la journée | ° |
| Lampe à pétrole à verre | logements | avant | beaucoup de logements s'éclairaient encore ainsi | B3 |
| Ampoule nue au bout d'un fil torsadé | boutiques, restaurant | avant (république) | l'éclairage des commerces, au fil de la centrale ; éteinte depuis quarante ans | ° |
| Pot de chambre : seau de bois à couvercle, ou jarre de terre en forme de tour | logements | avant | pas d'égout dans les maisons ; des paysans passaient le vider au soir | B4 |
| Socques : une semelle de bois taillée d'un bloc, une bride de cuir ou de toile clouée `°` ; 26 cm | seuil des logements, cour | avant | la chaussure de tous les jours ; unies pour les hommes, laquées à fleurs pour les femmes | B5, C10, C11 |
| Perches de bambou à linge, passées par les fenêtres | cour au banian, terrasse | avant ; linge pourri pendant | la lessive du matin des bombes | ° |
| Autel des ancêtres : table haute, tablette, brûle-parfum | logements | avant (ancien) | chaque famille en a un ; renversé par les pillards | B6, ° |
| Chaises de bambou | terrasse de l'auberge | avant | on y prenait le frais le soir | ° |
| Mobilier de bois sombre sculpté : table carrée, chaises, guéridons | auberge ; une maison de la cour | avant (ancien) | le salon d'une maison aisée ; emporté ou brisé | B6 |
| Machine à coudre à pédale, bâti de fonte | logements hauts | avant (république) | une couturière à domicile ; trop lourde à voler | ° |
| Cage à oiseau en bambou | restaurant | avant | on amenait son oiseau au thé | ° |
| Malles de bois et de cuir, valises de carton | auberge ; quai | avant ; pendant | les voyageurs ; la fuite | prop. |
| Bouteille de verre à capsule, sans forme ni étiquette connue | restaurant, sous le comptoir | avant (république) | une boisson que la maison de thé servait l'été (prop.) ; on fabrique du soda à Canton depuis 1946 | B19 |
| Bol de faïence | devant une porte murée ; à l'envers et en rangs, devant la pompe | après | les signes de `HISTOIRE.md` | prop. |

### Le port

| Quoi | Où | Temps | Pourquoi là | Src |
|---|---|---|---|---|
| Grue du quai | quai, devant l'entrepôt | avant | sortir des jonques ce qu'un homme ne porte pas. Forme non trouvée ; un moteur est peu probable (§ 7) | ° |
| Bornes d'amarrage de granit ou de fonte | bord du quai | avant (ancien) | on y attachait les bateaux | ° |
| Marches de granit descendant à l'eau | quai | avant (ancien) | on embarquait par là | ° |
| Planches de passerelle | quai, au bord | avant | du bateau au quai, à dos d'homme | C3, ° |
| Restes d'amarres de chanvre ; poutre de bois qui protégeait le granit des coques, entaillée à la hache | bornes devant la grue | pendant | la fuite des bateaux | prop. |
| Porte de bois ficelée, bassine d'émail, couverture | dans la grue, à sept mètres environ | pendant | un refuge, la nuit de la crue ; trop haut pour l'eau et les pillards | prop. |
| Meule de pierre, marmite de fonte fêlée, grosses pierres, grappin de jonque, poids de portefaix, briques liées ; au mur, un trait de chaux par place | pied du mur de l'entrepôt, vers le poste | pendant | garder sa place dans la file ; trop lourd pour la crue, sans valeur pour les pillards | prop. ; C15 |
| Bateau-logis : coque plate, toit de nattes cintré | canal ; coques échouées | avant ; épave après | des familles y vivaient | C1, C2 |
| Jonque de charge à fond plat | canal, une épave | avant ; coulée pendant | sel, grain, charbon | C2 |
| Flotteur de bois d'enfant | quai, au bord de l'eau | avant | les enfants des bateaux le portaient dans le dos ; tombé là où ils s'amarraient, jamais près de l'amarre tranchée | C1 |
| Filets et nasses de bambou | quai, sur les bornes | avant | mis à sécher par les bateliers | ° |
| Palan à chaîne sur une potence | entrepôt, côté quai | avant | monter les sacs à l'étage | ° |
| Diable de bois à deux roues | entrepôt | avant | rouler les sacs de la baie au fond du magasin | ° |
| Crochet à sacs | entrepôt, planté dans une caisse | avant | saisir un sac de jute | ° |
| Fût d'acier de 200 litres | quai | avant et pendant | le gazole des vedettes à moteur, le carburant de l'armée. Présence en Chine vers 1959 non trouvée (§ 7) | C2, ° |
| Estagnon carré en fer-blanc, en caisse de bois par deux | entrepôt | avant | le pétrole des lampes, vendu au détail | ° |

### Les transports

| Quoi | Où | Temps | Pourquoi là | Src |
|---|---|---|---|---|
| Vélo-taxi à trois roues, banquette et capote | devant le poste, quai | avant ; abandonné pendant | le taxi de la ville ; son client n'a pas passé le poste | C4 |
| Triporteur à plateau | devant les ateliers | avant (1949-59) | la livraison de la coopérative ; les premiers datent de 1956 | C4 |
| Grande charrette à bras, deux roues, deux brancards | quai, devant l'entrepôt | avant | tirer du quai au magasin ce qui ne se porte pas | C4 |
| Vélo d'adulte, cadre droit, grandes roues, garde-boue | place du marché | avant | un bien précieux : deux mois de salaire | C7 |
| Camion à capot long et ridelles de bois | quai, au poste | pendant | le camion de l'armée, en panne ce matin-là | C5, ° |
| Berline ronde à quatre portes, sans marque | rue du canal, hors du passage | pendant | une voiture de l'administration prise pour fuir (§ 7) | C6 |
| Autobus | nulle part | — | les rues du quartier sont trop étroites | C5 |

### Les outils

| Quoi | Où | Temps | Pourquoi là | Src |
|---|---|---|---|---|
| Louches, bouilloires, bassines de cuivre battu, inachevées | ateliers | avant ; volées après | ce que le quartier fabriquait ; il n'en reste que des pièces crevées | C9 |
| Enclume, maillets, marteaux, établi et étau | ateliers | avant | battre le cuivre ; l'outil exact n'a pas été trouvé | ° |
| Feuilles et chutes de cuivre | ateliers | avant ; restes après | les pillards ont pris le reste | C9 |
| Forge de brique, soufflet à caisse | ateliers | avant | recuire le métal | ° |
| Fusils d'exercice en bois, râtelier | cour au banian | avant (1949-59) | la milice du quartier s'y exerçait | D4 |
| Lance à pompon rouge, sabre large | cour au banian, au râtelier | avant | l'armement d'une milice sans fusils | D5, D3 |

Un tour à pédale est attesté pour la taille du jade [C8], pas pour le cuivre : à ne poser que si un atelier devient celui d'un tailleur.

### Les vêtements des habitants (les goules)

Les goules sont les habitants d'avant, habillés comme ce matin-là ; le tissu est en lambeaux, déteint, pris dans les plaques.

| Quoi | Qui | Temps | Pourquoi | Src |
|---|---|---|---|---|
| Chemise et pantalon larges de coton sombre, boutonnés devant | les hommes ; la goule de base ; sans manches, échafaudeur, pêcheur | avant | l'habit courant. Couleurs (bleu, gris, noir) et pantalon sans poche : non lus à la source | C10, ° |
| Chemise de femme fermée sur le côté | les femmes ; la sprinteuse | avant | l'habit de femme | C10 |
| Toile sombre et raide teinte au jus d'igname | beaucoup d'habitants du delta, dont les porteurs du quai `°` ; la brute | avant | elle ne craint ni l'eau ni la sueur et ne colle pas à la peau | C10 |
| Tablier de toile | gens du marché ; la goule de base | avant | `HISTOIRE.md` ; non trouvé | ° |
| Chapeau de bambou tressé | gens du marché et du poisson | avant | soleil et pluie ; porté jusque dans les années 80. Forme non lue à la source | C10, ° |
| Socques de bois, chaussures de toile, sandales de paille, pieds nus | tout le monde | avant | la sandale de paille n'a pas été trouvée | C10, C11, ° |
| Chaussure de toile verte à semelle de caoutchouc | miliciens, porteurs | avant (1949-59) | la chaussure de l'armée depuis le début des années 50 | C13 |
| Coussin d'épaule, corde à la taille, gilet rembourré | porteurs du quai ; un gilet et une corde pendus haut au mur de l'entrepôt ; la brute | avant | porter à la perche ; `HISTOIRE.md` en fait aussi l'armure envoyée d'en face | ° |
| Bambou, épervier | échafaudeur ; pêcheur | avant | métiers | prop. |
| Veste à cinq boutons et poches à rabat, grise ou bleue | les employés des bureaux : rares | avant (1949-59) | l'habit de fonction | C11 |
| Tenue de policier : veste blanche, pantalon bleu foncé, casquette plate blanche | un ou deux, au poste | avant (1949-59), modèle de 1955 | sans insigne dans le jeu | C12 |
| Chiffon orange noué | sur chaque goule | après | noué par les leurs ; la peinture l'a raidi et conservé | prop. |

Non trouvé : la coiffure, l'habit des enfants, le porte-bébé, la tenue des miliciens. Non recherché : l'uniforme de l'armée. Aucune goule ne porte le costume d'un groupe particulier (gens des bateaux, minorité).

### Les armes

Dans le jeu, toute arme arrive par le panier (§ 5). La colonne « où » dit où l'arme se trouvait en 1959, donc d'où ceux d'en face la tiennent.

| Quoi | Où, à qui en 1959 | Temps | Pourquoi là | Src |
|---|---|---|---|---|
| **Pistolet** (forme du Type 54) : plat, mince, chien court, 7 ou 8 coups | officiers et policiers du poste, quai | avant (1949-59) | l'arme de service depuis 1954 ; **juste** | D1 |
| **Fusil d'assaut** (forme du Type 56) : boîtier usiné, bois plein, chargeur courbe | soldats du poste ; caisses de l'entrepôt | pendant | adopté en 1956, il arrive dans les régiments à partir de 1959 selon la page chinoise de Wikipédia, qui porte un bandeau de réserve ; **juste, comme arme de l'armée** | D2 |
| **Fusil de chasse à deux canons** côte à côte, deux coups puis rechargement | un garde de l'entrepôt | avant (république) | une arme de chasse importée, d'avant 1949 ; choisi à la place d'un fusil à pompe, dont rien ne montre l'usage en Chine | ° |
| Carabine semi-automatique à magasin fixe, baïonnette-lame repliable (l'autre « Type 56 ») | soldats du poste | pendant | le fusil du soldat ordinaire à partir de 1956 | D2 |
| Vieux fusils à verrou, de plusieurs modèles | milice du quartier, cour au banian | avant | les restes de l'armée passaient à la milice | D4 |
| Pistolet-mitrailleur à crosse de bois (forme du Type 50) | armée, milice | avant (1949-59) | piste pour le pistolet-mitrailleur en option au cahier | D4 |
| **Sulfateuse** : fusil-mitrailleur à plateau rond dessus (idée du DP, dessin propre) | poste de l'armée, quai | pendant | laissée car trop lourde | D4 |
| Fusil artisanal à poudre noire, un coup | un batelier, un habitant | avant (ancien) | plus nombreux que les vrais fusils dans une milice de district en 1953 | D3 |
| **Grenade à manche de bois** (forme du « modèle 51 ») : tête cylindrique de métal, manche de bois creux, capuchon au bout, cordon à tirer dessous ; environ 25 cm ; retard d'environ 3 s | caisses de l'armée, entrepôt | pendant | fabriquée en masse pendant la guerre de Corée, quatre par soldat ; **juste** (réserves sous le tableau) | D7 |

**La grenade, en détail.**

- **Laquelle.** Après 1949, l'armée chinoise fixe un seul modèle à partir de ses grenades à manche d'avant : le « modèle 51 » (51式), produit en masse et envoyé au front de Corée [D7a, D7b]. Le « modèle 67 », le plus connu, date de 1967 : ses chiffres ne valent pas pour nous, même si des pages le disent « utilisé en Corée ».
- **Forme.** Longueur : environ 25 cm [D7a]. Tête de tôle mince, manche de bois creux, capuchon de métal au bout, aucune inscription : c'est un exemplaire chinois de vers 1950, au musée australien de la guerre [D7c]. Diamètres et longueur de la tête : non trouvés, ceux du jeu sont estimés (prop.).
- **Allumage.** On dévisse le capuchon, on tire l'anneau et son cordon, la mèche s'allume par frottement, on lance [D7c, D7d].
- **Délai.** « Environ 3 secondes » pour le modèle 51 [D7a] ; « 3 à 4 secondes » pour les grenades chinoises et nord-coréennes de Corée [D7d]. Dans le jeu : 2,5 s depuis le cordon, plus court que le vrai (porteur), dont une demi-seconde pour le geste.
- **Effet.** Rayon mortel de 7 à 10 m [D7a], 5 à 10 yards, soit 4,5 à 9 m [D7d]. Dans le jeu : 9 m, moins fort au-delà de 3 m.
- **Portées.** Quatre par soldat, dans un sac à quatre poches [D7a] : c'est le nombre proposé pour le joueur.
- **Réserves.** Longueur, délai et rayon du modèle 51 viennent d'un seul article ; le musée rattache la forme à un modèle russe, Wikipédia à un modèle allemand ; son usage à Canton même vers 1959 n'est pas attesté : c'est une déduction.

### Ce qui sonnait, et ne sonne plus

Pour le son : le quartier est silencieux, mais ses matières sont d'époque. Granit sous les pas, socques de bois, bambou, tuile, verre, émail, cuivre, fer, eau. Ni moteur, ni courant, sauf ce qui marche à braise : la musique des haut-parleurs, le claquoir de la tourelle. Lampes et horloge sont muettes. Ce qui faisait le bruit du quartier s'est tu : les voix des haut-parleurs [A11], les cris des colporteurs `°`, le maillet des batteurs de cuivre [C9], le claquoir de bambou du veilleur de nuit `°`.

## 5. Les objets venus après

Rien n'a été fabriqué dans le quartier depuis les bombes. Voici qui y a touché.

| Qui | Quand | Ce qu'ils changent | Comment on le reconnaît |
|---|---|---|---|
| **Les pillards** | les premières semaines | n'apportent rien : tout ce qui s'ouvre est ouvert, sauf les caisses minées, le métal qui se revend a disparu | tiroirs au sol, fermetures forcées, pas un objet de cuivre entier, sauf les lampes, l'horloge et la radio à braise, scellées trop profond dans la brique |
| **L'armée, en partant** | la première année | n'apporte rien non plus : elle laisse sur place ses objets du « pendant » (§ 4) et emporte ce qui roule ; les armes restées dans ses caisses sont passées en face | caisses vides, numéros au pochoir, aucun emblème |
| **Les familles** | la première année | portes murées, bol devant ; la pompe condamnée, des bols retournés devant ; leurs clefs pendues ; le bol barré peint ; les pots où elles ont trempé les chiffons ; la pièce murée à la lampe barrée | de la brique prise aux gravats ; du goudron pour le bol barré (prop.) |
| **Ceux d'en face, par le câble** | de loin en loin, quarante ans | le câble, le panier, sa corde, les kits, ce que tu commandes | **neuf** : le seul bois clair, la seule corde blonde du quartier |
| **Les sonneurs d'avant** | idem | des entailles sur un pilier, des couchages, des bidons roulés là comme pièges, une lampe de l'entrepôt portée à l'auberge, des mailloches raccrochées | vieux bois, mais d'après les bombes : pas de vase dessus, pas de ligne de crue |
| **Le temps** | quarante ans | vase sèche, rouille, mousses, fougères, banians | sous la ligne de crue : vert et sombre ; au-dessus : sec et délavé |

**La règle d'en face.** Sur l'autre rive, on n'a rien inventé. Tout y est refait à la main avec ce qui restait en 1959 : bambou, chanvre, bois, toile, fer de récupération. Donc ni plastique, ni nylon, ni objet d'après 1959 (§ 6). Les piles existaient, mais aucune ne marche après quarante ans sans fabrique, sauf les braises (« L'atome », plus bas), qu'on a gardées sans savoir en refaire.

| Quoi | Où | Pourquoi là | Fait de |
|---|---|---|---|
| Câble | celui du panier va à la grue du quai, celui du sonneur au mur de l'entrepôt | le seul lien avec les tiens | câble d'acier d'un treuil de bateau, récupéré ; rouillé en surface, graissé (prop.) |
| Poulie et harnais | sur le câble | tu es arrivé par là | poulie de bois cerclée de fer, sangle de toile (prop.) |
| Panier | au pied de la grue | commande, paiement, livraison | grand panier rond de bambou, comme ceux des porteurs, marqué d'orange (prop.) |
| Papier de la commande | dans le panier | le porteur : « tu écris sur un petit papier » | un dos de page de vieux livre de comptes, un bout de charbon (prop.) |
| Gong et sa mailloche | estrade de la place | `HISTOIRE.md`, « Intermède, gong » ; la mailloche sert au corps à corps (porteur, 2026-12-26) | bronze terni, 1,4 m, portique laqué ; mailloche de bois à tête de toile (prop.) |
| Lots de bois, ferraille, poudre ; établi | tout le quartier ; restaurant | `HISTOIRE.md`, « Matériaux, atelier » | pris aux ruines, peints d'orange (prop.) |
| Planche aux mailloches | au pied du gong | des sonneurs d'avant y ont raccroché la leur | vieille planche, sept clous, quatre mailloches usées (prop.) |
| Pots d'antirouille, bâton, corde, lambeaux | mur de l'entrepôt, à droite de la grande porte, vue du quai | `HISTOIRE.md`, « Les scènes du quai de la grue » | pots bruns du magasin, peinture séchée, brunie ; toile raidie, orange (prop.) |
| Planches d'un kit de barricade | là où le joueur la pose | des planches neuves, donc venues d'en face | planches sciées à la main, espacées, chevilles ou clous forgés (prop.) |
| Kit de mur | où le joueur le pose | il arrête les corps, les balles et les rayons | deux panneaux de grosses planches chevillées, l'entre-deux rempli de terre et de gravats pris sur place (prop.) |
| Armes commandées | livrées au panier | il n'y en a pas d'autres | celles qui se trouvaient là en 1959, de l'armée surtout, entretenues quarante ans : bois rafistolé, métal poli par l'usage, aucune pièce moderne |
| Munitions | livrées au panier | — | douilles de laiton rechargées, ternes, en paquets de papier ficelés (prop.) |
| Soins | livrés au panier | — | bandes de toile bouillie, flacon de verre à bouchon de liège (prop.) |
| Armure | livrée au panier | `HISTOIRE.md` : le gilet rembourré des porteurs du quai | toile matelassée (prop.) |
| Atouts | livrés au panier | `HISTOIRE.md` : un remède, une sangle, des outils | flacon de verre, sangle de toile, outils de fer forgé (prop.) |
| Grenade | livrée au panier | prise en 1959 dans les caisses de l'armée | grenade à manche de bois (§ 4, « Les armes ») : manche patiné, tête repeinte et rouillée par endroits, cordon refait en chanvre (prop.) |
| Mine | livrée au panier | semée par les soldats autour de leurs réserves, aux étages ; reprise par un sonneur | boîte ronde de tôle kaki, anse de corde, plateau repeint en rouge pour la retrouver (prop.) |
| Cocktail molotov | livré au panier | fait en face avec ce que le quartier a laissé | bouteille de verre sans marque, pétrole des estagnons, mèche de toile grise, pas orange (prop.) |
| Kit de barbelés | où le joueur le pose | le fil du poste du quai, repris | vieux fil enroulé sur du bambou frais (prop.) |
| Grappin du boss | à son bras | pris à une jonque ; il traînait la caisse de ses braises avec | quatre crocs de fer rouillé, une chaîne (prop.) |
| Tourelle, « la vigie » | en kit, où le joueur la pose | `HISTOIRE.md` : elle monte la garde à côté du sonneur | bambou neuf, machines de 1959, une braise (« L'atome ») |
| L'orange | sa liste : `HISTOIRE.md`, règle 6 | une seule couleur pour tout ce qui compte | le minium, la peinture antirouille orange des fers du quai (grue, bornes, garde-corps), dont il restait des pots au magasin (prop.) |

### L'atome : les braises et la vigie

Invention du jeu (prop.) sauf mention contraire.

**La braise.** Une pile atomique : une matière qui reste chaude toute seule, enfermée dans le plomb, et de quoi tirer de cette chaleur un peu de courant. Le nom vient du geste d'ici : on gardait une braise sous la cendre pour rallumer le feu du matin `°`.

- **Vrai et inventé.** Une première pile de ce genre a été construite aux États-Unis en 1954 ; elle donnait moins de deux millièmes de watt [G1]. La Chine lance son programme atomique en 1955, avec l'aide soviétique, et son premier réacteur marche à Pékin en 1958 [G2]. Des piles chinoises en service avant 1959 : inventé, le jeu prend quelques années d'avance.
- **Forme.** Une gourde double, haute comme l'avant-bras : le ventre de plomb gainé de laiton martelé, le col de verre épais et jauni, un bouchon de plomb scellé, un petit cadran d'émail à aiguille. Elle voyage dans une caisse de bois laqué brun, à poignée de corde. Aucun mot, aucun trèfle.
- **Qui.** Un institut de l'intérieur du pays la remplissait et la scellait ; des ateliers du cuivre battaient l'enveloppe.
- **Deux tailles.** La grosse, celle de l'armée, est celle décrite ci-dessus : elle fait tourner une machine. La petite, haute comme la main, est scellée dans le socle d'une lampe, d'une horloge ou d'une radio.
- **Où, avant.** Là où l'État interdisait la panne : la halle aux poissons, l'entrepôt, l'horloge et la radio du marché couvert, la balise du canal ; puis, pendant la guerre, le poste de l'armée sur le quai. Jamais dans une boutique ni un logement. Le courant du quartier, lui, venait de la centrale.
- **Quarante ans après.** Tiède, affaiblie, mais vivante. Personne ne sait en faire ni en recharger une, et l'ouvrir tue. L'armée a emporté celles de son poste ; les petites sont restées scellées aux murs, et depuis la pièce murée personne n'en a plus ouvert. Ceux d'en face ont quelques grosses.
- **Ce qu'elle fait.** Tourner une petite machine, bouger une aiguille, éclairer à peine une salle, faire marcher une radio et ses haut-parleurs, ou leur émetteur. Ni chauffer une pièce, ni penser, ni exploser.

**Ce que les braises font encore marcher.** Les places et ce que chacun raconte sont dans `HISTOIRE.md`, « Les objets de l'atome ». Tout est prop.

| Objet | Forme et matière | Temps |
|---|---|---|
| Lampe à braise | applique de laiton terni sur un socle de fonte scellé dans la brique ; un globe de verre épais et jauni sous une cage de fil ; dedans, un filament gros et peu poussé, qui tient donc quarante ans. Vers 2,8 m, au-dessus de la ligne de crue. Poussière, toiles. Celle de l'auberge est posée, un morceau de brique au socle | avant ; auberge et restaurant, déplacées après |
| Sa lumière | jaune pâle, faible, fixe : au plus un dixième du jour de la rue, un quart à l'établi ; celle de l'auberge, plus forte, éclaire les armes et les munitions autour d'elle. Ni vacillement, ni orange, ni vert, ni bleu | — |
| Balise du canal | mât de fer et de bois au bord de l'eau, la même lampe en haut ; en plein jour, seul son verre se voit éclairé | avant |
| Support vide | le même socle, la cage ouverte, plus de globe ; quatre trous propres si l'armée l'a démonté, la brique arrachée sinon | pendant ou après |
| Coffre du poste | caisse de bois laqué doublée de plomb, le couvercle ouvert, des creux vides en forme de gourde | pendant ; vidé par l'armée |
| Horloge officielle | cadran d'émail blanc, traits sans chiffres, trois aiguilles, cercle de laiton ; celle des secondes avance à vue ; vers sept heures et quart au départ de chaque partie, jamais vers neuf heures quarante-sept (`HISTOIRE.md`, « Ressemblances à surveiller ») ; muette | avant |
| Radio | sur une console de fonte scellée au mur, au-dessus de la ligne de crue ; coffret de bois laqué brun, toile de jute, un seul bouton de laiton, un cadran sans mot ni chiffre. Le joueur n'y touche pas | avant |
| Haut-parleurs | le pavillon de tôle de la place, sur son poteau ou au mur, hors de portée des mains ; un fil de fer `°` file sous la corniche, le cuivre aurait été volé. Un son nasillard et usé, du souffle entre les morceaux ; ni voix d'annonce, ni slogan, ni emblème, ni nom de station | avant |
| Émetteur de secours | jamais vu : loin en amont, une machine seule, à grosses braises. La musique d'attente est gravée sur un fil d'acier en boucle `°`, qui s'use moins qu'un disque | avant |
| Consignes d'alerte | dessins peints sur bois, sans un mot, de la famille des affiches de consignes déjà faites : un ciel, une cloche, des gens qui courent vers un abri | pendant |
| Pièce murée | porte et fenêtre bouchées de brique de récupération, en plusieurs épaisseurs ; une lampe barrée peinte au goudron. Ni bol, ni encens, ni trèfle, ni lueur | après |

**La vigie (la tourelle).** Une machine bricolée : la charpente est faite en face, en bambou ; ce qui compte, calcule, tourne et donne l'énergie est récupéré du monde d'avant.

| Partie | Forme et matière | De quel temps |
|---|---|---|
| La charpente | quatre jambes de bambou et deux ceintures, liées à la corde comme un échafaudage ; un plancher | après : fait en face |
| La sphère | quatre lames de bambou fendu, courbées autour de l'arme ; elle tourne avec elle | après |
| Le claquoir | un petit bambou fendu, sur un bras qui tourne avec la sphère ; les compteurs le font battre : lent au repos, pressé quand une goule approche | après |
| La couronne | grand cercle d'acier à grosses dents de laiton, pris à un canon ; un moteur à bobine de cuivre l'entraîne | pendant : pièce de l'armée |
| La braise | pendue au milieu, sous la couronne | pendant |
| Le poste | radio de bois laqué, dessus arraché, quatre grosses lampes de verre à l'air, éteintes à l'œil ; un cadran sans chiffre | avant |
| Les compteurs | quatre tubes de verre à bouts de laiton, un par lame | pendant |
| L'arme | une arme de l'armée réduite au mécanisme : boîtier, canon, refroidisseur à anneaux d'acier ; derrière, un calculateur à cames | pendant, remontée après |

- **Cotes de départ** (prop., à ajuster en jouant) : 1,50 m de haut, pieds dans un cercle de 1 m ; bouche du canon à 1,25 m du sol, à hauteur de buste ; la tête fait un tour entier et s'incline de 40 degrés vers le haut comme vers le bas.
- **Comment elle vise.** Elle compte la radiation, elle ne voit ni n'entend. Les goules la portent en elles depuis la vase ; le sonneur, qui boit l'eau de pluie, non. La vase au sol, les corps tombés et sa propre braise comptent toujours pareil : elle ne suit que ce qui change, donc ce qui bouge. Une barricade est à claire-voie, les rayons et les balles y passent ; la brique, la terre et les tas du décor les arrêtent.
- **Pourquoi de plus en plus chère.** Chaque vigie prend une grosse braise, et il en reste peu en face. Détruite, elle laisse la sienne intacte.
- **Détruite** : les jambes cassées, la sphère crevée, l'arme tordue ; la braise scellée. Ni explosion, ni fumée verte, ni lueur.

**Ce que l'atome n'autorise pas.** Une arme à rayons ; un écran ; une voix de machine ; une machine qui pense ; une flaque ou un fût qui fuit, une fumée, un objet qui luit sans être une lampe ; une lumière verte, bleue ou orange, ou qui clignote ; une sixième lampe ; une enseigne éclairée ; une braise dans un logement ou une boutique, sauf celle de la pièce murée, qu'on y a apportée, et celles des sonneurs ; une autre machine en marche que celles du tableau et la vigie. La musique du porteur est des années 60, un peu après l'arrêt du quartier (vers 1959) : écart connu, sans date dans le jeu. Les armes à feu restent celles du § 4.

## 6. Interdits

Deux listes, à ne pas confondre : ce qu'on ne trouvait pas là, et ce qui s'y trouvait mais qu'on écarte.

### Ce qu'on ne trouvait pas dans le quartier en 1959

Certaines de ces choses existaient déjà ailleurs dans le monde (le nylon, le réfrigérateur, le ruban adhésif, le chariot élévateur) : aucune n'a de raison d'être dans un quartier populaire de Canton cette année-là.

- **Plastique sous toutes ses formes** : sacs, seaux, bouteilles, bidons, caisses, bâches, tuyaux, chaises, gaines de fil [B15]. À la place : bambou, bois, jute, émail, verre, fer-blanc, grès.
- **Emballages** : canette (la boîte de bière date de 1935 aux États-Unis, celle d'aluminium de 1959 [B15] ; rien trouvé à Canton), brique de carton, film, ruban adhésif, palette, conteneur.
- **Corde et tissu** : nylon, sangle synthétique, jean, tee-shirt imprimé, casquette à longue visière, baskets.
- **Courant et machines** : télévision (la station de Canton n'émet qu'à l'automne 1959 `°`, et personne n'a de poste), antenne, climatiseur, réfrigérateur, caisson lumineux, feu tricolore, moteur sur un établi d'artisan.
- **Rue et chantier** : trolleybus (première ligne le 30 septembre 1960 [C5]), grue à portique, chariot élévateur, parpaing, grillage soudé, cône, ruban de chantier, peinture en bombe.
- **Maison** : la briquette de charbon ronde à trous, sans doute plus tardive à Canton [B1].
- **Armes** : AR-15 (le porteur ; un prototype américain en 1959 `°`) et toute arme d'après 1959 ; plastique, rail, viseur, lampe ou silencieux sur une arme ; boîtier en tôle emboutie sur le fusil d'assaut (1969 selon une source, milieu des années 60 selon une autre [D2]) ; gilet tactique, casque moderne.
- **Signes et sons** : le signe du danger biologique (1966) ; le compteur à crépitement entre les mains d'un civil (celui de la vigie est à l'armée, et frappe un claquoir de bambou) ; la combinaison de protection ; le masque à gaz moderne ; la sirène électronique.

### Ce qui existait, et qu'on écarte quand même

| Quoi | Ce que dit l'époque | Pourquoi on l'écarte |
|---|---|---|
| Bouteille de soda de forme connue, étiquette | Du soda se fabrique à Canton depuis 1946 [B19] | Le porteur (« une bouteille de coca ») ; aucune marque. Une bouteille de verre à capsule, anonyme, reste permise |
| Voiture ou camion américain reconnaissable | Les autobus sont des camions américains recarrossés [C5] ; le parc officiel est fait de restes d'avant 1949 [C6] | Le porteur (« une voiture Ford ») ; aucune marque |
| Néon | Enseignes à Shanghai dès 1926-1927 `°` (rapporté par le sceptique, adresse non notée) ; rien trouvé pour Canton | Plus de courant ; une forme trop liée à d'autres villes |
| Lampe torche, pile ordinaire | Existaient `°` | Aucune ne marche après quarante ans ; seules cinq lampes à braise éclairent (§ 5). La lampe torche est abandonnée (porteur, 2026-12-26). Seule exception pour la pile : la braise (§ 5) |
| Lettres latines, mots anglais | Existaient dans un port de commerce `°` | Choix de l'auteur (§ 8) : le quartier se lit en chinois ; pas d'écriture que le joueur lirait comme un message |
| Chiffres arabes | Monnaie, plaques | Permis seulement sur le matériel de l'armée (§ 3) |
| Le trèfle de la radioactivité | Dessiné en 1946, aux États-Unis `°` | La radiation ne se voit pas ; les seuls signes sont le bol barré, et la lampe barrée sur la pièce murée (`HISTOIRE.md`) |
| Baïonnette pointue repliable du fusil d'assaut | Date non établie : « plus tard » selon une source, un exemplaire de musée daté « vers 1960 » [D2] | Plus sûr sans |

### Ce qui n'est pas de ce lieu

- Les clichés de décor « chinois » : toits à pointes relevées partout, lanternes rouges en guirlandes, dragons, portiques, caractères décoratifs sans sens. Le quartier est gris, de brique et de granit.
- La natte des hommes (abandonnée en 1911), les costumes d'opéra, les fumeries.
- Tout élément japonais, ou d'un quartier chinois d'Occident.
- Sur l'autre rive : rien qui rappelle l'architecture des concessions (`HISTOIRE.md`, « Respect du lieu »).

### Noms, marques, personnes réelles

- **Aucune marque**, d'époque ou non : vélo, machine à coudre, thermos, cigarettes, bière, tisane, pétrole, camion, arme. Pas de logo, pas d'étoile sur la crosse du pistolet, pas de marquage de fabricant.
- **Aucun nom réel de boutique, de maison de thé, de rue, de pont ou de personne.**
- **Aucun portrait de dirigeant, aucun emblème d'État, de parti ou d'armée, aucun slogan historique.** Affiches et bannières sont des dessins inventés.
- **Aucun billet, pièce ou ticket recopié** : ce qui sert d'argent est dessiné par nous.
- **Aucune image de tiers dans le dépôt** : il est public. Les photos d'archives se regardent, elles ne se copient pas.

### Tout objet sans raison

- Déjà écartés : le fût qui luit (« pourquoi il est là ? »), la brume générale (« une solution de facilité »), toute lampe allumée autre que les cinq à braise (§ 5).
- Un objet dont la ligne vaudrait partout (« c'est la guerre », « c'est abandonné »).
- Un signe de vie dans le quartier (`HISTOIRE.md`, règle 5) : feu récent, linge propre, nourriture fraîche.
- De l'orange ailleurs que là où la règle 6 de `HISTOIRE.md` le permet.
- Du bois neuf ou de la corde neuve qui ne viendrait pas d'en face.
- Des crânes en tas, des pendus : rien dans l'histoire ne les explique.

## 7. Cas douteux

### Ce qui clochait avec l'époque, et ce qui a été fait

| Quoi | Ce que dit l'époque | Dans le jeu |
|---|---|---|
| **Voiture** | Plus de taxis ; deux parcs officiels de quelques dizaines de voitures en 1956 [C6]. Rien trouvé sur des voitures de famille | Une voiture de bureau, ronde et sans marque, prise par un cadre pour fuir avec les siens |
| **Vélo** | Un bien d'adulte : deux mois de salaire [C7] | Un vélo d'adulte, pas d'enfant |
| **Chaussures** de la brute | Socques, chaussures de toile [C10, C13] ; pas de bottes | Pieds nus |
| **Poubelles** | Pas de poubelle de rue trouvée | De grandes corbeilles de bambou `°` |
| **Tags** du plan | Pas de peinture en bombe | Le bol barré, les traces des sonneurs, au pinceau ou au charbon |
| **Pompe** de la place | Puits, seaux, porteurs d'eau [A9] ; bornes-fontaines publiques [B2] ; aucune pompe à bras trouvée | Une borne-fontaine de fonte ; on garde le mot « pompe » |

### Ce qui reste à vérifier, faute de source

| Quoi | Ce qu'on sait | Ce que je recommande |
|---|---|---|
| **Grue** du quai | Le port travaille « en tirant et en portant » ; les grands portiques datent des années 60 [C3]. Rien sur les petits quais | Ne rien refaire sur cette seule base ; ni moteur ni cabine |
| **Rideaux de fer** des boutiques | Rien trouvé, ni pour ni contre | Ne pas en fabriquer : planches de devanture ou grille pliante `°` |
| **Bidons** qui explosent | Fût de 200 litres en Chine vers 1959 : rien trouvé | Leur place et leur raison : `HISTOIRE.md`, règle 9 |
| **Épaves** de bateaux dans le canal | Des milliers de bateaux-logis [C1, C2] | Les montrer hors d'usage, pour ne pas suggérer qu'on traverse (porteur : « pas de barque ») |

### Le respect du lieu

Le raid réel du 3 mars 1950 a frappé la berge même où le jeu se passe, un matin, avec des bateaux coulés ; la crue de 1915 a fait plus de dix mille morts dans la région. L'histoire du jeu leur ressemble. Choix du porteur : la garder, « sans date ». Ni l'un ni l'autre n'est cité dans le jeu.

## 8. Décisions prises sans le porteur

Toutes réversibles : chacune tient en une ligne de ce fichier.

1. **L'année des bombes** : vers 1959, après deux ans de guerre ; l'histoire du jeu quitte la vraie en 1957. Le porteur a dit « les années 50 » ; il fallait une année au plus tard pour trier les objets, et le fusil d'assaut demande 1956 au plus tôt.
2. **Ni emblème, ni portrait, ni slogan réel**, pas même ceux qui seraient exacts pour l'époque : par respect du lieu, et parce que le jeu ne raconte pas un régime.
3. **Les inscriptions** : des mots de métier en caractères traditionnels ; aucune lettre latine.
4. **Ce qu'était chaque lieu** (§ 2) : ateliers du cuivre, maison de thé, auberge de bateliers, entrepôt de négociant.

## Sources

Lues par les agents de recherche, sauf mention « résumé » (vue seulement dans un résumé de recherche, page non ouverte).

**Bâtiments et écriture**
- A1 — Ville de Canton, portail officiel, d'après le Guangzhou Daily, sur les arcades : https://www.gz.gov.cn/zlgz/whgz/content/post_8564096.html
- A2 — idem, sur les grandes maisons de Xiguan : https://www.gz.gov.cn/zlgz/whgz/content/post_9750573.html
- A3 — idem, maisons-tubes, dallage, grilles : https://www.gz.gov.cn/zlgz/whgz/content/post_8161112.html
- A4 — idem, rues à arcades : https://www.gz.gov.cn/zlgz/whgz/jz/index.html
- A5 — David Faure, Journal of East-Asian Urban History 3(1), 2021 : https://koreascience.or.kr/article/JAKO202108149272784.pdf
- A6 — Wikipédia en chinois, « 西關大屋 » : https://zh.wikipedia.org/zh-cn/西關大屋
- A7 — article grand public sur les prêteurs sur gages (source faible) : https://www.huxiu.com/article/3850733.html
- A8 — Our China Story, fenêtres à verres de couleur : https://www.ourchinastory.com/cn/14623
- A9 — eau et puits : https://news.dayoo.com/guangzhou/202509/26/139995_54877768.htm ; https://www.gz.gov.cn/zlgz/whgz/content/post_8622175.html
- A10 — schéma de simplification : https://en.wikipedia.org/wiki/Chinese_Character_Simplification_Scheme
- A11 — Jie Li, Twentieth-Century China 45(1), 2020, résumé seul : https://muse.jhu.edu/article/788115
- A12 — table des caractères variants, 1955 (texte) : https://zh.wikisource.org/wiki/第一批异体字整理表/1955年
- A13 — sens d'écriture : https://www.chinawriter.com.cn/n1/2019/1216/c419387-31507992.html ; https://en.wikipedia.org/wiki/Horizontal_and_vertical_writing_in_East_Asian_scripts

**Objets du quotidien** (« presse » : article de journal de Canton, plusieurs citent la chronique de la ville)
- B1 — bois, charbon (presse) : https://news.sina.com.cn/o/2006-09-23/061210088148s.shtml ; briquette : https://zh.wikipedia.org/zh-cn/蜂窝煤
- B2 — bornes-fontaines : https://www.gzzx.gov.cn/xxyd/gywhyc/202412/t20241217_166487.htm ; puits : http://swj.gz.gov.cn/zzfw/rdxw/content/post_10467374.html
- B3 — éclairage : https://m.thepaper.cn/newsDetail_forward_4570628
- B4 — pots de chambre, vidange (presse, non daté) : https://www.chinanews.com.cn/cul/news/2009/05-31/1712960.shtml
- B5 — socques, Victoria and Albert Museum : https://collections.vam.ac.uk/item/O483053/muji-pair-of-clogs-unknown/
- B6 — mobilier : https://huacheng.gz-cmc.com/pages/2024/01/25/d32f28cf80d64a1fbb95a3c2b9eaacd3.html
- B7 — tickets de grain, journal officiel de la province, 1955 : http://www.gd.gov.cn/zwgk/gongbao/1955/3/content/post_3353448.html
- B9 — poids : https://zh.wikipedia.org/zh-cn/市用制
- B10 — boutique de tisane : https://culture.southcn.com/node_e795da53de/0a968deb0a.shtml
- B11 — maison de thé : https://wglj.gz.gov.cn/ztmb/gzhyn/whgz/content/post_8832957.html
- B12 — restauration passée à l'État en 1958 (presse) : https://news.sina.com.cn/o/2013-03-30/154526689391.shtml
- B13 — enseignes (presse) : https://news.sina.com.cn/o/2005-11-04/14467359914s.shtml
- B14 — prêteurs interdits en 1951 (presse) : https://finance.sina.cn/sa/2010-06-13/detail-ikkntiam5438351.d.html
- B15 — https://en.wikipedia.org/wiki/Plastic_bag ; https://en.wikipedia.org/wiki/Drink_can
- B16 — alertes et abris : http://marxism.cass.cn/ddzg/202405/t20240514_5751077.shtml ; https://news.sina.cn/sa/2013-09-16/detail-ikmyaawa5321888.d.html
- B17 — gestion mixte, janvier 1956 : https://www.gzsqw.org.cn/c/sdfzpc/dej/39669.jhtml
- B18 — collecte du métal, 1958 (presse, un témoin) : https://news.sina.cn/sa/2009-08-10/detail-ikkntian1906917.d.html
- B19 — trouvé par le sceptique, soda à Canton : https://en.wikipedia.org/wiki/Asia_(soft_drink_brand)
- B (rue) — échafaudage : https://en.wikipedia.org/wiki/Bamboo_scaffolding
- B (résumé) — bassine d'émail : https://maoeraobjects.ac.uk/object-biographies/washbasin/

**Port, transports, métiers, vêtements**
- C1 — Ville de Canton, les gens des bateaux (PDF) : https://jyj.gz.gov.cn/attachment/7/7167/7167315/7360593.pdf
- C2 — Yang Haiyuan, 广东党史与文献研究 2022/4 : https://www.gddsw.com.cn/yslt/4220
- C3 — manutention du port : https://www.sohu.com/a/359535722_120297455
- C4 — Archives provinciales du Guangdong, pousse-pousse et vélos-taxis : https://gddazx.southcn.com/node_36aee1a906/308fdfcaa2.shtml
- C5 — autobus : https://ycpai.ycwb.com/ycppad/content/2021-06/07/content_40062752.html ; https://zh.wikipedia.org/wiki/广州巴士
- C6 — voitures et taxis (cite la chronique de la ville) : https://zh.wikipedia.org/zh-hans/广州的士
- C7 — vélos : https://en.wikipedia.org/wiki/Cycling_in_China ; https://news.dayoo.com/guangzhou/201609/30/139995_50273411.htm
- C8 — GIA, taille du jade : https://www.gia.edu/gems-gemology/spring-2020-chinese-jade-carving-evolution
- C9 — Ville de Canton, cuivre battu de Xiguan : https://www.gz.gov.cn/zlgz/whgz/content/post_9363604.html
- C10 — 岭南文史, vêtements et chapeaux : https://www.gdwsw.gov.cn/wsgdlnfw/content/post_22751.html
- C11 — Ville de Canton, socques et veste : https://www.gz.gov.cn/zlgz/whgz/content/post_9636540.html
- C12 — uniformes de police : https://m.thepaper.cn/newsDetail_forward_22746976
- C13 — https://zh.wikipedia.org/wiki/解放鞋
- C14 — coopératives d'artisans (résumé) : https://news.ifeng.com/c/7fdI2dz0kEw
- C15 — garder sa place dans une file avec une brique, un panier ou une tasse ; Shanghai, lu en extrait seulement : https://www.scmp.com/print/article/662342/workers-long-march-middle-class

**Armes** (aucune source propre au Guangdong ; les musées et le Small Arms Survey n'ont pas pu être lus ; plusieurs pages Wikipédia portent un bandeau « sources insuffisantes »)
- D1 — https://en.wikipedia.org/wiki/Type_54_pistol ; https://zh.wikipedia.org/wiki/54式手槍
- D2 — https://modernfirearms.net/en/assault-rifles/china-assault-rifles/type-56-eng/ ; https://modernfirearms.net/en/military-rifles/self-loading-rifles/china-self-loading-rifles/type-56-carbine/ ; https://zh.wikipedia.org/wiki/56式自動步槍 ; https://en.wikipedia.org/wiki/Type_56_assault_rifle ; https://zh.wikipedia.org/wiki/56式半自動步槍 ; https://smallarmsreview.com/?p=29723 ; https://www.awm.gov.au/collection/C236568
- D3 — chronique d'un district du Shandong, 1953 : https://shandong-chorography.org/database/c34/section/3/article/415/index.txt ; https://en.wikipedia.org/wiki/Gun_control_in_China
- D4 — https://en.wikipedia.org/wiki/Militia_(China) ; https://chineseposters.net/themes/peoples-militia ; https://shandong-chorography.org/database/c8a/section/1/article/501/index.txt ; https://en.wikipedia.org/wiki/Hanyang_88 ; https://en.wikipedia.org/wiki/Chiang_Kai-shek_rifle ; https://www.americanrifleman.org/content/communist-small-arms-of-the-korean-war
- D5 — https://chinesemartialstudies.com/2013/03/04/through-a-lens-darkly-8-butterfly-swords-dadaos-and-the-local-militias-of-guangdong-1840-vs-1940/
- D7 — grenade à manche : (a) article d'un spécialiste militaire, repris du site de l'armée chinoise, sans références : https://news.qq.com/rain/a/20201104A0AXPN00 ; (b) série illustrée : https://photo.sina.cn/album_8_60922_32536.htm?ch=8&vt=4&hd=1 ; (c) Australian War Memorial, exemplaire fait en Chine vers 1950 : https://www.awm.gov.au/collection/C153667 ; (d) https://www.koreanwaronline.com/arms/grenchin.htm ; modèle de 1967, écarté : https://en.wikipedia.org/wiki/Type_67_hand_grenade
- D6 — raid du 3 mars 1950 (presse, cite la chronique de la ville) : https://news.sohu.com/20060917/n245381714.shtml

**Crues et canaux**
- F1 — crue de 1915 : https://news.ifeng.com/c/7fpiJPOPYib ; photographies, Université de Bristol : https://hpcbristol.net/visual/FD-s241
- F2 — https://en.wikipedia.org/wiki/Xiguan_Creek

**L'atome** (résumés de recherche du 2026-12-26, pages non ouvertes)
- G1 — première pile à chaleur radioactive, laboratoire Mound, 1954, 1,8 milliwatt : https://nuke.fas.org/space/first.pdf ; https://www.osti.gov/scitech/servlets/purl/4488871
- G2 — programme chinois, aide soviétique, réacteur de Pékin : https://ahf.nuclearmuseum.org/ahf/history/chinese-nuclear-program ; https://nuclearweaponsedproj.mit.edu/1954-1959-soviet-union-aids-china-development-its-nuclear-weapons-program
- G3 — accident de Lia, Géorgie, 2001, deux sources de strontium abandonnées, sans marque : https://www-pub.iaea.org/MTCD/publications/PDF/Pub1660web-81061875.pdf ; https://en.wikipedia.org/wiki/Lia_radiological_accident
