// La commande des mesures de la carte, lancée pour de vrai : ses trois seuils tiennent sur le quartier (cahier § 6, autour du panier).
import { spawnSync } from 'node:child_process'
import { expect, test } from 'vitest'

test('npm run carte : le panier est joignable de partout, par deux chemins, et le plus loin est à moins de quinze secondes au sprint', { tags: ['long'] }, () => {
  const { status, stdout, stderr } = spawnSync(process.execPath, ['outils/carte.ts'], { encoding: 'utf8' })
  expect(stderr).toBe('')
  expect(stdout).toContain('Tous les seuils sont tenus.')
  expect(stdout).not.toContain('CASSÉ')
  // Les deux états de la carte sont mesurés, et la contre-épreuve coupe bien les zones closes de murs, rues murées par l'armée comprises.
  expect(stdout.match(/0 sans chemin jusqu'au panier/g)).toHaveLength(2)
  expect(stdout).toContain('15 zones sur 16 sont coupées du panier')
  expect(stdout).toMatch(/35 liaisons du plan .* fermées une à une : 0 zone coupée du panier/)
  expect(status).toBe(0)
})
