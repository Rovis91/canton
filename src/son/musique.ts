// La musique de l'accueil : une composition du projet, calculée ici, sans aucun fichier. Une cithare pincée sur cinq notes (ré, fa, sol, la, do), une basse tenue, un tambour
// lointain et un gong. Elle boucle sans couture : ce qui résonne encore à la fin s'ajoute au début.
import type { Ecran } from '../interface/interface.ts'

/** Secondes par temps, temps dans la boucle. */
const [TEMPS, BOUCLE] = [0.92, 64]
type Note = [temps: number, note: number, force: number]
const CITHARE: Note[] = [
  [0, 62, 1], [2, 69, 0.8], [3, 67, 0.6], [4, 65, 0.8], [6, 62, 0.6], [8, 60, 0.7], [9, 62, 0.6], [10, 65, 0.7], [11, 67, 0.7], [12, 69, 1],
  [16, 72, 0.9], [17, 69, 0.6], [18, 67, 0.7], [19, 65, 0.5], [20, 67, 0.8], [22, 69, 0.7], [24, 74, 1], [25, 72, 0.7], [26, 69, 0.7], [27, 67, 0.6], [28, 65, 0.7], [29, 62, 0.6], [30, 60, 0.6], [31, 62, 0.8],
  [34, 74, 0.7], [34.5, 77, 0.8], [36, 74, 0.7], [37, 72, 0.6], [38, 69, 0.8], [41, 67, 0.6], [41.5, 69, 0.6], [42, 72, 0.8], [44, 69, 0.7], [45, 65, 0.6], [46, 67, 0.8],
  [49, 65, 0.6], [50, 62, 0.8], [52, 57, 0.8], [53.5, 60, 0.6], [54, 62, 0.8], [57, 57, 0.6], [58, 55, 0.6], [60, 50, 0.9],
  // Les glissés : la main court sur les cordes.
  ...[14, 32.4, 47].flatMap((t, k) => [81, 79, 77, 74, 72, 69, 67, 65].map((n, i): Note => [t + (k === 1 ? 7 - i : i) * 0.09, n, 0.28])),
]
const BASSE: Note[] = [[0, 38, 1], [8, 36, 0.8], [12, 33, 0.9], [16, 41, 0.8], [20, 43, 0.8], [24, 38, 1], [28, 36, 0.8], [32, 34, 0.9], [40, 36, 0.8], [44, 43, 0.7], [48, 38, 1], [56, 33, 0.9]]
const TAMBOUR: Note[] = [[0, 0, 1], [1.5, 0, 0.5], [16, 0, 0.8], [17.5, 0, 0.4], [32, 0, 1], [33.5, 0, 0.5], [48, 0, 0.8], [62, 0, 0.35], [62.75, 0, 0.45], [63.5, 0, 0.6]]
const GONG: Note[] = [[0, 0, 1], [32, 0, 0.6]]

/** La boucle entière, entre −1 et 1, note à note : d'un bloc, elle figerait la page une demi-seconde. */
export function* composer(frequence: number): Generator<undefined, Float32Array<ArrayBuffer>> {
  const long = Math.round(TEMPS * BOUCLE * frequence)
  const [sec, sortie] = [new Float32Array(long), new Float32Array(long)]
  let graine = 7
  const hasard = () => ((graine = (graine * 16807) % 2147483647) / 2147483647) * 2 - 1
  const poser = (temps: number, duree: number, son: (i: number) => number): undefined => {
    const debut = Math.round(temps * TEMPS * frequence)
    for (let i = 0; i < duree * frequence; i++) sec[(debut + i) % long]! += son(i)
  }
  const hz = (note: number) => 440 * 2 ** ((note - 69) / 12)
  for (const [temps, note, force] of CITHARE) {
    yield
    // Une corde pincée (Karplus et Strong) : un souffle qui tourne dans un anneau et s'y adoucit.
    const anneau = Float32Array.from({ length: Math.round(frequence / hz(note)) }, hasard)
    for (let tour = 0; tour < 2; tour++) for (let i = 0; i < anneau.length; i++) anneau[i] = (anneau[i]! + anneau[(i + 1) % anneau.length]!) / 2
    poser(temps, 4.5, (i) => {
      const [a, b] = [i % anneau.length, (i + 1) % anneau.length]
      const valeur = anneau[a]!
      anneau[a] = 0.498 * (valeur + anneau[b]!)
      return 0.5 * force * valeur * Math.min(1, i / 40)
    })
  }
  for (const [temps, note, force] of BASSE) yield poser(temps, 9, (i) => {
    const t = i / frequence
    const phase = 2 * Math.PI * hz(note) * t
    return 0.11 * force * Math.min(1, t / 1.6) * Math.min(1, (9 - t) / 4) * (Math.sin(phase) + 0.4 * Math.sin(2 * phase + 0.5 * Math.sin(0.7 * t)) + 0.16 * Math.sin(3.003 * phase))
  })
  for (const [temps, , force] of TAMBOUR) yield poser(temps, 1.6, (i) => {
    const t = i / frequence
    return 0.42 * force * Math.exp(-4.2 * t) * Math.sin(2 * Math.PI * (52 * t - 2.6 * Math.exp(-18 * t)))
  })
  for (const [temps, , force] of GONG) yield poser(temps, 12, (i) => {
    const t = i / frequence
    return [[98, 1, 0.35], [147.6, 0.6, 0.5], [203, 0.5, 0.7], [271, 0.35, 0.9], [388, 0.25, 1.5]].reduce((s, [f, a, d]) => s + 0.07 * force * a! * Math.exp(-d! * t) * Math.min(1, t / 0.05) * Math.sin(2 * Math.PI * f! * t + 1.5 * Math.sin(2.1 * t)), 0)
  })
  // La pièce autour : des échos qui se répondent, chacun plus sourd.
  let sourd = 0
  const echos = [[0.21, 0.24], [0.37, 0.18], [0.61, 0.14], [0.97, 0.1], [1.43, 0.07]].map(([t, force]) => [Math.round(t! * frequence), force!] as const)
  let fort = 0
  for (let i = 0; i < long; i++) {
    if (i % 50000 === 0) yield
    sourd += 0.3 * (echos.reduce((s, [de, force]) => s + force * sec[(i - de + long) % long]!, 0) - sourd)
    sortie[i] = sec[i]! + sourd
    fort = Math.max(fort, Math.abs(sortie[i]!))
  }
  return sortie.map((v) => (0.9 * v) / fort) as Float32Array<ArrayBuffer>
}

const [FREQUENCE, FORCE, FONDU] = [24000, 0.3, 1.2]
/** Elle joue à l'accueil et au chargement, se tait en jeu. Le navigateur refuse tout son avant un premier geste : elle commence avec lui. */
export function creerMusique() {
  let contexte: AudioContext | undefined
  let force: GainNode | undefined
  let voulue = false
  let volume = 1
  let arret: ReturnType<typeof setTimeout> | undefined
  function regler() {
    clearTimeout(arret)
    if (voulue && !contexte) {
      if (!navigator.userActivation?.hasBeenActive) return
      contexte = new AudioContext()
      force = new GainNode(contexte, { gain: 0 })
      force.connect(contexte.destination)
      const travail = composer(FREQUENCE)
      const avancer = () => {
        const fin = performance.now() + 6
        let pas = travail.next()
        while (!pas.done && performance.now() < fin) pas = travail.next()
        if (!pas.done) return void setTimeout(avancer)
        const buffer = contexte!.createBuffer(1, pas.value.length, FREQUENCE)
        buffer.copyToChannel(pas.value, 0)
        const source = new AudioBufferSourceNode(contexte!, { buffer, loop: true })
        source.connect(force!)
        source.start()
      }
      avancer()
    }
    if (!contexte) return
    force!.gain.setTargetAtTime(voulue ? volume * FORCE : 0, contexte.currentTime, FONDU / 3)
    if (voulue) void contexte.resume()
    else arret = setTimeout(() => void contexte!.suspend(), FONDU * 1500)
  }
  for (const geste of ['pointerdown', 'keydown'] as const) addEventListener(geste, () => { if (voulue && !contexte) setTimeout(regler) })
  return {
    ecran(nom: Ecran | null) {
      // Les réglages et les touches gardent la musique de l'écran d'où l'on vient.
      if (nom === 'reglages' || nom === 'touches') return
      voulue = nom === 'accueil' || nom === 'chargement'
      regler()
    },
    volume(part: number) {
      volume = part
      regler()
    },
  }
}
