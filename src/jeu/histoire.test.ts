import { expect, test } from 'vitest'
import histoire from '../../docs/HISTOIRE.md?raw'
import { COMMANDES_NEUTRES, creerPartie } from '../partie/partie.ts'
import { XIGUAN } from '../partie/xiguan.ts'
import { DUREES, LE_SONNEUR, OUVERTURE, PHRASE_SUR_LE_CABLE, REMARQUES, creerRemarques, departDe, descente, passer, suite } from './histoire.ts'

test('l’ouverture est mot pour mot celle de docs/HISTOIRE.md', () => {
  const page = histoire.replaceAll("'", '’')
  expect(page).toContain(OUVERTURE)
})

test('l’histoire ne donne ni date ni nom de lieu réel', () => {
  for (const texte of [OUVERTURE, LE_SONNEUR, ...REMARQUES.map((r) => r.texte)]) expect(texte).not.toMatch(/\d|Xiguan|Canton|Guangzhou|Shamian|Chine|japon/i)
})

test('la phrase ne se passe pas d’un clic de trop : il faut l’avoir eue sous les yeux', () => {
  const phrase = { etape: 'phrase', depuis: 0.4 } as const
  expect(passer(phrase)).toBe(phrase)
  expect(passer({ ...phrase, depuis: 2 })).toEqual({ etape: 'cable', depuis: 0 })
  expect(suite({ etape: 'cable', depuis: 9 })).toBeNull()
  // En cliquant sans arrêt, elle reste écrite trois secondes.
  const cable = { etape: 'cable', depuis: 1.4 } as const
  expect(passer(cable)).toBe(cable)
  expect(PHRASE_SUR_LE_CABLE).toBeGreaterThanOrEqual(1.5)
})

test('la première partie commence au bout du câble, une relance au pied de la grue', () => {
  expect(departDe({ etape: 'phrase', depuis: 0 }, XIGUAN)).toEqual(XIGUAN.tyrolienne!.arrivee)
  expect(departDe(null, XIGUAN)).toEqual(XIGUAN.depart)
})

test('pendant la glisse, la vue suit le câble : vers le mur, un peu vers le bas, balancée de part et d’autre', () => {
  const vues = Array.from({ length: 50 }, (_, i) => descente(XIGUAN.tyrolienne!, i / 10, XIGUAN.depart).vue)
  for (const v of vues) {
    expect(Math.cos(v.lacet)).toBeLessThan(-0.99) // plein sud, là où va le câble
    expect(v.tangage).toBeLessThan(0)
  }
  // Le regard pique avec le câble, puis se redresse avec sa courbe.
  expect(vues.at(-1)!.tangage - vues[0]!.tangage).toBeGreaterThan(0.05)
  expect(Math.max(...vues.map((v) => v.roulis))).toBeGreaterThan(0.05)
  expect(Math.min(...vues.map((v) => v.roulis))).toBeLessThan(-0.05)
})

test('la descente part au-dessus du canal, ne remonte jamais, s’arrête au mur et finit au point où la partie commence, tournée vers la grue', async () => {
  const cable = XIGUAN.tyrolienne!
  const a = (s: number) => descente(cable, s, XIGUAN.depart)
  expect(a(0).z).toBeLessThan(-30)
  const partie = await creerPartie({ decor: XIGUAN, depart: cable.arrivee })
  const { x, z, pieds } = partie.etat.joueur
  expect(a(DUREES.cable).x).toBeCloseTo(x)
  expect(a(DUREES.cable).z).toBeCloseTo(z)
  expect(a(DUREES.cable).pieds).toBeCloseTo(pieds)
  for (let pas = 0; pas < 30; pas++) partie.avancer(COMMANDES_NEUTRES)
  expect(Math.hypot(partie.etat.joueur.x - x, partie.etat.joueur.z - z)).toBeLessThan(0.05)
  expect(partie.etat.compteurs.mursTraverses).toBe(0)
  partie.liberer()
  const fin = a(DUREES.cable).vue
  // Le mât de la grue, en (63 ; 4,4), est à moins de 20 degrés du regard.
  const [versX, versZ] = [63 - x, 4.4 - z]
  expect((-Math.sin(fin.lacet) * versX - Math.cos(fin.lacet) * versZ) / Math.hypot(versX, versZ)).toBeGreaterThan(Math.cos(Math.PI / 9))
  for (let s = 0.1; s <= DUREES.cable; s += 0.1) {
    expect(a(s).pieds).toBeLessThanOrEqual(a(s - 0.1).pieds + 1e-9)
    // Jamais dans le mur, et jamais plus d'un sixième de tour d'une image à l'autre.
    expect(a(s).z).toBeLessThan(18.4)
    expect(Math.hypot(a(s).x - a(s - 0.1).x, a(s).z - a(s - 0.1).z)).toBeLessThan(2.2)
  }
})

test('la phrase du sonneur est là dès le premier pas et reste, seule, jusqu’au premier coup de gong ; ensuite elle ne revient plus', async () => {
  const partie = await creerPartie({ decor: XIGUAN, depart: XIGUAN.tyrolienne!.arrivee })
  const remarques = creerRemarques(XIGUAN)
  const jouer = (secondes: number, etat = {}) => {
    const vues = new Set<string>()
    for (let pas = 0; pas < secondes * 60; pas++) {
      partie.avancer(COMMANDES_NEUTRES)
      vues.add(remarques.avancer({ ...partie.etat, ...etat }))
    }
    return [...vues]
  }
  expect(jouer(60)).toEqual([LE_SONNEUR])
  // Pendant la vague, rien sur la grue ; au calme d'après, elle a sa remarque.
  expect(jouer(10, { vague: 1, moment: 'vague' })).toEqual([''])
  expect(creerRemarques(XIGUAN).avancer({ ...partie.etat, vague: 1, joueur: { ...partie.etat.joueur, x: 56, z: 84 } })).not.toBe(REMARQUES[0]!.texte) // sur la place, loin d'elle
  expect(jouer(5, { vague: 1 })).toEqual([REMARQUES[0]!.texte])
  // « Rejouer » : il sait où est le gong.
  expect(remarques.avancer({ ...partie.etat, pas: 1, vague: 0 })).not.toBe(LE_SONNEUR)
  // Un décor sans gong n'y envoie personne.
  expect(creerRemarques({ ...XIGUAN, gong: undefined }).avancer(partie.etat)).not.toBe(LE_SONNEUR)
  partie.liberer()
})

test('la partie gagnée, plus aucune remarque ne commence', async () => {
  const partie = await creerPartie({ decor: XIGUAN })
  for (let pas = 0; pas < 600; pas++) partie.avancer(COMMANDES_NEUTRES)
  const apres = { ...partie.etat, vague: 1 }
  expect(creerRemarques(XIGUAN).avancer(apres)).toBe(REMARQUES[0]!.texte)
  expect(creerRemarques(XIGUAN).avancer({ ...apres, victoire: true })).toBe('')
  partie.liberer()
})

test('au calme, la grue puis le panier sont dits, une seule fois par visite', async () => {
  const remarques = creerRemarques(XIGUAN)
  const jouer = async (secondes: number) => {
    const partie = await creerPartie({ decor: XIGUAN })
    const vues: string[] = []
    for (let pas = 0; pas < secondes * 60; pas++) {
      partie.avancer(COMMANDES_NEUTRES)
      const texte = remarques.avancer({ ...partie.etat, vague: 1 })
      if (texte && vues.at(-1) !== texte) vues.push(texte)
    }
    partie.liberer()
    return vues
  }
  expect(await jouer(30)).toEqual([REMARQUES[0]!.texte, REMARQUES[1]!.texte])
  expect(await jouer(30)).toEqual([])
})
