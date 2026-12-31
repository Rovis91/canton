// Les armes, par l'interface de la partie : critères C10, C11 et C12 de la spec E1 (le pistolet), C21 de la spec E2 (les trois
// armes, la réserve, le changement d'arme, les plombs). Les achats et les munitions lâchées : achats.test.ts.
// Les valeurs de sensation se lisent dans le code (`ARMES`, `p` pour le pistolet, les constantes importées) : aucune n'est recopiée ici.
import { expect, test } from 'vitest'
import { ARMES, PISTOLET as p, RECUL_MAX, RESORPTION, armeEnMain, creerArme, estLourde, estPistolet, type CommandesArme, type NomArme } from './arme.ts'
import { DEPLACEMENT } from './deplacement.ts'
import { DIFFICULTES, sansDegat } from './difficulte.ts'
import { TYPES } from './ennemis.ts'
import { COMMANDES_NEUTRES, HAUTEUR_YEUX, PAS, creerPartie, type Commandes, type Partie } from './partie.ts'
import { enPas } from './pas.ts'

const DEGRES = 180 / Math.PI
const SANS_DISPERSION = () => 0
const NOMS = (Object.keys(ARMES) as NomArme[]).filter((nom) => nom !== 'paire')
const SECONDES = NOMS.filter((nom) => !estPistolet(nom))

/**
 * Une partie où le joueur, au sol, regarde le mur nord depuis (2, 8), cette arme en main : le pistolet, ou une arme payante
 * donnée à la création. Les essais longs passent `ennemis: []`, qui retient les vagues.
 */
async function partieArmee(options: Parameters<typeof creerPartie>[0] = {}, nom: NomArme = 'pistolet') {
  const partie = await creerPartie({ depart: { x: 2, z: 8 }, ...(nom === 'pistolet' ? {} : { seconde: nom }), ...options })
  for (let i = 0; i < 30; i++) partie.avancer(COMMANDES_NEUTRES)
  return partie
}
/** L'arme en main : son nom, son chargeur, sa réserve. */
const enMain = (partie: Partie) => partie.etat.arme.portees[partie.etat.arme.enMain]!

/** Avance d'un pas ; dit si un tir est parti. */
function pas(partie: Partie, commandes: Partial<Commandes> = {}) {
  partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
  return partie.etat.evenements.some((e) => e.type === 'tir')
}
/** Tire, et rend le point d'impact de la balle. */
function tirer(partie: Partie, commandes: Partial<Commandes> = {}) {
  expect(pas(partie, { tir: true, ...commandes })).toBe(true)
  return partie.etat.evenements.find((e) => e.type === 'impact')!.point
}
const attendre = (partie: Partie, n: number, commandes: Partial<Commandes> = {}) => {
  for (let i = 0; i < n; i++) expect(pas(partie, commandes)).toBe(false)
}

/** Angle de la balle au-dessus de l'horizontale, et écart à l'axe de la vue (lacet 0, tangage 0), en degrés. */
function angles(partie: Partie, [x, y, z]: [number, number, number]) {
  const j = partie.etat.joueur
  const d = [x - j.x, y - (j.pieds + HAUTEUR_YEUX), z - j.z] as const
  const norme = Math.hypot(...d)
  return { hauteur: Math.asin(d[1] / norme) * DEGRES, ecart: Math.acos(-d[2] / norme) * DEGRES }
}

test('les durées s’arrondissent au pas supérieur', () => {
  expect([0.15, 0.18, 0.11, 0.4, 0.5, 1.1, 1.3, 1.5, 1.7].map(enPas)).toEqual([9, 11, 7, 24, 30, 66, 78, 90, 102])
})

test('avant le premier pas, le joueur porte le pistolet seul, chargeur plein', async () => {
  const partie = await creerPartie()
  expect(partie.etat.pas).toBe(0)
  expect(partie.etat.arme).toEqual({ portees: [{ nom: 'pistolet', balles: p.chargeur, reserve: Infinity }], enMain: 0, recul: 0, recharge: 0, vise: false })
  partie.liberer()
})

test.for(NOMS)('%s : délai entre deux tirs', async (nom) => {
  const delai = enPas(ARMES[nom].delai)
  // Un clic un pas trop tôt ne tire pas ; au pas juste, il tire.
  const tropTot = await partieArmee({}, nom)
  expect(pas(tropTot, { tir: true })).toBe(true)
  attendre(tropTot, delai - 2)
  expect(pas(tropTot, { tir: true })).toBe(false)
  const juste = await partieArmee({}, nom)
  expect(pas(juste, { tir: true })).toBe(true)
  attendre(juste, delai - 1)
  expect(pas(juste, { tir: true })).toBe(true)
  tropTot.liberer()
  juste.liberer()
})

test.for(NOMS)('%s : clic tenu, tir continu ou coup par coup', async (nom) => {
  const partie = await partieArmee({}, nom)
  let tirs = 0
  for (let n = 0; n < 3 * enPas(ARMES[nom].delai); n++) if (pas(partie, { tir: true })) tirs++
  expect(tirs).toBe(ARMES[nom].continu ? 3 : 1)
  partie.liberer()
})

test('les armes couvrent les deux façons de tirer : sans cela, l’une des deux n’aurait pas de preuve', () => {
  expect(new Set(NOMS.map((nom) => ARMES[nom].continu))).toEqual(new Set([true, false]))
})

/** Vide le chargeur, un clic à la fois. */
function vider(partie: Partie, balles: number, delai: number) {
  for (let n = 0; n < balles; n++) {
    expect(pas(partie, { tir: true })).toBe(true)
    attendre(partie, delai)
  }
}

test.for(NOMS)('%s : chargeur, rechargement au clic sur chargeur vide et à la touche, pris sur la réserve à la fin du rechargement', async (nom) => {
  const a = ARMES[nom]
  const partie = await partieArmee({ ennemis: [] }, nom)
  // Le pistolet, dans un décor où il ne se trouve pas, a des munitions sans fin.
  const reserve = nom === 'pistolet' ? Infinity : a.reserve
  expect(enMain(partie)).toEqual({ nom, balles: a.chargeur, reserve })
  vider(partie, a.chargeur, enPas(a.delai))
  expect(enMain(partie).balles).toBe(0)
  // Chargeur vide : le clic ne tire pas, il recharge.
  expect(pas(partie, { tir: true })).toBe(false)
  attendre(partie, enPas(a.rechargement) - 1)
  expect(enMain(partie)).toEqual({ nom, balles: 0, reserve })
  attendre(partie, 1)
  expect(enMain(partie)).toEqual({ nom, balles: a.chargeur, reserve: reserve - a.chargeur })
  // La touche de rechargement fait de même, pour la balle qui manque, et on ne tire pas pendant le rechargement : le délai
  // entre deux tirs est passé, lui seul ne retient donc pas ce clic.
  expect(pas(partie, { tir: true })).toBe(true)
  attendre(partie, enPas(a.delai))
  attendre(partie, 1, { recharger: true })
  expect(pas(partie, { tir: true })).toBe(false)
  attendre(partie, enPas(a.rechargement) - 2)
  expect(enMain(partie).balles).toBe(a.chargeur - 1)
  attendre(partie, 1)
  expect(enMain(partie)).toEqual({ nom, balles: a.chargeur, reserve: reserve - a.chargeur - 1 })
  // Chargeur plein, la touche ne lance rien.
  attendre(partie, 1, { recharger: true })
  expect(partie.etat.arme.recharge).toBe(0)
  partie.liberer()
})

test('C21 : dans un décor où il ne se trouve pas, le pistolet ne manque jamais de munitions', async () => {
  const partie = await partieArmee({ ennemis: [] })
  for (let chargeur = 0; chargeur < 3; chargeur++) {
    vider(partie, p.chargeur, enPas(p.delai))
    expect(pas(partie, { tir: true })).toBe(false)
    attendre(partie, enPas(p.rechargement))
    expect(enMain(partie)).toEqual({ nom: 'pistolet', balles: p.chargeur, reserve: Infinity })
  }
  partie.liberer()
})

test.for(SECONDES)('C21, %s : sa réserve est finie ; elle vidée, le dernier chargeur n’est rempli que de ce qu’il en reste, puis le clic ne tire plus et rien ne se recharge', async (nom) => {
  const a = ARMES[nom]
  expect(Number.isFinite(a.reserve)).toBe(true)
  expect(a.reserve).toBeGreaterThan(0)
  const partie = await partieArmee({ ennemis: [] }, nom)
  // Un tir puis la touche : la réserve n'est plus un nombre entier de chargeurs.
  let tirs = 1
  expect(pas(partie, { tir: true })).toBe(true)
  attendre(partie, enPas(a.rechargement) + 1, { recharger: true })
  expect(enMain(partie)).toEqual({ nom, balles: a.chargeur, reserve: a.reserve - 1 })
  for (let n = 0; n < 20_000 && (enMain(partie).balles > 0 || enMain(partie).reserve > 0 || partie.etat.arme.recharge > 0); n++) {
    if (pas(partie, { tir: n % 2 === 0 })) tirs++
    expect(enMain(partie).reserve).toBeGreaterThanOrEqual(0)
    expect(enMain(partie).balles).toBeLessThanOrEqual(a.chargeur)
  }
  expect(tirs).toBe(a.chargeur + a.reserve)
  expect(enMain(partie)).toEqual({ nom, balles: 0, reserve: 0 })
  for (let n = 0; n < 2 * enPas(a.rechargement); n++) {
    expect(pas(partie, { tir: n % 2 === 0, recharger: true })).toBe(false)
    expect(partie.etat.arme.recharge).toBe(0)
  }
  expect(enMain(partie)).toEqual({ nom, balles: 0, reserve: 0 })
  partie.liberer()
})

test('C21 : changer d’arme est immédiat, annule le rechargement en cours et garde le chargeur de chacune', async () => {
  const chasse = ARMES.chasse
  const partie = await partieArmee({ ennemis: [] }, 'chasse')
  const { arme } = partie.etat
  expect(arme).toMatchObject({ enMain: 1, portees: [{ nom: 'pistolet' }, { nom: 'chasse' }] })
  expect(pas(partie, { tir: true })).toBe(true)
  attendre(partie, 1)
  // Le pistolet pris en main tire au même pas.
  expect(pas(partie, { prendre: 0, tir: true })).toBe(true)
  expect(arme.enMain).toBe(0)
  expect(arme.portees).toEqual([{ nom: 'pistolet', balles: p.chargeur - 1, reserve: Infinity }, { nom: 'chasse', balles: chasse.chargeur - 1, reserve: chasse.reserve }])
  // Son rechargement est lancé, puis annulé par le changement d'arme : il n'aura pas lieu, même le temps passé.
  attendre(partie, 1, { recharger: true })
  expect(arme.recharge).toBeGreaterThan(0)
  attendre(partie, 1, { prendre: 1 })
  expect(arme).toMatchObject({ enMain: 1, recharge: 0 })
  attendre(partie, enPas(p.rechargement) + 1)
  attendre(partie, 1, { prendre: 0 })
  expect(arme).toMatchObject({ enMain: 0, recharge: 0 })
  expect(arme.portees).toEqual([{ nom: 'pistolet', balles: p.chargeur - 1, reserve: Infinity }, { nom: 'chasse', balles: chasse.chargeur - 1, reserve: chasse.reserve }])
  // Prendre l'arme déjà en main, ou une arme qu'on ne porte pas, ne change rien.
  for (const prendre of [0, 2, -1, 0.5]) {
    attendre(partie, 1, { prendre })
    expect(arme.enMain).toBe(0)
  }
  partie.liberer()
  // Sans arme payante, il n'y a rien à prendre.
  const seul = await partieArmee({ ennemis: [] })
  attendre(seul, 1, { prendre: 1 })
  expect(seul.etat.arme).toMatchObject({ enMain: 0, portees: [{ nom: 'pistolet' }] })
  seul.liberer()
})

test.for(SECONDES)('%s : un aller-retour par le pistolet ne raccourcit pas son délai entre deux tirs', async (nom) => {
  const delai = enPas(ARMES[nom].delai)
  expect(delai).toBeGreaterThan(3)
  const partie = await partieArmee({ ennemis: [] }, nom)
  expect(pas(partie, { tir: true })).toBe(true)
  attendre(partie, 1, { prendre: 0 })
  expect(pas(partie, { prendre: 1, tir: true })).toBe(false)
  attendre(partie, delai - 3)
  expect(pas(partie, { tir: true })).toBe(true)
  partie.liberer()
})

test('C21 : le fusil de chasse tire en un tir le nombre de plombs du code, chacun avec sa dispersion, pour une seule balle du chargeur et un seul recul', async () => {
  const { plombs, dispersion, chargeur, recul } = ARMES.chasse
  expect(plombs).toBeGreaterThan(1)
  const partie = await partieArmee({ ennemis: [], graine: 5 }, 'chasse')
  expect(pas(partie, { tir: true })).toBe(true)
  expect(partie.etat.evenements.filter((e) => e.type === 'tir')).toHaveLength(1)
  const impacts = partie.etat.evenements.filter((e) => e.type === 'impact').map((e) => e.point)
  expect(impacts).toHaveLength(plombs)
  expect(new Set(impacts.map(String)).size).toBe(plombs)
  for (const impact of impacts) expect(angles(partie, impact).ecart).toBeLessThanOrEqual(dispersion + 1e-3)
  expect(enMain(partie).balles).toBe(chargeur - 1)
  expect(partie.etat.arme.recul).toBeCloseTo(Math.min(RECUL_MAX, recul), 6)
  // Les autres armes : une balle par tir.
  for (const nom of NOMS.filter((n) => ARMES[n].plombs === 1)) {
    const autre = await partieArmee({ ennemis: [] }, nom)
    pas(autre, { tir: true })
    expect(autre.etat.evenements.filter((e) => e.type === 'impact')).toHaveLength(1)
    autre.liberer()
  }
  partie.liberer()
})

test.for(NOMS)('%s : chaque balle ou plomb retire à l’ennemi les dégâts de cette arme', async (nom) => {
  const { plombs, degats } = ARMES[nom]
  // Une brute à qui il reste un point de vie après un tir dont tout porte : à 3 m, sans dispersion.
  const { B } = DIFFICULTES
  const difficulte = { ...sansDegat(B), ennemis: { ...sansDegat(B).ennemis, brute: { ...sansDegat(B).ennemis.brute, vie: plombs * degats + 1 } } }
  const partie = await creerPartie({ depart: { x: 2, z: 8 }, ...(nom === 'pistolet' ? {} : { seconde: nom }), hasard: SANS_DISPERSION, difficulte, ennemis: [{ type: 'brute', x: 2, z: 5 }] })
  pas(partie)
  const { joueur, ennemis } = partie.etat
  const tangage = Math.atan2(ennemis[0]!.pieds + TYPES.brute.rayon - (joueur.pieds + HAUTEUR_YEUX), joueur.z - ennemis[0]!.z)
  expect(pas(partie, { tir: true, tangage })).toBe(true)
  expect(partie.etat.ennemis).toMatchObject([{ vie: 1, touche: true }])
  expect(partie.etat.evenements.filter((e) => e.type === 'impact')).toEqual([])
  partie.liberer()
})

test('recul ajouté par tir, résorbé à la vitesse du code, qui fait monter le tir suivant', async () => {
  const partie = await partieArmee({ hasard: SANS_DISPERSION })
  const delai = enPas(p.delai)
  const premier = angles(partie, tirer(partie))
  expect(premier.hauteur).toBeCloseTo(0, 3)
  expect(partie.etat.arme.recul).toBeCloseTo(p.recul, 6)
  attendre(partie, delai - 1)
  expect(partie.etat.arme.recul).toBeCloseTo(p.recul - RESORPTION * PAS * (delai - 1), 6)
  // À la cadence la plus rapide, le second tir part plus haut de ce qu'il reste du recul.
  const second = angles(partie, tirer(partie))
  const reste = p.recul - RESORPTION * PAS * delai
  expect(reste).toBeGreaterThan(0.2)
  expect(second.hauteur - premier.hauteur).toBeCloseTo(reste, 2)
  // Une fois tout le recul résorbé, la balle repart dans l'axe de la vue.
  attendre(partie, Math.ceil(RECUL_MAX / (RESORPTION * PAS)))
  expect(partie.etat.arme.recul).toBe(0)
  expect(angles(partie, tirer(partie)).hauteur).toBeCloseTo(0, 3)
  partie.liberer()
})

/** Relèvement qu'atteindrait cette arme en vidant son chargeur à sa cadence la plus rapide, s'il n'était pas plafonné. */
function releveSansPlafond(nom: NomArme) {
  const a = ARMES[nom]
  // Chaque tir ajoute son recul ; entre deux tirs, il s'en résorbe une part.
  return a.recul + (a.chargeur - 1) * Math.max(0, a.recul - RESORPTION * PAS * enPas(a.delai))
}

test.for(NOMS)('%s : le relèvement cumulé d’un chargeur vidé à la cadence la plus rapide est celui du calcul, plafond compris', async (nom) => {
  const a = ARMES[nom]
  const partie = await partieArmee({}, nom)
  const delai = enPas(a.delai)
  let plusHaut = 0
  for (let n = 0; n < a.chargeur * delai; n++) {
    pas(partie, { tir: n % delai === 0 })
    plusHaut = Math.max(plusHaut, partie.etat.arme.recul)
  }
  expect(enMain(partie).balles).toBe(0)
  expect(plusHaut).toBeCloseTo(Math.min(RECUL_MAX, releveSansPlafond(nom)), 6)
  partie.liberer()
})

test('une arme au moins atteint le plafond du relèvement en vidant son chargeur : sans elle, le plafond n’aurait pas de preuve', () => {
  expect(Math.max(...NOMS.map(releveSansPlafond))).toBeGreaterThan(RECUL_MAX)
})

/** 200 tirs espacés, recul résorbé : l'écart de chacun à l'axe du viseur, en degrés. */
async function ecarts(viser: boolean) {
  const partie = await partieArmee({ graine: 7, ennemis: [] }) // sans ennemi : une balle qui le touche ne laisse pas d'impact
  const resultat: number[] = []
  while (resultat.length < 200) {
    if (enMain(partie).balles === 0) attendre(partie, enPas(p.rechargement) + 2, { viser, recharger: true })
    resultat.push(angles(partie, tirer(partie, { viser })).ecart)
    attendre(partie, Math.ceil(p.recul / (RESORPTION * PAS)) + 1, { viser }) // le temps que le recul se résorbe
  }
  partie.liberer()
  return resultat
}
const moyenne = (valeurs: number[]) => valeurs.reduce((a, b) => a + b) / valeurs.length

test('dispersion sur 200 tirs, à la hanche et en visant', async () => {
  const hanche = await ecarts(false)
  const visee = await ecarts(true)
  expect(Math.max(...hanche)).toBeLessThanOrEqual(p.dispersion + 1e-3)
  expect(Math.max(...hanche)).toBeGreaterThan(p.dispersion * 0.8)
  expect(Math.max(...visee)).toBeLessThanOrEqual(p.dispersionVisee + 1e-3)
  expect(Math.max(...visee)).toBeGreaterThan(p.dispersionVisee * 0.8)
  expect(moyenne(visee)).toBeLessThan(moyenne(hanche))
})

test('tirer, viser ou recharger coupe le sprint', async () => {
  const { marche, sprint } = DEPLACEMENT
  // Mesuré juste avant la fin d'un rechargement : c'est la plus longue durée où « recharger » occupe encore le joueur.
  const mesures = enPas(p.rechargement) - 2
  const vitesse = async (commandes: Partial<Commandes>, avantCela: Partial<Commandes> = {}) => {
    const partie = await partieArmee()
    pas(partie, avantCela)
    let { z } = partie.etat.joueur
    for (let n = 0; n < mesures; n++) {
      z = partie.etat.joueur.z
      pas(partie, { avant: 1, sprint: true, ...commandes })
    }
    const v = (z - partie.etat.joueur.z) / PAS
    partie.liberer()
    return v
  }
  expect(await vitesse({})).toBeGreaterThan(sprint * 0.98)
  expect(await vitesse({ tir: true })).toBeLessThan(marche * 1.02)
  expect(await vitesse({ viser: true })).toBeLessThan(marche * 1.02)
  // Rechargement lancé par un tir puis la touche.
  expect(await vitesse({ recharger: true }, { tir: true })).toBeLessThan(marche * 1.02)
})

test('une balle touche le premier pavé sur sa ligne', async () => {
  // Depuis (2, 8), vers le nord : rien avant le mur nord, dont la face est à z = -12.
  const versLeMurNord = await partieArmee({ hasard: SANS_DISPERSION })
  const loin = tirer(versLeMurNord)
  expect(loin[0]).toBeCloseTo(2, 3)
  expect(loin[1]).toBeCloseTo(versLeMurNord.etat.joueur.pieds + HAUTEUR_YEUX, 3)
  expect(loin[2]).toBeCloseTo(-12, 3)
  versLeMurNord.liberer()
  // Depuis (-6, 6), vers le nord : le mur intérieur (face sud à z = 2,25) arrête la balle avant le mur de fond de la travée.
  const versLeMurInterieur = await partieArmee({ hasard: SANS_DISPERSION, depart: { x: -6, z: 6 } })
  expect(tirer(versLeMurInterieur)[2]).toBeCloseTo(2.25, 3)
  versLeMurInterieur.liberer()
})

test('la balle part dans l’axe de la vue, quels que soient le lacet et le tangage', async () => {
  // Depuis (2, 8), yeux à 1,65 m. Faces des murs à 12 m du centre, hauts de 4 m. Sans ennemi : il arrêterait les balles.
  const partie = await partieArmee({ hasard: SANS_DISPERSION, ennemis: [] })
  const impact = (commandes: Partial<Commandes>) => {
    attendre(partie, Math.ceil(p.recul / (RESORPTION * PAS)) + 1) // le recul du tir précédent se résorbe
    return tirer(partie, commandes)
  }
  const proche = (point: [number, number, number], attendu: [number, number, number]) =>
    point.forEach((valeur, axe) => expect(valeur).toBeCloseTo(attendu[axe]!, 2))
  proche(impact({ lacet: Math.PI }), [2, 1.65, 12]) // plein sud
  proche(impact({ lacet: -Math.PI / 2 }), [3.75, 1.65, 8]) // plein est : la face ouest du mur intérieur
  proche(impact({ lacet: Math.PI / 2 }), [-12, 1.65, 8]) // plein ouest, par-dessus l'estrade
  proche(impact({ tangage: -Math.PI / 6 }), [2, 0, 8 - 1.65 / Math.tan(Math.PI / 6)]) // 30° vers le bas, au nord : le sol
  proche(impact({ lacet: Math.PI, tangage: Math.PI / 6 }), [2, 1.65 + 4 * Math.tan(Math.PI / 6), 12]) // 30° vers le haut, au sud
  proche(impact({ lacet: Math.PI / 4, tangage: -Math.PI / 6 }), [2 - 2.858 * Math.SQRT1_2, 0, 8 - 2.858 * Math.SQRT1_2]) // nord-ouest, vers le sol
  partie.liberer()
})

test('la vue relevée par le recul ne dépasse pas la verticale', async () => {
  // Sous une travée, deux tirs à la cadence la plus rapide, la vue sous la verticale de la moitié de ce qu'il reste du recul
  // au second tir : relevé de ce reste, il part droit vers le haut et non en arrière.
  const delai = enPas(p.delai)
  const reste = p.recul - RESORPTION * PAS * delai
  const tangage = Math.PI / 2 - reste / 2 / DEGRES
  const partie = await partieArmee({ hasard: SANS_DISPERSION, depart: { x: -6, z: -10 } })
  tirer(partie, { tangage })
  attendre(partie, delai - 1, { tangage })
  const [x, y, z] = tirer(partie, { tangage })
  expect(y).toBeGreaterThan(3)
  expect(x).toBeCloseTo(-6, 3)
  expect(z).toBeCloseTo(-10, 3)
  partie.liberer()
})

test('deux parties de même graine tirent aux mêmes endroits', async () => {
  const tirer = async (graine: number) => {
    const partie = await partieArmee({ graine })
    const impacts = []
    for (let n = 0; n < 60; n++) if (pas(partie, { tir: n % 2 === 0 })) impacts.push(partie.etat.evenements.find((e) => e.type === 'impact')?.point)
    partie.liberer()
    return impacts
  }
  const a = await tirer(3)
  expect(a.length).toBeGreaterThan(1)
  expect(await tirer(3)).toEqual(a)
  expect(await tirer(4)).not.toEqual(a)
})

test('les armes voulues par le porteur (#56) : un pistolet de 8 coups et un fusil de chasse de 2 cartouches, tirés coup par coup', () => {
  expect(ARMES.pistolet).toMatchObject({ chargeur: 8, continu: false })
  expect(ARMES.chasse).toMatchObject({ chargeur: 2, continu: false })
})

test.for(['A', 'B', 'C'] as const)('de près, un seul coup de fusil de chasse tue une brute, sans viser la tête ni épauler (difficulté %s)', async (nom) => {
  const partie = await creerPartie({ depart: { x: 2, z: 8 }, seconde: 'chasse', difficulte: DIFFICULTES[nom], ennemis: [{ type: 'brute', x: 2, z: 4 }] })
  partie.avancer(COMMANDES_NEUTRES)
  const { joueur, ennemis: [brute] } = partie.etat
  const tangage = Math.atan2(brute!.pieds + 1 - joueur.pieds - HAUTEUR_YEUX, Math.hypot(brute!.x - joueur.x, brute!.z - joueur.z))
  partie.avancer({ ...COMMANDES_NEUTRES, tir: true, lacet: Math.atan2(joueur.x - brute!.x, joueur.z - brute!.z), tangage })
  expect(partie.etat.evenements.filter((e) => e.type === 'mort')).toHaveLength(1)
  expect(partie.etat.ennemis).toEqual([])
  partie.liberer()
})

test('une arme lourde en main empêche de courir, même en enchaînant les sauts ou en la prenant en plein élan ; rangée, on court de nouveau', { tags: ['long'] }, async () => {
  const { marche, sprint } = DEPLACEMENT
  const lourdes = NOMS.filter(estLourde)
  expect(lourdes).toEqual(['sulfateuse'])
  const partie = await partieArmee({ depart: { x: 0, z: 0 }, decor: { depart: { x: 0, z: 0 }, paves: [{ type: 'sol', centre: [0, -0.5, 0], taille: [400, 1, 400] }] }, ennemis: [] }, 'sulfateuse')
  /** La vitesse au sol, en m/s, au bout de ces pas. */
  const courir = (n: number, commandes: Partial<Commandes> = {}) => {
    let v = 0
    for (let i = 0; i < n; i++) {
      const { x, z } = partie.etat.joueur
      pas(partie, { avant: 1, sprint: true, ...(i === 0 ? commandes : { ...commandes, prendre: null }) })
      v = Math.hypot(partie.etat.joueur.x - x, partie.etat.joueur.z - z) / PAS
    }
    return v
  }
  expect(enMain(partie).nom).toBe('sulfateuse')
  expect(courir(60)).toBeLessThan(marche * 1.02)
  expect(courir(60)).toBeGreaterThan(marche * 0.98)
  expect(courir(300, { saut: true })).toBeLessThan(marche * 1.02)
  // Le pistolet en main, il court et prend de l'élan ; la sulfateuse reprise en plein saut le lui retire.
  expect(courir(60, { prendre: 0 })).toBeGreaterThan(sprint * 0.98)
  expect(courir(200, { saut: true })).toBeGreaterThan(sprint * 0.98)
  expect(courir(200, { prendre: 1, saut: true })).toBeLessThan(marche * 1.02)
  expect(courir(60, { prendre: 0 })).toBeGreaterThan(sprint * 0.98)
  partie.liberer()
})

test('la sulfateuse a sa place : au clic tenu elle blesse le plus par seconde, mais elle vise le plus mal des armes à une balle et se recharge le plus lentement ; sa réserve lui donne au moins le temps de celle du fusil d’assaut', () => {
  const { sulfateuse, ...autres } = ARMES
  const parSeconde = (a: (typeof ARMES)[NomArme]) => (a.degats * a.plombs) / (enPas(a.delai) * PAS)
  const tenue = (a: (typeof ARMES)[NomArme]) => ((a.chargeur + a.reserve) * enPas(a.delai)) * PAS
  expect(sulfateuse.continu).toBe(true)
  expect(parSeconde(sulfateuse)).toBeGreaterThan(2 * parSeconde(autres.assaut))
  expect(tenue(sulfateuse)).toBeGreaterThan(tenue(autres.assaut))
  for (const a of Object.values(autres)) expect(sulfateuse.rechargement).toBeGreaterThan(a.rechargement)
  for (const a of [autres.pistolet, autres.assaut]) {
    expect(sulfateuse.dispersion).toBeGreaterThan(a.dispersion)
    expect(sulfateuse.dispersionVisee).toBeGreaterThan(a.dispersionVisee)
  }
})

test('#113 : un pistolet dans chaque main ; deux fois plus vite et deux fois plus longtemps que l’un, une seule réserve, plus long à recharger, sans viser ; les fusils restent', () => {
  const arme = creerArme(() => 0, null)
  const jouer = (pas: number, commandes: Partial<CommandesArme> = {}) => Array.from({ length: pas }, () => arme.avancer({ tir: false, viser: false, recharger: false, prendre: null, rechargement: 1, lacet: 0, tangage: 0, ...commandes })).filter(Boolean).length
  // Les mains vides, puis des balles achetées d'avance, puis un fusil.
  expect([jouer(5, { tir: true, viser: true }), armeEnMain(arme.etat)]).toEqual([0, null])
  arme.remplir(1, 30)
  arme.porter('chasse')
  arme.prendrePistolet(10)
  expect(arme.etat.portees[0]).toEqual({ nom: 'pistolet', balles: p.chargeur, reserve: 40 })
  const clics = (secondes: number) => Array.from({ length: enPas(secondes) }, (_, n) => jouer(1, { tir: n % 2 === 0 })).reduce((a, b) => a + b, 0)
  const seul = clics(1)
  arme.etat.portees[0]!.balles = 3
  arme.prendrePistolet(5)
  expect(arme.etat.portees.map((p) => p.nom)).toEqual(['paire', 'chasse'])
  expect(arme.etat).toMatchObject({ enMain: 0, portees: [{ balles: 3 + p.chargeur, reserve: 45 }, {}] })
  arme.etat.portees[0]!.balles = ARMES.paire.chargeur
  expect(clics(1)).toBeGreaterThan(1.5 * seul)
  jouer(1, { viser: true })
  expect(arme.etat.vise).toBe(false)
  // Les deux chargeurs se remplissent ensemble, de la même réserve.
  const { balles, reserve } = arme.etat.portees[0]!
  jouer(1, { recharger: true })
  jouer(enPas(p.rechargement) + 1)
  expect(arme.etat.portees[0]!.balles, 'plus long qu’un seul').toBe(balles)
  jouer(enPas(ARMES.paire.rechargement))
  expect(arme.etat.portees[0]).toEqual({ nom: 'paire', balles: ARMES.paire.chargeur, reserve: reserve - (ARMES.paire.chargeur - balles) })
  expect(ARMES.paire.dispersion).toBeGreaterThan(p.dispersion)
})
