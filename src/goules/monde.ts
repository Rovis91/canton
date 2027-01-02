// Le monde physique de l'affichage : tous les morts et tous les débris y tombent, sur le décor et les uns sur les autres. La partie n'en
// sait rien : il ne décide d'aucun dégât ni d'aucun chemin (docs/recherche/bibliotheques.md, « Corps qui tombent »).
// Rapier 0.21.0, API lue dans ses types ; butées : même note et outils/essais/butee-rapier.mjs.
import RAPIER from '@dimforge/rapier3d-compat'
import { Quaternion, Vector3 } from 'three'
import { RAD, type Description, type Forme, type Pose, type Triplet } from './chute.ts'

export const PAS_CHUTE = 1 / 60
/** Au plus tant de pas par image : en retard, la chute ralentit au lieu de retarder l'image d'après. */
const PAS_PAR_IMAGE = 3
/** Un corps articulé ne s'endort pas seul (docs/recherche/bibliotheques.md, « Corps qui tombent »). Ces délais, en secondes, se comptent depuis qu'il porte sur quelque chose. */
interface Arret {
  /** Il est figé après ce temps sans bouger, et au plus tard à `delai`. */
  calme: number
  delai: number
  /**
   * À partir de cet instant le corps est freiné de plus en plus : coincé entre le sol et des butées qui se contredisent, un membre
   * gigotait sans fin (16 morts d'essai sur 72 allaient jusqu'au délai). Les butées restent : sans elles, le corps se vrille à terre.
   */
  frein: number
  /** À partir de cet instant plus rien ne tourne : le frein a déjà presque tout arrêté, seul un avant-bras roulait encore sur lui-même. */
  finDesTours: number
  /** Presque arrêté : sa `vitesse` (m/s). */
  lent: number
  /** Au-delà de ce temps d'appui, ce qui bouge encore ne s'affaisse plus : un membre gigote. */
  affaisse: number
}
/** Seul par terre, il ne vibre plus deux secondes après sa chute (porteur, 2027-01-02) : réglé sur soixante morts, le temps à gigoter y tombe de moitié. */
const SEUL: Arret = { calme: 0.2, delai: 2, frein: 0.5, finDesTours: 0.8, lent: 0.3, affaisse: 1.2 }
/** Mêlé à d'autres morts, il prend son temps : freiné trop tôt, un corps du tas resterait raide en travers. */
export const EN_TAS: Arret = { calme: 0.5, delai: 8, frein: 0.6, finDesTours: 1, lent: 0.12, affaisse: 4 }
/** Ce frein ne retient pas ce qui descend plus que cela : un corps dont l'appui se dérobe continue de tomber. */
const FREIN_DE_CHUTE = 2
/** Sans rien toucher pendant ce temps, il tombe : ni frein ni délai avant qu'il porte de nouveau. Un rebond est plus court. */
const EN_L_AIR = 0.15
/** Quoi qu'il arrive, même tombé hors du décor, il ne se calcule pas plus longtemps. */
const FIN = 15
/** Ce qui ralentit un corps qui tombe librement : ce qu'il avance, ce qu'il tourne. */
const LIBRE = [0.2, 1] as const
/** Les morts dont l'image est cuite (morts.ts) ne bougent plus et portent encore les autres : les derniers seulement. */
const SOCLES = 200
/** Le bassin plus haut que cela au-dessus du pied d'une construction (m) : le mort est couché sur elle, pas devant. */
const PERCHE = 0.5
/** Deux corps plus proches que cela (m, de bassin à bassin) peuvent se porter l'un l'autre. */
const VOISINS = 1.7
/** Ce qui ramène vers sa place un vivant renversé (m/s² par mètre d'écart) : le frottement du sol le retient à une vingtaine de centimètres. Valeur de goût. */
const RAPPEL = 22
/** La pente des escaliers : de combien un renversé peut être plus bas que sa place, par mètre d'écart. */
const PENTE_MAX = 0.5
const Y = new Vector3(0, 1, 0)

// Qui touche qui, 16 bits : le décor, ce qui est figé, les débris, puis un rang par corps qui tombe. Un corps touche tout sauf son
// propre rang : ses membres se traversent. Au-delà de 13 corps en l'air à la fois, deux partagent un rang et se traversent aussi, le
// temps de leur chute : en figer un d'office le laisserait en l'air.
const [DECOR, FIGE, DEBRIS, PREMIER_RANG, RANGS] = [1, 2, 4, 3, 13]
const groupes = (est: number, touche: number) => ((est << 16) | touche) >>> 0
const DU_DECOR = groupes(DECOR, 0xffff)
const DU_FIGE = groupes(FIGE, 0xffff & ~(DECOR | FIGE))
/** Un débris ne touche pas les autres : quatre-vingts en tas coûteraient plus que tout le reste. */
const DU_DEBRIS = groupes(DEBRIS, 0xffff & ~DEBRIS)
const duRang = (rang: number) => groupes(1 << (PREMIER_RANG + rang), 0xffff & ~(1 << (PREMIER_RANG + rang)))

let pret: Promise<void> | undefined
/** À attendre une fois avant le premier monde : le moteur physique se charge. */
export const preparerChute = () => (pret ??= RAPIER.init())

/** Un bloc du décor : son centre, la moitié de sa taille, son tour. */
export interface Solide {
  centre: Triplet
  demi: Triplet
  rotation: Pose['rotation']
}

export interface Chute {
  /** Les corps, par nom d'os meneur : leur `translation()` est la tête de l'os, leur `rotation()` ce dont il a tourné depuis le repos. */
  corps: Map<string, RAPIER.RigidBody>
  /** Vrai quand le corps ne bouge plus : il reste où il est, et porte les autres, jusqu'à ce qu'on le réveille. */
  readonly figee: boolean
  /** Secondes de chute écoulées. */
  readonly temps: number
  /** Les capsules là où elles sont, dans le monde, chacune avec l'os meneur de son corps. */
  formes(): (Forme & { os: string })[]
  /** Il bouge de nouveau, avec ces vitesses en plus, par os meneur (m/s). */
  reveiller(poussees?: Record<string, Triplet>): void
  /**
   * Tire tout le corps, sans le tordre, pour que son ventre reste près de ce point du sol, pendant dt secondes. Au bord d'un étage,
   * il ne tombe pas sans lui : plus il s'en éloigne, plus il peut descendre, comme sur un escalier.
   */
  attirer(la: { x: number; z: number; pieds: number }, dt: number): void
  /** Son image ne bougera plus : il porte encore les autres, et c'est tout. `tombe` : ce qui le portait s'en va, et il quitte le monde au lieu de rester en l'air. */
  abandonner(tombe?: () => void): void
  /** Il quitte le monde ; ceux qu'il portait tombent. */
  liberer(): void
}

/** Une planche, une brique : l'enveloppe de ces points. */
export interface Eclat {
  points: Float32Array
  position: Triplet
  rotation: Pose['rotation']
  vitesse: Triplet
  /** Ce qu'il tourne (rad/s). */
  tour: Triplet
}

type Morceau = { membres: RAPIER.RigidBody[]; pose: number; lent: number; enLAir: number; mele: boolean; repos: boolean; repere: { instant: number; poses: (readonly [RAPIER.Vector, RAPIER.Rotation])[] } }
interface Interne extends Chute {
  apresUnPas(): void
  bassin(): RAPIER.Vector
  readonly rang: number
}

// Immobile : aucun corps n'a bougé de plus de 1,5 cm ni tourné de plus de 2° depuis le repère, pris la dernière fois que l'un
// d'eux l'a fait. Les vitesses ne disent rien : une butée qui appuie contre le sol les fait trembler sans rien déplacer.
const relever = (membres: RAPIER.RigidBody[]) => membres.map((c) => [c.translation(), c.rotation()] as const)
const aBouge = ({ membres, repere }: Morceau) =>
  membres.some((c, rang) => {
    const [t, r, [t0, r0]] = [c.translation(), c.rotation(), repere.poses[rang]!]
    return Math.hypot(t.x - t0.x, t.y - t0.y, t.z - t0.z) > 0.015 || Math.abs(r.x * r0.x + r.y * r0.y + r.z * r0.z + r.w * r0.w) < Math.cos(RAD)
  })
/** Celle que la moitié de ses membres ne dépassent pas : un bras que les butées de son épaule font tournoyer n'empêche pas de freiner un corps déjà posé. */
const vitesse = ({ membres }: Morceau) => membres.map((c) => Math.hypot(...(Object.values(c.linvel()) as Triplet))).sort((a, b) => a - b)[Math.floor((membres.length - 1) / 2)]!
const freiner = ({ membres }: Morceau, avance: number, tours: number, bloque: boolean) => {
  for (const c of membres) (c.setLinearDamping(avance), c.setAngularDamping(tours), c.lockRotations(bloque, false))
}

/** `solides` : le décor, sol compris. */
export function creerMonde(solides: Solide[]) {
  const monde = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  monde.timestep = PAS_CHUTE
  // Huit itérations au lieu de quatre : les articulations s'écartent moins au choc. Quatre itérations internes au lieu
  // d'une : sur 48 chutes d'essai, 3 bougent encore au délai au lieu de 8 (butées et sol se disputent moins un membre).
  monde.numSolverIterations = 8
  monde.numInternalPgsIterations = 4
  const bloc = ({ centre, demi, rotation: [x, y, z, w] }: Solide) => monde.createCollider(RAPIER.ColliderDesc.cuboid(...demi).setTranslation(...centre).setRotation({ x, y, z, w }).setFriction(1).setCollisionGroups(DU_DECOR))
  for (const solide of solides) bloc(solide)

  const enChute = new Set<Interne>()
  const figees = new Set<Interne>()
  const socles: { membres: RAPIER.RigidBody[]; bassin: RAPIER.Vector; tombe: (() => void) | undefined }[] = []
  const debris: { corps: RAPIER.RigidBody; age: number }[] = []
  let reste = 0
  const suivis: ((proche: (la: RAPIER.Vector) => boolean) => void)[] = []

  /** Ceux qui s'appuient peut-être là se remettent à tomber. */
  const ebranler = (proche: (la: RAPIER.Vector) => boolean) => {
    for (const suivre of suivis) suivre(proche)
    for (const chute of [...figees]) if (figees.has(chute) && proche(chute.bassin())) chute.reveiller()
  }
  const aCote = ({ x, y, z }: RAPIER.Vector) => (b: RAPIER.Vector) => Math.hypot(b.x - x, b.y - y, b.z - z) < VOISINS

  /**
   * Fait tomber une goule depuis la pose où elle est, en mètres du monde (`aLaTaille`). `elan` : la vitesse qu'elle avait (m/s) ;
   * `poussees` : celle que lui ajoute ce qui la tue, par os meneur (`pousser` de coups.ts).
   * Un corps auquel il manque des articulations tombe en morceaux : chacun a son appui, son frein et son repos, sans quoi un bras
   * déjà posé au bord d'un étage arrêterait le tronc en l'air.
   */
  function tomber(description: Description, poses: Record<string, Pose>, elan: Triplet, poussees: Record<string, Triplet>): Chute {
    const corps = new Map<string, RAPIER.RigidBody>()
    const formes: RAPIER.Collider[] = []
    for (const { os, formes: siennes } of description.corps) {
      const { position, rotation: [x, y, z, w] } = poses[os]!
      const vitesse = elan.map((v, i) => v + (poussees[os]?.[i] ?? 0))
      const c = monde.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic().setTranslation(...position).setRotation({ x, y, z, w }).setLinvel(vitesse[0]!, vitesse[1]!, vitesse[2]!).setLinearDamping(LIBRE[0]).setAngularDamping(LIBRE[1]),
      )
      for (const { a, b, rayon } of siennes) {
        const [va, vb] = [new Vector3(...a), new Vector3(...b)]
        const demi = va.distanceTo(vb) / 2 - rayon
        // Une capsule couchée le long de l'os ; une boule quand l'os est plus court que large.
        const forme = demi > 0.005 ? RAPIER.ColliderDesc.capsule(demi, rayon).setRotation(new Quaternion().setFromUnitVectors(Y, vb.clone().sub(va).normalize())) : RAPIER.ColliderDesc.ball(rayon)
        const milieu = va.add(vb).multiplyScalar(0.5)
        formes.push(monde.createCollider(forme.setTranslation(milieu.x, milieu.y, milieu.z).setFriction(0.5).setDensity(1000), c))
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

    /** Les os que des articulations tiennent ensemble : un seul morceau, sauf membre arraché. Les parents d'abord. */
    const meneurs = new Map<string, string>()
    for (const { os } of description.corps) {
      const lien = description.articulations.find((a) => a.os === os)
      meneurs.set(os, lien ? meneurs.get(lien.parent)! : os)
    }
    const morceaux: Morceau[] = [...new Set(meneurs.values())].map((meneur) => {
      const membres = [...corps].filter(([os]) => meneurs.get(os) === meneur).map(([, c]) => c)
      // `pose` : depuis quand il porte sur quelque chose ; `lent` : dont le temps passé presque arrêté ; `enLAir` : depuis quand il ne touche plus rien (s) ; `mele` : il a touché un autre mort.
      return { membres, pose: 0, lent: 0, enLAir: 0, mele: false, repos: false, repere: { instant: 0, poses: relever(membres) } }
    })
    const duMembre = new Map(morceaux.flatMap((m) => m.membres.map((c) => [c.handle, m] as const)))
    const [milieu, tous] = [corps.get('bassin') ?? [...corps.values()][0]!, [...corps.values()]]
    let [temps, debut, rang, parti] = [0, 0, 0, false]

    /** Ce que chaque morceau touche : 1, quelque chose ; 2, ce qui ne bouge pas. */
    function appuis() {
      const touche = new Map<Morceau, number>()
      for (const forme of formes) {
        const morceau = duMembre.get(forme.parent()!.handle)!
        if (morceau.repos || (morceau.mele && touche.get(morceau) === 2)) continue
        monde.contactPairsWith(forme, (autre) => {
          const fixe = !autre.parent()?.isDynamic()
          if (morceau.mele && (touche.get(morceau) === 2 || (!fixe && touche.has(morceau)))) return
          monde.contactPair(forme, autre, (contact) => {
            if (contact.numContacts() === 0) return
            if (touche.get(morceau) !== 2) touche.set(morceau, fixe ? 2 : 1)
            morceau.mele ||= !!autre.parent() // le décor n'a pas de corps, un mort arrêté si
          })
        })
      }
      return touche
    }
    const habiller = (groupe: number, morceau?: Morceau) => {
      for (const forme of formes) if (!morceau || duMembre.get(forme.parent()!.handle) === morceau) forme.setCollisionGroups(groupe)
    }
    function partir() {
      // Le rang le moins pris.
      const pris = [...enChute].map((c) => c.rang)
      rang = Array.from({ length: RANGS }, (_, r) => [pris.filter((p) => p === r).length, r] as const).sort(([a, ra], [b, rb]) => a - b || ra - rb)[0]![1]
      habiller(duRang(rang))
      figees.delete(chute)
      enChute.add(chute)
    }

    const chute: Interne = {
      corps,
      get rang() {
        return rang
      },
      bassin: () => milieu.translation(),
      apresUnPas() {
        temps += PAS_CHUTE
        const touche = appuis()
        for (const m of morceaux) {
          if (m.repos) continue
          m.enLAir = touche.has(m) ? 0 : m.enLAir + PAS_CHUTE
          if (m.enLAir <= EN_L_AIR) m.pose += PAS_CHUTE
          else if (m.pose) (m.pose = m.lent = 0), freiner(m, ...LIBRE, false)
          const arret = m.mele ? EN_TAS : SEUL
          // Tant qu'il s'affaisse, rien ne le retient : freiné trop tôt, il resterait raide en travers du tas.
          if (m.pose) m.lent = Math.max(0, m.lent + (vitesse(m) < arret.lent || m.pose > arret.affaisse ? PAS_CHUTE : -PAS_CHUTE))
          if (m.lent > arret.frein) {
            const frein = Math.exp(3 * (m.lent - arret.frein))
            freiner(m, Math.min(frein, FREIN_DE_CHUTE), 3 * frein, m.lent > arret.finDesTours)
          }
          if (aBouge(m)) m.repere = { instant: temps, poses: relever(m.membres) }
          // Posé sur un corps qui tombe encore, il attend que l'autre s'arrête.
          m.repos = (touche.get(m) === 2 && (temps - m.repere.instant >= arret.calme || m.pose >= arret.delai)) || temps - debut >= FIN
          if (!m.repos) continue
          for (const c of m.membres) c.setBodyType(RAPIER.RigidBodyType.Fixed, false) // il reste où il est, et porte les autres
          habiller(DU_FIGE, m)
        }
        if (morceaux.every((m) => m.repos)) (enChute.delete(chute), figees.add(chute))
      },
      get figee() {
        return !enChute.has(chute)
      },
      get temps() {
        return temps
      },
      formes() {
        return description.corps.flatMap(({ os, formes: siennes }) => {
          const c = corps.get(os)!
          const [t, r] = [c.translation(), c.rotation()]
          const place = (p: Triplet) => new Vector3(...p).applyQuaternion(new Quaternion(r.x, r.y, r.z, r.w)).add(t).toArray() as Triplet
          return siennes.map(({ a, b, rayon }) => ({ os, a: place(a), b: place(b), rayon }))
        })
      },
      reveiller(vitesses = {}) {
        if (parti) return
        for (const [os, c] of corps) {
          c.setBodyType(RAPIER.RigidBodyType.Dynamic, true)
          const [v, plus] = [c.linvel(), vitesses[os]]
          if (plus) c.setLinvel({ x: v.x + plus[0], y: v.y + plus[1], z: v.z + plus[2] }, true)
        }
        debut = temps
        // Ce qui s'appuyait sur lui, et sur ceux-là, tombe avec lui.
        if (figees.delete(chute)) ebranler(aCote(milieu.translation()))
        for (const m of morceaux) {
          freiner(m, ...LIBRE, false)
          Object.assign(m, { pose: 0, lent: 0, enLAir: 0, mele: false, repos: false, repere: { instant: temps, poses: relever(m.membres) } })
        }
        partir()
      },
      attirer({ x, z, pieds }, dt) {
        if (!enChute.has(chute)) return
        const la = (corps.get('ventre') ?? milieu).translation()
        const [dx, dz] = [x - la.x, z - la.z]
        // Au-delà d'un mètre, pas plus fort : il glisse vers sa place, il n'y vole pas.
        const force = (RAPPEL * dt) / Math.max(1, Math.hypot(dx, dz))
        for (const c of tous) {
          const [v, ici] = [c.linvel(), c.translation()]
          const manque = pieds - PENTE_MAX * Math.hypot(ici.x - x, ici.z - z) - ici.y
          c.setLinvel({ x: v.x + dx * force, y: manque > 0 ? Math.max(v.y, Math.min(4, 10 * manque)) : v.y, z: v.z + dz * force }, true)
        }
      },
      abandonner(tombe) {
        if (parti) return
        parti = true
        enChute.delete(chute)
        figees.delete(chute)
        socles.push({ membres: tous, bassin: milieu.translation(), tombe })
        // Le plus ancien ne porte plus personne, mais s'en va toujours avec ce qui le porte.
        const vieux = socles.at(-SOCLES - 1)
        if (vieux) for (const c of vieux.membres.splice(0)) monde.removeRigidBody(c)
      },
      liberer() {
        if (parti) return
        parti = true
        const la = milieu.translation()
        for (const c of tous) monde.removeRigidBody(c)
        enChute.delete(chute)
        figees.delete(chute)
        ebranler(aCote(la))
      },
    }
    partir()
    return chute
  }

  return {
    tomber,
    /** Vrai si rien du décor ne sépare ces deux points : un mur arrête un souffle. */
    libre(de: Triplet, vers: Triplet) {
      const [x, y, z] = de.map((v, i) => vers[i]! - v) as Triplet
      // Les derniers dix centimètres ne comptent pas : le sol où il gît le cacherait.
      const loin = Math.hypot(x, y, z) || 1e-6
      return !monde.castRay(new RAPIER.Ray({ x: de[0], y: de[1], z: de[2] }, { x, y, z }), Math.max(0, 1 - 0.1 / loin), true, undefined, groupes(0xffff, DECOR))
    },
    /** À prévenir quand un appui s'en va, avec ce qui dit si un point est assez près pour en dépendre : les débris arrêtés ne sont plus dans ce monde. */
    suivre: (faire: (typeof suivis)[number]) => void suivis.push(faire),
    /** Ce qui se dresse dans le décor pendant la partie ; rend de quoi l'ôter : ce qui s'y appuyait tombe. */
    dresser(solide: Solide): () => void {
      const forme = bloc(solide)
      const [{ centre }, loin] = [solide, Math.hypot(...solide.demi) + 1]
      return () => {
        monde.removeCollider(forme, false)
        // Un mort cuit ne sait plus tomber : couché dessus, il disparaît dans la poussière avec ce qui le portait.
        const [qx, qy, qz, qw] = solide.rotation
        const tour = new Quaternion(-qx, -qy, -qz, qw)
        for (const socle of [...socles]) {
          const { x, y, z } = new Vector3().copy(socle.bassin).sub(new Vector3(...centre)).applyQuaternion(tour)
          if (!socle.tombe || Math.abs(x) > solide.demi[0] + 0.2 || Math.abs(z) > solide.demi[2] + 0.2 || y < PERCHE - solide.demi[1]) continue
          // À l'étage au-dessus, c'est son plancher qui le porte.
          if (y > solide.demi[1] && monde.castRay(new RAPIER.Ray(socle.bassin, { x: 0, y: -1, z: 0 }), y - solide.demi[1], true, undefined, groupes(0xffff, DECOR))) continue
          socles.splice(socles.indexOf(socle), 1)
          for (const c of socle.membres) monde.removeRigidBody(c)
          socle.tombe?.()
        }
        ebranler((b) => Math.hypot(b.x - centre[0], b.y - centre[1], b.z - centre[2]) < loin)
      }
    },
    /** Lance un éclat ; il rebondit, roule et s'arrête. À `oter` quand son image n'a plus à bouger. Rend null si ces points n'ont pas de volume. */
    jeter({ points, position, rotation: [x, y, z, w], vitesse, tour }: Eclat) {
      const corps = monde.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic().setTranslation(...position).setRotation({ x, y, z, w }).setLinvel(...vitesse).setAngvel({ x: tour[0], y: tour[1], z: tour[2] }).setLinearDamping(0.1).setAngularDamping(0.6),
      )
      try {
        monde.createCollider(RAPIER.ColliderDesc.convexHull(points)!.setDensity(600).setRestitution(0.3).setFriction(0.8).setCollisionGroups(DU_DEBRIS), corps)
      } catch {
        monde.removeRigidBody(corps) // une lame plate : Rapier n'en fait pas d'enveloppe, et ne le dit qu'ici
        return null
      }
      const lui = { corps, age: 0 }
      debris.push(lui)
      return {
        corps,
        get age() {
          return lui.age
        },
        /** Il repart avec cette vitesse, comme s'il venait de naître. */
        relancer([x, y, z]: Triplet) {
          corps.setLinvel({ x, y, z }, true)
          lui.age = 0
        },
        oter() {
          const la = debris.indexOf(lui)
          if (la < 0) return
          debris.splice(la, 1)
          monde.removeRigidBody(corps)
        },
      }
    },
    /** Avance de dt secondes, par pas entiers. Rien ne bouge : rien ne se calcule. */
    avancer(dt: number) {
      if (!enChute.size && !debris.length) return void (reste = 0)
      for (reste = Math.min(reste + dt, PAS_PAR_IMAGE * PAS_CHUTE + 1e-9); reste >= PAS_CHUTE; reste -= PAS_CHUTE) {
        monde.step()
        for (const chute of [...enChute]) chute.apresUnPas()
        for (const d of debris) d.age += PAS_CHUTE
      }
    },
    /** Une autre partie commence : plus un corps, plus un éclat ; le décor reste. */
    vider() {
      for (const chute of [...enChute, ...figees]) chute.abandonner()
      for (const { membres } of socles.splice(0)) for (const c of membres) monde.removeRigidBody(c)
      for (const { corps } of debris.splice(0)) monde.removeRigidBody(corps)
    },
    /** Combien tombent, sont figés et peuvent se réveiller, ne sont plus qu'un appui ; combien d'éclats bougent. */
    compte: () => ({ enChute: enChute.size, figees: figees.size, socles: socles.filter((s) => s.membres.length).length, debris: debris.length }),
    liberer: () => monde.free(),
  }
}
export type Monde = ReturnType<typeof creerMonde>
export type Debris = NonNullable<ReturnType<Monde['jeter']>>

/** Une chute seule dans son monde, pour l'essayer ; sans `solides`, un sol plat. */
export function creerChute(description: Description, poses: Record<string, Pose>, elan: Triplet, poussees: Record<string, Triplet>, solides: Solide[] = [{ centre: [0, -0.5, 0], demi: [50, 0.5, 50], rotation: [0, 0, 0, 1] }]) {
  const monde = creerMonde(solides)
  const chute = monde.tomber(description, poses, elan, poussees)
  return Object.assign(chute, { avancer: monde.avancer, liberer: monde.liberer })
}
export type ChuteSeule = ReturnType<typeof creerChute>
