// La partie à plusieurs (#124), sans réseau : chacun sa place, à terre, relevé, de retour au calme, la bourse, le feu ami, le nombre d'ennemis.
import { afterEach, describe, expect, it } from 'vitest'
import { EQUIPE } from './equipe.ts'
import { DECORS } from './decors.ts'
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

describe('les ennemis', () => {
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
