// La construction (spec E2, « Barricades » ; spec #68, pose libre) : ce qui se tient sur les emplacements du décor et ce que le joueur
// pose, l'invite, les gestes de pose, de réparation et de démontage, les coups reçus. La partie l'appelle à chaque pas et garde l'argent et le journal.
import { MEME_NIVEAU, distanceAuRayon, distanceAuVolume, type SorteDeCassable, type Volume } from './decor.ts'
import type { Difficulte } from './difficulte.ts'
import { PAS_MARQUE, coupSur, type Ennemis } from './ennemis.ts'
import type { Navigation } from './navigation.ts'
import type { Etat, Invite } from './partie.ts'
import type { Apercu, SorteDePiece } from './pose.ts'
import { enPas } from './pas.ts'
import { RAYON_JOUEUR, type Physique, type Triplet } from './physique.ts'

// Fixée par la spec : la distance au sol sous laquelle le joueur pose ou répare la barricade d'un emplacement.
const PORTEE_DE_POSE = 3
/** L'écart que la physique garde entre le joueur et un obstacle : plus près du volume d'un emplacement, le joueur est « dedans ». */
const MARGE_VOLUME = 0.05
/** Le démontage : la touche tenue une seconde, à moins de 3 m de la pièce visée. Son kit est perdu, un appui bref ne suffit donc pas. */
const PAS_DE_DEMONTAGE = enPas(1)
const PORTEE_DE_DEMONTAGE = 3
/** Les kits portés de chaque sorte, dans l'état. */
export const KITS = { barricade: 'kits', mur: 'kitsMur', tourelle: 'kitsTourelle', mine: 'kitsMine', barbele: 'kitsBarbele', petards: 'kitsPetards' } as const

/** Ce que coûte la pose d'une barricade, ou sa réparation si elle est debout, rabais de « Bricoleur » compris. */
export const prixDuGeste = ({ prix, partReparation }: Difficulte['barricade'], debout: boolean, rabais: number) => Math.round(prix * (debout ? partReparation : 1) * (1 - rabais))

/** `payer` retire au joueur le prix d'une pose ou d'une réparation, au pas où le geste finit. */
export function creerConstruction(
  etat: Etat,
  emplacements: [string, Volume][],
  difficulte: Difficulte,
  physique: Pick<Physique, 'barricade' | 'ajouter' | 'lancerRayon'>,
  navigation: Pick<Navigation, 'fermer' | 'refaire'>,
  payer: (prix: number) => void,
  /** Ceux des emplacements qui portent un cassable : debout dès la création, sans invite. */
  cassables: Record<string, SorteDeCassable> = {},
  /** Ceux que le joueur ne pose ni ne répare : les portes du temple, que `dresser` et `ouvrir` mènent. */
  portes: ReadonlySet<string> = new Set(),
  /** Le rang du joueur dont parle l'état : chacun a son geste. */
  qui: () => number = () => 0,
) {
  /** Pas pendant lesquels chaque barricade marque encore le dernier coup reçu. */
  const marques = emplacements.map(() => 0)
  /** Le rang de chacun dans la physique : les pièces posées y viennent après tout ce que le décor a créé. */
  const rangs = emplacements.map((_, rang) => rang)
  /** Les pièces posées depuis le début : chacune a son nom. */
  let posees = 0
  /** Les pièces posées que le plan de marche des ennemis connaît. */
  let auPlan = new Set<string>()
  /** Il lui en manque, ou il en garde de tombées. */
  let perime = false
  /** Le geste de pose ou de réparation en cours : son emplacement, et depuis combien de pas la touche est tenue. */
  const gestes: { emplacement: string; pas: number }[] = []
  const demontages: typeof gestes = []
  const AUCUN = { emplacement: '', pas: 0 }
  const PAS_DE_POSE = enPas(difficulte.barricade.pose)
  /** La solidité de ce qui se tient sur l'emplacement de ce rang, quand il est intact. */
  const pleine = (rang: number) => {
    const sorte = cassables[emplacements[rang]![0]]
    return sorte ? difficulte.cassables[sorte] : difficulte[etat.emplacements[rang]!.sorte ?? 'barricade'].solidite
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
    physique.barricade(rangs[rang]!, !debout)
    if (e.posee) perime = true
    // Une pièce qu'on pose entre au plan de marche avec `dresserLePlan` ; tombée avant, il ne l'a jamais connue.
    if (!e.posee || auPlan.has(e.nom)) navigation.fermer(e.nom, !debout)
  }

  /** L'invite du pas, pour un emplacement du décor (l'arène ; le quartier n'en a pas, et une pièce posée ne se répare ni ne se relève) : l'emplacement le plus proche à moins de 3 m au sol, au même niveau que le joueur, s'il y a quelque chose à y faire. */
  function inviter(): Invite | null {
    const { pieds } = etat.joueur
    const [proche] = emplacements
      .map(([nom, volume], rang) => ({ nom, rang, distance: distanceAuVolume(etat.joueur, volume), sol: volume.centre[1] - volume.taille[1] / 2 }))
      .filter((e) => !cassables[e.nom] && !portes.has(e.nom) && !etat.emplacements[e.rang]!.posee && e.distance < PORTEE_DE_POSE && Math.abs(pieds - e.sol) <= MEME_NIVEAU)
      .sort((a, b) => a.distance - b.distance)
    if (!proche) return null
    const { nom, solidite } = etat.emplacements[proche.rang]!
    if (solidite >= difficulte.barricade.solidite) return null
    const action = solidite > 0 ? 'reparer' : 'poser'
    const aPayer = prixDuGeste(difficulte.barricade, solidite > 0, etat.rabais)
    const dedans = action === 'poser' && proche.distance < RAYON_JOUEUR + MARGE_VOLUME
    return { emplacement: nom, action, prix: aPayer, refus: etat.moment !== 'intermede' ? 'vague' : dedans ? 'dedans' : aPayer > etat.argent ? 'tropCher' : null, geste: 0 }
  }

  /** Une pièce posée quitte la partie, sans chute ni débris. */
  function enlever(nom: string) {
    const rang = etat.emplacements.findIndex((e) => e.nom === nom)
    regler(rang, 0)
    for (const liste of [emplacements, marques, rangs, etat.emplacements]) liste.splice(rang, 1)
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
    /** Rien ne ferme plus cet emplacement, sans chute ni débris : une porte qu'on rouvre. */
    ouvrir: (nom: string) => regler(emplacements.findIndex(([n]) => n === nom), 0),
    inviter,
    /** Le rang, dans la physique, de la tourelle debout de ce nom ; undefined s'il n'y en a pas. */
    tourelleDebout: (nom: string) => rangs[etat.emplacements.findIndex((e) => e.nom === nom && e.sorte === 'tourelle' && e.solidite > 0)],
    /** Ce qui empêche de poser, hors de la place elle-même : on ne pose qu'avec un kit, à tout moment (porteur, 2026-12-27), et sans limite de nombre (porteur, 2026-12-30). */
    refuser({ sorte, deplace }: Pick<Apercu, 'sorte' | 'deplace'>): Apercu['refus'] {
      return !deplace && etat[KITS[sorte]] < 1 ? 'sansKit' : null
    },
    /** Pose une pièce à cet endroit et rend son nom : neuve, contre un kit, ou la tourelle `deplace`, qui quitte sa place avec ce qu'il lui reste de solidité. */
    poser({ sorte, volume, deplace }: Omit<Apercu, 'sorte'> & { sorte: SorteDePiece }): string {
      const nom = `pose-${++posees}`
      const solidite = etat.emplacements.find((e) => e.nom === deplace)?.solidite ?? difficulte[sorte].solidite
      if (deplace) enlever(deplace)
      else etat[KITS[sorte]]--
      emplacements.push([nom, volume])
      marques.push(0)
      rangs.push(physique.ajouter(volume, sorte === 'mur'))
      etat.emplacements.push({ nom, solidite: 0, etat: 'vide', touche: false, posee: true, sorte, volume, ...(sorte === 'tourelle' && { regard: { lacet: volume.lacet ?? 0, tangage: 0 }, proche: null }) })
      regler(emplacements.length - 1, solidite)
      etat.evenements.push({ type: 'pose', emplacement: nom, prix: 0 })
      return nom
    },
    /**
     * Démonter : la touche tenue une seconde sur la pièce posée que le regard touche. Elle quitte la partie sans
     * débris, son kit est perdu. Un joueur enfermé se libère ainsi. Une tourelle se vise de même, mais ne se démonte pas : elle change de place.
     */
    demonter(tenue: boolean, yeux: Triplet, direction: Triplet) {
      const [visee] = etat.emplacements
        .flatMap(({ nom, sorte, solidite, volume }) => {
          const distance = sorte && solidite > 0 ? distanceAuRayon(yeux, direction, volume) : null
          return sorte && distance !== null && distance <= PORTEE_DE_DEMONTAGE ? [{ nom, sorte, volume, distance }] : []
        })
        .sort((a, b) => a.distance - b.distance)
      // Un mur du décor devant elle la cache ; un mur posé arrête ce rayon à sa propre surface.
      const cache = visee && (physique.lancerRayon(yeux, direction, visee.distance) ?? Infinity) < visee.distance - MARGE_VOLUME
      if (!visee || cache) {
        etat.demontage = null
        demontages[qui()] = AUCUN
        return
      }
      const { nom, sorte, volume } = visee
      const avant = demontages[qui()] ?? AUCUN
      const demontage = (demontages[qui()] = { emplacement: nom, pas: !tenue || sorte === 'tourelle' ? 0 : avant.emplacement === nom ? avant.pas + 1 : 1 })
      etat.demontage = { emplacement: nom, sorte, geste: demontage.pas / PAS_DE_DEMONTAGE }
      if (demontage.pas < PAS_DE_DEMONTAGE) return
      enlever(nom)
      etat.evenements.push({ type: 'demontage', emplacement: nom, sorte, volume })
      etat.demontage = null
    },
    /**
     * Au début d'une vague, et à chaque pièce posée pendant qu'elle dure : le plan de marche se refait avec les pièces debout, si elles ont changé.
     * Les pièces tombées restent dans l'état, vides : le son et l'image y lisent encore la place de leur chute.
     */
    dresserLePlan() {
      if (!perime) return
      const debout = emplacements.filter((_, rang) => etat.emplacements[rang]!.posee && etat.emplacements[rang]!.solidite > 0)
      navigation.refaire(Object.fromEntries(debout), etat.emplacements.filter((e) => e.sorte === 'mur').map((e) => e.nom))
      auPlan = new Set(debout.map(([nom]) => nom))
      perime = false
    },
    /**
     * Poser ou réparer : la touche tenue devant l'emplacement pendant toute la durée de pose ; l'argent part à la fin du geste.
     * Relâcher, s'éloigner, entrer dans le volume ou la fin de l'intermède l'annulent : rien n'est retiré. Rend ce qui vient
     * d'être fait, au pas où le geste finit.
     */
    // shortcut: la pose ne regarde pas si un ennemi se tient dans le volume, il n'y en a aucun pendant l'intermède, le seul moment où l'arène construit ; la pose libre, elle, le regarde (partie.ts).
    construire(interagir: boolean): { geste: 'pose' | 'reparation'; emplacement: string; prix: number } | null {
      let construit = null
      etat.invite = inviter()
      if (interagir && etat.invite?.refus === null) {
        const { emplacement, action, prix } = etat.invite
        const avant = gestes[qui()] ?? AUCUN
        const geste = (gestes[qui()] = { emplacement, pas: avant.emplacement === emplacement ? avant.pas + 1 : 1 })
        etat.invite.geste = geste.pas / PAS_DE_POSE
        if (geste.pas >= PAS_DE_POSE) {
          const fait = action === 'poser' ? 'pose' : 'reparation'
          payer(prix)
          regler(emplacements.findIndex(([nom]) => nom === emplacement), difficulte.barricade.solidite)
          etat.evenements.push({ type: fait, emplacement, prix })
          construit = { geste: fait, emplacement, prix } as const
          etat.invite = inviter()
        }
      }
      if (!interagir || !etat.invite || etat.invite.refus !== null) gestes[qui()] = AUCUN
      return construit
    },
    /**
     * Les coups des ennemis du pas : chacun retire à la barricade les dégâts de son type, à un mur une part seulement (`contreUnMur`) ; à zéro elle tombe, et les coups
     * suivants du pas sont perdus. Rend les emplacements dont la barricade vient de tomber.
     */
    frapper(frappes: ReturnType<Ennemis['avancer']>['frappes']): string[] {
      const tombees: string[] = []
      for (const [rang, e] of etat.emplacements.entries()) e.touche = --marques[rang]! > 0
      for (const { ennemi, type, barricade, part } of frappes) {
        const piece = etat.emplacements.find((e) => e.nom === barricade && e.solidite > 0)
        if (!piece) continue
        const degats = coupSur(piece.sorte, type, difficulte.ennemis[type].degats * part)
        etat.evenements.push({ type: 'frappe', emplacement: barricade, ennemi, degats })
        if (abimer(barricade, degats)) tombees.push(barricade)
      }
      return tombees
    },
  }
}
