// D'où vient le mal (porteur, 2026-12-27), et où aller voir ce qui cogne (#122) : autour du viseur, un arc du côté de l'ennemi qui arme son coup ou balance son filet ou son grappin, un autre du côté du coup reçu.
import { arcDeBrosse } from '../interface/dessin.ts'
import { contreLui } from '../partie/ennemis.ts'
import type { Etat } from '../partie/partie.ts'
import { enPas } from '../partie/pas.ts'

type Lieu = { x: number; z: number }
/** Un arc : son angle depuis le haut de l'écran, dans le sens des aiguilles (radians), et ce qu'il en reste, de 1 à 0. */
export interface Marque {
  sorte: 'signal' | 'coup' | 'bruit'
  angle: number
  reste: number
}
/** Le temps qu'un coup reçu reste marqué. */
const DUREE = enPas(1.2)
/** Leur tracé, en haut du cercle : le signal, un trait de pinceau ; le coup reçu, plus large et plus épais, passe autour, une ombre gravée au dehors. */
export const TRACES = {
  signal: arcDeBrosse({ rayon: 83, demi: 0.5, epais: 7, poils: 4, tailles: 0, graine: 7 }),
  coup: arcDeBrosse({ rayon: 97, demi: 0.72, epais: 15, poils: 7, tailles: 3, graine: 11 }),
  /** Une pointe de flèche, dehors : la percée qu'on enfonce. */
  bruit: 'M0 -119L15 -93L0 -100L-15 -93Z',
}

/** De quel côté de l'écran est ce point, pour qui regarde vers `lacet` : 0 devant, un quart de tour à droite, un demi-tour derrière. */
export function cote(lacet: number, joueur: Lieu, point: Lieu) {
  const [dx, dz] = [point.x - joueur.x, point.z - joueur.z]
  return Math.atan2(dx * Math.cos(lacet) - dz * Math.sin(lacet), -dx * Math.sin(lacet) - dz * Math.cos(lacet))
}

export function creerMarques(racine: HTMLElement) {
  let recus: (Lieu & { pas: number })[] = []
  return {
    /** Un pas de la partie vient d'être joué : ses coups, ses explosions et ses feux qui blessent. `avant` : les ennemis d'avant ce pas, l'auteur d'un coup a pu y mourir. */
    pas({ evenements, pas }: Pick<Etat, 'evenements' | 'pas'>, avant: Etat['ennemis']) {
      // Une nouvelle partie repart du pas 0 : les coups de l'ancienne s'en vont.
      recus = recus.filter((r) => r.pas < pas && pas - r.pas < DUREE)
      for (const e of evenements) {
        const de = e.type === 'coup' ? avant.find(({ id }) => id === e.ennemi) : (e.type === 'explosion' || e.type === 'brulure') && e.degats > 0 ? { x: e.point[0], z: e.point[2] } : undefined
        if (de) recus.push({ x: de.x, z: de.z, pas })
      }
    },
    /** Les arcs de cette image : ils tournent avec le regard. */
    lister: ({ ennemis, joueur, pas, finie, ouvertures, rang = 0 }: Pick<Etat, 'ennemis' | 'joueur' | 'pas' | 'finie'> & Partial<Pick<Etat, 'ouvertures' | 'rang'>>, lacet: number): Marque[] => [
      // Elle bat, pour qu'on la voie, jusqu'à ce que la percée tombe.
      ...(ouvertures?.fermetures ?? []).filter((f) => f.nom === ouvertures!.cogne && !finie).map(({ volume: { centre } }) => ({ sorte: 'bruit' as const, angle: cote(lacet, joueur, { x: centre[0], z: centre[2] }), reste: 0.75 + 0.25 * Math.sin(pas / 6) })),
      // Mort, il ne voit plus que d'où est venu le dernier coup.
      // Enfermés, ils frappent la percée, pas lui.
      ...ennemis.filter((e) => !ouvertures?.cogne && (contreLui(e, rang) || ((e.geste === 'balance' || e.geste === 'grappin') && (e.proie ?? rang) === rang)) && !finie).map((e) => ({ sorte: 'signal' as const, angle: cote(lacet, joueur, e), reste: 1 })),
      ...recus.filter((r) => r.pas <= pas).map((r) => ({ sorte: 'coup' as const, angle: cote(lacet, joueur, r), reste: 1 - (pas - r.pas) / DUREE })),
    ],
    dessiner(marques: Marque[]) {
      while (racine.childElementCount < marques.length) racine.insertAdjacentHTML('beforeend', '<svg viewBox="-120 -120 240 240"><path/></svg>')
      for (const [i, arc] of ([...racine.children] as SVGElement[]).entries()) {
        const marque = marques[i]
        arc.style.display = marque ? '' : 'none'
        if (!marque) continue
        if (arc.getAttribute('class') !== marque.sorte) {
          arc.setAttribute('class', marque.sorte)
          arc.firstElementChild!.setAttribute('d', TRACES[marque.sorte])
        }
        arc.style.transform = `rotate(${marque.angle}rad)`
        arc.style.opacity = String(marque.reste)
      }
    },
  }
}
