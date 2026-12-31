// Ce qui bouge au temple (#123) : le bateau, les portes à rondins, la hallebarde, les palanquins, les pétards et le dragon de toile.
// Lit la partie, ne la change jamais. Les modèles : outils/blender/decor/objets_sanctuaire.py.
import * as THREE from 'three'
import type { ImageDuJeu } from '../jeu/modules.ts'
import type { Decor } from '../partie/decor.ts'
import { DRAGON, type EtatPorte } from '../partie/sanctuaire.ts'
import { chargerLumiere } from '../style/images.ts'
import { creerFantome, creerLisere, creerMatiere, creerOmbre } from '../style/matiere.ts'
import { creerLueur } from './enMain.ts'
import { ChargeurDeModeles } from './glb.ts'
import { SILLAGE, creerPlan } from './lagune.ts'
import { chargerCommun, pasUv, trouver } from './quartier.ts'
import urlModeles from './modeles/temple-mobiles.glb?url'
import urlCreux from './modeles/temple-mobiles.webp'

const EAU = -0.55 // la rivière (quartier.ts)
const [COULISSE, CHUTE] = [1.4, 0.7] // secondes : une porte qui glisse, une porte ou un volet qui tombe
const DEPASSE = 0.35 // mètres : ce qu'une porte ouverte montre hors du mur
const DEPOUILLE = 14 // secondes : un tronçon du dragon tombé reste au sol
/** Sous celui qu'on désigne : l'anneau de ce qui sert. */
const ANNEAU = /* glsl */ `
  float r = length(p);
  c = vec4(vec3(1.5, 0.62, 0.12), smoothstep(0.10, 0.03, abs(r - 0.82)) * (0.65 + 0.35 * sin(5.0 * t)) + 0.16 * step(r, 0.82));`

export async function creerTemple(moteur: THREE.WebGLRenderer, scene: THREE.Object3D, lieu: NonNullable<Decor['sanctuaire']>) {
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
  const plan = (dessin: string) => {
    const neuf = creerPlan(dessin, 1)
    scene.add(neuf.plan)
    return neuf
  }
  let temps = 0

  const bateau = groupe('bateau')
  const sillage = plan(SILLAGE)
  sillage.plan.scale.set(3.4, 1, 9)
  const anneau = plan(ANNEAU)
  anneau.plan.scale.set(0.75, 1, 0.75)

  // --- Les portes : ouvertes, elles sont dans l'épaisseur du mur ; cédées, à plat vers la cour ---
  const portes = new Map(Object.entries(lieu.portes).map(([nom, { centre: [x, y, z], taille }]) => {
    const large = Math.max(taille[0], taille[2])
    const pivot = groupe()
    const battant = exemplaire(large > 5.5 ? 'porte-6' : 'porte-5')
    pivot.add(battant)
    pivot.position.set(x, y - taille[1] / 2, z)
    // Sa face barrée regarde le cœur du temple.
    pivot.rotation.y = taille[0] > taille[2] ? (lieu.coeur.z > z ? 0 : Math.PI) : lieu.coeur.x > x ? Math.PI / 2 : -Math.PI / 2
    return [nom, { pivot, battant, large, glisse: 1, chute: 0 }] as [string, { pivot: THREE.Group; battant: THREE.Mesh; large: number; glisse: number; chute: number }]
  }))
  function coulisser(p: EtatPorte, dt: number) {
    const o = portes.get(p.nom)!
    const { pivot, battant, large } = o
    // Tenir la touche la fait déjà bouger.
    const voulu = p.etape === 'ouverte' ? 1 - 0.25 * Math.min(1, p.geste) : 0.25 * Math.min(1, p.geste) * (p.etape === 'barree' ? 1 : 0)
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
  const depouilles = Array.from({ length: DRAGON.corps }, (_, k) => ({ toile: tronconNeuf(k), t: DEPOUILLE }))
  let [portaient, mord, tombee] = [0, 0, 0]
  const places = new Map<number, THREE.Vector3>()
  /** Où chaque porteur se voit : entre ses deux derniers pas. */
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
      for (const x of depouilles) x.toile.visible = false
      return void ([portaient, tombee] = [0, 0])
    }
    const la = places.get(d.tete)
    const dernier = d.corps.length - 1
    tete.visible = la !== undefined
    if (la) {
      const e = i.etat.ennemis.find((x) => x.id === d.tete)
      if (e) {
        tete.position.copy(la)
        // Mort, son dernier porteur le lâche : la tête se couche.
        tete.rotation.set(0.06 * Math.sin(3.1 * temps), (e.cap ?? 0) + 0.1 * Math.sin(2.3 * temps), 0.08 * Math.sin(2.7 * temps))
        tete.position.y += 0.1 * Math.sin(5 * temps)
      }
      if (d.mort) {
        tombee = Math.min(1, tombee + i.ecoule / 1.1)
        tete.position.y = la.y - 1.15 * tombee ** 2
        tete.rotation.z = 0.5 * tombee ** 2
      }
    }
    mord += ((d.gueule !== null ? 0.5 : d.mort ? 0.1 : 0.28 + 0.24 * Math.sin(4.2 * temps)) - mord) * (1 - Math.exp(-9 * i.ecoule))
    machoire.rotation.x = mord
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
    // Ceux qui sont tombés laissent leur morceau de toile.
    for (; portaient > d.corps.length; portaient--) {
      const x = depouilles[DRAGON.corps - portaient]!
      const modele = troncons[portaient - 1]!
      x.t = 0
      x.toile.position.copy(modele.position)
      x.toile.rotation.copy(modele.rotation)
    }
    portaient = Math.max(portaient, d.corps.length)
    for (const x of depouilles) {
      x.t += i.ecoule
      x.toile.visible = x.t < DEPOUILLE
      const k = Math.min(1, x.t / 0.8) ** 2
      x.toile.scale.set(1 + 0.25 * k, 1 - 0.88 * k, 1)
    }
  }
  function remettre() {
    for (const p of palanquins) p.t = 0
    for (const o of portes.values()) Object.assign(o, { glisse: 1, chute: 0 })
    for (const x of depouilles) x.t = DEPOUILLE
    ;[portaient, tombee] = [0, 0]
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
      const b = s.bateau
      bateau.visible = b.etape !== 'absent'
      bateau.position.set(b.x, EAU + 0.05 * Math.sin(1.4 * temps), b.z)
      bateau.rotation.set(0.018 * Math.sin(1.1 * temps), b.cap, 0.03 * Math.sin(1.5 * temps + 1))
      const file = b.etape === 'arrive' || b.etape === 'part'
      sillage.plan.visible = file
      sillage.plan.position.set(b.x - 5 * Math.sin(b.cap), EAU + 0.02, b.z - 5 * Math.cos(b.cap))
      sillage.plan.rotation.y = b.cap + Math.PI
      sillage.reglages.t.value = anneau.reglages.t.value = temps
      sillage.reglages.k.value = 0.6

      const vise = s.devant?.sorte === 'survivant' ? s.survivants[s.devant.rang] : undefined
      anneau.plan.visible = vise !== undefined
      if (vise) anneau.plan.position.set(vise.x, vise.pieds + 0.03, vise.z)

      for (const p of s.portes) coulisser(p, dt)
      auMur.visible = !s.hallebarde

      while (palanquins.length < s.palanquins.length) chaiseNeuve()
      for (const [k, p] of palanquins.entries()) {
        const vu = s.palanquins[k]
        p.chaise.visible = p.volet.visible = p.ombre.visible = vu !== undefined
        if (!vu) continue
        p.t = vu.etape === 'tombe' ? Math.min(1, p.t + dt / CHUTE) : 0
        const [chute, pas] = [p.t ** 2, vu.etape === 'porte' ? Math.sin(6.5 * temps + k) : 0]
        p.ombre.position.set(vu.x, vu.pieds + 0.02, vu.z)
        p.ombre.rotation.y = vu.cap
        p.chaise.position.set(vu.x, vu.pieds + 0.03 * pas - 0.27 * chute, vu.z)
        p.chaise.rotation.set(0.09 * chute, vu.cap, 0.02 * pas + 0.13 * chute)
        const devant = 1.35 + 0.25 * chute
        p.volet.position.set(vu.x + Math.sin(vu.cap) * devant, vu.pieds + (0.18 + 0.03 * pas) * (1 - chute) + 0.06 * chute, vu.z + Math.cos(vu.cap) * devant)
        p.volet.rotation.set(1.5 * chute, vu.cap, 0)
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
    },
  }
}
