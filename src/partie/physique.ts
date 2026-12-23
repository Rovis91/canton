// Seul module qui appelle Rapier (ADR 0001). API vérifiée sur les types 0.21.0 : docs/recherche/rapier.md.
import RAPIER from '@dimforge/rapier3d-compat'
import type { Pave } from './decor.ts'

export const RAYON_JOUEUR = 0.35
export const HAUTEUR_JOUEUR = 1.8
export const PAS = 1 / 60

const DEMI_HAUTEUR = HAUTEUR_JOUEUR / 2
// Écart que le contrôleur garde avec le décor : 0,05 et pas moins, voir l'issue 1066 de dimforge/rapier.
const ECART = 0.05
const SANS_ROTATION = { x: 0, y: 0, z: 0, w: 1 }

let rapierPret: Promise<void> | undefined

export interface Physique {
  /** Déplace le joueur d'au plus ce vecteur, en butant sur le décor, puis avance la physique d'un pas. */
  deplacerJoueur(dx: number, dy: number, dz: number): void
  joueur(): { x: number; y: number; z: number; auSol: boolean }
  /** Pose le joueur au sol à cet endroit, sans buter sur rien. */
  placerJoueur(x: number, z: number): void
  /** Vrai si la capsule du joueur recoupe un pavé du décor. */
  joueurDansLeDecor(): boolean
  liberer(): void
}

export async function creerPhysique(paves: Pave[], depart: { x: number; z: number }): Promise<Physique> {
  await (rapierPret ??= RAPIER.init())
  const monde = new RAPIER.World({ x: 0, y: 0, z: 0 }) // la gravité du joueur est tenue par la partie
  monde.timestep = PAS

  for (const { centre, taille, pente = 0 } of paves) {
    monde.createCollider(
      RAPIER.ColliderDesc.cuboid(taille[0] / 2, taille[1] / 2, taille[2] / 2)
        .setTranslation(...centre)
        .setRotation({ x: 0, y: 0, z: Math.sin(pente / 2), w: Math.cos(pente / 2) }),
    )
  }

  const corps = monde.createRigidBody(
    RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(depart.x, DEMI_HAUTEUR + ECART, depart.z),
  )
  const capsule = monde.createCollider(RAPIER.ColliderDesc.capsule(DEMI_HAUTEUR - RAYON_JOUEUR, RAYON_JOUEUR), corps)
  const controleur = monde.createCharacterController(ECART)
  controleur.setMaxSlopeClimbAngle(Math.PI / 4)
  controleur.setMinSlopeSlideAngle(Math.PI / 6)
  controleur.enableAutostep(0.3, 0.2, false)
  controleur.enableSnapToGround(0.3)
  // Un pas à vide : avant lui, ni le contrôleur ni les rayons ne voient le décor.
  monde.step()

  // Capsule témoin, 1 cm plus fine que celle du joueur : elle ne recoupe le décor que si le joueur y est entré.
  const temoin = new RAPIER.Capsule(DEMI_HAUTEUR - RAYON_JOUEUR, RAYON_JOUEUR - 0.01)
  let auSol = false

  return {
    deplacerJoueur(dx, dy, dz) {
      controleur.computeColliderMovement(capsule, { x: dx, y: dy, z: dz })
      auSol = controleur.computedGrounded()
      const mouvement = controleur.computedMovement()
      const p = corps.translation()
      corps.setNextKinematicTranslation({ x: p.x + mouvement.x, y: p.y + mouvement.y, z: p.z + mouvement.z })
      monde.step()
    },
    joueur() {
      const p = corps.translation()
      return { x: p.x, y: p.y - DEMI_HAUTEUR, z: p.z, auSol }
    },
    placerJoueur(x, z) {
      corps.setTranslation({ x, y: DEMI_HAUTEUR + ECART, z }, true)
      auSol = false
      monde.step()
    },
    joueurDansLeDecor() {
      return monde.intersectionWithShape(corps.translation(), SANS_ROTATION, temoin, undefined, undefined, capsule) !== null
    },
    liberer() {
      monde.free()
    },
  }
}
