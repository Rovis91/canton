import { expect, test } from 'vitest'
import { allure, choisir, origine, type Allure, type Fait } from './jeu.ts'

const VITESSES = { marche: 0.8, course: 3 }
const IMAGE = 1 / 60
/** Joue `secondes` d'une goule qui fait toujours la même chose, et rend le nom de chaque geste et le dernier. */
function vivre(fait: Partial<Fait>, secondes: number, saitCasser = false, etat: Allure = { vitesse: 0, immobile: 0 }) {
  const gestes = Array.from({ length: Math.round(secondes / IMAGE) }, () => allure(etat, { dx: 0, dz: 0, signal: false, touche: false, casse: false, ...fait }, IMAGE, VITESSES, saitCasser))
  return { noms: gestes.map((g) => g.nom), dernier: gestes.at(-1)! }
}

test('elle court à la vitesse du jeu, tournée vers où elle va, les pieds au rythme du sol', () => {
  const { dernier } = vivre({ dx: 4 / 60 }, 1)
  expect(dernier.nom).toBe('course')
  expect(dernier.cadence).toBeCloseTo(4 / 3, 1)
  expect(dernier.cap).toBeCloseTo(Math.PI / 2)
})

test('lente, elle marche ; arrêtée, elle attend face au joueur et crie de temps en temps', () => {
  expect(vivre({ dz: 1 / 60 }, 1).dernier.nom).toBe('marche')
  const { noms, dernier } = vivre({}, 9)
  expect(dernier).toMatchObject({ nom: 'attente', cap: 'joueur' })
  expect(noms.filter((nom) => nom === 'alerte')).toHaveLength(2)
})

test('le signal passe avant tout ; seule la brute casse, et elle reste face à la barricade', () => {
  expect(vivre({ signal: true, touche: true, dx: 1 }, 0.1).dernier).toMatchObject({ nom: 'signal', presse: true, cap: 'joueur' })
  expect(vivre({ signal: true, casse: true }, 0.1).dernier).toMatchObject({ nom: 'signal', cap: null })
  expect(vivre({ signal: true, casse: true }, 0.1, true).dernier).toMatchObject({ nom: 'casse', cap: null })
})

test('trente brutes debout : chacune a son corps, même quand la réserve est trop petite et que les morts sont d’un autre type', () => {
  const corps = (): { ennemi: number | null } => ({ ennemi: null })
  const brutes = Array.from({ length: 12 }, corps)
  const [ancien, recent, goule] = [brutes[0]!, brutes[1]!, corps()]
  const morts = [goule, ancien, recent] // une goule morte d'abord : elle ne doit pas servir à une brute
  const pris = Array.from({ length: 30 }, (_, id) => Object.assign(choisir(brutes, morts, corps), { ennemi: id }))
  expect(new Set(pris).size).toBe(30)
  expect(pris.slice(10, 12)).toEqual([ancien, recent])
  expect(pris).not.toContain(goule)
  expect(morts).toEqual([goule])
})

test('touchée ou armant son coup en pleine course, ses jambes courent toujours ; arrêtée, le corps entier fait le geste', () => {
  for (const fait of [{ touche: true }, { signal: true }]) {
    const { dernier } = vivre({ dx: 4 / 60, ...fait }, 1)
    expect(dernier.nom).toBe(fait.touche ? 'touche' : 'signal')
    expect(dernier.jambes).toMatchObject({ nom: 'course' })
    expect(dernier.jambes!.cadence).toBeCloseTo(4 / 3, 1)
    expect(vivre(fait, 1).dernier.jambes).toBeNull()
  }
})

test('replacée quarante mètres plus loin, ses jambes ne s’affolent pas', () => {
  const etat = { vitesse: 4, immobile: 0 }
  vivre({ dx: 40 }, IMAGE, false, etat)
  expect(etat.vitesse).toBeLessThanOrEqual(4)
})

test('un bidon pousse le corps depuis le bidon, qui explose dans la partie juste après la mort ; une balle, depuis le joueur', () => {
  const mort = { type: 'mort', ennemi: 1, sorte: 'goule', point: [0, 0, 5], cause: 'explosion' } as const
  const bidon = (z: number) => ({ type: 'explosion', bidon: 'b', point: [0, 0, z], rayon: 4, degats: 0 }) as const
  const joueur = { x: 0, z: 0 }
  expect(origine(mort as never, [bidon(20), mort, bidon(7)] as never, joueur)).toEqual([0, 0, 7])
  const balle = { ...mort, cause: 'balle' }
  expect(origine(balle as never, [balle, bidon(7)] as never, joueur)).toEqual([0, 0, 0])
})
