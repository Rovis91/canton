// Ce qui vole un instant : poussière et trou d'une balle, sang d'un ennemi touché, éclats d'une barricade, éclair, feu, fumée et débris d'une explosion. Tout part en un seul dessin :
// un anneau de points, les plus vieux réemployés. Aucun calcul par point ici : chacun naît avec sa vitesse, la carte graphique le déplace.
// three 0.188, https://threejs.org/docs/pages/Points.html
import * as THREE from 'three'
import { auPlusPres, distanceAuRayon, type Decor, type Volume } from '../partie/decor.ts'
import type { Facon } from '../goules/membres.ts'
import type { EtatEnnemi } from '../partie/ennemis.ts'
import { rampe } from '../partie/membres.ts'
import type { Evenement } from '../partie/partie.ts'
import type { Trio } from './donnees.ts'
import { creerFeux, type Feu } from './feux.ts'
import { ETALONNAGE, reglages } from '../style/matiere.ts'
import { caseDe, FAMILLES, FRAIS, LIRE_SANG } from './sang.ts'
import { appui, brulure, creerTraces, surfaces } from './traces.ts'

/** Points en l'air au plus, trous de balle compris. */
export const NOMBRE = 1536
/** Un point : chute (m/s²), vie (s), tailles de départ et de fin (m), couleur, opacité, part de lumière propre ; `net` : un dessin de la planche (sang.ts), ou un morceau anguleux ; sinon une bouffée. */
interface Sorte {
  chute: number
  vie: number
  tailles: [number, number]
  couleur: Trio
  opacite: number
  lueur: number
  net?: 'goutte' | 'giclee' | 'lambeau' | 'debris'
}
const TROU: Sorte = { chute: 0, vie: 20, tailles: [0.07, 0.07], couleur: [0.012, 0.014, 0.012], opacite: 0.9, lueur: 0 }
const POUSSIERE: Sorte = { chute: 0.6, vie: 0.7, tailles: [0.12, 0.7], couleur: [0.36, 0.37, 0.3], opacite: 0.5, lueur: 0 }
const ECLAT: Sorte = { chute: 9.8, vie: 0.8, tailles: [0.13, 0.09], couleur: [0.42, 0.31, 0.16], opacite: 1, lueur: 0 }
const FEU: Sorte = { chute: -3, vie: 0.45, tailles: [0.7, 2.6], couleur: [0.95, 0.26, 0.04], opacite: 0.55, lueur: 0.6 }
/** La fumée s'ouvre en deux secondes au plus : on revoit les goules derrière elle avant leur coup. */
const FUMEE: Sorte = { chute: -0.8, vie: 1.6, tailles: [1.0, 4.4], couleur: [0.045, 0.048, 0.04], opacite: 0.42, lueur: 0 }
const ETINCELLE: Sorte = { chute: 9.8, vie: 0.9, tailles: [0.07, 0.03], couleur: [2.4, 1.2, 0.35], opacite: 1, lueur: 1 }
const ECLAIR: Sorte = { chute: 0, vie: 0.13, tailles: [2.6, 4.2], couleur: [3, 2.5, 1.6], opacite: 0.9, lueur: 1 }
const PANACHE: Sorte = { chute: -0.9, vie: 1.9, tailles: [0.8, 3.0], couleur: [0.055, 0.058, 0.05], opacite: 0.8, lueur: 0 }
const DEBRIS: Sorte = { chute: 9.8, vie: 1.3, tailles: [0.24, 0.2], couleur: [0.07, 0.065, 0.055], opacite: 1, lueur: 0, net: 'debris' }
/** Le cocktail : le verre de la bouteille, puis ce qui monte du feu qu'il laisse. */
const VERRE: Sorte = { chute: 9.8, vie: 0.9, tailles: [0.1, 0.07], couleur: [0.2, 0.34, 0.22], opacite: 1, lueur: 0, net: 'debris' }
const SUIE: Sorte = { chute: -0.9, vie: 2.2, tailles: [0.5, 2.2], couleur: [0.045, 0.045, 0.038], opacite: 0.5, lueur: 0 }
const BRAISE: Sorte = { chute: -1.6, vie: 1.1, tailles: [0.045, 0.02], couleur: [2.4, 1.1, 0.3], opacite: 1, lueur: 1 }
/** L'eau : ce qui jaillit, et la brume qui reste un instant. */
const JET: Sorte = { chute: 9.8, vie: 0.75, tailles: [0.10, 0.05], couleur: [0.62, 0.66, 0.60], opacite: 0.85, lueur: 0 }
const EMBRUN: Sorte = { chute: 1.4, vie: 0.6, tailles: [0.3, 1.3], couleur: [0.55, 0.58, 0.54], opacite: 0.42, lueur: 0 }
/** Le trait d'une balle alliée : des points de feu le long de son chemin. */
const TRAIT: Sorte = { chute: 0, vie: 0.16, tailles: [0.07, 0.02], couleur: [2.2, 1.5, 0.6], opacite: 0.9, lueur: 1 }
/** Bouffées et braises d'un feu, par seconde et par mètre carré. */
const [BOUFFEES, BRAISES] = [0.8, 0.9]
const GOUTTE: Sorte = { chute: 9.8, vie: 0.6, tailles: [0.2, 0.13], couleur: FRAIS, opacite: 1, lueur: 0, net: 'goutte' }
const GICLEE: Sorte = { chute: 2, vie: 0.42, tailles: [0.75, 1.15], couleur: FRAIS, opacite: 1, lueur: 0, net: 'giclee' }
/** Un lambeau de chair, qui tourne en vol. */
const LAMBEAU: Sorte = { chute: 9.8, vie: 1.1, tailles: [0.2, 0.17], couleur: [0.2, 0.022, 0.016], opacite: 1, lueur: 0, net: 'lambeau' }
/** Ce que chaque mort répand : giclées, gouttes, lambeaux, leur élan (m/s), le rayon de la mare (m) et les taches autour. Le feu n'en répand pas : il fume. */
const MORTS: Record<Exclude<Facon, 'feu'>, { giclees: number; gouttes: number; lambeaux: number; elan: number; mare: number; taches: number }> = {
  balle: { giclees: 1, gouttes: 8, lambeaux: 0, elan: 1.6, mare: 0.55, taches: 0 },
  coup: { giclees: 2, gouttes: 14, lambeaux: 0, elan: 2.6, mare: 0.6, taches: 1 },
  charge: { giclees: 3, gouttes: 22, lambeaux: 7, elan: 4.5, mare: 0.85, taches: 2 },
  rafale: { giclees: 4, gouttes: 20, lambeaux: 12, elan: 3.6, mare: 0.95, taches: 3 },
  souffle: { giclees: 4, gouttes: 26, lambeaux: 14, elan: 6, mare: 0.95, taches: 4 },
}
/** Une rampante laisse une traînée tous les tant de mètres, de ce rayon : elles se chevauchent. */
const [TRAINEE, RAYON_TRAINEE] = [0.6, 0.48]
/** Où la tache se cherche : un mur derrière l'ennemi, sinon le sol sous lui (m). */
const [VERS_UN_MUR, VERS_LE_SOL] = [2.5, 4]
/** Rayon d'une tache, au plus petit et au plus grand (m). */
const TACHE = [0.3, 0.55] as const
/** Le rayon d'explosion (m) auquel les valeurs ci-dessus sont dites, et la part de ce rayon que la brûlure couvre au sol. */
const [RAYON_DIT, BRULURE] = [5, 0.28]
/** L'éclair qu'elle jette autour d'elle : sa force pour ce rayon-là, et les secondes qu'il met à s'éteindre. */
const LUEUR = { force: 5, duree: 0.3 }
/** Son souffle se sent jusqu'à tant de fois son rayon dans ce qui est souple. */
const SOUFFLE_SENTI = 2
/** Aussi près de l'eau (m), sans rien entre les deux, elle la fait jaillir ; rien ne brûle ni ne poudroie. */
const RAS_DE_L_EAU = 1.5

/** jour : la lumière qu'il fait en un point (`quartier.jour`) ; la poussière d'une salle sombre est sombre, le feu non. */
export function creerEffets(moteur: THREE.WebGLRenderer, scene: THREE.Object3D, jour: (p: THREE.Vector3) => number, decor: Decor) {
  const forme = new THREE.BufferGeometry()
  const champ = (nom: string, n: number) => {
    const a = new THREE.BufferAttribute(new Float32Array(NOMBRE * n), n).setUsage(THREE.DynamicDrawUsage)
    forme.setAttribute(nom, a)
    return a
  }
  const champs = [champ('position', 3), champ('elan', 4), champ('cours', 4), champ('teinte', 4), champ('lueur', 2), champ('dessin', 4)] as const
  const [position, elan, cours, teinte, lueur, dessin] = champs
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
      uniforms: { vert: reglages.vert, oeil: reglages.oeil, sang: reglages.sang, instant: temps, haut },
      vertexShader: /* glsl */ `
        attribute vec4 elan, cours, teinte; // vitesse et chute ; naissance, vie, tailles ; couleur et opacité
        attribute vec2 lueur; // part de lumière propre ; 1 : goutte, 2 : giclée, 3 : lambeau, 4 : morceau anguleux
        attribute vec4 dessin; // sa case sur la planche du sang : coin, taille
        uniform float instant, haut;
        varying vec4 vTeinte;
        flat varying float vGraine;
        varying float vAge;
        varying vec2 vLueur;
        flat varying vec4 vDessin;
        flat varying vec2 vTour; // de combien le dessin est tourné : cosinus, sinus
        void main() {
          vDessin = dessin;
          float age = instant - cours.x, k = age / cours.y;
          vTeinte = teinte; vLueur = lueur; vGraine = mod(cours.x * 91.7 + position.x * 13.0, 62.83); // bornée : après une heure de jeu, les traits perdraient leur finesse
          vAge = k;
          if (lueur.y < 0.5) vTeinte.a *= min(1.0, (1.0 - k) * 3.0) * (1.0 - k * (1.0 - step(10.0, cours.y)));
          // L'air freine : l'élan se perd, la chute reste.
          vec3 p = position + elan.xyz * (1.0 - exp(-3.0 * age)) / 3.0 - vec3(0.0, elan.w * 0.5 * age * age, 0.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
          // Une goutte file la tête la première, une giclée part dans le sens du tir ; le lambeau garde le penchant de sa naissance.
          float tour = vGraine;
          if (lueur.y > 0.5 && lueur.y < 2.5) {
            vec4 apres = projectionMatrix * viewMatrix * vec4(p + (lueur.y > 1.5 ? elan.xyz : elan.xyz * exp(-3.0 * age) - vec3(0.0, elan.w * age, 0.0)) * 0.02, 1.0);
            vec2 file = (apres.xy / apres.w - gl_Position.xy / gl_Position.w) * vec2(projectionMatrix[1][1] / projectionMatrix[0][0], 1.0);
            tour = atan(-file.x, file.y);
          }
          vTour = vec2(cos(tour), sin(tour));
          gl_PointSize = mix(cours.z, cours.w, sqrt(k)) * projectionMatrix[1][1] * haut * 0.5 / gl_Position.w;
          if (cours.y <= 0.0 || k >= 1.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec4 vTeinte;
        flat varying float vGraine;
        varying float vAge;
        varying vec2 vLueur;
        flat varying vec4 vDessin;
        flat varying vec2 vTour;
        ${ETALONNAGE}
        ${LIRE_SANG}
        vec4 image(vec2 ou, float rang, vec2 px, vec2 py) { return textureGrad(sang, vDessin.xy + (ou + vec2(rang, 0.0)) * vDessin.zw, px, py); }
        void main() {
          vec2 q = gl_PointCoord * 2.0 - 1.0;
          float angle = atan(q.y, q.x), r = length(q) * (1.0 + 0.14 * sin(angle * 3.0 + vGraine) + 0.10 * sin(angle * 5.0 - vGraine * 1.7));
          float a = 1.0 - smoothstep(0.25, 0.95, r);
          vec3 couleur = vTeinte.rgb;
          if (vLueur.y > 3.5) {
            // Un morceau à quatre pans inégaux, qui tourne en vol : pierre ou verre.
            float net = fwidth(length(q)) * 3.0 + 0.04, pan = 0.0;
            for (float i = 0.0; i < 4.0; i++) {
              float vers = vGraine + vAge * 9.0 * sign(sin(vGraine * 3.0)) + i * 1.571 + 0.5 * sin(vGraine * 5.0 + i * 2.4);
              pan = max(pan, dot(q, vec2(cos(vers), sin(vers))) / (0.42 + 0.24 * sin(vGraine * 9.0 + i * 4.1)));
            }
            a = 1.0 - smoothstep(1.0 - net, 1.0, pan);
          } else if (vLueur.y > 0.5) {
            // Le sang : la giclée passe d'une image à la suivante en se déformant ; la goutte tremble, le lambeau tourne sur lui-même.
            vec2 tourne = vec2(vTour.x * q.x - vTour.y * q.y, vTour.y * q.x + vTour.x * q.y);
            if (sin(vGraine * 7.0) > 0.0) tourne.x = -tourne.x;
            vec2 ou = tourne * 0.5 + 0.5, px = dFdx(ou) * vDessin.zw, py = dFdy(ou) * vDessin.zw;
            if (min(min(ou.x, ou.y), min(1.0 - ou.x, 1.0 - ou.y)) < 0.0) discard;
            vec4 lu;
            if (vLueur.y > 2.5) lu = image(ou, mod(floor(vAge * 17.0 + vGraine), 8.0), px, py);
            else if (vLueur.y > 1.5) lu = mix(image(ou, floor(vAge * 7.99), px, py), image(ou, min(floor(vAge * 7.99) + 1.0, 7.0), px, py), fract(vAge * 7.99));
            else lu = image(ou, mod(floor(vAge * 6.0 + vGraine), 2.0), px, py);
            a = bord(ecart(lu.r), length(px * PLANCHE));
            couleur = encrer(couleur, lu.g, 1.0);
          }
          a *= vTeinte.a;
          if (a < 0.004) discard;
          gl_FragColor = vec4(etalonner(couleur), 1.0);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - vLueur.x));
        }`,
    }),
  )
  points.frustumCulled = false
  points.renderOrder = 3
  scene.add(points)
  const traces = creerTraces(scene, jour, temps)
  const porteuses = surfaces(decor)
  const foyers = creerFeux(scene, decor, temps)
  /** Les ennemis qui ont taché à cette image : les plombs d'un même tir ne font qu'une tache par ennemi. */
  const taches = { instant: -1, ennemis: new Set<number>() }
  /** La hauteur du dernier coup dit à cette image, et à qui : c'est de là qu'un mort saigne. */
  const dernier = { ennemi: -1, instant: -1, y: 0 }
  /** Combien de membres manquaient à chaque estropié à l'image d'avant, et où il a laissé sa dernière tache. */
  let estropies = new Map<number, { manque: number; x: number; z: number }>()

  let rang = 0
  const taille = new THREE.Vector2()
  const ici = new THREE.Vector3()
  const h = (etendue: number) => (Math.random() - 0.5) * 2 * etendue
  function lancer({ chute, vie, tailles: [t0, t1], couleur, opacite, lueur: l, net }: Sorte, [x, y, z]: Trio, [vx, vy, vz]: Trio, echelle = 1) {
    const duree = vie > 5 ? vie : vie * (0.7 + 0.6 * Math.random())
    position.setXYZ(rang, x, y, z)
    elan.setXYZW(rang, vx, vy, vz, chute)
    cours.setXYZW(rang, temps.value, duree, t0 * echelle, t1 * echelle)
    const clair = l > 0 ? 1 : Math.min(1, jour(ici.set(x, y, z)) / 0.6)
    teinte.setXYZW(rang, couleur[0] * clair, couleur[1] * clair, couleur[2] * clair, opacite)
    lueur.setXY(rang, l, net ? { goutte: 1, giclee: 2, lambeau: 3, debris: 4 }[net] : 0)
    if (net && net !== 'debris') dessin.setXYZW(rang, ...caseDe(net, Math.floor(Math.random() * FAMILLES[net].tirages)))
    rang = (rang + 1) % NOMBRE
    for (const c of champs) c.needsUpdate = true
  }
  /** Combien l'éclair en cours était vif, vu de l'œil. */
  let vif = 0
  /** Un seul éclair et un seul souffle à la fois, les plus vifs : des bidons en chaîne ne font pas clignoter l'écran. Rend si c'est celui-ci. */
  // shortcut: une explosion plus de 0,3 s après une autre reprend le souffle à zéro, le linge encore couché saute ; un second souffle si le porteur le remarque.
  function eclairer([x, y, z]: Trio, rayon: number, k: number, oeil: THREE.Vector3) {
    const neuf = k / (1 + oeil.distanceTo(ici.set(x, y, z)) / 6)
    if (reglages.souffle.value.w < LUEUR.duree && neuf <= vif) return false
    vif = neuf
    reglages.lueur.value.set(x, y + 0.3, z, LUEUR.force * k)
    reglages.souffle.value.set(x, y, z, 0)
    reglages.portee.value = SOUFFLE_SENTI * rayon
    return true
  }
  const eaux = (decor.dessin ?? decor.paves).filter((p) => p.type === 'eau')
  const solides = (decor.dessin ?? decor.paves).filter((p) => p.type !== 'eau' && p.type !== 'fond')
  /** Le dessus de l'eau juste sous ce point, si rien ne l'en sépare. */
  function eauSous([x, y, z]: Trio) {
    for (const { centre, taille } of eaux) {
      const haut = centre[1] + taille[1] / 2
      if (Math.abs(x - centre[0]) < taille[0] / 2 && Math.abs(z - centre[2]) < taille[2] / 2 && Math.abs(y - haut) < RAS_DE_L_EAU && !solides.some((p) => (distanceAuRayon([x, y, z], [0, -1, 0], p) ?? Infinity) < y - haut)) return haut
    }
    return null
  }
  function eclabousser([x, y, z]: Trio, force = 1) {
    for (let i = 0; i < 16 * force; i++) lancer(JET, [x + h(0.35 * force), y + 0.05, z + h(0.35 * force)], [h(2.2) * Math.min(1.6, force), (2 + 3.5 * Math.random()) * Math.min(2, 0.5 + 0.5 * force), h(2.2) * Math.min(1.6, force)], 0.7 + 0.6 * Math.min(2, force))
    for (let i = 0; i < 5 * force; i++) lancer(EMBRUN, [x + h(0.4 * force), y + 0.2, z + h(0.4 * force)], [h(1), 1 + force * Math.random(), h(1)], Math.min(2.2, 0.5 + 0.5 * force))
  }
  /** Des gouttes, des giclées et des lambeaux jetés de ce point, vers `sens` et tout autour. */
  function gerbe([x, y, z]: Trio, [sx, , sz]: Trio, { giclees, gouttes, lambeaux, elan }: Omit<(typeof MORTS)['balle'], 'mare' | 'taches'>) {
    for (let i = 0; i < giclees; i++) lancer(GICLEE, [x + h(0.12 * giclees), y + h(0.15 * giclees), z + h(0.12 * giclees)], [sx * 0.8 + h(1.5), 1, sz * 0.8 + h(1.5)], 0.8 + 0.5 * Math.random())
    for (const [sorte, combien] of [[GOUTTE, gouttes], [LAMBEAU, lambeaux]] as const)
      for (let i = 0; i < combien; i++) lancer(sorte, [x + h(0.15), y + h(0.2), z + h(0.15)], [sx * elan * 0.6 + h(elan), 1.8 + h(0.5 * elan), sz * elan * 0.6 + h(elan)], 0.6 + 0.8 * Math.random())
  }
  /** Une tache par terre, à `loin` mètres de ce point ; rien si le sol n'en porte pas. */
  function souiller([x, y, z]: Trio, [a, , b]: Trio, loin: number, rayon: number, sorte: 'tache' | 'mare' | 'trainee' = 'tache', portee = VERS_LE_SOL) {
    const sol = appui(porteuses, [x + a * loin, y + 0.5, z + b * loin], [0, -1, 0], portee, rayon)
    if (sol) traces.poser(sol, sorte === 'mare' || (!a && !b) ? autour() : [a, 0, b], sorte)
    return !!sol
  }
  const autour = (): Trio => {
    const angle = 2 * Math.PI * Math.random()
    return [Math.cos(angle), 0, Math.sin(angle)]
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
    /** Une balle, un plomb ou un coup atteint un ennemi, quel qu'il soit : du sang jaillit, et retombe derrière lui. */
    saigner({ ennemi, point: [x, y, z], direction: [dx, dy, dz], zone, cause }: Extract<Evenement, { type: 'touche' }>) {
      // Vers le tireur, pour que la giclée se voie devant : une balle s'arrête au bord du corps, un coup est dit en son milieu.
      const devant = cause === 'coup' ? 0.42 : 0.12
      Object.assign(dernier, { ennemi, instant: temps.value, y })
      const p: Trio = [x - dx * devant, y - dy * devant, z - dz * devant]
      if (taches.instant !== temps.value) taches.ennemis.clear()
      taches.instant = temps.value
      const premier = !taches.ennemis.has(ennemi)
      taches.ennemis.add(ennemi)
      // Elle part avec la balle : un peu plus en avant que les gouttes, sans quoi le corps la cacherait.
      if (premier) lancer(GICLEE, [p[0] - dx * 0.17, p[1], p[2] - dz * 0.17], [dx * 0.35 + h(0.25), 0.5, dz * 0.35 + h(0.25)], zone === 'tete' ? 1.4 : 1)
      for (let i = 0; i < (premier ? 7 : 3); i++) {
        const force = i % 3 ? 2.4 : -1.4 // une goutte sur trois revient vers le tireur
        lancer(GOUTTE, p, [dx * force + h(1.7), 1.4 + h(1.6), dz * force + h(1.7)], 0.6 + 0.8 * Math.random())
      }
      if (!premier) return
      const rayon = TACHE[0] + (TACHE[1] - TACHE[0]) * Math.random()
      const plat = Math.hypot(dx, dz) || 1
      const mur = appui(porteuses, [x, y, z], [dx / plat, 0, dz / plat], VERS_UN_MUR, rayon)
      if (mur) return traces.poser(mur, [0, -1, 0])
      const loin = 0.4 + 0.8 * Math.random()
      // Derrière lui ; contre une façade qui ne porte pas de tache, il n'y a pas de sol derrière : à ses pieds.
      const sol = appui(porteuses, [x + (dx / plat) * loin, y, z + (dz / plat) * loin], [0, -1, 0], VERS_LE_SOL, rayon) ?? appui(porteuses, [x, y, z], [0, -1, 0], VERS_LE_SOL, rayon)
      if (sol) traces.poser(sol, [dx, 0, dz])
    },
    /** Un ennemi meurt, les pieds en ce point : ce qu'il répand dépend de ce qui le tue (`facon`). */
    mourir({ ennemi, point: [x, pieds, z], direction, zone }: Pick<Extract<Evenement, { type: 'mort' }>, 'ennemi' | 'point' | 'direction' | 'zone'>, facon: Facon) {
      if (facon === 'feu') {
        for (let i = 0; i < 6; i++) lancer(SUIE, [x + h(0.3), pieds + 0.5 + 0.2 * i, z + h(0.3)], [h(0.5), 1 + h(0.4), h(0.5)])
        for (let i = 0; i < 12; i++) lancer(BRAISE, [x + h(0.3), pieds + 0.9 + h(0.7), z + h(0.3)], [h(1), 1.2 + h(0.8), h(1)])
        return
      }
      const { mare, taches: combien, ...jet } = MORTS[facon]
      const y = dernier.ennemi === ennemi && dernier.instant === temps.value ? dernier.y : pieds + (zone === 'jambes' ? 0.4 : zone === 'tete' ? 1.5 : 1)
      gerbe([x, y, z], direction, jet)
      // Sous lui, là où il tombe ; au bord du vide ou tué en l'air, sous ses pieds, si bas que soit le sol.
      const plat = Math.hypot(direction[0], direction[2]) || 1
      const vers: Trio = [direction[0] / plat, 0, direction[2] / plat]
      if (!souiller([x, pieds, z], vers, 0.5, mare, 'mare')) souiller([x, pieds, z], vers, 0, mare, 'mare', Infinity)
      for (let i = 0; i < combien; i++) souiller([x, pieds, z], autour(), 0.7 + 0.7 * Math.random(), TACHE[1])
    },
    /** Les vivants, à chaque image : celui qui perd un membre saigne, celui qui rampe laisse sa traînée. */
    suivre(ennemis: readonly Pick<EtatEnnemi, 'id' | 'x' | 'z' | 'pieds' | 'perdus' | 'revenu'>[]) {
      const vus: typeof estropies = new Map()
      for (const { id, x, z, pieds, perdus, revenu } of ennemis) {
        if (!perdus) continue
        const lui = estropies.get(id) ?? { manque: revenu === undefined ? 0 : perdus.length, x, z } // un revenant a saigné dans son autre vie
        vus.set(id, lui)
        if (perdus.length > lui.manque) {
          lui.manque = perdus.length
          gerbe([x, pieds + (perdus.at(-1)!.startsWith('jambe') ? 0.5 : 1.2), z], autour(), { giclees: 2, gouttes: 14, lambeaux: 3, elan: 2.6 })
          souiller([x, pieds, z], autour(), 0.3, TACHE[1])
        }
        if (!rampe({ perdus }) || Math.hypot(x - lui.x, z - lui.z) < TRAINEE) continue
        souiller([x, pieds, z], [(lui.x - x) / TRAINEE, 0, (lui.z - z) / TRAINEE], 0.6, RAYON_TRAINEE, 'trainee')
        Object.assign(lui, { x, z })
      }
      estropies = vus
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
    /** Une explosion en ce point, à l'échelle de son rayon (m) : bidon, grenade, mine, tout ce qui souffle passe par ici. `oeil` : la caméra. */
    explosion([x, y, z]: Trio, rayon: number, oeil: THREE.Vector3) {
      const k = Math.sqrt(rayon / RAYON_DIT) // deux fois plus de rayon ne fait pas deux fois plus gros à l'écran
      for (let i = 0; i < 12; i++) lancer(FUMEE, [x + h(0.6), y + 0.3 + h(0.5), z + h(0.6)], [h(3.4) * k, 1.6 + h(1.6), h(3.4) * k], k)
      for (let i = 0; i < 10; i++) lancer(PANACHE, [x + h(0.4), y + 0.4 + 0.18 * i * k, z + h(0.4)], [h(0.9), (1.2 + 0.55 * i) * k, h(0.9)], k)
      for (let i = 0; i < 18; i++) lancer(FEU, [x + h(0.4), y + h(0.4), z + h(0.4)], [h(8) * k, 2.4 + h(3.6), h(8) * k], k)
      if (eclairer([x, y, z], rayon, k, oeil)) lancer(ECLAIR, [x, y + 0.3, z], [0, 0, 0], k) // après la fumée, qui sinon le cache
      for (let i = 0; i < 26; i++) lancer(ETINCELLE, [x, y, z], [h(14) * k, 5 + h(5), h(14) * k])
      const eau = eauSous([x, y, z])
      if (eau !== null) return eclabousser([x, eau, z], 3 * k)
      for (let i = 0; i < 24; i++) lancer(DEBRIS, [x + h(0.3), y + 0.1, z + h(0.3)], [h(9) * k, 5.5 + h(3.5), h(9) * k], 0.5 + Math.random())
      // Un anneau de poussière chassée au ras du sol, et la brûlure ; en l'air, sur un escalier ou au bord du vide, ni l'un ni l'autre.
      const sol = brulure(decor.dessin ?? decor.paves, [x, y + 0.05, z], 1.6, rayon * BRULURE)
      if (!sol) return
      for (let i = 0; i < 16; i++) {
        const angle = ((i + Math.random()) / 16) * 2 * Math.PI
        lancer(POUSSIERE, [x, sol.centre[1] + 0.2, z], [Math.cos(angle) * 9 * k, 0.5, Math.sin(angle) * 9 * k], 2.2 * k)
      }
      traces.poser(sol, [h(1), 0, h(1)], 'brulure')
    },
    /** De l'eau jaillit ; `force` 1 : un corps y tombe, 3 : le crabe en sort. */
    eclabousser,
    /** Un allié tire, d'ici à là. */
    tracer(de: Trio, vers: Trio) {
      lancer({ ...ECLAIR, vie: 0.08, tailles: [0.5, 0.8] }, de, [0, 0, 0])
      const [a, b] = [new THREE.Vector3(...de), new THREE.Vector3(...vers)]
      const n = Math.min(40, Math.ceil(a.distanceTo(b) / 0.8))
      for (let i = 1; i < n; i++) lancer(TRAIT, a.clone().lerp(b, i / n).toArray(), [0, 0, 0])
    },
    /** La bouteille se brise en ce point : le verre vole, l'essence s'enflamme d'un coup. */
    briser([x, y, z]: Trio) {
      for (let i = 0; i < 12; i++) lancer(FEU, [x + h(0.5), y + 0.15 + h(0.15), z + h(0.5)], [h(5), 1.4 + h(1.4), h(5)], 0.7)
      for (let i = 0; i < 5; i++) lancer(FUMEE, [x + h(0.4), y + 0.4, z + h(0.4)], [h(1.5), 1.8, h(1.5)], 0.6)
      for (let i = 0; i < 22; i++) lancer(VERRE, [x + h(0.1), y + 0.1, z + h(0.1)], [h(5.5), 2.6 + h(2.2), h(5.5)], 0.5 + 0.8 * Math.random())
    },
    /** Les feux au sol, à chaque image, et ce qui est debout autour d'eux : ils brûlent, fument, et laissent leur brûlure. */
    bruler(feux: readonly Feu[], poses: readonly Volume[], dt: number) {
      for (const { feu: { x, z, pieds, rayon }, ardeur, langues, neuf } of foyers.image(feux, poses)) {
        const sol = neuf && brulure(decor.dessin ?? decor.paves, [x, pieds + 0.05, z], 1.6, rayon)
        if (sol) traces.poser(sol, [h(1), 0, h(1)], 'brulure')
        for (const [sorte, combien, haut] of [[SUIE, BOUFFEES, 0.9], [BRAISE, BRAISES, 0.3]] as const)
          for (let reste = combien * Math.PI * rayon ** 2 * ardeur * dt; Math.random() < reste; reste--) {
            // Du pied d'une langue : ni fumée ni braise de l'autre côté d'un mur.
            const [a, b, c] = langues[Math.floor(Math.random() * langues.length)]?.pied ?? [x, pieds, z]
            lancer(sorte, [a, b + haut, c], [h(0.4), 1.1 + h(0.4), h(0.4)])
          }
      }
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
      reglages.lueur.value.w = 0
      reglages.souffle.value.w = 99
      estropies.clear()
      traces.effacer()
    },
    image(dt: number) {
      temps.value += dt
      const { lueur: { value: eclat }, souffle: { value: souffle } } = reglages
      const reste = (age: number) => Math.max(0, 1 - age / LUEUR.duree)
      if (eclat.w) eclat.w *= reste(souffle.w + dt) / reste(souffle.w)
      souffle.w += dt
      haut.value = moteur.getDrawingBufferSize(taille).y
    },
  }
}
