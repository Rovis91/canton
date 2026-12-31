// Le passage d'un niveau à l'autre (#121) : ce qu'on porte suit, un navigateur abîmé ou fermé ne bloque pas, le fusil gagné revient.
import { expect, test } from 'vitest'
import { DECORS } from '../partie/decors.ts'
import { creerPartie, emporter } from '../partie/partie.ts'
import { DE_QUOI_COMMENCER, NIVEAUX, adresseDe, aLeFusil, equipementDArrivee, gagnerLeFusil, niveauDemande, rangerArrivee } from './niveaux.ts'

const tiroir = () => {
  const la = new Map<string, string>()
  return () => ({ getItem: (cle: string) => la.get(cle) ?? null, setItem: (cle: string, valeur: string) => void la.set(cle, valeur) })
}
const FERME = () => { throw new Error('refusé') }

test('l’adresse dit le niveau, et garde ses autres paramètres', () => {
  expect(niveauDemande(new URLSearchParams('')).numero).toBe(1)
  expect(niveauDemande(new URLSearchParams('niveau=9')).numero).toBe(1)
  expect(niveauDemande(new URLSearchParams(adresseDe(new URLSearchParams('robot=econome'), 2)))).toMatchObject({ numero: 2, decor: 'village' })
  expect(adresseDe(new URLSearchParams('niveau=2&robot=econome'), 1)).toBe('?robot=econome&entrer=1')
  expect(NIVEAUX.map((n) => n.decor in DECORS)).toEqual([true, true, true])
})

test('ce qu’il porte en sortant du quartier est ce qu’il porte au village, soigné', async () => {
  const stockage = tiroir()
  const { village } = DECORS
  const porte = { ...structuredClone(DE_QUOI_COMMENCER), vie: 12, argent: 431, atouts: ['cuirEpais' as const], vieMax: 150, kits: 4 }
  const premiere = await creerPartie({ ...village, difficulte: village.difficultes.B, equipement: porte })
  rangerArrivee(emporter(premiere.etat), stockage)
  premiere.liberer()
  expect(equipementDArrivee(stockage)).toEqual({ ...porte, vie: 150, score: 0 })
})

test('sans rien, avec un contenu abîmé ou un navigateur qui refuse : l’équipement d’essai ; le fusil gagné s’y ajoute une fois', () => {
  expect(equipementDArrivee(FERME)).toEqual(DE_QUOI_COMMENCER)
  gagnerLeFusil(FERME)
  for (const abime of ['', '{', 'null', '3', '{}', JSON.stringify({ ...DE_QUOI_COMMENCER, portees: [] }), JSON.stringify({ ...DE_QUOI_COMMENCER, portees: [{ nom: 'canon', balles: 1, reserve: 1 }] }), JSON.stringify({ ...DE_QUOI_COMMENCER, enMain: 7 }), JSON.stringify({ ...DE_QUOI_COMMENCER, argent: null })]) {
    const stockage = tiroir()
    stockage().setItem('canton-arrivee', abime)
    expect(equipementDArrivee(stockage), abime).toEqual(DE_QUOI_COMMENCER)
  }
  const stockage = tiroir()
  expect(aLeFusil(stockage)).toBe(false)
  gagnerLeFusil(stockage)
  const avec = equipementDArrivee(stockage)
  // Le fusil de précision se gagne en sauvant le tireur : on ne l'a pas en y arrivant (porteur, 2026-12-31).
  expect(avec.portees.map((p) => p.nom)).toEqual(['paire', 'chasse', 'assaut'])
  rangerArrivee(avec, stockage)
  expect(equipementDArrivee(stockage).portees).toHaveLength(3)
})

test('rangé du temps des murs : chaque mur en poche devient une barricade', () => {
  const stockage = tiroir()
  rangerArrivee({ ...structuredClone(DE_QUOI_COMMENCER), kits: 1, kitsMur: 2 } as never, stockage)
  const arrive = equipementDArrivee(stockage)
  expect(arrive.kits).toBe(3)
  expect(arrive).not.toHaveProperty('kitsMur')
})
