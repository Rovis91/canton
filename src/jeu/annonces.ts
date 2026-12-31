// Ce que l'écran annonce au joueur en une phrase : une vague finie, un achat, une pièce posée, un coéquipier à terre.
import { NOMS, PASSAGES, fois } from '../interface/textes.ts'
import type { Article } from '../partie/achats.ts'
import { DECORS } from '../partie/decors.ts'
import type { Decor } from '../partie/decor.ts'
import type { Etat, Evenement } from '../partie/partie.ts'
import type { SorteDeKit } from '../partie/pose.ts'
import { ACCES } from '../partie/scelles.ts'
import type { Niveau } from './niveaux.ts'

/** La phrase, montrée jusqu'à ce pas de la partie. */
export interface Annonce {
  texte: string
  fin: number
}
export const PAS_D_ANNONCE = 3 * 60

export const PIECES: Record<SorteDeKit, { nom: string; Nom: string; e: string }> = { barricade: { nom: 'la barricade', Nom: 'Barricade', e: 'e' }, mur: { nom: 'le mur', Nom: 'Mur', e: '' }, tourelle: { nom: 'la tourelle', Nom: 'Tourelle', e: 'e' }, mine: { nom: 'la mine', Nom: 'Mine', e: 'e' }, barbele: { nom: 'les barbelés', Nom: 'Barbelés', e: 's' }, petards: { nom: 'les pétards', Nom: 'Pétards', e: 's' } }
/** Les articles d'une commande, comptés : « Fusil de chasse, Kit de barricade × 2 ». */
const enListe = (articles: Article[]) => [...new Set(articles)].map((nom) => `${NOMS[nom]}${articles.filter((a) => a === nom).length > 1 ? ` × ${articles.filter((a) => a === nom).length}` : ''}`).join(', ')
const majuscule = (texte: string) => texte.charAt(0).toUpperCase() + texte.slice(1)

/** Ce que l'auteur seul lit : ses coéquipiers le voient, le leur dire ferait croire que c'est eux. */
const DE_L_AUTEUR = new Set<Evenement['type']>(['pose', 'mine', 'barbele', 'demontage', 'passage', 'hallebarde'])

/** Ce qui se passe au temple. */
function auTemple(e: Evenement, decor: Decor): string {
  if (e.type === 'clochettes') return `Des clochettes ${decor.sanctuaire!.cotes[e.cote].ou}`
  if (e.type === 'hallebarde') return 'La hallebarde remplace la mailloche. F : tout ce qui est devant recule'
  if (e.type === 'palanquin') return e.etape === 'vient' ? 'Un palanquin blindé : tire ses porteurs, par le côté' : 'Le palanquin est par terre'
  if (e.type === 'survivant') return { pris: `Ils emportent ${e.qui} !`, libre: `${majuscule(e.qui)} est libre`, perdu: `Tu as perdu ${e.qui}`, part: `${majuscule(e.qui)} descend au bateau`, sauve: `${majuscule(e.qui)} est à bord` }[e.etape]
  if (e.type === 'porte') return e.etape === 'cedee' ? `${majuscule(DECORS.temple.decor.aLEcran?.emplacements[e.nom] ?? 'la porte')} a cédé !` : ''
  if (e.type === 'dragon') return { vient: 'Le dragon de toile !', pare: 'Sa tête arrête les balles : tire ceux qui le portent', perd: '', avale: 'Il a pris quelqu’un : tue un porteur, il le lâchera', lache: 'Il l’a lâché !', seul: 'Il est seul : sa tête ne le protège plus', mort: 'Le dragon est mort' }[e.etape]
  return ''
}

function dansLEquipe({ rang, geste }: Extract<Evenement, { type: 'equipier' }>, { rang: moi, equipiers }: Etat): string {
  if (rang === moi) return { releve: 'Te revoilà debout', revient: 'C’est le calme : te revoilà', tir: '', coup: '', aTerre: '', mort: '', arrive: '', part: '' }[geste]
  const nom = equipiers[rang]?.nom
  return nom ? { tir: '', coup: '', aTerre: `${nom} est à terre !`, releve: `${nom} est debout`, mort: `${nom} est hors de combat, de retour au prochain calme`, revient: `${nom} est de retour`, arrive: `${nom} rejoint la partie`, part: `${nom} a quitté la partie` }[geste] : ''
}

/** Ce que dit un événement ; vide : rien. */
function dire(e: Evenement, etat: Etat, decor: Decor, niveau: Niveau['numero']): string {
  if (e.par !== undefined && DE_L_AUTEUR.has(e.type)) return ''
  if (e.type === 'equipier') return dansLEquipe(e, etat)
  if (e.type === 'prime') return `${niveau > 1 ? 'Assaut repoussé' : 'Vague finie'} — prime : +${e.montant}`
  if (e.type === 'commande') return etat.victoire ? 'Ta commande redescend tout de suite' : 'Commande partie : elle redescendra après la vague'
  if (e.type === 'bateau' && e.etape === 'cloche' && !etat.victoire && decor.lagune) return `Une cloche : le bateau vient à quai, devant ${decor.lagune.escales.find((x) => x.nom === e.escale)!.lieu}`
  if (e.type === 'bateau' && e.etape === 'part') return 'Le bateau repart'
  if (e.type === 'compagnon' && e.etape === 'secouru') return 'Il se bat avec toi. S’il finit vivant, tu gagnes son fusil'
  if (e.type === 'compagnon' && e.etape === 'mort') return 'Ton compagnon est mort'
  if (e.type === 'livraison') return e.lancees ? 'Les veilleurs te lancent des munitions !' : `Livraison prise : ${enListe(e.articles)}`
  if (e.type === 'passage' && e.etape === 'fait' && e.sorte === 'passage') return `${PASSAGES[e.nom]} : refait`
  if (e.type === 'pistolet') return e.nom === 'paire' ? 'Un pistolet dans chaque main' : 'Pistolet pris'
  if (e.type === 'pose') {
    const piece = PIECES[etat.emplacements.find((x) => x.nom === e.emplacement)?.sorte || 'barricade']
    return `${piece.Nom} posé${piece.e}`
  }
  if (e.type === 'mine') return 'Mine posée'
  if (e.type === 'barbele' && e.etape === 'pose') return 'Barbelés posés'
  if (e.type === 'butin') return `Pris dans la caisse : ${{ munitions: 'des munitions', grenades: 'une grenade', soins: `des soins, +${Math.ceil(e.combien)}`, mine: 'une mine' }[e.contenu]}`
  if (e.type === 'acces' && e.etape === 'ouvert') return `Accès ouvert : tes points comptent × ${fois(etat.multiplicateur)} — ${ACCES.materiaux} bois, ${ACCES.materiaux} ferraille, ${ACCES.materiaux} poudre`
  if (e.type === 'demontage') return `${PIECES[e.sorte].Nom} démonté${PIECES[e.sorte].e}`
  if (e.type === 'brulure') return `Le feu te brûle : −${e.degats}`
  if (e.type === 'explosion') {
    const quoi = e.bidon ? 'Bidon explosé' : e.mine ? 'Mine' : 'Grenade'
    return e.degats ? `${quoi} : −${e.degats}` : e.bidon ? quoi : ''
  }
  return decor.sanctuaire ? auTemple(e, decor) : ''
}

/**
 * Ce que ce pas de la partie annonce ; null : rien de neuf, l'annonce d'avant reste. Le dernier événement qui a quelque chose à dire
 * l'emporte ; le grappin qui tient le joueur passe devant, et la victoire au quartier devant tout.
 */
export function annonceDuPas(etat: Etat, decor: Decor, niveau: Niveau['numero']): Annonce | null {
  // Gagnée, elle le dit jusqu'au bout : une livraison ou un bidon n'en prend pas la place.
  if (etat.victoire && niveau === 1) return { texte: 'Tu as tenu', fin: etat.pas + PAS_D_ANNONCE }
  if (etat.grappin?.etape === 'tient') return { texte: `Le boss te tire à lui : fais-lui lâcher prise (${Math.ceil(etat.grappin.reste * 100)} %)`, fin: etat.pas + 1 }
  for (const e of [...etat.evenements].reverse()) {
    const texte = dire(e, etat, decor, niveau)
    // Le compagnon et la cloche du bateau restent deux fois plus longtemps.
    if (texte) return { texte, fin: etat.pas + (e.type === 'compagnon' || (e.type === 'bateau' && e.etape === 'cloche') ? 2 : 1) * PAS_D_ANNONCE }
  }
  return null
}
