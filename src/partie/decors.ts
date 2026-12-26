// Les décors où le jeu se joue, par leur nom, chacun avec ses préréglages de difficulté : les vagues d'un préréglage citent les
// entrées de son décor. C'est le seul fichier qui nomme les décors : le jeu, la mesure, la simulation et le balayage lisent ici.
import { ARENE } from './arene.ts'
import type { Decor } from './decor.ts'
import { DIFFICULTES, type Difficulte, type NomDifficulte } from './difficulte.ts'
import { XIGUAN } from './xiguan.ts'

// Les entrées du quartier par leur rang (xiguan.ts) : 0 quai ouest, 1 quai est, 2 cour, 3 sud de la place, 4 rue de l'auberge,
// 5 ruelle de la halle aux poissons, 6 logements hauts.
// Les vagues du quartier, réglées sur B par la simulation de référence (docs/recherche/simulation-e4.md, spec E4, C38) : prix,
// gains, vie et dégâts sont ceux de l'arène, ainsi que les nombres et les cadences des vagues 1 à 9. Deux réglages propres :
// - les vagues 1 à 3 viennent d'un côté (ouest, est, ouest), les vagues 4 à 6 de deux côtés voisins, la 7 de trois (cinq
//   entrées), et les sept entrées servent à partir de la vague 8. Dans un quartier de
//   120 m, une vague partie des deux bouts à la fois laisse son dernier ennemi à trente secondes de marche du joueur ;
// - la vague 10 a trois fois plus de brutes en B et en C : sur de si longs trajets les ennemis arrivent un à un, et un joueur
//   retranché à l'étage la finissait. Les vagues 1 à 9 gardent leurs ennemis : plus nombreux, leurs gains paieraient tout
//   avant la vague 10 (la règle des tables, difficulte.ts).
// 120 parties en A et en C le 2026-12-26 (docs/recherche/v1-preuves.md) : A se finit plus d'une fois sur deux, C jamais.
const [OUEST, EST, SUD] = [[0, 6, 2], [1, 5, 4], [3]]
const TOUTES = [0, 1, 2, 3, 4, 5, 6]
const COTES = [[0], [1, 5], OUEST, [...SUD, 4, 5], [...OUEST, ...SUD], [...EST, ...SUD], [...OUEST, ...SUD, 4], TOUTES, TOUTES, TOUTES]
/** Les brutes de la vague 10 ; null : celles de l'arène. */
const BRUTES_DE_LA_DIXIEME: Record<NomDifficulte, number | null> = { A: null, B: 72, C: 84 }
const vaguesDuQuartier = (nom: NomDifficulte): Difficulte => ({
  ...DIFFICULTES[nom],
  // Une pièce posée ferme la moitié d'une porte (pose.ts) : elle coûte la moitié de la barricade de l'arène.
  barricade: { ...DIFFICULTES[nom].barricade, prix: DIFFICULTES[nom].barricade.prix / 2 },
  vagues: DIFFICULTES[nom].vagues.map((vague, rang) => ({ ...vague, entrees: COTES[rang]!, brutes: (rang === 9 ? BRUTES_DE_LA_DIXIEME[nom] : null) ?? vague.brutes })),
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
