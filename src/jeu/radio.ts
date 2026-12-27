// La musique des haut-parleurs (#82) : une seule lecture, que `src/son/` fait sortir par trois pavillons. Elle ne connaît pas la partie
// et tire son hasard à part : ni les ennemis ni la graine n'en dépendent. Sans morceau, pas encore chargé ou réseau tombé : le souffle.

/** Secondes avant la fin d'un morceau où l'on demande le suivant. */
const AVANCE = 30
/** Secondes avant de redemander après un échec. */
const PATIENCE = 20
/** Le timbre des pavillons s'arrête à 3500 Hz : à cette cadence, cinq minutes tiennent en mémoire dans 19 Mo au lieu de 58. */
const CADENCE = 16_000
/** Le souffle s'efface sous la musique, ou revient, en trois fois ces secondes. */
const FONDU = 0.3

/** Dans l'ordre des noms. Le dossier est ignoré par git tant que les droits ne sont pas inscrits dans `docs/SONS.md`. */
const MORCEAUX = Object.values(import.meta.glob<string>('../../radio/*.ogg', { query: '?url', import: 'default', eager: true }))

async function telecharger(adresse: string): Promise<AudioBuffer> {
  const reponse = await fetch(adresse)
  if (!reponse.ok) throw new Error(`${reponse.status}`)
  return new OfflineAudioContext(1, 1, CADENCE).decodeAudioData(await reponse.arrayBuffer())
}

interface Options {
  /** Joué en boucle quand il n'y a pas de musique. */
  souffle?: AudioBuffer
  morceaux?: string[]
  charger?: (adresse: string) => Promise<AudioBuffer>
  hasard?: () => number
}

export function creerRadio(contexte: BaseAudioContext, { souffle, morceaux = MORCEAUX, charger = telecharger, hasard = Math.random }: Options = {}) {
  const sortie = new GainNode(contexte)
  const fond = new GainNode(contexte)
  fond.connect(sortie)
  if (souffle) {
    const source = new AudioBufferSourceNode(contexte, { buffer: souffle, loop: true })
    source.connect(fond)
    source.start()
  }

  /** Le prochain morceau à demander, où y entrer (part de sa durée), quand finit le dernier posé, et quand on peut redemander. */
  const tirer = () => ({ rang: Math.floor(hasard() * morceaux.length), part: hasard(), fin: 0, enCharge: false, essai: 0 })
  let lecture = tirer()
  let sources: AudioBufferSourceNode[] = []

  function poser(tampon: AudioBuffer) {
    const debut = lecture.part * tampon.duration
    const quand = Math.max(lecture.fin, contexte.currentTime)
    lecture.part = 0
    lecture.fin = quand + tampon.duration - debut
    const source = new AudioBufferSourceNode(contexte, { buffer: tampon })
    source.connect(sortie)
    source.start(quand, debut)
    sources.push(source)
    source.onended = () => {
      sources = sources.filter((s) => s !== source)
      if (!sources.length) fond.gain.setTargetAtTime(1, contexte.currentTime, FONDU)
    }
    fond.gain.setTargetAtTime(0, quand, FONDU)
  }

  return {
    /** Mono et brut : le niveau, le timbre et la place sont à `src/son/`. */
    sortie,

    /** À chaque image jouée. Rien ne se télécharge avant le premier appel. */
    avancer() {
      const celle = lecture
      const temps = contexte.currentTime
      if (!morceaux.length || celle.enCharge || temps < celle.essai || celle.fin - temps > AVANCE) return
      celle.enCharge = true
      charger(morceaux[celle.rang]!)
        // Une autre partie a commencé pendant le chargement : son tirage n'est plus celui-ci.
        .then((tampon) => void (celle === lecture && poser(tampon)))
        .catch(() => void (celle.essai = contexte.currentTime + PATIENCE))
        .finally(() => void (celle.enCharge = false))
      // Le suivant même après un échec : un fichier abîmé ne fait pas taire les autres.
      celle.rang = (celle.rang + 1) % morceaux.length
    },

    /** Nouvelle partie : un autre morceau, un autre instant. */
    recommencer() {
      for (const source of sources) source.stop()
      sources = []
      // Le morceau suivant était peut-être déjà posé, et son fondu programmé.
      fond.gain.cancelScheduledValues(contexte.currentTime)
      fond.gain.setTargetAtTime(1, contexte.currentTime, FONDU)
      lecture = tirer()
    },
  }
}
