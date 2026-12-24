// Les ennemis (le nom « rapide » date d'avant leur ralentissement) : poursuite, signal, coup, mort et retour, replacement (spec E1, « Ennemi rapide »).
import { ENTREES } from './decor.ts'
import { COTE_ENNEMI, HAUTEUR_ENNEMI, type Agent, type Navigation } from './navigation.ts'
import { enPas } from './pas.ts'
import { HAUTEUR_JOUEUR, type Physique, type Triplet } from './physique.ts'

/** En m/s : plus lent que la marche la plus lente (4,2), on distance l'ennemi en marchant (choix du porteur, DECISIONS.md du 2026-12-24). */
export const VITESSE_ENNEMI = 4
/** Distance au sol à laquelle l'ennemi donne le signal, puis celle à laquelle son coup porte, en mètres. */
export const PORTEE_SIGNAL = 1.6
export const PORTEE_COUP = 2
/** Écart de hauteur maximal entre les pieds du joueur et ceux de l'ennemi pour un signal ou un coup. */
const ECART_HAUTEUR = 1.5
/** L'ennemi s'arrête à cette distance du joueur, au sol : le joueur ne se retrouve pas dans le bloc. */
const DISTANCE_ARRET = 1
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

export interface EtatEnnemi extends Corps {
  /** Il donne le signal : son coup tombe à la fin. */
  signal: boolean
  /** Il vient d'être touché par une balle. */
  touche: boolean
}

/** À portée : distance au sol, écart de hauteur des pieds, et aucun pavé du décor entre les deux centres. */
export function aPortee(ennemi: Corps, joueur: Corps, portee: number, lancerRayon: Physique['lancerRayon']): boolean {
  const sol = Math.hypot(joueur.x - ennemi.x, joueur.z - ennemi.z)
  if (sol > portee || Math.abs(joueur.pieds - ennemi.pieds) > ECART_HAUTEUR) return false
  const de: Triplet = [ennemi.x, ennemi.pieds + HAUTEUR_ENNEMI / 2, ennemi.z]
  const vers: Triplet = [joueur.x - de[0], joueur.pieds + HAUTEUR_JOUEUR / 2 - de[1], joueur.z - de[2]]
  const longueur = Math.hypot(...vers)
  return longueur === 0 || lancerRayon(de, [vers[0] / longueur, vers[1] / longueur, vers[2] / longueur], longueur) === null
}

/** L'entrée la plus éloignée du joueur en ligne droite au sol ; à égalité, la première dans l'ordre nord, est, sud, ouest. */
export function entreeLaPlusEloignee(joueur: { x: number; z: number }): [number, number] {
  const distance = ([x, z]: [number, number]) => Math.hypot(x - joueur.x, z - joueur.z)
  return ENTREES.reduce((loin, entree) => (distance(entree) > distance(loin) + 1e-9 ? entree : loin))
}

/** Positions de départ d'un groupe d'ennemis, répartis autour des quatre entrées (la mesure en fait apparaître trente). */
export function departsAuxEntrees(nombre: number): { x: number; z: number }[] {
  return Array.from({ length: nombre }, (_, i) => {
    const [x, z] = ENTREES[i % ENTREES.length]!
    const rang = Math.floor(i / ENTREES.length)
    return { x: x + ((rang % 3) - 1) * 0.8, z: z + (Math.floor(rang / 3) - 1) * 0.8 }
  })
}

/** Distance à laquelle le rayon entre dans la boîte de l'ennemi, ou null s'il la manque. */
function distanceBoite(origine: Triplet, direction: Triplet, { x, z, pieds }: Corps): number | null {
  const min = [x - COTE_ENNEMI / 2, pieds, z - COTE_ENNEMI / 2]
  const max = [x + COTE_ENNEMI / 2, pieds + HAUTEUR_ENNEMI, z + COTE_ENNEMI / 2]
  let entree = 0
  let sortie = Infinity
  for (const axe of [0, 1, 2]) {
    // Une direction nulle sur un axe donne ±Infinity : le rayon reste alors entre les deux faces, ou les manque toutes deux.
    const a = (min[axe]! - origine[axe]!) / direction[axe]!
    const b = (max[axe]! - origine[axe]!) / direction[axe]!
    entree = Math.max(entree, Math.min(a, b))
    sortie = Math.min(sortie, Math.max(a, b))
  }
  return entree <= sortie ? entree : null
}

interface Place {
  agent: Agent | null
  /** Pas restants avant l'apparition. */
  retour: number
  /** Où apparaître la première fois, si la partie l'a fixé à sa création. */
  depart?: { x: number; z: number }
  corps: Corps
  signal: number
  repos: number
  marque: number
  /** Balles reçues. */
  touches: number
  /** Dernier endroit d'où il a bougé de 0,5 m, et depuis combien de pas. */
  repere: { x: number; z: number }
  pasSurPlace: number
}

/**
 * @param departs Positions de départ des ennemis ; sans elles, un seul ennemi, apparu à l'entrée la plus éloignée du joueur.
 */
export function creerEnnemis(navigation: Navigation, lancerRayon: Physique['lancerRayon'], departs?: { x: number; z: number }[]) {
  const place = (depart?: { x: number; z: number }): Place => ({
    agent: null,
    retour: 1, // au premier pas de la partie
    depart,
    corps: { x: 0, z: 0, pieds: 0 },
    signal: 0,
    repos: 0,
    marque: 0,
    touches: 0,
    repere: { x: 0, z: 0 },
    pasSurPlace: 0,
  })
  const places = departs ? departs.map(place) : [place()]

  function lire(p: Place) {
    const { x, y, z } = p.agent!.position()
    // Le maillage de navigation arrondit les hauteurs : les pieds exacts se lisent sur le décor, par un rayon vers le bas.
    const sol = lancerRayon([x, y + 1, z], [0, -1, 0], 3)
    p.corps = { x, z, pieds: sol === null ? y : y + 1 - sol }
  }

  function apparaitre(p: Place, joueur: Corps) {
    const [x, z] = p.depart ? [p.depart.x, p.depart.z] : entreeLaPlusEloignee(joueur)
    p.depart = undefined
    p.agent = navigation.ajouter(x, z, VITESSE_ENNEMI)
    p.signal = p.repos = p.marque = p.touches = p.pasSurPlace = 0
    lire(p)
    p.repere = { x: p.corps.x, z: p.corps.z }
  }

  function retirer(p: Place, retour: number) {
    p.agent?.retirer()
    p.agent = null
    p.retour = retour
  }

  return {
    /** Les ennemis en jeu, pour l'état de la partie. */
    etat(): EtatEnnemi[] {
      return places.filter((p) => p.agent).map((p) => ({ ...p.corps, signal: p.signal > 0, touche: p.marque > 0 }))
    },
    /**
     * Une balle tirée : le premier ennemi sur son trajet, avant la distance donnée (celle du décor), la reçoit.
     * Rend la distance du point touché et si l'ennemi en meurt, ou null si la balle n'en touche aucun.
     */
    tirer(origine: Triplet, direction: Triplet, portee: number, ballesPourTuer: number) {
      let touche: Place | undefined
      let distance = portee
      for (const p of places) {
        const d = p.agent && distanceBoite(origine, direction, p.corps)
        if (d != null && d < distance) [touche, distance] = [p, d]
      }
      if (!touche) return null
      touche.marque = PAS_MARQUE
      const mort = ++touche.touches >= ballesPourTuer
      // Le pas de la mort ne compte pas : le remplaçant apparaît PAS_RETOUR pas après.
      if (mort) retirer(touche, PAS_RETOUR + 1)
      return { distance, mort }
    },
    /** Un pas : apparitions, poursuite, signaux, coups, replacements. Rend les coups portés et les replacements du pas. */
    avancer(joueur: Corps, actif: boolean) {
      let coups = 0
      let replacements = 0
      if (!actif) {
        // Retirés par le bouton « Ennemi » : ils reviendront au premier pas où il sera remis.
        for (const p of places) retirer(p, 1)
        return { coups, replacements }
      }
      for (const p of places) if (!p.agent && --p.retour <= 0) apparaitre(p, joueur)
      navigation.avancer()
      for (const p of places) {
        if (!p.agent) continue
        lire(p)
        if (p.marque > 0) p.marque--
        const proche = aPortee(p.corps, joueur, PORTEE_SIGNAL, lancerRayon)
        if (p.signal > 0) {
          if (--p.signal === 0) {
            if (aPortee(p.corps, joueur, PORTEE_COUP, lancerRayon)) coups++
            p.repos = PAS_REPOS
          }
        } else if (p.repos > 0) p.repos--
        else if (proche) p.signal = PAS_SIGNAL

        // Replacement : resté sur place 5 s sans être à portée de coup, il repart de l'entrée la plus éloignée.
        if (proche || Math.hypot(p.corps.x - p.repere.x, p.corps.z - p.repere.z) >= DEPLACEMENT_MINIMAL) {
          p.repere = { x: p.corps.x, z: p.corps.z }
          p.pasSurPlace = 0
        } else if (++p.pasSurPlace >= PAS_REPLACEMENT) {
          p.agent.placer(...entreeLaPlusEloignee(joueur))
          lire(p)
          p.repere = { x: p.corps.x, z: p.corps.z }
          p.pasSurPlace = 0
          replacements++
        }

        if (Math.hypot(joueur.x - p.corps.x, joueur.z - p.corps.z) < DISTANCE_ARRET) p.agent.arreter()
        else p.agent.viser(joueur.x, joueur.pieds, joueur.z)
      }
      return { coups, replacements }
    },
  }
}
