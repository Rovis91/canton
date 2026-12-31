// La porte blindée du quai (#121) : fermée toute la partie, le boss l'enfonce pour entrer, et lui mort c'est par là qu'on sort.
import { expect, test } from 'vitest'
import type { Decor, Pave } from './decor.ts'
import { DIFFICULTES, sansDegat } from './difficulte.ts'
import { COMMANDES_NEUTRES as N, PAS, creerPartie, type Commandes, type Evenement, type Partie } from './partie.ts'
import { XIGUAN } from './xiguan.ts'
import { MESURES } from './zones.ts'

const SOL: Pave = { type: 'sol', centre: [100, -0.5, 8], taille: [40, 1, 30] }
/** Le bout du quai seul : sa porte, son cadre et la façade derrière. */
const QUAI: Decor = { paves: [SOL, { type: 'mur', centre: [115.5, 4, 8], taille: [1, 8, 30] }, ...XIGUAN.paves.filter((p) => p.type === 'mur' && p.centre[0] === 114.2)], depart: { x: 106, z: 8 }, blindee: XIGUAN.blindee! }
const EST = -Math.PI / 2
const B = { ...sansDegat(DIFFICULTES.B), vagues: [{ goules: 0, brutes: 0, cadence: 0.1, boss: true }], derniere: 1 }

function jouer(partie: Partie, secondes: number, commander: (n: number) => Partial<Commandes>, fini: () => boolean) {
  const vus: Evenement[] = []
  for (let n = 0; n < secondes / PAS && !fini(); n++) {
    partie.avancer({ ...N, ...commander(n) })
    vus.push(...partie.etat.evenements)
  }
  return { vus, fini: fini() }
}

test('elle arrête le joueur jusqu’à ce que le boss l’enfonce et entre par là ; lui mort, on sort par elle, et la partie finit à ce moment-là seulement', async () => {
  expect(QUAI.paves).toHaveLength(5)
  const partie = await creerPartie({ decor: QUAI, difficulte: B, sortie: true })
  const { etat } = partie
  const lui = () => etat.ennemis.find((e) => e.type === 'boss')
  jouer(partie, 3, () => ({ avant: 1, lacet: EST }), () => false)
  expect(etat.joueur.x).toBeLessThan(114)
  expect(etat.blindee).toBe('fermee')
  jouer(partie, 2, () => ({ avant: -1, lacet: EST }), () => etat.joueur.x < 100)

  jouer(partie, 2, () => ({ ecourter: true }), () => etat.moment === 'vague')
  expect([etat.blindee, lui()]).toEqual(['coups', undefined])
  const { vus } = jouer(partie, 20, () => ({}), () => !!lui())
  expect(vus.filter((e) => e.type === 'blindee').map((e) => e.etape)).toEqual(['enfoncee'])
  expect(Math.hypot(lui()!.x - QUAI.blindee!.boss.x, lui()!.z - QUAI.blindee!.boss.z)).toBeLessThan(1)

  const fin = jouer(partie, 240, (n) => {
    const e = lui()
    if (!e) return {}
    const [dx, dz] = [e.x - etat.joueur.x, e.z - etat.joueur.z]
    return { lacet: Math.atan2(-dx, -dz), tangage: Math.atan2(e.pieds + MESURES.boss.bassin + 0.2 - etat.joueur.pieds - etat.joueur.yeux, Math.hypot(dx, dz)), tir: n % 2 === 0, recharger: etat.arme.portees[0]!.balles === 0 }
  }, () => !!etat.sortie)
  expect(fin.fini).toBe(true)
  expect(fin.vus.map((e) => e.type)).toEqual(expect.arrayContaining(['victoire', 'sortie']))
  // Personne ne le presse : il reste tant qu'il veut.
  expect([etat.victoire, etat.finie, etat.moment]).toEqual([true, false, 'intermede'])
  jouer(partie, 5, () => ({}), () => etat.finie)
  expect(etat.finie).toBe(false)
  jouer(partie, 1, () => ({}), () => false)
  const { fini } = jouer(partie, 20, () => ({ avant: 1, lacet: Math.atan2(-(114 - etat.joueur.x), -(8 - etat.joueur.z)) }), () => etat.finie)
  expect(fini).toBe(true)
  partie.liberer()
})
