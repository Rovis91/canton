// Ce que la page d'écoute mesure à la place des oreilles que l'agent n'a pas (spec #41, critères 1 à 3) : les situations calculées
// hors temps réel par le vrai moteur, puis lues en chiffres. Les fonctions de lecture sont pures et testées sous Node.
import { NATURES, nomEcho, type Endroit, type Nature, type TypeEcho } from './acoustique.ts'
import type { Choix, Famille, NomSon } from './banque.ts'
import { creerMoteur, type Lecture, type Moteur } from './moteur.ts'
import { GROUPES } from './zones.ts'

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

/** Énergie totale, en décibels. */
export const energie = (signal: Float32Array) => db(signal.reduce((s, v) => s + v * v, 0))

/** Secondes entre 5 et 95 % de l'énergie du signal : la durée du souffle d'un tir. */
export function souffle(signal: Float32Array, frequence: number): number {
  const total = signal.reduce((s, v) => s + v * v, 0)
  let somme = 0
  let debut = 0
  for (let i = 0; i < signal.length; i++) {
    const avant = somme
    somme += signal[i]! ** 2
    if (avant < 0.05 * total && somme >= 0.05 * total) debut = i
    if (somme >= 0.95 * total) return (i - debut) / frequence
  }
  return 0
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
const OREILLES = { x: 0, y: 1.6, z: 0, lacet: 0 }
/** Chaque type d'écho de la carte, et la petite pièce, qu'aucune zone n'a encore. */
const types = () => new Map<string, TypeEcho>([{ taille: 'petite pièce', matiere: 'dur' } as const, ...GROUPES].map(({ taille, matiere }) => [nomEcho({ taille, matiere }), { taille, matiere }]))

/** Un bruit de chaque famille. */
const TEMOINS: Record<Famille, NomSon> = { tir: 'tir-pistolet', choc: 'barricade-coup', pas: 'pas-pierre', voix: 'goule-repos' }

export interface Mesures {
  /** Critère 1 : dans chaque lieu, le temps que met l'écho d'un claquement à s'éteindre (s) ; et pour un vrai bruit de chaque famille, de combien de décibels son écho entier reste sous lui, et ce qu'il en reste après 0,2 s. */
  echos: { lieu: string; traine: number; sous: Record<Famille, number>; tard: Record<Famille, number> }[]
  /** Ticket #53 : ce qui sépare les armes. Volume (dB), durée du souffle (s), part de l'énergie sous 150 Hz. */
  armes: { nom: NomSon; volume: number; souffle: number; graves: number }[]
  /** Critère 2 : ce que le mur enlève au tir, en décibels, en tout et au-dessus de 2 000 Hz. */
  mur: { tout: number; aigus: number }
  /** Critère 3 : de combien de décibels la goule dépasse le fond, au-dessus de 200 Hz. */
  goule: { nature: Nature; attaque: number; repos: number }[]
  /** Critère 3 : secondes avant que le bruit d'attaque arrive à 6 dB de son plus fort. */
  montee: number
}

export async function mesurer(tampons: Map<string, AudioBuffer>, frequence: number, choix: Partial<Choix>, echo = 1): Promise<Mesures> {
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

  const echos = await Promise.all(
    [...types()].map(async ([lieu, echoDuLieu]) => {
      const ici: Endroit = { ...endroit('rue'), echo: echoDuLieu }
      const mesures = await Promise.all(
        Object.entries(TEMOINS).map(async ([famille, nom]) => {
          // Le même rendu avec et sans écho : la différence est l'écho seul.
          const [avec, sec] = await Promise.all([echo, 0].map((dose) => rendu(5, ici, bruit(nom), tampons, dose)))
          const seul = avec!.map((v, i) => v - sec![i]!)
          return [famille, energie(sec!) - energie(seul), energie(sec!) - energie(seul.slice(Math.round(0.25 * frequence)))] as const
        }),
      )
      const table = (rang: 1 | 2) => Object.fromEntries(mesures.map((m) => [m[0], m[rang]])) as Record<Famille, number>
      // Grossi dix fois : à sa vraie force, l'écho passe vite sous les 40 dB.
      return { lieu, sous: table(1), tard: table(2), traine: traine(await rendu(3, ici, bruit('tir-pistolet'), clics, 10), frequence) }
    }),
  )
  const armes = await Promise.all(
    (['tir-pistolet', 'tir-assaut', 'tir-chasse'] as const).map(async (nom) => {
      const sec = await rendu(3, endroit('rue'), bruit(nom), tampons, 0)
      return { nom, volume: niveau(sec, frequence, 0.4), souffle: souffle(sec, frequence), graves: 1 - 10 ** ((energie(aigus(sec, frequence, 150)) - energie(sec)) / 10) }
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
  return { montee, echos, armes, mur: { tout: perdu((s) => s), aigus: perdu((s) => aigus(s, frequence, 2000)) }, goule }
}

const virgule = (n: number, chiffres = 1) => n.toFixed(chiffres).replace('.', ',')

/** Les mesures en français, chacune avec ce que la spec demande. */
export function texteMesures({ echos, armes, mur, goule, montee }: Mesures): string {
  return [
    'De combien l’écho reste sous le vrai bruit, en tout puis après 0,2 s ; et le temps qu’il met à s’éteindre (perdre 40 dB) :',
    ...echos.map((e) => `  ${e.lieu} : ${(['tir', 'choc', 'pas', 'voix'] as const).map((f) => `${f} ${virgule(e.sous[f])} puis ${virgule(e.tard[f])} dB`).join(', ')} ; ${virgule(e.traine, 2)} s`),
    'Les tirs (demandé : le fusil de chasse 3 dB plus fort que le pistolet, trois fois plus long, trois fois plus de graves) :',
    ...armes.map((a) => `  ${a.nom} : ${virgule(a.volume)} dB, souffle de ${Math.round(a.souffle * 1000)} ms, ${Math.round(a.graves * 100)} % de l’énergie sous 150 Hz`),
    `Derrière un mur, le tir perd ${virgule(mur.tout)} dB en tout (demandé : 6) et ${virgule(mur.aigus)} dB d’aigus (demandé : 20).`,
    'La goule au-dessus du fond du monde (demandé : 10 dB quand elle va frapper, 3 dB au repos) :',
    ...goule.map((g) => `  ${g.nature} : ${virgule(g.attaque)} dB quand elle va frapper, ${virgule(g.repos)} dB au repos`),
    `Le bruit d’attaque est fort au bout de ${virgule(montee, 2)} s (demandé : 0,4 au plus).`,
  ].join('\n')
}
