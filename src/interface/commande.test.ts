import { expect, test } from 'vitest'
import { ARTICLES } from '../partie/achats.ts'
import { DECORS } from '../partie/decors.ts'
import { COMMANDES_NEUTRES, creerPartie } from '../partie/partie.ts'
import { RIEN, defiler, geste, refus } from './commande.ts'
import { EFFETS, NOMS, PRODUITS, chiffresChinois, nombre } from './textes.ts'

const { decor, difficultes } = DECORS.xiguan
const rang = (nom: (typeof ARTICLES.panier)[number]) => ARTICLES.panier.indexOf(nom)

test('les gestes de la commande, joués dans une vraie partie : cocher, décocher, quantités, payer', async () => {
  const partie = await creerPartie({ decor, difficulte: { ...difficultes.B, argentDeDepart: 1240 } })
  partie.avancer(COMMANDES_NEUTRES)
  const faire = (quoi: Parameters<typeof geste>[0], choisie: number) => {
    for (const demande of geste(quoi, choisie, partie.etat.liste!).demandes) partie.avancer({ ...COMMANDES_NEUTRES, ...demande })
  }
  const inscrits = () => partie.etat.liste!.articles.filter((a) => a.inscrits).map((a) => [a.nom, a.inscrits])
  expect(geste('payer', 0, partie.etat.liste!).demandes).toEqual([])
  for (let n = 0; n < 3; n++) faire('cocher', rang('soins'))
  for (let n = 0; n < 2; n++) faire('cocher', rang('kit'))
  faire('plus', rang('kit'))
  faire('moins', rang('kit'))
  expect(inscrits()).toEqual([['soins', 1], ['kit', 2]])
  for (let n = 0; n < 2; n++) faire('moins', rang('kit'))
  expect(inscrits()).toEqual([['soins', 1]])
  faire('payer', 0)
  expect(partie.etat.panier.paye).toEqual(['soins'])
  partie.liberer()
})

test('les flèches s’arrêtent au premier et au dernier article, et la ligne choisie reste dans la fenêtre', async () => {
  const partie = await creerPartie({ decor, difficulte: difficultes.B })
  partie.avancer(COMMANDES_NEUTRES)
  const liste = partie.etat.liste!
  expect(geste('haut', 0, liste)).toEqual({ choisie: 0, demandes: [] })
  const dernier = liste.articles.length - 1
  expect(geste('bas', dernier, liste).choisie).toBe(dernier)
  expect(geste('plus', 3, liste).demandes).toEqual([{ ...RIEN, acheter: 3 }])
  expect([defiler(0, 7, 8, 9), defiler(0, 8, 8, 9), defiler(1, 0, 8, 9), defiler(1, 4, 8, 9), defiler(0, 2, 8, 3)]).toEqual([0, 1, 0, 1, 0])
  expect(refus('cuirEpais', 'tropCher', { ...liste, reste: 100 })).toBe(`Cuir épais : il manque ${nombre(difficultes.B.prix.cuirEpais - 100)}`)
  expect((['plein', 'inscrit', 'commande'] as const).map((raison) => refus('grenades', raison, liste))).toEqual(Array(3).fill('Grenades : 4 au plus sur toi'))
  expect((['plein', 'inscrit', 'commande'] as const).map((raison) => refus('kitTourelle', raison, liste))).toEqual(Array(3).fill('Kit de tourelle : 2 au plus en tout'))
  partie.liberer()
})

test('chaque article du panier a son nom, son effet et son nom chinois', () => {
  for (const nom of ARTICLES.panier) expect([NOMS[nom], EFFETS[nom], PRODUITS[nom]].every(Boolean)).toBe(true)
})

test('les nombres : milliers séparés, chiffres chinois', () => {
  expect([0, 120, 1240, 1234567].map(nombre)).toEqual(['0', '120', '1 240', '1 234 567'])
  expect([1, 3, 10, 11, 20, 47, 100].map(chiffresChinois)).toEqual(['一', '三', '十', '十一', '二十', '四十七', '100'])
})
