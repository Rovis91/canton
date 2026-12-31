// Les caisses scellées des anciens postes de l'armée (#90) : on tient la touche sans tirer, elle s'ouvre une fois ; un nouvel appui prend ce qu'elle contient, et ce qui ne rentre pas y reste.
import { MEME_NIVEAU, distanceAuVolume, type Decor, type Volume } from './decor.ts'
import { creerHasard, enPas } from './pas.ts'

/** Trois sortes de caisses à l'œil : munitions, soins, explosifs ; celle des explosifs contient des grenades ou une mine, vues une fois ouverte (porteur, 2026-12-30). */
export type Contenu = 'munitions' | 'grenades' | 'soins' | 'mine'
/** Ce qu'une caisse contient : une part des réserves et des balles de pistolet (partie.ts), des grenades, des points de vie, une mine. Valeurs de départ, à régler en jouant. */
export const CONTENUS: Record<Contenu, number> = { munitions: 1, grenades: 1, soins: 40, mine: 1 }
/** Les secondes à tenir la touche, et jusqu'où du bord de la caisse ou de l'accès scellé. */
export const OUVERTURE = { duree: 3, portee: 1.3 }
/** Au moins autant de caisses de munitions. */
const MUNITIONS_AU_MOINS = 2

export interface Caisse {
  nom: string
  volume: Volume
  ouverte: boolean
  /** Où en est celui qui l'ouvre, de 0 à 1. */
  force: number
  contenu: Contenu
  /** Ce qui y reste, dans l'unité de `CONTENUS`, tant que le joueur ne l'a pas pris ; ouverte et à 0, elle est vide. */
  reste: number
}

/** Ce que contient chaque caisse, tiré à la graine : deux de munitions au moins, une mine au plus par poste. */
export function remplirLesCaisses(caisses: NonNullable<Decor['caisses']>, hasard: () => number): Record<string, Contenu> {
  const ordre = Object.keys(caisses).map((nom) => ({ nom, sort: hasard() })).sort((a, b) => a.sort - b.sort)
  const mines = new Set<string>()
  return Object.fromEntries(ordre.map(({ nom }, rang) => {
    const { poste } = caisses[nom]!
    const sort = hasard()
    let contenu: Contenu = rang < MUNITIONS_AU_MOINS || sort < 0.2 ? 'munitions' : sort < 0.5 ? 'grenades' : sort < 0.8 ? 'soins' : 'mine'
    if (contenu === 'mine' && mines.has(poste)) contenu = 'grenades'
    if (contenu === 'mine') mines.add(poste)
    return [nom, contenu]
  }))
}

const garnis = new WeakMap<Decor, Decor>()
/** Le décor, ses caisses et l'établi de l'atelier, solides pour tous. À part de `paves` : le calcul de lumière ne les connaît pas. Un seul par décor, le plan de marche se garde d'une partie à l'autre. */
export function garnir(decor: Decor): Decor {
  if (!decor.caisses && !decor.atelier) return decor
  let garni = garnis.get(decor)
  if (!garni) {
    const paves = [...Object.values(decor.caisses ?? {}), ...(decor.atelier ? [decor.atelier] : [])].map(({ volume: { centre, taille: [large, haut, profond], lacet = 0 } }) => ({ type: 'caisse' as const, centre, taille: (Math.abs(Math.sin(lacet)) > 0.5 ? [profond, haut, large] : [large, haut, profond]) as [number, number, number] }))
    garnis.set(decor, (garni = { ...decor, paves: [...decor.paves, ...paves] }))
  }
  return garni
}

const auDos = ({ centre, taille, lacet = 0 }: Volume, x: number, z: number) => (x - centre[0]) * Math.sin(lacet) + (z - centre[2]) * Math.cos(lacet) < -taille[2] / 2

/**
 * Ce qui se force en tenant la touche : les caisses, les accès scellés. `adosse` : par son dos, il n'est jamais à portée ; il est contre un
 * mur, et le joueur serait de l'autre côté.
 */
export function creerForcage<T extends { volume: Volume; force: number }>(liste: T[], ouvert: (objet: T) => boolean, ouvrir: (objet: T) => void, adosse: (objet: T) => boolean = () => true) {
  /** Ce que chaque joueur tient, et depuis combien de pas. */
  const tenus: { objet?: T | undefined; pas: number }[] = []
  return {
    /** Celui à portée de main, ou undefined. */
    devant: ({ x, z, pieds }: { x: number; z: number; pieds: number }) =>
      liste.find((objet) => {
        const { volume } = objet
        return distanceAuVolume({ x, z }, volume) <= OUVERTURE.portee && !(adosse(objet) && auDos(volume, x, z)) && Math.abs(pieds - (volume.centre[1] - volume.taille[1] / 2)) <= MEME_NIVEAU
      }),
    /** Un pas à tenir la touche devant cet objet, ou non : tout arrêt fait reprendre du début. À deux dessus, le premier seul l'ouvre. Rend ce qui vient de se passer. */
    forcer(objet: T | undefined, tient: boolean, qui = 0): 'debut' | 'ouverte' | null {
      const sien = (tenus[qui] ??= { pas: 0 })
      const { objet: avant } = sien
      const libre = tient && !!objet && !ouvert(objet) && !tenus.some((t, i) => i !== qui && t.objet === objet)
      if (avant && (!libre || avant !== objet)) {
        avant.force = 0
        Object.assign(sien, { objet: undefined, pas: 0 })
      }
      if (!libre) return null
      Object.assign(sien, { objet, pas: sien.pas + 1 })
      objet.force = Math.min(1, sien.pas / enPas(OUVERTURE.duree))
      if (objet.force < 1) return sien.pas === 1 ? 'debut' : null
      ouvrir(objet)
      objet.force = 0
      Object.assign(sien, { objet: undefined, pas: 0 })
      return 'ouverte'
    },
  }
}

export function creerCaisses(caisses: Decor['caisses'] = {}, graine: number) {
  // Son propre tirage : les autres hasards de la partie ne changent pas.
  const contenus = remplirLesCaisses(caisses, creerHasard(graine ^ 0x5ce11e))
  const etat: Caisse[] = Object.entries(caisses).map(([nom, { volume }]) => ({ nom, volume, ouverte: false, force: 0, contenu: contenus[nom]!, reste: CONTENUS[contenus[nom]!] }))
  return { etat, ...creerForcage(etat, (c) => c.ouverte, (c) => (c.ouverte = true)) }
}
