// Les niveaux du jeu et ce qui passe de l'un à l'autre (#121). Chacun est une page : `?niveau=2` ouvre le second. L'équipement avec lequel on quitte le premier, et le fusil gagné
// au second, attendent dans le navigateur. Logique pure : main.ts prête le stockage et change de page.
import { ARMES, type NomArme } from '../partie/arme.ts'
import type { NomDecor } from '../partie/decors.ts'
import { JOUEUR, type Equipement } from '../partie/partie.ts'
import { creerKits } from '../partie/pose.ts'
import type { Vue } from './touches.ts'

export interface Niveau {
  numero: 1 | 2 | 3
  decor: NomDecor
  titre: string
  chinois: string
  /** Ce que l'accueil dit sous le titre. */
  phrase: string
  /** Comment s'appellent ses vagues. */
  vague: string
  vueDuDepart: Vue
}
export const NIVEAUX: readonly [Niveau, Niveau, Niveau] = [
  // Au pied de la grue, on regarde le quartier, dos à l'eau.
  { numero: 1, decor: 'xiguan', titre: 'Le quartier', chinois: '第一', phrase: 'Vous avez été désigné comme le sonneur.', vague: 'Vague', vueDuDepart: { lacet: Math.PI, tangage: 0 } },
  // Au sortir du tunnel, tout le village devant soi.
  { numero: 2, decor: 'village', titre: 'Le village flottant', chinois: '第二', phrase: 'Au bout du tunnel, le village flottant.', vague: 'Assaut', vueDuDepart: { lacet: -Math.PI / 2, tangage: 0 } },
  // Sur le quai, au pied du grand escalier : le temple en haut.
  { numero: 3, decor: 'temple', titre: 'Le temple', chinois: '第三', phrase: 'La rive est à elles. Des gens tiennent là-haut.', vague: 'Assaut', vueDuDepart: { lacet: 0, tangage: 0.12 } },
]
export const niveauDemande = (adresse: URLSearchParams): Niveau => NIVEAUX[adresse.get('niveau') === '3' ? 2 : adresse.get('niveau') === '2' ? 1 : 0]
/** On vient de choisir ce niveau : sa page montre qu'il se charge, sans repasser par l'accueil. */
export const ENTRER = 'entrer'
/** Le code de l'ami qui invite, dans le lien qu'il a envoyé. */
export const REJOINDRE = 'rejoindre'
/** L'adresse où ce niveau commence, les autres paramètres gardés. */
export function adresseDe(adresse: URLSearchParams, numero: Niveau['numero']) {
  const p = new URLSearchParams(adresse)
  if (numero === 1) p.delete('niveau')
  else p.set('niveau', String(numero))
  p.set(ENTRER, '1')
  return `?${p}`
}

type Stockage = () => { getItem(cle: string): string | null; setItem(cle: string, valeur: string): void }
/** Ce qu'on portait en arrivant à ce niveau : le recommencer redonne la même chose. */
const CLE_ARRIVEE = { 2: 'canton-arrivee', 3: 'canton-arrivee-3' }
/** Le compagnon est sorti vivant du village (la clé date du temps où il laissait son fusil). */
const CLE_COMPAGNON = 'canton-fusil'
const plein = (nom: NomArme): Equipement['portees'][number] => ({ nom, balles: ARMES[nom].chargeur, reserve: ARMES[nom].reserve })

/** Sans être passé par le niveau d'avant : de quoi tenir le début de celui-ci. */
export const DE_QUOI_COMMENCER: Equipement = {
  vie: JOUEUR.vie, vieMax: JOUEUR.vie, armure: JOUEUR.armure, argent: 2500, atouts: [], rabais: 0, kits: 3, kitsTourelle: 1, kitsMine: 1, kitsBarbele: 1, kitsPetards: 0, reserveDeGrenades: 2, reserveDeCocktails: 1,
  poches: { bois: 4, ferraille: 3, poudre: 2 }, score: 0, portees: [{ ...plein('paire'), reserve: 160 }, plein('chasse'), plein('assaut')], enMain: 2,
}
/** Un équipement relu du navigateur ne vaut que s'il a la forme du nôtre : abîmé, il ferait tomber la partie. */
function valable(lu: unknown): lu is Equipement {
  if (typeof lu !== 'object' || lu === null) return false
  const e = lu as Record<string, unknown>
  return Object.entries(DE_QUOI_COMMENCER).every(([cle, modele]) => {
    const v = e[cle]
    if (cle === 'atouts') return Array.isArray(v) && v.every((a) => typeof a === 'string')
    if (cle === 'poches') return typeof v === 'object' && v !== null && Object.keys(modele as object).every((m) => Number.isFinite((v as Record<string, unknown>)[m]))
    if (cle === 'portees') return Array.isArray(v) && v.length > 0 && v.every((p) => Object.hasOwn(ARMES, String(p?.nom)) && Number.isFinite(p.balles) && Number.isFinite(p.reserve))
    return Number.isFinite(v)
  }) && (e['vie'] as number) > 0 && Number.isInteger(e['enMain']) && (e['enMain'] as number) >= 0 && (e['enMain'] as number) < (e['portees'] as unknown[]).length
}
const ecrire = (stockage: Stockage, cle: string, valeur: string) => {
  try {
    stockage().setItem(cle, valeur)
  } catch {
    // Stockage refusé : le second niveau commencera avec l'équipement d'essai.
  }
}
/** Ce qu'il a sur lui en passant la porte. On arrive soigné : la vie ne redonne pas d'avance un niveau perdu. */
export const rangerArrivee = (equipement: Equipement, stockage: Stockage, vers: 2 | 3 = 2) => ecrire(stockage, CLE_ARRIVEE[vers], JSON.stringify({ ...equipement, vie: equipement.vieMax, score: 0 }))
/** Ce qu'un invité emporte, gardé par l'hôte (#124) : soigné comme lui, et le fusil de précision s'ils vont au temple. */
export const arriver = (equipement: Equipement, fusil: boolean): Equipement => ({ ...equipement, vie: equipement.vieMax, score: 0, portees: [...equipement.portees, ...(fusil && !equipement.portees.some((p) => p.nom === 'precision') ? [plein('precision')] : [])] })
export const sauverLeCompagnon = (stockage: Stockage) => ecrire(stockage, CLE_COMPAGNON, 'oui')
const lire = (stockage: Stockage, cle: string) => {
  try {
    return stockage().getItem(cle)
  } catch {
    return null
  }
}
export const compagnonSauve = (stockage: Stockage) => lire(stockage, CLE_COMPAGNON) === 'oui'
/** L'équipement avec lequel commence ce niveau ; au temple, le fusil de précision en plus. */
export function equipementDArrivee(stockage: Stockage, niveau: 2 | 3 = 2): Equipement {
  let lu: unknown = null
  try {
    lu = JSON.parse(lire(stockage, CLE_ARRIVEE[niveau]) ?? 'null')
    // Rangé avant qu'une sorte de kit existe : il n'en a aucun. Du temps des murs, chacun devient une barricade.
    if (typeof lu === 'object' && lu !== null) {
      const { kitsMur, ...reste } = lu as { kitsMur?: number }
      const kits = { ...creerKits(() => 0), ...reste }
      if (typeof kitsMur === 'number' && typeof kits.kits === 'number') kits.kits += kitsMur
      lu = kits
    }
  } catch {
    // Illisible : l'équipement d'essai.
  }
  const equipement = structuredClone(valable(lu) ? lu : DE_QUOI_COMMENCER)
  // Au temple, on a toujours le fusil de précision (porteur, 2027-01-02).
  if (niveau === 3 && !equipement.portees.some((p) => p.nom === 'precision')) equipement.portees.push(plein('precision'))
  return equipement
}
