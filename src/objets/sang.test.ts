// Le sang dessiné : chaque dessin a sa case, et deux taches voisines ne montrent jamais le même.
import * as THREE from 'three'
import { expect, test } from 'vitest'
import { caseDe, FAMILLES } from './sang.ts'
import { creerTraces, NOMBRE_BRULURES, type Appui } from './traces.ts'

const noms = Object.keys(FAMILLES) as (keyof typeof FAMILLES)[]

test('chaque image de chaque dessin tient dans la planche, sans en recouvrir une autre ni la bande de la chair', () => {
  const cases = noms.flatMap((nom) =>
    Array.from({ length: FAMILLES[nom].tirages }, (_, i) => caseDe(nom, i)).flatMap(([u, v, l, h]) => Array.from({ length: FAMILLES[nom].images }, (_, k) => [u + k * l, v, u + (k + 1) * l, v + h] as const)))
  cases.push([0.5, 2176 / 2304, 1, 1])
  for (const [i, [a, b, c, d]] of cases.entries()) {
    expect(Math.min(a, b, 1 - c, 1 - d)).toBeGreaterThanOrEqual(-1e-9)
    for (const [e, f, g, h] of cases.slice(i + 1)) expect(Math.min(c, g) - Math.max(a, e) > 1e-9 && Math.min(d, h) - Math.max(b, f) > 1e-9).toBe(false)
  }
})

/** Les dessins montrés, une fois posées `combien` taches de cette sorte, à 10 cm l'une de l'autre. */
function poser(sorte: 'tache' | 'mare' | 'trainee', combien: number, normale: Appui['normale'] = [0, 1, 0]) {
  const scene = new THREE.Scene()
  const traces = creerTraces(scene, () => 1, { value: 0 })
  for (let i = 0; i < combien; i++) traces.poser({ centre: [i * 0.1, 0, 0], normale, rayon: 0.4 }, [0, normale[1] ? 0 : -1, 1], sorte)
  const { trace, dessin } = (scene.getObjectByName('traces') as THREE.InstancedMesh).geometry.attributes as Record<string, THREE.BufferAttribute>
  return Array.from({ length: trace!.count }, (_, i) => i).filter((i) => i >= NOMBRE_BRULURES && trace!.getW(i) > 0).map((i) => [dessin!.getX(i), dessin!.getY(i), dessin!.getZ(i)])
}
const differents = (dessins: number[][]) => new Set(dessins.map((d) => d.join())).size

test('deux taches voisines ne sont jamais le même dessin : tous servent, retournés compris, avant qu’un seul revienne', () => {
  for (const [sorte, normale] of [['tache', [0, 1, 0]], ['tache', [0, 0, 1]], ['trainee', [0, 1, 0]], ['mare', [0, 1, 0]]] as const) {
    const famille = sorte === 'tache' && !normale[1] ? 'coulure' : sorte
    const tous = FAMILLES[famille].tirages * 2
    for (let fois = 0; fois < 10; fois++) expect(differents(poser(sorte, tous, [...normale])), famille).toBe(tous)
  }
})

test('on tire sans fin au même endroit : jamais deux fois le même dessin à moins d’un mètre, au sol comme au mur ; aucune mare n’en efface une autre', () => {
  for (const [sorte, normale, large] of [['tache', [0, 1, 0], 5], ['tache', [0, 0, 1], 5], ['tache', [0, 1, 0], 0.5], ['trainee', [0, 1, 0], 2]] as const) {
    const scene = new THREE.Scene()
    const instant = { value: 0 }
    const traces = creerTraces(scene, () => 1, instant)
    for (let i = 0; i < 300; i++) {
      instant.value += 0.05
      const [a, b] = [large * Math.random(), large * Math.random()]
      traces.poser({ centre: normale[1] ? [a, 0, b] : [a, b, 0], normale: [...normale], rayon: 0.4 }, [0, normale[1] ? 0 : -1, 1], sorte)
    }
    const lot = scene.getObjectByName('traces') as THREE.InstancedMesh
    const { trace, dessin } = lot.geometry.attributes as Record<string, THREE.BufferAttribute>
    const m4 = new THREE.Matrix4()
    const vues = Array.from({ length: trace!.count }, (_, i) => i).filter((i) => trace!.getW(i) > 0).map((i) => (lot.getMatrixAt(i, m4), { ou: new THREE.Vector3().setFromMatrixPosition(m4), quoi: [0, 1, 2].map((k) => dessin!.getComponent(i, k)).join() }))
    expect(vues.length).toBeGreaterThan(6)
    // Tout tient dans un mètre : restent les seize dernières, jamais une fraîche ne s'efface.
    if (large === 0.5) expect(Array.from({ length: trace!.count }, (_, i) => i).filter((i) => trace!.getW(i) > 0).map((i) => Math.round(trace!.getX(i) / 0.05)).sort((a, b) => a - b)).toEqual(Array.from({ length: 16 }, (_, i) => 285 + i))
    for (const [i, a] of vues.entries()) for (const b of vues.slice(i + 1)) if (a.quoi === b.quoi) expect(a.ou.distanceTo(b.ou)).toBeGreaterThanOrEqual(1)
  }
  expect(poser('mare', 30)).toHaveLength(30)
})

test('sur un mur la tache coule ; au sol, non', () => {
  const rangee = (famille: 'tache' | 'coulure') => caseDe(famille, 0)[1]
  for (const [, v] of poser('tache', 5, [0, 0, 1])) expect(v).toBeCloseTo(rangee('coulure'))
  for (const [, v] of poser('tache', 5)) expect(v).toBeCloseTo(rangee('tache'))
})
