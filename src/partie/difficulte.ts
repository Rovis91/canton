// Les trois préréglages de difficulté (spec E2, « Préréglages de difficulté » et « Vagues ») : des tables, que le porteur compare
// en jeu. Tout ce qui s'y trouve est valeur de sensation : les tests le lisent ici, jamais dans une copie.
import type { Article } from './achats.ts'
import type { TypeEnnemi } from './ennemis.ts'

/** Une vague écrite. Ses boules apparaissent d'abord, puis ses boules blindées, une à une, tour à tour à chacune de ses entrées. */
export interface Vague {
  boules: number
  blindees: number
  /** Les entrées par où elle arrive : leur rang dans celles du décor (dans l'arène, 0 pour E1, jusqu'à 4 pour E5). */
  entrees: number[]
  /** Secondes entre deux apparitions. */
  cadence: number
}

export interface Difficulte {
  nom: string
  /** Par type d'ennemi : ses points de vie, ce que son coup retire au joueur, l'argent versé quand il est tué. */
  ennemis: Record<TypeEnnemi, { vie: number; degats: number; gain: number }>
  /** Les vagues écrites, dans l'ordre. */
  vagues: Vague[]
  /** Après la dernière vague écrite, chaque vague la reprend avec ses ennemis et leurs points de vie multipliés une fois de plus par ce facteur. */
  facteur: number
  /** Argent versé à la fin de chaque vague. */
  prime: number
  argentDeDepart: number
  /** Le prix de chaque article des points d'achat. */
  prix: Record<Article, number>
  /** Chance, de 0 à 1, qu'un ennemi tué laisse une boîte de munitions pour la seconde arme. */
  chanceMunitions: number
  /**
   * La barricade : son prix, sa solidité quand elle est intacte (chaque coup d'un ennemi lui retire les dégâts de son type),
   * les secondes de touche tenue pour la poser ou la réparer, et la part du prix que coûte une réparation.
   */
  barricade: { prix: number; solidite: number; pose: number; partReparation: number }
}

const vague = (boules: number, blindees: number, entrees: number[], cadence: number): Vague => ({ boules, blindees, entrees, cadence })
// Les entrées de l'arène, par leur rang : la rue du canal, l'ouest de la place, le sud de la place, la halle, la mezzanine.
const [RUE, OUEST, SUD, HALLE, MEZZANINE] = [0, 1, 2, 3, 4]

export const DIFFICULTES = {
  A: {
    nom: 'clément',
    ennemis: { boule: { vie: 25, degats: 8, gain: 12 }, blindee: { vie: 120, degats: 20, gain: 50 } },
    vagues: [
      vague(5, 0, [OUEST], 2.5),
      vague(7, 0, [OUEST, SUD], 2),
      vague(10, 0, [OUEST, SUD, RUE], 1.8),
      vague(12, 1, [SUD, RUE, HALLE], 1.8),
      vague(15, 1, [OUEST, SUD, RUE, HALLE], 1.5),
      vague(18, 2, [OUEST, SUD, RUE, HALLE, MEZZANINE], 1.5),
      vague(22, 3, [OUEST, SUD, RUE, HALLE, MEZZANINE], 1.2),
      vague(25, 4, [OUEST, SUD, RUE, HALLE, MEZZANINE], 1.2),
      vague(28, 6, [OUEST, SUD, RUE, HALLE, MEZZANINE], 1),
      vague(32, 8, [OUEST, SUD, RUE, HALLE, MEZZANINE], 0.9),
    ],
    facteur: 1.1,
    prime: 60,
    argentDeDepart: 150,
    prix: { pompe: 150, assaut: 280, munitions: 40, soins: 60, armure: 80, mainsSures: 200, cuirEpais: 250, bricoleur: 150 },
    chanceMunitions: 0.2,
    barricade: { prix: 60, solidite: 80, pose: 1.5, partReparation: 0.5 },
  },
  B: {
    nom: 'tendu',
    ennemis: { boule: { vie: 30, degats: 10, gain: 10 }, blindee: { vie: 150, degats: 25, gain: 40 } },
    vagues: [
      vague(6, 0, [OUEST], 2),
      vague(9, 0, [OUEST, SUD], 1.8),
      vague(12, 0, [OUEST, SUD, RUE], 1.5),
      vague(14, 1, [SUD, RUE, HALLE], 1.5),
      vague(18, 2, [OUEST, SUD, RUE, HALLE], 1.2),
      vague(22, 3, [OUEST, SUD, RUE, HALLE, MEZZANINE], 1.2),
      vague(26, 4, [OUEST, SUD, RUE, HALLE, MEZZANINE], 1),
      vague(30, 6, [OUEST, SUD, RUE, HALLE, MEZZANINE], 1),
      vague(34, 8, [OUEST, SUD, RUE, HALLE, MEZZANINE], 0.8),
      vague(40, 10, [OUEST, SUD, RUE, HALLE, MEZZANINE], 0.7),
    ],
    facteur: 1.15,
    prime: 50,
    argentDeDepart: 100,
    prix: { pompe: 200, assaut: 350, munitions: 50, soins: 80, armure: 100, mainsSures: 250, cuirEpais: 300, bricoleur: 200 },
    chanceMunitions: 0.15,
    barricade: { prix: 80, solidite: 60, pose: 1.5, partReparation: 0.5 },
  },
  C: {
    nom: 'rude',
    ennemis: { boule: { vie: 35, degats: 12, gain: 8 }, blindee: { vie: 180, degats: 30, gain: 30 } },
    vagues: [
      vague(8, 0, [OUEST, SUD], 1.5),
      vague(12, 0, [OUEST, SUD, RUE], 1.3),
      vague(16, 0, [OUEST, SUD, RUE, HALLE], 1.2),
      vague(18, 1, [OUEST, SUD, RUE, HALLE], 1.2),
      vague(22, 3, [OUEST, SUD, RUE, HALLE, MEZZANINE], 1),
      vague(26, 4, [OUEST, SUD, RUE, HALLE, MEZZANINE], 1),
      vague(30, 6, [OUEST, SUD, RUE, HALLE, MEZZANINE], 0.8),
      vague(36, 8, [OUEST, SUD, RUE, HALLE, MEZZANINE], 0.8),
      vague(42, 10, [OUEST, SUD, RUE, HALLE, MEZZANINE], 0.6),
      vague(48, 12, [OUEST, SUD, RUE, HALLE, MEZZANINE], 0.5),
    ],
    facteur: 1.2,
    prime: 40,
    argentDeDepart: 50,
    prix: { pompe: 250, assaut: 420, munitions: 60, soins: 100, armure: 120, mainsSures: 300, cuirEpais: 350, bricoleur: 250 },
    chanceMunitions: 0.1,
    barricade: { prix: 100, solidite: 60, pose: 1.5, partReparation: 0.5 },
  },
} satisfies Record<string, Difficulte>

export type NomDifficulte = keyof typeof DIFFICULTES

/**
 * La vague de ce numéro (la première porte le 1) : sa cadence, et ses ennemis dans l'ordre où ils apparaissent, chacun avec ses
 * points de vie et le rang de son entrée. Passé la dernière vague écrite, elle revient, plus nombreuse et plus résistante.
 */
export function composerVague(difficulte: Difficulte, numero: number) {
  const { boules, blindees, entrees, cadence } = difficulte.vagues[Math.min(numero, difficulte.vagues.length) - 1]!
  const plus = difficulte.facteur ** Math.max(0, numero - difficulte.vagues.length)
  const types = [...Array<TypeEnnemi>(Math.round(boules * plus)).fill('boule'), ...Array<TypeEnnemi>(Math.round(blindees * plus)).fill('blindee')]
  return {
    cadence,
    ennemis: types.map((type, i) => ({ type, vie: Math.round(difficulte.ennemis[type].vie * plus), entree: entrees[i % entrees.length]! })),
  }
}

/** Le même préréglage, dont les coups ne retirent rien : pour la mesure, où le robot ne reçoit pas de dégât, et les essais où le joueur doit tenir. */
export function sansDegat(difficulte: Difficulte): Difficulte {
  const { boule, blindee } = difficulte.ennemis
  return { ...difficulte, ennemis: { boule: { ...boule, degats: 0 }, blindee: { ...blindee, degats: 0 } } }
}
