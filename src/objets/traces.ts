// Ce qui reste un moment sur un sol ou un mur : les taches de sang, la brûlure d'une explosion. Un seul dessin, un nombre borné, les plus vieilles réemployées.
// three 0.188, https://threejs.org/docs/pages/InstancedMesh.html
import * as THREE from 'three'
import { distanceAuRayon, type Decor, type Pave } from '../partie/decor.ts'
import { ETALONNAGE, reglages } from '../style/matiere.ts'
import type { Trio } from './donnees.ts'
import { caseDe, FAMILLES, FRAIS, LIRE_SANG, SEC } from './sang.ts'

/** Taches gardées au plus. */
export const NOMBRE_TRACES = 96
/** Brûlures gardées au plus, en plus des taches : une rafale n'en efface aucune. */
export const NOMBRE_BRULURES = 8
/** De même pour les mares : autant que d'ennemis en jeu, et quelques-unes. */
export const NOMBRE_MARES = 36
const TOTAL = NOMBRE_TRACES + NOMBRE_BRULURES + NOMBRE_MARES
/** Secondes avant qu'une tache, ou une brûlure, ait disparu ; elle pâlit au dernier quart. */
const VIE = 20
const VIE_BRULURE = 60
/** Deux fois le même dessin : jamais plus près que cela (m) ; la tache neuve prend alors la place de l'ancienne. */
const JUMELLES = 1
/** Au-dessus de sa surface (m) : le modèle dessiné n'est pas tout à fait le volume simple. Un mur porte 3 cm d'enduit et un pied de granit de 5 cm. */
const [DECOLLE, DECOLLE_MUR] = [0.02, 0.055]
/** Plus petite, elle ne se verrait pas : un chant de planche, un bord de marche (m). */
const RAYON_MIN = 0.08
/** Les dalles dessinées dépassent de leur volume simple, chacune à sa hauteur : la tache se compare à elles comme si elle était plus près de l'œil d'autant (m), sinon leur bord la coupe net. */
const PAR_DESSUS = 0.05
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

/** Au pied d'un mur la brûlure garde au moins ce rayon, son bord caché dans le mur ; plus petite au bord du vide, elle ne se pose pas (m). */
const [PIED_DU_MUR, BRULURE_MIN] = [0.9, 0.4]
/** La brûlure d'une explosion : toujours centrée sous elle, et trop large pour tenir dans un seul pavé. Elle rétrécit au premier bord où le sol s'arrête ou change de niveau. */
export function brulure(paves: Pave[], [x, y, z]: Trio, portee: number, rayon: number): Appui | null {
  const pres = paves.filter((p) => Math.abs(p.centre[0] - x) < p.taille[0] / 2 + rayon && Math.abs(p.centre[2] - z) < p.taille[2] / 2 + rayon)
  const dessous = appui(surfaces({ paves: pres }), [x, y, z], [0, -1, 0], portee, RAYON_MIN)
  if (!dessous) return null
  const niveau = dessous.centre[1] - DECOLLE
  const sur = (p: Pave, a: number, b: number) => Math.abs(p.centre[0] - a) <= p.taille[0] / 2 && Math.abs(p.centre[2] - b) <= p.taille[2] / 2
  const sols = surfaces({ paves: pres }).filter((p) => p.type !== 'mur' && Math.abs(p.centre[1] + p.taille[1] / 2 - niveau) < 0.03)
  const murs = pres.filter((p) => p.type === 'mur' && Math.abs(p.centre[1] - niveau - 0.5) < p.taille[1] / 2)
  let r = rayon
  for (let i = 0; i < 16; i++) {
    const [dx, dz] = [Math.cos((i * Math.PI) / 8), Math.sin((i * Math.PI) / 8)]
    for (let d = 0.1; d < r; d += 0.1) {
      const [a, b] = [x + dx * d, z + dz * d]
      if (murs.some((p) => sur(p, a, b))) r = Math.min(r, Math.max(d, PIED_DU_MUR))
      else if (!sols.some((p) => sur(p, a, b))) r = d - 0.1
      else continue
      break
    }
  }
  return r < BRULURE_MIN ? null : { centre: [x, dessous.centre[1], z], normale: [0, 1, 0], rayon: r }
}

export function creerTraces(scene: THREE.Object3D, jour: (p: THREE.Vector3) => number, instant: { value: number }) {
  const forme = new THREE.PlaneGeometry(2, 2)
  const trace = new THREE.InstancedBufferAttribute(new Float32Array(TOTAL * 4), 4).setUsage(THREE.DynamicDrawUsage)
  forme.setAttribute('trace', trace)
  const dessin = new THREE.InstancedBufferAttribute(new Float32Array(TOTAL * 4), 4).setUsage(THREE.DynamicDrawUsage)
  forme.setAttribute('dessin', dessin)
  const matiere = new THREE.ShaderMaterial({
    // Mêlée au décor avant les corps (`APRES_LES_TACHES`), donc parmi ce qui est opaque : three n'y laisse que ce mélange-ci.
    blending: THREE.CustomBlending,
    blendSrcAlpha: THREE.OneFactor,
    depthWrite: false,
    uniforms: { vert: reglages.vert, oeil: reglages.oeil, sang: reglages.sang, instant },
    vertexShader: /* glsl */ `
      attribute vec4 trace; // naissance, dessin (négatif : une mare ; une brûlure : son tirage), jour, rayon (0 : aucune)
      attribute vec4 dessin; // sa case sur la planche : coin, taille (en largeur négative : retournée)
      flat varying int brulure;
      uniform float instant;
      varying vec2 q, vCase;
      flat varying vec4 vTrace;
      varying float vAge;
      void main() {
        vCase = dessin.xy + dessin.zw * (vec2(position.x, -position.y) * 0.5 + 0.5);
        vTrace = trace;
        vAge = instant - trace.x;
        q = position.xy;
        brulure = gl_InstanceID < ${NOMBRE_BRULURES} ? 1 : 0;
        vec4 vu = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * vu;
        vec4 pres = projectionMatrix * vec4(vu.xyz * (1.0 - min(${PAR_DESSUS} / max(abs(dot(vu.xyz, normalize((modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz))), 0.1), 0.5)), 1.0);
        gl_Position.z = pres.z / pres.w * gl_Position.w;
        if (trace.w <= 0.0 || vAge >= (brulure == 1 ? ${VIE_BRULURE.toFixed(1)} : ${VIE.toFixed(1)})) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 q, vCase;
      flat varying vec4 vTrace;
      varying float vAge;
      flat varying int brulure;
      ${ETALONNAGE}
      ${LIRE_SANG}
      float h(float n) { return fract(sin(n * 12.9898 + vTrace.y * 78.233) * 43758.5453); }
      void main() {
        if (brulure == 1) {
          // Un cœur noirci, et des traits de suie jetés tout autour, chacun de sa longueur, plus fins vers le bout.
          float r = length(q), tour = atan(q.y, q.x) / 6.28318 * 72.0, rayon = mod(floor(tour), 72.0);
          float bout = 0.45 + 0.5 * h(rayon) * h(rayon + 100.0) + 0.1 * h(floor(rayon / 6.0) + 200.0);
          float large = 0.95 * (1.0 - smoothstep(0.25, bout, r)), ecart = abs(fract(tour) - 0.5) * 2.0;
          float pas = 11.46 * fwidth(r) / max(r, 0.01), flou = max(2.0 * pas, 0.03); // traits par pixel, sans la couture de l'angle
          float suie = pas > 1.0 ? large * 0.6 : 1.0 - smoothstep(large - flou, large + flou, ecart);
          float a = max(suie * step(r, bout), 1.0 - smoothstep(0.24, 0.40, r + 0.05 * sin(tour * 0.52 + vTrace.y)));
          a *= 0.86 * (1.0 - smoothstep(${(VIE_BRULURE * 0.75).toFixed(1)}, ${VIE_BRULURE.toFixed(1)}, vAge));
          if (a < 0.01) discard;
          gl_FragColor = vec4(etalonner(vec3(0.016, 0.017, 0.015) * vTrace.z), a);
          #include <colorspace_fragment>
          return;
        }
        // Elle s'étale en un instant, une mare en quelques secondes : chaque point est mouillé à son heure.
        vec4 lu = texture2D(sang, vCase);
        float large = length(fwidth(vCase) * PLANCHE) * 0.7;
        float mouille = vTrace.y < 0.0 ? 1.1 - 0.95 * exp(-vAge * 0.8) : 1.1 - 0.9 * exp(-vAge * 9.0);
        float a = bord(min(ecart(lu.r), (mouille - lu.b) * 90.0), large);
        a *= 0.92 * (1.0 - smoothstep(${(VIE * 0.75).toFixed(1)}, ${VIE.toFixed(1)}, vAge));
        if (a < 0.01) discard;
        float seche = smoothstep(0.0, 8.0, vAge);
        gl_FragColor = vec4(etalonner(encrer(mix(vec3(${FRAIS.join(', ')}), vec3(${SEC.join(', ')}), seche), lu.g, 1.0 - 0.8 * seche) * vTrace.z), a);
        #include <colorspace_fragment>
      }`,
  })
  const lot = new THREE.InstancedMesh(forme, matiere, TOTAL)
  lot.name = 'traces'
  lot.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  lot.frustumCulled = false
  lot.renderOrder = 1
  scene.add(lot)

  let [taches, mares, brulures] = [0, 0, 0]
  const [x, y, z, ou, m4] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4()]
  /** Le dessin de cette famille, retourné ou non, dont la tache la plus proche est la plus loin, et le rang de celles qui restent trop près. Toutes trop près : le dessin vu depuis le plus longtemps, une tache fraîche ne s'efface pas. */
  function choisir(famille: keyof typeof FAMILLES, signe: number, centre: Trio) {
    const { tirages } = FAMILLES[famille]
    const premier = Object.keys(FAMILLES).indexOf(famille) * 16 + 1
    const proches = Array.from({ length: tirages * 2 }, () => ({ loin: Infinity, pose: -Infinity, jumelles: [] as number[] }))
    for (let i = NOMBRE_BRULURES; i < TOTAL; i++) {
      const lui = proches[trace.getY(i) * signe - premier]
      if (!lui || trace.getW(i) <= 0 || instant.value - trace.getX(i) > VIE) continue
      lot.getMatrixAt(i, m4)
      const loin = ou.setFromMatrixPosition(m4).distanceTo(z.set(...centre))
      lui.loin = Math.min(lui.loin, loin)
      lui.pose = Math.max(lui.pose, trace.getX(i))
      if (loin < JUMELLES) lui.jumelles.push(i)
    }
    const loin = Math.max(...proches.map((p) => p.loin))
    const ancienne = Math.min(...proches.map((p) => p.pose))
    const libres = proches.flatMap((p, i) => ((loin < JUMELLES && famille !== 'mare' ? p.pose === ancienne : p.loin === loin) ? [i] : []))
    const numero = libres[Math.floor(Math.random() * libres.length)]!
    const [u, v, l, h] = caseDe(famille, numero % tirages)
    return { jumelles: proches[numero]!.jumelles, numero: signe * (premier + numero), rect: numero < tirages ? ([u, v, l, h] as const) : ([u + l, v, -l, h] as const) }
  }
  return {
    /** Pose une tache, une mare qui grandit, une traînée ou une brûlure ; `vers` : où ses gouttes sont jetées, ramené dans le plan de la surface. Sur un mur, la tache coule. */
    poser({ centre, normale, rayon }: Appui, vers: readonly number[], sorte: 'tache' | 'mare' | 'trainee' | 'brulure' = 'tache') {
      const { jumelles, numero, rect } = sorte === 'brulure' ? { jumelles: [], numero: 1 + Math.random() * 99, rect: [0, 0, 0, 0] as const } : choisir(sorte === 'tache' && normale[1] === 0 ? 'coulure' : sorte, sorte === 'mare' ? -1 : 1, centre)
      // Les brûlures d'abord : le sang se voit par-dessus. Deux mares l'une sur l'autre n'en font qu'une, tournées chacune dans son sens : aucune n'en efface une autre.
      const rang = sorte === 'brulure' ? brulures++ % NOMBRE_BRULURES : sorte === 'mare' ? NOMBRE_BRULURES + (mares++ % NOMBRE_MARES) : (jumelles[0] ?? NOMBRE_BRULURES + NOMBRE_MARES + (taches++ % NOMBRE_TRACES))
      if (sorte !== 'mare') for (const autre of jumelles) trace.setW(autre, 0)
      z.set(...normale)
      y.set(vers[0]!, vers[1]!, vers[2]!).projectOnPlane(z)
      if (y.lengthSq() < 1e-6) y.set(z.y, z.z, z.x) // un coup droit dans la surface : n'importe quel sens, pourvu qu'il soit dans son plan
      y.normalize()
      x.crossVectors(y, z)
      // Devant la surface, pas dessus : contre un mur, le jour se lit du côté d'où on la voit.
      const clair = Math.min(1, jour(ou.set(...centre).addScaledVector(z, 0.3)) / 0.6)
      lot.setMatrixAt(rang, m4.makeBasis(x.multiplyScalar(rayon), y.multiplyScalar(rayon), z).setPosition(...centre))
      trace.setXYZW(rang, instant.value, numero, clair, rayon)
      dessin.setXYZW(rang, ...rect)
      lot.instanceMatrix.needsUpdate = trace.needsUpdate = dessin.needsUpdate = true
    },
    effacer() {
      ;(trace.array as Float32Array).fill(0)
      trace.needsUpdate = true
    },
  }
}
