// Les repères : une enseigne posée sur ce qui compte en ce moment. Les derniers de l'assaut partout ; au village flottant (#121) et au temple (#123), le bateau à quai, le compagnon à relever, la sortie. Hors de l'image, elle
// se range au bord, du bon côté. `reperes` est pur ; `creerReperes` dessine.
import * as THREE from 'three'
import type { Etat } from '../partie/partie.ts'
import type { Lagune } from '../partie/lagune.ts'
import { MUR, type Sanctuaire } from '../partie/sanctuaire.ts'
import { zh } from '../interface/dessin.ts'

export interface Repere {
  sorte: 'bateau' | 'compagnon' | 'depart' | 'ennemi' | 'equipier'
  texte: string
  point: [number, number, number]
}
/** Plus près que ça, on y est : l'enseigne gênerait. */
const ARRIVE = 5
/** À partir de combien d'ennemis restants chacun a son enseigne. */
const DERNIERS = 3
/** Les derniers de l'assaut, dans tous les niveaux : on ne les cherche pas. */
export const derniers = ({ moment, restants, joueur }: Pick<Etat, 'moment' | 'restants' | 'joueur'>, ennemis: readonly { x: number; z: number; pieds: number }[]): Repere[] =>
  !(moment === 'vague' && restants <= DERNIERS) ? [] : ennemis.filter((e) => Math.hypot(e.x - joueur.x, e.z - joueur.z) > ARRIVE).map((e) => ({ sorte: 'ennemi', texte: restants === 1 ? 'Le dernier' : 'Encore un', point: [e.x, e.pieds + 2.1, e.z] }))
const CARACTERES: Record<Repere['sorte'], string> = { bateau: '貨', compagnon: '人', depart: '走', ennemi: '中', equipier: '人' }

export function reperes({ lagune, joueur, moment, sortie, victoire, restants, ennemis }: Pick<Etat, 'lagune' | 'joueur' | 'moment' | 'sortie' | 'victoire' | 'restants' | 'ennemis'>, lieu: Lagune): Repere[] {
  if (!lagune) return []
  const { bateau, compagnon: c } = lagune
  const liste: Repere[] = []
  const escale = lieu.escales.find((e) => e.nom === bateau.escale)
  if (victoire && sortie) liste.push({ sorte: 'depart', texte: 'Embarque', point: [(sortie.x[0] + sortie.x[1]) / 2, 2.2, (sortie.z[0] + sortie.z[1]) / 2] })
  else if (moment === 'intermede' && c.etape !== 'encercle' && escale && (bateau.etape === 'arrive' || bateau.etape === 'amarre')) liste.push({ sorte: 'bateau', texte: bateau.etape === 'arrive' ? 'Le bateau arrive' : 'Ravitaillement', point: [escale.bateau.x, 3, escale.bateau.z] })
  if (c.etape === 'aTerre') liste.push({ sorte: 'compagnon', texte: `À relever : ${Math.ceil(c.reste)} s`, point: [c.x, c.pieds + 1.3, c.z] })
  if (c.etape === 'encercle') liste.push({ sorte: 'compagnon', texte: 'À l’aide !', point: [c.x, c.pieds + 2.3, c.z] })
  // Une nageuse n'a que la tête hors de l'eau.
  if (!lagune.crabe) liste.push(...derniers({ moment, restants, joueur }, [...ennemis, ...lagune.nageuses.map(({ x, z }) => ({ x, z, pieds: -1.7 }))]))
  return liste.filter(({ point: [x, , z] }) => Math.hypot(x - joueur.x, z - joueur.z) > ARRIVE)
}

/** Au temple : ceux qu'on emporte, le mur qui va céder, les derniers de l'assaut, le dernier départ. */
export function reperesDuTemple({ sanctuaire: s, joueur, moment, sortie, victoire, restants, ennemis }: Pick<Etat, 'sanctuaire' | 'joueur' | 'moment' | 'sortie' | 'victoire' | 'restants' | 'ennemis'>, { escale }: Sanctuaire): Repere[] {
  if (!s) return []
  const quai: Repere['point'] = [(escale.carre.x[0] + escale.carre.x[1]) / 2, 2.2, (escale.carre.z[0] + escale.carre.z[1]) / 2]
  const liste: Repere[] = s.survivants.filter((v) => v.etape === 'traine').map((v) => ({ sorte: 'compagnon', texte: 'À l’aide !', point: [v.x, v.pieds + 1.6, v.z] }))
  if (victoire && sortie) liste.push({ sorte: 'depart', texte: 'Embarque', point: quai })
  // Où le mur cède.
  if (moment === 'vague') for (const p of s.portes) if (p.ligne === s.ligne && s.murs[s.ligne]! < MUR.cede) liste.push({ sorte: 'ennemi', texte: 'Le mur cède', point: [p.volume.centre[0], p.volume.centre[1] + 1.8, p.volume.centre[2]] })
  if (!s.dragon) liste.push(...derniers({ moment, restants, joueur }, ennemis))
  return liste.filter(({ sorte, point: [x, , z] }) => sorte === 'compagnon' || Math.hypot(x - joueur.x, z - joueur.z) > ARRIVE)
}

/** À plusieurs (#124) : le nom de chacun au-dessus de sa tête, et celui qui est à terre, où qu'il soit. */
export function reperesDeLEquipe({ equipiers, rang, sortie, victoire, joueur }: Pick<Etat, 'equipiers' | 'rang' | 'sortie' | 'victoire' | 'joueur'>, regarde: number | null, dansUnNiveau: boolean): Repere[] {
  const liste = equipiers.filter((e) => e.rang !== rang && e.rang !== regarde && e.present && e.chute?.etape !== 'mort' && Math.hypot(e.joueur.x - joueur.x, e.joueur.z - joueur.z) > 0.6).map(({ nom, chute, joueur: { x, z, pieds } }): Repere =>
    chute ? { sorte: 'compagnon', texte: `${nom} à terre : ${Math.ceil(chute.reste / 60)} s`, point: [x, pieds + 1.3, z] } : { sorte: 'equipier', texte: nom, point: [x, pieds + 2.05, z] })
  // Au quartier, la porte du quai n'a pas d'enseigne quand on joue seul ; ensemble, on part ensemble : il faut savoir où.
  if (equipiers.length && !dansUnNiveau && victoire && sortie && Math.hypot((sortie.x[0] + sortie.x[1]) / 2 - joueur.x, (sortie.z[0] + sortie.z[1]) / 2 - joueur.z) > ARRIVE) liste.push({ sorte: 'depart', texte: 'La sortie', point: [(sortie.x[0] + sortie.x[1]) / 2, 2.2, (sortie.z[0] + sortie.z[1]) / 2] })
  return liste
}

export function creerReperes(racine: HTMLElement) {
  const v = new THREE.Vector3()
  return (liste: Repere[], camera: THREE.PerspectiveCamera, joueur: { x: number; z: number }) => {
    while (racine.childElementCount < liste.length) racine.insertAdjacentHTML('beforeend', '<p><i></i><span></span></p>')
    for (const [i, el] of ([...racine.children] as HTMLElement[]).entries()) {
      const repere = liste[i]
      el.hidden = !repere
      if (!repere) continue
      const { sorte, texte, point } = repere
      v.set(...point).project(camera)
      // Derrière soi, la projection s'inverse : l'enseigne reste au bord, du côté où tourner.
      const dos = v.z > 1
      const x = dos ? (v.x > 0 ? -0.86 : 0.86) : Math.max(-0.86, Math.min(0.86, v.x))
      const y = dos ? 0 : Math.max(-0.45, Math.min(0.72, v.y))
      el.style.transform = `translate(${((x + 1) / 2) * innerWidth}px, ${((1 - y) / 2) * innerHeight}px) translate(-50%, -100%)`
      const dit = `${texte} — ${Math.round(Math.hypot(point[0] - joueur.x, point[2] - joueur.z))} m`
      if (el.className !== sorte) {
        el.className = sorte
        el.firstElementChild!.innerHTML = zh(CARACTERES[sorte])
      }
      if (el.lastElementChild!.textContent !== dit) el.lastElementChild!.textContent = dit
    }
  }
}
