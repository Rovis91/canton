// Les décors où le jeu se joue, par leur nom, chacun avec ses préréglages de difficulté. C'est le seul fichier qui nomme les décors : le jeu, la mesure, la simulation et le balayage lisent ici.
import { ARENE } from './arene.ts'
import type { Decor } from './decor.ts'
import { DIFFICULTES, type Difficulte, type NomDifficulte, type Vague } from './difficulte.ts'
import { TEMPLE } from './temple.ts'
import { VILLAGE } from './village.ts'
import { XIGUAN } from './xiguan.ts'

// Les prix, les gains, la vie et les dégâts sont ceux de l'arène ; les vagues sont celles du quartier, refaites d'après la partie du
// porteur du 2026-12-27 (il tombait avant la dixième ; « la quantité d'ennemis double à toutes les vagues »), puis pour les zones (#113) :
// - deux ou trois goules à la première, sans arme à feu ; une brute et un ou deux échafaudeurs dès la 3 ; des sprinteuses dès la 4, un chien dès la 5 ; des pêcheurs au filet dès la 5 (porteur, 2027-01-02) ;
// - six ennemis de plus au plus d'une vague à la suivante jusqu'à la dixième ; dès la 4, jamais moitié plus de points de vie d'une vague à la suivante ;
// - quinze vagues, puis une seizième, le boss seul face au joueur (porteur, #122) : lui mort, la partie est gagnée.
type Troupe = [goules: number, brutes: number, cadence: number]
/** Les quinze vagues, une à une ; les cinq dernières ont chacune leur visage : une nuée, des brutes, des goules de partout, tout sans reprise, puis la plus longue. */
const VAGUES: Record<NomDifficulte, Troupe[]> = {
  A: [
    [2, 0, 2], [5, 0, 1.9], [7, 1, 1.8], [9, 1, 1.7], [11, 1, 1.6], [14, 1, 1.5], [16, 1, 1.5], [19, 2, 1.4], [22, 2, 1.3], [24, 3, 1.2],
    [50, 0, 0.6], [21, 7, 1.1], [62, 0, 0.65], [38, 6, 0.5], [44, 8, 1],
  ],
  B: [
    [3, 0, 1.8], [8, 0, 1.5], [12, 1, 1.3], [16, 1, 1.1], [21, 1, 1], [26, 1, 0.9], [28, 3, 0.9], [31, 5, 0.8], [34, 6, 0.7], [37, 7, 0.6],
    [84, 1, 0.35], [38, 15, 0.7], [104, 0, 0.4], [64, 12, 0.3], [76, 18, 0.55],
  ],
  C: [
    [3, 0, 1.5], [9, 0, 1.4], [14, 1, 1.4], [20, 1, 1], [26, 1, 0.85], [32, 1, 0.75], [34, 5, 0.75], [37, 7, 0.65], [41, 8, 0.55], [44, 10, 0.45],
    [100, 1, 0.3], [46, 22, 0.55], [130, 0, 0.3], [84, 18, 0.2], [100, 26, 0.45],
  ],
}
/** La part des goules que les sprinteuses remplacent : aucune avant la vague 4, quelques-unes ensuite, le plus grand nombre à la 11, leur nuée. */
const partDesSprinteuses = (numero: number) => (numero < 4 ? 0 : numero === 11 ? 0.6 : 0.15)
/** Celle des échafaudeurs : un ou deux dès la vague 3 (porteur, #113) ; aucun à la nuée des sprinteuses. */
const partDesEchafaudeurs = (numero: number) => (numero < 3 || numero === 11 ? 0 : 0.12)
/** Celle des pêcheurs au filet : beaucoup, ici et au village, aucun au temple (porteur, 2027-01-02). */
const partDesPecheurs = (numero: number) => (numero < 5 || numero === 11 ? 0 : 0.1)
/** Les chiens (#111) : un par vague dès la cinquième, deux dès la dixième ; aucun à la nuée des sprinteuses. */
const chiensDeLaVague = (numero: number) => (numero < 5 || numero === 11 ? 0 : numero < 10 ? 1 : 2)
const vaguesDuQuartier = (nom: NomDifficulte): Difficulte => ({
  ...DIFFICULTES[nom],
  vagues: [...VAGUES[nom].map(([goules, brutes, cadence], rang) => ({
    goules, brutes, cadence,
    sprinteuses: Math.round(goules * partDesSprinteuses(rang + 1)),
    echafaudeurs: Math.round(goules * partDesEchafaudeurs(rang + 1)),
    pecheurs: Math.round(goules * partDesPecheurs(rang + 1)),
    chiens: chiensDeLaVague(rang + 1),
  })), { goules: 0, brutes: 0, cadence: 1, boss: true }],
  derniere: VAGUES[nom].length + 1,
  // Ici les munitions s'achètent, se fabriquent ou se trouvent dans les caisses scellées (porteur, 2026-12-30).
  chanceMunitions: 0,
})

/**
 * Le village flottant (#121) : douze assauts, et le joueur y arrive armé : le premier vaut la dixième vague du quartier (porteur, 2026-12-31). Chacun a son visage : l'eau au
 * deuxième, les chiens au quatrième, une nuée au sixième, des brutes au huitième ; le crabe vient au dernier, avec quelques goules pour qu'on ne le regarde pas tranquille. Compté pour la difficulté normale.
 */
const ASSAUTS: Partial<Vague>[] = [
  { goules: 42, brutes: 7, sprinteuses: 9, echafaudeurs: 4, pecheurs: 4, aquatiques: 10, chiens: 2, cadence: 0.45 },
  { goules: 46, brutes: 3, sprinteuses: 10, pecheurs: 6, aquatiques: 20, cadence: 0.45 },
  { goules: 50, brutes: 9, sprinteuses: 6, echafaudeurs: 8, pecheurs: 7, aquatiques: 12, cadence: 0.45 },
  { goules: 54, brutes: 3, pecheurs: 8, aquatiques: 18, chiens: 6, cadence: 0.45 },
  { goules: 58, brutes: 10, pecheurs: 14, aquatiques: 14, cadence: 0.45 },
  { goules: 86, sprinteuses: 44, aquatiques: 14, cadence: 0.42 },
  { goules: 66, brutes: 6, aquatiques: 30, pecheurs: 10, cadence: 0.5 },
  { goules: 58, brutes: 18, pecheurs: 12, aquatiques: 12, cadence: 0.6 },
  { goules: 86, brutes: 4, sprinteuses: 16, echafaudeurs: 14, pecheurs: 12, aquatiques: 20, chiens: 4, cadence: 0.45 },
  { goules: 94, brutes: 6, sprinteuses: 14, pecheurs: 14, aquatiques: 42, chiens: 4, cadence: 0.42 },
  { goules: 114, brutes: 20, sprinteuses: 18, aquatiques: 30, pecheurs: 16, chiens: 4, cadence: 0.38 },
  { goules: 18, aquatiques: 9, cadence: 5, crabe: true },
]
const PLUS: Record<NomDifficulte, [nombre: number, cadence: number]> = { A: [0.85, 1.2], B: [1, 1], C: [1.25, 0.85] }
const assautsDe = (assauts: Partial<Vague>[], nom: NomDifficulte): Difficulte => ({
  ...vaguesDuQuartier(nom),
  vagues: assauts.map(({ cadence, crabe, palanquins, dragon, ...troupe }) => ({ goules: 0, brutes: 0, ...Object.fromEntries(Object.entries(troupe).map(([type, n]) => [type, Math.round((n as number) * PLUS[nom][0])])), ...(crabe && { crabe }), ...(palanquins && { palanquins }), ...(dragon && { dragon }), cadence: cadence! * PLUS[nom][1] })),
  derniere: assauts.length,
  brutesTot: true,
})

/**
 * Le temple (#123) : quinze assauts au plus, tous de l'avenue. Le premier est plus fort que celui du village (porteur, 2027-01-02 : « les 3 premiers tours, tu n'as même pas besoin de jouer »).
 * Le dernier, celui du dragon, vient dès que ceux qui restent tiennent dans les bateaux, jamais avant le dixième (`BATEAU.auMoins`). Chacun a son visage : les moines au deuxième, le palanquin au troisième, les grimpeurs au cinquième, une nuée au septième, des
 * brutes au neuvième, un cortège de palanquins au onzième, une procession de moines au treizième. Compté pour la difficulté normale.
 */
const ASSAUTS_DU_TEMPLE: Partial<Vague>[] = [
  { goules: 54, brutes: 8, sprinteuses: 10, echafaudeurs: 4, cadence: 0.42 },
  { goules: 60, brutes: 5, sprinteuses: 10, moines: 3, chiens: 2, cadence: 0.42 },
  { goules: 60, brutes: 8, sprinteuses: 8, echafaudeurs: 6, palanquins: 2, cadence: 0.42 },
  { goules: 70, brutes: 6, sprinteuses: 14, moines: 4, chiens: 6, cadence: 0.4 },
  { goules: 76, brutes: 6, echafaudeurs: 30, moines: 2, palanquins: 1, cadence: 0.42 },
  { goules: 80, brutes: 10, sprinteuses: 14, echafaudeurs: 8, moines: 4, palanquins: 2, cadence: 0.4 },
  { goules: 100, sprinteuses: 54, chiens: 6, cadence: 0.36 },
  { goules: 84, brutes: 12, sprinteuses: 12, echafaudeurs: 12, moines: 5, palanquins: 3, cadence: 0.4 },
  { goules: 76, brutes: 26, moines: 6, palanquins: 1, cadence: 0.5 },
  { goules: 100, brutes: 10, sprinteuses: 24, echafaudeurs: 16, moines: 4, chiens: 5, palanquins: 2, cadence: 0.38 },
  { goules: 90, brutes: 12, sprinteuses: 12, moines: 5, palanquins: 6, cadence: 0.42 },
  { goules: 120, brutes: 10, sprinteuses: 40, echafaudeurs: 24, moines: 4, chiens: 6, palanquins: 2, cadence: 0.35 },
  { goules: 104, brutes: 16, sprinteuses: 12, moines: 16, palanquins: 3, cadence: 0.4 },
  { goules: 130, brutes: 24, sprinteuses: 26, echafaudeurs: 20, moines: 8, chiens: 6, palanquins: 4, cadence: 0.36 },
  { goules: 60, sprinteuses: 12, echafaudeurs: 8, moines: 6, cadence: 2.4, dragon: true },
]

export const DECORS = {
  arene: { decor: ARENE, difficultes: DIFFICULTES },
  xiguan: { decor: XIGUAN, difficultes: { A: vaguesDuQuartier('A'), B: vaguesDuQuartier('B'), C: vaguesDuQuartier('C') } },
  village: { decor: VILLAGE, difficultes: { A: assautsDe(ASSAUTS, 'A'), B: assautsDe(ASSAUTS, 'B'), C: assautsDe(ASSAUTS, 'C') } },
  temple: { decor: TEMPLE, difficultes: { A: assautsDe(ASSAUTS_DU_TEMPLE, 'A'), B: assautsDe(ASSAUTS_DU_TEMPLE, 'B'), C: assautsDe(ASSAUTS_DU_TEMPLE, 'C') } },
} satisfies Record<string, { decor: Decor; difficultes: Record<NomDifficulte, Difficulte> }>
export type NomDecor = keyof typeof DECORS

/** Le décor que jouent la simulation et le balayage sans autre consigne (`-- --decor arene` pour l'arène de E2). */
export const DECOR_DES_OUTILS: NomDecor = 'xiguan'
