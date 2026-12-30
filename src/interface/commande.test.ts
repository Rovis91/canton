import { expect, test } from 'vitest'
import { ARTICLES, RECETTES } from '../partie/achats.ts'
import { DECORS } from '../partie/decors.ts'
import { COMMANDES_NEUTRES, creerPartie } from '../partie/partie.ts'
import { RIEN, geste, refus } from './commande.ts'
import { EFFETS, NOMS, PRODUITS, SECTIONS, chiffresChinois, nombre, recette } from './textes.ts'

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
  faire('cocher', rang('munitions'))
  faire('cocher', rang('munitions'))
  expect(inscrits()).toEqual([['munitions', 2], ['soins', 1]])
  for (let n = 0; n < 2; n++) faire('moins', rang('munitions'))
  faire('payer', 0)
  expect(partie.etat.panier.enRoute).toEqual(['soins'])
  partie.liberer()
})

test('les flèches s’arrêtent au premier et au dernier article ; les refus se disent en toutes lettres', async () => {
  const partie = await creerPartie({ decor, difficulte: difficultes.B })
  partie.avancer(COMMANDES_NEUTRES)
  const liste = partie.etat.liste!
  expect(geste('haut', 0, liste)).toEqual({ choisie: 0, demandes: [] })
  const dernier = liste.articles.length - 1
  expect(geste('bas', dernier, liste).choisie).toBe(dernier)
  expect(geste('plus', 3, liste).demandes).toEqual([{ ...RIEN, acheter: 3 }])
  expect(refus('cuirEpais', 'tropCher', { ...liste, reste: 100 })).toBe(`Cuir épais : il manque ${nombre(difficultes.B.prix.cuirEpais - 100)}`)
  expect((['plein', 'inscrit', 'commande'] as const).map((raison) => refus('grenades', raison, liste))).toEqual(Array(3).fill('Grenades : 4 au plus sur toi, commande comprise'))
  expect(refus('kitTourelle', 'tropTot', liste)).toBe('Kit de tourelle : à partir de la vague 10')
  expect(refus('cocktails', 'plein', liste)).toBe('Cocktails molotov : 4 au plus sur toi, commande comprise')
  partie.liberer()
})

test('à l’atelier, un clic ou Espace fabrique la ligne choisie ; rien ne s’y coche ni ne s’y enlève, et la recette se lit', () => {
  const liste = { point: 'atelier' as const, total: 0, reste: 50, articles: ARTICLES.atelier.map((nom) => ({ nom, prix: 0, etat: 'manque' as const, inscrits: 0, somme: 0 })) }
  for (const quoi of ['cocher', 'payer'] as const) expect(geste(quoi, 2, liste)).toEqual({ choisie: 2, demandes: [{ ...RIEN, acheter: 2 }] })
  for (const quoi of ['plus', 'moins'] as const) expect(geste(quoi, 2, liste).demandes).toEqual([])
  expect(geste('bas', 2, liste).choisie).toBe(3)
  expect(refus('kitMur', 'manque', liste)).toBe('Kit de mur : il te manque des matériaux')
  expect(refus('grenades', 'manque', liste)).toBe('Grenades : il te manque des matériaux')
  // Au panier, un ticket devenu trop cher ne part pas.
  expect([-1, 0].map((reste) => geste('payer', 2, { ...liste, point: 'panier', total: 60, reste }).demandes.length)).toEqual([0, 1])
  for (const nom of ARTICLES.atelier) expect(recette(nom)).toBe(Object.entries(RECETTES[nom]).map(([sorte, n]) => `${n} ${sorte}`).join(', '))
})

test('la commande se lit en quatre sections, chaque article dans la sienne', () => {
  const sections: string[][] = []
  for (const nom of ARTICLES.panier) {
    if (SECTIONS[nom]) sections.push([SECTIONS[nom].nom])
    sections.at(-1)!.push(nom)
  }
  expect(sections).toEqual([['Armes', 'chasse', 'assaut', 'sulfateuse', 'munitions', 'grenades', 'cocktails'], ['Soins', 'soins', 'armure'], ['Atouts', 'mainsSures', 'cuirEpais', 'bricoleur'], ['À construire', 'kit', 'kitMur', 'kitTourelle', 'kitMine', 'kitBarbele']])
})

test('chaque article du panier a son nom, son effet et son nom chinois', () => {
  for (const nom of ARTICLES.panier) expect([NOMS[nom], EFFETS[nom], PRODUITS[nom]].every(Boolean)).toBe(true)
})

test('les nombres : milliers séparés, chiffres chinois', () => {
  expect([0, 120, 1240, 1234567].map(nombre)).toEqual(['0', '120', '1 240', '1 234 567'])
  expect([1, 3, 10, 11, 20, 47, 100].map(chiffresChinois)).toEqual(['一', '三', '十', '十一', '二十', '四十七', '100'])
})
