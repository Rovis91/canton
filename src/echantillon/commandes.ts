// Ce que le clavier de l'échantillon envoie à la partie. On n'y construit ni n'y achète rien : les touches de pose (E) et de
// vague (F) du jeu sont tues, sinon une barricade posée à la porte de la cassée enfermerait le joueur dans la boutique.
import { commandesClavier } from '../jeu/touches.ts'

export const commandesEchantillon = (tenues: ReadonlySet<string>) => ({ ...commandesClavier(tenues), interagir: false, ecourter: false, acheter: null })
