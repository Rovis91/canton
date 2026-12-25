# Méthode des décors

Règle posée par le porteur le 2026-12-25. Elle s'applique à tout ce qu'on pose dans un décor : objet, trace, dégât, plante, lumière, brume.

## La règle

**Chaque chose a une raison d'être.** Avant de poser quoi que ce soit, on sait d'où ça vient et pourquoi c'est là. Sinon, on ne le pose pas.

Ses mots : « tous les objets de texture ou de décor doivent avoir une raison diégétique […] il faut réfléchir à d'où vient cet objet et pourquoi il est là. Que ce soit des raisons d'avant la guerre ou après la guerre. »

## Les trois temps

On part de la vie d'avant, on déroule la guerre, puis l'après : c'est ce qui dit à quoi ressemble l'endroit aujourd'hui.

| Temps | Question | Ses exemples |
|---|---|---|
| **Avant** | Comment le quartier fonctionnait ? Qui vivait et travaillait ici ? | Des couteaux par terre : l'étal d'un poissonnier du marché. Un vélo : des enfants jouaient sur la place. |
| **Pendant** | Que s'est-il passé ici pendant la guerre et les bombardements ? | Une voiture : quelqu'un s'est garé là pour fuir. Des vitres brisées : les explosions. Un poste de contrôle : on tenait la population après des rébellions. |
| **Après** | Qu'ont fait les survivants, puis le temps et la nature ? | Des poubelles renversées : les magasins ont été pillés. La végétation : elle a muté et repris ses droits. |

L'histoire du quartier, du joueur et des goules sera dans `docs/HISTOIRE.md` (proposition en cours sur une autre branche, à faire valider par le porteur). Tant qu'elle n'est pas validée, une raison d'être se propose avec le décor et se valide avec lui.

## Avant de poser un objet

Une ligne par objet, ou par groupe d'objets de même raison (vingt caisses, un tas de gravats), dans la spec ou le ticket du décor :

`quoi · où · de quel temps (avant, pendant, après) · pourquoi là`

Exemple : `couteaux par terre · halle aux poissons, au pied d'un étal · avant · l'étal d'un poissonnier`.

Le sceptique (`WORKFLOW.md`) refuse un décor dont un objet n'a pas sa ligne, ou dont la raison vaudrait pour n'importe quel endroit (« c'est la guerre »).

## Ce que la règle a déjà écarté

- Un fût qui luit au milieu de la rue : « pourquoi il est là ? ». La radiation ne se voit pas.
- La brume générale : « une solution de facilité ». Au plus une brume au loin, sur l'eau.

## Fabriquer pour pouvoir changer d'avis

Les modèles et leurs matières sortent de scripts pilotés par des variables : à quel point c'est détruit, à quel point c'est sombre, de quelle teinte. Changer l'aspect, c'est bouger une variable et relancer le script, pas refaire le modèle ; l'obscurité et la teinte peuvent aussi se régler en direct. On évite de télécharger des modèles 3D tout faits (« ça collera pas à notre style »), rien n'est acheté ; les références visuelles (images, livres d'art) inspirent, on ne les copie pas (`CLAUDE.md` : univers et visuels originaux).
