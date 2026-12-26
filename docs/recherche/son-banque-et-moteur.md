# Son : la banque et le moteur

- **Question** : où prendre gratuitement tous les bruits de la v1, et comment faire sonner un même bruit autrement selon le lieu, dans un navigateur ?
- **Date** : 2026-12-25. Complète `sons-v1.md` (banques, formats) et `ambiance-lumiere-corps-son.md` § C (montage sonore), sans les refaire.
- **Personne n'a écouté** : les sons ont été choisis sur leur titre, leur description et l'image de leur spectre.

## En bref

1. **Banque : FSD50K**, le jeu de données publié par Freesound. 51 197 sons, dont environ 19 900 en CC0, téléchargeables sans compte. Chaque son retenu est relu sur sa page Freesound.
2. **Tirs : The Free Firearm Sound Library**, déjà dans le projet.
3. **Moteur : Web Audio du navigateur, sans bibliothèque**, avec un calcul du placement écrit à la main (gauche-droite, distance, étouffement) pour qu'il se teste sans navigateur.
4. **Poids** : 2,48 Mo pour tous les candidats, 1,2 Mo après les choix du porteur (2026-12-25), soit moins d'un dixième des 15 Mo.

## Les banques

| Banque | Licence | Accès | Verdict |
|---|---|---|---|
| FSD50K, <https://zenodo.org/records/4060432>, copie son par son <https://huggingface.co/datasets/Fhrozen/FSD50k> | chaque son garde la sienne (CC0, CC BY, CC BY-NC, Sampling+) ; la compilation est CC BY 4.0. Sa page demande d'écrire aux auteurs pour un usage commercial de FSD50K : nous n'utilisons pas le jeu de données, seulement des sons CC0 qu'il contient, dont la licence autorise tout usage ; à relire si le jeu devient commercial | libre, sans compte | **retenue**, sons CC0 seulement |
| Freesound, <https://freesound.org> | CC0, CC BY, CC BY-NC selon le son | fichiers d'origine : compte nécessaire ; pages lisibles, sauf recherche et API | pages lues pour relire les licences ; aucun fichier pris |
| LaSonothèque / BigSoundBank, <https://lasonotheque.org> (Joseph Sardin, enregistre lui-même) | CC0 affiché son par son | son fichier `ai.txt` demande que l'utilisateur télécharge lui-même | **pour le porteur**, liste ci-dessous |
| OpenGameArt, Kenney | CC0 selon les lots | `robots.txt` refuse les robots d'assistance, Claude nommé | rien pris pendant cette recherche ; les deux lots utilisés (tirs, `shotgunsounds.zip`) avaient été pris avant, à la recherche de l'échantillon |
| « The Designer's Choice », Nicholas A. Judy (Internet Archive) | la page dit CC0, le `License.txt` du lot est une licence maison avec usages interdits | libre | **écartée** : les deux se contredisent (règle de `sons-v1.md` § 5) |
| Sons du parc de Yellowstone (NPS), <https://www.nps.gov/yell/learn/photosmultimedia/soundlibrary.htm> | domaine public | libre | pas utilisée ; en réserve pour la nature |

Règles de tri, en plus de la licence : l'auteur dit avoir enregistré lui-même quand il dit quelque chose ; écartés, les extraits de vidéo, les sons faits à partir de ceux d'un autre, ceux créés par un logiciel, et ceux dont la page Freesound a disparu (404) : 402402, 350578, 182898, 182904, 182915. Écarté pour doute sur l'origine malgré un CC0 affiché : 69509, « ruin wind.wav » (format d'ancien fichier de jeu, autres sons du compte aux noms de zones de jeu).

### Ce qui manque, et où le porteur peut le prendre

Rien n'attend ces fichiers : la page d'écoute marche sans eux.

| Quoi | Où | Quoi y prendre |
|---|---|---|
| Un vrai rechargement de pistolet | <https://lasonotheque.org/pistolet-chargement-1-s1988.html>, puis `pistolet-chargement-2-s1989`, `-3-s1990`, `-4-s1991` | le WAV de chacune ; vérifier « Gratuit et Libre de droits » |
| La culasse qui claque | <https://lasonotheque.org/pistolet-armement-4-s1987.html> | le WAV |
| Des pas dans du vrai sable, sans la mer derrière | <https://lasonotheque.org/search?q=pas+sable> | le WAV ; vérifier « Gratuit et Libre de droits » (page de recherche non ouverte par moi) |
| Autre rechargement | <https://freesound.org/people/Physon712/sounds/580869/>, CC0 lu sur la page le 2026-12-25 | compte gratuit nécessaire |
| Tourelles, bidons, interface | hors de cette recherche, avec leur étape | — |
| Mitrailleuse lourde | non trouvée en source sûre ; à rechercher à E5, avec l'arme | — |

## Le moteur

Déjà établi dans `ambiance-lumiere-corps-son.md` § C, lu le même jour : réverbération par `ConvolverNode` avec une réponse fabriquée par code, une par type de lieu ; fondu de 0,3 à 0,5 s ; passe-bas de 800 à 1 200 Hz derrière un mur ; écho de rue par ligne à retard ; 8 à 12 sons placés à la fois ; HRTF écarté pour son coût.

Ajouts de cette note :

| Choix | Raison | Source |
|---|---|---|
| Pas de `THREE.Audio` : Web Audio directement | three n'apporte ni zone, ni étouffement, ni limite de voix ; sans three, le moteur se branche dans l'échantillon comme dans le jeu, et se mesure hors temps réel par `OfflineAudioContext` | `ambiance-lumiere-corps-son.md` § C.2 |
| `StereoPannerNode`, avec distance et angle calculés par nos fonctions, au lieu de `PannerNode` | même répartition à puissance constante, « low-cost » ; le calcul se teste sous Node ; aucun écouteur global à tenir à jour. Perte : rien au-dessus ni derrière, signalé par un léger étouffement derrière soi | MDN `StereoPannerNode` ; navigateurs : Chrome 41, Firefox 37, Safari 14.1 |
| Un seul `ConvolverNode` par type d'acoustique, quatre en tout, nourris selon le lieu | la réponse doit être à la fréquence du contexte, sinon exception | MDN `ConvolverNode.buffer` |
| `setTargetAtTime` pour tous les réglages en cours de route | approche progressive, sans claquement, repart de la valeur du moment | MDN `AudioParam.setTargetAtTime` |
| Ogg Vorbis partout | `sons-v1.md` § 3 ; complet dans Safari depuis 18.4 | caniuse, cité dans `sons-v1.md` |

`playbackStats`, qui compte les coupures du son, n'existe que dans Chrome et Edge depuis 146 et reste expérimental : bon pour une mesure, pas pour le jeu. (Compatibilités : données de MDN, <https://github.com/mdn/browser-compat-data>, lues le 2026-12-25.)

## Non vérifié

- Tout ce qui s'entend : aucun son écouté.
- La lecture d'Ogg Vorbis sur un vrai Safari.
- Le coût des quatre réverbérations sur une machine faible.
- Que chaque auteur Freesound ait bien enregistré ce qu'il publie : seule la page a été lue.

## Relectures

Revue de la note et de `SON_PROPOSITION.md` : PASS le 2026-12-25, sur `0eac8fd`. Six mineurs, corrigés : poids annoncé, consigne commerciale de FSD50K, refus de LaSonothèque mal décrit, adresses promises, pas des goules, manques à lister.
