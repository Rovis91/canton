// L'affichage de l'échantillon : lit le coin de rue et l'état de la partie, ne décide de rien.
// three 0.188, WebGLRenderer : docs/recherche/three.md.
import * as THREE from 'three'
import { nomCarte } from '../jeu/mesure.ts'
import type { Vue } from '../jeu/touches.ts'
import type { NomArme } from '../partie/arme.ts'
import { TYPES } from '../partie/ennemis.ts'
import { HAUTEUR_YEUX, type Etat } from '../partie/partie.ts'
import { COIN } from './coin.ts'

/** Les trois traitements entre lesquels le porteur choisit, et le nom que l'écran leur donne. */
export const TRAITEMENTS = { A: 'aplats cuits', B: 'matières répétées', C: 'pluie et sol mouillé' } as const
export type Traitement = keyof typeof TRAITEMENTS

const CHAMP = 75 // champ de vision vertical, en degrés : celui du jeu
const CHAMP_VISEE = 55
// La brume de chaque traitement, en attendant leurs matières (ticket du coin de rue) : sa teinte et sa densité.
const BRUMES: Record<Traitement, [number, number]> = { A: [0xb9c4b4, 0.02], B: [0x9aa89a, 0.025], C: [0x6f8177, 0.035] }

interface Position {
  x: number
  z: number
  pieds: number
}

// Asynchrone pour que le refus de WebGL arrive à qui l'appelle comme un échec de démarrage, avec celui de la partie.
export async function creerAffichage(canvas: HTMLCanvasElement) {
  const moteur = new THREE.WebGLRenderer({ canvas, antialias: true })
  const scene = new THREE.Scene()
  const brume = new THREE.FogExp2(0, 0)
  scene.fog = brume
  scene.background = brume.color
  const camera = new THREE.PerspectiveCamera(CHAMP, 1, 0.05, 200)
  camera.rotation.order = 'YXZ'
  scene.add(camera)
  scene.add(new THREE.HemisphereLight(0xffffff, 0x555555, 1.5))
  const soleil = new THREE.DirectionalLight(0xffffff, 2)
  soleil.position.set(4, 10, 6)
  scene.add(soleil)

  // Le coin de rue en blocs : ses collisions, telles que la partie les lit.
  const blocs = new THREE.MeshLambertMaterial({ color: 0x8f978f })
  for (const { centre, taille } of COIN.paves) {
    const bloc = new THREE.Mesh(new THREE.BoxGeometry(...taille), blocs)
    bloc.position.set(...centre)
    scene.add(bloc)
  }

  // Les goules, en attendant leur corps : la sphère de leur type.
  const goules: THREE.Mesh<THREE.SphereGeometry, THREE.MeshLambertMaterial>[] = []
  const formes = { boule: new THREE.SphereGeometry(TYPES.boule.rayon, 24, 16), blindee: new THREE.SphereGeometry(TYPES.blindee.rayon, 24, 16) }

  // L'arme : le bloc du jeu, en bas à droite de la vue ; elle sort du cadre pendant le rechargement.
  const arme = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, 0.4), new THREE.MeshLambertMaterial({ color: 0x33383c }))
  arme.position.set(0.2, -0.2, -0.45)
  camera.add(arme)
  const PROPORTIONS: Record<NomArme, [number, number, number]> = { pistolet: [1, 1, 1], pompe: [1.5, 1, 1.5], assaut: [1, 1.3, 1.8] }

  const marques = Array.from({ length: 40 }, () => new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: 0x1a1a1a })))
  let marquesPosees = 0
  for (const m of marques) {
    m.visible = false
    scene.add(m)
  }

  let traitement: Traitement = 'A'
  function appliquer() {
    const [teinte, densite] = BRUMES[traitement]
    brume.color.set(teinte)
    brume.density = densite
  }
  appliquer()

  // Taille de rendu imposée (la mesure : 1920 × 1080 quelle que soit la fenêtre) ; sinon celle de la fenêtre.
  let imposee: [number, number] | null = null
  let derniereImage = performance.now()
  function ajuster() {
    const [largeur, hauteur] = imposee ?? [innerWidth, innerHeight]
    moteur.setPixelRatio(imposee ? 1 : devicePixelRatio)
    moteur.setSize(largeur, hauteur, false)
    camera.aspect = largeur / hauteur
    camera.updateProjectionMatrix()
  }
  ajuster()
  addEventListener('resize', ajuster)

  return {
    moteur,
    carte: (() => {
      const gl = moteur.getContext()
      const nom = nomCarte(gl.getParameter(gl.RENDERER), null)
      if (nom !== 'inconnue') return nom
      const extension = gl.getExtension('WEBGL_debug_renderer_info')
      return nomCarte(null, extension && gl.getParameter(extension.UNMASKED_RENDERER_WEBGL))
    })(),
    get traitement() {
      return traitement
    },
    set traitement(nom: Traitement) {
      traitement = nom
      appliquer()
    },
    /** Ce que la dernière image a coûté : appels de dessin et triangles, pour les vérifications de l'agent. */
    get rendu() {
      return { appels: moteur.info.render.calls, triangles: moteur.info.render.triangles, position: camera.position.toArray(), orientation: [camera.rotation.x, camera.rotation.y] }
    },
    imposerTaille(taille: [number, number] | null) {
      imposee = taille
      ajuster()
    },
    /** Pose une marque là où une balle a touché le décor. */
    marquer(point: [number, number, number]) {
      const marque = marques[marquesPosees++ % marques.length]!
      marque.position.set(...point)
      marque.visible = true
    },
    /** Dessine une image, vue des yeux du joueur : il est placé entre ses deux derniers pas (part de 0 à 1) pour un mouvement fluide. */
    dessiner(avant: Pick<Etat, 'joueur' | 'ennemis'>, etat: Etat, part: number, vue: Vue) {
      const entre = (a: Position, b: Position) => ({ x: a.x + (b.x - a.x) * part, pieds: a.pieds + (b.pieds - a.pieds) * part, z: a.z + (b.z - a.z) * part })
      const { x, pieds, z } = entre(avant.joueur, etat.joueur)
      const maintenant = performance.now()
      const lissage = 1 - 0.7 ** Math.min(6, (maintenant - derniereImage) * 0.06)
      derniereImage = maintenant
      for (let i = 0; i < Math.max(goules.length, etat.ennemis.length); i++) {
        let bloc = goules[i]
        if (!bloc) {
          bloc = goules[i] = new THREE.Mesh(formes.boule, new THREE.MeshLambertMaterial())
          scene.add(bloc)
        }
        const ennemi = etat.ennemis[i]
        bloc.visible = ennemi !== undefined
        if (!ennemi) continue
        const place = entre(avant.ennemis.find((a) => a.id === ennemi.id) ?? ennemi, ennemi)
        bloc.geometry = formes[ennemi.type]
        bloc.position.set(place.x, place.pieds + TYPES[ennemi.type].rayon, place.z)
        bloc.material.color.set(ennemi.touche ? 0xffffff : ennemi.signal ? 0xffc83a : 0xd9d2bd)
      }
      const proportions = PROPORTIONS[etat.arme.portees[etat.arme.enMain]!.nom]
      arme.scale.set(...proportions)
      arme.position.z = -0.45 - (proportions[2] - 1) * 0.2
      camera.position.set(x, pieds + HAUTEUR_YEUX, z)
      // Le recul relève la vue ; viser resserre le champ ; recharger fait sortir l'arme du cadre.
      camera.rotation.set(Math.min(Math.PI / 2, vue.tangage + (etat.arme.recul * Math.PI) / 180), vue.lacet, 0)
      camera.fov += ((etat.arme.vise ? CHAMP_VISEE : CHAMP) - camera.fov) * lissage
      arme.position.y += ((etat.arme.recharge > 0 ? -0.7 : -0.2) - arme.position.y) * lissage
      camera.updateProjectionMatrix()
      moteur.render(scene, camera)
    },
  }
}
