// L'affichage : lit le décor et l'état de la partie, ne décide de rien.
// three 0.188, WebGLRenderer, réglages de couleur par défaut : docs/recherche/three.md.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { ENTREES, STAND_DE_TIR, TRAVEES, type Pave, type TypePave } from '../partie/decor.ts'
import { COTE_ENNEMI, HAUTEUR_ENNEMI } from '../partie/navigation.ts'
import { HAUTEUR_JOUEUR, HAUTEUR_YEUX, RAYON_JOUEUR, type Etat } from '../partie/partie.ts'
import { nomCarte } from './mesure.ts'
import type { Vue } from './touches.ts'
import fichierArcade from './arcade.glb?url'

const CHAMP = 75 // champ de vision vertical, en degrés
const CHAMP_VISEE = 55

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
// L'ennemi : une teinte à part, une autre pendant son signal, une troisième quand une balle le touche.
const TEINTE_ENNEMI = 0x7a2e8c
const TEINTE_SIGNAL = 0xffc83a
const TEINTE_TOUCHE = 0xffffff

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
  const camera = new THREE.PerspectiveCamera(CHAMP, 1, 0.05, 100)
  camera.rotation.order = 'YXZ'
  scene.add(camera)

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

  // Les ennemis : des blocs créés à la demande, un par ennemi en jeu.
  const ennemis: THREE.Mesh<THREE.BoxGeometry, THREE.MeshLambertMaterial>[] = []
  const formeEnnemi = new THREE.BoxGeometry(COTE_ENNEMI, HAUTEUR_ENNEMI, COTE_ENNEMI)

  // L'arme : un bloc en bas à droite de la vue, qui sort du cadre pendant le rechargement.
  const arme = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, 0.4), new THREE.MeshLambertMaterial({ color: 0x33383c }))
  arme.position.set(0.2, -0.2, -0.45)
  camera.add(arme)

  // Les marques d'impact : un petit nombre de points sombres, réemployés tour à tour.
  const marques = Array.from({ length: 40 }, () => new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: 0x1a1a1a })))
  let marquesPosees = 0
  for (const m of marques) {
    m.visible = false
    scene.add(m)
  }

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
    /** Dimensions mesurées du module d'arcade une fois chargé, en mètres : largeur, hauteur, profondeur. */
    module: module.toArray(),
    carte: (() => {
      const gl = moteur.getContext()
      const nom = nomCarte(gl.getParameter(gl.RENDERER), null)
      if (nom !== 'inconnue') return nom
      // L'extension n'est demandée que si RENDERER ne nomme pas de carte : Firefox avertit en console quand on la lit.
      const extension = gl.getExtension('WEBGL_debug_renderer_info')
      return nomCarte(null, extension && gl.getParameter(extension.UNMASKED_RENDERER_WEBGL))
    })(),
    /** Impose la taille du rendu, ou la rend à la fenêtre (null). */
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
    /**
     * Dessine une image : le joueur est placé entre ses deux derniers pas (part de 0 à 1) pour un mouvement fluide.
     * Sans vue, la caméra est fixe, en hauteur, et couvre la salle.
     */
    dessiner(avant: Pick<Etat, 'joueur' | 'ennemis'>, etat: Etat, part: number, vue: Vue | null) {
      const entre = (a: Position, b: Position) => ({ x: a.x + (b.x - a.x) * part, pieds: a.pieds + (b.pieds - a.pieds) * part, z: a.z + (b.z - a.z) * part })
      const { x, pieds, z } = entre(avant.joueur, etat.joueur)
      // Viser et recharger s'animent au même rythme quel que soit celui des images (30 % du chemin par soixantième de seconde).
      const maintenant = performance.now()
      const lissage = 1 - 0.7 ** Math.min(6, (maintenant - derniereImage) * 0.06)
      derniereImage = maintenant
      joueur.visible = vue === null
      arme.visible = vue !== null
      joueur.position.set(x, pieds + HAUTEUR_JOUEUR / 2, z)
      for (let i = 0; i < Math.max(ennemis.length, etat.ennemis.length); i++) {
        let bloc = ennemis[i]
        if (!bloc) {
          bloc = ennemis[i] = new THREE.Mesh(formeEnnemi, new THREE.MeshLambertMaterial())
          scene.add(bloc)
        }
        const ennemi = etat.ennemis[i]
        bloc.visible = ennemi !== undefined
        if (!ennemi) continue
        // Placé entre ses deux derniers pas, comme le joueur ; à l'image où un ennemi apparaît ou disparaît, à sa position du pas.
        const place = avant.ennemis.length === etat.ennemis.length ? entre(avant.ennemis[i]!, ennemi) : ennemi
        bloc.position.set(place.x, place.pieds + HAUTEUR_ENNEMI / 2, place.z)
        bloc.material.color.set(ennemi.touche ? TEINTE_TOUCHE : ennemi.signal ? TEINTE_SIGNAL : TEINTE_ENNEMI)
      }
      if (vue) {
        camera.position.set(x, pieds + HAUTEUR_YEUX, z)
        // Le recul relève la vue ; viser resserre le champ ; recharger fait sortir l'arme du cadre.
        camera.rotation.set(Math.min(Math.PI / 2, vue.tangage + (etat.arme.recul * Math.PI) / 180), vue.lacet, 0)
        camera.fov += ((etat.arme.vise ? CHAMP_VISEE : CHAMP) - camera.fov) * lissage
        arme.position.y += ((etat.arme.recharge > 0 ? -0.7 : -0.2) - arme.position.y) * lissage
      } else {
        camera.position.set(0, 26, 17)
        camera.lookAt(0, 0, 1.5)
        camera.fov = CHAMP
      }
      camera.updateProjectionMatrix()
      moteur.render(scene, camera)
    },
  }
}

interface Position {
  x: number
  z: number
  pieds: number
}
