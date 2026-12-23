// La partie : toute la logique du jeu, avancée pas à pas, sans affichage (ADR 0001).
import { DEMI_SALLE, STAND_DE_TIR } from './decor.ts'
import { DEPLACEMENTS, acceleration, versVitesse, vitesseDeSaut } from './deplacement.ts'
import { PAS, creerPhysique } from './physique.ts'

export { HAUTEUR_JOUEUR, PAS, RAYON_JOUEUR } from './physique.ts'

/** Ce que le joueur ou un robot demande pendant un pas. */
export interface Commandes {
  /** De -1 (reculer) à 1 (avancer). */
  avant: number
  /** De -1 (gauche) à 1 (droite). */
  droite: number
  /** Orientation de la vue autour de la verticale, en radians ; 0 = vers le nord (-z), positif = vers la gauche. */
  lacet: number
  sprint: boolean
  saut: boolean
  /** Préréglage de déplacement à prendre (indice dans DEPLACEMENTS) ; absent = inchangé. */
  deplacement?: number
}

export const COMMANDES_NEUTRES: Commandes = { avant: 0, droite: 0, lacet: 0, sprint: false, saut: false }

export interface Etat {
  /** Nombre de pas joués. */
  pas: number
  joueur: { x: number; z: number; /** Hauteur des pieds. */ pieds: number; auSol: boolean }
  prereglages: { deplacement: number }
  compteurs: { mursTraverses: number; /** Retours au centre après une sortie de la salle. */ sorties: number }
}

export interface Partie {
  readonly etat: Etat
  avancer(commandes: Commandes): void
  liberer(): void
}

export async function creerPartie(options: { depart?: { x: number; z: number } } = {}): Promise<Partie> {
  const physique = await creerPhysique(STAND_DE_TIR, options.depart ?? { x: 0, z: 0 })
  let vx = 0
  let vy = 0
  let vz = 0
  const etat: Etat = {
    pas: 0,
    joueur: { x: 0, z: 0, pieds: 0, auSol: false },
    prereglages: { deplacement: 0 },
    compteurs: { mursTraverses: 0, sorties: 0 },
  }

  function lireJoueur() {
    const j = physique.joueur()
    etat.joueur = { x: j.x, z: j.z, pieds: j.y, auSol: j.auSol }
  }
  lireJoueur()

  return {
    etat,
    avancer({ avant, droite, lacet, sprint, saut, deplacement }) {
      if (deplacement !== undefined && DEPLACEMENTS[deplacement]) etat.prereglages.deplacement = deplacement
      const p = DEPLACEMENTS[etat.prereglages.deplacement]!
      const { auSol } = etat.joueur

      // Le sprint n'agit qu'en avançant.
      const allure = sprint && avant > 0 ? p.sprint : p.marche
      const norme = Math.max(1, Math.hypot(avant, droite))
      const sin = Math.sin(lacet)
      const cos = Math.cos(lacet)
      const voulueX = ((-sin * avant + cos * droite) / norme) * allure
      const voulueZ = ((-cos * avant - sin * droite) / norme) * allure
      ;[vx, vz] = versVitesse(vx, vz, voulueX, voulueZ, acceleration(p, auSol), PAS)

      // La vitesse verticale n'est remise à zéro au sol que si elle descend : sinon un saut pris collé à l'estrade est annulé.
      if (auSol && vy <= 0) vy = 0
      if (auSol && saut) vy = vitesseDeSaut(p, PAS)
      vy -= p.gravite * PAS
      physique.deplacerJoueur(vx * PAS, vy * PAS, vz * PAS)
      lireJoueur()

      const { x, z, pieds } = etat.joueur
      const horsSalle = Math.abs(x) > DEMI_SALLE || Math.abs(z) > DEMI_SALLE || pieds < -0.5
      if (horsSalle || physique.joueurDansLeDecor()) etat.compteurs.mursTraverses++
      if (horsSalle) {
        etat.compteurs.sorties++
        physique.placerJoueur(0, 0)
        vx = vy = vz = 0
        lireJoueur()
      }
      etat.pas++
    },
    liberer() {
      physique.liberer()
    },
  }
}
