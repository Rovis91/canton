// La construction (spec E2, « Barricades ») : ce qui se tient sur les emplacements du décor, l'invite, le geste de pose ou de
// réparation, les coups que les barricades reçoivent. La partie l'appelle à chaque pas et garde l'argent et le journal.
import { MEME_NIVEAU, distanceAuVolume, type SorteDeCassable, type Volume } from './decor.ts'
import type { Difficulte } from './difficulte.ts'
import { PAS_MARQUE, type Ennemis } from './ennemis.ts'
import type { Navigation } from './navigation.ts'
import type { Etat, Invite } from './partie.ts'
import { enPas } from './pas.ts'
import { RAYON_JOUEUR, type Physique } from './physique.ts'

// Fixée par la spec : la distance au sol sous laquelle le joueur pose ou répare la barricade d'un emplacement.
const PORTEE_DE_POSE = 3
/** L'écart que la physique garde entre le joueur et un obstacle : plus près du volume d'un emplacement, le joueur est « dedans ». */
const MARGE_VOLUME = 0.05

/** Ce que coûte la pose d'une barricade, ou sa réparation si elle est debout, rabais de « Bricoleur » compris. */
export const prixDuGeste = ({ prix, partReparation }: Difficulte['barricade'], debout: boolean, rabais: number) => Math.round(prix * (debout ? partReparation : 1) * (1 - rabais))

/** `payer` retire au joueur le prix d'une pose ou d'une réparation, au pas où le geste finit. */
export function creerConstruction(
  etat: Etat,
  emplacements: [string, Volume][],
  difficulte: Difficulte,
  physique: Pick<Physique, 'barricade'>,
  navigation: Pick<Navigation, 'fermer'>,
  payer: (prix: number) => void,
  /** Avec la commande au panier : poser demande un kit et ne coûte rien sur place, et rien ne se répare. */
  enKit = false,
  /** Ceux des emplacements qui portent un cassable : debout dès la création, sans invite. */
  cassables: Record<string, SorteDeCassable> = {},
) {
  /** Pas pendant lesquels chaque barricade marque encore le dernier coup reçu. */
  const marques = emplacements.map(() => 0)
  /** Le geste de pose ou de réparation en cours : son emplacement, et depuis combien de pas la touche est tenue. */
  let geste = { emplacement: '', pas: 0 }
  const PAS_DE_POSE = enPas(difficulte.barricade.pose)
  /** La solidité de ce qui se tient sur l'emplacement de ce rang, quand il est intact. */
  const pleine = (rang: number) => {
    const sorte = cassables[emplacements[rang]![0]]
    return sorte ? difficulte.cassables[sorte] : difficulte.barricade.solidite
  }

  /**
   * Donne sa solidité à la barricade de ce rang. Posée, son volume arrête les corps et sa surface se ferme aux ennemis ; à
   * zéro elle tombe : le volume s'éteint, la surface se rouvre. Rien n'est créé ni retiré dans la physique en cours de partie.
   */
  function regler(rang: number, solidite: number) {
    const e = etat.emplacements[rang]!
    const debout = e.solidite > 0
    e.solidite = Math.max(0, solidite)
    e.etat = e.solidite <= 0 ? 'vide' : e.solidite <= pleine(rang) / 2 ? 'abimee' : 'intacte'
    if (debout === e.solidite > 0) return
    physique.barricade(rang, !debout)
    navigation.fermer(e.nom, !debout)
  }

  /** L'invite du pas : l'emplacement le plus proche à moins de 3 m au sol, au même niveau que le joueur, s'il y a quelque chose à y faire. */
  function inviter(): Invite | null {
    const { pieds } = etat.joueur
    const [proche] = emplacements
      .map(([nom, volume], rang) => ({ nom, rang, distance: distanceAuVolume(etat.joueur, volume), sol: volume.centre[1] - volume.taille[1] / 2 }))
      .filter((e) => !cassables[e.nom] && e.distance < PORTEE_DE_POSE && Math.abs(pieds - e.sol) <= MEME_NIVEAU)
      .sort((a, b) => a.distance - b.distance)
    if (!proche) return null
    const { nom, solidite } = etat.emplacements[proche.rang]!
    if (solidite >= difficulte.barricade.solidite || (enKit && solidite > 0)) return null
    const action = solidite > 0 ? 'reparer' : 'poser'
    const aPayer = enKit ? 0 : prixDuGeste(difficulte.barricade, solidite > 0, etat.rabais)
    const dedans = action === 'poser' && proche.distance < RAYON_JOUEUR + MARGE_VOLUME
    return { emplacement: nom, action, prix: aPayer, refus: etat.moment !== 'intermede' ? 'vague' : dedans ? 'dedans' : enKit && etat.kits < 1 ? 'sansKit' : aPayer > etat.argent ? 'tropCher' : null, geste: 0 }
  }

  /**
   * Un coup reçu par ce qui se tient sur l'emplacement de ce nom, barricade ou cassable : ces points sont retirés à sa solidité, et
   * il marque le coup. Rend vrai s'il en tombe ; rien s'il n'y avait rien debout.
   */
  function abimer(nom: string, degats: number): boolean {
    const rang = etat.emplacements.findIndex((e) => e.nom === nom)
    const e = etat.emplacements[rang]
    if (!e || e.solidite <= 0) return false
    regler(rang, e.solidite - degats)
    marques[rang] = PAS_MARQUE
    e.touche = true
    if (e.solidite > 0) return false
    etat.evenements.push({ type: 'chute', emplacement: nom })
    return true
  }
  for (const [rang, [nom]] of emplacements.entries()) if (cassables[nom]) regler(rang, pleine(rang))

  return {
    abimer,
    /** Une barricade intacte sur l'emplacement de ce nom, sans geste ni prix : pour les essais. */
    dresser(nom: string) {
      const rang = emplacements.findIndex(([n]) => n === nom)
      if (rang < 0) throw new Error(`Le décor n'a pas d'emplacement « ${nom} »`)
      regler(rang, pleine(rang))
    },
    inviter,
    /**
     * Poser ou réparer : la touche tenue devant l'emplacement pendant toute la durée de pose ; l'argent part à la fin du geste.
     * Relâcher, s'éloigner, entrer dans le volume ou la fin de l'intermède l'annulent : rien n'est retiré. Rend ce qui vient
     * d'être fait, au pas où le geste finit.
     */
    // shortcut: la pose ne regarde pas si un ennemi se tient dans le volume, il n'y en a aucun pendant l'intermède ; à revoir si l'on construit un jour pendant la vague.
    construire(interagir: boolean): { geste: 'pose' | 'reparation'; emplacement: string; prix: number } | null {
      let construit = null
      etat.invite = inviter()
      if (interagir && etat.invite?.refus === null) {
        const { emplacement, action, prix } = etat.invite
        geste = { emplacement, pas: geste.emplacement === emplacement ? geste.pas + 1 : 1 }
        etat.invite.geste = geste.pas / PAS_DE_POSE
        if (geste.pas >= PAS_DE_POSE) {
          const fait = action === 'poser' ? 'pose' : 'reparation'
          if (enKit) etat.kits--
          else payer(prix)
          regler(emplacements.findIndex(([nom]) => nom === emplacement), difficulte.barricade.solidite)
          etat.evenements.push({ type: fait, emplacement, prix })
          construit = { geste: fait, emplacement, prix } as const
          etat.invite = inviter()
        }
      }
      if (!interagir || !etat.invite || etat.invite.refus !== null) geste = { emplacement: '', pas: 0 }
      return construit
    },
    /**
     * Les coups des ennemis du pas : chacun retire à la barricade les dégâts de son type ; à zéro elle tombe, et les coups
     * suivants du pas sont perdus. Rend les emplacements dont la barricade vient de tomber.
     */
    frapper(frappes: ReturnType<Ennemis['avancer']>['frappes']): string[] {
      const tombees: string[] = []
      for (const [rang, e] of etat.emplacements.entries()) e.touche = --marques[rang]! > 0
      for (const { ennemi, type, barricade } of frappes) {
        if (!etat.emplacements.some((e) => e.nom === barricade && e.solidite > 0)) continue
        const { degats } = difficulte.ennemis[type]
        etat.evenements.push({ type: 'frappe', emplacement: barricade, ennemi, degats })
        if (abimer(barricade, degats)) tombees.push(barricade)
      }
      return tombees
    },
  }
}
