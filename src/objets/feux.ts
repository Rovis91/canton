// Le feu qu'un cocktail laisse au sol : des langues plantées sur toute la zone qui brûle, et leur lueur. Un seul dessin ; la carte graphique les fait danser.
// three 0.188, https://threejs.org/docs/pages/InstancedBufferGeometry.html
import * as THREE from 'three'
import { distanceAuRayon, distanceAuVolume, type Decor, type Pave, type Volume } from '../partie/decor.ts'
import { HAUTEUR_JOUEUR } from '../partie/physique.ts'
import { ETALONNAGE, reglages } from '../style/matiere.ts'
import type { Trio } from './donnees.ts'

/** Un feu de la partie : `reste` va de 1 à 0, éteint. */
export interface Feu { id: number; x: number; z: number; pieds: number; rayon: number; reste: number }

/** Langues par mètre carré, et au plus dans un feu. */
const [SERREES, LANGUES] = [5, 100]
/** Feux dessinés au plus à la fois. */
const FEUX = 8
/** Il prend en ce temps (s), et faiblit sur cette dernière part de sa durée. */
const [PREND, FAIBLIT] = [0.35, 0.25]
/** Hauteur d'une langue au bord et au milieu (m). */
const HAUT = [0.8, 1.8] as const
/** Une langue sur trois porte un rond de lumière au sol, de ce rayon ; il est plat, et s'arrête où le sol change d'autant (m). */
const [LUEUR, REBORD] = [1, 0.6]
/**
 * Il pousse là où la partie brûle un corps debout (`bruler`, src/partie/partie.ts) : elle part de tant au-dessus du feu, vise le milieu du corps,
 * et l'atteint s'il est entre ces deux hauteurs. Il coule donc d'une caisse au sol, pas d'un étage à l'autre (m).
 */
const [DEPUIS, CORPS, BAS, HAUT_DU_CORPS] = [0.3, HAUTEUR_JOUEUR / 2, -0.3, 1.8]

/** Le dessus le plus haut sous ce point où un corps debout brûlerait ; null s'il n'y en a pas. */
function sol(paves: readonly Pave[], poses: readonly Volume[], x: number, z: number, pieds: number): number | null {
  const plafond = pieds + HAUT_DU_CORPS - CORPS
  let haut = -Infinity
  for (const volume of poses) {
    const dessus = volume.centre[1] + volume.taille[1] / 2
    if (dessus < plafond && distanceAuVolume({ x, z }, volume) < 1e-6) haut = Math.max(haut, dessus)
  }
  for (const { centre: [cx, cy, cz], taille: [l, h, p], pente = 0, penteNord = 0 } of paves) {
    if (Math.abs(x - cx) > l / 2 || Math.abs(z - cz) > p / 2) continue
    const dessus = cy + (x - cx) * Math.tan(pente) - (z - cz) * Math.tan(penteNord) + h / 2 / Math.cos(pente || penteNord)
    if (dessus < plafond) haut = Math.max(haut, dessus)
  }
  return haut > pieds + BAS - CORPS ? haut : null
}

export interface Langue {
  pied: Trio
  /** 0 au milieu du feu, 1 au bord. */
  loin: number
  /** Jusqu'où elle éclaire le sol sans passer un mur ni le bord du vide (m). */
  lueur: number
}
/** Où poussent les langues : partout dans la zone, serrées pareil, jamais au-dessus du vide ni derrière un mur ou ce qui est debout (`poses`). */
export function planter(decor: Pick<Decor, 'dessin' | 'paves'>, { x, z, pieds, rayon }: Feu, poses: readonly Volume[] = []): Langue[] {
  const pres = (decor.dessin ?? decor.paves).filter(({ type, centre, taille }) => type !== 'eau' && Math.abs(centre[0] - x) < taille[0] / 2 + rayon && Math.abs(centre[2] - z) < taille[2] / 2 + rayon)
  // Celui où le feu a pris ne l'arrête pas : une bouteille se brise sur des caisses, un mur se pose sur des flammes.
  const centre: Trio = [x, pieds + DEPUIS, z]
  const murs = [...pres.filter((p) => !p.pente && !p.penteNord), ...poses].filter((m) => distanceAuRayon(centre, [0, 1, 0], m) !== 0)
  const combien = Math.min(LANGUES, Math.ceil(SERREES * Math.PI * rayon ** 2))
  const places = Array.from({ length: combien }, (_, i) => {
    // La spirale du tournesol : aucune rangée, aucun trou.
    const [loin, angle] = [Math.sqrt((i + 0.5) / combien), i * 2.39996]
    const [a, b] = [x + Math.cos(angle) * loin * rayon, z + Math.sin(angle) * loin * rayon]
    const pied = sol(pres, poses, a, b, pieds)
    const y = pied !== null && murs.some((m) => (distanceAuRayon(centre, [a - x, pied + CORPS - centre[1], b - z], m) ?? 1) < 1) ? null : pied
    return { a, b, y, loin }
  })
  return places.flatMap(({ a, b, y, loin }) => (y === null ? [] : [{ pied: [a, y, b], loin, lueur: Math.min(LUEUR, ...places.filter((v) => v.y === null || Math.abs(v.y - y) > REBORD).map((v) => Math.hypot(v.a - a, v.b - b))) }]))
}

export function creerFeux(scene: THREE.Object3D, decor: Decor, instant: { value: number }) {
  const total = FEUX * Math.ceil((LANGUES * 4) / 3 + 1)
  const carre = new THREE.PlaneGeometry(2, 1).translate(0, 0.5, 0)
  const forme = new THREE.InstancedBufferGeometry()
  forme.setIndex(carre.index).setAttribute('position', carre.getAttribute('position'))
  const racine = new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4).setUsage(THREE.DynamicDrawUsage)
  const taille = new THREE.InstancedBufferAttribute(new Float32Array(total * 3), 3).setUsage(THREE.DynamicDrawUsage)
  forme.setAttribute('racine', racine).setAttribute('taille', taille)
  const lot = new THREE.Mesh(forme, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor, // couleur déjà multipliée par l'opacité, comme les autres effets
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { vert: reglages.vert, oeil: reglages.oeil, instant },
    vertexShader: /* glsl */ `
      attribute vec4 racine; // le pied de la langue, et sa graine
      attribute vec3 taille; // largeur, hauteur ; 1 : la lueur au sol
      uniform float instant;
      varying vec2 q;
      flat varying vec2 vSorte;
      void main() {
        q = position.xy;
        vSorte = vec2(racine.w, taille.z);
        vec3 p = racine.xyz;
        if (taille.z > 0.5) p += vec3(position.x, 0.0, position.y * 2.0 - 1.0) * taille.x;
        else {
          // Debout, tournée vers l'œil ; chacune monte et retombe à son heure.
          vec2 vers = normalize(cameraPosition.xz - p.xz + 1e-4);
          float saute = 0.72 + 0.28 * sin(instant * 7.0 + racine.w * 5.0) * sin(instant * 4.3 + racine.w * 3.0);
          p += vec3(vers.y, 0.0, -vers.x) * position.x * taille.x + vec3(0.0, position.y * taille.y * saute, 0.0);
        }
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float instant;
      varying vec2 q;
      flat varying vec2 vSorte;
      ${ETALONNAGE}
      float tirer(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float grain(vec2 p) {
        vec2 i = floor(p), f = smoothstep(0.0, 1.0, fract(p));
        return mix(mix(tirer(i), tirer(i + vec2(1, 0)), f.x), mix(tirer(i + vec2(0, 1)), tirer(i + 1.0), f.x), f.y);
      }
      void main() {
        vec3 c;
        float a, propre;
        if (vSorte.y > 0.5) {
          vec2 p = vec2(q.x, q.y * 2.0 - 1.0);
          a = (1.0 - smoothstep(0.0, 1.0, length(p))) * (0.26 + 0.05 * sin(instant * 11.0 + vSorte.x) + 0.03 * sin(instant * 17.0));
          c = vec3(0.95, 0.30, 0.05);
          propre = 1.0;
        } else {
          float v = q.y, t = instant * 6.0 + vSorte.x * 7.0;
          // Une langue pointue qui se tord, plus elle monte ; un bruit qui monte avec elle déchire son bord et détache sa pointe.
          float u = q.x - 0.36 * v * sin(v * 3.4 - t + vSorte.x) - 0.14 * v * sin(v * 8.0 - t * 1.8);
          float large = 0.62 * pow(max(1.0 - v, 0.0), 0.9) * smoothstep(-0.2, 0.2, v) + 1e-3;
          float bruit = grain(vec2(q.x * 2.6 + vSorte.x * 5.0, v * 3.4 - t * 0.5)) * 0.6 + grain(vec2(q.x * 6.0 - vSorte.x * 3.0, v * 8.0 - t * 0.9)) * 0.4;
          float chaleur = 1.0 - abs(u) / large - bruit * (0.25 + 0.95 * v) - 0.25 * v;
          float flou = fwidth(chaleur) + 0.02;
          // Trois aplats de graveur, du bord vers le cœur.
          a = smoothstep(0.0, flou, chaleur) * smoothstep(0.0, 0.18, v);
          float vif = smoothstep(0.14, 0.14 + flou, chaleur), coeur = smoothstep(0.42, 0.42 + flou, chaleur);
          c = mix(mix(vec3(0.55, 0.06, 0.01), vec3(1.15, 0.33, 0.035), vif), vec3(1.5, 0.72, 0.13), coeur);
          a *= mix(0.6, 0.85, vif);
          propre = 0.15;
        }
        if (a < 0.01) discard;
        // Sa propre lumière : l'œil qui s'ouvre dans une salle sombre ne la blanchit presque pas.
        gl_FragColor = vec4(etalonner(c * pow(oeil, -0.7)), 1.0);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - propre));
      }`,
  }))
  lot.name = 'feux'
  lot.frustumCulled = false
  lot.renderOrder = 2
  lot.visible = false
  scene.add(lot)

  /** Par feu : ses langues, ce qui était debout quand elles ont poussé, et l'instant où on l'a vu naître. */
  const vus = new Map<number, { langues: Langue[]; debout: string; ne: number }>()
  return {
    /** Les feux de cette image ; `poses` : ce qui est debout et les arrête. Rend ceux qui viennent de prendre, leurs langues, et l'ardeur de chacun, de 0 à 1. */
    image(feux: readonly Feu[], poses: readonly Volume[] = []) {
      for (const id of vus.keys()) if (!feux.some((f) => f.id === id)) vus.delete(id)
      let n = 0
      const debout = feux.length ? poses.map((p) => p.centre.join()).join(';') : ''
      const etats = feux.slice(-FEUX).map((feu) => {
        const connu = vus.get(feu.id)
        // Une cloison qui tombe laisse passer le feu, un mur posé l'arrête.
        if (connu?.debout !== debout) vus.set(feu.id, { langues: planter(decor, feu, poses), debout, ne: connu?.ne ?? instant.value })
        const { langues, ne } = vus.get(feu.id)!
        const ardeur = Math.min(1, (instant.value - ne) / PREND) * Math.min(1, feu.reste / FAIBLIT)
        for (const [i, { pied: [x, y, z], loin, lueur }] of langues.entries()) {
          if (i % 3 === 0) {
            racine.setXYZW(n, x, y + 0.04, z, i)
            taille.setXYZ(n++, lueur * Math.sqrt(ardeur), 0, 1)
          }
          const graine = (i * 0.618 + feu.id * 0.37) % 1
          const haut = (HAUT[1] + (HAUT[0] - HAUT[1]) * loin) * (0.6 + 0.8 * graine ** 1.6) * ardeur
          racine.setXYZW(n, x, y - 0.03, z, graine * 6.283)
          taille.setXYZ(n++, 0.2 + 0.26 * haut, haut, 0)
        }
        return { feu, ardeur, langues, neuf: !connu }
      })
      forme.instanceCount = n
      lot.visible = n > 0
      if (n) racine.needsUpdate = taille.needsUpdate = true
      return etats
    },
  }
}
