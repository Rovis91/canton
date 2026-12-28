// Le déroulement des vagues (spec E2, « Vagues ») : l'intermède et son compte à rebours, la composition de la vague, ses
// ennemis qui apparaissent un à un aux entrées, sa fin. La partie l'appelle à chaque pas et garde l'argent et le journal.
import type { Entree } from './decor.ts'
import { composerVague, type Difficulte } from './difficulte.ts'
import type { Ennemis } from './ennemis.ts'
import { FILET } from './filet.ts'
import { MAX_ENNEMIS } from './navigation.ts'
import type { Etat } from './partie.ts'
import { enPas } from './pas.ts'

// Fixées par la spec, pas des valeurs de sensation : la durée de l'intermède, et le temps de touche tenue qui l'écourte.
export const PAS_INTERMEDE = enPas(45)
const PAS_POUR_ECOURTER = enPas(0.5)

export function creerVagues(etat: Etat, difficulte: Difficulte, entrees: Entree[], ennemis: Ennemis, avecGong: boolean, /** Les rangs, parmi `entrees`, de celles des accès scellés ouverts. */ ouverts: () => number[] = () => [], /** Les revenants que cette vague attend. */ revenants: (vague: number) => number = () => 0) {
  /** Les ennemis de la vague en cours qui ne sont pas encore apparus, dans l'ordre ; ses entrées ; le délai avant le suivant, en pas. */
  let attente: ReturnType<typeof composerVague>['ennemis'] = []
  let deLaVague: number[] = []
  let cadence = 0
  let delai = 0
  /** Pas depuis lesquels la touche qui écourte l'intermède est tenue. */
  let tenue = 0
  return {
    /** Pendant l'intermède : avec un gong, rien ne part avant qu'on le frappe et le compte à rebours reste plein ; sans gong, il descend. La commande tenue (essais) l'écourte. Rend vrai au pas où la vague suivante commence. */
    lancer(ecourter: boolean, gong = false): boolean {
      if (etat.moment !== 'intermede') return false
      tenue = ecourter ? tenue + 1 : 0
      if (!avecGong) etat.compteARebours--
      if (etat.compteARebours > 0 && tenue < PAS_POUR_ECOURTER && !gong) return false
      etat.moment = 'vague'
      etat.vague++
      etat.compteARebours = tenue = delai = 0
      ;({ ennemis: attente, entrees: deLaVague, cadence } = composerVague(difficulte, etat.vague, ouverts()))
      etat.evenements.push({ type: 'vague', numero: etat.vague })
      return true
    },
    /**
     * La vague fait apparaître ses ennemis un à un, à sa cadence, chacun à une place libre de son entrée. Tant qu'il y a 30 ennemis
     * en jeu ou que l'entrée est encombrée, le suivant attend son tour, et tous ceux d'après derrière lui : aucun n'est perdu.
     * Un pêcheur de trop laisse passer ceux d'après.
     * Jamais à une entrée que le joueur voit (amendement 1 de la spec E2) : l'ennemi prend alors la suivante de sa vague.
     */
    apparaitre(regard: Parameters<Ennemis['placeLibre']>[1]) {
      const assez = etat.ennemis.filter((e) => e.type === 'pecheur').length >= FILET.enJeu
      const tour = attente.findIndex((e) => !assez || e.type !== 'pecheur')
      const suivant = attente[tour]
      if (--delai > 0 || !suivant || etat.ennemis.length >= MAX_ENNEMIS) return
      const rang = deLaVague.indexOf(suivant.entree)
      // La partie a vérifié à sa création que chaque entrée citée existe.
      const aPartirDeLaSienne = [...deLaVague.slice(rang), ...deLaVague.slice(0, rang)].map((r) => entrees[r]!)
      const place = ennemis.placeLibre(suivant.type, regard, aPartirDeLaSienne)
      if (!place) return
      ennemis.ajouter(suivant.type, place, suivant.vie)
      attente.splice(tour, 1)
      delai = enPas(cadence)
    },
    /** Ennemis de la vague qui attendent encore leur tour aux entrées, ou de se relever. */
    enAttente: () => attente.length + (etat.moment === 'vague' ? revenants(etat.vague) : 0),
    /** Il ne reste qu'eux à attendre. */
    vide: () => attente.length === 0 && etat.ennemis.length === 0,
    /** La vague finit au pas où son dernier ennemi meurt : l'intermède commence, ou la partie est gagnée. Rend vrai à ce pas. */
    finir(): boolean {
      if (etat.moment !== 'vague' || etat.victoire || attente.length > 0 || etat.ennemis.length > 0 || revenants(etat.vague) > 0) return false
      if (etat.vague === difficulte.derniere) return (etat.victoire = true)
      etat.moment = 'intermede'
      etat.compteARebours = PAS_INTERMEDE
      return true
    },
  }
}
