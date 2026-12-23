// Lecture de la boîte englobante et des sommets d'un fichier GLB, sans three : sert au test du module d'arcade.
// Format : https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html (§ 4 « GLB File Format », § 3.6.2 pour min et max).

type Triplet = [number, number, number]

export function boiteGlb(octets: ArrayBuffer): { min: Triplet; max: Triplet; sommets: Triplet[] } {
  const vue = new DataView(octets)
  // Fichier tronqué ou d'une autre version : refusé avant toute lecture.
  if (octets.byteLength < 20 || vue.getUint32(4, true) !== 2 || vue.getUint32(8, true) !== octets.byteLength) throw new Error('Ce fichier n’est pas un GLB complet en version 2.')
  // En-tête : « glTF », version, longueur ; puis un premier bloc JSON (longueur, type, contenu).
  if (vue.getUint32(0, true) !== 0x46546c67 || vue.getUint32(16, true) !== 0x4e4f534a) throw new Error('Ce fichier n’est pas un GLB.')
  const longueurJson = vue.getUint32(12, true)
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(octets, 20, longueurJson)))
  // Le bloc binaire suit le JSON : 8 octets d'en-tête de bloc, puis les données.
  const binaire = 20 + longueurJson + 8
  const sommets: Triplet[] = []
  const min: Triplet = [Infinity, Infinity, Infinity]
  const max: Triplet = [-Infinity, -Infinity, -Infinity]
  // shortcut: ignore les transformations des nœuds (le script Blender les applique avant l'export) ; à reprendre si un modèle en porte.
  for (const maillage of json.meshes)
    for (const primitive of maillage.primitives) {
      const positions = json.accessors[primitive.attributes.POSITION]
      for (const axe of [0, 1, 2] as const) {
        min[axe] = Math.min(min[axe], positions.min[axe])
        max[axe] = Math.max(max[axe], positions.max[axe])
      }
      // Positions : trois nombres à simple précision par sommet, lus là où l'accesseur le dit.
      const depart = binaire + (json.bufferViews[positions.bufferView].byteOffset ?? 0) + (positions.byteOffset ?? 0)
      const pas = json.bufferViews[positions.bufferView].byteStride ?? 12
      for (let i = 0; i < positions.count; i++)
        sommets.push([0, 4, 8].map((d) => vue.getFloat32(depart + i * pas + d, true)) as Triplet)
    }
  return { min, max, sommets }
}
