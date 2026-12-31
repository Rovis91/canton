// Le crabe ficelé (#121), monté pièce par pièce (outils/blender/decor/objets_lagune.py) et mû ici : la partie dit où il est, ce qu'il prépare et ce qu'il a perdu.
// Rien de lui ne sort du volume que les balles touchent (CRABE, src/partie/lagune.ts), sauf ses pinces et ses pattes, que rien n'arrête.
import * as THREE from 'three'
import { CRABE, type CoupDuCrabe, type EtatCrabe } from '../partie/lagune.ts'

/** Une pince : son tour vers le dehors, sa levée, l'ouverture de son doigt (radians), et de combien elle s'avance (m). */
type Pince = [cap: number, levee: number, doigt: number, avance: number]
const REPOS: Pince = [-0.62, 0.02, 0.22, 0]
const LEVEE: Record<CoupDuCrabe, Pince> = { pince: [0.25, 0.75, 0.95, -0.5], masse: [0.05, 1.25, 0.15, -0.2], balayage: [1.35, 0.25, 0.1, 0], ecume: [0.55, 0.35, 0.7, -0.3], travee: [0.05, 1.45, 0.1, -0.2] }
const TOMBEE: Record<CoupDuCrabe, Pince> = { pince: [-0.12, -0.3, 0, 1.5], masse: [-0.1, -0.5, 0, 0.7], balayage: [-1.25, -0.2, 0, 0.9], ecume: [-0.2, 0.1, 0.2, 0], travee: [-0.05, -0.6, 0, 1.2] }
/** Secondes que dure ce qui suit un coup, et que dure la chute de son plastron. */
const [SUITE, BASCULE] = [0.55, 0.7]

export function creerCrabe(exemplaire: (nom: string) => THREE.Mesh, racine: THREE.Object3D) {
  const crabe = new THREE.Group()
  const corps = new THREE.Group().add(exemplaire('crabe-corps'))
  crabe.add(corps)
  crabe.visible = false
  racine.add(crabe)
  const pinces = [-1, 1].map((cote) => {
    const bras = new THREE.Group()
    const [main, doigt] = [exemplaire('crabe-pince'), new THREE.Group().add(exemplaire('crabe-doigt'))]
    doigt.position.set(0, 0.42, 1.5)
    bras.add(main, doigt)
    bras.position.set(cote * 2.1, 1.72, 2.2)
    bras.rotation.order = 'YXZ'
    corps.add(bras)
    return { cote, bras, doigt, pose: [...REPOS] as Pince }
  })
  const pattes = [-1, 1].flatMap((cote) =>
    [0, 1, 2, 3].map((k) => {
      const hanche = new THREE.Group()
      hanche.position.set(cote * 2.5, 1.38, 0.75 - 0.62 * k)
      hanche.rotation.order = 'YZX'
      const genou = new THREE.Group().add(exemplaire('crabe-tibia'))
      genou.position.x = 1.6
      hanche.add(exemplaire('crabe-cuisse'), genou)
      corps.add(hanche)
      return { cote, k, hanche, genou, cap: ((-28 + 20 * k) * cote * Math.PI) / 180 + (cote < 0 ? Math.PI : 0) }
    }),
  )
  // La partie compte sa droite à l'envers de x (`duCrabe`).
  const ficelles = CRABE.ficelles.map(([droite, haut, avant]) => {
    const f = exemplaire('crabe-ficelle')
    const groupe = new THREE.Group().add(f)
    groupe.position.set(-droite, haut, avant)
    if (avant < 1) groupe.rotation.y = Math.PI / 2
    corps.add(groupe)
    return { groupe, secousse: 0 }
  })
  const plastron = new THREE.Group().add(exemplaire('crabe-plastron'))
  plastron.position.set(0, 0.62, 1.62)
  plastron.scale.z = 2
  const ventre = exemplaire('crabe-ventre')
  const ventreAuRepos = ventre.scale.clone()
  ventre.position.set(...CRABE.ventre)
  ventre.position.z -= 0.15
  corps.add(plastron, ventre)

  let suite: { sorte: CoupDuCrabe; cote: number; t: number } | null = null
  let [t, ouvert, renverse, sonne, crispe] = [0, 0, 0, 0, 0]
  let dernier: EtatCrabe['coup'] = null
  return {
    crabe,
    /** Il a reçu cette balle : la ficelle touchée saute, ou son ventre se crispe. */
    toucher(ficelle?: number) {
      if (ficelle === undefined) crispe = 1
      else ficelles[ficelle]!.secousse = 1
    },
    /** Son coup tombe. */
    assener(sorte: CoupDuCrabe) {
      suite = { sorte, cote: dernier?.cote ?? 1, t: 0 }
    },
    remettre: () => void ([suite, ouvert, renverse] = [null, 0, 0]),
    image(etat: EtatCrabe | null, dt: number) {
      crabe.visible = etat !== null && etat.y > CRABE.fond + 0.3
      if (!etat || !crabe.visible) return
      t += dt
      if (etat.coup) dernier = etat.coup
      if (suite && (suite.t += dt) > SUITE) suite = null
      const mort = etat.etape === 'mort'
      sonne += ((etat.etape === 'etourdi' ? 1 : 0) - sonne) * (1 - Math.exp(-8 * dt))
      renverse = mort ? Math.min(1, renverse + dt / 0.9) : 0
      const nues = etat.ficelles.every((f) => f <= 0)
      ouvert = nues ? Math.min(1, ouvert + dt / BASCULE) : 0
      crabe.position.set(etat.x, etat.y, etat.z)
      crabe.rotation.y = etat.cap
      const { coup } = etat
      const arme = coup ? Math.min(1, coup.part * 1.25) ** 0.7 : 0
      const frappe = suite ? Math.sin(Math.PI * Math.min(1, suite.t / SUITE)) : 0
      // Mort, il lève les pinces et les pattes, frémit, et coule droit ; sonné, il tangue ; il se cabre avant de frapper et s'abat avec le coup.
      corps.rotation.set(-0.16 * arme + 0.2 * frappe + 0.05 * Math.sin(1.7 * t) + 0.14 * sonne * Math.sin(9 * t), 0, 0.035 * Math.sin(1.1 * t) + 0.2 * sonne * Math.sin(6.5 * t) + 0.05 * renverse * Math.sin(3 * t))
      corps.position.set(0, 0.1 * Math.sin(1.7 * t) + 0.35 * arme - 0.3 * frappe, 0.8 * frappe)
      for (const { cote, bras, doigt, pose } of pinces) {
        const sorte = coup?.sorte ?? suite?.sorte
        const sien = sorte && (sorte === 'masse' || sorte === 'ecume' || sorte === 'travee' || cote === (coup?.cote ?? suite!.cote))
        const but = mort ? [0.15, 1.35 + 0.08 * Math.sin(9 * t + cote), 0.9, 0] : sonne > 0.4 ? [0.3, -0.5, 0.5, 0] : sien ? (coup ? LEVEE : TOMBEE)[sorte] : REPOS
        for (let k = 0; k < 4; k++) pose[k]! += (but[k]! - pose[k]!) * (1 - Math.exp(-(suite && sien ? 22 : 6) * dt))
        const [cap, levee, pli, avance] = pose
        // Prête à partir, elle tremble : le coup se voit venir.
        const tremble = coup && sien && coup.part > 0.55 ? 0.035 * Math.sin(55 * t) : 0
        bras.rotation.set(-levee + tremble + 0.05 * Math.sin(2.1 * t + cote), cote * cap, 0)
        bras.position.set(cote * 2.1, 1.72, 2.2).addScaledVector(new THREE.Vector3(Math.sin(cote * cap), Math.sin(levee), Math.cos(cap)), avance)
        doigt.rotation.x = -pli - 0.12 * Math.max(0, Math.sin(2.7 * t + 2 * cote)) ** 3
      }
      for (const { cote, k, hanche, genou, cap } of pattes) {
        const pas = Math.sin(5 * t + 1.9 * k + cote)
        const frisson = 0.06 * renverse * Math.sin(23 * t + 2 * k + cote)
        hanche.rotation.set(0, cap + 0.05 * pas, 0.5 + 0.05 * pas + 0.75 * renverse + frisson + 0.25 * sonne * Math.sin(8 * t + k))
        genou.rotation.z = -0.28 - 0.07 * pas - 0.7 * renverse - frisson
      }
      for (const [i, f] of ficelles.entries()) {
        f.groupe.visible = etat.ficelles[i]! > 0
        f.secousse = Math.max(0, f.secousse - 5 * dt)
        f.groupe.scale.setScalar(1 + 0.22 * f.secousse)
      }
      plastron.rotation.x = 2.3 * ouvert ** 2
      crispe = Math.max(0, crispe - 4 * dt)
      ventre.visible = ouvert > 0
      ventre.scale.copy(ventreAuRepos).multiplyScalar((1 + 0.07 * Math.sin(5 * t) - 0.2 * crispe) * Math.min(1, 0.4 + ouvert))
    },
  }
}
