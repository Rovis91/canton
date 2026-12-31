// Les repères du village flottant (#121) et du temple (#123) : une enseigne posée sur ce qui compte en ce moment, le bateau à quai, le compagnon à relever, la sortie. Hors de l'image, elle
// se range au bord, du bon côté. `reperes` est pur ; `creerReperes` dessine.
import * as THREE from 'three'
import type { Etat } from '../partie/partie.ts'
import type { Lagune } from '../partie/lagune.ts'
import type { Sanctuaire } from '../partie/sanctuaire.ts'
import { zh } from '../interface/dessin.ts'

export interface Repere {
  sorte: 'bateau' | 'compagnon' | 'depart'
  texte: string
  point: [number, number, number]
}
/** Plus près que ça, on y est : l'enseigne gênerait. */
const ARRIVE = 5
const CARACTERES: Record<Repere['sorte'], string> = { bateau: '貨', compagnon: '人', depart: '走' }

export function reperes({ lagune, joueur, moment, sortie, victoire }: Pick<Etat, 'lagune' | 'joueur' | 'moment' | 'sortie' | 'victoire'>, lieu: Lagune): Repere[] {
  if (!lagune) return []
  const { bateau, compagnon: c } = lagune
  const liste: Repere[] = []
  const escale = lieu.escales.find((e) => e.nom === bateau.escale)
  if (victoire && sortie) liste.push({ sorte: 'depart', texte: 'Embarque', point: [(sortie.x[0] + sortie.x[1]) / 2, 2.2, (sortie.z[0] + sortie.z[1]) / 2] })
  else if (moment === 'intermede' && c.etape !== 'encercle' && escale && (bateau.etape === 'arrive' || bateau.etape === 'amarre')) liste.push({ sorte: 'bateau', texte: bateau.etape === 'arrive' ? 'Le bateau arrive' : 'Ravitaillement', point: [escale.bateau.x, 3, escale.bateau.z] })
  if (c.etape === 'aTerre') liste.push({ sorte: 'compagnon', texte: `À relever : ${Math.ceil(c.reste)} s`, point: [c.x, c.pieds + 1.3, c.z] })
  if (c.etape === 'encercle') liste.push({ sorte: 'compagnon', texte: 'À l’aide !', point: [c.x, c.pieds + 2.3, c.z] })
  return liste.filter(({ point: [x, , z] }) => Math.hypot(x - joueur.x, z - joueur.z) > ARRIVE)
}

/** Au temple : le bateau à quai, ceux qu'on emporte, le dernier départ. */
export function reperesDuTemple({ sanctuaire: s, joueur, moment, sortie, victoire }: Pick<Etat, 'sanctuaire' | 'joueur' | 'moment' | 'sortie' | 'victoire'>, { escale }: Sanctuaire): Repere[] {
  if (!s) return []
  const quai: Repere['point'] = [(escale.carre.x[0] + escale.carre.x[1]) / 2, 2.2, (escale.carre.z[0] + escale.carre.z[1]) / 2]
  const liste: Repere[] = s.survivants.filter((v) => v.etape === 'traine').map((v) => ({ sorte: 'compagnon', texte: 'À l’aide !', point: [v.x, v.pieds + 1.6, v.z] }))
  if (victoire && sortie) liste.push({ sorte: 'depart', texte: 'Embarque', point: quai })
  else if (moment === 'intermede' && (s.bateau.etape === 'arrive' || s.bateau.etape === 'amarre')) liste.push({ sorte: 'bateau', texte: s.bateau.etape === 'arrive' ? 'Le bateau arrive' : 'Ravitaillement', point: quai })
  return liste.filter(({ sorte, point: [x, , z] }) => sorte === 'compagnon' || Math.hypot(x - joueur.x, z - joueur.z) > ARRIVE)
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
