// Calcule ce qui se voit de chaque endroit (vues.ts) : le quartier dessiné autour de l'œil, chaque objet d'une couleur à lui, de près en près, là où un corps
// peut se tenir. Les papiers n'y sont pas : déchirés, ils laissent voir à travers, et tous ensemble ils ne pèsent rien. Lancé par outils/blender/decor/vues.mjs après chaque grand calcul de lumière ; le jeu ne charge pas ce fichier.
import * as THREE from 'three'
import { XIGUAN } from '../partie/xiguan.ts'
import urlQuartier from './modeles/quartier.glb?url'
import { creerQuartier, QUARTIER } from './quartier.ts'
import { avecVoisines, casesTouchees, CASES, caseDe, completer, ecrireVues, empreinte, lireVues, marqueDuModele, NOMBRE } from './vues.ts'

const { pas: PAS, finesse: COTE } = CASES

/** La liste d'un décor d'avant, servie par vues.mjs, si elle va avec son décor et si les sols et les réglages n'ont pas changé depuis. */
async function lireBase() {
  const [vues, json, glb] = await Promise.all(['vues.bin', 'quartier.json', 'quartier.glb'].map(async (f) => (await fetch(`/base/${f}`)).arrayBuffer()))
  if (!vues!.byteLength) return null
  const decor = JSON.parse(new TextDecoder().decode(json)) as typeof QUARTIER
  const voit = lireVues(vues!, empreinte(decor))
  if (!voit || new Uint32Array(vues!, 4, 1)[0] !== marqueDuModele(new Uint8Array(glb!), XIGUAN.paves)) return null
  return { decor, voit }
}

/** Le fichier entier, en base 64 : ce qu'une page sait rendre à celui qui la pilote. partiel : seulement autour de ce qui a bougé depuis le décor de base. */
export async function fabriquer(partiel = false) {
  const base = partiel ? await lireBase() : null
  if (partiel && !base) throw new Error('partiel impossible : la liste de base ne va pas avec son décor, ou les sols ont changé')
  const touchees = base && casesTouchees(base.decor, QUARTIER)
  if (base && !touchees) throw new Error('partiel impossible : une pièce de plus de 2,5 m a bougé, ou le décor de base ne dit pas la forme de ses modèles')
  const modele = marqueDuModele(new Uint8Array(await (await fetch(urlQuartier)).arrayBuffer()), XIGUAN.paves)
  const moteur = new THREE.WebGLRenderer(), debut = performance.now()
  const legers = Object.values(QUARTIER.objets).map((o) => o.triangles <= CASES.leger)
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
  const [NX, NZ] = CASES.nombre
  moteur.setClearColor(0, 0)
  const dans = (x: number, y: number, z: number) => XIGUAN.paves.some(({ centre: c, taille: t }) => Math.abs(x - c[0]) < t[0] / 2 && Math.abs(y - c[1]) < t[1] / 2 && Math.abs(z - c[2]) < t[2] / 2)
  const [demi, quart] = [CASES.cote / 2, PAS / 4]
  let prises = 0
  // Une case n'a de liste que si elle a un sol à sa couche, et tous ses points de vue sont alors pris, même au-delà d'un garde-corps.
  for (let c = 0; c < NOMBRE; c++) {
    const [cx, cz, couche] = [CASES.debut + CASES.cote * (c % NX) + demi, CASES.debut + CASES.cote * (Math.floor(c / NX) % NZ) + demi, CASES.couches[Math.floor(c / NX / NZ)]!]
    if (XIGUAN.paves.some(({ centre: p, taille: t }) => Math.abs(cx - p[0]) < t[0] / 2 + demi && Math.abs(cz - p[2]) < t[2] / 2 + demi && p[1] + t[1] / 2 > couche.sol[0] && p[1] + t[1] / 2 < couche.sol[1])) cases[c] = new Uint8Array(poses)
  }
  if (touchees) console.log(`partiel : ${cases.filter((l, c) => l && touchees.has(c)).length} cases à refaire sur ${cases.filter((l) => l).length}`)
  // Arrêté en route, il reprend où il en était : la case à faire, puis les listes déjà commencées (vues.mjs les garde), pour ce décor-ci seulement.
  const reprise = `/reprise/${modele}-${empreinte()}`, listes = cases.filter((l) => l !== null)
  const garde = base ? new Uint8Array() : new Uint8Array(await (await fetch(reprise)).arrayBuffer()), depart = garde.length ? new Uint32Array(garde.buffer, 0, 1)[0]! : 0
  if (depart) listes.forEach((l, i) => l.set(garde.subarray(4 + i * poses, 4 + (i + 1) * poses)))
  for (const [c, siens] of cases.entries()) {
    if (c < depart) continue
    if (!base && c % 50 === 0 && c > depart) await fetch(reprise, { method: 'POST', body: new Blob([new Uint32Array([c]), ...listes as Uint8Array<ArrayBuffer>[]]) })
    if (!base && c % 50 === 0) console.log(`case ${c} sur ${NOMBRE} : ${prises} points de vue, ${Math.round((performance.now() - debut) / 1000)} s`)
    if (!siens || (touchees && !touchees.has(c))) continue
    const [x0, z0, couche] = [CASES.debut + CASES.cote * (c % NX), CASES.debut + CASES.cote * (Math.floor(c / NX) % NZ), CASES.couches[Math.floor(c / NX / NZ)]!]
    for (const y of couche.yeux) for (let i = 0; i < CASES.cote; i++) for (let j = i % 2; j < CASES.cote; j += PAS) {
        const [x, z] = [x0 + i + quart, z0 + j + quart]
        if (dans(x, y, z)) continue
        cube.position.set(x, y, z)
        cube.updateMatrixWorld()
        const vus = Uint8Array.from({ length: poses }, (_, p) => +legers[QUARTIER.poses[p]![0]!]!)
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
        if (moteur.getContext().isContextLost()) throw new Error('la carte graphique a lâché : relancer, le calcul reprend à la dernière sauvegarde')
        prises++
        // Ce point compte pour sa case et pour celles qu'il touche à deux mètres et demi près : ce qui ne se voit que par une fente, entre deux points, y est aussi.
        for (const autre of new Set([-2.5, 0, 2.5].flatMap((a) => [-2.5, 0, 2.5].map((b) => caseDe(x + a, y, z + b))))) {
          const siennes = cases[autre]
          if (siennes) for (let p = 0; p < poses; p++) siennes[p]! |= vus[p]!
        }
    }
    await new Promise((r) => setTimeout(r))
  }
  const octets = ecrireVues(base ? completer(avecVoisines(cases), base.voit, base.decor, QUARTIER) : avecVoisines(cases), poses, modele)
  return Array.from({ length: Math.ceil(octets.length / 30000) }, (_, i) => btoa(String.fromCharCode(...octets.subarray(30000 * i, 30000 * (i + 1))))).join('')
}
