// Ce qui s'achète aux deux points d'achat (spec E2, « Argent et achats ») : leurs articles, dans l'ordre de leurs touches, et
// l'effet des trois atouts. Des données seulement : les prix sont dans les préréglages de difficulté, l'achat dans la partie.

export const ARTICLES = {
  armurerie: ['pompe', 'assaut', 'munitions'],
  infirmerie: ['soins', 'armure', 'mainsSures', 'cuirEpais', 'bricoleur'],
} as const

export type PointDAchat = keyof typeof ARTICLES
export type Article = (typeof ARTICLES)[PointDAchat][number]

/** Les atouts, gardés jusqu'à la fin de la partie. Leurs effets sont des valeurs de sensation. */
export const ATOUTS = {
  /** « Mains sûres » : la durée de tout rechargement est multipliée par ce facteur. */
  mainsSures: { rechargement: 0.6 },
  /** « Cuir épais » : points ajoutés à la vie maximale, sans rendre de vie. */
  cuirEpais: { vie: 50 },
  /** « Bricoleur » : part du prix retirée à la pose et à la réparation d'une barricade. */
  bricoleur: { rabais: 0.3 },
}

export type Atout = keyof typeof ATOUTS
