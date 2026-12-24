# Simulation : durée d'une série de parties automatiques

Date : 2026-12-24. Machine du projet : Windows 11, Node 24, 16 cœurs logiques (`os.availableParallelism()`).

Le cahier (§ 5) demande de mesurer la durée d'une série au début de E2 : « au-delà d'une heure, le nombre de parties baisse et les seuils "sur 1 000" suivent ». Cette note donne la mesure de départ et la règle qui en découle pour la spec.

## Mesure

Code de E1 (`53fa493`), stand de tir, sous Vitest (`environment: 'node'`). Un test jetable crée une partie (`creerPartie({ ennemis: departsAuxEntrees(n) })`), fait jouer le robot du circuit 7 200 pas (deux minutes de partie), le clic de tir tenu un pas sur deux par tranches de dix, et chronomètre avec `performance.now()`. Une seule passe, pendant que trois recherches tournaient sur la machine ; la revue a refait trois passes et trouve 25 à 40 % d'écart d'une passe à l'autre (colonne de droite).

| Ennemis en jeu | Durée des 7 200 pas | Pas par seconde | Fois le temps réel | Trois passes de la revue |
|---|---|---|---|---|
| 1 | 436 ms | 16 509 | 275 | 574, 605, 381 ms |
| 10 | 909 ms | 7 923 | 132 | 1 066, 1 055, 837 ms |
| 30 | 3 024 ms | 2 381 | 40 | 3 590, 2 664, 2 836 ms |

Création de la première partie : 171 ms (chargement de Rapier et de recast-navigation, calcul du maillage ; 164 à 227 ms à la revue) ; des suivantes : 1 ms (le maillage est gardé par décor, `src/partie/navigation.ts`). Ces deux chiffres viennent d'un chronométrage de `creerPartie` qui n'est pas dans le test ci-dessous.

Sur 36 000 pas (dix minutes de partie), sous Node seul, une passe de la revue : 6,3 s à 10 ennemis, 6,9 s à 15, 8,5 s à 20, 14,0 s à 30.

Le test jetable (à remettre dans `src/partie/` pour refaire la mesure, puis à retirer) :

```ts
import { test } from 'vitest'
import { creerPartie } from './partie.ts'
import { departsAuxEntrees } from './ennemis.ts'
import { creerRobot } from './robot.ts'

test('vitesse de la partie sans affichage', async () => {
  for (const n of [1, 10, 30]) {
    const partie = await creerPartie({ ennemis: departsAuxEntrees(n) })
    const robot = creerRobot()
    const t = performance.now()
    for (let i = 0; i < 7200; i++) partie.avancer({ ...robot.commandes(partie.etat), tir: i % 20 < 10 })
    console.log(n, Math.round(performance.now() - t), 'ms')
    partie.liberer()
  }
})
```

## Ce que la mesure dit pour E2

Estimation, à refaire sur le code de E2 dès que la boucle des vagues tourne : une partie de robot qui meurt ou s'arrête à la fin de la vague 10 dure de l'ordre de 10 minutes de jeu (36 000 pas) avec 10 à 20 ennemis en moyenne, soit 5 à 10 s de calcul sur un seul cœur. La série du cahier, 1 000 parties pour chacun des trois robots, ferait alors 4 à 8 heures sur un cœur ; trois séries, une par préréglage de difficulté, 12 à 24 heures. Il faut donc :

1. **Répartir les parties sur plusieurs fils de travail.** Node fournit `node:worker_threads` (https://nodejs.org/docs/latest-v24.x/api/worker_threads.html) et `node:child_process` (https://nodejs.org/docs/latest-v24.x/api/child_process.html), tous deux « Stability: 2 - Stable ». Mesuré par la revue : Rapier et recast-navigation se chargent dans un fil (`Worker`) comme dans un processus (`fork`), chacun avec ses propres copies. Sur 48 parties identiques (10 ennemis, 7 200 pas), démarrage compris : série 52,6 s ; 4 fils 13,0 s (gain 4,1) ; 8 fils 8,8 s (gain 6,0) ; 16 fils 10,7 s (4,9) ; 8 processus 14,6 s (3,6) ; 16 processus 13,7 s (3,8). Donc des fils, huit environ, et un gain de l'ordre de 6, cause du plafond non cherchée. Avec des lots fixes par fil et des parties de durées inégales, le gain tombe à 1,9 : il faut une file commune où chaque fil prend la partie suivante.
   - **Rejeu à l'identique, mesuré par la revue** (empreinte SHA-256 de l'état complet à chaque pas) : 8 graines rejouées 4 à 6 fois donnent 8 empreintes ; la série inversée, 4, 8 et 16 fils, 8 et 16 processus donnent les mêmes empreintes que la série. L'ordre et le nombre de fils ne changent pas les résultats. Non vérifié : entre deux machines ou deux versions de Node.
   - **Préalable** : le code de la partie ne se charge pas sous Node seul, parce que `src/partie/decor.ts` importe un fichier JSON sans attribut (`ERR_IMPORT_ATTRIBUTE_MISSING`). Avec `import arcade from './module-arcade.json' with { type: 'json' }`, Node 24.19 charge les `.ts` directement, y compris dans un fil ; `tsc` et les 151 tests passent (essai de la revue). Non essayé avec cette ligne : `tsc --project tsconfig.node.json` et `vite build`.
2. **Borner chaque partie.** Elle s'arrête à la mort du joueur, à la fin de la vague 10 (le critère est justement que cela n'arrive pas), ou à un plafond de durée de jeu : sans plafond, un robot coureur qui ne tue pas ne finit jamais. Une partie arrêtée par le plafond est comptée à part et vaut échec : un robot qui survit sans fin, c'est la « promenade infinie » du cahier § 6, que le plafond ne doit pas cacher.
3. **Fixer le nombre de parties par une mesure, une fois.** Avec 5 à 10 s par partie et un gain de 6, les 9 000 parties d'une série sur trois robots et trois préréglages de difficulté dureraient 2 à 4 heures ; dans l'heure du cahier, il en tient 240 à 480 par robot et par préréglage. Règle proposée pour la spec : N, le nombre de parties par robot et par préréglage, est mesuré une fois sur le code de E2 pour que la série tienne en une heure sur la machine du projet, puis écrit dans le code avec les graines 1 à N ; la commande affiche N et la durée, et signale un dépassement d'une heure ; les seuils du cahier se lisent « 0 sur N ». Plancher de 100, qui ne garantit qu'un taux sous 3 % environ, contre 0,3 % sur 1 000 : en dessous, c'est la partie qu'il faut accélérer. Jouer la série sur les trois préréglages est une lecture de l'auteur : le cahier dit « 1 000 parties × 3 robots » sans parler de préréglage ; à trancher dans la spec. Une série de 1 000 parties par robot sur un seul préréglage (3 000 parties) tient, elle, dans l'heure à une heure et demie.
4. **Garder la simulation hors du hook pre-commit** (`WORKFLOW.md` § 4) : commande `npm run simulation`.

## Non vérifié

- La durée réelle d'une partie de E2 (arène à deux niveaux, barricades, vagues), et les hypothèses « dix minutes de jeu, 10 à 20 ennemis en moyenne » : aucune partie de E2 n'existe encore.
- Le gain du travail en parallèle sur une longue série, et la cause de son plafond vers 6.
- La mémoire sur des parties longues. Mesuré par la revue sur 3 000 parties de 20 pas, créées puis libérées, après ramasse-miettes forcé : sans ennemi, 140, 133 puis 147 Mo après 1 000, 2 000 et 3 000 parties ; avec 30 ennemis, 164, 217 puis 225 Mo (tas JavaScript : 15, 18, 22 Mo). Une croissance lente avec des ennemis, sans conséquence sur une série répartie sur plusieurs fils.

Revue note de recherche : PASS le 2026-12-24. Les neuf mineurs sont intégrés ci-dessus (import JSON sous Node, gain mesuré, rejeu mesuré, N fixé une fois, partie au plafond comptée comme échec, série sur trois préréglages à trancher, chronométrage de la création, mémoire, fourchettes). Le script de la revue (parties en série, en fils et en processus, empreintes comparées) est à reprendre dans le ticket de simulation.
