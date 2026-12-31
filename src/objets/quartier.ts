// Le quartier dans une scène : il charge ce que Blender a fabriqué et le pose. Chaque modèle n'est téléchargé qu'une fois ; tout le quartier
// part en un seul lot, où la carte graphique ne reçoit que ce qui est dans l'image. Il ne crée ni moteur, ni caméra, ni boucle : la page des
// objets (affichage.ts) et le jeu (brancher.ts) s'en servent de la même façon. Sources : docs/recherche/bibliotheques.md, « three ».
// three 0.188, https://threejs.org/docs/pages/BatchedMesh.html
import * as THREE from 'three'
import type { Quartier, Trio } from './donnees.ts'
import urlLumiereQuartier from './modeles/lumiere.webp'
import urlLumiereVillage from './modeles/village-lumiere.webp'
import urlPapiers from './modeles/papiers.webp'
import urlSang from './modeles/sang.webp'
import { ChargeurDeModeles } from './glb.ts'
import urlVues from './modeles/vues.bin?url'
import urlModeleQuartier from './modeles/quartier.glb?url'
import urlSondesQuartier from './modeles/sondes.webp'
import urlModeleVillage from './modeles/village.glb?url'
import urlSondesVillage from './modeles/village-sondes.webp'
import urlLumiereTemple from './modeles/temple-lumiere.webp'
import urlModeleTemple from './modeles/temple.glb?url'
import urlSondesTemple from './modeles/temple-sondes.webp'
import { RIZIERE, RIZIERES } from '../partie/temple.ts'
import { SHADER, TEMPLE, VILLAGE } from '../style/ambiance.ts'
import { chargerCouches, chargerLumiere, chargerPapiers, chargerSondes, mesurerJour } from '../style/images.ts'
import { BOITE_AVANT, BOITE_REFLET, SOLEIL, creerAplat, creerCiel, creerEau, creerMatiere, creerPluie, creerRayon, dessinerZones, habituer, reglages } from '../style/matiere.ts'
import { caseDe, chargerVues } from './vues.ts'

/** Le décor de cette page : le quartier, le village flottant (niveau 2) ou le temple (niveau 3). Les autres ne sont pas téléchargés. */
export const QUARTIER = (VILLAGE ? await import('./modeles/village.json') : TEMPLE ? await import('./modeles/temple.json') : await import('./modeles/quartier.json')).default as unknown as Quartier
export const URL_MODELE = VILLAGE ? urlModeleVillage : TEMPLE ? urlModeleTemple : urlModeleQuartier
const [urlLumiere, urlSondes] = VILLAGE ? [urlLumiereVillage, urlSondesVillage] : TEMPLE ? [urlLumiereTemple, urlSondesTemple] : [urlLumiereQuartier, urlSondesQuartier]
const HORIZON = VILLAGE ? new THREE.Color(0.86, 0.60, 0.42) : TEMPLE ? new THREE.Color(0.075, 0.105, 0.175) : new THREE.Color(0.4, 0.44, 0.375)
/** Le jour qui se lève sur le temple : l'horizon tiédit, et toute l'image s'éclaircit d'autant de fois. */
const AUBE = { horizon: new THREE.Color(0.62, 0.42, 0.30), clair: 1.1, duree: 25 }
const NUIT = HORIZON.clone()
/** Un objet n'est plus dessiné au-delà de ce nombre de fois son rayon : il ferait moins de dix points à l'écran. En réduit, moins de vingt. */
const PORTEE = { entiere: 90, reduite: 45 }
/** On refait la photographie des reflets à cette distance de la précédente, en mètres. */
const PAS_REFLET = 14
/** Le temps que la nouvelle photographie met à remplacer l'ancienne, en secondes : d'un coup, l'eau et le sol changeaient sous les yeux du porteur. */
const FONDU_REFLET = 1.2

/** Le réglage de l'image, lu à chaque image : `reduite` allège le lointain, la pluie, les reflets, la gravure et les matières vues de biais pour une carte graphique lente. */
export const qualite = { reduite: false }

const v = (p: readonly number[]) => new THREE.Vector3(...(p as Trio))
export const pasUv = ({ scene }: { scene: THREE.Object3D }) => (scene.userData as { pasUv: number }).pasUv
/** Le maillage de ce nom dans un fichier, ou une erreur claire. */
export function trouver({ scene }: { scene: THREE.Object3D }, nom: string) {
  const m = scene.getObjectByName(nom) as THREE.Mesh | undefined
  if (!m?.isMesh) throw new Error(`modèle « ${nom} » introuvable`)
  return m
}

type Commun = Awaited<ReturnType<typeof chargerCouches>> & { sondes: Awaited<ReturnType<typeof chargerSondes>> }
let commun: Promise<Commun> | undefined
/** Les matières, la lumière des lieux et le sang, chargés une seule fois pour le décor, les armes et les goules : tout ce que demande `creerMatiere`. */
export const chargerCommun = (moteur: THREE.WebGLRenderer) =>
  (commun ??= Promise.all([chargerCouches(Math.min(4, moteur.capabilities.getMaxAnisotropy())), chargerSondes(urlSondes, QUARTIER.sondes), chargerPapiers(urlSang)]).then(([c, sondes, sang]) => ((reglages.sang.value = sang), { ...c, sondes })))

type Pose = [number, number, number, number, number, number, number, number, number, number, number, number, number]

/** scene : la scène, ou le groupe qui y entrera ; les reflets ne photographient que ce qu'il contient de fixe. */
export async function creerQuartier(moteur: THREE.WebGLRenderer, scene: THREE.Object3D) {
  const [{ couches, moyennes, sondes }, decor, lumiere, papiers, voit] = await Promise.all([chargerCommun(moteur), new ChargeurDeModeles().loadAsync(URL_MODELE), chargerLumiere(urlLumiere), chargerPapiers(urlPapiers), VILLAGE || TEMPLE ? null : chargerVues(urlVues)]) // au village, tout est ouvert : presque rien ne se cache

  // --- Le quartier : un lot pour tout, un second pour les papiers et les peintures murales ----------------------------------------------------------------------------------------------------
  const noms = Object.keys(QUARTIER.objets)
  const modeles = noms.map((nom) => {
    const m = trouver(decor, nom)
    m.geometry.computeBoundingBox()
    return m
  })
  const large = 1024
  const haut = Math.ceil(QUARTIER.poses.length / (large / 2))
  const tablePoses = new THREE.DataTexture(new Float32Array(large * haut * 4), large, haut, THREE.RGBAFormat, THREE.FloatType)
  const colles = new Set(QUARTIER.poses.slice(QUARTIER.papiers).map((p) => p[0]!))
  const creerLot = (n: number, siens: THREE.BufferGeometry[]) => new THREE.BatchedMesh(Math.max(1, n), siens.reduce((s, g) => s + g.getAttribute('position').count, 0), siens.reduce((s, g) => s + g.index!.count, 0))
  const formes = (colle: boolean) => modeles.filter((_, i) => colles.has(i) === colle).map((m) => m.geometry)
  const lot = creerLot(QUARTIER.papiers, formes(false))
  const affiches = creerLot(QUARTIER.poses.length - QUARTIER.papiers, formes(true))
  const rangs = modeles.map((m, i) => (colles.has(i) ? affiches : lot).addGeometry(m.geometry))
  const spheres: THREE.Sphere[] = []
  const toits: { x: [number, number]; z: [number, number]; y: number }[] = []
  const aretes: number[] = []
  const boite = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)).getAttribute('position')
  const [m4, tour, point] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3()]
  for (const [i, [objet, x, y, z, cap, ex, ey, ez, teinte, ...rect]] of (QUARTIER.poses as Pose[]).entries()) {
    const modele = modeles[objet]!
    m4.compose(new THREE.Vector3(x, y, z), tour.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, THREE.MathUtils.degToRad(cap)), new THREE.Vector3(ex, ey, ez))
    for (const { centre, taille } of QUARTIER.objets[noms[objet]!]!.volumes)
      for (let k = 0; k < boite.count; k++) aretes.push(...point.fromBufferAttribute(boite, k).multiply(v(taille)).add(v(centre)).applyMatrix4(m4).toArray())
    m4.scale(modele.scale) // les modèles sont en entiers : l'échelle du nœud les remet en mètres
    const sien = i < QUARTIER.papiers ? lot : affiches
    sien.setMatrixAt(sien.addInstance(rangs[objet]!), m4)
    ;(tablePoses.image.data as Float32Array).set([...rect, teinte, 0, 0, 0], i * 8)
    const b = modele.geometry.boundingBox!.clone().applyMatrix4(m4)
    spheres.push(b.getBoundingSphere(new THREE.Sphere()))
    if (/^(toit(-latte)?|plancher-.|terrasse)$/.test(noms[objet]!)) toits.push({ x: [b.min.x, b.max.x], z: [b.min.z, b.max.z], y: b.max.y })
  }
  tablePoses.needsUpdate = true
  const zones = dessinerZones(QUARTIER.zones, toits)
  lot.material = creerMatiere(couches, moyennes, { lumiere, pasUv: pasUv(decor), decor: { poses: tablePoses, zones } })
  affiches.material = creerMatiere(couches, moyennes, { lumiere, pasUv: pasUv(decor), decor: { poses: tablePoses, zones, papiers: { image: papiers, premier: QUARTIER.papiers } } })
  /** Les volumes simples, en traits, pour la page des objets. */
  const volumes = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(aretes, 3)), new THREE.LineBasicMaterial({ color: 0xe8833a }))
  volumes.visible = false

  // --- Autour du quartier : le ciel, le canal, l'autre rive, le reste de la ville ------------------------------------------------------
  const ciel = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), creerCiel(couches, HORIZON))
  ciel.frustumCulled = false
  ciel.renderOrder = 1 // après le décor : on ne peint le ciel que là où il se voit
  const eau = new THREE.Mesh(VILLAGE ? new THREE.PlaneGeometry(1200, 1200).rotateX(-Math.PI / 2).translate(86, -0.55, 62) : TEMPLE ? new THREE.PlaneGeometry(1200, 44).rotateX(-Math.PI / 2).translate(50, -0.55, 236) : new THREE.PlaneGeometry(420, 122).rotateX(-Math.PI / 2).translate(60, -0.8, -59), creerEau(couches, HORIZON))
  /** Les rizières du temple. */
  const etangs = !TEMPLE ? [] : RIZIERES.map(([[x0, x1], [z0, z1]]) => new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, RIZIERE, (z0 + z1) / 2), eau.material))
  const terre = new THREE.Mesh(new THREE.PlaneGeometry(420, 210).rotateX(-Math.PI / 2).translate(60, -0.45, 107), creerAplat(new THREE.Color(0.10, 0.115, 0.09), HORIZON, 85, 170))
  terre.visible = !VILLAGE && !TEMPLE
  const masses = (n: number, debut: number, fin: number, poser: (i: number, h: (k: number) => number) => [Trio, Trio], forme: THREE.BufferGeometry = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)) => {
    const aplat = creerAplat(new THREE.Color(0.09, 0.115, 0.1), HORIZON, debut, fin)
    aplat.vertexShader = aplat.vertexShader.replace('vec4(position', 'instanceMatrix * vec4(position')
    const lot = new THREE.InstancedMesh(forme, aplat, n)
    for (let i = 0; i < n; i++) {
      const [taille, place] = poser(i, (k) => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1)
      lot.setMatrixAt(i, m4.makeScale(...taille).setPosition(...place))
    }
    return lot
  }
  // L'autre rive, à peine devinée : des masses basses, aucun détail, et le pylône qui tient l'autre bout du câble (objets.py, cable).
  /** Autour du temple : des pitons de calcaire dans la brume, au-delà du canal et derrière la colline. */
  const piton = () => {
    const forme = new THREE.IcosahedronGeometry(0.5, 9).translate(0, 0.1, 0)
    const p = forme.getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
      const bosse = 1 + 0.16 * Math.sin(9 * x + 4 * y) * Math.sin(8 * z + 3) + 0.10 * Math.sin(21 * y + 9 * x) * Math.sin(17 * z)
      p.setXYZ(i, x * bosse, Math.sign(y) * Math.abs(y * 1.7) ** 0.8, z * bosse)
    }
    return forme
  }
  const pitons = () =>
    masses(46, 100, 520, (i, h) => {
      if (i > 33) return [[60 + 20 * h(3), 24 + 14 * h(4), 46 + 20 * h(5)], [i % 2 ? -62 - 9 * h(1) : 162 + 9 * h(1), 1, (i - 34) * 14 + 70]]
      const [angle, loin] = [0.12 + (i / 34) * 2.9, 250 + 60 * (i % 3) + 50 * h(2)]
      return [[34 + 46 * h(3), 22 + 58 * h(4) ** 2 + 12 * (i % 3), 30 + 40 * h(5)], [50 + loin * Math.cos(angle), -2, 90 + loin * Math.sin(angle)]]
    }, piton())
  const rive = VILLAGE ? new THREE.Group() : TEMPLE ? pitons() : masses(37, 60, 175, (i, h) =>
    i === 0 ? [[1.8, 15.6, 6], [64, -0.8, -72.9]] : i < 4 ? [[150, 3.4, 6], [i * 110 - 160, -0.8, -80]] : [[5 + 9 * h(1), 5 + 7 * h(2) + (h(3) > 0.85 ? 7 : 0), 6], [-90 + (i - 4) * 9 + 4 * h(4), -0.8, -78 - 8 * h(5)]])
  // La ville derrière les maisons closes, sur les trois autres côtés, pour que le quartier ne flotte pas dans le vide.
  const ville = TEMPLE ? masses(56, 40, 210, (i, h) => {
    // Au nord, la ville morte d'où ils viennent tous.
    const [rang, k] = [Math.floor(i / 14), i % 14]
    return [[8 + 7 * h(1), 9 + 7 * h(2) + 5 * rang + (h(3) > 0.85 ? 10 : 0), 9], [-42 + 14 * k + 5 * h(4), -0.5, -14 - 15 * rang - 5 * h(5)]]
  }) : VILLAGE ? masses(90, 30, 210, (i, h) => [[9 + 9 * h(1), 9 + 8 * h(2) + (h(3) > 0.8 ? 9 : 0) + 0.12 * i / 3, 8 + 8 * h(5)], [-32 - 15 * (i % 3) - 5 * h(4), -0.6, -130 + Math.floor(i / 3) * 13 + 4 * h(6)]]) : masses(66, 70, 150, (i, h) => {
    const [cote, k] = [i % 3, Math.floor(i / 3)]
    const [long, loin] = [(cote === 1 ? -14 : 0) + k * (cote === 1 ? 7 : 5.8) + 2 * h(3), 13 + 14 * h(4)]
    const place: Trio = cote === 0 ? [-loin, -0.3, long + 3] : cote === 1 ? [long, -0.3, 116 + loin] : [120 + loin, -0.3, long + 3]
    return [[5 + 5 * h(1), 7 + 6 * h(2), 5 + 5 * h(5)], place]
  })

  // La pluie : chaque trait a deux bouts, semés dans une boîte qui suit l'œil.
  const TRAITS = 1500
  const gouttes: number[] = []
  let graine = 7
  const hasard = () => ((graine = (graine * 16807) % 2147483647) - 1) / 2147483646
  for (let i = 0; i < TRAITS; i++) {
    const p = [28 * hasard(), 14 * hasard(), 28 * hasard()]
    gouttes.push(...p, ...p)
  }
  const pluie = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(gouttes, 3)).setAttribute('bout', new THREE.Float32BufferAttribute(gouttes.map((_, i) => i % 2).slice(0, TRAITS * 2), 1)),
    creerPluie(zones),
  )
  pluie.frustumCulled = false
  pluie.renderOrder = 2
  // Le soleil qui entre par les trous et les baies, visible dans la poussière.
  const soleil = SOLEIL
  const rayons = new THREE.InstancedMesh(new THREE.BoxGeometry(2, 2, 1).translate(0, 0, 0.5), creerRayon(), QUARTIER.rayons.length)
  for (const [i, [x, y, z, ux, uy, uz, wx, wy, wz, long, force, sol]] of (QUARTIER.rayons as [number, number, number, number, number, number, number, number, number, number, number, number][]).entries()) {
    const [u, w, d] = [new THREE.Vector3(ux, uy, uz), new THREE.Vector3(wx, wy, wz), soleil.clone().negate()]
    if (u.clone().cross(w).dot(d) < 0) u.negate() // sinon le volume est retourné comme un gant, et ses faces avec
    rayons.setMatrixAt(i, m4.makeBasis(u, w, d).setPosition(x, y, z))
    rayons.setColorAt(i, new THREE.Color(force, long, sol))
  }
  rayons.frustumCulled = false
  rayons.renderOrder = 2
  /** Ce qui se reflète dans l'eau et les dalles : ce qui ne bouge jamais. */
  const fixes = new Set<THREE.Object3D>([lot, affiches, ciel, eau, ...etangs, terre, rive, ville])
  for (const o of fixes) {
    o.matrixAutoUpdate = false
    o.updateMatrix()
  }
  scene.add(...fixes, volumes, pluie, rayons)

  // --- La photographie que reflètent l'eau et les dalles : une face du cube par image, dans une seconde image échangée à la fin ----------------
  const cube = () => new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
  let [devant, derriere] = [cube(), cube()]
  const photographe = new THREE.CubeCamera(0.1, VILLAGE || TEMPLE ? 600 : 250, derriere)
  let face = -1
  function photographierUneFace() {
    if (photographe.coordinateSystem !== moteur.coordinateSystem) {
      photographe.coordinateSystem = moteur.coordinateSystem
      photographe.updateCoordinateSystem()
    }
    photographe.updateMatrixWorld()
    const caches = scene.children.filter((o) => o.visible && !fixes.has(o))
    const [teinte, lampe, lueur, ouvert, traits, sortie] = [reglages.vert.value, reglages.lampe.value, reglages.lueur.value.w, reglages.oeil.value, reglages.gravure.value, moteur.getRenderTarget()]
    reglages.lampe.value = reglages.lueur.value.w = 0
    reglages.oeil.value = 1 // comme la teinte : l'œil ne s'ouvre qu'une fois, à l'affichage
    reglages.gravure.value = 0 // un reflet n'est pas gravé
    reglages.vert.value = 0 // la teinte s'applique une seule fois, à l'affichage
    for (const o of caches) o.visible = false
    derriere.texture.mipmapsAutoUpdate = face === 5 // les étages flous, une fois les six faces faites
    moteur.setRenderTarget(derriere, face)
    moteur.render(scene, photographe.children[face] as THREE.PerspectiveCamera)
    moteur.setRenderTarget(sortie)
    for (const o of caches) o.visible = true
    reglages.vert.value = teinte
    reglages.lampe.value = lampe
    reglages.lueur.value.w = lueur
    reglages.oeil.value = ouvert
    reglages.gravure.value = traits
    if (++face < 6) return
    face = -1
    ;[devant, derriere] = [derriere, devant]
    const { oeil, min, max } = BOITE_REFLET
    BOITE_AVANT.oeil.copy(oeil)
    BOITE_AVANT.min.copy(min)
    BOITE_AVANT.max.copy(max)
    reglages.refletAvant.value = reglages.reflet.value
    // Après un saut (« Rejouer »), l'ancienne montre un autre bout du quartier : on ne la fond pas.
    reglages.fonduReflet.value = reglages.reflet.value && BOITE_AVANT.oeil.distanceTo(photographe.position) < 2 * PAS_REFLET ? 0 : 1
    if (reglages.fonduReflet.value) reglages.refletAvant.value = null
    oeil.copy(photographe.position)
    min.set(oeil.x - 18, -1.5, oeil.z - 18)
    max.set(oeil.x + 18, Math.max(13, oeil.y + 6), oeil.z + 18)
    reglages.reflet.value = devant.texture as THREE.CubeTexture
  }
  function finirFondu() {
    reglages.fonduReflet.value = 1
    reglages.refletAvant.value = null
  }
  /** Prend la photographie depuis ce point, tout de suite (une seule fois, au chargement) ou une face par image. */
  function photographier(oeil: THREE.Vector3, toutDeSuite = false) {
    finirFondu() // on dessine dans l'ancienne : rien ne doit plus la lire
    photographe.position.copy(oeil)
    face = 0
    if (!toutDeSuite) return
    while (face >= 0) photographierUneFace()
    finirFondu()
  }

  /** Ne garde que ce qui se voit d'ici (vues.ts) et n'est pas trop loin pour sa taille : relu quand l'œil change de case ou a bougé de deux mètres. */
  const vuDe = new THREE.Vector3(1e6, 0, 0)
  let portee = 0
  let ou = -1
  /** Les poses de ce qui a été détruit pendant la partie. */
  const cachees = new Set<number>()
  function trier(oeil: THREE.Vector3) {
    const voulue = qualite.reduite ? PORTEE.reduite : PORTEE.entiere
    const ici = caseDe(oeil.x, oeil.y, oeil.z)
    if (portee === voulue && ici === ou && vuDe.distanceToSquared(oeil) < 4) return
    ;[portee, ou] = [voulue, ici]
    vuDe.copy(oeil)
    for (const [i, s] of spheres.entries()) (i < QUARTIER.papiers ? lot : affiches).setVisibleAt(i < QUARTIER.papiers ? i : i - QUARTIER.papiers, !cachees.has(i) && vuDe.distanceTo(s.center) < portee * s.radius + 4 && (i >= QUARTIER.papiers || !voit || voit(ou, i)))
  }

  const jour = mesurerJour(sondes)
  let habitue = false
  let aube = 0
  return {
    volumes,
    jour,
    /** Pour vuesCalcul.ts. */
    lot,
    /** Ce qu'il faut pour qu'un objet du décor vole en pièces (mobilier.ts) : son modèle, l'objet tel qu'il est posé, de quoi l'effacer, et la matière de ses pièces, sans la lumière cuite de sa place. */
    modele: (nom: string) => trouver(decor, nom),
    objet(rang: number) {
      const { geometry, scale, name } = modeles[QUARTIER.poses[rang]![0]!]!
      const seul = new THREE.Mesh(geometry)
      seul.name = name
      seul.scale.copy(scale)
      const [, x, y, z, cap, ex, ey, ez] = QUARTIER.poses[rang] as Pose
      const groupe = new THREE.Group().add(seul)
      groupe.position.set(x, y, z)
      groupe.rotation.y = THREE.MathUtils.degToRad(cap)
      groupe.scale.set(ex, ey, ez)
      return groupe
    },
    cacher(rang: number, cachee: boolean) {
      if (cachee) cachees.add(rang)
      else cachees.delete(rang)
      portee = 0 // `trier` recommence
    },
    matiereDesPieces() {
      const unie = new THREE.DataTexture(new Uint8Array([204, 204, 204, 255]), 1, 1)
      unie.needsUpdate = true
      return creerMatiere(couches, moyennes, { lumiere: unie, pasUv: pasUv(decor), sondes })
    },
    /** Les affiches du porteur, à coller aussi sur les portes (fermetures.ts). */
    affiches: { image: papiers, pasUv: pasUv(decor), modele: (nom: string) => trouver(decor, nom) },
    photographier,
    /** Une nouvelle partie commence : l'œil est tout de suite habitué au lieu où elle commence, et un fondu arrêté par la pause ne reprend pas. */
    rouvrir() {
      habitue = false
      aube = 0
      finirFondu()
    },
    /** À chaque image, juste avant le rendu. oeil : où est la caméra ; sujet : d'où prendre les reflets ; dt : secondes écoulées, 0 en pause. */
    image(oeil: THREE.Vector3, dt: number, sujet = oeil, jourVoulu = 0) {
      reglages.temps.value += dt
      if (TEMPLE) {
        aube += Math.min(dt / AUBE.duree, Math.max(0, jourVoulu - aube))
        HORIZON.copy(NUIT).lerp(AUBE.horizon, aube)
        reglages.oeil.value = 1 + AUBE.clair * aube
      } else reglages.oeil.value = habituer(reglages.oeil.value, jour(oeil), habitue ? dt : Infinity)
      habitue = true
      pluie.visible = !qualite.reduite && !VILLAGE && !TEMPLE
      reglages.leger.value = qualite.reduite ? 1 : 0
      reglages.gravure.value = qualite.reduite ? 0 : SHADER.gravure
      trier(oeil)
      const { fonduReflet } = reglages
      if (fonduReflet.value < 1 && (fonduReflet.value += dt / FONDU_REFLET) >= 1) finirFondu()
      if (face < 0 && fonduReflet.value === 1 && !qualite.reduite && sujet.distanceTo(photographe.position) > PAS_REFLET) photographier(sujet)
      if (face >= 0) photographierUneFace()
    },
  }
}
