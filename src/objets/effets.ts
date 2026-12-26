// Ce qui vole un instant : poussière et trou d'une balle, éclats d'une barricade, feu et fumée d'un bidon. Tout part en un seul dessin :
// un anneau de points, les plus vieux réemployés. Aucun calcul par point ici : chacun naît avec sa vitesse, la carte graphique le déplace.
// three 0.188, https://threejs.org/docs/pages/Points.html
import * as THREE from 'three'
import { auPlusPres, type Volume } from '../partie/decor.ts'
import type { Trio } from './donnees.ts'
import { ETALONNAGE, reglages } from '../style/matiere.ts'

const NOMBRE = 512
/** Un point : [vitesse (m/s), chute (m/s²), vie (s), tailles de départ et de fin (m), couleur, opacité, part de lumière propre]. */
interface Sorte {
  chute: number
  vie: number
  tailles: [number, number]
  couleur: Trio
  opacite: number
  lueur: number
}
const TROU: Sorte = { chute: 0, vie: 20, tailles: [0.07, 0.07], couleur: [0.012, 0.014, 0.012], opacite: 0.9, lueur: 0 }
const POUSSIERE: Sorte = { chute: 0.6, vie: 0.7, tailles: [0.12, 0.7], couleur: [0.36, 0.37, 0.3], opacite: 0.5, lueur: 0 }
const ECLAT: Sorte = { chute: 9.8, vie: 0.8, tailles: [0.13, 0.09], couleur: [0.42, 0.31, 0.16], opacite: 1, lueur: 0 }
const FEU: Sorte = { chute: -3, vie: 0.45, tailles: [0.7, 2.6], couleur: [0.95, 0.26, 0.04], opacite: 0.55, lueur: 0.6 }
const FUMEE: Sorte = { chute: -0.8, vie: 2.6, tailles: [1.0, 4.4], couleur: [0.045, 0.048, 0.04], opacite: 0.42, lueur: 0 }
const ETINCELLE: Sorte = { chute: 9.8, vie: 0.9, tailles: [0.07, 0.03], couleur: [2.4, 1.2, 0.35], opacite: 1, lueur: 1 }

/** jour : la lumière qu'il fait en un point (`quartier.jour`) ; la poussière d'une salle sombre est sombre, le feu non. */
export function creerEffets(moteur: THREE.WebGLRenderer, scene: THREE.Object3D, jour: (p: THREE.Vector3) => number) {
  const forme = new THREE.BufferGeometry()
  const champ = (nom: string, n: number) => {
    const a = new THREE.BufferAttribute(new Float32Array(NOMBRE * n), n).setUsage(THREE.DynamicDrawUsage)
    forme.setAttribute(nom, a)
    return a
  }
  const champs = [champ('position', 3), champ('elan', 4), champ('cours', 4), champ('teinte', 4), champ('lueur', 1)] as const
  const [position, elan, cours, teinte, lueur] = champs
  const temps = { value: 0 }
  const haut = { value: 1 }
  const points = new THREE.Points(
    forme,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, // couleur déjà multipliée par l'opacité : le feu s'ajoute, la fumée couvre, dans le même dessin
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { vert: reglages.vert, oeil: reglages.oeil, instant: temps, haut },
      vertexShader: /* glsl */ `
        attribute vec4 elan, cours, teinte; // vitesse et chute ; naissance, vie, tailles ; couleur et opacité
        attribute float lueur;
        uniform float instant, haut;
        varying vec4 vTeinte;
        varying float vLueur, vGraine;
        void main() {
          float age = instant - cours.x, k = age / cours.y;
          vTeinte = teinte; vLueur = lueur; vGraine = cours.x * 91.7 + position.x * 13.0;
          vTeinte.a *= min(1.0, (1.0 - k) * 3.0) * (1.0 - k * (1.0 - step(10.0, cours.y)));
          // L'air freine : l'élan se perd, la chute reste.
          vec3 p = position + elan.xyz * (1.0 - exp(-3.0 * age)) / 3.0 - vec3(0.0, elan.w * 0.5 * age * age, 0.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
          gl_PointSize = mix(cours.z, cours.w, sqrt(k)) * projectionMatrix[1][1] * haut * 0.5 / gl_Position.w;
          if (cours.y <= 0.0 || k >= 1.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec4 vTeinte;
        varying float vLueur, vGraine;
        ${ETALONNAGE}
        void main() {
          vec2 q = gl_PointCoord * 2.0 - 1.0;
          float angle = atan(q.y, q.x), r = length(q) * (1.0 + 0.14 * sin(angle * 3.0 + vGraine) + 0.10 * sin(angle * 5.0 - vGraine * 1.7));
          float a = vTeinte.a * (1.0 - smoothstep(0.25, 0.95, r));
          if (a < 0.004) discard;
          gl_FragColor = vec4(etalonner(vTeinte.rgb), 1.0);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - vLueur));
        }`,
    }),
  )
  points.frustumCulled = false
  points.renderOrder = 3
  scene.add(points)

  let rang = 0
  const taille = new THREE.Vector2()
  const ici = new THREE.Vector3()
  const h = (etendue: number) => (Math.random() - 0.5) * 2 * etendue
  function lancer({ chute, vie, tailles: [t0, t1], couleur, opacite, lueur: l }: Sorte, [x, y, z]: Trio, [vx, vy, vz]: Trio, echelle = 1) {
    const duree = vie > 5 ? vie : vie * (0.7 + 0.6 * Math.random())
    position.setXYZ(rang, x, y, z)
    elan.setXYZW(rang, vx, vy, vz, chute)
    cours.setXYZW(rang, temps.value, duree, t0 * echelle, t1 * echelle)
    const clair = l > 0 ? 1 : Math.min(1, jour(ici.set(x, y, z)) / 0.6)
    teinte.setXYZW(rang, couleur[0] * clair, couleur[1] * clair, couleur[2] * clair, opacite)
    lueur.setX(rang, l)
    rang = (rang + 1) % NOMBRE
    for (const c of champs) c.needsUpdate = true
  }
  return {
    /** Une balle touche le décor. `oeil` : celui du tireur, la poussière revient vers lui. */
    impact(point: Trio, oeil: THREE.Vector3) {
      const vers = new THREE.Vector3(...point).sub(oeil).normalize().multiplyScalar(-1)
      // Deux centimètres vers le tireur : le trou n'est jamais caché par la surface, qui n'est pas tout à fait celle du volume simple.
      const p: Trio = [point[0] + vers.x * 0.02, point[1] + vers.y * 0.02, point[2] + vers.z * 0.02]
      lancer(TROU, p, [0, 0, 0])
      for (let i = 0; i < 2; i++) lancer(POUSSIERE, p, [vers.x + h(0.6), vers.y + 0.4 + h(0.5), vers.z + h(0.6)])
    },
    /** Du bois vole : barricade ou cassable frappé, ou abattu. */
    bois({ centre: [x, y, z], taille, lacet = 0 }: Volume, fort: boolean) {
      const [cos, sin] = [Math.cos(lacet), Math.sin(lacet)]
      for (let i = 0; i < (fort ? 26 : 6); i++) {
        const [a, b] = [h(taille[0] / 2), h(taille[2] / 2)]
        const ou: Trio = [x + cos * a + sin * b, y + h(fort ? 1.3 : 0.6), z + cos * b - sin * a]
        lancer(ECLAT, ou, [h(2), 1 + h(1.5), h(2)])
        if (fort && i % 2) lancer(POUSSIERE, [ou[0], y - 1.3, ou[2]], [h(1), 0.6, h(1)], 3)
      }
    },
    explosion([x, y, z]: Trio) {
      for (let i = 0; i < 16; i++) lancer(FUMEE, [x + h(0.6), y + 0.3 + h(0.5), z + h(0.6)], [h(3.4), 1.6 + h(1.6), h(3.4)])
      for (let i = 0; i < 18; i++) lancer(FEU, [x + h(0.4), y + h(0.4), z + h(0.4)], [h(8), 2.4 + h(3.6), h(8)])
      for (let i = 0; i < 30; i++) lancer(ETINCELLE, [x, y, z], [h(14), 5 + h(5), h(14)])
    },
    /** Ce qui portait ces trous a disparu : ils partent avec, au lieu de rester en l'air. */
    boucher(volume: Volume) {
      for (let i = 0; i < NOMBRE; i++) {
        const trou = ici.fromBufferAttribute(position, i)
        if (cours.getY(i) === TROU.vie && trou.distanceTo(new THREE.Vector3(...auPlusPres(trou.toArray(), volume))) < 0.15) cours.setY(i, 0)
      }
      cours.needsUpdate = true
    },
    effacer() {
      ;(cours.array as Float32Array).fill(0)
      cours.needsUpdate = true
    },
    image(dt: number) {
      temps.value += dt
      haut.value = moteur.getDrawingBufferSize(taille).y
    },
  }
}
