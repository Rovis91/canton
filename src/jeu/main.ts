// Le jeu dans le navigateur : donne les commandes du clavier et de la souris à la partie, et l'affiche.
import { Timer } from 'three'
import { PAS, creerPartie } from '../partie/partie.ts'
import { creerAffichage } from './affichage.ts'
import { axes, tourner, type Vue } from './touches.ts'

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!
const panneau = document.querySelector<HTMLElement>('#panneau')!
const bouton = document.querySelector<HTMLButtonElement>('#jouer')!
const sousTitre = document.querySelector<HTMLElement>('#sous-titre')!
const temps = document.querySelector<HTMLElement>('#temps')!

const partie = await creerPartie()
const affichage = creerAffichage(canvas)

// Diagnostic en lecture, pour les vérifications de l'agent dans la console (spec E1, « Diagnostic »).
const diagnostic = { get etat() { return partie.etat } }
Object.assign(globalThis, { canton: diagnostic })

const SENSIBILITE = 1
const tenues = new Set<string>()
let vue: Vue = { lacet: 0, tangage: 0 }
let enJeu = false
let avant = partie.etat.joueur
let reste = 0

// Souris : verrou du pointeur géré ici plutôt que par PointerLockControls (docs/recherche/three.md § 5).
// https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API
async function capturerSouris() {
  try {
    await canvas.requestPointerLock({ unadjustedMovement: true })
  } catch (erreur) {
    // Mouvement brut non pris en charge : verrou simple. Tout autre refus (juste après Échap) : le panneau reste, on reclique.
    if (erreur instanceof DOMException && erreur.name === 'NotSupportedError')
      await canvas.requestPointerLock().catch(() => {})
  }
}
bouton.addEventListener('click', capturerSouris)

document.addEventListener('pointerlockchange', () => {
  enJeu = document.pointerLockElement === canvas
  panneau.hidden = enJeu
  if (enJeu) return
  // Pause : le jeu a perdu la souris.
  tenues.clear()
  sousTitre.textContent = 'Pause'
  bouton.textContent = 'Reprendre'
  temps.textContent = `Temps joué : ${Math.floor(partie.etat.pas * PAS)} s`
})

addEventListener('keydown', (e) => enJeu && tenues.add(e.code))
addEventListener('keyup', (e) => tenues.delete(e.code))
document.addEventListener('mousemove', (e) => {
  if (enJeu) vue = tourner(vue, e.movementX, e.movementY, SENSIBILITE)
})

const horloge = new Timer()
horloge.connect(document)
affichage.moteur.setAnimationLoop((instant) => {
  horloge.update(instant)
  if (enJeu) {
    // Pas fixe : la partie avance par pas entiers, quel que soit le rythme des images.
    reste = Math.min(reste + horloge.getDelta(), 0.1)
    for (; reste >= PAS; reste -= PAS) {
      avant = partie.etat.joueur
      partie.avancer({ ...axes(tenues), lacet: vue.lacet })
    }
  }
  affichage.dessiner(avant, partie.etat.joueur, reste / PAS, vue)
})
