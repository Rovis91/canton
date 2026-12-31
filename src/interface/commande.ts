// La commande au pied de la grue et l'atelier, côté écran : la ligne choisie et ce que demande chaque touche. La règle (ticket, total, refus,
// paiement) est dans la partie ; ici on ne fait que traduire. Logique pure : `interface.ts` la dessine.
import { MUNITIONS, COCKTAILS, GRENADES, KITS_PAR_COMMANDE, MURS_PAR_COMMANDE, MINES_PAR_COMMANDE, BARBELES_PAR_COMMANDE, SORTE_DU_KIT, type Article, TOURELLE_DES_LA_VAGUE } from '../partie/achats.ts'
import type { Commandes, Etat, EtatArticle } from '../partie/partie.ts'
import { NOMS, nombre } from './textes.ts'

type Liste = NonNullable<Etat['liste']>
export type Ligne = Liste['articles'][number]
/** Ce qu'un pas de la partie reçoit de la commande. */
export type Demande = Pick<Commandes, 'acheter' | 'retirer' | 'valider'>
export const RIEN: Demande = { acheter: null, retirer: null, valider: false }

export type Geste = 'haut' | 'bas' | 'cocher' | 'plus' | 'moins' | 'payer'

/** Ce que fait un geste, la ligne `choisie` en cours : la ligne d'après, et les demandes à la partie, une par pas. À l'atelier, il n'y a pas de ticket : cocher ou payer fabrique la ligne. */
export function geste(quoi: Geste, choisie: number, { point, articles, total, reste }: Liste): { choisie: number; demandes: Demande[] } {
  const { nom, inscrits } = articles[choisie]!
  const ajouter = { ...RIEN, acheter: choisie }
  const enlever = { ...RIEN, retirer: choisie }
  if (quoi === 'haut' || quoi === 'bas') return { choisie: Math.min(articles.length - 1, Math.max(0, choisie + (quoi === 'bas' ? 1 : -1))), demandes: [] }
  // Le bateau ravitailleur vend de la main à la main, lui non plus n'a pas de ticket.
  if (point !== 'panier') return { choisie, demandes: quoi === 'cocher' || quoi === 'payer' ? [ajouter] : [] }
  // Ce qui ne se prend qu'une fois se coche et se décoche ; un kit, des munitions, des grenades ou des cocktails s'ajoutent.
  if (quoi === 'cocher') return { choisie, demandes: [inscrits && nom !== 'munitions' && nom !== 'grenades' && nom !== 'cocktails' && !(nom in SORTE_DU_KIT) ? enlever : ajouter] }
  if (quoi === 'payer') return { choisie, demandes: total && reste >= 0 ? [{ ...RIEN, valider: true }] : [] }
  return { choisie, demandes: [quoi === 'plus' ? ajouter : enlever] }
}

/** Pourquoi la partie a refusé un article, en toutes lettres. */
export function refus(article: Article, raison: Exclude<EtatArticle, 'disponible'>, { articles, reste }: Liste) {
  const prix = articles.find((a) => a.nom === article)?.prix ?? 0
  // Grenades et cocktails : la partie compte celles qu'on porte, celles du ticket et celles déjà payées.
  if ((article === 'grenades' || article === 'cocktails') && raison !== 'tropCher' && raison !== 'manque') return `${NOMS[article]} : ${(article === 'grenades' ? GRENADES : COCKTAILS).auPlus} au plus sur toi, commande comprise`
  const pourquoi: Record<typeof raison, string> = {
    tropCher: `il manque ${nombre(prix - reste)}`,
    possede: 'tu l’as déjà',
    plein: 'déjà au maximum',
    inscrit: article === 'munitions' ? `${MUNITIONS.parCommande} au plus` : article === 'kit' ? `${KITS_PAR_COMMANDE} au plus` : article === 'kitMur' ? `${MURS_PAR_COMMANDE} au plus` : article === 'kitMine' ? `${MINES_PAR_COMMANDE} au plus` : article === 'kitBarbele' ? `${BARBELES_PAR_COMMANDE} au plus` : 'un seul suffit',
    commande: 'déjà commandé',
    manque: 'il te manque des matériaux',
    tropTot: `à partir de la vague ${TOURELLE_DES_LA_VAGUE}`,
  }
  return `${NOMS[article]} : ${pourquoi[raison]}`
}
