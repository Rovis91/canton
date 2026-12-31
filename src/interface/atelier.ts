// L'atelier à l'écran (#106) : une bande d'encre par objet, au bord de l'image, sans rien voiler ; la partie se voit et continue derrière.
// Il ne fait que dessiner la liste que donne la partie : `interface.ts` l'ouvre, le ferme et lit la souris et les touches.
import { RECETTES, TOURELLE_DES_LA_VAGUE } from '../partie/achats.ts'
import { MATERIAUX, type Materiau } from '../partie/decor.ts'
import type { Poches } from '../partie/materiaux.ts'
import type { Ligne } from './commande.ts'
import { BARBELES, BOIS, COCKTAIL, FERRAILLE, GRENADE, MINE, MUR, PETARDS, PLANCHES, POUDRE, SCEAU, TOURELLE, boite, brosse, cartouche, zh } from './dessin.ts'
import { EFFETS, NOMS, NOMS_DES_MATERIAUX, PRODUITS, recette } from './textes.ts'

export const SIGNES: Record<Materiau, string> = { bois: BOIS, ferraille: FERRAILLE, poudre: POUDRE }
type Objet = keyof typeof RECETTES
export const DESSINS: Record<Objet, string> = { munitions: cartouche(54, true), grenades: GRENADE, cocktails: COCKTAIL, kit: PLANCHES, kitMur: MUR, kitTourelle: TOURELLE, kitMine: MINE, kitBarbele: BARBELES, kitPetards: PETARDS }

/** Ce qui ne change pas tant qu'il est ouvert. */
export const CADRE_DE_L_ATELIER = `<div class="p cote droite">
  <div class="p enseigne-atelier" style="${boite(1120, 92, 760, 104)}">${brosse(760, 104, 91)}<h2 class="p encre">${zh('巧匠')}Atelier</h2><div class="p cachet">${SCEAU}</div></div>
  <ul class="p reserves" style="${boite(1120, 204, 760, 78)}"></ul>
  <ol class="p objets" style="${boite(1120, 292, 760, 520)}"></ol>
  <div class="p pied" style="${boite(1120, 816, 760, 54)}">${brosse(760, 54, 100)}<p class="avis" role="status"></p><span><span class="clic"><kbd>Clic</kbd>ou<kbd>Espace</kbd>fabriquer</span><kbd>E</kbd>refermer</span></div>
  <p class="lu" role="status"></p></div>`

/** Les matériaux en poche. */
export const reserves = (poches: Poches) => brosse(760, 78, 92) + MATERIAUX.map((sorte) => `<li>${SIGNES[sorte]}<b>${poches[sorte]}</b><span>${NOMS_DES_MATERIAUX[sorte]}</span></li>`).join('')

/** Pourquoi il ne se fabrique pas encore, quand ce ne sont pas les matériaux. */
const empeche = ({ etat }: Ligne) => (etat === 'tropTot' ? `dès la vague ${TOURELLE_DES_LA_VAGUE}` : etat === 'plein' ? 'tu en as assez sur toi' : null)

/** Une ligne par objet : ce qu'il demande, orange quand il en manque ; ce qu'on a se lit au-dessus. Rouille : un clic le fabrique. */
export const objets = (articles: Ligne[], poches: Poches, choisie: number) =>
  articles.map((article, rang) => {
    const nom = article.nom as Objet
    const pret = article.etat === 'disponible'
    const demande = MATERIAUX.flatMap((sorte) => {
      const faut = RECETTES[nom][sorte]
      return faut ? [`<span class="${poches[sorte] < faut ? 'manque' : ''}">${SIGNES[sorte]}<b>${faut}</b></span>`] : []
    })
    return `<li class="${pret ? 'pret' : ''}${rang === choisie ? ' ici' : ''}" data-rang="${rang}">${brosse(760, 61, 93 + rang)}<i class="signe">${DESSINS[nom]}</i><strong>${NOMS[nom]}<small>${zh(PRODUITS[nom])}${empeche(article) ?? EFFETS[nom]}</small></strong><div class="demande">${demande.join('')}</div></li>`
  }).join('')

/** La ligne choisie, dite. */
export const dire = (article: Ligne) => `${NOMS[article.nom]}, demande ${recette(article.nom as Objet)}${article.etat === 'disponible' ? '' : `, ${empeche(article) ?? 'il te manque des matériaux'}`}`
