import { expect, test } from 'vitest'
import { DECORS } from '../partie/decors.ts'
import type { Etat, Evenement } from '../partie/partie.ts'
import { PAS_D_ANNONCE, annonceDuPas } from './annonces.ts'
import type { Niveau } from './niveaux.ts'

const { xiguan, village, temple } = DECORS
/** Un pas de la partie, où il s'est passé cela. */
const etat = (evenements: unknown[], plus: object = {}) => ({ pas: 100, rang: 0, equipiers: [{ nom: 'Mei' }, { nom: 'Lin' }], emplacements: [], grappin: null, victoire: false, multiplicateur: 1.5, evenements: evenements as Evenement[], ...plus }) as unknown as Etat
const dit = (evenements: unknown[], plus: object = {}, decor = xiguan.decor, niveau: Niveau['numero'] = 1) => annonceDuPas(etat(evenements, plus), decor, niveau)?.texte ?? null

const [prime, bidon] = [{ type: 'prime', montant: 200 }, { type: 'explosion', bidon: 'b', degats: 0 }]
const grappin = { etape: 'tient', reste: 0.42 }

test('le dernier événement qui a quelque chose à dire l’emporte ; sans rien à dire, l’annonce d’avant reste', () => {
  expect(annonceDuPas(etat([prime]), xiguan.decor, 1)).toEqual({ texte: 'Vague finie — prime : +200', fin: 100 + PAS_D_ANNONCE })
  expect(dit([prime, bidon])).toBe('Bidon explosé')
  expect(dit([bidon, prime, { type: 'tir' }])).toBe('Vague finie — prime : +200')
  expect(dit([])).toBeNull()
  expect(dit([{ type: 'tir' }, { type: 'gong' }, { type: 'barbele', etape: 'ecrase' }, { type: 'passage', etape: 'debut', sorte: 'passage' }])).toBeNull()
})

test('le grappin qui tient passe devant les événements, un pas à la fois ; la victoire au quartier devant tout', () => {
  expect(annonceDuPas(etat([prime], { grappin }), xiguan.decor, 1)).toEqual({ texte: 'Le boss te tire à lui : fais-lui lâcher prise (42 %)', fin: 101 })
  expect(dit([prime], { grappin: { ...grappin, etape: 'lance' } })).toBe('Vague finie — prime : +200')
  expect(dit([prime, bidon], { grappin, victoire: true })).toBe('Tu as tenu')
  expect(dit([{ type: 'bateau', etape: 'part' }], { victoire: true }, village.decor, 2)).toBe('Le bateau repart')
})

test('ce que pose ou prend un coéquipier ne se dit qu’à lui ; ce qui arrive à tous se dit à tous', () => {
  const pose = { type: 'pose', emplacement: 'p' }
  const emplacements = [{ nom: 'p', sorte: 'tourelle' }]
  expect(dit([pose], { emplacements })).toBe('Tourelle posée')
  expect(dit([{ ...pose, par: 1 }], { emplacements })).toBeNull()
  // Tombée au pas même où elle est posée.
  expect(dit([pose])).toBe('Barricade posée')
  for (const e of [{ type: 'mine' }, { type: 'barbele', etape: 'pose' }, { type: 'demontage', sorte: 'barricade' }, { type: 'passage', etape: 'fait', sorte: 'passage', nom: Object.keys(xiguan.decor.passages!)[0] }]) {
    expect(dit([e])).toMatch(/\S/)
    expect(dit([{ ...e, par: 1 }])).toBeNull()
  }
  expect(dit([{ ...bidon, par: 1 }])).toBe('Bidon explosé')
})

test('à plusieurs, on apprend ce qui arrive aux autres, et son propre retour', () => {
  expect(dit([{ type: 'equipier', rang: 1, geste: 'aTerre' }])).toBe('Lin est à terre !')
  expect(dit([{ type: 'equipier', rang: 0, geste: 'releve' }])).toBe('Te revoilà debout')
  expect(dit([prime, { type: 'equipier', rang: 1, geste: 'tir' }, { type: 'equipier', rang: 0, geste: 'aTerre' }, { type: 'equipier', rang: 3, geste: 'arrive' }])).toBe('Vague finie — prime : +200')
})

test('une grenade ou une mine ne se dit que si elle blesse, un bidon toujours', () => {
  expect(dit([{ type: 'explosion', bidon: null, degats: 0 }])).toBeNull()
  expect(dit([{ type: 'explosion', bidon: null, degats: 12 }])).toBe('Grenade : −12')
  expect(dit([{ type: 'explosion', bidon: null, mine: 'm', degats: 12 }])).toBe('Mine : −12')
  expect(dit([{ ...bidon, degats: 12 }])).toBe('Bidon explosé : −12')
})

test('chaque niveau a ses mots, et ses annonces qui restent deux fois plus longtemps', () => {
  expect(dit([prime], {}, village.decor, 2)).toBe('Assaut repoussé — prime : +200')
  const cloche = { type: 'bateau', etape: 'cloche', escale: village.decor.lagune!.escales[0]!.nom }
  expect(annonceDuPas(etat([cloche]), village.decor, 2)).toEqual({ texte: `Une cloche : le bateau vient à quai, devant ${village.decor.lagune!.escales[0]!.lieu}`, fin: 100 + 2 * PAS_D_ANNONCE })
  expect(dit([cloche], { victoire: true }, village.decor, 2)).toBeNull()
  expect(annonceDuPas(etat([{ type: 'compagnon', etape: 'mort' }]), village.decor, 2)!.fin).toBe(100 + 2 * PAS_D_ANNONCE)
  expect(dit([{ type: 'palanquin', etape: 'tombe' }], {}, temple.decor, 3)).toBe('Le palanquin est par terre')
  // Les apports arrivent au même pas, avant ou après la prime.
  expect(dit([{ type: 'apport', quoi: 'soin' }, prime, { type: 'apport', quoi: 'portes' }], {}, temple.decor, 3)).toBe('Assaut repoussé — prime : +200. Le village t’apporte des soins, les portes réparées')
  expect(dit([prime, { type: 'dragon', etape: 'perd' }], {}, temple.decor, 3)).toBe('Assaut repoussé — prime : +200')
})

test('une commande, une livraison et une caisse disent ce qu’on y prend', () => {
  expect(dit([{ type: 'commande' }])).toBe('Commande partie : elle redescendra après la vague')
  expect(dit([{ type: 'commande' }], { victoire: true }, village.decor, 2)).toBe('Ta commande redescend tout de suite')
  expect(dit([{ type: 'livraison', articles: ['kit', 'chasse', 'kit'] }])).toBe('Livraison prise : Kit de barricade × 2, Fusil de chasse')
  expect(dit([{ type: 'butin', contenu: 'soins', combien: 12.3 }])).toBe('Pris dans la caisse : des soins, toute la vie revient')
})
