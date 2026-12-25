// Les tirs candidats des deux armes de l'échantillon : trois enregistrements réels par arme (docs/SONS.md),
// entre lesquels le porteur bascule pour choisir. Joués par l'audio de three, comme le tir du jeu.
// https://threejs.org/docs/pages/Audio.html
import { Audio, AudioListener, AudioLoader } from 'three'
import pistoletA from './sons/pistolet-a.wav'
import pistoletB from './sons/pistolet-b.wav'
import pistoletC from './sons/pistolet-c.wav'
import pompeA from './sons/pompe-a.wav'
import pompeB from './sons/pompe-b.wav'
import pompeC from './sons/pompe-c.wav'

export const CANDIDATS = { pistolet: [pistoletA, pistoletB, pistoletC], pompe: [pompeA, pompeB, pompeC] }
export type ArmeSonore = keyof typeof CANDIDATS
/** Le rang de l'enregistrement choisi pour chaque arme. */
export type Choix = Record<ArmeSonore, number>
export const LETTRES = 'ABC'

export const estSonore = (arme: string): arme is ArmeSonore => Object.hasOwn(CANDIDATS, arme)
/** L'enregistrement que joue un tir de cette arme. */
export const enregistrement = (choix: Choix, arme: ArmeSonore) => CANDIDATS[arme][choix[arme] % CANDIDATS[arme].length]!
/** Le choix après la touche V, l'arme en main : l'enregistrement suivant, et l'on revient au premier après le dernier. */
export const suivant = (choix: Choix, arme: ArmeSonore): Choix => ({ ...choix, [arme]: (choix[arme] + 1) % CANDIDATS[arme].length })

export function creerSon() {
  let ecouteur: AudioListener | undefined
  // Plusieurs sources : un tir ne coupe pas le précédent.
  let sources: Audio[] = []
  const tampons = new Map<string, AudioBuffer>()
  let lectures = 0
  let dernier = ''

  return {
    /** À appeler dans un clic : le navigateur n'autorise le son qu'après un geste de l'utilisateur. */
    async demarrer() {
      if (ecouteur) return void ecouteur.context.resume()
      ecouteur = new AudioListener()
      void ecouteur.context.resume()
      sources = Array.from({ length: 6 }, () => new Audio(ecouteur!))
      const chargeur = new AudioLoader()
      await Promise.all(Object.values(CANDIDATS).flat().map(async (fichier) => tampons.set(fichier, await chargeur.loadAsync(fichier))))
    },
    tir(fichier: string) {
      const tampon = tampons.get(fichier)
      if (!tampon) return
      const source = sources[lectures++ % sources.length]!
      dernier = fichier
      if (source.isPlaying) source.stop()
      source.setBuffer(tampon).play()
    },
    /** Pour le diagnostic : état du contexte audio, enregistrements chargés, lectures lancées, dernier enregistrement joué. */
    get etat() {
      return { contexte: ecouteur?.context.state ?? 'absent', tampons: tampons.size, lectures, dernier }
    },
  }
}
