// La matière unique du jeu : un seul programme pour le décor, les armes et les corps, sans aucune lumière en direct. La lumière vient
// d'images cuites par Blender ; l'usure, la mousse, la ligne de crue, l'eau au sol et la teinte sont calculées ici. Ses réglages sont dans
// style.json, sa notice dans docs/STYLE.md. three 0.188, https://threejs.org/docs/pages/ShaderMaterial.html
import * as THREE from 'three'
import { LUMIERE, SHADER, TEMPLE, VILLAGE } from './ambiance.ts'
import style from './style.json'

type Trio = readonly number[]
const { textures: TEXTURES } = style
const COUCHES = Object.entries(TEXTURES.couches)
const NOMS = COUCHES.map(([nom]) => nom)
/** La couche des trois masques vient après celles des matières. */
export const MASQUES = NOMS.length
export const TEINTES = Object.values(style.palette)
const lineaire = (hexa: string) => [1, 3, 5].map((i) => {
  const v = parseInt(hexa.slice(i, i + 2), 16) / 255
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
})
const f = (v: number) => (Number.isInteger(v) ? v.toFixed(1) : String(v))
const vec3 = (v: Trio) => `vec3(${v.map(f).join(', ')})`
const paire = ([a, b]: Trio) => `mix(${f(a!)}, ${f(b!)}`
/** Hauteur de la ligne de crue, en mètres : à hauteur de taille, la même partout (docs/OBJETS_3D.md). */
export const CRUE = SHADER.crue
/** Le carré de la carte que couvre l'image des zones (x et z, en mètres) : verdure dans le rouge, hauteur du toit dans le vert. */
export const ZONES = { debut: -20, cote: VILLAGE ? 200 : 160, haut: 16 }

/** Les réglages, partagés par toutes les matières de la page : changer une valeur ici change l'image suivante. */
export const reglages = {
  usure: { value: SHADER.usure },
  vert: { value: SHADER.vert },
  obscurite: { value: SHADER.obscurite },
  /** Les tailles de graveur dans les ombres (porteur, 2026-12-26 : « Garder la légère »). 0 : aucune, et rien n'est calculé. */
  gravure: { value: SHADER.gravure },
  temps: { value: 0 },
  /** L'horizon de la nuit au temple, que l'aube tiédit (src/objets/quartier.ts) : la couleur de sa brume. */
  nuit: { value: new THREE.Color(0, 0, 0) },
  /** L'œil qui s'habitue : par combien toute l'image est éclaircie. 1 dehors, plus dans une salle (`habituer`). */
  oeil: { value: 1 },
  /** Une lampe tenue à l'œil, pour juger un objet dans une salle sombre ; elle n'est pas dans le jeu. */
  lampe: { value: 0 },
  /** L'éclair d'une explosion, là où elle est : sa place, et sa force, 0 une fois éteint (src/objets/effets.ts). */
  lueur: { value: new THREE.Vector4() },
  /** Son souffle sur ce qui est souple : d'où il part, et depuis combien de secondes ; `portee`, jusqu'où il se sent (m). */
  souffle: { value: new THREE.Vector4(0, 0, 0, 99) },
  portee: { value: 1 },
  /** 1 : les matières vues de biais sont lues une fois au lieu de quatre, un peu plus floues (image allégée). */
  leger: { value: 0 },
  /** Ce que reflètent l'eau et les dalles mouillées ; null jusqu'à la première photographie. */
  reflet: { value: null as THREE.CubeTexture | null },
  /** La photographie d'avant, le temps que la nouvelle la remplace : `fonduReflet` va de 0 à 1. Jamais celle où l'on est en train de dessiner. */
  refletAvant: { value: null as THREE.CubeTexture | null },
  fonduReflet: { value: 1 },
  /** Ce que cachent du soleil les pièces debout (src/objets/soleil.ts), et le passage d'un point du monde à cette image. null : rien n'est caché. */
  ombres: { value: null as THREE.DepthTexture | null },
  versSoleil: { value: new THREE.Matrix4() },
  /** Le sang dessiné (src/objets/sang.ts) : `chargerCommun` le pose. */
  sang: { value: null as THREE.Texture | null },
}
/** Le souffle dans le linge, les feuillages et les toiles : sa vitesse (m/s), le temps que chacun met à se coucher et à revenir (s), et de combien, au plus (m). Valeurs de sensation. */
const SOUFFLE = { vitesse: 40, retour: 0.9, ampleur: 0.5 }
/** D'où vient le soleil cuit dans l'image de lumière. */
export const SOLEIL = new THREE.Vector3(...LUMIERE.soleil.vers).normalize()
/** Où l'on voit la lune du temple : du même côté que sa lumière, mais posée plus bas, sur les toits de la ville morte. */
export const LUNE = new THREE.Vector3(SOLEIL.x, 0.225 * Math.hypot(SOLEIL.x, SOLEIL.z), SOLEIL.z).normalize()
const boite = () => ({ min: new THREE.Vector3(), max: new THREE.Vector3(), oeil: new THREE.Vector3() })
/** La boîte sur laquelle le reflet est ramené, et celle du reflet d'avant : elles suivent l'endroit où ils ont été photographiés. */
export const [BOITE_REFLET, BOITE_AVANT] = [boite(), boite()]

/** Le ton de l'image, appliqué en dernier par chaque matériau : noirs verts, hautes lumières éteintes, tout tire vers le jade. */
const TON = SHADER.etalonnage
export const ETALONNAGE = /* glsl */ `
uniform float vert, oeil;
vec3 etalonner(vec3 c) {
  c *= oeil;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  vec3 e = mix(vec3(l), c, ${paire(TON.saturation)}, vert * smoothstep(0.02, 0.6, l)));
  vec3 ombre = mix(vec3(1.0), ${vec3(TON.ombre)}, vert);
  vec3 clair = mix(vec3(1.0), ${vec3(TON.clair)}, vert);
  e *= mix(ombre, clair, smoothstep(0.0, 0.35, l));
  // Un voile constant : même un recoin sans lumière garde une clarté d'environ 8 sur 255, quels que soient les curseurs.
  e += mix(${vec3(TON.voile[0]!)}, ${vec3(TON.voile[1]!)}, vert);
  e /= 1.0 + ${f(TON.epaule)} * e;
  // Vue d'une salle, la rue éblouit : les clairs se tassent vers un blanc pâle au lieu d'être coupés net.
  vec3 trop = max(e - ${f(TON.blanc)}, 0.0) / ${f(1 - TON.blanc)};
  return min(e, ${f(TON.blanc)}) + ${f(+(1 - TON.blanc).toFixed(3))} * (1.0 - exp(-trop));
}`

/** L'ouverture de l'œil après `dt` secondes dans un lieu où il fait ce `jour` : il s'ouvre lentement à l'ombre, se referme vite au jour. */
export function habituer(ouvert: number, jour: number, dt: number) {
  const { jour: plein, force, plus, ombre, clair } = SHADER.oeil
  const voulu = Math.min(plus, Math.max(1, (plein / Math.max(jour, 1e-3)) ** force))
  return voulu + (ouvert - voulu) * Math.exp(-dt / (voulu > ouvert ? ombre : clair))
}

/** Des traits de graveur, tracés par la matière elle-même sur la surface : ils ne glissent ni quand on bouge ni quand un corps marche, et ne
 *  demandent pas de seconde passe. Plus épais à l'ombre, puis plus fins et plus pâles dans le noir ; le clair remonte d'autant. */
const GRAVURE = /* glsl */ `
uniform float gravure;
// Des traits le long de c, espacés d'environ 'pas' points à toute distance : un trait sur deux s'efface quand ils se resserrent. 'tremble' ne
// touche pas à l'écartement : mesuré avec lui, il sautait d'un point à l'autre et l'image scintillait.
float traits(float c, float tremble, float pas, float noir) {
  float g = max(length(vec2(dFdx(c), dFdy(c))), 1e-6), n = log2(g * pas), s = exp2(floor(n)), reste = fract(n), k = (c + tremble) / s, rang = floor(k + 0.5); // les traits sur les rangs entiers : ceux qui restent gardent leur place quand s double
  float large = noir * (mod(rang, 2.0) > 0.5 ? 1.0 - reste : 1.0) * mix(1.0, 2.0, reste) * 0.5, bord = g / s;
  return min(1.0, large / bord) * (1.0 - smoothstep(large - bord, large + bord, abs(k - rang) * 2.0));
}
// p : le point sur la surface, en mètres ; n : son côté ; grain : le relief de la matière, qui fait trembler l'ombre ; rase : 1 au bord d'une forme ronde.
vec3 graver(vec3 c, vec3 p, vec3 n, float grain, float tremble, float rase, float part) {
  vec3 e = pow(max(c, 0.0), vec3(1.0 / 2.2));
  bool sol = abs(n.y) > 0.75;
  float a = dot(p, sol ? vec3(0.92, 0.0, 0.38) : vec3(0.12, 0.97, 0.12));
  float gris = dot(e, vec3(0.3, 0.6, 0.1)), ombre = 1.0 - smoothstep(0.03, 0.62, gris + 0.05 * grain);
  float doux = mix(0.5, 1.0, smoothstep(0.05, 0.45, gris)); // sans lui, le noir n'est plus qu'un quadrillage (porteur, 2026-12-27)
  float encre = traits(a, tremble, 7.0, ombre * 0.80 * doux) * doux;
  encre = max(encre * part, 0.5 * rase) * gravure;
  return pow(mix(mix(e, mix(e * 1.16 + 0.015, e, smoothstep(0.6, 0.85, e)), gravure), e * 0.55, encre), vec3(2.2));
}`

const REFLET = /* glsl */ `
uniform samplerCube reflet, refletAvant;
uniform vec3 boiteMin, boiteMax, oeilReflet, avantMin, avantMax, oeilAvant;
uniform float fonduReflet;
// Le reflet photographié d'un point est ramené sur les parois de la boîte de la scène : il reste en place quand on se déplace.
vec3 photo(samplerCube image, vec3 bas, vec3 haut, vec3 oeil, vec3 p, vec3 r, float flou) {
  vec3 t = max((haut - p) / r, (bas - p) / r);
  return textureLod(image, p + r * min(min(t.x, t.y), t.z) - oeil, flou).rgb;
}
vec3 refleter(vec3 p, vec3 r, float flou) {
  vec3 c = photo(reflet, boiteMin, boiteMax, oeilReflet, p, r, flou);
  return fonduReflet < 1.0 ? mix(photo(refletAvant, avantMin, avantMax, oeilAvant, p, r, flou), c, fonduReflet) : c;
}`

/** La couleur du fond du ciel dans une direction : partout la même au quartier ; au village, le couchant d'un côté, la nuit qui vient de l'autre. */
const LOINTAIN = VILLAGE
  ? /* glsl */ `
vec3 lointain(vec3 d, vec3 fond) {
  vec2 s = normalize(${vec3(SOLEIL.toArray())}.xz), h = normalize(d.xz + 1e-5);
  float vers = dot(h, s) * 0.5 + 0.5;
  return mix(vec3(0.17, 0.17, 0.27), mix(fond, vec3(1.65, 0.66, 0.22), pow(vers, 6.0)), smoothstep(0.0, 0.85, vers));
}`
  : TEMPLE
    ? /* glsl */ `
// Sous la lune, la brume de la ville s'éclaire ; de l'autre côté, elle reste bleu nuit.
vec3 lointain(vec3 d, vec3 fond) {
  float vers = dot(normalize(${vec3(LUNE.toArray())}.xz), normalize(d.xz + 1e-5)) * 0.5 + 0.5;
  return fond * mix(0.55, 1.0, vers) + vec3(0.20, 0.27, 0.36) * pow(vers, 9.0);
}`
    : 'vec3 lointain(vec3 d, vec3 fond) { return fond; }'
const NIVEAUX = LUMIERE.sondes.niveaux
const uniformes = () => ({
  ...reglages,
  boiteMin: { value: BOITE_REFLET.min },
  boiteMax: { value: BOITE_REFLET.max },
  oeilReflet: { value: BOITE_REFLET.oeil },
  avantMin: { value: BOITE_AVANT.min },
  avantMax: { value: BOITE_AVANT.max },
  oeilAvant: { value: BOITE_AVANT.oeil },
})

/** La lumière des lieux pour ce qui bouge (`chargerSondes`) : une image de petits cubes, posés tous les mètres à quatre hauteurs. */
export interface Sondes {
  image: THREE.Texture
  /** Le coin de la grille (x, z), et le nombre de sondes sur ces deux axes. */
  debut: readonly number[]
  nombre: readonly number[]
}
interface Genre {
  /** L'image cuite par Blender : la lumière du quartier pour le décor, l'ombre des creux pour ce qui bouge. */
  lumiere: THREE.Texture
  /** Mètres par unité de l'uv des modèles : `pasUv` de la scène du fichier, 1 pour un export ordinaire de Blender. */
  pasUv: number
  /** Le quartier, dessiné par lots : la table de ses poses et l'image de ses zones. Absent : ce qui bouge (arme, corps).
   *  papiers : ce lot est celui des affiches et des peintures murales ; leur image, et le rang de sa première pose. À part, parce qu'elles sont
   *  découpées, et qu'une matière qui découpe se dessine plus lentement. */
  decor?: { poses: THREE.Texture; zones: THREE.Texture; papiers?: { image: THREE.Texture; premier: number } }
  /** Des affiches sur ce qui bouge (les portes) : leur image. Découpées de même. */
  affiches?: THREE.Texture
  /** Pour ce qui bouge : la lumière du lieu. Absent : un jour neutre venu d'en haut. */
  sondes?: Sondes
  /** Vrai pour un corps : la lumière suit les normales du modèle, donc aucune facette. Faux : chaque plat garde sa lumière. */
  lisse?: boolean
}
/** couches : les matières empilées (couleur, relief dans l'alpha), puis une couche de trois masques ; moyennes : leurs couleurs moyennes.
 *  Tous deux viennent de `chargerCouches`. Marche aussi sur un `SkinnedMesh`, sans rien ajouter. */
export function creerMatiere(couches: THREE.DataArrayTexture, moyennes: Record<string, number[]>, { lumiere, pasUv, decor, affiches, sondes, lisse }: Genre) {
  // Une matière teintée est divisée par sa couleur moyenne pour retrouver la teinte de la palette.
  const claires = NOMS.map((nom) => new THREE.Vector3(...moyennes[nom]!.map((v) => 1 / v)))
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    defines: { COUCHES: MASQUES, TEINTES: TEINTES.length, NIVEAUX: LUMIERE.sondes.niveaux.length, ...(decor ? {} : { MOBILE: 1 }), ...(decor?.papiers || affiches ? { PAPIERS: decor?.papiers?.premier ?? 0 } : {}), ...(sondes ? { SONDES: 1 } : {}), ...(lisse ? { LISSE: 1 } : {}) },
    uniforms: {
      ...uniformes(),
      couches: { value: couches },
      lumiere: { value: lumiere },
      exposition: { value: 1 / (decor ? LUMIERE.exposition : LUMIERE.creux.force) },
      pasUv: { value: pasUv },
      poses: { value: decor?.poses ?? null },
      zones: { value: decor?.zones ?? null },
      papiers: { value: decor?.papiers?.image ?? affiches ?? null },
      sondes: { value: sondes?.image ?? null },
      grille: { value: new THREE.Vector4(...(sondes?.debut ?? [0, 0]), ...(sondes?.nombre ?? [1, 1])) },
      echelle: { value: COUCHES.map(([, c]) => 1 / c.metres) },
      dessous: { value: COUCHES.map(([, c]) => NOMS.indexOf(c.dessous)) },
      nu: { value: COUCHES.map(([, c]) => c.nu) },
      claire: { value: claires },
      teintes: { value: TEINTES.map((t) => (t ? new THREE.Vector4(...lineaire(t), 1) : new THREE.Vector4(1, 1, 1, 0))) },
      rangs: { value: ['mousse', 'vase', 'feuille', 'toile', 'dalle', 'acier'].map((nom) => NOMS.indexOf(nom)) },
    },
    vertexShader: /* glsl */ `
      attribute vec2 uv1, uv2;
      attribute vec4 color;
      uniform highp sampler2D poses;
      uniform float temps, pasUv, portee;
      uniform vec4 souffle;
      varying vec2 vUv, vLum;
      flat varying ivec2 vMat;
      varying vec3 vCol, vPos, vMasque;
      #ifndef MOBILE
        uniform mat4 versSoleil;
        varying vec3 vSoleil;
      #endif
      #include <batching_pars_vertex>
      #include <skinning_pars_vertex>
      #if defined(MOBILE) && defined(USE_BATCHING)
        attribute vec3 repos; // un mort figé (src/goules/morts.ts) : où lire son usure, sa position étant déjà sa pose
      #endif
      #ifdef LISSE
        varying vec3 vNormale;
      #endif
      #ifdef SONDES
        uniform sampler2D sondes;
        uniform vec4 grille; // coin (x, z), nombre (x, z)
        varying vec3 vSondes[6];
        vec3 sonder(vec2 ou, float niveau, int face) {
          // Entre les quatre sondes voisines, sans jamais déborder dans la case d'à côté.
          vec2 p = clamp(ou, vec2(0.5), grille.zw - 0.5) + vec2(float(face), niveau) * grille.zw;
          return texture2D(sondes, p / (grille.zw * vec2(6.0, float(NIVEAUX)))).rgb;
        }
      #endif
      void main() {
        vUv = uv * pasUv; vMat = ivec2(uv2 + 0.5); vCol = color.rgb;
        #ifdef MOBILE
          vec3 transformed = position, objectNormal = normal;
          #include <skinbase_vertex>
          #include <skinnormal_vertex>
          #include <skinning_vertex>
          mat4 place = modelMatrix;
          #ifdef USE_BATCHING
            place = modelMatrix * getBatchingMatrix(getIndirectIndex(gl_DrawID));
          #endif
          vec4 p = place * vec4(transformed, 1.0);
          vLum = uv1;
          // Ce qui bouge : l'usure suit la pièce au repos, pas le monde. L'échelle du nœud remet en mètres un modèle écrit en entiers.
          #ifdef USE_BATCHING
            vMasque = repos;
          #else
            vMasque = position * length(modelMatrix[0].xyz) * 3.2;
          #endif
          #ifdef LISSE
            vNormale = mat3(modelMatrix) * objectNormal;
          #endif
          #ifdef SONDES
            // Deux hauteurs par étage ; on ne passe de l'un à l'autre que dans l'escalier, sous le plancher du haut.
            float haut = clamp((p.y - ${f(NIVEAUX[0]!)}) / ${f(NIVEAUX[1]! - NIVEAUX[0]!)}, 0.0, 1.0) + smoothstep(3.7, 4.4, p.y) + clamp((p.y - ${f(NIVEAUX[2]!)}) / ${f(NIVEAUX[3]! - NIVEAUX[2]!)}, 0.0, 1.0);
            // Au pied de l'objet, pas au sommet : un bras qui touche un mur ne prend pas le jour de la rue.
            vec2 ou = (place[3].xz - grille.xy) / ${f(LUMIERE.sondes.pas)} + 0.5;
            for (int k = 0; k < 6; k++) vSondes[k] = mix(sonder(ou, floor(haut), k), sonder(ou, min(floor(haut) + 1.0, float(NIVEAUX) - 1.0), k), fract(haut));
          #endif
        #else
          float rang = getIndirectIndex(gl_DrawID);
          vec4 p = modelMatrix * getBatchingMatrix(rang) * vec4(position, 1.0);
          #ifdef PAPIERS
            rang += float(PAPIERS);
          #endif
          ivec2 ou = ivec2((int(rang) % 512) * 2, int(rang) / 512);
          vec4 rect = texelFetch(poses, ou, 0);
          vLum = rect.xy + uv1 * rect.zw;
          if (vMat.y == 0) vMat.y = int(texelFetch(poses, ou + ivec2(1, 0), 0).x + 0.5); // l'enduit prend la teinte de sa maison
          // Le vent : ce qui est souple bouge un peu, chacun à son rythme.
          p.xz += color.a * 0.035 * vec2(sin(temps * 1.3 + p.x * 1.7 + p.y * 2.3), cos(temps * 1.1 + p.z * 1.9 + p.y * 1.4)) * (0.6 + 0.4 * sin(temps * 0.31 + p.x * 0.3));
          vMasque = p.xyz; // avant le souffle : l'usure ne glisse pas sur l'étoffe qui se couche
          if (color.a > 0.0) {
            // Le souffle d'une explosion : tout se couche d'un coup en s'éloignant d'elle, puis revient lentement.
            vec3 fuit = p.xyz - souffle.xyz;
            float loin = length(fuit), t = clamp((souffle.w - loin / ${f(SOUFFLE.vitesse)}) / ${f(SOUFFLE.retour)}, 0.0, 1.0);
            p.xyz += fuit / max(loin, 0.5) * color.a * ${f(SOUFFLE.ampleur)} * max(0.0, 1.0 - loin / portee) * 6.75 * t * (1.0 - t) * (1.0 - t);
          }
          vSoleil = (versSoleil * p).xyz;
        #endif
        vPos = p.xyz;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      precision highp sampler2DArray;
      uniform sampler2DArray couches;
      uniform sampler2D lumiere;
      uniform float usure, obscurite, exposition, temps, lampe, leger;
      uniform vec3 nuit;
      ${TEMPLE ? LOINTAIN : ''}
      uniform float echelle[COUCHES], nu[COUCHES];
      uniform vec3 claire[COUCHES];
      uniform int dessous[COUCHES], rangs[6];
      uniform vec4 teintes[TEINTES], lueur;
      uniform sampler2D zones, papiers;
      #ifdef LISSE
        uniform sampler2D sang;
        uniform float pasUv;
      #endif
      varying vec2 vUv, vLum;
      flat varying ivec2 vMat;
      varying vec3 vCol, vPos, vMasque;
      #ifndef MOBILE
        uniform highp sampler2DShadow ombres;
        varying vec3 vSoleil;
      #endif
      #ifdef LISSE
        varying vec3 vNormale;
      #endif
      #ifdef SONDES
        varying vec3 vSondes[6];
      #endif
      ${ETALONNAGE}
      ${GRAVURE}
      ${REFLET}
      // Les pentes sont données : une matière qui ne se verrait pas (dessous intact, pas de mousse) n'est alors pas lue du tout.
      vec2 penteX, penteY;
      vec4 lire(int c, float k, vec2 decale) {
        vec4 t = textureGrad(couches, vec3((vUv * k + decale) * echelle[c], float(c)), penteX * k * echelle[c], penteY * k * echelle[c]);
        return vec4(pow(t.rgb, vec3(2.2)), t.a);
      }
      // Où la verdure gagne : près de l'eau, et dans les trouées de lumière. 0 : sec, 1 : pris par la mousse. Un bruit casse le bord des zones.
      float humide(vec3 p, float bosse) {
        #ifdef MOBILE
          return 0.0;
        #else
          float loin = (1.0 - texture2D(zones, (p.xz - ${ZONES.debut.toFixed(1)}) / ${ZONES.cote.toFixed(1)}).r) * 1.6;
          return 1.0 - smoothstep(0.55, 1.05, loin + bosse * 0.5 + max(p.y - 2.0, 0.0) * 0.06);
        #endif
      }
      vec3 masque(vec2 uv) { return texture(couches, vec3(uv, float(COUCHES))).rgb; }
      void main() {
        int m = vMat.x, t = vMat.y;
        vec3 regard = normalize(vPos - cameraPosition);
        vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
        if (dot(n, regard) > 0.0) n = -n;
        #ifdef LISSE
          vec3 lisse = normalize(vNormale);
          n = dot(lisse, n) < 0.0 ? -lisse : lisse;
        #endif
        bool feuille = m == rangs[2], neuf = vCol.r < 0.02;
        float couche = feuille ? 0.0 : 1.0, age = neuf ? 0.0 : 1.0;

        // Les masques suivent le monde, pas l'objet : deux caisses voisines ne s'usent pas pareil.
        #ifdef MOBILE
          vec2 plan = vMasque.zy + vMasque.x;
        #else
          vec2 plan = abs(n.y) > 0.6 ? vPos.xz : vec2(abs(n.x) > abs(n.z) ? vPos.z + 3.7 * floor(vPos.x) : vPos.x + 5.3 * floor(vPos.z), vPos.y);
        #endif
        vec3 large = masque(plan * vec2(0.17, 0.19)), fin = masque(plan * 0.61 + 0.37);

        penteX = dFdx(vUv); penteY = dFdy(vUv);
        if (leger > 0.5) {
          float pente = sqrt(length(penteX) * length(penteY));
          penteX = vec2(pente, 0.0); penteY = vec2(0.0, pente);
        }
        #ifdef PAPIERS
          // L'uv est la place dans l'image, fois 8. Hors du dessin, rien : on voit le mur. Le grain est celui de la toile.
          vec4 dessin = textureGrad(papiers, vUv / 8.0, penteX / 8.0, penteY / 8.0);
          if (dessin.a < 0.4) discard;
          m = rangs[3];
        #endif
        vec4 haut = lire(m, 1.0, vec2(0.0));
        vec4 teinte = teintes[t];
        vec3 c = haut.rgb * mix(vec3(1.0), teinte.rgb * claire[m], teinte.a);
        #ifdef PAPIERS
          c = pow(dessin.rgb, vec3(2.2)) * (0.75 + 0.5 * haut.a);
        #endif

        // Usure : la couche du dessus tombe là où le masque dépasse un seuil ; une lèvre sombre borde la cassure.
        float u = clamp(usure * 0.9 + 0.08 + (vCol.r - 0.5) * (0.35 + 1.1 * usure), 0.0, 1.0) * age * couche;
        #ifdef PAPIERS
          u = 0.0;
        #endif
        float bruitUsure = large.r * 0.52 + fin.g * 0.34 + haut.a * 0.14;
        float seuil = 1.0 - 1.05 * nu[m] * u;
        float mis = smoothstep(seuil - 0.008, seuil + 0.012, bruitUsure) * step(0.001, nu[m] * u);
        float levre = smoothstep(seuil - 0.05, seuil, bruitUsure) * (1.0 - mis) * step(0.001, nu[m] * u);
        c *= 1.0 - 0.45 * levre;
        if (mis > 0.004) c = mix(c, lire(dessous[m], 1.0, vec2(0.31)).rgb * (0.80 + 0.2 * smoothstep(seuil, seuil + 0.08, bruitUsure)), mis);

        // Coulures sur ce qui est droit, plus nombreuses près du haut des murs ; crasse dans les creux.
        float droit = 1.0 - smoothstep(0.3, 0.7, abs(n.y));
        float coulure = smoothstep(0.62, 0.95, masque(vec2(plan.x * 0.35, plan.y * 0.09)).b) * droit;
        #ifdef PAPIERS
          coulure *= 0.35; // un papier est déjà sali dans son image
        #endif
        c *= 1.0 - age * couche * (0.15 + 0.55 * usure) * coulure * (0.5 + 0.5 * large.g);
        c *= 1.0 - 0.30 * age * couche * usure * smoothstep(0.5, 0.0, haut.a);
        c *= mix(0.45, 1.55, vCol.b);

        float sousCrue = 0.0;
        #ifndef MOBILE
        // Ligne de crue : dessous, tout est plus sombre et plus vert, une laisse de vase claire marque le niveau.
        float niveau = vPos.y - ${CRUE.toFixed(2)} + (large.g - 0.5) * 0.16 + (fin.g - 0.5) * 0.05;
        sousCrue = (1.0 - smoothstep(-0.03, 0.05, niveau)) * age * couche * droit;
        c = mix(c, c * vec3(0.50, 0.60, 0.47) + vec3(0.006, 0.009, 0.005), sousCrue * 0.85);
        c = mix(c, vec3(0.23, 0.235, 0.185) * (0.6 + 0.6 * fin.r), 0.8 * age * couche * droit * (1.0 - smoothstep(0.02, 0.06, abs(niveau))) * smoothstep(0.15, 0.5, fin.g));
        #endif

        #ifdef LISSE
          if (t == ${Object.keys(style.palette).indexOf('chair')}) {
            // La chair à vif et les boyaux : leurs replis et leurs veines sont dessinés (outils/sang.py), en bas à droite de la planche.
            const vec2 bande = vec2(0.5, ${f(128 / 2304)});
            float ton = textureGrad(sang, vec2(0.5, ${f(2176 / 2304)}) + fract(vUv / pasUv) * bande, penteX / pasUv * bande, penteY / pasUv * bande).g;
            c = ton < 0.5 ? mix(vec3(0.030, 0.003, 0.003), vec3(0.15, 0.012, 0.010), ton * 2.0) : mix(vec3(0.15, 0.012, 0.010), vec3(0.40, 0.10, 0.075), ton * 2.0 - 1.0);
          }
        #endif

        // La lumière cuite.
        vec3 l = texture2D(lumiere, vLum).rgb * exposition;
        #ifdef MOBILE
          // Son image ne garde que les creux ; le jour est celui du lieu où elle se trouve, reçu de chaque côté.
          #ifdef SONDES
            vec3 part = n * n;
            l *= (part.x * (n.x > 0.0 ? vSondes[0] : vSondes[1]) + part.y * (n.y > 0.0 ? vSondes[2] : vSondes[3]) + part.z * (n.z > 0.0 ? vSondes[4] : vSondes[5])) / ${f(LUMIERE.exposition)};
          #else
            l *= mix(${vec3(LUMIERE.sansSondes.bas)}, ${vec3(LUMIERE.sansSondes.haut)}, 0.5 + 0.5 * dot(n, normalize(${vec3(LUMIERE.sansSondes.vers)})));
          #endif
        #else
          // Une pièce debout cache le soleil, que l'image cuite compte encore : on l'ôte, mais seulement là où il donnait. Un lieu qui reçoit moins
          // que le soleil seul est déjà à l'ombre d'un mur.
          float face = dot(n, ${vec3(SOLEIL.toArray())}) * ${f(LUMIERE.soleil.force / Math.PI)};
          if (face > 0.0) {
            float cache = (1.0 - texture(ombres, vSoleil)) * smoothstep(0.88, 1.0, l.g / face);
            l = max(l - ${vec3(LUMIERE.soleil.couleur)} * face * cache, l * 0.1) * (1.0 - 0.45 * cache); // la pièce cache aussi une part du ciel
          }
        #endif
        float clarte = max(dot(l, vec3(0.3333)), 1e-4);

        // Mousse : une couche de plus, par-dessus toutes les matières. Épaisse et vive dans les zones humides ou au jour, rare et terne ailleurs.
        float zone = humide(vPos, large.r - 0.5) * smoothstep(0.04, 0.22, clarte);
        float pousse = (vCol.g - 0.5) * 1.3 + 0.20 * n.y + 0.22 * coulure * droit + 0.16 * vert + 0.14 * usure + mix(-0.42, 0.32, zone)
          + 0.30 * sousCrue * zone * (1.0 - smoothstep(0.0, 0.9, vPos.y));
        float seuilMousse = 1.08 - pousse * 1.05;
        float bruitMousse = large.g * 0.42 + fin.r * 0.36 + (1.0 - haut.a) * 0.22;
        float mousse = smoothstep(seuilMousse - 0.02, seuilMousse + 0.06, bruitMousse) * age * couche;
        if (mousse > 0.004) c = mix(c, lire(rangs[0], 1.3, vec2(0.0)).rgb * mix(vec3(0.80, 0.74, 0.68), vec3(0.70, 0.84, 0.62), vert) * mix(0.75, 1.25, zone), mousse * 0.94);

        // L'obscurité creuse les ombres sans jamais atteindre le noir ; feuilles et toiles laissent passer un peu de jour.
        float creuse = clarte * pow(min(clarte / 0.75, 1.0), ${f(SHADER.contraste)} * obscurite) * mix(1.35, 0.78, obscurite);
        // Presque noir, l'image compressée n'a plus de teinte sûre : sans ce gris, un tir y allumait des carreaux verts et bleus.
        l = mix(vec3(clarte), l, smoothstep(0.0, 0.03, clarte)) * creuse / clarte;
        l += ${vec3(LUMIERE.plancher)} * mix(1.6, 1.2, obscurite);
        #ifdef PAPIERS
          l *= mix(2.2, 1.0, smoothstep(0.1, 0.6, clarte)); // un papier pâle ressort dans la pénombre : sans cela on devinait à peine les affiches des salles
        #endif
        // Un éclair est blanc, et ne s'éclaircit pas avec l'œil : sans la division, un tir blanchirait toute une salle.
        l += lampe * 0.55 / oeil / (1.0 + 0.10 * dot(vPos - cameraPosition, vPos - cameraPosition));
        if (lueur.w > 0.0) {
          // Celui d'une explosion part d'elle : il n'éclaire que ce qui la regarde, donc pas l'autre côté d'un mur.
          vec3 vers = lueur.xyz - vPos;
          float d2 = dot(vers, vers);
          l += vec3(1.0, 0.88, 0.70) * lueur.w / oeil * max(dot(n, vers), 0.0) / sqrt(d2 + 0.01) / (1.0 + 0.10 * d2);
        }
        vec3 image = c * l * ${f(SHADER.gain)};

        // Le mouillé : ce qui voit le ciel et regarde en haut est lisse ; au sol, l'eau remplit les creux.
        float ciel = smoothstep(0.10, 0.30, clarte);
        float plat = smoothstep(0.80, 0.97, n.y) * ciel * couche;
        float auSol = (m == rangs[1] || m == rangs[4]) && vPos.y < 0.12 && vPos.y > -0.3 ? 1.0 : 0.0;
        vec3 mares = masque(vPos.xz * 0.083 + 0.21);
        float eau = auSol * plat * smoothstep(0.60, 0.65, mares.r + 0.08 * (fin.g - 0.5) - vPos.y * 2.0) * (1.0 - 0.7 * mousse);
        float mouille = plat * (1.0 - 0.6 * mousse) * (${VILLAGE ? '0.12' : TEMPLE ? '0.25' : '0.35 + 0.65 * auSol'}); // au village et au temple, il n'a pas plu
        if (mouille > 0.01) {
          image *= 1.0 - 0.28 * mouille - 0.45 * eau;
          vec3 onde = vec3((haut.a - 0.5) * 0.10, 0.0, (fin.g - 0.5) * 0.10) * (1.0 - eau) + eau * 0.006 * vec3(sin(temps * 3.0 + vPos.x * 31.0 + mares.g * 40.0), 0.0, cos(temps * 2.6 + vPos.z * 27.0 + mares.b * 40.0));
          vec3 na = normalize(mix(n, vec3(0.0, 1.0, 0.0), 0.7 + 0.3 * eau) + onde);
          // Volontairement plus fort que la nature aux angles moyens : le sol doit se lire mouillé à hauteur d'homme.
          float f = 0.04 + 0.96 * pow(1.0 - clamp(dot(na, -regard), 0.0, 1.0), mix(4.0, 2.4, eau));
          vec3 r = reflect(regard, na);
          r.y = abs(r.y) + 1e-3;
          image += refleter(vPos, r, mix(4.0, 0.6, eau)) * f * mix(0.45 * mouille, 1.0, eau);
        }
        #ifdef MOBILE
          if (m == rangs[5]) {
            // Le métal huilé : le même reflet que les flaques, flou.
            float f = 0.10 + 0.70 * pow(1.0 - clamp(dot(n, -regard), 0.0, 1.0), 3.0);
            image += refleter(vPos, reflect(regard, n), 3.5) * f * (0.35 + 0.65 * haut.a) * clamp(clarte, 0.0, 1.0);
          }
        #endif
        ${TEMPLE ? `// La brume de la nuit : elle se couche sur l'avenue, efface le bout de la ville et découpe ceux qui en sortent.
        vec3 trajet = vPos - cameraPosition;
        float etendue = length(trajet), couche_ = exp(-0.07 * max(0.0, 0.5 * (vPos.y + cameraPosition.y)));
        image = mix(image, lointain(trajet, nuit), (1.0 - exp(-0.0105 * max(0.0, etendue - 10.0))) * mix(0.55, 1.0, couche_));` : ''}
        image = etalonner(image);
        if (gravure > 0.0) {
          float rase = 0.0, part = 1.0;
          #ifdef MOBILE
            vec3 lieu = vMasque / 3.2, cote = normalize(cross(dFdx(lieu), dFdy(lieu)) + 1e-9); // la pièce au repos : ses traits la suivent
          #else
            vec3 lieu = vPos, cote = n;
          #endif
          #ifdef LISSE
            rase = smoothstep(0.70, 0.95, 1.0 - abs(dot(n, regard))); // le trait de contour des corps
          #endif
          #ifdef PAPIERS
            part = 0.5; // une affiche doit rester lisible
          #endif
          image = graver(image, lieu, cote, haut.a - 0.5, (fin.r - 0.5) * 0.002, rase, part);
        }
        gl_FragColor = vec4(image, 1.0);
        #include <colorspace_fragment>
      }`,
  })
}

/** La tache d'ombre sous un corps : un carré à poser à plat à ses pieds, à l'échelle 1. Sans elle, il a l'air de flotter. */
export function creerOmbre() {
  const { rayon, force } = LUMIERE.ombreAuSol
  const ombre = new THREE.Mesh(
    new THREE.PlaneGeometry(2 * rayon, 2 * rayon).rotateX(-Math.PI / 2).translate(0, 0.015, 0),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vUv; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, ${f(force)} * pow(max(0.0, 1.0 - length(vUv)), 1.5)); }`,
    }),
  )
  ombre.renderOrder = 1
  return ombre
}

/** Un objet qu'on s'apprête à poser : sa forme seule, en blanc transparent (`teinte` le rougit s'il est refusé), sans image (porteur, 2026-12-26). Les bords, vus de biais,
 *  sont plus marqués. */
export const creerFantome = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { force: { value: 0.34 }, teinte: { value: new THREE.Color(1, 1, 1) } },
    vertexShader: 'varying vec3 vPos; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vPos = p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform float force; uniform vec3 teinte; varying vec3 vPos; void main() { vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos))); gl_FragColor = vec4(teinte, force * (0.75 + 0.9 * (1.0 - abs(dot(n, normalize(vPos)))))); }',
  })

/** Le liseré sombre de l'aperçu, sans lequel le blanc se perd sur les dalles claires : quatre copies décalées de deux points d'écran, un peu en retrait, que la forme
 *  blanche, dessinée avant, cache partout sauf au bord. */
export function creerLisere(forme: THREE.BufferGeometry) {
  const lisere = new THREE.InstancedMesh(forme, LISERE, 4)
  lisere.renderOrder = 2
  return lisere
}
const LISERE = new THREE.ShaderMaterial({
  transparent: true,
  vertexShader: `void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position.z -= 0.01 * projectionMatrix[3][2]; // la profondeur seule, d'un centième de la distance ; sans diviser par w : le haut d'un mur tenu tout près passe derrière l'œil
    vec2 cote = vec2(gl_InstanceID < 2 ? -1.0 : 1.0, gl_InstanceID % 2 == 0 ? -1.0 : 1.0); gl_Position.xy += cote * vec2(projectionMatrix[0][0] / projectionMatrix[1][1], 1.0) * 0.0034 * gl_Position.w; }`,
  fragmentShader: 'void main() { gl_FragColor = vec4(0.02, 0.03, 0.03, 0.7); }',
})

/** Le canal : une eau sombre et lente, qui reflète la même photographie que les flaques et se perd dans la brume du large. */
export const creerEau = (couches: THREE.DataArrayTexture, brume: THREE.Color) =>
  new THREE.ShaderMaterial({
    uniforms: { ...uniformes(), couches: { value: couches }, brume: { value: brume } },
    vertexShader: 'varying vec3 vPos; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vPos = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: /* glsl */ `
      precision highp sampler2DArray;
      uniform sampler2DArray couches;
      uniform float temps, obscurite;
      uniform vec3 brume;
      varying vec3 vPos;
      ${ETALONNAGE}
      ${REFLET}
      ${LOINTAIN}
      void main() {
        vec3 regard = vPos - cameraPosition;
        float loin = length(regard);
        regard /= loin;
        vec3 a = texture(couches, vec3(vPos.xz * 0.11 + temps * vec2(0.006, 0.002), ${MASQUES}.0)).rgb;
        vec3 b = texture(couches, vec3(vPos.zx * 0.23 - temps * vec2(0.003, 0.008), ${MASQUES}.0)).rgb;
        vec3 n = normalize(vec3((a.r - 0.5) * 0.10 + (b.r - 0.5) * 0.07, 1.0, (a.b - 0.5) * 0.05 + (b.r - 0.5) * 0.08));
        float f = 0.03 + 0.97 * pow(1.0 - clamp(dot(n, -regard), 0.0, 1.0), 4.0);
        vec3 r = reflect(regard, n);
        r.y = abs(r.y) + 1e-3;
        vec3 miroir = refleter(vPos, r, 1.2);
        ${VILLAGE ? `// Au loin, le ciel seul : le reflet est pris d'où l'on est, et le toit de nattes du sampan voisin s'y étalait comme une plage (porteur, 2026-12-31).
        vec3 ciel = mix(lointain(r, brume), mix(vec3(0.07, 0.10, 0.23), vec3(0.50, 0.26, 0.32), pow(max(dot(r, ${vec3(SOLEIL.toArray())}), 0.0), 2.0)), smoothstep(0.0, 0.42, r.y));
        // Au ras de l'eau, ce sont les rives qu'elle renvoie : sombres, sinon l'eau vers le soleil a la couleur du sable.
        ciel *= mix(vec3(0.42, 0.40, 0.48), vec3(1.0), smoothstep(0.02, 0.34, r.y));
        miroir = mix(miroir, ciel, smoothstep(9.0, 26.0, loin));` : ''}
        vec3 c = ${VILLAGE ? 'vec3(0.012, 0.026, 0.036)' : TEMPLE ? 'vec3(0.010, 0.018, 0.030)' : 'vec3(0.016, 0.030, 0.022)'} * mix(1.4, 0.8, obscurite) + miroir * f * 0.9;
        ${VILLAGE || TEMPLE ? `// Le chemin de soleil, ou de lune : des éclats sur les seules vagues qui le renvoient.
        vec3 vague = normalize(vec3((a.r + b.b - 1.0) * 0.55, 1.0, (a.b + b.r - 1.0) * 0.55));
        c += ${TEMPLE ? 'vec3(0.55, 0.72, 1.0)' : 'vec3(3.0, 1.20, 0.36)'} * smoothstep(0.985, 0.999, dot(reflect(regard, vague), ${vec3((TEMPLE ? LUNE : SOLEIL).toArray())}));` : ''}
        // La brume n'est qu'au loin, sur l'eau ; les silhouettes du fond sont peintes vers sa couleur.
        c = mix(c, lointain(regard, brume), smoothstep(${VILLAGE || TEMPLE ? '50.0, 260.0' : '14.0, 55.0'}, loin));
        gl_FragColor = vec4(etalonner(c), 1.0);
        #include <colorspace_fragment>
      }`,
  })

/** Le ciel bouché, et tout ce qui est peint d'une couleur sans lumière (l'autre rive, le sol au loin). */
export const creerCiel = (couches: THREE.DataArrayTexture, horizon: THREE.Color) =>
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { ...uniformes(), couches: { value: couches }, horizon: { value: horizon } },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */ `
      precision highp sampler2DArray;
      uniform sampler2DArray couches;
      uniform float temps, obscurite;
      uniform vec3 horizon;
      varying vec3 vDir;
      ${ETALONNAGE}
      ${LOINTAIN}
      ${VILLAGE || TEMPLE ? `// Une ligne de crête, de 0 à 1 : de larges épaules, et par endroits un piton qui se dresse.
      // En entiers : avec un sinus, le même point tiré depuis deux cases voisines s'arrondissait autrement, et une montagne était coupée net.
      float hache(vec2 p) { uvec2 q = uvec2(ivec2(p) + 4096) * uvec2(1597334677u, 3812015801u); return float(((q.x ^ q.y) * 1597334677u) >> 8) / 16777216.0; }
      float doux(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hache(i), hache(i + vec2(1, 0)), f.x), mix(hache(i + vec2(0, 1)), hache(i + vec2(1, 1)), f.x), f.y);
      }
      float relief(vec2 p, float k) {
        float large = doux(p), piton = doux(p * 3.7 + 19.0 * k);
        return clamp(0.10 + 0.42 * large + 0.55 * large * smoothstep(0.35, 0.95, piton) + 0.07 * doux(p * 17.0) + 0.03 * doux(p * 47.0), 0.0, 1.0);
      }` : ''}
      void main() {
        vec3 d = normalize(vDir);
        vec2 p = d.xz / (max(d.y, 0.0) + 0.22);
        float n = texture(couches, vec3(p * 0.09 + temps * 0.0006, ${MASQUES}.0)).r * 0.65 + texture(couches, vec3(p * 0.21 - temps * 0.0009, ${MASQUES}.0)).r * 0.35;
        ${VILLAGE ? `const vec3 S = ${vec3(SOLEIL.toArray())};
        vec3 bas = lointain(d, horizon);
        float pres = max(dot(d, S), 0.0), nuage = smoothstep(0.46, 0.80, n);
        vec3 haut = mix(vec3(0.07, 0.10, 0.23), vec3(0.50, 0.26, 0.32), pow(pres, 2.0));
        haut = mix(haut, mix(vec3(0.30, 0.20, 0.30), vec3(1.60, 0.52, 0.24), pow(pres, 1.5)), nuage * 0.8);
        vec3 c = mix(bas, haut, smoothstep(0.0, 0.42, d.y));
        c += vec3(1.0, 0.46, 0.14) * (0.6 * pow(pres, 10.0) + 3.0 * smoothstep(0.9986, 0.9998, pres) * (1.0 - 0.7 * nuage));
        // Les montagnes, au lavis : quatre crêtes l'une derrière l'autre, plus pâles au loin, et la brume qui monte de l'eau entre elles.
        vec2 tour = normalize(d.xz + 1e-5);
        float pente = d.y / max(length(d.xz), 1e-3);
        for (int k = 0; k < 4; k++) {
          float K = float(k), crete = relief(tour * (3.1 + 1.15 * K) + 7.3 * K, K) * (0.27 - 0.055 * K);
          float bord = fwidth(pente) + 0.0012 + 0.0008 * (3.0 - K);
          float dedans = (1.0 - smoothstep(crete - bord, crete + bord, pente)) * step(-0.02, pente);
          vec3 encre = mix(vec3(0.10, 0.09, 0.15), bas, 0.74 - 0.19 * K);
          // Le lavis : plus sombre à la crête, noyé au pied.
          float pied = smoothstep(0.0, 1.0, pente / max(crete, 0.01));
          encre *= 1.0 + 0.10 * (n - 0.5);
          c = mix(c, mix(bas * 1.02, encre, 0.12 + 0.88 * pied), dedans * (0.55 + 0.45 * pied));
        }
        c *= mix(1.1, 0.72, obscurite);` : TEMPLE ? `// La nuit : la lune, son halo dans des nuages minces, quelques étoiles. L'horizon tiédit quand le jour vient (quartier.ts).
        const vec3 S = ${vec3(LUNE.toArray())};
        float pres = max(dot(d, S), 0.0), nuage = smoothstep(0.44, 0.92, n);
        vec3 haut = mix(vec3(0.022, 0.036, 0.078), vec3(0.10, 0.13, 0.19), nuage * (0.35 + 0.65 * pow(pres, 3.0)));
        vec3 g = floor(d * 170.0), ecart = fract(d * 170.0) - 0.5;
        float tire = fract(sin(dot(g, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        haut += vec3(0.7, 0.8, 1.0) * step(0.9965, tire) * smoothstep(0.35, 0.05, length(ecart)) * (1.0 - nuage) * smoothstep(0.1, 0.4, d.y);
        vec3 c = mix(lointain(d, horizon), haut, smoothstep(-0.02, 0.45, d.y));
        // Le disque, large et bas ; ses mers ; son halo, que les nuages déchirent.
        vec2 tache = (d.xy - S.xy) / 0.062;
        float mers = texture(couches, vec3(tache * 0.16 + 0.37, ${MASQUES}.0)).r;
        // Les montagnes, au lavis : quatre plans derrière le canal, plus pâles au loin, la brume à leur pied ; presque rien du côté de la ville.
        vec2 tour = normalize(d.xz + 1e-5);
        float pente = d.y / max(length(d.xz), 1e-3), azimut = atan(tour.x, tour.y), monts = 0.0;
        float taille = mix(1.0, 0.16, smoothstep(-0.3, 0.7, dot(tour, normalize(S.xz))));
        vec3 bas = lointain(d, horizon), lavis = c;
        for (int k = 0; k < 4; k++) {
          float K = float(k), crete = 0.05 + 0.13 * doux(tour * (2.2 + 0.8 * K) + 7.3 * K + 3.1);
          // Des pitons de calcaire serrés par endroits : des flancs raides, un sommet arrondi, jamais deux pareils.
          for (int q = 0; q < 2; q++) {
            float Q = float(q), pas = 0.17 - 0.05 * Q - 0.012 * K, u = azimut / pas + 3.7 * K + 0.5 * Q, n0 = floor(u);
            float h1 = hache(vec2(n0, 11.0 + K + 7.0 * Q)), h2 = hache(vec2(n0, 23.0 + K + 7.0 * Q));
            float x = (u - n0 - 0.5 - 0.18 * (h2 - 0.5)) / (0.31 + 0.15 * h2);
            x += 0.10 * (doux(vec2(pente * 55.0, n0 + K)) - 0.5);
            float bouquet = smoothstep(0.38, 0.62, doux(tour * (1.9 + 0.5 * K) + 13.0 * K + 5.0));
            crete = max(crete, (0.10 + 0.30 * h1 * h1 + 0.05 * Q) * bouquet * pow(max(0.0, 1.0 - pow(abs(x), 2.0)), 0.7));
          }
          crete += 0.010 * doux(tour * 60.0 + K) + 0.004 * K * doux(tour * 170.0);
          crete *= (1.12 - 0.17 * K) * taille;
          float bord = fwidth(pente) + 0.0012;
          float dedans = (1.0 - smoothstep(crete - bord, crete + bord, pente)) * step(-0.02, pente);
          float haut01 = clamp(pente / max(crete, 0.01), 0.0, 1.0);
          vec3 encre = mix(vec3(0.007, 0.013, 0.026), bas, 0.66 - 0.17 * K) * (0.94 + 0.12 * doux(vec2(azimut * 60.0, pente * 34.0)));
          lavis = mix(lavis, mix(bas * 1.25, encre, smoothstep(0.0, 0.75, haut01)), dedans);
          monts = max(monts, dedans);
        }
        c += vec3(0.50, 0.62, 0.85) * (0.34 * pow(pres, 60.0) + 0.16 * pow(pres, 8.0) * (0.4 + nuage));
        c = mix(c, vec3(1.25, 1.22, 1.08) * (0.72 + 0.5 * mers), smoothstep(0.99795, 0.99815, pres) * (1.0 - 0.45 * nuage));
        c = mix(c, lavis, monts);` : `vec3 haut = mix(vec3(0.20, 0.235, 0.215), vec3(0.62, 0.64, 0.52), smoothstep(0.15, 0.95, n));
        vec3 c = mix(horizon, haut, smoothstep(0.02, 0.38, d.y)) * mix(1.1, 0.72, obscurite);`}
        gl_FragColor = vec4(etalonner(c), 1.0);
        #include <colorspace_fragment>
      }`,
  })

export const creerAplat = (couleur: THREE.Color, horizon: THREE.Color, debut: number, fin: number) =>
  new THREE.ShaderMaterial({
    uniforms: { ...uniformes(), couleur: { value: couleur }, horizon: { value: horizon }, bornes: { value: new THREE.Vector2(debut, fin) } },
    vertexShader: 'varying vec3 vPos; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vPos = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: /* glsl */ `
      uniform vec3 couleur, horizon;
      uniform vec2 bornes;
      uniform float obscurite;
      varying vec3 vPos;
      ${ETALONNAGE}
      ${LOINTAIN}
      void main() {
        vec3 propre = couleur;
        ${TEMPLE ? `// Les toits au loin : la pente qui voit le soleil est chaude, celle qui le fuit bleuit, et la brume monte de l'eau.
        vec3 pente = normalize(cross(dFdx(vPos), dFdy(vPos)));
        if (dot(pente, vPos - cameraPosition) > 0.0) pente = -pente;
        propre = mix(propre * vec3(0.55, 0.72, 0.85), vec3(0.05, 0.075, 0.11), smoothstep(-0.1, 0.8, dot(pente, ${vec3(SOLEIL.toArray())}))) * (0.8 + 0.4 * smoothstep(0.35, 0.75, pente.y));` : ''}
        vec3 n = abs(normalize(cross(dFdx(vPos), dFdy(vPos))));
        if (${TEMPLE ? 'false' : 'n.y < 0.5'}) {
          // Les façades au loin : des fenêtres noires dont quelques-unes sont murées, un bandeau à chaque étage, des coulures.
          vec2 m = vec2(n.x > n.z ? vPos.z : vPos.x, vPos.y - 0.6) / vec2(2.4, 3.3), bord = fwidth(m) + 0.01, d = abs(fract(m) - 0.5);
          float hasard = fract(sin(dot(floor(m), vec2(12.9898, 78.233))) * 43758.5453);
          float fenetre = (1.0 - smoothstep(0.19 - bord.x, 0.19 + bord.x, d.x)) * (1.0 - smoothstep(0.23 - bord.y, 0.23 + bord.y, d.y)) * step(0.22, hasard);
          propre *= (1.0 - 0.72 * fenetre) * (1.0 + 0.35 * smoothstep(0.44 - bord.y, 0.44 + bord.y, d.y)) * (1.0 + 0.16 * sin(m.x * 4.3 + 2.0 * sin(m.x * 1.7)) * sin(m.y * 1.1 + m.x));
        }
        vec3 c = mix(propre, lointain(vPos - cameraPosition, horizon), smoothstep(bornes.x, bornes.y, length(vPos.xz - ${VILLAGE ? 'vec2(40.0, 62.0)' : TEMPLE ? 'vec2(50.0, 63.0)' : 'vec2(60.0, 57.0)'})) * (1.0 - 0.25 * smoothstep(2.0, ${TEMPLE ? '90.0' : '16.0'}, vPos.y))) * mix(1.1, 0.72, obscurite);
        gl_FragColor = vec4(etalonner(c), 1.0);
        #include <colorspace_fragment>
      }`,
  })

/** Les rayons de soleil dans la poussière d'une salle : un volume oblique par ouverture, plus clair là où le regard en traverse davantage. Une
 *  instance porte le carré de l'ouverture (x et y de -1 à 1) et le sens du rayon (z, en mètres) ; sa couleur, dans l'ordre : force, longueur au
 *  plus, hauteur du sol où il s'arrête. */
export const creerRayon = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide, // la face du fond seule : le volume se voit aussi quand l'œil est dedans
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcColorFactor,
    uniforms: uniformes(),
    vertexShader: /* glsl */ `
      uniform highp sampler2DShadow ombres;
      uniform mat4 versSoleil;
      varying vec3 vLa, vOeil;
      varying float vLoin;
      flat varying vec2 vForce;
      void main() {
        mat4 place = modelMatrix * instanceMatrix;
        vec4 p = place * vec4(position.xy, 0.0, 1.0);
        // Chaque arête va jusqu'au sol, 1 cm au-dessus : le fond du volume épouse la tache de soleil.
        vLa = vec3(position.xy, position.z * min(instanceColor.g, (p.y - instanceColor.b - 0.01) / -place[2].y));
        p = place * vec4(vLa, 1.0);
        vOeil = (inverse(place) * vec4(cameraPosition, 1.0)).xyz;
        vLoin = distance(p.xyz, cameraPosition);
        // Une pièce debout dans l'ouverture éteint le rayon, d'autant plus qu'elle la remplit : six points, juste derrière elle.
        float passe = 0.0;
        for (int k = 0; k < 6; k++) passe += texture(ombres, (versSoleil * place * vec4(vec2(float(k % 3) - 1.0, float(k / 3) - 0.5) * vec2(0.6, 1.0), 0.6, 1.0)).xyz) / 6.0;
        vForce = instanceColor.rg * vec2(smoothstep(0.3, 1.0, passe), 1.0);
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      uniform float temps, oeil;
      varying vec3 vLa, vOeil;
      varying float vLoin;
      flat varying vec2 vForce;
      void main() {
        vec3 r = vLa - vOeil;
        vec2 m = min((-1.0 - vOeil.xy) / r.xy, (1.0 - vOeil.xy) / r.xy);
        float devant = r.z > 0.0 ? -vOeil.z / r.z : 0.0; // l'œil est dehors, de l'autre côté de l'ouverture
        float entre = clamp(max(max(m.x, m.y), devant), 0.0, 1.0), somme = 0.0;
        for (int i = 0; i < 6; i++) {
          float t = mix(entre, 1.0, (float(i) + 0.5) / 6.0);
          vec3 p = vOeil + r * t;
          vec2 bord = 1.0 - p.xy * p.xy;
          // Des filets dans le rayon, qui dérivent à peine : la poussière.
          float filet = 0.75 + 0.25 * sin(p.x * 9.0 + 2.0 * sin(p.y * 5.0 + temps * 0.13)) * sin(p.y * 7.0 - temps * 0.09);
          somme += bord.x * bord.y * filet * (1.0 - 0.6 * p.z / vForce.y) * smoothstep(0.0, 0.3, p.z) * smoothstep(0.0, 3.0, t * vLoin); // rien contre l'œil : un voile gris
        }
        float clair = 1.0 - exp(-${f(SHADER.rayons)} * vForce.x * oeil * somme / 6.0 * (1.0 - entre) * vLoin);
        gl_FragColor = vec4(vec3(0.80, 0.84, 0.70) * clair, 1.0);
      }`,
  })

/** La pluie : des traits semés dans une boîte qui suit l'œil, et seulement là où aucun toit n'est au-dessus (image des zones). */
export const creerPluie = (zones: THREE.Texture) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...uniformes(), zones: { value: zones } },
    vertexShader: /* glsl */ `
      attribute float bout;
      uniform float temps;
      uniform sampler2D zones;
      void main() {
        vec3 p = position;
        p.xz = mod(p.xz - cameraPosition.xz, 28.0) - 14.0 + cameraPosition.xz;
        p.y = mod(p.y - temps * 9.0, 14.0) - 5.0 + max(4.8, cameraPosition.y);
        float toit = texture2D(zones, (p.xz - ${ZONES.debut.toFixed(1)}) / ${ZONES.cote.toFixed(1)}).g * ${ZONES.haut.toFixed(1)};
        bool dehors = p.y > toit && p.y > -0.8;
        p += bout * vec3(0.03, 0.42, 0.0);
        gl_Position = dehors ? projectionMatrix * viewMatrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: 'void main() { gl_FragColor = vec4(0.77, 0.81, 0.77, 0.16); }',
  })

/** L'image des zones, vue d'en haut : verdure dans le rouge (part de l'éloignement, voir matiere.ts), hauteur du plus haut toit dans le vert. */
export function dessinerZones(zones: readonly Trio[], toits: readonly { x: [number, number]; z: [number, number]; y: number }[]) {
  const n = 256
  const pas = ZONES.cote / n
  const image = new Uint8Array(n * n * 2)
  for (let j = 0, i = 0; j < n; j++)
    for (let k = 0; k < n; k++, i += 2) {
      const [x, z] = [ZONES.debut + (k + 0.5) * pas, ZONES.debut + (j + 0.5) * pas]
      let loin = VILLAGE || TEMPLE ? 1.6 : 0.55 + ((z - 3.6) / 3.6) * 0.5 // le bord du canal est à z = 2 : la verdure le quitte entre 1,6 et 5,2 m plus loin
      for (const [zx, zz, r] of zones as readonly [number, number, number][]) loin = Math.min(loin, Math.hypot(x - zx, z - zz) / r)
      image[i] = Math.round(255 * Math.min(1, Math.max(0, 1 - loin / 1.6)))
      let haut = 0
      for (const t of toits) if (x > t.x[0] && x < t.x[1] && z > t.z[0] && z < t.z[1]) haut = Math.max(haut, t.y)
      image[i + 1] = Math.round((255 * Math.min(haut, ZONES.haut)) / ZONES.haut)
    }
  const texture = new THREE.DataTexture(image, n, n, THREE.RGFormat)
  texture.magFilter = texture.minFilter = THREE.LinearFilter
  texture.unpackAlignment = 1
  texture.needsUpdate = true
  return texture
}
