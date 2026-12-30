// Les armes : leurs pièces, posées à l'instant voulu d'un geste (armes.ts). La page des objets les présente, le jeu les tient en main.
import * as THREE from 'three'
import { armeEnMain, type NomArme } from '../partie/arme.ts'
import type { ImageDuJeu } from '../jeu/modules.ts'
import { COUP } from '../partie/corpsACorps.ts'
import { avancer, doux, dureeDuGeste, DUREES, LACHER, mainGauche, poserMain, type Geste, type GesteDeMain } from './armes.ts'
import type { Armes, Trio } from './donnees.ts'
import { ChargeurDeModeles } from './glb.ts'
import urlArmes from './modeles/armes.glb?url'
import donneesArmes from './modeles/armes.json'
import urlOmbreArmes from './modeles/armes.webp'
import urlMains from './modeles/mains.glb?url'
import urlOmbreMains from './modeles/mains.webp'
import { chargerCommun, pasUv, trouver } from './quartier.ts'
import { APRES_LES_TACHES } from './sang.ts'
import { chargerLumiere } from '../style/images.ts'
import { creerMatiere, reglages } from '../style/matiere.ts'

export const ARMES = donneesArmes as unknown as Armes
const v = (p: readonly number[]) => new THREE.Vector3(...(p as Trio))

/** Une lueur additive toujours tournée vers l'œil : l'éclair d'un tir, la mèche d'un bidon. */
export function creerLueur() {
  const lueur = new THREE.Sprite(new THREE.SpriteMaterial({ blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, map: etoile() }))
  lueur.visible = false
  return lueur
}
let image: THREE.CanvasTexture | undefined
function etoile() {
  if (image) return image
  const toile = document.createElement('canvas')
  toile.width = toile.height = 128
  const c = toile.getContext('2d')!
  c.translate(64, 64)
  const halo = c.createRadialGradient(0, 0, 0, 0, 0, 62)
  halo.addColorStop(0, 'rgba(255,246,220,1)')
  halo.addColorStop(0.16, 'rgba(255,224,160,0.85)')
  halo.addColorStop(0.45, 'rgba(214,140,60,0.22)')
  halo.addColorStop(1, 'rgba(120,60,20,0)')
  c.fillStyle = halo
  c.fillRect(-64, -64, 128, 128)
  // Cinq langues de feu inégales : le tour sur lui-même de chaque tir les rend toutes différentes.
  for (const [angle, long] of [[0.2, 60], [1.4, 44], [2.7, 56], [3.9, 40], [5.1, 52]] as const) {
    c.save()
    c.rotate(angle)
    c.beginPath()
    c.moveTo(0, -7)
    c.lineTo(long, 0)
    c.lineTo(0, 7)
    c.fillStyle = 'rgba(255,214,140,0.8)'
    c.fill()
    c.restore()
  }
  return (image = new THREE.CanvasTexture(toile))
}

let goutte: THREE.CanvasTexture | null = null
function imageDeFlamme() {
  if (goutte) return goutte
  const toile = document.createElement('canvas')
  ;[toile.width, toile.height] = [64, 128]
  const c = toile.getContext('2d')!
  // Des halos de plus en plus petits en montant : une goutte, claire au pied.
  for (let i = 0; i < 12; i++) {
    const [y, r] = [100 - 7.5 * i, 26 * (1 - i / 12) ** 0.8]
    const halo = c.createRadialGradient(32, y, 0, 32, y, r)
    halo.addColorStop(0, `rgba(255,${225 - 9 * i},${150 - 11 * i},0.42)`)
    halo.addColorStop(1, 'rgba(220,90,20,0)')
    c.fillStyle = halo
    c.fillRect(0, 0, 64, 128)
  }
  return (goutte = new THREE.CanvasTexture(toile))
}

/** Une petite flamme, debout quel que soit l'objet qui la porte ; son pied est à sa place. */
function creerFlamme() {
  const flamme = new THREE.Sprite(new THREE.SpriteMaterial({ blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, map: imageDeFlamme() }))
  flamme.center.set(0.5, 0.2)
  flamme.scale.set(0.06, 0.13, 1)
  return flamme
}

export async function creerArmes(moteur: THREE.WebGLRenderer) {
  const [{ couches, moyennes, sondes }, modeles, lumiere] = await Promise.all([chargerCommun(moteur), new ChargeurDeModeles().loadAsync(urlArmes), chargerLumiere(urlOmbreArmes)])
  const matiere = creerMatiere(couches, moyennes, { lumiere, pasUv: pasUv(modeles), sondes })
  const armes = Object.fromEntries(Object.entries(ARMES.armes).map(([nom, arme]) => {
    const groupe = new THREE.Group()
    groupe.visible = false
    const pieces = Object.entries(arme.pieces).map(([cle, piece]) => {
      const objet = trouver(modeles, cle)
      objet.material = matiere
      objet.position.set(...piece.place)
      return { cle, objet, piece }
    })
    groupe.add(...pieces.map((p) => p.objet))
    return [nom, { arme, groupe, pieces }] as const
  }))
  /** Pose les pièces d'une arme à l'instant t (secondes) d'un geste, ou au repos (null). Rend son recul, de 0 à 1. */
  function poser(nom: string, geste: Geste | null, t = 0) {
    const { arme, pieces } = armes[nom]!
    const { course, recul, cartouche } = geste ? avancer(nom, arme, geste, t) : { course: {} as Record<string, number>, recul: 0, cartouche: null }
    for (const { cle, objet, piece } of pieces) {
      const k = course[cle] ?? 0
      objet.position.set(...piece.place).addScaledVector(v(piece.glisse ?? [0, 0, 0]), k)
      if (piece.pivote) objet.rotation[piece.pivote[0]] = THREE.MathUtils.degToRad(piece.pivote[1] * k)
      if (cle.endsWith('-cartouches') && cartouche !== null) objet.position.addScaledVector(v(arme.sortie!), cartouche)
    }
    return recul
  }
  return { armes, poser }
}

/** Dans le repère de l'œil (x à droite, y en haut, -z devant) : la place de l'arme à la hanche ; en visant, la distance de sa mire à
 *  l'œil et de combien l'œil passe au-dessus ; la largeur de son éclair, et la force de sa lueur sur ce qui est autour. */
const TENUE: Record<Exclude<NomArme, 'paire'>, { hanche: Trio; mire: number; dessus: number; eclair: number; lueur: number }> = {
  pistolet: { hanche: [0.15, -0.15, -0.40], mire: 0.36, dessus: 0, eclair: 0.24, lueur: 1.1 },
  chasse: { hanche: [0.15, -0.19, -0.30], mire: 0.24, dessus: 0.012, eclair: 0.5, lueur: 2 },
  assaut: { hanche: [0.14, -0.21, -0.26], mire: 0.24, dessus: 0.002, eclair: 0.3, lueur: 1.2 },
  sulfateuse: { hanche: [0.17, -0.25, -0.22], mire: 0.26, dessus: 0.004, eclair: 0.45, lueur: 1.6 },
}
/** Le chemin de la main gauche, de sa place sous l'arme jusqu'au chargeur ou aux cartouches. */
const GAUCHE: Record<Exclude<NomArme, 'paire'>, Trio> = { pistolet: [0, -0.03, 0.02], chasse: [-0.03, 0, 0.14], assaut: [0, -0.11, 0.185], sulfateuse: [-0.05, 0.075, 0.12] }
/** Une grenade ou un cocktail en vol, tels que la partie les donne (docs du module src/grenade). */
export interface GrenadeEnVol { id: number; position: Trio; rotation: [number, number, number, number] }

const DUREE_ECLAIR = 0.05
const MECHE: Trio = [0.029, 0.138, 0.002] // le bout roussi de la mèche du cocktail (mains.py)
const LEVER = 0.28 // secondes pour sortir une arme

/** L'arme en main, suspendue à la caméra du jeu. Elle suit l'état de la partie et n'en décide rien. */
export async function creerArmeEnMain(moteur: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera) {
  const [{ armes, poser }, { couches, moyennes, sondes }, modeles, lumiere] = await Promise.all([creerArmes(moteur), chargerCommun(moteur), new ChargeurDeModeles().loadAsync(urlMains), chargerLumiere(urlOmbreMains)])
  const peau = creerMatiere(couches, moyennes, { lumiere, pasUv: pasUv(modeles), sondes })
  const gauches = Object.fromEntries(Object.entries(armes).map(([n, { groupe }]) => {
    const [droite, gauche] = ['droite', 'gauche'].map((cote) => trouver(modeles, `${n}-${cote}`)) as [THREE.Mesh, THREE.Mesh]
    droite.material = gauche.material = peau
    groupe.add(droite, gauche)
    return [n, gauche] as const
  }))
  // Ce qu'une main tient seule, le temps d'un geste ; et les grenades parties, à la place que leur donne la partie.
  const outils = Object.fromEntries((['mailloche', 'grenade', 'cocktail'] as const).map((n) => {
    const groupe = new THREE.Group()
    const [outil, gant] = [trouver(modeles, n), trouver(modeles, `${n}-droite`)]
    outil.material = gant.material = peau
    groupe.add(outil, gant)
    groupe.visible = false
    camera.add(groupe)
    return [n, { groupe, outil }] as const
  })) as Record<'mailloche' | 'grenade' | 'cocktail', { groupe: THREE.Group; outil: THREE.Mesh }>
  let battement = 0
  const envol = new THREE.Group()
  const etales: THREE.Group[] = []
  const volees = { grenade: [] as THREE.Object3D[], cocktail: [] as THREE.Object3D[] }
  /** La mèche allumée d'un cocktail : elle bat, en main comme en vol. */
  const meches: THREE.Sprite[] = []
  const allumer = (bouteille: THREE.Object3D) => {
    const meche = creerFlamme()
    meche.position.set(...MECHE)
    meches.push(meche)
    bouteille.add(meche)
  }
  allumer(outils.cocktail.groupe)
  let lancee: 'grenade' | 'cocktail' = 'grenade'
  let geste: { nom: GesteDeMain; t: number } | null = null
  const main = new THREE.Group()
  const eclair = creerLueur()
  main.add(...Object.values(armes).map((a) => a.groupe), eclair)
  // Le second pistolet, à gauche : le même, retourné, sans la main qui soutient l'autre.
  const second = armes.pistolet!.groupe.clone()
  second.scale.x = -1
  second.children.at(-1)!.visible = false
  main.add(second)
  let deux = false
  /** Le dernier coup est parti de la main gauche. */
  let aGauche = false
  camera.add(main)
  // L'arme se dessine dans le tout premier dixième de la profondeur : elle ne s'enfonce jamais dans un mur, et garde sa taille.
  const gl = moteur.getContext()
  for (const g of [main, ...Object.values(outils).map((o) => o.groupe)]) g.traverse((o) => {
    o.onBeforeRender = () => gl.depthRange(0, 0.1)
    o.onAfterRender = () => gl.depthRange(0, 1)
  })
  let [nom, sortie, tir, vise, marche, phase, rechargeEntiere, lacet, tangage]: [Exclude<NomArme, 'paire'> | null, number, number, number, number, number, number, number, number] = [null, 0, 9, 0, 0, 0, 0, 0, 0]
  const [hanche, mire, place] = // trois vecteurs de travail
    [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  /** Rend vrai tant que la main droite est prise. */
  function bouger(dt: number, finie: boolean): boolean {
    if (geste) geste.t += dt
    if (geste && (finie || geste.t >= dureeDuGeste(geste.nom))) geste = null
    const tenu = geste && (geste.nom === 'grenade' ? lancee : 'mailloche')
    for (const [n, { groupe }] of Object.entries(outils)) groupe.visible = n === tenu
    if (!geste || !tenu) return false
    const { groupe, outil } = outils[tenu]
    const { place: ou, tourne: angles } = poserMain(geste.nom, geste.t)
    groupe.position.set(...ou)
    groupe.rotation.set(...angles)
    outil.visible = geste.nom !== 'grenade' || geste.t < LACHER
    meches[0]!.visible = outil.visible
    return geste.nom === 'grenade' || geste.t < COUP.arme // dès que le tir est permis, l'arme remonte pendant que la mailloche sort
  }
  return {
    /** Les grenades et les cocktails en vol : à mettre dans la scène, pas devant l'œil. */
    envol,
    /** Un coup de mailloche : sur le gong elle rebondit, ailleurs elle traverse. */
    frapper(touche: string | null) {
      geste = { nom: touche === 'gong' ? 'gong' : 'coup', t: 0 }
    },
    /** Le cordon d'une grenade est tiré, ou la mèche d'un cocktail allumée : elle quitte la main une demi-seconde après. */
    degoupiller(quoi: typeof lancee = 'grenade') {
      ;[geste, lancee] = [{ nom: 'grenade', t: 0 }, quoi]
    },
    /** Les pistolets à prendre, couchés là où ils sont. */
    etaler(pistolets: readonly { x: number; z: number; pieds: number; haut: number }[]) {
      while (etales.length < pistolets.length) {
        const couche = new THREE.Group()
        for (const { objet, piece } of armes.pistolet!.pieces) {
          const m = Object.assign(new THREE.Mesh(objet.geometry, objet.material), { renderOrder: APRES_LES_TACHES })
          m.scale.copy(objet.scale)
          m.position.set(...piece.place)
          couche.add(m)
        }
        couche.rotation.set(0, 0.7, Math.PI / 2)
        envol.add(couche)
        etales.push(couche)
      }
      for (const [i, m] of etales.entries()) {
        const p = pistolets[i]
        m.visible = p !== undefined
        if (p) m.position.set(p.x, p.pieds + p.haut + 0.035, p.z)
      }
    },
    voler(lances: readonly GrenadeEnVol[], quoi: typeof lancee = 'grenade') {
      const vols = volees[quoi]
      while (vols.length < lances.length) {
        const { geometry, scale } = outils[quoi].outil
        const corps = new THREE.Mesh(geometry, peau)
        corps.renderOrder = APRES_LES_TACHES
        corps.scale.copy(scale)
        const m = new THREE.Group().add(corps) // l'échelle du maillage le remet en mètres : la mèche se place dans le groupe
        if (quoi === 'cocktail') allumer(m)
        envol.add(m)
        vols.push(m)
      }
      for (const [i, m] of vols.entries()) {
        const g = lances[i]
        m.visible = g !== undefined
        if (g) [m.position.set(...g.position), m.quaternion.set(...g.rotation)]
      }
    },
    /** Un coup part. */
    tirer() {
      tir = 0
      aGauche = deux && !aGauche
      // La partie permet de tirer avant la fin du geste : l'arme qui tire est déjà sortie.
      if (geste?.nom !== 'grenade') [geste, sortie] = [null, 1]
      eclair.material.rotation = Math.random() * 7
    },
    ranger() {
      ;[nom, tir, rechargeEntiere, geste] = [null, 9, 0, null]
    },
    image({ avant, etat, part, vue, ecoule: dt, mains }: ImageDuJeu) {
      const { recharge, vise: visee } = etat.arme
      const tenueEnMain = armeEnMain(etat.arme)
      if (!tenueEnMain) {
        // Il n'a que la mailloche : elle seule se montre, le temps d'un coup.
        bouger(dt, etat.finie)
        for (const { groupe } of Object.values(armes)) groupe.visible = false
        second.visible = eclair.visible = false
        nom = null
        return
      }
      const actuelle = tenueEnMain === 'paire' ? 'pistolet' : tenueEnMain
      if (actuelle !== nom || deux !== (tenueEnMain === 'paire')) {
        deux = tenueEnMain === 'paire'
        aGauche = false
        gauches.pistolet!.visible = !deux
        for (const [n, { groupe }] of Object.entries(armes)) groupe.visible = n === actuelle
        ;[nom, sortie, tir, rechargeEntiere] = [actuelle, 0, 9, 0]
        poser(nom, null)
      }
      const { arme, groupe, pieces } = armes[nom]!
      const tenue = TENUE[nom]
      // Le jeu ne compte plus le temps après la mort : l'éclair s'éteint et l'arme disparaît tout de suite.
      tir = etat.finie ? 9 : tir + dt
      const prise = bouger(dt, etat.finie)
      battement += dt
      for (const m of meches) {
        m.material.rotation = 0.14 * Math.sin(battement * 11)
        m.scale.set(0.06, 0.13 + 0.03 * Math.sin(battement * 17) + 0.015 * Math.sin(battement * 41), 1)
      }
      if (prise || !mains) sortie = geste && geste.nom !== 'grenade' ? 0.6 : 0 // après un coup, elle revient vite ; elle sera sortie quand l'ouverture ou le geste finira
      sortie = etat.finie ? 0 : Math.min(1, sortie + dt / LEVER)
      // Le geste suit la durée de la partie : la recharge finit quand la partie la finit, quelle qu'elle soit (« Mains sûres » la raccourcit).
      if (recharge <= 0) rechargeEntiere = 0
      else rechargeEntiere = Math.max(rechargeEntiere, recharge)
      const faite = rechargeEntiere ? Math.min(1, Math.max(0, 1 - (recharge + 1 - part) / rechargeEntiere)) : 0
      const enTir = tir < DUREES[nom]!.tir
      const recul = rechargeEntiere ? poser(nom, 'recharge', faite * DUREES[nom]!.recharge) : enTir ? poser(nom, 'tir', tir) : poser(nom, null)
      // La main gauche quitte l'arme pour le chargeur et l'accompagne.
      const suivie = pieces.find((p) => p.cle.endsWith(nom === 'chasse' ? '-cartouches' : '-chargeur'))!
      place.copy(suivie.objet.position).sub(hanche.set(...suivie.piece.place)).add(mire.set(...GAUCHE[nom]))
      gauches[nom]!.position.copy(place).multiplyScalar(rechargeEntiere ? mainGauche(nom, faite * DUREES[nom]!.recharge) : 0)
      const penche = rechargeEntiere ? doux(Math.min(1, faite / 0.14, (1 - faite) / 0.12)) : 0

      const lissage = (vitesse: number) => 1 - Math.exp(-vitesse * dt)
      vise += ((visee && !rechargeEntiere ? 1 : 0) - vise) * lissage(18)
      // Le pas du joueur la balance ; un regard vif la laisse un instant derrière.
      const pas = Math.hypot(etat.joueur.x - avant.joueur.x, etat.joueur.z - avant.joueur.z) * 60
      marche += ((etat.joueur.auSol ? Math.min(1, pas / 6) : 0) - marche) * lissage(8)
      phase += dt * (1.6 + 8 * marche)
      const tourne = Math.atan2(Math.sin(vue.lacet - lacet), Math.cos(vue.lacet - lacet))
      if (dt > 0) {
        lacet += tourne * lissage(14)
        tangage += (vue.tangage - tangage) * lissage(14)
      }
      const libre = 1 - 0.85 * vise
      hanche.set(...tenue.hanche)
      mire.set(-arme.oeil[0], -arme.oeil[1] - tenue.dessus, -arme.oeil[2] - tenue.mire)
      place.lerpVectors(hanche, mire, doux(vise))
      place.x += libre * (0.010 * marche * Math.sin(phase) + 0.02 * THREE.MathUtils.clamp(tourne, -1, 1) - 0.05 * penche)
      place.y += libre * (0.007 * marche * Math.abs(Math.cos(phase)) + 0.0015 * Math.sin(phase * 0.9)) + 0.05 * penche - 0.32 * (1 - doux(sortie))
      const elan = (0.035 + 0.02 * (1 - vise)) * recul
      if (!deux) place.z += elan
      // Un seul des deux recule, celui qui tire. shortcut: les deux culasses bougent ensemble ; à séparer si cela se voit.
      groupe.position.z = deux && !aGauche ? elan : 0
      second.visible = deux && mains && !prise && sortie > 0
      second.position.set(-2 * tenue.hanche[0], 0, deux && aGauche ? elan : 0)
      if (deux) for (const [i, { objet }] of pieces.entries()) (second.children[i]!.position.copy(objet.position), second.children[i]!.quaternion.copy(objet.quaternion))
      main.position.copy(place)
      main.rotation.set(
        (0.05 + 0.03 * (1 - vise)) * recul - 0.9 * (1 - doux(sortie)) + (nom === 'chasse' ? 0.30 : 0.22) * penche + libre * 0.05 * THREE.MathUtils.clamp(vue.tangage - tangage, -1, 1),
        libre * 0.035 + 0.22 * penche + 0.06 * libre * THREE.MathUtils.clamp(tourne, -1, 1),
        -(nom === 'chasse' ? 0.12 : 0.38) * penche,
      )
      eclair.visible = tir < DUREE_ECLAIR
      eclair.position.set(...arme.bouche).z -= tenue.eclair * 0.18
      if (aGauche) eclair.position.x = second.position.x - eclair.position.x
      eclair.scale.setScalar(tenue.eclair * (0.7 + 0.6 * (tir / DUREE_ECLAIR)))
      reglages.lampe.value = tenue.lueur * Math.max(0, 1 - tir / 0.07)
      groupe.visible = mains && !prise && sortie > 0
    },
  }
}
