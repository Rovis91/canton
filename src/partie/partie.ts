// La partie : toute la logique du jeu, avancée pas à pas, sans affichage (ADR 0001).
import { DEMI_SALLE, STAND_DE_TIR } from './decor.ts'
import { DEPLACEMENT_A, versVitesse } from './deplacement.ts'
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
}

export const COMMANDES_NEUTRES: Commandes = { avant: 0, droite: 0, lacet: 0 }

export interface Etat {
  /** Nombre de pas joués. */
  pas: number
  joueur: { x: number; z: number; /** Hauteur des pieds. */ pieds: number; auSol: boolean }
  compteurs: { mursTraverses: number }
}

export interface Partie {
  readonly etat: Etat
  avancer(commandes: Commandes): void
  liberer(): void
}

export async function creerPartie(options: { depart?: { x: number; z: number } } = {}): Promise<Partie> {
  const physique = await creerPhysique(STAND_DE_TIR, options.depart ?? { x: 0, z: 0 })
  const prereglage = DEPLACEMENT_A
  let vx = 0
  let vy = 0
  let vz = 0
  const etat: Etat = { pas: 0, joueur: { x: 0, z: 0, pieds: 0, auSol: false }, compteurs: { mursTraverses: 0 } }

  function lireJoueur() {
    const j = physique.joueur()
    etat.joueur = { x: j.x, z: j.z, pieds: j.y, auSol: j.auSol }
  }
  lireJoueur()

  return {
    etat,
    avancer({ avant, droite, lacet }) {
      const norme = Math.max(1, Math.hypot(avant, droite))
      const sin = Math.sin(lacet)
      const cos = Math.cos(lacet)
      const voulueX = ((-sin * avant + cos * droite) / norme) * prereglage.marche
      const voulueZ = ((-cos * avant - sin * droite) / norme) * prereglage.marche
      ;[vx, vz] = versVitesse(vx, vz, voulueX, voulueZ, prereglage, PAS)
      if (etat.joueur.auSol && vy <= 0) vy = 0
      vy -= prereglage.gravite * PAS
      physique.deplacerJoueur(vx * PAS, vy * PAS, vz * PAS)
      lireJoueur()

      const { x, z, pieds } = etat.joueur
      const horsSalle = Math.abs(x) > DEMI_SALLE || Math.abs(z) > DEMI_SALLE || pieds < -0.5
      if (horsSalle || physique.joueurDansLeDecor()) etat.compteurs.mursTraverses++
      etat.pas++
    },
    liberer() {
      physique.liberer()
    },
  }
}
