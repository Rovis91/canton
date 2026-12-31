// Ce qui bouge sur l'eau du village flottant (#121) : le bateau ravitailleur, les travées qui cassent, les remous des goules qui nagent, le crabe, son écume,
// et la marque au sol de ce qu'il prépare. Lit la partie, ne la change jamais.
import * as THREE from 'three'
import type { Decor } from '../partie/decor.ts'
import { CRABE, type EtatLagune, type EvenementLagune } from '../partie/lagune.ts'
import { ETALONNAGE, creerMatiere, reglages } from '../style/matiere.ts'
import { chargerLumiere } from '../style/images.ts'
import { creerCrabe } from './crabe.ts'
import type { Trio } from './donnees.ts'
import { ChargeurDeModeles } from './glb.ts'
import { chargerCommun, pasUv, trouver } from './quartier.ts'
import urlModeles from './modeles/village-mobiles.glb?url'
import urlCreux from './modeles/village-mobiles.webp'

const PLANCHES = 16 // par travée brisée
const REMOUS = 24

/** Un plan posé sur l'eau ou les planches, peint par ce morceau de programme : `p` va de −1 à 1, `t` est le temps, `k` une valeur à lui. */
function creerPlan(dessin: string, ordre: number) {
  const matiere = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { vert: reglages.vert, oeil: reglages.oeil, t: { value: 0 }, k: { value: 0 } },
    vertexShader: 'varying vec2 p; void main() { p = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float t, k; varying vec2 p; ${ETALONNAGE}
      float hasard(vec2 q) { return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
      float bruit(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(hasard(i), hasard(i + vec2(1, 0)), f.x), mix(hasard(i + vec2(0, 1)), hasard(i + 1.0), f.x), f.y); }
      void main() { vec4 c; ${dessin} if (c.a < 0.01) discard; gl_FragColor = vec4(etalonner(c.rgb), c.a);
        #include <colorspace_fragment>
      }`,
  })
  const plan = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), matiere)
  plan.renderOrder = ordre
  plan.visible = false
  return { plan, reglages: matiere.uniforms as { t: { value: number }; k: { value: number } } }
}
/** L'écume en V derrière ce qui avance vers le haut du dessin. */
const SILLAGE = /* glsl */ `
  float recul = (1.0 - p.y) * 0.5, v = abs(abs(p.x) - 0.12 - 0.75 * recul);
  float mousse = smoothstep(0.10 + 0.10 * recul, 0.0, v) + smoothstep(0.22, 0.0, abs(p.x)) * smoothstep(0.75, 0.0, recul);
  mousse *= smoothstep(0.28, 0.62, bruit(p * vec2(9.0, 7.0) + vec2(0.0, 3.0 * t)));
  c = vec4(vec3(0.80, 0.76, 0.66), mousse * (1.0 - recul) * k);`
/** Des ronds de bulles qui crèvent. */
const BULLES = /* glsl */ `
  float r = length(p), trous = bruit(p * 11.0 + t * vec2(1.7, -2.3)) * bruit(p * 23.0 - t * 4.0);
  c = vec4(vec3(0.88, 0.85, 0.76), (smoothstep(0.16, 0.42, trous) * smoothstep(1.0, 0.3, r) + 0.5 * smoothstep(0.07, 0.0, abs(r - fract(t * 1.3)))) * k);`
/** Là où le coup tombera : un cercle qui se remplit ; k au-delà de 1 : le balayage, devant lui seulement. */
const MARQUE = /* glsl */ `
  float devant = step(1.5, k), part = k - 2.0 * devant, r = length(p), cote = step(0.0, -p.y);
  float bord = smoothstep(0.05, 0.02, abs(r - 0.94)), plein = step(r, part) * 0.28 + 0.12, raies = 0.5 + 0.5 * step(0.5, fract((p.x + p.y) * 5.0 - t * 1.5));
  c = vec4(vec3(1.25, 0.30, 0.05), step(r, 0.97) * (bord * 0.9 + plein * raies) * mix(1.0, cote, devant));`

/** Une boule d'écume : des grumeaux qui bouillonnent, clairs au soleil, verdâtres dans l'ombre. */
const creerEcume = () => new THREE.ShaderMaterial({
  uniforms: { vert: reglages.vert, oeil: reglages.oeil, t: { value: 0 } },
  vertexShader: `uniform float t; varying vec3 n; varying float creux;
    void main() { vec3 q = position * 16.0; creux = sin(q.x + 9.0 * t) * sin(q.y * 1.3 - 7.0 * t) * sin(q.z * 1.1 + 5.0 * t);
      n = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position * (1.0 + 0.22 * creux), 1.0); }`,
  fragmentShader: `varying vec3 n; varying float creux; ${ETALONNAGE}
    void main() { float jour = 0.5 + 0.5 * dot(normalize(n), normalize(vec3(-0.5, 0.75, 0.4)));
      vec3 c = mix(vec3(0.16, 0.21, 0.16), vec3(0.82, 0.76, 0.62), jour * (0.72 + 0.5 * creux));
      gl_FragColor = vec4(etalonner(c), 1.0);
      #include <colorspace_fragment>
    }`,
})

export async function creerLagune(moteur: THREE.WebGLRenderer, scene: THREE.Object3D, { crabe: { travees }, eau }: NonNullable<Decor['lagune']>, eclabousser: (point: Trio, force: number) => void) {
  const [{ couches, moyennes, sondes }, modeles, lumiere] = await Promise.all([chargerCommun(moteur), new ChargeurDeModeles().loadAsync(urlModeles), chargerLumiere(urlCreux)])
  const matiere = creerMatiere(couches, moyennes, { lumiere, pasUv: pasUv(modeles), sondes })
  const exemplaire = (nom: string) => {
    const source = trouver(modeles, nom)
    const m = new THREE.Mesh(source.geometry, matiere)
    m.scale.copy(source.scale)
    return m
  }
  const plan = (dessin: string, ordre: number) => {
    const neuf = creerPlan(dessin, ordre)
    scene.add(neuf.plan)
    return neuf
  }
  const bateau = new THREE.Group().add(exemplaire('bateau'))
  scene.add(bateau)
  const sillage = plan(SILLAGE, 1)
  sillage.plan.scale.set(3.4, 1, 9)
  const ponts = Object.entries(travees).map(([nom, { centre, taille }]) => {
    const entiere = exemplaire(taille[0] > 10.5 ? 'travee-11' : 'travee-10')
    entiere.position.set(centre[0], 0, centre[2])
    scene.add(entiere)
    const morceaux = Array.from({ length: PLANCHES }, (_, i) => {
      const quoi = exemplaire('planche')
      quoi.visible = false
      scene.add(quoi)
      return { quoi, depart: [centre[0] + ((i % 8) / 7 - 0.5) * taille[0] * 0.9, 0, centre[2] + (i < 8 ? -1 : 1) * 1.1] as Trio, v: new THREE.Vector3(), tour: new THREE.Vector3() }
    })
    return { nom, entiere, morceaux, tombee: false }
  })
  const remous = Array.from({ length: REMOUS }, () => ({ sillage: plan(SILLAGE, 1), bulles: plan(BULLES, 1) }))
  const bouillon = plan(BULLES, 1)
  bouillon.plan.scale.set(4.6, 1, 4.6)
  const marque = plan(MARQUE, 2)
  const chutes = Array.from({ length: 4 }, () => plan(MARQUE, 2))
  const crabe = creerCrabe(exemplaire, scene)
  const matiereEcume = creerEcume()
  const ecume = Array.from({ length: 4 }, () => {
    const boule = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 8), matiereEcume)
    boule.visible = false
    scene.add(boule)
    return boule
  })
  let [temps, derniereGiclee] = [0, 0]
  const poser = ({ plan: p, reglages: r }: ReturnType<typeof plan>, x: number, y: number, z: number, cap: number, k: number) => {
    p.visible = k > 0.02
    p.position.set(x, y, z)
    p.rotation.y = cap + Math.PI
    r.t.value = temps
    r.k.value = k
  }
  return {
    evenement(e: EvenementLagune) {
      if (e.type !== 'crabe') return
      if (e.etape === 'touche' || e.etape === 'ficelle') crabe.toucher(e.ficelle)
      if (e.etape === 'coup' && e.sorte && e.sorte !== 'ecume') crabe.assener(e.sorte)
      if (e.etape === 'travee') crabe.assener('travee')
    },
    remettre: () => crabe.remettre(),
    image(etat: EtatLagune, dt: number) {
      temps += dt
      const gicle = temps - derniereGiclee > 0.09
      if (gicle) derniereGiclee = temps
      const b = etat.bateau
      bateau.position.set(b.x, eau + 0.05 * Math.sin(1.4 * temps), b.z)
      bateau.rotation.set(0.018 * Math.sin(1.1 * temps), b.cap, 0.03 * Math.sin(1.5 * temps + 1))
      const file = b.etape === 'arrive' || b.etape === 'part'
      const recule = b.etape === 'part' ? Math.PI : 0
      poser(sillage, b.x - 5 * Math.sin(b.cap + recule), eau + 0.02, b.z - 5 * Math.cos(b.cap + recule), b.cap + recule, file ? 0.8 : 0)

      for (const pont of ponts) {
        const tombee = etat.brisees.includes(pont.nom)
        if (tombee !== pont.tombee) {
          pont.tombee = tombee
          pont.entiere.visible = !tombee
          for (const m of pont.morceaux) {
            m.quoi.visible = tombee
            m.quoi.position.set(...m.depart)
            m.v.set((Math.random() - 0.5) * 6, 3 + 5 * Math.random(), (Math.random() - 0.5) * 7)
            m.tour.set((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 9)
          }
        }
        if (!tombee) continue
        for (const [i, { quoi, v, tour }] of pont.morceaux.entries()) {
          const flotte = quoi.position.y <= eau + 0.03 && v.y <= 0
          if (flotte) {
            // Retombée, elle se couche sur l'eau et dérive un peu.
            const doux = Math.exp(-3 * dt)
            v.multiplyScalar(doux).setY(0)
            quoi.position.y = eau + 0.02 + 0.03 * Math.sin(1.6 * temps + i)
            quoi.rotation.x *= doux
            quoi.rotation.z *= doux
          } else {
            v.y -= 9.8 * dt
            quoi.rotation.x += tour.x * dt
            quoi.rotation.y += tour.y * dt
            quoi.rotation.z += tour.z * dt
          }
          quoi.position.addScaledVector(v, dt)
        }
      }

      for (const [i, { sillage: s, bulles }] of remous.entries()) {
        const n = etat.nageuses[i]
        s.plan.visible = bulles.plan.visible = false
        if (!n) continue
        const annonce = n.bulles > 0
        s.plan.scale.set(0.9, 1, 2.2)
        bulles.plan.scale.setScalar(1.15)
        poser(s, n.x - 1.7 * Math.sin(n.cap), eau + 0.025, n.z - 1.7 * Math.cos(n.cap), n.cap, annonce ? 0 : 0.95)
        poser(bulles, n.x, eau + 0.03, n.z, 0, annonce ? 0.55 + 0.45 * n.bulles : 0)
        if (annonce && gicle && Math.random() < 0.35) eclabousser([n.x + Math.random() - 0.5, eau, n.z + Math.random() - 0.5], 0.25)
      }

      const c = etat.crabe
      crabe.image(c, dt)
      const remue = c && (c.etape === 'bulles' || c.etape === 'plonge' || c.etape === 'dehors' || c.etape === 'etourdi' || c.etape === 'mort')
      poser(bouillon, c?.x ?? 0, eau + 0.03, c?.z ?? 0, 0, !remue ? 0 : c.etape === 'bulles' ? 1 : 0.55)
      if (c?.etape === 'bulles' && gicle) eclabousser([c.x + 4 * (Math.random() - 0.5), eau, c.z + 4 * (Math.random() - 0.5)], 0.7)
      const coup = c?.coup
      if (coup) {
        const balaie = coup.sorte === 'balayage'
        const { rayon } = CRABE.coups[coup.sorte]
        marque.plan.scale.set(rayon, 1, rayon)
        // Le demi-cercle du balayage part du crabe.
        poser(marque, balaie ? c.x : coup.x, (coup.sorte === 'ecume' ? coup.y - 0.9 : coup.y) + 0.05, balaie ? c.z : coup.z, c.cap, Math.min(1, coup.part) + (balaie ? 2 : 0) + 0.03)
      } else marque.plan.visible = false

      matiereEcume.uniforms['t']!.value = temps
      for (const [i, boule] of ecume.entries()) {
        const j = etat.jets[i]
        boule.visible = !!j
        const chute = chutes[i]!
        chute.plan.visible = false
        if (!j) continue
        // Un crachat lancé haut, qui grossit en retombant et laisse de l'écume derrière lui : on le voit partir et l'on voit où il va.
        boule.position.set(...j.de).lerp(new THREE.Vector3(...j.vers), j.part)
        boule.position.y += 4 * j.part * (1 - j.part) * Math.min(4.5, 0.18 * Math.hypot(j.vers[0] - j.de[0], j.vers[2] - j.de[2]))
        // Le cercle reste où elle va tomber, jusqu'à ce qu'elle y soit.
        chute.plan.scale.set(CRABE.coups.ecume.rayon, 1, CRABE.coups.ecume.rayon)
        poser(chute, j.vers[0], j.vers[1] - 0.85, j.vers[2], 0, 1)
        boule.scale.setScalar(1.7 + 0.35 * Math.sin(40 * temps))
        eclabousser(boule.position.toArray(), gicle ? 0.6 : 0.2)
      }
    },
  }
}
