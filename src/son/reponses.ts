// Ce que le porteur répond sur la page d'écoute, et le texte qu'il me renvoie.
import { NOMS, type NomSon } from './banque.ts'

export const TITRES: Record<NomSon, string> = {
  'tir-pistolet': 'Tir de pistolet',
  'tir-pompe': 'Tir de fusil à pompe',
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
  'rare-animal': 'Rare : animal (A corbeau, B hibou)',
  'rare-orage': 'Rare : tonnerre',
}

export const QUESTIONS: { cle: string; question: string; reponses: string[] }[] = [
  { cle: 'dedans', question: 'L’écho change-t-il assez entre dedans et dehors ?', reponses: ['pas assez', 'juste', 'trop'] },
  { cle: 'mur', question: 'Derrière un mur, le bruit est-il assez étouffé ?', reponses: ['pas assez', 'juste', 'trop'] },
  { cle: 'approche', question: 'As-tu entendu la goule assez tôt pour réagir ?', reponses: ['oui', 'non'] },
  { cle: 'souffle', question: 'La goule au repos souffle :', reponses: ['sans arrêt', 'de temps en temps'] },
  { cle: 'fond', question: 'Le fond du monde est :', reponses: ['trop faible', 'juste', 'trop fort'] },
  { cle: 'rares', question: 'Veux-tu qu’après un tir, les bruits rares se taisent jusqu’au prochain long silence ?', reponses: ['oui', 'non'] },
  { cle: 'animaux', question: 'Veux-tu des animaux au loin dans ce quartier mort ?', reponses: ['oui', 'non'] },
  { cle: 'tir-du-jeu', question: 'Veux-tu que je remplace le tir actuel du jeu par le pistolet que tu as coché ?', reponses: ['oui', 'non'] },
]

export interface Reponses {
  /** Le candidat coché, ou « aucun ». */
  sons: Partial<Record<NomSon, string>>
  questions: Record<string, string>
  remarques: string
}
export const VIDE: Reponses = { sons: {}, questions: {}, remarques: '' }

export function texteReponses({ sons, questions, remarques }: Reponses): string {
  const lignes = NOMS.map((nom) => `${TITRES[nom]} : ${sons[nom]?.toUpperCase() ?? '—'}`)
  const suite = QUESTIONS.map(({ cle, question }) => `${question} ${questions[cle] ?? '—'}`)
  return ['Sons de Canton, mes réponses', '', ...lignes, '', ...suite, ...(remarques.trim() ? ['', `Remarques : ${remarques.trim()}`] : [])].join('\n')
}

/** Relit ce qui était gardé d'une visite précédente ; ce qui est illisible est oublié. */
export function relire(texte: string | null): Reponses {
  try {
    const lu = JSON.parse(texte ?? '') as Partial<Reponses> | null
    return { sons: { ...lu?.sons }, questions: { ...lu?.questions }, remarques: typeof lu?.remarques === 'string' ? lu.remarques : '' }
  } catch {
    return structuredClone(VIDE)
  }
}
