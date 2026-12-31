// La partie à plusieurs (#124), sans réseau : chacun sa place, à terre, relevé, de retour au calme, la bourse, le feu ami, le nombre d'ennemis.
import { afterEach, describe, expect, it } from 'vitest'
import { ARENE, POINTS_D_ACHAT } from './arene.ts'
import { EQUIPE } from './equipe.ts'
import { STAND_DE_TIR } from './decor.ts'
import { DECORS } from './decors.ts'
import { CRABE, duCrabe } from './lagune.ts'
import { DE_QUOI_COMMENCER } from '../jeu/niveaux.ts'
import { composerVague } from './difficulte.ts'
import { COMMANDES_NEUTRES, creerPartie, emporter, type Commandes, type Options, type Partie } from './partie.ts'
import { enPas } from './pas.ts'

let partie: Partie
afterEach(() => partie.liberer())
const faire = (plus: Partial<Commandes> = {}): Commandes => ({ ...COMMANDES_NEUTRES, ...plus })
/** Tant de pas ; `gestes` : ce que fait chacun, à son rang. */
const jouer = (pas: number, ...gestes: Partial<Commandes>[]) => {
  for (let n = 0; n < pas; n++) partie.avancer(faire(gestes[0]), undefined, gestes.map((g) => ({ commandes: faire(g) })))
}
/** À deux ; Lin arrive avec cette vie : sans, il tombe au premier pas. */
const commencer = async (vie = 100, options: Options = { ennemis: [] }) => {
  partie = await creerPartie(options)
  partie.rejoindre('Lin', { ...emporter(partie.etat), vie })
  jouer(1)
}
const lui = () => partie.vueDe(1)

describe('la partie à plusieurs', () => {
  it('donne à chacun sa place, sa vie, son arme et sa propre vue de l’état', async () => {
    await commencer()
    const depart = { ...lui().joueur }
    jouer(30, {}, { avant: 1 })
    expect(Math.hypot(lui().joueur.x - depart.x, lui().joueur.z - depart.z)).toBeGreaterThan(1)
    expect(partie.etat.joueur.x).toBeCloseTo(depart.x, 1)
    expect(partie.etat.rang).toBe(0)
    expect(lui().rang).toBe(1)
    expect(lui().equipiers.map((e) => e.nom)).toEqual(['', 'Lin'])
  })

  it('blesse un coéquipier d’une balle, d’une part seulement, et chacun n’apprend que ce qui le regarde', async () => {
    await commencer()
    // Il s'éloigne tout droit, puis l'hôte lui tire dans le dos.
    jouer(60, {}, { avant: 1 })
    partie.avancer(faire({ tir: true }), undefined, [undefined, { commandes: faire() }])
    const perdu = 100 - lui().vie
    expect(perdu).toBeGreaterThan(0)
    expect(perdu).toBeLessThan(20)
    expect(partie.etat.vie).toBe(100)
    expect(partie.etat.evenements.map((e) => e.type)).toContain('tir')
    expect(lui().evenements.map((e) => e.type)).not.toContain('tir')
    expect(lui().evenements).toContainEqual(expect.objectContaining({ type: 'equipier', geste: 'tir', rang: 0 }))
    expect(lui().evenements).toContainEqual(expect.objectContaining({ type: 'coup', degats: perdu }))
  })

  it('met à terre celui qui n’a plus de vie, que l’autre relève en tenant la touche', async () => {
    await commencer(0)
    expect(lui().chute?.etape).toBe('aTerre')
    expect(partie.etat.finie).toBe(false)
    jouer(enPas(EQUIPE.geste) - 2, { interagir: true })
    expect(lui().chute?.etape).toBe('aTerre')
    jouer(4, { interagir: true })
    expect(lui().chute).toBeNull()
    expect(lui().vie).toBe(EQUIPE.releve)
  })

  it('perd celui que personne ne relève à temps, et finit quand plus personne n’est debout', async () => {
    await commencer(0)
    jouer(enPas(EQUIPE.secours) + 2)
    expect(lui().chute?.etape).toBe('mort')
    expect(partie.etat.finie).toBe(false)
    partie.etat.vie = 0
    jouer(1)
    expect(partie.etat.finie).toBe(true)
  })

  it('partage l’argent et les matériaux, pas les kits ni le ticket', async () => {
    await commencer()
    partie.etat.argent = 777
    partie.etat.poches.bois = 5
    partie.etat.kits = 3
    partie.etat.panier.ticket.push('kit')
    expect(lui().argent).toBe(777)
    expect(lui().poches.bois).toBe(5)
    expect(lui().kits).toBe(0)
    expect(lui().panier.ticket).toEqual([])
  })

  it('suit la place qu’un invité a calculée, sauf si la partie l’a mis ailleurs depuis, ou hors du décor', async () => {
    await commencer()
    const { joueur, remis } = lui()
    const place = { ...joueur, x: joueur.x + 0.1, remis }
    partie.avancer(faire(), undefined, [undefined, { commandes: faire(), place }])
    expect(lui().joueur.x).toBeCloseTo(place.x, 5)
    partie.avancer(faire(), undefined, [undefined, { commandes: faire(), place: { ...place, x: place.x + 0.1, remis: remis - 1 } }])
    expect(lui().joueur.x).toBeCloseTo(place.x, 2)
    partie.avancer(faire(), undefined, [undefined, { commandes: faire(), place: { ...place, x: 9999 } }])
    expect(lui().joueur.x).toBeCloseTo(place.x, 2)
  })

  it('garde ce que portait celui qui part, et le lui rend', async () => {
    await commencer()
    const equipement = { ...emporter(lui()), kits: 4 }
    partie.liberer()
    partie = await creerPartie({ ennemis: [] })
    partie.rejoindre('Lin', equipement)
    jouer(1)
    partie.presenter(1, false)
    jouer(5)
    expect(partie.etat.equipiers[1]!.present).toBe(false)
    partie.presenter(1, true)
    jouer(1)
    expect(lui().kits).toBe(4)
  })

  it('envoie moitié plus d’ennemis par joueur en plus, et un boss plus dur', async () => {
    await commencer()
    const { B } = DECORS.xiguan.difficultes
    const seul = composerVague(B, 3).ennemis
    const trois = composerVague(B, 3, 0, 3).ennemis
    expect(trois.length / seul.length).toBeCloseTo(2, 0)
    expect(trois[0]!.vie).toBe(seul[0]!.vie)
    const boss = B.vagues.findIndex((v) => v.boss) + 1
    const vie = (n: number) => composerVague(B, boss, 0, n).ennemis.find((e) => e.type === 'boss')!.vie
    expect(vie(2) / vie(1)).toBeCloseTo(1.5, 1)
  })
})

describe('ce que tout le monde reçoit, ou un seul', () => {
  /** Lin marche tant de pas devant l'hôte, qui le regarde. */
  const devant = (pas: number) => jouer(pas, {}, { avant: 1 })
  it('épargne celui qui est à terre', async () => {
    await commencer(0)
    devant(1)
    jouer(1, { tir: true })
    expect(lui().evenements.map((e) => e.type)).not.toContain('coup')
    expect(lui().chute?.etape).toBe('aTerre')
  })

  it('blesse un coéquipier d’un coup de mailloche', async () => {
    await commencer()
    devant(15)
    jouer(1, { frapper: true })
    expect(100 - lui().vie).toBeGreaterThan(0)
    expect(partie.etat.vie).toBe(100)
  })

  it('blesse d’une grenade tous ceux qui sont près, mais pas celui qui est à terre', async () => {
    for (const vie of [100, 0]) {
      await commencer(vie, { ennemis: [], decor: { ...STAND_DE_TIR, depart: { x: 9, z: -6 } } })
      partie.etat.reserveDeGrenades = 1
      // Elle roule jusqu'au mur, à quatre mètres d'eux.
      jouer(1, { lancer: true, tangage: -1.5 })
      for (let n = 0; n < 400 && !partie.etat.evenements.some((e) => e.type === 'explosion'); n++) jouer(1)
      expect(partie.etat.evenements.map((e) => e.type)).toContain('explosion')
      expect(partie.etat.vie).toBeLessThan(100)
      if (vie) expect(lui().vie).toBeLessThan(vie)
      else expect(lui().evenements).toContainEqual(expect.objectContaining({ type: 'explosion', degats: 0 }))
      if (vie) partie.liberer()
    }
  })

  it('ne laisse pas deux achats au même pas vider la bourse sous zéro', async () => {
    const { x, z, niveau } = POINTS_D_ACHAT.infirmerie
    partie = await creerPartie({ decor: ARENE, depart: { x: (x[0] + x[1]) / 2, z: (z[0] + z[1]) / 2, pieds: niveau }, ennemis: [] })
    partie.rejoindre('Lin')
    partie.etat.argent = 1e6
    partie.etat.vie = 50
    jouer(5)
    const liste = partie.etat.liste!
    const i = liste.articles.findIndex((a) => a.etat === 'disponible')
    expect(i).toBeGreaterThanOrEqual(0)
    partie.etat.argent = liste.articles[i]!.prix
    jouer(1)
    jouer(1, { acheter: i }, { acheter: i })
    expect(partie.etat.argent).toBe(0)
  })

  it('remet près d’un coéquipier celui qui revient', async () => {
    await commencer()
    partie.presenter(1, false)
    jouer(90, { avant: 1 })
    partie.presenter(1, true)
    jouer(1)
    expect(Math.hypot(lui().joueur.x - partie.etat.joueur.x, lui().joueur.z - partie.etat.joueur.z)).toBeLessThan(1.5)
  })

  it('laisse retomber un invité dont la place n’arrive plus', async () => {
    await commencer()
    const { joueur, remis } = lui()
    partie.avancer(faire(), undefined, [undefined, { commandes: faire(), place: { ...joueur, pieds: joueur.pieds + 0.5, auSol: false, remis } }])
    jouer(120)
    expect(lui().joueur.pieds - joueur.pieds).toBeLessThan(0.1)
  })

  it('au village, ramène sur les planches celui qui tombe dans l’eau, au sec', async () => {
    const { decor, difficultes } = DECORS.village
    await commencer(100, { decor, difficulte: difficultes.B, ennemis: [] })
    const eau = decor.lagune!.eau
    const bord = decor.lagune!.escales[0]!.route[0]!
    const { joueur, remis } = lui()
    partie.avancer(faire(), undefined, [undefined, { commandes: faire(), place: { ...joueur, x: bord[0], z: bord[1], pieds: eau - 0.6, auSol: false, remis } }])
    for (let n = 0; n < 1500 && !lui().chute; n++) jouer(1)
    expect(lui().chute?.etape).toBe('aTerre')
    jouer(30)
    expect(lui().lagune!.dansLEau).toBe(false)
    expect(lui().joueur.pieds).toBeGreaterThan(eau)
  })

  it('au village, à terre en l’air au-dessus de l’eau, il ne reste pas au fond', async () => {
    const { decor, difficultes } = DECORS.village
    const [x, z] = decor.lagune!.escales[0]!.route[0]!
    await commencer(0, { decor: { ...decor, depart: { ...decor.depart, x, z, pieds: 1.5 } }, difficulte: difficultes.B, ennemis: [] })
    expect(lui().chute?.etape).toBe('aTerre')
    expect(lui().joueur.pieds).toBeGreaterThan(0.5)
    jouer(90)
    expect(lui().chute?.etape).toBe('aTerre')
    expect(lui().joueur.pieds).toBeGreaterThan(decor.lagune!.eau)
  })

  it('la victoire venue, attend tout le monde à la sortie, mais pas plus longtemps que prévu', async () => {
    const { blindee } = DECORS.xiguan.decor
    for (const ensemble of [true, false]) {
      await commencer(100, { ennemis: [], sortie: true, decor: { ...STAND_DE_TIR, blindee: blindee! } })
      if (!ensemble) jouer(90, {}, { avant: 1 })
      Object.assign(partie.etat, { victoire: true, sortie: { x: [-2, 2], z: [-2, 2] } })
      jouer(2)
      expect(partie.etat.finie).toBe(ensemble)
      if (ensemble) partie.liberer()
    }
    jouer(enPas(EQUIPE.attente) - 10)
    expect(partie.etat.finie).toBe(false)
    jouer(10)
    expect(partie.etat.finie).toBe(true)
  })

  it('au temple, chacun prend sa hallebarde', async () => {
    const { decor, difficultes } = DECORS.temple
    const { x, z, pieds } = decor.sanctuaire!.hallebarde
    await commencer(100, { decor: { ...decor, depart: { ...decor.depart, x: x + 1, z, pieds } }, difficulte: difficultes.B, ennemis: [] })
    jouer(5)
    jouer(2, { interagir: true })
    expect(partie.etat.sanctuaire!.hallebarde).toBe(true)
    expect(lui().sanctuaire!.hallebarde).toBe(false)
    jouer(2, {}, { interagir: true })
    expect(lui().sanctuaire!.hallebarde).toBe(true)
  })

  it('au temple, une porte ne se barre pas sur un joueur à terre, et chacun compte pour les palanquins', async () => {
    const { decor, difficultes: { B } } = DECORS.temple
    const nom = decor.sanctuaire!.lignes[0]!.portes[0]!
    const { centre: [x, , z] } = decor.sanctuaire!.portes[nom]!
    for (const vie of [0, 100]) {
      partie = await creerPartie({ decor: { ...decor, depart: { ...decor.depart, x, z, pieds: decor.sanctuaire!.lignes[0]!.devant.y } }, graine: 7, difficulte: { ...B, vagues: [{ goules: 0, brutes: 0, cadence: 1, palanquins: 2 }], derniere: 9 } })
      partie.rejoindre('Lin', { ...emporter(partie.etat), vie })
      // L'hôte s'écarte de la porte ; Lin y reste, à terre ou relevé.
      jouer(90, { avant: 1 })
      for (let n = 0; n < 300 && !partie.etat.vague; n++) jouer(1, { ecourter: true })
      expect(partie.etat.vague).toBe(1)
      expect(partie.etat.restants).toBe(21)
      const porte = partie.etat.sanctuaire!.portes.find((p) => p.nom === nom)!
      expect(lui().chute?.etape).toBe(vie ? undefined : 'aTerre')
      expect(porte.etape).toBe('ouverte')
      if (!vie) {
        // Parti, il ne la tient plus ouverte.
        partie.presenter(1, false)
        jouer(5)
        expect(porte.etape).toBe('barree')
        partie.liberer()
      }
      else {
        jouer(120, {}, { avant: 1 })
        expect(porte.etape).toBe('barree')
      }
    }
  }, 30_000)

  it('au temple, ce que le village apporte au calme est pour chacun, sauf l’argent, versé une fois', async () => {
    const { decor, difficultes: { B } } = DECORS.temple
    const gagne = async (nombre: number) => {
      partie = await creerPartie({ decor, graine: 7, equipement: DE_QUOI_COMMENCER, difficulte: { ...B, vagues: [{ goules: 0, brutes: 0, cadence: 1 }], derniere: 9 } })
      const { portees, ...reste } = emporter(partie.etat)
      if (nombre > 1) partie.rejoindre('Lin', { ...reste, portees: portees.map((p) => ({ ...p, reserve: 0 })), vie: 10 })
      partie.etat.vie = 10
      const argent = partie.etat.argent
      for (let n = 0; n < 60 * 5 && !(partie.etat.vague === 1 && partie.etat.moment === 'intermede'); n++) jouer(1, { ecourter: true })
      expect(partie.etat.vague).toBe(1)
      expect(partie.etat.vie).toBeGreaterThan(50)
      return partie.etat.argent - argent
    }
    const seul = await gagne(1)
    partie.liberer()
    expect(await gagne(2)).toBe(seul)
    expect(lui().vie).toBeGreaterThan(50)
    expect(lui().arme.portees.some((p) => p.reserve > 0)).toBe(true)
  }, 30_000)
})

it('met celui qui arrive au sol, à côté d’un ami, même si l’ami saute', async () => {
  partie = await creerPartie({ ennemis: [] })
  const { x, z } = partie.etat.joueur
  jouer(120, { avant: 1 })
  jouer(12, { saut: true })
  const { joueur } = partie.etat
  expect(joueur.auSol).toBe(false)
  expect(Math.hypot(joueur.x - x, joueur.z - z)).toBeGreaterThan(3)
  partie.rejoindre('Lin')
  expect(Math.hypot(lui().joueur.x - joueur.x, lui().joueur.z - joueur.z)).toBeLessThan(1)
  expect(lui().joueur.pieds).toBeLessThan(0.1)
})

describe('les ennemis', () => {
  it('sont plus nombreux dans la partie même, et le dragon plus résistant', async () => {
    const { decor, difficultes: { B } } = DECORS.temple
    const vu = async (nombre: number) => {
      const assaut = { ...B, vagues: [{ goules: 8, brutes: 0, cadence: 0.1, dragon: true as const }], derniere: 1 }
      partie = await creerPartie({ decor, graine: 7, difficulte: assaut, equipement: DE_QUOI_COMMENCER })
      for (let i = 1; i < nombre; i++) partie.rejoindre(`J${i}`)
      jouer(31, { ecourter: true })
      let [goules, porteur] = [0, 0]
      for (let n = 0; n < 60 * 25; n++) {
        partie.etat.vie = 1e6
        jouer(1)
        goules = Math.max(goules, partie.etat.ennemis.filter((e) => e.type === 'goule').length)
        porteur ||= partie.etat.ennemis.find((e) => e.type === 'porteur')?.vie ?? 0
      }
      return { goules, porteur }
    }
    const seul = await vu(1)
    partie.liberer()
    const deux = await vu(2)
    expect(seul.goules).toBeGreaterThan(3)
    expect(deux.goules).toBeGreaterThan(seul.goules)
    expect(deux.porteur / seul.porteur).toBeCloseTo(1.5, 1)
  }, 60_000)

  it('ont un crabe plus résistant', async () => {
    const { decor, difficultes: { B } } = DECORS.village
    /** Ce qu'une balle retire à sa première ficelle, en part de sa vie. */
    const entame = async (nombre: number) => {
      partie = await creerPartie({ decor: { ...decor, depart: { x: 38.5, z: 88 } }, graine: 7, equipement: { ...DE_QUOI_COMMENCER, enMain: 0 }, difficulte: { ...B, vagues: [{ goules: 1, brutes: 0, cadence: 1, crabe: true }], derniere: 1, crabe: { ficelle: 1000, ventre: 1000 } } })
      for (let i = 1; i < nombre; i++) partie.rejoindre(`J${i}`)
      for (let n = 0; n < 60 * 90; n++) {
        const { etat: e } = partie
        const { joueur: j, arme } = e
        const c = e.lagune!.crabe
        e.vie = 1e6
        if (c && c.ficelles[0]! < 1) return 1 - c.ficelles[0]!
        const [x, y, z] = c ? duCrabe(c, CRABE.ficelles[0]!) : [0, 0, 0]
        const [dx, dy, dz] = [x - j.x, y - j.pieds - 1.6, z - j.z]
        jouer(1, { ecourter: true, ...(c?.etape === 'dehors' && { lacet: Math.atan2(-dx, -dz), tangage: Math.atan2(dy, Math.hypot(dx, dz)) - (arme.recul * Math.PI) / 180, viser: true, tir: n % 20 === 0 }) })
      }
      return NaN
    }
    const seul = await entame(1)
    partie.liberer()
    expect(seul / (await entame(2))).toBeCloseTo(1.5, 1)
  }, 60_000)

  it('poursuivent le joueur debout le plus proche, et se détournent de celui qui tombe', async () => {
    const { decor, difficultes } = DECORS.xiguan
    const { x, z } = decor.depart
    await commencer(15, { decor, difficulte: difficultes.B, ennemis: [{ type: 'goule', x: x + 3, z }] })
    // Le premier s'en va, Lin reste : c'est Lin qu'elle frappe.
    for (let n = 0; n < 900 && !lui().chute; n++) {
      if (n === 200) expect(partie.etat.ennemis[0]!.proie).toBe(1)
      jouer(1, { avant: 1, sprint: true })
    }
    expect(lui().chute?.etape).toBe('aTerre')
    jouer(2)
    expect(partie.etat.ennemis[0]!.proie).toBe(0)
  })

  it('ramènent au calme ceux qui étaient morts', async () => {
    const { decor, difficultes } = DECORS.xiguan
    await commencer(0, { decor, difficulte: difficultes.B, graine: 3 })
    jouer(40, { ecourter: true })
    expect(partie.etat.moment).toBe('vague')
    partie.etat.vie = 1e6
    jouer(enPas(EQUIPE.secours) + 2)
    expect(lui().chute?.etape).toBe('mort')
    for (let n = 0; n < 12000 && partie.etat.moment === 'vague'; n++) {
      partie.etat.vie = 1e6
      const cible = partie.etat.ennemis[0]
      const { x, z, pieds, yeux } = partie.etat.joueur
      const vers = cible && { lacet: Math.atan2(x - cible.x, z - cible.z), tangage: Math.atan2(cible.pieds + 1.2 - pieds - yeux, Math.hypot(x - cible.x, z - cible.z)) }
      for (const p of partie.etat.arme.portees) Object.assign(p, { balles: 7, reserve: 99 })
      jouer(1, { ...vers, tir: n % 12 === 0, frapper: n % 40 === 0 })
    }
    expect(partie.etat.moment).toBe('intermede')
    expect(lui().chute).toBeNull()
    expect(lui().vie).toBeGreaterThanOrEqual(EQUIPE.retour)
    expect(Math.hypot(lui().joueur.x - partie.etat.joueur.x, lui().joueur.z - partie.etat.joueur.z)).toBeLessThan(2)
  }, 60_000)
})
