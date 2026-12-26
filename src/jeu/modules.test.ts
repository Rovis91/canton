// Un module en échec ne doit pas casser le jeu : il est nommé et laissé de côté, les autres sont branchés.
import { expect, test, vi } from 'vitest'
import { chargerModules, creerAppel, type Module, type Socle } from './modules.ts'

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

test('un module qui ne répond jamais est laissé de côté', async () => {
  const muet = vi.spyOn(console, 'error').mockImplementation(() => {})
  const { modules, echecs } = await chargerModules({} as Socle, { sourd: async () => ({ brancher: () => new Promise<never>(() => {}) }) }, 20)
  expect([modules, echecs]).toEqual([[], ['sourd']])
  muet.mockRestore()
})

test('un module qui jette en jeu est débranché et rend ses parts, les autres sont encore appelés', () => {
  const muet = vi.spyOn(console, 'error').mockImplementation(() => {})
  const vus: number[] = []
  const rendues: string[][] = []
  const modules: Module[] = [{ remplace: ['arme', 'blocs'], pause: () => { throw new Error('piège') } }, { pause: () => vus.push(1) }]
  const chaque = creerAppel(modules, (parts) => rendues.push(parts))
  chaque((module) => module.pause?.(true))
  chaque((module) => module.pause?.(false))
  expect(vus).toEqual([1, 1])
  expect(rendues).toEqual([['arme', 'blocs']])
  expect(modules).toHaveLength(1)
  expect(muet).toHaveBeenCalledTimes(1)
  muet.mockRestore()
})
