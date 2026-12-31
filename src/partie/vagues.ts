// Le déroulement des vagues (spec E2, « Vagues ») : l'intermède et son compte à rebours, la composition de la vague, ses
// ennemis qui apparaissent un à un, sa fin. La partie l'appelle à chaque pas et garde l'argent et le journal.
import { composerVague, type Difficulte } from './difficulte.ts'
import type { Ennemis } from './ennemis.ts'
import { FILET } from './filet.ts'
import type { Point } from './navigation.ts'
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

/** Le rythme du village flottant (lagune.ts) et du temple (sanctuaire.ts) : ce que dure leur calme, quand il peut commencer, et par où entre un ennemi. */
export interface Continu {
  calme: number
  /** Celui d'avant le premier assaut, s'il est plus long. */
  premier?: number
  /** L'assaut qui commence est le dernier, avant l'heure : il en a la troupe (le temple). */
  dernier?(): boolean
  finie(): boolean
  entrer(ennemi: ReturnType<typeof composerVague>['ennemis'][number]): boolean
  /** Là où est le joueur, ils viennent plus serrés : la part du délai qui reste. */
  presse?(): number
}

/** Au village : combien viennent ensemble, chacun par son bord, et à combien de secondes l'un de l'autre. */
const PAQUET = { nombre: 9, ecart: 0.2 }

export function creerVagues(etat: Etat, difficulte: Difficulte, ennemis: Ennemis, avecGong: boolean, /** Combien d'accès scellés sont ouverts. */ ouverts: () => number = () => 0, /** Les revenants que cette vague attend. */ revenants: (vague: number) => number = () => 0, /** Ceux de la première vague qui sont déjà couchés dans le décor. */ couches = 0, continu?: Continu, /** Combien ils sont à jouer. */ joueurs: () => number = () => 1) {
  const CALME = continu?.calme ?? PAS_INTERMEDE
  etat.compteARebours = continu?.premier ?? CALME
  let derniere = difficulte.derniere
  /** Combien cette vague en compte en tout : sa cadence monte, puis éclate. */
  let total = 0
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
      if (etat.moment !== 'intermede' || etat.victoire) return false
      tenue = ecourter ? tenue + 1 : 0
      if (!avecGong) etat.compteARebours--
      if (etat.compteARebours > 0 && tenue < PAS_POUR_ECOURTER && !gong) return false
      etat.moment = 'vague'
      if (continu?.dernier?.()) derniere = etat.vague + 1
      etat.vague++
      etat.compteARebours = tenue = delai = 0
      ;({ ennemis: attente, cadence } = composerVague(difficulte, etat.vague === derniere ? difficulte.derniere! : etat.vague, ouverts(), joueurs()))
      if (etat.vague === 1) attente.splice(0, couches)
      total = attente.length
      neuves = null
      etat.evenements.push({ type: 'vague', numero: etat.vague })
      return true
    },
    /** La vague en cours finit la partie. */
    laDerniere: () => etat.vague === derniere,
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
      if (--delai > 0 || !suivant || etat.ennemis.length >= etat.plafond) return
      if (continu) {
        // Les deux tiers viennent par paquets, le reste d'un coup : un à un, des tourelles les fauchaient sans que le joueur bouge ; par où, le village le dit : la ville ou l'eau (lagune.ts).
        if (!continu.entrer(suivant)) return
        attente.splice(tour, 1)
        const pose = (total - attente.length) % PAQUET.nombre === 0
        delai = enPas((continu.presse?.() ?? 1) * (attente.length <= total / 3 ? cadence * 0.4 : pose ? cadence * 1.25 * PAQUET.nombre : PAQUET.ecart))
        return
      }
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
    /** Le délai d'`attendre` est passé : le prochain ennemi peut paraître. */
    prete: () => delai <= 1 && attente.length > 0,
    /** Le prochain paraît là, et pas ailleurs. */
    poser({ x, z }: { x: number; z: number }) {
      const { type, vie } = attente.shift()!
      ennemis.ajouter(type, { x, z, pieds: 0 }, vie)
    },
    /** Le crabe mort, plus personne ne vient. */
    vider: () => void (attente = []),
    enAttente: () => attente.length + (etat.moment === 'vague' ? revenants(etat.vague) : 0),
    /** Il ne reste qu'eux à attendre. */
    vide: () => attente.length === 0 && etat.ennemis.length === 0,
    /** La vague finit au pas où son dernier ennemi meurt : l'intermède commence, ou la partie est gagnée. Rend vrai à ce pas. */
    finir(): boolean {
      if (etat.moment !== 'vague' || etat.victoire || attente.length > 0 || (continu ? !continu.finie() : etat.ennemis.length > 0) || revenants(etat.vague) > 0) return false
      if (etat.vague === derniere) return (etat.victoire = true)
      etat.moment = 'intermede'
      etat.compteARebours = CALME
      return true
    },
  }
}
