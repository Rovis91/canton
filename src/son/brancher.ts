// Le son du jeu, branché selon le contrat des modules (`src/jeu/modules.ts`). Il lit la partie et ne la change jamais.
import type { ImageDuJeu, Module } from '../jeu/modules.ts'
import type { Decor } from '../partie/decor.ts'
import type { Evenement } from '../partie/partie.ts'
import { CHOIX_DU_JEU, creerSuivi } from './jeu.ts'
import { creerMoteur, type Moteur } from './moteur.ts'

/** Secondes entre la mort du joueur et le silence : le dernier coup s'entend jusqu'au bout. */
const DERNIER_COUP = 2

export async function brancher({ decor }: { decor: Decor }) {
  let contexte: AudioContext | undefined
  let moteur: Moteur | undefined
  let suivi: ReturnType<typeof creerSuivi> | undefined
  let echecs: string[] = []
  let volume = 1
  let enPause = false
  let enPanne = false
  /** Le contexte tourne : en pause on le suspend, ce qui arrête aussi le silence qui amène un bruit rare. */
  let joue = true
  let silence = Infinity
  /** Les événements des pas joués depuis la dernière image. */
  let attente: Evenement[] = []

  function suivre({ etat, vue, ecoule }: ImageDuJeu) {
    if (!contexte || !moteur) return
    // Le pas où le joueur meurt n'a plus de durée, mais il a ses événements.
    if (suivi && (attente.length || (ecoule > 0 && !enPause))) {
      suivi.pas({ ...etat, evenements: attente }, decor, vue.lacet)
      attente = []
      silence = etat.finie ? contexte.currentTime + DERNIER_COUP : Infinity
    }
    const enJeu = !enPause && !etat.finie
    if (enJeu) moteur.avancer()
    if (contexte.currentTime > silence) {
      moteur.taire()
      silence = Infinity
    }
    const veut = enJeu || silence < Infinity
    if (veut === joue) return
    joue = veut
    void (veut ? contexte.resume() : contexte.suspend())
  }

  return {
    /** Le jeu n'attend pas : le son arrive quand il est chargé. */
    demarrer() {
      if (contexte) return
      contexte = new AudioContext()
      void contexte.resume()
      const pret = (moteur = creerMoteur(contexte))
      pret.choisir(CHOIX_DU_JEU)
      pret.volumeGeneral(volume)
      void pret.charger().then((manques) => {
        echecs = manques
        if (manques.length) console.warn('Sons non chargés :', manques)
        suivi = creerSuivi(pret)
      })
    },
    evenement(evenement: Evenement) {
      if (suivi) attente.push(evenement)
    },
    image(image: ImageDuJeu) {
      if (enPanne) return
      try {
        suivre(image)
      } catch (erreur) {
        // Un défaut du son ne doit pas arrêter le jeu : on continue sans lui.
        enPanne = true
        void contexte?.suspend()
        console.error('Le son s’arrête :', erreur)
      }
    },
    nouvellePartie() {
      attente = []
      silence = Infinity
      suivi?.recommencer()
    },
    pause(oui: boolean) {
      enPause = oui
    },
    volume(part: number) {
      volume = part
      moteur?.volumeGeneral(part)
    },
    /** Pour le diagnostic. */
    get etat() {
      return { ...moteur?.etat, contexte: contexte?.state ?? 'absent', echecs, volume }
    },
  } satisfies Module & { etat: unknown }
}
