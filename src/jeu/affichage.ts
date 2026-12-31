// L'affichage : lit le décor et l'état de la partie, ne décide de rien. Il dessine tout en blocs ; un module de la V1 (modules.ts)
// prend à sa charge les parts qu'il sait habiller, et `remplacer` les retire d'ici.
// three 0.188, WebGLRenderer, réglages de couleur par défaut : docs/recherche/bibliotheques.md, « three ».
import * as THREE from 'three'
import { type Decor, type Pave, type SorteDeCassable, type TypePave, type Volume } from '../partie/decor.ts'
import { TYPES, type TypeEnnemi } from '../partie/ennemis.ts'
import { armeEnMain, type NomArme } from '../partie/arme.ts'
import { FILET } from '../partie/filet.ts'
import { PAS } from '../partie/pas.ts'
import { SEISME, type Etat } from '../partie/partie.ts'
import { COCKTAIL } from '../grenade/grenade.ts'
import { TAILLES, type SorteDeKit } from '../partie/pose.ts'
import { AXE } from '../partie/tourelle.ts'
import { nomCarte } from './mesure.ts'
import type { Part } from './modules.ts'
import { creerSecousse } from './secousse.ts'
import type { Vue } from './touches.ts'

/** À partir d'où l'on voit le décor, puis ce qu'on tient, en mètres. */
const [PRES, SOUS_PLAFOND, TOUT_PRES] = [0.15, 0.08, 0.03]
const CHAMP = 75 // champ de vision vertical, en degrés
const CHAMP_VISEE = 55
/** À la lunette. */
const CHAMP_LUNETTE = 24

// Une teinte par type d'élément : de la lisibilité, pas du style (spec E1).
const TEINTES: Record<TypePave, number> = {
  sol: 0xa3a69b,
  mur: 0x7f878c,
  pilier: 0x5d6f7d,
  estrade: 0xb9a57a,
  rampe: 0xcbb98c,
  dalle: 0xa5b58c,
  travee: 0xb7a9c4,
  'garde-corps': 0x4f7a78,
  etal: 0x8f7a5c,
  borne: 0xe8833a,
  marche: 0xc9b68f,
  caisse: 0xa28157,
  feuillage: 0x4c8761,
  eau: 0x428e99,
  fond: 0x2c5a60,
}
// L'orange est réservé aux interactions (GDD § 1) : il se met sur l'objet, jamais sur le sol (porteur, 2026-12-29).
const TEINTE_INTERACTION = 0xe8833a
// Les ennemis : une teinte par type, une autre pendant le signal, une troisième quand une balle les touche.
const TEINTES_ENNEMIS: Record<TypeEnnemi, number> = { goule: 0x7a2e8c, brute: 0x2e4a6b, sprinteuse: 0x7a2e8c, echafaudeur: 0xb5651d, pecheur: 0x5f6b70, boss: 0x4a3d33, chien: 0x7a2e8c, aquatique: 0x2f6f73, porteur: 0x7a2e8c, dragon: 0x8f1d1d }
const TEINTE_SIGNAL = 0xffc83a
const TEINTE_TOUCHE = 0xffffff
const TEINTE_BARRICADE = 0x8a6a3f
// Les cassables : une forme et une teinte par sorte, aucune orange (le joueur ne les pose pas). Le bidon est rouge sombre.
const TEINTES_CASSABLES: Record<SorteDeCassable, number> = { cloison: 0xe6dcc0, palissade: 0x5b4630, tas: 0xb08d57, mobilier: 0x8a7350 }
const TEINTE_BIDON = 0x8f1d1d
/** Ce que le joueur pose, tant qu'aucun modèle ne le remplace : sa forme (le mur plein est un bloc, sans jour entre les planches), et la part de l'image qui le remplacera. */
const A_POSER: Record<SorteDeKit, { forme: 'planches' | 'bloc' | 'tourelle'; part: Part }> = {
  barricade: { forme: 'planches', part: 'barricades' },
  mur: { forme: 'bloc', part: 'barricades' },
  tourelle: { forme: 'tourelle', part: 'tourelles' },
  mine: { forme: 'bloc', part: 'mines' },
  barbele: { forme: 'bloc', part: 'barbeles' },
  petards: { forme: 'bloc', part: 'temple' },
}

/** Un carreau clair bordé de sombre, répété tous les mètres. */
function quadrillage(): THREE.Texture {
  const carreau = document.createElement('canvas')
  carreau.width = carreau.height = 64
  const trait = carreau.getContext('2d')!
  trait.fillStyle = '#fff'
  trait.fillRect(0, 0, 64, 64)
  trait.strokeStyle = '#555'
  trait.lineWidth = 2
  trait.strokeRect(0, 0, 64, 64)
  const texture = new THREE.CanvasTexture(carreau)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function maillePave({ type, centre, taille, pente = 0, penteNord = 0 }: Pave, materiau: THREE.Material): THREE.Mesh {
  // Les tranches pleines sous une rampe et son garde-corps incliné ont des flancs dans le plan de ceux d'un autre pavé : dessinés
  // tels quels, les deux se brouillent à l'écran. On les dessine un centimètre en retrait de chaque côté ; leur collision garde ses cotes.
  const enRetrait = (type === 'rampe' && !pente && !penteNord) || (type === 'garde-corps' && pente !== 0)
  const [x, y, z] = [taille[0], taille[1], taille[2] - (enRetrait ? 0.02 : 0)]
  const geometrie = new THREE.BoxGeometry(x, y, z)
  // Les faces d'une boîte sont rangées +x, -x, +y, -y, +z, -z, quatre sommets chacune :
  // on étire leurs coordonnées de texture pour qu'un carreau fasse un mètre.
  const mesures = [[z, y], [z, y], [x, z], [x, z], [x, y], [x, y]]
  const uv = geometrie.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) {
    const [largeur, hauteur] = mesures[Math.floor(i / 4)]
    uv.setXY(i, uv.getX(i) * largeur, uv.getY(i) * hauteur)
  }
  const maille = new THREE.Mesh(geometrie, materiau)
  maille.position.set(...centre)
  maille.rotation.set(penteNord, 0, pente)
  return maille
}

/** Le cadre d'un emplacement de barricade : seuil, montants et linteau autour du passage, un peu plus épais que le mur. */
function cadre({ centre, taille }: Volume, materiau: THREE.Material): THREE.Group {
  const groupe = new THREE.Group()
  const [largeur, axe] = taille[0] > taille[2] ? ([taille[0], 'x'] as const) : ([taille[2], 'z'] as const)
  const barre = 0.15
  // Chaque barre : sa longueur le long du passage, sa hauteur, puis sa place le long du passage et en hauteur, depuis le centre.
  for (const [long, haut, le, y] of [
    [largeur, barre, 0, -taille[1] / 2 + barre / 2],
    [largeur, barre, 0, taille[1] / 2 - barre / 2],
    [barre, taille[1], -largeur / 2 + barre / 2, 0],
    [barre, taille[1], largeur / 2 - barre / 2, 0],
  ] as const) {
    const maille = new THREE.Mesh(axe === 'x' ? new THREE.BoxGeometry(long, haut, taille[2] + 0.1) : new THREE.BoxGeometry(taille[0] + 0.1, haut, long), materiau)
    maille.position.set(centre[0] + (axe === 'x' ? le : 0), centre[1] + y, centre[2] + (axe === 'z' ? le : 0))
    groupe.add(maille)
  }
  return groupe
}

/** Une barricade : six planches en travers du passage, de bas en haut, avec du jour entre elles. Elles partagent leur matière. */
function planches({ centre, taille }: Volume, materiau: THREE.Material): THREE.Mesh[] {
  const enX = taille[0] > taille[2]
  const largeur = Math.max(taille[0], taille[2]) - 0.3
  return Array.from({ length: 6 }, (_, rang) => {
    const planche = new THREE.Mesh(enX ? new THREE.BoxGeometry(largeur, 0.38, 0.12) : new THREE.BoxGeometry(0.12, 0.38, largeur), materiau)
    planche.position.set(centre[0], centre[1] - taille[1] / 2 + 0.25 + rang * 0.5, centre[2])
    // Clouées un peu de travers, une fois d'un côté, une fois de l'autre.
    planche.rotation[enX ? 'z' : 'x'] = rang % 2 ? 0.03 : -0.03
    return planche
  })
}

/**
 * Les pièces d'un cassable, qui partagent leur matière ; abîmé, il perd une pièce sur deux, comme la barricade ses planches.
 * La cloison : des panneaux minces d'un mètre, côte à côte. La palissade : des pieux serrés, de deux hauteurs. Le tas : des
 * caisses sur deux couches, celle du haut tombe la première.
 */
function pieces(sorte: SorteDeCassable, { centre, taille }: Volume, materiau: THREE.Material): THREE.Mesh[] {
  const enX = taille[0] > taille[2]
  const [largeur, bas] = [Math.max(taille[0], taille[2]), centre[1] - taille[1] / 2]
  const piece = (le: number, haut: number, large: number, epais: number, y = bas + haut / 2) => {
    const maille = new THREE.Mesh(enX ? new THREE.BoxGeometry(large, haut, epais) : new THREE.BoxGeometry(epais, haut, large), materiau)
    maille.position.set(centre[0] + (enX ? le : 0), y, centre[2] + (enX ? 0 : le))
    return maille
  }
  if (sorte === 'tas')
    return [-0.5, 0.5].flatMap((dx) =>
      [-0.5, 0.5].flatMap((dz) =>
        [0, 1].map((couche) => {
          const caisse = new THREE.Mesh(new THREE.BoxGeometry(taille[0] / 2 - 0.06, taille[1] / 2 - 0.04, taille[2] / 2 - 0.06), materiau)
          caisse.position.set(centre[0] + (dx * taille[0]) / 2, bas + ((couche + 0.5) * taille[1]) / 2, centre[2] + (dz * taille[2]) / 2)
          return caisse
        }),
      ),
    )
  const pas = sorte === 'cloison' ? 1 : 0.3
  const nombre = Math.round(largeur / pas)
  return Array.from({ length: nombre }, (_, rang) => {
    const le = -largeur / 2 + (rang + 0.5) * (largeur / nombre)
    return sorte === 'cloison' ? piece(le, taille[1], largeur / nombre - 0.04, 0.06) : piece(le, taille[1] - (rang % 2) * 0.25, largeur / nombre - 0.05, 0.2)
  })
}

// Asynchrone pour que le refus de WebGL arrive à qui l'appelle comme un échec de démarrage, avec celui de la partie.
/** @param decor Celui de la partie : son dessin (ou ses pavés), ses points d'achat, ses emplacements. */
export async function creerAffichage(canvas: HTMLCanvasElement, decor: Decor) {
  const moteur = new THREE.WebGLRenderer({ canvas, antialias: true })
  const scene = new THREE.Scene()
  const fond = new THREE.Color(0xcdd3cf)
  scene.background = fond
  const camera = new THREE.PerspectiveCamera(CHAMP, 1, PRES, 420)
  camera.rotation.order = 'YXZ'
  scene.add(camera)

  // Une lumière d'ambiance et une lumière dirigée, pour distinguer les faces. Pas d'ombres portées.
  const ciel = new THREE.HemisphereLight(0xffffff, 0x555555, 1.5)
  scene.add(ciel)
  const soleil = new THREE.DirectionalLight(0xffffff, 2)
  soleil.position.set(4, 10, 6)
  scene.add(soleil)

  const carte = quadrillage()
  // Une matière par teinte : celle du pavé si le décor la donne (les couleurs d'un plan), sinon celle de son type.
  const materiaux = new Map<string | number, THREE.Material>()
  const blocs = new THREE.Group()
  for (const pave of decor.dessin ?? decor.paves) {
    const teinte = pave.teinte ?? TEINTES[pave.type]
    if (!materiaux.has(teinte)) materiaux.set(teinte, new THREE.MeshLambertMaterial({ color: teinte, map: carte }))
    blocs.add(maillePave(pave, materiaux.get(teinte)!))
  }
  // Ce que les modules laissent ici : les parts qu'ils habillent n'y sont plus dessinées.
  const remplacees = new Set<Part>()
  scene.add(blocs)
  /** Barricades, cassables et bidons : à part des blocs, pour survivre à leur remplacement. */
  const interactif = new THREE.Group()
  scene.add(interactif)
  const interaction = new THREE.MeshBasicMaterial({ color: TEINTE_INTERACTION })
  // Les barricades que le joueur pose : leurs planches, créées à leur première image et retirées à la partie suivante.
  const posees = new Map<string, { groupe: THREE.Group; materiau: THREE.MeshLambertMaterial }>()
  /** Une tourelle sans modèle : un pied, et une tête dont le canon montre où elle regarde. */
  const tourelle = (taille: Volume['taille'], materiau: THREE.Material) => {
    const pied = new THREE.Mesh(new THREE.CylinderGeometry(0.12, taille[0] / 2, AXE, 8), materiau)
    pied.position.y = (AXE - taille[1]) / 2
    const tete = new THREE.Group()
    tete.position.y = AXE - taille[1] / 2
    tete.rotation.order = 'YXZ'
    const canon = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.6), materiau)
    canon.position.z = -0.4
    tete.add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.44), materiau), canon)
    return [pied, tete]
  }
  const enTravers = ({ centre, taille, lacet = 0 }: Volume, materiau: THREE.Material, sorte: SorteDeKit = 'barricade') => {
    const groupe = new THREE.Group()
    groupe.position.set(...centre)
    groupe.rotation.y = lacet
    groupe.add(...(A_POSER[sorte].forme === 'tourelle' ? tourelle(taille, materiau) : A_POSER[sorte].forme === 'bloc' ? [new THREE.Mesh(new THREE.BoxGeometry(...taille), materiau)] : planches({ centre: [0, 0, 0], taille }, materiau)))
    return groupe
  }
  /** Celle qu'il a en main : blanche et transparente là où elle se pose, rouge ailleurs (porteur, 2026-12-26). */
  const fantome = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false })
  let enMain: THREE.Group | null = null
  let sorteEnMain: SorteDeKit = 'barricade'

  // Un emplacement vide montre son cadre orange ; une barricade debout, ses planches. Un cassable n'a pas de cadre : ses pièces.
  const barricades = Object.entries(decor.emplacements ?? {}).map(([nom, emplacement]) => {
    const sorte = decor.cassables?.[nom]
    const teinte = sorte ? TEINTES_CASSABLES[sorte] : TEINTE_BARRICADE
    const materiau = new THREE.MeshLambertMaterial({ color: teinte })
    const barricade = { nom, part: (sorte ? 'cassables' : 'barricades') as Part, teinte, cadre: sorte ? null : cadre(emplacement, interaction), planches: sorte ? pieces(sorte, emplacement, materiau) : planches(emplacement, materiau), materiau }
    interactif.add(...(barricade.cadre ? [barricade.cadre] : []), ...barricade.planches)
    return barricade
  })
  // Les bidons : un fût debout, qui clignote pendant son signal et disparaît à l'explosion ; le souffle, une boule claire d'un instant.
  const bidons = Object.entries(decor.bidons ?? {}).map(([nom, { centre, taille }]) => {
    const fut = new THREE.Mesh(new THREE.CylinderGeometry(taille[0] / 2, taille[0] / 2, taille[1], 16), new THREE.MeshLambertMaterial({ color: TEINTE_BIDON }))
    fut.position.set(...centre)
    interactif.add(fut)
    return { nom, fut }
  })
  const souffle = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), new THREE.MeshBasicMaterial({ color: TEINTE_SIGNAL, transparent: true, opacity: 0.5, depthWrite: false }))
  souffle.visible = false
  scene.add(souffle)
  const DUREE_SOUFFLE = 300
  let finDuSouffle = 0

  // Les ennemis : des blocs debout créés à la demande, un par ennemi en jeu, à la taille de son type : ce qu'on voit est ce
  // qu'une balle touche. L'habillage vient à E6.
  // Sans ombre : ils se voient encore quand le décor habillé a retiré la lumière et que les goules n'ont pas chargé.
  const ennemis: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>[] = []
  const debout = ({ rayon, hauteur }: (typeof TYPES)[TypeEnnemi]) => new THREE.CylinderGeometry(rayon, rayon, hauteur, 20)
  // Sans modèle, la sprinteuse est une goule amincie.
  const formes: Record<TypeEnnemi, THREE.CylinderGeometry> = { goule: debout(TYPES.goule), brute: debout(TYPES.brute), sprinteuse: debout({ ...TYPES.sprinteuse, rayon: 0.22 }), echafaudeur: debout(TYPES.echafaudeur), pecheur: debout(TYPES.pecheur), boss: debout({ ...TYPES.boss, rayon: 0.4 }), chien: debout({ ...TYPES.chien, rayon: 0.3 }), aquatique: debout(TYPES.aquatique), porteur: debout(TYPES.porteur), dragon: debout(TYPES.dragon) }
  // Le filet du pêcheur en l'air : un cône de mailles pâles qui tourne, sa pointe en arrière.
  const mailles = new THREE.WireframeGeometry(new THREE.ConeGeometry(1, 0.5, 18, 5, true))
  const filets: THREE.LineSegments[] = []
  const [sensDuFilet, DEBOUT] = [new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]

  // L'arme : un bloc en bas à droite de la vue, qui sort du cadre pendant le rechargement. Chaque arme a ses proportions
  // (largeur, hauteur, longueur du bloc du pistolet), pour voir laquelle on a en main ; plus long, le bloc s'allonge vers l'avant.
  const arme = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, 0.4), new THREE.MeshLambertMaterial({ color: 0x33383c }))
  arme.position.set(0.2, -0.2, -0.45)
  camera.add(arme)
  let armeTenue = false
  const PROPORTIONS: Record<NomArme, [number, number, number]> = { pistolet: [1, 1, 1], paire: [1, 1, 1], chasse: [1.5, 1, 1.5], assaut: [1, 1.3, 1.8], sulfateuse: [1.6, 1.6, 2.4], precision: [1, 1.3, 2.6] }

  // Le corps à corps : une mailloche qui balaie la vue de droite à gauche, le temps du geste.
  const mailloche = new THREE.Group()
  const manche = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.55, 8), new THREE.MeshBasicMaterial({ color: 0x5a4630 }))
  const tete = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.17, 14), new THREE.MeshBasicMaterial({ color: 0x8a7a60 }))
  manche.position.y = 0.27
  tete.position.y = 0.58
  tete.rotation.z = Math.PI / 2
  mailloche.add(manche, tete)
  mailloche.visible = false
  camera.add(mailloche)
  const DUREE_COUP = 350
  let finDuCoup = 0

  // Le gong : un portique et un disque face au quartier, qui se balance quand on le frappe.
  const gong = new THREE.Group()
  let finDuGong = 0
  const DUREE_GONG = 2500
  let finDuSeisme = 0
  const secousse = creerSecousse()
  let partDesSecousses = 1
  const disque = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 28), new THREE.MeshBasicMaterial({ color: 0x9c7434 }))
  if (decor.gong) {
    const { centre: [x, y, z], taille: [l, h] } = decor.gong
    const bois = new THREE.MeshBasicMaterial({ color: 0x4a3826 })
    for (const [large, haut, dx, dy] of [[0.14, h, -l / 2 + 0.07, 0], [0.14, h, l / 2 - 0.07, 0], [l, 0.14, 0, h / 2 - 0.07]] as const) {
      const poutre = new THREE.Mesh(new THREE.BoxGeometry(large, haut, 0.16), bois)
      poutre.position.set(x + dx, y + dy, z)
      gong.add(poutre)
    }
    const suspendu = new THREE.Group()
    suspendu.name = 'suspendu'
    suspendu.position.set(x, y + h / 2 - 0.14, z)
    disque.rotation.x = Math.PI / 2
    disque.position.y = -0.75
    suspendu.add(disque)
    gong.add(suspendu)
  }
  scene.add(gong)

  // Les boîtes de munitions lâchées : des blocs créés à la demande, dans l'orange des interactions.
  const boites: THREE.Mesh[] = []
  const formeBoite = new THREE.BoxGeometry(0.45, 0.3, 0.3)

  // Les grenades en vol : un cylindre de leur longueur, l'axe sur y.
  const grenades: THREE.Mesh[] = []
  const formeGrenade = new THREE.CylinderGeometry(0.025, 0.02, 0.25, 8)
  // Le secours du modèle de la mine : un disque de tôle rouge.
  const formeMine = new THREE.CylinderGeometry(TAILLES.mine[0] * 0.4, TAILLES.mine[0] / 2, TAILLES.mine[1], 12)
  const matiereMine = new THREE.MeshStandardMaterial({ color: 0x8a2a1a, roughness: 0.6 })
  const matiereDeclic = new THREE.MeshBasicMaterial({ color: TEINTE_SIGNAL })
  const mines: THREE.Mesh[] = []
  // Le secours des barbelés : un treillis de fil.
  const formeBarbele = new THREE.BoxGeometry(...TAILLES.barbele, 6, 2, 2)
  const matiereBarbele = new THREE.MeshBasicMaterial({ color: 0x4a3a30, wireframe: true })
  const barbeles: THREE.Mesh[] = []
  // Le secours des cocktails et de leurs feux : une bouteille brune, un cône de flamme qui tremble.
  const cocktails: THREE.Mesh[] = []
  const formeCocktail = new THREE.CylinderGeometry(0.02, COCKTAIL.rayon, COCKTAIL.longueur, 8)
  const matiereCocktail = new THREE.MeshStandardMaterial({ color: 0x5a3a18, roughness: 0.3 })
  const feux: THREE.Mesh[] = []
  const formeFeu = new THREE.ConeGeometry(1, 1, 20, 1, true).translate(0, 0.5, 0)
  const matiereFeu = new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide })
  // Le secours du grappin : une chaîne droite, un crochet au bout.
  const chaine = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 6).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 0.6 }))
  const crochet = new THREE.Mesh(new THREE.OctahedronGeometry(0.14), chaine.material)
  chaine.visible = crochet.visible = false
  scene.add(chaine, crochet)
  const matiereGrenade = new THREE.MeshStandardMaterial({ color: 0x4a4436 })
  // Le secours des caisses scellées : une boîte brune, noire une fois ouverte.
  const formeCaisse = new THREE.BoxGeometry()
  const [matiereCaisse, matiereOuverte] = [0x6b5636, 0x14110c].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.8 }))
  const caisses: THREE.Mesh[] = []
  // Le secours des matériaux : un tas cerclé d'orange. Celui de l'atelier et des accès scellés : une boîte.
  const formeTas = new THREE.BoxGeometry(0.8, 0.5, 0.8).translate(0, 0.25, 0)
  const formeCercle = new THREE.BoxGeometry(0.84, 0.12, 0.84).translate(0, 0.25, 0)
  const matieresDesTas = Object.fromEntries(Object.entries({ bois: 0x8a6a3c, ferraille: 0x6f757a, poudre: 0x2c2a2a }).map(([sorte, color]) => [sorte, new THREE.MeshBasicMaterial({ color })]))
  const [matiereEtabli, matiereScelle, matiereDescelle] = [0x5a4a30, 0x4a4038, 0x0c0a08].map((color) => new THREE.MeshBasicMaterial({ color }))
  // Le secours des zones : ce qui ferme, un bloc, plus sombre quand il est fendu, ôté une fois tombé ; une travée refaite ; la cloche. Et les pistolets à prendre.
  const boite = ({ centre, taille, lacet = 0 }: Volume, color: number) => {
    const bloc = new THREE.Mesh(formeCaisse, new THREE.MeshLambertMaterial({ color }))
    bloc.position.set(...centre)
    bloc.scale.set(...taille)
    bloc.rotation.y = lacet
    scene.add(bloc)
    return bloc
  }
  const fermetures = Object.entries(decor.fermetures ?? {}).map(([nom, { volume }]) => [nom, boite(volume, 0x7a6a4c)] as const)
  const passages = Object.entries(decor.passages ?? {}).map(([nom, { volume }]) => [nom, boite(volume, 0x8a6a3c)] as const)
  const cloche = decor.cloche && boite(decor.cloche, 0x9c7434)
  const pistolets = Object.entries(decor.pistolets ?? {}).map(([nom, { x, z, pieds, haut = 0 }]) => [nom, boite({ centre: [x, pieds + haut + 0.06, z], taille: [0.3, 0.12, 0.2] }, 0xe08a2c)] as const)
  const tas: THREE.Mesh[] = []
  const scelles: THREE.Mesh[] = []
  const etabli = new THREE.Mesh(formeCaisse, matiereEtabli).add(new THREE.Mesh(new THREE.BoxGeometry(1.01, 0.1, 1.01), interaction))
  etabli.visible = false
  if (decor.atelier) {
    const { centre, taille, lacet = 0 } = decor.atelier.volume
    etabli.position.set(...centre)
    etabli.scale.set(...taille)
    etabli.rotation.y = lacet
    scene.add(etabli)
  }

  // Les marques d'impact : un petit nombre de points sombres, réemployés tour à tour.
  const marques = Array.from({ length: 40 }, () => new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: 0x1a1a1a })))
  let marquesPosees = 0
  for (const m of marques) {
    m.visible = false
    scene.add(m)
  }

  // Taille de rendu imposée (la mesure : 1920 × 1080 quelle que soit la fenêtre) ; sinon celle de la fenêtre.
  let imposee: [number, number] | null = null
  // 2,3 millions de points au plus : au-delà, une carte graphique de portable passe sous 60 images par seconde (docs/recherche/mesures-objets.md).
  let plafond = 2.3e6
  let derniereImage = performance.now()
  function ajuster() {
    const [largeur, hauteur] = imposee ?? [innerWidth, innerHeight]
    moteur.setPixelRatio(imposee ? 1 : Math.min(devicePixelRatio, 2, Math.sqrt(plafond / (largeur * hauteur))))
    moteur.setSize(largeur, hauteur, false)
    camera.aspect = largeur / hauteur
    camera.updateProjectionMatrix()
  }
  ajuster()
  addEventListener('resize', ajuster)

  return {
    moteur,
    scene,
    camera,
    /** Un module habille ces parts : elles ne sont plus dessinées ici, jusqu'à ce qu'il les rende (`oui` faux). */
    remplacer(parts: readonly Part[], oui = true) {
      for (const part of parts) {
        if (oui) remplacees.add(part)
        else remplacees.delete(part)
      }
      blocs.visible = !remplacees.has('blocs')
      gong.visible = !remplacees.has('gong')
      arme.visible = !remplacees.has('arme')
      if (parts.includes('lumiere')) {
        ciel.visible = soleil.visible = !oui
        if (!oui) scene.background = fond
        else if (scene.background === fond) scene.background = null // un ciel posé par le module reste
      }
    },
    carte: (() => {
      const gl = moteur.getContext()
      const nom = nomCarte(gl.getParameter(gl.RENDERER), null)
      if (nom !== 'inconnue') return nom
      // L'extension n'est demandée que si RENDERER ne nomme pas de carte : Firefox avertit en console quand on la lit.
      const extension = gl.getExtension('WEBGL_debug_renderer_info')
      return nomCarte(null, extension && gl.getParameter(extension.UNMASKED_RENDERER_WEBGL))
    })(),
    /** Impose la taille du rendu, ou la rend à la fenêtre (null). */
    imposerTaille(taille: [number, number] | null) {
      imposee = taille
      ajuster()
    },
    /** Image allégée : moitié moins de points à dessiner. */
    alleger(oui: boolean) {
      plafond = oui ? 1.15e6 : 2.3e6
      ajuster()
    },
    /** Pose une marque là où une balle a touché le décor. */
    marquer(point: [number, number, number]) {
      if (remplacees.has('marques')) return
      const marque = marques[marquesPosees++ % marques.length]!
      marque.position.set(...point)
      marque.visible = true
    },
    /** Montre le souffle d'une explosion : une boule qui grossit jusqu'à son rayon, puis s'efface. */
    souffler(point: [number, number, number], rayon: number) {
      souffle.position.set(...point)
      souffle.userData.rayon = rayon
      finDuSouffle = performance.now() + DUREE_SOUFFLE
    },
    /** Le joueur donne un coup au corps à corps. */
    cogner() {
      finDuCoup = performance.now() + DUREE_COUP
    },
    /** Le geste du corps à corps dure encore : les deux mains sont à la mailloche, l'arme à feu ne se voit pas. */
    coupEnCours: () => performance.now() < finDuCoup,
    /** La terre tremble (#122) : l'image avec, de moins en moins. */
    trembler() {
      finDuSeisme = performance.now() + 1000 * SEISME
    },
    /** Une explosion en ce point, de ce rayon (m), secoue l'image selon sa distance à l'œil. */
    secouer(point: [number, number, number], rayon: number) {
      secousse.frapper(camera.position.distanceTo(new THREE.Vector3(...point)), rayon)
    },
    /** Le réglage du joueur : 0, l'image ne tremble jamais ; 1, en entier. */
    doserLesSecousses(part: number) {
      partDesSecousses = part
    },
    /** Le gong vient d'être frappé : son disque se balance. */
    sonner() {
      finDuGong = performance.now() + DUREE_GONG
    },
    /** L'arme en main, montrée ou non ; un module qui l'habille le lit dans `ImageDuJeu.mains`. */
    montrerArme(oui: boolean) {
      arme.visible = oui && armeTenue && !remplacees.has('arme')
    },
    /** Efface les impacts et le souffle de la partie d'avant. */
    nettoyer() {
      for (const m of marques) m.visible = false
      finDuSouffle = 0
    },
    /**
     * Dessine une image, vue des yeux du joueur : il est placé entre ses deux derniers pas (part de 0 à 1) pour un mouvement fluide.
     * `habiller` laisse les modules mettre à jour ce qu'ils dessinent, la caméra déjà en place.
     */
    dessiner(avant: Pick<Etat, 'joueur' | 'ennemis'>, etat: Etat, part: number, vue: Vue, habiller?: () => void) {
      const entre = (a: Position, b: Position) => ({ x: a.x + (b.x - a.x) * part, pieds: a.pieds + (b.pieds - a.pieds) * part, z: a.z + (b.z - a.z) * part })
      const { x, pieds, z } = entre(avant.joueur, etat.joueur)
      // Viser et recharger s'animent au même rythme quel que soit celui des images (30 % du chemin par soixantième de seconde).
      const maintenant = performance.now()
      const lissage = 1 - 0.7 ** Math.min(6, (maintenant - derniereImage) * 0.06)
      const secoue = secousse.passer((maintenant - derniereImage) / 1000)
      derniereImage = maintenant
      for (let i = 0; i < Math.max(ennemis.length, etat.ennemis.length); i++) {
        let bloc = ennemis[i]
        if (!bloc) {
          bloc = ennemis[i] = new THREE.Mesh(formes.goule, new THREE.MeshBasicMaterial())
          scene.add(bloc)
        }
        const ennemi = etat.ennemis[i]
        // Les corps des goules remplacent les blocs.
        bloc.visible = ennemi !== undefined && !remplacees.has('ennemis')
        if (!ennemi || !bloc.visible) continue
        // Placé entre ses deux derniers pas, comme le joueur ; à l'image où il apparaît, à sa position du pas.
        const place = entre(avant.ennemis.find((a) => a.id === ennemi.id) ?? ennemi, ennemi)
        bloc.geometry = formes[ennemi.type]
        bloc.position.set(place.x, place.pieds + TYPES[ennemi.type].hauteur / 2, place.z)
        bloc.material.color.set(ennemi.touche ? TEINTE_TOUCHE : ennemi.signal || ennemi.geste === 'balance' || ennemi.geste === 'grappin' ? TEINTE_SIGNAL : TEINTES_ENNEMIS[ennemi.type])
      }
      for (let i = 0; i < Math.max(filets.length, etat.filets.length); i++) {
        const vole = etat.filets[i]
        let filet = filets[i]
        if (!filet) {
          filet = filets[i] = new THREE.LineSegments(mailles, new THREE.LineBasicMaterial({ color: 0xe6dfc8 }))
          scene.add(filet)
        }
        filet.visible = vole !== undefined && !remplacees.has('filets')
        if (!vole) continue
        // Il est entre ses deux derniers pas, comme ce qui l'entoure.
        const retard = (1 - part) * FILET.vitesse * PAS
        filet.position.set(...vole.position).addScaledVector(sensDuFilet.set(...vole.sens), -retard)
        filet.scale.set(vole.rayon, 1, vole.rayon)
        filet.quaternion.setFromUnitVectors(DEBOUT, sensDuFilet.negate())
        filet.rotateY(maintenant * 0.012)
      }
      // Abîmée, la barricade perd une planche sur deux ; frappée, elle blanchit un instant comme un ennemi touché.
      for (const { nom, part: sorte, teinte, cadre, planches, materiau } of barricades) {
        if (remplacees.has(sorte)) {
          if (cadre) cadre.visible = false
          for (const planche of planches) planche.visible = false
          continue
        }
        const emplacement = etat.emplacements.find((e) => e.nom === nom)
        const debout = emplacement !== undefined && emplacement.etat !== 'vide'
        if (cadre) cadre.visible = !debout
        for (const [rang, planche] of planches.entries()) planche.visible = debout && (emplacement.etat === 'intacte' || rang % 2 === 0)
        materiau.color.set(emplacement?.touche ? TEINTE_TOUCHE : teinte)
      }
      for (const [nom, { groupe }] of posees)
        if (!etat.emplacements.some((e) => e.nom === nom && e.posee)) {
          groupe.removeFromParent()
          posees.delete(nom)
        }
      for (const { nom, posee, sorte, volume, etat: tenue, touche, regard } of etat.emplacements) {
        if (!posee) continue
        let piece = posees.get(nom)
        if (!piece) {
          const materiau = new THREE.MeshLambertMaterial({ color: TEINTE_BARRICADE })
          posees.set(nom, (piece = { groupe: enTravers(volume, materiau, sorte), materiau }))
          interactif.add(piece.groupe)
        }
        // Une nouvelle partie reprend les mêmes noms, ailleurs.
        piece.groupe.position.set(...volume.centre)
        piece.groupe.rotation.y = volume.lacet ?? 0
        piece.groupe.visible = !remplacees.has(sorte === 'tourelle' ? 'tourelles' : 'barricades')
        for (const [rang, planche] of piece.groupe.children.entries()) planche.visible = tenue === 'intacte' || (tenue === 'abimee' && (rang % 2 === 0 || !!regard))
        if (regard) piece.groupe.children[1]!.rotation.set(regard.tangage, regard.lacet - (volume.lacet ?? 0), 0)
        piece.materiau.color.set(touche ? TEINTE_TOUCHE : TEINTE_BARRICADE)
      }
      const { apercu } = etat
      if (apercu && (!enMain || apercu.sorte !== sorteEnMain)) {
        enMain?.removeFromParent()
        scene.add((enMain = enTravers(apercu.volume, fantome, (sorteEnMain = apercu.sorte))))
      }
      if (enMain) enMain.visible = apercu !== null && !remplacees.has(A_POSER[apercu.sorte].part)
      if (apercu) {
        enMain!.position.set(...apercu.volume.centre)
        enMain!.rotation.y = apercu.volume.lacet ?? 0
        fantome.color.set(apercu.refus ? 0xff2a1a : 0xffffff)
      }
      for (const { nom, fut } of bidons) {
        const bidon = etat.bidons.find((b) => b.nom === nom)
        fut.visible = !remplacees.has('bidons') && bidon !== undefined && bidon.etat !== 'explose'
        // Allumé, il clignote cinq fois par seconde entre le jaune du signal et le blanc.
        fut.material.color.set(bidon?.etat === 'allume' ? (Math.floor(etat.pas / 6) % 2 ? TEINTE_TOUCHE : TEINTE_SIGNAL) : TEINTE_BIDON)
      }
      const geste = 1 - (finDuCoup - maintenant) / DUREE_COUP
      mailloche.visible = geste < 1 && !remplacees.has('mailloche')
      // Levée à droite, elle s'abat au milieu dans le premier tiers du geste, puis finit sa course à gauche.
      mailloche.position.set(0.38 - 0.6 * geste, -0.42 + 0.12 * Math.sin(Math.PI * geste), -0.55)
      mailloche.rotation.set(-0.3 - 0.7 * Math.sin(Math.PI * geste), 0, -0.9 + 2 * geste)
      const resteDuGong = Math.max(0, (finDuGong - maintenant) / DUREE_GONG)
      const suspendu = gong.getObjectByName('suspendu')
      if (suspendu) suspendu.rotation.x = -0.3 * resteDuGong ** 2 * Math.sin((1 - resteDuGong) * 22)
      const resteDuSouffle = (finDuSouffle - maintenant) / DUREE_SOUFFLE
      souffle.visible = resteDuSouffle > 0 && !remplacees.has('bidons')
      if (souffle.visible) {
        souffle.scale.setScalar((souffle.userData.rayon as number) * (1 - resteDuSouffle * 0.7))
        souffle.material.opacity = 0.5 * resteDuSouffle
      }
      for (let i = 0; !remplacees.has('boites') && i < Math.max(boites.length, etat.boites.length); i++) {
        let bloc = boites[i]
        if (!bloc) {
          bloc = boites[i] = new THREE.Mesh(formeBoite, interaction)
          scene.add(bloc)
        }
        const boite = etat.boites[i]
        bloc.visible = boite !== undefined
        if (boite) bloc.position.set(boite.x, boite.pieds + 0.15, boite.z)
      }
      for (let i = 0; i < Math.max(mines.length, etat.mines.length); i++) {
        const mobile = (mines[i] ??= scene.add(new THREE.Mesh(formeMine, matiereMine)).children.at(-1) as THREE.Mesh)
        const mine = etat.mines[i]
        mobile.visible = mine !== undefined && !remplacees.has('mines')
        if (!mine) continue
        mobile.position.set(mine.x, mine.pieds + TAILLES.mine[1] / 2, mine.z)
        mobile.material = mine.saute !== null && Math.floor(etat.pas / 4) % 2 ? matiereDeclic : matiereMine
      }
      for (let i = 0; i < Math.max(barbeles.length, etat.barbeles.length); i++) {
        const mobile = (barbeles[i] ??= scene.add(new THREE.Mesh(formeBarbele, matiereBarbele)).children.at(-1) as THREE.Mesh)
        const barbele = etat.barbeles[i]
        mobile.visible = barbele !== undefined && !remplacees.has('barbeles')
        if (!barbele) continue
        mobile.position.set(barbele.x, barbele.pieds + TAILLES.barbele[1] / 2, barbele.z)
        mobile.rotation.y = barbele.lacet
      }
      for (const [i, { volume: { centre, taille, lacet = 0 }, ouverte }] of remplacees.has('caisses') ? [] : etat.caisses.entries()) {
        const mobile = (caisses[i] ??= scene.add(new THREE.Mesh(formeCaisse, matiereCaisse)).children.at(-1) as THREE.Mesh)
        mobile.position.set(...centre)
        mobile.scale.set(...taille)
        mobile.rotation.y = lacet
        mobile.material = ouverte ? matiereOuverte! : matiereCaisse!
      }
      for (const [nom, bloc] of fermetures) {
        const lue = etat.ouvertures.fermetures.find((f) => f.nom === nom)
        bloc.visible = !remplacees.has('zones') && lue?.etat !== 'ouverte'
        bloc.material.color.set(lue?.etat === 'fendue' ? 0x4e4433 : 0x7a6a4c)
      }
      for (const [nom, bloc] of passages) bloc.visible = !remplacees.has('zones') && etat.ouvertures.passages.some((p) => p.nom === nom && p.fait)
      if (cloche) cloche.visible = !remplacees.has('zones')
      for (const [nom, bloc] of pistolets) bloc.visible = !remplacees.has('pistolets') && etat.pistolets.some((p) => p.nom === nom)
      etabli.visible = !remplacees.has('atelier')
      for (let i = 0; !remplacees.has('materiaux') && i < Math.max(tas.length, etat.materiaux.length); i++) {
        const mobile = (tas[i] ??= scene.add(new THREE.Mesh(formeTas).add(new THREE.Mesh(formeCercle, interaction))).children.at(-1) as THREE.Mesh)
        const lu = etat.materiaux[i]
        mobile.visible = lu !== undefined
        if (!lu) continue
        mobile.position.set(lu.x, lu.pieds + (lu.haut ?? 0), lu.z)
        mobile.material = matieresDesTas[lu.sorte]!
      }
      for (const [i, { volume: { centre, taille, lacet = 0 }, ouvert }] of remplacees.has('scelles') ? [] : etat.scelles.entries()) {
        const mobile = (scelles[i] ??= scene.add(new THREE.Mesh(formeCaisse, matiereScelle)).children.at(-1) as THREE.Mesh)
        mobile.position.set(...centre)
        mobile.scale.set(...taille)
        mobile.rotation.y = lacet
        mobile.material = ouvert ? matiereDescelle! : matiereScelle!
      }
      chaine.visible = crochet.visible = etat.grappin !== null && !remplacees.has('grappin')
      if (etat.grappin) {
        const { de, bout } = etat.grappin
        chaine.position.set(...de)
        chaine.lookAt(...bout)
        chaine.scale.z = Math.max(0.01, Math.hypot(bout[0] - de[0], bout[1] - de[1], bout[2] - de[2]))
        crochet.position.set(...bout)
      }
      for (let i = 0; !remplacees.has('grenades') && i < Math.max(grenades.length, etat.grenades.length); i++) {
        const mobile = (grenades[i] ??= scene.add(new THREE.Mesh(formeGrenade, matiereGrenade)).children.at(-1) as THREE.Mesh)
        const grenade = etat.grenades[i]
        mobile.visible = grenade !== undefined
        if (!grenade) continue
        mobile.position.set(...grenade.position)
        mobile.quaternion.set(...grenade.rotation)
      }
      for (let i = 0; !remplacees.has('cocktails') && i < Math.max(cocktails.length, etat.cocktails.length); i++) {
        const mobile = (cocktails[i] ??= scene.add(new THREE.Mesh(formeCocktail, matiereCocktail)).children.at(-1) as THREE.Mesh)
        const cocktail = etat.cocktails[i]
        mobile.visible = cocktail !== undefined
        if (!cocktail) continue
        mobile.position.set(...cocktail.position)
        mobile.quaternion.set(...cocktail.rotation)
      }
      for (let i = 0; !remplacees.has('feux') && i < Math.max(feux.length, etat.feux.length); i++) {
        const mobile = (feux[i] ??= scene.add(new THREE.Mesh(formeFeu, matiereFeu)).children.at(-1) as THREE.Mesh)
        const feu = etat.feux[i]
        mobile.visible = feu !== undefined
        if (!feu) continue
        mobile.position.set(feu.x, feu.pieds, feu.z)
        mobile.scale.set(feu.rayon, (0.6 + 0.9 * Math.min(1, feu.reste * 4)) * (1 + 0.12 * Math.sin(etat.pas * 0.7 + i)), feu.rayon)
      }
      armeTenue = armeEnMain(etat.arme) !== null
      const proportions = PROPORTIONS[armeEnMain(etat.arme) ?? 'pistolet']
      arme.scale.set(...proportions)
      arme.position.z = -0.45 - (proportions[2] - 1) * 0.2
      camera.position.set(x, pieds + avant.joueur.yeux + (etat.joueur.yeux - avant.joueur.yeux) * part - (vue.baisse ?? 0), z)
      // Le recul relève la vue ; viser resserre le champ ; recharger fait sortir l'arme du cadre.
      camera.rotation.set(Math.min(Math.PI / 2, vue.tangage + (etat.arme.recul * Math.PI) / 180), vue.lacet, vue.roulis ?? 0)
      // Ni lacet ni tangage : le centre de l'image reste où l'on vise.
      const seisme = partDesSecousses * Math.max(secoue, Math.max(0, (finDuSeisme - maintenant) / (1000 * SEISME)) ** 0.7)
      if (seisme) {
        const t = maintenant / 1000
        camera.position.y += 0.07 * seisme * Math.sin(t * 47)
        camera.position.x += 0.05 * seisme * Math.sin(t * 39 + 1)
        camera.rotation.z += 0.022 * seisme * Math.sin(t * 31)
      }
      camera.fov += ((etat.arme.vise ? (armeEnMain(etat.arme) === 'precision' ? CHAMP_LUNETTE : CHAMP_VISEE) : CHAMP) - camera.fov) * lissage
      arme.position.y += ((etat.arme.recharge > 0 ? -0.7 : -0.2) - arme.position.y) * lissage
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      habiller?.()
      // Ce qu'on tient se dessine à part, au plus près de l'œil. Le décor commence alors plus loin : au bout de la ville, un crépi à trois centimètres de sa brique s'y mêlait (porteur, 2026-12-31).
      const tenus = camera.children.filter((o) => o.visible)
      for (const o of tenus) o.visible = false
      // Accroupi ou les yeux levés, un plafond bas est plus près que ça : on verrait au travers.
      camera.near = etat.joueur.yeux < 1.5 || camera.rotation.x > 0.15 ? SOUS_PLAFOND : PRES
      camera.updateProjectionMatrix()
      moteur.autoClear = true
      moteur.render(scene, camera)
      if (!tenus.length) return
      for (const o of tenus) o.visible = true
      camera.near = TOUT_PRES
      camera.updateProjectionMatrix()
      moteur.autoClear = false
      moteur.clearDepth()
      moteur.render(camera, camera)
      moteur.autoClear = true
    },
  }
}

interface Position {
  x: number
  z: number
  pieds: number
}
