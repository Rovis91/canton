// Quel mouvement une goule joue après quel autre, sur la page des goules. Rien ici n'affiche : des noms de clips et des durées.

/** Les mouvements qui tournent en boucle. Les autres se jouent une fois. */
export const BOUCLES = ['attente', 'marche', 'course', 'marche-b', 'marche-c', 'course-b', 'course-c', 'grimpe', 'tombe']
/** Joués une fois, ils tiennent leur dernière pose : l'alerte, et le signal, qui arme le coup jusqu'à la frappe. */
const TENUS = ['alerte', 'signal', 'signal-b']
/** La chute : pas un clip, la physique. */
export const MORT = 'mort'

export interface Etape {
  mouvement: string
  /** En secondes ; `Infinity` : jusqu'à ce qu'on demande autre chose. */
  duree: number
}

/** Ce que joue un bouton de mouvement. `boucle` : la boucle en cours, que le coup reçu reprend ; les autres reviennent à l'attente. */
export function programme(nom: string, boucle: string, durees: Record<string, number>): Etape[] {
  if (BOUCLES.includes(nom) || TENUS.includes(nom)) return [{ mouvement: nom, duree: Infinity }]
  return [
    { mouvement: nom, duree: durees[nom] ?? 0 },
    { mouvement: nom === 'touche' ? boucle : 'attente', duree: Infinity },
  ]
}

/** Une rencontre type : elle attend, voit le joueur, court, arme son coup, frappe, reçoit un coup, meurt. */
export function rencontre(durees: Record<string, number>): Etape[] {
  const clip = (nom: string, enPlus = 0) => ({ mouvement: nom, duree: (durees[nom] ?? 0) + enPlus })
  return [{ mouvement: 'attente', duree: 1.5 }, clip('alerte', 0.4), { mouvement: 'course', duree: 2.5 }, clip('signal', 0.3), clip('frappe'), clip('touche'), { mouvement: MORT, duree: Infinity }]
}

/** Le rang de l'étape en cours, t secondes après le début du programme. */
export function etapeA(etapes: Etape[], t: number): number {
  let rang = 0
  for (let fin = etapes[0]!.duree; rang < etapes.length - 1 && t >= fin; fin += etapes[rang]!.duree) rang++
  return rang
}

/** Durée du fondu vers un mouvement, en secondes : court pour un geste court, qui ne doit pas s'y dissoudre. */
export const fondu = (duree: number) => Math.min(0.25, duree / 4)

/** Cadence du clip pour que les pieds ne glissent pas : la vitesse demandée rapportée à celle où il a été dessiné. */
export const cadence = (vitesse: number, vitesseDuClip: number) => (vitesseDuClip > 0 ? vitesse / vitesseDuClip : 1)
