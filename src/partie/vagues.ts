// Le déroulement des vagues (spec E2, « Vagues ») : l'intermède et son compte à rebours, la composition de la vague, ses
// ennemis qui apparaissent un à un, sa fin. La partie l'appelle à chaque pas et garde l'argent et le journal.
import { composerVague, type Difficulte } from './difficulte.ts'
import type { Ennemis } from './ennemis.ts'
import { FILET } from './filet.ts'
import { MAX_ENNEMIS, type Point } from './navigation.ts'
import type { Etat } from './partie.ts'
import { enPas } from './pas.ts'

// Fixées par la spec, pas des valeurs de sensation : la durée de l'intermède, et le temps de touche tenue qui l'écourte.
export const PAS_INTERMEDE = enPas(45)
const PAS_POUR_ECOURTER = enPas(0.5)
/** Les premiers d'une vague qui ouvre une zone en sortent (#113) : combien, et après combien de temps sans place cachée là ils viennent d'ailleurs. */
export const PREMIERS = 3
/** Combien, au plus, poussent déjà derrière la percée quand on l'entend cogner (#122). */
export const ENFERMES = 5
const PATIENCE = enPas(3)

export function creerVagues(etat: Etat, difficulte: Difficulte, ennemis: Ennemis, avecGong: boolean, /** Combien d'accès scellés sont ouverts. */ ouverts: () => number = () => 0, /** Les revenants que cette vague attend. */ revenants: (vague: number) => number = () => 0, /** Ceux de la première vague qui sont déjà couchés dans le décor. */ couches = 0) {
  /** Les ennemis de la vague en cours qui ne sont pas encore apparus, dans l'ordre ; le délai avant le suivant, en pas. */
  let attente: ReturnType<typeof composerVague>['ennemis'] = []
  let cadence = 0
  let delai = 0
  /** Les places de la zone qui vient de s'ouvrir, et combien d'ennemis doivent encore en sortir. */
  let neuves: { places: readonly Point[]; reste: number; patience: number } | null = null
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
      ;({ ennemis: attente, cadence } = composerVague(difficulte, etat.vague, ouverts()))
      if (etat.vague === 1) attente.splice(0, couches)
      neuves = null
      etat.evenements.push({ type: 'vague', numero: etat.vague })
      return true
    },
    /** Rien n'apparaît avant ces secondes. */
    attendre(secondes: number) {
      delai = enPas(secondes)
    },
    /** Les premiers de la vague poussent derrière la percée, à ces places, une brute devant s'il y en a une ; ils en sortiront quand elle tombe. */
    enfermer(places: readonly Point[]) {
      const brute = attente.findIndex((e) => e.type === 'brute')
      if (brute > 0) attente.unshift(...attente.splice(brute, 1))
      for (const { x, y, z } of places.slice(0, Math.min(ENFERMES, attente.length))) {
        const { type, vie } = attente.shift()!
        ennemis.ajouter(type, { x, z, pieds: y }, vie)
      }
    },
    /** Cette vague vient d'ouvrir une zone : ses premiers ennemis y naissent, une brute en tête s'il y en a une. */
    ouvrir(places: readonly Point[]) {
      neuves = { places, reste: PREMIERS, patience: PATIENCE }
      const brute = attente.findIndex((e) => e.type === 'brute')
      if (brute > 0) attente.unshift(...attente.splice(brute, 1))
    },
    /**
     * La vague fait apparaître ses ennemis un à un, à sa cadence (où : apparition.ts). Tant qu'il y a 30 ennemis en jeu ou aucune
     * place, le suivant attend son tour, et tous ceux d'après derrière lui : aucun n'est perdu. Un pêcheur de trop laisse passer ceux d'après.
     */
    apparaitre(regard: Parameters<Ennemis['placeLibre']>[1]) {
      const assez = etat.ennemis.filter((e) => e.type === 'pecheur').length >= FILET.enJeu
      const tour = attente.findIndex((e) => !assez || e.type !== 'pecheur')
      const suivant = attente[tour]
      if (--delai > 0 || !suivant || etat.ennemis.length >= MAX_ENNEMIS) return
      const place = ennemis.placeLibre(suivant.type, regard, neuves?.places)
      if (!place) {
        if (neuves && --neuves.patience <= 0) neuves = null
        return
      }
      if (neuves && --neuves.reste <= 0) neuves = null
      ennemis.ajouter(suivant.type, place, suivant.vie)
      attente.splice(tour, 1)
      delai = enPas(cadence)
    },
    /** Ennemis de la vague qui attendent encore leur tour, ou de se relever. */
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
