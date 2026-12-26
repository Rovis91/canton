# Canton, V1 : mode d'emploi

Murs et tourelles, que ton cahier fait entrer « dans tous les cas », sont reportés après cette V1. L'histoire (`HISTOIRE.md`) est une proposition que tu n'as pas encore validée. Aucune partie n'a été jouée à la main : seulement par des robots, et par un essai qui appuie sur les touches à ta place.

**Lancer** : double-clique sur `Lancer Canton V1.cmd` dans `C:\Users\antoi\Documents\Netechoppe\canton\.claude\worktrees\e4-carte-en-blocs-7c2a0b`. Laisse la fenêtre noire ouverte ; le jeu s'ouvre dans ton navigateur en une minute environ. Mets un casque.

## Une partie

1. **L'ouverture** : trois lignes, puis tu descends le câble jusqu'au pied de la grue. Un clic passe.
2. **Avant la première vague (45 s)** : au pied de la grue, les touches 1 à 9 écrivent ta commande. Au début, tu n'as de quoi payer qu'un kit de barricade ou des soins.
3. **La vague** : les goules arrivent par les bords du quartier. Écarte-toi quand l'une arme son coup.
4. **Entre deux vagues** : reviens à la grue prendre ta livraison et commander la suite. F tenue appelle la vague.
5. **À ta mort** : la vague atteinte, la durée, « Rejouer ».

Échap met en pause : volume, souris, « Recommencer la partie ». Si l'image saccade, coche « Image allégée » ; le jeu la met aussi tout seul.

## À juger

1. L'ambiance : le quartier, la lumière et les sons vont-ils ensemble ?
2. Les goules : font-elles peur, vois-tu venir leurs coups ?
3. Les trois armes en main.
4. L'interface : trouves-tu ce que tu cherches sans aide ?
5. La difficulté, B par défaut.

## Décidé sans toi (tout se défait)

- Les trois dernières goules d'une vague courent plus vite : 6 m/s au lieu des 4 que tu avais choisis. Sinon tu attendais la dernière trop longtemps.
- La vague 10 compte 72 brutes, trois fois plus que dans l'arène : un robot caché à l'étage de l'auberge la finissait.
- Tu commences face au quartier, dos à l'eau, et l'ouverture ne repasse pas après une mort.
- Les caisses, charrettes et meubles t'arrêtent, comme un bloc à leur taille.
- Une arcade du quai, demandée plus étroite par les sons, reste comme tu l'as validée.

La liste complète est dans `ETAT.md`, partie « V1 ».

## Vérifié, et pas vérifié

- **Vérifié** : le jeu entier par trois robots, 300 parties : ils meurent vers la vague 7, aucun ne finit la dixième. Chaque touche dans la page finale, et une partie jusqu'à l'écran de fin, sans erreur.
- **Pas vérifié** : le plaisir de jeu et le son, à l'oreille ; les difficultés A et C par les 300 parties ; d'autres ordinateurs que le tien.
- **Fluidité** : fluide quand l'ordinateur ne fait rien d'autre (3 % d'images en retard au plus, pour 5 tolérés). S'il travaille à côté, ça saccade : ferme les autres programmes, ou coche « Image allégée ».

Preuves et mesures : `docs/recherche/v1-preuves.md`. Rien n'est en ligne. Pour publier, il faut ton accord, le réglage GitHub Pages (`docs/MISE_EN_LIGNE.md`) et la réunion de `v1` dans `main`.
