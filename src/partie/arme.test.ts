// Critères C10, C11 et C12 de la spec E1 : le pistolet, par l'interface de la partie.
import { expect, test } from 'vitest'
import { TIRS } from './arme.ts'
import { COMMANDES_NEUTRES, PAS, creerPartie, type Commandes, type Partie } from './partie.ts'
import { enPas } from './pas.ts'

// Le tableau de la spec E1, recopié à la main : un préréglage changé dans le code doit faire rougir ces tests.
// Durées en secondes, angles en degrés.
const TABLEAU = [
  { nom: 'A « sec »', continu: false, delai: 0.18, chargeur: 8, rechargement: 1.3, recul: 2.5, dispersion: 1.2, dispersionVisee: 0.2 },
  { nom: 'B « nerveux »', continu: true, delai: 0.11, chargeur: 15, rechargement: 1.1, recul: 1, dispersion: 2, dispersionVisee: 0.6 },
  { nom: 'C « lourd »', continu: false, delai: 0.5, chargeur: 6, rechargement: 1.7, recul: 5, dispersion: 0.6, dispersionVisee: 0.1 },
]
const CAS = TABLEAU.map((p, i) => [p.nom, i, p] as const)
/** De la spec aussi : résorption du recul en degrés par seconde, plafond du recul en degrés, hauteur des yeux en mètres. */
const RESORPTION = 6
const RECUL_MAX = 8
const HAUTEUR_YEUX = 1.65
/** Vitesse de marche du préréglage de déplacement A, en m/s. */
const MARCHE = 5

test('les préréglages de tir portent les noms du tableau, dans l’ordre', () => {
  expect(TIRS.map((p) => p.nom)).toEqual(TABLEAU.map((p) => p.nom))
})
const DEGRES = 180 / Math.PI
const SANS_DISPERSION = () => 0

/** Une partie où le joueur, au sol, regarde le mur nord depuis (2, 8), avec ce préréglage de tir. */
async function partieArmee(prereglageTir: number, options: Parameters<typeof creerPartie>[0] = {}) {
  const partie = await creerPartie({ depart: { x: 2, z: 8 }, ...options })
  for (let i = 0; i < 30; i++) partie.avancer({ ...COMMANDES_NEUTRES, prereglageTir })
  return partie
}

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

test.for(CAS)('%s : délai entre deux tirs', async ([, i, p]) => {
  const delai = enPas(p.delai)
  // Un clic un pas trop tôt ne tire pas ; au pas juste, il tire.
  const tropTot = await partieArmee(i)
  expect(pas(tropTot, { tir: true })).toBe(true)
  attendre(tropTot, delai - 2)
  expect(pas(tropTot, { tir: true })).toBe(false)
  const juste = await partieArmee(i)
  expect(pas(juste, { tir: true })).toBe(true)
  attendre(juste, delai - 1)
  expect(pas(juste, { tir: true })).toBe(true)
  tropTot.liberer()
  juste.liberer()
})

test.for(CAS)('%s : clic tenu, tir continu ou coup par coup', async ([, i, p]) => {
  const partie = await partieArmee(i)
  let tirs = 0
  for (let n = 0; n < 3 * enPas(p.delai); n++) if (pas(partie, { tir: true })) tirs++
  expect(tirs).toBe(p.continu ? 3 : 1)
  partie.liberer()
})

/** Vide le chargeur, un clic à la fois. */
function vider(partie: Partie, balles: number, delai: number) {
  for (let n = 0; n < balles; n++) {
    expect(pas(partie, { tir: true })).toBe(true)
    attendre(partie, delai)
  }
}

test.for(CAS)('%s : chargeur, rechargement au clic sur chargeur vide et à la touche', async ([, i, p]) => {
  const partie = await partieArmee(i)
  expect(partie.etat.arme.balles).toBe(p.chargeur)
  vider(partie, p.chargeur, enPas(p.delai))
  expect(partie.etat.arme.balles).toBe(0)
  // Chargeur vide : le clic ne tire pas, il recharge.
  expect(pas(partie, { tir: true })).toBe(false)
  attendre(partie, enPas(p.rechargement) - 1)
  expect(partie.etat.arme.balles).toBe(0)
  attendre(partie, 1)
  expect(partie.etat.arme.balles).toBe(p.chargeur)
  // La touche de rechargement fait de même, et on ne tire pas pendant le rechargement.
  expect(pas(partie, { tir: true })).toBe(true)
  attendre(partie, enPas(p.delai), { recharger: true })
  expect(pas(partie, { tir: true })).toBe(false)
  expect(partie.etat.arme.balles).toBe(p.chargeur - 1)
  attendre(partie, enPas(p.rechargement))
  expect(partie.etat.arme.balles).toBe(p.chargeur)
  partie.liberer()
})

test.for(CAS)('%s : recul ajouté par tir, résorbé à 6 degrés par seconde, qui fait monter le tir suivant', async ([, i, p]) => {
  const partie = await partieArmee(i, { hasard: SANS_DISPERSION })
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
  // Après deux secondes d'attente, la balle repart dans l'axe de la vue.
  attendre(partie, 120)
  expect(partie.etat.arme.recul).toBe(0)
  expect(angles(partie, tirer(partie)).hauteur).toBeCloseTo(0, 3)
  partie.liberer()
})

test.for(CAS)('%s : le relèvement cumulé est plafonné', async ([, i, p]) => {
  const partie = await partieArmee(i)
  let plusHaut = 0
  for (let n = 0; n < p.chargeur * enPas(p.delai); n++) {
    pas(partie, { tir: n % 2 === 0 || p.continu })
    plusHaut = Math.max(plusHaut, partie.etat.arme.recul)
  }
  // A et C atteignent le plafond à la cadence la plus rapide ; B, dont le recul se résorbe entre deux balles, reste dessous.
  if (p.continu) expect(plusHaut).toBeLessThan(RECUL_MAX)
  else expect(plusHaut).toBe(RECUL_MAX)
  expect(partie.etat.arme.balles).toBeLessThan(p.chargeur / 2)
  partie.liberer()
})

test('changer de préréglage de tir remplit le chargeur, arrête le rechargement, et n’hérite pas du délai du préréglage quitté', async () => {
  const partie = await partieArmee(0)
  vider(partie, 3, enPas(TABLEAU[0]!.delai))
  pas(partie, { recharger: true })
  expect(partie.etat.arme.recharge).toBeGreaterThan(0)
  pas(partie, { prereglageTir: 1 })
  expect(partie.etat.prereglages.tir).toBe(1)
  expect(partie.etat.arme).toMatchObject({ balles: 15, recharge: 0 })
  // Un tir en C (délai de 30 pas), puis B (7 pas) : le tir suivant part au bout du délai de B.
  pas(partie, { prereglageTir: 2 })
  expect(pas(partie, { tir: true })).toBe(true)
  pas(partie, { prereglageTir: 1 })
  attendre(partie, 5)
  expect(pas(partie, { tir: true })).toBe(true)
  partie.liberer()
})

/** 200 tirs espacés, recul résorbé : l'écart de chacun à l'axe du viseur, en degrés. */
async function ecarts(prereglageTir: number, viser: boolean) {
  const partie = await partieArmee(prereglageTir, { graine: 7, ennemis: [] }) // sans ennemi : une balle qui le touche ne laisse pas d'impact
  const p = TABLEAU[prereglageTir]!
  const resultat: number[] = []
  while (resultat.length < 200) {
    if (partie.etat.arme.balles === 0) attendre(partie, enPas(p.rechargement) + 2, { viser, recharger: true })
    resultat.push(angles(partie, tirer(partie, { viser })).ecart)
    attendre(partie, Math.ceil(p.recul / (RESORPTION * PAS)) + 1, { viser }) // le temps que le recul se résorbe
  }
  partie.liberer()
  return resultat
}
const moyenne = (valeurs: number[]) => valeurs.reduce((a, b) => a + b) / valeurs.length

test.for(CAS)('%s : dispersion sur 200 tirs, à la hanche et en visant', async ([, i, p]) => {
  const hanche = await ecarts(i, false)
  const visee = await ecarts(i, true)
  expect(Math.max(...hanche)).toBeLessThanOrEqual(p.dispersion + 1e-3)
  expect(Math.max(...hanche)).toBeGreaterThan(p.dispersion * 0.8)
  expect(Math.max(...visee)).toBeLessThanOrEqual(p.dispersionVisee + 1e-3)
  expect(Math.max(...visee)).toBeGreaterThan(p.dispersionVisee * 0.8)
  expect(moyenne(visee)).toBeLessThan(moyenne(hanche))
})

test('tirer, viser ou recharger coupe le sprint', async () => {
  const marche = MARCHE
  const vitesse = async (commandes: Partial<Commandes>, avantCela: Partial<Commandes> = {}) => {
    const partie = await partieArmee(1)
    pas(partie, avantCela)
    let { z } = partie.etat.joueur
    for (let n = 0; n < 50; n++) {
      z = partie.etat.joueur.z
      pas(partie, { avant: 1, sprint: true, ...commandes })
    }
    const v = (z - partie.etat.joueur.z) / PAS
    partie.liberer()
    return v
  }
  expect(await vitesse({})).toBeGreaterThan(marche * 1.2)
  expect(await vitesse({ tir: true })).toBeLessThan(marche * 1.02)
  expect(await vitesse({ viser: true })).toBeLessThan(marche * 1.02)
  // Rechargement lancé par un tir puis la touche : il dure plus que les 50 pas mesurés.
  expect(await vitesse({ recharger: true }, { tir: true })).toBeLessThan(marche * 1.02)
})

test('une balle touche le premier pavé sur sa ligne', async () => {
  // Depuis (2, 8), vers le nord : rien avant le mur nord, dont la face est à z = -12.
  const versLeMurNord = await partieArmee(0, { hasard: SANS_DISPERSION })
  const loin = tirer(versLeMurNord)
  expect(loin[0]).toBeCloseTo(2, 3)
  expect(loin[1]).toBeCloseTo(versLeMurNord.etat.joueur.pieds + HAUTEUR_YEUX, 3)
  expect(loin[2]).toBeCloseTo(-12, 3)
  versLeMurNord.liberer()
  // Depuis (-6, 6), vers le nord : le mur intérieur (face sud à z = 2,25) arrête la balle avant le mur de fond de la travée.
  const versLeMurInterieur = await partieArmee(0, { hasard: SANS_DISPERSION, depart: { x: -6, z: 6 } })
  expect(tirer(versLeMurInterieur)[2]).toBeCloseTo(2.25, 3)
  versLeMurInterieur.liberer()
})

test('la balle part dans l’axe de la vue, quels que soient le lacet et le tangage', async () => {
  // Depuis (2, 8), yeux à 1,65 m. Faces des murs à 12 m du centre, hauts de 4 m. Sans ennemi : il arrêterait les balles.
  const partie = await partieArmee(2, { hasard: SANS_DISPERSION, ennemis: [] })
  const impact = (commandes: Partial<Commandes>) => {
    attendre(partie, 60) // le recul du tir précédent se résorbe (5° à 6°/s)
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
  // Sous une travée, deux tirs en regardant presque à la verticale : le second, relevé de ce qu'il reste du recul (2°),
  // part droit vers le haut et non en arrière.
  const partie = await partieArmee(2, { hasard: SANS_DISPERSION, depart: { x: -6, z: -10 } })
  tirer(partie, { tangage: 1.56 })
  attendre(partie, 29, { tangage: 1.56 })
  expect(partie.etat.arme.recul).toBeGreaterThan(1)
  const [x, y, z] = tirer(partie, { tangage: 1.56 })
  expect(y).toBeGreaterThan(3)
  expect(x).toBeCloseTo(-6, 3)
  expect(z).toBeCloseTo(-10, 3)
  partie.liberer()
})

test('deux parties de même graine tirent aux mêmes endroits', async () => {
  const tirer = async (graine: number) => {
    const partie = await partieArmee(1, { graine })
    const impacts = []
    for (let n = 0; n < 60; n++) if (pas(partie, { tir: true })) impacts.push(partie.etat.evenements.find((e) => e.type === 'impact')?.point)
    partie.liberer()
    return impacts
  }
  const a = await tirer(3)
  expect(a.length).toBeGreaterThan(5)
  expect(await tirer(3)).toEqual(a)
  expect(await tirer(4)).not.toEqual(a)
})
