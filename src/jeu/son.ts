// Le son du tir : un enregistrement réel (docs/SONS.md), joué par l'audio de three.
// https://threejs.org/docs/pages/Audio.html
import { Audio, AudioListener, AudioLoader } from 'three'
import fichierTir from './tir.wav'

export function creerSon() {
  let ecouteur: AudioListener | undefined
  // Plusieurs sources se partagent le tampon : un tir ne coupe pas le précédent.
  let sources: Audio[] = []
  let tampon: AudioBuffer | undefined
  let lectures = 0
  let volume = 1

  return {
    /** À appeler dans un clic : le navigateur n'autorise le son qu'après un geste de l'utilisateur. */
    async demarrer() {
      if (ecouteur) return void ecouteur.context.resume()
      ecouteur = new AudioListener()
      void ecouteur.context.resume()
      sources = Array.from({ length: 6 }, () => new Audio(ecouteur!))
      tampon = await new AudioLoader().loadAsync(fichierTir)
      for (const source of sources) source.setBuffer(tampon).setVolume(volume)
    },
    /** Le réglage du joueur, de 0 à 1. */
    volume(part: number) {
      volume = part
      for (const source of sources) source.setVolume(part)
    },
    tir() {
      if (!tampon) return
      const source = sources[lectures++ % sources.length]!
      if (source.isPlaying) source.stop()
      source.play()
    },
    /** Pour le diagnostic : état du contexte audio, durée du tampon du tir en secondes, lectures lancées. */
    get etat() {
      return { contexte: ecouteur?.context.state ?? 'absent', tampon: tampon?.duration ?? 0, lectures }
    },
  }
}
