// Ce que le porteur répond sur la page d'écoute, et le texte qu'il me renvoie.
import { A_CHOISIR, type NomSon } from './banque.ts'

export const TITRES: Record<NomSon, string> = {
  'tir-pistolet': 'Tir de pistolet',
  'tir-chasse': 'Tir de fusil de chasse',
  'tir-assaut': 'Tir de fusil d’assaut',
  'recharge-pistolet': 'Recharger le pistolet',
  'recharge-chasse': 'Recharger le fusil de chasse',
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
  'goule-touchee': 'Balle dans une goule',
  'joueur-touche': 'Tu prends un coup',
  'barricade-coup': 'Coup sur une barricade',
  'barricade-casse': 'Barricade qui casse',
  'chute-corps': 'Corps qui tombe',
  'fond-vent': 'Vent',
  'fond-eau': 'Eau du canal',
  'travail-bois': 'Bois qui travaille',
  'travail-tole': 'Tôle qui travaille',
  'rare-choc': 'Rare : choc au loin',
  'rare-grincement': 'Rare : grille qui grince',
  'rare-animal': 'Rare : hibou',
  'rare-orage': 'Rare : tonnerre',
  'vague-debut': 'Début d’une vague : gong',
  'vague-fin': 'Fin d’une vague : nappe',
}

/** Les forces d'écho proposées : la part donnée à `doserEcho`. */
export const FORCES: Record<string, number> = { aucun: 0, 'moitié moins': 0.5, 'comme ça': 1, 'deux fois plus': 2 }
export const ECHO_DE_DEPART = 'comme ça'

export const QUESTIONS: { cle: string; question: string; reponses: string[] }[] = [
  { cle: 'echo', question: 'L’écho que tu gardes :', reponses: Object.keys(FORCES) },
  { cle: 'dedans', question: 'Entre dedans et dehors, l’écho change :', reponses: ['pas assez', 'juste', 'trop'] },
  { cle: 'tirs', question: 'Les tirs sont :', reponses: ['trop secs', 'justes', 'encore trop longs'] },
  { cle: 'vivants', question: 'L’écho de tes pas et des goules :', reponses: ['pas assez', 'juste', 'trop'] },
  { cle: 'gong', question: 'Le gong au début d’une vague :', reponses: ['oui', 'non'] },
  { cle: 'nappe', question: 'La nappe à la fin d’une vague :', reponses: ['oui', 'non'] },
]

export interface Reponses {
  /** Le candidat coché, ou « aucun ». */
  sons: Partial<Record<NomSon, string>>
  questions: Record<string, string>
  remarques: string
}
export const VIDE: Reponses = { sons: {}, questions: { echo: ECHO_DE_DEPART }, remarques: '' }

export function texteReponses({ sons, questions, remarques }: Reponses): string {
  const lignes = A_CHOISIR.map((nom) => `${TITRES[nom]} : ${sons[nom]?.toUpperCase() ?? '—'}`)
  const suite = QUESTIONS.map(({ cle, question }) => `${question} ${questions[cle] ?? '—'}`)
  return ['Sons de Canton, mes réponses', '', ...lignes, '', ...suite, ...(remarques.trim() ? ['', `Remarques : ${remarques.trim()}`] : [])].join('\n')
}

/** Relit ce qui était gardé d'une visite précédente ; ce qui est illisible est oublié. */
export function relire(texte: string | null): Reponses {
  try {
    const lu = JSON.parse(texte ?? '') as Partial<Reponses> | null
    return { sons: { ...lu?.sons }, questions: { ...VIDE.questions, ...lu?.questions }, remarques: typeof lu?.remarques === 'string' ? lu.remarques : '' }
  } catch {
    return structuredClone(VIDE)
  }
}
