// Par où l'on arrive au joueur (#96) : les accès de l'endroit où il est, et leur partage entre les ennemis, pour qu'ils ne viennent pas
// en colonne par le plus court. Logique pure ; ennemis.ts dit qui y a droit et quand.
import type { Lien } from './liens.ts'
import type { Allure, Navigation, Point } from './navigation.ts'
import { enPas } from './pas.ts'

type Passage = Pick<Lien, 'sorte' | 'de' | 'vers'>

export interface Acces {
  /** Où la route franchit les abords du joueur : ce qui distingue deux accès. */
  porte: Point
  /** D'où l'on prend cet accès par le plus court, et ce qu'il reste à marcher de là au joueur. */
  vias: { ou: Point; reste: number }[]
  /** Il ne se prend qu'en grimpant. */
  mur: boolean
  /** D'où il débouche sur le joueur, à quelques pas de lui : dans son dos ou devant lui. */
  approche: Point
  /** Une ouverture près du joueur : l'autre bout de ce passage, où aller une fois à son départ. */
  par?: Point
}

/** Les accès se cherchent depuis tant de points autour du joueur, à ces distances, à son étage et aux deux voisins, un par pas. */
const AUTOUR = { directions: 12, distances: [26, 45], etages: [0, -4.5, 4.5] }
const POINTS = AUTOUR.directions * AUTOUR.distances.length * AUTOUR.etages.length
/** Une route plus longue que cela depuis l'un de ces points n'est pas un accès : c'est le tour du quartier. */
const ROUTE_MAX = 90
/** Un grimpeur cherche aussi les ouvertures (fenêtre, brèche, bord) à cette distance du joueur, les plus proches d'abord, un pas chacune. */
const OUVERTURES = { distance: 20, combien: 32 }
/** L'approche est à cette distance du joueur, sur la route. */
const APPROCHE = 4
/** La porte est à cette distance du joueur, sur la route ; deux portes plus proches que `ecart` n'en font qu'une. */
const PORTE = { avant: 18, ecart: 6 }
/** Le joueur qui a bougé de plus que cela, ses accès se cherchent de nouveau. */
const BOUGE = 3
/** Le joueur resté là ce temps s'est installé : un grimpeur qui avait fini ses détours en cherche de nouveaux. */
const INSTALLE = enPas(4)
/** À moins de cela du joueur, en marchant, un ennemi ne fait plus de détour. */
export const TOUT_PRES = PORTE.avant + 4
/** Combien d'accès un ennemi choisit : après, il va au plus court. Un grimpeur recompte quand le joueur s'installe ailleurs (`INSTALLE`). */
export const DETOURS_AU_PLUS = 2
/** Ce qu'il accepte de marcher, en parts du plus court : un grimpeur va loin chercher un mur, là où l'on ne monte pas à pied, et plus loin encore le dos du joueur. */
const DETOUR = { marche: 1.6, grimpe: 2, dos: 3 }

const loin = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
const memePorte = (a: Acces, b: Acces) => a.mur === b.mur && loin(a.porte, b.porte) < PORTE.ecart

const longueur = (route: Point[]) => route.reduce((somme, p, i) => somme + (i ? loin(p, route[i - 1]!) : 0), 0)
/** Le point de cette route qui est à cette distance de son bout. */
function avantLaFin(route: Point[], distance: number): Point {
  for (let i = route.length - 1; i > 0; i--) {
    const [a, b] = [route[i - 1]!, route[i]!]
    const pas = loin(a, b)
    if (pas >= distance) return entre(b, a, distance / pas)
    distance -= pas
  }
  return route[0]!
}
const entre = (a: Point, b: Point, part: number): Point => ({ x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part, z: a.z + (b.z - a.z) * part })
/** Le point de cette route le plus proche de celui-là, à son étage et à deux mètres près ; null : elle n'y passe pas. */
function auPlusPres(route: Point[], de: Point): Point | null {
  let choix: Point | null = null
  for (const [i, p] of route.entries()) {
    const q = route[i + 1] ?? p
    const pas = Math.ceil(loin(p, q) / 2) || 1
    for (let k = 0; k <= pas; k++) {
      const la = entre(p, q, k / pas)
      if (Math.abs(la.y - de.y) < 2 && (!choix || loin(la, de) < loin(choix, de))) choix = la
    }
  }
  return choix
}

export function creerAcces(navigation: Navigation) {
  /** Par allure : les accès de `ou`, et la recherche en cours, qui les remplacera d'un coup. */
  const connus = new Map<Allure, { ou: Point; /** Depuis combien de pas il y est. */ pose: number; faits: Acces[]; recherche: { rang: number; trouves: Acces[]; ouvertures: Passage[] } | null }>()

  /** Les passages, dans chaque sens où ils se prennent, qui débouchent à l'étage du joueur et près de lui. */
  const ouvertures = (joueur: Point): Passage[] =>
    navigation.liens().flatMap(({ sorte, de, vers }) => [{ sorte, de, vers }, ...(sorte === 'saut' ? [] : [{ sorte, de: vers, vers: de }])])
      .filter(({ vers }) => Math.abs(vers.y - joueur.y) < 2 && loin(vers, joueur) < OUVERTURES.distance)
      .sort((a, b) => loin(a.vers, joueur) - loin(b.vers, joueur)).slice(0, OUVERTURES.combien)
  function ouvrir({ sorte, de, vers }: Passage, joueur: Point, trouves: Acces[]) {
    const suite = navigation.trajet(vers, joueur, 'marche')
    if (!suite || longueur(suite) > OUVERTURES.distance * 1.5) return
    // Une table ou un garde-corps dans la pièce même du joueur n'est pas une ouverture : de l'autre côté, on est déjà près de lui à pied.
    if ((navigation.chemin(de, joueur) ?? Infinity) < TOUT_PRES) return
    const route = [de, vers, ...suite]
    trouves.push({ porte: de, vias: [{ ou: de, reste: longueur(route) }], mur: sorte === 'grimpe', approche: avantLaFin(route, APPROCHE), par: vers })
  }

  function chercher(allure: Allure, joueur: Point, rang: number, trouves: Acces[]) {
    const { directions, distances, etages } = AUTOUR
    const angle = (2 * Math.PI * (rang % directions)) / directions
    const distance = distances[Math.floor(rang / directions) % distances.length]!
    const etage = etages[Math.floor(rang / directions / distances.length)]!
    const ou = navigation.sol({ x: joueur.x + Math.sin(angle) * distance, y: joueur.y + etage, z: joueur.z + Math.cos(angle) * distance }, { x: 4, y: 2, z: 4 })
    const route = ou && navigation.trajet(ou, joueur, allure)
    if (!route) return
    const reste = longueur(route)
    if (reste < TOUT_PRES || reste > ROUTE_MAX) return
    const porte = avantLaFin(route, PORTE.avant)
    const mur = allure === 'grimpe' && (navigation.chemin(porte, joueur, false, 'glisse') ?? Infinity) > PORTE.avant + 2
    const autre = trouves.find((a) => a.mur === mur && loin(a.porte, porte) < PORTE.ecart)
    if (autre) autre.vias.push({ ou, reste })
    else trouves.push({ porte, vias: [{ ou, reste }], mur, approche: avantLaFin(route, APPROCHE) })
  }

  return {
    /** Un pas : la recherche avance pour chacune de ces allures. `change` : une construction a fermé ou rouvert un passage. */
    avancer(joueur: Point, allures: Iterable<Allure>, change: boolean) {
      for (const allure of allures) {
        let sien = connus.get(allure)
        if (!sien || change || (!sien.recherche && loin(sien.ou, joueur) > BOUGE))
          connus.set(allure, (sien = { ou: joueur, pose: 0, faits: sien?.faits ?? [], recherche: { rang: 0, trouves: [], ouvertures: allure === 'grimpe' ? ouvertures(joueur) : [] } }))
        sien.pose++
        const { recherche } = sien
        if (!recherche) continue
        const { rang, trouves } = recherche
        if (rang < POINTS) chercher(allure, sien.ou, rang, trouves)
        else if (recherche.ouvertures[rang - POINTS]) ouvrir(recherche.ouvertures[rang - POINTS]!, sien.ou, trouves)
        if (++recherche.rang >= POINTS + recherche.ouvertures.length) Object.assign(sien, { faits: recherche.trouves, recherche: null })
      }
    },
    /** L'endroit où le joueur s'est installé ; null : il bouge. */
    installe: (allure: Allure) => ((connus.get(allure)?.pose ?? 0) > INSTALLE ? connus.get(allure)!.ou : null),
    /** Cet accès, s'il mène encore au joueur. */
    encore: (allure: Allure, sien: Acces) => connus.get(allure)?.faits.find((a) => memePorte(a, sien)) ?? null,
    /**
     * L'accès que prend un ennemi à `direct` du joueur par le plus court, et par où il y va ; null : aucun. Le moins pris par les autres, parmi
     * ceux qui ne l'allongent pas trop et dont le chemin ne passe pas d'abord près du joueur ; un grimpeur, d'abord celui qui débouche hors du
     * regard du joueur (`cache`), puis un mur. `vias` : où il va l'un après l'autre avant d'aller au joueur.
     */
    choisir(allure: Allure, de: Point, joueur: Point, direct: number, desAutres: Acces[], cache: (p: Point) => boolean): { acces: Acces; vias: Point[] } | null {
      const ordre = (connus.get(allure)?.faits ?? []).map((acces) => {
        const dos = allure === 'grimpe' && cache(acces.approche)
        const limite = direct * DETOUR[dos ? 'dos' : allure === 'grimpe' ? 'grimpe' : 'marche']
        const vias = acces.vias.map((v) => ({ ...v, auMoins: loin(de, v.ou) + v.reste })).filter((v) => v.auMoins <= limite).sort((a, b) => a.auMoins - b.auMoins)
        return { acces, vias, dos, limite, pris: desAutres.filter((a) => memePorte(a, acces)).length }
      }).filter(({ vias }) => vias.length).sort((a, b) => +b.dos - +a.dos || +b.acces.mur - +a.acces.mur || a.pris - b.pris || a.vias[0]!.auMoins - b.vias[0]!.auMoins)
      for (const { acces, vias, limite } of ordre)
        for (const { ou, reste } of vias.slice(0, 3)) {
          const aller = navigation.trajet(de, ou, allure)
          if (!aller || longueur(aller) + reste > limite) continue
          const la = auPlusPres(aller, joueur)
          // Au pied d'une ouverture, il est tout près du joueur par le mur : seul compte ce qu'il en est à pied.
          if (!la || (navigation.chemin(la, joueur, false, acces.par ? 'glisse' : allure) ?? Infinity) > TOUT_PRES) return { acces, vias: acces.par ? [ou, acces.par] : [ou] }
        }
      return null
    },
  }
}
