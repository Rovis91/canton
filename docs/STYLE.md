# Le style commun

Un seul fichier de réglages, une seule matière, un seul contrôle, pour tout ce qui se voit : décor, armes, corps. Seule la session « Objets 3D » modifie ces fichiers ; il te manque une matière, une teinte ou un réglage : demande-le-lui.

| Fichier | Rôle |
|---|---|
| `src/style/style.json` | Les réglages : formes, textures, lumière, matière, palette, budgets de poids |
| `src/style/matiere.ts` | La matière commune (`creerMatiere`), l'ombre au sol (`creerOmbre`), le ton final |
| `src/style/images.ts`, `src/style/images/` | Le chargement des images, et les 21 matières |
| `outils/blender/style/` | `corps.py` (habiller un corps), `kit.py` (construire un objet), `cuisson.py` (lumière), `matieres.py` (fabriquer les matières), `glb.py`, `reglages.py` |
| `outils/style.ts` | Le contrôle |
| `src/objets/modeles/sondes.webp`, et `sondes` dans `quartier.json` | La lumière de chaque lieu du quartier, pour ce qui bouge |

## Les règles

- **Formes** : aucune facette visible. Un corps vu de près a 6 000 à 12 000 triangles et des normales lisses ; au-delà de 8 m, une version de 2 000 à 3 500. Quatre corps de près au plus en même temps.
- **Matières** : jamais d'image à soi, sauf le sang et la chair à vif (`outils/sang.py`). On prend une matière et une teinte des listes (les 21 matières sont au complet, une teinte s'ajoute) ; deux matières se rejoignent à une arête, et chaque triangle n'en porte qu'une.
- **Usure** : ce n'est pas peint, c'est un nombre par sommet. La couche du dessous sort toute seule : les plaques sous la peau, la peau sous le coton, la rouille sous la tôle.
- **Dedans et dehors** (porteur, 2026-12-26 : « la luminosité à l'intérieur et à l'extérieur des bâtiments est absolument la même ») : l'image de lumière garde l'écart vrai, une salle reçoit vingt fois moins de jour que la rue. C'est l'œil qui s'habitue (`habituer`, réglage `oeil`) : toute l'image s'éclaircit en 1,4 s quand on entre, jusqu'à 10 fois, et se referme en 0,5 s quand on sort. Aucun matériau ne doit remonter ses propres ombres. Un matériau écrit à part (particules, ciel) prend l'uniforme `oeil` avec `vert`, sinon il est noir. Le soleil qui entre se voit dans la poussière : `creerRayon`, une ouverture par ligne de `rayons` dans `quartier.json`, trouvées par `fabriquer.py`.
- **L'ombre de ce qui casse ou se pose** (porteur, 2026-12-26 : « La lumiere pré calculé passe a travers les barrieres ») : barricades, tourelles, palissades, cloisons et caisses ne sont pas dans l'image de lumière. `src/objets/soleil.ts` dessine leur profondeur vue du soleil, seulement quand l'une change ; le décor et les rayons de soleil y lisent ce qu'elles cachent. On n'ôte que la part du soleil, là où il donnait, et un peu de ciel. Ce qui bouge (goules, armes, bidons) ne la reçoit pas.
- **Gravure** : dans les ombres, des traits de graveur sur le décor, les objets et les corps, plus fins et plus pâles dans le noir ; le clair remonte d'autant. Les corps ont en plus un trait de contour. Tout tient à la surface et ne glisse pas quand on bouge, sauf un peu sur ce que le vent balance (feuilles, linge). Moitié moins forts sur les affiches, absents des reflets et de l'image allégée. Une seule force pour tous, `gravure` dans `style.json` ; 0 : rien n'est calculé.
- **Lumière** : rien en direct, sauf l'éclair d'un tir ou d'une explosion. Ce qui ne bouge pas a sa lumière cuite. Ce qui bouge a une petite image de ses propres creux, multipliée par la lumière du lieu où il se trouve.
- **Orange** : réservé à la liste de `HISTOIRE.md`, règle 6.
- **Lampes à braise** (porteur, 2026-12-26 et 2026-12-29) : rares, là où l'histoire les explique. Jaune pâle, faibles sauf deux plus fortes, à l'établi et à l'avant-poste, fixes, calculées d'avance avec le jour (`allumer`, `cuisson.py` ; réglage `braise`). Rien d'autre ne luit : ni objet, ni flaque, ni fumée, jamais de vert, de bleu ou d'orange.
- **Village flottant** (niveau 2) : même matière, autre heure. Un soleil rouge se couche sur la rivière, face au quai ; ombres violettes, lanternes de papier dans les pièces fermées. Ses écarts : `src/style/style.json`, « village ».
- **Temple** (niveau 3) : la nuit claire, jamais noire. La lune est basse, derrière la ville morte : une brume claire y découpe les ennemis, leurs ombres viennent vers le joueur. Côté vivants, lampions rouges et lanternes chaudes ; l'horizon tiédit au dragon, le jour vient à la victoire. Ses écarts : « temple ».
- **Un objet qu'on va poser** : sa forme en blanc transparent, sans image (`creerFantome`, `matiere.ts`).

## Un corps qui se déforme (peau, tissu)

Dans ton script Blender, une fois le maillage fait, avec une seule couche d'uv dépliée sans recouvrement ni triangle écrasé, et avant de le poser :

```python
sys.path.insert(0, 'outils/blender/style')
from corps import cuire_creux, exporter, habiller

faces = [('peau', 'peau-grise'), ('coton', 'coton-noir'), ...]      # une (matière, teinte) par face
habiller(corps, faces, usure=usures)                                # un nombre, ou un par sommet
cuire_creux(corps, 'src/goules/modeles/goule-base.webp')            # dans la pose de repos
exporter('src/goules/modeles/goule-base.glb', export_animations=True)
```

| Usure | Peau | Coton |
|---|---|---|
| 0 | nue, neuve | neuf |
| 0,1 | quelques plaques | sali |
| 0,2 | un tiers en plaques | sali |
| 0,35 | les trois quarts en plaques | râpé |
| 0,5 et plus | toute en plaques | petits trous |

Cinq matières sont assez fines pour un corps vu de près : `peau`, `plaque`, `coton`, `cheveux`, `acier`. Les autres sont faites pour des murs : le contrôle les refuse au-delà de 5 % de la surface. Le tablier est donc en `coton`, teinte `cuir`, `kaki` ou `drap` ; les cheveux en `cheveux`, le fil dans la hauteur de l'image.

Dans la page :

```ts
const { couches, moyennes } = await chargerCouches(8)               // une fois pour tout le jeu
const sondes = await chargerSondes(urlSondes, quartier.sondes)      // sans elles : un jour neutre venu d'en haut
const matiere = creerMatiere(couches, moyennes, { lumiere: await chargerLumiere(urlCreux), pasUv: 1, sondes, lisse: true })
maillage.material = matiere                                         // squelette compris, rien à ajouter
corps.add(creerOmbre())
```

La lumière est lue au pied du maillage (l'origine de son nœud) : déplace le nœud, pas seulement les os.

## Une arme, un objet tenu

Construis-la avec `kit.py` et écris-la avec `glb.py`, comme `outils/blender/decor/armes.py` et `fabriquer_armes.py`. `tasse=True` range les nombres pour un téléchargement deux à trois fois plus léger ; le fichier se lit alors par `ChargeurDeModeles` (`src/objets/glb.ts`), qui lit aussi les autres. Dans la page, la même matière sans `lisse`, avec `pasUv` lu dans le fichier (`scene.userData.pasUv`).

## Le contrôle

```powershell
node outils/style.ts personnage src/goules/modeles/goule-base.glb
```

Genres : `decor`, `arme`, `personnage`, `personnage-loin`. Il échoue et dit pourquoi : trop ou trop peu de triangles, facettes, matière trop grossière ou étirée, uv écrasées ou qui se recouvrent, normales fausses (nulles, ou les mêmes sur les trois coins de trop de triangles : des corps lissés donnent une normale par sommet), silhouette à grands plats (un vêtement droit passe : seule compte la part de surface plate sur plusieurs triangles de suite, réglage `plates`), image ou matériau à soi, matière hors liste, squelette ou mouvement absent, poids. À mettre dans tes tests :

```ts
expect(controler('personnage', chemin).fautes).toEqual([])
```

Il ne juge ni la beauté, ni la ressemblance, ni la taille du corps, ni combien il y en a à l'écran : cela reste à l'œil, dans la page.

## Ce qui a été mesuré

- Mêmes images de matière, code d'avant et d'après : 12 vues sur 12 identiques au point près. Les images recompressées, qui portent les quatre matières de plus, changent au pire 0,3 % des points de plus de 24 sur 255, et 4 % de plus de 8, sans dérive de teinte.
- Lumière d'un objet qui bouge contre celle du même objet cuit au même endroit, sur ses parties claires : dehors, de 0,94 à 1,4 fois (une jarre à 0,7) ; dans une salle sombre, de 0,5 à 3,7 fois (un établi à 5,5), l'objet cuit ayant en plus l'ombre de ses propres creux.
- Trente corps de 14 100 triangles ajoutent environ 47 ms par image sur le portable du projet (Intel Arc 140T, 2,3 millions de points) : c'est trop, d'où la version de loin.
