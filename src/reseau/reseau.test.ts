// La liaison (#124) sans réseau : deux bouts qui se parlent par des textes, comme dans le jeu, avec le retard qu'on veut.
import { afterEach, describe, expect, it } from 'vitest'
import { STAND_DE_TIR } from '../partie/decor.ts'
import { DECORS } from '../partie/decors.ts'
import { COMMANDES_NEUTRES, creerPartie, emporter, PERSONNEL, type Commandes, type Options, type Partie } from '../partie/partie.ts'
import { COMPTEURS, KITS, type SorteDeKit } from '../partie/pose.ts'
import { DE_QUOI_COMMENCER } from '../jeu/niveaux.ts'
import { aplatir, appliquer, ecart, entre, type Arbre } from './ecart.ts'
import { creerHote } from './hote.ts'
import { creerInvite, creerSolides } from './invite.ts'
import { lireGeste, nomPropre, REPRISE, type DeLHote, type Lien } from './messages.ts'

describe('les écarts', () => {
  it('refont l’état d’après, et ne disent rien de ce qui n’a pas changé', () => {
    const suite: unknown[] = [{ a: 1, l: [{ id: 1, x: 2 }, { id: 2, x: 3 }], z: new Set(['quai']), r: Infinity }, { a: 1.0001, l: [{ id: 2, x: 3.5 }], z: new Set(['quai', 'rue']), r: 4, n: null }, { l: [], a: { b: [1, [2]] } }]
    let ici: Arbre = null
    let avant: Arbre = null
    for (const etat of suite) {
      const plat = aplatir(etat)
      ici = appliquer(ici, JSON.parse(JSON.stringify(ecart(avant, plat))))
      avant = plat
      expect(aplatir(ici)).toEqual(plat)
    }
    expect(ecart(avant, aplatir(suite[2]))).toBeUndefined()
    expect(appliquer(null, [{ r: '∞' }])).toEqual({ r: Infinity })
    expect(JSON.stringify(ecart(aplatir(suite[0]), aplatir({ ...(suite[0] as object), a: 2 })))).toBe('{"a":[2]}')
  })
  it('disent qu’un ennemi est sonné, et qu’il ne l’est plus', () => {
    const [debout, sonne] = [[{ id: 1, x: 0, z: 0 }], [{ id: 1, x: 0.1, z: 0, sonne: true }]].map((v) => aplatir(v)) as [Arbre, Arbre]
    const recu = appliquer(debout, ecart(debout, sonne)!)
    expect(entre(recu, debout, 0.5)).toEqual([{ id: 1, x: 0.05, z: 0, sonne: true }])
    expect(appliquer(recu, ecart(sonne, debout)!)).toEqual(debout)
  })
  it('se suivent entre deux états, par le plus court pour un angle, sans traverser le décor après un saut', () => {
    const [a, b] = [{ l: [{ id: 1, x: 0, z: 0, cap: 3 }, { id: 2, x: 0, z: 0 }] }, { l: [{ id: 2, x: 9, z: 0 }, { id: 1, x: 1, z: 0, cap: -3 }] }]
    const milieu = entre(a, b, 0.5).l
    expect(milieu[0]!.x).toBe(0.5)
    expect(Math.abs(milieu[0]!.cap!)).toBeCloseTo(Math.PI, 1)
    expect(milieu[1]!.x).toBe(0)
  })
})

describe('ce qui arrive d’un invité', () => {
  it('garde la sorte de chaque pièce qu’il a en main', () => {
    const sortes = Object.keys(KITS) as SorteDeKit[]
    expect(sortes.map((sorte) => lireGeste({ c: { apercu: { lacet: 0, sorte } } }).commandes.apercu?.sorte)).toEqual(sortes)
  })

  it('se relit champ par champ, quoi qu’il envoie', () => {
    for (const brut of [null, 3, 'x', [], { c: 'x', l: 5, t: {} }, { c: { avant: 1e9, lacet: 'a', prendre: -1, tir: 1, apercu: { sorte: 'char' } }, l: { x: null }, t: [[1], 'y'], vu: NaN }]) {
      const g = lireGeste(brut)
      expect(Object.keys(g.commandes).sort()).toEqual(Object.keys(COMMANDES_NEUTRES).sort())
      expect(JSON.stringify(g)).not.toMatch(/null,"z"|NaN|Infinity/)
      expect(Math.abs(g.commandes.avant)).toBeLessThanOrEqual(1)
      expect(g.commandes.tir).toBe(false)
    }
    expect(nomPropre('  Lin\n<b>  de la rue du quai aux  ')).toBe('Lin <b> de la ru')
    expect(nomPropre(4)).toBe('Sans nom')
  })
})

let fin: (() => void)[] = []
afterEach(() => { for (const f of fin.splice(0)) f() })
/** Deux bouts : ce qui part d'un côté arrive de l'autre après ce nombre de pas. */
function relier(retard: number) {
  const routes: { reste: number; texte: string; vers: Lien }[] = []
  const bouts = [0, 1].map((): Lien => ({ envoyer: () => {}, charge: () => 0, surMessage: () => {}, surFin: () => {}, fermer: () => {} }))
  let octets = 0
  bouts.forEach((b, i) => {
    b.envoyer = (texte) => {
      if (!i) octets += texte.length
      routes.push({ reste: retard, texte, vers: bouts[1 - i]! })
    }
    b.fermer = () => bouts[1 - i]!.surFin()
  })
  return {
    bouts: bouts as [Lien, Lien],
    octets: () => octets,
    pas() {
      for (const r of routes) r.reste--
      while (routes[0] && routes[0].reste <= 0) {
        const { vers, texte } = routes.shift()!
        vers.surMessage(texte)
      }
    },
  }
}
const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
/** Les chemins où deux états diffèrent, formes comprises (un ensemble n'est pas une liste), au centième près. */
function differences(a: unknown, b: unknown, chemin = ''): string[] {
  if (typeof a === 'number' && typeof b === 'number') return a === b || Math.abs(a - b) < 0.01 ? [] : [chemin]
  if (!estObjet(a) || !estObjet(b)) return a === b ? [] : [chemin]
  if (Object.prototype.toString.call(a) !== Object.prototype.toString.call(b)) return [chemin]
  if (a instanceof Set || a instanceof Map) return differences([...a], [...(b as unknown as Set<unknown>)], chemin)
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((cle) => differences(a[cle], b[cle], chemin ? `${chemin}.${cle}` : cle))
}
/** Les chemins de ce qui dépend du joueur dont l'état parle : la partie les écrit tous en accesseurs. */
const propres = (o: object, avant: string[] = []): string[][] =>
  Object.entries(Object.getOwnPropertyDescriptors(o)).flatMap(([cle, { get, value }]) => (get ? [[...avant, cle]] : estObjet(value) ? propres(value, [...avant, cle]) : []))
const faire = (plus: Partial<Commandes> = {}): Commandes => ({ ...COMMANDES_NEUTRES, ...plus })

/** Une partie d'hôte et son invité, à ce retard ; `jouer` : tant de pas, avec ce que fait chacun. */
async function monter(options: Options, retard = 4) {
  const partie: Partie = await creerPartie(options)
  const invite = creerInvite(await creerSolides(options.decor ?? STAND_DE_TIR), structuredClone(aplatirPourDepart(partie)))
  const hote = creerHote({ version: 'v', niveau: 1, difficulte: () => 'B', nom: 'Mei', equipement: () => emporter(partie.etat) })
  fin.push(() => partie.liberer(), () => invite.liberer())
  let fil = relier(retard)
  const lire = (texte: string) => {
    const m = JSON.parse(texte) as DeLHote
    recus.push(m)
    invite.entendre(m)
  }
  const recus: DeLHote[] = []
  const brancher = (version = 'v') => {
    fil = relier(retard)
    hote.accueillir(fil.bouts[0])
    fil.bouts[1].surMessage = lire
    invite.relier(fil.bouts[1])
    fil.bouts[1].envoyer(JSON.stringify({ t: 'bonjour', version, jeton: 'j', nom: 'Lin' }))
  }
  brancher()
  hote.suivre(partie)
  hote.commencer()
  const jouer = (pas: number, lui: Partial<Commandes> = {}, moi: Partial<Commandes> = {}, chaque?: () => void) => {
    for (let n = 0; n < pas; n++) {
      fil.pas()
      invite.avancer(faire(lui))
      partie.avancer(faire(moi), undefined, hote.gestes())
      hote.diffuser()
      chaque?.()
    }
  }
  jouer(2 * retard + 2)
  invite.entrer()
  jouer(2 * retard + 30)
  /** Quelqu'un d'autre frappe à la porte ; rend ce qu'il reçoit. */
  const frapper = (jeton: string) => {
    const recu: DeLHote[] = []
    const lien: Lien = { envoyer: (texte) => void recu.push(JSON.parse(texte)), charge: () => 0, surMessage: () => {}, surFin: () => {}, fermer: () => {} }
    hote.accueillir(lien)
    const dire = (m: object) => lien.surMessage(JSON.stringify(m))
    dire({ t: 'bonjour', version: 'v', jeton, nom: jeton })
    return { recu, lien, dire }
  }
  return { partie, invite, hote, jouer, brancher, recus, frapper, fil: () => fil }
}
/** L'état d'une partie neuve, sans ce que JSON ne porte pas. */
const aplatirPourDepart = (partie: Partie) => ({ ...partie.etat, ouvertures: { ...partie.etat.ouvertures, zones: new Set<string>() } })

describe('un invité', () => {
  it('compte ses propres kits, de chaque sorte', () => expect(PERSONNEL).toEqual(expect.arrayContaining(COMPTEURS)))

  it.each(['xiguan', 'village', 'temple'] as const)('voit sans retard tout ce qui est à lui : %s', async (nom) => {
    // Montré autrement (`A_PART`, invite.ts).
    const aPart = ['joueur', 'arme', 'evenements', 'grappin']
    const { decor, difficultes } = DECORS[nom]
    const partie = await creerPartie({ decor, difficulte: difficultes.B })
    const invite = creerInvite(await creerSolides(decor), aplatirPourDepart(partie))
    fin.push(() => partie.liberer(), () => invite.liberer())
    partie.rejoindre('Lin')
    // Un accesseur resté dans sa vue, relu plus tard, parlerait de l'hôte.
    expect(propres(partie.vueDe(1))).toEqual([])
    const chemins = propres(partie.etat).filter(([cle]) => !aPart.includes(cle!))
    expect(chemins).toEqual(expect.arrayContaining(PERSONNEL.filter((cle) => !aPart.includes(cle)).map((cle) => [cle])))

    const { evenements: _, journal: __, ...vue } = partie.vueDe(1)
    const avant = { ...(aplatir(vue) as Record<string, Arbre>), solides: aplatir(partie.solides()) }
    const apres = structuredClone(avant)
    const lire = (o: unknown, chemin: string[]) => chemin.reduce((la, cle) => (la as Record<string, unknown>)[cle], o)
    for (const chemin of chemins) {
      const v = lire(avant, chemin)
      ;(lire(apres, chemin.slice(0, -1)) as Record<string, unknown>)[chemin.at(-1)!] = typeof v === 'number' ? v + 1 : typeof v === 'boolean' ? !v : [0.5]
    }
    invite.relier({ envoyer: () => {}, charge: () => 0, surMessage: () => {}, surFin: () => {}, fermer: () => {} })
    invite.entendre({ t: 'partie', partie: 1, commence: true, difficulte: 'B' })
    invite.entrer()
    for (const [pas, d] of [[100, [avant]], [102, ecart(avant, apres)!]] as const) {
      invite.entendre({ t: 'etat', partie: 1, pas, fait: -1, d: d as [Arbre], e: [] })
      invite.avancer(faire())
    }
    expect(chemins.filter((chemin) => differences(lire(apres, chemin), lire(invite.etat, chemin)).length).map((chemin) => chemin.join('.'))).toEqual([])
  })

  it('marche tout de suite chez lui, l’hôte le suit, et ils finissent au même endroit', async () => {
    const { partie, invite, jouer } = await monter({ ennemis: [] })
    const { x, z } = invite.etat.joueur
    invite.avancer(faire({ avant: 1 }))
    expect(Math.hypot(invite.etat.joueur.x - x, invite.etat.joueur.z - z)).toBeGreaterThan(0)
    jouer(60, { avant: 1, sprint: true })
    jouer(40)
    const la = partie.vueDe(1).joueur
    expect(Math.hypot(la.x - x, la.z - z)).toBeGreaterThan(3)
    expect(Math.hypot(la.x - invite.etat.joueur.x, la.z - invite.etat.joueur.z)).toBeLessThan(0.01)
    expect(partie.vueDe(1).remis).toBe(invite.etat.remis)
    expect(invite.etat.equipiers.map((e) => e.nom)).toEqual(['Mei', 'Lin'])
    expect(invite.etat.pas).toBeLessThan(partie.etat.pas)
  })

  it('tire au clic, sans attendre l’hôte, et leurs chargeurs restent d’accord', async () => {
    const { partie, invite, jouer } = await monter({ ennemis: [] })
    let tirs = 0
    for (let n = 0; n < 5; n++) {
      invite.etat.evenements.length = 0
      jouer(1, { tir: true })
      expect(invite.etat.evenements.filter((e) => e.type === 'tir')).toHaveLength(1)
      jouer(14, {}, {}, () => (tirs += invite.etat.evenements.filter((e) => e.type === 'tir').length))
    }
    expect(tirs).toBe(0)
    jouer(30)
    expect(invite.etat.arme.portees).toEqual(partie.vueDe(1).arme.portees)
    expect(invite.etat.arme.portees[0]!.balles).toBe(3)
    jouer(90, { recharger: true })
    jouer(30)
    expect(invite.etat.arme.portees[0]!.balles).toBe(8)
  })

  it('touche ce que son écran lui montrait, malgré le retard, et l’apprend une fois', async () => {
    const { invite, jouer, partie } = await monter({ ennemis: [{ type: 'goule', x: 0, z: -12 }] }, 6)
    let touches = 0
    const compter = () => (touches += invite.etat.evenements.filter((e) => e.type === 'touche').length)
    for (let n = 0; n < 40 && invite.etat.ennemis[0]; n++) {
      const { ennemis: [e], joueur: { x, z, pieds, yeux } } = invite.etat
      const [dx, dz, dy] = [e!.x - x, e!.z - z, e!.pieds + 1 - pieds - yeux]
      const vise = { lacet: Math.atan2(-dx, -dz), tangage: Math.atan2(dy, Math.hypot(dx, dz)), viser: true }
      jouer(1, { ...vise, tir: true }, {}, compter)
      jouer(12, vise, {}, compter)
    }
    jouer(20, {}, {}, compter)
    expect(touches).toBeGreaterThan(1)
    expect(partie.etat.compteurs.tues).toBeGreaterThan(0)
  })

  it('part et revient à sa place, avec ce qu’il portait ; une autre version est refusée', async () => {
    const { partie, invite, hote, jouer, brancher, recus, fil } = await monter({ ennemis: [] })
    jouer(30, { avant: 1 })
    partie.vueDe(1)
    fil().bouts[0].surFin()
    jouer(5)
    expect(partie.etat.equipiers[1]!.present).toBe(false)
    expect(hote.joueurs()).toHaveLength(1)
    brancher()
    jouer(60)
    expect(partie.etat.equipiers).toHaveLength(2)
    expect(partie.etat.equipiers[1]!.present).toBe(true)
    expect(invite.entree).toBe(true)
    jouer(30, { avant: 1 })
    fil().bouts[0].surFin()
    brancher('autre')
    jouer(20)
    expect(recus.at(-1)).toEqual({ t: 'refus', raison: 'version' })
  })

  it('trouve porte close quand ils sont quatre ; le même jeton écarte l’ancien, et le lui dit', async () => {
    const { frapper, hote } = await monter({ ennemis: [] })
    const [b, c, d] = ['b', 'c', 'd'].map(frapper)
    expect([b!, c!].map((q) => q.recu[0]!.t)).toEqual(['bienvenue', 'bienvenue'])
    expect(d!.recu).toEqual([{ t: 'refus', raison: 'complet' }])
    expect(frapper('b').recu[0]!.t).toBe('bienvenue')
    expect(b!.recu.at(-1)).toEqual({ t: 'refus', raison: 'ailleurs' })
    expect(hote.joueurs()).toHaveLength(4)
    expect(c!.recu.at(-1)).toEqual({ t: 'joueurs', joueurs: hote.joueurs(), toi: 2 })
  })

  it('part, revient ou entre pendant que l’hôte prépare la partie suivante, sans rien casser', async () => {
    const { partie, hote, fil, frapper } = await monter({ ennemis: [] })
    hote.preparer()
    partie.liberer()
    fin.shift()
    fil().bouts[0].surFin()
    const lui = frapper('j')
    lui.dire({ t: 'entre', partie: 1 })
    const suivante = await creerPartie({ ennemis: [] })
    fin.push(() => suivante.liberer())
    hote.suivre(suivante)
    hote.commencer()
    expect(lui.recu.at(-1)).toMatchObject({ t: 'partie', commence: true })
    lui.dire({ t: 'entre', partie: 2 })
    expect(suivante.etat.equipiers.map((e) => e.nom)).toEqual(['Mei', 'j'])
  })

  it('apprend la difficulté de chaque partie, que l’hôte peut changer de l’une à l’autre', async () => {
    let difficulte = 'B'
    const partie = await creerPartie({ ennemis: [] })
    fin.push(() => partie.liberer())
    const hote = creerHote({ version: 'v', niveau: 1, difficulte: () => difficulte, nom: 'Mei', equipement: () => undefined })
    const { bouts, pas } = relier(1)
    const recu: DeLHote[] = []
    bouts[1].surMessage = (texte) => void recu.push(JSON.parse(texte))
    hote.accueillir(bouts[0])
    bouts[1].envoyer(JSON.stringify({ t: 'bonjour', version: 'v', jeton: 'j', nom: 'Lin' }))
    for (let n = 0; n < 4; n++) pas()
    hote.suivre(partie)
    difficulte = 'A'
    hote.suivre(partie)
    for (let n = 0; n < 4; n++) pas()
    expect(recu.flatMap((m) => (m.t === 'partie' ? [[m.partie, m.difficulte]] : []))).toEqual([[1, 'B'], [2, 'A']])
  })

  it('bute, après « Rejouer », sur les murs de la nouvelle partie, plus sur ceux d’avant', async () => {
    const options = { ennemis: [], kits: 5 }
    let partie = await creerPartie(options)
    const physique = await creerSolides(STAND_DE_TIR)
    const invite = creerInvite(physique, aplatirPourDepart(partie))
    const hote = creerHote({ version: 'v', niveau: 1, difficulte: () => 'B', nom: 'Mei', equipement: () => undefined })
    const { bouts, pas } = relier(1)
    bouts[1].surMessage = (texte) => void invite.entendre(JSON.parse(texte))
    hote.accueillir(bouts[0])
    invite.relier(bouts[1])
    bouts[1].envoyer(JSON.stringify({ t: 'bonjour', version: 'v', jeton: 'j', nom: 'Lin' }))
    const poses: string[] = []
    for (const lacet of [0, Math.PI / 2]) {
      hote.suivre(partie)
      hote.commencer()
      const jouer = (n: number, moi: Partial<Commandes> = {}) => {
        for (let i = 0; i < n; i++) {
          pas()
          invite.avancer(faire())
          partie.avancer(faire(moi), undefined, hote.gestes())
          hote.diffuser()
        }
      }
      jouer(4)
      invite.entrer()
      jouer(10)
      const la = { lacet, tangage: -0.5, apercu: { sorte: 'barricade' as const, lacet } }
      jouer(3, la)
      jouer(1, { ...la, poser: true })
      jouer(6)
      const debout = ({ ajoutes, debout }: ReturnType<typeof physique.solides>) => JSON.stringify(aplatir(debout.map((rang) => ajoutes[rang]?.volume)))
      expect(debout(physique.solides())).toBe(debout(partie.solides()))
      poses.push(debout(partie.solides()))
      hote.preparer()
      partie.liberer()
      if (!lacet) partie = await creerPartie(options)
    }
    expect(poses[0]).not.toBe('[]')
    expect(poses[1]).not.toBe(poses[0])
    invite.liberer()
  })

  it('rejoue après une partie finie : son écran repart avec celui de l’hôte', async () => {
    const { partie, invite, hote, jouer, fil } = await monter({ ennemis: [] })
    Object.assign(partie.etat, { vie: 0 })
    partie.presenter(1, false)
    jouer(20)
    expect(invite.etat.finie).toBe(true)
    const suivante = await creerPartie({ ennemis: [] })
    fin.push(() => suivante.liberer())
    hote.preparer()
    hote.suivre(suivante)
    hote.commencer()
    for (let n = 0; n < 6; n++) fil().pas()
    invite.entrer()
    // La page ne joue aucun pas tant que la partie qu'elle montre est finie.
    expect(invite.etat.finie).toBe(false)
  })

  it('garde ce que `REPRISE` dit de garder quand l’hôte joue deux gestes d’un coup, E compris, et ne répète pas ce qui se demande une fois', async () => {
    const { frapper, hote } = await monter({ ennemis: [] })
    const lui = frapper('b')
    lui.dire({ t: 'entre', partie: 1 })
    let n = 0
    const envoyer = (...gestes: Partial<Commandes>[]) => lui.dire({ t: 'gestes', partie: 1, n: (n += gestes.length) - gestes.length, g: gestes.map((c) => [{ c }]) })
    const joue = () => hote.gestes()[2]!.commandes
    const gardees = (Object.keys(REPRISE) as (keyof Commandes)[]).filter((cle) => REPRISE[cle] !== 'tenu')
    expect(gardees).toContain('interagir')
    for (const cle of gardees) {
      const demande = COMMANDES_NEUTRES[cle] === null ? 3 : true
      envoyer({ [cle]: demande }, ...Array.from({ length: 8 }, () => ({})))
      expect([cle, joue()[cle]]).toEqual([cle, demande])
      for (let i = 0; i < 7; i++) expect(joue()[cle]).toBe(COMMANDES_NEUTRES[cle])
      envoyer({ [cle]: demande })
      expect(joue()[cle]).toBe(demande)
      expect([cle, joue()[cle]]).toEqual([cle, REPRISE[cle] === 'une fois' ? COMMANDES_NEUTRES[cle] : demande])
    }
  })

  it('envoie n’importe quoi sans déranger l’hôte, et n’écourte pas l’accalmie des autres', async () => {
    const { frapper, hote, partie, jouer } = await monter({ ennemis: [] })
    const lui = frapper('b')
    lui.dire({ t: 'entre', partie: 1 })
    lui.dire({ t: 'gestes', partie: 1, n: 0, g: [{ c: null }, [{ c: { avant: 1, ecourter: true } }], { '#': 1e9 }, 'x', JSON.parse('{"__proto__":{"c":[1]}}')] })
    expect(hote.gestes()[2]!.commandes.ecourter).toBe(false)
    jouer(10)
    expect(partie.etat.equipiers).toHaveLength(3)
  })

  it('ne laisse entrer aucune balise dans sa page, quoi que dise l’hôte', async () => {
    const { partie, invite, fil, jouer } = await monter({ ennemis: [] })
    fil().bouts[0].envoyer(JSON.stringify({ t: 'etat', partie: 1, pas: partie.etat.pas + 1, fait: 0, d: { score: ['<img src=x onerror=1>'] }, e: [{ type: 'vague', numero: '<b>', reste: '∞' }] }))
    const dits: unknown[] = []
    jouer(12, {}, {}, () => dits.push(...invite.etat.evenements))
    expect(JSON.stringify(dits)).not.toMatch(/[<>]/)
    expect(invite.etat.score).toBe('img src=x onerror=1')
  })

  it('touche de côté un ennemi qui court, là où son écran le montre', async () => {
    // L'hôte attire la goule ; l'invité, en retrait, la voit passer de gauche à droite.
    const { partie, invite, jouer } = await monter({ ennemis: [{ type: 'goule', x: -11, z: -1 }] }, 12)
    partie.etat.vie = 1e6
    let [tirs, touches] = [0, 0]
    const chaque = () => (touches += invite.etat.evenements.filter((e) => e.type === 'touche').length)
    jouer(20, { avant: -1, sprint: true }, {}, chaque)
    for (; tirs < 2; tirs++) {
      const { ennemis: [e], joueur: { x, z, pieds, yeux } } = invite.etat
      const [dx, dz, dy] = [e!.x - x, e!.z - z, e!.pieds + 1.1 - pieds - yeux]
      jouer(1, { lacet: Math.atan2(-dx, -dz), tangage: Math.atan2(dy, Math.hypot(dx, dz)), viser: true, tir: true }, {}, chaque)
      jouer(20, { viser: true, lacet: Math.atan2(-dx, -dz) }, {}, chaque)
    }
    jouer(40, {}, {}, chaque)
    expect(touches).toBe(tirs)
  })

  it('à quatre, au plus fort du temple, reçoit moins de 60 Ko dans la pire seconde', async () => {
    const { decor, difficultes: { B } } = DECORS.temple
    const { partie, jouer, frapper, fil } = await monter({ decor, graine: 3, equipement: DE_QUOI_COMMENCER, difficulte: { ...B, vagues: [B.vagues[7]!], derniere: 1 } })
    for (const jeton of ['x', 'y']) frapper(jeton).dire({ t: 'entre', partie: 1 })
    jouer(10)
    expect(partie.etat.equipiers.filter((e) => e.present)).toHaveLength(4)
    let [pire, foule] = [0, 0]
    for (let seconde = 0; seconde < 15; seconde++) {
      const avant = fil().octets()
      for (let n = 0; n < 60; n++) {
        const t = seconde * 60 + n
        partie.etat.vie = 1e6
        foule = Math.max(foule, partie.etat.ennemis.length)
        jouer(1, { avant: Math.sin(t / 50), lacet: Math.PI + Math.sin(t / 40), tir: n < 30 }, { ecourter: true, avant: Math.cos(t / 60), lacet: Math.PI + Math.cos(t / 40), tir: n >= 30 })
      }
      pire = Math.max(pire, fil().octets() - avant)
    }
    expect(foule).toBeGreaterThan(25)
    expect(pire).toBeGreaterThan(20_000)
    expect(pire).toBeLessThan(57_000)
  }, 60_000)

  it.each(['xiguan', 'village', 'temple'] as const)('voit la même partie que l’hôte, pour moins de 60 Ko par seconde : %s', async (nom) => {
    const { decor, difficultes } = DECORS[nom]
    const { partie, invite, jouer, fil } = await monter({ decor, graine: 3, difficulte: difficultes.B, ouvert: 4, sortie: true })
    jouer(1, {}, { ecourter: true })
    jouer(60, {}, { ecourter: true })
    partie.etat.vie = 1e6
    const avant = fil().octets()
    jouer(900, {}, { lacet: 1 })
    expect(partie.etat.ennemis.length).toBeGreaterThan(3)
    expect((fil().octets() - avant) / 15).toBeLessThan(60_000)
    expect(invite.etat.ennemis.map((e) => e.id)).toEqual(expect.arrayContaining(partie.etat.ennemis.slice(0, 3).map((e) => e.id)))
    expect(invite.etat.vague).toBe(partie.etat.vague)
    // Au repos : l'hôte arrêté, l'invité rattrape le dernier état et doit montrer le même, champ par champ.
    jouer(30)
    partie.etat.finie = true
    jouer(40)
    // Le journal et les événements ne voyagent pas dans l'état ; le recul est celui de son arme, jouée chez lui.
    const expres = ['journal', 'evenements', 'arme.recul']
    expect(differences(partie.vueDe(1), invite.etat).filter((chemin) => !expres.some((debut) => chemin === debut || chemin.startsWith(`${debut}.`)))).toEqual([])
  })
})
