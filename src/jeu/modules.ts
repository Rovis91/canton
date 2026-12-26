// Le contrat des modules de la V1 : le décor et les armes, les goules, le son. Chacun vit dans son dossier et n'a qu'une entrée,
// `brancher(socle)` dans `src/<dossier>/brancher.ts` ; le jeu l'appelle ici et nulle part ailleurs. Un module lit la partie,
// il ne la change jamais. S'il échoue au chargement, il est laissé de côté et ce qu'il devait remplacer reste à l'écran.
import type { PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import type { Decor } from '../partie/decor.ts'
import type { Etat, Evenement } from '../partie/partie.ts'
import type { Vue } from './touches.ts'

/**
 * Ce que l'affichage de secours dessine, et qu'un module peut prendre à sa charge :
 * - `blocs` : les murs, sols, toits et objets gris du plan, le panier et son câble, les carrés rouges des entrées ;
 * - `lumiere` : la lumière du ciel et du soleil, et le fond uni ;
 * - `cassables`, `barricades` (planches et cadres orange), `bidons`, `boites` (munitions au sol), `marques` (impacts) ;
 * - `arme` : l'arme en main ;
 * - `ennemis` : les cylindres.
 */
export const PARTS = ['blocs', 'lumiere', 'cassables', 'barricades', 'bidons', 'boites', 'marques', 'arme', 'ennemis'] as const
export type Part = (typeof PARTS)[number]

/** Ce que le jeu prête à chaque module, une fois, au chargement. La caméra est dans la scène : une arme peut s'y accrocher. */
export interface Socle {
  scene: Scene
  /** Placée par le jeu à chaque image, avant `image` : œil du joueur, regard, recul, visée. Ne pas la bouger. */
  camera: PerspectiveCamera
  moteur: WebGLRenderer
  decor: Decor
}

/** Ce que le jeu donne à chaque image. */
export interface ImageDuJeu {
  /** Le joueur et les ennemis au pas d'avant : la place à dessiner est entre `avant` et `etat`, à la part `part` (0 à 1). Un ennemi se retrouve par son `id`. */
  avant: Pick<Etat, 'joueur' | 'ennemis'>
  etat: Etat
  part: number
  vue: Vue
  /** Secondes de jeu écoulées depuis l'image d'avant : 0 en pause. */
  ecoule: number
  /** Faux pendant l'ouverture, descente au câble comprise : pas d'arme à l'écran. */
  mains: boolean
}

export interface Module {
  /** Ce qu'il dessine lui-même, à la place de l'affichage de secours. Le son n'en a pas. */
  remplace?: Part[]
  /** À chaque image, juste avant le rendu, pause comprise (`ecoule` vaut alors 0). */
  image?(image: ImageDuJeu): void
  /** Après chaque pas de la partie (60 par seconde de jeu, plusieurs par image ou aucun), avant ses événements. */
  pas?(etat: Etat, vue: Vue): void
  /** À chaque événement d'un pas, dans l'ordre ; `etat` est celui de ce pas. Peut arriver plusieurs fois par image, ou aucune. */
  evenement?(evenement: Evenement, etat: Etat): void
  /** Une nouvelle partie commence : oublier corps, voix, impacts. Les `id` des ennemis repartent de 0. */
  nouvellePartie?(): void
  /** Dans un clic du joueur : le navigateur n'autorise le son qu'à partir de là. Appelée à chaque reprise. */
  demarrer?(): void
  pause?(enPause: boolean): void
  /** Le réglage du joueur, de 0 à 1. */
  volume?(volume: number): void
}

export type Brancher = (socle: Socle) => Promise<Module>

/** Les modules branchés, par leur nom. Une ligne par module, à son arrivée. */
const MODULES: Record<string, () => Promise<{ brancher: Brancher }>> = {
  decor: () => import('../objets/brancher.ts'),
  son: () => import('../son/brancher.ts'),
}

/** Charge les modules et les rend, avec le nom de ceux qui ont échoué (leur erreur est écrite dans la console). */
export async function chargerModules(socle: Socle, table = MODULES): Promise<{ modules: Module[]; echecs: string[] }> {
  const modules: Module[] = []
  const echecs: string[] = []
  await Promise.all(
    Object.entries(table).map(async ([nom, importer]) => {
      try {
        modules.push(await (await importer()).brancher(socle))
      } catch (erreur) {
        echecs.push(nom)
        console.error(`Module « ${nom} » laissé de côté :`, erreur)
      }
    }),
  )
  return { modules, echecs }
}
