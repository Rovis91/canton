// La commande au pied de la grue, côté écran : la ligne choisie et ce que demande chaque touche. La règle (ticket, total, refus,
// paiement) est dans la partie ; ici on ne fait que traduire. Logique pure : `interface.ts` la dessine.
import { GRENADES, KITS_PAR_COMMANDE, MURS_PAR_COMMANDE, SORTE_DU_KIT, type Article } from '../partie/achats.ts'
import type { Commandes, Etat, EtatArticle } from '../partie/partie.ts'
import { POSEES_AU_PLUS } from '../partie/pose.ts'
import { NOMS, nombre } from './textes.ts'

type Liste = NonNullable<Etat['liste']>
export type Ligne = Liste['articles'][number]
/** Ce qu'un pas de la partie reçoit de la commande. */
export type Demande = Pick<Commandes, 'acheter' | 'retirer' | 'valider'>
export const RIEN: Demande = { acheter: null, retirer: null, valider: false }

export type Geste = 'haut' | 'bas' | 'cocher' | 'plus' | 'moins' | 'payer'

/** Ce que fait un geste, la ligne `choisie` en cours : la ligne d'après, et les demandes à la partie, une par pas. */
export function geste(quoi: Geste, choisie: number, { articles, total }: Liste): { choisie: number; demandes: Demande[] } {
  const { nom, inscrits } = articles[choisie]!
  const ajouter = { ...RIEN, acheter: choisie }
  const enlever = { ...RIEN, retirer: choisie }
  if (quoi === 'haut' || quoi === 'bas') return { choisie: Math.min(articles.length - 1, Math.max(0, choisie + (quoi === 'bas' ? 1 : -1))), demandes: [] }
  // Ce qui ne se prend qu'une fois se coche et se décoche ; un kit ou des grenades s'ajoutent.
  if (quoi === 'cocher') return { choisie, demandes: [inscrits && nom !== 'grenades' && !(nom in SORTE_DU_KIT) ? enlever : ajouter] }
  if (quoi === 'payer') return { choisie, demandes: total ? [{ ...RIEN, valider: true }] : [] }
  return { choisie, demandes: [quoi === 'plus' ? ajouter : enlever] }
}

/** Le premier rang affiché, pour que la ligne choisie soit toujours dans la fenêtre. */
export const defiler = (haut: number, choisie: number, vus: number, total: number) => Math.max(0, Math.min(Math.max(haut, choisie - vus + 1), choisie, total - vus))

/** Pourquoi la partie a refusé un article, en toutes lettres. */
export function refus(article: Article, raison: Exclude<EtatArticle, 'disponible'>, { articles, reste }: Liste) {
  const prix = articles.find((a) => a.nom === article)?.prix ?? 0
  // Grenades : la partie compte celles qu'on porte, celles du ticket et celles déjà payées.
  if (article === 'grenades' && raison !== 'tropCher') return `${NOMS.grenades} : ${GRENADES.auPlus} au plus sur toi`
  // Tourelles : elle compte celles debout, en poche et commandées.
  if (article === 'kitTourelle' && raison !== 'tropCher') return `${NOMS.kitTourelle} : ${POSEES_AU_PLUS.tourelle} au plus en tout`
  const pourquoi: Record<typeof raison, string> = {
    tropCher: `il manque ${nombre(prix - reste)}`,
    possede: 'tu l’as déjà',
    plein: article === 'munitions' ? 'il te faut d’abord une arme achetée' : 'déjà au maximum',
    inscrit: article === 'kit' ? `${KITS_PAR_COMMANDE} au plus` : article === 'kitMur' ? `${MURS_PAR_COMMANDE} au plus` : 'un seul suffit',
    commande: 'déjà dans le panier',
  }
  return `${NOMS[article]} : ${pourquoi[raison]}`
}
