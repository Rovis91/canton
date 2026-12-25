// Écrit par le sceptique à la revue du ticket #22 : depuis le départ normal, par les seules commandes du joueur, une goule apparaît-elle à une
// entrée que le joueur a sous les yeux, à l'écran, parce qu'un étal de 1 m coupe le rayon tiré vers un point à 0,4 m du sol ?
import { expect, test } from 'vitest'
import { ARENE } from './arene.ts'
import { DIFFICULTES } from './difficulte.ts'
import { TYPES } from './ennemis.ts'
import { COMMANDES_NEUTRES, HAUTEUR_YEUX, creerPartie, type Commandes, type Partie } from './partie.ts'
import { creerPhysique, type Triplet } from './physique.ts'

const avancer = (partie: Partie, pas: number, commandes: Partial<Commandes> = {}) => {
  for (let n = 0; n < pas; n++) partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
}
const OUEST = ARENE.entrees![1]!
const dansLeCarre = (e: { x: number; z: number }, entree: { x: number; z: number }) => Math.max(Math.abs(e.x - entree.x), Math.abs(e.z - entree.z)) <= 2

/**
 * Le joueur part du départ normal, marche (touches avant/droite, lacet 0 = nord) jusqu'à `arret`, se tourne vers `entree`, tient
 * la touche qui écourte l'intermède, puis ne bouge plus. Rend, pour chaque ennemi de la vague 1 de B apparu dans le carré de
 * l'entrée regardée : sa place, son écart à l'axe de la vue, et la part de sa silhouette que rien ne cache (rayons des yeux vers
 * 9 points de la sphère, sur le décor seul).
 */
async function regarder(arret: (j: { x: number; z: number }) => boolean, marche: Partial<Commandes>, entree: { x: number; z: number; pieds: number }) {
  const partie = await creerPartie({ decor: ARENE, difficulte: DIFFICULTES.B })
  const physique = await creerPhysique(ARENE.paves, ARENE.depart)
  let n = 0
  while (!arret(partie.etat.joueur) && n++ < 1200) avancer(partie, 1, marche)
  avancer(partie, 30) // il s'arrête
  const j = { ...partie.etat.joueur }
  const lacet = Math.atan2(j.x - entree.x, j.z - entree.z)
  const yeux: Triplet = [j.x, j.pieds + HAUTEUR_YEUX, j.z]
  const libre = (p: Triplet) => {
    const v: Triplet = [p[0] - yeux[0], p[1] - yeux[1], p[2] - yeux[2]]
    const l = Math.hypot(...v)
    return physique.lancerRayon(yeux, [v[0] / l, v[1] / l, v[2] / l], l) === null
  }
  const vus = new Set<number>()
  const apparus: { id: number; type: string; x: number; z: number; ecartDegres: number; pointsVisibles: number; sommetVisible: boolean; centreVisible: boolean }[] = []
  for (let pas = 0; pas < 30 + 60 * 40; pas++) {
    avancer(partie, 1, { ecourter: pas < 40, lacet })
    for (const e of partie.etat.ennemis) {
      if (vus.has(e.id)) continue
      vus.add(e.id)
      if (!dansLeCarre(e, entree)) continue
      const r = TYPES[e.type].rayon
      const c: Triplet = [e.x, e.pieds + r, e.z]
      // Neuf points de la silhouette vue du joueur : centre, sommet, bas, gauche, droite (perpendiculaire à la ligne de vue), et les diagonales.
      const d = Math.hypot(c[0] - j.x, c[2] - j.z)
      const cote: [number, number] = [-(c[2] - j.z) / d, (c[0] - j.x) / d]
      const points: Triplet[] = []
      for (const h of [-0.95, 0, 0.95]) for (const s of [-0.95, 0, 0.95]) if (Math.hypot(h, s) <= 1.35) points.push([c[0] + cote[0] * r * s * (h === 0 ? 1 : 0.6), c[1] + r * h, c[2] + cote[1] * r * s * (h === 0 ? 1 : 0.6)])
      const axe = [-Math.sin(lacet), -Math.cos(lacet)]
      const ecart = Math.acos((axe[0]! * (c[0] - j.x) + axe[1]! * (c[2] - j.z)) / d)
      apparus.push({
        id: e.id,
        type: e.type,
        x: +e.x.toFixed(2),
        z: +e.z.toFixed(2),
        ecartDegres: +((ecart * 180) / Math.PI).toFixed(1),
        pointsVisibles: points.filter(libre).length,
        sommetVisible: libre([c[0], c[1] + r * 0.95, c[2]]),
        centreVisible: libre(c),
      })
    }
  }
  const fin = { joueur: { x: +j.x.toFixed(2), z: +j.z.toFixed(2), pieds: j.pieds }, bouge: Math.hypot(partie.etat.joueur.x - j.x, partie.etat.joueur.z - j.z), vague: partie.etat.vague, apparusEnTout: vus.size, aLEntreeRegardee: apparus }
  partie.liberer()
  physique.liberer()
  return fin
}

test('témoin : du départ normal, sans bouger, tourné vers l’entrée ouest, aucune goule de la vague 1 de B n’y apparaît', async () => {
  const r = await regarder(() => true, {}, OUEST)
  expect(r.apparusEnTout).toBeGreaterThan(0)
  expect(r.aLEntreeRegardee).toEqual([])
})

test('8 m au nord du départ (touche avant), tourné vers l’entrée ouest : aucune goule visible n’apparaît à l’entrée regardée', async () => {
  const r = await regarder((j) => j.z <= 20, { avant: 1 }, OUEST)
  expect(r.aLEntreeRegardee.filter((e) => e.pointsVisibles > 0)).toEqual([])
})

test('6 m à l’ouest du départ, puis 2 m au nord : même question', async () => {
  const r = await regarder((j) => j.x <= 16 && j.z <= 23, { avant: 1, droite: -1 }, OUEST)
  expect(r.aLEntreeRegardee.filter((e) => e.pointsVisibles > 0)).toEqual([])
})
