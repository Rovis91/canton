// Le jeu dans le navigateur : donne les commandes du clavier et de la souris à la partie, et l'affiche.
import { creerMenu } from '../son/menu.ts'
import { creerMusique } from '../son/musique.ts'
import { OUVERTURE_EN_CHINOIS, traduire } from './paroles.ts'
import { DefaultLoadingManager, Timer } from 'three'
import { creerInterface, type Reglages } from '../interface/interface.ts'
import { DU_MATERIAU, NOMS, PASSAGES, fois, nombre } from '../interface/textes.ts'
import { RATION } from '../partie/lagune.ts'
import { BOURSE, type Apport } from '../partie/sanctuaire.ts'
import { ACCES } from '../partie/scelles.ts'
import { GRENADES, type Article } from '../partie/achats.ts'
import { ARMES } from '../partie/arme.ts'
import { DECORS } from '../partie/decors.ts'
import { atteintVolume } from '../partie/corpsACorps.ts'
import type { NomDifficulte } from '../partie/difficulte.ts'
import { COMMANDES_NEUTRES, PAS, creerPartie, emporter, type Etat, type Partie } from '../partie/partie.ts'
import type { RefusDePose, SorteDeKit } from '../partie/pose.ts'
import type { Tetes } from '../partie/zones.ts'
import { creerRobot, type Robot } from '../partie/robot.ts'
import { ROBOTS, creerRobotJoueur, type RobotJoueur } from '../partie/robots.ts'
import { creerAffichage } from './affichage.ts'
import { creerMarques } from './marques.ts'
import { CHUTE, aTerre, figer, tomber } from './mort.ts'
import { DUREES, OUVERTURE, PHRASE_SUR_LE_CABLE, departDe, descente, passer, suite, type Ouverture } from './histoire.ts'
import { pasAJouer, sousGarde } from './horloge.ts'
import { journalDuJeu, lireJournaux, lireRecords, rangerJournal, rangerRecord, type Images } from './journaux.ts'
import { RETARD_MS, compterImages, creerVeille, partieDeMesure, texteMesure } from './mesure.ts'
import { chargerModules, creerAppel } from './modules.ts'
import { creerReperes, reperes, reperesDeLEquipe, reperesDuTemple } from './reperes.ts'
import { frapperALaPorte, lireEquipee, nouveauJeton, ouvrirSalon, rangerEquipee, rejoindreSalon, type Equipee } from '../reseau/salon.ts'
import { lireCode, nouveauCode } from '../reseau/liaison.ts'
import { creerInvite, creerSolides } from '../reseau/invite.ts'
import { nomPropre } from '../reseau/messages.ts'
import { aRelever } from '../partie/equipe.ts'
import { DE_QUOI_COMMENCER, ENTRER, NIVEAUX, adresseDe, arriver, equipementDArrivee, gagnerLeFusil, niveauDemande, rangerArrivee } from './niveaux.ts'
import { CHIFFRES, TOUCHES, commandeChiffre, commandesClavier, kitSuivant, lacetDePose, rangDeMolette, tourner, type Vue } from './touches.ts'

const parametres = new URLSearchParams(location.search)
/** Le niveau de cette page : son décor et ses préréglages de difficulté. */
const niveau = niveauDemande(parametres)
const { decor, difficultes: DIFFICULTES } = DECORS[niveau.decor]
const DANS = decor.aLEcran?.dans ?? decor.nom ?? 'le décor'
const element = <T extends HTMLElement>(id: string) => document.querySelector<T>(`#${id}`)!
const canvas = element<HTMLCanvasElement>('scene')
// `?robot` dans l'adresse : le robot joue le circuit du décor, vu par ses yeux, sans la souris. `?robot=econome`, `campeur`
// ou `coureur` : ce robot joue une partie entière, celle de graine 1, jusqu'à l'écran de fin. `&vitesse=8` (ou `?robot=8` pour
// le circuit) le fait jouer huit fois plus vite, pour les vérifications de l'agent.
const parametreRobot = parametres.get('robot')
const nomRobot = ROBOTS.find((nom) => nom === parametreRobot) ?? null
const vitesse = Math.max(1, Number(parametres.get('vitesse') ?? parametreRobot) || 1)
const robot = parametreRobot === null || nomRobot ? null : creerRobot(decor.circuit)
/** Le robot qui joue la partie en cours à la place du joueur, quand l'adresse en nomme un. */
let robotJoueur: RobotJoueur | null = null

// À plusieurs (#124) : le salon ouvert ou rejoint à l'accueil suit ses joueurs d'un niveau au suivant, dans cet onglet.
const onglet = () => sessionStorage
const equipee: Equipee | null = parametreRobot === null && parametres.has(ENTRER) ? lireEquipee(onglet) : null
const [hoteIci, inviteIci] = [equipee?.role === 'hote', equipee?.role === 'invite']

// Réglages retenus d'une fois sur l'autre dans le navigateur ; au premier lancement, la difficulté B.
const reglages: Reglages & { difficulte: NomDifficulte } = { sensibilite: 1, volume: 0.8, difficulte: 'B', legere: false }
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
/** Un invité joue à la difficulté de l'hôte, et garde la sienne pour ses parties à lui. */
const sienne = reglages.difficulte
function retenir() {
  try {
    localStorage.setItem('canton', JSON.stringify({ ...reglages, ...(inviteIci && { difficulte: sienne }), legere: reglages.legere && !allegeeSeule }))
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
const records = lireRecords(stockage)
/** Les images de la partie en cours, par vague de son journal, et l'instant de la précédente : null quand on ne joue pas. */
let images: Images[] = []
let imagePrecedente: number | null = null

/**
 * L'ouverture, à la première partie de chaque visite : la phrase, puis la descente au câble. Un clic ou Espace passe à la suite.
 * Un robot n'en a pas, une équipe non plus : personne n'attend l'autre. Null : on joue, ou elle est finie.
 */
let ouverture: Ouverture | null = parametreRobot === null && !equipee && decor.tyrolienne ? { etape: 'phrase', depuis: 0 } : null
/** La graine de la partie en cours : tirée ici à chaque partie, jamais par la partie. */
let graine = 0
/**
 * Une partie à la difficulté retenue, avec ce que son journal recopie : son rang dans ce navigateur, sa date, la version.
 * Le robot du circuit, que des ennemis barreraient, parcourt le décor sans vagues.
 */
async function creerLaPartie() {
  // La partie d'un robot prend la graine 1 et le quartier tout ouvert, pistolet en main : elle se compare à celle de la simulation.
  graine = nomRobot ? 1 : Math.floor(Math.random() * 2 ** 32)
  robotJoueur?.liberer()
  robotJoueur = nomRobot && (await creerRobotJoueur(nomRobot, DIFFICULTES[reglages.difficulte], graine, decor))
  const identite = { rang: (journaux.at(-1)?.rang ?? 0) + 1, date: new Date().toISOString(), version: VERSION_DU_JEU }
  return creerPartie(robot ? { decor, ennemis: [] } : { decor, graine, difficulte: DIFFICULTES[reglages.difficulte], ...identite, depart: departDe(ouverture, decor), ...(nomRobot ? { ouvert: true as const } : { sortie: true }), ...(niveau.numero !== 1 && { equipement: equipementDArrivee(stockage, niveau.numero) }) })
}

/** Un niveau en charge au moins autant : la barre ne se croit pas pleine après les premiers. */
const FICHIERS_AU_MOINS = 20
/** Le décor et les modules sont chargés : un réglage changé avant attend la fin du chargement. */
let charge = false
/** Allégée par le jeu et non par le joueur : pour cette visite seulement, un ralentissement passager ne doit pas lui gâcher les suivantes. */
let allegeeSeule = false
/** Le niveau de cette page est choisi. */
let choix = () => {}
/** Les menus ont leur son à eux, dès l'ouverture de la page. */
const [menuSonore, musique] = [creerMenu(), creerMusique()]
function volumeDesMenus() {
  menuSonore.volume(reglages.volume)
  musique.volume(reglages.volume)
}
volumeDesMenus()
/** La dernière demande de la souris : « Rejouer » attend sa réponse, sinon l'accueil passerait un instant. */
let capture = Promise.resolve()
const CLE_NOM = 'canton-nom'
const nomRetenu = () => {
  try {
    return localStorage.getItem(CLE_NOM) ?? ''
  } catch {
    return ''
  }
}
function retenirLeNom(nom: string) {
  try {
    localStorage.setItem(CLE_NOM, nom)
  } catch {
    // Stockage refusé : il le retapera.
  }
}
/** Recharge la page sur ce niveau, avec cette équipe. */
function partirAvec(nouvelle: Equipee, numero: 1 | 2 | 3) {
  if (!rangerEquipee(onglet, nouvelle)) return 'Ce navigateur refuse de retenir la partie : autorise le stockage du site'
  quitteEnsemble = true
  location.search = adresseDe(parametres, numero)
  return ''
}
/** La page se recharge d'elle-même : rien à demander au joueur. */
let quitteEnsemble = false
let salonDHote: ReturnType<typeof ouvrirSalon> | null = null
let salonDInvite: ReturnType<typeof rejoindreSalon> | null = null
const ihm = creerInterface(element('interface'), {
  equipe: {
    role: equipee?.role ?? null,
    nom: nomRetenu(),
    code: lireEquipee(onglet)?.role === 'invite' ? lireEquipee(onglet)!.code : '',
    creer(nom, numero) {
      retenirLeNom(nom.trim())
      partirAvec({ role: 'hote', code: nouveauCode(), nom: nomPropre(nom), jeton: nouveauJeton() }, numero)
    },
    async rejoindre(nom, tape) {
      const code = lireCode(tape)
      if (!code) return 'Un code a cinq lettres ou chiffres'
      retenirLeNom(nom.trim())
      // Le même jeton tant que l'onglet vit : il retrouve sa place, et ce qu'il portait même si les autres ont changé de niveau, donc de code.
      const deja = lireEquipee(onglet)
      const qui = { nom: nomPropre(nom), jeton: deja?.role === 'invite' ? deja.jeton : nouveauJeton() }
      const ou = await frapperALaPorte(code, VERSION_DU_JEU, qui)
      return typeof ou === 'string' ? ou : partirAvec({ role: 'invite', code, ...qui }, ou)
    },
    quitter() {
      if (charge) garder(false)
      quitteEnsemble = true
      // Un invité garde son code : il peut revenir.
      if (hoteIci) rangerEquipee(onglet, null)
      salonDInvite?.fermer()
      void Promise.resolve(salonDHote?.fermer()).then(() => setTimeout(() => (location.search = `?${parametres}`), 350))
    },
  },
  reglages,
  niveau,
  niveaux: NIVEAUX,
  charger: () => choix(),
  changerDeNiveau(numero) {
    if (charge) garder(false)
    if (hoteIci && salonDHote) {
      // Un code neuf : le service garde l'ancien un moment après la fermeture de la page.
      const code = nouveauCode()
      salonDHote.hote.changerDeNiveau(numero, code)
      // Qui a manqué ce niveau garde ce qu'il portait avant.
      setTimeout(() => partirAvec({ ...equipee!, code, equipements: { ...equipee!.equipements, ...equipements } }, numero), 400)
      return
    }
    location.search = adresseDe(parametres, numero)
  },
  difficultes: DIFFICULTES,
  regler,
  outils: element('outils'),
  jouer() {
    // La souris d'abord, dans le geste ; « Rejouer » prépare ensuite la nouvelle partie, même difficulté, nouvelle graine.
    // Un robot joue sans la souris.
    if (!nomRobot) capture = capturerSouris()
    if (invite) {
      if (invite.entree) return
      invite.entrer()
      return remettre()
    }
    if (!partie.etat.finie) return
    // Le journal de la partie finie note qu'elle a été suivie d'une relance.
    garder(true)
    void recommencer()
  },
  // La partie quittée garde son journal et son score ; quittée pendant l'ouverture, elle la reprend au début.
  quitter() {
    garder(true)
    marquerLeRecord()
    if (ouverture) ouverture = { etape: 'phrase', depuis: 0 }
    void recommencer()
  },
  tenirLaSouris: (oui, parEchap) => void (!oui ? document.exitPointerLock() : parEchap ? reprendreApresEchap() : capturerSouris()),
  bruit: menuSonore.bruit,
  ecran(nom) {
    menuSonore.ecran(nom)
    musique.ecran(nom)
  },
})
// Rien ne se charge tant que le niveau n'est pas choisi : l'accueil répond tout de suite (porteur, 2026-12-31).
if (!robot && !nomRobot && !parametres.has(ENTRER)) {
  ihm.menu('accueil')
  await new Promise<void>((r) => (choix = r))
}
ihm.menu(robot || nomRobot ? null : 'chargement')
ihm.pret(false)
// Chaque fichier du décor compte dans la barre ; le reste, jusqu'à « Commencer », ce sont les pièces qui se préparent.
DefaultLoadingManager.onProgress = (_, faits, total) => ihm.avancer((0.85 * faits) / Math.max(total, FICHIERS_AU_MOINS))
// Rechargée, la page revient à l'accueil.
if (parametres.has(ENTRER)) {
  parametres.delete(ENTRER)
  history.replaceState(null, '', `?${parametres}`)
}

// Si le jeu ne peut pas démarrer (pas de WebGL, fichier manquant), l'écran le dit au lieu de rester muet.
const [premiere, affichage] = await Promise.all([creerLaPartie(), creerAffichage(canvas, decor)]).catch((erreur: unknown) => {
  element('bandeau').textContent = `Le jeu n’a pas pu démarrer. À rapporter tel quel : ${erreur instanceof Error ? erreur.message : String(erreur)}`
  ihm.pret(false, 'Indisponible')
  throw erreur
})
/** Chez un invité, la partie de l'hôte, vue de sa place : elle s'avance et se lit comme une vraie. */
const invite = inviteIci ? creerInvite(await creerSolides(decor), premiere.etat) : null
if (invite) premiere.liberer()
let partie: Pick<Partie, 'etat' | 'avancer' | 'liberer'> = invite ?? premiere
/** Faux le temps de préparer une nouvelle partie : l'ancienne est déjà libérée et ne s'avance plus. */
let prete = true
/** La boucle des images s'est arrêtée sur une erreur : plus aucune commande ne se réactive. */
let arrete = false
// Le décor, les armes, les goules et le son de la V1, chacun par son module ; ce qui manque garde ses blocs.
const { modules, echecs } = await chargerModules({ scene: affichage.scene, camera: affichage.camera, moteur: affichage.moteur, decor, equipe: equipee !== null })
for (const module of modules) if (module.remplace) affichage.remplacer(module.remplace)
const chaque = creerAppel(modules, (parts) => affichage.remplacer(parts, false))
/** Pendant l'ouverture, la vue ne s'écarte de celle du câble que d'un coup d'œil, en radians. */
const COUP_D_OEIL = 0.6
const borner = (v: number, milieu: number) => Math.max(milieu - COUP_D_OEIL, Math.min(milieu + COUP_D_OEIL, v))
/** La descente à cette seconde, le regard du joueur ajouté à celui du câble. */
const vueDuCable = (secondes: number) => {
  const place = descente(decor.tyrolienne!, secondes, decor.depart)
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
  get equipee() { return equipee },
  get salon() { return salonMontre },
  get hote() { return salonDHote?.hote },
  vueDe: (rang: number) => premiereOuSuivante.vueDe(rang),
  robot,
}
Object.assign(globalThis, { canton: diagnostic })

const tenues = new Set<string>()
/** Les touches enfoncées depuis le dernier pas, même déjà relâchées : une frappe plus courte qu'une image compte. */
const frappees = new Set<string>()
const souris = { tir: false, viser: false }
/** Un clic de tir attend son pas : relâché avant le pas suivant, il compte quand même. De même une touche chiffre (son rang) et un cran de molette (son sens). */
let clicEnAttente = false
let chiffre: number | null = null
let molette = 0
/** B sans rien à poser : le menu des pièces, jusqu'à B encore, un clic ou ce pas (porteur, 2026-12-31). */
let menuDesPieces = 0
/** La barricade en main : de combien de crans la molette l'a tournée. Null : aucune, l'arme est sortie. */
let enPose: { crans: number; sorte: SorteDeKit; /** La tourelle debout qu'il change de place ; `vue` : son aperçu est déjà venu, chez un invité il se fait attendre. */ deplace?: string; vue?: boolean } | null = null
const VUE_DU_DEPART: Vue = niveau.vueDuDepart
let vue: Vue = VUE_DU_DEPART
let enJeu = false
let avant = { joueur: partie.etat.joueur, ennemis: partie.etat.ennemis, equipiers: partie.etat.equipiers }
/** Secondes depuis la mort du joueur ; null tant qu'il vit, ou s'il a gagné. */
let mort: number | null = null
let reste = 0
/** Le dernier message (vague qui commence, prime reçue, achat fait ou refusé), montré jusqu'à ce pas de la partie. */
let message = { texte: '', fin: 0 }
const PAS_DE_MESSAGE = 3 * 60

const OU_LES_PRENDRE = `${decor.lagune ? 'achète-le au bateau' : decor.sanctuaire ? 'achète-le à la marchande' : 'commande-le au panier'}, ou fabrique-le à l’atelier`
/** Ce qui empêche de poser la pièce en main. */
const REFUS_DE_POSE: Record<RefusDePose, string> = {
  sansKit: `Il te faut un kit : ${OU_LES_PRENDRE}`,
  vide: 'Il faut un sol plat : ni meuble, ni escalier, ni bord',
  encombre: 'La place est prise',
  panier: 'Laisse la place du panier',
  atelier: 'Laisse la place devant l’atelier',
  gong: 'Laisse la place devant le gong',
  poids: 'Ce ponton ne peut pas porter plus d’objets : il coulerait',
  tourelles: `${decor.tourelles} tourelles au plus ici : change-les de place avec X`,
  escale: 'Laisse la place du bateau',
  porte: 'Laisse la porte libre',
  horsDAtteinte: 'Trop bien perchée : les goules doivent pouvoir l’atteindre',
}
const PIECES: Record<SorteDeKit, { nom: string; Nom: string; e: string }> = { barricade: { nom: 'la barricade', Nom: 'Barricade', e: 'e' }, tourelle: { nom: 'la tourelle', Nom: 'Tourelle', e: 'e' }, mine: { nom: 'la mine', Nom: 'Mine', e: 'e' }, barbele: { nom: 'les barbelés', Nom: 'Barbelés', e: 's' }, petards: { nom: 'les pétards', Nom: 'Pétards', e: 's' } }
const portes = () => ({ barricade: partie.etat.kits, tourelle: partie.etat.kitsTourelle, mine: partie.etat.kitsMine, barbele: partie.etat.kitsBarbele, petards: partie.etat.kitsPetards })
/** Les articles d'une commande, comptés : « Fusil de chasse, Kit de barricade × 2 ». */
const enListe = (articles: Article[]) => [...new Set(articles)].map((nom) => `${NOMS[nom]}${articles.filter((a) => a === nom).length > 1 ? ` × ${articles.filter((a) => a === nom).length}` : ''}`).join(', ')
/** Chez l'hôte : ce que chaque invité emporte au niveau suivant ; et la vraie partie, celle d'où il le lit. */
let equipements: Equipee['equipements'] = {}
let premiereOuSuivante: Partie = premiere
/** À plusieurs, la partie ne s'arrête pas : ni pour un menu, ni pour un onglet caché. */
const ensemble = () => (salonDHote ? salonDHote.hote.commence : (invite?.entree ?? false))
// Le menu : accueil avant le premier pas, écran de fin quand la partie est finie, pause entre les deux.
function afficherMenu() {
  const { pas, finie, victoire, vague, compteurs, score } = partie.etat
  const secondes = Math.floor(pas * PAS)
  // Il part : son équipement passe au niveau suivant ; le compagnon vivant lui laisse son fusil.
  let emporte = ''
  if (finie && victoire && inviteIci) {
    emporte = niveau.numero === 3 ? '' : 'L’hôte vous emmène au niveau suivant.'
    if (partie.etat.lagune && partie.etat.lagune.compagnon.etape !== 'mort') gagnerLeFusil(stockage)
  } else if (finie && victoire && !nomRobot) {
    // Ce que portent ses invités part avec le code du niveau suivant.
    if (hoteIci) equipements = salonDHote!.hote.equipements((rang) => arriver(emporter(premiereOuSuivante.vueDe(rang)), !!partie.etat.lagune && partie.etat.lagune.compagnon.etape !== 'mort'))
    if (niveau.numero === 1) {
      rangerArrivee(emporter(partie.etat), stockage)
      emporte = `Tout te suit, l’argent jusqu’à ${RATION.argent}.`
    } else if (partie.etat.lagune) {
      rangerArrivee(emporter(partie.etat), stockage, 3)
      emporte = `Tout te suit, l’argent jusqu’à ${BOURSE}.`
      if (partie.etat.lagune.compagnon.etape !== 'mort') {
        gagnerLeFusil(stockage)
        emporte = `Son fusil aussi, l’argent jusqu’à ${BOURSE}.`
      }
    }
  }
  // Échap pendant l'ouverture met en pause : on n'est déjà plus à l'accueil.
  const accueil = pas === 0 && !equipee && !(ouverture && (ouverture.etape === 'cable' || ouverture.depuis))
  if (finie) ihm.menu('fin', { victoire, vague, secondes, tues: compteurs.tues, score, emporte, record: marquerLeRecord() })
  else ihm.menu(accueil ? 'accueil' : 'pause')
  element('temps').textContent = accueil ? '' : `Temps joué : ${secondes} s — Replacements : ${compteurs.replacements} — Retours au départ : ${compteurs.sorties}`
  garder(false)
}

/**
 * Range le journal de la partie en cours, dès qu'elle a été jouée, avec ceux des parties précédentes. Le panneau le fait à
 * chaque fois qu'il s'affiche (pause, mort) : ce qui s'exporte de là est à jour, et une partie quittée en pause n'est pas perdue.
 */
function garder(relance: boolean) {
  if (prete && !robot && !nomRobot && !inviteIci && partie.etat.pas > 0) journaux = rangerJournal(journaux, journalDuJeu(partie.etat.journal, images, relance), stockage)
  element('exporter').hidden = journaux.length === 0
}

/** Retient le score de la partie s'il est le meilleur, et rend le record d'avant ; null pour un robot, qui n'en a pas. */
const marquerLeRecord = () => (robot || nomRobot || equipee ? null : rangerRecord(records, partie.etat.journal.difficulte + (niveau.numero > 1 ? ` (niveau ${niveau.numero})` : ''), partie.etat.score, stockage))

/** Une nouvelle partie, à la difficulté retenue, avec une nouvelle graine. L'ancienne est libérée d'abord : le groupe de navigation du décor ne sert qu'une partie à la fois. */
async function recommencer() {
  prete = false
  enPose = null
  ihm.pret(false)
  salonDHote?.hote.preparer()
  partie.liberer()
  ;[premiereOuSuivante] = await Promise.all([creerLaPartie(), capture])
  partie = premiereOuSuivante
  salonDHote?.hote.suivre(premiereOuSuivante)
  remettre()
  prete = true
  ihm.pret(!arrete)
  // « Rejouer » a déjà la souris : la partie s'enchaîne sans repasser par l'accueil.
  if (document.pointerLockElement === canvas || nomRobot) ihm.menu(null)
  else afficherMenu()
}
/** L'écran oublie la partie d'avant. */
function remettre() {
  images = []
  avant = { joueur: partie.etat.joueur, ennemis: partie.etat.ennemis, equipiers: partie.etat.equipiers }
  menuDesPieces = 0
  vue = VUE_DU_DEPART
  mort = null
  affichage.nettoyer()
  chaque((module) => module.nouvellePartie?.())
  reste = 0
  message = { texte: '', fin: 0 }
  finMontree = false
  couche = 0
  regarde = null
}

/** Un réglage changé à l'écran : il prend effet tout de suite et se retient. En changer la difficulté commence une nouvelle partie. */
function regler<Nom extends keyof Reglages>(nom: Nom, valeur: Reglages[Nom]) {
  if (!charge) {
    Object.assign(reglages, { [nom]: valeur })
    retenir()
    return volumeDesMenus()
  }
  if (nom === 'legere') {
    choisie = true
    allegeeSeule = false
    alleger(valeur as boolean)
  } else Object.assign(reglages, { [nom]: valeur })
  if (nom === 'volume') {
    chaque((module) => module.volume?.(reglages.volume))
    volumeDesMenus()
  }
  retenir()
  if (nom === 'difficulte' && !equipee) void recommencer()
}
reglages.sensibilite = Math.min(3, Math.max(0.2, reglages.sensibilite))
chaque((module) => module.volume?.(reglages.volume))

// Image allégée : moins de points, ni pluie, ni lointain, ni gravure. Elle se met seule si le jeu saccade, tant que le joueur n'a pas choisi lui-même.
const saccade = creerVeille()
let choisie = reglages.legere
function alleger(oui: boolean) {
  reglages.legere = oui
  affichage.alleger(oui)
  import('../objets/brancher.ts').then(({ qualite }) => (qualite.reduite = oui), () => {}) // décor absent : déjà dit au chargement
}
alleger(reglages.legere)

// Souris : verrou du pointeur géré ici plutôt que par PointerLockControls (docs/recherche/bibliotheques.md, « three »).
// https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API
/** L'instant où la partie continue sans la souris, après Échap sur un achat ou une pièce en main ; null : elle l'a, ou elle est en pause. */
let lachee: number | null = null
/** Un geste la reprend ; un second Échap ouvre le menu (porteur, 2026-12-31). */
function lacher() {
  if (lachee === null) setTimeout(() => { if (lachee !== null && enJeu && !ihm.ouverte && !echapTenue) void capturerSouris() }, 1400) // le délai de Chrome après Échap
  lachee ??= performance.now()
  souris.tir = souris.viser = false
}
/** L'instant où Échap a refermé un achat. */
let refermee = -Infinity
/** Tenue, Échap rendrait la souris en se relevant : on attend. */
let echapTenue = false
const REPRISE = { apres: 120, garde: 400 } // ms
/** Chrome rend la souris quand la touche Échap se relève : la reprendre avant ouvrait le menu de pause (porteur, 2026-12-31). */
function reprendreApresEchap() {
  refermee = performance.now()
  echapTenue = true
  lacher()
  addEventListener('keyup', function relevee(e) {
    if (e.code !== 'Escape') return
    removeEventListener('keyup', relevee)
    echapTenue = false
    setTimeout(() => {
      if (lachee === null || !enJeu || ihm.ouverte) return
      refermee = -Infinity
      void capturerSouris()
    }, REPRISE.apres)
  })
}
async function capturerSouris() {
  // Dans le clic : le navigateur n'autorise le son qu'après un geste.
  chaque((module) => module.demarrer?.())
  try {
    await canvas.requestPointerLock({ unadjustedMovement: true })
  } catch (erreur) {
    // Mouvement brut non pris en charge : verrou simple. Tout autre refus (juste après Échap) : le panneau reste, on reclique.
    if (erreur instanceof DOMException && erreur.name === 'NotSupportedError')
      await canvas.requestPointerLock().catch(() => {})
    // La commande vient de se refermer par Échap et le navigateur garde la souris un instant : la partie continue sans elle.
    if (enJeu && !ihm.ouverte && document.pointerLockElement !== canvas) lacher()
  }
}
// « Exporter le journal » : le fichier JSON est fabriqué dans la page et proposé en téléchargement, sans serveur ni envoi
// (docs/recherche/bibliotheques.md, « Vite »). L'adresse du fichier précédent n'est libérée qu'à l'export suivant.
let fichier = ''
element('exporter').addEventListener('click', () => {
  URL.revokeObjectURL(fichier)
  fichier = URL.createObjectURL(new Blob([JSON.stringify(journaux)], { type: 'application/json' }))
  const lien = Object.assign(document.createElement('a'), { href: fichier, download: `canton-journal-${new Date().toISOString().slice(0, 19).replaceAll(':', '-')}.json` })
  lien.click()
})

/** Le jeu n'a plus la souris : pause, ou fin de la partie. */
function suspendre() {
  enJeu = false
  lachee = null
  if (!ensemble() || partie.etat.finie) chaque((module) => module.pause?.(true))
  tenues.clear()
  frappees.clear()
  souris.tir = souris.viser = clicEnAttente = false
  molette = 0
  chiffre = null
  afficherMenu()
}
document.addEventListener('pointerlockchange', () => {
  // La commande ouverte a rendu le curseur : la partie continue.
  if (document.pointerLockElement !== canvas) {
    if (ihm.ouverte) return
    // Échap range la pièce qu'on allait poser ; la fenêtre quittée, elle, met en pause.
    if (!enJeu || !(enPose || performance.now() - refermee < REPRISE.garde) || !document.hasFocus()) return suspendre()
    enPose = null
    refermee = -Infinity
    return lacher()
  }
  lachee = null
  // Rouverte avant que la souris ne soit revenue.
  if (ihm.ouverte) return document.exitPointerLock()
  if (enJeu) return
  enJeu = true
  chaque((module) => module.pause?.(false))
  ihm.menu(null)
})
// Commande ouverte, le verrou ne dit plus que le joueur quitte la fenêtre.
addEventListener('blur', () => { if (enJeu && (ihm.ouverte || lachee !== null)) suspendre() })

addEventListener('keydown', (e) => {
  if (!enJeu) return
  if (lachee !== null) {
    // L'appui qui vient de fermer l'achat ne compte pas pour le second.
    if (e.code === 'Escape') return void (e.repeat || performance.now() - lachee < 200 || suspendre())
    void capturerSouris()
  }
  if (ouverture) {
    if (e.code === 'Space' && !e.repeat) passerA(passer(ouverture))
    if (TOUCHES[e.code] || e.code in CHIFFRES || e.ctrlKey) e.preventDefault()
    return
  }
  // Espace tenue depuis l'ouverture : elle ne compte qu'au prochain appui, sinon passer la descente ferait sauter.
  if (e.code === 'Space' && e.repeat && !tenues.has(e.code)) return e.preventDefault()
  tenues.add(e.code)
  // Tenue, la touche se répète : un appui, une grenade ou un cocktail.
  if (!e.repeat) frappees.add(e.code)
  // Une touche chiffre compte une fois par appui : elle change d'arme au pas suivant.
  if (!e.repeat) chiffre = CHIFFRES[e.code] ?? chiffre
  // Les touches du jeu ne doivent pas agir sur la page (Espace la fait défiler ou reclique un bouton) ; les autres, comme F5, restent au navigateur.
  // Accroupi, Ctrl est tenue : aucune touche ne doit devenir un raccourci (chercher, enregistrer, recharger).
  if (TOUCHES[e.code] || e.code in CHIFFRES || e.ctrlKey) e.preventDefault()
})
// La molette parcourt les armes portées : un cran vers le bas donne la suivante, vers le haut la précédente.
document.addEventListener('wheel', (e) => {
  if (!enJeu) return
  molette = Math.sign(e.deltaY)
  e.preventDefault() // avec Ctrl, elle changerait la taille de la page
}, { passive: false })
// Ctrl et W ferment l'onglet, sans qu'une page puisse l'empêcher : en jeu, le navigateur demande d'abord.
// Un onglet fermé le dit aux invités : sinon ils attendraient une dizaine de secondes.
addEventListener('pagehide', () => void salonDHote?.fermer())
addEventListener('beforeunload', (e) => { if (!quitteEnsemble && (enJeu || (hoteIci && ensemble()))) e.preventDefault() })
addEventListener('keyup', (e) => tenues.delete(e.code))
/** Dans la lunette, l'image est grossie d'autant : la souris y va moins vite, pour viser aussi juste. */
const DANS_LA_LUNETTE = 0.35
const dansLaLunette = () => partie.etat.arme.vise && partie.etat.arme.portees[partie.etat.arme.enMain]?.nom === 'precision'
document.addEventListener('mousemove', (e) => {
  if (enJeu && mort === null) vue = tourner(vue, e.movementX, e.movementY, reglages.sensibilite * (dansLaLunette() ? DANS_LA_LUNETTE : 1))
  if (ouverture) vue = { lacet: borner(vue.lacet, VUE_DU_DEPART.lacet), tangage: borner(vue.tangage, 0) }
})
// Clic gauche : tirer. Clic droit tenu : viser. En jeu, ni menu du clic droit ni boutons latéraux (page précédente).
for (const type of ['mousedown', 'mouseup'] as const)
  document.addEventListener(type, (e) => {
    if (!enJeu) return
    if (lachee !== null) {
      if (type === 'mousedown') void capturerSouris()
      return e.preventDefault()
    }
    if (ouverture) {
      if (type === 'mousedown') passerA(passer(ouverture))
      return e.preventDefault()
    }
    if (e.button === 0) souris.tir = type === 'mousedown'
    if (e.button === 0 && type === 'mousedown') clicEnAttente = true
    if (e.button === 2) souris.viser = type === 'mousedown'
    e.preventDefault()
  })
for (const type of ['contextmenu', 'auxclick'] as const)
  document.addEventListener(type, (e) => {
    if (enJeu) e.preventDefault()
  })

// Mesure des images en retard (spec E2, « Mesure ») : 30 s d'horloge dans le décor, où le robot du circuit parcourt la boucle au
// milieu de trente ennemis, vu par ses yeux, en 1920 × 1080 quelle que soit la fenêtre. Elle joue sa propre partie : celle du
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
  // À plusieurs, elle figerait la partie des autres.
  if (equipee) return
  // Désactivé jusqu'à la fin : un second clic pendant la préparation lancerait une seconde mesure.
  element<HTMLButtonElement>('mesurer').disabled = true
  const jeu: [number, number] = [canvas.width, canvas.height]
  const partieMesure = await creerPartie(await partieDeMesure(decor, DIFFICULTES.B))
  if (arrete) return partieMesure.liberer()
  // Il a repris sa partie pendant la préparation : la mesure lui couperait l'image.
  if (enJeu) {
    element<HTMLButtonElement>('mesurer').disabled = false
    return partieMesure.liberer()
  }
  affichage.imposerTaille(RENDU_MESURE)
  element('interface').hidden = true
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
  element('interface').hidden = false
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

const marques = creerMarques(element('marques'))
const montrerLesReperes = creerReperes(element('reperes'))
const DANS_LA_CAISSE = { munitions: 'les munitions', grenades: 'la grenade', soins: 'les soins', mine: 'la mine' }
/** Devant une caisse scellée : la touche pour l'ouvrir, puis pour prendre, ou ce qui y reste faute de place. */
function caisseDevant({ caisses, caisseDevant, vie, vieMax, reserveDeGrenades, lagune, arme }: typeof partie.etat) {
  const caisse = caisses.find((c) => c.nom === caisseDevant)
  if (!caisse || (caisse.ouverte && !caisse.reste)) return ''
  if (caisse.ouverte && caisse.contenu === 'soins' && vie >= vieMax) return lagune?.compagnon.etape === 'suit' && lagune.compagnon.vie < 1 ? 'E : soigner ton compagnon' : 'Des soins y restent : ta vie est pleine'
  if (caisse.ouverte && caisse.contenu === 'munitions' && arme.portees.length && arme.portees.every(({ nom, reserve }) => reserve >= ARMES[nom].reserve)) return 'Des munitions y restent : tes réserves sont pleines'
  if (caisse.ouverte && caisse.contenu === 'grenades' && reserveDeGrenades >= GRENADES.auPlus) return 'Une grenade y reste : tu n’as plus de place'
  if (caisse.ouverte) return `E : prendre ${DANS_LA_CAISSE[caisse.contenu]}`
  return caisse.force ? 'Ouverture…' : 'E tenue : ouvrir la caisse'
}
/** Devant un accès scellé : ce que l'ouvrir change, avant qu'il soit trop tard. */
function accesDevant({ scelles, scelleDevant }: typeof partie.etat) {
  const acces = scelles.find((a) => a.nom === scelleDevant)
  if (!acces || acces.ouvert) return ''
  if (acces.force) return 'Ouverture…'
  return `E tenue : ouvrir ${acces.sorte === 'porte' ? 'la porte' : 'l’égout'}, sans retour — ${nombre(ACCES.ennemis * 100)} % de goules en plus, plus de points, des matériaux`
}
/** Devant un passage tombé ou une zone à ouvrir de l'intérieur : la touche, et le bois qu'il y faut. */
function passageDevant({ passageDevant: devant, passageVu, poches }: typeof partie.etat) {
  const bois = (nom: string) => `${PASSAGES[nom]} : bois ${poches.bois}/${decor.passages![nom]!.bois}`
  if (!devant && passageVu) return bois(passageVu)
  if (!devant) return ''
  if (devant.force) return devant.sorte === 'passage' ? 'Construction…' : 'Ouverture…'
  if (devant.sorte === 'fermeture') return 'E tenue : débarrer'
  return devant.manque ? bois(devant.nom) : `${bois(devant.nom)} — E tenue`
}
/** Ce qu'un groupe apporte, dit au moment de le laisser partir. */
const CE_QU_ILS_APPORTENT: Record<Apport, string> = { soin: 'ils te soignent à chaque calme', munitions: 'ils te refont des munitions', portes: 'ils réparent les portes', gardes: 'ils remettent les gardes debout', argent: 'ils rapportent de l’argent' }
const RAPPORTE: Record<Apport, string> = { soin: 'des soins', munitions: 'des munitions', portes: 'les portes réparées', gardes: 'les gardes debout', argent: 'de l’argent' }
/** Au temple : prendre la hallebarde, faire partir un groupe, barrer une porte. */
function templeDevant({ sanctuaire }: typeof partie.etat) {
  const devant = sanctuaire?.devant
  if (!devant) return ''
  if (devant.sorte === 'hallebarde') return 'E : prendre la hallebarde'
  if (devant.sorte === 'groupe') {
    const { nom, apport } = decor.sanctuaire!.groupes[devant.rang]!
    return `E : faire partir ${nom}${apport ? ` — ici, ${CE_QU_ILS_APPORTENT[apport]}` : ''}`
  }
  const porte = sanctuaire.portes.find((p) => p.nom === devant.nom)!
  if (porte.geste > 0) return porte.etape === 'barree' ? 'Tu l’ouvres…' : 'Tu la barres…'
  return porte.etape === 'barree' ? 'E tenue : rouvrir la porte' : 'E tenue : barrer la porte'
}
/** Ce qui se passe au temple, en une phrase. */
function direLeTemple(e: Etat['evenements'][number]): string {
  if (e.type === 'palanquin') return e.etape === 'vient' ? 'Un palanquin blindé : tire ses porteurs, par le côté' : 'Le palanquin est par terre'
  if (e.type === 'porte') return e.etape === 'cedee' ? `${majuscule(DECORS.temple.decor.aLEcran?.emplacements[e.nom] ?? 'la porte')} a cédé !` : ''
  if (e.type === 'dragon') return { vient: 'Le dragon de toile !', pare: 'Sa tête arrête les balles : tire ceux qui le portent', perd: '', avale: 'Il a pris quelqu’un : tue un porteur, il le lâchera', lache: 'Il l’a lâché !', seul: 'Il est seul : sa tête ne le protège plus', mort: 'Le dragon est mort' }[e.etape]
  return ''
}
const majuscule = (texte: string) => texte.charAt(0).toUpperCase() + texte.slice(1)
/** N'écrit que ce qui change : l'écran est relu à chaque image. */
const ecrire = (id: string, texte: string) => { if (element(id).textContent !== texte) element(id).textContent = texte }
/** À plusieurs : à terre, hors de combat, ou devant quelqu'un à relever. */
function equipeDevant(etat: Etat) {
  const { chute, equipiers } = etat
  if (chute?.etape === 'aTerre') return chute.releve > 0 ? 'On te relève…' : `À terre : on a ${Math.ceil(chute.reste * PAS)} s pour te relever`
  if (chute) return `${regarde === null ? 'Hors de combat' : `Tu vois par les yeux de ${equipiers[regarde]!.nom} — clic : quelqu’un d’autre`}. Tu reviens au prochain calme`
  const lui = aRelever(etat)
  return !lui ? '' : lui.chute!.releve > 0 ? `Tu relèves ${lui.nom}…` : `E tenue : relever ${lui.nom}`
}
function afficherEtat(etat = partie.etat) {
  const { compteurs, finie, pas, apercu, demontage } = etat
  element('marques').hidden = (finie && etat.victoire) || ouverture !== null
  marques.dessiner(marques.lister(etat, vue.lacet))
  element('mailles').style.opacity = etat.entrave > 0 && !finie ? '0.8' : '0'
  const joue = (enJeu || nomRobot !== null) && !robot && !ouverture && !mesure && !finie
  element('viseur').hidden = !joue || ihm.ouverte || !element('lunette').hidden
  element('reperes').hidden = !joue || ihm.ouverte
  if (decor.lagune || decor.sanctuaire || equipee) montrerLesReperes([...(decor.lagune ? reperes(etat, decor.lagune) : decor.sanctuaire ? reperesDuTemple(etat, decor.sanctuaire) : []), ...reperesDeLEquipe(etat, regarde, !!decor.lagune || !!decor.sanctuaire)], affichage.camera, etat.joueur)
  ecrire('bandeau', robot ? `Robot — Tours : ${robot.tours} — Blocages : ${robot.blocages} — Murs traversés : ${compteurs.mursTraverses} — Retours au départ : ${compteurs.sorties}` : '')
  // Une pièce en main : comment la poser, ou ce qui l'empêche. Une pièce posée sous les yeux : comment la démonter.
  const apres = apercu && !apercu.deplace && kitSuivant(apercu.sorte, portes())
  const tas = etat.materiaux.find((t) => t.nom === etat.tasDevant)
  const phrase = equipeDevant(etat) || (apercu
    ? apercu.refus ? REFUS_DE_POSE[apercu.refus] : `Clic : poser ${PIECES[apercu.sorte].nom} — molette : tourner — B : ${apres ? PIECES[apres].nom : apercu.deplace ? 'la laisser où elle est' : 'ranger'}`
    : demontage?.sorte === 'tourelle' ? 'X : changer la tourelle de place' : demontage ? (demontage.geste > 0 ? 'Démontage…' : `X tenue : démonter ${PIECES[demontage.sorte].nom}, sans récupérer le kit`)
    : etat.moment === 'intermede' && [decor.gong, decor.cloche].some((g) => g && atteintVolume(etat.joueur, vue.lacet, g, DIFFICULTES[reglages.difficulte].corpsACorps.portee)) ? 'F ou tir : frapper'
    : etat.pistoletDevant ? 'E : prendre le pistolet'
    : tas ? `E : ramasser ${DU_MATERIAU[tas.sorte]}${tas.lot ? ` (${tas.lot})` : ''}`
    : caisseDevant(etat) || accesDevant(etat) || passageDevant(etat) || templeDevant(etat))
  ihm.image(etat, { message: pas < message.fin ? message.texte : '', invite: lachee !== null && performance.now() - lachee > 500 ? 'Clic : reprendre la souris — Échap : le menu' : phrase, pieces: apercu && !apercu.deplace ? '' : pas < menuDesPieces ? `Rien à poser : ${OU_LES_PRENDRE}` : null }, joue)
}

/** Ce que l'auteur seul lit : ses coéquipiers le voient. */
const DE_L_AUTEUR = new Set<Etat['evenements'][number]['type']>(['pose', 'mine', 'barbele', 'demontage', 'passage', 'hallebarde'])
function direLEquipe({ rang, geste }: Extract<Etat['evenements'][number], { type: 'equipier' }>) {
  const { rang: moi, equipiers } = partie.etat
  if (rang === moi) return { releve: 'Te revoilà debout', revient: 'C’est le calme : te revoilà', tir: '', coup: '', aTerre: '', mort: '', arrive: '', part: '' }[geste]
  const nom = equipiers[rang]?.nom
  return nom ? { tir: '', coup: '', aTerre: `${nom} est à terre !`, releve: `${nom} est debout`, mort: `${nom} est hors de combat, de retour au prochain calme`, revient: `${nom} est de retour`, arrive: `${nom} rejoint la partie`, part: `${nom} a quitté la partie` }[geste] : ''
}
/** De 0, debout, à 1, à terre : la vue y va en une demi-seconde. */
let couche = 0
/** Hors de combat : le rang de celui par les yeux de qui il voit ; un clic en change. */
let regarde: number | null = null
function choisirQuiRegarder() {
  const { chute, equipiers, rang } = partie.etat
  if (chute?.etape !== 'mort') return void (regarde = null)
  const debout = equipiers.filter((e) => e.rang !== rang && e.present && e.chute?.etape !== 'mort').map((e) => e.rang)
  if (regarde === null || !debout.includes(regarde)) regarde = debout[0] ?? null
  else if (clicEnAttente) regarde = debout[(debout.indexOf(regarde) + 1) % debout.length]!
}
/** L'écran de fin est là, alors que le menu était ouvert. */
let finMontree = false

/** Secondes. */
const SORTIE_DU_TUNNEL = 2.5
/** Vers la fin d'un niveau, les fichiers du suivant se téléchargent d'avance : « Continuer » n'attend pas. */
const DU_VILLAGE = import.meta.glob<string>(['../objets/modeles/village*.{glb,webp}', '../goules/modeles/goule-{aquatique,compagnon}*.{glb,webp}'], { eager: true, query: '?url', import: 'default' })
const DU_TEMPLE = import.meta.glob<string>(['../objets/modeles/temple*.{glb,webp}', '../goules/modeles/goule-{vivante,ancien}*.{glb,webp}'], { eager: true, query: '?url', import: 'default' })
let suivant: Promise<unknown> | null = null
// Un échec ne coûte rien : le niveau suivant les redemandera.
const preparerLaSuite = () => (suivant ??= Promise.allSettled(Object.values(niveau.numero === 1 ? DU_VILLAGE : DU_TEMPLE).map((url) => fetch(url, { priority: 'low' }).then((r) => r.arrayBuffer()))))

const horloge = new Timer()
horloge.connect(document)
function image(instant: number) {
  horloge.update(instant)
  /** Secondes depuis l'image d'avant, bornées comme la partie : après un gel, les modules n'avancent pas plus qu'elle. */
  const delta = Math.min(horloge.getDelta(), 0.1)
  // L'image grossie à moitié, l'œil est collé à la lunette : on ne voit plus l'arme, mais dedans.
  const oeilleton = enJeu && !mesure && mort === null && dansLaLunette() && affichage.camera.fov < 40
  element('lunette').hidden = !oeilleton
  affichage.montrerArme(mesure !== null || (!oeilleton && mort === null && !partie.etat.chute && ouverture === null && enPose === null && !affichage.coupEnCours()))
  const enDescente = !mesure && ouverture?.etape === 'cable'
  if (mesure) {
    // Lancée depuis l'écran de fin, elle se regarde sans le noir de la mort.
    element('noir').style.opacity = '0'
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
    element('marques').hidden = true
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
    ihm.ouverture(!enJeu ? null : enDescente && ouverture.depuis > PHRASE_SUR_LE_CABLE ? '' : enDescente ? OUVERTURE : traduire([OUVERTURE_EN_CHINOIS, OUVERTURE], ouverture.depuis), enDescente)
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
  ihm.ouverture(null, false)
  if (enJeu && prete) salonDHote?.hote.commencer()
  const joue = (enJeu || robot !== null || nomRobot !== null || ensemble()) && prete
  if (joue) {
    // Pas fixe : la partie avance par pas entiers, quel que soit le rythme des images.
    const { pas, reste: suite } = pasAJouer(reste, horloge.getDelta(), vitesse)
    reste = suite
    for (let n = 0; n < pas && !partie.etat.finie; n++) {
      avant = { joueur: partie.etat.joueur, ennemis: partie.etat.ennemis, equipiers: partie.etat.equipiers }
      choisirQuiRegarder()
      const lancer = frappees.has('KeyG')
      const cocktail = frappees.has('KeyH')
      // B la sort et la range, un clic droit aussi ; la commande la range.
      if (frappees.has('KeyB')) {
        const sorte = enPose?.deplace ? null : kitSuivant(enPose?.sorte ?? null, portes())
        menuDesPieces = !sorte && !enPose && partie.etat.pas >= menuDesPieces ? partie.etat.pas + 8 * 60 : 0
        enPose = sorte && { crans: enPose?.crans ?? 0, sorte }
      }
      // X prend en main la tourelle qu'on regarde : la vraie reste à sa place jusqu'au clic.
      const regardee = partie.etat.demontage
      if (frappees.has('KeyX') && !enPose && regardee?.sorte === 'tourelle') enPose = { crans: 0, sorte: 'tourelle', deplace: regardee.emplacement }
      if (enPose && (souris.viser || ihm.ouverte)) {
        enPose = null
        souris.viser = false
      }
      if (clicEnAttente || ihm.ouverte) menuDesPieces = 0
      const poser = enPose !== null && clicEnAttente
      if (enPose) {
        enPose.crans += molette
        molette = 0
        // Le clic qui pose ne tire pas une fois l'arme revenue.
        souris.tir = clicEnAttente = false
      }
      const { acheter, prendre } = commandeChiffre(chiffre, false)
      // Un bouton encore tenu en refermant la commande ne tire pas et ne vise pas.
      if (ihm.ouverte) souris.tir = souris.viser = false
      const commandes = robot
        ? robot.commandes(partie.etat)
        : robotJoueur
          ? robotJoueur.commandes(partie.etat)
          : !enJeu
            ? { ...COMMANDES_NEUTRES, ...vue }
          : ihm.ouverte
            ? { ...COMMANDES_NEUTRES, ...vue, ...ihm.demande() }
            : { ...COMMANDES_NEUTRES, ...commandesClavier(frappees.size ? new Set([...tenues, ...frappees]) : tenues), ...souris, ...vue, lancer, cocktail, apercu: enPose && { lacet: lacetDePose(vue.lacet, enPose.crans), sorte: enPose.sorte, deplace: enPose.deplace }, poser, tir: souris.tir || clicEnAttente, acheter, prendre: prendre ?? (molette ? rangDeMolette(partie.etat.arme.enMain, partie.etat.arme.portees.length, molette) : null) }
      clicEnAttente = false
      frappees.clear()
      molette = 0
      chiffre = null
      // Le robot se regarde de ses yeux : aucune caméra fixe ne voit tout le décor par-dessus ses murs.
      if (robot) vue = { lacet: commandes.lacet, tangage: 0 }
      if (robotJoueur) vue = { lacet: commandes.lacet, tangage: commandes.tangage }
      let tetes: Tetes | undefined
      if (commandes.tir || commandes.frapper) chaque((module) => { tetes ??= module.tetes?.() })
      const enJeuAvant = partie.etat.ennemis
      partie.avancer(commandes, tetes, salonDHote?.hote.gestes())
      salonDHote?.hote.diffuser()
      // Plus rien en main : le dernier kit posé, ou la tourelle à sa nouvelle place (ou détruite entre-temps).
      const { apercu, emplacements } = partie.etat
      if (enPose?.deplace && apercu?.deplace === enPose.deplace) enPose.vue = true
      if (enPose && (enPose.deplace ? !apercu && (enPose.vue || equipee?.role !== 'invite' || !emplacements.some((e) => e.nom === enPose!.deplace && e.solidite > 0)) : portes()[enPose.sorte] === 0)) enPose = null
      chaque((module) => module.pas?.(partie.etat, vue))
      marques.pas(partie.etat, enJeuAvant)
      for (const evenement of partie.etat.evenements) {
        chaque((module) => module.evenement?.(evenement, partie.etat))
        ihm.evenement(evenement, partie.etat)
        if (evenement.type === 'impact') affichage.marquer(evenement.point)
        if (evenement.type === 'gong') affichage.sonner()
        if (evenement.type === 'seisme') affichage.trembler()
        if (evenement.type === 'corpsACorps') affichage.cogner()
        const deLEquipe = evenement.type === 'equipier' ? direLEquipe(evenement) : ''
        if (deLEquipe) message = { texte: deLEquipe, fin: partie.etat.pas + PAS_DE_MESSAGE }
        // Ce qu'un coéquipier pose ou refait se voit : le dire ferait croire que c'est soi.
        if (evenement.par !== undefined && DE_L_AUTEUR.has(evenement.type)) continue
        const apports = partie.etat.evenements.flatMap((e) => (e.type === 'apport' ? [RAPPORTE[e.quoi]] : []))
        if (evenement.type === 'prime') message = { texte: `${niveau.numero > 1 ? 'Assaut repoussé' : 'Vague finie'} — prime : +${evenement.montant}${apports.length ? `. Le village t’apporte ${apports.join(', ')}` : ''}`, fin: partie.etat.pas + PAS_DE_MESSAGE }
        if (evenement.type === 'commande') message = { texte: partie.etat.victoire ? 'Ta commande redescend tout de suite' : 'Commande partie : elle redescendra après la vague', fin: partie.etat.pas + PAS_DE_MESSAGE }
        if (evenement.type === 'vague' && niveau.numero < 3 && evenement.numero >= (niveau.numero === 1 ? 10 : 5)) preparerLaSuite()
        const auTemple = decor.sanctuaire ? direLeTemple(evenement) : ''
        if (auTemple) message = { texte: auTemple, fin: partie.etat.pas + PAS_DE_MESSAGE }
        if (evenement.type === 'bateau' && evenement.etape === 'cloche' && !partie.etat.victoire && decor.lagune) message = { texte: `Une cloche : le bateau vient à quai, devant ${decor.lagune.escales.find((e) => e.nom === evenement.escale)!.lieu}`, fin: partie.etat.pas + 2 * PAS_DE_MESSAGE }
        if (evenement.type === 'bateau' && evenement.etape === 'part') message = { texte: 'Le bateau repart', fin: partie.etat.pas + PAS_DE_MESSAGE }
        if (evenement.type === 'compagnon' && evenement.etape === 'secouru') message = { texte: 'Il se bat avec toi. S’il finit vivant, tu gagnes son fusil', fin: partie.etat.pas + 2 * PAS_DE_MESSAGE }
        if (evenement.type === 'compagnon' && evenement.etape === 'mort') message = { texte: 'Ton compagnon est mort', fin: partie.etat.pas + 2 * PAS_DE_MESSAGE }
        if (evenement.type === 'livraison') message = { texte: evenement.lancees ? 'Les veilleurs te lancent des munitions !' : `Livraison prise : ${enListe(evenement.articles)}`, fin: partie.etat.pas + PAS_DE_MESSAGE }
        if (evenement.type === 'passage' && evenement.etape === 'fait' && evenement.sorte === 'passage') message = { texte: `${PASSAGES[evenement.nom]} : refait`, fin: partie.etat.pas + PAS_DE_MESSAGE }
        if (evenement.type === 'pistolet') message = { texte: evenement.nom === 'paire' ? 'Un pistolet dans chaque main' : 'Pistolet pris', fin: partie.etat.pas + PAS_DE_MESSAGE }
        const piece = PIECES[('emplacement' in evenement && partie.etat.emplacements.find((e) => e.nom === evenement.emplacement)?.sorte) || 'barricade']
        if (evenement.type === 'pose')
          message = { texte: `${piece.Nom} posé${piece.e}`, fin: partie.etat.pas + PAS_DE_MESSAGE }
        if (evenement.type === 'mine') message = { texte: 'Mine posée', fin: partie.etat.pas + PAS_DE_MESSAGE }
        if (evenement.type === 'barbele' && evenement.etape === 'pose') message = { texte: 'Barbelés posés', fin: partie.etat.pas + PAS_DE_MESSAGE }
        if (evenement.type === 'butin') message = { texte: `Pris dans la caisse : ${{ munitions: 'des munitions', grenades: 'une grenade', soins: 'des soins, toute la vie revient', mine: 'une mine' }[evenement.contenu]}`, fin: partie.etat.pas + PAS_DE_MESSAGE }
        if (evenement.type === 'acces' && evenement.etape === 'ouvert') message = { texte: `Accès ouvert : tes points comptent × ${fois(partie.etat.multiplicateur)} — ${ACCES.materiaux} bois, ${ACCES.materiaux} ferraille, ${ACCES.materiaux} poudre`, fin: partie.etat.pas + PAS_DE_MESSAGE }
        if (evenement.type === 'demontage') message = { texte: `${PIECES[evenement.sorte].Nom} démonté${PIECES[evenement.sorte].e}`, fin: partie.etat.pas + PAS_DE_MESSAGE }
        if (evenement.type === 'brulure') message = { texte: `Le feu te brûle : −${evenement.degats}`, fin: partie.etat.pas + PAS_DE_MESSAGE }
        if (evenement.type === 'explosion') {
          affichage.souffler(evenement.point, evenement.rayon)
          const quoi = evenement.bidon ? 'Bidon explosé' : evenement.mine ? 'Mine' : 'Grenade'
          if (evenement.bidon || evenement.degats) message = { texte: evenement.degats ? `${quoi} : −${evenement.degats}` : quoi, fin: partie.etat.pas + PAS_DE_MESSAGE }
        }
      }
      if (partie.etat.grappin?.etape === 'tient') message = { texte: `Le boss te tire à lui : fais-lui lâcher prise (${Math.ceil(partie.etat.grappin.reste * 100)} %)`, fin: partie.etat.pas + 1 }
      // Gagnée, elle le dit jusqu'au bout : une livraison ou un bidon n'en prend pas la place.
      if (partie.etat.victoire && niveau.numero === 1) message = { texte: 'Tu as tenu', fin: partie.etat.pas + PAS_DE_MESSAGE }
    }
    // Le journal de chaque vague porte ses images, comptées et en retard : celles qui sont dessinées pendant qu'on la joue, pas pendant la chute du joueur.
    const vague = (images[partie.etat.journal.vagues.length - 1] ??= { images: 0, imagesEnRetard: 0 })
    if (imagePrecedente !== null && mort === null) {
      vague.images++
      if (instant - imagePrecedente > RETARD_MS) vague.imagesEnRetard++
      if (saccade(instant - imagePrecedente) && !choisie && !nomRobot && !robot) {
        choisie = allegeeSeule = true
        alleger(true)
        message = { texte: 'Image allégée : le jeu saccadait (à changer dans les réglages)', fin: partie.etat.pas + PAS_DE_MESSAGE }
      }
    }
    imagePrecedente = instant
    if (partie.etat.finie && !partie.etat.victoire) {
      if (mort === null) {
        // La partie est arrêtée : les goules restent où elles sont, et le journal est à l'abri avant l'écran de fin.
        // À plusieurs, il est déjà au sol : reste le noir.
        mort = equipee ? CHUTE.noir : 0
        avant = { joueur: partie.etat.joueur, ennemis: partie.etat.ennemis, equipiers: partie.etat.equipiers }
        garder(false)
      } else mort += delta
    }
    // La chute ou la victoire passée, la souris est rendue et le panneau montre l'écran de fin.
    if (partie.etat.finie && (mort === null || mort >= CHUTE.ecran)) {
      if (document.pointerLockElement) document.exitPointerLock()
      else if (enJeu) suspendre()
      // La partie d'un robot se regarde sans panneau, jusqu'à l'écran de fin.
      if (nomRobot) afficherMenu()
      // Le menu était ouvert quand la partie des autres a fini.
      if (equipee && !enJeu && !finMontree) {
        finMontree = true
        afficherMenu()
        if (invite) ihm.pret(invite.commence && !invite.entree, ATTENTE_DE_L_HOTE)
      }
    }
  } else imagePrecedente = null
  const etat = mort === null ? partie.etat : figer(partie.etat)
  afficherEtat(etat)
  const part = reste / PAS
  // Pendant la chute, les goules finissent leur geste ; Échap la passe, et l'écran de fin est là.
  const chute = mort === null ? null : tomber(joue ? mort : CHUTE.ecran, vue, partie.etat.joueur.yeux)
  const ecoule = !joue ? 0 : !partie.etat.finie ? delta * vitesse : mort !== null && mort < CHUTE.ecran ? delta : 0
  // Au sortir du tunnel, le jour se lève peu à peu sur le village.
  const tunnel = niveau.numero === 2 ? Math.max(0, 1 - (partie.etat.pas * PAS) / SORTIE_DU_TUNNEL) : 0
  element('noir').style.opacity = String(chute?.noir ?? (nomRobot || robot ? 0 : tunnel))
  couche = Math.max(0, Math.min(1, couche + (etat.chute?.etape === 'aTerre' ? delta : -delta) / 0.5))
  // Hors de combat, il voit par les yeux d'un coéquipier.
  const [la, laAvant] = regarde === null ? [] : [etat.equipiers[regarde], avant.equipiers[regarde]]
  const regard = chute?.vue ?? (la ? { lacet: la.lacet, tangage: la.tangage } : couche ? aTerre(couche, vue, etat.joueur.yeux) : vue)
  const [vu, vuAvant] = la ? [{ ...etat, joueur: la.joueur }, { ...avant, joueur: (laAvant ?? la).joueur }] : [etat, avant]
  affichage.dessiner(vuAvant, vu, part, regard, () => chaque((module) => module.image?.({ avant: vuAvant, etat: vu, part, vue: regard, ecoule, mains: !oeilleton && mort === null && enPose === null && !etat.chute && !affichage.coupEnCours(), regarde })))
}
// Une erreur pendant une image arrête le jeu et se dit à l'écran : sans cela l'image se fige sans un mot.
affichage.moteur.setAnimationLoop(
  sousGarde(image, (erreur) => {
    affichage.moteur.setAnimationLoop(null)
    console.error(erreur)
    if (document.pointerLockElement) document.exitPointerLock()
    else if (enJeu) suspendre()
    // Plus rien ne relance une partie ni une mesure : la boucle des images est arrêtée.
    arrete = true
    void salonDHote?.fermer()
    element<HTMLButtonElement>('mesurer').disabled = true
    ihm.pret(false, 'Arrêté')
    element('bandeau').textContent = `Le jeu s’est arrêté sur une erreur : ${erreur instanceof Error ? erreur.message : String(erreur)} — recharge la page (F5) pour rejouer`
  }),
)

charge = true
retenir()
const ATTENTE_DE_L_HOTE = 'L’hôte prépare la suite…'
let salonMontre = { code: '', noms: [] as string[], texte: '' }
const montrerLeSalon = (plus: Partial<typeof salonMontre>) => ihm.salon((salonMontre = { ...salonMontre, ...plus }))
if (equipee && hoteIci) {
  // En réseau local, l'adresse où les autres ordinateurs de la maison trouvent le jeu ; en ligne, celle de cette page.
  const maison = ['localhost', '127.0.0.1'].includes(location.hostname) ? await fetch('adresse-locale.txt').then((r) => (r.ok ? r.text() : ''), () => '') : ''
  const ou = /^http:\/\/[\d./:]+( ou http:\/\/[\d./:]+)*$/.test(maison) ? maison : ['localhost', '127.0.0.1'].includes(location.hostname) ? '' : location.origin + location.pathname
  const texte = `${ou ? `Le jeu s’ouvre à ${ou}\n` : ''}« À plusieurs », puis « Rejoindre ». On peut arriver en cours de partie, et ce menu ne l’arrête pas.`
  const noms = () => [`${equipee.nom} (toi)`, ...(salonDHote?.hote.presents ?? []).map(({ nom, joue }) => (joue ? nom : `${nom} : prêt à entrer`))]
  salonDHote = ouvrirSalon({
    code: equipee.code, version: VERSION_DU_JEU, niveau: niveau.numero, difficulte: reglages.difficulte, nom: equipee.nom,
    // Au premier niveau, on commence comme l'hôte, les mains vides ; aux autres, avec ce qu'on portait, sinon de quoi commencer.
    equipement: (jeton) => (niveau.numero === 1 ? undefined : Object.hasOwn(equipee.equipements ?? {}, jeton) ? equipee.equipements![jeton] : DE_QUOI_COMMENCER),
    surChangement: () => montrerLeSalon({ noms: noms() }),
    dire: (souci) => montrerLeSalon({ texte: souci ?? texte }),
  })
  salonDHote.hote.suivre(premiereOuSuivante)
  montrerLeSalon({ code: equipee.code, noms: noms(), texte: 'J’ouvre le code…' })
  // Un onglet caché ne reçoit plus d'images : un métronome à part fait vivre la partie des autres.
  const metronome = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 16)'])))
  let [dernierBattement, enTrop] = [performance.now(), 0]
  metronome.onmessage = () => {
    const maintenant = performance.now()
    const { pas, reste } = pasAJouer(enTrop, (maintenant - dernierBattement) / 1000)
    dernierBattement = maintenant
    if (!document.hidden || !ensemble() || !prete || arrete) return void (enTrop = 0)
    enTrop = reste
    for (let n = 0; n < pas && !partie.etat.finie; n++) {
      partie.avancer({ ...COMMANDES_NEUTRES, ...vue }, undefined, salonDHote!.hote.gestes())
      salonDHote!.hote.diffuser()
    }
  }
}
if (equipee && invite) {
  const attendre = (texte: string | null) => {
    ihm.pret(texte === null, texte ?? undefined)
    // En pleine partie, aucun menu ne le dirait.
    if (enJeu) message = { texte: texte ?? '', fin: texte ? Infinity : 0 }
    montrerLeSalon({ code: '', noms: [], texte: texte ?? 'Tu peux entrer dans la partie.' })
  }
  salonDInvite = rejoindreSalon({
    equipee, version: VERSION_DU_JEU, niveau: niveau.numero, invite,
    dire: attendre,
    surPartie(neuve) {
      // L'hôte a relancé avant que l'écran de fin ne soit là.
      if (neuve && enJeu) document.pointerLockElement ? document.exitPointerLock() : suspendre()
      if (invite.entree) montrerLeSalon({ texte: 'La partie continue pendant ce menu.' })
    },
    surDifficulte(nom) { if (Object.hasOwn(DIFFICULTES, nom)) reglages.difficulte = nom as NomDifficulte },
    surNiveau: (numero, code) => void partirAvec({ ...equipee, code }, numero),
    surFin(pourquoi) {
      if (document.pointerLockElement) document.exitPointerLock()
      else if (enJeu) suspendre()
      attendre(pourquoi)
    },
  })
} else ihm.pret(true)
if (!robot && !nomRobot) garder(false)
