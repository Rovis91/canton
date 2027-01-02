// Ce qui distingue une goule de sa voisine, tiré au hasard : son corps, ses habits, sa peau, ses cheveux, sa taille, sa façon de se tenir.
// Les fichiers ne portent qu'un exemplaire de chaque corps ; les autres apparences en sont taillées ici, au chargement. Sans affichage.
import * as THREE from 'three'
import style from '../style/style.json'
import type { Plaque } from '../partie/boss.ts'
import type { TypeEnnemi } from '../partie/ennemis.ts'
import type { Porte } from './filet.ts'
import { cuirasser } from './plomb.ts'
import { creerTirage, entre, parmi } from './tirage.ts'

/** Les corps de chaque ennemi, et combien d'apparences on taille dans chacun. */
export const CORPS = { goule: ['base', 'femme', 'gros'], brute: ['brute', 'batteur'], sprinteuse: ['sprinteuse'], echafaudeur: ['echafaudeur'], pecheur: ['pecheur'], boss: ['boss'], chien: ['chien'], aquatique: ['aquatique'], porteur: ['base', 'femme'], dragon: ['base'], moine: ['moine'] } as const satisfies Record<TypeEnnemi, readonly string[]>
export type NomCorps = (typeof CORPS)[TypeEnnemi][number]
export const PAR_CORPS: Record<TypeEnnemi, number> = { goule: 8, brute: 6, sprinteuse: 7, echafaudeur: 6, pecheur: 6, boss: 1, chien: 3, aquatique: 5, porteur: 4, dragon: 1, moine: 4 }

/** L'apparence du n-ième ennemi de son type, parmi `total` : les suivants n'ont ni son corps ni la sienne, et elle ne revient qu'après toutes les autres. */
export const rangApparence = (n: number, total: number) => (n * 5) % total

const TEINTES = Object.keys(style.palette)
const teinte = (nom: keyof typeof style.palette) => TEINTES.indexOf(nom)
/** Les couleurs de chaque pièce : du coton et de la toile de tous les jours (docs/EPOQUE.md), déteints. L'orange reste aux dangers et au chiffon. */
const HABITS = {
  chemise: ['coton-vert', 'indigo', 'coton-ecru', 'charbon', 'drap', 'brun', 'kaki', 'acier', 'coton-noir', 'pourri'],
  pantalon: ['coton-noir', 'indigo', 'charbon', 'drap', 'pourri', 'kaki', 'brun'],
  tablier: ['coton-ecru', 'cuir', 'indigo', 'kaki', 'ciment'],
  ceinture: ['corde', 'coton-ecru', 'coton-noir'],
  peau: ['peau-grise', 'peau-plombee', 'pourri'],
  cheveux: ['cheveux-noirs', 'cheveux-noirs', 'cheveux-noirs', 'acier'],
} as const
/** Le bras que les plaques ont pris dans chaque modèle (plaques_bras de outils/blender/goules.py), et de combien elles l'usent. La sprinteuse, l'échafaudeur et le pêcheur les ont aux deux, et les gardent. */
const BRAS_PRIS = { base: 'g', femme: 'd', gros: 'g', brute: 'd', batteur: 'g' } as const satisfies Record<Exclude<NomCorps, 'sprinteuse' | 'echafaudeur' | 'pecheur' | 'boss' | 'chien' | 'aquatique' | 'moine'>, string>
const PLAQUES = 0.3
/** Le poil des chiens du quartier : brun, noir, fauve terne. Jamais roux : l'orange est à leur chiffon. */
const PELAGES = ['brun', 'cheveux-noirs', 'sciage'] as const
/** Le filet du pêcheur, que son modèle porte deux fois, et la teinte de chaque morceau : le jeu n'en montre qu'un, ou aucun. Dans le fichier, leurs teintes ne servent qu'à les distinguer. */
const FILETS = { epaule_fond: 'charbon', epaule_mailles: 'ciment', main_fond: 'charbon', main_mailles: 'ciment' } as const
/** L'armure du boss : une teinte de plomb pour ses six plaques, une plus sombre pour les étuis de ses braises. Dans le fichier, leurs teintes ne servent qu'à les distinguer. */
const PLOMB = { plaque_tete: 'acier', plaque_torse: 'acier', plaque_dos: 'acier', plaque_epauleGauche: 'acier', plaque_epauleDroite: 'acier', plaque_jambes: 'acier', etuis: 'noyer' } as const
/** Ce que la goule aquatique a ramené du fond : tel que son modèle le fait. */
const DU_FOND = ['algues', 'coquilles'] as const
/** Le chapelet et la cloche du moine : tels que son modèle les fait. */
const DU_TEMPLE = ['chapelet', 'cloche'] as const
type Piece = (typeof DU_FOND)[number] | (typeof DU_TEMPLE)[number] | keyof typeof HABITS | 'oeil' | 'dents' | 'chiffon' | keyof typeof FILETS | keyof typeof PLOMB
/** Ni usées ni salies par le tirage. */
const INTACTES: Piece[] = ['oeil', 'dents', 'cheveux', ...DU_FOND, ...DU_TEMPLE]

/** Un corps lu, dont on taille des apparences. */
export interface Etoffe {
  geometrie: THREE.BufferGeometry
  /** Le rang de matière et de teinte de chaque pièce dans le fichier : ce qui dit à quelle pièce appartient un sommet. */
  pieces: Record<Piece, [matiere: number, teinte: number]>
  /** Les os, dans l'ordre du squelette, et leur place au repos (m). */
  os: { nom: string; place: THREE.Vector3 }[]
  taille: number
}
/** Ce qui se tire pour une apparence : le même pour le corps de près et celui de loin. */
export interface Apparence {
  teintes: Partial<Record<Piece, number>>
  /** Les pièces qu'elle n'a pas. */
  sans: Set<Piece>
  /** Combien ses habits et sa peau sont plus usés, plus sombres que le modèle. */
  usure: { habits: number; peau: number }
  ton: { chemise: number; pantalon: number; peau: number }
  mousse: number
  /** Des brûlures : la peau y tombe en plaques, le tissu en lambeaux. L'os autour duquel elles sont, leur rayon (m). */
  brulures: { os: string; decale: [number, number, number]; rayon: number }[]
  /** De combien chaque bras a plus de plaques que dans le modèle : elles changent de bras, en prennent deux ou aucun. */
  plaques: { g: number; d: number }
  /** De combien la chair s'écarte des os (m), et les traits du visage. */
  chair: { ventre: number; poitrine: number; bras: number; jambes: number }
  visage: { machoire: number; nez: number; long: number; joues: number; crane: number }
}
const BRULABLES = ['tete', 'epaule_g', 'epaule_d', 'avantbras_g', 'avantbras_d', 'poitrine', 'jambe_g', 'jambe_d']

/** Les apparences d'un corps. Les couleurs de chemise se suivent sans se répéter : c'est ce que l'œil retient d'abord. */
export function tirerApparences(nom: NomCorps, combien: number): Apparence[] {
  const rang = Object.values(CORPS).flat().indexOf(nom)
  const coursiere = nom === 'sprinteuse'
  const pecheur = nom === 'pecheur'
  const grimpeur = nom === 'echafaudeur'
  const moine = nom === 'moine'
  const brulables = coursiere ? BRULABLES.filter((os) => !os.startsWith('jambe')) : BRULABLES // le mal lui a laissé ses jambes
  const t = creerTirage(1959 + 31 * rang)
  const [maigre, epais] = coursiere || grimpeur ? [-0.006, 0.003] : nom === 'gros' || nom === 'brute' || nom === 'batteur' ? [-0.006, 0.03] : [-0.008, 0.012]
  // Il n'y a qu'un soldat aux braises : tel que son modèle le fait.
  if (nom === 'boss')
    return [{
      teintes: Object.fromEntries(Object.entries(PLOMB).map(([piece, nomDeTeinte]) => [piece, teinte(nomDeTeinte)])), sans: new Set(), usure: { habits: 0, peau: 0 }, ton: { chemise: 0, pantalon: 0, peau: 0 }, mousse: 0,
      brulures: [], plaques: { g: 0, d: 0 }, chair: { ventre: 0, poitrine: 0, bras: 0, jambes: 0 }, visage: { machoire: 0, nez: 0, long: 0, joues: 0, crane: 0 },
    }]
  // Son mal et ses traits sont dans son modèle ; d'un chien à l'autre, le poil et la peau changent. Tous ont leur chiffon : de loin, dans l'ombre, c'est lui qu'on voit.
  if (nom === 'chien')
    return Array.from({ length: combien }, (_, i) => ({
      teintes: { cheveux: teinte(PELAGES[i % PELAGES.length]!), peau: teinte(HABITS.peau[i % 2]!) }, sans: new Set<Piece>(), usure: { habits: entre(t, -0.1, 0.1), peau: entre(t, -0.05, 0.1) }, ton: { chemise: 0, pantalon: 0, peau: entre(t, -0.1, 0.08) }, mousse: 0,
      brulures: [], plaques: { g: 0, d: 0 }, chair: { ventre: 0, poitrine: 0, bras: 0, jambes: 0 }, visage: { machoire: 0, nez: 0, long: 0, joues: 0, crane: 0 },
    }))
  return Array.from({ length: combien }, (_, i) => {
    const chair = entre(t, maigre, epais)
    const sans = new Set<Piece>()
    if (nom === 'femme' ? t() < 0.15 : t() < 0.4) sans.add('cheveux')
    if (t() < 0.45 && !grimpeur && !moine) sans.add('tablier') // les leurs disent qui ils sont : des lames de bambou, l'écharpe du moine
    if (t() < 0.6 && !coursiere && !grimpeur && !pecheur && !moine && nom !== 'aquatique') sans.add('chiffon') // les leurs se voient de loin : on les reconnaît à lui
    const teintes: Apparence['teintes'] = {}
    for (const piece of Object.keys(HABITS) as (keyof typeof HABITS)[]) teintes[piece] = teinte(parmi(t, HABITS[piece]))
    teintes.chemise = teinte(HABITS.chemise[(i * 3 + rang * 4) % HABITS.chemise.length]!)
    if (grimpeur || moine) delete teintes.tablier
    if (moine) delete teintes.chemise // sa robe ocre : on le reconnaît à elle
    // Verdie par l'eau : sa peau dit d'où elle sort.
    if (nom === 'aquatique') Object.assign(teintes, { peau: teinte('vert-de-gris'), cheveux: teinte('cheveux-noirs') })
    if (pecheur) for (const [piece, nomDeTeinte] of Object.entries(FILETS)) teintes[piece as Piece] = teinte(nomDeTeinte)
    const pris = parmi(t, ['g', 'd', 'gd', ''])
    const plaques = { g: pris.includes('g') ? PLAQUES : 0, d: pris.includes('d') ? PLAQUES : 0 }
    if (nom === 'sprinteuse' || nom === 'echafaudeur' || nom === 'pecheur' || nom === 'aquatique' || nom === 'moine') plaques.g = plaques.d = 0
    else plaques[BRAS_PRIS[nom]] -= PLAQUES
    return {
      teintes,
      sans,
      usure: { habits: entre(t, -0.2, 0.14), peau: entre(t, -0.14, 0.02) },
      ton: { chemise: entre(t, -0.2, 0.04), pantalon: entre(t, -0.2, 0.04), peau: entre(t, -0.16, 0.08) },
      mousse: t() < 0.3 ? entre(t, 0.1, 0.25) : 0,
      brulures: Array.from({ length: Math.floor(entre(t, 0, 3.99)) }, () => ({ os: parmi(t, brulables), decale: [entre(t, -0.07, 0.07), entre(t, -0.05, 0.1), entre(t, -0.06, 0.1)], rayon: entre(t, 0.09, 0.2) })),
      plaques,
      chair: { ventre: chair + entre(t, 0, Math.max(0, epais)), poitrine: chair * 0.6, bras: chair * 0.35, jambes: chair * 0.5 },
      visage: { machoire: entre(t, -0.14, 0.16), nez: entre(t, -0.004, 0.012), long: entre(t, -0.07, 0.08), joues: entre(t, -0.006, 0.007), crane: entre(t, -0.04, 0.06) },
    }
  })
}

const cloche = (x: number, largeur: number) => Math.exp(-((x / largeur) ** 2))
const borne = (v: number) => Math.min(1, Math.max(0, v))

/** Taille une apparence : la forme du corps, ses teintes et son usure changent ; ses uv, ses normales et ses attaches restent partagées avec le modèle. */
export function tailler({ geometrie, pieces, os, taille }: Etoffe, a: Apparence): THREE.BufferGeometry {
  const lu = (nom: string) => geometrie.getAttribute(nom) as THREE.BufferAttribute
  const [position, normale, rangs, couleur, attaches, poids] = ['position', 'normal', 'uv2', 'color', 'skinIndex', 'skinWeight'].map(lu) as [THREE.BufferAttribute, ...THREE.BufferAttribute[]]
  const n = position.count
  const [P, R, C] = [new Float32Array(3 * n), new Uint16Array(2 * n), new Uint8Array(4 * n)]
  const piecesDuFichier = new Map(Object.entries(pieces).map(([nom, [m, t]]) => [m * 256 + t, nom as Piece]))
  const pieceDe: Piece[] = []
  const place = Object.fromEntries(os.map((o) => [o.nom, o.place]))
  const chairDe = os.map(({ nom }) => {
    const base = nom.split('_')[0]!
    if (base === 'bassin' || base === 'ventre') return a.chair.ventre
    if (base === 'poitrine' || base === 'epaule') return a.chair.poitrine
    if (base === 'bras' || base === 'avantbras') return a.chair.bras
    return base === 'cuisse' || base === 'jambe' ? a.chair.jambes : 0
  })
  const plaquesDe = os.map(({ nom }) => (/^(epaule|bras|avantbras|main)_/.test(nom) ? a.plaques[nom.endsWith('_g') ? 'g' : 'd'] : 0))
  const deLaTete = os.map(({ nom }) => (nom === 'tete' || nom === 'machoire' ? 1 : 0))
  const foyers = a.brulures.map(({ os: nom, decale, rayon }) => ({ centre: place[nom]!.clone().add(new THREE.Vector3(...decale)), rayon: rayon * taille }))
  const tete = place.tete!
  const v = new THREE.Vector3()
  for (let i = 0; i < n; i++) {
    const piece = piecesDuFichier.get(Math.round(rangs!.getX(i)) * 256 + Math.round(rangs!.getY(i)))
    if (!piece) throw new Error(`sommet ${i} : sa matière et sa teinte ne sont celles d'aucune pièce`)
    pieceDe[i] = piece
    let [chair, crane, plaques] = [0, 0, 0]
    for (let k = 0; k < 4; k++) {
      const [ou, part] = [attaches!.getComponent(i, k), poids!.getComponent(i, k)]
      chair += chairDe[ou]! * part
      crane += deLaTete[ou]! * part
      plaques += plaquesDe[ou]! * part
    }
    v.fromBufferAttribute(position, i)
    const usee = foyers.reduce((s, f) => Math.max(s, 1 - v.distanceTo(f.centre) / f.rayon), 0)
    // La chair pousse le long des normales : les habits suivent d'autant ce qu'ils couvrent.
    v.x += normale!.getX(i) * chair * taille
    v.y += normale!.getY(i) * chair * taille * 0.3
    v.z += normale!.getZ(i) * chair * taille
    if (crane > 0) {
      // Le visage, dans des mètres d'une goule de 1,66 m depuis la base du crâne : la mâchoire en bas, le nez à mi-hauteur, devant.
      const [x, y, z] = [v.x, v.y - tete.y, v.z - tete.z].map((c) => c / taille) as [number, number, number]
      const bas = 1 - borne((y - 0.005) / 0.07)
      const devant = borne((z - 0.03) / 0.05)
      const { machoire, nez, long, joues, crane: gros } = a.visage
      v.x += crane * taille * (x * (machoire * bas + gros) + Math.sign(x) * joues * cloche(Math.abs(x) - 0.05, 0.02) * cloche(y - 0.05, 0.03) * devant)
      v.y += crane * taille * y * long
      v.z += crane * taille * (nez * cloche(x, 0.016) * cloche(y - 0.055, 0.022) * devant + z * gros * 0.6)
    }
    P.set([v.x, v.y, v.z], 3 * i)
    const habit = piece !== 'peau' && !INTACTES.includes(piece)
    const ton = piece === 'peau' ? a.ton.peau : piece === 'chemise' ? a.ton.chemise : piece === 'pantalon' ? a.ton.pantalon : 0
    const enPlus = INTACTES.includes(piece) ? 0 : (habit ? a.usure.habits + 0.3 * borne(2 * usee) : a.usure.peau + plaques + 0.25 * borne(2 * usee))
    R.set([rangs!.getX(i), a.teintes[piece] ?? rangs!.getY(i)], 2 * i)
    C.set([255 * borne(couleur!.getX(i) + enPlus), 255 * borne(couleur!.getY(i) + (habit ? a.mousse : 0)), 255 * borne(couleur!.getZ(i) + ton - (habit ? 0.18 : 0.34) * borne(2 * usee)), 0], 4 * i)
  }
  const index = geometrie.getIndex()!
  /** Les triangles de cette apparence, avec son filet à cet endroit. */
  const garder = (porte: string) => {
    const triangles: number[] = []
    for (let i = 0; i < index.count; i += 3) {
      const piece = pieceDe[index.getX(i)]!
      if (!a.sans.has(piece) && (!(piece in FILETS) || piece.startsWith(porte))) triangles.push(index.getX(i), index.getX(i + 1), index.getX(i + 2))
    }
    return new THREE.BufferAttribute(new Uint16Array(triangles), 1)
  }
  const neuve = new THREE.BufferGeometry()
  for (const nom of ['normal', 'uv', 'uv1', 'skinIndex', 'skinWeight']) neuve.setAttribute(nom, lu(nom))
  neuve.setAttribute('position', new THREE.BufferAttribute(P, 3))
  neuve.setAttribute('uv2', new THREE.BufferAttribute(R, 2))
  neuve.setAttribute('color', new THREE.BufferAttribute(C, 4, true))
  if ('etuis' in pieces) cuirasser(neuve.setIndex(garder('')), pieceDe.map((piece) => (piece.startsWith('plaque_') ? (piece.slice(7) as Plaque) : null)))
  if (!('main_fond' in pieces)) return neuve.setIndex(garder(''))
  // Trois peaux aux mêmes sommets, qui se connaissent (`porter`).
  const portes: Record<Porte, THREE.BufferGeometry> = { epaule: neuve, main: new THREE.BufferGeometry(), rien: new THREE.BufferGeometry() }
  for (const [porte, peau] of Object.entries(portes)) {
    for (const [nom, valeurs] of Object.entries(neuve.attributes)) peau.setAttribute(nom, valeurs)
    peau.setIndex(garder(porte)).userData.portes = portes
  }
  return neuve
}
