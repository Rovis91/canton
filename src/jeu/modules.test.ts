// Un module en échec ne doit pas casser le jeu : il est nommé et laissé de côté, les autres sont branchés.
import { expect, test, vi } from 'vitest'
import { chargerModules, type Module, type Socle } from './modules.ts'

test('un module qui échoue est laissé de côté, les autres sont branchés', async () => {
  const muet = vi.spyOn(console, 'error').mockImplementation(() => {})
  const bon: Module = { remplace: ['arme'] }
  const { modules, echecs } = await chargerModules({} as Socle, {
    bon: async () => ({ brancher: async () => bon }),
    absent: async () => { throw new Error('fichier absent') },
    casse: async () => ({ brancher: async () => { throw new Error('modèle illisible') } }),
  })
  expect(modules).toEqual([bon])
  expect(echecs.toSorted()).toEqual(['absent', 'casse'])
  expect(muet).toHaveBeenCalledTimes(2)
  muet.mockRestore()
})
