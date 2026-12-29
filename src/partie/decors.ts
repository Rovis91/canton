// Les décors où le jeu se joue, par leur nom, chacun avec ses préréglages de difficulté : les vagues d'un préréglage citent les
// entrées de son décor. C'est le seul fichier qui nomme les décors : le jeu, la mesure, la simulation et le balayage lisent ici.
import { ARENE } from './arene.ts'
import type { Decor } from './decor.ts'
import { DIFFICULTES, type Difficulte, type NomDifficulte } from './difficulte.ts'
import { XIGUAN } from './xiguan.ts'

// Les entrées du quartier par leur rang (xiguan.ts) : 0 quai ouest, 1 quai est, 2 cour, 3 sud de la place, 4 rue de l'auberge,
// 5 ruelle de la halle aux poissons, 6 logements hauts, 7 ateliers, 8 restaurant, 9 sud-est de la place, 10 rue de l'est,
// 11 terrasse de l'auberge.
// Les prix, les gains, la vie et les dégâts sont ceux de l'arène ; les vagues sont celles du quartier, refaites d'après la partie du
// porteur du 2026-12-27 (il tombait avant la dixième ; « la quantité d'ennemis double à toutes les vagues ») :
// - des goules seules aux vagues 1 à 3, des sprinteuses dès la 4, des échafaudeurs dès la 6, des brutes dès la 7, des pêcheurs au filet dès la 8 ;
// - cinq ennemis de plus au plus d'une vague à la suivante jusqu'à la dixième ; jamais moitié plus de points de vie d'une vague à la suivante ;
// - un seul côté aux vagues 1 à 3, davantage ensuite, toutes les entrées à partir de la 8. Dans un quartier de 120 m, une vague partie
//   des deux bouts à la fois laisse son dernier ennemi à trente secondes de marche du joueur ;
// - quinze vagues, le boss vers la fin de la dernière, par le quai, et la partie est gagnée (spec #68, S19 et S29 ; #89).
const [OUEST, EST, SUD] = [[0, 7, 6, 2], [1, 5, 4, 10, 11], [3, 9]]
const TOUTES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
const COTES = [[0, 7], [1, 5], OUEST, [...SUD, 4, 5, 10], [...OUEST, 8, 3], [...EST, ...SUD], [...OUEST, 8, ...SUD, 4]]
/** Une entrée de l'ouest, une de l'est, tour à tour : la vague arrive des deux côtés à la fois. */
const DEUX_COTES = [0, 1, 6, 5, 2, 4, 7, 10]
type Troupe = [goules: number, brutes: number, cadence: number]
/** Les quinze vagues, une à une ; les cinq dernières ont chacune leur visage : une nuée, des brutes, des goules de partout, tout sans reprise, puis la plus longue. */
const VAGUES: Record<NomDifficulte, Troupe[]> = {
  A: [
    [6, 0, 2], [8, 0, 1.9], [10, 0, 1.8], [12, 0, 1.7], [14, 0, 1.6], [16, 0, 1.5], [16, 1, 1.5], [19, 2, 1.4], [22, 2, 1.3], [24, 3, 1.2],
    [50, 0, 0.6], [21, 7, 1.1], [62, 0, 0.65], [38, 6, 0.5], [44, 8, 1],
  ],
  B: [
    [8, 0, 1.8], [11, 0, 1.5], [15, 0, 1.3], [19, 0, 1.1], [24, 0, 1], [28, 0, 0.9], [28, 3, 0.9], [31, 5, 0.8], [34, 6, 0.7], [37, 7, 0.6],
    [84, 1, 0.35], [38, 15, 0.7], [104, 0, 0.4], [64, 12, 0.3], [76, 18, 0.55],
  ],
  C: [
    [10, 0, 1.5], [14, 0, 1.4], [19, 0, 1.4], [24, 0, 1], [29, 0, 0.85], [34, 0, 0.75], [34, 5, 0.75], [37, 7, 0.65], [41, 8, 0.55], [44, 10, 0.45],
    [100, 1, 0.3], [46, 22, 0.55], [130, 0, 0.3], [84, 18, 0.2], [100, 26, 0.45],
  ],
}
/** La part des goules que les sprinteuses remplacent : aucune avant la vague 4, quelques-unes ensuite, le plus grand nombre à la 11, leur nuée. */
const partDesSprinteuses = (numero: number) => (numero < 4 ? 0 : numero === 11 ? 0.6 : 0.15)
/** Celle des échafaudeurs : après la sprinteuse et avant les dernières vagues (#87) ; aucun à la nuée des sprinteuses. */
const partDesEchafaudeurs = (numero: number) => (numero < 6 || numero === 11 ? 0 : 0.12)
/** Celle des pêcheurs au filet : rares, et après l'échafaudeur (#88) ; aucun à la nuée des sprinteuses, qu'on sème en courant. */
const partDesPecheurs = (numero: number) => (numero < 8 || numero === 11 ? 0 : 0.06)
const vaguesDuQuartier = (nom: NomDifficulte): Difficulte => ({
  ...DIFFICULTES[nom],
  // Une pièce posée ferme la moitié d'une porte (pose.ts) : elle coûte la moitié de la barricade de l'arène.
  barricade: { ...DIFFICULTES[nom].barricade, prix: DIFFICULTES[nom].barricade.prix / 2 },
  vagues: VAGUES[nom].map(([goules, brutes, cadence], rang) => ({
    goules, brutes, cadence,
    sprinteuses: Math.round(goules * partDesSprinteuses(rang + 1)),
    echafaudeurs: Math.round(goules * partDesEchafaudeurs(rang + 1)),
    pecheurs: Math.round(goules * partDesPecheurs(rang + 1)),
    boss: rang === VAGUES[nom].length - 1,
    entrees: rang === 11 ? DEUX_COTES : (COTES[rang] ?? TOUTES),
  })),
  derniere: VAGUES[nom].length,
})

export const DECORS = {
  arene: { decor: ARENE, difficultes: DIFFICULTES },
  xiguan: { decor: XIGUAN, difficultes: { A: vaguesDuQuartier('A'), B: vaguesDuQuartier('B'), C: vaguesDuQuartier('C') } },
} satisfies Record<string, { decor: Decor; difficultes: Record<NomDifficulte, Difficulte> }>
export type NomDecor = keyof typeof DECORS

/** Le décor où le jeu s'ouvre. */
export const DECOR_DU_JEU: NomDecor = 'xiguan'
/** Le décor que jouent la simulation et le balayage sans autre consigne (`-- --decor arene` pour l'arène de E2). */
export const DECOR_DES_OUTILS: NomDecor = 'xiguan'
