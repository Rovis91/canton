// Les décors où le jeu se joue, par leur nom, chacun avec ses préréglages de difficulté : les vagues d'un préréglage citent les
// entrées de son décor. C'est le seul fichier qui nomme les décors : le jeu, la mesure, la simulation et le balayage lisent ici.
import { ARENE } from './arene.ts'
import type { Decor } from './decor.ts'
import { DIFFICULTES, type Difficulte, type NomDifficulte } from './difficulte.ts'
import { XIGUAN } from './xiguan.ts'

// Les entrées du quartier par leur rang (xiguan.ts) : 0 quai ouest, 1 quai est, 2 cour, 3 sud de la place, 4 rue de l'auberge,
// 5 ruelle de la halle aux poissons, 6 logements hauts.
// Les vagues du quartier, réglées sur B par la simulation de référence (docs/recherche/simulation-e4.md, spec E4, C38) : prix,
// gains, vie et dégâts sont ceux de l'arène, ainsi que les nombres et les cadences des vagues 1 à 9, sauf la huitième de B. Trois réglages propres :
// - les vagues 1 à 3 viennent d'un côté (ouest, est, ouest), les vagues 4 à 6 de deux côtés voisins, la 7 de trois (cinq
//   entrées), et les sept entrées servent à partir de la vague 8. Dans un quartier de
//   120 m, une vague partie des deux bouts à la fois laisse son dernier ennemi à trente secondes de marche du joueur ;
// - quinze vagues, et la partie est gagnée (spec #68, S19 et S29). Les brutes qui fermaient la dixième (72 en B, 84 en C)
//   passent aux vagues suivantes, avec d'autres. Les vagues 1 à 9 gardent leurs ennemis : plus nombreux, leurs gains paieraient tout avant
//   la vague 10 (la règle des tables, difficulte.ts).
// - en B, les vagues 8 et 15 arrivent moins vite : elles coûtaient au robot économe cinq et sept fois la vie du joueur, contre une à deux
//   et demie aux vagues voisines (docs/recherche/equilibrage-v1.md). Mêmes ennemis, donc mêmes gains.
// Première écriture, à régler encore (#78) : les vagues 11 à 14 de B, 11 à 15 de A et C, et les sprinteuses (#69, #73).
const [OUEST, EST, SUD] = [[0, 6, 2], [1, 5, 4], [3]]
const TOUTES = [0, 1, 2, 3, 4, 5, 6]
const COTES = [[0], [1, 5], OUEST, [...SUD, 4, 5], [...OUEST, ...SUD], [...EST, ...SUD], [...OUEST, ...SUD, 4], TOUTES, TOUTES, TOUTES]
/** Une entrée de l'ouest, une de l'est, tour à tour : la vague arrive des deux côtés à la fois. */
const DEUX_COTES = [0, 1, 6, 5, 2, 4]
/** Les cinq dernières vagues, chacune avec son visage : goules, brutes, cadence. */
const FIN: Record<NomDifficulte, [nuee: Troupe, brutes: Troupe, goules: Troupe, sansReprise: Troupe, derniere: Troupe]> = {
  A: [[84, 2, 0.5], [30, 15, 0.9], [106, 0, 0.6], [60, 11, 0.45], [70, 14, 0.9]],
  B: [[180, 4, 0.3], [60, 30, 0.7], [215, 0, 0.35], [110, 24, 0.25], [120, 32, 0.65]],
  C: [[215, 4, 0.25], [60, 36, 0.6], [250, 0, 0.3], [130, 26, 0.2], [130, 38, 0.5]],
}
type Troupe = [goules: number, brutes: number, cadence: number]
/** La part des goules que les sprinteuses remplacent : aucune avant la vague 4, quelques-unes ensuite, le plus grand nombre à la 11, leur nuée. */
const partDesSprinteuses = (numero: number) => (numero < 4 ? 0 : numero === 11 ? 0.6 : 0.15)
/** Le nombre de vagues à tenir pour gagner : ici, et nulle part ailleurs. */
const VAGUES = 15
/** Secondes entre deux apparitions à la vague 8 de B : la première par les sept entrées, juste avant que l'argent paie le fusil d'assaut. */
const CADENCE_HUIT_B = 0.9
const vaguesDuQuartier = (nom: NomDifficulte): Difficulte => ({
  ...DIFFICULTES[nom],
  // Une pièce posée ferme la moitié d'une porte (pose.ts) : elle coûte la moitié de la barricade de l'arène.
  barricade: { ...DIFFICULTES[nom].barricade, prix: DIFFICULTES[nom].barricade.prix / 2 },
  vagues: [
    ...DIFFICULTES[nom].vagues.map((vague, rang) => ({ ...vague, entrees: COTES[rang]!, ...(nom === 'B' && rang === 7 && { cadence: CADENCE_HUIT_B }) })),
    ...FIN[nom].map(([goules, brutes, cadence], rang) => ({ goules, brutes, cadence, entrees: rang === 1 ? DEUX_COTES : TOUTES })),
  ].map((vague, rang) => ({ ...vague, sprinteuses: Math.round(vague.goules * partDesSprinteuses(rang + 1)) })),
  derniere: VAGUES,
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
