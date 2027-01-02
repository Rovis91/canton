// Les goules dans le jeu, à la place des cylindres : le contrat des modules est dans src/jeu/modules.ts. Lit la partie, ne la change jamais.
// Une réserve de corps : un ennemi qui apparaît en prend un et l'habille à son tour d'apparence (variantes.ts), il le garde jusqu'à sa mort,
// puis il reste au sol. Les plus anciens morts, une fois immobiles, sont figés là pour toute la partie (morts.ts) et rendent leur corps.
import * as THREE from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as copier } from 'three/addons/utils/SkeletonUtils.js'
import type { ImageDuJeu, Module, Socle } from '../jeu/modules.ts'
import { compagnonSauve } from '../jeu/niveaux.ts'
import { chargerCommun } from '../objets/quartier.ts'
import { BOSS, type Plaque } from '../partie/boss.ts'
import { garnir } from '../partie/caisses.ts'
import { distanceAuRayon, distanceAuVolume, type Pave, type Volume } from '../partie/decor.ts'
import { PAS_SIGNAL, TYPES, type EtatEnnemi, type TypeEnnemi } from '../partie/ennemis.ts'
import { FILET } from '../partie/filet.ts'
import { GRAPPIN } from '../partie/grappin.ts'
import { MAX_ENNEMIS } from '../partie/navigation.ts'
import { RENVERSE, couche, rampe, type Membre } from '../partie/membres.ts'
import type { Etat, Evenement } from '../partie/partie.ts'
import type { Gisant } from '../partie/revenants.ts'
import { PAS, enPas } from '../partie/pas.ts'
import { HAUTEUR_JOUEUR } from '../partie/physique.ts'
import { EVEIL, LEVER } from '../partie/revenants.ts'
import { MESURES, type Zone } from '../partie/zones.ts'
import { chargerLumiere } from '../style/images.ts'
import { APRES_LES_TACHES } from '../objets/sang.ts'
import { TEMPLE, VILLAGE } from '../style/ambiance.ts'
import style from '../style/style.json'
import { creerAllies, creerCoequipiers, creerSurvivants } from './allies.ts'
import { creerMatiere, creerOmbre } from '../style/matiere.ts'
import { aLaTaille, decrireChute, osAuRepos, type Description, type Pose, type Triplet } from './chute.ts'
import { BUSTE, REGARD, lireRepos, preter, type Couches, type Repos } from './clips.ts'
import { detendre, pousser, ressorts, secouer, type Ressorts } from './coups.ts'
import { auFilet, PRIS, RAMENE, type Porte } from './filet.ts'
import { escalade, grimper, type Escalade } from './grimpe.ts'
import { allure, choisir, type Allure } from './jeu.ts'
import { arrache, couper, detacherMembre, elancer, eventre, facon, fendre, moignons, tasDeBoyaux, type Coupe, type Fendu } from './membres.ts'
import { detacher, lacher, neGarder, sans } from './plomb.ts'
import { creerChaine, creerCorde, creerToile, dessous, enBoite, type Boite, type Toile } from './toile.ts'
import { seLever, type PoseDOs } from './lever.ts'
import { preparerChute, type Chute } from './monde.ts'
import { mondeDe } from './commun.ts'
import { creerMorts, preparerMorts } from './morts.ts'
import { ramper } from './rampe.ts'
import { creerTirage, individu, parmi, tirage as numeroTire, type Individu } from './tirage.ts'
import { CORPS, PAR_CORPS, rangApparence, tailler, tirerApparences, type NomCorps } from './variantes.ts'
import { cibler, regarder, vie, vivre, type Vie } from './vivant.ts'

/** Les derniers morts gardent leur corps, donc tout leur détail vus de près. */
const DERNIERS_MORTS = 10
/** Corps préparés d'avance, vivants et derniers morts ensemble : trente ennemis au plus sont debout. */
const RESERVE = MAX_ENNEMIS + DERNIERS_MORTS
/** Les modèles des corps de variantes.ts et l'image des creux de chacun : `goule-<corps>` vu de près, `goule-<corps>-loin`. https://vite.dev/guide/features#glob-import */
const MODELES = import.meta.glob<string>('./modeles/goule-{base,femme,gros,brute,batteur,sprinteuse,echafaudeur,pecheur,boss,chien,aquatique,moine,compagnon,vivante,ancien}*.glb', { query: '?url', import: 'default', eager: true })
const CREUX = import.meta.glob<string>('./modeles/goule-*.webp', { import: 'default', eager: true })
/** Au plus ce nombre de corps dessinés avec tout leur détail, et jamais au-delà de cette distance (m) : les autres prennent la version de loin (docs/STYLE.md). */
const DE_PRES = 4
const PRES = 8
/** Secondes de fondu entre deux mouvements. */
const FONDU = 0.15
const ALLURES = ['marche', 'course']
/** Au-delà de cette distance (m), la pose d'une goule ne se calcule qu'une image sur deux ; plus loin d'autant pour qui court plus vite que `LENTE` (m/s), dont les pieds se verraient patiner. */
const [LOIN, LENTE] = [30, 4]
/** Ce qu'un mort garde au plus de sa course (m/s) : plus vite, il traverserait un mur en un pas. */
const ELAN = 6
/** Toutes les tant d'images, ce qui s'est dressé ou est tombé dans le décor change ce qui porte les morts. */
const ACCORD = 6
/** La vitesse qu'une explosion donne à un mort couché tout contre elle (m/s). Valeur de goût. */
const SOULEVE = 8
const HAUT = new THREE.Vector3(0, 1, 0)
/** Au-delà de cette vitesse (m/s), quand la partie presse les dernières, une brute prend une course de goule ; en deçà de l'autre, elle retrouve la sienne, dont les petits pas s'emballeraient. */
const [PRESSEE, CALMEE] = [3.3, 3]
/** De combien un grimpeur se dessine plus près du mur, ou plus loin, que là où la partie le met (m) : plus, son tronc sortirait de ce que les balles touchent (`MESURES`), quitte à ce que ses mains n'atteignent pas un mur éloigné. */
const [RECULE, RAPPROCHE] = [-0.15, 0.12]

/**
 * Les mouvements où chaque ennemi puise, par geste : le corps dont ils viennent, puis leur nom dans son fichier. Il tire ses allures en
 * apparaissant (les jambes et le haut du corps à part), un coup chaque fois qu'il en arme un, une secousse chaque fois qu'on le touche.
 */
const REPERTOIRE = {
  goule: {
    attente: ['base/attente'], alerte: ['base/alerte'], casse: [] as string[],
    marche: ['base/marche', 'base/marche-b', 'base/marche-c'],
    course: ['base/course', 'base/course-b', 'base/course-c'],
    brasEnCourse: ['base/course', 'base/course', 'base/course-b', 'base/course-c', 'base/marche-b', 'base/marche-c'],
    coups: [['base/signal', 'base/frappe'], ['base/signal-b', 'base/frappe-b'], ['brute/signal', 'brute/frappe']],
    touche: ['base/touche', 'base/touche-b'],
  },
  brute: {
    attente: ['brute/attente'], alerte: ['brute/alerte'], casse: ['brute/casse'],
    marche: ['brute/marche', 'base/marche-b', 'base/marche-c'],
    course: ['brute/course', 'base/marche-b', 'base/marche-c'], // à son allure, ces deux marches pressées courent mieux que les courses de la goule, au ralenti
    brasEnCourse: ['brute/course', 'brute/marche', 'base/marche-b', 'base/marche-c'],
    coups: [['brute/signal', 'brute/frappe'], ['base/signal', 'base/frappe']],
    touche: ['brute/touche', 'base/touche-b'],
  },
  sprinteuse: {
    attente: ['sprinteuse/attente'], alerte: ['sprinteuse/alerte'], casse: [] as string[],
    marche: ['sprinteuse/marche'],
    course: ['sprinteuse/course', 'sprinteuse/course-b'],
    brasEnCourse: ['sprinteuse/course'], // elle court des bras, jamais tendus : de loin, c'est ce qui la sépare d'une goule
    coups: [['sprinteuse/signal', 'sprinteuse/frappe'], ['sprinteuse/signal-b', 'sprinteuse/frappe-b']],
    touche: ['sprinteuse/touche', 'base/touche-b'],
  },
  // À quatre pattes : aucun mouvement des autres ne lui va, ni les siens aux autres.
  echafaudeur: {
    attente: ['echafaudeur/attente'], alerte: ['echafaudeur/alerte'], casse: [] as string[],
    marche: ['echafaudeur/marche'],
    course: ['echafaudeur/course'],
    brasEnCourse: ['echafaudeur/course'],
    coups: [['echafaudeur/signal', 'echafaudeur/frappe']],
    touche: ['echafaudeur/touche'],
  },
  // Le bras gauche retient toujours son filet : jamais à l'envers, et rien des autres, dont les bras le traverseraient.
  pecheur: {
    attente: ['pecheur/attente'], alerte: ['pecheur/alerte'], casse: [] as string[],
    marche: ['pecheur/marche'],
    course: ['pecheur/course'],
    brasEnCourse: ['pecheur/marche'],
    coups: [['pecheur/signal', 'pecheur/frappe']],
    touche: ['pecheur/touche'],
  },
  // Ce qu'il va casser, il y met son coup de tout le monde : le signal en dure le double, tout ce qu'il arme doit se lire.
  boss: {
    attente: ['boss/attente'], alerte: ['boss/alerte'], casse: [] as string[],
    marche: ['boss/marche'],
    course: ['boss/course'],
    brasEnCourse: ['boss/course'],
    coups: [['boss/signal', 'boss/frappe']],
    touche: ['boss/touche'],
  },
  // Voûtée, les bras devant : les gestes lents de la goule, jamais sa course.
  aquatique: {
    attente: ['base/attente'], alerte: ['base/alerte'], casse: [] as string[],
    marche: ['base/marche-b', 'base/marche-c'],
    course: ['base/marche-b', 'base/marche-c'],
    brasEnCourse: ['base/marche-b', 'brute/marche'],
    coups: [['base/signal', 'base/frappe'], ['sprinteuse/signal', 'sprinteuse/frappe']],
    touche: ['base/touche', 'base/touche-b'],
  },
  // Il avance sans hâte, derrière les autres.
  moine: {
    attente: ['base/attente'], alerte: ['base/alerte'], casse: [] as string[],
    marche: ['base/marche-b', 'base/marche-c'],
    course: ['base/marche-b', 'base/marche-c'],
    brasEnCourse: ['base/marche-b'],
    coups: [['base/signal', 'base/frappe']],
    touche: ['base/touche', 'base/touche-b'],
  },
  // Un bras levé, qui tient ce qu'il porte, et lâché, il le garde levé.
  porteur: {
    attente: ['base/attente'], alerte: ['base/alerte'], casse: [] as string[],
    marche: ['base/marche', 'base/marche-c'],
    course: ['base/course', 'base/course-c'],
    brasEnCourse: ['base/signal'],
    coups: [['base/signal', 'base/frappe'], ['brute/signal', 'brute/frappe']],
    touche: ['base/touche', 'base/touche-b'],
  },
  // Sous la tête de toile, qui cache ses bras.
  dragon: {
    attente: ['base/attente'], alerte: ['base/alerte'], casse: [] as string[],
    marche: ['base/marche'],
    course: ['base/course'],
    brasEnCourse: ['base/signal'],
    coups: [['brute/signal', 'brute/frappe']],
    touche: ['base/touche'],
  },
  // Sur ses quatre pattes : rien aux autres, rien des autres.
  chien: {
    attente: ['chien/attente'], alerte: ['chien/alerte'], casse: [] as string[],
    marche: ['chien/marche'],
    course: ['chien/course'],
    brasEnCourse: ['chien/course'],
    coups: [['chien/signal', 'chien/frappe']],
    touche: ['chien/touche'],
  },
} satisfies Record<TypeEnnemi, object>
/** Ceux qui penchent et suivent des yeux (vivant.ts) : debout, sans rien porter. La tête du boss et celle du dragon sont tournées où la partie le dit ; les autres sont à quatre pattes. */
const VIFS: ReadonlySet<TypeEnnemi> = new Set<TypeEnnemi>(['goule', 'brute', 'sprinteuse', 'pecheur', 'aquatique', 'moine'])
/** Les os que `tenir` tourne par-dessus leur mouvement. */
const TENUS = ['bassin', 'cuisse_g', 'cuisse_d', 'bras_g', 'bras_d']
/** Une jambe en moins, tous rampent de même (rampe.ts), et n'ont plus que ces gestes-là. */
const A_TERRE = { coups: [['rampe/signal', 'rampe/frappe']], touche: ['rampe/touche'] }
/** Ce qui tressaille d'un mort qui va se relever. */
const REMUE = ['bras_g', 'cou', 'jambe_d', 'avantbras_d', 'poitrine', 'jambe_g', 'avantbras_g', 'bras_d']
/** Le temps (s) qu'il met à s'effondrer, et combien de morceaux, membres perdus et tas de boyaux, attendent au sol avant d'être figés à leur tour. */
const [EFFONDRE, MORCEAUX_AU_SOL] = [0.35, 20]

/** La chair à vif d'une coupe : le rang de sa matière et de sa teinte dans style.json. */
const CHAIR: [number, number] = [Object.keys(style.textures.couches).indexOf('plaque'), Object.keys(style.palette).indexOf('chair')]
/** Le filet lancé a les couleurs de celui qu'il porte : sa masse sombre, ses mailles claires. */
const [CORDE, BORD] = ([['coton', 'charbon'], ['coton', 'ciment']] as const).map(([matiere, teinte]) => [Object.keys(style.textures.couches).indexOf(matiere), Object.keys(style.palette).indexOf(teinte)]) as [[number, number], [number, number]]
/** Un filet qu'il ramène se ramasse sur lui-même en arrivant à sa main : à partir de cette part du chemin, et jusqu'à cette part de sa taille. */
const [RAMASSE, POIGNEE] = [0.6, 0.3]
/** Jusqu'où (m) un filet au sol peut buter sur le décor : son rayon, et un peu de chemin avant de regarder de nouveau. */
const AUTOUR_DU_FILET = 3.5
/** Le joueur mort pendant qu'il le tient, la partie s'arrête sans le dire : il lâche. */
const grappinDe = ({ finie, grappin }: Etat) => (finie ? null : grappin)
/** Rouillée : grise, elle se perdait sur le pavé. */
const FER: [number, number] = [Object.keys(style.textures.couches).indexOf('rouille'), Object.keys(style.palette).indexOf('rouille')]
/** Le crochet tourne au bout de tant de chaîne, à cet écart du corps (m) ; rompue, elle lui revient en tant de secondes. */
const [TOURNOIE, ECARTE, REVIENT] = [0.7, 0.2, 0.4]
/** Où porte le coup qu'une plaque du boss prend à sa place. */
const ZONE_DE: Record<Plaque, Zone> = { tete: 'tete', torse: 'buste', dos: 'buste', epauleGauche: 'bras', epauleDroite: 'bras', jambes: 'jambes' }
/** Le boss bouscule ce qu'il traverse, une image sur tant. */
const BOUSCULE = 12
/** Jusqu'où (m) un mort s'étend autour de son ventre : entier, ou ses membres arrachés. */
const [ENTIER, EN_MORCEAUX] = [3, 9]

/** Un corps du générateur, posé sur les axes communs à tous, et les apparences qu'on y a taillées. */
interface Forme {
  nom: NomCorps
  repos: Repos
  /** La place de chaque os dans son parent, et ce qui ramène la peau à cet os, dans l'ordre du squelette. */
  places: THREE.Vector3[]
  inverses: THREE.Matrix4[]
  description: Description
  apparences: { pres: THREE.BufferGeometry; loin: THREE.BufferGeometry }[]
  /** Les deux corps, fendus là où un membre s'arrache. */
  fendus: { pres: Fendu; loin: Fendu }
  /** Pour un grimpeur, jusqu'au mur depuis l'axe de son corps (m). */
  mur: number
  /** Un point clair de son image des creux, au visage ; de celle de loin. */
  creux: [number, number]
  creuxDeLoin: [number, number]
  /** La chair à vif de ces coupes, et d'un ventre ouvert. */
  chair(coupes: Coupe[], ouvert: boolean): THREE.BufferGeometry
  pres: THREE.Material
  loin: THREE.Material
}

/** Le haut du corps, ou les jambes : ses mouvements, le geste qu'il fait ('' : aucun), par quel mouvement, et ce qui reste du fondu vers lui (s ; null : fini). */
interface Couche {
  part: 'haut' | 'bas'
  actions: Map<string, THREE.AnimationAction>
  nom: string
  clip: string
  reste: number | null
}

/** Un corps de la réserve : une copie du squelette, qui prend tour à tour la forme de chaque ennemi. */
interface Corps {
  racine: THREE.Object3D
  os: Map<string, THREE.Bone>
  /** Le tour de chaque os au repos : la chute déplace les os, un corps réemployé les retrouve. */
  repos: { os: THREE.Bone; rotation: THREE.Quaternion }[]
  ombre: THREE.Mesh
  /** Le corps détaillé et celui de loin : un seul des deux se dessine. */
  pres: THREE.SkinnedMesh
  loin: THREE.SkinnedMesh
  /** La chair à vif d'un mort qui a perdu un membre. */
  plaies: THREE.SkinnedMesh
  mixer: THREE.AnimationMixer
  haut: Couche
  bas: Couche
  buste: THREE.Object3D
  regard: THREE.Object3D
  type: TypeEnnemi
  forme: Forme
  apparence: Forme['apparences'][number]
  individu: Individu
  /** Le mouvement qu'il a tiré pour chaque geste, et la vitesse où ses pieds ne glissent pas dans ses deux allures (m/s). */
  choix: Record<string, string>
  vitesses: { marche: number; course: number }
  /** Sa façon de se tenir, dans les axes du ventre et de la tête. */
  tenue: { buste: THREE.Quaternion; tete: THREE.Quaternion }
  /** Ce que les coups reçus lui font, en plus de ses mouvements. */
  secousses: Ressorts
  /** Ce qui la rend vivante (vivant.ts), et les os que cela tourne, tels que leurs mouvements les laissent : le mélangeur ne récrit pas un os qui n'a pas bougé. */
  vif: Vie
  nus: { os: THREE.Bone; rotation: THREE.Quaternion }[]
  /** Les coups reçus depuis la dernière image : où, de quel côté (1 : à sa gauche), vers où ils vont, dans ses axes, et si le plomb les a arrêtés. */
  coups: { zone: Zone; cote: number; sens: Triplet; arrete?: boolean }[]
  /** Sa course à elle, et si elle va trop vite pour la garder (`presser`, les brutes seulement). */
  course: string
  pressee: boolean
  /** Les membres qu'il a perdus et qu'on lui a ôtés ; sans jambe, il rampe, et finit de s'effondrer dans tant de secondes. */
  perdus: readonly Membre[]
  rampe: boolean
  effondre: number
  /** Un revenant, ou un renversé, qui se relève : ce qui donne sa pose (lever.ts), celle de ses mouvements à la dernière image, et ce qui lui reste (s) avant d'y être. */
  leve: { poser: ReturnType<typeof seLever>; vers: PoseDOs[]; duree: number; reste: number } | null
  /** Ses os tels qu'il gît, une fois qu'il remue, et de quel côté chacun tressaille sans entrer dans le sol. */
  gisant: { poses: PoseDOs[]; cotes: number[] } | null
  /** Baissée dans un petit trou, ou à terre : ce qu'elle reprend en se relevant (`baisser`). */
  relevee: { choix: Corps['choix']; vitesses: Corps['vitesses'] } | null
  /** Un pêcheur, ou le boss à son grappin : son geste en cours, depuis combien de secondes, et sa cadence. */
  geste: { nom: 'balance' | 'reprise' | null; depuis: number; cadence: number }
  /** Un grimpeur : le mur qu'il tient, et de combien on le dessine à côté de sa place dans la partie, vers ce mur (m). */
  escalade: Escalade
  decale: THREE.Vector3
  /** Vers où allait le dernier coup reçu, dans ses axes. */
  sens: Triplet
  /** Faux : sa dernière touche se lit dans sa secousse seule. Au buste, elle se plie en plus sur le coup (le mouvement `touche`). */
  sePlie: boolean
  /** L'ennemi qui l'occupe ; null : libre, ou mort. */
  ennemi: number | null
  chute: Chute | null
  /** Vrai : ses os sont déjà là où sa chute s'est arrêtée. */
  pose: boolean
  allure: Allure
  cap: number
  /** Temps d'animation en attente, pour une goule lointaine dont la pose ne se calcule pas à chaque image. */
  retard: number
  /** Sa distance au regard, au carré, à cette image. */
  eloignement: number
}

const peauDe = (racine: THREE.Object3D) => racine.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh

async function habiller(nom: string, commun: ReturnType<typeof chargerCommun>) {
  const [{ scene: racine, animations: clips }, lumiere, { couches, moyennes, sondes }] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(MODELES[`./modeles/goule-${nom}.glb`]!), chargerLumiere(CREUX[`./modeles/goule-${nom}.webp`]!), commun,
  ])
  racine.updateMatrixWorld(true)
  const peau = peauDe(racine)
  const creer = () => creerMatiere(couches, moyennes, { lumiere, pasUv: racine.userData.pasUv, sondes, lisse: true })
  // La même pour les morts figés, à part : partagée, elle changerait de programme plusieurs fois par image.
  return { racine, clips, peau, donnees: racine.getObjectByName('squelette')!.userData, matiere: creer(), figee: creer() }
}
type Lu = Awaited<ReturnType<typeof habiller>>

/** Les os d'un corps, tournés au repos comme ceux de `axes` : les mêmes mouvements vont alors à tous. */
function mettreEnForme(nom: NomCorps, pres: Lu, loin: Lu, axes: Repos, combien: number): Forme {
  const repos = lireRepos(pres.peau.skeleton)
  for (const lu of [loin.peau.skeleton, { bones: axes.noms.map((name) => ({ name })) }]) if (lu.bones.map((os) => os.name).join() !== repos.noms.join()) throw new Error(`goule-${nom} : ses os ne sont pas ceux des autres corps`)
  const nos = new THREE.Matrix4()
  const un = new THREE.Vector3(1, 1, 1)
  const inverses = repos.noms.map((os, i) => {
    const { bones, boneInverses } = pres.peau.skeleton
    return nos.compose(repos.place.get(os)!, axes.tour.get(os)!, un).invert().multiply(bones[i]!.matrixWorld).multiply(boneInverses[i]!).clone()
  })
  const places = repos.noms.map((os) => {
    const parent = repos.parent.get(os)
    return parent ? repos.place.get(os)!.clone().sub(repos.place.get(parent)!).applyQuaternion(axes.tour.get(parent)!.clone().invert()) : repos.place.get(os)!.clone()
  })
  const os = repos.noms.map((nomOs) => ({ nom: nomOs, place: repos.place.get(nomOs)! }))
  const fendus = { pres: fendre(pres.peau.geometry, repos.noms, repos.parent), loin: fendre(loin.peau.geometry, repos.noms, repos.parent) }
  const rayons: Record<string, number> = JSON.parse(pres.donnees.rayons)
  // Un point du visage : ailleurs, l'ombre des habits noircirait la chair.
  const auVisage = ({ peau: { geometry } }: Lu): [number, number] => {
    const [attaches, creux] = [geometry.getAttribute('skinIndex'), geometry.getAttribute('uv1')]
    const visage = Array.from({ length: attaches.count }, (_, i) => i).find((i) => attaches.getX(i) === repos.noms.indexOf('tete')) ?? 0
    return [creux.getX(visage), creux.getY(visage)]
  }
  const clair = auVisage(pres)
  const etoffe = (lu: Lu, { geometrie }: Fendu) => ({ geometrie, pieces: JSON.parse(lu.donnees.pieces), os, taille: repos.jambe / 0.79 })
  return {
    nom, repos, places, inverses,
    description: decrireChute(osAuRepos(pres.peau.skeleton), rayons),
    fendus,
    mur: pres.donnees.mur ?? 0,
    chair: (coupes, ouvert) => moignons(coupes, ouvert, repos.noms, repos.parent, repos.place, rayons, CHAIR, clair),
    creux: clair, creuxDeLoin: auVisage(loin),
    apparences: tirerApparences(nom, combien).map((a) => ({ pres: tailler(etoffe(pres, fendus.pres), a), loin: tailler(etoffe(loin, fendus.loin), a) })),
    pres: pres.matiere, loin: loin.matiere,
  }
}

/** Une boule à toucher : son centre depuis les pieds de l'ennemi, dans les axes de la carte, et son rayon (m). */
export interface Tete {
  ecart: Triplet
  rayon: number
}
/** Le centre de la tête, au-dessus de la base du crâne dans le prolongement du cou : une demi-fois son rayon. */
const CENTRE_TETE = 0.5

/** Celui qu'il poursuit : le joueur, ou à plusieurs un coéquipier. */
const proieDe = (etat: Etat, ennemi: EtatEnnemi | undefined) => (ennemi?.proie === undefined ? undefined : etat.equipiers[ennemi.proie]?.joueur) ?? etat.joueur

export async function brancher({ scene, camera, moteur, decor, equipe }: Socle): Promise<Module & { tetes(): Map<number, Tete> }> {
  const commun = chargerCommun(moteur)
  // La goule aquatique et les vivants ne sont qu'au village et au temple, porteurs, moine et dragon qu'au temple : le quartier ne les télécharge pas.
  const types = (Object.keys(CORPS) as TypeEnnemi[]).filter((type) => TEMPLE || (type !== 'porteur' && type !== 'dragon' && type !== 'moine' && (VILLAGE || type !== 'aquatique')))
  const noms = [...new Set(types.flatMap((type) => CORPS[type] as readonly NomCorps[]))]
  const [lus] = await Promise.all([Promise.all(noms.map((nom) => Promise.all([habiller(nom, commun), habiller(`${nom}-loin`, commun)]))), preparerChute(), preparerMorts()])
  const modele = lus[0]![0]
  const axes = lireRepos(modele.peau.skeleton)
  const formes = Object.fromEntries(
    types.map((type) => [type, CORPS[type].map((nom) => mettreEnForme(nom, ...lus[noms.indexOf(nom)]!, axes, PAR_CORPS[type]))]),
  ) as Record<TypeEnnemi, Forme[]>
  /** Tous les mouvements, à l'endroit et (suivis de « ! ») à l'envers, et la vitesse des allures, en longueurs de jambe par seconde. */
  const clips = new Map<string, Couches>()
  const vitesses = new Map<string, number>()
  for (const nom of ['base', 'brute', 'sprinteuse', 'echafaudeur', 'pecheur', 'boss', 'chien'] as const) {
    const [{ clips: siens, donnees, peau }] = lus[noms.indexOf(nom)]!
    const repos = lireRepos(peau.skeleton)
    for (const clip of siens) for (const miroir of [false, true]) clips.set(`${nom}/${clip.name}${miroir ? '!' : ''}`, preter(clip, repos, axes, miroir))
    for (const [allure, vitesse] of Object.entries(JSON.parse(donnees.vitesses) as Record<string, number>)) vitesses.set(`${nom}/${allure}`, vitesse / repos.jambe)
  }
  /** Le compagnon du village, s'il en est sorti vivant, est venu aussi. */
  const avecLui = compagnonSauve(() => localStorage)
  const allies = decor.lagune && VILLAGE
    ? await Promise.all([habiller('compagnon', commun), habiller('compagnon-loin', commun), import('../objets/enMain.ts').then(({ creerArmes }) => creerArmes(moteur))]).then(([pres, loin, { armes }]) =>
        creerAllies(scene, pres, loin, { clips: lus[0]![0].clips, repos: axes, vitesses }, armes.precision!.groupe, decor.lagune!))
    : null
  const survivants = decor.sanctuaire && TEMPLE
    ? await Promise.all([...['vivante', 'ancien', 'compagnon'].map((nom) => Promise.all([habiller(nom, commun), habiller(`${nom}-loin`, commun)])), import('../objets/enMain.ts').then(({ creerArmes }) => creerArmes(moteur))] as const).then((lus2) => {
        const [femme, ancien, chapeau] = lus2 as unknown as [Lu, Lu][]
        const { armes } = lus2[3] as Awaited<ReturnType<typeof import('../objets/enMain.ts')['creerArmes']>>
        return creerSurvivants(scene, { femme: femme!, ancien: ancien!, chapeau: chapeau! }, { clips: lus[0]![0].clips, repos: axes, vitesses }, armes.precision!.groupe)
      })
    : null
  const coequipiers = equipe
    ? await Promise.all([...['compagnon', 'ancien', 'vivante'].map((nom) => Promise.all([habiller(nom, commun), habiller(`${nom}-loin`, commun)])), import('../objets/enMain.ts').then(({ creerArmes }) => creerArmes(moteur))] as const).then((lus3) => {
        const { armes } = lus3.pop() as Awaited<ReturnType<typeof import('../objets/enMain.ts')['creerArmes']>>
        return creerCoequipiers(scene, lus3 as [Lu, Lu][], { clips: lus[0]![0].clips, repos: axes, vitesses }, (nom) => armes[nom === 'paire' ? 'pistolet' : nom]?.groupe ?? null)
      })
    : null
  const reptation = ramper(axes)
  for (const clip of reptation.clips) for (const miroir of [false, true]) clips.set(`rampe/${clip.name}${miroir ? '!' : ''}`, preter(clip, axes, axes, miroir))
  vitesses.set('rampe/course', reptation.vitesse / axes.jambe)
  /** Le bras que lève ce signal : celui qui tourne le plus. */
  function brasDe(signal: string): 'g' | 'd' {
    const parcours = (cote: 'g' | 'd') => {
      const { values } = clips.get(signal)!.haut.tracks.find((piste) => piste.name === `bras_${cote}.quaternion`)!
      const [un, autre] = [new THREE.Quaternion().fromArray(values), new THREE.Quaternion()]
      let loin = 0
      for (let i = 4; i < values.length; i += 4) loin = Math.max(loin, un.angleTo(autre.fromArray(values, i)))
      return loin
    }
    return parcours('g') > parcours('d') ? 'g' : 'd'
  }
  // Les os et leurs repères, une fois pour toutes les copies.
  for (const nom of [BUSTE, REGARD]) modele.racine.getObjectByName('bassin')!.parent!.add(Object.assign(new THREE.Object3D(), { name: nom }))
  const reserve = Array.from({ length: RESERVE }, () => creerCorps())
  const tous = [...reserve]
  for (const { racine } of tous) scene.add(racine)
  // Les programmes de la carte graphique se préparent ici, pas à la première goule qui apparaît, ni à la première feuille de plomb, sans squelette, qui tombe.
  const { racine, pres, loin, ombre } = reserve[0]!
  const feuille = new THREE.Mesh(pres.geometry, formes.boss[0]!.pres)
  racine.add(feuille).visible = true
  await moteur.compileAsync(racine, camera, scene)
  racine.remove(feuille).visible = false
  /** Tous les morts figés. */
  const figes = creerMorts(ombre)
  scene.add(figes.objet)
  const figees = new Map(lus.flat().map(({ matiere, figee }) => [matiere as THREE.Material, figee as THREE.Material]))
  racine.updateMatrixWorld(true)
  figes.garder([{ maillage: loin }], figees.get(loin.material as THREE.Material)!, racine.position, null, camera.position)
  await moteur.compileAsync(figes.objet, camera, scene)
  figes.vider()

  /** Les filets qui ont quitté l'épaule : chacun sa peau et la corde qui le tient à la main de son pêcheur. */
  const { pres: matiereDuFilet, creux } = formes.pecheur[0]!
  /** `pieds`, `rayon`, `sens` : la hauteur de qui l'a lancé, puis son ouverture et son cap à la dernière image de son vol. */
  interface Filet { pieds: number; rayon: number; toile: Toile; peau: THREE.Mesh; corde: THREE.Mesh; pendre: ReturnType<typeof creerCorde>['pendre']; libre: boolean; ennemi: number; age: number; sens: Triplet }
  const filets: Filet[] = []
  /** Un filet qui ne sert plus, ou un autre. */
  function prendreFilet(numero: number, ennemi: number): Filet {
    let filet = filets.find((f) => f.libre)
    if (!filet) {
      const [toile, corde] = [creerToile(CORDE, BORD, creux, creerTirage(filets.length)), creerCorde(CORDE, creux)]
      filet = { toile, peau: new THREE.Mesh(toile.geometrie, matiereDuFilet), corde: new THREE.Mesh(corde.geometrie, matiereDuFilet), pendre: corde.pendre, libre: false, ennemi, age: 0, sens: [0, 0, 1], pieds: 0, rayon: FILET.rayon[0] }
      filet.peau.renderOrder = filet.corde.renderOrder = APRES_LES_TACHES
      scene.add(filet.peau, filet.corde)
      filets.push(filet)
    }
    Object.assign(filet, { libre: false, ennemi, age: 0, rayon: FILET.rayon[0] })
    filet.peau.visible = filet.corde.visible = false
    filet.toile.lancer(creerTirage(numero))
    return filet
  }
  function rendre(filet: Filet) {
    filet.libre = true
    filet.peau.visible = filet.corde.visible = false
  }
  /**
   * Ceux que la partie ne tient plus, le dernier de chaque pêcheur : d'où il le ramène, où il en était de sa reprise, s'il tient le joueur, et sur quoi il bute, vu de `vu`.
   * Il le ramène à lui ; mort, il le laisse là où il en est.
   */
  const auSol = new Map<number, { filet: Filet; de: THREE.Vector3; debut: number; tient: boolean; boites: Boite[]; vu: THREE.Vector3 }>()
  /** Ce sur quoi un filet peut buter autour d'un point : le décor, et ce qui s'y dresse. */
  const boitesAutour = (point: Triplet, { emplacements, bidons }: Etat): Boite[] =>
    [...(garnir(decor).paves as (Pave & Volume)[]), ...emplacements.filter((e) => e.solidite > 0).map((e) => e.volume), ...bidons.filter((b) => b.etat !== 'explose').map((b) => decor.bidons![b.nom]!)]
      .filter((pave) => distanceAuVolume({ x: point[0], z: point[2] }, pave) < AUTOUR_DU_FILET)
      .map(enBoite)
  /** Le premier sol sous un point, et vers où est le bas de sa pente. */
  function solSous(point: Triplet): { sol: number; dessous: THREE.Vector3 } {
    let [chute, dessous] = [Infinity, new THREE.Vector3(0, -1, 0)]
    for (const { centre, taille, pente = 0, penteNord = 0 } of garnir(decor).paves as Pave[]) {
      tour.setFromEuler(angles.set(penteNord, 0, pente)).invert()
      const [depuis, vers] = [new THREE.Vector3(...point).setY(point[1] + 0.05).sub(vecteur.set(...centre)), new THREE.Vector3(0, -1, 0)].map((v) => v.applyQuaternion(tour).toArray()) as [Triplet, Triplet]
      // Dans un volume, contre le mur qui l'a arrêté, ce n'est pas un sol.
      const d = distanceAuRayon(depuis, vers, { centre: [0, 0, 0], taille }) || Infinity
      if (d < chute) [chute, dessous] = [d, new THREE.Vector3(0, -1, 0).applyQuaternion(tour.invert())]
    }
    return { sol: chute < Infinity ? point[1] + 0.05 - chute : point[1], dessous }
  }
  /** Le filet quitte la partie en ce point : il tombe, ou il tient le joueur. */
  function auPied(filet: Filet, point: Triplet, tient: boolean, etat: Etat) {
    const ancien = auSol.get(filet.ennemi)
    if (ancien && ancien.filet !== filet) rendre(ancien.filet)
    const { geste } = debout.get(filet.ennemi) ?? {}
    const boites = tient ? [] : boitesAutour(point, etat)
    // Sur le joueur, on n'en voit que des mailles au bord de l'écran.
    filet.peau.visible = filet.corde.visible = false
    if (!tient) {
      filet.toile.voler(point, filet.sens, filet.rayon, filet.age, -Infinity)
      filet.toile.lacher(filet.sens, boites)
      filet.peau.visible = true
    }
    auSol.set(filet.ennemi, { filet, de: filet.toile.coeur.clone(), debut: geste?.nom === 'reprise' ? geste.depuis : 0, tient, boites, vu: new THREE.Vector3(...point) })
  }
  const chaine = creerChaine(FER, formes.boss[0]!.creux)
  const grappin = new THREE.Mesh(chaine.geometrie, formes.boss[0]!.pres)
  grappin.visible = false
  grappin.renderOrder = APRES_LES_TACHES
  scene.add(grappin)
  const crochet = new THREE.Vector3()
  /** Ce qui reste (s) à la chaîne rompue, ou retombée, pour revenir à sa main. */
  let revient = 0
  const tas = tasDeBoyaux(CHAIR, formes.goule[0]!.creux)
  /** Les membres perdus par des vivants et les boyaux des morts, du plus ancien au plus récent. */
  const auSolSeuls: { feuille: THREE.Mesh; avancer: ((ecoule: number) => boolean) | null }[] = []
  /** Les feuilles de plomb que le boss a perdues : elles restent où elles tombent. */
  const tombees: { feuille: THREE.Mesh; avancer: ((ecoule: number) => boolean) | null }[] = []

  /** Combien de choses posées tiennent debout. */
  let dresses = 0
  /** Les filets en l'air, par leur numéro dans la partie. */
  const enVol = new Map<number, Filet>()

  function creerCorps(): Corps {
    const racine = copier(modele.racine)
    const forme = formes.goule[0]!
    const pres = peauDe(racine)
    pres.material = forme.pres
    const loin = new THREE.SkinnedMesh(forme.apparences[0]!.loin, forme.loin)
    loin.bind(pres.skeleton, pres.bindMatrix)
    const plaies = new THREE.SkinnedMesh(forme.apparences[0]!.loin, forme.pres)
    plaies.bind(pres.skeleton, pres.bindMatrix)
    plaies.visible = false
    pres.renderOrder = loin.renderOrder = plaies.renderOrder = APRES_LES_TACHES
    pres.parent!.add(loin, plaies)
    // La boîte du modèle ne suit pas ses os : une boule assez grande pour tous ses mouvements et pour un corps couché.
    pres.boundingSphere = loin.boundingSphere = plaies.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), ENTIER)
    const ombre = creerOmbre()
    racine.add(ombre)
    racine.visible = false
    const { bones } = pres.skeleton
    const couche = (part: Couche['part']): Couche => ({ part, actions: new Map(), nom: '', clip: '', reste: null })
    return {
      racine, ombre, pres, loin, plaies, mixer: new THREE.AnimationMixer(racine), haut: couche('haut'), bas: couche('bas'), buste: racine.getObjectByName(BUSTE)!, regard: racine.getObjectByName(REGARD)!,
      os: new Map(bones.map((os) => [os.name, os])),
      repos: bones.map((os) => ({ os, rotation: os.quaternion.clone() })),
      type: 'goule', forme, apparence: forme.apparences[0]!, leve: null, gisant: null, individu: individu(0), choix: {}, vitesses: { marche: 1, course: 1 }, tenue: { buste: new THREE.Quaternion(), tete: new THREE.Quaternion() },
      secousses: ressorts(), vif: vie(), nus: bones.filter((os) => TENUS.includes(os.name)).map((os) => ({ os, rotation: os.quaternion.clone() })), coups: [], sens: [0, 0, -1], sePlie: true, course: '', pressee: false, perdus: [], rampe: false, effondre: 0, relevee: null, geste: { nom: null, depuis: 0, cadence: 1 }, escalade: escalade(), decale: new THREE.Vector3(),
      ennemi: null, chute: null, pose: false, allure: { vitesse: 0, immobile: 0 }, cap: 0, retard: 0, eloignement: Infinity,
    }
  }

  /** Le corps de chaque ennemi debout. */
  const debout = new Map<number, Corps>()
  /** Depuis combien d'images chacun n'est plus parmi les ennemis. */
  const absents = new Map<number, number>()
  /** Les morts, du plus ancien au plus récent. */
  const morts: Corps[] = []
  /** Ceux qui se relèveront, par le numéro qu'ils avaient : leur corps attend, personne ne le reprend. */
  const gisants = new Map<number, Corps>()
  let images = 0
  /** Les apparences sortent dans un ordre où deux qui se suivent n'ont ni le même corps ni les mêmes habits ; chaque partie le prend ailleurs. */
  const apparus: Record<TypeEnnemi, number> = { goule: 0, brute: 0, sprinteuse: 0, echafaudeur: 0, pecheur: 0, boss: 0, chien: 0, aquatique: 0, moine: 0, porteur: 0, dragon: 0 }
  let numeroDePartie = 0
  function melanger() {
    numeroDePartie = Math.floor(Math.random() * 2 ** 32)
    for (const type of Object.keys(apparus) as TypeEnnemi[]) apparus[type] = Math.floor(Math.random() * 1000)
  }
  melanger()

  function arreter(corps: Corps) {
    corps.mixer.stopAllAction()
    for (const couche of [corps.haut, corps.bas]) {
      for (const action of couche.actions.values()) action.setEffectiveWeight(0)
      Object.assign(couche, { nom: '', clip: '', reste: null })
    }
  }

  function liberer(corps: Corps) {
    corps.chute?.liberer()
    corps.chute = null
    corps.pose = false
    corps.ennemi = corps.leve = corps.gisant = null
    corps.racine.visible = corps.plaies.visible = false
    corps.pres.boundingSphere!.radius = ENTIER
    arreter(corps)
    corps.ombre.position.set(0, 0, 0)
    corps.ombre.visible = true
    corps.decale.set(0, 0, 0)
    for (const [i, { os, rotation }] of corps.repos.entries()) (os.position.copy(corps.forme.places[i]!), os.quaternion.copy(rotation), os.scale.setScalar(1))
  }

  const angles = new THREE.Euler()
  /** Un tour dit dans les axes de la goule, porté dans ceux d'un os. */
  const dansLOs = (sortie: THREE.Quaternion, [x, y, z]: Triplet, os: string) => sortie.setFromEuler(angles.set(x, y, z)).multiply(axes.tour.get(os)!).premultiply(tour.copy(axes.tour.get(os)!).invert())

  function prendre(type: TypeEnnemi, id: number): Corps {
    const corps = choisir(reserve, morts, () => {
      const neuf = creerCorps()
      tous.push(neuf)
      scene.add(neuf.racine)
      return neuf
    })
    const siens = formes[type]
    const rang = rangApparence(apparus[type]++, siens.length * PAR_CORPS[type])
    corps.forme = siens[rang % siens.length]!
    corps.apparence = corps.forme.apparences[Math.floor(rang / siens.length)]!
    return animer(corps, type, id, id)
  }
  /** Ce corps devient cet ennemi, entier et debout ; `numero` : celui dont il tient sa taille et ses gestes. */
  function animer(corps: Corps, type: TypeEnnemi, id: number, numero: number): Corps {
    const { forme, apparence: { pres, loin } } = corps
    liberer(corps)
    Object.assign(corps.pres, { geometry: pres, material: forme.pres })
    Object.assign(corps.loin, { geometry: loin, material: forme.loin })
    corps.pres.skeleton.boneInverses = forme.inverses
    for (const { os, rotation } of corps.nus) rotation.copy(os.quaternion)
    const lui = { ...individu(numeroTire(numeroDePartie, numero)), ...(type === 'boss' && { taille: 1 }) } // déjà à la hauteur des portes
    const { tirage } = lui
    const cote = lui.miroir && type !== 'pecheur' ? '!' : ''
    const liste = REPERTOIRE[type]
    const [marche, course] = [parmi(tirage, liste.marche), parmi(tirage, liste.course)]
    Object.assign(corps, { type, individu: lui, secousses: ressorts(), vif: vie(), coups: [], sens: [0, 0, -1], sePlie: true, ennemi: id, allure: { vitesse: 0, immobile: 0 }, retard: 0, course, pressee: false, perdus: [], rampe: false, effondre: 0, relevee: null, geste: { nom: null, depuis: 0, cadence: 1 }, escalade: escalade() })
    corps.choix = { attente: liste.attente[0]! + cote, alerte: liste.alerte[0]! + cote, casse: liste.casse[0]!, marche: marche + cote, course: course + cote, brasEnMarche: (type === 'porteur' || type === 'dragon' ? 'base/signal' : marche) + cote, brasEnCourse: parmi(tirage, liste.brasEnCourse) + cote, grimpe: `echafaudeur/grimpe${cote}`, tombe: `echafaudeur/tombe${cote}`, balance: 'pecheur/balance', reprise: 'pecheur/reprise' }
    const pas = forme.repos.jambe * lui.taille
    corps.vitesses = { marche: vitesses.get(marche)! * pas, course: vitesses.get(course)! * pas }
    // Penché au hasard, celui qui va à quatre pattes aurait les mains sous le sol ou en l'air ; la tête du boss doit être où la partie la dit.
    dansLOs(corps.tenue.buste, type === 'echafaudeur' || type === 'chien' || type === 'boss' ? [0, 0, 0] : lui.buste, 'ventre')
    dansLOs(corps.tenue.tete, lui.tete, 'tete')
    corps.racine.scale.setScalar(lui.taille)
    corps.racine.visible = true
    for (const peau of [corps.pres, corps.loin, corps.plaies]) peau.position.set(0, 0, 0)
    debout.set(id, corps)
    return corps
  }

  const relire = (corps: Corps): PoseDOs[] => corps.repos.map(({ os }) => ({ position: os.position.clone(), rotation: os.quaternion.clone() }))
  const remettre = (corps: Corps, poses: PoseDOs[]) => corps.repos.forEach(({ os }, i) => (os.position.copy(poses[i]!.position), os.quaternion.copy(poses[i]!.rotation)))
  /** Le mort reprend vie, dans son corps, d'où il gît. */
  function ranimer(corps: Corps, { id, type, revenu, perdus, x, z, pieds }: EtatEnnemi, etat: Etat) {
    gisants.delete(revenu!)
    const de = seRetrouver(corps, { x, z, pieds }, Math.atan2(etat.joueur.x - x, etat.joueur.z - z))
    animer(corps, type, id, revenu!)
    if (perdus) perdre(corps, perdus, etat, false)
    lever(corps, de, LEVER)
  }
  /** Ses os sont tombés sans lui : il est ramené sous eux, tourné vers ce cap, et eux ne bougent pas. Rend leur pose. */
  function seRetrouver(corps: Corps, { x, z, pieds }: Pick<EtatEnnemi, 'x' | 'z' | 'pieds'>, cap: number) {
    const bassin = corps.os.get('bassin')!
    const la = bassin.getWorldPosition(new THREE.Vector3())
    const sens = bassin.getWorldQuaternion(new THREE.Quaternion())
    corps.racine.position.set(x, pieds, z)
    // Déjà tourné vers le joueur : sinon le corps couché pivoterait d'un coup.
    corps.cap = corps.racine.rotation.y = cap
    corps.racine.updateMatrixWorld(true)
    bassin.position.copy(bassin.parent!.worldToLocal(la))
    bassin.quaternion.copy(bassin.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(sens))
    return relire(corps)
  }
  /** Il se relève de cette pose, en tant de secondes. */
  function lever(corps: Corps, de: PoseDOs[], duree: number) {
    const { type, forme, individu: { miroir } } = corps
    corps.leve = { poser: seLever(de, forme.repos, axes, forme.places, miroir ? 'g' : 'd', corps.rampe ? 'rampe' : type === 'echafaudeur' ? 'quatre pattes' : 'debout'), vers: relire(corps), duree, reste: duree }
  }
  /** Renversé sans mourir : ses os tombent dans le monde commun, près de là où la partie le met, puis il se relève d'où il gît. Vrai tant qu'il est à terre. */
  function culbuter(corps: Corps, ennemi: EtatEnnemi, coup: Corps['coups'][number] | undefined, va: Triplet, etat: Etat, ecoule: number) {
    const { renverse } = ennemi
    if (couche({ renverse })) {
      if (!corps.chute) {
        const poussees = pousser(renverse === 'fauche' ? 'jambes' : null, coup ? coup.sens : dansSesAxes(va, corps.cap), coup ? coup.cote : 0)
        // Le souffle qui ne tue pas le couche sans l'envoyer au loin.
        if (renverse === 'souffle') for (const p of Object.values(poussees)) for (const axe of [0, 1, 2]) p[axe]! *= 0.5
        const vitesse = renverse === 'fauche' ? Math.min(corps.allure.vitesse, ELAN) : 0
        Object.assign(corps, { leve: null, effondre: 0, retard: 0, allure: { vitesse: 0, immobile: 0 }, secousses: ressorts(), vif: vie(), geste: { nom: null, depuis: 0, cadence: 1 } })
        tomber(corps, vitesse, poussees, etat, [])
      } else if (coup) corps.chute.reveiller(dansLeMonde(corps, pousser(coup.zone, coup.sens, coup.cote), 0.4))
      corps.chute!.attirer(ennemi, ecoule)
      corps.pose = false // la partie déplace encore sa racine
      return true
    }
    if (!corps.chute) return false
    poserLaChute(corps)
    const sien = proieDe(etat, ennemi)
    const de = seRetrouver(corps, ennemi, Math.atan2(sien.x - ennemi.x, sien.z - ennemi.z))
    corps.chute.liberer()
    Object.assign(corps, { chute: null, pose: false })
    corps.ombre.position.set(0, 0, 0)
    for (const peau of [corps.pres, corps.loin, corps.plaies]) peau.position.set(0, 0, 0)
    for (const [i, { os, rotation }] of corps.repos.entries()) (os.position.copy(corps.forme.places[i]!), os.quaternion.copy(rotation))
    for (const { os, rotation } of corps.nus) rotation.copy(os.quaternion)
    lever(corps, de, RENVERSE.leve)
    return false
  }
  /** Un mort couché là dès le début de la partie : il s'écroule avant qu'on le voie. */
  function coucher({ ennemi, type, x, z, pieds }: Gisant, etat: Etat) {
    const corps = prendre(type, ennemi)
    debout.delete(ennemi)
    gisants.set(ennemi, corps)
    corps.racine.position.set(x, pieds, z)
    corps.cap = corps.racine.rotation.y = 2.4 * ennemi
    tomber(corps, 0, pousser('buste', [0, 0, -1], 0, 'balle'), etat, [])
    for (let t = 0; t < 4 && !corps.chute!.figee; t += 1 / 30) monde.avancer(1 / 30, 'avance')
    poserLaChute(corps)
  }
  /** Ses membres tressaillent, de plus en plus fort : il va se relever. */
  function remuer(corps: Corps, eveil: number) {
    corps.chute?.liberer()
    corps.chute = null
    corps.pose = false
    /** Ce que `REMUE` tourne de cet os, plus ou moins fort. */
    const tressaillir = (os: THREE.Bone, rang: number, repos: THREE.Quaternion, secousse: number) => os.quaternion.copy(repos).multiply(tour.setFromEuler(angles.set(secousse, 0.4 * secousse, (rang % 2 ? 0.6 : -0.6) * secousse)))
    if (!corps.gisant) {
      const poses = relire(corps)
      const cotes = corps.repos.map(({ os }, i) => {
        const rang = REMUE.indexOf(os.name)
        if (rang < 0) return 0
        /** La hauteur de ce qui pend le plus bas à cet os. */
        const bas = (secousse: number) => {
          tressaillir(os, rang, poses[i]!.rotation, secousse).normalize()
          os.updateWorldMatrix(true, true)
          let y = Infinity
          os.traverse((o) => (y = Math.min(y, vecteur.setFromMatrixPosition(o.matrixWorld).y)))
          return y
        }
        const cote = bas(0.5) < bas(-0.5) ? -1 : 1
        os.quaternion.copy(poses[i]!.rotation)
        return cote
      })
      corps.gisant = { poses, cotes }
    }
    const [t, fort] = [eveil * PAS, Math.min(1, eveil / enPas(EVEIL))]
    for (const [i, { os }] of corps.repos.entries()) {
      const rang = REMUE.indexOf(os.name)
      if (rang < 0) continue
      const secousse = corps.gisant.cotes[i]! * (0.15 + 0.4 * fort) * Math.max(0, Math.sin(t * (4 + rang) + 1.7 * rang)) ** 3
      tressaillir(os, rang, corps.gisant.poses[i]!.rotation, secousse)
    }
  }

  /** Une brute passe de sa course à la course de goule du même rang, ou en revient. */
  function presser(corps: Corps) {
    corps.pressee = !corps.pressee
    const course = corps.pressee ? REPERTOIRE.goule.course[REPERTOIRE.brute.course.indexOf(corps.course)]! : corps.course
    corps.choix.course = course + (corps.individu.miroir ? '!' : '')
    corps.vitesses.course = vitesses.get(course)! * corps.forme.repos.jambe * corps.individu.taille
  }

  /** La sprinteuse passe un petit trou à quatre pattes, avec les mouvements de l'échafaudeur, et se relève de l'autre côté ; celui qui rampe ne se relève plus. */
  function baisser(corps: Corps, elle: boolean, comme: 'echafaudeur' | 'rampe' = 'echafaudeur') {
    if (elle === (corps.relevee !== null)) return
    if (corps.relevee) {
      // Le geste commencé en bas va à son bout.
      const { signal, frappe, touche } = corps.choix as Record<string, string>
      Object.assign(corps, { choix: { ...corps.relevee.choix, signal, frappe, touche }, vitesses: corps.relevee.vitesses, relevee: null })
      return
    }
    corps.relevee = { choix: corps.choix, vitesses: corps.vitesses }
    const cote = corps.individu.miroir ? '!' : ''
    const [course, pas] = [`${comme}/course${cote}`, vitesses.get(`${comme}/course`)! * corps.forme.repos.jambe * corps.individu.taille]
    corps.choix = { ...corps.choix, attente: `${comme}/attente${cote}`, ...(comme === 'rampe' && { alerte: `rampe/alerte${cote}` }), marche: course, course, brasEnMarche: course, brasEnCourse: course }
    corps.vitesses = { marche: pas, course: pas }
  }

  /** Le filet du pêcheur est là : la même peau, d'autres triangles. */
  function porter({ pres, loin }: Corps, ou: Porte) {
    for (const peau of [pres, loin]) peau.geometry = (peau.geometry.userData.portes as Record<Porte, THREE.BufferGeometry> | undefined)?.[ou] ?? peau.geometry
  }

  /** Un nouveau coup, ou une nouvelle secousse, d'un côté ou de l'autre. */
  function tirerGeste({ type: sien, relevee: elleSeBaisse, perdus, rampe: aTerre, individu: { tirage }, choix }: Corps, geste: string) {
    const siens: { coups: string[][]; touche: string[] } = aTerre ? A_TERRE : REPERTOIRE[elleSeBaisse ? 'echafaudeur' : sien]
    const cote = tirage() < 0.5 && sien !== 'pecheur' ? '!' : ''
    const manque = perdus.find((m) => m.startsWith('bras'))
    if (geste === 'signal' || geste === 'frappe') {
      const [signal, frappe] = parmi(tirage, siens.coups) as [string, string]
      // Un bras en moins, c'est l'autre qui frappe.
      const sens = manque ? (manque.endsWith(brasDe(signal)) ? '!' : '') : cote
      Object.assign(choix, { signal: signal + sens, frappe: frappe + sens })
    }
    if (geste === 'touche') choix.touche = parmi(tirage, siens.touche) + cote
  }
  /** Le mouvement d'une couche pour ce geste : dans une allure, les bras ont le leur. */
  const clipDe = ({ choix }: Corps, { part }: Couche, geste: string) => choix[part === 'haut' && geste === 'course' ? 'brasEnCourse' : part === 'haut' && geste === 'marche' ? 'brasEnMarche' : geste]!

  /** L'instant où entrer dans ce mouvement : dans une marche ou une course, là où les jambes en sont de leur pas, ou à une part du pas propre à chacune, sans quoi la horde courrait au pas cadencé ; sinon au début. */
  function foulee({ bas, individu: { phase } }: Corps, geste: string, clip: string) {
    if (!ALLURES.includes(geste)) return 0
    const pas = bas.actions.get(bas.clip)
    const part = pas && ALLURES.includes(bas.nom) ? pas.time / pas.getClip().duration : phase
    return part * clips.get(clip)!.duree
  }

  /** Sans fondu du signal à la frappe, qui commence dans la pose où il finit : le coup tombe à l'instant dit. */
  const fonduVers = (couche: Couche, nom: string) => (couche.nom === 'signal' && nom === 'frappe' ? 0 : FONDU)

  /** Le mouvement d'une couche, relié à ses os la première fois qu'elle le joue. */
  function action({ mixer }: Corps, { actions, part }: Couche, clip: string) {
    let trouvee = actions.get(clip)
    if (!trouvee) {
      trouvee = mixer.clipAction(clips.get(clip)![part]).setEffectiveWeight(0)
      if (!/(attente|marche|course|grimpe|tombe)/.test(clip)) Object.assign(trouvee.setLoop(THREE.LoopOnce, 1), { clampWhenFinished: true })
      actions.set(clip, trouvee)
    }
    return trouvee
  }

  function jouer(corps: Corps, couche: Couche, nom: string, clip: string, cadence: number, depuis = 0, fondu = FONDU) {
    const elle = action(corps, couche, clip)
    elle.timeScale = cadence
    // Touchée en rafale, la secousse finie repart du début : elle ne reste pas figée. Un signal fini, lui, attend son coup.
    if (couche.nom === nom && couche.clip === clip && !(nom === 'touche' && elle.paused)) return
    elle.reset().play().time = depuis
    couche.reste = couche.nom ? fondu : 0
    Object.assign(couche, { nom, clip })
  }

  /** Avance le fondu : le mouvement en cours prend la place des autres, d'où qu'ils en soient de leur propre fondu. */
  function fondre(couche: Couche, ecoule: number) {
    if (couche.reste === null) return
    const part = couche.reste > ecoule ? ecoule / couche.reste : 1
    for (const [clip, action] of couche.actions) {
      if (clip === couche.clip) action.setEffectiveWeight(action.weight + (1 - action.weight) * part)
      else if (part === 1) action.stop().setEffectiveWeight(0)
      else action.setEffectiveWeight(action.weight * (1 - part))
    }
    couche.reste = part === 1 ? null : couche.reste - ecoule
  }

  /** Le coup qui compte le plus parmi ceux d'un même tir : à la tête s'il y en a un, sinon là où il en est tombé le plus. */
  const leCoup = (coups: Corps['coups']) => {
    const combien = (zone: Zone) => (zone === 'tete' ? Infinity : coups.filter((c) => c.zone === zone).length)
    return coups.reduce<Corps['coups'][number] | undefined>((pire, c) => (pire && combien(pire.zone) >= combien(c.zone) ? pire : c), undefined)
  }
  /** Un sens de la carte, vu de dessus et dans les axes d'un ennemi tourné vers ce cap, de longueur 1. */
  function dansSesAxes([x, , z]: Triplet, cap: number): Triplet {
    const l = Math.hypot(x, z)
    return l < 1e-6 ? [0, 0, -1] : [(x * Math.cos(cap) - z * Math.sin(cap)) / l, 0, (x * Math.sin(cap) + z * Math.cos(cap)) / l]
  }

  const [secousse, contraire, DROIT] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()]
  /** Les repères que les mouvements ont tournés mènent les os, chacun à sa façon de se tenir, les coups reçus par-dessus, puis ce qui la rend vivante. */
  function tenir({ os, buste, regard, tenue, forme, secousses, vif: { libre, penche, regard: yeux }, relevee: elleSeBaisse }: Corps) {
    const bassin = os.get('bassin')!
    bassin.position.copy(buste.position).multiplyScalar(forme.repos.jambe).add(forme.repos.place.get('bassin')!)
    // Le bassin tourne sans emmener les jambes, qui portent.
    secousse.setFromEuler(angles.set(0, secousses.bassin.angle[1] * libre, 0))
    tour.copy(bassin.quaternion).invert().multiply(contraire.copy(secousse).invert()).multiply(bassin.quaternion)
    for (const cuisse of ['cuisse_g', 'cuisse_d']) os.get(cuisse)!.quaternion.premultiply(tour)
    bassin.quaternion.premultiply(secousse)
    os.get('ventre')!.quaternion.copy(bassin.quaternion).invert().multiply(secousse.setFromEuler(angles.set(...secousses.buste.angle))).multiply(buste.quaternion).multiply(elleSeBaisse ? DROIT : tenue.buste)
    os.get('tete')!.quaternion.copy(regard.quaternion).multiply(dansLOs(secousse, secousses.tete.angle, 'tete')).multiply(dansLOs(secousse, [yeux[1] * libre, yeux[0] * libre, 0], 'tete')).multiply(tenue.tete)
    for (const cote of ['g', 'd'] as const) os.get(`bras_${cote}`)!.quaternion.premultiply(dansLOs(secousse, secousses[`bras_${cote}`].angle.map((v) => v * libre) as Triplet, `epaule_${cote}`))
    // Tout le corps penche autour de ses pieds.
    secousse.setFromEuler(angles.set(penche[0] * libre, 0, penche[1] * libre))
    bassin.position.applyQuaternion(secousse)
    bassin.quaternion.premultiply(secousse)
  }

  const [vecteur, tour, parentDuTour] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Quaternion()]
  /** Le monde où tombent les morts et les débris : le décor, et ce qui s'y dresse en ce moment. */
  const monde = mondeDe(decor)
  monde.vider()

  /** Ce qui se grimpe : le décor droit, et ce qui s'y dresse. */
  const droits = (decor.paves as Pave[]).filter((p) => !p.pente && !p.penteNord)
  const volumes = (etat: Etat): Volume[] => [...droits, ...etat.emplacements.filter((e) => e.solidite > 0).map((e) => e.volume)]

  /** Ce qui a déjà été coupé : quelques membres, sur quelques corps. Gardé, car deux corps en partagent les données. */
  const [attachees, coupees, chairs] = [new Map<string, ReturnType<typeof couper>>(), new Map<string, THREE.BufferGeometry>(), new Map<string, THREE.BufferGeometry>()]
  const garder = <V>(table: Map<string, V>, cle: string, faire: () => V) => table.get(cle) ?? table.set(cle, faire()).get(cle)!
  /** Le corps perd ces membres : la même peau, attachée autrement, et la chair à vif ; `ouvert` : le ventre aussi. */
  function arracher({ forme, pres, loin, plaies }: Corps, coupes: Coupe[], ouvert = false) {
    const quoi = coupes.join()
    for (const [sorte, peau] of [['pres', pres], ['loin', loin]] as const) {
      const entiere = peau.geometry
      peau.geometry = garder(coupees, `${entiere.uuid} ${quoi}`, () => {
        const coupee = new THREE.BufferGeometry().setIndex(entiere.getIndex())
        for (const [nom, valeurs] of Object.entries({ ...entiere.attributes, ...garder(attachees, `${forme.nom} ${sorte} ${quoi}`, () => couper(forme.fendus[sorte], coupes)) })) coupee.setAttribute(nom, valeurs)
        return coupee
      })
    }
    Object.assign(plaies, { geometry: garder(chairs, `${forme.nom} ${quoi} ${ouvert}`, () => forme.chair(coupes, ouvert)), material: forme.pres, visible: true })
    pres.boundingSphere!.radius = EN_MORCEAUX
  }

  /** Vivant, il vient de perdre ces membres : ils tombent à côté de lui, et il finit à terre s'il lui manque une jambe. `tombent` : faux pour un revenant, qui les a perdus dans son autre vie. */
  function perdre(corps: Corps, perdus: readonly Membre[], etat: Etat, tombent = true) {
    corps.racine.updateMatrixWorld(true)
    // Le pêcheur ne lancera plus : le filet qu'il porte encore tombe à ses pieds.
    if (corps.type === 'pecheur' && !corps.perdus.length) {
      const id = corps.ennemi!
      porter(corps, 'rien')
      if (tombent && !auSol.has(id) && ![...enVol.values()].some((f) => f.ennemi === id)) auPied(Object.assign(prendreFilet(id, id), { sens: [0, -1, 0] }), corps.os.get('main_g')!.getWorldPosition(vecteur).toArray(), false, etat)
    }
    const neufs = perdus.filter((m) => !corps.perdus.includes(m))
    corps.perdus = perdus
    arracher(corps, [...perdus])
    // Le dernier coup l'emporte vers où il allait ; sans lui, vers l'arrière.
    const [x, , z] = corps.sens
    for (const membre of neufs) {
      if (!tombent) {
        corps.os.get(membre)!.scale.setScalar(1e-4)
        continue
      }
      const seul = detacherMembre(corps.pres, corps.forme.fendus.pres, corps.plaies, membre, vecteur.set(x * Math.cos(corps.cap) + z * Math.sin(corps.cap), 0, z * Math.cos(corps.cap) - x * Math.sin(corps.cap)), corps.forme.pres)
      seul.feuille.renderOrder = APRES_LES_TACHES
      scene.add(seul.feuille)
      auSolSeuls.push({ feuille: seul.feuille, avancer: lacher(seul, solSous) })
      // Ce qui y pend encore se réduit à un point : seule reste la chair à vif, du côté du corps.
      corps.os.get(membre)!.scale.setScalar(1e-4)
    }
    if (!rampe(corps) || corps.rampe) return
    baisser(corps, false)
    corps.rampe = true
    corps.effondre = EFFONDRE
    baisser(corps, true, 'rampe')
  }
  /** Fige le plus ancien mort ou morceau qui ne bouge plus, s'il y en a assez : un seul par image, sans à-coup. */
  function figer() {
    // Un corps vu avec tout son détail attend : on le verrait en changer.
    const rang = morts.length > DERNIERS_MORTS ? morts.findIndex((corps) => corps.chute?.figee !== false && !corps.pres.visible) : -1
    if (rang >= 0) {
      const [corps] = morts.splice(rang, 1) as [Corps]
      const { loin, plaies, racine, ombre, forme } = corps
      racine.updateMatrixWorld(true)
      const effacer = figes.garder([{ maillage: loin }, ...(plaies.visible ? [{ maillage: plaies, creux: forme.creuxDeLoin }] : [])], figees.get(forme.loin)!, loin.getWorldPosition(vecteur).clone(), ombre, camera.position)
      corps.chute?.abandonner(effacer) // il porte encore ceux qui sont tombés sur lui
      corps.chute = null
      liberer(corps)
      return
    }
    const seul = auSolSeuls.length > MORCEAUX_AU_SOL ? auSolSeuls.findIndex(({ avancer }) => !avancer) : -1
    if (seul < 0) return
    const [{ feuille }] = auSolSeuls.splice(seul, 1) as [(typeof auSolSeuls)[number]]
    feuille.updateMatrixWorld(true)
    figes.garder([{ maillage: feuille }], figees.get(feuille.material as THREE.Material)!, feuille.position, null, camera.position)
    oterDuSol(feuille)
  }
  /** Ce qui tombe d'un ventre ouvert, et où va le coup qui l'a ouvert. */
  function vider(corps: Corps, [x, , z]: Triplet, ennemi: number) {
    const feuille = new THREE.Mesh(tas[ennemi % tas.length]!, corps.forme.pres)
    corps.os.get('ventre')!.getWorldPosition(feuille.position)
    feuille.renderOrder = APRES_LES_TACHES
    scene.add(feuille)
    auSolSeuls.push({ feuille, avancer: lacher({ feuille, face: new THREE.Vector3(0, ennemi % 2 ? 1 : -1, 0), vers: new THREE.Vector3(x, 0, z) }, solSous) })
  }
  function oterDuSol(feuille: THREE.Mesh) {
    scene.remove(feuille)
    if (!tas.includes(feuille.geometry)) feuille.geometry.dispose() // les tas partagent la leur
  }

  /** Ces poussées, dites dans ses axes et à la taille d'une goule moyenne, dans ceux de la carte et à la sienne. */
  const dansLeMonde = (corps: Corps, poussees: Record<string, Triplet>, part = 1) => Object.fromEntries(Object.entries(poussees).map(([os, v]) => [os, vecteur.set(...v).multiplyScalar(part * corps.individu.taille).applyAxisAngle(HAUT, corps.cap).toArray() as Triplet]))
  /** Seuls ses os tombent, dans le monde commun ; sa racine reste où il est mort. `vitesse` : celle de sa course, qu'il garde en tombant ; `poussees`, dans ses axes ; `coupes` : ce qui n'y tient plus. */
  function tomber(corps: Corps, vitesse: number, poussees: Record<string, Triplet>, etat: Etat, coupes: string[]) {
    corps.racine.updateMatrixWorld(true)
    const { description } = corps.forme
    const poses: Record<string, Pose> = {}
    for (const { os: nom } of description.corps) {
      const os = corps.os.get(nom)!
      poses[nom] = { position: os.getWorldPosition(vecteur).toArray(), rotation: os.getWorldQuaternion(tour).multiply(parentDuTour.copy(axes.tour.get(nom)!).invert()).toArray() as Pose['rotation'] }
    }
    monde.accorder(etat)
    corps.chute = monde.tomber(
      aLaTaille({ ...description, articulations: description.articulations.filter(({ os }) => !coupes.includes(os)) }, corps.individu.taille),
      poses, vecteur.set(0, 0, vitesse).applyAxisAngle(HAUT, corps.cap).toArray(), dansLeMonde(corps, poussees),
    )
    arreter(corps)
  }

  /** Une explosion renvoie en l'air les derniers morts, ceux qui ont encore leurs os ; ceux qu'elle vient de tuer ont déjà leur élan, et celui qui va se relever n'est qu'ébranlé par ses voisins. */
  function soulever(point: Triplet, rayon: number) {
    const souleves = morts.filter(({ chute }) => {
      if (!chute || chute.temps < 0.1) return false
      const { x, y, z } = chute.corps.get('bassin')!.translation()
      return Math.hypot(x - point[0], y - point[1], z - point[2]) < 1.2 * rayon && monde.libre([point[0], point[1] + 0.3, point[2]], [x, y + 0.2, z])
    })
    for (const corps of souleves) {
      corps.chute!.reveiller(Object.fromEntries([...corps.chute!.corps].map(([os, c]) => {
        const { x, y, z } = c.translation()
        vecteur.set(x - point[0], 0, z - point[2])
        // Chaque membre à sa distance : le corps se tord en l'air.
        const force = SOULEVE * Math.max(0.1, 1 - Math.hypot(vecteur.x, y - point[1], vecteur.z) / (1.2 * rayon))
        vecteur.setLength(force).setY(0.8 * force)
        return [os, vecteur.toArray() as Triplet]
      })))
      corps.pose = false
      // Retombé sur les autres, il se fige après eux : l'inverse les laisserait en l'air.
      morts.push(...morts.splice(morts.indexOf(corps), 1))
    }
  }

  function poserLaChute(corps: Corps) {
    for (const [nom, solide] of corps.chute!.corps) {
      const os = corps.os.get(nom)!
      const parent = os.parent!
      tour.copy(solide.rotation()).multiply(axes.tour.get(nom)!)
      os.quaternion.copy(parent.getWorldQuaternion(parentDuTour).invert().multiply(tour))
      os.position.copy(parent.worldToLocal(vecteur.copy(solide.translation())))
    }
    const { x, y, z } = corps.racine.worldToLocal(vecteur.copy(corps.chute!.corps.get('ventre')!.translation()))
    corps.ombre.position.set(x, y < -0.1 ? y - 0.1 : 0, z) // tombé plus bas que ses pieds, son ombre le suit
    // La peau suit ses os où que soit son maillage : le déplacer ne change que le lieu dont il prend la lumière, et la boule qui dit s'il est à l'écran.
    for (const peau of [corps.pres, corps.loin, corps.plaies]) peau.position.copy(peau.parent!.worldToLocal(corps.racine.localToWorld(vecteur.set(x, y - 1, z))))
  }

  const [main, tire] = [new THREE.Vector3(), new THREE.Vector3()]
  /** Montre un filet là où est son cœur, et sa corde, qui pend de `mou` mètres, jusqu'à la main de qui le tient. */
  function montrer({ toile, peau, corde, pendre }: Filet, tenu: Corps | undefined, mou: number) {
    peau.visible = true
    peau.position.copy(toile.coeur)
    corde.visible = tenu !== undefined
    if (!tenu) return
    corde.position.copy(toile.coeur)
    pendre(toile.coeur, tenu.os.get('main_d')!.getWorldPosition(main), mou)
  }
  /** Qui tient la corde de ce filet : mort, ou un membre en moins, il l'a lâchée. */
  function pecheurDe(ennemi: number) {
    const lui = debout.get(ennemi)
    return lui?.perdus.length ? undefined : lui
  }
  function dessinerFilets(etat: Etat, part: number, ecoule: number) {
    // Entre ses deux derniers pas, comme ce qui l'entoure.
    const retard = (1 - part) * FILET.vitesse * PAS
    for (const { id, position, sens, rayon } of etat.filets) {
      const filet = enVol.get(id)
      if (!filet) continue
      filet.age += ecoule
      Object.assign(filet, { sens, rayon })
      const lui = pecheurDe(filet.ennemi)
      filet.toile.voler(position.map((v, i) => v - sens[i]! * retard) as Triplet, sens, rayon, filet.age, Math.min(etat.joueur.pieds, filet.pieds))
      montrer(filet, lui, 0.3)
    }
    // Une barricade qui tombe, un bidon qui explose : ce qui y était accroché retombe.
    const debouts = etat.emplacements.filter((e) => e.solidite > 0).length + etat.bidons.filter((b) => b.etat !== 'explose').length
    if (debouts !== dresses) for (const la of auSol.values()) if (!la.tient) (la.boites = boitesAutour(la.filet.toile.coeur.toArray(), etat)), la.filet.toile.reveiller()
    dresses = debouts
    for (const [ennemi, la] of auSol) {
      if (la.tient && etat.entrave) continue // sur le joueur, pas encore au sol
      if (la.tient) {
        // Il s'en défait : le filet lui tombe aux pieds.
        Object.assign(la.filet, { sens: [0, -1, 0], rayon: FILET.rayon[1] })
        auPied(la.filet, [etat.joueur.x, etat.joueur.pieds + HAUTEUR_JOUEUR / 2, etat.joueur.z], false, etat)
      }
      const { filet, de, debut, vu } = auSol.get(ennemi)!
      const lui = pecheurDe(ennemi)
      const fait = lui?.geste.nom === 'reprise' ? Math.min(1, (lui.geste.depuis - debut) / Math.max(RAMENE - debut, 1e-6)) : 0
      if (fait === 1) {
        auSol.delete(ennemi)
        rendre(filet)
        continue
      }
      const avance = fait ** 1.5 // la corde se tend d'abord
      const { coeur } = filet.toile
      if (coeur.distanceTo(vu) > 1) Object.assign(auSol.get(ennemi)!, { boites: boitesAutour(coeur.toArray(), etat), vu: coeur.clone() })
      if (lui && avance > 0.02) {
        // Par terre jusqu'à ses pieds, puis à sa main.
        lui.os.get('main_d')!.getWorldPosition(main)
        const monte = Math.max(0, (avance - RAMASSE) / (1 - RAMASSE))
        tire.set(de.x + (main.x - de.x) * avance, coeur.y + 0.6, de.z + (main.z - de.z) * avance)
        const par = (dessous(auSol.get(ennemi)!.boites, tire) ?? lui.racine.position.y) + 0.08
        tire.y = par + (main.y - par) * monte ** 2
        filet.toile.tomber(ecoule, auSol.get(ennemi)!.boites, tire, 1 - (1 - POIGNEE) * monte)
      } else filet.toile.tomber(ecoule, auSol.get(ennemi)!.boites, null)
      montrer(filet, lui, 0.3 * (1 - fait))
    }
  }

  /** La chaîne du boss : elle tourne au bout de son bras, file jusqu'au crochet, se tend sur le joueur, et lui revient. */
  function dessinerGrappin(avant: ImageDuJeu['avant'], etat: Etat, part: number, ecoule: number) {
    const la = grappinDe(etat)
    const lui = [...debout.values()].find(({ type }) => type === 'boss')
    grappin.visible = false
    if (!lui) return
    lui.os.get('main_d')!.getWorldPosition(main)
    let mou = 0
    if (la) {
      // Entre ses deux derniers pas, comme ce qui l'entoure.
      crochet.set(...la.bout)
      if (la.etape === 'vol') {
        vecteur.set(...la.de).sub(crochet)
        crochet.addScaledVector(vecteur, Math.min(1, ((1 - part) * GRAPPIN.vitesse * PAS) / (vecteur.length() || 1)))
        // La partie le lance du milieu du corps, derrière la main : il n'en sort qu'une fois qu'il l'a dépassée.
        if (vecteur.dot(main) <= vecteur.dot(crochet)) crochet.copy(main)
        mou = 0.25
      } else if (!la.autre) crochet.add(vecteur.set(avant.joueur.x - etat.joueur.x, avant.joueur.pieds - etat.joueur.pieds, avant.joueur.z - etat.joueur.z).multiplyScalar(1 - part))
      revient = REVIENT
    } else if (lui.geste.nom === 'balance') {
      // De plus en plus vite ; le joueur mort, il n'est jamais lancé et garde son allure.
      const depuis = Math.min(lui.geste.depuis, GRAPPIN.balance)
      const angle = 2 * Math.PI * ((1 + depuis) * depuis + (1 + 2 * depuis) * (lui.geste.depuis - depuis))
      const [sin, cos] = [Math.sin(lui.cap), Math.cos(lui.cap)]
      crochet.set(sin * Math.sin(angle) * TOURNOIE - cos * ECARTE, -Math.cos(angle) * TOURNOIE, cos * Math.sin(angle) * TOURNOIE + sin * ECARTE).add(main)
      revient = 0
    } else if (revient > 0) {
      crochet.lerp(main, Math.min(1, ecoule / revient))
      revient -= ecoule
      mou = 0.4
    } else return
    grappin.visible = true
    grappin.position.copy(main)
    chaine.tendre(main, crochet, mou)
  }

  /** Donne tout leur détail aux corps les plus proches, la version de loin aux autres. */
  function detailler() {
    for (const corps of tous) {
      corps.eloignement = corps.racine.visible ? corps.racine.position.distanceToSquared(camera.position) : Infinity
      corps.pres.visible = false
    }
    for (let i = 0; i < DE_PRES; i++) {
      let proche: Corps | undefined
      for (const corps of tous) if (!corps.pres.visible && corps.eloignement < (proche?.eloignement ?? PRES * PRES)) proche = corps
      if (proche) proche.pres.visible = true
    }
    for (const corps of tous) corps.loin.visible = !corps.pres.visible
  }

  return {
    remplace: ['ennemis', 'filets', 'grappin'],

    image({ avant, etat, part, ecoule, regarde }: ImageDuJeu) {
      images++
      coequipiers?.image(etat, ecoule, camera.position, regarde ?? null)
      if (etat.lagune) allies?.image(etat.lagune, ecoule, camera.position)
      if (etat.sanctuaire) survivants?.image(etat.sanctuaire, avecLui, etat.ennemis, ecoule, camera.position)
      for (const gisant of etat.gisants) if (gisant.ennemi < 0 && !gisants.has(gisant.ennemi)) coucher(gisant, etat)
      // Replongée, une goule aquatique quitte les ennemis sans mourir : son corps restait planté sur le ponton (porteur, 2026-12-31).
      // Un mort, lui, attend que son événement le couche : il quitte les ennemis un peu avant.
      for (const [id, corps] of debout) {
        const partis = etat.ennemis.some((e) => e.id === id) ? 0 : (absents.get(id) ?? 0) + 1
        if (!partis) absents.delete(id)
        else if (partis < 10) absents.set(id, partis)
        else (debout.delete(id), absents.delete(id), liberer(corps))
      }
      const joueurs = [etat.joueur, ...etat.equipiers.filter((e) => e.present && e.chute?.etape !== 'mort').map((e) => e.joueur)].map((j) => ({ x: j.x, y: j.pieds + j.yeux, z: j.z }))
      for (const [rang, ennemi] of etat.ennemis.entries()) {
        const gisait = ennemi.revenu === undefined || debout.has(ennemi.id) ? undefined : gisants.get(ennemi.revenu)
        const deja = debout.get(ennemi.id) // lu avant de le ranimer : même loin, sa première image compte
        if (gisait) ranimer(gisait, ennemi, etat)
        const corps = gisait ?? deja ?? prendre(ennemi.type, ennemi.id)
        const d = avant.ennemis.find((a) => a.id === ennemi.id)
        const a = d ?? ennemi
        corps.racine.position.set(a.x + (ennemi.x - a.x) * part, a.pieds + (ennemi.pieds - a.pieds) * part, a.z + (ennemi.z - a.z) * part)
        const { x, y, z } = corps.racine.position
        corps.racine.position.add(corps.decale)
        if (ecoule === 0) continue // en pause, rien ne bouge
        const coup = leCoup(corps.coups)
        if (coup) {
          // À terre, elle ne plie plus sur ses jambes, et sa tête n'a pas où plonger.
          secouer(corps.secousses, corps.rampe ? 'brute' : corps.type, corps.rampe && coup.zone === 'jambes' ? 'buste' : coup.zone, coup.sens, coup.cote)
          corps.sens = coup.sens
          corps.sePlie = coup.zone === 'buste'
          corps.coups.length = 0
        }
        if (ennemi.perdus && ennemi.perdus.length > corps.perdus.length) perdre(corps, ennemi.perdus, etat)
        if (corps.type === 'brute' && !corps.rampe && corps.allure.vitesse > PRESSEE !== corps.pressee && (corps.allure.vitesse > PRESSEE || corps.allure.vitesse < CALMEE)) presser(corps)
        if (corps.type === 'sprinteuse' && !corps.rampe) baisser(corps, ennemi.passage === 'trou')
        // Ce qu'elle fait, tiré de ce qu'elle parcourt : la partie ne dit ni son cap ni son allure.
        const [dx, dz] = [ennemi.x - a.x, ennemi.z - a.z]
        if (culbuter(corps, ennemi, coup, [dx, 0, dz], etat, ecoule)) continue
        const subi = !ennemi.sonne ? 0 : dx * Math.sin(corps.cap) + dz * Math.cos(corps.cap) < 0 ? -1 : 1
        let geste = allure(corps.allure, { dx, dz, signal: ennemi.signal, touche: ennemi.touche && corps.sePlie, casse: ennemi.vise !== null, subi }, ecoule, corps.vitesses, corps.type === 'brute' && !corps.rampe)
        if (ennemi.plaques) {
          for (const peau of [corps.pres, corps.loin]) peau.geometry = neGarder(peau.geometry, ennemi.plaques)
          // La partie dit vers où il est tourné : le côté qu'un tir touche en dépend.
          geste.cap = ennemi.cap!
          if (geste.nom === 'signal') geste.cadence = PAS_SIGNAL / enPas(BOSS.signal)
          if (images % BOUSCULE === 0 && corps.allure.vitesse > 1)
            for (const autre of etat.ennemis) {
              const [dx, dz] = [autre.x - ennemi.x, autre.z - ennemi.z]
              const lui = debout.get(autre.id)
              if (lui && autre !== ennemi && Math.abs(autre.pieds - ennemi.pieds) < 1 && Math.hypot(dx, dz) < TYPES.boss.rayon + TYPES[autre.type].rayon) secouer(lui.secousses, autre.type, 'buste', dansSesAxes([dx, 0, dz], lui.cap), 0)
            }
        }
        if (corps.type === 'pecheur' || corps.type === 'boss') {
          const { nom, depuis, cadence } = corps.geste
          // Le boss lance son grappin comme le pêcheur son filet, puis tire sur la chaîne.
          const leBoss = corps.type === 'boss'
          const lance = leBoss && grappinDe(etat) !== null
          const sien = lance ? 'reprise' : ennemi.geste === 'grappin' ? 'balance' : (ennemi.geste ?? null)
          const tire = lance || auSol.get(ennemi.id)?.tient ? PRIS.tient : cadence === 1 ? 1 : PRIS.libre
          corps.geste = nom === sien ? { nom, depuis: depuis + tire * ecoule, cadence: tire } : { nom: sien, depuis: 0, cadence: 1 }
          const auSien = corps.geste.nom && auFilet(corps.geste.nom, corps.geste.depuis, leBoss ? GRAPPIN.balance : FILET.balance)
          if (!leBoss) porter(corps, auSien ? auSien.filet : 'epaule')
          // Au contact, il frappe avant de reprendre sa corde.
          const frappe = corps.haut.nom === 'frappe' && !corps.haut.actions.get(corps.haut.clip)!.paused
          if (auSien && !ennemi.signal && !frappe) {
            // Il recule sans quitter le joueur des yeux : ses jambes marchent à l'envers.
            const vers = proieDe(etat, ennemi)
            const recule = (ennemi.x - a.x) * (vers.x - ennemi.x) + (ennemi.z - a.z) * (vers.z - ennemi.z) < 0
            geste = { nom: auSien.nom, cadence: auSien.cadence * corps.geste.cadence, depuis: auSien.depuis, jambes: geste.jambes && { ...geste.jambes, cadence: geste.jambes.cadence * (recule ? -1 : 1) }, presse: true, cap: leBoss ? geste.cap : 'joueur' }
          }
        }
        // La chaîne rompue ou retombée, il laisse là son geste, ralenti : sinon ses bras le finiraient au ralenti.
        if (corps.type === 'boss' && !corps.geste.nom && corps.haut.nom === 'reprise') geste.presse = true
        const auMur = ennemi.passage === 'grimpe' && d ? grimper(corps.escalade, [x, y, z], [ennemi.x - a.x, ennemi.pieds - a.pieds, ennemi.z - a.z], ennemi.touche, volumes(etat)) : null
        if (!ennemi.passage) corps.escalade = escalade()
        const [versX, versZ] = corps.escalade.vers
        if (auMur) geste = { nom: auMur.nom, cadence: auMur.nom === 'tombe' ? 1 : auMur.vitesse / (vitesses.get('echafaudeur/grimpe')! * corps.forme.repos.jambe * corps.individu.taille), jambes: null, presse: true, cap: corps.escalade.trouve ? Math.atan2(versX, versZ) : null }
        const approche = auMur && auMur.distance !== null ? Math.min(RAPPROCHE, Math.max(RECULE, auMur.distance - corps.forme.mur * corps.individu.taille)) : 0
        corps.decale.lerp(vecteur.set(versX * approche, 0, versZ * approche), 1 - Math.exp(-10 * ecoule))
        corps.racine.position.set(x, y, z).add(corps.decale)
        corps.ombre.visible = !auMur
        const sien = proieDe(etat, ennemi)
        const cible = geste.cap === 'joueur' || !d ? Math.atan2(sien.x - ennemi.x, sien.z - ennemi.z) : (geste.cap ?? corps.cap)
        const ecart = Math.atan2(Math.sin(cible - corps.cap), Math.cos(cible - corps.cap))
        // Se relevant, il garde celui qu'il avait : ses pieds et ses mains, posés, tourneraient avec lui.
        if (!corps.leve) corps.cap = deja ? corps.cap + ecart * (1 - Math.exp(-10 * ecoule)) : cible
        corps.racine.rotation.y = corps.cap
        // Un geste joué une fois va à son bout avant de rendre la main.
        const { haut, bas } = corps
        const fondu = corps.effondre > 0 ? EFFONDRE : FONDU
        corps.effondre -= ecoule
        const enCours = haut.actions.get(haut.clip)
        const occupe = enCours !== undefined && enCours.loop === THREE.LoopOnce && !enCours.paused && haut.nom !== 'signal'
        if (geste.jambes) {
          const clip = corps.choix[geste.jambes.nom]!
          jouer(corps, bas, geste.jambes.nom, clip, geste.jambes.cadence, foulee(corps, geste.jambes.nom, clip), fondu)
        }
        if (!occupe || geste.presse) {
          if ((geste.nom === 'signal' || geste.nom === 'touche') && (haut.nom !== geste.nom || (geste.nom === 'touche' && !occupe))) tirerGeste(corps, geste.nom)
          const clip = clipDe(corps, haut, geste.nom)
          // Les bras vont au rythme des jambes, même quand leur mouvement vient d'une autre allure.
          const cadence = geste.jambes && geste.nom === geste.jambes.nom ? (geste.cadence * clips.get(clip)!.duree) / clips.get(corps.choix[geste.nom]!)!.duree : geste.cadence
          jouer(corps, haut, geste.nom, clip, cadence, geste.depuis ?? foulee(corps, geste.nom, clip), fondu)
        }
        if (!geste.jambes) {
          const { timeScale, time } = haut.actions.get(haut.clip)!
          jouer(corps, bas, haut.nom, haut.clip, timeScale, time, corps.effondre > 0 ? fondu : fonduVers(bas, haut.nom))
        }
        // Rien de plus que son geste quand elle arme ou donne un coup : il doit se lire.
        const frappe = ennemi.signal || corps.geste.nom !== null || haut.nom === 'signal' || ((haut.nom === 'frappe' || haut.nom === 'casse') && !haut.actions.get(haut.clip)!.paused)
        const libre = !frappe && VIFS.has(corps.type) && !corps.rampe && !corps.relevee && !corps.leve && !ennemi.passage
        vivre(corps.vif, { dx, dz, cap: corps.cap, subi: subi !== 0, libre }, ecoule)
        const tete = { x, y: y + corps.forme.repos.place.get('tete')!.y * corps.individu.taille, z }
        regarder(corps.vif, tete, corps.cap, libre && !ennemi.touche && haut.nom !== 'touche' ? cibler(corps.vif, tete, y, joueurs, etat.grenades, ecoule) : null, ecoule)
        corps.retard += ecoule
        if (corps.racine.position.distanceTo(camera.position) > LOIN * Math.max(1, corps.allure.vitesse / LENTE) && deja && (images + rang) % 2) continue
        for (const couche of [haut, bas]) fondre(couche, corps.retard)
        for (const { os, rotation } of corps.nus) os.quaternion.copy(rotation)
        if (corps.leve) remettre(corps, corps.leve.vers) // sans quoi un os que le mouvement ne change pas garderait le mélange
        corps.mixer.update(corps.retard)
        if (corps.leve) corps.leve.vers = relire(corps)
        for (const { os, rotation } of corps.nus) rotation.copy(os.quaternion)
        for (const r of Object.values(corps.secousses)) detendre(r, corps.retard)
        tenir(corps)
        if (corps.leve) {
          corps.leve.reste -= corps.retard
          if (corps.leve.reste <= 0) corps.leve = null
          else remettre(corps, corps.leve.poser(1 - corps.leve.reste / corps.leve.duree, relire(corps)))
        }
        corps.retard = 0
      }
      for (const [numero, corps] of gisants) {
        const la = etat.gisants.find((g) => g.ennemi === numero)
        if (la?.eveil && ecoule > 0) remuer(corps, la.eveil)
        // Il ne reviendra plus : un mort comme les autres.
        if (!la) (gisants.delete(numero), (corps.ennemi = null), morts.push(corps))
      }
      figer() // avant que le monde avance : celui qui s'est arrêté à l'image d'avant, montré là où il est
      if (images % ACCORD === 0) monde.accorder(etat)
      monde.avancer(ecoule, 'goules')
      for (const corps of [...morts, ...gisants.values(), ...debout.values()]) {
        if (!corps.chute || (corps.chute.figee && corps.pose)) continue
        poserLaChute(corps)
        corps.pose = corps.chute.figee
      }
      dessinerFilets(etat, part, ecoule)
      dessinerGrappin(avant, etat, part, ecoule)
      if (ecoule > 0) for (const tombee of [...tombees, ...auSolSeuls]) if (tombee.avancer && !tombee.avancer(ecoule)) tombee.avancer = null
      detailler()
    },

    evenement(evenement: Evenement, etat: Etat) {
      if (evenement.type === 'equipier') return coequipiers?.evenement(evenement)
      if (evenement.type === 'tirAllie') {
        if (etat.sanctuaire) survivants?.tirer(evenement.auteur, new THREE.Vector3(...evenement.de), new THREE.Vector3(...evenement.vers), etat.sanctuaire)
        return allies?.evenement(evenement)
      }
      if (evenement.type === 'filet') {
        const { filet, etape, point: [x, , z] } = evenement
        if (etape === 'lance') {
          // La partie ne dit pas qui : c'est le pêcheur qui se tient là.
          const loin = (e: { x: number; z: number }) => Math.hypot(e.x - x, e.z - z)
          const lui = etat.ennemis.filter((e) => e.type === 'pecheur' && loin(e) < 1).sort((a, b) => loin(a) - loin(b))[0]
          // Tué à l'instant même, son filet vole quand même, sans personne au bout.
          const sien = prendreFilet(filet, lui?.id ?? -filet)
          sien.pieds = evenement.point[1] - FILET.mains
          const vers = proieDe(etat, lui)
          const cible = [vers.x - x, 0, vers.z - z]
          sien.sens = cible.map((v) => v / (Math.hypot(...cible) || 1)) as Triplet
          enVol.set(filet, sien)
        } else {
          const sien = enVol.get(filet)
          enVol.delete(filet)
          if (sien) auPied(sien, evenement.point, etape === 'prise', etat)
        }
      }
      if (evenement.type === 'touche') {
        const corps = debout.get(evenement.ennemi)
        if (!corps) return // touchée avant d'avoir été dessinée
        const { x, z } = corps.racine.position
        const deCote = (evenement.point[0] - x) * Math.cos(corps.cap) - (evenement.point[2] - z) * Math.sin(corps.cap)
        corps.coups.push({ zone: evenement.zone, cote: Math.abs(deCote) < 0.06 ? 0 : Math.sign(deCote), sens: dansSesAxes(evenement.direction, corps.cap) })
      }
      if (evenement.type === 'plomb') {
        const corps = debout.get(evenement.ennemi)
        if (!corps) return
        corps.coups.push({ zone: ZONE_DE[evenement.plaque], cote: evenement.plaque === 'epauleGauche' ? 1 : evenement.plaque === 'epauleDroite' ? -1 : 0, sens: dansSesAxes(evenement.direction, corps.cap), arrete: true })
        if (!evenement.tombe) return
        corps.racine.updateMatrixWorld(true)
        for (const detachee of detacher(corps.pres, evenement.plaque, corps.forme.pres)) {
          detachee.feuille.renderOrder = APRES_LES_TACHES
          scene.add(detachee.feuille)
          tombees.push({ feuille: detachee.feuille, avancer: lacher(detachee, solSous) })
        }
        // Sans attendre l'image : le même tir peut le tuer.
        for (const peau of [corps.pres, corps.loin]) peau.geometry = sans(peau.geometry, evenement.plaque)
      }
      if (evenement.type === 'coup' || evenement.type === 'frappe') {
        // Le coup part à la fin du signal. La brute qui casse a un seul geste pour armer et frapper : il continue.
        const corps = debout.get(evenement.ennemi)
        if (!corps || corps.haut.nom === 'casse') return
        if (!corps.choix.frappe) tirerGeste(corps, 'frappe') // son signal n'a pas été dessiné
        jouer(corps, corps.haut, 'frappe', corps.choix.frappe!, 1, 0, fonduVers(corps.haut, 'frappe'))
      }
      if (evenement.type === 'explosion') soulever(evenement.point, evenement.rayon)
      if (evenement.type === 'mort') {
        const corps = debout.get(evenement.ennemi)
        if (!corps) return // morte avant d'avoir été dessinée
        debout.delete(evenement.ennemi)
        // Celui qui se relèvera garde son corps : libre, un autre le prendrait.
        if (evenement.revient) gisants.set(evenement.ennemi, corps)
        else (corps.ennemi = null), morts.push(corps)
        const [x, y, z] = evenement.point
        corps.racine.position.set(x, y, z).add(corps.decale) // tué au mur, il en tombe
        corps.ombre.visible = true
        // Renversé, il était déjà à terre : ses os repartent de là où ils sont.
        if (corps.chute) (poserLaChute(corps), corps.chute.liberer(), (corps.chute = null))
        // Elle tombe selon ce qui la tue : l'endroit touché et le sens du coup, ou le souffle.
        const coup = evenement.zone && leCoup(corps.coups.filter((c) => !c.arrete))
        // Le souffle arrête sa course au lieu de s'y ajouter : elle volerait à huit mètres.
        const [zone, sens, cote] = [coup ? coup.zone : evenement.zone, dansSesAxes(evenement.direction, corps.cap), coup ? coup.cote : 0]
        const comment = facon(evenement, etat)
        // Celui qui se relèvera tombe avec tout ce qu'il avait : la partie ne lui a rien pris de plus. Le chien reste entier.
        const coupes = evenement.revient || evenement.sorte === 'chien' ? [] : arrache({ ...evenement, zone }, comment, cote).filter((c) => !corps.perdus.includes(c as Membre))
        const manquent = [...corps.perdus, ...coupes]
        const ouvert = !evenement.revient && eventre({ ...evenement, zone }, comment)
        if (coupes.length || ouvert) arracher(corps, manquent, ouvert)
        if (ouvert) vider(corps, evenement.direction, evenement.ennemi)
        // Celui qui se relèvera tombe sur place : c'est là que la partie le relève, et sa course l'emporterait à cinq mètres ; poussé moitié moins, il n'a qu'un pas à faire pour y revenir.
        const poussees = pousser(zone, sens, cote, comment)
        if (evenement.revient) for (const poussee of Object.values(poussees)) for (const axe of [0, 1, 2]) poussee[axe]! /= 2
        tomber(corps, evenement.zone && !evenement.revient ? Math.min(corps.allure.vitesse, ELAN) : 0, { ...poussees, ...elancer(coupes, sens) }, etat, manquent)
      }
    },

    /** La tête de chaque ennemi debout, là où la dernière image l'a dessinée : ce qu'un tir à la tête doit toucher. Elle se déplace de 50 cm d'un ennemi et d'un geste à l'autre. */
    tetes(): Map<number, Tete> {
      return new Map(
        [...debout].map(([id, { os, racine, decale, type, individu: { taille } }]) => {
          const [cou, tete] = ['cou', 'tete'].map((nom) => os.get(nom)!.getWorldPosition(new THREE.Vector3())) as [THREE.Vector3, THREE.Vector3]
          const rayon = MESURES[type].tete.rayon * taille
          const centre = tete.clone().add(tete.clone().sub(cou).setLength(CENTRE_TETE * rayon))
          return [id, { ecart: centre.sub(racine.position).add(decale).toArray(), rayon }]
        }),
      )
    },

    nouvellePartie() {
      survivants?.remettre()
      for (const corps of tous) liberer(corps)
      debout.clear()
      absents.clear()
      morts.length = 0
      gisants.clear()
      auSol.clear()
      enVol.clear()
      for (const filet of filets) rendre(filet)
      grappin.visible = false
      revient = 0
      for (const { feuille } of [...tombees.splice(0), ...auSolSeuls.splice(0)]) oterDuSol(feuille)
      figes.vider()
      monde.vider()
      melanger()
    },
  }
}
