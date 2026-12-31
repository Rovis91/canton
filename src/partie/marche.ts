// La marche d'un joueur, un pas à la fois : allure, élan des sauts, chute, filet et grappin. À part de la partie, parce qu'en coop l'invité calcule la sienne chez lui, tout de suite (src/reseau/invite.ts).
import { DEPLACEMENT, acceleration, versVitesse, vitesseDeSaut } from './deplacement.ts'
import { barrer } from './ennemis.ts'
import { FILET } from './filet.ts'
import { GRAPPIN } from './grappin.ts'
import { NAGE } from './lagune.ts'
import type { Commandes, Etat } from './partie.ts'
import { PAS, enPas } from './pas.ts'
import { HAUTEUR_YEUX, type Physique, type Triplet } from './physique.ts'

/** Ce qu'il garde d'un pas à l'autre. */
export interface Allant {
  vx: number
  vy: number
  vz: number
  /** L'allure que les sauts enchaînés gardent, en m/s ; 0 : aucun élan. */
  elan: number
  auSolDepuis: number
  /** Axes sur lesquels le dernier pas a été arrêté par le décor. */
  bloque: { x: boolean; z: boolean }
}
export const auRepos = (): Allant => ({ vx: 0, vy: 0, vz: 0, elan: 0, auSolDepuis: 0, bloque: { x: false, z: false } })

export interface Entraves {
  ennemis: Etat['ennemis']
  /** Pris dans un filet ou au grappin : ni sprint, ni saut, ni élan ; jamais arrêté (#88). */
  pris: boolean
  /** La main du boss qui le tire à lui ; null : il est libre. */
  tire: Triplet | null
  nage: boolean
  /** Une arme lourde en main interdit le sprint, et l'élan des sauts avec lui (#104). */
  lourde: boolean
  /** Il tire, vise ou recharge. */
  occupe: boolean
  /** Il s'accroche à un bord : où il est à ce pas. */
  hisser?(vx: number, vz: number): Triplet | null
}

/** Un pas du joueur que la physique incarne, parti de `joueur` ; rend où il est. */
export function marcher(physique: Physique, a: Allant, joueur: Etat['joueur'], { avant, droite, lacet, sprint, saut, accroupi }: Pick<Commandes, 'avant' | 'droite' | 'lacet' | 'sprint' | 'saut' | 'accroupi'>, { ennemis, pris, tire, nage, lourde, occupe, hisser }: Entraves): Etat['joueur'] {
  const p = DEPLACEMENT
  const { auSol } = joueur
  // Le sprint n'agit qu'en avançant ; tirer, viser ou recharger le coupe.
  const baisse = physique.accroupir(accroupi)
  const pied = Math.min(pris ? FILET.allure : nage ? NAGE.allure : Infinity, baisse ? p.accroupi : sprint && avant > 0 && !occupe && !lourde ? p.sprint : p.marche)
  // En l'air, et le temps d'un rebond, il garde l'allure du départ, même en tirant ; un arrêt, un obstacle ou un vrai pas au sol la rompt.
  a.auSolDepuis = auSol && a.vy <= 0 ? a.auSolDepuis + 1 : 0
  if (pris || nage || lourde || avant <= 0 || a.auSolDepuis > enPas(p.tempsDeRebond)) a.elan = 0
  const allure = Math.max(pied, a.elan)
  const norme = Math.max(1, Math.hypot(avant, droite))
  const sin = Math.sin(lacet)
  const cos = Math.cos(lacet)
  // Au grappin, il ne marche plus : il est tiré vers le boss, et peut encore viser et tirer (#99).
  const [tx, tz] = tire ? [tire[0] - joueur.x, tire[2] - joueur.z] : [0, 0]
  const traction = GRAPPIN.traction / (Math.hypot(tx, tz) || 1)
  const voulueX = tire ? tx * traction : ((-sin * avant + cos * droite) / norme) * allure
  const voulueZ = tire ? tz * traction : ((-cos * avant - sin * droite) / norme) * allure
  // Contre un obstacle, la vitesse demandée est gardée tant qu'on pousse (un saut pris collé passe dès l'obstacle franchi)
  // et oubliée dès qu'on cesse de pousser : sinon il faudrait la freiner, sans bouger, avant de repartir.
  if (a.bloque.x && voulueX * a.vx <= 0) a.vx = 0
  if (a.bloque.z && voulueZ * a.vz <= 0) a.vz = 0
  ;[a.vx, a.vz] = versVitesse(a.vx, a.vz, voulueX, voulueZ, acceleration(auSol), PAS)

  // La vitesse verticale n'est remise à zéro au sol que si elle descend : sinon un saut pris collé à l'estrade est annulé.
  if (auSol && a.vy <= 0) a.vy = 0
  // Pas de nouveau saut tant que le joueur monte : le long d'une arête, la physique le dit encore « au sol ».
  if (auSol && saut && a.vy <= 0 && !pris && !nage) {
    a.vy = vitesseDeSaut(PAS)
    if (avant > 0 && !baisse) a.elan = a.elan ? Math.min(p.elan, allure * p.rebond) : allure
  }
  a.vy -= p.gravite * PAS
  const hisse = hisser?.(voulueX, voulueZ) ?? null
  // Les ennemis barrent le passage, par cette règle et sans corps physique : là où ils étaient à la fin du pas précédent.
  // La règle vaut pour le déplacement réel, celui que la physique rendrait ; le vertical passe toujours.
  const [dx, dz] = barrer(a.vx * PAS, a.vz * PAS, joueur, ennemis, (x, z) => physique.prevoirJoueur(x, a.vy * PAS, z))
  if (hisse) {
    physique.placerJoueur(hisse[0], hisse[2], hisse[1])
    a.vx = a.vy = a.vz = 0
  } else physique.deplacerJoueur(dx, a.vy * PAS, dz)
  const la = physique.joueur()
  a.bloque = {
    x: Math.abs(la.x - joueur.x) < Math.abs(a.vx * PAS) / 2,
    z: Math.abs(la.z - joueur.z) < Math.abs(a.vz * PAS) / 2,
  }
  if (Math.hypot(la.x - joueur.x, la.z - joueur.z) < (Math.hypot(a.vx, a.vz) * PAS) / 2) a.elan = 0
  const yeuxVoulus = baisse ? p.yeuxAccroupi : HAUTEUR_YEUX
  return { x: la.x, z: la.z, pieds: la.y, auSol: la.auSol, yeux: joueur.yeux + Math.max(-p.flexion * PAS, Math.min(p.flexion * PAS, yeuxVoulus - joueur.yeux)) }
}
