// La chute d'une goule morte : des corps rigides reliés par des articulations, tirés de son squelette, qui tombent dans un monde
// physique à part. Ce monde n'est créé que par l'affichage : la partie n'en sait rien (docs/recherche/bibliotheques.md,
// « Corps qui tombent »). Rapier 0.21.0, API lue dans ses types ; butées : même note et outils/essais/butee-rapier.mjs.
import RAPIER from '@dimforge/rapier3d-compat'
import { Quaternion, Vector3, type Bone, type Skeleton } from 'three'

export type Triplet = [number, number, number]

/** Un os au repos, dans les axes de la goule : x vers sa gauche, y en haut, z vers l'avant. */
export interface Os {
  nom: string
  parent: string | null
  /** Là où l'os commence. */
  tete: Triplet
  /** Vers où il pointe, de longueur 1. */
  direction: Triplet
}
/** Une capsule : un segment et un rayon. */
export interface Forme {
  a: Triplet
  b: Triplet
  rayon: number
}
type Butee = [number, number]
export interface Articulation {
  /** L'os du corps attaché, et celui du corps qui le porte. */
  os: string
  parent: string
  /** Le point d'attache, depuis la tête de l'os du corps porteur. */
  ancre: Triplet
  /** Coude, genou : un seul axe, celui qui va d'un côté à l'autre de la goule, entre ces deux angles (radians). */
  pivot?: Butee
  /** Les autres : l'angle permis autour de chacun des trois axes de la goule, depuis la pose de repos (radians). */
  butees?: [Butee, Butee, Butee]
}
export interface Description {
  /** Un corps par os meneur, les parents avant les enfants ; ses formes sont comptées depuis la tête de cet os, au repos. */
  corps: { os: string; formes: Forme[] }[]
  articulations: Articulation[]
}

/** Les os qui mènent un corps (les deux côtés pour les membres). Les autres suivent, soudés : cou + tête, avant-bras + main… */
const MENEURS = ['bassin', 'ventre', 'poitrine', 'cou', 'bras', 'avantbras', 'cuisse', 'jambe']
/** Les os du bout : le fichier ne dit pas où ils finissent, on les tient pour longs de deux rayons. */
const BOUTS = ['tete', 'machoire', 'main', 'pied']
// Angles en degrés, pour le côté gauche. Autour de x, un angle positif penche en avant ce qui monte (dos, tête) et envoie en
// arrière ce qui pend (bras, jambe) ; autour de y, il tourne vers la gauche ; autour de z, il écarte un membre gauche du corps.
// Valeurs de goût, à l'œil : assez pour qu'un corps au sol ne paraisse pas cassé.
const PIVOTS: Record<string, Butee> = { avantbras: [-150, 3], jambe: [-3, 150] }
const BUTEES: Record<string, [Butee, Butee, Butee]> = {
  ventre: [[-15, 35], [-15, 15], [-15, 15]],
  poitrine: [[-15, 35], [-20, 20], [-15, 15]],
  cou: [[-40, 50], [-50, 50], [-30, 30]],
  bras: [[-150, 50], [-60, 60], [-35, 100]],
  cuisse: [[-110, 20], [-25, 25], [-12, 30]],
}
const RAD = Math.PI / 180

/** Les corps et les articulations de la chute, tirés du squelette au repos et du rayon de chaque os. */
export function decrireChute(os: Os[], rayons: Record<string, number>): Description {
  const parNom = new Map(os.map((o) => [o.nom, o]))
  const base = (nom: string) => nom.replace(/_[gd]$/, '')
  const mene = (o: Os) => MENEURS.includes(base(o.nom))
  /** L'os qui mène le corps de celui-ci : lui-même, ou son premier ancêtre meneur. */
  const meneur = (o: Os): Os => (mene(o) || !o.parent ? o : meneur(parNom.get(o.parent)!))
  const profondeur = (o: Os): number => (o.parent ? 1 + profondeur(parNom.get(o.parent)!) : 0)
  const moins = (a: Triplet, b: Triplet): Triplet => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
  const rayon = (o: Os) => {
    if (!(rayons[o.nom]! > 0)) throw new Error(`chute : pas de rayon pour l’os « ${o.nom} »`)
    return rayons[o.nom]!
  }
  /** Un os va jusqu'à son enfant le plus loin dans sa direction. */
  const longueur = (o: Os) => (BOUTS.includes(base(o.nom)) ? 2 * rayon(o) : Math.max(0, ...os.filter((e) => e.parent === o.nom).map((e) => moins(e.tete, o.tete).reduce((s, v, i) => s + v * o.direction[i]!, 0))))
  const meneurs = os.filter(mene).sort((a, b) => profondeur(a) - profondeur(b))
  return {
    corps: meneurs.map((m) => ({
      os: m.nom,
      formes: os
        .filter((o) => meneur(o) === m)
        .map((o) => {
          const a = moins(o.tete, m.tete)
          const l = longueur(o)
          return { a, b: a.map((v, i) => v + o.direction[i]! * l) as Triplet, rayon: rayon(o) }
        }),
    })),
    articulations: meneurs.flatMap((m): Articulation[] => {
      if (!m.parent) return []
      const parent = meneur(parNom.get(m.parent)!)
      const droite = m.nom.endsWith('_d')
      const rad = ([min, max]: Butee): Butee => [min * RAD, max * RAD]
      // Le côté droit en miroir : les angles autour de y et de z changent de signe.
      const miroir = ([min, max]: Butee): Butee => (droite ? [-max * RAD, -min * RAD] : [min * RAD, max * RAD])
      const [pivot, butees] = [PIVOTS[base(m.nom)], BUTEES[base(m.nom)]]
      return [{ os: m.nom, parent: parent.nom, ancre: moins(m.tete, parent.tete), ...(pivot ? { pivot: rad(pivot) } : { butees: [rad(butees![0]), miroir(butees![1]), miroir(butees![2])] }) }]
    }),
  }
}

/** Les os d'un squelette lu dans un fichier, avant tout mouvement, pour `decrireChute`. */
export function osAuRepos(squelette: Skeleton): Os[] {
  return squelette.bones.map((os) => {
    os.updateWorldMatrix(true, false)
    return {
      nom: os.name,
      parent: (os.parent as Bone | null)?.isBone ? os.parent!.name : null,
      tete: os.getWorldPosition(new Vector3()).toArray() as Triplet,
      direction: new Vector3(0, 1, 0).transformDirection(os.matrixWorld).toArray() as Triplet,
    }
  })
}

/**
 * La forme basse d'un corps au sol, celle qui servira d'obstacle : la boîte posée par terre qui contient ces capsules, tournée
 * dans leur plus grande longueur. `taille` : longueur, hauteur, largeur ; `cap` : l'angle de sa longueur, de +x vers +z.
 */
export function formeBasse(formes: Forme[]): { centre: Triplet; taille: Triplet; cap: number } {
  const points = formes.flatMap(({ a, b }) => [a, b])
  const [mx, mz] = [0, 2].map((i) => points.reduce((s, p) => s + p[i]!, 0) / points.length) as [number, number]
  let [sxx, szz, sxz] = [0, 0, 0]
  for (const [x, , z] of points) {
    sxx += (x - mx) ** 2
    szz += (z - mz) ** 2
    sxz += (x - mx) * (z - mz)
  }
  const cap = Math.atan2(2 * sxz, sxx - szz) / 2
  const [c, s] = [Math.cos(cap), Math.sin(cap)]
  let [u0, u1, v0, v1, haut] = [Infinity, -Infinity, Infinity, -Infinity, 0]
  for (const { a, b, rayon } of formes)
    for (const [x, y, z] of [a, b]) {
      const [u, v] = [x * c + z * s, z * c - x * s]
      ;[u0, u1, v0, v1, haut] = [Math.min(u0, u - rayon), Math.max(u1, u + rayon), Math.min(v0, v - rayon), Math.max(v1, v + rayon), Math.max(haut, y + rayon)]
    }
  const [u, v] = [(u0 + u1) / 2, (v0 + v1) / 2]
  return { centre: [u * c - v * s, haut / 2, u * s + v * c], taille: [u1 - u0, haut, v1 - v0], cap }
}

/** La hauteur du point le plus bas d'une forme telle que la physique la pose : une capsule entre ses deux bouts, ou une boule en son milieu. */
export function plusBas({ a, b, rayon }: Forme): number {
  const retrait = Math.min(1, rayon / Math.max(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), 1e-9)) * (b[1] - a[1])
  return (Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2 - rayon > 0.005 ? Math.min(a[1] + retrait, b[1] - retrait) : (a[1] + b[1]) / 2) - rayon
}

// --- Le monde physique -------------------------------------------------------------------------------------------------------

export const PAS_CHUTE = 1 / 60
/** Le corps est figé après ce temps sans bouger, et au plus tard à `DELAI_CHUTE` : un corps articulé ne s'endort pas seul (docs/recherche/bibliotheques.md, « Corps qui tombent »). Ces délais se comptent depuis qu'il porte sur quelque chose. */
const CALME = 0.5
/**
 * À partir de cet instant le corps est freiné de plus en plus : coincé entre le sol et des butées qui se contredisent, un membre
 * gigotait sans fin (16 morts d'essai sur 72 allaient jusqu'au délai). Les butées restent : sans elles, le corps se vrille à terre.
 */
const FREIN = 1.2
/** Sans rien toucher pendant ce temps, il tombe : ni frein ni délai avant qu'il porte de nouveau. Un rebond est plus court. */
const EN_L_AIR = 0.15
/** À partir de cet instant plus rien ne tourne : le frein a déjà presque tout arrêté, seul un avant-bras roulait encore sur lui-même. */
const FIN_DES_TOURS = 3
export const DELAI_CHUTE = 5
/** Quoi qu'il arrive, même tombé hors du décor, son monde physique ne dure pas plus. */
const FIN = 15
/** La vitesse qu'un tir au buste donne à la poitrine, en m/s. Valeur de goût. */
export const POUSSEE = 4
// Les membres ne touchent que le sol, pas les autres membres : groupe 2, qui n'accepte que le groupe 1 (le sol).
const MEMBRE = 0x0002_0001
/** Ce qui ralentit un corps qui tombe librement : ce qu'il avance, ce qu'il tourne. */
const LIBRE = [0.2, 1] as const
const Y = new Vector3(0, 1, 0)

let pret: Promise<void> | undefined
/** À attendre une fois avant la première chute : le moteur physique se charge. */
export const preparerChute = () => (pret ??= RAPIER.init())

/** Où est un corps : la tête de son os, et de combien il a tourné depuis la pose de repos (x, y, z, w). */
export interface Pose {
  position: Triplet
  rotation: [number, number, number, number]
}

/** Un bloc du décor près du corps, dans les axes du corps : son centre, la moitié de sa taille, son tour. */
export interface Solide {
  centre: Triplet
  demi: Triplet
  rotation: Pose['rotation']
}

/**
 * Fait tomber une goule depuis la pose où elle est. `elan` : la vitesse qu'elle avait (m/s) ; `poussees` : celle que lui
 * ajoute ce qui la tue, par os meneur (`pousser` de coups.ts) ;
 * `solides` : le décor où elle tombe, sol compris ; sans eux, un sol plat.
 * Un corps auquel il manque des articulations tombe en morceaux : chacun a son appui, son frein et son repos, sans quoi un bras
 * déjà posé au bord d'un étage arrêterait le tronc en l'air.
 */
export function creerChute(description: Description, poses: Record<string, Pose>, elan: Triplet, poussees: Record<string, Triplet>, solides: Solide[] = []) {
  const monde = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  monde.timestep = PAS_CHUTE
  // Huit itérations au lieu de quatre : les articulations s'écartent moins au choc. Quatre itérations internes au lieu
  // d'une : sur 48 chutes d'essai, 3 bougent encore au délai au lieu de 8 (butées et sol se disputent moins un membre).
  monde.numSolverIterations = 8
  monde.numInternalPgsIterations = 4
  if (!solides.length) solides = [{ centre: [0, -0.5, 0], demi: [50, 0.5, 50], rotation: [0, 0, 0, 1] }]
  const appuis = solides.map(({ centre, demi, rotation: [x, y, z, w] }) => monde.createCollider(RAPIER.ColliderDesc.cuboid(...demi).setTranslation(...centre).setRotation({ x, y, z, w }).setFriction(1)))
  const corps = new Map<string, RAPIER.RigidBody>()
  for (const { os, formes } of description.corps) {
    const { position, rotation: [x, y, z, w] } = poses[os]!
    const vitesse = elan.map((v, i) => v + (poussees[os]?.[i] ?? 0))
    const c = monde.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(...position).setRotation({ x, y, z, w }).setLinvel(vitesse[0]!, vitesse[1]!, vitesse[2]!).setLinearDamping(LIBRE[0]).setAngularDamping(LIBRE[1]),
    )
    for (const { a, b, rayon } of formes) {
      const [va, vb] = [new Vector3(...a), new Vector3(...b)]
      const demi = va.distanceTo(vb) / 2 - rayon
      // Une capsule couchée le long de l'os ; une boule quand l'os est plus court que large.
      const forme = demi > 0.005 ? RAPIER.ColliderDesc.capsule(demi, rayon).setRotation(new Quaternion().setFromUnitVectors(Y, vb.clone().sub(va).normalize())) : RAPIER.ColliderDesc.ball(rayon)
      const milieu = va.add(vb).multiplyScalar(0.5)
      monde.createCollider(forme.setTranslation(milieu.x, milieu.y, milieu.z).setCollisionGroups(MEMBRE).setFriction(0.5).setDensity(1000), c)
    }
    corps.set(os, c)
  }
  for (const { os, parent, ancre, pivot, butees } of description.articulations) {
    const [a1, a2] = [{ x: ancre[0], y: ancre[1], z: ancre[2] }, { x: 0, y: 0, z: 0 }]
    if (pivot) {
      ;(monde.createImpulseJoint(RAPIER.JointData.revolute(a1, a2, { x: 1, y: 0, z: 0 }), corps.get(parent)!, corps.get(os)!, true) as RAPIER.RevoluteImpulseJoint).setLimits(...pivot)
      continue
    }
    // shortcut: les butées d'une articulation sphérique passent par `rawSet`, que les types déclarent protégé (non documenté,
    // essayé dans outils/essais/butee-rapier.mjs) ; à revoir à chaque montée de version de Rapier.
    const joint = monde.createImpulseJoint(RAPIER.JointData.spherical(a1, a2), corps.get(parent)!, corps.get(os)!, true) as unknown as {
      handle: number
      rawSet: { jointSetLimits(poignee: number, axe: RAPIER.JointAxis, min: number, max: number): void }
    }
    butees!.forEach(([min, max], axe) => joint.rawSet.jointSetLimits(joint.handle, [RAPIER.JointAxis.AngX, RAPIER.JointAxis.AngY, RAPIER.JointAxis.AngZ][axe]!, min, max))
  }

  let [temps, reste, figee] = [0, 0, false]
  /** Les os que des articulations tiennent ensemble : un seul morceau, sauf membre arraché. Les parents d'abord. */
  const meneurs = new Map<string, string>()
  for (const { os } of description.corps) {
    const lien = description.articulations.find((a) => a.os === os)
    meneurs.set(os, lien ? meneurs.get(lien.parent)! : os)
  }
  // Immobile : aucun corps n'a bougé de plus de 1,5 cm ni tourné de plus de 2° depuis le repère, pris la dernière fois que l'un
  // d'eux l'a fait. Les vitesses ne disent rien : une butée qui appuie contre le sol les fait trembler sans rien déplacer.
  const releve = (membres: RAPIER.RigidBody[]) => membres.map((c) => [c.translation(), c.rotation()] as const)
  const morceaux = [...new Set(meneurs.values())].map((meneur) => {
    const membres = [...corps].filter(([os]) => meneurs.get(os) === meneur).map(([, c]) => c)
    // `pose` : depuis quand il porte sur quelque chose ; `enLAir` : depuis quand il ne touche plus rien (s).
    return { membres, pose: 0, enLAir: 0, repos: false, repere: { instant: 0, poses: releve(membres) } }
  })
  type Morceau = (typeof morceaux)[number]
  const duMembre = new Map(morceaux.flatMap((m) => m.membres.map((c) => [c.handle, m] as const)))
  const portes = () => {
    const touchent = new Set<Morceau>()
    for (const appui of appuis)
      monde.contactPairsWith(appui, (forme) => {
        const morceau = duMembre.get(forme.parent()!.handle)!
        if (!touchent.has(morceau)) monde.contactPair(appui, forme, (contact) => void (contact.numContacts() > 0 && touchent.add(morceau)))
      })
    return touchent
  }
  const freiner = ({ membres }: Morceau, avance: number, tours: number, bloque: boolean) => {
    for (const c of membres) (c.setLinearDamping(avance), c.setAngularDamping(tours), c.lockRotations(bloque, false))
  }
  const aBouge = ({ membres, repere }: Morceau) =>
    releve(membres).some(([t, r], rang) => {
      const [t0, r0] = repere.poses[rang]!
      return Math.hypot(t.x - t0.x, t.y - t0.y, t.z - t0.z) > 0.015 || Math.abs(r.x * r0.x + r.y * r0.y + r.z * r0.z + r.w * r0.w) < Math.cos(RAD)
    })
  return {
    /** Les corps, par nom d'os meneur : leur `translation()` est la tête de l'os, leur `rotation()` ce dont il a tourné depuis le repos. */
    corps,
    /** Avance de dt secondes, par pas entiers. Une fois le corps figé, plus rien ne bouge. */
    avancer(dt: number) {
      for (reste = Math.min(reste + dt, 0.1); reste >= PAS_CHUTE && !figee; reste -= PAS_CHUTE) {
        monde.step()
        temps += PAS_CHUTE
        const touchent = portes()
        for (const m of morceaux) {
          if (m.repos) continue
          m.enLAir = touchent.has(m) ? 0 : m.enLAir + PAS_CHUTE
          if (m.enLAir <= EN_L_AIR) m.pose += PAS_CHUTE
          else if (m.pose) (m.pose = 0), freiner(m, ...LIBRE, false)
          if (m.pose > FREIN) {
            const frein = Math.exp(3 * (m.pose - FREIN))
            freiner(m, frein, 3 * frein, m.pose > FIN_DES_TOURS)
          }
          if (aBouge(m)) m.repere = { instant: temps, poses: releve(m.membres) }
          m.repos = (!m.enLAir && temps - m.repere.instant >= CALME) || m.pose >= DELAI_CHUTE
          if (m.repos) for (const c of m.membres) c.setEnabled(false) // il reste où il est pendant que les autres tombent
        }
        figee = morceaux.every((m) => m.repos) || temps >= FIN
      }
    },
    /** Vrai quand le corps ne bougera plus : il reste où il est. */
    get figee() {
      return figee
    },
    /** Secondes de chute écoulées. */
    get temps() {
      return temps
    },
    /** Les capsules là où elles sont, dans le monde, chacune avec l'os meneur de son corps. */
    formes(): (Forme & { os: string })[] {
      return description.corps.flatMap(({ os, formes }) => {
        const c = corps.get(os)!
        const [t, r] = [c.translation(), c.rotation()]
        const place = (p: Triplet) => new Vector3(...p).applyQuaternion(new Quaternion(r.x, r.y, r.z, r.w)).add(t).toArray() as Triplet
        return formes.map(({ a, b, rayon }) => ({ os, a: place(a), b: place(b), rayon }))
      })
    },
    liberer: () => monde.free(),
  }
}
export type Chute = ReturnType<typeof creerChute>
