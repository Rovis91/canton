// Vérification du sceptique (livraison E2) : un joueur qui bouge à l'étage, au-dessus d'un sol praticable, doit être rejoint.
import { expect, test } from 'vitest'
import { ARENE } from './arene.ts'
import { DIFFICULTES } from './difficulte.ts'
import { COMMANDES_NEUTRES, creerPartie } from './partie.ts'

const CAS: [string, [number, number][], [number, number]][] = [
  ['sur le pont', [[31, 18], [41, 18], [42, 14], [36, 14], [29, 14]], [27, 31]],
  ['sur la galerie sud de la mezzanine', [[18, 18], [18, 14], [6, 13.5], [6, 10], [18, 10], [18, 14], [12, 14]], [10, 14]],
]

test.for(CAS)('%s, un joueur qui fait des pas de côté pendant la vague 1 reçoit un coup en moins d’une minute, comme un joueur immobile', async ([, trajet, [ouest, est]]) => {
  const partie = await creerPartie({ decor: ARENE, difficulte: DIFFICULTES.B, graine: 1 })
  const { etat } = partie
  // Par commandes, depuis le départ normal : il marche jusqu'à l'étage, lance la vague, puis va et vient, vue au nord.
  for (const [x, z] of trajet)
    for (let n = 0; Math.hypot(x - etat.joueur.x, z - etat.joueur.z) >= 0.3; n++) {
      if (n > 900) throw new Error(`bloqué vers ${x}, ${z}`)
      partie.avancer({ ...COMMANDES_NEUTRES, lacet: Math.atan2(-(x - etat.joueur.x), -(z - etat.joueur.z)), avant: 1, sprint: Math.hypot(x - etat.joueur.x, z - etat.joueur.z) > 3 })
    }
  while (etat.moment === 'intermede') partie.avancer({ ...COMMANDES_NEUTRES, ecourter: true })
  let sens = 1
  for (let n = 0; n < 60 * 60 && !etat.finie; n++) {
    if (etat.joueur.x > est) sens = -1
    if (etat.joueur.x < ouest) sens = 1
    partie.avancer({ ...COMMANDES_NEUTRES, droite: sens })
  }
  expect(etat.compteurs.coupsRecus).toBeGreaterThan(0)
  partie.liberer()
})
