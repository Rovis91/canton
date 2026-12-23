// L'affichage : lit le décor et l'état de la partie, ne décide de rien.
// three 0.188, WebGLRenderer, réglages de couleur par défaut : docs/recherche/three.md.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { ENTREES, STAND_DE_TIR, TRAVEES, type Pave, type TypePave } from '../partie/decor.ts'
import { HAUTEUR_JOUEUR, RAYON_JOUEUR } from '../partie/partie.ts'
import type { Vue } from './touches.ts'
import fichierArcade from './arcade.glb?url'

export const HAUTEUR_YEUX = 1.65

// Une teinte par type d'élément : de la lisibilité, pas du style (spec E1).
const TEINTES: Record<TypePave, number> = {
  sol: 0xa3a69b,
  mur: 0x7f878c,
  pilier: 0x5d6f7d,
  estrade: 0xb9a57a,
  rampe: 0xcbb98c,
  dalle: 0xa5b58c,
  travee: 0xb7a9c4,
}
const TEINTE_ENTREE = 0xe8833a

/** Un carreau clair bordé de sombre, répété tous les mètres. */
function quadrillage(): THREE.Texture {
  const carreau = document.createElement('canvas')
  carreau.width = carreau.height = 64
  const trait = carreau.getContext('2d')!
  trait.fillStyle = '#fff'
  trait.fillRect(0, 0, 64, 64)
  trait.strokeStyle = '#555'
  trait.lineWidth = 2
  trait.strokeRect(0, 0, 64, 64)
  const texture = new THREE.CanvasTexture(carreau)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function maillePave({ centre, taille, pente = 0 }: Pave, materiau: THREE.Material): THREE.Mesh {
  const [x, y, z] = taille
  const geometrie = new THREE.BoxGeometry(x, y, z)
  // Les faces d'une boîte sont rangées +x, -x, +y, -y, +z, -z, quatre sommets chacune :
  // on étire leurs coordonnées de texture pour qu'un carreau fasse un mètre.
  const mesures = [[z, y], [z, y], [x, z], [x, z], [x, y], [x, y]]
  const uv = geometrie.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) {
    const [largeur, hauteur] = mesures[Math.floor(i / 4)]
    uv.setXY(i, uv.getX(i) * largeur, uv.getY(i) * hauteur)
  }
  const maille = new THREE.Mesh(geometrie, materiau)
  maille.position.set(...centre)
  maille.rotation.z = pente
  return maille
}

export async function creerAffichage(canvas: HTMLCanvasElement) {
  const moteur = new THREE.WebGLRenderer({ canvas, antialias: true })
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0xcdd3cf)
  const camera = new THREE.PerspectiveCamera(75, 1, 0.05, 100)
  camera.rotation.order = 'YXZ'

  // Une lumière d'ambiance et une lumière dirigée, pour distinguer les faces. Pas d'ombres portées.
  scene.add(new THREE.HemisphereLight(0xffffff, 0x555555, 1.5))
  const soleil = new THREE.DirectionalLight(0xffffff, 2)
  soleil.position.set(4, 10, 6)
  scene.add(soleil)

  const carte = quadrillage()
  const materiaux = new Map<TypePave, THREE.Material>()
  for (const pave of STAND_DE_TIR) {
    if (pave.type === 'travee') continue // dessinée par le module d'arcade chargé, plus bas
    if (!materiaux.has(pave.type))
      materiaux.set(pave.type, new THREE.MeshLambertMaterial({ color: TEINTES[pave.type], map: carte }))
    scene.add(maillePave(pave, materiaux.get(pave.type)!))
  }
  const marque = new THREE.MeshBasicMaterial({ color: TEINTE_ENTREE })
  for (const [x, z] of ENTREES) {
    const entree = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), marque)
    entree.rotation.x = -Math.PI / 2
    entree.position.set(x, 0.01, z)
    scene.add(entree)
  }

  // Le module d'arcade, produit par le script Blender (outils/module_arcade.py) : chargé une fois, posé sur chaque travée.
  // https://threejs.org/docs/pages/GLTFLoader.html
  const arcade = (await new GLTFLoader().loadAsync(fichierArcade)).scene
  const teinteTravee = new THREE.MeshLambertMaterial({ color: TEINTES.travee })
  arcade.traverse((objet) => {
    if (objet instanceof THREE.Mesh) objet.material = teinteTravee
  })
  const module = new THREE.Box3().setFromObject(arcade).getSize(new THREE.Vector3())
  for (const [x, z] of TRAVEES) {
    const travee = arcade.clone()
    travee.position.set(x, 0, z)
    scene.add(travee)
  }

  // Le joueur vu de l'extérieur : seulement en vue fixe (robot, mesure).
  const joueur = new THREE.Mesh(
    new THREE.CapsuleGeometry(RAYON_JOUEUR, HAUTEUR_JOUEUR - 2 * RAYON_JOUEUR),
    new THREE.MeshLambertMaterial({ color: 0x2f6fde }),
  )
  scene.add(joueur)

  function ajuster() {
    moteur.setPixelRatio(devicePixelRatio)
    moteur.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  }
  ajuster()
  addEventListener('resize', ajuster)

  return {
    moteur,
    /** Dimensions mesurées du module d'arcade une fois chargé, en mètres : largeur, hauteur, profondeur. */
    module: module.toArray(),
    /**
     * Dessine une image : le joueur est placé entre ses deux derniers pas (part de 0 à 1) pour un mouvement fluide.
     * Sans vue, la caméra est fixe, en hauteur, et couvre la salle.
     */
    dessiner(avant: Position, apres: Position, part: number, vue: Vue | null) {
      const x = avant.x + (apres.x - avant.x) * part
      const pieds = avant.pieds + (apres.pieds - avant.pieds) * part
      const z = avant.z + (apres.z - avant.z) * part
      joueur.visible = vue === null
      joueur.position.set(x, pieds + HAUTEUR_JOUEUR / 2, z)
      if (vue) {
        camera.position.set(x, pieds + HAUTEUR_YEUX, z)
        camera.rotation.set(vue.tangage, vue.lacet, 0)
      } else {
        camera.position.set(0, 26, 17)
        camera.lookAt(0, 0, 1.5)
      }
      moteur.render(scene, camera)
    },
  }
}

interface Position {
  x: number
  z: number
  pieds: number
}
