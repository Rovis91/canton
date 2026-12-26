import { expect, test } from 'vitest'
import histoire from '../../docs/HISTOIRE.md?raw'
import { COMMANDES_NEUTRES, creerPartie } from '../partie/partie.ts'
import { XIGUAN } from '../partie/xiguan.ts'
import { OUVERTURE, REMARQUES, creerRemarques, descente } from './histoire.ts'

test('l’ouverture est mot pour mot celle de docs/HISTOIRE.md', () => {
  const page = histoire.replaceAll("'", '’')
  for (const ligne of OUVERTURE) expect(page).toContain(ligne)
})

test('l’histoire ne donne ni date ni nom de lieu réel', () => {
  for (const texte of [...OUVERTURE, ...REMARQUES.map((r) => r.texte)]) expect(texte).not.toMatch(/\d|Xiguan|Canton|Guangzhou|Shamian|Chine|japon/i)
})

test('la descente part au-dessus du canal et finit exactement au départ du joueur, sans jamais remonter', () => {
  const depart = { x: XIGUAN.depart.x, pieds: 0, z: XIGUAN.depart.z }
  expect(descente(0, depart).z).toBeLessThan(-20)
  expect(descente(1, depart)).toEqual(depart)
  const hauteurs = Array.from({ length: 101 }, (_, i) => descente(i / 100, depart).pieds)
  for (const [i, h] of hauteurs.entries()) if (i) expect(h).toBeLessThanOrEqual(hauteurs[i - 1]! + 1e-9)
})

test('au départ, la grue puis le panier sont dits, une seule fois par visite, et rien d’autre avant de bouger', async () => {
  const remarques = creerRemarques(XIGUAN)
  const jouer = async (secondes: number) => {
    const partie = await creerPartie({ decor: XIGUAN })
    const vues: string[] = []
    for (let pas = 0; pas < secondes * 60; pas++) {
      partie.avancer(COMMANDES_NEUTRES)
      const texte = remarques.avancer(partie.etat)
      if (texte && vues.at(-1) !== texte) vues.push(texte)
    }
    partie.liberer()
    return vues
  }
  expect(await jouer(30)).toEqual([REMARQUES[0]!.texte, REMARQUES[1]!.texte])
  expect(await jouer(30)).toEqual([])
})
