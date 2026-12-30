// Le quartier s'ouvre zone par zone (#113) : ce qui est ouvert, ce qui tombe, et les passages que le joueur refait. Logique pure : la partie en tire
// les solides et le plan de marche. Une fermeture ne tombe que si les deux zones qu'elle sépare sont ouvertes.
import { creerForcage } from './caisses.ts'
import { endroit, type Decor, type SorteDeFermeture, type Volume } from './decor.ts'
import { enPas } from './pas.ts'

/** Les secondes de coups entendus entre la cloche et la chute : aucun ennemi n'apparaît avant. */
export const COUPS = 3
/** Quand chacun tombe, en secondes : on l'entend et la fermeture saute. */
export const FRAPPES = [0.3, 1, 1.6, 2.1, 2.5]

export interface EtatFermeture {
  nom: string
  sorte: SorteDeFermeture
  volume: Volume
  /** `fendue` : elle cède à la vague qui vient, ou elle est en train. */
  etat: 'close' | 'fendue' | 'ouverte'
  /** Où en est celui qui l'ouvre de l'intérieur, de 0 à 1. */
  force: number
}
export interface EtatPassage {
  nom: string
  volume: Volume
  bois: number
  fait: boolean
  force: number
}

/** La zone ouvrable où se tiennent ces pieds ; null hors de toutes. */
export function zoneEn(decor: Pick<Decor, 'zones' | 'endroits'>, { x, z, pieds }: { x: number; z: number; pieds: number }): string | null {
  const nom = endroit(decor, x, pieds, z)?.zone
  if (!nom) return null
  return Object.entries(decor.zones ?? {}).find(([, { sols }]) => nom in sols && (!sols[nom] || (z >= sols[nom][0] && z <= sols[nom][1])))?.[0] ?? null
}

/** `ouvert` : tout l'est, passages compris, comme dans un décor sans zones ; ou les zones de cette vague et d'avant, sans passage. */
export function creerOuvertures(decor: Decor, ouvert: boolean | number = 1) {
  const depuis = typeof ouvert === 'number' ? ouvert : 1
  const { zones = {}, fermetures = {}, passages = {} } = decor
  const ouvertes = new Set(Object.keys(zones).filter((nom) => ouvert === true || zones[nom]!.vague <= depuis))
  const libre = (nom: string) => fermetures[nom]!.entre.every((zone) => ouvertes.has(zone))
  const etat = {
    zones: ouvertes as ReadonlySet<string>,
    fermetures: Object.entries(fermetures).map(([nom, { sorte, volume }]): EtatFermeture => ({ nom, sorte, volume, etat: 'close', force: 0 })),
    passages: Object.entries(passages).map(([nom, { volume, bois }]): EtatPassage => ({ nom, volume, bois, fait: ouvert === true, force: 0 })),
  }
  /** Les zones que la vague en cours est en train d'ouvrir, et les pas qui restent. */
  let enCours: { zones: string[]; reste: number } | null = null
  /** Range chaque fermeture dans son état, à l'approche de cette vague. */
  function ranger(prochaine: number) {
    const bientot = (zone: string) => ouvertes.has(zone) || zones[zone]!.vague <= prochaine
    for (const f of etat.fermetures) f.etat = libre(f.nom) ? 'ouverte' : fermetures[f.nom]!.entre.every(bientot) ? 'fendue' : 'close'
  }
  function ouvrir(noms: string[], prochaine: number): string[] {
    for (const nom of noms) ouvertes.add(nom)
    const debout = etat.fermetures.filter((f) => f.etat !== 'ouverte')
    ranger(prochaine)
    return debout.filter((f) => f.etat === 'ouverte').map((f) => f.nom)
  }
  ranger(depuis + 1)
  const dedans = (zone: string | null) => zone !== null && !ouvertes.has(zone) && !!zones[zone]!.dedans
  const forcerFermeture = creerForcage(etat.fermetures, (f) => f.etat === 'ouverte', () => {}, () => false)
  const forcerPassage = creerForcage(etat.passages, (p) => p.fait, (p) => (p.fait = true), () => false)
  return {
    etat,
    /** Ce qui n'est pas du sol : les fermetures debout, les passages à faire. */
    absents: () => [...etat.fermetures.filter((f) => f.etat !== 'ouverte'), ...etat.passages.filter((p) => !p.fait)].map((o) => o.volume),
    /** Vrai tant que ce qui ferme cet endroit est debout, ou que ce passage est fait. */
    debout: (nom: string) => etat.fermetures.some((f) => f.nom === nom && f.etat !== 'ouverte') || etat.passages.some((p) => p.nom === nom && p.fait),
    /** Cette vague commence : les coups se font entendre à ce qu'elle ouvre. Rend vrai s'il y en a. */
    annoncer(vague: number): boolean {
      const noms = Object.keys(zones).filter((nom) => !ouvertes.has(nom) && zones[nom]!.vague <= vague)
      ranger(vague)
      enCours = noms.length ? { zones: noms, reste: enPas(COUPS) } : null
      return noms.length > 0
    },
    /** Ce que les coups annoncent : les zones, et les fermetures qui vont tomber. */
    aTomber: () => ({ zones: enCours?.zones ?? [], fermetures: etat.fermetures.filter((f) => f.etat === 'fendue').map((f) => f.nom) }),
    /** Des coups se font entendre : rien n'apparaît. */
    enAttente: () => enCours !== null,
    /** Un pas de vague, le joueur dans cette zone. Rend ce qui vient de s'ouvrir : les zones, et les fermetures tombées. */
    avancer(vague: number, ici: string | null): { zones: string[]; tombees: string[]; parJoueur: boolean } | null {
      const noms = ici !== null && !ouvertes.has(ici) ? [ici] : []
      const parJoueur = noms.length > 0
      if (enCours && --enCours.reste <= 0) {
        noms.push(...enCours.zones.filter((nom) => !ouvertes.has(nom) && !noms.includes(nom)))
        enCours = null
      }
      return noms.length ? { zones: noms, tombees: ouvrir(noms, vague + 1), parJoueur } : null
    },
    /** La vague est finie : ce que la suivante ouvrira se fend. */
    finir: (vague: number) => ranger(vague + 1),
    /** Ce que le joueur a devant lui : un passage à faire, d'un bout ou de l'autre ; sinon, au calme, une fermeture vue de l'intérieur d'une zone qui s'ouvre ainsi, l'autre côté déjà ouvert. */
    devant(joueur: { x: number; z: number; pieds: number }, ici: string | null, calme: boolean): { sorte: 'passage'; objet: EtatPassage } | { sorte: 'fermeture'; objet: EtatFermeture } | null {
      const passage = forcerPassage.devant(joueur)
      if (passage && !passage.fait) return { sorte: 'passage', objet: passage }
      const fermeture = calme && dedans(ici) ? forcerFermeture.devant(joueur) : undefined
      return fermeture && fermeture.etat !== 'ouverte' && fermetures[fermeture.nom]!.entre.includes(ici!) && fermetures[fermeture.nom]!.entre.some((zone) => ouvertes.has(zone)) ? { sorte: 'fermeture', objet: fermeture } : null
    },
    /** Un pas à tenir la touche devant, ou non. À la fin du geste, le passage est fait, ou la zone `ici` ouverte : rend alors ce qui est tombé. */
    forcer(devant: ReturnType<typeof this.devant>, tient: boolean, ici: string | null, vague: number): { etape: 'debut'; tombees?: undefined } | { etape: 'fini'; tombees: string[] } | null {
      const p = forcerPassage.forcer(devant?.sorte === 'passage' ? devant.objet : undefined, tient)
      const f = forcerFermeture.forcer(devant?.sorte === 'fermeture' ? devant.objet : undefined, tient)
      if (p === 'ouverte') return { etape: 'fini', tombees: [] }
      if (f === 'ouverte') return { etape: 'fini', tombees: ouvrir([ici!], vague + 1) }
      return p || f ? { etape: 'debut' } : null
    },
  }
}
