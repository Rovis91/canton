// Ce que le porteur répond sur la page d'écoute, et le texte qu'il me renvoie.
import { MATIERES, nomEcho, TAILLES, type TypeEcho } from './acoustique.ts'
import { A_CHOISIR, type NomSon } from './banque.ts'
import { GROUPES } from './zones.ts'

export const TITRES: Record<NomSon, string> = {
  'tir-pistolet': 'Tir de pistolet',
  'tir-chasse': 'Tir de fusil de chasse',
  'tir-assaut': 'Tir de fusil d’assaut',
  'recharge-pistolet': 'Recharger le pistolet',
  'recharge-chasse': 'Recharger le fusil de chasse',
  'recharge-assaut': 'Recharger le fusil d’assaut',
  'pas-pierre': 'Tes pas sur la pierre',
  'pas-bois': 'Tes pas sur le bois',
  'pas-eau': 'Tes pas dans l’eau',
  'pas-sable': 'Tes pas sur le sable',
  'goule-pas-pierre': 'Pas de goule sur la pierre',
  'goule-pas-bois': 'Pas de goule sur le bois',
  'goule-repos': 'Goule au repos',
  'goule-alerte': 'Goule qui te voit',
  'goule-attaque': 'Goule qui va frapper',
  'goule-mort': 'Mort d’une goule',
  'sprinteuse-pas-pierre': 'Pas de sprinteuse sur la pierre',
  'sprinteuse-pas-bois': 'Pas de sprinteuse sur le bois',
  'sprinteuse-repos': 'Sprinteuse qui court : son souffle',
  'sprinteuse-alerte': 'Sprinteuse qui te voit',
  'sprinteuse-attaque': 'Sprinteuse qui va frapper',
  'echafaudeur-gratte': 'Échafaudeur qui court ou grimpe : ses plaques grattent',
  'echafaudeur-repos': 'Échafaudeur : sa gorge cliquette',
  'echafaudeur-alerte': 'Échafaudeur qui te voit',
  'echafaudeur-attaque': 'Échafaudeur qui va frapper',
  'filet-balance': 'Pêcheur qui balance son filet : les plombs préviennent',
  'filet-lance': 'Filet lancé, qui s’ouvre',
  'filet-tombe': 'Filet qui retombe, ou qui te prend',
  'cocktail-brise': 'Bouteille du cocktail qui se brise',
  'fond-feu': 'Feu au sol',
  'boss-pas': 'Le boss marche : lourd, son plomb racle le granit',
  'plomb-coup': 'Balle qui s’écrase sur le plomb du boss',
  'plomb-tombe': 'Plaque du boss qui lâche et tombe',
  'goule-touchee': 'Balle dans une goule',
  'joueur-touche': 'Tu prends un coup',
  'joueur-mort': 'Ta mort : le coup et le cri',
  'joueur-chute': 'Ta mort : ton corps au sol',
  'barricade-coup': 'Coup sur une barricade',
  'barricade-casse': 'Barricade qui casse',
  'mur-pose': 'Goule qui passe par un petit trou',
  'mur-coup': 'Coup sur de grosses planches (sert au plomb du boss)',
  demontage: 'Barricade qu’on démonte',
  'tourelle-claquoir': 'Tourelle : le claquoir',
  'tourelle-coup': 'Coup sur une tourelle',
  'tourelle-chute': 'Tourelle qui tombe',
  'tourelle-reprise': 'Tourelle qu’on replie',
  'bidon-meche': 'Mèche d’un bidon',
  'bidon-explosion': 'Bidon qui explose',
  'panier-monte': 'Panier qui remonte',
  'panier-descend': 'Panier qui descend',
  'papier-crayon': 'Crayon sur la commande',
  'achat-refuse': 'Achat refusé',
  'livraison-prise': 'Livraison prise au panier',
  'menu-bois': 'Menu : la ligne change',
  'menu-tampon': 'Menu : on choisit',
  'menu-crayon': 'Menu : un réglage bouge',
  'menu-page': 'Menu : une page tourne',
  'grenade-cordon': 'Grenade : cordon tiré',
  'grenade-meche': 'Grenade : mèche',
  'grenade-rebond': 'Grenade : rebond',
  'grenade-plouf': 'Grenade dans l’eau',
  'grenade-explosion': 'Grenade qui explose',
  tyrolienne: 'Poulie sur le câble',
  geste: 'Coup dans le vide, lancer',
  'mailloche-goule': 'Mailloche sur une goule',
  'chute-corps': 'Corps qui tombe',
  'fond-vent': 'Vent',
  'fond-eau': 'Eau du canal',
  'fond-radio': 'Haut-parleurs : leur souffle',
  'travail-bois': 'Bois qui travaille',
  'travail-tole': 'Tôle qui travaille',
  'rare-choc': 'Rare : choc au loin',
  'rare-grincement': 'Rare : grille qui grince',
  'rare-animal': 'Rare : hibou',
  'rare-orage': 'Rare : tonnerre',
  'vague-debut': 'Début d’une vague : gong',
  'vague-fin': 'Fin d’une vague : nappe',
  victoire: 'Partie gagnée : trois coups de gong',
}

/** Les forces d'écho proposées : la part donnée à `doserEcho`. */
export const FORCES: Record<string, number> = { aucun: 0, 'moitié moins': 0.5, 'comme ça': 1, 'deux fois plus': 2 }
export const ECHO_DE_DEPART = 'comme ça'

export const QUESTIONS: { cle: string; question: string; reponses: string[] }[] = [
  { cle: 'echo', question: 'L’écho que tu gardes :', reponses: Object.keys(FORCES) },
  { cle: 'zones', question: 'D’une zone à l’autre, l’écho change :', reponses: ['pas assez', 'juste', 'trop'] },
  { cle: 'tirs', question: 'Les tirs sont :', reponses: ['trop secs', 'justes', 'encore trop longs'] },
  { cle: 'vivants', question: 'L’écho de tes pas et des goules :', reponses: ['pas assez', 'juste', 'trop'] },
  { cle: 'gong', question: 'Le gong au début d’une vague :', reponses: ['oui', 'non'] },
  { cle: 'nappe', question: 'La nappe à la fin d’une vague :', reponses: ['oui', 'non'] },
]

export interface Reponses {
  /** Le candidat coché, ou « aucun ». */
  sons: Partial<Record<NomSon, string>>
  questions: Record<string, string>
  /** Les échos qu'il a changés, par nom de zone. */
  zones: Record<string, TypeEcho>
  remarques: string
}
export const VIDE: Reponses = { sons: {}, questions: { echo: ECHO_DE_DEPART }, zones: {}, remarques: '' }

/** L'écho que les tables donnent à chaque zone, avant que la page y touche. */
const PREVUS = Object.fromEntries(GROUPES.map((g) => [g.nom, nomEcho(g)]))

export function texteReponses({ sons, questions, zones, remarques }: Reponses): string {
  const lignes = A_CHOISIR.map((nom) => `${TITRES[nom]} : ${sons[nom]?.toUpperCase() ?? '—'}`)
  const suite = QUESTIONS.map(({ cle, question }) => `${question} ${questions[cle] ?? '—'}`)
  const changes = GROUPES.flatMap(({ nom }) => {
    const nouveau = zones[nom] && nomEcho(zones[nom])
    return nouveau && nouveau !== PREVUS[nom] ? [`${nom} : ${nouveau} (avant : ${PREVUS[nom]})`] : []
  })
  return ['Sons de Canton, mes réponses', '', ...lignes, '', ...suite, '', 'Échos changés, par zone :', ...(changes.length ? changes : ['aucun']), ...(remarques.trim() ? ['', `Remarques : ${remarques.trim()}`] : [])].join('\n')
}

/** Relit ce qui était gardé d'une visite précédente ; ce qui est illisible est oublié. */
export function relire(texte: string | null): Reponses {
  try {
    const lu = JSON.parse(texte ?? '') as Partial<Reponses> | null
    const zones = Object.fromEntries(Object.entries(lu?.zones ?? {}).filter(([, echo]) => echo?.taille in TAILLES && echo?.matiere in MATIERES))
    return { sons: { ...lu?.sons }, questions: { ...VIDE.questions, ...lu?.questions }, zones, remarques: typeof lu?.remarques === 'string' ? lu.remarques : '' }
  } catch {
    return structuredClone(VIDE)
  }
}
