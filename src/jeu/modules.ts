// Le contrat des modules de la V1 : le décor et les armes, les goules, le son. Chacun vit dans son dossier et n'a qu'une entrée,
// `brancher(socle)` dans `src/<dossier>/brancher.ts` ; le jeu l'appelle ici et nulle part ailleurs. Un module lit la partie,
// il ne la change jamais. S'il échoue au chargement, il est laissé de côté et ce qu'il devait remplacer reste à l'écran.
import type { PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import type { Bruit, Ecran } from '../interface/interface.ts'
import type { Decor } from '../partie/decor.ts'
import type { Etat, Evenement } from '../partie/partie.ts'
import type { Tetes } from '../partie/zones.ts'
import type { Vue } from './touches.ts'

/**
 * Ce que l'affichage de secours dessine, et qu'un module peut prendre à sa charge :
 * - `blocs` : les murs, sols, toits et objets gris du plan, le panier et son câble ;
 * - `lumiere` : la lumière du ciel et du soleil, et le fond uni ;
 * - `cassables`, `barricades` (barricades et murs que le joueur pose, et celui qu'il a en main : `etat.apercu`), `tourelles` (de même), `mines` (`etat.mines`, et celle en main), `barbeles` (de même), `caisses` (scellées : `etat.caisses`), `materiaux` (ceux au sol : `etat.materiaux`), `atelier` (son établi : `decor.atelier`), `scelles` (les accès scellés : `etat.scelles`), `bidons`, `boites` (munitions au sol), `marques` (impacts) ;
 * - `arme` : l'arme en main ;
 * - `ennemis` : les cylindres ;
 * - `zones` : les fermetures et leurs trois états (`etat.ouvertures.fermetures`), les passages refaits (`etat.ouvertures.passages`) et la cloche (`decor.cloche`) ;
 * - `pistolets` : ceux qui restent à prendre (`etat.pistolets`) ;
 * - `gong` : le portique et son disque (`decor.gong`) ;
 * - `grenades` : celles qui ont quitté la main (`etat.grenades`) ;
 * - `filets` : ceux des pêcheurs, en l'air (`etat.filets`) ;
 * - `grappin` : celui du boss, sa chaîne et son crochet (`etat.grappin`) ;
 * - `mailloche` : ce qu'on tient pendant un coup au corps à corps (événement `corpsACorps`).
 */
export const PARTS = ['blocs', 'lumiere', 'cassables', 'barricades', 'tourelles', 'mines', 'barbeles', 'caisses', 'materiaux', 'atelier', 'scelles', 'bidons', 'boites', 'marques', 'arme', 'ennemis', 'zones', 'pistolets', 'gong', 'grenades', 'cocktails', 'feux', 'filets', 'grappin', 'mailloche', 'temple'] as const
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
  /** Secondes de jeu écoulées depuis l'image d'avant : 0 en pause. Pendant la chute du joueur (mort.ts), le temps passe encore, la partie non. */
  ecoule: number
  /** Faux pendant l'ouverture, descente au câble comprise, pendant un coup de mailloche, avec une barricade à poser et dès la mort : pas d'arme à l'écran. */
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
  /** Où l'écran montre la tête de chaque ennemi : ce qu'un tir à la tête doit toucher. Lu au pas où le joueur tire ou frappe. */
  tetes?(): Tetes
  /** Une nouvelle partie commence : oublier corps, voix, impacts. Les `id` des ennemis repartent de 0. */
  nouvellePartie?(): void
  /** Dans un clic du joueur : le navigateur n'autorise le son qu'à partir de là. Appelée à chaque reprise. */
  demarrer?(): void
  pause?(enPause: boolean): void
  /** Le réglage du joueur, de 0 à 1. */
  volume?(volume: number): void
  /** Un geste dans les menus. Comme `ecran`, muet jusqu'à la fin du chargement : ce qui vient avant est perdu, le premier accueil compris. */
  bruit?(geste: Bruit): void
  /** L'écran montré, ou null en jeu. */
  ecran?(nom: Ecran | null): void
}

/** N'ajouter à la scène qu'une fois tout chargé : ce qu'un module en échec y a mis y reste. */
export type Brancher = (socle: Socle) => Promise<Module>

/** Les modules branchés, par leur nom. Une ligne par module, à son arrivée. */
const MODULES: Record<string, () => Promise<{ brancher: Brancher }>> = {
  decor: () => import('../objets/brancher.ts'),
  son: () => import('../son/brancher.ts'),
  goules: () => import('../goules/brancher.ts'),
}

/** Au-delà, un module qui ne répond pas est laissé de côté : une connexion lente charge les 14 Mo du jeu en moins. */
const ATTENTE_MS = 120_000

/** Charge les modules et les rend, avec le nom de ceux qui ont échoué (leur erreur est écrite dans la console). */
export async function chargerModules(socle: Socle, table = MODULES, attente = ATTENTE_MS): Promise<{ modules: Module[]; echecs: string[] }> {
  const modules: Module[] = []
  const echecs: string[] = []
  await Promise.all(
    Object.entries(table).map(async ([nom, importer]) => {
      try {
        const tard = new Promise<never>((_, rejeter) => setTimeout(() => rejeter(new Error(`pas de réponse en ${attente / 1000} s`)), attente))
        modules.push(await Promise.race([importer().then(({ brancher }) => brancher(socle)), tard]))
      } catch (erreur) {
        echecs.push(nom)
        console.error(`Module « ${nom} » laissé de côté :`, erreur)
      }
    }),
  )
  return { modules, echecs }
}

/**
 * Rend de quoi appeler chaque module. Celui qui jette en jeu est retiré de la liste, nommé dans la console, et `rendre` redonne ses
 * parts aux blocs : la partie continue.
 */
export function creerAppel(modules: Module[], rendre: (parts: Part[]) => void) {
  return (faire: (module: Module) => void) => {
    for (const module of [...modules]) {
      try {
        faire(module)
      } catch (erreur) {
        console.error('Module débranché en jeu :', erreur)
        modules.splice(modules.indexOf(module), 1)
        rendre(module.remplace ?? [])
      }
    }
  }
}
