// L'horloge du jeu : la partie avance par pas entiers de 1/60 s, quel que soit le rythme des images.
import { PAS } from '../partie/pas.ts'

/** Au-delà, le temps écoulé est perdu : après un gel, le jeu ne rattrape pas plus d'un dixième de seconde. */
const RATTRAPAGE_MAX = 0.1

/**
 * Pas à jouer pour une image : le temps écoulé depuis la précédente s'ajoute au reste, et ce qui ne fait pas un pas entier
 * attend l'image suivante. `vitesse` accélère la partie (robot visible).
 */
export function pasAJouer(reste: number, ecoule: number, vitesse = 1): { pas: number; reste: number } {
  const temps = Math.min(reste + ecoule * vitesse, RATTRAPAGE_MAX * vitesse)
  const pas = Math.floor(temps / PAS + 1e-9)
  return { pas, reste: Math.max(0, temps - pas * PAS) }
}

/**
 * La garde de la boucle des images : à la première erreur d'une image, `arreter` la reçoit, une seule fois, et plus aucune
 * image ne joue. Sans elle l'écran se fige sans un mot.
 */
export function sousGarde<A extends unknown[]>(image: (...arguments_: A) => void, arreter: (erreur: unknown) => void) {
  let arretee = false
  return (...arguments_: A) => {
    if (arretee) return
    try {
      image(...arguments_)
    } catch (erreur) {
      arretee = true
      arreter(erreur)
    }
  }
}
