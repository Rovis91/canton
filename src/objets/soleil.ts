// L'ombre au soleil de ce qui casse ou se pose : barricades, murs, tourelles, palissades, cloisons, tas de caisses. La lumière cuite ne les connaît pas ;
// le décor et les rayons de soleil lisent ici ce qu'elles cachent. Une image de profondeur vue du soleil, refaite seulement quand une pièce change.
// three 0.188, https://threejs.org/docs/pages/DepthTexture.html
import * as THREE from 'three'
import { TEMPLE, VILLAGE } from '../style/ambiance.ts'
import { SOLEIL, reglages } from '../style/matiere.ts'

/** Le quartier, en mètres, vu du soleil. shortcut: une seule image pour toute la carte, 8 cm par point ; à resserrer si la carte grandit. */
const [CENTRE, LARGE, HAUT] = VILLAGE ? [new THREE.Vector3(86, 3, 62), 176, 128] : TEMPLE ? [new THREE.Vector3(50, 5, 107), 224, 164] : [new THREE.Vector3(60, 3, 58), 176, 128]
const LOIN = 120
const TAILLE = [Math.round(LARGE * 11.64), Math.round(HAUT * 11.64)] as const

/** Remet un point du monde dans l'image du soleil : x et y y vont de 0 à 1, z est la profondeur. */
export function oeilDuSoleil() {
  const oeil = new THREE.OrthographicCamera(-LARGE / 2, LARGE / 2, HAUT / 2, -HAUT / 2, 0, 2 * LOIN)
  oeil.position.copy(CENTRE).addScaledVector(SOLEIL, LOIN)
  oeil.lookAt(CENTRE)
  oeil.updateMatrixWorld()
  const vers = new THREE.Matrix4().makeTranslation(0.5, 0.5, 0.5).scale(new THREE.Vector3(0.5, 0.5, 0.5)).multiply(oeil.projectionMatrix).multiply(oeil.matrixWorldInverse)
  return { oeil, vers }
}

export function creerOmbresAuSoleil(moteur: THREE.WebGLRenderer) {
  const { oeil, vers } = oeilDuSoleil()
  const profondeur = new THREE.DepthTexture(...TAILLE, THREE.UnsignedIntType)
  profondeur.compareFunction = THREE.LessEqualCompare
  profondeur.minFilter = profondeur.magFilter = THREE.LinearFilter
  const image = new THREE.WebGLRenderTarget(...TAILLE, { format: THREE.RedFormat, depthTexture: profondeur })
  const pieces = new THREE.Scene()
  pieces.overrideMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false })
  /** Refait l'image avec les seules pièces debout. */
  return (debout: THREE.Object3D[]) => {
    pieces.clear()
    for (const d of debout) {
      d.updateWorldMatrix(true, true)
      d.traverse((o) => {
        if (!(o as THREE.Mesh).isMesh) return
        const m = new THREE.Mesh((o as THREE.Mesh).geometry)
        m.matrixAutoUpdate = false
        m.matrix.copy(o.matrixWorld)
        pieces.add(m)
      })
    }
    const sortie = moteur.getRenderTarget()
    moteur.setRenderTarget(image)
    moteur.render(pieces, oeil)
    moteur.setRenderTarget(sortie)
    reglages.ombres.value = profondeur
    reglages.versSoleil.value.copy(vers)
  }
}
