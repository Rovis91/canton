// `npm run carte` : les mesures « Bonne carte » du quartier autour du panier (cahier v0.12 § 6 ; spec E4, C33 et C34 ramenés au
// panier, qui a remplacé l'armurerie et l'infirmerie). Sans affichage ; sort en erreur si un seuil casse. Le relevé du dépôt se
// régénère par `npm run carte -- --sortie docs/recherche/mesures-carte-e4.md`. Trois mesures, sur le maillage de navigation, qui est le sol où l'on marche :
// - de partout : chaque endroit du plan où l'on marche a un chemin jusqu'au panier, barricades posées et cassables debout compris ;
// - deux chemins : chaque liaison du plan (porte, escalier, pont) fermée seule, chaque zone garde un chemin jusqu'au panier ;
// - le trajet : du point le plus éloigné jusqu'au panier, au sprint, dans le temps que laisse l'intermède.
// shortcut: C35 (passages sans issue de côté), C36 (repères en vue) et C37 (abris) de la spec ne sont pas mesurés ici ; les
// abris l'ont été à la main par les relectures du ticket #47. À ajouter si le porteur demande la mesure complète.
import { writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { endroit, type Boite, type Decor } from '../src/partie/decor.ts'
import { DEPLACEMENT } from '../src/partie/deplacement.ts'
import { RAYON_LARGE, creerNavigation, type Navigation, type Point } from '../src/partie/navigation.ts'
import { PAS_INTERMEDE } from '../src/partie/vagues.ts'
import { PAS } from '../src/partie/pas.ts'
import { PLAN, XIGUAN, retoucher } from '../src/partie/xiguan.ts'

const ETAGE = 4.5
const carre = XIGUAN.pointsDAchat!.panier!
const PANIER: Point = { x: (carre.x[0] + carre.x[1]) / 2, y: carre.niveau, z: (carre.z[0] + carre.z[1]) / 2 }
/**
 * Le seuil du trajet, proposé au porteur (cahier v0.12 § 6 : « se tire des 45 s de l'intermède ») : du point le plus éloigné,
 * l'aller au sprint tient dans le tiers de l'intermède. Il reste un tiers pour commander et un tiers pour revenir.
 */
const SEUIL_TRAJET = (PAS_INTERMEDE * PAS) / 3

const lignes: string[] = []
const dire = (texte: string) => {
  console.log(texte)
  lignes.push(texte)
}
const virgule = (nombre: number, decimales = 1) => nombre.toFixed(decimales).replace('.', ',')
const ou = ({ x, y, z }: Point) => `(${virgule(x)} ; ${virgule(z)}${y > 1 ? `, étage` : ''})`
let echec = false
const seuil = (tenu: boolean, texte: string) => {
  dire(`- ${tenu ? 'Tenu' : '**CASSÉ**'} : ${texte}`)
  if (!tenu) echec = true
}

/**
 * Les polygones du maillage qui sont un sol du plan (un sol, une rue, un pont, une terrasse), et pas le dessus d'une caisse ou
 * d'un toit. Le maillage en pose aussi à l'intérieur des blocs pleins posés au sol (le palier d'un escalier) : personne n'y est.
 */
const solsDuPlan = (navigation: Navigation, decor: Decor) =>
  navigation.polygones().filter((p) => {
    const sol = endroit(decor, p.x, p.y, p.z)
    const dansUnBloc = decor.paves.some(({ centre, taille, pente, penteNord }) => !pente && !penteNord && [p.x, p.y + 0.5, p.z].every((v, axe) => Math.abs(v - centre[axe]!) < taille[axe]! / 2))
    return sol !== null && Math.abs(sol.niveau - p.y) < 0.6 && !dansUnBloc
  })

dire(`# Mesures de la carte de Xiguan autour du panier\n`)
dire(`Sortie de \`npm run carte\` du ${new Date().toISOString().slice(0, 10)}. Le panier est au pied de la grue, en ${ou(PANIER)}.\n`)

// --- De partout, et le trajet ---
{
  const navigation = await creerNavigation(XIGUAN)
  const cassables = Object.keys(XIGUAN.cassables ?? {})
  const barricades = Object.keys(XIGUAN.emplacements ?? {}).filter((nom) => !cassables.includes(nom))
  dire(`## De partout jusqu'au panier\n`)
  for (const [titre, fermees] of [
    ['Cassables debout, aucune barricade (le début d’une partie)', cassables],
    ['Cassables debout, les quatre barricades posées', [...cassables, ...barricades]],
    ['Tout cassé, aucune barricade', []],
  ] as const) {
    for (const nom of [...cassables, ...barricades]) navigation.fermer(nom, (fermees as readonly string[]).includes(nom))
    const sols = solsDuPlan(navigation, XIGUAN)
    const trajets = sols.map((p) => ({ p, longueur: navigation.chemin(p, PANIER) }))
    const coupes = trajets.filter((t) => t.longueur === null)
    const loin = trajets.filter((t) => t.longueur !== null).sort((a, b) => b.longueur! - a.longueur!)[0]!
    const secondes = loin.longueur! / DEPLACEMENT.sprint
    dire(`### ${titre}\n`)
    seuil(coupes.length === 0, `${sols.length} endroits du plan où l'on marche, ${coupes.length} sans chemin jusqu'au panier${coupes.length ? ` : ${coupes.slice(0, 8).map((t) => ou(t.p)).join(', ')}` : ''}.`)
    seuil(
      secondes <= SEUIL_TRAJET,
      `le plus loin est ${ou(loin.p)}, à ${virgule(loin.longueur!, 0)} m de marche : ${virgule(secondes)} s au sprint, ${virgule(loin.longueur! / DEPLACEMENT.marche)} s en marchant (seuil proposé : ${virgule(SEUIL_TRAJET, 0)} s au sprint, le tiers de l'intermède de ${virgule(PAS_INTERMEDE * PAS, 0)} s).\n`,
    )
  }
  navigation.liberer()
}

// --- Deux chemins : chaque liaison du plan fermée seule ---
{
  const plan = retoucher(PLAN)
  const marge = 0.21 + RAYON_LARGE
  const boite = (x: [number, number], z: [number, number], niveau: number, haut = 2): Boite => ({ min: [Math.min(...x), niveau - 0.5, Math.min(...z)], max: [Math.max(...x), niveau + haut, Math.max(...z)] })
  const liaisons: Record<string, Boite> = {}
  /** Un point de chaque côté de chaque liaison : fermée, aucun chemin court ne doit plus les joindre. */
  const cotes: Record<string, [Point, Point]> = {}
  for (const [rang, o] of plan.openings.entries()) {
    const [x, z] = [[o.fromXZ[0]!, o.toXZ[0]!], [o.fromXZ[1]!, o.toXZ[1]!]] as [[number, number], [number, number]]
    const enX = x[0] !== x[1]
    liaisons[`porte ${rang} ${o.level ? 'à l’étage ' : ''}(${x[0]} ; ${z[0]}) à (${x[1]} ; ${z[1]})`] = boite(enX ? x : [x[0] - marge, x[0] + marge], enX ? [z[0] - marge, z[0] + marge] : z, o.level * ETAGE)
    const [mx, mz, y] = [(x[0] + x[1]) / 2, (z[0] + z[1]) / 2, o.level * ETAGE]
    cotes[`porte ${rang} ${o.level ? 'à l’étage ' : ''}(${x[0]} ; ${z[0]}) à (${x[1]} ; ${z[1]})`] = enX ? [{ x: mx, y, z: mz - 2 }, { x: mx, y, z: mz + 2 }] : [{ x: mx - 2, y, z: mz }, { x: mx + 2, y, z: mz }]
  }
  for (const e of plan.stairs) {
    const [x, z, large, long] = e.rect as [number, number, number, number]
    liaisons[`escalier ${e.id}`] = boite([x, x + large], [z + 1, z + long - 1], 0, ETAGE + 1)
    cotes[`escalier ${e.id}`] = [{ x: x + large / 2, y: 0.1, z: z + long - 0.4 }, { x: x + large / 2, y: ETAGE, z: z + 0.4 }]
  }
  for (const b of plan.parts.filter((p) => p.kind === 'bridge')) {
    const enX = b.size[0]! > b.size[2]!
    const [x, z] = [[b.min[0]!, b.min[0]! + b.size[0]!], [b.min[2]!, b.min[2]! + b.size[2]!]] as [[number, number], [number, number]]
    // Le milieu du pont, sur toute sa largeur.
    liaisons[`pont ${b.id}`] = boite(enX ? [(x[0] + x[1]) / 2 - 1, (x[0] + x[1]) / 2 + 1] : x, enX ? z : [(z[0] + z[1]) / 2 - 1, (z[0] + z[1]) / 2 + 1], ETAGE)
    const [mx, mz] = [(x[0] + x[1]) / 2, (z[0] + z[1]) / 2]
    cotes[`pont ${b.id}`] = enX ? [{ x: x[0] + 0.5, y: ETAGE, z: mz }, { x: x[1] - 0.5, y: ETAGE, z: mz }] : [{ x: mx, y: ETAGE, z: z[0] + 0.5 }, { x: mx, y: ETAGE, z: z[1] - 0.5 }]
  }
  // La carte nue : les surfaces marquées sont les liaisons, sans barricade ni cassable.
  // Une ouverture du plan que les retouches ont murée ne recouvre plus de sol : le maillage la refuse par son nom, elle sort de la liste.
  const murees: string[] = []
  let navigation: Navigation | null = null
  while (!navigation)
    try {
      navigation = await creerNavigation({ ...XIGUAN, surfaces: liaisons, emplacements: {}, cassables: {}, bidons: {} })
    } catch (erreur) {
      const nom = /« (.*) »/.exec(String(erreur))?.[1]
      if (!nom || !liaisons[nom]) throw erreur
      murees.push(nom)
      delete liaisons[nom]
    }
  // Chaque zone du plan, par un point de son sol : le premier trouvé sur une grille de neuf (le milieu peut être une trémie).
  const parts = [0.5, 0.25, 0.75]
  const zones = plan.zones.map((zone) => {
    const [x, z, large, long] = zone.rect as [number, number, number, number]
    const essais = parts.flatMap((a) => parts.map((b) => navigation.sol({ x: x + a * large, y: zone.level * ETAGE, z: z + b * long }, { x: 2, y: 0.6, z: 2 })))
    return { nom: zone.name, point: essais.find((p) => p !== null) ?? null }
  })
  dire(`## Deux chemins jusqu'au panier\n`)
  dire(`Mesuré sans cassable ni barricade (un cassable debout ferme un passage de plus, que le joueur ouvre en tirant).\n`)
  const sansSol = zones.filter((zone) => zone.point === null)
  if (sansSol.length) dire(`Zones du plan sans sol où marcher, laissées de côté : ${sansSol.map((zone) => zone.nom).join(', ')} (le balcon des logements a été remplacé par une planche).\n`)
  const culsDeSac: string[] = []
  const fuites: string[] = []
  for (const nom of Object.keys(liaisons)) {
    const [a, b] = cotes[nom]!.map((p) => navigation.sol(p, { x: 1, y: 0.6, z: 1 }))
    const direct = a && b ? navigation.chemin(a, b) : null
    navigation.fermer(nom, true)
    // La boîte ferme toute la liaison : d'un côté à l'autre, plus de chemin, ou un détour (une liaison qui donne sur le vide n'a qu'un côté).
    const detour = a && b ? navigation.chemin(a, b) : null
    if (direct !== null && detour !== null && detour < direct + 3) fuites.push(nom)
    for (const zone of zones) if (zone.point && navigation.chemin(zone.point, PANIER) === null) culsDeSac.push(`${zone.nom}, quand on ferme ${nom}`)
    navigation.fermer(nom, false)
  }
  // La contre-épreuve : toutes fermées ensemble, les zones closes de murs sont bien coupées du panier (les surfaces ferment vraiment).
  for (const nom of Object.keys(liaisons)) navigation.fermer(nom, true)
  const coupees = zones.filter((zone) => zone.point && navigation.chemin(zone.point, PANIER) === null).map((zone) => zone.nom)
  dire(`Contre-épreuve, toutes les liaisons fermées ensemble : ${coupees.length} zones sur ${zones.length - sansSol.length} sont coupées du panier (${coupees.join(', ')}).\n`)
  if (coupees.length < 10) echec = true
  seuil(fuites.length === 0, `chaque liaison fermée ne se traverse plus : ${fuites.length} fuite${fuites.length ? ` (${fuites.join(' ; ')})` : ''}.`)
  seuil(culsDeSac.length === 0, `${Object.keys(liaisons).length} liaisons du plan (portes, escaliers, ponts) fermées une à une : ${culsDeSac.length} zone coupée du panier${culsDeSac.length ? ` : ${culsDeSac.join(' ; ')}` : ''}. Aucune zone n'a une seule issue.`)
  if (murees.length) dire(`\nOuvertures du plan murées par les retouches, hors de la mesure : ${murees.join(' ; ')}.`)
  navigation.liberer()
}

dire(echec ? '\nUn seuil casse.' : '\nTous les seuils sont tenus.')
dire(`\nNon mesuré ici : les passages de plus de 10 m sans issue de côté, les repères en vue depuis chaque carrefour, les abris (spec E4, C35 à C37).`)
const { sortie } = parseArgs({ options: { sortie: { type: 'string' } } }).values
if (sortie) writeFileSync(sortie, `${lignes.join('\n')}\n`)
if (echec) process.exitCode = 1
