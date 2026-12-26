// Ce qui change dans le quartier pendant la partie : barricades posées et celle qu'on a en main, cassables, bidons, boîtes de munitions, panier du câble.
// Leur place vient du décor de la partie, leur état de l'état de la partie ; la page des objets leur donne un état figé.
import * as THREE from 'three'
import type { Decor, Volume } from '../partie/decor.ts'
import type { Etat } from '../partie/partie.ts'
import type { Fiche, Trio, Volume as VolumeSimple } from './donnees.ts'
import { creerLueur } from './enMain.ts'
import { ChargeurDeModeles } from './glb.ts'
import urlMobiles from './modeles/mobiles.glb?url'
import donneesMobiles from './modeles/mobiles.json'
import urlCreux from './modeles/mobiles.webp'
import { chargerCommun, pasUv, QUARTIER, trouver } from './quartier.ts'
import { chargerLumiere } from '../style/images.ts'
import { creerFantome, creerMatiere, creerOmbre, reglages } from '../style/matiere.ts'

export const MOBILES = donneesMobiles as unknown as { objets: Record<string, { triangles: number; volumes: VolumeSimple[] }>; fiches: Fiche[] }
/** Les trois états de chaque sorte d'emplacement : intact, abîmé, détruit. */
export const ETATS = {
  barricade: ['barricade', 'barricade-abimee', 'barricade-detruite'],
  mur: ['mur', 'mur-abime', 'mur-detruit'],
  cloison: ['cloison', 'cloison-abimee', 'debris'],
  palissade: ['palissade', 'palissade-abimee', 'debris'],
  tas: ['tas-caisses', 'tas-caisses-abime', 'debris-caisses'],
} as const
/** La largeur d'un modèle, que l'on étire à celle du passage. */
const largeur = (sorte: keyof typeof ETATS) => MOBILES.objets[ETATS[sorte][0]]!.volumes[0]!.taille[0]
const [CHUTE, POULIE, CORDE, ANSE] = [0.45, 12.9, 10.8, 1.3] // secondes ; mètres : la poulie, la corde entière (mobiles.py), l'anse du panier
const [SUSPENSION, DUREE_BALANCE] = [2.02, 4] // mètres : où pend le disque du gong (mobiles.py, GONG) ; secondes
const DUREE_VOYAGE = 9 // secondes, du pied de la grue à la brume

/** Ce que l'affichage lit de la partie. */
export type EtatDesObjets = Pick<Etat, 'pas' | 'bidons' | 'boites' | 'moment' | 'emplacements'> & Partial<Pick<Etat, 'apercu'>> & { panier: Pick<Etat['panier'], 'arrivee'> }

export async function creerMobiles(moteur: THREE.WebGLRenderer, scene: THREE.Object3D, decor: Pick<Decor, 'emplacements' | 'cassables' | 'bidons' | 'gong'>) {
  const [{ couches, moyennes, sondes }, modeles, lumiere] = await Promise.all([chargerCommun(moteur), new ChargeurDeModeles().loadAsync(urlMobiles), chargerLumiere(urlCreux)])
  const matiere = creerMatiere(couches, moyennes, { lumiere, pasUv: pasUv(modeles), sondes })
  const racine = new THREE.Group()
  scene.add(racine)
  const ombre = (x: number, y: number, z: number, taille: number) => {
    const o = creerOmbre()
    o.position.set(x, y, z)
    o.scale.setScalar(taille)
    racine.add(o)
    return o
  }
  /** Un exemplaire d'un modèle. L'échelle du maillage le remet en mètres : l'étirement est donc porté par le groupe. */
  const exemplaire = (nom: string, habit: THREE.Material = matiere) => {
    const source = trouver(modeles, nom)
    const m = new THREE.Mesh(source.geometry, habit)
    m.scale.copy(source.scale)
    m.name = nom
    return m
  }

  const tacheDeKit = creerOmbre()

  // --- Les emplacements ------------------------------------------------------------------------------------------------------------
  /** Met un groupe à la place d'un volume, étiré à sa largeur. */
  const placer = (groupe: THREE.Group, { centre, taille, lacet = 0 }: Volume, sorte: keyof typeof ETATS) => {
    groupe.position.set(centre[0], centre[1] - taille[1] / 2, centre[2])
    groupe.rotation.y = lacet + (taille[0] >= taille[2] ? 0 : Math.PI / 2)
    groupe.scale.x = Math.max(taille[0], taille[2]) / largeur(sorte)
  }
  const emplacer = (nom: string, volume: Volume, rang: number, sorte: keyof typeof ETATS = decor.cassables?.[nom] ?? 'barricade') => {
    const groupe = new THREE.Group()
    placer(groupe, volume, sorte)
    if (sorte === 'tas') groupe.rotation.y = (rang * Math.PI) / 2
    const etats = ETATS[sorte].map((modele) => exemplaire(modele))
    groupe.add(...etats)
    if (sorte === 'barricade' || sorte === 'mur') {
      const tache = tacheDeKit.clone() // sans elle, un kit posé flotte
      tache.scale.set(3.8, tache.scale.y, 1.5)
      groupe.add(tache)
    }
    racine.add(groupe)
    return { nom, sorte, groupe, etats, montre: -1, chute: null as { quoi: THREE.Mesh; t: number } | null }
  }
  const emplacements = Object.entries(decor.emplacements ?? {}).map(([nom, volume], rang) => emplacer(nom, volume, rang))
  /** Au-delà : les barricades que le joueur a posées pendant cette partie. */
  const DU_DECOR = emplacements.length
  /** Celle qu'il a en main, montée d'avance : la sortir ne fige pas l'image. */
  const fantome = creerFantome()
  const enMain = new THREE.Group()
  enMain.name = 'fantome'
  const tenus = { barricade: exemplaire('barricade', fantome), mur: exemplaire('mur', fantome) }
  enMain.add(...Object.values(tenus))
  enMain.visible = false
  racine.add(enMain)
  for (const { sorte, groupe: { position: p } } of emplacements) if (sorte === 'tas') ombre(p.x, p.y, p.z, 3.4)

  // --- Les bidons --------------------------------------------------------------------------------------------------------------------
  const bidons = Object.entries(decor.bidons ?? {}).map(([nom, { centre, taille }], rang) => {
    const groupe = new THREE.Group()
    groupe.position.set(centre[0], centre[1] - taille[1] / 2, centre[2])
    groupe.rotation.y = rang * 2.1
    const etats = { pose: exemplaire('bidon'), allume: exemplaire('bidon-allume'), explose: exemplaire('bidon-creve') }
    const meche = creerLueur()
    groupe.add(...Object.values(etats), meche)
    racine.add(groupe)
    return { nom, groupe, etats, meche, ombre: ombre(groupe.position.x, groupe.position.y, groupe.position.z, 1.1) }
  })

  // --- Le gong du quai ---------------------------------------------------------------------------------------------------------------------
  const disque = exemplaire('gong-disque')
  if (decor.gong) {
    const { centre: [x, y, z], taille } = decor.gong
    const gong = new THREE.Group().add(exemplaire('gong-portique'), disque)
    gong.position.set(x, y - taille[1] / 2, z)
    disque.position.y = SUSPENSION
    racine.add(gong)
    ombre(x, y - taille[1] / 2, z, 2.2)
  }
  let sonne = DUREE_BALANCE

  // --- Les boîtes de munitions, à la demande --------------------------------------------------------------------------------------------
  const boites: { boite: THREE.Mesh; ombre: THREE.Mesh }[] = []

  // --- Le panier : au calme il attend à hauteur de main ; quand elles arrivent, il remonte à la poulie puis file le long du câble ---------------
  const noms = Object.keys(QUARTIER.objets)
  const pose = (nom: string) => QUARTIER.poses.find((p) => noms[p[0]!] === nom)!.slice(1, 4) as Trio
  const [pied, mat] = [pose('appui-panier'), pose('cable')]
  const [panier, corde, livraison] = [exemplaire('panier'), exemplaire('corde-panier'), exemplaire('livraison')]
  const nacelle = new THREE.Group().add(panier, livraison)
  racine.add(nacelle, corde)
  const [bas, hautDuPanier] = [pied[1] + 0.8, POULIE - ANSE - 0.35]
  let voyage = 0
  function placerPanier(temps: number) {
    const k = Math.min(1, voyage / 0.55)
    const loin = Math.max(0, voyage - 0.55) / 0.45
    const monte = k * k * (3 - 2 * k)
    const balance = 0.02 + 0.03 * Math.min(1, 8 * voyage * (1 - voyage))
    // Le même arc que le câble (objets.py, cable) : il part de l'ancrage du mât vers le large.
    const l = loin * loin * 0.62
    nacelle.position.set(
      pied[0] + (mat[0] + 0.42 - pied[0]) * Math.min(1, loin * 5) + balance * Math.sin(temps * 1.3),
      bas + (hautDuPanier - bas) * monte + (loin ? 1.6 * l - 12 * l * (1 - l) - 0.3 * Math.min(1, loin * 5) : 0),
      pied[2] + (loin ? (mat[2] - 0.72 - pied[2]) * Math.min(1, loin * 5) - 74 * l : 0) + balance * Math.cos(temps * 1.1),
    )
    nacelle.rotation.set(0.6 * balance * Math.cos(temps * 1.1), 0.12 * Math.sin(temps * 0.4), -0.6 * balance * Math.sin(temps * 1.3))
    nacelle.visible = loin < 1
    corde.visible = loin === 0
    corde.position.set(pied[0] + (nacelle.position.x - pied[0]) * 0.5, nacelle.position.y + ANSE, pied[2] + (nacelle.position.z - pied[2]) * 0.5)
    corde.scale.y = panier.scale.y * Math.max(0.001, (POULIE - corde.position.y) / CORDE)
  }

  let temps = 0
  let souffle = 9
  let force = 0
  return {
    /** L'état d'avant s'oublie : la prochaine image pose tout à sa place, sans chute ni voyage. */
    remettre() {
      voyage = 0
      souffle = 9
      sonne = DUREE_BALANCE
      for (const { groupe } of emplacements.splice(DU_DECOR)) groupe.removeFromParent()
      for (const e of emplacements) [e.montre, e.chute] = [-1, null]
    },
    /** On vient de frapper le gong : son disque recule et se balance. */
    sonner() {
      sonne = 0
    },
    /** Une explosion éclaire ce qui est autour, d'autant plus qu'elle est proche de l'œil. */
    exploser(point: Trio, oeil: THREE.Vector3) {
      souffle = 0
      force = 2.4 / (1 + oeil.distanceTo(new THREE.Vector3(...point)) / 6)
    },
    image(etat: EtatDesObjets, dt: number) {
      temps += dt
      souffle += dt
      sonne = Math.min(DUREE_BALANCE, sonne + dt)
      disque.rotation.x = 0.24 * (1 - sonne / DUREE_BALANCE) ** 2 * Math.sin(sonne * 7) + 0.006 * Math.sin(sonne * 260) * Math.max(0, 1 - sonne)
      for (const { nom, posee, volume, sorte } of etat.emplacements) if (posee && sorte !== 'tourelle' && !emplacements.some((e) => e.nom === nom)) emplacements.push(emplacer(nom, volume, 0, sorte))
      // Démontée, une pièce posée quitte l'état : elle s'en va sans chute ni restes. Détruite, elle y reste, vide.
      for (let i = emplacements.length - 1; i >= DU_DECOR; i--) if (!etat.emplacements.some((x) => x.nom === emplacements[i]!.nom)) emplacements.splice(i, 1)[0]!.groupe.removeFromParent()
      enMain.visible = !!etat.apercu && etat.apercu.sorte !== 'tourelle'
      if (etat.apercu && etat.apercu.sorte !== 'tourelle') {
        const { sorte, volume } = etat.apercu
        placer(enMain, volume, sorte)
        for (const [nom, m] of Object.entries(tenus)) m.visible = nom === sorte
        fantome.uniforms['teinte']!.value.setRGB(1, etat.apercu.refus ? 0.12 : 1, etat.apercu.refus ? 0.08 : 1)
      }
      for (const e of emplacements) {
        const lu = etat.emplacements.find((x) => x.nom === e.nom)
        const rang = !lu || lu.etat === 'vide' ? 2 : lu.etat === 'abimee' ? 1 : 0
        if (rang !== e.montre) {
          // Abattu sous les yeux du joueur : le dernier état bascule au sol pendant que ses débris apparaissent.
          const quoi = rang === 2 && e.montre >= 0 && e.sorte !== 'tas' ? e.etats[e.montre]! : null
          e.chute = quoi ? { quoi, t: 0 } : null
          e.montre = rang
          for (const [k, m] of e.etats.entries()) [m.visible, m.rotation.x, m.position.y] = [k === rang || m === quoi, 0, 0]
        }
        if (e.chute) {
          e.chute.t += dt / CHUTE
          const { quoi } = e.chute
          quoi.rotation.x = (Math.PI / 2) * Math.min(1, e.chute.t) ** 2
          quoi.position.y = (MOBILES.objets[quoi.name]!.volumes[0]!.taille[2] / 2) * Math.sin(quoi.rotation.x) // il bascule sur son arête, sans s'enfoncer
          if (e.chute.t >= 1) [quoi.visible, quoi.rotation.x, quoi.position.y, e.chute] = [false, 0, 0, null]
        }
        // Frappé, il tremble.
        const debout = e.etats[rang]
        if (debout && rang < 2) debout.position.z = lu?.touche ? 0.035 * Math.sin(temps * 90) : 0
      }
      for (const b of bidons) {
        const lu = etat.bidons.find((x) => x.nom === b.nom)?.etat ?? 'explose'
        for (const [nom, m] of Object.entries(b.etats)) m.visible = nom === lu
        b.meche.visible = lu === 'allume'
        b.ombre.scale.setScalar(lu === 'explose' ? 4 : 1.1) // la suie du sol
        if (lu !== 'allume') continue
        // Le signal : le fût vibre, sa bonde crache une flamme qui bat, de plus en plus vite aux yeux du joueur.
        b.etats.allume.rotation.z = 0.03 * Math.sin(temps * 70)
        b.meche.position.set(0.15, 1.02, -0.02)
        b.meche.scale.setScalar(0.45 + 0.45 * Math.abs(Math.sin(temps * 15)))
        b.meche.material.rotation = Math.floor(temps * 20) * 1.7
      }
      for (let i = 0; i < Math.max(boites.length, etat.boites.length); i++) {
        const lu = etat.boites[i]
        if (lu && !boites[i]) {
          const boite = exemplaire('munitions')
          racine.add(boite)
          boites[i] = { boite, ombre: ombre(0, 0, 0, 0.75) }
        }
        const { boite, ombre: tache } = boites[i]!
        boite.visible = tache.visible = lu !== undefined
        if (!lu) continue
        boite.position.set(lu.x, lu.pieds, lu.z)
        tache.position.copy(boite.position)
        boite.rotation.y = lu.x * 7.3 + lu.z * 3.1
      }
      // Il part à l'arrivée d'une vague, il est revenu quand elle est finie.
      voyage = Math.min(1, Math.max(0, voyage + (etat.moment === 'vague' ? dt : -dt) / DUREE_VOYAGE))
      placerPanier(temps)
      livraison.visible = etat.panier.arrivee.length > 0
      if (souffle < 0.35) reglages.lampe.value = Math.max(reglages.lampe.value, force * (1 - souffle / 0.35))
    },
  }
}
