// L'échantillon de style (E3) dans le navigateur : une page à part, qui fait tourner le moteur de la partie dans le coin de rue
// et le montre dans le traitement choisi. On s'y promène, on y tire, on n'y joue pas pour un score : ni vagues, ni achats.
import { Timer } from 'three'
import { pasAJouer } from '../jeu/horloge.ts'
import { PARTIE_DE_MESURE, compterImages } from '../jeu/mesure.ts'
import { TOUCHES, rangDeMolette, tourner, type Vue } from '../jeu/touches.ts'
import type { NomArme } from '../partie/arme.ts'
import { DIFFICULTES, sansDegat } from '../partie/difficulte.ts'
import { HAUTEUR_YEUX, PAS, creerPartie, type Partie } from '../partie/partie.ts'
import { circuitArene, creerRobot, type Robot } from '../partie/robot.ts'
import { TRAITEMENTS, creerAffichage, type Traitement } from './affichage.ts'
import { COIN, DEPARTS } from './coin.ts'
import { commandesEchantillon } from './commandes.ts'
import { creerHorde } from './goule.ts'
import { CAMERA, DUREE_MESURE, RENDU_MESURE, defile, texteMesure } from './mesure.ts'
import { textePoids, type Poids } from './poids.ts'
import { CANDIDATS, LETTRES, creerSon, enregistrement, estSonore, suivant, type Choix } from './son.ts'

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
  for (const arme of ['pistolet', 'pompe'] as const) if (Number.isInteger(retenus.sons?.[arme]) && retenus.sons[arme] >= 0 && retenus.sons[arme] < CANDIDATS[arme].length) reglages.sons[arme] = retenus.sons[arme]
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
let avant = partie.etat.joueur
let reste = 0
// Les goules suivent les ennemis de la partie, pas après pas ; chacune fait face à ce qu'elle frappe : le joueur, ou sa barricade.
const horde = creerHorde()
const suivreLaHorde = () =>
  horde.pas(partie.etat.ennemis, (ennemi) => {
    const centre = ennemi.vise ? COIN.emplacements?.[ennemi.vise]?.centre : undefined
    return centre ? { x: centre[0], z: centre[2] } : partie.etat.joueur
  })
// Un premier pas avant d'ouvrir : les goules sont dans la rue derrière le panneau, pas une rue vide.
partie.avancer({ ...commandesEchantillon(tenues), ...souris, ...vue, prendre: null })
suivreLaHorde()

// Diagnostic en lecture, pour les vérifications de l'agent dans la console.
Object.assign(globalThis, {
  echantillon: {
    get etat() { return partie.etat },
    get vue() { return vue },
    get reglages() { return reglages },
    get rendu() { return affichage.rendu },
    get son() { return son.etat },
    get goules() { return horde.goules },
    get mesure() { return mesure ? { images: mesure.images.length } : null },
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

// Souris : verrou du pointeur, comme dans le jeu (docs/recherche/bibliotheques.md, « three »).
bouton.addEventListener('click', async () => {
  // Le navigateur n'autorise le son qu'après un geste : ce clic.
  son.demarrer().catch(() => (element('avis-mesure').textContent = 'Les sons n’ont pas pu être chargés : les tirs seront muets. Recharge la page.'))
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

// Mesure des images en retard (spec E3, « Mesures ») : 30 s d'horloge, caméra fixe au fond de la ruelle, les trente goules qui
// défilent, en 1920 × 1080 quelle que soit la fenêtre, dans le traitement en cours. En dessous tourne, sans affichage, la partie
// de mesure du jeu et son robot : le coût du moteur avec trente ennemis est dans le chiffre. La promenade attend, intacte.
let mesure: { partie: Partie; robot: Robot; reste: number; images: number[] } | null = null
const resultats: Partial<Record<Traitement, string>> = {}
try {
  Object.assign(resultats, JSON.parse(localStorage.getItem('canton-echantillon-mesure') ?? '{}'))
} catch {
  // Stockage refusé ou illisible : pas de dernier résultat à montrer.
}
const afficherResultats = () => (element('resultat').textContent = (Object.keys(TRAITEMENTS) as Traitement[]).flatMap((nom) => resultats[nom] ?? []).join('\n'))
afficherResultats()

async function mesurer() {
  // Désactivé jusqu'à la fin : un second clic pendant la préparation lancerait une seconde mesure.
  element<HTMLButtonElement>('mesurer').disabled = true
  const partieDeMesure = await creerPartie(PARTIE_DE_MESURE).catch(() => null)
  if (!partieDeMesure) {
    element<HTMLButtonElement>('mesurer').disabled = false
    element('avis-mesure').textContent = 'La mesure n’a pas pu démarrer. Recharge la page et relance-la.'
    return
  }
  affichage.imposerTaille(RENDU_MESURE)
  panneau.hidden = element('jeu').hidden = true
  element('avis-mesure').textContent = ''
  mesure = { partie: partieDeMesure, robot: creerRobot(circuitArene), reste: 0, images: [] }
}

/** Fin de la mesure : avec son résultat, ou sans (annulée). */
function finirMesure(texte: string | null) {
  if (!mesure) return
  mesure.partie.liberer()
  mesure = null
  element<HTMLButtonElement>('mesurer').disabled = false
  affichage.imposerTaille(null)
  panneau.hidden = element('jeu').hidden = false
  element('bandeau').textContent = ''
  if (texte === null) {
    element('avis-mesure').textContent = 'Mesure annulée : l’onglet a été caché. Relance-la sans changer d’onglet.'
    return
  }
  resultats[reglages.traitement] = texte
  afficherResultats()
  try {
    localStorage.setItem('canton-echantillon-mesure', JSON.stringify(resultats))
  } catch {
    // Stockage refusé : le résultat reste à l'écran jusqu'au rechargement de la page.
  }
}
element('mesurer').addEventListener('click', mesurer)
// Un onglet caché ne reçoit plus d'images : la mesure serait faussée, elle est annulée.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) finirMesure(null)
})

// Le poids de l'échantillon, écrit par sa construction (absent quand la page tourne sans avoir été construite).
fetch('poids.json')
  .then(async (reponse) => (reponse.ok ? (element('poids').textContent = textePoids((await reponse.json()) as Poids)) : null))
  .catch(() => {})

const horloge = new Timer()
horloge.connect(document)
affichage.moteur.setAnimationLoop((instant) => {
  horloge.update(instant)
  const dt = horloge.getDelta()
  if (mesure) {
    mesure.images.push(instant)
    const { pas, reste: suite } = pasAJouer(mesure.reste, dt)
    mesure.reste = suite
    for (let n = 0; n < pas; n++) mesure.partie.avancer(mesure.robot.commandes(mesure.partie.etat))
    const ecoule = instant - mesure.images[0]!
    element('bandeau').textContent = `Mesure du traitement ${reglages.traitement} : ${Math.floor(ecoule / 1000)} s sur 30 — ne change pas d’onglet`
    element('signal').hidden = true
    affichage.dessiner({ oeil: CAMERA, vue: { lacet: 0, tangage: 0 }, goules: defile(ecoule / 1000), part: 1, dt, arme: null })
    if (ecoule >= DUREE_MESURE) finirMesure(texteMesure(reglages.traitement, compterImages(mesure.images), affichage.carte, new Date()))
    return
  }
  let joues = 0
  if (enJeu) {
    // Pas fixe, comme dans le jeu : la partie avance par pas entiers, quel que soit le rythme des images.
    const { pas, reste: suite } = pasAJouer(reste, dt)
    reste = suite
    joues = pas
    for (let n = 0; n < pas; n++) {
      avant = partie.etat.joueur
      const { enMain, portees } = partie.etat.arme
      partie.avancer({ ...commandesEchantillon(tenues), ...souris, ...vue, tir: souris.tir || clicEnAttente, prendre: molette ? rangDeMolette(enMain, portees.length, molette) : null })
      clicEnAttente = false
      molette = 0
      suivreLaHorde()
      for (const evenement of partie.etat.evenements) {
        if (evenement.type === 'impact') affichage.marquer(evenement.point)
        const arme = armeEnMain()
        if (evenement.type === 'tir' && estSonore(arme)) son.tir(enregistrement(reglages.sons, arme))
      }
    }
  }
  afficherEtat()
  const part = reste / PAS
  const { joueur } = partie.etat
  const entre = (a: number, b: number) => a + (b - a) * part
  affichage.dessiner({
    oeil: { x: entre(avant.x, joueur.x), y: entre(avant.pieds, joueur.pieds) + HAUTEUR_YEUX, z: entre(avant.z, joueur.z) },
    vue,
    goules: horde.goules,
    part,
    // En pause, les goules se figent avec la partie.
    dt: enJeu ? Math.min(dt, (joues + 1) * PAS) : 0,
    arme: partie.etat.arme,
  })
})

afficherEtat()
bouton.textContent = 'Cliquer pour entrer'
bouton.disabled = false
