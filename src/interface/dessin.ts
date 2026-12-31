// Les traits de l'interface : coups de brosse, bâtons, cadres et signes, tous dessinés ici, en SVG. Rien n'est tracé à la règle.

/** Un tirage au sort qui rend toujours la même suite : un trait garde son dessin d'une image à l'autre. */
const hasard = (graine: number) => () => ((graine = (graine * 16807) % 2147483647) - 1) / 2147483646
const CREME = '#f0e6ca'
const ENCRE = '#16191a'

export const boite = (x: number, y: number, l: number, h: number, plus = '') => `left:${x}px;top:${y}px;width:${l}px;height:${h}px;${plus}`
export const zh = (texte: string, style = '') => `<i class="zh" lang="zh-Hant" aria-hidden="true" style="${style}">${texte}</i>`

/** Un coup de brosse : bords qui tremblent, poils secs au bout. */
export function brosse(l: number, h: number, graine: number, plus = '') {
  const r = hasard(graine)
  const haut: string[] = []
  const bas: string[] = []
  for (let i = 0; i <= 24; i++) {
    const x = ((i / 24) * l * 0.88).toFixed(0)
    haut.push(`${x} ${(r() * h * 0.1 + (i < 1 ? h * 0.25 : 0)).toFixed(0)}`)
    bas.unshift(`${x} ${(h - r() * h * 0.1 - (i < 1 ? h * 0.2 : 0)).toFixed(0)}`)
  }
  const poils = Array.from({ length: 13 }, (_, i) => {
    const y = h * (0.07 + (i / 13) * 0.88)
    const e = (h / 13) * (1 + r() * 0.5)
    return `M${l * 0.84} ${y - e / 2}L${l * (0.89 + r() * 0.11)} ${y}L${l * 0.84} ${y + e / 2}Z`
  }).join('')
  return `<svg class="p encre brosse" width="${l}" height="${h}" aria-hidden="true" ${plus}><path d="M${haut.join('L')}L${bas.join('L')}Z"/><path d="${poils}"/></svg>`
}

/**
 * Un coup de brosse en arc, le milieu en haut du cercle : `poils` traînées côte à côte, chacune effilée, qui commencent et finissent où elles
 * peuvent. `tailles` : des traits de burin au dehors, de plus en plus courts, comme l'ombre d'une gravure. Le tracé seul ; angles en radians, longueurs dans l'unité de la vue.
 */
export function arcDeBrosse({ rayon, demi, epais, poils, tailles, graine }: { rayon: number; demi: number; epais: number; poils: number; tailles: number; graine: number }) {
  const r = hasard(graine)
  const point = (a: number, d: number) => `${(d * Math.sin(a)).toFixed(1)} ${(-d * Math.cos(a)).toFixed(1)}`
  /** Une traînée : d'un angle à l'autre, à la distance `milieu` du centre, `bout` à ses extrémités. */
  const trainee = (de: number, a: number, milieu: number, bout: number, large: number) => {
    const cotes = [1, -1].map((sens) => Array.from({ length: 17 }, (_, n) => {
      const plein = Math.sin((Math.PI * n) / 16)
      return point(de + ((a - de) * n) / 16, bout + (milieu - bout) * plein + (sens * large * Math.min(1, plein * 1.7) * (1 + (r() - 0.5) * 0.35)) / 2)
    }))
    return `M${cotes[0]!.join('L')}L${cotes[1]!.reverse().join('L')}Z`
  }
  const bouts = (long: number) => [-long * (0.72 + r() * 0.45), long * (0.72 + r() * 0.45)] as const
  const corps = Array.from({ length: poils }, (_, i) => {
    const rang = (i / (poils - 1)) * 2 - 1
    // Au milieu de la brosse, les poils appuient plus longtemps.
    return trainee(...bouts(demi * (1 - 0.3 * Math.abs(rang))), rayon + (rang * epais) / 2, rayon + rang * epais * 0.28, (epais / poils) * (0.95 + r() * 0.5))
  })
  const filets = Array.from({ length: tailles }, (_, i) => {
    const d = rayon + epais * (0.82 + i * 0.3)
    return trainee(...bouts(demi * (0.78 - i * 0.2)), d, d, epais * (0.13 - i * 0.025))
  })
  return [...corps, ...filets].join('')
}

/** Des bâtons tracés un par un, comme on compte sur un mur ; les perdus ne laissent qu'une trace. */
export function batons(n: number, pleins: number, h: number, ecart: number) {
  const r = hasard(3)
  const traits = Array.from({ length: n }, (_, i) => {
    const x = i * ecart + ecart / 2
    const a = (r() - 0.5) * 7
    const b = (r() - 0.5) * 7
    const plein = i < pleins
    return `<path d="M${x + a} ${h * 0.1 + r() * h * 0.1}Q${x + b} ${h / 2} ${x - a * 0.6} ${h * 0.9 - r() * h * 0.08}" stroke-width="${plein ? ecart * (0.4 + r() * 0.12) : 2.5}" opacity="${plein ? 1 : 0.5}"/>`
  })
  return `<svg class="encre" width="${n * ecart}" height="${h}" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true">${traits.join('')}</svg>`
}

/** Le bord imprimé d'une feuille, un méandre à chaque coin. */
export const cadre = (l: number, h: number, m = 34) =>
  `<svg class="p encre" width="${l}" height="${h}" fill="none" stroke="${ENCRE}" aria-hidden="true"><rect x="${m}" y="${m}" width="${l - 2 * m}" height="${h - 2 * m}" stroke-width="6"/>${[[1, 1, 0, 0], [-1, 1, l, 0], [1, -1, 0, h], [-1, -1, l, h]].map(([a, b, x, y]) => `<path transform="translate(${x} ${y}) scale(${a} ${b})" d="M${m} ${m + 62}H${m + 62}V${m}M${m + 48} ${m + 14}H${m + 14}V${m + 48}H${m + 48}V${m + 28}H${m + 30}V${m + 34}" stroke-width="5"/>`).join('')}</svg>`

export const cartouche = (h: number, pleine: boolean) =>
  `<svg width="${h * 0.36}" height="${h}" viewBox="0 0 22 62" fill="${pleine ? CREME : 'none'}" stroke="${pleine ? ENCRE : CREME}" stroke-width="2" opacity="${pleine ? 1 : 0.55}"><path d="M4 22Q4 8 11 2Q18 8 18 22V52H4Z"/><path d="M2 52H20V60H2Z"/></svg>`
export const COCKTAIL = `<svg viewBox="0 0 26 70" height="56" fill="${CREME}"><path d="M13 1Q20 7 16 13Q21 12 19 18L10 20Q4 13 10 9Q10 5 13 1Z"/><path d="M9 23H17V34Q23 38 23 45V65Q23 69 19 69H7Q3 69 3 65V45Q3 38 9 34Z" opacity=".78"/></svg>`
export const GRENADE = `<svg viewBox="0 0 26 70" height="56" fill="${CREME}"><path d="M4 3H22Q24 3 24 6V25Q24 28 21 28H5Q2 28 2 25V6Q2 3 4 3Z"/><path d="M9 30H17L18 64Q18 68 13 68Q8 68 8 64Z" opacity=".78"/></svg>`

/** Les signes en jeu : une gourde de remède pour la vie, un gilet matelassé pour l'armure, une pièce à trou carré, un fagot de planches pour les kits de barricade, un panneau plein pour ceux de mur, une arme sur ses trois pieds pour ceux de tourelle ; deux bûches, un écrou et un tonnelet pour les matériaux. */
const signe = (h: number, trace: string) => `<svg width="${h}" height="${h}" viewBox="0 0 64 64" fill="${CREME}" stroke="${ENCRE}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${trace}</svg>`
export const GOURDE = signe(80, '<path d="M29 9Q28 4 33 2L36 5Q34 7 35 10Z"/><path d="M32 9C41 9 44 16 42 22C41 26 39 27 41 30C50 33 55 40 54 48C53 58 43 62 32 62C21 62 11 58 10 48C9 40 14 33 23 30C25 27 23 26 22 22C20 16 23 9 32 9Z"/><path d="M22 29Q32 34 42 29M22 25Q32 30 42 25M17 46Q18 38 24 36M16 50V52M46 38Q50 43 49 50M43 40Q46 45 45 52" fill="none"/>')
export const GILET = signe(62, '<path d="M20 5L25 9Q32 15 39 9L44 5L57 13L53 29Q51 30 51 34L53 59H11L13 34Q13 30 11 29L7 13Z"/><path d="M32 13V59M12 38H52M12 48H52M16 27H48M22 16V59M42 16V59" fill="none"/><path d="M28 24H36M28 33H36M28 43H36M28 53H36" stroke-width="4"/>')
export const PIECE = signe(62, `<circle cx="32" cy="32" r="29"/><circle cx="32" cy="32" r="24" fill="none"/><path d="M24 24H40V40H24Z" fill="${ENCRE}"/><path d="M28 13H36M32 11V19M28 17L36 19M28 46H36M28 51H36M32 45V54M12 28V36M16 28V36M12 32H18M46 28L52 36M52 28L46 36" fill="none"/>`)
export const PLANCHES = signe(62, '<path d="M4 12L58 6L59 17L5 23Z"/><path d="M5 28L60 25L60 36L5 39Z"/><path d="M4 45L58 47L57 58L4 55Z"/><path d="M17 8L21 58M45 6L42 60" fill="none" stroke-width="4"/>')
export const TOURELLE = signe(62, '<path d="M37 30H45L62 61H53L41 40L29 61H20Z"/><path d="M6 13H34V23H6Z"/><path d="M1 9H9V27H1Z"/><path d="M28 6H58V29H28Z"/><path d="M42 24H53V46H42Z"/><path d="M42 31H53M42 38H53M28 14H58" fill="none"/>')
export const MINE = signe(62, '<path d="M4 46L14 32H50L60 46V54H4Z"/><path d="M24 32L27 24H37L40 32Z"/><path d="M32 24V12M22 26L16 16M42 26L48 16" fill="none"/>')
export const BOIS = signe(52, '<path d="M14 6H54Q61 6 61 17Q61 28 54 28H14Z"/><path d="M8 34H48Q55 34 55 45Q55 56 48 56H8Z"/><path d="M14 6A8 11 0 1 0 14 28A8 11 0 1 0 14 6ZM8 34A7 11 0 1 0 8 56A7 11 0 1 0 8 34ZM28 13H46M30 21H50M22 42H42M24 49H44" />')
export const FERRAILLE = signe(52, `<path d="M17 6H47L62 32L47 58H17L2 32Z"/><circle cx="32" cy="32" r="13" fill="${ENCRE}"/>`)
export const POUDRE = signe(52, `<path d="M14 5H50Q60 32 50 59H14Q4 32 14 5Z"/><path d="M11 16H53M9 26H55M9 40H55M11 50H53" fill="none" stroke-width="4"/><circle cx="32" cy="33" r="5" fill="${ENCRE}"/>`)
/** Du fil, sans rien à remplir : le même tracé deux fois, l'encre dessous, le crème dessus. */
const fil = (trait: string, large: number) => `<path d="M5 58L20 12M20 58L5 12M44 58L59 12M59 58L44 12M4 24Q18 14 32 24T60 24M4 46Q18 36 32 46T60 46M25 12V28M39 18V34M25 34V50M39 40V56" fill="none" stroke="${trait}" stroke-width="${large}"/>`
/** Le chapeau de paille du compagnon ; une corde nouée du crabe. */
export const CHAPEAU = signe(62, '<path d="M32 10L61 43Q32 56 3 43Z"/><path d="M32 10L22 48M32 10L42 48M15 30Q32 37 49 30M9 37Q32 46 55 37" fill="none"/>')
export const CORDE = signe(40, '<path d="M4 26H24V38H4ZM40 26H60V38H40Z"/><path d="M32 18Q46 18 46 32Q46 46 32 46Q18 46 18 32Q18 18 32 18Z"/><path d="M24 24L40 40M24 32L34 42M32 22L42 32" fill="none"/>')
/** Une guirlande de pétards qui pend, la mèche allumée en bas. */
export const PETARDS = signe(62, `<path d="M31 4v50" fill="none" stroke="${ENCRE}" stroke-width="4"/>${[10, 20, 30, 40].map((y) => `<path d="M29 ${y}l-15 7M33 ${y}l15 7" fill="none" stroke="${ENCRE}" stroke-width="11" stroke-linecap="round"/><path d="M29 ${y}l-15 7M33 ${y}l15 7" fill="none" stroke="${CREME}" stroke-width="6" stroke-linecap="round"/>`).join('')}`)
export const BARBELES = signe(62, fil(ENCRE, 9) + fil(CREME, 4.5))
export const MUR = signe(62, '<path d="M5 9L16 5L27 8L38 4L49 7L59 5V60H5Z"/><path d="M16 5V60M27 8V60M38 4V60M49 7V60" fill="none"/><path d="M2 18H62V26H2ZM2 42H62V50H2Z"/>')

/** « Sceau du sonneur de gong », lu de haut en bas et de droite à gauche. */
export const SCEAU = '<span class="sceau" aria-hidden="true" lang="zh-Hant"><i>之</i><i>敲</i><i>印</i><i>鑼</i></span>'

/** La case d'une ligne de commande et sa coche, jamais deux fois la même. */
export function caseACocher(rang: number) {
  const r = hasard(rang * 91 + 5)
  const k = () => r() * 5
  return `<svg class="case" width="62" height="62" fill="none" stroke-linecap="round" aria-hidden="true"><path d="M${k() + 8} ${k() + 12}L${50 - k()} ${k() + 11}L${51 - k()} ${55 - k()}L${k() + 9} ${54 - k()}Z" stroke="currentColor" stroke-width="3.5"/><path class="v" d="M12 ${28 + k()}Q22 38 27 ${50 - k()}Q38 20 ${60 - k()} 4" stroke="var(--rouille)" stroke-width="8"/></svg>`
}
