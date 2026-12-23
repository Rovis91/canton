// La partie : toute la logique du jeu, avancée pas à pas, sans affichage (ADR 0001).
import { DEMI_SALLE, STAND_DE_TIR, type Pave } from './decor.ts'
import { TIRS, creerArme, type EtatArme } from './arme.ts'
import { DEPLACEMENTS, acceleration, versVitesse, vitesseDeSaut } from './deplacement.ts'
import { creerEnnemis, type EtatEnnemi } from './ennemis.ts'
import { creerNavigation } from './navigation.ts'
import { PAS, creerHasard } from './pas.ts'
import { creerPhysique, type Triplet } from './physique.ts'

export { PAS } from './pas.ts'
export { HAUTEUR_JOUEUR, RAYON_JOUEUR } from './physique.ts'

/** Hauteur des yeux du joueur au-dessus de ses pieds : c'est de là que part la balle. */
export const HAUTEUR_YEUX = 1.65
const PORTEE = 100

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
  /** Préréglage de déplacement à prendre (indice dans DEPLACEMENTS) ; absent = inchangé. */
  deplacement?: number
  /** Préréglage de tir à prendre (indice dans TIRS) ; absent = inchangé. */
  prereglageTir?: number
  /** Bouton « Ennemi » : faux retire les ennemis, vrai les remet ; absent = inchangé. */
  ennemi?: boolean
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
}

/** Ce qui s'est passé pendant le dernier pas, pour l'affichage et le son. */
export type Evenement = { type: 'tir' } | { type: 'impact'; point: Triplet } | { /** Le joueur reçoit un coup. */ type: 'coup' }

export interface Etat {
  /** Nombre de pas joués. */
  pas: number
  joueur: { x: number; z: number; /** Hauteur des pieds. */ pieds: number; auSol: boolean }
  arme: EtatArme
  ennemis: EtatEnnemi[]
  prereglages: { deplacement: number; tir: number }
  evenements: Evenement[]
  compteurs: {
    mursTraverses: number
    /** Retours au centre après une sortie de la salle. */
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
  depart?: { x: number; z: number; /** Hauteur des pieds au départ (sur l'estrade : 1). */ pieds?: number }
  /** Positions de départ des ennemis ; sans elles, un seul ennemi, apparu à l'entrée la plus éloignée du joueur. */
  ennemis?: { x: number; z: number }[]
  /** Remplace le stand de tir, pour les tests. */
  decor?: Pave[]
  /** Graine des tirages au sort (dispersion des tirs). */
  graine?: number
  /** Remplace le générateur à graine, pour les tests. */
  hasard?: () => number
}

export async function creerPartie(options: Options = {}): Promise<Partie> {
  const decor = options.decor ?? STAND_DE_TIR
  const physique = await creerPhysique(decor, options.depart ?? { x: 0, z: 0 })
  const navigation = await creerNavigation(decor)
  const ennemis = creerEnnemis(navigation, physique.lancerRayon, options.ennemis)
  let ennemisActifs = true
  const arme = creerArme(options.hasard ?? creerHasard(options.graine ?? 1))
  let vx = 0
  let vy = 0
  let vz = 0
  /** Axes sur lesquels le dernier pas a été arrêté par le décor. */
  let bloque = { x: false, z: false }
  const etat: Etat = {
    pas: 0,
    joueur: { x: 0, z: 0, pieds: 0, auSol: false },
    arme: arme.etat,
    ennemis: [],
    prereglages: { deplacement: 0, tir: 0 },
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
    avancer({ avant, droite, lacet, tangage, sprint, saut, tir, viser, recharger, deplacement, prereglageTir, ennemi }) {
      etat.evenements = []
      if (ennemi !== undefined) ennemisActifs = ennemi
      if (deplacement !== undefined && DEPLACEMENTS[deplacement]) etat.prereglages.deplacement = deplacement
      if (prereglageTir !== undefined && TIRS[prereglageTir]) {
        etat.prereglages.tir = prereglageTir
        arme.choisir(TIRS[prereglageTir])
      }
      const p = DEPLACEMENTS[etat.prereglages.deplacement]!
      const { auSol } = etat.joueur

      // Le tir part des yeux, avant le déplacement du pas.
      const balle = arme.avancer({ tir, viser, recharger, lacet, tangage })
      if (balle) {
        const yeux: Triplet = [etat.joueur.x, etat.joueur.pieds + HAUTEUR_YEUX, etat.joueur.z]
        const distance = physique.lancerRayon(yeux, balle, PORTEE)
        etat.evenements.push({ type: 'tir' })
        // La balle s'arrête au premier obstacle : un ennemi devant le décor la reçoit, un ennemi derrière un mur non.
        const touche = ennemis.tirer(yeux, balle, distance ?? PORTEE, TIRS[etat.prereglages.tir]!.ballesPourTuer)
        if (touche?.mort) etat.compteurs.tues++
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
      ;[vx, vz] = versVitesse(vx, vz, voulueX, voulueZ, acceleration(p, auSol), PAS)

      // La vitesse verticale n'est remise à zéro au sol que si elle descend : sinon un saut pris collé à l'estrade est annulé.
      if (auSol && vy <= 0) vy = 0
      // Pas de nouveau saut tant que le joueur monte : le long d'une arête, la physique le dit encore « au sol ».
      if (auSol && saut && vy <= 0) vy = vitesseDeSaut(p, PAS)
      vy -= p.gravite * PAS
      const { x: x0, z: z0 } = etat.joueur
      physique.deplacerJoueur(vx * PAS, vy * PAS, vz * PAS)
      lireJoueur()
      bloque = {
        x: Math.abs(etat.joueur.x - x0) < Math.abs(vx * PAS) / 2,
        z: Math.abs(etat.joueur.z - z0) < Math.abs(vz * PAS) / 2,
      }

      const { x, z, pieds } = etat.joueur
      const horsSalle = Math.abs(x) > DEMI_SALLE || Math.abs(z) > DEMI_SALLE || pieds < -0.5
      if (horsSalle || physique.joueurDansLeDecor()) etat.compteurs.mursTraverses++
      if (horsSalle) {
        etat.compteurs.sorties++
        physique.placerJoueur(0, 0)
        vx = vy = vz = 0
        bloque = { x: false, z: false }
        lireJoueur()
      }

      const { coups, replacements } = ennemis.avancer(etat.joueur, ennemisActifs)
      etat.ennemis = ennemis.etat()
      etat.compteurs.coupsRecus += coups
      etat.compteurs.replacements += replacements
      for (let n = 0; n < coups; n++) etat.evenements.push({ type: 'coup' })
      etat.pas++
    },
    liberer() {
      navigation.liberer()
      physique.liberer()
    },
  }
}
