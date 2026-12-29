import { expect, test } from 'vitest'
import { ARTICLES, RECETTES } from '../partie/achats.ts'
import { dire, objets, reserves } from './atelier.ts'
import type { Ligne } from './commande.ts'

test('chaque objet montre ce qu’on a en face de ce qu’il demande ; seul ce qui se fabrique est prêt', () => {
  const poches = { bois: 1, ferraille: 7, poudre: 0 }
  const lignes: Ligne[] = ARTICLES.atelier.map((nom) => ({ nom, prix: 0, etat: nom === 'kitBarbele' ? 'disponible' : nom === 'kitTourelle' ? 'tropTot' : 'manque', inscrits: 0, somme: 0 }))
  const html = objets(lignes, poches, 2).split('<li ').slice(1)
  expect(html).toHaveLength(ARTICLES.atelier.length)
  for (const [rang, nom] of ARTICLES.atelier.entries()) {
    const li = html[rang]!
    expect(li.startsWith(`class="${nom === 'kitBarbele' ? 'pret' : ''}${rang === 2 ? ' ici' : ''}" data-rang="${rang}"`), nom).toBe(true)
    for (const [sorte, faut] of Object.entries(RECETTES[nom])) expect(li, nom).toContain(`<b>${poches[sorte as keyof typeof poches]}<small>/${faut}</small></b>`)
    expect(li.split('class="manque"').length - 1, nom).toBe(Object.entries(RECETTES[nom]).filter(([sorte, faut]) => poches[sorte as keyof typeof poches] < faut).length)
  }
  expect(html[ARTICLES.atelier.indexOf('kitTourelle')]).toContain('dès la vague')
  expect(reserves(poches)).toMatch(/1<\/b><span>Bois.*7<\/b><span>Ferraille.*0<\/b><span>Poudre/s)
  expect(dire(lignes[ARTICLES.atelier.indexOf('kitBarbele')]!)).toBe(`Barbelés, demande ${RECETTES.kitBarbele.bois} bois, ${RECETTES.kitBarbele.ferraille} ferraille`)
})
