// Le son du jeu, branché selon le contrat des modules (`src/jeu/modules.ts`). Il lit la partie et ne la change jamais.
import type { ImageDuJeu, Module } from '../jeu/modules.ts'
import { CHUTE } from '../jeu/mort.ts'
import { PAROLES, PAROLES_DITES, REPLIQUES, REPLIQUES_DITES } from '../jeu/paroles.ts'
import { creerRadio } from '../jeu/radio.ts'
import { boutDe, HAUT_PARLEURS } from '../objets/hautParleurs.ts'
import { MUSIQUE } from '../objets/musiqueDuVillage.ts'
import { endroit, type Decor } from '../partie/decor.ts'
import type { Evenement } from '../partie/partie.ts'
import { BANQUE } from './banque.ts'
import { CHOIX_DU_JEU, creerSuivi, type Pavillon } from './jeu.ts'
import { creerMoteur, type Moteur } from './moteur.ts'
import { nasillard } from './nasillard.ts'
import { creerVoix } from './voix.ts'

/** Millisecondes laissées à ce qui s'éteint avant de suspendre : ce reste sortirait en claquant à la partie suivante. */
const EXTINCTION = 300
/** Secondes entre la victoire et le silence : le gong s'entend jusqu'au bout. Mort, le silence vient avec l'écran de fin. */
const DERNIER_GONG = 5.5

/** Au village flottant, le poste du restaurant et les haut-parleurs des pontons jouent encore, pour personne. */
const POSTES = MUSIQUE.map(([modele, x, y, z, cap]) => boutDe(modele, [x, y, z], cap)!)

/** D'où sort la musique : au quartier, de ses haut-parleurs ; au temple, de nulle part. L'arène d'essai n'a pas de sol sous eux. */
export const sourcesDeMusique = (decor: Decor) => (decor.lagune ? POSTES : decor.sanctuaire ? [] : HAUT_PARLEURS.filter(([x, y, z]) => endroit(decor, x, y, z)))

export async function brancher({ decor }: { decor: Decor }) {
  let contexte: AudioContext | undefined
  let moteur: Moteur | undefined
  let suivi: ReturnType<typeof creerSuivi> | undefined
  let radio: ReturnType<typeof creerRadio> | undefined
  const places = sourcesDeMusique(decor)
  const voix = creerVoix()
  let echecs: string[] = []
  let volume = 1
  let enPause = false
  let joue = true
  /** Le silence qui suit la fin de la partie. */
  let adieu: ReturnType<typeof setTimeout> | undefined
  let gagnee = false
  /** Les événements des pas joués depuis la dernière image. */
  let attente: Evenement[] = []

  /** Suspendre le contexte arrête aussi le silence qui amène un bruit rare. */
  function tourner(oui: boolean) {
    if (!contexte || oui === joue) return
    joue = oui
    void (oui ? contexte.resume() : contexte.suspend())
  }

  function seTaire() {
    clearTimeout(adieu)
    moteur!.taire()
    adieu = setTimeout(() => {
      adieu = undefined
      tourner(false)
    }, EXTINCTION)
  }

  function suivre({ etat, vue, ecoule, mains }: ImageDuJeu) {
    if (!moteur) return
    // Une image sans durée peut encore porter des événements.
    if (suivi && (attente.length || (ecoule > 0 && !enPause))) {
      // Les mains quittent aussi l'image pendant un coup de mailloche : au câble, la partie n'a pas commencé.
      suivi.pas({ ...etat, evenements: attente }, decor, vue.lacet, !mains && etat.pas === 0)
      attente = []
    }
    // Une minuterie, pas les images : un onglet caché n'en reçoit plus. L'image où la partie est gagnée n'a ni durée ni événement.
    gagnee = etat.victoire
    if (etat.finie && joue) adieu ??= setTimeout(seTaire, (gagnee ? DERNIER_GONG : CHUTE.ecran) * 1000)
    if (enPause || etat.finie) return
    tourner(true)
    moteur.avancer()
    // Sa musique ne se télécharge qu'une fois la partie commencée.
    if (etat.pas > 0) radio?.avancer()
  }

  return {
    /** Le jeu n'attend pas : le son arrive quand il est chargé, et un navigateur qui le refuse n'empêche pas de jouer. */
    async demarrer() {
      if (contexte) return
      contexte = new AudioContext()
      void contexte.resume()
      const pret = (moteur = creerMoteur(contexte))
      pret.choisir(CHOIX_DU_JEU)
      pret.volumeGeneral(volume)
      echecs = await pret.charger()
      if (echecs.length) console.warn('Sons non chargés :', echecs)
      let pavillons: Pavillon[] = []
      if (places.length) {
        radio = creerRadio(contexte, { souffle: pret.tampons.get(BANQUE['fond-radio'].a![0]!.adresse) })
        const son = nasillard(contexte, radio.sortie)
        pavillons = places.map((point) => ({ point, placer: pret.pavillon(son) }))
      }
      suivi = creerSuivi(pret, Math.random, pavillons)
    },
    evenement(evenement: Evenement) {
      if (suivi) attente.push(evenement)
      if (evenement.type === 'parole') voix.dire(PAROLES[evenement.phrase][0], PAROLES_DITES[evenement.phrase], 'compagnon')
      if (evenement.type === 'replique') voix.dire(REPLIQUES[evenement.phrase][0], REPLIQUES_DITES[evenement.phrase], evenement.phrase === 'pris' ? 'habitant' : 'sonneur')
    },
    image(image: ImageDuJeu) {
      try {
        suivre(image)
      } catch (erreur) {
        // Le jeu débranche un module en panne : l'eau et le vent, eux, tourneraient toujours.
        tourner(false)
        throw erreur
      }
    },
    nouvellePartie() {
      attente = []
      voix.taire()
      clearTimeout(adieu)
      adieu = undefined
      // Une difficulté changée ou la mesure lancée juste après la mort : on est toujours en pause.
      if (enPause) tourner(false)
      suivi?.recommencer()
      radio?.recommencer()
    },
    pause(oui: boolean) {
      enPause = oui
      // Ici et pas à l'image suivante : changer d'onglet met en pause et arrête les images.
      if (!oui) return
      voix.taire()
      if (!adieu) tourner(false)
      // La chute passée, ou coupée par Échap, l'écran de fin est là. Gagné, le gong y finit.
      else if (!gagnee) seTaire()
    },
    volume(part: number) {
      volume = part
      voix.volume(part)
      moteur?.volumeGeneral(part)
    },
    /** Pour le diagnostic. */
    get etat() {
      return { ...moteur?.etat, contexte: contexte?.state ?? 'absent', echecs, volume }
    },
  } satisfies Module & { etat: unknown }
}
