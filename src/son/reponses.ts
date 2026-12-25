// Ce que le porteur répond sur la page d'écoute, et le texte qu'il me renvoie.
import { ECHO } from './acoustique.ts'
import { A_CHOISIR, type NomSon } from './banque.ts'
import { MORCEAUX } from './musiques.ts'

export const TITRES: Record<NomSon, string> = {
  'tir-pistolet': 'Tir de pistolet (A Colt 1911, ton choix, B cartouche du Type 54)',
  'tir-pompe': 'Tir de fusil à pompe (A Winchester, B ton choix)',
  'tir-assaut': 'Tir de fusil d’assaut',
  'recharge-pistolet': 'Recharger le pistolet',
  'recharge-pompe': 'Recharger le fusil à pompe',
  'pas-pierre': 'Tes pas sur la pierre',
  'pas-bois': 'Tes pas sur le bois',
  'pas-eau': 'Tes pas dans l’eau',
  'pas-sable': 'Tes pas sur le sable',
  'pas-verre': 'Tes pas sur le verre cassé',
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
}

/** Les forces d'écho proposées, en part de celle d'origine. */
export const ECHOS: Record<string, number> = { aucun: 0, 'très léger': ECHO, léger: 0.25, moyen: 0.5 }
export const ECHO_DE_DEPART = 'très léger'

export const QUESTIONS: { cle: string; question: string; reponses: string[] }[] = [
  { cle: 'echo', question: 'L’écho que tu gardes :', reponses: Object.keys(ECHOS) },
  { cle: 'dedans', question: 'Entre dedans et dehors, l’écho change :', reponses: ['pas assez', 'juste', 'trop'] },
  { cle: 'tirs', question: 'Les tirs sont :', reponses: ['trop secs', 'justes', 'encore trop longs'] },
  ...MORCEAUX.map(({ cle, titre }) => ({ cle, question: `${titre} :`, reponses: ['oui', 'non'] })),
  { cle: 'musique', question: 'De la musique dans le jeu ?', reponses: ['jamais', 'seulement entre les vagues', 'aussi pendant les vagues'] },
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
