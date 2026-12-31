// Les trois préréglages de difficulté (spec E2, « Préréglages de difficulté » et « Vagues ») : des tables, que le porteur compare
// en jeu. Tout ce qui s'y trouve est valeur de sensation : les tests le lisent ici, jamais dans une copie.
import type { ArticleAPrix } from './achats.ts'
import type { SorteDeCassable } from './decor.ts'
import type { TypeEnnemi } from './ennemis.ts'
import type { NomDeCote } from './sanctuaire.ts'
import { ACCES } from './scelles.ts'

/** Une vague écrite. Ses goules apparaissent d'abord, puis ses brutes, une à une. */
export interface Vague {
  goules: number
  brutes: number
  /** Parmi ses goules, celles qui sont des sprinteuses, réparties d'un bout à l'autre ; aucune si rien n'est dit. */
  sprinteuses?: number
  /** De même, celles qui sont des échafaudeurs, des pêcheurs au filet. */
  echafaudeurs?: number
  pecheurs?: number
  /** De même, celles qui sont des chiens (#111) : ce nombre, jamais plus, ni par le facteur ni par les accès ouverts. */
  chiens?: number
  /** De même, celles qui sont des goules aquatiques (#121). */
  aquatiques?: number
  /** Le crabe du village flottant vient avec elle. */
  crabe?: boolean
  /** Au temple (#123) : les côtés d'où elle vient, combien de palanquins, et si le dragon de toile la mène. */
  cotes?: readonly NomDeCote[]
  palanquins?: number
  dragon?: boolean
  /** Le boss y vient en dernier ; au quartier, seul (#89, #122). */
  boss?: boolean
  /** Secondes entre deux apparitions. */
  cadence: number
}

export interface Difficulte {
  nom: string
  /** Les brutes viennent dans les deux premiers tiers de chaque vague, et non après toutes les goules : lentes, on les attendait à l'autre bout du village (porteur, 2026-12-31). */
  brutesTot?: true
  /** Par type d'ennemi : ses points de vie, ce que son coup retire au joueur, l'argent versé quand il est tué ; son allure (m/s), si elle n'est pas celle de `TYPES` (ennemis.ts). */
  ennemis: Record<TypeEnnemi, { vie: number; degats: number; gain: number; vitesse?: number }>
  /** Le crabe du village flottant : ce que tient chacune de ses quatre ficelles, puis son ventre. */
  crabe: { ficelle: number; ventre: number }
  /** Le dragon de toile du temple : ce que tient chacun de ceux qui portent son corps ; celui qui tient la tête est dans `ennemis`. */
  dragon: { porteur: number }
  /** Les vagues écrites, dans l'ordre. */
  vagues: Vague[]
  /** La vague dont la fin gagne la partie ; sans elle, les vagues se suivent sans fin. */
  derniere?: number
  /** Après la dernière vague écrite, chaque vague la reprend avec ses ennemis et leurs points de vie multipliés une fois de plus par ce facteur. */
  facteur: number
  /** Argent versé à la fin de chaque vague. */
  prime: number
  argentDeDepart: number
  /** Le prix de chaque article des points d'achat ; ceux des kits sont les prix de ce qu'ils posent. */
  prix: Record<ArticleAPrix, number>
  /** Chance, de 0 à 1, qu'un ennemi tué laisse une boîte de munitions pour les armes payantes. */
  chanceMunitions: number
  /**
   * La barricade : son prix, sa solidité quand elle est intacte (chaque coup d'un ennemi lui retire les dégâts de son type),
   * les secondes de touche tenue pour la poser ou la réparer, et la part du prix que coûte une réparation.
   */
  barricade: { prix: number; solidite: number; pose: number; partReparation: number }
  /** Le mur plein du quartier : son prix et sa solidité, toujours plus grande que celle d'une barricade (porteur, 2026-12-26 : la brute le casse « plus lentement »). Les autres ne l'entament presque pas : `contreUnMur`, ennemis.ts. */
  mur: { prix: number; solidite: number }
  /** La tourelle : son prix, sa solidité, jusqu'où elle vise (m, de son axe au buste d'un ennemi), les secondes entre deux tirs, et ce qu'une balle retire, tête comprise. */
  tourelle: { prix: number; solidite: number; portee: number; delai: number; degats: number }
  mine: { prix: number }
  barbele: { prix: number }
  petards: { prix: number }
  /** La solidité de chaque sorte de cassable : une balle lui retire ses dégâts, le coup d'un ennemi ceux de son type. */
  cassables: Record<SorteDeCassable, number>
  /** Le bidon : les secondes de son signal entre la balle qui l'allume et l'explosion, le rayon de celle-ci, ce qu'elle retire à tout ce qu'elle atteint. */
  bidon: { meche: number; rayon: number; degats: number }
  /** Le corps à corps du joueur : ce qu'un coup retire, sa portée du centre du joueur au bord de ce qu'il frappe, les secondes d'un coup au suivant. */
  corpsACorps: { degats: number; portee: number; delai: number }
}

// Valeurs de sensation de E4, les mêmes dans les trois préréglages tant que le porteur ne les a pas essayées : une cloison fine
// tombe en quatre balles de pistolet, un tas de caisses en sept, une palissade en dix ; un bidon tue une goule et entame une brute.
// Au corps à corps, une goule tombe en un coup en A, en deux en B et en C ; la portée passe les 1,6 m d'une goule.
const COMMUN = { cassables: { cloison: 60, mobilier: 40, tas: 100, palissade: 150 }, bidon: { meche: 1, rayon: 5, degats: 80 }, corpsACorps: { degats: 30, portee: 1.9, delai: 0.8 } }

const vague = (goules: number, brutes: number, cadence: number): Vague => ({ goules, brutes, cadence })

// A vient de la simulation du ticket #18. B et C ont été durcis sans mesure (#103) pour qu'un joueur qui connaît le jeu gagne une partie sur cinq
// en B, une sur vingt en C (porteur, 2026-12-28) : ses parties jugent. Des règles tiennent les trois tables, à garder quand on change une valeur :
// - au quartier, l'argent de départ, les gains et les primes des vagues 1 à 9 ne paient pas ensemble le fusil de chasse, le fusil d'assaut et les trois atouts :
//   personne n'a tout acheté avant la vague 10 (GDD § 6), même les atouts à moitié prix depuis le 2026-12-28 ;
// - l'argent de départ paie une barricade ; une goule seule met si longtemps à la casser qu'elle contourne plus souvent ;
// - une brute meurt d'un coup de fusil de chasse, de près : jamais plus de vie que ses huit plombs n'en retirent (porteur, 2026-12-27) ;
// - aucun coup ne tue un joueur en pleine vie ; les plus lents pressent le pas en B et en C, mais le joueur sème la vague en marchant, et ses derniers en courant ;
// - un pêcheur au filet vaut une goule en tout ; une sprinteuse et un échafaudeur frappent et rapportent comme une goule, à qui ils prennent la place, avec moins de vie : une balle
//   de pistolet au corps en A, deux en B, trois en C ; un chien de même, et deux balles au plus le tuent partout.
export const DIFFICULTES = {
  A: {
    nom: 'clément',
    ennemis: { goule: { vie: 25, degats: 8, gain: 12 }, brute: { vie: 120, degats: 20, gain: 40 }, sprinteuse: { vie: 15, degats: 8, gain: 12 }, echafaudeur: { vie: 15, degats: 8, gain: 12 }, pecheur: { vie: 25, degats: 8, gain: 12 }, chien: { vie: 10, degats: 8, gain: 12 }, aquatique: { vie: 22, degats: 8, gain: 14 }, boss: { vie: 2500, degats: 35, gain: 0 }, porteur: { vie: 25, degats: 8, gain: 14 }, dragon: { vie: 700, degats: 26, gain: 0 } },
    crabe: { ficelle: 280, ventre: 1300 }, dragon: { porteur: 130 },
    vagues: [
      vague(6, 0, 2),
      vague(9, 0, 1.8),
      vague(12, 0, 1.5),
      vague(14, 1, 1.5),
      vague(18, 2, 1.2),
      vague(22, 3, 1.2),
      vague(26, 4, 1),
      vague(30, 6, 1),
      vague(34, 8, 0.8),
      vague(40, 10, 0.7),
    ],
    facteur: 1.1,
    prime: 50,
    argentDeDepart: 150,
    prix: { chasse: 450, assaut: 900, sulfateuse: 1800, munitions: 10, soins: 80, armure: 120, mainsSures: 300, cuirEpais: 600, bricoleur: 275, grenades: 60, cocktails: 50 },
    chanceMunitions: 0.2,
    barricade: { prix: 80, solidite: 530, pose: 1.5, partReparation: 0.5 },
    mur: { prix: 100, solidite: 800 },
    tourelle: { prix: 300, solidite: 300, portee: 15, delai: 0.5625, degats: 9 },
    mine: { prix: 30 },
    barbele: { prix: 25 },
    petards: { prix: 25 },
    ...COMMUN,
  },
  B: {
    nom: 'tendu',
    ennemis: { goule: { vie: 45, degats: 18, gain: 7, vitesse: 4.4 }, brute: { vie: 175, degats: 40, gain: 20, vitesse: 2.7 }, sprinteuse: { vie: 25, degats: 18, gain: 7 }, echafaudeur: { vie: 25, degats: 18, gain: 7 }, pecheur: { vie: 45, degats: 18, gain: 7, vitesse: 3.8 }, chien: { vie: 20, degats: 18, gain: 7 }, aquatique: { vie: 45, degats: 18, gain: 9 }, boss: { vie: 5000, degats: 52, gain: 0 }, porteur: { vie: 45, degats: 18, gain: 9 }, dragon: { vie: 1200, degats: 38, gain: 0 } },
    crabe: { ficelle: 420, ventre: 2100 }, dragon: { porteur: 220 },
    vagues: [
      vague(8, 0, 1.8),
      vague(12, 0, 1.5),
      vague(16, 0, 1.2),
      vague(20, 1, 1.2),
      vague(26, 2, 1),
      vague(32, 4, 0.9),
      vague(40, 6, 0.7),
      vague(48, 9, 0.6),
      vague(60, 16, 0.5),
      vague(72, 24, 0.4),
    ],
    facteur: 1.15,
    prime: 35,
    argentDeDepart: 110,
    prix: { chasse: 550, assaut: 1100, sulfateuse: 2200, munitions: 14, soins: 120, armure: 180, mainsSures: 375, cuirEpais: 750, bricoleur: 325, grenades: 100, cocktails: 80 },
    chanceMunitions: 0.1,
    barricade: { prix: 100, solidite: 600, pose: 1.5, partReparation: 0.5 },
    mur: { prix: 140, solidite: 900 },
    tourelle: { prix: 425, solidite: 240, portee: 14, delai: 0.625, degats: 9 },
    mine: { prix: 50 },
    barbele: { prix: 45 },
    petards: { prix: 45 },
    ...COMMUN,
  },
  C: {
    nom: 'rude',
    ennemis: { goule: { vie: 60, degats: 25, gain: 5, vitesse: 4.8 }, brute: { vie: 190, degats: 50, gain: 18, vitesse: 2.9 }, sprinteuse: { vie: 40, degats: 25, gain: 5 }, echafaudeur: { vie: 40, degats: 25, gain: 5 }, pecheur: { vie: 60, degats: 25, gain: 5, vitesse: 4.1 }, chien: { vie: 30, degats: 25, gain: 5 }, aquatique: { vie: 62, degats: 25, gain: 7 }, boss: { vie: 7500, degats: 58, gain: 0 }, porteur: { vie: 62, degats: 25, gain: 7 }, dragon: { vie: 1800, degats: 45, gain: 0 } },
    crabe: { ficelle: 560, ventre: 2900 }, dragon: { porteur: 300 },
    vagues: [
      vague(10, 0, 1.5),
      vague(15, 0, 1.3),
      vague(20, 0, 1.2),
      vague(24, 1, 1.2),
      vague(32, 3, 0.9),
      vague(40, 5, 0.8),
      vague(48, 8, 0.6),
      vague(56, 11, 0.5),
      vague(66, 18, 0.4),
      vague(80, 28, 0.3),
    ],
    facteur: 1.2,
    prime: 20,
    argentDeDepart: 100,
    prix: { chasse: 650, assaut: 1350, sulfateuse: 2700, munitions: 16, soins: 150, armure: 220, mainsSures: 450, cuirEpais: 850, bricoleur: 400, grenades: 130, cocktails: 110 },
    chanceMunitions: 0.05,
    barricade: { prix: 100, solidite: 500, pose: 1.5, partReparation: 0.5 },
    mur: { prix: 170, solidite: 800 },
    tourelle: { prix: 550, solidite: 210, portee: 13, delai: 0.6875, degats: 15 },
    mine: { prix: 70 },
    barbele: { prix: 60 },
    petards: { prix: 60 },
    ...COMMUN,
  },
} satisfies Record<string, Difficulte>

export type NomDifficulte = keyof typeof DIFFICULTES

/**
 * La vague de ce numéro (la première porte le 1) : sa cadence, et ses ennemis dans l'ordre où ils apparaissent, chacun
 * avec ses points de vie. Pour chaque accès scellé ouvert (`ouverts` : combien), une part d'ennemis en plus, un au moins, à l'image de la vague et répartie parmi elle, le boss excepté. Passé la dernière vague écrite, elle revient, plus nombreuse et plus résistante.
 */
/** En coop, chaque joueur de plus ajoute cette part d'ennemis, et de résistance au boss, au crabe et au dragon (porteur, 2026-12-31). */
export const PAR_JOUEUR = 0.5
export const renfort = (joueurs: number) => 1 + PAR_JOUEUR * (joueurs - 1)

export function composerVague(difficulte: Difficulte, numero: number, ouverts = 0, joueurs = 1) {
  const { goules, brutes, sprinteuses = 0, echafaudeurs = 0, pecheurs = 0, chiens = 0, aquatiques = 0, boss, cadence } = difficulte.vagues[Math.min(numero, difficulte.vagues.length) - 1]!
  const dur = difficulte.facteur ** Math.max(0, numero - difficulte.vagues.length)
  const plus = dur * renfort(joueurs)
  const nombre = Math.round(goules * plus)
  // Réparties d'un bout à l'autre : les sprinteuses parmi toutes, puis les échafaudeurs et les pêcheurs parmi les goules qui restent.
  const remplacer = (types: TypeEnnemi[], type: TypeEnnemi, combien: number, avance = 0) => {
    const total = types.filter((t) => t === 'goule').length
    const rang = (i: number) => Math.floor((i * Math.min(combien, total)) / total + avance)
    let i = 0
    return types.map((t) => (t === 'goule' && rang(++i) > rang(i - 1) ? type : t))
  }
  const communes = remplacer(Array<TypeEnnemi>(nombre).fill('goule'), 'sprinteuse', Math.round(sprinteuses * plus))
  const grimpeuses = remplacer(communes, 'echafaudeur', Math.round(echafaudeurs * plus))
  const petites = remplacer(remplacer(grimpeuses, 'pecheur', Math.round(pecheurs * plus)), 'aquatique', Math.round(aquatiques * plus))
  // Le chien, souvent seul de sa sorte, vient au milieu de la vague, pas après toutes les goules.
  const lentes = Math.round(brutes * plus)
  const types: TypeEnnemi[] = [...remplacer(petites, 'chien', Math.round(chiens * renfort(joueurs)), 0.5), ...Array<TypeEnnemi>(difficulte.brutesTot ? 0 : lentes).fill('brute'), ...(boss ? (['boss'] as const) : [])]
  if (difficulte.brutesTot) for (let i = lentes - 1; i >= 0; i--) types.splice(Math.round(((i + 0.5) / lentes) * petites.length * 0.67), 0, 'brute')
  const ennemi = (type: TypeEnnemi) => ({ type, vie: Math.round(difficulte.ennemis[type].vie * dur * (type === 'boss' ? renfort(joueurs) : 1)) })
  const ennemis = types.map(ennemi)
  // Avant le boss, qui finit la vague.
  const milieu = boss ? types.indexOf('boss') : types.length
  const enPlus = milieu && Math.max(1, Math.round(types.length * ACCES.ennemis))
  const rang = (i: number) => Math.floor(((i + 0.5) * milieu) / enPlus)
  const enPlusDe = (type: TypeEnnemi) => (type === 'chien' ? 'goule' : type)
  // De la fin au début : les rangs d'avant ne bougent pas.
  for (let i = enPlus - 1; i >= 0; i--) ennemis.splice(rang(i) + 1, 0, ...Array.from({ length: ouverts }, () => ennemi(enPlusDe(types[rang(i)]!))))
  return { cadence: cadence / renfort(joueurs), ennemis }
}

/** Le même préréglage, dont les coups ne retirent rien : pour la mesure, où le robot ne reçoit pas de dégât, et les essais où le joueur doit tenir. */
export function sansDegat(difficulte: Difficulte): Difficulte {
  const ennemis = { ...difficulte.ennemis }
  for (const type of Object.keys(ennemis) as TypeEnnemi[]) ennemis[type] = { ...ennemis[type], degats: 0 }
  return { ...difficulte, ennemis }
}
