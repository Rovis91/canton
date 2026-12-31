// Ce qui ferme les zones du quartier (#113), dans ses trois états, close, fendue, tombée, et les passages que le joueur refait. Un modèle est un morceau
// d'ouverture (objets_zones.py) : on en met assez côte à côte pour la remplir. Sa face +z est du côté qui s'ouvre le premier : c'est là qu'elle tombe.
import * as THREE from 'three'
import type { Decor, SorteDeFermeture } from '../partie/decor.ts'
import { COUPS, FRAPPES, zoneEn } from '../partie/ouvertures.ts'
import type { Etat } from '../partie/partie.ts'

/** Celles qui basculent d'un bloc ; les autres s'écroulent sur place. */
const BASCULE = new Set<SorteDeFermeture>(['porte', 'bambous'])
const CHUTE = 1.1 // secondes
const SUITE = ['close', 'fendue', 'tombee'] as const
const RANG = { close: 0, fendue: 1, ouverte: 2 }

/** Une affiche par porte, dans l'ordre du plan ; zones.quartier.test.ts compte qu'il y en a assez. */
export const AFFICHES = ['quai', 'poisson', 'sentinelle', 'gardien', 'carpe', 'opera', 'coq', 'the', 'film', 'savon', 'eau', 'veilleur', 'baume', 'abri', 'petards', 'vapeur']
/** Où elles se collent, dans le repère du modèle : [x, y, z, au dos] ; une sur deux est dans la brèche. */
export const COLLAGE: Partial<Record<SorteDeFermeture, [number, number, number, boolean][]>> = {
  porte: [[0.98, 1.3, 0.03, false], [-0.3, 1.32, 0.03, false], [0.98, 1.3, -0.07, true], [-0.3, 1.32, -0.07, true]],
  briques: [[-2.25, 1.5, 0.215, false], [0, 1.55, 0.215, false], [2.25, 1.45, 0.215, false]],
}

export function creerFermetures(decor: Pick<Decor, 'fermetures' | 'passages' | 'zones' | 'endroits'>, exemplaire: (nom: string, habit?: THREE.Material) => THREE.Mesh, fantome: THREE.Material, volumeDe: (nom: string) => { taille: readonly [number, number, number] }, racine: THREE.Object3D) {
  const fermetures = Object.entries(decor.fermetures ?? {}).map(([nom, { sorte, volume: { centre: [x, y, z], taille }, entre, mode, cle = entre[1] }]) => {
    const enX = taille[0] >= taille[2]
    const [large, haut] = volumeDe(`${sorte}-close`).taille
    const long = enX ? taille[0] : taille[2]
    const n = Math.max(1, Math.round(long / large))
    const pieds = y - taille[1] / 2
    // Le dedans d'une fermeture, sa barre et ses sacs, est du côté d'où elle s'ouvre.
    const la = (sens: number) => zoneEn(decor, { x: x + (enX ? 0 : 1.5 * sens), z: z + (enX ? 1.5 * sens : 0), pieds: pieds + 0.05 })
    const envers = la(1) === cle || la(-1) === entre.find((zone) => zone !== cle)
    const morceaux = Array.from({ length: n }, (_, i) => {
      const groupe = new THREE.Group()
      const le = (i + 0.5) * (long / n) - long / 2
      groupe.position.set(x + (enX ? le : 0), pieds, z + (enX ? 0 : le))
      const dos = sorte === 'rue' && i % 2 === 1
      groupe.rotation.y = (enX ? 0 : Math.PI / 2) + (envers !== dos ? Math.PI : 0)
      // Un sur deux est retourné, ou montre son envers, et sa hauteur change là où rien ne la borne : le même morceau ne se reconnaît pas à côté de lui-même.
      const libre = sorte === 'rue' ? 1 + 0.09 * Math.sin(i * 2.7 + x) : 1
      groupe.scale.set(((i % 2 && !dos ? -1 : 1) * long) / n / large, (taille[1] / haut) * libre, 1)
      const etats = SUITE.map((etat) => new THREE.Group().add(exemplaire(sorte === 'porte' && mode === 'barree' && etat === 'close' ? 'porte-barree' : `${sorte}-${etat}`))) // sa barre, orange, dit qu'on l'ôte
      groupe.add(...etats)
      racine.add(groupe)
      return etats
    })
    return { nom, sorte, mode, bascule: BASCULE.has(sorte), morceaux, montre: -1, chute: 1, coups: Infinity, recus: 0, forcee: false }
  })
  const passages = Object.entries(decor.passages ?? {}).map(([nom, { volume: { centre: [x, y, z], taille } }]) => {
    const enX = taille[0] > taille[2]
    const [large, epais, pas] = volumeDe('travee').taille
    const [long, travers] = enX ? [taille[0], taille[2]] : [taille[2], taille[0]]
    const n = Math.round(long / pas)
    const travees = Array.from({ length: n }, (_, i) => {
      // La vraie, et ce qu'elle deviendrait, en blanc transparent comme une pièce qu'on va poser.
      const travee = new THREE.Group().add(exemplaire('travee'), exemplaire('travee', fantome))
      const le = (i + 0.5) * (long / n) - long / 2
      travee.position.set(x + (enX ? le : 0), y + taille[1] / 2, z + (enX ? 0 : le))
      travee.rotation.y = (enX ? Math.PI / 2 : 0) + Math.PI * (i % 2)
      travee.scale.set(travers / large, taille[1] / epais, long / n / pas)
      racine.add(travee)
      return travee
    })
    return { nom, travees }
  })
  return {
    /** À chaque porte son affiche, la même en rang : on la reconnaît de loin, et aucune autre ne la porte. Elle tombe avec la porte. */
    coller(feuille: (nom: string) => THREE.Mesh, metres: (nom: string) => THREE.Vector3) {
      for (const [rang, { sorte, mode, morceaux }] of fermetures.filter((f) => f.sorte in COLLAGE).entries()) {
        const nom = `affiche-${AFFICHES[rang]}`
        for (const [i, etats] of morceaux.entries())
          for (const [k, [x, y, z, dos]] of COLLAGE[sorte]!.entries()) {
            if (dos && mode !== 'barree') continue // le dos d'une percée ne se voit pas : elle tombe avant qu'on y entre
            // Fendue, il n'en reste que ce qui tenait hors de la brèche.
            for (const etat of k % 2 ? [0] : [0, 1]) {
              const f = feuille(nom)
              f.position.set(x, y, z)
              f.rotation.set(0, dos ? Math.PI : 0, 0.05 * Math.sin(rang * 2.1 + i * 1.7 + k * 2.9))
              // Un morceau retourné ne doit pas retourner l'écriture.
              f.scale.copy(metres(nom)).multiply(new THREE.Vector3(Math.sign(etats[0]!.parent!.scale.x), 1, 1))
              etats[etat]!.add(f)
            }
          }
      }
    },
    /** On frappe à celles-ci : elles sautent à chaque coup. */
    frapper(noms: readonly string[]) {
      for (const f of fermetures) if (noms.includes(f.nom)) f.coups = 0
    },
    /** L'état d'avant s'oublie : la prochaine image pose tout à sa place, sans chute. */
    remettre() {
      for (const f of fermetures) [f.montre, f.coups, f.recus] = [-1, Infinity, 0]
    },
    /** Rend vrai si l'une s'est ouverte, fendue ou refermée : l'ombre au soleil est à refaire. `briser` : ce qui en jette les pièces ; sans lui, elle bascule ou s'écrase d'un bloc. */
    image({ fermetures: lues, passages: refaits }: Pick<Etat['ouvertures'], 'fermetures' | 'passages'>, passageVu: string | null, dt: number, temps: number, briser?: (objet: THREE.Object3D) => void): boolean {
      let change = false
      for (const f of fermetures) {
        const lue = lues.find((l) => l.nom === f.nom)
        const rang = RANG[lue?.etat ?? 'close']
        if (rang !== f.montre) {
          const tombe = rang === 2 && f.montre >= 0
          if (tombe && briser) for (const etats of f.morceaux) briser(etats[1]!)
          f.chute = tombe && (!briser || f.bascule) ? 0 : 1 // le panneau d'une porte tombe d'un bloc au milieu de ses éclats
          f.montre = rang
          f.coups = Infinity
          if (rang < 2) f.recus = 0
          change = true
        } else if (f.chute === 1 && f.coups === Infinity && !lue?.force && !f.forcee) continue
        f.forcee = !!lue?.force // lâchée, une image de plus la remet d'aplomb
        f.chute = Math.min(1, f.chute + dt / CHUTE)
        f.coups += dt
        if (f.coups > COUPS + 1) f.coups = Infinity
        // Chaque coup la fait pencher un peu plus vers le joueur : on la voit céder avant qu'elle tombe.
        const portes = FRAPPES.filter((t) => f.coups >= t && f.coups - dt < t).length
        if (rang < 2) f.recus = Math.min(10, f.recus + portes)
        const depuis = Math.min(...FRAPPES.map((t) => (f.coups >= t ? f.coups - t : Infinity)))
        const secousse = lue?.force ? 0.015 * Math.sin(temps * 40) : depuis < 0.3 ? 0.07 * (1 - depuis / 0.3) * Math.cos(depuis * 60) : 0
        const tombe = rang === 2 && f.chute < 1
        for (const etats of f.morceaux) for (const [k, m] of etats.entries()) {
          const quitte = tombe && k === 1
          m.visible = k === rang ? !(tombe && f.bascule) : quitte
          m.position.z = quitte ? 0 : secousse
          const penche = f.bascule ? 0.012 * f.recus : 0
          m.rotation.x = quitte && f.bascule ? penche + (Math.PI / 2 - penche) * f.chute ** 2 : k === rang && rang === 1 ? penche : 0
          // Sans pièces à jeter, ce qui s'écroule s'écrase sur lui-même, dans la poussière.
          m.userData.hauteur ??= m.scale.y
          m.scale.y = (m.userData.hauteur as number) * (quitte && !f.bascule ? 1 - 0.95 * f.chute ** 2 : 1)
        }
      }
      for (const { nom, travees } of passages) {
        const lu = refaits.find((p) => p.nom === nom)
        // Elle avance planche après planche, du temps qu'il cloue.
        for (const [i, travee] of travees.entries()) {
          const vraie = !!lu && (lu.fait || lu.force * travees.length > i + 0.5)
          ;[travee.children[0]!.visible, travee.children[1]!.visible] = [vraie, !vraie && passageVu === nom]
        }
      }
      return change
    },
    /** Celles qui sont debout, pour l'ombre au soleil. */
    debout: () => fermetures.flatMap((f) => (f.montre < 2 ? f.morceaux.map((etats) => etats[Math.max(0, f.montre)]!) : [])),
  }
}
