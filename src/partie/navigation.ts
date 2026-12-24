// La navigation des ennemis : le seul module qui appelle recast-navigation (docs/recherche/navigation.md).
// https://github.com/isaac-mason/recast-navigation-js
import { Crowd, NavMeshQuery, init, type NavMesh } from 'recast-navigation'
import { generateSoloNavMesh } from 'recast-navigation/generators'
import type { Pave } from './decor.ts'
import { PAS } from './pas.ts'

/** Gabarit de l'ennemi, en mètres : le maillage de navigation est calculé pour lui. */
export const COTE_ENNEMI = 0.6
export const HAUTEUR_ENNEMI = 1.6

const CELLULE = 0.15
const HAUTEUR_CELLULE = 0.1
// shortcut: 32 agents au plus (la mesure en pose 30) ; au-delà, recast rend un agent vide sans erreur. À relever avant de poser plus de 32 ennemis (E2).
const MAX_AGENTS = 32

export interface Agent {
  position(): { x: number; y: number; z: number }
  /** Va vers ce point, par le plus court chemin praticable. */
  viser(x: number, y: number, z: number): void
  arreter(): void
  /** Pose l'agent à cet endroit du sol, sans trajet. */
  placer(x: number, z: number): void
  retirer(): void
}

export interface Navigation {
  ajouter(x: number, z: number, vitesse: number): Agent
  /** Avance tous les agents d'un pas. */
  avancer(): void
  liberer(): void
}

/** Les douze triangles de chaque pavé ; le dessus est orienté vers le haut, c'est lui que recast juge praticable. */
function triangles(paves: Pave[]) {
  const positions: number[] = []
  const indices: number[] = []
  for (const { centre, taille, pente = 0, penteNord = 0 } of paves) {
    const base = positions.length / 3
    const cos = Math.cos(pente || penteNord)
    const sin = Math.sin(pente || penteNord)
    for (let coin = 0; coin < 8; coin++) {
      const x = ((coin & 1) - 0.5) * taille[0]
      const y = (((coin >> 1) & 1) - 0.5) * taille[1]
      const z = (((coin >> 2) & 1) - 0.5) * taille[2]
      if (penteNord) positions.push(centre[0] + x, centre[1] + y * cos - z * sin, centre[2] + y * sin + z * cos)
      else positions.push(centre[0] + x * cos - y * sin, centre[1] + x * sin + y * cos, centre[2] + z)
    }
    // dessus, dessous, puis les quatre côtés
    for (const i of [2, 6, 7, 2, 7, 3, 0, 1, 5, 0, 5, 4, 0, 4, 6, 0, 6, 2, 1, 3, 7, 1, 7, 5, 0, 2, 3, 0, 3, 1, 4, 5, 7, 4, 7, 6]) indices.push(base + i)
  }
  return { positions, indices }
}

let recastPret: Promise<void> | undefined
// Un maillage par décor, calculé une fois et gardé pour toute la durée du programme : les parties n'en créent que la foule.
const maillages = new WeakMap<Pave[], { maillage: NavMesh; requete: NavMeshQuery }>()

export async function creerNavigation(paves: Pave[]): Promise<Navigation> {
  await (recastPret ??= init())
  if (!maillages.has(paves)) {
    const { positions, indices } = triangles(paves)
    const resultat = generateSoloNavMesh(positions, indices, {
      cs: CELLULE,
      ch: HAUTEUR_CELLULE,
      // en cellules : l'ennemi garde 15 cm de marge aux murs, et monte la dalle de 25 cm mais pas l'estrade de 1 m
      walkableRadius: Math.ceil((COTE_ENNEMI / 2 + 0.15) / CELLULE),
      walkableHeight: Math.ceil(HAUTEUR_ENNEMI / HAUTEUR_CELLULE),
      walkableClimb: Math.ceil(0.3 / HAUTEUR_CELLULE),
      walkableSlopeAngle: 45,
    })
    if (!resultat.success) throw new Error(`Maillage de navigation : ${resultat.error}`)
    maillages.set(paves, { maillage: resultat.navMesh, requete: new NavMeshQuery(resultat.navMesh) })
  }
  const { maillage, requete } = maillages.get(paves)!
  const foule = new Crowd(maillage, { maxAgents: MAX_AGENTS, maxAgentRadius: COTE_ENNEMI / 2 })
  // Le point praticable le plus proche, ou null s'il n'y en a pas à 2 m (1,5 m en hauteur) : joueur en plein saut depuis l'estrade.
  const surLeMaillage = (x: number, y: number, z: number) => {
    const { success, point } = requete.findClosestPoint({ x, y, z }, { halfExtents: { x: 2, y: 1.5, z: 2 } })
    return success ? point : null
  }

  return {
    ajouter(x, z, vitesse) {
      const agent = foule.addAgent(surLeMaillage(x, 0, z) ?? { x, y: 0, z }, {
        radius: COTE_ENNEMI / 2,
        height: HAUTEUR_ENNEMI,
        maxSpeed: vitesse,
        // Départs et arrêts francs : l'ennemi est à sa vitesse en trois pas.
        maxAcceleration: vitesse * 20,
      })
      let cible = { x: NaN, y: NaN, z: NaN }
      return {
        position: () => agent.position(),
        viser(cx, cy, cz) {
          // Un nouveau trajet n'est demandé que si la cible a bougé de 20 cm : le demander à chaque pas le recalcule pour rien.
          if (Math.hypot(cx - cible.x, cy - cible.y, cz - cible.z) < 0.2) return
          const point = surLeMaillage(cx, cy, cz)
          if (!point) return // il garde sa cible précédente
          cible = { x: cx, y: cy, z: cz }
          agent.requestMoveTarget(point)
        },
        arreter() {
          cible = { x: NaN, y: NaN, z: NaN }
          agent.resetMoveTarget()
        },
        placer(px, pz) {
          cible = { x: NaN, y: NaN, z: NaN }
          agent.teleport(surLeMaillage(px, 0, pz) ?? { x: px, y: 0, z: pz })
        },
        retirer: () => foule.removeAgent(agent),
      }
    },
    avancer() {
      // Toujours le pas fixe : avec le temps écoulé depuis la dernière image, la foule n'est plus rejouable à l'identique.
      foule.update(PAS)
    },
    liberer() {
      foule.destroy()
    },
  }
}
