// Lecture de la boîte englobante d'un fichier GLB, sans three : sert au test du module d'arcade.
// Format : https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html (§ 4 « GLB File Format », § 3.6.2 pour min et max).

type Triplet = [number, number, number]

export function boiteGlb(octets: ArrayBuffer): { min: Triplet; max: Triplet } {
  const vue = new DataView(octets)
  // En-tête : « glTF », version, longueur ; puis un premier bloc JSON (longueur, type, contenu).
  if (vue.getUint32(0, true) !== 0x46546c67 || vue.getUint32(16, true) !== 0x4e4f534a) throw new Error('Ce fichier n’est pas un GLB.')
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(octets, 20, vue.getUint32(12, true))))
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
    }
  return { min, max }
}
