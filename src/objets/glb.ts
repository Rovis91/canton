// Les modèles « tassés » (outils/blender/style/glb.py, tasser) : les mêmes nombres, rangés pour que la compression du serveur en gagne plus de la
// moitié. Chaque nombre est écrit comme son écart au sommet d'avant, puis les octets sont regroupés par rang. Rien n'est perdu.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

interface Entete {
  asset?: { extras?: { tasse?: boolean } }
  accessors: { bufferView: number; componentType: number; count: number; type: string }[]
  bufferViews: { byteOffset?: number; byteStride?: number }[]
}
const OCTETS: Record<number, number> = { 5120: 1, 5121: 1, 5122: 2, 5123: 2 }
const NOMBRES: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }

/** Remet un .glb tassé dans l'ordre que tout le monde lit. Un autre .glb est rendu tel quel. */
export function detasser(fichier: ArrayBuffer): ArrayBuffer {
  const long = new DataView(fichier).getUint32(12, true)
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(fichier, 20, long))) as Entete
  if (!json.asset?.extras?.tasse) return fichier
  const rendu = fichier.slice(0)
  for (const { bufferView, componentType, count, type } of json.accessors) {
    const octets = OCTETS[componentType]
    if (!octets) continue // les grands index restent comme ils sont
    const { byteOffset = 0, byteStride } = json.bufferViews[bufferView]!
    const n = byteStride ? byteStride / octets : NOMBRES[type]!
    const range = new Uint8Array(fichier, 28 + long + byteOffset, count * n * octets)
    if (octets === 1) {
      const cible = new Uint8Array(rendu, 28 + long + byteOffset, count * n)
      for (let k = 0; k < n; k++) for (let i = 0, v = 0; i < count; i++) cible[i * n + k] = v = (v + range[k * count + i]!) & 255
    } else {
      const cible = new Uint16Array(rendu, 28 + long + byteOffset, count * n)
      for (let k = 0; k < n; k++) {
        const [bas, haut] = [2 * k * count, (2 * k + 1) * count]
        for (let i = 0, v = 0; i < count; i++) {
          const e = range[bas + i]! | (range[haut + i]! << 8)
          cible[i * n + k] = v = (v + ((e >>> 1) ^ -(e & 1))) & 65535
        }
      }
    }
  }
  return rendu
}

/** GLTFLoader, qui lit aussi les modèles tassés. */
export class ChargeurDeModeles extends GLTFLoader {
  override parse(...[donnees, ...reste]: Parameters<GLTFLoader['parse']>) {
    super.parse(donnees instanceof ArrayBuffer ? detasser(donnees) : donnees, ...reste)
  }
}
