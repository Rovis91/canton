// Par où un ennemi quitte le sol : les sauts d'un étage à l'autre, que tous font, et ce que l'échafaudeur grimpe (murs, fenêtres,
// pièces posées), et les petits trous où passent ceux qui sont assez bas. Géométrie pure, sur les pavés du décor ; la navigation y fait passer ses chemins.
import { coins, distanceAuVolume, type Decor, type Pave, type Volume } from './decor.ts'
import type { Point } from './navigation.ts'

/** Un passage hors du sol, de `de` à `vers`, par-dessus la hauteur `par` ; un trou reste au ras du sol. */
export interface Lien {
  sorte: 'saut' | 'grimpe' | 'trou'
  de: Point
  vers: Point
  par: number
  /** Pour grimper : où il s'élève, où il se décale là-haut s'il le faut, puis où il redescend, tout contre ce qu'il escalade. */
  contre?: Sol[]
}
type Sol = Pick<Point, 'x' | 'z'>
/** Un endroit d'où partir, et la direction (unitaire, au sol) où regarder : un bord du sol des ennemis, ou un côté d'une pièce posée. */
export interface Bord extends Point {
  dx: number
  dz: number
  /** Le premier écart à essayer, au lieu d'`ECARTS` : l'autre côté de la pièce, hors de ce qu'elle ferme aux ennemis. */
  ecart?: number
}

/**
 * La place que prend le corps qui passe (rayon, hauteur), de combien il descend et jusqu'où il s'élève au-dessus de son départ. Tous
 * sautent un garde-corps (1,05 m) et un étage (4,5 m), la brute comprise ; l'échafaudeur monte plus haut qu'un étage et son mur.
 */
export const PASSAGES = {
  saut: { rayon: 0.5, hauteur: 2.2, chute: [1.5, 6], monte: 1.2 },
  grimpe: { rayon: 0.35, hauteur: 1.1, chute: [-0.3, 7], monte: 7 },
  trou: { rayon: 0.35, hauteur: 0.9 },
} as const
/** Ce qu'un passage enjambe au sol, de son départ à son arrivée : le premier de ces écarts où il y a la place. */
const ECARTS = [1, 1.2, 1.4, 1.6, 1.8, 2, 2.2, 2.4]
/** Un grimpeur touche ce qu'il escalade : à cette distance au plus de l'axe de son corps, le sol des ennemis s'arrêtant à 60 cm des murs. */
const PRISE = 0.95
/** Sous une ouverture, le vide d'une porte : il monte par le mur d'à côté, à cette distance au plus, et se décale là-haut le long de la façade. */
const DE_COTE = 4
/** L'appui d'une fenêtre, au plus, au-dessus du plancher d'où l'on en sort. */
const APPUI = 1.2
/** Contre le mur, l'axe de son corps est à cette distance de la face : ses mains, son tronc et les balles tombent juste sur le modèle. */
const CONTRE = 0.42
/** Deux passages de même sorte ne partent pas de plus près que cela. */
const ESPACEMENT = 2
/** Ce que des pieds passent sans que ce soit un obstacle. */
const MARCHE = 0.35

interface Obstacle {
  volume: Volume
  bas: number
  haut: number
}
const CASE = 4

/** Les pavés rangés par cases de 4 m : chercher un passage ne regarde que ceux d'alentour. */
function ranger(volumes: Volume[]) {
  const cases = new Map<string, Obstacle[]>()
  for (const volume of volumes as (Volume & Partial<Pave>)[]) {
    const { centre: [, y], taille: [l, h, p], pente = 0, penteNord = 0 } = volume
    // Une rampe compte pour le bloc qui la contient.
    const [demiL, demiP] = [(Math.abs(Math.cos(pente)) * l + Math.abs(Math.sin(pente)) * h) / 2, (Math.abs(Math.cos(penteNord)) * p + Math.abs(Math.sin(penteNord)) * h) / 2]
    const demiH = (pente ? Math.abs(Math.sin(pente)) * l + Math.cos(pente) * h : Math.abs(Math.sin(penteNord)) * p + Math.cos(penteNord) * h) / 2
    const obstacle = { volume: { centre: volume.centre, taille: [2 * demiL, 2 * demiH, 2 * demiP], lacet: volume.lacet ?? 0 } satisfies Volume, bas: y - demiH, haut: y + demiH }
    const tour = coins(obstacle.volume, 1)
    const [xs, zs] = [tour.map(([a]) => a), tour.map(([, b]) => b)]
    for (let i = Math.floor(Math.min(...xs) / CASE); i <= Math.floor(Math.max(...xs) / CASE); i++)
      for (let k = Math.floor(Math.min(...zs) / CASE); k <= Math.floor(Math.max(...zs) / CASE); k++) {
        const cle = `${i} ${k}`
        cases.get(cle)?.push(obstacle) ?? cases.set(cle, [obstacle])
      }
  }
  return (x: number, z: number, rayon: number) => (cases.get(`${Math.floor(x / CASE)} ${Math.floor(z / CASE)}`) ?? []).filter((o) => distanceAuVolume({ x, z }, o.volume) < rayon)
}
type Autour = ReturnType<typeof ranger>

/** Le passage de cette sorte qui part de ce bord : par-dessus quoi, et où il retombe ; null s'il n'y a pas la place. */
function passer(sorte: 'saut' | 'grimpe', { x, y, z, dx, dz, ecart: premier }: Bord, autour: Autour, surLeSol: (p: Point) => Point | null): Pick<Lien, 'par' | 'vers' | 'contre'> | null {
  const { rayon, hauteur, chute, monte } = PASSAGES[sorte]
  const auDepart = autour(x, z, rayon)
  suivant: for (const ecart of premier ? [premier, premier + 0.3, premier + 0.6] : ECARTS) {
    const pas = Math.ceil(ecart / 0.2)
    const colonnes = Array.from({ length: pas + 1 }, (_, i) => autour(x + (dx * ecart * i) / pas, z + (dz * ecart * i) / pas, rayon))
    // Le plus bas passage au-dessus de tout ce qui barre d'un bout à l'autre.
    let par = y + 0.05
    for (let trop = true; trop; ) {
      trop = false
      for (const colonne of colonnes)
        for (const { bas, haut } of colonne)
          if (haut > par + 1e-6 && bas < par + hauteur) {
            par = haut
            trop = true
          }
      if (par - y > monte) continue suivant
    }
    // Rien au-dessus de sa tête au départ, puis la chute jusqu'au premier sol.
    if (auDepart.some(({ bas, haut }) => haut > y + MARCHE && bas < par + hauteur)) continue
    let bout: Sol = { x: x + dx * ecart, z: z + dz * ecart }
    const enFace = bout
    const sol = Math.max(-Infinity, ...autour(bout.x, bout.z, 0.05).filter(({ haut }) => haut <= par + 1e-6).map(({ haut }) => haut))
    if (!(y - sol >= chute[0] && y - sol <= chute[1])) continue
    const tenable = (p: Sol) => !autour(p.x, p.z, rayon).some(({ bas, haut }) => haut > sol + MARCHE && bas < par + hauteur)
    if (!tenable(bout)) continue
    if (sorte === 'grimpe') {
      // Rien ne se dresse là : un trou dans le sol des ennemis (sous un bidon), dont ils font le tour.
      if (par - sol <= MARCHE) continue
      const tient = (cx: number, cz: number, de: number) => {
        const prises = autour(cx, cz, PRISE)
        for (let h = de + 1; h < par - 0.5; h += 0.5) if (!prises.some(({ bas, haut }) => bas < h + 0.5 && haut > h - 0.5)) return false
        return true
      }
      if (!tient(x + dx * 0.3, z + dz * 0.3, y)) continue
      if (!tient(bout.x - dx * 0.3, bout.z - dz * 0.3, sol)) {
        // Un étage plus bas seulement ; de l'un à l'autre, rien devant la façade, et son rebord ou l'appui de la fenêtre sous la main.
        if (premier || par > y + APPUI || y - sol < 2) continue
        let pied: Sol | undefined
        cote: for (const sens of [1, -1])
          for (let d = 0.25; d <= DE_COTE; d += 0.25) {
            const p = { x: bout.x - dz * sens * d, z: bout.z + dx * sens * d }
            const dessous = autour(p.x, p.z, 0.05).some(({ haut }) => Math.abs(haut - sol) < 0.05)
            const rebord = autour(p.x - dx * 0.3, p.z - dz * 0.3, PRISE).some(({ bas, haut }) => bas < par && haut > par - 0.5)
            if (!dessous || !rebord || !tenable(p)) break
            if (tient(p.x - dx * 0.3, p.z - dz * 0.3, sol) && (!pied || d < Math.hypot(pied.x - bout.x, pied.z - bout.z))) {
              pied = p
              continue cote
            }
          }
        if (!pied) continue
        bout = pied
      }
    }
    // Trop près du mur pour leur sol, au pied : l'écart suivant y tombe peut-être.
    if (sorte === 'grimpe' && !surLeSol({ ...bout, y: sol })) continue
    if (sorte === 'saut') return { par, vers: { ...bout, y: sol } }
    // D'un bout vers l'autre, le dernier endroit avant que son corps ne touche ce qui se dresse là.
    const approcher = (depuis: Sol, sens: number, pied: number): Sol => {
      let la = depuis
      for (let d = 0.02; d < ecart; d += 0.02) {
        const p = { x: depuis.x + sens * dx * d, z: depuis.z + sens * dz * d }
        if (autour(p.x, p.z, CONTRE).some(({ bas, haut }) => haut > pied + MARCHE && bas < par + hauteur)) break
        la = p
      }
      return la
    }
    return { par, vers: { ...bout, y: sol }, contre: [approcher({ x, z }, 1, y), ...(bout === enFace ? [] : [enFace]), approcher(bout, -1, sol)] }
  }
  return null
}

const loin = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
const changeDEtage = ({ de, vers }: Pick<Lien, 'de' | 'vers'>) => Math.abs(de.y - vers.y) > 1.4

/**
 * Les passages qui partent de ces bords. `sol` pose un point sur le sol des ennemis, ou rend null : ni toit ni dessus de caisse, donc
 * aucun passage ne mène où un ennemi resterait. Un saut ne se fait que vers le bas ; ce qui se grimpe se prend dans les deux sens.
 */
export function chercherLiens(bords: Bord[], volumes: Volume[], sol: (p: Point) => Point | null, sortes: ('saut' | 'grimpe')[] = ['saut', 'grimpe']): Lien[] {
  const autour = ranger(volumes)
  const liens: Lien[] = []
  for (const sorte of sortes)
    for (const bord of bords) {
      const voisins = liens.filter((l) => l.sorte === sorte && (loin(l.de, bord) < ESPACEMENT || (sorte === 'grimpe' && loin(l.vers, bord) < ESPACEMENT)))
      // Une caisse qu'on enjambe devant une fenêtre ne tient pas lieu de la fenêtre.
      if (voisins.some(changeDEtage)) continue
      const trouve = passer(sorte, bord, autour, sol)
      if (!trouve || (voisins.length && !changeDEtage({ de: bord, vers: trouve.vers }))) continue
      const [de, vers] = [sol(bord), sol(trouve.vers)]
      if (de && vers) liens.push({ ...trouve, sorte, de, vers })
    }
  return liens
}

/** Un passage par trou, d'un côté du mur à l'autre, là où le sol des ennemis reprend. */
export function liensDesTrous(trous: Decor['trous'] = [], sol: (p: Point) => Point | null): Lien[] {
  return trous.map(({ x, z, axe, epaisseur, pieds = 0 }) => {
    const bout = (sens: number) => {
      for (const ecart of [0.6, 0.7, 0.8, 0.9, 1]) {
        const recul = sens * (epaisseur / 2 + ecart)
        const p = sol({ x: x + (axe === 'x' ? recul : 0), y: pieds, z: z + (axe === 'z' ? recul : 0) })
        if (p) return p
      }
      throw new Error(`Le trou en (${x} ; ${z}) ne donne pas sur le sol des ennemis`)
    }
    const [de, vers] = [bout(-1), bout(1)]
    return { sorte: 'trou', de, vers, par: Math.max(de.y, vers.y) }
  })
}

/** Les bords d'une pièce posée : le milieu de ses deux longs côtés, là où le sol des ennemis reprend. */
export function bordsDUnePiece({ centre: [x, y, z], taille: [l, h, p], lacet = 0 }: Volume): Bord[] {
  const [demi, angle] = l >= p ? [p / 2, lacet] : [l / 2, lacet + Math.PI / 2]
  const recul = demi + 0.75
  return [1, -1].map((sens) => {
    const [dx, dz] = [-sens * Math.sin(angle), -sens * Math.cos(angle)]
    return { x: x - dx * recul, y: y - h / 2, z: z - dz * recul, dx, dz, ecart: 2 * recul }
  })
}

/** Ce passage reste libre une fois ces pièces posées. */
export function resteLibre({ sorte, de, vers, par }: Lien, pieces: Volume[]): boolean {
  const { rayon, hauteur } = PASSAGES[sorte]
  return pieces.every((piece) => {
    const [bas, haut] = [piece.centre[1] - piece.taille[1] / 2, piece.centre[1] + piece.taille[1] / 2]
    return [0, 0.25, 0.5, 0.75, 1].every((t) => {
      const pied = t === 0 ? de.y : t === 1 ? vers.y : par
      return distanceAuVolume({ x: de.x + (vers.x - de.x) * t, z: de.z + (vers.z - de.z) * t }, piece) >= rayon || haut <= pied + 0.05 || bas >= par + hauteur
    })
  })
}
