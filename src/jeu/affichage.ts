// L'affichage : lit le décor et l'état de la partie, ne décide de rien.
// three 0.188, WebGLRenderer, réglages de couleur par défaut : docs/recherche/three.md.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { ARENE, EMPLACEMENTS, ENTREES_ARENE, POINTS_D_ACHAT, type Surface } from '../partie/arene.ts'
import { ENTREES, STAND_DE_TIR, TRAVEES, type Decor, type Pave, type TypePave } from '../partie/decor.ts'
import { TYPES, type TypeEnnemi } from '../partie/ennemis.ts'
import type { NomArme } from '../partie/arme.ts'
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
  'garde-corps': 0x4f7a78,
  etal: 0x8f7a5c,
  borne: 0xe8833a,
}
// L'orange est réservé aux interactions (docs/GUIDE_NIVEAUX.md) : bornes et carrés des points d'achat, cadres des emplacements.
const TEINTE_INTERACTION = 0xe8833a
const TEINTE_ENTREE = 0xb23a3a
// Les ennemis : une teinte par type, une autre pendant le signal, une troisième quand une balle les touche.
const TEINTES_ENNEMIS: Record<TypeEnnemi, number> = { boule: 0x7a2e8c, blindee: 0x2e4a6b }
const TEINTE_SIGNAL = 0xffc83a
const TEINTE_TOUCHE = 0xffffff
const TEINTE_BARRICADE = 0x8a6a3f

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

function maillePave({ type, centre, taille, pente = 0, penteNord = 0 }: Pave, materiau: THREE.Material): THREE.Mesh {
  // Les tranches pleines sous une rampe et son garde-corps incliné ont des flancs dans le plan de ceux d'un autre pavé : dessinés
  // tels quels, les deux se brouillent à l'écran. On les dessine un centimètre en retrait de chaque côté ; leur collision garde ses cotes.
  const enRetrait = (type === 'rampe' && !pente && !penteNord) || (type === 'garde-corps' && pente !== 0)
  const [x, y, z] = [taille[0], taille[1], taille[2] - (enRetrait ? 0.02 : 0)]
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
  maille.rotation.set(penteNord, 0, pente)
  return maille
}

/** Un carré marqué au sol. */
function carre({ x, z, niveau }: Surface, materiau: THREE.Material): THREE.Mesh {
  const marque = new THREE.Mesh(new THREE.PlaneGeometry(x[1] - x[0], z[1] - z[0]), materiau)
  marque.rotation.x = -Math.PI / 2
  marque.position.set((x[0] + x[1]) / 2, niveau + 0.01, (z[0] + z[1]) / 2)
  return marque
}

/** Le cadre d'un emplacement de barricade : seuil, montants et linteau autour du passage, un peu plus épais que le mur. */
function cadre({ centre, taille }: (typeof EMPLACEMENTS)[keyof typeof EMPLACEMENTS], materiau: THREE.Material): THREE.Group {
  const groupe = new THREE.Group()
  const [largeur, axe] = taille[0] > taille[2] ? ([taille[0], 'x'] as const) : ([taille[2], 'z'] as const)
  const barre = 0.15
  // Chaque barre : sa longueur le long du passage, sa hauteur, puis sa place le long du passage et en hauteur, depuis le centre.
  for (const [long, haut, le, y] of [
    [largeur, barre, 0, -taille[1] / 2 + barre / 2],
    [largeur, barre, 0, taille[1] / 2 - barre / 2],
    [barre, taille[1], -largeur / 2 + barre / 2, 0],
    [barre, taille[1], largeur / 2 - barre / 2, 0],
  ] as const) {
    const maille = new THREE.Mesh(axe === 'x' ? new THREE.BoxGeometry(long, haut, taille[2] + 0.1) : new THREE.BoxGeometry(taille[0] + 0.1, haut, long), materiau)
    maille.position.set(centre[0] + (axe === 'x' ? le : 0), centre[1] + y, centre[2] + (axe === 'z' ? le : 0))
    groupe.add(maille)
  }
  return groupe
}

/** Une barricade : six planches en travers du passage, de bas en haut, avec du jour entre elles. Elles partagent leur matière. */
function planches({ centre, taille }: (typeof EMPLACEMENTS)[keyof typeof EMPLACEMENTS], materiau: THREE.Material): THREE.Mesh[] {
  const enX = taille[0] > taille[2]
  const largeur = Math.max(taille[0], taille[2]) - 0.3
  return Array.from({ length: 6 }, (_, rang) => {
    const planche = new THREE.Mesh(enX ? new THREE.BoxGeometry(largeur, 0.38, 0.12) : new THREE.BoxGeometry(0.12, 0.38, largeur), materiau)
    planche.position.set(centre[0], centre[1] - taille[1] / 2 + 0.25 + rang * 0.5, centre[2])
    // Clouées un peu de travers, une fois d'un côté, une fois de l'autre.
    planche.rotation[enX ? 'z' : 'x'] = rang % 2 ? 0.03 : -0.03
    return planche
  })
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
  // Deux décors, un seul montré à la fois : l'arène, où l'on joue, et le stand de tir, où tourne encore la mesure de E1.
  function construire({ paves }: Decor): THREE.Group {
    const groupe = new THREE.Group()
    for (const pave of paves) {
      if (pave.type === 'travee') continue // dessinée par le module d'arcade chargé, plus bas
      if (!materiaux.has(pave.type))
        materiaux.set(pave.type, new THREE.MeshLambertMaterial({ color: TEINTES[pave.type], map: carte }))
      groupe.add(maillePave(pave, materiaux.get(pave.type)!))
    }
    scene.add(groupe)
    return groupe
  }
  const arene = construire(ARENE)
  const stand = construire(STAND_DE_TIR)
  const marqueEntree = new THREE.MeshBasicMaterial({ color: TEINTE_ENTREE })
  const interaction = new THREE.MeshBasicMaterial({ color: TEINTE_INTERACTION })
  // Les marques sont dessinées par-dessus le sol qu'elles touchent presque : sans décalage, les deux se mêlent de loin.
  const marqueAchat = new THREE.MeshBasicMaterial({ color: TEINTE_INTERACTION, transparent: true, opacity: 0.45, polygonOffset: true, polygonOffsetFactor: -1 })
  for (const entree of Object.values(ENTREES_ARENE)) arene.add(carre(entree, marqueEntree))
  for (const point of Object.values(POINTS_D_ACHAT)) arene.add(carre(point, marqueAchat))
  // Un emplacement vide montre son cadre orange ; une barricade debout, ses planches.
  const barricades = Object.entries(EMPLACEMENTS).map(([nom, emplacement]) => {
    const materiau = new THREE.MeshLambertMaterial({ color: TEINTE_BARRICADE })
    const barricade = { nom, cadre: cadre(emplacement, interaction), planches: planches(emplacement, materiau), materiau }
    arene.add(barricade.cadre, ...barricade.planches)
    return barricade
  })
  for (const [x, z] of ENTREES) stand.add(carre({ x: [x - 1, x + 1], z: [z - 1, z + 1], niveau: 0 }, marqueEntree))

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
    stand.add(travee)
  }

  // Le joueur vu de l'extérieur : seulement en vue fixe (robot, mesure).
  const joueur = new THREE.Mesh(
    new THREE.CapsuleGeometry(RAYON_JOUEUR, HAUTEUR_JOUEUR - 2 * RAYON_JOUEUR),
    new THREE.MeshLambertMaterial({ color: 0x2f6fde }),
  )
  scene.add(joueur)

  // Les ennemis : des sphères créées à la demande, une par ennemi en jeu, à la taille de son type.
  const ennemis: THREE.Mesh<THREE.SphereGeometry, THREE.MeshLambertMaterial>[] = []
  const formes: Record<TypeEnnemi, THREE.SphereGeometry> = {
    boule: new THREE.SphereGeometry(TYPES.boule.rayon, 24, 16),
    blindee: new THREE.SphereGeometry(TYPES.blindee.rayon, 24, 16),
  }

  // L'arme : un bloc en bas à droite de la vue, qui sort du cadre pendant le rechargement. Chaque arme a ses proportions
  // (largeur, hauteur, longueur du bloc du pistolet), pour voir laquelle on a en main ; plus long, le bloc s'allonge vers l'avant.
  const arme = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, 0.4), new THREE.MeshLambertMaterial({ color: 0x33383c }))
  arme.position.set(0.2, -0.2, -0.45)
  camera.add(arme)
  const PROPORTIONS: Record<NomArme, [number, number, number]> = { pistolet: [1, 1, 1], pompe: [1.5, 1, 1.5], assaut: [1, 1.3, 1.8] }

  // Les boîtes de munitions lâchées : des blocs créés à la demande, dans l'orange des interactions.
  const boites: THREE.Mesh[] = []
  const formeBoite = new THREE.BoxGeometry(0.45, 0.3, 0.3)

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
     * Sans vue, c'est la mesure : le stand de tir, vu d'une caméra fixe, en hauteur, qui couvre la salle. Avec une vue, l'arène.
     */
    dessiner(avant: Pick<Etat, 'joueur' | 'ennemis'>, etat: Etat, part: number, vue: Vue | null) {
      const entre = (a: Position, b: Position) => ({ x: a.x + (b.x - a.x) * part, pieds: a.pieds + (b.pieds - a.pieds) * part, z: a.z + (b.z - a.z) * part })
      const { x, pieds, z } = entre(avant.joueur, etat.joueur)
      // Viser et recharger s'animent au même rythme quel que soit celui des images (30 % du chemin par soixantième de seconde).
      const maintenant = performance.now()
      const lissage = 1 - 0.7 ** Math.min(6, (maintenant - derniereImage) * 0.06)
      derniereImage = maintenant
      joueur.visible = stand.visible = vue === null
      arene.visible = vue !== null
      arme.visible = vue !== null
      joueur.position.set(x, pieds + HAUTEUR_JOUEUR / 2, z)
      for (let i = 0; i < Math.max(ennemis.length, etat.ennemis.length); i++) {
        let bloc = ennemis[i]
        if (!bloc) {
          bloc = ennemis[i] = new THREE.Mesh(formes.boule, new THREE.MeshLambertMaterial())
          scene.add(bloc)
        }
        const ennemi = etat.ennemis[i]
        bloc.visible = ennemi !== undefined
        if (!ennemi) continue
        // Placé entre ses deux derniers pas, comme le joueur ; à l'image où il apparaît, à sa position du pas.
        const place = entre(avant.ennemis.find((a) => a.id === ennemi.id) ?? ennemi, ennemi)
        bloc.geometry = formes[ennemi.type]
        bloc.position.set(place.x, place.pieds + TYPES[ennemi.type].rayon, place.z)
        bloc.material.color.set(ennemi.touche ? TEINTE_TOUCHE : ennemi.signal ? TEINTE_SIGNAL : TEINTES_ENNEMIS[ennemi.type])
      }
      // Abîmée, la barricade perd une planche sur deux ; frappée, elle blanchit un instant comme un ennemi touché.
      for (const { nom, cadre, planches, materiau } of barricades) {
        const emplacement = etat.emplacements.find((e) => e.nom === nom)
        const debout = emplacement !== undefined && emplacement.etat !== 'vide'
        cadre.visible = !debout
        for (const [rang, planche] of planches.entries()) planche.visible = debout && (emplacement.etat === 'intacte' || rang % 2 === 0)
        materiau.color.set(emplacement?.touche ? TEINTE_TOUCHE : TEINTE_BARRICADE)
      }
      for (let i = 0; i < Math.max(boites.length, etat.boites.length); i++) {
        let bloc = boites[i]
        if (!bloc) {
          bloc = boites[i] = new THREE.Mesh(formeBoite, interaction)
          scene.add(bloc)
        }
        const boite = etat.boites[i]
        bloc.visible = boite !== undefined
        if (boite) bloc.position.set(boite.x, boite.pieds + 0.15, boite.z)
      }
      const proportions = PROPORTIONS[etat.arme.portees[etat.arme.enMain]!.nom]
      arme.scale.set(...proportions)
      arme.position.z = -0.45 - (proportions[2] - 1) * 0.2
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
