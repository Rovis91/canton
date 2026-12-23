// Le jeu dans le navigateur : donne les commandes du clavier et de la souris à la partie, et l'affiche.
import { Timer } from 'three'
import { TIRS } from '../partie/arme.ts'
import { DEPLACEMENTS } from '../partie/deplacement.ts'
import { PAS, creerPartie } from '../partie/partie.ts'
import { creerRobot } from '../partie/robot.ts'
import { creerAffichage } from './affichage.ts'
import { creerSon } from './son.ts'
import { TOUCHES, TOUCHES_PREREGLAGE, commandesClavier, tourner, type Vue } from './touches.ts'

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
const son = creerSon()

// Diagnostic en lecture, pour les vérifications de l'agent dans la console (spec E1, « Diagnostic »).
const diagnostic = {
  get etat() { return partie.etat },
  get son() { return son.etat },
  get vue() { return vue },
  robot,
  module: affichage.module,
}
Object.assign(globalThis, { canton: diagnostic })

// Réglages retenus d'une fois sur l'autre dans le navigateur.
const reglages = { sensibilite: 1, deplacement: 0, tir: 0, ennemi: 1 }
try {
  // Seuls les nombres sont repris : une valeur abîmée dans le navigateur ne doit pas bloquer le jeu.
  const retenus = JSON.parse(localStorage.getItem('canton') ?? '{}') ?? {}
  for (const nom of Object.keys(reglages) as (keyof typeof reglages)[])
    if (Number.isFinite(retenus[nom])) reglages[nom] = retenus[nom]
} catch {
  // Réglages illisibles : on repart de ceux du premier lancement.
}
function retenir() {
  try {
    localStorage.setItem('canton', JSON.stringify(reglages))
  } catch {
    // Stockage refusé par le navigateur : le jeu marche, les réglages ne sont pas retenus.
  }
}

const tenues = new Set<string>()
const souris = { tir: false, viser: false }
let vue: Vue = { lacet: 0, tangage: 0 }
let enJeu = false
let avant = partie.etat.joueur
let reste = 0

// Sensibilité de la souris, de 0,2 à 3.
function afficherSensibilite() {
  reglages.sensibilite = Math.min(3, Math.max(0.2, Number(reglages.sensibilite) || 1))
  curseur.value = String(reglages.sensibilite)
  element('sensibilite-valeur').textContent = reglages.sensibilite.toFixed(1).replace('.', ',')
}
curseur.addEventListener('input', () => {
  reglages.sensibilite = Number(curseur.value)
  afficherSensibilite()
  retenir()
})
afficherSensibilite()

// Préréglages : un bouton par choix dans le panneau, et les touches 1 à 6.
const PREREGLAGES = {
  deplacement: { titre: 'Déplacement', liste: DEPLACEMENTS },
  tir: { titre: 'Tir', liste: TIRS },
}
type Reglage = keyof typeof PREREGLAGES
let finAnnonce = 0

function choisir(reglage: Reglage, indice: number, annoncer = true) {
  const { titre, liste } = PREREGLAGES[reglage]
  const choix = liste[indice] ? indice : 0
  reglages[reglage] = choix
  retenir()
  for (const b of element(`choix-${reglage}`).querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.value === String(choix)))
  if (!annoncer) return
  element('annonce').textContent = `${titre} ${liste[choix]!.nom} : ${liste[choix]!.resume}`
  clearTimeout(finAnnonce)
  finAnnonce = setTimeout(() => (element('annonce').textContent = ''), 2000)
}
for (const reglage of Object.keys(PREREGLAGES) as Reglage[]) {
  PREREGLAGES[reglage].liste.forEach((p, indice) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.value = String(indice)
    b.textContent = p.nom
    b.addEventListener('click', () => choisir(reglage, indice))
    element(`choix-${reglage}`).append(b)
  })
  choisir(reglage, reglages[reglage], false)
}

// Bouton « Ennemi » : le retire pour qui veut juger le déplacement seul (1 = présent, 0 = absent).
const boutonEnnemi = element('ennemi')
function afficherEnnemi() {
  boutonEnnemi.textContent = reglages.ennemi ? 'Ennemi : présent' : 'Ennemi : absent'
  boutonEnnemi.setAttribute('aria-pressed', String(Boolean(reglages.ennemi)))
}
boutonEnnemi.addEventListener('click', () => {
  reglages.ennemi = reglages.ennemi ? 0 : 1
  afficherEnnemi()
  retenir()
})
afficherEnnemi()

// Souris : verrou du pointeur géré ici plutôt que par PointerLockControls (docs/recherche/three.md § 5).
// https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API
async function capturerSouris() {
  void son.demarrer() // dans le clic : le navigateur n'autorise le son qu'après un geste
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
  souris.tir = souris.viser = false
  element('sous-titre').textContent = 'Pause'
  bouton.textContent = 'Reprendre'
  const { pas, compteurs } = partie.etat
  element('temps').textContent = `Temps joué : ${Math.floor(pas * PAS)} s — Replacements : ${compteurs.replacements} — Sorties de salle : ${compteurs.sorties}`
})

addEventListener('keydown', (e) => {
  const prereglage = TOUCHES_PREREGLAGE[e.code]
  if (prereglage && !e.repeat && (enJeu || robot)) choisir(...prereglage)
  if (!enJeu) return
  tenues.add(e.code)
  // Les touches du jeu ne doivent pas agir sur la page (Espace la fait défiler ou reclique un bouton) ; les autres, comme F5, restent au navigateur.
  if (TOUCHES[e.code] || prereglage) e.preventDefault()
})
addEventListener('keyup', (e) => tenues.delete(e.code))
document.addEventListener('mousemove', (e) => {
  if (enJeu) vue = tourner(vue, e.movementX, e.movementY, reglages.sensibilite)
})
// Clic gauche : tirer. Clic droit tenu : viser. En jeu, ni menu du clic droit ni boutons latéraux (page précédente).
for (const type of ['mousedown', 'mouseup'] as const)
  document.addEventListener(type, (e) => {
    if (!enJeu) return
    if (e.button === 0) souris.tir = type === 'mousedown'
    if (e.button === 2) souris.viser = type === 'mousedown'
    e.preventDefault()
  })
for (const type of ['contextmenu', 'auxclick'] as const)
  document.addEventListener(type, (e) => {
    if (enJeu) e.preventDefault()
  })

if (robot) panneau.hidden = element('viseur').hidden = true

function afficherEtat() {
  const { arme, compteurs, ennemis } = partie.etat
  element('signal').hidden = !ennemis.some((e) => e.signal)
  const noms = `Déplacement ${DEPLACEMENTS[reglages.deplacement]!.nom}`
  if (robot) {
    const module = affichage.module.map((m) => `${m.toFixed(2).replace('.', ',')} m`).join(' × ')
    element('bandeau').textContent =
      `Robot, ${noms} — Tours : ${robot.tours} — Blocages : ${robot.blocages} — Murs traversés : ${compteurs.mursTraverses} — Sorties de salle : ${compteurs.sorties} — Module d’arcade : ${module}`
    return
  }
  element('bandeau').textContent = `${noms} — Tir ${TIRS[reglages.tir]!.nom} — Tués : ${compteurs.tues} — Coups reçus : ${compteurs.coupsRecus}`
  element('chargeur').textContent = arme.recharge > 0 ? 'Rechargement…' : `${arme.balles} / ∞`
}

const horloge = new Timer()
horloge.connect(document)
affichage.moteur.setAnimationLoop((instant) => {
  horloge.update(instant)
  if (enJeu || robot) {
    // Pas fixe : la partie avance par pas entiers, quel que soit le rythme des images.
    reste = Math.min(reste + horloge.getDelta() * vitesse, 0.1 * vitesse)
    for (; reste >= PAS; reste -= PAS) {
      avant = partie.etat.joueur
      const commandes = robot ? robot.commandes(partie.etat) : { ...commandesClavier(tenues), ...souris, ...vue }
      // Le robot joue sans ennemi : c'est le déplacement qu'il montre.
      partie.avancer({ ...commandes, deplacement: reglages.deplacement, prereglageTir: reglages.tir, ennemi: !robot && reglages.ennemi === 1 })
      for (const evenement of partie.etat.evenements) {
        if (evenement.type === 'tir') son.tir()
        if (evenement.type === 'impact') affichage.marquer(evenement.point)
        if (evenement.type === 'coup') {
          // Relance l'animation même si la précédente n'est pas finie.
          element('coup').classList.remove('recu')
          void element('coup').offsetWidth
          element('coup').classList.add('recu')
        }
      }
    }
  }
  afficherEtat()
  affichage.dessiner(avant, partie.etat, reste / PAS, robot ? null : vue)
})
