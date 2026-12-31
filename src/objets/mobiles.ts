// Ce qui change dans le quartier pendant la partie : barricades posées et celle qu'on a en main, cassables, bidons, boîtes de munitions, panier du câble.
// Leur place vient du décor de la partie, leur état de l'état de la partie ; la page des objets leur donne un état figé.
import * as THREE from 'three'
import type { Contenu } from '../partie/caisses.ts'
import type { Decor, Volume } from '../partie/decor.ts'
import type { Etat } from '../partie/partie.ts'
import type { Fiche, Trio, Volume as VolumeSimple } from './donnees.ts'
import { creerLueur } from './enMain.ts'
import { creerBlindee } from './blindee.ts'
import { creerDebris } from './debris.ts'
import type { MondeDuJeu } from '../goules/commun.ts'
import { creerFermetures } from './fermetures.ts'
import { ChargeurDeModeles } from './glb.ts'
import urlMobiles from './modeles/mobiles.glb?url'
import donneesMobiles from './modeles/mobiles.json'
import urlCreux from './modeles/mobiles.webp'
import { battre, monterVigie } from './vigie.ts'
import { chargerCommun, pasUv, QUARTIER, trouver, type creerQuartier } from './quartier.ts'
import { APRES_LES_TACHES } from './sang.ts'
import { chargerLumiere } from '../style/images.ts'
import { creerOmbresAuSoleil } from './soleil.ts'
import { creerFantome, creerLisere, creerMatiere, creerOmbre, reglages } from '../style/matiere.ts'

export const MOBILES = donneesMobiles as unknown as { objets: Record<string, { triangles: number; volumes: VolumeSimple[] }>; fiches: Fiche[]; vigie: { pieces: Record<string, Trio>; bouche: Trio; penche: Trio } }
/** Les trois états de chaque sorte d'emplacement : intact, abîmé, détruit. */
export const ETATS = {
  barricade: ['barricade', 'barricade-abimee', 'barricade-detruite'],
  mur: ['mur', 'mur-abime', 'mur-detruit'],
  tourelle: ['tourelle-pied', 'tourelle-pied-abime', 'tourelle-detruite'],
  cloison: ['cloison', 'cloison-abimee', 'debris'],
  palissade: ['palissade', 'palissade-abimee', 'debris'],
  tas: ['tas-caisses', 'tas-caisses-abime', 'debris-caisses'],
  mobilier: [], // dessiné avec le quartier (mobilier.ts)
  mine: ['mine'],
  barbele: ['barbeles', 'barbeles-abimes', 'barbeles-detruits'],
} as const
/** Ceux dont les pièces tombent une à une. */
const FRAGILES = ['barricade-abimee', 'mur-abime', 'tourelle-pied-abime', 'tourelle-fourche-abimee', 'cloison-abimee', 'palissade-abimee', 'tas-caisses-abime', 'porte-fendue', 'briques-fendue', 'briques-tombee', 'bambous-fendue', 'rue-fendue', 'ligne-fendue', 'bouchon-fendue']
/** La largeur d'un modèle, que l'on étire à celle du passage. */
const largeur = (sorte: keyof typeof ETATS) => MOBILES.objets[ETATS[sorte][0]!]!.volumes[0]!.taille[0]
const [CHUTE, POULIE, CORDE, ANSE] = [0.45, 12.9, 10.8, 1.3] // secondes ; mètres : la poulie, la corde entière (mobiles.py), l'anse du panier
const SUSPENSION_CLOCHE = 1.98 // mètres : où pend la cloche (objets_zones.py, CLOCHE)
const [SUSPENSION, DUREE_BALANCE] = [2.92, 4] // mètres : où pend le disque du gong (mobiles.py, GONG) ; secondes
const [DEPART_DE_L_HEURE, TOUR_DE_L_HEURE] = [7.25 * 3600, 2 * 3600] // l'horloge part de sept heures et quart ; au bout de deux heures elle y revient, bien avant 9 h 47 (HISTOIRE.md, partie G)
const RECUL = 0.3 // les aiguilles sont dessinées 30 cm derrière leur origine, pour prendre la lumière de la salle et pas celle de la rue (objets_atome.py)
const DUREE_VOYAGE = 9 // secondes, du pied de la grue à la brume

/** Une caisse scellée d'un ancien poste (#90), toujours 1,1 × 0,6 × 0,6 m : seul `lacet` la tourne, à 0 elle s'ouvre vers +z. force : où en est celui qui l'ouvre, de 0 à 1. contenu : ce qu'elle contient lui donne sa forme, la même pour grenades et mine. reste : à 0, on l'a vidée. */
export interface CaisseScellee { nom: string; volume: Volume; ouverte: boolean; force?: number; contenu?: Contenu; reste?: number }
const CHARNIERE: Trio = [0, 0.485, -0.275] // celle du couvercle (mobiles.py, CHARNIERE_CAISSE)
const [RABAT, DUREE_RABAT] = [-1.6, 0.45] // radians, secondes : le couvercle rejeté en arrière, 0,1 m derrière la caisse

/** Ce que l'affichage lit de la partie. */
export type EtatDesObjets = Pick<Etat, 'pas' | 'bidons' | 'boites' | 'moment' | 'emplacements'> & Partial<Pick<Etat, 'joueur' | 'apercu' | 'mines' | 'barbeles' | 'materiaux' | 'scelles' | 'ouvertures' | 'passageVu' | 'pistolets' | 'blindee' | 'sortie'>> & { caisses?: CaisseScellee[] } & { panier: Pick<Etat['panier'], 'arrivee' | 'enRoute'> }

export async function creerMobiles(moteur: THREE.WebGLRenderer, scene: THREE.Object3D, decor: Pick<Decor, 'emplacements' | 'cassables' | 'bidons' | 'gong' | 'cloche' | 'atelier' | 'scelles' | 'fermetures' | 'passages' | 'zones' | 'endroits' | 'blindee' | 'sanctuaire'>, monde?: MondeDuJeu) {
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
    const vigies = sorte === 'tourelle' ? [monterVigie(exemplaire), monterVigie(exemplaire, true)] : []
    const etats: THREE.Object3D[] = ETATS[sorte].map((modele, k) => vigies[k]?.groupe ?? exemplaire(modele))
    groupe.add(...etats)
    if (sorte === 'barricade' || sorte === 'mur' || sorte === 'tourelle') {
      const tache = tacheDeKit.clone() // sans elle, un kit posé flotte
      if (sorte === 'tourelle') tache.scale.set(1.7, tache.scale.y, 1.7)
      else tache.scale.set(3.8, tache.scale.y, 1.5)
      groupe.add(tache)
    }
    racine.add(groupe)
    return { nom, sorte, groupe, etats, vigies, montre: -1, chute: null as { quoi: THREE.Object3D; t: number } | null }
  }
  const emplacements = Object.entries(decor.emplacements ?? {}).filter(([nom]) => !decor.sanctuaire?.portes[nom] && decor.cassables?.[nom] !== 'mobilier').map(([nom, volume], rang) => emplacer(nom, volume, rang)) // les portes du temple : temple.ts ; le mobilier : mobilier.ts
  /** Au-delà : les barricades que le joueur a posées pendant cette partie. */
  const DU_DECOR = emplacements.length
  const ombrer = creerOmbresAuSoleil(moteur)
  ombrer(emplacements.map((e) => e.etats[0]!)) // le programme et l'image sont prêts avant la partie
  /** Une pièce est arrivée, partie, abîmée ou déplacée : son ombre au soleil est à refaire. */
  let aOmbrer = true
  moteur.domElement.addEventListener('webglcontextrestored', () => void (aOmbrer = true)) // l'image revient vide : tout serait à l'ombre
  /** Ce qu'il a en main, monté d'avance : le sortir ne fige pas l'image. */
  const fantome = creerFantome()
  const enMain = new THREE.Group()
  enMain.name = 'fantome'
  const tenus = { barricade: exemplaire('barricade', fantome), mur: exemplaire('mur', fantome), tourelle: monterVigie((nom) => exemplaire(nom, fantome)).groupe, mine: exemplaire('mine', fantome), barbele: exemplaire('barbeles', fantome) }
  enMain.add(...Object.values(tenus))
  for (const m of enMain.getObjectsByProperty('isMesh', true)) m.add(creerLisere((m as THREE.Mesh).geometry))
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

  // --- Le gong de la place ---------------------------------------------------------------------------------------------------------------------
  const disque = exemplaire('gong-disque')
  if (decor.gong) {
    const { centre: [x, y, z], taille, lacet = 0 } = decor.gong
    const gong = new THREE.Group().add(exemplaire('gong-portique'), disque)
    gong.position.set(x, y - taille[1] / 2, z)
    gong.rotation.y = lacet
    disque.position.y = SUSPENSION
    racine.add(gong)
    ombre(x, y - taille[1] / 2, z, 2.2)
  }
  let sonne = DUREE_BALANCE
  // --- La cloche du poste, sur le quai ----------------------------------------------------------------------------------------------------------
  const bronze = exemplaire('cloche-bronze')
  let sonneLaCloche = DUREE_BALANCE
  if (decor.cloche) {
    const { centre: [x, y, z], taille, lacet = 0 } = decor.cloche
    const cloche = new THREE.Group().add(exemplaire('cloche-potence'), bronze)
    cloche.position.set(x, y - taille[1] / 2, z)
    cloche.rotation.y = lacet
    bronze.position.y = SUSPENSION_CLOCHE
    racine.add(cloche)
    ombre(x, y - taille[1] / 2, z, 1.1)
  }

  // --- Ce qui ferme les zones, et les passages refaits ------------------------------------------------------------------------------------------
  const fermetures = creerFermetures(decor, exemplaire, creerFantome(), (nom) => MOBILES.objets[nom]!.volumes[0]!, racine)

  // --- Ce qui cède tombe en ses pièces ; sans monde physique (la page des objets), d'un bloc ------------------------------------------------------
  const debris = monde && creerDebris(racine, creerMatiere(couches, moyennes, { lumiere, pasUv: pasUv(modeles), sondes }), FRAGILES.map((nom) => trouver(modeles, nom)), 'briques-tombee', monde)

  const blindee = decor.blindee && creerBlindee(decor.blindee.volume, exemplaire, racine)

  // --- L'atelier, et les accès scellés, fermés et ouverts -------------------------------------------------------------------------------------
  const poser = (volume: Volume, ...objets: THREE.Object3D[]) => {
    const groupe = new THREE.Group().add(...objets)
    groupe.position.set(volume.centre[0], volume.centre[1] - volume.taille[1] / 2, volume.centre[2])
    groupe.rotation.y = volume.lacet ?? 0
    racine.add(groupe)
  }
  if (decor.atelier) poser(decor.atelier.volume, exemplaire('atelier'))
  const scelles = Object.entries(decor.scelles ?? {}).map(([nom, { sorte, volume }]) => {
    const [ferme, ouvert] = (sorte === 'porte' ? ['porte-fermee', 'porte-ouverte'] : ['egout-ferme', 'egout-ouvert']).map((modele) => exemplaire(modele)) as [THREE.Mesh, THREE.Mesh]
    poser(volume, ferme, ouvert)
    return { nom, ferme, ouvert }
  })

  const noms = Object.keys(QUARTIER.objets)
  const pose = (nom: string) => (QUARTIER.poses.find((p) => noms[p[0]!] === nom)?.slice(1, 4) ?? [0, 0, 0]) as Trio

  // --- L'horloge du marché couvert : le cadran est dans le décor, ses aiguilles avancent à vue -------------------------------------------------
  const aiguilles = (['horloge-heures', 'horloge-minutes', 'horloge-secondes'] as const).map((nom) => exemplaire(nom))
  if (Object.hasOwn(QUARTIER.objets, 'horloge')) {
    const cadran = new THREE.Group().add(...aiguilles)
    cadran.position.set(...pose('horloge'))
    for (const [i, a] of aiguilles.entries()) a.position.z = RECUL + 0.058 + 0.007 * i // devant l'émail, l'une sur l'autre (objets_atome.py)
    racine.add(cadran)
  }
  let heure = 0

  // --- Les boîtes de munitions, à la demande --------------------------------------------------------------------------------------------
  const boites: { boite: THREE.Mesh; ombre: THREE.Mesh }[] = []

  // --- Les matériaux au sol, à la demande --------------------------------------------------------------------------------------------------
  const materiaux = new Map<string, THREE.Group>()

  // --- Les mines, à la demande --------------------------------------------------------------------------------
  const mines: { groupe: THREE.Group; corps: THREE.Mesh; signal: THREE.Sprite }[] = []

  // --- Les barbelés, à la demande : écrasés, ils quittent l'état et restent à plat ----------------------------------------------------------
  const barbeles: { nom: string; groupe: THREE.Group; etats: THREE.Mesh[] }[] = []

  // --- Les caisses scellées, à la demande -----------------------------------------------------------------------------------------------
  const caisses: { nom: string; groupe: THREE.Group; couvercle: THREE.Group; scelles: THREE.Mesh; dedans: THREE.Mesh; part: number }[] = []

  // --- Le panier : au calme il attend à hauteur de main ; quand elles arrivent, il remonte à la poulie puis file le long du câble ---------------
  const [pied, mat] = [pose('appui-panier'), pose('cable')]
  const [panier, corde, livraison] = [exemplaire('panier'), exemplaire('corde-panier'), exemplaire('livraison')]
  const nacelle = new THREE.Group().add(panier, livraison)
  if (noms.includes('appui-panier')) racine.add(nacelle, corde) // au village, on achète au bateau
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
      heure = 0
      voyage = 0
      souffle = 9
      sonne = DUREE_BALANCE
      sonneLaCloche = DUREE_BALANCE
      fermetures.remettre()
      debris?.vider()
      blindee?.remettre()
      for (const { groupe } of emplacements.splice(DU_DECOR)) groupe.removeFromParent()
      for (const { groupe } of [...caisses.splice(0), ...barbeles.splice(0)]) groupe.removeFromParent()
      for (const e of emplacements) [e.montre, e.chute] = [-1, null]
      aOmbrer = true
    },
    /** On vient de frapper le gong, ou la cloche du quai : il recule et se balance. */
    sonner(cloche = false) {
      if (cloche) sonneLaCloche = 0
      else sonne = 0
    },
    /** Colle les affiches du quartier sur les portes. */
    coller({ image, pasUv, modele }: Awaited<ReturnType<typeof creerQuartier>>['affiches']) {
      // Une feuille plate n'a pas de creux : une image unie, à la force des images de creux.
      const uni = new THREE.DataTexture(new Uint8Array([204, 204, 204, 255]), 1, 1)
      uni.needsUpdate = true
      const papier = creerMatiere(couches, moyennes, { lumiere: uni, pasUv, affiches: image, sondes })
      fermetures.coller((nom) => new THREE.Mesh(modele(nom).geometry, papier), (nom) => modele(nom).scale)
    },
    /** On frappe à ces fermetures avant qu'elles tombent. */
    cogner: fermetures.frapper,
    /** Une vigie vient de tirer : l'image de l'éclair, sans lumière. */
    tirer(nom: string) {
      for (const v of emplacements.find((e) => e.nom === nom)?.vigies ?? []) v.tir = 0
    },
    /** Une explosion éclaire ce qui est autour, d'autant plus qu'elle est proche de l'œil. */
    exploser(point: Trio, oeil: THREE.Vector3, rayon: number) {
      debris?.exploser(point, rayon)
      souffle = 0
      force = 2.4 / (1 + oeil.distanceTo(new THREE.Vector3(...point)) / 6)
    },
    image(etat: EtatDesObjets, dt: number) {
      temps += dt
      monde?.avancer(dt, 'debris')
      debris?.image(dt)
      souffle += dt
      sonne = Math.min(DUREE_BALANCE, sonne + dt)
      heure = (heure + dt) % TOUR_DE_L_HEURE
      const secondes = DEPART_DE_L_HEURE + Math.floor(heure) // d'un trait à la fois
      for (const [i, tour] of [43200, 3600, 60].entries()) aiguilles[i]!.rotation.z = -2 * Math.PI * ((secondes / tour) % 1)
      disque.rotation.x = 0.24 * (1 - sonne / DUREE_BALANCE) ** 2 * Math.sin(sonne * 7) + 0.006 * Math.sin(sonne * 260) * Math.max(0, 1 - sonne)
      sonneLaCloche = Math.min(DUREE_BALANCE, sonneLaCloche + dt)
      bronze.rotation.x = 0.5 * (1 - sonneLaCloche / DUREE_BALANCE) ** 2 * Math.sin(sonneLaCloche * 9)
      for (const { nom, posee, volume, sorte } of etat.emplacements) if (posee && !emplacements.some((e) => e.nom === nom)) emplacements.push(emplacer(nom, volume, 0, sorte)) // son premier état la fera ombrer
      // Démontée, une pièce posée quitte l'état : elle s'en va sans chute ni restes. Détruite, elle y reste, vide.
      for (let i = emplacements.length - 1; i >= DU_DECOR; i--) if (!etat.emplacements.some((x) => x.nom === emplacements[i]!.nom)) {
        emplacements.splice(i, 1)[0]!.groupe.removeFromParent()
        aOmbrer = true
      }
      const { sorte, volume } = etat.apercu ?? {}
      // Les pétards se dessinent avec le temple (temple.ts).
      enMain.visible = !!sorte && sorte !== 'petards'
      if (etat.apercu && volume && sorte && sorte !== 'petards') {
        placer(enMain, volume, sorte)
        for (const [nom, m] of Object.entries(tenus)) m.visible = nom === sorte
        fantome.uniforms['teinte']!.value.setRGB(1, etat.apercu.refus ? 0.12 : 1, etat.apercu.refus ? 0.08 : 1)
      }
      for (const e of emplacements) {
        const lu = etat.emplacements.find((x) => x.nom === e.nom)
        const rang = !lu || lu.etat === 'vide' ? 2 : lu.etat === 'abimee' ? 1 : 0
        if (rang !== e.montre) {
          // Abattu sous les yeux du joueur : le dernier état bascule au sol pendant que ses débris apparaissent.
          const cede = rang === 2 && e.montre >= 0
          // Le dernier coup passe par l'état abîmé, même quand l'explosion l'a pris intact.
          if (cede) debris?.briser(e.etats[1]!, etat)
          const quoi = cede && !debris && e.sorte !== 'tas' ? e.etats[e.montre]! : null
          e.chute = quoi ? { quoi, t: 0 } : null
          e.montre = rang
          aOmbrer = true
          for (const [k, m] of e.etats.entries()) [m.visible, m.rotation.x, m.position.y] = [k === rang || m === quoi, 0, 0]
        }
        if (e.chute) {
          e.chute.t += dt / CHUTE
          const { quoi } = e.chute
          quoi.rotation.x = (Math.PI / 2) * Math.min(1, e.chute.t) ** 2
          quoi.position.y = (MOBILES.objets[quoi.name]!.volumes[0]!.taille[2] / 2) * Math.sin(quoi.rotation.x) // il bascule sur son arête, sans s'enfoncer
          if (e.chute.t >= 1) [quoi.visible, quoi.rotation.x, quoi.position.y, e.chute] = [false, 0, 0, null]
        }
        if (lu && e.vigies.length) {
          const { position: { x, y, z }, rotation } = e.groupe, cap = rotation.y
          placer(e.groupe, lu.volume, e.sorte) // elle peut changer de place
          const { position: ici } = e.groupe
          aOmbrer ||= ici.x !== x || ici.y !== y || ici.z !== z || rotation.y !== cap
          for (const v of e.vigies) battre(v, lu, e.groupe.rotation.y, dt)
        }
        // Frappé, il tremble.
        const debout = e.etats[rang]
        if (debout && rang < 2) debout.position.z = lu?.touche ? 0.035 * Math.sin(temps * 90) : 0
      }
      if (etat.ouvertures && fermetures.image(etat.ouvertures, etat.passageVu ?? null, dt, temps, debris && ((objet) => debris.briser(objet, etat)))) aOmbrer = true
      blindee?.image(etat.blindee ?? 'fermee', !!etat.sortie, dt, temps)
      if (aOmbrer) ombrer([...emplacements.flatMap((e) => (e.montre < 2 ? [e.etats[e.montre]!] : [])), ...fermetures.debout()])
      aOmbrer = false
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
          const boite = Object.assign(exemplaire('munitions'), { renderOrder: APRES_LES_TACHES })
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
      const auSol = new Set<string>()
      const poses = [...(etat.materiaux ?? []).map((t) => ({ ...t, modele: t.lot ? 'materiau-planches' : `materiau-${t.sorte}` })), ...(etat.pistolets ?? []).map((p) => ({ ...p, modele: 'etui' }))]
      for (const { nom, modele, x, z, pieds, haut = 0 } of poses) {
        const cle = `${nom} ${modele}`
        auSol.add(cle)
        if (materiaux.has(cle)) continue
        const groupe = new THREE.Group().add(Object.assign(exemplaire(modele), { renderOrder: APRES_LES_TACHES }))
        groupe.position.set(x, pieds + haut, z)
        // Sur un meuble, d'équerre et sans tache d'ombre : elle déborderait dans le vide.
        if (!haut) {
          const tache = tacheDeKit.clone()
          tache.scale.setScalar(1.3)
          groupe.add(tache)
          groupe.rotation.y = x * 7.3 + z * 3.1
        }
        racine.add(groupe)
        materiaux.set(cle, groupe)
      }
      for (const [cle, groupe] of materiaux) if (!auSol.has(cle)) {
        groupe.removeFromParent()
        materiaux.delete(cle)
      }
      for (const { nom, ferme, ouvert } of scelles) {
        const lu = etat.scelles?.find((s) => s.nom === nom)
        ;[ferme.visible, ouvert.visible] = [!lu?.ouvert, !!lu?.ouvert]
        ferme.position.y = lu?.force ? 0.012 * Math.abs(Math.sin(temps * 40)) : 0 // on le force : il tremble
      }
      const minees = etat.mines ?? []
      for (let i = 0; i < Math.max(mines.length, minees.length); i++) {
        const lu = minees[i]
        if (lu && !mines[i]) {
          const [corps, signal, tache] = [Object.assign(exemplaire('mine'), { renderOrder: APRES_LES_TACHES }), creerLueur(), tacheDeKit.clone()]
          tache.scale.setScalar(0.6)
          const groupe = new THREE.Group().add(corps, signal, tache)
          racine.add(groupe)
          mines[i] = { groupe, corps, signal }
        }
        const { groupe, corps, signal } = mines[i]!
        groupe.visible = lu !== undefined
        if (!lu) continue
        groupe.position.set(lu.x, lu.pieds, lu.z)
        groupe.rotation.y = lu.x * 7.3 + lu.z * 3.1
        // Le signal, avant qu'elle saute : elle saute sur place et son plateau crache une lueur qui bat.
        const signale = lu.saute !== null
        signal.visible = signale
        corps.position.y = signale ? 0.02 * Math.abs(Math.sin(temps * 60)) : 0
        if (!signale) continue
        signal.position.y = 0.2
        signal.scale.setScalar(0.5 + 0.7 * Math.abs(Math.sin(temps * 25)))
        signal.material.rotation = Math.floor(temps * 20) * 1.7
      }
      for (const { nom, x, z, pieds, lacet } of etat.barbeles ?? []) {
        if (barbeles.some((b) => b.nom === nom)) continue
        const etats = ETATS.barbele.map((modele) => exemplaire(modele))
        const tache = tacheDeKit.clone()
        tache.scale.set(3.6, tache.scale.y, 1.5)
        const groupe = new THREE.Group().add(...etats, tache)
        groupe.position.set(x, pieds, z)
        groupe.rotation.y = lacet
        racine.add(groupe)
        barbeles.push({ nom, groupe, etats })
        // shortcut: vingt-quatre écrasés restent à plat, au-delà le plus vieux s'en va ; à relever si le sol paraît se vider.
        const ecrases = barbeles.filter((b) => !etat.barbeles!.some((lu) => lu.nom === b.nom))
        if (ecrases.length > 24) barbeles.splice(barbeles.indexOf(ecrases[0]!), 1)[0]!.groupe.removeFromParent()
      }
      for (const { nom, etats } of barbeles) {
        const reste = etat.barbeles?.find((lu) => lu.nom === nom)?.reste ?? 0
        const rang = reste > 0.5 ? 0 : reste > 0 ? 1 : 2
        for (const [k, m] of etats.entries()) m.visible = k === rang
      }
      for (const { nom, volume: { centre, taille, lacet = 0 }, ouverte, force = 0, contenu = 'munitions', reste = 1 } of etat.caisses ?? []) {
        let c = caisses.find((x) => x.nom === nom)
        if (!c) {
          // La mine est dans une caisse d'explosifs, comme les grenades : couchée dans le cube de droite, sur ses logements.
          const forme = contenu === 'mine' ? 'grenades' : contenu
          const [scelles, dedans, tache] = [exemplaire(`caisse-${forme}-scelles`), contenu === 'mine' ? Object.assign(exemplaire('mine'), { name: 'caisse-grenades-mine' }) : exemplaire(`caisse-${forme}-contenu`), tacheDeKit.clone()]
          if (contenu === 'mine') dedans.position.set(0.29, 0.35, 0)
          const couvercle = new THREE.Group().add(exemplaire(`caisse-${forme}-couvercle`), scelles) // les bandes suivent le couvercle qu'on force, sinon il passe au travers
          couvercle.position.set(...CHARNIERE)
          scelles.position.set(...CHARNIERE).negate()
          tache.scale.set(1.5, 1, 1)
          c = { nom, groupe: new THREE.Group().add(exemplaire(`caisse-${forme}`), couvercle, dedans, tache), couvercle, scelles, dedans, part: ouverte ? 1 : 0 }
          racine.add(c.groupe)
          caisses.push(c)
        }
        c.groupe.position.set(centre[0], centre[1] - taille[1] / 2, centre[2])
        c.groupe.rotation.y = lacet
        c.part = ouverte ? Math.min(1, c.part + dt / DUREE_RABAT) : 0
        c.scelles.visible = !ouverte
        c.dedans.visible = ouverte && reste > 0
        // Forcé, le couvercle bâille et retombe, de plus en plus fort ; ouvert, il se rabat d'un coup.
        c.couvercle.rotation.x = ouverte ? RABAT * (1 - (1 - c.part) ** 2) : -0.05 * force * Math.abs(Math.sin(temps * 14))
      }
      // Il part avec la commande, ou au plus tard à l'arrivée de la vague ; il revient quand elle est finie.
      voyage = Math.min(1, Math.max(0, voyage + (etat.moment === 'vague' || etat.panier.enRoute.length ? dt : -dt) / DUREE_VOYAGE))
      placerPanier(temps)
      livraison.visible = etat.panier.arrivee.length > 0
      if (souffle < 0.35) reglages.lampe.value = Math.max(reglages.lampe.value, force * (1 - souffle / 0.35))
    },
  }
}
