// Les décors où le jeu se joue, par leur nom, chacun avec ses préréglages de difficulté. C'est le seul fichier qui nomme les décors : le jeu, la mesure, la simulation et le balayage lisent ici.
import { ARENE } from './arene.ts'
import type { Decor } from './decor.ts'
import { DIFFICULTES, type Difficulte, type NomDifficulte } from './difficulte.ts'
import { XIGUAN } from './xiguan.ts'

// Les prix, les gains, la vie et les dégâts sont ceux de l'arène ; les vagues sont celles du quartier, refaites d'après la partie du
// porteur du 2026-12-27 (il tombait avant la dixième ; « la quantité d'ennemis double à toutes les vagues »), puis pour les zones (#113) :
// - deux ou trois goules à la première, sans arme à feu ; une brute et un ou deux échafaudeurs dès la 3 ; des sprinteuses dès la 4, un chien dès la 5, des pêcheurs au filet dès la 8 ;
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
/** Celle des pêcheurs au filet : rares, et après l'échafaudeur (#88) ; aucun à la nuée des sprinteuses, qu'on sème en courant. */
const partDesPecheurs = (numero: number) => (numero < 8 || numero === 11 ? 0 : 0.06)
/** Les chiens (#111) : un par vague dès la cinquième, deux dès la dixième ; aucun à la nuée des sprinteuses. */
const chiensDeLaVague = (numero: number) => (numero < 5 || numero === 11 ? 0 : numero < 10 ? 1 : 2)
const vaguesDuQuartier = (nom: NomDifficulte): Difficulte => ({
  ...DIFFICULTES[nom],
  // Une pièce posée ferme la moitié d'une porte (pose.ts) : elle coûte la moitié de la barricade de l'arène.
  barricade: { ...DIFFICULTES[nom].barricade, prix: DIFFICULTES[nom].barricade.prix / 2 },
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

export const DECORS = {
  arene: { decor: ARENE, difficultes: DIFFICULTES },
  xiguan: { decor: XIGUAN, difficultes: { A: vaguesDuQuartier('A'), B: vaguesDuQuartier('B'), C: vaguesDuQuartier('C') } },
} satisfies Record<string, { decor: Decor; difficultes: Record<NomDifficulte, Difficulte> }>
export type NomDecor = keyof typeof DECORS

/** Le décor où le jeu s'ouvre. */
export const DECOR_DU_JEU: NomDecor = 'xiguan'
/** Le décor que jouent la simulation et le balayage sans autre consigne (`-- --decor arene` pour l'arène de E2). */
export const DECOR_DES_OUTILS: NomDecor = 'xiguan'
