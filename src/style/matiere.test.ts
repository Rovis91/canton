import { expect, test } from 'vitest'
import * as THREE from 'three'
import { creerLisere } from './matiere.ts'

test("le liseré de l'aperçu reste derrière le blanc, même quand le haut du mur passe derrière l'œil", () => {
  // La carte graphique est factice ici : on rejoue la seule ligne du programme qui touche à la profondeur.
  const programme = (creerLisere(new THREE.BufferGeometry()).material as THREE.ShaderMaterial).vertexShader
  const ligne = programme.match(/gl_Position\.z\b[^;]*;/g)!
  expect(ligne).toHaveLength(1)
  const reculer = new Function('gl_Position', 'projectionMatrix', ligne[0]!)
  const m = new THREE.PerspectiveCamera(75, 16 / 9, 0.05, 420).projectionMatrix
  const colonnes = [0, 4, 8, 12].map((i) => m.elements.slice(i, i + 4))
  const projeter = (z: number, recule: boolean) => {
    const p = new THREE.Vector4(0, 0, z, 1).applyMatrix4(m)
    if (recule) reculer(p, colonnes)
    return p
  }
  // Une planche debout, du pied devant l'œil au sommet derrière lui ; la carte interpole entre ses deux bouts.
  const long = (recule: boolean, t: number) => projeter(-2, recule).lerp(projeter(0.9, recule), t)
  for (let t = 0; t < 0.66; t += 0.02) {
    const [blanc, sombre] = [long(false, t), long(true, t)]
    expect(sombre.z / sombre.w).toBeGreaterThan(blanc.z / blanc.w)
  }
})
