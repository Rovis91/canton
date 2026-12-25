// Le jeu dans le navigateur : donne les commandes du clavier et de la souris à la partie, et l'affiche.
import { Timer } from 'three'
import { KITS_PAR_COMMANDE, type Article, type PointDAchat } from '../partie/achats.ts'
import type { NomArme } from '../partie/arme.ts'
import { DECORS, DECOR_DU_JEU } from '../partie/decors.ts'
import type { NomDifficulte } from '../partie/difficulte.ts'
import { PAS, creerPartie, type Etat, type EtatArticle, type Partie } from '../partie/partie.ts'
import { creerRobot, type Robot } from '../partie/robot.ts'
import { ROBOTS, creerRobotJoueur, type RobotJoueur } from '../partie/robots.ts'
import { creerAffichage } from './affichage.ts'
import { pasAJouer, sousGarde } from './horloge.ts'
import { journalDuJeu, lireJournaux, rangerJournal, type Images } from './journaux.ts'
import { RETARD_MS, compterImages, partieDeMesure, texteMesure } from './mesure.ts'
import { creerSon } from './son.ts'
import { CHIFFRES, TOUCHES, commandeChiffre, commandesClavier, rangDeMolette, tourner, type Vue } from './touches.ts'

/** Le décor où le jeu se joue, et ses préréglages de difficulté. */
const { decor, difficultes: DIFFICULTES } = DECORS[DECOR_DU_JEU]
const DANS = decor.aLEcran?.dans ?? decor.nom ?? 'le décor'
const element = <T extends HTMLElement>(id: string) => document.querySelector<T>(`#${id}`)!
const canvas = element<HTMLCanvasElement>('scene')
const panneau = element('panneau')
const bouton = element<HTMLButtonElement>('jouer')
const curseur = element<HTMLInputElement>('sensibilite')
const choix = element<HTMLFieldSetElement>('difficulte')

// `?robot` dans l'adresse : le robot joue le circuit du décor, vu par ses yeux, sans la souris. `?robot=econome`, `campeur`
// ou `coureur` : ce robot joue une partie entière, celle de graine 1, jusqu'à l'écran de fin. `&vitesse=8` (ou `?robot=8` pour
// le circuit) le fait jouer huit fois plus vite, pour les vérifications de l'agent.
const parametres = new URLSearchParams(location.search)
const parametreRobot = parametres.get('robot')
const nomRobot = ROBOTS.find((nom) => nom === parametreRobot) ?? null
const vitesse = Math.max(1, Number(parametres.get('vitesse') ?? parametreRobot) || 1)
const robot = parametreRobot === null || nomRobot ? null : creerRobot(decor.circuit)
/** Le robot qui joue la partie en cours à la place du joueur, quand l'adresse en nomme un. */
let robotJoueur: RobotJoueur | null = null

// Réglages retenus d'une fois sur l'autre dans le navigateur ; au premier lancement, la difficulté B.
const reglages: { sensibilite: number; difficulte: NomDifficulte } = { sensibilite: 1, difficulte: 'B' }
try {
  // Seules les valeurs attendues sont reprises : une valeur abîmée dans le navigateur ne doit pas bloquer le jeu.
  const retenus = JSON.parse(localStorage.getItem('canton') ?? '{}') ?? {}
  if (Number.isFinite(retenus.sensibilite)) reglages.sensibilite = retenus.sensibilite
  if (Object.hasOwn(DIFFICULTES, String(retenus.difficulte))) reglages.difficulte = retenus.difficulte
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

// Le numéro de version, posé à la construction par `vite.config.ts` : l'empreinte courte du commit construit.
declare const VERSION_DU_JEU: string
element('version').textContent = VERSION_DU_JEU
const stockage = () => localStorage
/** Les journaux des dernières parties : en mémoire, d'où ils s'exportent, et recopiés dans le navigateur s'il veut bien. */
let journaux = lireJournaux(stockage)
/** Les images de la partie en cours, par vague de son journal, et l'instant de la précédente : null quand on ne joue pas. */
let images: Images[] = []
let imagePrecedente: number | null = null

/** La graine de la partie en cours : tirée ici à chaque partie, jamais par la partie. */
let graine = 0
/**
 * Une partie à la difficulté retenue, avec ce que son journal recopie : son rang dans ce navigateur, sa date, la version.
 * Le robot du circuit, que des ennemis barreraient, parcourt le décor sans vagues.
 */
async function creerLaPartie() {
  // La partie d'un robot prend la graine 1 : elle se compare à celle de la simulation.
  graine = nomRobot ? 1 : Math.floor(Math.random() * 2 ** 32)
  robotJoueur?.liberer()
  robotJoueur = nomRobot && (await creerRobotJoueur(nomRobot, DIFFICULTES[reglages.difficulte], graine, decor))
  const identite = { rang: (journaux.at(-1)?.rang ?? 0) + 1, date: new Date().toISOString(), version: VERSION_DU_JEU }
  return creerPartie(robot ? { decor, ennemis: [] } : { decor, graine, difficulte: DIFFICULTES[reglages.difficulte], ...identite })
}

// Si le jeu ne peut pas démarrer (pas de WebGL, fichier manquant), l'écran le dit au lieu de rester muet.
const [premiere, affichage] = await Promise.all([creerLaPartie(), creerAffichage(canvas, decor)]).catch((erreur: unknown) => {
  element('sous-titre').textContent = `Le jeu n’a pas pu démarrer. À rapporter tel quel : ${erreur instanceof Error ? erreur.message : String(erreur)}`
  bouton.textContent = 'Indisponible'
  throw erreur
})
let partie = premiere
/** Faux le temps de préparer une nouvelle partie : l'ancienne est déjà libérée et ne s'avance plus. */
let prete = true
/** La boucle des images s'est arrêtée sur une erreur : plus aucune commande ne se réactive. */
let arrete = false
const son = creerSon()

// Diagnostic en lecture, pour les vérifications de l'agent dans la console (spec E1, « Diagnostic »).
const diagnostic = {
  get etat() { return partie.etat },
  get graine() { return graine },
  get reglages() { return reglages },
  get son() { return son.etat },
  get vue() { return vue },
  get mesure() { return mesure && { images: mesure.images.length, etat: mesure.partie.etat } },
  get journaux() { return journaux },
  robot,
}
Object.assign(globalThis, { canton: diagnostic })

const tenues = new Set<string>()
const souris = { tir: false, viser: false }
/** Un clic de tir attend son pas : relâché avant le pas suivant, il compte quand même. De même une touche chiffre (son rang) et un cran de molette (son sens). */
let clicEnAttente = false
let chiffre: number | null = null
let molette = 0
let vue: Vue = { lacet: 0, tangage: 0 }
let enJeu = false
let avant = { joueur: partie.etat.joueur, ennemis: partie.etat.ennemis }
let reste = 0
/** Le dernier message (vague qui commence, prime reçue, achat fait ou refusé), montré jusqu'à ce pas de la partie. */
let message = { texte: '', fin: 0 }
const PAS_DE_MESSAGE = 3 * 60

// Ce que l'écran écrit pour les armes, les articles et leur état dans la liste d'un point d'achat.
const NOMS: Record<NomArme | Article, string> = {
  pistolet: 'Pistolet',
  chasse: 'Fusil de chasse',
  assaut: 'Fusil d’assaut',
  munitions: 'Munitions',
  soins: 'Soins',
  armure: 'Armure',
  mainsSures: 'Mains sûres',
  cuirEpais: 'Cuir épais',
  bricoleur: 'Bricoleur',
  kit: 'Kit de barricade',
}
const EFFETS: Partial<Record<Article, string>> = {
  munitions: 'remplit la réserve de chaque arme',
  soins: 'rend toute la vie',
  armure: 'armure complète',
  mainsSures: 'recharger plus vite',
  cuirEpais: 'vie maximale plus haute',
  bricoleur: 'barricades moins chères',
  kit: 'à poser dans un cadre orange',
}
const POINTS: Record<PointDAchat, string> = { armurerie: 'Armurerie', infirmerie: 'Infirmerie', panier: 'Panier' }
// Les emplacements de barricade, et ce que l'invite dit quand le geste est refusé.
const REFUS_DE_POSE = { vague: 'entre les vagues seulement', dedans: 'Recule pour poser', tropCher: 'pas assez d’argent', sansKit: 'il te faut un kit, à commander au panier' }
const emplacementALEcran = (nom: string) => decor.aLEcran?.emplacements[nom] ?? nom
const ETATS: Record<EtatArticle, string> = { disponible: '', possede: ' — possédé', plein: ' — déjà au maximum', tropCher: ' — trop cher', inscrit: '' }
/** Les articles d'une commande, comptés : « Fusil de chasse, Kit de barricade × 2 ». */
const enListe = (articles: Article[]) => [...new Set(articles)].map((nom) => `${NOMS[nom]}${articles.filter((a) => a === nom).length > 1 ? ` × ${articles.filter((a) => a === nom).length}` : ''}`).join(', ')
/** Ce que l'écran dit de l'état d'un article ; les munitions sans arme payante ont leur phrase. */
const etatALEcran = (article: Article, etat: EtatArticle) => (article === 'munitions' && etat === 'plein' && !partie.etat.arme.portees[1] ? ' — aucune arme achetée' : ETATS[etat])
/** Une ligne du papier du panier : ce qui est inscrit se voit, et sa touche le raye quand on ne peut plus en ajouter. */
const ligneDuPapier = (a: NonNullable<Etat['liste']>['articles'][number]) =>
  `${a.inscrits ? `[inscrit${a.inscrits > 1 ? ` × ${a.inscrits}` : ''}] ` : ''}${NOMS[a.nom]}${EFFETS[a.nom] ? ` (${EFFETS[a.nom]})` : ''} — ${a.prix}${a.etat === 'inscrit' ? (a.inscrits > 1 ? ' — la touche les raye tous' : ' — la touche le raye') : a.nom === 'munitions' && a.etat === 'plein' ? ' — il te faut déjà une arme achetée en main (une arme commandée arrive pleine)' : a.inscrits && a.nom === 'kit' ? ` — la touche en ajoute un (${KITS_PAR_COMMANDE} au plus), puis les raye tous` : etatALEcran(a.nom, a.etat)}`

// Le panneau : écran de départ avant le premier pas, écran de fin quand la partie est finie, panneau de pause entre les deux.
function afficherPanneau() {
  const { pas, finie, vague, compteurs } = partie.etat
  const secondes = Math.floor(pas * PAS)
  element('sous-titre').textContent = finie ? 'Partie finie' : pas === 0 ? (decor.aLEcran?.titre ?? '') : 'Pause'
  bouton.textContent = finie ? 'Rejouer' : pas === 0 ? 'Cliquer pour jouer' : 'Reprendre'
  element('bilan').textContent = finie ? `Vague atteinte : ${vague} — Durée : ${Math.floor(secondes / 60)} min ${secondes % 60} s` : ''
  element('temps').textContent = pas === 0 ? '' : `Temps joué : ${secondes} s — Replacements : ${compteurs.replacements} — Retours au départ : ${compteurs.sorties}`
  garder(false)
}

/**
 * Range le journal de la partie en cours, dès qu'elle a été jouée, avec ceux des parties précédentes. Le panneau le fait à
 * chaque fois qu'il s'affiche (pause, mort) : ce qui s'exporte de là est à jour, et une partie quittée en pause n'est pas perdue.
 */
function garder(relance: boolean) {
  if (prete && !robot && !nomRobot && partie.etat.pas > 0) journaux = rangerJournal(journaux, journalDuJeu(partie.etat.journal, images, relance), stockage)
  element('exporter').hidden = journaux.length === 0
}

/** Une nouvelle partie, à la difficulté retenue, avec une nouvelle graine. L'ancienne est libérée d'abord : le groupe de navigation du décor ne sert qu'une partie à la fois. */
async function recommencer() {
  prete = false
  choix.disabled = bouton.disabled = true
  partie.liberer()
  partie = await creerLaPartie()
  images = []
  avant = { joueur: partie.etat.joueur, ennemis: partie.etat.ennemis }
  reste = 0
  message = { texte: '', fin: 0 }
  choix.disabled = bouton.disabled = arrete
  prete = true
  afficherPanneau()
}

// Difficulté : en changer commence une nouvelle partie.
for (const [lettre, { nom }] of Object.entries(DIFFICULTES) as [NomDifficulte, { nom: string }][]) {
  const bascule = Object.assign(document.createElement('input'), { type: 'radio', name: 'difficulte', value: lettre, checked: lettre === reglages.difficulte })
  bascule.addEventListener('change', () => {
    reglages.difficulte = lettre
    retenir()
    void recommencer()
  })
  const etiquette = document.createElement('label')
  etiquette.append(bascule, ` ${lettre} — ${nom}`)
  choix.append(etiquette)
}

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
bouton.addEventListener('click', () => {
  // La souris d'abord, dans le clic ; « Rejouer » prépare ensuite la nouvelle partie, même difficulté, nouvelle graine.
  // Un robot joue sans la souris.
  if (!nomRobot) void capturerSouris()
  if (!partie.etat.finie) return
  // Le journal de la partie finie note qu'elle a été suivie d'une relance.
  garder(true)
  void recommencer()
})

// « Exporter le journal » : le fichier JSON est fabriqué dans la page et proposé en téléchargement, sans serveur ni envoi
// (docs/recherche/hebergement.md § 5). L'adresse du fichier précédent n'est libérée qu'à l'export suivant.
let fichier = ''
element('exporter').addEventListener('click', () => {
  URL.revokeObjectURL(fichier)
  fichier = URL.createObjectURL(new Blob([JSON.stringify(journaux)], { type: 'application/json' }))
  const lien = Object.assign(document.createElement('a'), { href: fichier, download: `canton-journal-${new Date().toISOString().slice(0, 19).replaceAll(':', '-')}.json` })
  lien.click()
})

document.addEventListener('pointerlockchange', () => {
  enJeu = document.pointerLockElement === canvas
  panneau.hidden = enJeu
  if (enJeu) return
  // Le jeu n'a plus la souris : pause, ou fin de la partie.
  tenues.clear()
  souris.tir = souris.viser = clicEnAttente = false
  molette = 0
  chiffre = null
  afficherPanneau()
})

addEventListener('keydown', (e) => {
  if (!enJeu) return
  tenues.add(e.code)
  // Une touche chiffre compte une fois par appui : elle achète ou change d'arme au pas suivant.
  if (!e.repeat) chiffre = CHIFFRES[e.code] ?? chiffre
  // Les touches du jeu ne doivent pas agir sur la page (Espace la fait défiler ou reclique un bouton) ; les autres, comme F5, restent au navigateur.
  if (TOUCHES[e.code] || e.code in CHIFFRES) e.preventDefault()
})
// La molette parcourt les armes portées : un cran vers le bas donne la suivante, vers le haut la précédente.
document.addEventListener('wheel', (e) => { if (enJeu) molette = Math.sign(e.deltaY) }, { passive: true })
addEventListener('keyup', (e) => tenues.delete(e.code))
document.addEventListener('mousemove', (e) => {
  if (enJeu) vue = tourner(vue, e.movementX, e.movementY, reglages.sensibilite)
})
// Clic gauche : tirer. Clic droit tenu : viser. En jeu, ni menu du clic droit ni boutons latéraux (page précédente).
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

if (robot) panneau.hidden = element('jeu').hidden = true

// Mesure des images en retard (spec E2, « Mesure ») : 30 s d'horloge dans le décor, où le robot du circuit parcourt la boucle au
// milieu de trente goules, vu par ses yeux, en 1920 × 1080 quelle que soit la fenêtre. Elle joue sa propre partie : celle du
// joueur attend, intacte.
const DUREE_MESURE = 30_000
const RENDU_MESURE: [number, number] = [1920, 1080]
let mesure: { partie: Partie; robot: Robot; avant: Pick<Etat, 'joueur' | 'ennemis'>; reste: number; images: number[]; jeu: [number, number]; lacet: number } | null = null
const resultat = element('resultat')
try {
  resultat.textContent = localStorage.getItem('canton-mesure') ?? ''
} catch {
  // Stockage refusé : pas de dernier résultat à montrer.
}

async function mesurer() {
  // Désactivé jusqu'à la fin : un second clic pendant la préparation lancerait une seconde mesure.
  element<HTMLButtonElement>('mesurer').disabled = true
  const jeu: [number, number] = [canvas.width, canvas.height]
  const partieMesure = await creerPartie(partieDeMesure(decor, DIFFICULTES.B))
  if (arrete) return partieMesure.liberer()
  affichage.imposerTaille(RENDU_MESURE)
  panneau.hidden = element('jeu').hidden = true
  element('avis-mesure').textContent = ''
  mesure = { partie: partieMesure, robot: creerRobot(decor.circuit), avant: partieMesure.etat, reste: 0, images: [], jeu, lacet: 0 }
}

/** Fin de la mesure : avec son résultat, ou sans (annulée). */
function finirMesure(texte: string | null) {
  if (!mesure) return
  mesure.partie.liberer()
  mesure = null
  element<HTMLButtonElement>('mesurer').disabled = arrete
  affichage.imposerTaille(null)
  panneau.hidden = element('jeu').hidden = false
  if (texte === null) {
    element('avis-mesure').textContent = 'Mesure annulée : l’onglet a été caché. Relance-la sans changer d’onglet.'
    return
  }
  resultat.textContent = texte
  try {
    localStorage.setItem('canton-mesure', texte)
  } catch {
    // Stockage refusé : le résultat reste à l'écran jusqu'au rechargement de la page.
  }
}
element('mesurer').addEventListener('click', mesurer)
// Un onglet caché ne reçoit plus d'images : la mesure serait faussée, elle est annulée.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) finirMesure(null)
})

function afficherEtat() {
  const { arme, compteurs, vie, vieMax, armure, argent, vague, moment, compteARebours, restants, signal, finie, pas, liste, invite, panier, kits } = partie.etat
  const { nom, balles, reserve } = arme.portees[arme.enMain]!
  element('signal').hidden = !signal || finie
  if (robot) {
    element('bandeau').textContent =
      `Robot — Tours : ${robot.tours} — Blocages : ${robot.blocages} — Murs traversés : ${compteurs.mursTraverses} — Retours au départ : ${compteurs.sorties}`
    return
  }
  element('bandeau').textContent = ''
  element('chargeur').textContent = `${NOMS[nom]} — ${arme.recharge > 0 ? 'rechargement…' : `${balles} / ${reserve === Infinity ? '∞' : reserve}`}`
  element('joueur').textContent = `Vie ${Math.ceil(vie)} / ${vieMax} — Armure ${Math.ceil(armure)} — Argent ${argent}${decor.pointsDAchat?.panier ? ` — Kits ${kits}` : ''}`
  // La liste du point d'achat où se tient le joueur : chaque article avec sa touche, son prix et son état.
  element('achats').textContent = liste
    ? liste.point === 'panier'
      ? ['Panier — ta commande part quand la vague commence et revient à l’intermède suivant', ...liste.articles.map((a, rang) => `${rang + 1}  ${ligneDuPapier(a)}`)].join('\n')
      : [`${POINTS[liste.point]} — une touche pour acheter`, ...liste.articles.map((a, rang) => `${rang + 1}  ${NOMS[a.nom]}${EFFETS[a.nom] ? ` (${EFFETS[a.nom]})` : ''} — ${a.prix}${etatALEcran(a.nom, a.etat)}`)].join('\n')
    : // Loin du panier : où en est la commande.
      panier.arrivee.length
      ? `Au pied de la grue, ta livraison t’attend : ${enListe(panier.arrivee)}`
      : panier.enRoute.length
        ? `Commandé, livré après cette vague : ${enListe(panier.enRoute)}`
        : panier.papier.length
          ? `Sur ton papier, part avec la prochaine vague : ${enListe(panier.papier.map((a) => a.nom))}`
          : ''
  // Devant un emplacement : ce qu'on peut y faire, le prix, et ce qui l'empêche ; pendant le geste, sa part faite.
  const geste = invite ? `${invite.action === 'poser' ? 'Poser' : 'Réparer'} la barricade — ${decor.pointsDAchat?.panier ? 'un kit' : invite.prix}` : ''
  element('invite').textContent = !invite
    ? ''
    : invite.refus === 'dedans'
      ? REFUS_DE_POSE.dedans
      : invite.refus
        ? `${geste} — ${REFUS_DE_POSE[invite.refus]}`
        : invite.geste > 0
          ? `${geste} — ${Math.round(invite.geste * 100)} %`
          : `E tenue : ${geste[0]!.toLowerCase()}${geste.slice(1)}`
  element('vague').textContent =
    moment === 'vague' ? `Vague ${vague} — Ennemis restants : ${restants}` : `Intermède : ${Math.ceil(compteARebours * PAS)} s — F tenue : lancer la vague ${vague + 1}`
  element('message').textContent = pas < message.fin ? message.texte : ''
}

const horloge = new Timer()
horloge.connect(document)
function image(instant: number) {
  horloge.update(instant)
  if (mesure) {
    mesure.images.push(instant)
    const { pas, reste: suite } = pasAJouer(mesure.reste, horloge.getDelta())
    mesure.reste = suite
    for (let n = 0; n < pas; n++) {
      mesure.avant = { joueur: mesure.partie.etat.joueur, ennemis: mesure.partie.etat.ennemis }
      const commandes = mesure.robot.commandes(mesure.partie.etat)
      mesure.lacet = commandes.lacet
      mesure.partie.avancer(commandes)
    }
    const ecoule = instant - mesure.images[0]!
    element('bandeau').textContent = `Mesure en cours : ${Math.floor(ecoule / 1000)} s sur 30 — ne change pas d’onglet`
    element('signal').hidden = true
    affichage.dessiner(mesure.avant, mesure.partie.etat, mesure.reste / PAS, { lacet: mesure.lacet, tangage: 0 })
    if (ecoule >= DUREE_MESURE)
      finirMesure(texteMesure(DANS, compterImages(mesure.images), affichage.carte, RENDU_MESURE, mesure.jeu, partie.etat.pas * PAS, new Date()))
    return
  }
  if ((enJeu || robot || nomRobot) && prete) {
    // Pas fixe : la partie avance par pas entiers, quel que soit le rythme des images.
    const { pas, reste: suite } = pasAJouer(reste, horloge.getDelta(), vitesse)
    reste = suite
    for (let n = 0; n < pas && !partie.etat.finie; n++) {
      avant = { joueur: partie.etat.joueur, ennemis: partie.etat.ennemis }
      // Une touche chiffre achète tant que la liste d'un point d'achat est affichée, et sinon change d'arme, comme la molette.
      const { acheter, prendre } = commandeChiffre(chiffre, partie.etat.liste !== null)
      const commandes = robot
        ? robot.commandes(partie.etat)
        : robotJoueur
          ? robotJoueur.commandes(partie.etat)
          : { ...commandesClavier(tenues), ...souris, ...vue, tir: souris.tir || clicEnAttente, acheter, prendre: prendre ?? (molette ? rangDeMolette(partie.etat.arme.enMain, partie.etat.arme.portees.length, molette) : null) }
      clicEnAttente = false
      molette = 0
      chiffre = null
      // Le robot se regarde de ses yeux : aucune caméra fixe ne voit tout le décor par-dessus ses murs.
      if (robot) vue = { lacet: commandes.lacet, tangage: 0 }
      if (robotJoueur) vue = { lacet: commandes.lacet, tangage: commandes.tangage }
      partie.avancer(commandes)
      for (const evenement of partie.etat.evenements) {
        if (evenement.type === 'tir') son.tir()
        if (evenement.type === 'impact') affichage.marquer(evenement.point)
        // Le voile rouge : un coup reçu, ou une explosion qui blesse.
        if (evenement.type === 'coup' || (evenement.type === 'explosion' && evenement.degats > 0)) {
          // Relance l'animation même si la précédente n'est pas finie.
          element('coup').classList.remove('recu')
          void element('coup').offsetWidth
          element('coup').classList.add('recu')
        }
        if (evenement.type === 'vague') message = { texte: `Vague ${evenement.numero}`, fin: partie.etat.pas + PAS_DE_MESSAGE }
        if (evenement.type === 'prime') message = { texte: `Vague finie — prime : +${evenement.montant}`, fin: partie.etat.pas + PAS_DE_MESSAGE }
        if (evenement.type === 'rature') message = { texte: `Rayé : ${NOMS[evenement.article]} (+${evenement.prix})`, fin: partie.etat.pas + PAS_DE_MESSAGE }
        if (evenement.type === 'livraison') message = { texte: `Livraison prise : ${enListe(evenement.articles)}`, fin: partie.etat.pas + PAS_DE_MESSAGE }
        if (evenement.type === 'achat') message = { texte: `${evenement.point === 'panier' ? 'Inscrit' : 'Acheté'} : ${NOMS[evenement.article]} (−${evenement.prix})`, fin: partie.etat.pas + PAS_DE_MESSAGE }
        if (evenement.type === 'pose' || evenement.type === 'reparation')
          message = { texte: `Barricade ${evenement.type === 'pose' ? 'posée' : 'réparée'} : ${emplacementALEcran(evenement.emplacement)} (${evenement.prix ? `−${evenement.prix}` : 'un kit'})`, fin: partie.etat.pas + PAS_DE_MESSAGE }
        // La chute suit la dernière frappe dans le même pas : son message remplace « attaquée ».
        // Un cassable se nomme lui-même (« cloison des ateliers ») ; une barricade par son emplacement.
        const cassable = (evenement.type === 'frappe' || evenement.type === 'chute') && decor.cassables?.[evenement.emplacement]
        if (evenement.type === 'frappe') message = { texte: cassable ? `Attaqué : ${emplacementALEcran(evenement.emplacement)}` : `Barricade attaquée : ${emplacementALEcran(evenement.emplacement)}`, fin: partie.etat.pas + PAS_DE_MESSAGE }
        if (evenement.type === 'chute') message = { texte: cassable ? `Cassé : ${emplacementALEcran(evenement.emplacement)}` : `Barricade détruite : ${emplacementALEcran(evenement.emplacement)}`, fin: partie.etat.pas + PAS_DE_MESSAGE }
        if (evenement.type === 'allumage') message = { texte: 'Bidon allumé : écarte-toi', fin: partie.etat.pas + PAS_DE_MESSAGE }
        if (evenement.type === 'explosion') {
          affichage.souffler(evenement.point, evenement.rayon)
          message = { texte: evenement.degats ? `Bidon explosé : −${evenement.degats}` : 'Bidon explosé', fin: partie.etat.pas + PAS_DE_MESSAGE }
        }
        if (evenement.type === 'refus') message = { texte: `Refusé : ${NOMS[evenement.article]}${etatALEcran(evenement.article, evenement.raison)}`, fin: partie.etat.pas + PAS_DE_MESSAGE }
      }
    }
    // Le journal de chaque vague porte ses images, comptées et en retard : celles qui sont dessinées pendant qu'on la joue.
    const vague = (images[partie.etat.journal.vagues.length - 1] ??= { images: 0, imagesEnRetard: 0 })
    if (imagePrecedente !== null) {
      vague.images++
      if (instant - imagePrecedente > RETARD_MS) vague.imagesEnRetard++
    }
    imagePrecedente = instant
    // Mort : la partie est finie, la souris est rendue et le panneau montre l'écran de fin.
    if (partie.etat.finie && enJeu) document.exitPointerLock()
    // La partie d'un robot se regarde sans panneau, jusqu'à l'écran de fin.
    if (nomRobot && panneau.hidden !== !partie.etat.finie) {
      afficherPanneau()
      panneau.hidden = !partie.etat.finie
    }
  } else imagePrecedente = null
  afficherEtat()
  affichage.dessiner(avant, partie.etat, reste / PAS, vue)
}
// Une erreur pendant une image arrête le jeu et se dit à l'écran : sans cela l'image se fige sans un mot.
affichage.moteur.setAnimationLoop(
  sousGarde(image, (erreur) => {
    affichage.moteur.setAnimationLoop(null)
    console.error(erreur)
    document.exitPointerLock()
    // Plus rien ne relance une partie ni une mesure : la boucle des images est arrêtée.
    arrete = true
    bouton.disabled = choix.disabled = element<HTMLButtonElement>('mesurer').disabled = true
    element('bandeau').textContent = `Le jeu s’est arrêté sur une erreur : ${erreur instanceof Error ? erreur.message : String(erreur)} — recharge la page (F5) pour rejouer`
  }),
)

// L'arme, le chargeur, la vie et l'argent se lisent derrière l'écran de départ : ils sont écrits avant qu'on puisse jouer, sans attendre la première image.
afficherEtat()
bouton.disabled = false
afficherPanneau()
