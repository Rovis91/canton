// La partie : toute la logique du jeu, avancée pas à pas, sans affichage (ADR 0001).
import { STAND_DE_TIR, horsDuDecor, type Decor } from './decor.ts'
import { PISTOLET, creerArme, type EtatArme } from './arme.ts'
import { DEPLACEMENT, acceleration, versVitesse, vitesseDeSaut } from './deplacement.ts'
import { DIFFICULTES, composerVague, type Difficulte } from './difficulte.ts'
import { barrer, creerEnnemis, partLibre, type Depart, type EtatEnnemi } from './ennemis.ts'
import { MAX_ENNEMIS, creerNavigation } from './navigation.ts'
import { PAS, creerHasard, enPas } from './pas.ts'
import { creerPhysique, type Triplet } from './physique.ts'

export { PAS } from './pas.ts'
export { HAUTEUR_JOUEUR, RAYON_JOUEUR } from './physique.ts'

/** Hauteur des yeux du joueur au-dessus de ses pieds : c'est de là que part la balle. */
export const HAUTEUR_YEUX = 1.65
const PORTEE = 100
/** Le joueur : sa vie au début de la partie, et la part de chaque coup que prend son armure tant qu'il lui en reste. */
export const JOUEUR = { vie: 100, partArmure: 0.5 }
// Fixées par la spec, pas des valeurs de sensation : la durée de l'intermède, et le temps de touche tenue qui l'écourte.
const PAS_INTERMEDE = enPas(45)
const PAS_POUR_ECOURTER = enPas(0.5)

/** Ce que le joueur ou un robot demande pendant un pas. */
export interface Commandes {
  /** De -1 (reculer) à 1 (avancer). */
  avant: number
  /** De -1 (gauche) à 1 (droite). */
  droite: number
  /** Orientation de la vue autour de la verticale, en radians ; 0 = vers le nord (-z), positif = vers la gauche. */
  lacet: number
  /** Orientation de la vue vers le haut, en radians ; 0 = à l'horizontale. */
  tangage: number
  sprint: boolean
  saut: boolean
  /** Clic de tir tenu. */
  tir: boolean
  viser: boolean
  recharger: boolean
  /** Touche tenue : au bout d'une demi-seconde, l'intermède finit et la vague commence. */
  ecourter: boolean
}

export const COMMANDES_NEUTRES: Commandes = {
  avant: 0,
  droite: 0,
  lacet: 0,
  tangage: 0,
  sprint: false,
  saut: false,
  tir: false,
  viser: false,
  recharger: false,
  ecourter: false,
}

/** Ce qui s'est passé pendant le dernier pas, pour l'affichage et le son. */
export type Evenement =
  | { type: 'tir' }
  | { type: 'impact'; point: Triplet }
  | { /** Le joueur reçoit un coup de cet ennemi (son `id`) : ces points sont retirés à son armure et à sa vie. */ type: 'coup'; ennemi: number; degats: number }
  | { /** Une vague commence. */ type: 'vague'; numero: number }
  | { /** Une vague est finie : sa prime est versée. */ type: 'prime'; montant: number }

export interface Etat {
  /** Nombre de pas joués. */
  pas: number
  joueur: { x: number; z: number; /** Hauteur des pieds. */ pieds: number; auSol: boolean }
  /** À zéro, la partie est finie. */
  vie: number
  armure: number
  argent: number
  arme: EtatArme
  /** Numéro de la vague en cours, ou de la dernière finie pendant l'intermède qui la suit ; 0 avant la première. */
  vague: number
  /** La partie commence par un intermède, puis alterne vague et intermède. */
  moment: 'intermede' | 'vague'
  /** Pas qu'il reste à l'intermède ; 0 pendant une vague. */
  compteARebours: number
  /** Ennemis qu'il reste à tuer : ceux qui sont en jeu et ceux de la vague qui attendent leur tour aux entrées. */
  restants: number
  /** Les ennemis en jeu. */
  ennemis: EtatEnnemi[]
  /** Le bord de l'écran s'allume : un ennemi au moins donne le signal d'un coup au joueur. */
  signal: boolean
  /** Le joueur est mort : la partie n'avance plus. */
  finie: boolean
  evenements: Evenement[]
  compteurs: {
    mursTraverses: number
    /** Retours au départ du décor après une sortie de la salle ou de l'arène. */
    sorties: number
    /** Ennemis tués. */
    tues: number
    coupsRecus: number
    /** Ennemis restés sur place, renvoyés à une entrée. */
    replacements: number
  }
}

export interface Partie {
  readonly etat: Etat
  avancer(commandes: Commandes): void
  liberer(): void
}

export interface Options {
  /** Sans lui, le départ du décor. */
  depart?: { x: number; z: number; /** Hauteur des pieds au départ (sur l'estrade : 1). */ pieds?: number }
  /**
   * Des ennemis posés au premier pas, à la place des vagues : la partie reste alors dans son premier intermède, dont le compte
   * à rebours ne tourne pas. Pour les décors de test, la mesure et, liste vide, le circuit du robot.
   */
  ennemis?: Depart[]
  /** Sans lui, B. */
  difficulte?: Difficulte
  /** Armure au début de la partie, pour les essais : dans le jeu, le joueur commence sans armure. */
  armure?: number
  /** Le jeu donne l'arène ; sans décor, c'est le stand de tir, où restent les tests de E1. */
  decor?: Decor
  /** Graine des tirages au sort (dispersion des tirs) : elle vient de qui crée la partie, jamais de la partie. */
  graine?: number
  /** Remplace le générateur à graine, pour les tests. */
  hasard?: () => number
}

export async function creerPartie(options: Options = {}): Promise<Partie> {
  const decor = options.decor ?? STAND_DE_TIR
  const physique = await creerPhysique(decor.paves, options.depart ?? decor.depart)
  const navigation = await creerNavigation(decor)
  const difficulte = options.difficulte ?? DIFFICULTES.B
  const entrees = decor.entrees ?? []
  const ennemis = creerEnnemis(navigation, physique.lancerRayon, entrees)
  /** Les ennemis de la vague en cours qui ne sont pas encore apparus, dans l'ordre ; le délai avant le suivant, en pas. */
  let attente: ReturnType<typeof composerVague>['ennemis'] = []
  let cadence = 0
  let delai = 0
  /** Pas depuis lesquels la touche qui écourte l'intermède est tenue. */
  let tenue = 0
  const arme = creerArme(options.hasard ?? creerHasard(options.graine ?? 1))
  let vx = 0
  let vy = 0
  let vz = 0
  /** Axes sur lesquels le dernier pas a été arrêté par le décor. */
  let bloque = { x: false, z: false }
  const etat: Etat = {
    pas: 0,
    joueur: { x: 0, z: 0, pieds: 0, auSol: false },
    vie: JOUEUR.vie,
    armure: options.armure ?? 0,
    argent: difficulte.argentDeDepart,
    arme: arme.etat,
    vague: 0,
    moment: 'intermede',
    compteARebours: PAS_INTERMEDE,
    restants: 0,
    ennemis: [],
    signal: false,
    finie: false,
    evenements: [],
    compteurs: { mursTraverses: 0, sorties: 0, tues: 0, coupsRecus: 0, replacements: 0 },
  }

  function lireJoueur() {
    const j = physique.joueur()
    etat.joueur = { x: j.x, z: j.z, pieds: j.y, auSol: j.auSol }
  }
  lireJoueur()

  return {
    etat,
    avancer({ avant, droite, lacet, tangage, sprint, saut, tir, viser, recharger, ecourter }) {
      if (etat.finie) return
      etat.evenements = []
      const p = DEPLACEMENT
      const { auSol } = etat.joueur

      // Le tir part des yeux, avant le déplacement du pas.
      const balle = arme.avancer({ tir, viser, recharger, lacet, tangage })
      if (balle) {
        const yeux: Triplet = [etat.joueur.x, etat.joueur.pieds + HAUTEUR_YEUX, etat.joueur.z]
        const distance = physique.lancerRayon(yeux, balle, PORTEE)
        etat.evenements.push({ type: 'tir' })
        // La balle s'arrête au premier obstacle : un ennemi devant le décor la reçoit, un ennemi derrière un mur non.
        const touche = ennemis.tirer(yeux, balle, distance ?? PORTEE, PISTOLET.degats)
        if (touche?.mort) {
          etat.compteurs.tues++
          etat.argent += difficulte.ennemis[touche.type].gain
        }
        if (!touche && distance !== null)
          etat.evenements.push({ type: 'impact', point: [yeux[0] + balle[0] * distance, yeux[1] + balle[1] * distance, yeux[2] + balle[2] * distance] })
      }

      // Le sprint n'agit qu'en avançant ; tirer, viser ou recharger le coupe.
      const occupe = tir || viser || arme.etat.recharge > 0
      const allure = sprint && avant > 0 && !occupe ? p.sprint : p.marche
      const norme = Math.max(1, Math.hypot(avant, droite))
      const sin = Math.sin(lacet)
      const cos = Math.cos(lacet)
      const voulueX = ((-sin * avant + cos * droite) / norme) * allure
      const voulueZ = ((-cos * avant - sin * droite) / norme) * allure
      // Contre un obstacle, la vitesse demandée est gardée tant qu'on pousse (un saut pris collé passe dès l'obstacle franchi)
      // et oubliée dès qu'on cesse de pousser : sinon il faudrait la freiner, sans bouger, avant de repartir.
      if (bloque.x && voulueX * vx <= 0) vx = 0
      if (bloque.z && voulueZ * vz <= 0) vz = 0
      ;[vx, vz] = versVitesse(vx, vz, voulueX, voulueZ, acceleration(auSol), PAS)

      // La vitesse verticale n'est remise à zéro au sol que si elle descend : sinon un saut pris collé à l'estrade est annulé.
      if (auSol && vy <= 0) vy = 0
      // Pas de nouveau saut tant que le joueur monte : le long d'une arête, la physique le dit encore « au sol ».
      if (auSol && saut && vy <= 0) vy = vitesseDeSaut(PAS)
      vy -= p.gravite * PAS
      const { x: x0, z: z0 } = etat.joueur
      // Les ennemis barrent le passage, par cette règle et sans corps physique : là où ils étaient à la fin du pas précédent.
      let [dx, dz] = barrer(vx * PAS, vz * PAS, etat.joueur, etat.ennemis)
      // La règle vaut pour le déplacement réel : le long d'un mur, le décor renvoie le joueur vers un ennemi. Ce déplacement-là est
      // raccourci ; si le décor le dévie encore, pris entre un mur et un ennemi, le joueur ne bouge pas au sol ce pas-là.
      const prevu = physique.prevoirJoueur(dx, vy * PAS, dz)
      const part = partLibre(prevu.x, prevu.z, etat.joueur, etat.ennemis)
      if (part < 1) {
        ;[dx, dz] = [prevu.x * part, prevu.z * part]
        const raccourci = physique.prevoirJoueur(dx, vy * PAS, dz)
        if (partLibre(raccourci.x, raccourci.z, etat.joueur, etat.ennemis) < 1) dx = dz = 0
      }
      physique.deplacerJoueur(dx, vy * PAS, dz)
      lireJoueur()
      bloque = {
        x: Math.abs(etat.joueur.x - x0) < Math.abs(vx * PAS) / 2,
        z: Math.abs(etat.joueur.z - z0) < Math.abs(vz * PAS) / 2,
      }

      const { x, z, pieds } = etat.joueur
      const sorti = horsDuDecor(decor, x, pieds, z)
      if (sorti || physique.joueurDansLeDecor()) etat.compteurs.mursTraverses++
      if (sorti) {
        etat.compteurs.sorties++
        physique.placerJoueur(decor.depart.x, decor.depart.z)
        vx = vy = vz = 0
        bloque = { x: false, z: false }
        lireJoueur()
      }

      // Le déroulement. Des ennemis posés à la création en tiennent lieu : ils apparaissent au premier pas, et rien d'autre.
      if (options.ennemis) {
        if (etat.pas === 0) for (const depart of options.ennemis) ennemis.ajouter(depart.type, depart, difficulte.ennemis[depart.type].vie)
      } else if (etat.moment === 'intermede') {
        tenue = ecourter ? tenue + 1 : 0
        if (--etat.compteARebours <= 0 || tenue >= PAS_POUR_ECOURTER) {
          etat.moment = 'vague'
          etat.vague++
          etat.compteARebours = tenue = delai = 0
          ;({ ennemis: attente, cadence } = composerVague(difficulte, etat.vague))
          etat.evenements.push({ type: 'vague', numero: etat.vague })
        }
      }
      // La vague fait apparaître ses ennemis un à un, à sa cadence, chacun à une place libre de son entrée. Tant qu'il y a 30 ennemis
      // en jeu ou que l'entrée est encombrée, le suivant attend son tour, et tous ceux d'après derrière lui : aucun n'est perdu.
      const [suivant] = attente
      if (--delai <= 0 && suivant && etat.ennemis.length < MAX_ENNEMIS) {
        const entree = entrees[suivant.entree]
        if (!entree) throw new Error(`Vague ${etat.vague} : le décor n'a pas d'entrée de rang ${suivant.entree}`)
        const place = ennemis.placeLibre(suivant.type, entree, etat.joueur)
        if (place) {
          ennemis.ajouter(suivant.type, place, suivant.vie)
          attente.shift()
          delai = enPas(cadence)
        }
      }

      const { coups, replacements } = ennemis.avancer(etat.joueur)
      etat.ennemis = ennemis.etat()
      etat.signal = etat.ennemis.some((e) => e.signal)
      etat.compteurs.replacements += replacements
      for (const { ennemi, type } of coups) {
        // Tant qu'il en reste, l'armure prend sa part du coup, dans la limite de ce qu'il en reste ; la vie prend le reste.
        const { degats } = difficulte.ennemis[type]
        const pare = Math.min(etat.armure, degats * JOUEUR.partArmure)
        etat.armure -= pare
        etat.vie = Math.max(0, etat.vie - (degats - pare))
        etat.compteurs.coupsRecus++
        etat.evenements.push({ type: 'coup', ennemi, degats })
      }
      etat.finie = etat.vie <= 0
      // La vague finit au pas où son dernier ennemi meurt : sa prime est versée et l'intermède commence.
      if (etat.moment === 'vague' && attente.length === 0 && etat.ennemis.length === 0) {
        etat.moment = 'intermede'
        etat.compteARebours = PAS_INTERMEDE
        etat.argent += difficulte.prime
        etat.evenements.push({ type: 'prime', montant: difficulte.prime })
      }
      etat.restants = attente.length + etat.ennemis.length
      etat.pas++
    },
    liberer() {
      navigation.liberer()
      physique.liberer()
    },
  }
}
