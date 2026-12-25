// La partie : toute la logique du jeu, avancée pas à pas, sans affichage (ADR 0001).
import { ARTICLES, ATOUTS, KITS_PAR_COMMANDE, type Article, type Atout, type PointDAchat } from './achats.ts'
import { creerConstruction, prixDuGeste } from './construction.ts'
import { MEME_NIVEAU, STAND_DE_TIR, horsDuDecor, type Decor } from './decor.ts'
import { ARMES, PART_BOITE, creerArme, type EtatArme, type NomArme } from './arme.ts'
import { DEPLACEMENT, acceleration, versVitesse, vitesseDeSaut } from './deplacement.ts'
import { DIFFICULTES, type Difficulte } from './difficulte.ts'
import type { Journal } from './journal.ts'
import { barrer, creerEnnemis, type Barricade, type Depart, type EtatEnnemi } from './ennemis.ts'
import { creerNavigation } from './navigation.ts'
import { PAS, creerHasard } from './pas.ts'
import { HAUTEUR_YEUX, creerPhysique, type Triplet } from './physique.ts'
import { PAS_INTERMEDE, creerVagues } from './vagues.ts'

export { PAS } from './pas.ts'
export { HAUTEUR_JOUEUR, HAUTEUR_YEUX, RAYON_JOUEUR } from './physique.ts'

const PORTEE = 100
/** Le joueur : sa vie au début de la partie, son armure quand elle est pleine, et la part de chaque coup qu'elle prend tant qu'il lui en reste. */
export const JOUEUR = { vie: 100, armure: 100, partArmure: 0.5 }
// Fixée par la spec : la distance au sol sous laquelle une boîte de munitions est ramassée.
const RAYON_RAMASSAGE = 1

/** Ce que le joueur ou un robot demande pendant un pas. */
export interface Commandes {
  /** De -1 (reculer) à 1 (avancer). */
  avant: number
  /** De -1 (gauche) à 1 (droite). */
  droite: number
  /** Orientation de la vue autour de la verticale, en radians ; 0 = vers le nord (-z), positif = vers la gauche. */
  lacet: number
  /** Orientation de la vue vers le haut, en radians ; 0 = à l'horizontale. */
  tangage: number
  sprint: boolean
  saut: boolean
  /** Clic de tir tenu. */
  tir: boolean
  viser: boolean
  recharger: boolean
  /** Touche tenue : au bout d'une demi-seconde, l'intermède finit et la vague commence. */
  ecourter: boolean
  /** Touche tenue devant un emplacement, pendant l'intermède : au bout de la durée de pose, la barricade est posée ou réparée. */
  interagir: boolean
  /** Prendre en main l'arme portée de ce rang (`Etat.arme.portees`) : 0 le pistolet, puis les armes payantes. Sans effet s'il n'y en a pas. */
  prendre: number | null
  /** Acheter l'article de ce rang dans la liste affichée (`Etat.liste`). Sans effet sans liste. */
  acheter: number | null
}

export const COMMANDES_NEUTRES: Commandes = {
  avant: 0,
  droite: 0,
  lacet: 0,
  tangage: 0,
  sprint: false,
  saut: false,
  tir: false,
  viser: false,
  recharger: false,
  ecourter: false,
  interagir: false,
  prendre: null,
  acheter: null,
}

/**
 * Où en est un article de la liste : à acheter, déjà possédé (une arme portée, un atout), sans rien à remplir (soins, armure,
 * munitions), ou trop cher. Au panier : inscrit sur le papier, sa touche le raye et rend son prix.
 */
export type EtatArticle = 'disponible' | 'possede' | 'plein' | 'tropCher' | 'inscrit'

/** Ce qui s'est passé pendant le dernier pas, pour l'affichage et le son. */
export type Evenement =
  | { type: 'tir' }
  | { type: 'impact'; point: Triplet }
  | { /** Le joueur reçoit un coup de cet ennemi (son `id`) : ces points sont retirés à son armure et à sa vie. */ type: 'coup'; ennemi: number; degats: number; /** Porté à l'allonge, sur un joueur hors d'atteinte (perché, coincé là où les ennemis ne vont pas). */ allonge: boolean }
  | { /** Une vague commence. */ type: 'vague'; numero: number }
  | { /** Une vague est finie : sa prime est versée. */ type: 'prime'; montant: number }
  | { /** Un article est acheté : son prix est retiré. */ type: 'achat'; article: Article; point: PointDAchat; prix: number }
  | { /** Un achat est refusé : rien n'est retiré. */ type: 'refus'; article: Article; raison: Exclude<EtatArticle, 'disponible' | 'inscrit'> }
  | { /** Un article inscrit sur le papier du panier est rayé : son prix est rendu. */ type: 'rature'; article: Article; prix: number }
  | { /** Le joueur prend au panier ce qu'il avait commandé. */ type: 'livraison'; articles: Article[] }
  | { /** Une barricade est posée sur cet emplacement, ou réparée : son prix est retiré. */ type: 'pose' | 'reparation'; emplacement: string; prix: number }
  | { /** Cet ennemi (son `id`) frappe la barricade de cet emplacement : ces points sont retirés à sa solidité. */ type: 'frappe'; emplacement: string; ennemi: number; degats: number }
  | { /** La barricade de cet emplacement est détruite. */ type: 'chute'; emplacement: string }

/** Ce qui se tient sur un emplacement : rien, ou une barricade et ce qu'il lui reste de solidité. */
export interface EtatEmplacement extends Barricade {
  /** Elle vient de recevoir un coup. */
  touche: boolean
}

/** Ce que le joueur lit devant un emplacement. */
export interface Invite {
  emplacement: string
  action: 'poser' | 'reparer'
  /** 0 avec la commande au panier : la pose se paie d'un kit. */
  prix: number
  /** Ce qui empêche le geste : on ne construit qu'entre les vagues ; le joueur est dans le volume (« Recule pour poser ») ; il n'a pas assez d'argent, ou pas de kit. */
  refus: 'vague' | 'dedans' | 'tropCher' | 'sansKit' | null
  /** La part du geste déjà faite, de 0 à 1, tant que la touche est tenue. */
  geste: number
}

export interface Etat {
  /** Nombre de pas joués. */
  pas: number
  joueur: { x: number; z: number; /** Hauteur des pieds. */ pieds: number; auSol: boolean }
  /** À zéro, la partie est finie. */
  vie: number
  /** La vie que rendent les soins : celle du début, plus celle de « Cuir épais ». */
  vieMax: number
  armure: number
  argent: number
  /** Les armes portées, leurs munitions, celle qui est en main. */
  arme: EtatArme
  /** Les atouts possédés, dans l'ordre de leur achat. */
  atouts: Atout[]
  /** Part du prix retirée à la pose et à la réparation d'une barricade : 0 sans « Bricoleur ». */
  rabais: number
  /** Les boîtes de munitions au sol, chacune là où son ennemi est mort. */
  boites: { x: number; z: number; /** Hauteur du sol sous la boîte. */ pieds: number }[]
  /** La liste affichée : pendant l'intermède, celle du point d'achat dans le carré duquel se tient le joueur ; sinon null. */
  liste: { point: PointDAchat; articles: { nom: Article; prix: number; etat: EtatArticle; /** Combien le papier du panier en porte. */ inscrits: number }[] } | null
  /**
   * La commande au panier : le papier de cet intermède (chaque article au prix payé), ce qui est parti avec le panier et arrive à
   * l'intermède suivant, ce qui attend le joueur à son pied.
   */
  panier: { papier: { nom: Article; prix: number }[]; enRoute: Article[]; arrivee: Article[] }
  /** Les kits de barricade portés. */
  kits: number
  /** Les emplacements du décor, dans son ordre, et ce qui s'y tient. */
  emplacements: EtatEmplacement[]
  /**
   * L'invite : à moins de 3 m d'un emplacement, à son niveau, ce que le joueur peut y faire et à quel prix ; null loin de tout
   * emplacement, et devant une barricade intacte.
   */
  invite: Invite | null
  /** Numéro de la vague en cours, ou de la dernière finie pendant l'intermède qui la suit ; 0 avant la première. */
  vague: number
  /** La partie commence par un intermède, puis alterne vague et intermède. */
  moment: 'intermede' | 'vague'
  /** Pas qu'il reste à l'intermède ; 0 pendant une vague. */
  compteARebours: number
  /** Ennemis qu'il reste à tuer : ceux qui sont en jeu et ceux de la vague qui attendent leur tour aux entrées. */
  restants: number
  /** Les ennemis en jeu. */
  ennemis: EtatEnnemi[]
  /** Le bord de l'écran s'allume : un ennemi au moins donne le signal d'un coup au joueur. Un coup destiné à une barricade ne l'allume pas. */
  signal: boolean
  /** Le joueur est mort : la partie n'avance plus. */
  finie: boolean
  evenements: Evenement[]
  /** Le journal de la partie, tenu par elle : le jeu et les simulations en tirent le même. */
  journal: Journal
  compteurs: {
    mursTraverses: number
    /** Retours au départ du décor après une sortie de la salle ou de l'arène. */
    sorties: number
    /** Ennemis tués. */
    tues: number
    coupsRecus: number
    /** Ennemis restés sur place, renvoyés à une entrée. */
    replacements: number
  }
}

export interface Partie {
  readonly etat: Etat
  avancer(commandes: Commandes): void
  liberer(): void
}

export interface Options {
  /** Sans lui, le départ du décor. */
  depart?: { x: number; z: number; /** Hauteur des pieds au départ (sur l'estrade : 1). */ pieds?: number }
  /**
   * Des ennemis posés au premier pas, à la place des vagues : la partie reste alors dans son premier intermède, dont le compte
   * à rebours ne tourne pas. Pour les décors de test, la mesure et, liste vide, le circuit du robot.
   */
  ennemis?: Depart[]
  /** Sans lui, B. */
  difficulte?: Difficulte
  /** Armure au début de la partie, pour les essais : dans le jeu, le joueur commence sans armure. */
  armure?: number
  /** Kits de barricade portés au début de la partie, pour les essais : dans le jeu, ils se commandent au panier. */
  kits?: number
  /** Une arme payante portée et en main dès le début, pour les essais : dans le jeu, elle s'achète à l'armurerie. */
  seconde?: NomArme
  /** Des barricades intactes dès le début, par le nom de leur emplacement, pour les essais : dans le jeu, le joueur les pose. */
  barricades?: string[]
  /**
   * Le jeu donne le sien ; sans décor, c'est le stand de tir, où restent les tests de E1, et la partie n'a pas de vagues :
   * les tables de vagues sont écrites pour un décor nommé.
   */
  decor?: Decor
  /** Graine des tirages au sort (dispersion des tirs) : elle vient de qui crée la partie, jamais de la partie. */
  graine?: number
  /** Remplace le générateur à graine, pour les tests. */
  hasard?: () => number
  /** Recopiés tels quels dans le journal, sans que la partie s'en serve : son rang dans ce navigateur, sa date, le numéro de version du jeu. */
  rang?: number
  date?: string
  version?: string
}

export async function creerPartie(options: Options = {}): Promise<Partie> {
  const decor = options.decor ?? STAND_DE_TIR
  const emplacements = Object.entries(decor.emplacements ?? {})
  const physique = await creerPhysique(decor.paves, options.depart ?? decor.depart, emplacements.map(([, volume]) => volume))
  const navigation = await creerNavigation(decor)
  const difficulte = options.difficulte ?? DIFFICULTES.B
  const { goule, brute } = difficulte.ennemis
  const entrees = decor.entrees ?? []
  // Sans décor donné, la partie se joue au stand de tir, sans vagues : les tables de vagues sont écrites pour un décor.
  const poses = options.ennemis ?? (options.decor ? undefined : [])
  // Les vagues citent les entrées par leur rang : une table écrite pour un autre décor s'arrête ici, pas au milieu d'une partie.
  if (!poses)
    for (const [rang, vague] of difficulte.vagues.entries())
      for (const entree of vague.entrees)
        if (!entrees[entree]) throw new Error(`Le décor « ${decor.nom ?? 'sans nom'} » n'a pas l'entrée de rang ${entree} que cite la vague ${rang + 1} du préréglage « ${difficulte.nom} »`)
  const ennemis = creerEnnemis(navigation, physique.lancerRayon, entrees, decor.emplacements, { goule: goule.degats, brute: brute.degats })
  const hasard = options.hasard ?? creerHasard(options.graine ?? 1)
  const arme = creerArme(hasard)
  if (options.seconde) arme.porter(options.seconde)
  let vx = 0
  let vy = 0
  let vz = 0
  /** Axes sur lesquels le dernier pas a été arrêté par le décor. */
  let bloque = { x: false, z: false }
  const journal: Journal = {
    rang: options.rang ?? null,
    date: options.date ?? null,
    version: options.version ?? null,
    decor: decor.nom ?? null,
    difficulte: difficulte.nom,
    graine: options.graine ?? 1,
    vagueDeMort: null,
    duree: 0,
    argentGagne: 0,
    argentDepense: 0,
    partConstructions: 0,
    toutAchete: null,
    vagues: [],
  }
  /** Ouvre la vague suivante du journal, dès l'intermède qui la précède : les achats et les poses de cet intermède sont pour elle. */
  const ouvrir = (numero: number) => journal.vagues[journal.vagues.push({ numero, duree: 0, entreDeuxDerniers: null, achats: [], constructions: [], detruites: [], degats: [], replacements: 0 }) - 1]!
  let vagueDuJournal = ouvrir(1)
  /** Ce que le joueur a dépensé en poses et en réparations. */
  let construit = 0
  /** Les pas où sont morts les deux derniers ennemis tués de la vague en cours. */
  let morts: number[] = []
  /** Pour chaque ennemi qui donne au joueur le signal d'un coup, depuis combien de pas l'état le montre : c'est ce que l'écran a affiché avant le dégât. */
  let signaux = new Map<number, number>()
  /** « Tout est acheté » : les deux armes payantes au moins une fois, et les trois atouts. */
  const TOUT: string[] = [...Object.keys(ARMES).filter((nom) => nom !== 'pistolet'), ...Object.keys(ATOUTS)]
  const etat: Etat = {
    pas: 0,
    joueur: { x: 0, z: 0, pieds: 0, auSol: false },
    vie: JOUEUR.vie,
    vieMax: JOUEUR.vie,
    armure: options.armure ?? 0,
    argent: difficulte.argentDeDepart,
    arme: arme.etat,
    atouts: [],
    rabais: 0,
    boites: [],
    liste: null,
    panier: { papier: [], enRoute: [], arrivee: [] },
    kits: options.kits ?? 0,
    emplacements: emplacements.map(([nom]) => ({ nom, solidite: 0, etat: 'vide', touche: false })),
    invite: null,
    vague: 0,
    moment: 'intermede',
    compteARebours: PAS_INTERMEDE,
    restants: 0,
    ennemis: [],
    signal: false,
    finie: false,
    evenements: [],
    journal,
    compteurs: { mursTraverses: 0, sorties: 0, tues: 0, coupsRecus: 0, replacements: 0 },
  }
  function gagner(montant: number) {
    etat.argent += montant
    journal.argentGagne += montant
  }
  function depenser(prix: number, construction: boolean) {
    etat.argent -= prix
    journal.argentDepense += prix
    if (construction) construit += prix
    journal.partConstructions = journal.argentDepense > 0 ? construit / journal.argentDepense : 0
  }

  function lireJoueur() {
    const j = physique.joueur()
    etat.joueur = { x: j.x, z: j.z, pieds: j.y, auSol: j.auSol }
  }
  lireJoueur()

  /** Le point d'achat dont le carré porte les pieds du joueur, à son niveau. */
  function pointDAchat() {
    const { x, z, pieds } = etat.joueur
    return (Object.keys(ARTICLES) as PointDAchat[]).find((nom) => {
      const carre = decor.pointsDAchat?.[nom]
      return carre && x >= carre.x[0] && x <= carre.x[1] && z >= carre.z[0] && z <= carre.z[1] && Math.abs(pieds - carre.niveau) <= MEME_NIVEAU
    })
  }
  const prixDe = (nom: Article) => (nom === 'kit' ? prixDuGeste(difficulte.barricade, false, etat.rabais) : difficulte.prix[nom])
  /** La liste à afficher : pendant l'intermède, les articles du point d'achat où se tient le joueur. */
  function lister(): Etat['liste'] {
    if (etat.moment !== 'intermede') return null
    const point = pointDAchat()
    if (!point) return null
    const { portees } = arme.etat
    const possede = (article: Article) => portees.some((portee) => portee.nom === article) || etat.atouts.some((atout) => atout === article)
    // Les munitions n'ont rien à remplir quand toutes les réserves sont pleines : celle du pistolet l'est toujours.
    const plein = (article: Article) =>
      (article === 'munitions' && portees.every((portee) => portee.reserve >= ARMES[portee.nom].reserve)) ||
      (article === 'soins' && etat.vie >= etat.vieMax) ||
      (article === 'armure' && etat.armure >= JOUEUR.armure)
    if (point === 'panier') {
      // Au panier tout se commande une vague à l'avance : rien n'est « plein », sauf les munitions de qui ne porte aucune arme
      // payante (une arme commandée arrive réserve pleine). Une livraison se prend en entrant dans le carré, avant la liste, et le
      // panier n'est en route que pendant la vague : la liste ne se lit donc jamais avec une commande en cours.
      const { papier } = etat.panier
      return {
        point,
        articles: ARTICLES.panier.map((nom) => {
          const prix = prixDe(nom)
          const inscrits = papier.filter((a) => a.nom === nom).length
          const unique = nom === 'pompe' || nom === 'assaut' || nom in ATOUTS
          const encore = inscrits < (nom === 'kit' ? KITS_PAR_COMMANDE : 1) && prix <= etat.argent
          const etatArticle: EtatArticle =
            unique && possede(nom) ? 'possede' : nom === 'munitions' && !portees[1] ? 'plein' : encore ? 'disponible' : inscrits ? 'inscrit' : 'tropCher'
          return { nom, prix, etat: etatArticle, inscrits }
        }),
      }
    }
    return {
      point,
      articles: ARTICLES[point].map((nom) => {
        const prix = prixDe(nom)
        return { nom, prix, etat: possede(nom) ? 'possede' : plein(nom) ? 'plein' : prix > etat.argent ? 'tropCher' : 'disponible', inscrits: 0 }
      }),
    }
  }
  etat.liste = lister()

  const vagues = creerVagues(etat, difficulte, entrees, ennemis)
  const construction = creerConstruction(etat, emplacements, difficulte, physique, navigation, (prix) => depenser(prix, true), !!decor.pointsDAchat?.panier)
  for (const nom of options.barricades ?? []) construction.dresser(nom)
  etat.invite = construction.inviter()

  /** L'achat de l'article de ce rang dans la liste affichée : fait, son prix est retiré ; refusé, rien n'est retiré. Les deux se disent. */
  function acheter(rang: number) {
    const article = etat.liste?.articles[rang]
    if (!etat.liste || !article) return
    const { nom, prix } = article
    if (etat.liste.point === 'panier') {
      // Inscrit et plus rien à ajouter : la touche raye l'article (tous ses kits) et rend ce qui a été payé.
      if (article.etat === 'inscrit') {
        const rendu = etat.panier.papier.filter((a) => a.nom === nom).reduce((somme, a) => somme + a.prix, 0)
        etat.panier.papier = etat.panier.papier.filter((a) => a.nom !== nom)
        depenser(-rendu, nom === 'kit')
        return void etat.evenements.push({ type: 'rature', article: nom, prix: rendu })
      }
      if (article.etat !== 'disponible') return void etat.evenements.push({ type: 'refus', article: nom, raison: article.etat })
      depenser(prix, nom === 'kit')
      etat.panier.papier.push({ nom, prix })
      return void etat.evenements.push({ type: 'achat', article: nom, point: 'panier', prix })
    }
    if (article.etat !== 'disponible') return void etat.evenements.push({ type: 'refus', article: nom, raison: article.etat as 'possede' | 'plein' | 'tropCher' })
    depenser(prix, false)
    recevoir(nom)
    etat.evenements.push({ type: 'achat', article: nom, point: etat.liste.point, prix })
    noter({ article: nom, point: etat.liste.point, prix })
  }
  /** L'achat entre au journal de la vague qui vient ; tout acheté se note au premier achat qui complète la liste. */
  function noter(achat: (typeof vagueDuJournal.achats)[number]) {
    vagueDuJournal.achats.push(achat)
    const achetes = journal.vagues.flatMap((v) => v.achats.map((a): string => a.article))
    if (journal.toutAchete === null && TOUT.every((article) => achetes.includes(article))) journal.toutAchete = vagueDuJournal.numero
  }
  /** L'effet d'un article, au moment où le joueur l'a en main. */
  function recevoir(nom: Article) {
    if (nom === 'kit') etat.kits++
    else if (nom === 'pompe' || nom === 'assaut') arme.porter(nom)
    else if (nom === 'munitions') arme.remplir(1)
    else if (nom === 'soins') etat.vie = etat.vieMax
    else if (nom === 'armure') etat.armure = JOUEUR.armure
    else {
      etat.atouts.push(nom)
      if (nom === 'cuirEpais') etat.vieMax += ATOUTS.cuirEpais.vie
      if (nom === 'bricoleur') etat.rabais = ATOUTS.bricoleur.rabais
    }
  }

  return {
    etat,
    avancer({ avant, droite, lacet, tangage, sprint, saut, tir, viser, recharger, ecourter, interagir, prendre, acheter: rang }) {
      if (etat.finie) return
      etat.evenements = []
      const p = DEPLACEMENT
      const { auSol } = etat.joueur
      // L'achat d'abord, dans la liste que le joueur avait sous les yeux : une arme achetée peut tirer à ce pas.
      if (rang !== null) acheter(rang)

      // Le tir part des yeux, avant le déplacement du pas.
      const balles = arme.avancer({ tir, viser, recharger, prendre, lacet, tangage, rechargement: etat.atouts.includes('mainsSures') ? ATOUTS.mainsSures.rechargement : 1 })
      if (balles) {
        const yeux: Triplet = [etat.joueur.x, etat.joueur.pieds + HAUTEUR_YEUX, etat.joueur.z]
        const { degats } = ARMES[arme.etat.portees[arme.etat.enMain]!.nom]
        etat.evenements.push({ type: 'tir' })
        for (const balle of balles) {
          const distance = physique.lancerRayon(yeux, balle, PORTEE)
          // La balle s'arrête au premier obstacle : un ennemi devant le décor la reçoit, un ennemi derrière un mur non.
          const touche = ennemis.tirer(yeux, balle, distance ?? PORTEE, degats)
          if (touche?.mort) {
            etat.compteurs.tues++
            morts = [...morts.slice(-1), etat.pas]
            gagner(difficulte.ennemis[touche.type].gain)
            // Munitions lâchées : par tirage à graine, et seulement si le joueur porte une arme payante. La boîte reste où l'ennemi est mort.
            if (arme.etat.portees[1] && hasard() < difficulte.chanceMunitions) etat.boites.push({ x: touche.corps.x, z: touche.corps.z, pieds: touche.corps.pieds })
          }
          if (!touche && distance !== null)
            etat.evenements.push({ type: 'impact', point: [yeux[0] + balle[0] * distance, yeux[1] + balle[1] * distance, yeux[2] + balle[2] * distance] })
        }
      }

      // Le sprint n'agit qu'en avançant ; tirer, viser ou recharger le coupe.
      const occupe = tir || viser || arme.etat.recharge > 0
      const allure = sprint && avant > 0 && !occupe ? p.sprint : p.marche
      const norme = Math.max(1, Math.hypot(avant, droite))
      const sin = Math.sin(lacet)
      const cos = Math.cos(lacet)
      const voulueX = ((-sin * avant + cos * droite) / norme) * allure
      const voulueZ = ((-cos * avant - sin * droite) / norme) * allure
      // Contre un obstacle, la vitesse demandée est gardée tant qu'on pousse (un saut pris collé passe dès l'obstacle franchi)
      // et oubliée dès qu'on cesse de pousser : sinon il faudrait la freiner, sans bouger, avant de repartir.
      if (bloque.x && voulueX * vx <= 0) vx = 0
      if (bloque.z && voulueZ * vz <= 0) vz = 0
      ;[vx, vz] = versVitesse(vx, vz, voulueX, voulueZ, acceleration(auSol), PAS)

      // La vitesse verticale n'est remise à zéro au sol que si elle descend : sinon un saut pris collé à l'estrade est annulé.
      if (auSol && vy <= 0) vy = 0
      // Pas de nouveau saut tant que le joueur monte : le long d'une arête, la physique le dit encore « au sol ».
      if (auSol && saut && vy <= 0) vy = vitesseDeSaut(PAS)
      vy -= p.gravite * PAS
      const { x: x0, z: z0 } = etat.joueur
      // Les ennemis barrent le passage, par cette règle et sans corps physique : là où ils étaient à la fin du pas précédent.
      // La règle vaut pour le déplacement réel, celui que la physique rendrait ; le vertical passe toujours.
      const [dx, dz] = barrer(vx * PAS, vz * PAS, etat.joueur, etat.ennemis, (x, z) => physique.prevoirJoueur(x, vy * PAS, z))
      physique.deplacerJoueur(dx, vy * PAS, dz)
      lireJoueur()
      bloque = {
        x: Math.abs(etat.joueur.x - x0) < Math.abs(vx * PAS) / 2,
        z: Math.abs(etat.joueur.z - z0) < Math.abs(vz * PAS) / 2,
      }

      const { x, z, pieds } = etat.joueur
      const sorti = horsDuDecor(decor, x, pieds, z)
      if (sorti || physique.joueurDansLeDecor()) etat.compteurs.mursTraverses++
      if (sorti) {
        etat.compteurs.sorties++
        physique.placerJoueur(decor.depart.x, decor.depart.z, decor.depart.pieds)
        vx = vy = vz = 0
        bloque = { x: false, z: false }
        lireJoueur()
      }
      // Une boîte de munitions est ramassée en passant à moins d'un mètre d'elle, au même niveau : elle rend sa part à chaque réserve.
      etat.boites = etat.boites.filter((boite) => {
        const loin = Math.hypot(boite.x - etat.joueur.x, boite.z - etat.joueur.z) >= RAYON_RAMASSAGE || Math.abs(etat.joueur.pieds - boite.pieds) > MEME_NIVEAU
        if (!loin) arme.remplir(PART_BOITE)
        return loin
      })

      // Le déroulement. Des ennemis posés à la création en tiennent lieu : ils apparaissent au premier pas, et rien d'autre.
      if (poses) {
        if (etat.pas === 0) for (const depart of poses) ennemis.ajouter(depart.type, depart, difficulte.ennemis[depart.type].vie)
      } else if (vagues.lancer(ecourter)) {
        // La vague commence : le panier remonte avec le papier et l'argent.
        for (const { nom, prix } of etat.panier.papier) noter({ article: nom, point: 'panier', prix })
        etat.panier.enRoute.push(...etat.panier.papier.map((a) => a.nom))
        etat.panier.papier = []
        // Les munitions lâchées pendant la vague précédente disparaissent à la fin de l'intermède qui l'a suivie.
        etat.boites = []
        morts = []
      }
      const construit = construction.construire(interagir)
      if (construit) vagueDuJournal.constructions.push(construit)

      const regard = { ...etat.joueur, lacet }
      vagues.apparaitre(regard)

      const { coups, frappes, replacements } = ennemis.avancer(regard, etat.emplacements)
      etat.ennemis = ennemis.etat()
      etat.signal = etat.ennemis.some((e) => e.signal && e.vise === null)
      etat.compteurs.replacements += replacements
      vagueDuJournal.replacements += replacements
      vagueDuJournal.detruites.push(...construction.frapper(frappes))
      for (const { ennemi, type, allonge } of coups) {
        // Tant qu'il en reste, l'armure prend sa part du coup, dans la limite de ce qu'il en reste ; la vie prend le reste.
        const { degats } = difficulte.ennemis[type]
        const pare = Math.min(etat.armure, degats * JOUEUR.partArmure)
        etat.armure -= pare
        etat.vie = Math.max(0, etat.vie - (degats - pare))
        etat.compteurs.coupsRecus++
        etat.evenements.push({ type: 'coup', ennemi, degats, allonge })
        // Le journal note ce que l'état a montré avant ce coup : les pas de signal de cet ennemi, comptés jusqu'au pas précédent.
        vagueDuJournal.degats.push({ points: degats, signal: signaux.get(ennemi) ?? 0 })
      }
      signaux = new Map(etat.ennemis.filter((e) => e.signal && e.vise === null).map((e) => [e.id, (signaux.get(e.id) ?? 0) + 1]))
      etat.finie = etat.vie <= 0
      if (etat.finie) journal.vagueDeMort = etat.vague
      if (etat.moment === 'vague') vagueDuJournal.duree++
      // À la fin de la vague, sa prime est versée.
      if (vagues.finir()) {
        // Le panier redescend avec la commande de l'intermède précédent : elle attend le joueur au pied de la grue.
        etat.panier.arrivee.push(...etat.panier.enRoute)
        etat.panier.enRoute = []
        gagner(difficulte.prime)
        etat.evenements.push({ type: 'prime', montant: difficulte.prime })
        vagueDuJournal.entreDeuxDerniers = morts.length === 2 ? morts[1]! - morts[0]! : null
        vagueDuJournal = ouvrir(etat.vague + 1)
      }
      // Une livraison se prend en passant au panier, à tout moment, même pendant une vague.
      if (etat.panier.arrivee.length && !etat.finie && pointDAchat() === 'panier') {
        // Les soins en dernier : ils rendent toute la vie, celle du Cuir épais du même papier comprise.
        for (const nom of etat.panier.arrivee.toSorted((a, b) => +(a === 'soins') - +(b === 'soins'))) recevoir(nom)
        etat.evenements.push({ type: 'livraison', articles: etat.panier.arrivee })
        etat.panier.arrivee = []
      }
      etat.restants = vagues.enAttente() + etat.ennemis.length
      etat.liste = lister()
      journal.duree = ++etat.pas
    },
    liberer() {
      navigation.liberer()
      physique.liberer()
    },
  }
}
