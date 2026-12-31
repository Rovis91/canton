// Un modèle défait en ses pièces : chaque planche, brique ou bambou est un îlot de triangles que rien ne relie aux autres.
// Quand il cède, ce sont elles qui tombent (debris.ts), de là où elles étaient.
import * as THREE from 'three'

export interface Piece {
  /** Autour de son centre, en mètres. */
  geometrie: THREE.BufferGeometry
  /** Où elle est dans le modèle (m). */
  centre: THREE.Vector3
  /** Ses coins, pour la physique. */
  points: Float32Array
  /** Sa plus grande longueur (m). */
  taille: number
}

/** `echelle` : ce qui remet en mètres un modèle écrit en entiers. Les pièces plus petites que `mini` (clous, liens) sont laissées. */
export function defaire(geometrie: THREE.BufferGeometry, echelle: THREE.Vector3, mini = 0.12): Piece[] {
  const [position, index] = [geometrie.getAttribute('position'), geometrie.getIndex()!]
  // Deux sommets au même endroit sont le même coin : une arête vive en a plusieurs.
  const [coins, parLieu] = [new Int32Array(position.count), new Map<string, number>()]
  for (let i = 0; i < position.count; i++) {
    const lieu = `${position.getX(i).toFixed(4)} ${position.getY(i).toFixed(4)} ${position.getZ(i).toFixed(4)}`
    coins[i] = parLieu.get(lieu) ?? parLieu.set(lieu, i).get(lieu)!
  }
  const chef = Int32Array.from({ length: position.count }, (_, i) => i)
  const trouver = (i: number): number => {
    while (chef[i] !== i) i = chef[i] = chef[chef[i]!]!
    return i
  }
  for (let c = 0; c < index.count; c += 3) for (const k of [1, 2]) chef[trouver(coins[index.getX(c + k)]!)] = trouver(coins[index.getX(c)]!)
  const ilots = new Map<number, number[]>()
  for (let c = 0; c < index.count; c++) {
    const i = index.getX(c)
    const la = trouver(coins[i]!)
    ilots.get(la)?.push(i) ?? ilots.set(la, [i])
  }
  const p = new THREE.Vector3()
  return [...ilots.values()].flatMap((tous) => {
    const sommets = [...new Set(tous)]
    const rang = new Map(sommets.map((i, j) => [i, j]))
    const metres = new THREE.BufferAttribute(new Float32Array(3 * sommets.length), 3)
    const boite = new THREE.Box3()
    for (const [j, i] of sommets.entries()) {
      p.fromBufferAttribute(position, i).multiply(echelle)
      metres.setXYZ(j, p.x, p.y, p.z)
      boite.expandByPoint(p)
    }
    const taille = boite.getSize(p).length()
    if (taille < mini) return []
    const neuve = new THREE.BufferGeometry().setIndex(tous.map((i) => rang.get(i)!))
    // L'usure et les traits se lisent sur la pièce à sa place dans le modèle (`vMasque`, src/style/matiere.ts).
    neuve.setAttribute('repos', new THREE.BufferAttribute(Float32Array.from(metres.array, (v) => v * 3.2), 3))
    for (const [nom, valeurs] of Object.entries(geometrie.attributes)) {
      if (nom === 'position') continue
      const { itemSize, normalized, array } = valeurs as THREE.BufferAttribute
      const copie = new THREE.BufferAttribute(new (array.constructor as Float32ArrayConstructor)(sommets.length * itemSize), itemSize, normalized)
      for (const [j, i] of sommets.entries()) for (let k = 0; k < itemSize; k++) copie.setComponent(j, k, valeurs.getComponent(i, k))
      neuve.setAttribute(nom, copie)
    }
    const centre = boite.getCenter(new THREE.Vector3())
    neuve.setAttribute('position', metres)
    neuve.translate(-centre.x, -centre.y, -centre.z)
    return [{ geometrie: neuve, centre, points: Float32Array.from(metres.array), taille }]
  })
}
