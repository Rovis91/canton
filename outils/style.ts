// Contrôle de style : échoue quand un modèle .glb sort des règles de src/style/style.json. Notice : docs/STYLE.md.
//   node outils/style.ts <genre> <fichier.glb>...      genres : decor, arme, personnage, personnage-loin
// Dans un test : import { controler } from './style.ts', puis expect(controler('personnage', chemin).fautes).toEqual([]).
import { existsSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'
import { detasser } from '../src/objets/glb.ts'

type Nombres = number[]
interface Noeud { name?: string; mesh?: number; skin?: number; children?: number[]; scale?: Nombres; rotation?: Nombres; translation?: Nombres; matrix?: Nombres }
interface Glb {
  nodes: Noeud[]
  meshes: { primitives: { attributes: Record<string, number>; indices?: number; mode?: number }[] }[]
  accessors: { bufferView?: number; byteOffset?: number; componentType: number; count: number; type: string; normalized?: boolean }[]
  bufferViews: { byteOffset?: number; byteLength: number; byteStride?: number }[]
  skins?: { joints: number[] }[]
  animations?: { name?: string; channels: unknown[] }[]
  images?: unknown[]
  textures?: unknown[]
  materials?: unknown[]
  scenes?: { extras?: { pasUv?: number } }[]
}
const LIRE = { 5120: ['readInt8', 1, 127], 5121: ['readUInt8', 1, 255], 5122: ['readInt16LE', 2, 32767], 5123: ['readUInt16LE', 2, 65535], 5125: ['readUInt32LE', 4, 1], 5126: ['readFloatLE', 4, 1] } as const
const TAILLES: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }

function ouvrir(brut: Buffer) {
  if (brut.readUInt32LE(0) !== 0x46546c67) throw new Error('ce fichier n’est pas un .glb')
  const octets = Buffer.from(detasser(new Uint8Array(brut).buffer))
  const long = octets.readUInt32LE(12)
  const json = JSON.parse(octets.subarray(20, 20 + long).toString()) as Glb
  const donnees = octets.subarray(28 + long)
  const lire = (rang: number): Nombres[] => {
    const a = json.accessors[rang]!
    const vue = json.bufferViews[a.bufferView ?? -1]
    if (!vue) throw new Error('données compressées ou absentes : exporter sans compression')
    const [methode, pas, plein] = LIRE[a.componentType as keyof typeof LIRE]
    const n = TAILLES[a.type]!
    const debut = (vue.byteOffset ?? 0) + (a.byteOffset ?? 0)
    return Array.from({ length: a.count }, (_, i) => Array.from({ length: n }, (_, k) => donnees[methode](debut + i * (vue.byteStride ?? n * pas) + k * pas) / (a.normalized ? plein : 1)))
  }
  return { json, lire }
}
const moins = (a: Nombres, b: Nombres) => a.map((v, i) => v - b[i]!)
const croix = ([a, b, c]: Nombres, [d, e, f]: Nombres) => [b! * f! - c! * e!, c! * d! - a! * f!, a! * e! - b! * d!]
const long = (a: Nombres) => Math.hypot(...a)
const point = (a: Nombres, b: Nombres) => a.reduce((s, v, i) => s + v * b[i]!, 0)

/** L'écart entre une surface ronde et les plats qui l'imitent, en mm, à chaque arête douce : ce que l'œil voit comme une facette. `plates` :
 *  l'aire (doublée) des triangles dont les trois arêtes sont à plat, un plat redécoupé ; `vives` : la longueur des arêtes vives. */
export function ecarts(P: Nombres[], index: Nombres, angleRond: number) {
  const cles = P.map((p) => p.map((v) => Math.round(v * 2e4)).join())
  interface Bord { n: Nombres; large: number; long: number; tri: number }
  const aretes = new Map<string, Bord[]>()
  const [aires, aPlat]: [Nombres, Nombres] = [[], []]
  for (let i = 0; i < index.length; i += 3) {
    const t = [index[i]!, index[i + 1]!, index[i + 2]!]
    const n = croix(moins(P[t[1]!]!, P[t[0]!]!), moins(P[t[2]!]!, P[t[0]!]!))
    const double = long(n)
    if (double < 1e-10) continue
    aires[i] = double
    aPlat[i] = 0
    for (let k = 0; k < 3; k++) {
      const [a, b] = [t[k]!, t[(k + 1) % 3]!]
      const l = long(moins(P[a]!, P[b]!))
      const cle = [cles[a]!, cles[b]!].sort().join('|')
      const liste = aretes.get(cle) ?? []
      liste.push({ n: n.map((v) => v / double), large: double / l, long: l, tri: i })
      aretes.set(cle, liste)
    }
  }
  const mesures: { mm: number; long: number }[] = []
  let vives = 0
  for (const [a, b] of [...aretes.values()].filter((l) => l.length === 2) as [Bord, Bord][]) {
    const angle = Math.acos(Math.min(1, Math.max(-1, point(a.n, b.n))))
    if (angle > (angleRond * Math.PI) / 180) vives += a.long
    else if (angle > 0.035) mesures.push({ mm: (Math.min(a.large, b.large) / 2) * Math.tan(angle / 4) * 1000, long: a.long })
    else for (const { tri } of [a, b]) aPlat[tri]!++
  }
  return { mesures, vives, plates: aires.reduce((s, v, i) => s + (aPlat[i] === 3 ? v : 0), 0) }
}
/** Part de l'image couverte par deux triangles à la fois : leur ombre serait la même. */
export function recouvrement(uv: Nombres[], index: Nombres, cote = 512) {
  const vus = new Uint8Array(cote * cote)
  let [pleins, doubles] = [0, 0]
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => uv[index[i + k]!]!.map((v) => v * cote)) as [Nombres, Nombres, Nombres]
    const aire = (b[0]! - a[0]!) * (c[1]! - a[1]!) - (b[1]! - a[1]!) * (c[0]! - a[0]!)
    if (!aire) continue
    const cotes = (x: number, y: number) => [[a, b], [b, c], [c, a]].map(([p, q]) => ((q![0]! - p![0]!) * (y - p![1]!) - (q![1]! - p![1]!) * (x - p![0]!)) / aire)
    const borne = (k: number, f: (...v: Nombres) => number) => Math.min(cote - 1, Math.max(0, Math.floor(f(a[k]!, b[k]!, c[k]!))))
    for (let y = borne(1, Math.min); y <= borne(1, Math.max); y++) for (let x = borne(0, Math.min); x <= borne(0, Math.max); x++)
      if (cotes(x + 0.5, y + 0.5).every((v) => v > 1e-6)) {
        if (vus[y * cote + x] === 0) pleins++
        else if (vus[y * cote + x] === 1) doubles++
        vus[y * cote + x]!++
      }
  }
  return pleins ? doubles / pleins : 0
}
/** La valeur que 95 % de la longueur ne dépasse pas. */
export function presque(mesures: { mm: number; long: number }[], part = 0.95) {
  const total = mesures.reduce((s, m) => s + m.long, 0)
  let cumul = 0
  for (const m of [...mesures].sort((a, b) => a.mm - b.mm)) if ((cumul += m.long) >= part * total) return m.mm
  return 0
}

const STYLE = JSON.parse(readFileSync(new URL('../src/style/style.json', import.meta.url), 'utf8')) as {
  formes: { angleRond: number; vives: number; plates: number; genres: Record<string, { ecart: number; ecartMedian: number; triangles: [number, number]; finesse: number; etirement: number }> }
  textures: { taille: number; couches: Record<string, { metres: number }> }
  palette: Record<string, string | null>
  budgets: Record<string, number>
}
export const GENRES = Object.keys(STYLE.formes.genres)

/** Les fautes de style d'un fichier, en clair, et les mesures relevées. Aucune faute : le modèle est dans le style. */
export function controler(genre: string, chemin: string) {
  const regle = STYLE.formes.genres[genre]
  if (!regle) throw new Error(`genre inconnu : ${genre} (${GENRES.join(', ')})`)
  const octets = readFileSync(chemin)
  const { json, lire } = ouvrir(octets)
  const [fautes, mesures]: [string[], string[]] = [[], []]
  const couches = Object.entries(STYLE.textures.couches)
  // Peint ou collé au mur : une matière de plus, au quartier seulement (outils/blender/decor/papiers.py).
  if (genre === 'decor') couches.push(['papier', { metres: 8 }])
  const teintes = Object.keys(STYLE.palette).length
  const corps = genre.startsWith('personnage')
  if (json.images?.length || json.textures?.length || json.materials?.length) fautes.push('le fichier embarque sa propre image ou son propre matériau : il doit passer par la matière commune')
  if (corps) {
    if (json.skins?.length !== 1) fautes.push(`un squelette attendu, ${json.skins?.length ?? 0} trouvé`)
    if (json.nodes.filter((n) => n.mesh !== undefined).length !== 1) fautes.push('un seul maillage attendu')
    if (!json.animations?.some((a) => a.channels.length)) fautes.push('aucun mouvement')
    if (json.meshes.some((m) => m.primitives.length > 1)) fautes.push('une seule matière attendue : le maillage est coupé en plusieurs morceaux')
  }
  const pasUv = json.scenes?.[0]?.extras?.pasUv ?? 1

  // Une arme se juge entière (assaut-corps, assaut-culasse…), un décor modèle par modèle.
  const groupes = new Map<string, Noeud[]>()
  for (const n of json.nodes) {
    if (n.mesh === undefined) continue
    const cle = genre === 'arme' ? (n.name ?? '').split('-')[0]! : (n.name ?? '?')
    groupes.set(cle, [...(groupes.get(cle) ?? []), n])
  }
  if (!groupes.size) fautes.push('aucun maillage')
  for (const [nom, noeuds] of groupes) {
    const dire = (texte: string) => fautes.push(`${nom} : ${texte}`)
    let [triangles, vives, plates, aireTotale, aireEcrasee, aireFacettes, aireRetournee] = [0, 0, 0, 0, 0, 0, 0]
    const rondes: { mm: number; long: number }[] = []
    const finesses: { mm: number; long: number }[] = []
    const etires: { mm: number; long: number }[] = []
    for (const n of noeuds) for (const p of json.meshes[n.mesh!]!.primitives) {
      const a = p.attributes
      const manque = ['POSITION', 'TEXCOORD_0', 'TEXCOORD_1', 'TEXCOORD_2', 'COLOR_0', ...(corps ? ['NORMAL', 'JOINTS_0', 'WEIGHTS_0'] : [])].filter((k) => a[k] === undefined)
      if (p.indices === undefined) manque.push('index')
      if (manque.length) {
        dire(`il manque ce que lit la matière commune : ${manque.join(', ')}`)
        continue
      }
      // Le nœud d'un corps à squelette ne compte pas : ce sont ses os qui le placent.
      if ((p.mode ?? 4) !== 4) {
        dire('triangles en bande ou en éventail : exporter de simples triangles')
        continue
      }
      const e = corps ? [1, 1, 1] : (n.scale ?? [1, 1, 1])
      const P = lire(a.POSITION!).map((v) => [v[0]! * e[0]!, v[1]! * e[1]!, v[2]! * e[2]!])
      const index = lire(p.indices!).flat()
      const [uv, lum, rangs] = [lire(a.TEXCOORD_0!), lire(a.TEXCOORD_1!), lire(a.TEXCOORD_2!)]
      const N = corps ? lire(a.NORMAL!) : null
      if ([P, uv, lum, rangs, N ?? []].some((t) => t.some((v) => !v.every(Number.isFinite)))) {
        dire('des nombres invalides dans les positions, les uv ou les normales')
        continue
      }
      if (corps && lire(a.WEIGHTS_0!).some((w) => !(w.reduce((s, v) => s + v, 0) >= 0.98))) dire('des sommets ne suivent aucun os')
      if (corps && lire(a.JOINTS_0!).some((o) => Math.max(...o) >= (json.skins?.[0]?.joints.length ?? 0))) dire('des sommets suivent un os qui n’existe pas')
      if (corps && rangs.some(([m]) => couches[Math.round(m!)]?.[0] === 'feuille')) dire('la matière « feuille » est faite pour les plantes, pas pour un corps')
      const double = corps ? recouvrement(lum, index) : 0
      if (double > 0.02) dire(`l’uv se recouvre sur ${Math.round(100 * double)} % : deux endroits du corps partageraient la même ombre`)
      triangles += index.length / 3
      const r = ecarts(P, index, STYLE.formes.angleRond)
      rondes.push(...r.mesures)
      vives += r.vives
      plates += r.plates
      if (lum.some((v) => Math.min(...v) < -1e-3 || Math.max(...v) > 1.001)) dire('TEXCOORD_1 sort de l’image de lumière (0 à 1)')
      const faux = rangs.find(([m, t]) => !couches[Math.round(m!)] || !(Math.round(t!) >= 0 && Math.round(t!) < teintes) || Math.abs(m! - Math.round(m!)) + Math.abs(t! - Math.round(t!)) > 0.01)
      if (faux) {
        dire(`matière ou teinte hors de la liste commune : rangs ${faux.join(' et ')}`)
        continue
      }
      let melange = 0
      for (let i = 0; i < index.length; i += 3) {
        const t = [index[i]!, index[i + 1]!, index[i + 2]!]
        if (t.some((s) => rangs[s]![0] !== rangs[t[0]!]![0] || rangs[s]![1] !== rangs[t[0]!]![1])) melange++
        const [e1, e2] = [moins(P[t[1]!]!, P[t[0]!]!), moins(P[t[2]!]!, P[t[0]!]!)]
        const normale = croix(e1, e2)
        const aire = long(normale)
        aireTotale += aire
        if (N && aire > 1e-10) {
          const c = t.map((s) => point(N[s]!, normale) / aire)
          if (!(Math.min(...c) > -0.2) || t.some((s) => Math.abs(long(N[s]!) - 1) > 0.05)) aireRetournee += aire
          else if (t.every((s) => long(moins(N[s]!, N[t[0]!]!)) < 1e-3)) aireFacettes += aire
        }
        const [d1, d2] = [moins(uv[t[1]!]!, uv[t[0]!]!), moins(uv[t[2]!]!, uv[t[0]!]!)].map((d) => d.map((v) => v * pasUv)) as [Nombres, Nombres]
        const det = d1[0]! * d2[1]! - d1[1]! * d2[0]!
        const couche = couches[Math.round(rangs[t[0]!]![0]!)]!
        const [l1, l2] = [moins(lum[t[1]!]!, lum[t[0]!]!), moins(lum[t[2]!]!, lum[t[0]!]!)]
        if (aire < 1e-10 || couche[0] === 'feuille' || couche[0] === 'papier') continue // l'image entière, quelle que soit sa taille
        // L'image de lumière du décor et des armes est rangée par nos scripts, où un détail peut tenir dans un point : seul un corps se vérifie.
        if (Math.abs(det) < 1e-12 || (corps && Math.abs(l1[0]! * l2[1]! - l1[1]! * l2[0]!) < 1e-12)) aireEcrasee += aire
        const du = long(e1.map((v, k) => (v * d2[1]! - e2[k]! * d1[1]!) / (det || 1e-12)))
        const dv = long(e1.map((v, k) => (e2[k]! * d1[0]! - v * d2[0]!) / (det || 1e-12)))
        // Mètres du monde par mètre d'image, sur l'axe le plus étiré : la finesse à l'œil est celle de l'image, divisée par lui.
        finesses.push({ mm: -STYLE.textures.taille / couche[1].metres / Math.max(du, dv), long: aire })
        etires.push({ mm: Math.max(du, dv) / Math.max(1e-9, Math.min(du, dv)), long: aire })
      }
      if (melange) dire(`${melange} triangles mêlent deux matières ou deux teintes : chaque triangle n’en porte qu’une`)
    }
    if (!triangles) continue
    const [gros, moyen, fin, etire] = [presque(rondes), presque(rondes, 0.5), -presque(finesses), presque(etires)]
    const mm = (v: number) => v.toFixed(1).replace('.', ',')
    if (triangles < regle.triangles[0] || triangles > regle.triangles[1]) dire(`${triangles} triangles, attendu entre ${regle.triangles[0]} et ${regle.triangles[1]}`)
    if (gros > regle.ecart) dire(`facettes visibles : ${mm(gros)} mm d’écart à la rondeur, ${mm(regle.ecart)} au plus`)
    if (moyen > regle.ecartMedian) dire(`formes trop anguleuses : la moitié des arêtes s’écarte de ${mm(moyen)} mm, ${mm(regle.ecartMedian)} au plus`)
    if (finesses.length && fin < regle.finesse) dire(`matière trop grossière : ${Math.round(fin)} points par mètre, ${regle.finesse} au moins`)
    if (etire > regle.etirement) dire(`matière étirée ${mm(etire)} fois plus dans un sens, ${mm(regle.etirement)} au plus`)
    if (aireEcrasee > 0.03 * aireTotale) dire(`uv écrasées sur ${Math.round((100 * aireEcrasee) / aireTotale)} % de la surface : la matière ou l’ombre y bavent`)
    if (corps) {
      const toutes = rondes.reduce((t, r) => t + r.long, vives)
      if (vives > STYLE.formes.vives * toutes) dire(`trop d’arêtes vives (${Math.round((100 * vives) / toutes)} %) : la silhouette d’un corps est ronde`)
      if (plates > STYLE.formes.plates * aireTotale) dire(`trop de plats (${Math.round((100 * plates) / aireTotale)} % de la surface) : redécouper un plat ne l’arrondit pas`)
      if (aireRetournee > 0.02 * aireTotale) dire('normales nulles ou retournées')
      if (aireFacettes > 0.8 * aireTotale) dire('normales à plat : exporter des normales lisses')
      if (fin > 5 * regle.finesse) dire(`matière trop serrée : ${Math.round(fin)} points par mètre, ${5 * regle.finesse} au plus`)
    }
    mesures.push(`${nom} : ${triangles} triangles, écart ${mm(gros)} mm (moitié : ${mm(moyen)}), ${Math.round(fin)} points par mètre, étirement ${mm(etire)}`)
  }
  // L'image des creux, posée à côté du modèle sous le même nom, compte dans son poids.
  const image = chemin.replace(/\.glb$/, '.webp')
  const poids = [chemin, ...(existsSync(image) ? [image] : [])].reduce((t, c) => t + gzipSync(readFileSync(c)).length, 0)
  const budget = STYLE.budgets[genre]! * (genre === 'arme' ? groupes.size : 1)
  if (poids > budget) fautes.push(`${poids} octets compressés, ${budget} au plus`)
  mesures.push(`${poids} octets compressés sur ${budget}`)
  return { fautes, mesures }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [genre, ...chemins] = process.argv.slice(2)
  if (!genre || !chemins.length) throw new Error(`usage : node outils/style.ts <${GENRES.join('|')}> <fichier.glb>...`)
  for (const chemin of chemins) {
    const { fautes, mesures } = controler(genre, chemin)
    console.log(`${fautes.length ? 'HORS STYLE' : 'dans le style'} : ${chemin}`)
    for (const t of mesures.length > 12 ? mesures.slice(-1) : mesures) console.log(`  ${t}`)
    for (const t of fautes) console.log(`  FAUTE ${t}`)
    if (fautes.length) process.exitCode = 1
  }
}
