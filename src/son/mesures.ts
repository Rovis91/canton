// Ce que la page d'écoute mesure à la place des oreilles que l'agent n'a pas (spec #41, critères 1 à 3) : les situations calculées
// hors temps réel par le vrai moteur, puis lues en chiffres. Les fonctions de lecture sont pures et testées sous Node.
import { ACOUSTIQUES, ECHO, NATURES, type Endroit, type Nature } from './acoustique.ts'
import type { Choix, NomSon } from './banque.ts'
import { creerMoteur, type Lecture, type Moteur } from './moteur.ts'

const db = (energie: number) => 10 * Math.log10(energie + 1e-12)

/** Énergie moyenne par tranche de `pas` secondes. */
export function tranches(signal: Float32Array, frequence: number, pas = 0.02): number[] {
  const n = Math.round(pas * frequence)
  return Array.from({ length: Math.floor(signal.length / n) }, (_, i) => {
    let somme = 0
    for (let k = i * n; k < (i + 1) * n; k++) somme += signal[k]! ** 2
    return somme / n
  })
}

/** Secondes entre le plus fort du signal et le dernier moment où il dépasse encore ce plus fort moins `perte` décibels. */
export function traine(signal: Float32Array, frequence: number, perte = 40): number {
  const energie = tranches(signal, frequence)
  const fort = energie.indexOf(Math.max(...energie))
  const seuil = energie[fort]! / 10 ** (perte / 10)
  return (energie.findLastIndex((e) => e > seuil) - fort) * 0.02
}

/** Le niveau, en décibels, des `fenetre` secondes les plus fortes ; sans fenêtre, du signal entier. */
export function niveau(signal: Float32Array, frequence: number, fenetre?: number): number {
  const energie = tranches(signal, frequence)
  const n = fenetre ? Math.min(energie.length, Math.round(fenetre / 0.02)) : energie.length
  let fort = 0
  for (let i = 0; i + n <= energie.length; i++) fort = Math.max(fort, energie.slice(i, i + n).reduce((s, e) => s + e, 0) / n)
  return db(fort)
}

/** Ne garde que ce qui est au-dessus de `coupure` hertz : passe-haut du quatrième ordre (deux fois celui du « Audio EQ Cookbook »). */
export function aigus(signal: Float32Array, frequence: number, coupure: number): Float32Array {
  const w = (2 * Math.PI * coupure) / frequence
  const [cos, alpha] = [Math.cos(w), Math.sin(w) / Math.SQRT2]
  const a0 = 1 + alpha
  const [b0, b1, a1, a2] = [(1 + cos) / 2 / a0, -(1 + cos) / a0, (-2 * cos) / a0, (1 - alpha) / a0]
  const filtrer = (entree: Float32Array) => {
    const sortie = new Float32Array(entree.length)
    let [x1, x2, y1, y2] = [0, 0, 0, 0]
    for (let i = 0; i < entree.length; i++) {
      const x = entree[i]!
      const y = b0 * x + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2
      ;[x2, x1, y2, y1] = [x1, x, y1, y]
      sortie[i] = y
    }
    return sortie
  }
  return filtrer(filtrer(signal))
}

/** De combien de décibels un retour net dépasse, `retard` secondes après l'attaque, ce qui le précède juste. */
export function retourNet(signal: Float32Array, frequence: number, retard: number): number {
  const attaque = signal.findIndex((v) => Math.abs(v) > 0.05)
  const energie = (de: number, a: number) => niveau(signal.slice(attaque + Math.round(de * frequence), attaque + Math.round(a * frequence)), frequence)
  return energie(retard - 0.005, retard + 0.035) - energie(retard - 0.05, retard - 0.01)
}

/** De combien de décibels tout ce qui suit le claquement (ses 5 premières millisecondes) est moins fort que lui. */
export function sousLeDirect(signal: Float32Array, frequence: number): number {
  const fin = signal.findIndex((v) => Math.abs(v) > 0.05) + Math.round(0.005 * frequence)
  const energie = (morceau: Float32Array) => db(morceau.reduce((s, v) => s + v * v, 0))
  return energie(signal.slice(0, fin)) - energie(signal.slice(fin))
}

/** Une suite de hasards toujours la même : deux mesures de suite rendent les mêmes chiffres. */
const graine = () => {
  let n = 7
  return () => (n = (n * 16807) % 2147483647) / 2147483647
}

/** Joue `monter` hors temps réel et rend le son des deux oreilles, mêlé. */
async function rendre(tampons: Map<string, AudioBuffer>, frequence: number, duree: number, choix: Partial<Choix>, echo: number, monter: (moteur: Moteur) => void) {
  const contexte = new OfflineAudioContext(2, Math.ceil(duree * frequence), frequence)
  const moteur = creerMoteur(contexte, { tampons, hasard: graine() })
  moteur.choisir(choix)
  moteur.doserEcho(echo)
  monter(moteur)
  // Laisse à la réverbération le temps de se mettre en place : les bruits partent à 1 s.
  const rendu = await contexte.startRendering()
  const [gauche, droite] = [rendu.getChannelData(0), rendu.getChannelData(1)]
  return gauche.map((v, i) => (v + droite[i]!) / 2).slice(Math.round(0.95 * frequence))
}

const LIEU = 'marché et mezzanine'
const endroit = (nature: Nature): Endroit => ({ lieu: LIEU, nature })
const PETITE: Endroit = { lieu: LIEU, nature: 'couvert', acoustique: 'petite pièce' }
const OREILLES = { x: 0, y: 1.6, z: 0, lacet: 0 }
export const LIEUX_MESURES: [string, Endroit][] = [
  ['petite pièce', PETITE],
  ['cour', endroit('ciel ouvert')],
  ['rue', endroit('rue')],
  ['grand volume', endroit('couvert')],
]

export interface Mesures {
  /** Critère 1 : ce que chaque lieu fait d'un claquement joué comme un tir : sa traîne (s) et son retour de façade (dB), écho à la force d'origine ; puis de combien de décibels l'écho entier, à la force réglée, reste sous le claquement. */
  tir: { lieu: string; traine: number; facade: number; sous: number }[]
  /** Critère 2 : ce que le mur enlève au tir, en décibels, en tout et au-dessus de 2 000 Hz. */
  mur: { tout: number; aigus: number }
  /** Critère 3 : de combien de décibels la goule dépasse le fond, au-dessus de 200 Hz. */
  goule: { nature: Nature; attaque: number; repos: number }[]
  /** Critère 3 : secondes avant que le bruit d'attaque arrive à 6 dB de son plus fort. */
  montee: number
}

export async function mesurer(tampons: Map<string, AudioBuffer>, frequence: number, choix: Partial<Choix>, echo = ECHO): Promise<Mesures> {
  const rendu = (duree: number, ici: Endroit, monter: (moteur: Moteur) => void, sons = tampons, dose = echo) =>
    rendre(sons, frequence, duree, choix, dose, (moteur) => {
      moteur.ecouter(OREILLES, ici)
      monter(moteur)
    })
  const bruit = (nom: NomSon, lecture: Lecture = {}) => (moteur: Moteur) => void moteur.jouer(nom, { ...lecture, dans: 1 })

  // Un claquement d'un seul échantillon à la place du tir : tout ce qui suit vient du lieu, rien de l'enregistrement choisi.
  const clic = new AudioBuffer({ length: 1, sampleRate: frequence })
  clic.getChannelData(0)[0] = 1
  const clics = new Map([...tampons.keys()].map((adresse) => [adresse, clic]))

  const tir = await Promise.all(
    LIEUX_MESURES.map(async ([lieu, ici]) => {
      const [signal, regle] = await Promise.all([1, echo].map((dose) => rendu(5, ici, bruit('tir-pistolet'), clics, dose)))
      return { lieu, sous: sousLeDirect(regle!, frequence), traine: traine(signal!, frequence), facade: retourNet(signal!, frequence, ACOUSTIQUES.rue.facade!.retard) }
    }),
  )

  const position = { x: 0, y: 1.6, z: -12 }
  const [ouvert, ferme] = await Promise.all([endroit('rue'), endroit('couvert')].map((source) => rendu(4, endroit('rue'), bruit('tir-pistolet', { position, endroit: source }))))
  const perdu = (lire: (signal: Float32Array) => Float32Array) => niveau(lire(ouvert!), frequence) - niveau(lire(ferme!), frequence)

  const fort = (signal: Float32Array, fenetre?: number) => niveau(aigus(signal, frequence, 200), frequence, fenetre)
  const fond = (moteur: Moteur) => {
    moteur.fond(true)
    moteur.jouer('fond-eau', { position: { x: -8, y: 0, z: 0 }, endroit: endroit('rue'), boucle: true })
  }
  const goule = await Promise.all(
    (Object.keys(NATURES) as Nature[]).map(async (nature) => {
      const ici = endroit(nature)
      const autre = endroit(nature === 'couvert' ? 'rue' : 'couvert')
      // Le vent met une seconde à s'installer : on mesure le fond après.
      const [monde, attaque, repos] = await Promise.all([
        rendu(9, ici, fond),
        rendu(4, ici, bruit('goule-attaque', { position: { x: 3, y: 1.6, z: 0 }, endroit: autre })),
        rendu(6, ici, bruit('goule-repos', { position: { x: 6, y: 1.6, z: 0 } })),
      ])
      const seuil = fort(monde.slice(frequence))
      return { nature, attaque: fort(attaque, 0.4) - seuil, repos: fort(repos, 0.4) - seuil }
    }),
  )
  const cri = tranches(await rendu(4, endroit('rue'), bruit('goule-attaque')), frequence)
  // Le bruit part 50 ms après le début du rendu.
  const montee = cri.findIndex((e) => e > Math.max(...cri) / 4) * 0.02 - 0.05
  return { montee, tir, mur: { tout: perdu((s) => s), aigus: perdu((s) => aigus(s, frequence, 2000)) }, goule }
}

const virgule = (n: number, chiffres = 1) => n.toFixed(chiffres).replace('.', ',')

/** Les mesures en français, chacune avec ce que la spec demande. */
export function texteMesures({ tir, mur, goule, montee }: Mesures): string {
  return [
    'Un même claquement : force de l’écho, puis, écho à sa force d’origine, temps pour s’éteindre (perdre 40 dB) :',
    ...tir.map((t) => `  ${t.lieu} : écho ${virgule(t.sous)} dB sous le coup ; ${virgule(t.traine, 2)} s ; retour de façade ${t.facade > 0 ? '+' : ''}${virgule(t.facade)} dB`),
    `Derrière un mur, le tir perd ${virgule(mur.tout)} dB en tout (demandé : 6) et ${virgule(mur.aigus)} dB d’aigus (demandé : 20).`,
    'La goule au-dessus du fond du monde (demandé : 10 dB quand elle va frapper, 3 dB au repos) :',
    ...goule.map((g) => `  ${g.nature} : ${virgule(g.attaque)} dB quand elle va frapper, ${virgule(g.repos)} dB au repos`),
    `Le bruit d’attaque est fort au bout de ${virgule(montee, 2)} s (demandé : 0,4 au plus).`,
  ].join('\n')
}
