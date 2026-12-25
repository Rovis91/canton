// L'échantillon de style (E3) dans le navigateur : une page à part, qui fait tourner le moteur de la partie dans le coin de rue
// et le montre dans le traitement choisi. On s'y promène, on y tire, on n'y joue pas pour un score : ni vagues, ni achats.
import { Timer } from 'three'
import { pasAJouer } from '../jeu/horloge.ts'
import { TOUCHES, rangDeMolette, tourner, type Vue } from '../jeu/touches.ts'
import type { NomArme } from '../partie/arme.ts'
import { DIFFICULTES, sansDegat } from '../partie/difficulte.ts'
import { PAS, creerPartie } from '../partie/partie.ts'
import { TRAITEMENTS, creerAffichage, type Traitement } from './affichage.ts'
import { COIN, DEPARTS } from './coin.ts'
import { commandesEchantillon } from './commandes.ts'
import { LETTRES, creerSon, enregistrement, estSonore, suivant, type Choix } from './son.ts'

const element = <T extends HTMLElement>(id: string) => document.querySelector<T>(`#${id}`)!
const canvas = element<HTMLCanvasElement>('scene')
const panneau = element('panneau')
const bouton = element<HTMLButtonElement>('jouer')
const curseur = element<HTMLInputElement>('sensibilite')

declare const VERSION_DU_JEU: string
element('version').textContent = VERSION_DU_JEU

// Réglages retenus d'une fois sur l'autre dans le navigateur.
const reglages: { sensibilite: number; traitement: Traitement; sons: Choix } = { sensibilite: 1, traitement: 'A', sons: { pistolet: 0, pompe: 0 } }
try {
  const retenus = JSON.parse(localStorage.getItem('canton-echantillon') ?? '{}') ?? {}
  if (Number.isFinite(retenus.sensibilite)) reglages.sensibilite = retenus.sensibilite
  if (Object.hasOwn(TRAITEMENTS, String(retenus.traitement))) reglages.traitement = retenus.traitement
  for (const arme of ['pistolet', 'pompe'] as const) if (Number.isInteger(retenus.sons?.[arme]) && retenus.sons[arme] >= 0) reglages.sons[arme] = retenus.sons[arme]
} catch {
  // Réglages illisibles : on repart de ceux du premier lancement.
}
function retenir() {
  try {
    localStorage.setItem('canton-echantillon', JSON.stringify(reglages))
  } catch {
    // Stockage refusé par le navigateur : l'échantillon marche, les réglages ne sont pas retenus.
  }
}

// Les goules ne retirent rien au joueur : on regarde, on ne meurt pas. Le fusil à pompe est porté dès le début, avec le pistolet.
const creerLaPartie = () =>
  creerPartie({ decor: COIN, ennemis: DEPARTS, difficulte: sansDegat(DIFFICULTES.B), barricades: ['neuve', 'abimee'], seconde: 'pompe', graine: Math.floor(Math.random() * 2 ** 32) })

// Si l'échantillon ne peut pas démarrer (pas de WebGL, fichier manquant), l'écran le dit au lieu de rester muet.
const [partie, affichage] = await Promise.all([creerLaPartie(), creerAffichage(canvas)]).catch((erreur: unknown) => {
  element('sous-titre').textContent = `L’échantillon n’a pas pu démarrer. À rapporter tel quel : ${erreur instanceof Error ? erreur.message : String(erreur)}`
  bouton.textContent = 'Indisponible'
  throw erreur
})
affichage.traitement = reglages.traitement
const son = creerSon()

const tenues = new Set<string>()
const souris = { tir: false, viser: false }
let clicEnAttente = false
let molette = 0
let vue: Vue = { lacet: 0, tangage: 0 }
let enJeu = false
let avant = { joueur: partie.etat.joueur, ennemis: partie.etat.ennemis }
let reste = 0

// Diagnostic en lecture, pour les vérifications de l'agent dans la console.
Object.assign(globalThis, {
  echantillon: {
    get etat() { return partie.etat },
    get vue() { return vue },
    get reglages() { return reglages },
    get rendu() { return affichage.rendu },
    get son() { return son.etat },
  },
})

const NOMS: Record<NomArme, string> = { pistolet: 'Pistolet', pompe: 'Fusil à pompe', assaut: 'Fusil d’assaut' }

const armeEnMain = () => partie.etat.arme.portees[partie.etat.arme.enMain]!.nom

function choisirTraitement(nom: Traitement) {
  reglages.traitement = affichage.traitement = nom
  retenir()
}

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

// Souris : verrou du pointeur, comme dans le jeu (docs/recherche/three.md § 5).
bouton.addEventListener('click', async () => {
  // Le navigateur n'autorise le son qu'après un geste : ce clic.
  void son.demarrer()
  try {
    await canvas.requestPointerLock({ unadjustedMovement: true })
  } catch (erreur) {
    if (erreur instanceof DOMException && erreur.name === 'NotSupportedError') await canvas.requestPointerLock().catch(() => {})
  }
})
document.addEventListener('pointerlockchange', () => {
  enJeu = document.pointerLockElement === canvas
  panneau.hidden = enJeu
  if (enJeu) return
  tenues.clear()
  souris.tir = souris.viser = clicEnAttente = false
  molette = 0
  bouton.textContent = 'Reprendre'
})

const CHIFFRES: Record<string, Traitement> = { Digit1: 'A', Digit2: 'B', Digit3: 'C' }
addEventListener('keydown', (e) => {
  if (!enJeu) return
  tenues.add(e.code)
  if (!e.repeat && CHIFFRES[e.code]) choisirTraitement(CHIFFRES[e.code]!)
  // V : l'enregistrement suivant pour l'arme en main.
  const enMain = armeEnMain()
  if (!e.repeat && e.code === 'KeyV' && estSonore(enMain)) {
    reglages.sons = suivant(reglages.sons, enMain)
    retenir()
  }
  if (TOUCHES[e.code] || CHIFFRES[e.code] || e.code === 'KeyV') e.preventDefault()
})
addEventListener('keyup', (e) => tenues.delete(e.code))
document.addEventListener('wheel', (e) => { if (enJeu) molette = Math.sign(e.deltaY) }, { passive: true })
document.addEventListener('mousemove', (e) => {
  if (enJeu) vue = tourner(vue, e.movementX, e.movementY, reglages.sensibilite)
})
for (const type of ['mousedown', 'mouseup'] as const)
  document.addEventListener(type, (e) => {
    if (!enJeu) return
    if (e.button === 0) souris.tir = type === 'mousedown'
    if (e.button === 0 && type === 'mousedown') clicEnAttente = true
    if (e.button === 2) souris.viser = type === 'mousedown'
    e.preventDefault()
  })
for (const type of ['contextmenu', 'auxclick'] as const)
  document.addEventListener(type, (e) => {
    if (enJeu) e.preventDefault()
  })

function afficherEtat() {
  const { arme, signal } = partie.etat
  const { nom, balles, reserve } = arme.portees[arme.enMain]!
  element('signal').hidden = !signal
  element('chargeur').textContent = `${NOMS[nom]} — ${arme.recharge > 0 ? 'rechargement…' : `${balles} / ${reserve === Infinity ? '∞' : reserve}`}`
  const lettre = estSonore(nom) ? LETTRES[reglages.sons[nom] % LETTRES.length] : '—'
  element('legende').textContent = `Traitement ${reglages.traitement} — ${TRAITEMENTS[reglages.traitement]}\nSon du tir : ${lettre}\n1 2 3 : traitement — V : son — molette : arme`
}

const horloge = new Timer()
horloge.connect(document)
affichage.moteur.setAnimationLoop((instant) => {
  horloge.update(instant)
  if (enJeu) {
    // Pas fixe, comme dans le jeu : la partie avance par pas entiers, quel que soit le rythme des images.
    const { pas, reste: suite } = pasAJouer(reste, horloge.getDelta())
    reste = suite
    for (let n = 0; n < pas; n++) {
      avant = { joueur: partie.etat.joueur, ennemis: partie.etat.ennemis }
      const { enMain, portees } = partie.etat.arme
      partie.avancer({ ...commandesEchantillon(tenues), ...souris, ...vue, tir: souris.tir || clicEnAttente, prendre: molette ? rangDeMolette(enMain, portees.length, molette) : null })
      clicEnAttente = false
      molette = 0
      for (const evenement of partie.etat.evenements) {
        if (evenement.type === 'impact') affichage.marquer(evenement.point)
        const arme = armeEnMain()
        if (evenement.type === 'tir' && estSonore(arme)) son.tir(enregistrement(reglages.sons, arme))
      }
    }
  }
  afficherEtat()
  affichage.dessiner(avant, partie.etat, reste / PAS, vue)
})

afficherEtat()
bouton.textContent = 'Cliquer pour entrer'
bouton.disabled = false
