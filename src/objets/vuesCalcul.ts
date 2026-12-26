// Calcule ce qui se voit de chaque endroit (vues.ts) : le quartier dessiné autour de l'œil, chaque objet d'une couleur à lui, tous les deux mètres là où un
// corps peut se tenir. Les papiers n'y sont pas : déchirés, ils laissent voir à travers, et tous ensemble ils ne pèsent rien. Lancé par outils/blender/decor/vues.mjs après chaque grand calcul de lumière ; le jeu ne charge pas ce fichier.
import * as THREE from 'three'
import { XIGUAN } from '../partie/xiguan.ts'
import urlQuartier from './modeles/quartier.glb?url'
import { creerQuartier, QUARTIER } from './quartier.ts'
import { avecVoisines, CASES, caseDe, ecrireVues, marqueDuModele, NOMBRE } from './vues.ts'

const PAS = 2
const COTE = 1024
/** Une pièce de peu de triangles (mur, toit, sol) se dessine toujours : manquée par le calcul, elle laisserait voir le ciel au bout d'une fenêtre. */
const LEGER = 400
/** L'œil au-dessus de ses pieds : un peu sous la hauteur d'homme, et en plein saut. */
const YEUX = [1.3, 2.4]

/** Le fichier entier, en base 64 : ce qu'une page sait rendre à celui qui la pilote. */
export async function fabriquer() {
  const modele = marqueDuModele(new Uint8Array(await (await fetch(urlQuartier)).arrayBuffer()), XIGUAN.paves)
  const moteur = new THREE.WebGLRenderer(), debut = performance.now()
  const legers = Object.values(QUARTIER.objets).map((o) => o.triangles <= LEGER)
  const { lot } = await creerQuartier(moteur, new THREE.Scene())
  const poses = lot.instanceCount
  const scene = new THREE.Scene().add(lot)
  lot.material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: `flat varying vec3 vRang;
      #include <batching_pars_vertex>
      void main() { float r = getIndirectIndex(gl_DrawID); float n = r + 1.0; vRang = vec3(mod(n, 256.0), floor(n / 256.0), 0.0) / 255.0; gl_Position = projectionMatrix * viewMatrix * getBatchingMatrix(r) * vec4(position, 1.0); }`,
    fragmentShader: 'flat varying vec3 vRang; void main() { gl_FragColor = vec4(vRang, 1.0); }',
  })
  for (let i = 0; i < poses; i++) lot.setVisibleAt(i, true)
  const image = new THREE.WebGLRenderTarget(COTE, COTE)
  const cube = new THREE.CubeCamera(0.05, 250, new THREE.WebGLCubeRenderTarget(1))
  cube.coordinateSystem = moteur.coordinateSystem
  cube.updateCoordinateSystem()
  const points = new Uint8Array(COTE * COTE * 4), rangs = new Uint32Array(points.buffer)
  const cases: (Uint8Array | null)[] = Array(NOMBRE).fill(null)
  moteur.setClearColor(0, 0)
  const [large, long] = [CASES.nombre[0] * CASES.cote, CASES.nombre[1] * CASES.cote]
  let prises = 0
  for (let x = CASES.debut + PAS / 2; x < CASES.debut + large; x += PAS) {
    for (let z = CASES.debut + PAS / 2; z < CASES.debut + long; z += PAS) {
      const pieds = new Set(XIGUAN.paves.filter(({ centre: c, taille: t }) => Math.abs(x - c[0]) < t[0] / 2 + 1 && Math.abs(z - c[2]) < t[2] / 2 + 1).map(({ centre: c, taille: t }) => Math.round((c[1] + t[1] / 2) * 2) / 2).filter((y) => y > -0.6 && y < 7.1)) // plus haut, l'œil dépasse les toits et tout se dessine
      const hauteurs = [...pieds].flatMap((y) => YEUX.map((o) => y + o))
      for (const y of hauteurs) {
        const vus = Uint8Array.from({ length: poses }, (_, p) => +legers[QUARTIER.poses[p]![0]!]!)
        cube.position.set(x, y, z)
        cube.updateMatrixWorld()
        for (const face of cube.children as THREE.PerspectiveCamera[]) {
          moteur.setRenderTarget(image)
          moteur.render(scene, face)
          moteur.readRenderTargetPixels(image, 0, 0, COTE, COTE, points)
          for (let i = 0, dernier = 0; i < rangs.length; i++) {
            const r = rangs[i]!
            if (r === dernier) continue
            dernier = r
            if (r & 0xffff) vus[(r & 0xffff) - 1] = 1
          }
        }
        prises++
        // Ce point compte pour sa case et pour celles qu'il touche à deux mètres et demi près : ce qui ne se voit que par une fente, entre deux points, y est aussi.
        const autour = new Set([-2.5, 0, 2.5].flatMap((a) => [-2.5, 0, 2.5].flatMap((b) => [-1, 0, 1].map((h) => caseDe(x + a, y + h, z + b)))))
        for (const c of autour) if (c >= 0) {
          const siens = (cases[c] ??= new Uint8Array(poses))
          for (let p = 0; p < poses; p++) siens[p]! |= vus[p]!
        }
      }
    }
    console.log(`${x} : ${prises} points de vue, ${Math.round((performance.now() - debut) / 1000)} s`)
    await new Promise((r) => setTimeout(r))
  }
  const octets = ecrireVues(avecVoisines(cases), poses, modele)
  return Array.from({ length: Math.ceil(octets.length / 30000) }, (_, i) => btoa(String.fromCharCode(...octets.subarray(30000 * i, 30000 * (i + 1))))).join('')
}
