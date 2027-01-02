// Ce qui bouge au temple (#123) : le bateau, les portes à rondins, la hallebarde, les palanquins, les pétards et le dragon de toile.
// Lit la partie, ne la change jamais. Les modèles : outils/blender/decor/objets_sanctuaire.py.
import * as THREE from 'three'
import type { MondeDuJeu } from '../goules/commun.ts'
import type { Debris } from '../goules/monde.ts'
import type { ImageDuJeu } from '../jeu/modules.ts'
import type { Decor } from '../partie/decor.ts'
import { CLOCHE } from '../partie/ennemis.ts'
import { DRAGON, type EtatPorte } from '../partie/sanctuaire.ts'
import { chargerLumiere } from '../style/images.ts'
import { creerFantome, creerLisere, creerMatiere, creerOmbre } from '../style/matiere.ts'
import { creerDebris } from './debris.ts'
import { creerLueur } from './enMain.ts'
import { ChargeurDeModeles } from './glb.ts'
import { SILLAGE, creerPlan } from './lagune.ts'
import { QUARTIER, chargerCommun, pasUv, trouver } from './quartier.ts'
import urlModeles from './modeles/temple-mobiles.glb?url'
import urlCreux from './modeles/temple-mobiles.webp'

const EAU = -0.55 // la rivière (quartier.ts)
/** La brume qui traîne en travers de l'avenue : (z, hauteur, force). */
const NAPPES = [[33, 2.6, 0.2], [18, 3.4, 0.26], [0, 4.4, 0.3], [-24, 6, 0.34], [-56, 8, 0.4]] as const
const BRUME = /* glsl */ `
  float volute = bruit(vec2(p.x * 3.0 + t * 0.05, p.y * 1.6 - t * 0.02)) * 0.6 + bruit(vec2(p.x * 7.0 - t * 0.08, p.y * 3.0)) * 0.4;
  float bas = p.y * 0.5 + 0.5;
  c = vec4(vec3(0.20, 0.27, 0.37), k * smoothstep(0.25, 0.75, volute) * (1.0 - bas) * smoothstep(0.0, 0.12, bas) * (1.0 - p.x * p.x));`
/** Les oiseaux que les morts ont dérangés tournent devant la lune, au-dessus de la pagode. */
const OISEAUX = { nombre: 34, x: 52, y: 42, z: -78 }
const [COULISSE, CHUTE] = [1.4, 0.7] // secondes : une porte qui glisse, une porte ou un volet qui tombe
const DEPASSE = 0.35 // mètres : ce qu'une porte ouverte montre hors du mur
export async function creerTemple(moteur: THREE.WebGLRenderer, scene: THREE.Object3D, lieu: NonNullable<Decor['sanctuaire']>, monde: MondeDuJeu) {
  const [{ couches, moyennes, sondes }, modeles, lumiere] = await Promise.all([chargerCommun(moteur), new ChargeurDeModeles().loadAsync(urlModeles), chargerLumiere(urlCreux)])
  const matiere = creerMatiere(couches, moyennes, { lumiere, pasUv: pasUv(modeles), sondes })
  const exemplaire = (nom: string, habit: THREE.Material = matiere) => {
    const source = trouver(modeles, nom)
    const m = new THREE.Mesh(source.geometry, habit)
    m.scale.copy(source.scale)
    m.name = nom
    return m
  }
  /** Un groupe autour de ces modèles : leur échelle, qui les remet en mètres, reste à eux. */
  const groupe = (...noms: string[]) => {
    const g = new THREE.Group().add(...noms.map((nom) => exemplaire(nom)))
    scene.add(g)
    return g
  }
  // --- Ce qui se défait : chaque morceau tombe de là où il était, d'un bloc, et ses petites pièces volent autour ---
  const eclats = creerDebris(scene, creerMatiere(couches, moyennes, { lumiere, pasUv: pasUv(modeles), sondes }), ['palanquin', 'dragon-tete', 'dragon-corps-a', 'dragon-corps-b', 'dragon-corps-c', 'dragon-queue'].map((nom) => trouver(modeles, nom)), null, monde)
  const tombes: { objet: THREE.Group; debris: Debris | null }[] = []
  /** Cet objet se détache : sa copie tombe, roule et reste où elle s'arrête. */
  function detacher(objet: THREE.Object3D, etat: ImageDuJeu['etat'], [vx, vy, vz]: [number, number, number], pieces = true) {
    if (pieces) eclats.briser(objet, etat)
    objet.updateWorldMatrix(true, true)
    const points: number[] = []
    const [p, inverse] = [new THREE.Vector3(), objet.matrixWorld.clone().invert()]
    const copie = objet.clone()
    copie.visible = true
    copie.quaternion.copy(objet.quaternion)
    scene.add(copie)
    objet.traverse((m) => {
      if (!(m instanceof THREE.Mesh)) return
      const places = m.geometry.getAttribute('position') as THREE.BufferAttribute
      for (let i = 0; i < places.count; i += 3) points.push(...p.fromBufferAttribute(places, i).applyMatrix4(m.matrixWorld).applyMatrix4(inverse).toArray())
    })
    const tour = () => (Math.random() - 0.5) * 3
    const debris = monde.jeter({ points: new Float32Array(points), position: objet.position.toArray(), rotation: objet.quaternion.toArray() as [number, number, number, number], vitesse: [vx, vy, vz], tour: [tour(), tour(), tour()] })
    tombes.push({ objet: copie as THREE.Group, debris })
  }
  function laisserTomber() {
    for (const t of tombes) {
      if (!t.debris) continue
      const { corps, age } = t.debris
      t.objet.position.copy(corps.translation())
      t.objet.quaternion.copy(corps.rotation())
      if (corps.isSleeping() || (age > 7 && Math.abs(corps.linvel().y) < 0.3) || t.objet.position.y < -20) {
        t.debris.oter()
        t.debris = null
      }
    }
  }
  const elan = (v: number) => (Math.random() - 0.5) * 2 * v
  const plan = (dessin: string) => {
    const neuf = creerPlan(dessin, 1)
    scene.add(neuf.plan)
    return neuf
  }
  let temps = 0

  const nappes = NAPPES.map(([z, haut, force]) => {
    const n = plan(BRUME)
    n.plan.rotation.x = Math.PI / 2
    n.plan.position.set(50, haut - 0.1, z)
    n.plan.scale.set(15, 1, haut)
    n.plan.visible = true
    n.reglages.k.value = force
    return n
  })
  // Deux ailes de deux triangles, l'avant vers +z.
  const aile = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.5, 0, 0, -0.4, 1.3, 0.35, -0.1, 0, 0, 0.5, -1.3, 0.35, -0.1, 0, 0, -0.4], 3))
  const oiseaux = new THREE.InstancedMesh(aile, new THREE.MeshBasicMaterial({ color: 0x06090f, side: THREE.DoubleSide }), OISEAUX.nombre)
  oiseaux.frustumCulled = false
  scene.add(oiseaux)
  const oiseau = new THREE.Object3D()
  function voler() {
    for (let k = 0; k < OISEAUX.nombre; k++) {
      const h = (n: number) => Math.abs(Math.sin(k * 12.9898 + n * 78.233) * 43758.5453) % 1
      const [tour, rayon] = [temps * (0.13 + 0.09 * h(1)) + 6.28 * h(2), 13 + 26 * h(3)]
      oiseau.position.set(OISEAUX.x + rayon * Math.cos(tour), OISEAUX.y + 13 * (h(4) - 0.5) + 2.5 * Math.sin(1.7 * tour + k), OISEAUX.z + 0.6 * rayon * Math.sin(tour))
      oiseau.rotation.set(0, -tour, 0.35)
      oiseau.scale.set(1, 1.6 * Math.sin(temps * (5 + 3 * h(5)) + k), 1)
      oiseau.updateMatrix()
      oiseaux.setMatrixAt(k, oiseau.matrix)
    }
    oiseaux.instanceMatrix.needsUpdate = true
  }

  // Les braseros : une flamme et son halo, qui tremblent.
  const noms = Object.keys(QUARTIER.objets)
  const feux = QUARTIER.poses.filter(([rang]) => noms[rang!] === 'brasero').map(([, x, y, z], k) => {
    const [flamme, halo] = [creerLueur(), creerLueur()]
    for (const l of [flamme, halo]) {
      l.visible = true
      l.position.set(x!, y! + 0.85, z!)
      scene.add(l)
    }
    halo.material.opacity = 0.16
    halo.material.color.setRGB(1, 0.5, 0.2)
    flamme.material.color.setRGB(1, 0.62, 0.28)
    return { flamme, halo, k }
  })

  const bateau = groupe('bateau')
  const sillage = plan(SILLAGE)
  sillage.plan.scale.set(3.4, 1, 9)

  // --- Les portes : ouvertes, elles sont dans l'épaisseur du mur ; cédées, à plat vers la cour ---
  const portes = new Map(Object.entries(lieu.portes).map(([nom, { centre: [x, y, z], taille }]) => {
    const large = Math.max(taille[0], taille[2])
    const pivot = new THREE.Group()
    scene.add(pivot)
    const battant = exemplaire(large > 5.5 ? 'porte-6' : 'porte-5')
    pivot.add(battant)
    pivot.position.set(x, y - taille[1] / 2, z)
    return [nom, { pivot, battant, large, glisse: 0, chute: 0 }] as [string, { pivot: THREE.Group; battant: THREE.Mesh; large: number; glisse: number; chute: number }]
  }))
  function coulisser(p: EtatPorte, dt: number) {
    const o = portes.get(p.nom)!
    const { pivot, battant, large } = o
    const voulu = p.etape === 'ouverte' ? 1 : 0
    if (p.etape !== 'cedee') o.glisse += Math.max(-dt / COULISSE, Math.min(dt / COULISSE, voulu - o.glisse))
    o.chute = p.etape === 'cedee' ? Math.min(1, o.chute + dt / CHUTE) : 0
    battant.position.set(o.glisse * (large - DEPASSE), 0, -0.05) // ses madriers restent dans l'épaisseur du mur quand elle glisse
    pivot.rotation.order = 'YXZ'
    pivot.rotation.x = 1.52 * o.chute ** 2
  }

  // --- La hallebarde au râtelier, puis en main (enMain.ts) ---
  const auMur = groupe('hallebarde')
  auMur.position.set(lieu.hallebarde.x + 0.12, lieu.hallebarde.pieds + 0.96, lieu.hallebarde.z)
  auMur.rotation.set(Math.PI / 2, 0, -0.03)

  // --- Les palanquins ---
  const palanquins: { chaise: THREE.Group; volet: THREE.Group; ombre: THREE.Mesh; t: number }[] = []
  const chaiseNeuve = () => {
    const ombre = creerOmbre()
    const [chaise, volet] = [groupe('palanquin'), groupe('palanquin-volet')]
    ombre.scale.set(3.4, 1, 3.8)
    scene.add(ombre)
    chaise.rotation.order = volet.rotation.order = 'YXZ'
    const p = { chaise, volet, ombre, t: 0 }
    palanquins.push(p)
    return p
  }
  chaiseNeuve()

  // --- Les pétards ---
  const fantome = creerFantome()
  const aPoser = exemplaire('petards', fantome)
  aPoser.add(creerLisere(aPoser.geometry))
  const enMain = new THREE.Group().add(aPoser)
  scene.add(enMain)
  const guirlandes: { groupe: THREE.Group; lueurs: THREE.Sprite[] }[] = []
  const guirlandeNeuve = () => {
    const g = { groupe: groupe('petards'), lueurs: Array.from({ length: 3 }, creerLueur) }
    g.groupe.add(...g.lueurs)
    guirlandes.push(g)
    return g
  }
  guirlandeNeuve()

  // --- Le dragon : la tête, un tronçon par porteur, la queue au dernier ---
  const tete = groupe('dragon-tete')
  const machoire = new THREE.Group().add(exemplaire('dragon-machoire'))
  machoire.position.set(0, 1.86, 0.22)
  tete.add(machoire)
  const tronconNeuf = (k: number) => groupe(k < 3 ? 'dragon-corps-a' : k < 6 ? 'dragon-corps-b' : 'dragon-corps-c')
  const troncons = Array.from({ length: DRAGON.corps }, (_, k) => tronconNeuf(k))
  const queue = groupe('dragon-queue')
  for (const g of [tete, ...troncons, queue]) g.rotation.order = 'YXZ'
  let [portaient, mord, tombee] = [0, 0, false]
  const places = new Map<number, THREE.Vector3>()
  /** Où chaque porteur se voit : entre ses deux derniers pas. */
  // Autour de chaque moine, l'onde de sa cloche au sol : dedans, les autres encaissent mieux.
  const ondes: THREE.Mesh[] = []
  const anneau = new THREE.RingGeometry(0.94, 1, 64).rotateX(-Math.PI / 2)
  const braise = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.42, 0.08), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })
  function sonner({ etat }: ImageDuJeu) {
    const moines = etat.ennemis.filter((e) => e.type === 'moine')
    while (ondes.length < 2 * moines.length) {
      const onde = new THREE.Mesh(anneau, braise)
      scene.add(onde)
      ondes.push(onde)
    }
    for (const [k, onde] of ondes.entries()) {
      const m = moines[k >> 1]
      onde.visible = m !== undefined
      if (!m) continue
      // Un cercle reste au bord, l'autre y court.
      onde.scale.setScalar(k % 2 ? CLOCHE.rayon * ((temps / 1.8) % 1) : CLOCHE.rayon)
      onde.position.set(m.x, m.pieds + 0.06, m.z)
    }
  }
  function suivre({ avant, etat, part }: ImageDuJeu) {
    for (const e of etat.ennemis) {
      if (e.type !== 'porteur' && e.type !== 'dragon') continue
      const a = avant.ennemis.find((x) => x.id === e.id) ?? e
      places.set(e.id, (places.get(e.id) ?? new THREE.Vector3()).set(a.x + (e.x - a.x) * part, a.pieds + (e.pieds - a.pieds) * part, a.z + (e.z - a.z) * part))
    }
  }
  /** Tourne une pièce de `de` vers `vers`, montée ou descente comprises. */
  const orienter = (g: THREE.Object3D, de: THREE.Vector3, vers: THREE.Vector3) => {
    const plat = Math.hypot(vers.x - de.x, vers.z - de.z)
    if (plat > 0.05) g.rotation.set(-Math.atan2(vers.y - de.y, plat) * 0.8, Math.atan2(vers.x - de.x, vers.z - de.z), 0)
  }
  function dessinerLeDragon(i: ImageDuJeu) {
    const d = i.etat.sanctuaire!.dragon
    if (!d) {
      for (const g of [tete, queue, ...troncons]) g.visible = false
      return void ([portaient, tombee] = [0, false])
    }
    const la = places.get(d.tete)
    const dernier = d.corps.length - 1
    tete.visible = la !== undefined && !tombee
    if (la) {
      const e = i.etat.ennemis.find((x) => x.id === d.tete)
      if (e) {
        tete.position.copy(la)
        tete.rotation.set(0.06 * Math.sin(3.1 * temps), (e.cap ?? 0) + 0.1 * Math.sin(2.3 * temps), 0.08 * Math.sin(2.7 * temps))
        tete.position.y += 0.1 * Math.sin(5 * temps)
      }
      // Mort, son dernier porteur la lâche : elle bascule en avant et roule.
      if (d.mort && !tombee) {
        tombee = true
        detacher(tete, i.etat, [3 * Math.sin(tete.rotation.y), 1.5, 3 * Math.cos(tete.rotation.y)])
        tete.visible = false
      }
    }
    mord += ((d.gueule !== null ? 0.5 : d.mort ? 0.1 : 0.28 + 0.24 * Math.sin(4.2 * temps)) - mord) * (1 - Math.exp(-9 * i.ecoule))
    machoire.rotation.x = mord
    // Ceux qui sont tombés lâchent leur tronçon, là où il était à l'image d'avant. La queue suit toujours le dernier : elle ne tombe qu'avec lui.
    for (let bout = true; portaient > d.corps.length; portaient--, bout = false) {
      const g = troncons[portaient - 1]!
      if (bout) (g.position.copy(queue.position), g.quaternion.copy(queue.quaternion))
      detacher(bout && !d.corps.length ? queue : g, i.etat, [elan(1.5), 1.2, elan(1.5)])
    }
    for (const [k, g] of troncons.entries()) {
      const ici = d.mort ? undefined : places.get(d.corps[k] ?? -1)
      g.visible = ici !== undefined && k < dernier
      const quoi = k === dernier ? queue : g
      if (k === dernier) queue.visible = ici !== undefined
      if (!ici) continue
      quoi.position.copy(ici)
      orienter(quoi, ici, places.get(k ? d.corps[k - 1]! : d.tete) ?? ici)
      quoi.position.y += 0.12 * Math.sin(5 * temps - 0.9 * (k + 1))
    }
    if (dernier < 0 || d.mort) queue.visible = false
    portaient = Math.max(portaient, d.corps.length)
  }
  function remettre() {
    for (const p of palanquins) p.t = 0
    for (const o of portes.values()) Object.assign(o, { glisse: 0, chute: 0 })
    for (const { objet, debris } of tombes.splice(0)) {
      debris?.oter()
      objet.removeFromParent()
    }
    eclats.vider()
    ;[portaient, tombee] = [0, false]
    places.clear()
  }
  remettre()

  return {
    /** Celle que la main tient : le même modèle. */
    hallebarde: exemplaire('hallebarde'),
    remettre,
    image(i: ImageDuJeu) {
      const { etat, ecoule: dt } = i
      const s = etat.sanctuaire!
      temps += dt
      voler()
      for (const { flamme, halo, k } of feux) {
        const souffle = 0.8 + 0.12 * Math.sin(9 * temps + 5 * k) + 0.08 * Math.sin(23 * temps + k)
        flamme.scale.set(0.55 * souffle, 1.05 * souffle, 1)
        halo.scale.setScalar(3.6 * souffle)
      }
      for (const n of nappes) n.reglages.t.value = temps
      const b = s.bateau
      bateau.visible = b.etape !== 'absent'
      bateau.position.set(b.x, EAU + 0.05 * Math.sin(1.4 * temps), b.z)
      bateau.rotation.set(0.018 * Math.sin(1.1 * temps), b.cap, 0.03 * Math.sin(1.5 * temps + 1))
      const file = b.etape === 'arrive' || b.etape === 'part'
      sillage.plan.visible = file
      sillage.plan.position.set(b.x - 5 * Math.sin(b.cap), EAU + 0.02, b.z - 5 * Math.cos(b.cap))
      sillage.plan.rotation.y = b.cap + Math.PI
      sillage.reglages.t.value = temps
      sillage.reglages.k.value = 0.6

      for (const p of s.portes) coulisser(p, dt)
      auMur.visible = !s.hallebarde

      while (palanquins.length < s.palanquins.length) chaiseNeuve()
      for (const [k, p] of palanquins.entries()) {
        const vu = s.palanquins[k]
        p.chaise.visible = p.volet.visible = p.ombre.visible = vu !== undefined
        if (!vu) continue
        if (vu.etape === 'tombe' && !p.t) {
          // Le volet blindé saute devant, la caisse verse : la partie en fait un obstacle, elle reste où elle est.
          eclats.briser(p.chaise, etat)
          detacher(p.volet, etat, [2.5 * Math.sin(vu.cap) + elan(0.8), 1.5, 2.5 * Math.cos(vu.cap) + elan(0.8)], false)
        }
        p.t = vu.etape === 'tombe' ? Math.min(1, p.t + dt / CHUTE) : 0
        p.volet.visible = vu.etape !== 'tombe'
        const [chute, pas] = [p.t ** 2, vu.etape === 'porte' ? Math.sin(6.5 * temps + k) : 0]
        p.ombre.position.set(vu.x, vu.pieds + 0.02, vu.z)
        p.ombre.rotation.y = vu.cap
        p.chaise.position.set(vu.x, vu.pieds + 0.03 * pas - 0.27 * chute, vu.z)
        p.chaise.rotation.set(0.09 * chute, vu.cap, 0.02 * pas + 0.13 * chute)
        p.volet.position.set(vu.x + Math.sin(vu.cap) * 1.35, vu.pieds + 0.18 + 0.03 * pas, vu.z + Math.cos(vu.cap) * 1.35)
        p.volet.rotation.set(0, vu.cap, 0)
      }

      while (guirlandes.length < s.petards.length) guirlandeNeuve()
      for (const [k, g] of guirlandes.entries()) {
        const vu = s.petards[k]
        g.groupe.visible = vu !== undefined
        if (!vu) continue
        const claque = vu.etape === 'claque'
        g.groupe.position.set(vu.x, vu.pieds, vu.z)
        g.groupe.rotation.z = claque ? 0.06 * Math.sin(70 * temps) : 0
        for (const [n, l] of g.lueurs.entries()) {
          l.visible = claque ? Math.random() < 0.7 : n === 0
          l.position.set(-0.05 + (claque ? 0.3 * (Math.random() - 0.5) : 0), claque ? 0.15 + 1.1 * Math.random() : 0.12 + 0.05 * Math.random(), claque ? 0.3 * (Math.random() - 0.5) : 0)
          l.scale.setScalar(claque ? 0.3 + 0.6 * Math.random() : 0.12)
        }
      }
      const { sorte, volume, refus } = etat.apercu ?? {}
      enMain.visible = sorte === 'petards' && volume !== undefined
      if (enMain.visible) {
        enMain.position.set(volume!.centre[0], volume!.centre[1] - volume!.taille[1] / 2, volume!.centre[2])
        fantome.uniforms['teinte']!.value.setRGB(1, refus ? 0.12 : 1, refus ? 0.08 : 1)
      }

      suivre(i)
      dessinerLeDragon(i)
      sonner(i)
      laisserTomber()
      eclats.image(dt)
    },
  }
}
