// Les trois préréglages de difficulté (spec E2, « Préréglages de difficulté » et « Vagues ») : des tables, que le porteur compare
// en jeu. Tout ce qui s'y trouve est valeur de sensation : les tests le lisent ici, jamais dans une copie.
import type { ArticleAPrix } from './achats.ts'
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
  /** Le prix de chaque article des points d'achat ; celui du kit de barricade est le prix de la barricade. */
  prix: Record<ArticleAPrix, number>
  /** Chance, de 0 à 1, qu'un ennemi tué laisse une boîte de munitions pour les armes payantes. */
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

// Valeurs réglées par la simulation du ticket #18 sur B (docs/recherche/simulation-e2.md), A plus clément, C plus rude. Deux
// règles tiennent les trois tables, à garder quand on change une valeur :
// - l'argent de départ, les gains et les primes des vagues 1 à 9 ne paient pas ensemble les deux armes et les trois atouts :
//   personne n'a tout acheté avant la vague 10 (cahier § 6) ;
// - l'argent de départ paie une barricade, et une boule seule la casse en quinze coups en B (vingt en A, dix en C), soit
//   14 s en B, 19 s en A, 9 s en C : elle contourne plus souvent qu'elle ne casse. Une boule blindée la casse en six coups en
//   B (5 s) : la barricade du pont, au détour de 60 m, tombe encore (retour du porteur à la livraison de E2, DECISIONS.md).
export const DIFFICULTES = {
  A: {
    nom: 'clément',
    ennemis: { boule: { vie: 25, degats: 8, gain: 12 }, blindee: { vie: 120, degats: 20, gain: 40 } },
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
    facteur: 1.1,
    prime: 50,
    argentDeDepart: 150,
    prix: { pompe: 450, assaut: 900, munitions: 50, soins: 80, armure: 120, mainsSures: 600, cuirEpais: 1200, bricoleur: 550 },
    chanceMunitions: 0.2,
    barricade: { prix: 80, solidite: 160, pose: 1.5, partReparation: 0.5 },
  },
  B: {
    nom: 'tendu',
    ennemis: { boule: { vie: 30, degats: 12, gain: 10 }, blindee: { vie: 150, degats: 30, gain: 30 } },
    vagues: [
      vague(8, 0, [OUEST], 1.8),
      vague(12, 0, [OUEST, SUD], 1.5),
      vague(16, 0, [OUEST, SUD, RUE], 1.2),
      vague(20, 1, [SUD, HALLE, MEZZANINE], 1.2),
      vague(26, 2, [OUEST, RUE, HALLE, MEZZANINE], 1),
      vague(32, 4, [OUEST, SUD, RUE, HALLE, MEZZANINE], 0.9),
      vague(40, 6, [OUEST, SUD, RUE, HALLE, MEZZANINE], 0.7),
      vague(48, 9, [OUEST, SUD, RUE, HALLE, MEZZANINE], 0.6),
      vague(60, 16, [OUEST, SUD, RUE, HALLE, MEZZANINE], 0.5),
      vague(72, 24, [OUEST, SUD, RUE, HALLE, MEZZANINE], 0.4),
    ],
    facteur: 1.15,
    prime: 40,
    argentDeDepart: 120,
    prix: { pompe: 500, assaut: 1000, munitions: 60, soins: 100, armure: 150, mainsSures: 700, cuirEpais: 1500, bricoleur: 600 },
    chanceMunitions: 0.15,
    barricade: { prix: 100, solidite: 180, pose: 1.5, partReparation: 0.5 },
  },
  C: {
    nom: 'rude',
    ennemis: { boule: { vie: 35, degats: 15, gain: 8 }, blindee: { vie: 180, degats: 35, gain: 25 } },
    vagues: [
      vague(10, 0, [OUEST, SUD], 1.5),
      vague(15, 0, [OUEST, SUD, RUE], 1.3),
      vague(20, 0, [OUEST, SUD, RUE, HALLE], 1.2),
      vague(24, 1, [OUEST, SUD, RUE, HALLE], 1.2),
      vague(32, 3, [OUEST, SUD, RUE, HALLE, MEZZANINE], 0.9),
      vague(40, 5, [OUEST, SUD, RUE, HALLE, MEZZANINE], 0.8),
      vague(48, 8, [OUEST, SUD, RUE, HALLE, MEZZANINE], 0.6),
      vague(56, 11, [OUEST, SUD, RUE, HALLE, MEZZANINE], 0.5),
      vague(66, 18, [OUEST, SUD, RUE, HALLE, MEZZANINE], 0.4),
      vague(80, 28, [OUEST, SUD, RUE, HALLE, MEZZANINE], 0.3),
    ],
    facteur: 1.2,
    prime: 30,
    argentDeDepart: 100,
    prix: { pompe: 550, assaut: 1100, munitions: 70, soins: 120, armure: 180, mainsSures: 750, cuirEpais: 1400, bricoleur: 650 },
    chanceMunitions: 0.1,
    barricade: { prix: 100, solidite: 150, pose: 1.5, partReparation: 0.5 },
  },
} satisfies Record<string, Difficulte>

export type NomDifficulte = keyof typeof DIFFICULTES

/**
 * La vague de ce numéro (la première porte le 1) : sa cadence, ses entrées, et ses ennemis dans l'ordre où ils apparaissent, chacun
 * avec ses points de vie et le rang de son entrée. Passé la dernière vague écrite, elle revient, plus nombreuse et plus résistante.
 */
export function composerVague(difficulte: Difficulte, numero: number) {
  const { boules, blindees, entrees, cadence } = difficulte.vagues[Math.min(numero, difficulte.vagues.length) - 1]!
  const plus = difficulte.facteur ** Math.max(0, numero - difficulte.vagues.length)
  const types = [...Array<TypeEnnemi>(Math.round(boules * plus)).fill('boule'), ...Array<TypeEnnemi>(Math.round(blindees * plus)).fill('blindee')]
  return {
    cadence,
    entrees,
    ennemis: types.map((type, i) => ({ type, vie: Math.round(difficulte.ennemis[type].vie * plus), entree: entrees[i % entrees.length]! })),
  }
}

/** Le même préréglage, dont les coups ne retirent rien : pour la mesure, où le robot ne reçoit pas de dégât, et les essais où le joueur doit tenir. */
export function sansDegat(difficulte: Difficulte): Difficulte {
  const { boule, blindee } = difficulte.ennemis
  return { ...difficulte, ennemis: { boule: { ...boule, degats: 0 }, blindee: { ...blindee, degats: 0 } } }
}
