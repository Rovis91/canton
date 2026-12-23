// Le jeu dans le navigateur : donne les commandes du clavier et de la souris à la partie, et l'affiche.
import { Timer } from 'three'
import { DEPLACEMENTS } from '../partie/deplacement.ts'
import { PAS, creerPartie } from '../partie/partie.ts'
import { creerRobot } from '../partie/robot.ts'
import { creerAffichage } from './affichage.ts'
import { TOUCHES_PREREGLAGE, commandesClavier, tourner, type Vue } from './touches.ts'

const element = <T extends HTMLElement>(id: string) => document.querySelector<T>(`#${id}`)!
const canvas = element<HTMLCanvasElement>('scene')
const panneau = element('panneau')
const bouton = element<HTMLButtonElement>('jouer')
const curseur = element<HTMLInputElement>('sensibilite')

// `?robot` dans l'adresse : le robot joue le circuit, en vue fixe, sans la souris. `?robot=8` le fait jouer huit fois
// plus vite, pour les vérifications de l'agent.
const parametreRobot = new URLSearchParams(location.search).get('robot')
const vitesse = parametreRobot === null ? 1 : Math.max(1, Number(parametreRobot) || 1)
const robot = parametreRobot === null ? null : creerRobot()

const partie = await creerPartie()
const affichage = await creerAffichage(canvas)

// Diagnostic en lecture, pour les vérifications de l'agent dans la console (spec E1, « Diagnostic »).
const diagnostic = { get etat() { return partie.etat }, robot, module: affichage.module }
Object.assign(globalThis, { canton: diagnostic })

// Réglages retenus d'une fois sur l'autre dans le navigateur.
const reglages = { sensibilite: 1, deplacement: 0 }
try {
  Object.assign(reglages, JSON.parse(localStorage.getItem('canton') ?? '{}'))
} catch {
  // Réglages illisibles : on repart de ceux du premier lancement.
}
const retenir = () => localStorage.setItem('canton', JSON.stringify(reglages))

const tenues = new Set<string>()
let vue: Vue = { lacet: 0, tangage: 0 }
let enJeu = false
let avant = partie.etat.joueur
let reste = 0

// Sensibilité de la souris.
function afficherSensibilite() {
  curseur.value = String(reglages.sensibilite)
  element('sensibilite-valeur').textContent = reglages.sensibilite.toFixed(1).replace('.', ',')
}
curseur.addEventListener('input', () => {
  reglages.sensibilite = Number(curseur.value)
  retenir()
  afficherSensibilite()
})
afficherSensibilite()

// Préréglages : un bouton par choix dans le panneau, et les touches 1, 2, 3.
let finAnnonce = 0
function choisir(indice: number, annoncer = true) {
  reglages.deplacement = indice
  retenir()
  const p = DEPLACEMENTS[indice]!
  for (const b of element('choix-deplacement').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.value === String(indice)))
  if (!robot) element('bandeau').textContent = `Déplacement ${p.nom}`
  if (!annoncer) return
  element('annonce').textContent = `Déplacement ${p.nom} : ${p.resume}`
  clearTimeout(finAnnonce)
  finAnnonce = setTimeout(() => (element('annonce').textContent = ''), 2000)
}
DEPLACEMENTS.forEach((p, indice) => {
  const b = document.createElement('button')
  b.type = 'button'
  b.value = String(indice)
  b.textContent = p.nom
  b.addEventListener('click', () => choisir(indice))
  element('choix-deplacement').append(b)
})
choisir(DEPLACEMENTS[reglages.deplacement] ? reglages.deplacement : 0, false)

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
  element('sous-titre').textContent = 'Pause'
  bouton.textContent = 'Reprendre'
  const { pas, compteurs } = partie.etat
  element('temps').textContent = `Temps joué : ${Math.floor(pas * PAS)} s — Sorties de salle : ${compteurs.sorties}`
})

addEventListener('keydown', (e) => {
  const prereglage = TOUCHES_PREREGLAGE[e.code]
  if (prereglage && !e.repeat && (enJeu || robot)) choisir(prereglage[1])
  if (!enJeu) return
  tenues.add(e.code)
  e.preventDefault() // Espace ne doit pas faire défiler la page ni recliquer un bouton
})
addEventListener('keyup', (e) => tenues.delete(e.code))
document.addEventListener('mousemove', (e) => {
  if (enJeu) vue = tourner(vue, e.movementX, e.movementY, reglages.sensibilite)
})

if (robot) panneau.hidden = element('viseur').hidden = true

const horloge = new Timer()
horloge.connect(document)
affichage.moteur.setAnimationLoop((instant) => {
  horloge.update(instant)
  if (enJeu || robot) {
    // Pas fixe : la partie avance par pas entiers, quel que soit le rythme des images.
    reste = Math.min(reste + horloge.getDelta() * vitesse, 0.1 * vitesse)
    for (; reste >= PAS; reste -= PAS) {
      avant = partie.etat.joueur
      const commandes = robot ? robot.commandes(partie.etat) : { ...commandesClavier(tenues), lacet: vue.lacet }
      partie.avancer({ ...commandes, deplacement: reglages.deplacement })
    }
  }
  if (robot) {
    const { mursTraverses, sorties } = partie.etat.compteurs
    element('bandeau').textContent =
      `Robot, déplacement ${DEPLACEMENTS[reglages.deplacement]!.nom} — Tours : ${robot.tours} — Blocages : ${robot.blocages} — Murs traversés : ${mursTraverses} — Sorties de salle : ${sorties} — Module d’arcade : ${affichage.module.map((m) => `${m.toFixed(2).replace('.', ',')} m`).join(' × ')}`
  }
  affichage.dessiner(avant, partie.etat.joueur, reste / PAS, robot ? null : vue)
})
