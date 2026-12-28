// La musique des haut-parleurs (#82) : une seule lecture, que `src/son/` fait sortir par tous les pavillons. Elle ne connaît pas la partie
// et tire son hasard à part : ni les ennemis ni la graine n'en dépendent. Sans morceau, pas encore chargé ou réseau tombé : le souffle.

/** Secondes avant la fin d'un morceau où l'on demande le suivant. */
const AVANCE = 30
/** Secondes avant de redemander après un échec. */
const PATIENCE = 20
/** Millisecondes laissées à un morceau pour arriver : une demande sans réponse bloquerait les suivantes. */
const DELAI = 60_000
/** Le timbre des pavillons s'arrête à 3500 Hz : à cette cadence, cinq minutes tiennent en mémoire dans 19 Mo au lieu de 58. */
const CADENCE = 16_000
/** Le souffle s'efface sous la musique, ou revient, en trois fois ces secondes. */
const FONDU = 0.3
/** Secondes pour monter ou descendre quand on coupe au milieu d’une onde : un arrêt net claquerait. */
const ADOUCI = 0.05

/** Dans l'ordre des noms. Le dossier est ignoré par git tant que les droits ne sont pas inscrits dans `docs/SONS.md`. */
const MORCEAUX = Object.values(import.meta.glob<string>('../../radio/*.ogg', { query: '?url', import: 'default', eager: true }))

async function telecharger(adresse: string): Promise<AudioBuffer> {
  const reponse = await fetch(adresse, { signal: AbortSignal.timeout(DELAI) })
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
  // Un fichier stéréo resterait à deux canaux : on le mélange ici.
  const sortie = new GainNode(contexte, { channelCount: 1, channelCountMode: 'explicit' })
  const fond = new GainNode(contexte)
  fond.connect(sortie)
  if (souffle) {
    const source = new AudioBufferSourceNode(contexte, { buffer: souffle, loop: true })
    source.connect(fond)
    source.start()
  }

  /** Le prochain morceau à demander, où y entrer (part de sa durée), quand finit le dernier posé, et quand on peut redemander. */
  const tirer = () => ({ rang: Math.floor(hasard() * morceaux.length), part: hasard(), fin: 0, essai: 0 })
  /** Un seul à la fois, même d'une partie à l'autre : « Rejouer » plusieurs fois de suite n'empile pas les téléchargements. */
  let enCharge = false
  let lecture = tirer()
  let posees: { source: AudioBufferSourceNode; volume: GainNode }[] = []

  function poser(tampon: AudioBuffer) {
    const debut = lecture.part * tampon.duration
    const quand = Math.max(lecture.fin, contexte.currentTime)
    lecture.part = 0
    lecture.fin = quand + tampon.duration - debut
    const source = new AudioBufferSourceNode(contexte, { buffer: tampon })
    const volume = new GainNode(contexte)
    // Entre deux morceaux, rien à adoucir : ils sont coupés aux silences.
    if (debut > 0) {
      volume.gain.setValueAtTime(0, quand)
      volume.gain.linearRampToValueAtTime(1, quand + ADOUCI)
    }
    source.connect(volume).connect(sortie)
    source.start(quand, debut)
    posees.push({ source, volume })
    source.onended = () => {
      volume.disconnect()
      posees = posees.filter((p) => p.source !== source)
      if (!posees.length) fond.gain.setTargetAtTime(1, contexte.currentTime, FONDU)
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
      if (!morceaux.length || enCharge || temps < celle.essai || celle.fin - temps > AVANCE) return
      enCharge = true
      charger(morceaux[celle.rang]!)
        // Une autre partie a commencé pendant le chargement : son tirage n'est plus celui-ci.
        .then((tampon) => void (celle === lecture && poser(tampon)))
        .catch(() => void (celle.essai = contexte.currentTime + PATIENCE))
        .finally(() => void (enCharge = false))
      // Le suivant même après un échec : un fichier abîmé ne fait pas taire les autres.
      celle.rang = (celle.rang + 1) % morceaux.length
    },

    /** Nouvelle partie : un autre morceau, un autre instant. */
    recommencer() {
      for (const { source, volume } of posees) {
        volume.gain.cancelScheduledValues(contexte.currentTime)
        volume.gain.setTargetAtTime(0, contexte.currentTime, ADOUCI / 5)
        source.stop(contexte.currentTime + ADOUCI)
      }
      posees = []
      // Le morceau suivant était peut-être déjà posé, et son fondu programmé.
      fond.gain.cancelScheduledValues(contexte.currentTime)
      fond.gain.setTargetAtTime(1, contexte.currentTime, FONDU)
      lecture = tirer()
    },
  }
}
