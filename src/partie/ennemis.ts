// Les ennemis de E2 : la boule et la boule blindée (spec E2, « Ennemis » et « Joueur »). Poursuite, signal, coup, points de
// vie, mort et retour, et la règle qui leur fait barrer le passage du joueur.
// shortcut: le replacement est encore celui de E1, il replace aussi un ennemi qui attend son tour derrière les autres ; la règle
// de la spec E2 (« Replacement ») vient au ticket #16.
import type { Entree } from './decor.ts'
import { RAYON_BLINDEE, RAYON_BOULE, type Agent, type Navigation } from './navigation.ts'
import { enPas } from './pas.ts'
import { HAUTEUR_JOUEUR, RAYON_JOUEUR, type Physique, type Triplet } from './physique.ts'

/**
 * Les deux types d'ennemis, des sphères. Le rayon est fixé par la spec ; le reste est valeur de sensation :
 * vitesse en m/s (la boule à 4 m/s est le choix du porteur, DECISIONS.md du 2026-12-24), points de vie, puis les deux portées,
 * mesurées au sol du bord de l'ennemi au centre du joueur : celle où il donne le signal, celle où son coup porte.
 */
export const TYPES = {
  boule: { rayon: RAYON_BOULE, vitesse: 4, vie: 30, portee: 1.2, frappe: 1.6 },
  blindee: { rayon: RAYON_BLINDEE, vitesse: 2.5, vie: 150, portee: 1.2, frappe: 1.6 },
}
export type TypeEnnemi = keyof typeof TYPES

/** shortcut: en attendant les vagues, les ennemis que le jeu fait tourner sans fin dans l'arène ; à retirer au ticket #14. */
export const HORDE: TypeEnnemi[] = ['boule', 'boule', 'boule', 'blindee', 'boule', 'boule', 'boule', 'blindee']

/** Écart de hauteur maximal entre les pieds du joueur et ceux de l'ennemi pour un signal ou un coup. */
const ECART_HAUTEUR = 1.5
/** L'ennemi s'arrête quand son bord est à cette distance du centre du joueur, au sol : il reste hors du corps du joueur. */
export const DISTANCE_ARRET = 0.6
/** Les ennemis barrent : le joueur ne s'approche pas de l'axe d'un ennemi à moins de la somme de leurs rayons plus cette marge. */
const MARGE_BARRAGE = 0.05
/**
 * Deux ennemis se recoupent quand leurs centres sont plus proches que cette part de la somme de leurs rayons. Celui des deux
 * qui est le plus loin du joueur s'arrête alors : sans cela, autour d'un joueur dans un coin, la horde presse ses premiers rangs
 * les uns dans les autres (essais du ticket #13, trente ennemis : centres à 0,4 fois la somme des rayons sans cette règle, 0,8 avec).
 */
const RECOUPEMENT = 0.95
export const PAS_SIGNAL = enPas(0.4)
/** Pas sans signal après la fin d'un signal : avec le pas où le signal reprend et ses 24 pas, deux coups sont séparés de 60 pas au moins. */
export const PAS_REPOS = 35
export const PAS_RETOUR = enPas(1.5)
const PAS_REPLACEMENT = enPas(5)
const DEPLACEMENT_MINIMAL = 0.5
/** Durée pendant laquelle un ennemi touché marque le coup. */
const PAS_MARQUE = 6

interface Corps {
  x: number
  z: number
  /** Hauteur des pieds. */
  pieds: number
}

/** Où et sous quel type un ennemi apparaît pour la première fois. */
export interface Depart extends Omit<Corps, 'pieds'> {
  type: TypeEnnemi
  /** Sans elle, le sol : 0. */
  pieds?: number
}

export interface EtatEnnemi extends Corps {
  type: TypeEnnemi
  /** Points de vie restants. */
  vie: number
  /** Il donne le signal : son coup tombe à la fin. */
  signal: boolean
  /** Il vient d'être touché par une balle. */
  touche: boolean
}

/** À portée : du bord de l'ennemi au centre du joueur, au sol ; 1,5 m au plus entre leurs pieds ; aucun pavé du décor entre les deux centres. */
export function aPortee(ennemi: Corps, rayon: number, joueur: Corps, portee: number, lancerRayon: Physique['lancerRayon']): boolean {
  const sol = Math.hypot(joueur.x - ennemi.x, joueur.z - ennemi.z)
  if (sol > rayon + portee || Math.abs(joueur.pieds - ennemi.pieds) > ECART_HAUTEUR) return false
  const de: Triplet = [ennemi.x, ennemi.pieds + rayon, ennemi.z]
  const vers: Triplet = [joueur.x - de[0], joueur.pieds + HAUTEUR_JOUEUR / 2 - de[1], joueur.z - de[2]]
  const longueur = Math.hypot(...vers)
  return longueur === 0 || lancerRayon(de, [vers[0] / longueur, vers[1] / longueur, vers[2] / longueur], longueur) === null
}

/** Chaque ennemi que le joueur recoupe en hauteur : la direction au sol vers son axe, et ce dont le joueur peut encore s'en approcher. */
function* barrages(joueur: Corps, ennemis: EtatEnnemi[]) {
  for (const e of ennemis) {
    const { rayon } = TYPES[e.type]
    if (joueur.pieds >= e.pieds + 2 * rayon || joueur.pieds + HAUTEUR_JOUEUR <= e.pieds) continue
    const distance = Math.hypot(e.x - joueur.x, e.z - joueur.z)
    if (distance === 0) continue // exactement dans l'axe : toute direction l'en éloigne
    yield { versX: (e.x - joueur.x) / distance, versZ: (e.z - joueur.z) / distance, permis: Math.max(0, distance - (RAYON_JOUEUR + rayon + MARGE_BARRAGE)) }
  }
}

/**
 * Les ennemis barrent (spec E2, « Joueur ») : rend le déplacement au sol du joueur, privé de ce qui l'amènerait à moins de
 * la somme des rayons plus 5 cm de l'axe d'un ennemi qu'il recoupe en hauteur. Il glisse le long d'un ennemi, passe par-dessus
 * quand ses pieds sont plus haut que lui, en sort en s'éloignant s'il est dedans ; pris entre deux, il ne bouge pas.
 */
export function barrer(dx: number, dz: number, joueur: Corps, ennemis: EtatEnnemi[]): [number, number] {
  const retenir = (x: number, z: number): [number, number] => {
    for (const { versX, versZ, permis } of barrages(joueur, ennemis)) {
      const approche = x * versX + z * versZ
      if (approche <= permis) continue
      x -= (approche - permis) * versX
      z -= (approche - permis) * versZ
    }
    return [x, z]
  }
  const [x, z] = retenir(dx, dz)
  // Ce qu'un ennemi a retiré peut rapprocher d'un autre : si une seconde passe retire encore, le joueur est pris entre deux.
  const [x2, z2] = retenir(x, z)
  return Math.hypot(x2 - x, z2 - z) < 1e-9 ? [x, z] : [0, 0]
}

/**
 * La même règle pour le déplacement que la physique rend : le décor a pu renvoyer le joueur vers un ennemi (il glisse le long
 * d'un mur). Rend la part de ce déplacement, de 0 à 1, qui ne l'amène pas plus près d'un ennemi que la règle ne le permet :
 * dévié une seconde fois, il retournerait dans le mur ; raccourci, il suit le même trajet.
 */
export function partLibre(dx: number, dz: number, joueur: Corps, ennemis: EtatEnnemi[]): number {
  let part = 1
  for (const { versX, versZ, permis } of barrages(joueur, ennemis)) {
    const approche = dx * versX + dz * versZ
    // Au micron près : la physique arrondit ce qu'elle rend.
    if (approche > permis + 1e-6) part = Math.min(part, permis / approche)
  }
  return part
}

/** L'entrée la plus éloignée du joueur en ligne droite au sol ; à égalité, la première de la liste. */
export function entreeLaPlusEloignee(entrees: Entree[], joueur: { x: number; z: number }): Entree | undefined {
  const distance = ({ x, z }: Entree) => Math.hypot(x - joueur.x, z - joueur.z)
  return entrees.reduce<Entree | undefined>((loin, entree) => (!loin || distance(entree) > distance(loin) + 1e-9 ? entree : loin), undefined)
}

/** Les neuf places du carré d'une entrée, à 1,5 m l'une de l'autre : son centre d'abord, puis autour. */
const PLACES = [4, 0, 1, 2, 3, 5, 6, 7, 8].map((rang) => ({ x: ((rang % 3) - 1) * 1.5, z: (Math.floor(rang / 3) - 1) * 1.5 }))

/** Positions de départ d'un groupe d'ennemis, répartis tour à tour entre les entrées, chacun à une place de la sienne. */
export function departsAuxEntrees(entrees: Entree[], types: TypeEnnemi[]): Depart[] {
  return types.map((type, i) => {
    const { x, z, pieds } = entrees[i % entrees.length]!
    const place = PLACES[Math.floor(i / entrees.length) % PLACES.length]!
    return { type, x: x + place.x, z: z + place.z, pieds }
  })
}

/** Distance à laquelle le rayon (direction unitaire) entre dans la sphère, ou null s'il la manque. */
function distanceSphere(origine: Triplet, direction: Triplet, centre: Triplet, rayon: number): number | null {
  const vers = [centre[0] - origine[0], centre[1] - origine[1], centre[2] - origine[2]] as const
  const auPlusPres = vers[0] * direction[0] + vers[1] * direction[1] + vers[2] * direction[2]
  const ecart2 = vers[0] ** 2 + vers[1] ** 2 + vers[2] ** 2 - auPlusPres ** 2
  if (ecart2 > rayon ** 2) return null
  const demiCorde = Math.sqrt(rayon ** 2 - ecart2)
  // Derrière le tireur : manquée. Le tireur dedans : touchée à bout portant.
  return auPlusPres + demiCorde < 0 ? null : Math.max(0, auPlusPres - demiCorde)
}

/** Distance entre les centres de deux ennemis, hauteur comprise : l'un peut passer sous le pont où marche l'autre. */
export function entreCentres(a: { type: TypeEnnemi; corps: Corps }, b: { type: TypeEnnemi; corps: Corps }): number {
  return Math.hypot(a.corps.x - b.corps.x, a.corps.pieds + TYPES[a.type].rayon - b.corps.pieds - TYPES[b.type].rayon, a.corps.z - b.corps.z)
}

interface Place {
  type: TypeEnnemi
  agent: Agent | null
  /** Pas restants avant l'apparition. */
  retour: number
  /** Où apparaître la première fois ; ensuite, à l'entrée la plus éloignée du joueur. */
  depart?: Depart
  corps: Corps
  vie: number
  signal: number
  repos: number
  marque: number
  /** Dernier endroit d'où il a bougé de 0,5 m, et depuis combien de pas. */
  repere: { x: number; z: number }
  pasSurPlace: number
}

/**
 * @param entrees Où un ennemi tué revient, et où va un ennemi replacé : la plus éloignée du joueur. Sans entrée, ni retour ni replacement.
 * @param departs Les ennemis de la partie, qui apparaissent au premier pas.
 */
export function creerEnnemis(navigation: Navigation, lancerRayon: Physique['lancerRayon'], entrees: Entree[], departs: Depart[]) {
  const places = departs.map(
    (depart): Place => ({
      type: depart.type,
      agent: null,
      retour: 1, // au premier pas de la partie
      depart,
      corps: { x: 0, z: 0, pieds: 0 },
      vie: 0,
      signal: 0,
      repos: 0,
      marque: 0,
      repere: { x: 0, z: 0 },
      pasSurPlace: 0,
    }),
  )

  function lire(p: Place) {
    const { x, y, z } = p.agent!.position()
    // Le maillage de navigation arrondit les hauteurs : les pieds exacts se lisent sur le décor, par un rayon vers le bas.
    const sol = lancerRayon([x, y + 1, z], [0, -1, 0], 3)
    p.corps = { x, z, pieds: sol === null ? y : y + 1 - sol }
  }

  /** La première place de l'entrée la plus éloignée du joueur où cet ennemi ne recoupe aucun ennemi en jeu ; à défaut, son centre. */
  function arrivee(p: Place, joueur: Corps): Entree | undefined {
    const entree = entreeLaPlusEloignee(entrees, joueur)
    if (!entree) return undefined
    const ici = ({ x, z }: { x: number; z: number }) => ({ type: p.type, corps: { x: entree.x + x, z: entree.z + z, pieds: entree.pieds } })
    const libre = PLACES.find((place) => places.every((q) => q === p || !q.agent || entreCentres(ici(place), q) >= TYPES[p.type].rayon + TYPES[q.type].rayon))
    return { x: entree.x + (libre?.x ?? 0), z: entree.z + (libre?.z ?? 0), pieds: entree.pieds }
  }

  function apparaitre(p: Place, joueur: Corps) {
    const ou = p.depart ?? arrivee(p, joueur)
    if (!ou) return
    p.depart = undefined
    const { rayon, vitesse, vie } = TYPES[p.type]
    p.agent = navigation.ajouter(ou.x, ou.pieds ?? 0, ou.z, rayon, vitesse)
    p.vie = vie
    p.signal = p.repos = p.marque = p.pasSurPlace = 0
    lire(p)
    p.repere = { x: p.corps.x, z: p.corps.z }
  }

  return {
    /** Les ennemis en jeu, pour l'état de la partie. */
    etat(): EtatEnnemi[] {
      return places.filter((p) => p.agent).map((p) => ({ ...p.corps, type: p.type, vie: p.vie, signal: p.signal > 0, touche: p.marque > 0 }))
    },
    /**
     * Une balle tirée : le premier ennemi sur son trajet, avant la distance donnée (celle du décor), la reçoit et perd ces
     * points de vie ; elle ne va pas plus loin. Rend la distance du point touché et si l'ennemi en meurt, ou null si elle n'en touche aucun.
     */
    tirer(origine: Triplet, direction: Triplet, portee: number, degats: number) {
      let touche: Place | undefined
      let distance = portee
      for (const p of places) {
        const { rayon } = TYPES[p.type]
        const d = p.agent && distanceSphere(origine, direction, [p.corps.x, p.corps.pieds + rayon, p.corps.z], rayon)
        if (d != null && d < distance) [touche, distance] = [p, d]
      }
      if (!touche) return null
      touche.marque = PAS_MARQUE
      touche.vie -= degats
      const mort = touche.vie <= 0
      if (mort) {
        touche.agent!.retirer()
        touche.agent = null
        // Le pas de la mort ne compte pas : le remplaçant apparaît PAS_RETOUR pas après.
        touche.retour = PAS_RETOUR + 1
      }
      return { distance, mort }
    },
    /** Un pas : apparitions, poursuite, signaux, coups, replacements. Rend les coups portés et les replacements du pas. */
    avancer(joueur: Corps) {
      let coups = 0
      let replacements = 0
      for (const p of places) if (!p.agent && --p.retour <= 0) apparaitre(p, joueur)
      navigation.avancer()
      for (const p of places) {
        if (!p.agent) continue
        const { rayon, portee, frappe } = TYPES[p.type]
        const duJoueur = (c: Corps) => Math.hypot(joueur.x - c.x, joueur.z - c.z)
        const avant = p.corps
        lire(p)
        // Le groupe de navigation ne connaît pas le joueur : pressé par les autres, un ennemi glisserait dans son corps. Comme le joueur est
        // barré par lui, ce qui rapproche l'ennemi de l'axe du joueur en deçà de la somme de leurs rayons est retiré.
        // Déjà dans le joueur (il est retombé dans l'ennemi), il ne s'en rapproche pas davantage. À moins d'un millimètre, l'écart
        // compte pour entier : sinon l'ennemi gagnerait à chaque pas le dixième de millimètre toléré plus bas.
        const contact = rayon + RAYON_JOUEUR
        const permis = duJoueur(avant) < contact - 0.001 ? duJoueur(avant) : contact
        const distance = duJoueur(p.corps)
        if (distance < permis - 1e-4 && distance > 1e-6 && joueur.pieds < p.corps.pieds + 2 * rayon && joueur.pieds + HAUTEUR_JOUEUR > p.corps.pieds) {
          const recul = permis / distance
          p.agent.placer(joueur.x + (p.corps.x - joueur.x) * recul, p.corps.pieds, joueur.z + (p.corps.z - joueur.z) * recul)
          lire(p)
          // Au bord du maillage, le recul tombe dehors et la navigation le ramène dans le joueur : l'ennemi reste alors où il était.
          if (duJoueur(p.corps) < permis - 1e-4) {
            p.agent.placer(avant.x, avant.pieds, avant.z)
            lire(p)
          }
        }
        if (p.marque > 0) p.marque--
        const proche = aPortee(p.corps, rayon, joueur, portee, lancerRayon)
        if (p.signal > 0) {
          if (--p.signal === 0) {
            if (aPortee(p.corps, rayon, joueur, frappe, lancerRayon)) coups++
            p.repos = PAS_REPOS
          }
        } else if (p.repos > 0) p.repos--
        else if (proche) p.signal = PAS_SIGNAL

        // Replacement : resté sur place 5 s sans être à portée de coup, il repart de l'entrée la plus éloignée.
        if (proche || Math.hypot(p.corps.x - p.repere.x, p.corps.z - p.repere.z) >= DEPLACEMENT_MINIMAL) {
          p.repere = { x: p.corps.x, z: p.corps.z }
          p.pasSurPlace = 0
        } else if (++p.pasSurPlace >= PAS_REPLACEMENT) {
          const entree = arrivee(p, joueur)
          if (entree) {
            p.agent.placer(entree.x, entree.pieds, entree.z)
            lire(p)
            p.repere = { x: p.corps.x, z: p.corps.z }
            replacements++
          }
          p.pasSurPlace = 0
        }

        // Au même niveau seulement : sous un pont ou une galerie où se tient le joueur, il continue vers l'escalier.
        const auNiveau = Math.abs(joueur.pieds - p.corps.pieds) <= ECART_HAUTEUR
        // Il ne pousse pas : tant qu'il recoupe un ennemi plus proche du joueur que lui, il cesse d'avancer.
        const pousse = places.some((q) => q.agent && duJoueur(q.corps) < duJoueur(p.corps) && entreCentres(p, q) < (rayon + TYPES[q.type].rayon) * RECOUPEMENT)
        if ((auNiveau && duJoueur(p.corps) < rayon + DISTANCE_ARRET) || pousse) p.agent.arreter()
        else p.agent.viser(joueur.x, joueur.pieds, joueur.z)
      }
      return { coups, replacements }
    },
  }
}
