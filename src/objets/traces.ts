// Ce qui reste un moment sur un sol ou un mur : les taches de sang. Un seul dessin, un nombre borné, les plus vieilles réemployées.
// three 0.188, https://threejs.org/docs/pages/InstancedMesh.html
import * as THREE from 'three'
import { distanceAuRayon, type Decor, type Pave } from '../partie/decor.ts'
import { ETALONNAGE, reglages } from '../style/matiere.ts'
import type { Trio } from './donnees.ts'

/** Taches gardées au plus. */
export const NOMBRE_TRACES = 56
/** Secondes avant qu'une tache ait disparu ; elle pâlit au dernier quart. */
const VIE = 20
/** Au-dessus de sa surface (m) : le modèle dessiné n'est pas tout à fait le volume simple. Un mur porte 3 cm d'enduit et un pied de granit de 5 cm. */
const [DECOLLE, DECOLLE_MUR] = [0.02, 0.055]
/** Plus petite, elle ne se verrait pas : un chant de planche, un bord de marche (m). */
const RAYON_MIN = 0.08
/** Les seules surfaces dont le volume simple est aussi ce qu'on voit : une tache sur un étal ou un feuillage flotterait. */
const PORTEUSES = ['sol', 'dalle', 'marche', 'mur', 'estrade']
/** Un mur plus court est un pilier, dessiné plus fin que son volume (m). */
const LONGUEUR_MUR = 1.5
/** Un mur plus épais est le pourtour du quartier : un volume plein, dessiné en galeries dont les portes sont en retrait (m). */
const EPAISSEUR_MUR = 0.8

/** Les pavés dessinés qui peuvent porter une tache. */
// shortcut: ni pente ni pièce posée par le joueur : une tache y passe derrière ; à revoir si le porteur le remarque.
export const surfaces = ({ dessin, paves }: Pick<Decor, 'dessin' | 'paves'>) => (dessin ?? paves).filter((p) => PORTEUSES.includes(p.type) && !p.pente && !p.penteNord && (p.type !== 'mur' || (Math.max(p.taille[0], p.taille[2]) >= LONGUEUR_MUR && Math.min(p.taille[0], p.taille[2]) <= EPAISSEUR_MUR)))

export interface Appui {
  centre: Trio
  normale: Trio
  rayon: number
}
/** Où poser une tache de ce rayon, en partant d'un point dans une direction de longueur 1 : ramenée dans la face touchée pour ne jamais dépasser dans le vide. */
export function appui(paves: Pave[], origine: readonly number[], direction: readonly number[], portee: number, rayon: number): Appui | null {
  let [touche, distance] = [null as Pave | null, portee]
  for (const p of paves) {
    const d = distanceAuRayon(origine, direction, p)
    if (d !== null && d > 0 && d < distance) [touche, distance] = [p, d]
  }
  if (!touche) return null
  const { centre, taille } = touche
  const ecart = centre.map((c, i) => origine[i]! + direction[i]! * distance - c)
  const part = ecart.map((e, i) => Math.abs(e) / taille[i]!)
  const axe = part.indexOf(Math.max(...part))
  const r = Math.min(rayon, ...taille.filter((_, i) => i !== axe).map((t) => t / 2))
  if (r < RAYON_MIN) return null
  const cote = Math.sign(ecart[axe]!)
  return {
    centre: centre.map((c, i) => c + (i === axe ? cote * (taille[i]! / 2 + (axe === 1 ? DECOLLE : DECOLLE_MUR)) : THREE.MathUtils.clamp(ecart[i]!, r - taille[i]! / 2, taille[i]! / 2 - r))) as Trio,
    normale: [0, 1, 2].map((i) => (i === axe ? cote : 0)) as Trio,
    rayon: r,
  }
}

export function creerTraces(scene: THREE.Object3D, jour: (p: THREE.Vector3) => number, instant: { value: number }) {
  const forme = new THREE.PlaneGeometry(2, 2)
  const trace = new THREE.InstancedBufferAttribute(new Float32Array(NOMBRE_TRACES * 4), 4).setUsage(THREE.DynamicDrawUsage)
  forme.setAttribute('trace', trace)
  const matiere = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { vert: reglages.vert, oeil: reglages.oeil, instant },
    vertexShader: /* glsl */ `
      attribute vec4 trace; // naissance, graine, jour, rayon (0 : aucune)
      uniform float instant;
      varying vec2 q;
      flat varying vec4 vTrace;
      varying float vAge;
      void main() {
        vTrace = trace;
        vAge = instant - trace.x;
        q = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        if (trace.w <= 0.0 || vAge >= ${VIE.toFixed(1)}) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 q;
      flat varying vec4 vTrace;
      varying float vAge;
      ${ETALONNAGE}
      float h(float n) { return fract(sin(n * 12.9898 + vTrace.y * 78.233) * 43758.5453); }
      void main() {
        // Une flaque aux bords ronds et inégaux, et neuf gouttes jetées vers +y : là où allait le coup, ou vers le bas d'un mur.
        vec2 c = q - vec2(0.0, -0.35);
        float angle = atan(c.y, c.x);
        float d = length(c) - 0.36 - 0.07 * sin(angle * 3.0 + vTrace.y) - 0.05 * sin(angle * 7.0 - vTrace.y * 2.0);
        for (float i = 0.0; i < 9.0; i++) {
          float loin = h(i);
          vec2 goutte = vec2((h(i + 20.0) - 0.5) * (0.5 + loin), -0.2 + loin * 1.05);
          vec2 e = (q - goutte) * vec2(1.0, 0.55); // étirée dans le sens du coup
          d = min(d, length(e) - mix(0.13, 0.035, loin) * (0.6 + 0.8 * h(i + 40.0)));
        }
        d += 0.25 * exp(-vAge * 14.0); // elle s'étale en un instant
        float bord = max(fwidth(d), 1e-4);
        float a = 1.0 - smoothstep(-bord, bord, d);
        // Des tailles de graveur : le bord de la tache se défait en traits, le milieu reste plein. De loin, leur moyenne.
        float rang = (q.x * 0.6 + q.y) * vTrace.w / 0.022, fin = fwidth(rang);
        float trait = mix(smoothstep(0.30, 0.30 + max(fin, 0.05), abs(fract(rang) - 0.5) * 2.0), 0.7, smoothstep(0.4, 0.9, fin));
        a *= mix(trait, 1.0, smoothstep(0.03, 0.12, -d));
        a *= 0.92 * (1.0 - smoothstep(${(VIE * 0.75).toFixed(1)}, ${VIE.toFixed(1)}, vAge));
        if (a < 0.01) discard;
        // Frais il est rouge, en séchant il brunit.
        gl_FragColor = vec4(etalonner(mix(vec3(0.150, 0.008, 0.007), vec3(0.060, 0.010, 0.007), smoothstep(0.0, 8.0, vAge)) * vTrace.z), a);
        #include <colorspace_fragment>
      }`,
  })
  const lot = new THREE.InstancedMesh(forme, matiere, NOMBRE_TRACES)
  lot.name = 'traces'
  lot.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  lot.frustumCulled = false
  lot.renderOrder = 1
  scene.add(lot)

  let rang = 0
  const [x, y, z, ou, m4] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4()]
  return {
    /** Pose une tache ; `vers` : où ses gouttes sont jetées, ramené dans le plan de la surface. */
    poser({ centre, normale, rayon }: Appui, vers: readonly number[]) {
      z.set(...normale)
      y.set(vers[0]!, vers[1]!, vers[2]!).projectOnPlane(z)
      if (y.lengthSq() < 1e-6) y.set(z.y, z.z, z.x) // un coup droit dans la surface : n'importe quel sens, pourvu qu'il soit dans son plan
      y.normalize()
      x.crossVectors(y, z)
      // Devant la surface, pas dessus : contre un mur, le jour se lit du côté d'où on la voit.
      const clair = Math.min(1, jour(ou.set(...centre).addScaledVector(z, 0.3)) / 0.6)
      lot.setMatrixAt(rang, m4.makeBasis(x.multiplyScalar(rayon), y.multiplyScalar(rayon), z).setPosition(...centre))
      trace.setXYZW(rang, instant.value, Math.random() * 100, clair, rayon)
      rang = (rang + 1) % NOMBRE_TRACES
      lot.instanceMatrix.needsUpdate = trace.needsUpdate = true
    },
    effacer() {
      ;(trace.array as Float32Array).fill(0)
      trace.needsUpdate = true
    },
  }
}
