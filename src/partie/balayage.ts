// Le balayage : des départs et des directions tirés à graine sur un décor quelconque, pour trouver les défauts de physique
// avant le porteur (spec E2, « Balayage »). Il joue par l'interface de la partie ; la sonde ne sert qu'à lancer des rayons.
import { endroit, type Decor, type Pave } from './decor.ts'
import { DEPLACEMENT } from './deplacement.ts'
import { COMMANDES_NEUTRES, HAUTEUR_JOUEUR, PAS, RAYON_JOUEUR, creerPartie, type Commandes } from './partie.ts'
import { creerHasard } from './pas.ts'
import { creerPhysique } from './physique.ts'

export type Invariant = 'mur traversé' | 'suspension' | 'pas sans déplacement'

export interface Defaut {
  invariant: Invariant
  /** Rang du départ dans le balayage, et pas de ce départ où le défaut est vu. */
  depart: number
  pas: number
  /** Où était le joueur. */
  x: number
  pieds: number
  z: number
}

/** Chaque départ joue 6 s, et change de direction toutes les 2 s. */
const PAS_PAR_DEPART = 360
const PAS_PAR_DIRECTION = 120
/**
 * Suspendu : une seconde sans pavé à moins de 0,1 m sous l'axe du corps, sans monter ni descendre de 0,5 m (un saut ou une
 * chute font plus). Coincé entre deux pavés, le joueur est dit « au sol » par la physique : c'est le décor qui est sondé.
 */
const PAS_SUSPENDU = 60
const AMPLITUDE_SUSPENDU = 0.5
const SOL_SOUS_LES_PIEDS = 0.1
/** Sans déplacement : moins du dixième du déplacement demandé. */
const PART_IMMOBILE = 0.1
/**
 * Terrain libre : aucun pavé à moins de 0,4 m du corps, du côté où il va. Les rayons partent de l'axe du corps, tous les 15°,
 * du dessus de la plus haute marche franchie sans sauter (0,36 m, docs/recherche/bibliotheques.md, « Rapier ») au-dessus de la tête.
 * En l'air, rien n'est franchi sans sauter : le bas du corps bute aussi, et se sonde.
 * shortcut: quatre hauteurs sondées (six en l'air) ; un obstacle plus fin que leur écart passe pour un pas perdu en terrain
 * libre. À resserrer si un décor porte des barres ou des rebords de moins de 0,5 m d'épaisseur.
 */
const MARGE_LIBRE = 0.4
const HAUTEURS_LIBRE = [0.37, 0.9, 1.4, HAUTEUR_JOUEUR + 0.06]
const HAUTEURS_EN_L_AIR = [0.02, 0.2, ...HAUTEURS_LIBRE]

/**
 * Joue `departs` départs sur ce décor et rend les défauts trouvés, un par départ au plus. Trois invariants : aucun mur traversé
 * (ni sortie du décor), aucune suspension de plus d'une seconde hors d'un saut ou d'une chute, aucun pas sans déplacement en terrain libre.
 */
export async function balayer(decor: Decor, departs: number, graine = 1): Promise<Defaut[]> {
  const hasard = creerHasard(graine)
  // La sonde voit aussi ce qui se tient debout au début d'une partie : les cassables et les bidons arrêtent le joueur comme un mur.
  const debout = [...Object.keys(decor.cassables ?? {}).map((nom) => decor.emplacements![nom]!), ...Object.values(decor.bidons ?? {})]
  const sonde = await creerPhysique([...decor.paves, ...debout.map(({ centre, taille }): Pave => ({ type: 'mur', centre, taille }))], decor.depart)
  const bornes = (axe: 0 | 1 | 2) => {
    const bords = decor.paves.flatMap((p) => [p.centre[axe] - p.taille[axe] / 2, p.centre[axe] + p.taille[axe] / 2])
    return [Math.min(...bords), Math.max(...bords)] as const
  }
  const [xMin, xMax] = bornes(0)
  const [zMin, zMax] = bornes(2)
  const haut = bornes(1)[1]
  const entre = (min: number, max: number) => min + hasard() * (max - min)

  function libre({ x, pieds, z, auSol }: { x: number; pieds: number; z: number; auSol: boolean }, lacet: number): boolean {
    for (const hauteur of auSol ? HAUTEURS_LIBRE : HAUTEURS_EN_L_AIR)
      for (let angle = -90; angle <= 90; angle += 15) {
        const cap = lacet + (angle * Math.PI) / 180
        if (sonde.lancerRayon([x, pieds + hauteur, z], [-Math.sin(cap), 0, -Math.cos(cap)], RAYON_JOUEUR + MARGE_LIBRE, true) !== null) return false
      }
    return true
  }

  /**
   * Dans un décor qui dit ses endroits (le quartier), le joueur ne part que d'où il peut être : à 2 m au plus au-dessus d'un
   * pavé, lui-même à 2 m au plus au-dessus d'un sol du plan (une caisse, un étal, un garde-corps). Un toit ou le haut d'un mur
   * du pourtour, où aucun saut ne mène, n'est pas un départ : de là on marcherait hors du décor.
   */
  function jouable({ x, pieds, z }: { x: number; pieds: number; z: number }): boolean {
    if (!decor.endroits) return true
    const chute = sonde.lancerRayon([x, pieds + 0.5, z], [0, -1, 0], 2.5, true)
    if (chute === null) return false
    const dessous = pieds + 0.5 - chute
    const sol = endroit(decor, x, dessous, z)
    return sol !== null && dessous - sol.niveau <= 2
  }

  const defauts: Defaut[] = []
  for (let depart = 0; depart < departs; depart++) {
    // Un départ libre : n'importe où dans le décor, à toute hauteur d'où l'on ne retombe pas sur le haut des murs ; ceux qui
    // tombent dans un pavé ou hors du décor sont retirés.
    let partie = null
    for (let essai = 0; !partie; essai++) {
      if (essai === 1000) throw new Error('Balayage : aucun départ libre trouvé dans ce décor en 1 000 tirages.')
      const ou = { x: entre(xMin, xMax), z: entre(zMin, zMax), pieds: entre(0, haut - HAUTEUR_JOUEUR) }
      if (!jouable(ou)) continue
      partie = await creerPartie({ decor, depart: ou, ennemis: [] })
      partie.avancer(COMMANDES_NEUTRES)
      if (partie.etat.compteurs.mursTraverses > 0) {
        partie.liberer()
        partie = null
      }
    }
    let commandes: Commandes = COMMANDES_NEUTRES
    const hauteurs: number[] = []
    let pasSansSol = 0
    for (let pas = 0; pas < PAS_PAR_DEPART; pas++) {
      if (pas % PAS_PAR_DIRECTION === 0) commandes = { ...COMMANDES_NEUTRES, avant: 1, lacet: entre(0, 2 * Math.PI), sprint: hasard() < 0.5, saut: hasard() < 0.25 }
      const avant = partie.etat.joueur
      partie.avancer(commandes)
      const { joueur, compteurs } = partie.etat
      const demande = (commandes.sprint ? DEPLACEMENT.sprint : DEPLACEMENT.marche) * PAS

      hauteurs.push(joueur.pieds)
      const sol = sonde.lancerRayon([joueur.x, joueur.pieds + 0.5, joueur.z], [0, -1, 0], 0.5 + SOL_SOUS_LES_PIEDS, true)
      pasSansSol = sol === null ? pasSansSol + 1 : 0
      const recentes = hauteurs.slice(-PAS_SUSPENDU)
      let invariant: Invariant | null = null
      if (compteurs.mursTraverses > 0) invariant = 'mur traversé'
      else if (pasSansSol >= PAS_SUSPENDU && Math.max(...recentes) - Math.min(...recentes) < AMPLITUDE_SUSPENDU) invariant = 'suspension'
      else if (Math.hypot(joueur.x - avant.x, joueur.z - avant.z) < PART_IMMOBILE * demande && libre(avant, commandes.lacet)) invariant = 'pas sans déplacement'
      if (invariant) {
        defauts.push({ invariant, depart, pas, x: avant.x, pieds: avant.pieds, z: avant.z })
        break
      }
    }
    partie.liberer()
  }
  sonde.liberer()
  return defauts
}
