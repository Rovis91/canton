// Une partie de simulation (spec E2, « Simulation ») : un robot joue dans un décor, sans affichage, jusqu'à sa mort, la
// victoire (dans l'arène, qui n'en a pas : la fin de la dernière vague écrite) ou le plafond de 30 minutes de jeu. La série, ses fils d'exécution et ses seuils sont dans outils/simulation.ts.
import type { Decor } from './decor.ts'
import type { Difficulte } from './difficulte.ts'
import { creerPartie, type Etat } from './partie.ts'
import { enPas } from './pas.ts'
import { creerRobotJoueur, type NomRobot } from './robots.ts'

/** La vague dont la fin arrête la partie, et le plafond de durée fixé par la spec, en pas. */
export const limitesDe = ({ derniere, vagues }: Difficulte) => ({ vague: derniere ?? vagues.length, pas: enPas(30 * 60) })
export type Limites = ReturnType<typeof limitesDe>

/** Comment la partie s'est arrêtée. Au plafond, personne n'a gagné : c'est la « promenade infinie » du cahier. */
export type Fin = 'victoire' | 'mort' | 'vague' | 'plafond'

export async function jouerPartie(robot: NomRobot, decor: Decor, difficulte: Difficulte, graine: number, limites: Limites = limitesDe(difficulte)): Promise<{ fin: Fin; etat: Etat }> {
  const partie = await creerPartie({ decor, difficulte, graine, ouvert: true })
  const joueur = await creerRobotJoueur(robot, difficulte, graine, decor)
  const { etat } = partie
  const vagueFinie = () => etat.vague >= limites.vague && etat.moment === 'intermede'
  while (!etat.finie && !vagueFinie() && etat.pas < limites.pas) partie.avancer(joueur.commandes(etat))
  const fin = etat.victoire ? 'victoire' : etat.finie ? 'mort' : vagueFinie() ? 'vague' : 'plafond'
  const copie = structuredClone(etat)
  joueur.liberer()
  partie.liberer()
  return { fin, etat: copie }
}
