// Le jeu dans le navigateur : donne les commandes du clavier et de la souris à la partie, et l'affiche.
import { Timer } from 'three'
import { type Article, type PointDAchat } from '../partie/achats.ts'
import type { NomArme } from '../partie/arme.ts'
import { DECORS, DECOR_DU_JEU } from '../partie/decors.ts'
import type { NomDifficulte } from '../partie/difficulte.ts'
import { COMMANDES_NEUTRES, PAS, creerPartie, type Etat, type EtatArticle, type Partie } from '../partie/partie.ts'
import type { Tetes } from '../partie/zones.ts'
import { creerRobot, type Robot } from '../partie/robot.ts'
import { ROBOTS, creerRobotJoueur, type RobotJoueur } from '../partie/robots.ts'
import { creerAffichage } from './affichage.ts'
import { DUREES, OUVERTURE, PHRASE_SUR_LE_CABLE, creerRemarques, departDe, descente, passer, suite, type Ouverture } from './histoire.ts'
import { pasAJouer, sousGarde } from './horloge.ts'
import { journalDuJeu, lireJournaux, rangerJournal, type Images } from './journaux.ts'
import { RETARD_MS, compterImages, creerVeille, partieDeMesure, texteMesure } from './mesure.ts'
import { chargerModules, creerAppel } from './modules.ts'
import { CHIFFRES, TOUCHES, commandeChiffre, commandeDuTicket, commandesClavier, rangDeMolette, tourner, type Vue } from './touches.ts'

/** Le décor où le jeu se joue, et ses préréglages de difficulté. */
const { decor, difficultes: DIFFICULTES } = DECORS[DECOR_DU_JEU]
const DANS = decor.aLEcran?.dans ?? decor.nom ?? 'le décor'
const element = <T extends HTMLElement>(id: string) => document.querySelector<T>(`#${id}`)!
const canvas = element<HTMLCanvasElement>('scene')
const panneau = element('panneau')
const bouton = element<HTMLButtonElement>('jouer')
const curseur = element<HTMLInputElement>('sensibilite')
const curseurVolume = element<HTMLInputElement>('volume')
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
const reglages: { sensibilite: number; volume: number; difficulte: NomDifficulte; legere: boolean } = { sensibilite: 1, volume: 0.8, difficulte: 'B', legere: false }
try {
  // Seules les valeurs attendues sont reprises : une valeur abîmée dans le navigateur ne doit pas bloquer le jeu.
  const retenus = JSON.parse(localStorage.getItem('canton') ?? '{}') ?? {}
  if (Number.isFinite(retenus.sensibilite)) reglages.sensibilite = retenus.sensibilite
  if (Number.isFinite(retenus.volume)) reglages.volume = Math.min(1, Math.max(0, retenus.volume))
  reglages.legere = retenus.legere === true
  if (Object.hasOwn(DIFFICULTES, String(retenus.difficulte))) reglages.difficulte = retenus.difficulte
} catch {
  // Réglages illisibles : on repart de ceux du premier lancement.
}
function retenir() {
  try {
    localStorage.setItem('canton', JSON.stringify({ ...reglages, legere: reglages.legere && !allegeeSeule }))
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

/**
 * L'ouverture, à la première partie de chaque visite : la phrase, puis la descente au câble. Un clic ou Espace passe à la suite.
 * Un robot n'en a pas. Null : on joue, ou elle est finie.
 */
let ouverture: Ouverture | null = parametreRobot === null && decor.tyrolienne ? { etape: 'phrase', depuis: 0 } : null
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
  return creerPartie(robot ? { decor, ennemis: [] } : { decor, graine, difficulte: DIFFICULTES[reglages.difficulte], ...identite, depart: departDe(ouverture, decor) })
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
// Le décor, les armes, les goules et le son de la V1, chacun par son module ; ce qui manque garde ses blocs.
const { modules, echecs } = await chargerModules({ scene: affichage.scene, camera: affichage.camera, moteur: affichage.moteur, decor })
for (const module of modules) if (module.remplace) affichage.remplacer(module.remplace)
const chaque = creerAppel(modules, (parts) => affichage.remplacer(parts, false))
/** Les remarques du sonneur : une fois chacune par visite. */
const remarques = creerRemarques(decor)
let remarque = ''
/** Pendant l'ouverture, la vue ne s'écarte de celle du câble que d'un coup d'œil, en radians. */
const COUP_D_OEIL = 0.6
const borner = (v: number, milieu: number) => Math.max(milieu - COUP_D_OEIL, Math.min(milieu + COUP_D_OEIL, v))
/** La descente à cette seconde, le regard du joueur ajouté à celui du câble. */
const vueDuCable = (secondes: number) => {
  const place = descente(decor.tyrolienne!, secondes, decor.gong ? { x: decor.gong.centre[0], z: decor.gong.centre[2] } : decor.depart)
  return { ...place, vue: { lacet: place.vue.lacet + vue.lacet - VUE_DU_DEPART.lacet, tangage: place.vue.tangage + vue.tangage, roulis: place.vue.roulis } }
}
/** Change d'étape ; à la fin, le joueur garde le regard qu'il avait en touchant le sol. */
const passerA = (etape: Ouverture | null) => {
  if (!etape && ouverture) {
    const { lacet, tangage } = vueDuCable(DUREES.cable).vue
    vue = { lacet, tangage }
  }
  ouverture = etape
}

// Diagnostic en lecture, pour les vérifications de l'agent dans la console (spec E1, « Diagnostic »).
const diagnostic = {
  get etat() { return partie.etat },
  get graine() { return graine },
  get reglages() { return reglages },
  get vue() { return vue },
  get mesure() { return mesure && { images: mesure.images.length, etat: mesure.partie.etat } },
  get journaux() { return journaux },
  get modules() { return { branches: modules, echecs } },
  get ouverture() { return ouverture },
  robot,
}
Object.assign(globalThis, { canton: diagnostic })

const tenues = new Set<string>()
/** Les touches enfoncées depuis le dernier pas, même déjà relâchées : une frappe plus courte qu'une image compte. */
const frappees = new Set<string>()
const souris = { tir: false, viser: false }
/** Un clic de tir attend son pas : relâché avant le pas suivant, il compte quand même. De même une touche chiffre (son rang) et un cran de molette (son sens). */
let clicEnAttente = false
/** Un clic droit, pour le ticket : il compte une fois. */
let clicDroit = false
let chiffre: number | null = null
let molette = 0
/** Au pied de la grue, on regarde le quartier, dos à l'eau. */
const VUE_DU_DEPART: Vue = { lacet: Math.PI, tangage: 0 }
let vue: Vue = VUE_DU_DEPART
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
  grenades: 'Grenades',
}
const EFFETS: Partial<Record<Article, string>> = {
  munitions: 'remplit la réserve de chaque arme',
  soins: 'rend toute la vie',
  armure: 'armure complète',
  mainsSures: 'recharger plus vite',
  cuirEpais: 'vie maximale plus haute',
  bricoleur: 'barricades moins chères',
  kit: 'à poser dans un cadre vide',
  grenades: 'deux à la fois, quatre au plus sur toi',
}
const POINTS: Record<PointDAchat, string> = { armurerie: 'Armurerie', infirmerie: 'Infirmerie', panier: 'Panier' }
// Les emplacements de barricade, et ce que l'invite dit quand le geste est refusé.
const REFUS_DE_POSE = { vague: 'entre les vagues seulement', dedans: 'Recule pour poser', tropCher: 'pas assez d’argent', sansKit: 'il te faut un kit, à commander au panier' }
const emplacementALEcran = (nom: string) => decor.aLEcran?.emplacements[nom] ?? nom
const ETATS: Record<EtatArticle, string> = { disponible: '', possede: ' — possédé', plein: ' — déjà au maximum', tropCher: ' — trop cher', inscrit: ' — pas plus à la fois', commande: ' — déjà dans le panier' }
/** Les articles d'une commande, comptés : « Fusil de chasse, Kit de barricade × 2 ». */
const enListe = (articles: Article[]) => [...new Set(articles)].map((nom) => `${NOMS[nom]}${articles.filter((a) => a === nom).length > 1 ? ` × ${articles.filter((a) => a === nom).length}` : ''}`).join(', ')
/** Ce que l'écran dit de l'état d'un article ; les munitions sans arme payante ont leur phrase. */
const etatALEcran = (article: Article, etat: EtatArticle) => (article === 'munitions' && etat === 'plein' && !partie.etat.arme.portees[1] ? ' — aucune arme achetée' : ETATS[etat])
/** Ce que le papier dit sous un article : son effet, puis ce qui empêche d'en ajouter. */
const noteDuPapier = (a: NonNullable<Etat['liste']>['articles'][number]) =>
  [EFFETS[a.nom], a.nom === 'munitions' && a.etat === 'plein' ? 'il te faut déjà une arme achetée en main ; une arme commandée arrive pleine' : etatALEcran(a.nom, a.etat).replace(' — ', '')].filter(Boolean).join(' — ')
const balise = (nom: string, texte: string, classe = '') => Object.assign(document.createElement(nom), { textContent: texte, className: classe })
/** Le papier déjà à l'écran : il n'est réécrit que s'il change. */
let papierEcrit = ''
/** La ligne du ticket que la molette a choisie. */
let choisi = 0
function ecrirePapier(liste: Etat['liste'], paye: Article[]) {
  element('achats').hidden = !liste
  const cle = JSON.stringify([liste, paye, choisi])
  if (cle === papierEcrit) return
  papierEcrit = cle
  if (!liste) return
  const panier = liste.point === 'panier'
  const lignes = document.createElement('ol')
  for (const [rang, a] of liste.articles.entries()) {
    const ligne = balise('li', '', `${a.inscrits ? 'inscrit' : a.etat === 'disponible' ? '' : 'non'}${panier && rang === choisi ? ' choisi' : ''}`)
    ligne.append(balise('kbd', String((rang + 1) % 10)), balise('span', `${NOMS[a.nom]}${a.inscrits ? ` × ${a.inscrits}` : ''}`), balise('b', String(a.prix * (a.inscrits || 1))))
    const note = noteDuPapier(a)
    // Au panier, la seule ligne choisie s'explique : le papier tient ainsi à l'écran.
    if (note && (!panier || rang === choisi)) ligne.append(balise('small', note))
    lignes.append(ligne)
  }
  element('achats').replaceChildren(
    balise('h2', panier ? 'Ta commande' : POINTS[liste.point]),
    balise('p', panier ? 'Molette : choisir. Clic gauche : ajouter. Clic droit : enlever.' : 'Une touche pour acheter.'),
    lignes,
    ...(panier ? [balise('p', `Total : ${liste.total}`, 'total'), balise('p', liste.total ? 'E : payer et mettre dans le panier.' : paye.length ? `Dans le panier : ${enListe(paye)}.` : 'La commande part quand la vague commence, et t’attend ici après.')] : []),
    balise('p', `${liste.total ? 'Il te restera' : 'Il te reste'} ${liste.reste}.`),
  )
}

// Le panneau : accueil avant le premier pas, écran de fin quand la partie est finie, pause entre les deux.
function afficherPanneau() {
  const { pas, finie, vague, compteurs } = partie.etat
  const secondes = Math.floor(pas * PAS)
  // Échap pendant l'ouverture met en pause : on n'est déjà plus à l'accueil.
  const accueil = pas === 0 && !(ouverture && (ouverture.etape === 'cable' || ouverture.depuis))
  panneau.dataset.etat = finie ? 'fin' : accueil ? 'accueil' : 'pause'
  element('sous-titre').textContent = finie
    ? 'Le quartier s’est tu.'
    : accueil
      ? 'Quand les goules approchent de l’eau, l’un de vous descend au quartier et fait du bruit, pour qu’elles viennent à lui. Aujourd’hui, c’est toi.'
      : 'Pause'
  bouton.textContent = finie ? 'Rejouer' : accueil ? 'Jouer' : 'Reprendre'
  element('abandonner').hidden = finie || accueil || nomRobot !== null
  element('bilan').textContent = finie
    ? `Vague atteinte : ${vague}\nDurée : ${Math.floor(secondes / 60)} min ${secondes % 60} s — Goules abattues : ${compteurs.tues}`
    : ''
  element('touches').hidden = finie
  element('temps').textContent = accueil ? '' : `Temps joué : ${secondes} s — Replacements : ${compteurs.replacements} — Retours au départ : ${compteurs.sorties}`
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
  vue = VUE_DU_DEPART
  affichage.nettoyer()
  chaque((module) => module.nouvellePartie?.())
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

// Volume, de 0 à 1, pour le son du jeu et ses modules.
function afficherVolume() {
  curseurVolume.value = String(reglages.volume)
  element('volume-valeur').textContent = `${Math.round(reglages.volume * 100)} %`
  chaque((module) => module.volume?.(reglages.volume))
}
curseurVolume.addEventListener('input', () => {
  reglages.volume = Number(curseurVolume.value)
  afficherVolume()
  retenir()
})
afficherVolume()

// Image allégée : moins de points, ni pluie ni lointain. Elle se met seule si le jeu saccade, tant que le joueur n'a pas choisi lui-même.
const caseLegere = element<HTMLInputElement>('legere')
const saccade = creerVeille()
let choisie = reglages.legere
/** Allégée par le jeu et non par le joueur : pour cette visite seulement, un ralentissement passager ne doit pas lui gâcher les suivantes. */
let allegeeSeule = false
function alleger(oui: boolean) {
  reglages.legere = caseLegere.checked = oui
  affichage.alleger(oui)
  import('../objets/brancher.ts').then(({ qualite }) => (qualite.reduite = oui), () => {}) // décor absent : déjà dit au chargement
}
caseLegere.addEventListener('change', () => {
  choisie = true
  allegeeSeule = false
  alleger(caseLegere.checked)
  retenir()
})
alleger(reglages.legere)

// Souris : verrou du pointeur géré ici plutôt que par PointerLockControls (docs/recherche/three.md § 5).
// https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API
async function capturerSouris() {
  // Dans le clic : le navigateur n'autorise le son qu'après un geste.
  chaque((module) => module.demarrer?.())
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

// « Recommencer la partie », depuis la pause : la partie quittée garde son journal.
element('abandonner').addEventListener('click', () => {
  void capturerSouris()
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
  chaque((module) => module.pause?.(!enJeu))
  if (enJeu) return
  // Le jeu n'a plus la souris : pause, ou fin de la partie.
  tenues.clear()
  frappees.clear()
  souris.tir = souris.viser = clicEnAttente = clicDroit = false
  molette = 0
  chiffre = null
  afficherPanneau()
})

addEventListener('keydown', (e) => {
  if (!enJeu) return
  if (ouverture) {
    if (e.code === 'Space' && !e.repeat) passerA(passer(ouverture))
    if (TOUCHES[e.code] || e.code in CHIFFRES) e.preventDefault()
    return
  }
  // Espace tenue depuis l'ouverture : elle ne compte qu'au prochain appui, sinon passer la descente ferait sauter.
  if (e.code === 'Space' && e.repeat && !tenues.has(e.code)) return e.preventDefault()
  tenues.add(e.code)
  // Tenue, la touche se répète : un appui, une grenade.
  if (!e.repeat) frappees.add(e.code)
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
  if (ouverture) vue = { lacet: borner(vue.lacet, VUE_DU_DEPART.lacet), tangage: borner(vue.tangage, 0) }
})
// Clic gauche : tirer. Clic droit tenu : viser. En jeu, ni menu du clic droit ni boutons latéraux (page précédente).
for (const type of ['mousedown', 'mouseup'] as const)
  document.addEventListener(type, (e) => {
    if (!enJeu) return
    if (ouverture) {
      if (type === 'mousedown') passerA(passer(ouverture))
      return e.preventDefault()
    }
    if (e.button === 0) souris.tir = type === 'mousedown'
    if (e.button === 0 && type === 'mousedown') clicEnAttente = true
    if (e.button === 2 && type === 'mousedown') clicDroit = true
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
  // Il a repris sa partie pendant la préparation : la mesure lui couperait l'image.
  if (enJeu) {
    element<HTMLButtonElement>('mesurer').disabled = false
    return partieMesure.liberer()
  }
  affichage.imposerTaille(RENDU_MESURE)
  panneau.hidden = element('jeu').hidden = true
  element('avis-mesure').textContent = ''
  chaque((module) => module.nouvellePartie?.())
  mesure = { partie: partieMesure, robot: creerRobot(decor.circuit), avant: partieMesure.etat, reste: 0, images: [], jeu, lacet: 0 }
}

/** Fin de la mesure : avec son résultat, ou sans (annulée). */
function finirMesure(texte: string | null) {
  if (!mesure) return
  mesure.partie.liberer()
  mesure = null
  chaque((module) => module.nouvellePartie?.())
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

/** N'écrit que ce qui change : l'écran est relu à chaque image. */
const ecrire = (id: string, texte: string) => { if (element(id).textContent !== texte) element(id).textContent = texte }
function jauge(id: string, valeur: number, max: number) {
  element(id).querySelector<HTMLElement>('b')!.style.transform = `scaleX(${Math.min(1, Math.max(0, valeur / max))})`
  const chiffre = element(id).querySelector('output')!
  if (chiffre.textContent !== String(Math.ceil(valeur))) chiffre.textContent = String(Math.ceil(valeur))
}
function afficherEtat() {
  const { arme, compteurs, vie, vieMax, armure, argent, atouts, vague, moment, compteARebours, restants, signal, finie, pas, liste, invite, panier, kits } = partie.etat
  const { nom, balles, reserve } = arme.portees[arme.enMain]!
  element('signal').hidden = !signal || finie
  element('jeu').hidden = robot !== null || ouverture !== null || !panneau.hidden
  element('ouverture').hidden = !ouverture || !enJeu
  if (robot) {
    ecrire('bandeau', `Robot — Tours : ${robot.tours} — Blocages : ${robot.blocages} — Murs traversés : ${compteurs.mursTraverses} — Retours au départ : ${compteurs.sorties}`)
    return
  }
  ecrire('bandeau', '')
  const recharge = arme.recharge > 0
  ecrire('balles', recharge ? '…' : `${balles} / ${reserve === Infinity ? '∞' : reserve}`)
  element('balles').classList.toggle('vide', !recharge && balles === 0)
  ecrire('arme', `${NOMS[nom]}${recharge ? ' — rechargement' : ''}`)
  ecrire('portees', arme.portees.length > 1 ? arme.portees.map((p, rang) => `${rang + 1} ${NOMS[p.nom]}`).join(' · ') : '')
  jauge('vie', vie, vieMax)
  element('vie').classList.toggle('basse', vie < vieMax * 0.35)
  element('armure').hidden = armure <= 0
  jauge('armure', armure, 100)
  ecrire('bourse', [`Argent ${argent}`, `Grenades ${partie.etat.reserveDeGrenades}`, kits ? `Kits ${kits}` : '', ...atouts.map((a) => NOMS[a])].filter(Boolean).join(' · '))
  // La liste du point d'achat où se tient le joueur ; loin du panier, où en est la commande.
  ecrirePapier(liste, panier.paye)
  ecrire(
    'commande',
    liste
      ? ''
      : panier.arrivee.length
        ? `Au pied de la grue, ta livraison t’attend : ${enListe(panier.arrivee)}`
        : panier.enRoute.length
          ? `Commandé, livré après cette vague : ${enListe(panier.enRoute)}`
          : panier.ticket.length
            ? `Ton ticket n’est pas payé : ${enListe(panier.ticket)}`
            : panier.paye.length
              ? `Dans le panier, part avec la prochaine vague : ${enListe(panier.paye)}`
            : '',
  )
  // Devant un emplacement : ce qu'on peut y faire, le prix, et ce qui l'empêche ; pendant le geste, sa part faite.
  const geste = invite ? `${invite.action === 'poser' ? 'Poser' : 'Réparer'} la barricade — ${decor.pointsDAchat?.panier ? 'un kit' : invite.prix}` : ''
  ecrire(
    'invite',
    !invite
      ? ''
      : invite.refus === 'dedans'
        ? REFUS_DE_POSE.dedans
        : invite.refus
          ? `${geste} — ${REFUS_DE_POSE[invite.refus]}`
          : invite.geste > 0
            ? `${geste} — ${Math.round(invite.geste * 100)} %`
            : `E tenue : ${geste[0]!.toLowerCase()}${geste.slice(1)}`,
  )
  ecrire('vague-titre', moment === 'vague' ? `Vague ${vague}` : 'Accalmie')
  ecrire('vague-detail', moment === 'vague' ? `Goules restantes : ${restants}` : `Vague ${vague + 1} dans ${Math.ceil(compteARebours * PAS)} s — frappe le gong pour l’appeler`)
  ecrire('message', pas < message.fin ? message.texte : '')
  ecrire('recit', remarque)
}

const horloge = new Timer()
horloge.connect(document)
function image(instant: number) {
  horloge.update(instant)
  /** Secondes depuis l'image d'avant, bornées comme la partie : après un gel, les modules n'avancent pas plus qu'elle. */
  const delta = Math.min(horloge.getDelta(), 0.1)
  affichage.montrerArme(mesure !== null || (ouverture === null && !affichage.coupEnCours()))
  affichage.montrerPoulie(!mesure && ouverture?.etape === 'cable' && ouverture.depuis < DUREES.glisse)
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
    const { avant, partie: { etat }, reste, lacet } = mesure
    const vueMesure = { lacet, tangage: 0 }
    affichage.dessiner(avant, etat, reste / PAS, vueMesure, () => chaque((module) => module.image?.({ avant, etat, part: reste / PAS, vue: vueMesure, ecoule: delta, mains: true })))
    if (ecoule >= DUREE_MESURE)
      finirMesure(texteMesure(DANS, compterImages(mesure.images), affichage.carte, RENDU_MESURE, mesure.jeu, partie.etat.pas * PAS, new Date()))
    return
  }
  if (ouverture) {
    // Pendant l'ouverture la partie attend : le premier intermède commence au pied de la grue.
    const ecoule = enJeu && prete ? delta : 0
    ouverture.depuis += ecoule
    const enDescente = ouverture.etape === 'cable'
    element('ouverture').classList.toggle('descente', enDescente)
    ecrire('ligne', enDescente && ouverture.depuis > PHRASE_SUR_LE_CABLE ? '' : OUVERTURE)
    const { vue: regard, ...pieds } = vueDuCable(enDescente ? ouverture.depuis : 0)
    // En pause ou à l'accueil, l'image est celle du pied du mur.
    const joueur = { ...partie.etat.joueur, ...(ouverture.depuis > 0 ? pieds : {}), auSol: false }
    if (ouverture.depuis >= DUREES[ouverture.etape]) passerA(suite(ouverture))
    afficherEtat()
    const etat = { ...partie.etat, joueur }
    const image = { avant: { joueur, ennemis: [] }, etat, part: 1, vue: regard, ecoule, mains: false }
    affichage.dessiner(image.avant, etat, 1, regard, () => chaque((module) => module.image?.(image)))
    return
  }
  const joue = (enJeu || robot !== null || nomRobot !== null) && prete
  if (joue) {
    // Pas fixe : la partie avance par pas entiers, quel que soit le rythme des images.
    const { pas, reste: suite } = pasAJouer(reste, horloge.getDelta(), vitesse)
    reste = suite
    for (let n = 0; n < pas && !partie.etat.finie; n++) {
      avant = { joueur: partie.etat.joueur, ennemis: partie.etat.ennemis }
      // Une touche chiffre achète tant que la liste d'un point d'achat est affichée, et sinon change d'arme, comme la molette.
      const { liste } = partie.etat
      const lancer = frappees.has('KeyG')
      const { acheter, prendre } = commandeChiffre(chiffre, liste !== null)
      const ticket = liste?.point === 'panier' ? commandeDuTicket(choisi, liste.articles.length, { cran: molette, chiffre, ajoute: clicEnAttente, enleve: clicDroit, paie: frappees.has('KeyE') }) : null
      if (ticket) {
        choisi = ticket.choisi
        // Un bouton encore tenu en quittant le panier ne tire pas et ne vise pas.
        souris.tir = souris.viser = false
      }
      const commandes = robot
        ? robot.commandes(partie.etat)
        : robotJoueur
          ? robotJoueur.commandes(partie.etat)
          : { ...COMMANDES_NEUTRES, ...commandesClavier(frappees.size ? new Set([...tenues, ...frappees]) : tenues), ...souris, ...vue, lancer, tir: souris.tir || clicEnAttente, acheter, prendre: prendre ?? (molette ? rangDeMolette(partie.etat.arme.enMain, partie.etat.arme.portees.length, molette) : null), ...ticket?.commandes }
      clicEnAttente = clicDroit = false
      frappees.clear()
      molette = 0
      chiffre = null
      // Le robot se regarde de ses yeux : aucune caméra fixe ne voit tout le décor par-dessus ses murs.
      if (robot) vue = { lacet: commandes.lacet, tangage: 0 }
      if (robotJoueur) vue = { lacet: commandes.lacet, tangage: commandes.tangage }
      let tetes: Tetes | undefined
      if (commandes.tir || commandes.frapper) chaque((module) => { tetes ??= module.tetes?.() })
      partie.avancer(commandes, tetes)
      remarque = remarques.avancer(partie.etat)
      chaque((module) => module.pas?.(partie.etat, vue))
      for (const evenement of partie.etat.evenements) {
        chaque((module) => module.evenement?.(evenement, partie.etat))
        if (evenement.type === 'impact') affichage.marquer(evenement.point)
        if (evenement.type === 'gong') affichage.sonner()
        if (evenement.type === 'corpsACorps') affichage.cogner()
        // Le voile rouge : un coup reçu, ou une explosion qui blesse.
        if (evenement.type === 'coup' || (evenement.type === 'explosion' && evenement.degats > 0)) {
          // Relance l'animation même si la précédente n'est pas finie.
          element('coup').classList.remove('recu')
          void element('coup').offsetWidth
          element('coup').classList.add('recu')
        }
        if (evenement.type === 'vague') message = { texte: `Vague ${evenement.numero}`, fin: partie.etat.pas + PAS_DE_MESSAGE }
        if (evenement.type === 'prime') message = { texte: `Vague finie — prime : +${evenement.montant}`, fin: partie.etat.pas + PAS_DE_MESSAGE }
        if (evenement.type === 'rature') message = { texte: `Enlevé du ticket : ${NOMS[evenement.article]}`, fin: partie.etat.pas + PAS_DE_MESSAGE }
        if (evenement.type === 'livraison') message = { texte: `Livraison prise : ${enListe(evenement.articles)}`, fin: partie.etat.pas + PAS_DE_MESSAGE }
        if (evenement.type === 'achat') message = { texte: evenement.point === 'panier' ? `Sur le ticket : ${NOMS[evenement.article]}` : `Acheté : ${NOMS[evenement.article]} (−${evenement.prix})`, fin: partie.etat.pas + PAS_DE_MESSAGE }
        if (evenement.type === 'commande') message = { texte: `Commande payée : −${evenement.total}`, fin: partie.etat.pas + PAS_DE_MESSAGE }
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
          const quoi = evenement.bidon ? 'Bidon explosé' : 'Grenade'
          if (evenement.bidon || evenement.degats) message = { texte: evenement.degats ? `${quoi} : −${evenement.degats}` : quoi, fin: partie.etat.pas + PAS_DE_MESSAGE }
        }
        if (evenement.type === 'refus') message = { texte: `Refusé : ${NOMS[evenement.article]}${etatALEcran(evenement.article, evenement.raison)}`, fin: partie.etat.pas + PAS_DE_MESSAGE }
      }
    }
    // Le journal de chaque vague porte ses images, comptées et en retard : celles qui sont dessinées pendant qu'on la joue.
    const vague = (images[partie.etat.journal.vagues.length - 1] ??= { images: 0, imagesEnRetard: 0 })
    if (imagePrecedente !== null) {
      vague.images++
      if (instant - imagePrecedente > RETARD_MS) vague.imagesEnRetard++
      if (saccade(instant - imagePrecedente) && !choisie && !nomRobot && !robot) {
        choisie = allegeeSeule = true
        alleger(true)
        message = { texte: 'Image allégée : le jeu saccadait (à régler en pause)', fin: partie.etat.pas + PAS_DE_MESSAGE }
      }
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
  const part = reste / PAS
  const ecoule = joue && !partie.etat.finie ? delta * vitesse : 0
  affichage.dessiner(avant, partie.etat, part, vue, () => chaque((module) => module.image?.({ avant, etat: partie.etat, part, vue, ecoule, mains: !affichage.coupEnCours() })))
}
// Une erreur pendant une image arrête le jeu et se dit à l'écran : sans cela l'image se fige sans un mot.
affichage.moteur.setAnimationLoop(
  sousGarde(image, (erreur) => {
    affichage.moteur.setAnimationLoop(null)
    console.error(erreur)
    document.exitPointerLock()
    // Plus rien ne relance une partie ni une mesure : la boucle des images est arrêtée.
    arrete = true
    bouton.disabled = choix.disabled = element<HTMLButtonElement>('mesurer').disabled = element<HTMLButtonElement>('abandonner').disabled = true
    element('bandeau').textContent = `Le jeu s’est arrêté sur une erreur : ${erreur instanceof Error ? erreur.message : String(erreur)} — recharge la page (F5) pour rejouer`
  }),
)

// L'arme, le chargeur, la vie et l'argent se lisent derrière l'écran de départ : ils sont écrits avant qu'on puisse jouer, sans attendre la première image.
afficherEtat()
bouton.disabled = false
afficherPanneau()
