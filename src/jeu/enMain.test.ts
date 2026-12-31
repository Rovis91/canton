import { afterEach, expect, test } from 'vitest'
import type { Decor } from '../partie/decor.ts'
import { COMMANDES_NEUTRES, creerPartie, emporter, type Commandes, type Etat, type Options } from '../partie/partie.ts'
import { creerHote } from '../reseau/hote.ts'
import { creerInvite, creerSolides } from '../reseau/invite.ts'
import type { Lien } from '../reseau/messages.ts'
import { creerPieceEnMain, type GestesDePose } from './enMain.ts'

const PLACE: Decor = { paves: [{ type: 'sol', centre: [0, -0.5, 0], taille: [40, 1, 40] }], depart: { x: 0, z: 0 } }
const RIEN: GestesDePose = { sortir: false, deplacer: false, ranger: false, clic: false, molette: 0, lacet: 0 }
const [B, X, CLIC]: Partial<GestesDePose>[] = [{ sortir: true }, { deplacer: true }, { clic: true }]
/** Le sol à 2,5 m devant lui : là où il pose, et ce qu'il y a posé se vise du même regard. */
const TANGAGE = -Math.atan(1.65 / 2.5)

let fin: (() => void)[] = []
afterEach(() => { for (const f of fin.splice(0)) f() })

/** Ses gestes, un par pas, puis ce que la partie en fait : comme la boucle du jeu. */
function mains(lire: () => Etat, avancer: (c: Commandes) => void, enRetard: boolean) {
  const enMain = creerPieceEnMain(enRetard)
  const faire = (geste: Partial<GestesDePose> = {}, pas = 1) => {
    for (let n = 0; n < pas; n++) {
      const { rangee: _, ...pose } = enMain.demander({ ...RIEN, ...(n === 0 && geste), lacet: geste.lacet ?? 0 }, lire())
      avancer({ ...COMMANDES_NEUTRES, tangage: TANGAGE, lacet: geste.lacet ?? 0, ...pose })
      enMain.accorder(lire())
    }
  }
  return { enMain, faire }
}
async function seul(options: Options) {
  const partie = await creerPartie({ decor: PLACE, ennemis: [], ...options })
  fin.push(() => partie.liberer())
  return { partie, lire: () => partie.etat, ...mains(() => partie.etat, (c) => partie.avancer(c), false) }
}
/** Un invité, dont chaque message met `retard` pas à arriver, dans les deux sens. */
async function chezUnInvite(options: Options, retard = 6) {
  let partie = await creerPartie({ decor: PLACE, ennemis: [], ...options })
  const invite = creerInvite(await creerSolides(PLACE), structuredClone(partie.etat))
  fin.push(() => partie.liberer(), () => invite.liberer())
  const hote = creerHote({ version: 'v', niveau: 1, difficulte: 'B', nom: 'Mei', equipement: () => emporter(partie.etat) })
  const routes: { reste: number; texte: string; vers: Lien }[] = []
  const bouts = [0, 1].map((): Lien => ({ envoyer: () => {}, charge: () => 0, surMessage: () => {}, surFin: () => {}, fermer: () => {} })) as [Lien, Lien]
  bouts.forEach((b, i) => (b.envoyer = (texte) => void routes.push({ reste: retard, texte, vers: bouts[1 - i]! })))
  const avancer = (c: Commandes) => {
    for (const r of routes) r.reste--
    while (routes[0] && routes[0].reste <= 0) {
      const { vers, texte } = routes.shift()!
      vers.surMessage(texte)
    }
    invite.avancer(c)
    partie.avancer(COMMANDES_NEUTRES, undefined, hote.gestes())
    hote.diffuser()
  }
  hote.accueillir(bouts[0])
  bouts[1].surMessage = (texte) => invite.entendre(JSON.parse(texte))
  invite.relier(bouts[1])
  bouts[1].envoyer(JSON.stringify({ t: 'bonjour', version: 'v', jeton: 'j', nom: 'Lin' }))
  hote.suivre(partie)
  hote.commencer()
  for (let n = 0; n < 3 * retard; n++) avancer(COMMANDES_NEUTRES)
  invite.entrer()
  for (let n = 0; n < 5 * retard; n++) avancer(COMMANDES_NEUTRES)
  /** L'hôte rejoue ; l'invité n'y entre pas encore. */
  const relancer = async (suivantes: Options) => {
    partie.liberer()
    partie = await creerPartie({ decor: PLACE, ennemis: [], ...suivantes })
    hote.suivre(partie)
    hote.commencer()
    for (let n = 0; n < 3 * retard; n++) avancer(COMMANDES_NEUTRES)
  }
  return { partie, invite, relancer, lire: () => invite.etat, ...mains(() => invite.etat, avancer, true) }
}
/** Les tourelles debout, dans la vraie partie. */
const tourelles = ({ etat }: { etat: Etat }) => etat.emplacements.filter((e) => e.sorte === 'tourelle' && e.solidite > 0)

test('B sort un kit, puis le suivant, puis range ; la molette tourne la pièce, et le cran se garde d’un kit à l’autre', async () => {
  const { lire, enMain, faire } = await seul({ kits: 1, kitsMur: 1 })
  faire(B)
  expect(lire().apercu).toMatchObject({ sorte: 'barricade', volume: { lacet: 0 } })
  faire({ molette: 1 })
  faire(B)
  expect(lire().apercu).toMatchObject({ sorte: 'mur', volume: { lacet: Math.PI / 12 } })
  faire(B)
  expect([enMain.tenue, lire().apercu]).toEqual([false, null])
})

test('un clic droit ou la commande range la pièce sans la poser, et le dit ; sans pièce, ils ne disent rien', async () => {
  const { lire, enMain, faire } = await seul({ kits: 1 })
  faire(B)
  expect(enMain.demander({ ...RIEN, ranger: true, clic: true }, lire())).toEqual({ apercu: null, poser: false, rangee: true })
  expect(enMain.tenue).toBe(false)
  expect(enMain.demander({ ...RIEN, ranger: true, clic: true }, lire())).toEqual({ apercu: null, poser: false, rangee: false })
})

test('sans aucun kit, la barricade reste en main pour dire ce qui manque, jusqu’au clic', async () => {
  for (const { lire, enMain, faire } of [await seul({}), await chezUnInvite({})]) {
    faire(B, 60)
    expect(enMain.tenue).toBe(true)
    expect(lire().apercu?.refus).toBe('sansKit')
    faire(CLIC)
    expect(enMain.tenue).toBe(false)
  }
})

test('la main se vide au dernier kit posé, au pas même du clic ; un clic refusé n’y change rien', async () => {
  const { partie, lire, enMain, faire } = await seul({ kits: 2 })
  faire(B)
  faire(CLIC)
  expect([partie.etat.kits, enMain.tenue]).toEqual([1, true])
  faire(CLIC)
  expect([partie.etat.kits, enMain.tenue, lire().apercu?.refus]).toEqual([1, true, 'encombre'])
  faire({ lacet: Math.PI }, 5)
  faire({ ...CLIC, lacet: Math.PI })
  expect([partie.etat.kits, enMain.tenue]).toEqual([0, false])
})

test('chez un invité, elle se vide au dernier kit dès que l’hôte l’a posé', async () => {
  const { partie, lire, enMain, faire } = await chezUnInvite({ kitsTourelle: 1 })
  faire(B, 30)
  expect(lire().apercu?.refus).toBeNull()
  faire(CLIC)
  // L'hôte n'a pas encore répondu.
  expect(enMain.tenue).toBe(true)
  faire({}, 30)
  expect(tourelles(partie)).toHaveLength(1)
  expect([lire().kitsTourelle, enMain.tenue]).toEqual([0, false])
})

test('chez un invité, rangée puis ressortie avant la réponse de l’hôte, elle se vide quand même', async () => {
  const { lire, enMain, faire } = await chezUnInvite({ kits: 1 })
  faire(B, 30)
  faire(CLIC)
  faire(B)
  faire(B)
  expect([lire().kits, enMain.tenue]).toEqual([1, true])
  faire({}, 60)
  expect([lire().kits, enMain.tenue]).toEqual([0, false])
})

test('chez un invité, elle ne le suit pas dans la partie que l’hôte relance, où il n’a plus de kit', async () => {
  const { invite, relancer, lire, enMain, faire } = await chezUnInvite({ kits: 2 })
  faire(B, 30)
  await relancer({})
  expect(enMain.tenue).toBe(true)
  invite.entrer()
  faire({}, 60)
  expect([invite.entree, lire().kits, enMain.tenue]).toEqual([true, 0, false])
})

test('X prend la tourelle qu’on regarde et un clic la change de place, chez l’hôte comme chez un invité', async () => {
  for (const { partie, lire, enMain, faire } of [await seul({ kitsTourelle: 1 }), await chezUnInvite({ kitsTourelle: 1 })]) {
    faire(B, 30)
    faire(CLIC, 30)
    const [ici] = tourelles(partie)
    expect(lire().demontage).toMatchObject({ sorte: 'tourelle', emplacement: ici!.nom })
    faire(X, 30)
    expect(enMain.tenue).toBe(true)
    expect(lire().apercu).toMatchObject({ deplace: ici!.nom })
    faire({ lacet: Math.PI }, 30)
    expect(lire().apercu?.refus).toBeNull()
    expect(tourelles(partie)).toEqual([ici])
    faire({ ...CLIC, lacet: Math.PI }, 30)
    const [la, ...autres] = tourelles(partie)
    expect([autres, enMain.tenue]).toEqual([[], false])
    expect(la!.volume.centre[2]).toBeCloseTo(-ici!.volume.centre[2], 1)
  }
})

test('B laisse la tourelle prise où elle est ; détruite entre-temps, la main se vide, même avant que l’hôte ait vu le geste', async () => {
  for (const { partie, enMain, faire } of [await seul({ kitsTourelle: 1 }), await chezUnInvite({ kitsTourelle: 1 })]) {
    faire(B, 30)
    faire(CLIC, 30)
    faire(X, 30)
    faire(B, 30)
    expect([enMain.tenue, tourelles(partie).length]).toEqual([false, 1])
    faire(X, 30)
    expect(enMain.tenue).toBe(true)
    partie.etat.emplacements.at(-1)!.solidite = 0
    faire({}, 30)
    expect(enMain.tenue).toBe(false)
    partie.etat.emplacements.at(-1)!.solidite = 1
    faire({}, 30)
    partie.etat.emplacements.at(-1)!.solidite = 0
    faire(X, 30)
    expect(enMain.tenue).toBe(false)
  }
})

test('l’aperçu d’une tourelle prise s’en va alors qu’elle est debout (à terre, à la nage) : la main se vide', async () => {
  const etat = { demontage: { sorte: 'tourelle', emplacement: 't' }, emplacements: [{ nom: 't', solidite: 5 }], apercu: null } as unknown as Etat
  for (const enRetard of [false, true]) {
    const enMain = creerPieceEnMain(enRetard)
    enMain.demander({ ...RIEN, ...X }, etat)
    enMain.accorder({ ...etat, apercu: { deplace: 't' } } as Etat)
    expect(enMain.tenue).toBe(true)
    enMain.accorder(etat)
    expect(enMain.tenue).toBe(false)
  }
})
