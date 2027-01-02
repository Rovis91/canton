// La partie : toute la logique du jeu, avancée pas à pas, sans affichage (docs/DECISIONS.md, « Architecture »).
import { FEU, GRENADE, creerGrenades, type EtatGrenade, type EvenementCocktail, type EvenementGrenade } from '../grenade/grenade.ts'
import { ARTICLES, ATOUTS, COCKTAILS, GRENADES, KITS_PAR_COMMANDE, MINES_PAR_COMMANDE, BARBELES_PAR_COMMANDE, SORTE_DU_KIT, estKit, prixDuKit, tourellesPayees, type Article, type Atout, type PointDAchat, tourelleEnVente, RECETTES } from './achats.ts'
import { BARBELE, COMPTEURS, KITS, MINE, TAILLES, creerKits, seDresse, viserLaPose, type Apercu, type DemandeDePose, type Kits, type SorteDePiece } from './pose.ts'
import { atteintVolume, bronze, creerCorpsACorps } from './corpsACorps.ts'
import { creerConstruction } from './construction.ts'
import { MATERIAUX, type Materiau, MEME_NIVEAU, STAND_DE_TIR, auPlusPres, distanceAuRayon, distanceAuVolume, horsDuDecor, seRecouvrent, type Decor, type Surface, type Fermeture, type SorteDeCassable, type Volume } from './decor.ts'
import { ACCES, creerAcces, type AccesScelle } from './scelles.ts'
import { POINTS, multiplicateur } from './score.ts'
import { PORTEE_DU_TAS, repandre, type Poches, type Tas } from './materiaux.ts'
import { BOSS, type Plaque } from './boss.ts'
import { creerCaisses, garnir, type Caisse, type Contenu } from './caisses.ts'
import { ARMES, BALLES_BOITE, PART_BOITE, armeEnMain, creerArme, estLourde, type EtatArme, type NomArme } from './arme.ts'
import { composerVague, renfort, DIFFICULTES, type Difficulte } from './difficulte.ts'
import { EQUIPE, aRelever, type Chute, type Equipe, type Equipier, type Place } from './equipe.ts'
import type { Cause, Journal } from './journal.ts'
import type { Membre } from './membres.ts'
import { DERNIERS, TYPES, contreLui, creerEnnemis, hauteurDe, type Barricade, type Depart, type EtatEnnemi, type TypeEnnemi } from './ennemis.ts'
import { creerGrappin, type EtatGrappin } from './grappin.ts'
import { FILET, creerFilets, type EtatFilet } from './filet.ts'
import { ACCALMIE, RATION, creerLagune, type EtatLagune, type EvenementLagune } from './lagune.ts'
import { MAX_ENNEMIS, creerNavigation, type Point } from './navigation.ts'
import { creerOuvertures, zoneEn, type EtatFermeture, type EtatPassage } from './ouvertures.ts'
import { auRepos, marcher, type Allant } from './marche.ts'
import { PAS, creerHasard, enPas } from './pas.ts'
import { HAUTEUR_JOUEUR, HAUTEUR_YEUX, RAYON_JOUEUR, creerPhysique, type Solides, type Triplet } from './physique.ts'
import { creerRevenants, type Gisant } from './revenants.ts'
import { BOURSE, RADIATION, REPARATION, REPIT, creerSanctuaire, irradiation, type EtatSanctuaire, type EvenementSanctuaire } from './sanctuaire.ts'
import { PAS_INTERMEDE, creerVagues } from './vagues.ts'
import { creerTourelles } from './tourelle.ts'
import { FACTEUR_TOURELLE, MESURES, type Tetes, type Zone } from './zones.ts'

export { PAS } from './pas.ts'
export { HAUTEUR_JOUEUR, HAUTEUR_YEUX, RAYON_JOUEUR } from './physique.ts'

/** De combien une balle peut manquer un bidon et l'allumer quand même, en mètres par mètre de distance. */
const BIDON_FROLE = 0.06
const PORTEE = 100
/** Après la victoire : trois secondes où le joueur bouge encore et où rien n'arrive, puis la partie s'arrête (spec #68, S19). */
export const PAS_DE_VICTOIRE = enPas(3)
/** Une balle dans le gong ou la cloche ne sonne que si la précédente a plus d'une seconde : une rafale est un seul coup, elle ne lance pas deux vagues. */
const RAFALE = enPas(1)
/** Le joueur : sa vie au début de la partie, son armure quand elle est pleine, et la part de chaque coup qu'elle prend tant qu'il lui en reste. */
export const JOUEUR = { vie: 100, armure: 100, partArmure: 0.5 }
// Fixée par la spec : la distance au sol sous laquelle une boîte de munitions est ramassée ; un tas de matériaux, de même.
const RAYON_RAMASSAGE = 1
/** Jusqu'où le joueur voit tomber une percée, et jusqu'où on lui montre un passage à refaire, en mètres (#122). */
const VUE_D_UNE_FERMETURE = 45
const PRES_DU_PASSAGE = 14
/** Les secondes où la terre tremble avant que le boss paraisse. */
export const SEISME = 3.5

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
  /** Tenu, il repart à chaque retombée : les sauts s'enchaînent. */
  saut: boolean
  accroupi: boolean
  /** Clic de tir tenu. */
  tir: boolean
  viser: boolean
  recharger: boolean
  /** Donner un coup au corps à corps, un par appui : à l'ennemi devant soi, sinon au gong, sinon à un cassable. */
  frapper: boolean
  /** Lancer une grenade de la réserve. Comme le coup, il interrompt le rechargement ; l'arme à feu et la mailloche attendent la fin du geste. */
  lancer: boolean
  /** Lancer un cocktail de la réserve, du même geste. */
  cocktail: boolean
  /** Tenue une demi-seconde, l'intermède finit et la vague commence : pour les essais et les décors sans gong, aucune touche ne la donne. */
  ecourter: boolean
  /** L'objet qu'il s'apprête à poser, et son orientation ; null : aucun. L'arme à feu se tait tant qu'il l'a en main. */
  apercu: DemandeDePose | null
  /** Le poser là où il se voit, si rien ne l'empêche. */
  poser: boolean
  /** Un appui devant un tas de matériaux le ramasse, devant une caisse ouverte prend ce qu'elle contient. Touche tenue devant un emplacement, pendant l'intermède : au bout de la durée de pose, la barricade est posée ou réparée. */
  interagir: boolean
  /** Touche tenue une seconde sur une barricade posée qu'on regarde : il est démonté, son kit perdu. */
  demonter: boolean
  /** Prendre en main l'arme portée de ce rang (`Etat.arme.portees`) : 0 le pistolet ou la paire, puis les armes payantes. Sans effet s'il n'y en a pas. */
  prendre: number | null
  /** L'article de ce rang dans la liste affichée (`Etat.liste`) : l'acheter ; au panier, en inscrire un sur le ticket. Sans effet sans liste. */
  acheter: number | null
  /** Au panier : ôter du ticket un article de ce rang. */
  retirer: number | null
  /** Au panier : payer le ticket : le panier part avec. */
  valider: boolean
}

export const COMMANDES_NEUTRES: Commandes = {
  avant: 0,
  droite: 0,
  lacet: 0,
  tangage: 0,
  sprint: false,
  saut: false,
  accroupi: false,
  tir: false,
  viser: false,
  recharger: false,
  frapper: false,
  lancer: false,
  cocktail: false,
  ecourter: false,
  apercu: null,
  poser: false,
  interagir: false,
  demonter: false,
  prendre: null,
  acheter: null,
  retirer: null,
  valider: false,
}

/**
 * Où en est un article de la liste : à acheter, déjà possédé (une arme portée, un atout), sans rien à remplir (soins, armure,
 * munitions), ou trop cher. Au panier, trop cher se juge sur ce qui reste une fois le ticket payé ; inscrit : sur le ticket, sans
 * pouvoir en ajouter ; commande : payé et en route, sans pouvoir en ajouter ; tropTot : pas encore en vente à cette vague ;
 * manque : à l'atelier, il n'a pas les matériaux.
 */
export type EtatArticle = 'disponible' | 'tropTot' | 'possede' | 'plein' | 'tropCher' | 'inscrit' | 'commande' | 'manque'

/** Ce qui s'est passé pendant le dernier pas, pour l'affichage et le son. */
export type Evenement = Fait & {
  /** En coop : le rang de celui qui en est l'auteur, si ce n'est pas celui qui le lit. */
  par?: number
}
/** Ce qu'on perçoit d'un coéquipier. `tir` et `coup` : son arme, et pour un tir d'où à où. */
export interface FaitDEquipier {
  type: 'equipier'
  rang: number
  geste: 'tir' | 'coup' | 'aTerre' | 'releve' | 'mort' | 'revient' | 'arrive' | 'part'
  arme?: NomArme
  de?: Triplet
  vers?: Triplet
}
type Fait =
  | FaitDEquipier
  | { type: 'tir' }
  | { /** Cette tourelle tire. Son `touche` suit, au même pas. */ type: 'tirTourelle'; emplacement: string }
  | { type: 'impact'; point: Triplet; /** À la surface de l'eau. */ eau?: true }
  | { /** Le joueur donne un coup au corps à corps, et ce qu'il touche. */ type: 'corpsACorps'; touche: 'ennemi' | 'gong' | 'cassable' | null; /** La hallebarde du temple, qui fauche tous ceux de devant. */ hallebarde?: true }
  | { /** Le gong sonne, frappé ou touché d'une balle, en ce point, ou la cloche du quai ; entre deux vagues, la suivante commence. */ type: 'gong'; point: Triplet; cloche?: true }
  | { /** Le joueur reçoit un coup de cet ennemi (son `id`) : ces points sont retirés à son armure et à sa vie. */ type: 'coup'; ennemi: number; degats: number; /** Porté à l'allonge, sur un joueur hors d'atteinte (perché, coincé là où les ennemis ne vont pas). */ allonge: boolean }
  | { /** Une vague commence. */ type: 'vague'; numero: number }
  | { /** Une vague est finie : sa prime est versée. */ type: 'prime'; montant: number }
  | { /** La dernière vague est finie : la partie est gagnée. Suit sa `prime`. */ type: 'victoire' }
  | { /** Un article est acheté, son prix retiré, ou fabriqué à l'atelier, ses matériaux retirés ; au panier il est seulement inscrit sur le ticket, qui se paie à l'événement `commande`. */ type: 'achat'; article: Article; point: PointDAchat; prix: number }
  | { /** Un achat est refusé : rien n'est retiré ni inscrit. */ type: 'refus'; article: Article; raison: Exclude<EtatArticle, 'disponible'> }
  | { /** Un article est ôté du ticket du panier. */ type: 'rature'; article: Article; prix: number }
  | { /** Le ticket est payé et part aussitôt avec le panier : ses lignes, `prix` pour la ligne entière, et le total retiré. */ type: 'commande'; lignes: { nom: Article; quantite: number; prix: number }[]; total: number }
  | { /** Le joueur prend au panier ce qu'il avait commandé. */ type: 'livraison'; articles: Article[]; /** Au village flottant : lancées par les veilleurs. */ lancees?: true }
  | { /** Une pièce est posée sur cet emplacement, ou une barricade réparée : son prix est retiré. Une tourelle qui change de place prend un nouveau nom et son ancien quitte `Etat.emplacements` au même pas. */ type: 'pose' | 'reparation'; emplacement: string; prix: number }
  | { /** Le joueur commence à forcer cette caisse scellée, puis elle s'ouvre. */ type: 'force' | 'descelle'; caisse: string }
  | { /** Il prend dans cette caisse ce qui rentre sur lui. */ type: 'butin'; caisse: string; contenu: Contenu }
  | { /** Le joueur commence à forcer cet accès scellé, puis il s'ouvre pour toute la partie et donne des matériaux. */ type: 'acces'; etape: 'force' | 'ouvert'; scelle: string }
  | { /** Une zone du quartier s'ouvre (#113) : des coups derrière ses fermetures, puis elles tombent. `de` : la vague qui vient, le joueur qui les débarre de l'intérieur, ou le joueur entré là pendant une vague. */ type: 'zone'; etape: 'coups' | 'ouverte'; de: 'vague' | 'joueur'; zones: string[]; fermetures: string[] }
  | { /** Le joueur commence à débarrer cette fermeture, ou à refaire ce passage ; le passage est fait. */ type: 'passage'; etape: 'debut' | 'fait'; sorte: 'fermeture' | 'passage'; nom: string }
  | { /** La terre tremble : le boss arrive. */ type: 'seisme' }
  | { /** Il prend un pistolet : le premier, ou le second, et en a un dans chaque main. */ type: 'pistolet'; nom: 'pistolet' | 'paire' }
  | { /** Il ramasse un tas de ce matériau (`Etat.poches`). */ type: 'materiau'; sorte: Materiau }
  | { /** Une mine est posée en ce point : elle s'arme un peu après (`Etat.mines`). */ type: 'mine'; mine: string; point: Triplet }
  | { /** Des barbelés sont posés en ce point, puis écrasés par ceux qui les ont traversés. */ type: 'barbele'; etape: 'pose' | 'ecrase'; barbele: string; point: Triplet }
  | { /** Un ennemi a marché sur cette mine : elle donne son signal, puis saute. */ type: 'declic'; mine: string; point: Triplet }
  | { /** Le joueur a démonté cette pièce : elle n'est déjà plus dans `Etat.emplacements`. */ type: 'demontage'; emplacement: string; sorte: SorteDePiece; volume: Volume }
  | { /** Cet ennemi (son `id`) frappe la barricade de cet emplacement : ces points sont retirés à sa solidité. */ type: 'frappe'; emplacement: string; ennemi: number; degats: number }
  | { /** La barricade ou le cassable de cet emplacement est détruit. */ type: 'chute'; emplacement: string }
  | { /** Cet ennemi (son `id`) meurt, les pieds en ce point, en l'air s'il sautait ou grimpait : pour son animation et son râle. */ type: 'mort'; ennemi: number; sorte: TypeEnnemi; point: Triplet; cause: Exclude<Cause, 'ennemi'>; /** Où il a été touché ; null pour une explosion. */ zone: Zone | null; /** D'où vient ce qui le tue : vecteur unitaire, dans le sens du coup. */ direction: Triplet; /** Il se relèvera une ou deux vagues plus tard (`Etat.gisants`) : il tombe sans rien perdre de plus. */ revient?: true }
  | { /** Une balle, un plomb, un coup ou une balle de tourelle atteint cet ennemi (son `id`), mortel ou non : ces points lui sont retirés. Précède son événement `mort`. */ type: 'touche'; ennemi: number; sorte: TypeEnnemi; zone: Zone; point: Triplet; direction: Triplet; degats: number; cause: 'balle' | 'coup' | 'tourelle' }
  | { /** Une plaque de plomb du boss prend ce coup à sa place, et saute s'il était de trop. En tient lieu de `touche`. */ type: 'plomb'; ennemi: number; plaque: Plaque; tombe: boolean; point: Triplet; direction: Triplet }
  | { /** Un pêcheur lance ce filet (son `id`) ; il prend le joueur, qui va moins vite tant que dure `Etat.entrave` ; ou il retombe là sans l'avoir pris. */ type: 'filet'; etape: 'lance' | 'prise' | 'retombe'; filet: number; point: Triplet }
  | { /** Le boss (son `id`) balance son grappin, puis le lance ; il accroche le joueur et le ramène vers lui (`Etat.grappin`), jusqu'à ce que le boss ait assez encaissé ; ou il retombe, manqué ou lâché. */ type: 'grappin'; etape: 'balance' | 'lance' | 'prise' | 'rompu' | 'retombe'; ennemi: number; point: Triplet }
  | { /** Un bidon est allumé : il donne son signal, puis explose. */ type: 'allumage'; bidon: string }
  | { /** Un bidon, une grenade ou une mine explose en ce point : ces points sont retirés à l'armure et à la vie du joueur, 0 s'il n'est pas atteint. */ type: 'explosion'; bidon: string | null; /** Son `id`. */ grenade?: number; /** Son `nom`. */ mine?: string; point: Triplet; rayon: number; degats: number }
  | Exclude<EvenementGrenade, { type: 'explosion' }>
  | EvenementCocktail
  | EvenementLagune
  | EvenementSanctuaire
  | { /** Le boss cogne à la porte blindée du quai, puis l'enfonce (#121) ; `sortie` : la partie est gagnée, et l'on peut partir. */ type: 'blindee'; etape: 'coups' | 'enfoncee' }
  | { type: 'sortie' }
  | { /** L'air irradié du temple lui a retiré ces points de vie. */ type: 'radiation'; degats: number }
  | { /** Un mur du temple est réparé. */ type: 'murRepare'; point: Triplet }
  | { /** Le joueur se tient dans ce feu (son `id`), allumé en ce point : ces points sont retirés à son armure et à sa vie. */ type: 'brulure'; feu: number; point: Triplet; degats: number }

/** Ce qui se tient sur un emplacement : rien, ou une barricade, et ce qu'il lui reste de solidité. */
export interface EtatEmplacement extends Barricade {
  volume: Volume
  /** Posée par le joueur, là où il a voulu : elle n'est pas dans le décor. */
  posee?: true
  /** Une tourelle seulement : où elle regarde, avec les angles du joueur (lacet 0 vers -z, tangage positif vers le haut)… */
  regard?: { lacet: number; tangage: number }
  /** … et à combien de mètres est l'ennemi le plus proche, masqué ou non ; null, aucun en jeu. */
  proche?: number | null
  /** Elle vient de recevoir un coup. */
  touche: boolean
  /** L'emplacement porte un cassable de cette sorte, pas une barricade : debout dès le début, il ne se pose ni ne se répare. */
  cassable?: SorteDeCassable
}

/** Ce que le joueur lit devant un emplacement. */
export interface Invite {
  emplacement: string
  action: 'poser' | 'reparer'
  prix: number
  /** Ce qui empêche le geste : on ne construit qu'entre les vagues ; le joueur est dans le volume (« Recule pour poser ») ; il n'a pas assez d'argent. */
  refus: 'vague' | 'dedans' | 'tropCher' | null
  /** La part du geste déjà faite, de 0 à 1, tant que la touche est tenue. */
  geste: number
}

/** Un champ propre à un joueur se déclare aussi dans `PERSONNEL`, plus bas ; tout autre est à toute l'équipe. */
export interface Etat extends Kits {
  /** Nombre de pas joués. */
  pas: number
  /** De quel joueur parle cet état : sa place, sa vie, ce qu'il porte, ce qu'il a sous les yeux. Seul, 0. */
  rang: number
  /** Tous ceux qui jouent, lui compris ; vide, seul. */
  equipiers: Equipier[]
  /** Il est tombé ; null : il est debout. Seul, la partie finit avant. */
  chute: Chute | null
  /** Combien de fois la partie l'a mis ailleurs d'elle-même. */
  remis: number
  /** La partie gagnée, à plusieurs : les secondes que ceux qui sont au départ attendent encore les autres. */
  attente?: number
  joueur: { x: number; z: number; /** Hauteur des pieds. */ pieds: number; auSol: boolean; /** Hauteur des yeux au-dessus des pieds : plus bas accroupi. */ yeux: number }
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
  /** Les morts qui se relèveront, et depuis combien de pas chacun remue. */
  gisants: Gisant[]
  /** Les boîtes de munitions au sol, chacune là où son ennemi est mort. */
  boites: { x: number; z: number; /** Hauteur du sol sous la boîte. */ pieds: number }[]
  /**
   * La liste affichée : pendant l'intermède, celle du point d'achat dans le carré duquel se tient le joueur ; celle de l'atelier, pendant la vague aussi, sans aucun prix ; sinon null. Au panier,
   * `total` est celui du ticket, et `reste` l'argent qui resterait une fois payé.
   */
  liste: { point: PointDAchat; articles: { nom: Article; prix: number; etat: EtatArticle; /** Combien le ticket en porte. */ inscrits: number; /** Ce que coûtent ceux-là ensemble ; `prix` est celui du prochain. */ somme: number }[]; total: number; reste: number } | null
  /**
   * La commande au panier : le ticket en cours, pas encore payé, qui attend l'intermède suivant s'il ne l'est pas ; ce qui est payé,
   * parti aussitôt, et arrive à l'intermède suivant ; ce qui attend le joueur au pied de la grue.
   */
  panier: { ticket: Article[]; enRoute: Article[]; arrivee: Article[] }
  /** Les mines posées, là jusqu'à ce qu'un ennemi marche dessus ; armées à partir du pas `armee`, elles sautent au pas `saute` une fois déclenchées. */
  mines: { nom: string; x: number; z: number; pieds: number; armee: number; saute: number | null }[]
  /** Les barbelés posés : ils freinent les ennemis sans arrêter personne. `reste` : de 1, neufs, à 0, écrasés. */
  barbeles: { nom: string; x: number; z: number; pieds: number; lacet: number; reste: number }[]
  /** Les grenades portées, et celles qui ont quitté la main. */
  reserveDeGrenades: number
  grenades: EtatGrenade[]
  /** Les cocktails, de même, et les feux qu'ils laissent au sol. `reste` : de 1, allumé, à 0, éteint. */
  reserveDeCocktails: number
  cocktails: EtatGrenade[]
  feux: { id: number; x: number; z: number; pieds: number; rayon: number; reste: number }[]
  /** Les filets en l'air. */
  filets: EtatFilet[]
  /** Les pas qu'il reste au joueur pris dans un filet ; 0 : il est libre. */
  entrave: number
  /** Le grappin du boss, en vol ou accroché au joueur ; null : il est rangé. */
  grappin: EtatGrappin | null
  /** Les emplacements du décor, dans son ordre, et ce qui s'y tient. */
  emplacements: EtatEmplacement[]
  /** Les caisses scellées du décor, dans son ordre, toute la partie. */
  caisses: Caisse[]
  /** Celle qui est à portée de main, son nom ; null : aucune. */
  caisseDevant: string | null
  /** Les tas de matériaux au sol (#103), tirés au sort à la création et jamais remplacés, et ce que le joueur en porte. */
  materiaux: Tas[]
  /** Celui qu'un appui sur la touche ramasse, son nom ; null : aucun à portée, ou une pièce en main. */
  tasDevant: string | null
  /** Les pistolets qui restent à prendre, et celui à portée de main. */
  pistolets: { nom: string; x: number; z: number; pieds: number; haut: number; balles: number }[]
  pistoletDevant: string | null
  poches: Poches
  /** Les accès scellés du décor, dans son ordre : fermés, puis ouverts pour toute la partie. */
  scelles: AccesScelle[]
  /** Celui qui est à portée de main, son nom ; null : aucun. */
  scelleDevant: string | null
  /** Les zones ouvertes, ce qui ferme les autres et les passages à refaire (ouvertures.ts) ; vides dans un décor sans zones. */
  ouvertures: { zones: ReadonlySet<string>; fermetures: EtatFermeture[]; cogne: string | null; passages: EtatPassage[] }
  /** Le passage à refaire que le joueur a sous les yeux, de près : on lui montre ce qu'il deviendrait (#122). */
  passageVu: string | null
  /** Ce qu'une touche tenue débarre ou refait, juste devant ; `manque` : le bois qu'il n'a pas. */
  passageDevant: { sorte: 'fermeture' | 'passage' | 'mur'; nom: string; force: number; manque: number } | null
  /** Les points de la partie (score.ts), et par quoi se multiplient les prochains. */
  score: number
  multiplicateur: number
  /** Les bidons du décor : posé, allumé pendant son signal, explosé (il ne revient pas). */
  bidons: { nom: string; x: number; z: number; pieds: number; etat: 'pose' | 'allume' | 'explose' }[]
  /**
   * L'invite : à moins de 3 m d'un emplacement, à son niveau, ce que le joueur peut y faire et à quel prix ; null loin de tout
   * emplacement, et devant une barricade intacte.
   */
  invite: Invite | null
  /** L'objet que le joueur s'apprête à poser, là où il se poserait ; null : aucun en main. */
  apercu: Apercu | null
  /** La pièce posée que le joueur regarde de près : il peut la démonter, ou changer une tourelle de place (`DemandeDePose.deplace`). `geste` : la part déjà faite, de 0 à 1. */
  demontage: { emplacement: string; sorte: SorteDePiece; geste: number } | null
  /** Numéro de la vague en cours, ou de la dernière finie pendant l'intermède qui la suit ; 0 avant la première. */
  vague: number
  /** La partie commence par un intermède, puis alterne vague et intermède. */
  moment: 'intermede' | 'vague'
  /** Pas qu'il reste à l'intermède ; 0 pendant une vague. */
  compteARebours: number
  /** Ennemis qu'il reste à tuer : ceux qui sont en jeu et ceux de la vague qui attendent leur tour. */
  restants: number
  /** Les ennemis en jeu. */
  ennemis: EtatEnnemi[]
  /** Un ennemi au moins donne le signal d'un coup au joueur. Un coup destiné à une barricade ne compte pas. */
  signal: boolean
  /** Combien d'ennemis tiennent en jeu à la fois. */
  plafond: number
  /** L'eau, le bateau, le compagnon et le crabe du village flottant ; null ailleurs. */
  lagune: EtatLagune | null
  /** Les survivants, le bateau, les portes, les palanquins et le dragon du temple ; null ailleurs. */
  sanctuaire: EtatSanctuaire | null
  /** La porte blindée du quai : fermée, sous les coups du boss, ou enfoncée ; null dans un décor sans elle. */
  blindee: 'fermee' | 'coups' | 'enfoncee' | null
  /** La partie gagnée, où aller pour partir (`Options.sortie`) ; le calme revient jusque-là. */
  sortie: Surface | null
  /** La dernière vague est finie. Le joueur bouge encore `PAS_DE_VICTOIRE` pas, sans rien craindre ; `moment` reste 'vague'. Avec une sortie, il reste au calme tant qu'il ne la prend pas. */
  victoire: boolean
  /** Le joueur est mort, ou il a gagné : la partie n'avance plus. */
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
    /** Ennemis restés sur place, renvoyés apparaître ailleurs. */
    replacements: number
  }
}

export interface Partie {
  readonly etat: Etat
  /** `tetes` : où l'écran montre la tête de chaque ennemi, pour que le tir touche ce qu'on vise. `autres` : ce que font ses coéquipiers, chacun à son rang. */
  avancer(commandes: Commandes, tetes?: Tetes, autres?: readonly (Geste | undefined)[]): void
  /** Un coéquipier de plus ; rend son rang. Sans équipement, il commence comme le premier. */
  rejoindre(nom: string, equipement?: Equipement): number
  /** Celui de ce rang est parti, ou revenu : il garde ce qu'il porte. */
  presenter(rang: number, present: boolean): void
  nommer(rang: number, nom: string): void
  /** L'état tel que ce joueur le voit. */
  vueDe(rang: number): Etat
  /** Ce qui est solide à cet instant, pour la page d'un invité. */
  solides(): Solides
  liberer(): void
}

/** Ce que fait un coéquipier pendant un pas. */
export interface Geste {
  commandes: Commandes
  tetes?: Tetes | undefined
  /** De combien de pas son écran retarde : son tir se juge sur les ennemis d'alors. */
  recul?: number
  /** Où il est, calculé chez lui, et `remis` tel qu'il le connaît : plus vieux, la partie l'a mis ailleurs depuis. */
  place?: Etat['joueur'] & { remis: number }
}

export interface Options extends /** Les kits portés au début de la partie, pour les essais : dans le jeu, ils se commandent au panier ou se fabriquent à l'atelier. */ Partial<Kits> {
  /** Sans lui, le départ du décor. */
  depart?: { x: number; z: number; /** Hauteur des pieds au départ (sur l'estrade : 1). */ pieds?: number }
  /**
   * Des ennemis posés au premier pas, à la place des vagues : la partie reste alors dans son premier intermède, dont le compte
   * à rebours ne tourne pas. Pour les décors de test, la mesure et, liste vide, le circuit du robot.
   */
  ennemis?: Depart[]
  /** Sans lui, B. */
  difficulte?: Difficulte
  /** Toutes les zones ouvertes et les passages faits, pour les robots, les outils et les essais ; avec des ennemis posés d'avance, toujours. Un nombre : ouvert comme à cette vague. */
  ouvert?: true | number
  /** Gagnée, la partie ne s'arrête qu'une fois la sortie prise, si le décor en a une : le jeu le demande, pas les robots. */
  sortie?: true
  /** Ce que le joueur apporte du niveau d'avant (#121). */
  equipement?: Equipement
  /** Armure au début de la partie, pour les essais : dans le jeu, le joueur commence sans armure. */
  armure?: number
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
  /** La chance qu'un mort revienne, pour les essais : sans elle, celle de revenants.ts. */
  revenants?: number
  /** Recopiés tels quels dans le journal, sans que la partie s'en serve : son rang dans ce navigateur, sa date, le numéro de version du jeu. */
  rang?: number
  date?: string
  version?: string
}

/** Ce qui est recopié tel quel d'un niveau à l'autre (`emporter`) ; `argent`, `poches` et `score` sont à toute l'équipe, et l'arme n'emmène que `portees` et `enMain` : `Equipement` les ajoute. */
const EMPORTE = ['vie', 'vieMax', 'armure', 'atouts', 'rabais', ...COMPTEURS, 'reserveDeGrenades', 'reserveDeCocktails'] as const satisfies readonly (keyof Etat)[]
/** Ce que l'état dit d'un joueur, et qui change avec lui ; tout le reste est à tous. L'invité (invite.ts) en tire ce qu'il montre sans retard. */
export const PERSONNEL = [...EMPORTE, 'rang', 'chute', 'remis', 'joueur', 'arme', 'liste', 'panier', 'entrave', 'grappin', 'caisseDevant', 'tasDevant', 'pistolets', 'pistoletDevant', 'scelleDevant', 'passageVu', 'passageDevant', 'invite', 'apercu', 'demontage', 'signal', 'evenements'] as const satisfies readonly (keyof Etat)[]
type Personnel = Pick<Etat, (typeof PERSONNEL)[number]>

/** Ce qu'on garde d'un niveau à l'autre (#121) : tout ce qu'on porte, rien de ce qui est posé. */
export interface Equipement extends Pick<Etat, (typeof EMPORTE)[number] | 'argent' | 'poches' | 'score'> {
  portees: EtatArme['portees']
  enMain: number
}
/** Balles, toutes armes comprises, sous lesquelles les veilleurs réapprovisionnent le joueur face au crabe. */
const PRESQUE_VIDE = 60
/** L'équipement d'un joueur à cet instant ; ce qu'il a payé et n'a pas encore pris lui est donné. */
export function emporter(etat: Etat): Equipement {
  const { argent, poches, score, arme: { portees, enMain } } = etat
  const recopie = Object.fromEntries(EMPORTE.map((cle) => [cle, etat[cle]])) as Pick<Etat, (typeof EMPORTE)[number]>
  return structuredClone({ ...recopie, argent, poches, score, portees, enMain })
}

/** Un joueur, avec ce que la partie garde de lui d'un pas à l'autre. */
interface Joueur {
  nom: string
  present: boolean
  perso: Personnel
  arme: ReturnType<typeof creerArme>
  corpsACorps: ReturnType<typeof creerCorpsACorps>
  allant: Allant
  coupsRecus: number
  /** Ses coups reçus, explosions comprises, quand il a forcé une caisse pour la dernière fois. */
  coupsVus: number
  /** Les pas passés à réparer un mur du temple. */
  repare: number
  /** La touche était déjà enfoncée au pas d'avant : un appui ne prend qu'une chose, et tant qu'elle reste tenue il ne sert à rien d'autre. */
  appuyait: boolean
  appuiPris: boolean
  /** Le pas où finit le geste de son dernier lancer. */
  finDuGeste: number
  /** Ce qu'il fait à ce pas. */
  geste: Geste
  avantLePas: Etat['joueur']
  enGeste: boolean
  nage: boolean
  /** Ses mains sont prises. */
  prises: boolean
  interagit: boolean
}
/** Ce qui ne regarde que son auteur : ses coéquipiers n'en savent rien, ou en voient un geste. */
const PRIVES: readonly Evenement['type'][] = ['tir', 'corpsACorps', 'coup', 'achat', 'refus', 'rature', 'commande', 'livraison', 'butin', 'pistolet', 'materiau', 'brulure', 'radiation', 'force']

export async function creerPartie(options: Options = {}): Promise<Partie> {
  const decor = garnir(options.decor ?? STAND_DE_TIR)
  const emplacements = Object.entries(decor.emplacements ?? {})
  const bidons = Object.entries(decor.bidons ?? {})
  // Un bidon arrête le joueur comme une barricade debout : son volume suit ceux des emplacements, et s'éteint quand il explose.
  const physique = await creerPhysique(decor.paves, options.depart ?? decor.depart, [...emplacements, ...bidons].map(([, volume]) => volume))
  const grenades = await creerGrenades(decor)
  const navigation = await creerNavigation(decor)
  const difficulte: Difficulte = options.difficulte ?? DIFFICULTES.B
  // Sans décor donné, la partie se joue au stand de tir, sans vagues : les tables de vagues sont écrites pour un décor.
  const poses = options.ennemis ?? (options.decor ? undefined : [])
  /** Le volume de chaque barricade et cassable, par son nom : ceux du décor, puis les pièces posées. */
  const volumes = Object.fromEntries(emplacements)
  const PREMIER_BIDON = emplacements.length
  const ouvertures = creerOuvertures(decor, options.ouvert ?? !!options.ennemis)
  // Leurs solides : ceux de tous, éteints ; `amenager` allume ce qui est debout.
  const solides = [
    ...Object.entries(decor.fermetures ?? {}).flatMap(([nom, { volume, dessus }]) => [{ nom, rang: physique.ajouter(volume, 'mur') }, ...(dessus ? [{ nom, rang: physique.ajouter(dessus) }] : [])]),
    ...Object.entries(decor.passages ?? {}).map(([nom, { volume }]) => ({ nom, rang: physique.ajouter(volume, 'mur') })),
  ].map((solide) => ({ ...solide, debout: false }))
  for (const { nom, volume } of [...ouvertures.etat.fermetures, ...ouvertures.etat.passages]) grenades.ajouter(nom, volume)
  /** Les solides et le plan de marche suivent ce qui s'est ouvert, ou refait. */
  // shortcut: 0,2 s de calcul à chaque ouverture, le double avec des pièces posées, l'image se fige d'autant ; à calculer pendant le calme si le porteur le sent.
  function amenager() {
    for (const solide of solides)
      if (solide.debout !== ouvertures.debout(solide.nom)) physique.barricade(solide.rang, (solide.debout = !solide.debout))
    navigation.barrer(ouvertures.absents())
  }
  if (solides.length) amenager()
  /** Le joueur a ce volume sous les yeux, son milieu ou ce qu'il en a de plus près : dans son champ, sans mur entre eux. */
  function voit({ centre: [cx, cy, cz], taille: [l, h, p] }: Volume, lacet: number, tangage: number) {
    const { x, z, pieds, yeux } = etat.joueur
    const borner = (v: number, milieu: number, long: number) => Math.min(Math.max(v, milieu - long / 2), milieu + long / 2)
    return [{ x: cx, z: cz, retrait: Math.min(l, p) / 2 + 0.6 }, { x: borner(x, cx, l), z: borner(z, cz, p), retrait: 0.6 }].some((la) => {
      const [dx, dy, dz] = [la.x - x, Math.min(cy, cy - h / 2 + 2) - pieds - yeux, la.z - z]
      const loin = Math.hypot(dx, dy, dz)
      if (loin < 0.01) return true
      const face = (-Math.sin(lacet) * Math.cos(tangage) * dx + Math.sin(tangage) * dy - Math.cos(lacet) * Math.cos(tangage) * dz) / loin
      if (loin > VUE_D_UNE_FERMETURE || face < (loin < 4 ? 0.5 : 0.8)) return false
      // Jusqu'à sa face : lui-même ne se cache pas.
      const libre = loin - la.retrait
      return libre <= 0 || physique.lancerRayon([x, pieds + yeux, z], [dx / loin, dy / loin, dz / loin], libre, true) === null
    })
  }
  /** Contre cette percée, du côté encore fermé : là où ceux qui l'enfoncent croient trouver le joueur. */
  function contre(fermeture: Fermeture) {
    const { centre: [x, y, z], taille } = fermeture.volume
    const [la] = derriere(fermeture)
    if (!la) return {}
    const enX = taille[0] >= taille[2]
    const vers = (milieu: number, l: number, ou: number) => milieu + Math.sign(ou - milieu) * (l / 2 + 0.1)
    return { x: enX ? x : vers(x, taille[0], la.x), z: enX ? vers(z, taille[2], la.z) : z, pieds: y - taille[1] / 2 }
  }
  /** Derrière cette percée, dans la zone encore fermée : les places de ceux qui poussent. */
  function derriere({ entre, volume: { centre: [x, y, z], taille } }: Fermeture): Point[] {
    const enX = taille[0] >= taille[2]
    const [long, pieds] = [enX ? taille[0] : taille[2], y - taille[1] / 2]
    return [1.5, 3].flatMap((fond) => [-1, 1].flatMap((sens) => [0, -0.28, 0.28].flatMap((part) => {
      const [a, b] = [part * long, sens * (fond + Math.min(taille[0], taille[2]) / 2)]
      const p = { x: x + (enX ? a : b), y: pieds, z: z + (enX ? b : a) }
      const sol = zoneEn(decor, { x: p.x, z: p.z, pieds }) === entre[1] ? navigation.sol(p, { x: 0.4, y: 0.6, z: 0.4 }, true) : null
      return sol ? [sol] : []
    })))
  }
  const ennemis = creerEnnemis(navigation, physique.lancerRayon, creerHasard((options.graine ?? 1) ^ 0x5f1ace), volumes, difficulte.ennemis, decor.lagune && 0) // au village, de n'importe où hors de sa vue (porteur, 2026-12-31)
  const filets = creerFilets((origine, direction, portee) => physique.lancerRayon(origine, direction, portee, true))
  const grappin = creerGrappin((origine, direction, portee) => physique.lancerRayon(origine, direction, portee, true))
  const hasard = options.hasard ?? creerHasard(options.graine ?? 1)
  /** Le sien : les autres tirages de la partie ne changent pas. */
  const hasardDesTas = creerHasard((options.graine ?? 1) ^ 0x3d1a7)
  // Le premier pistolet se trouve ; tout ouvert dès le début, il l'a déjà en main.
  const enMainDesLeDebut = !decor.pistolets || (options.ouvert ?? !!options.ennemis) === true
  const premier = Object.values(decor.pistolets ?? {}).find((p) => p.depart)
  const caisses = creerCaisses(decor.caisses, options.graine ?? 1)
  const acces = creerAcces(decor.scelles)
  const ouverts = () => acces.etat.filter((a) => a.ouvert).length
  /** Ce qui appelle la vague, et ce que les balles y visent ; le pas de la dernière balle reçue. */
  const sonnants = [decor.gong, decor.cloche].flatMap((volume) => (volume ? [{ volume, cible: bronze(volume, volume === decor.cloche) }] : []))
  let derniereBalle = -Infinity
  /** L'accalmie qu'un achat a écourtée, et le pas où elle devait finir. */
  let ecourtee = { vague: -1, fin: 0 }
  // Leur propre tirage aussi : ils ne changent rien à la dispersion des tirs ni aux munitions lâchées.
  // Aucun ne se relève à la vague du boss : il vient seul (#122).
  const revenants = creerRevenants(creerHasard((options.graine ?? 1) ^ 0x2e7e4), difficulte.derniere ? difficulte.derniere - (difficulte.vagues[difficulte.derniere - 1]?.boss || difficulte.vagues[difficulte.derniere - 1]?.dragon ? 1 : 0) : Infinity, options.revenants)
  // Les morts du quai sont la première vague, dans l'ordre où elle les compte : tous des goules.
  const couches = options.ouvert === undefined && !options.ennemis ? (decor.couches ?? []).slice(0, composerVague(difficulte, 1).ennemis.length) : []
  revenants.coucher(couches.map(({ x, z }, i) => ({ ennemi: -1 - i, type: 'goule', x, z, pieds: 0, perdus: [] })), 1)
  const pistoletsDuDecor = () => Object.entries(decor.pistolets ?? {}).flatMap(([nom, { x, z, pieds, haut = 0, balles, depart }]) => (depart && enMainDesLeDebut ? [] : [{ nom, x, z, pieds, haut, balles }]))
  /** Un joueur qui commence, avec ce qu'il apporte. */
  function neuf(rang: number, nom: string, equipement?: Equipement): Joueur {
    const arme = creerArme(hasard, enMainDesLeDebut ? premier?.balles : null)
    const perso: Personnel = {
      rang,
      chute: null,
      remis: 0,
      joueur: { x: 0, z: 0, pieds: 0, auSol: false, yeux: HAUTEUR_YEUX },
      vie: JOUEUR.vie,
      vieMax: JOUEUR.vie,
      armure: options.armure ?? 0,
      arme: arme.etat,
      atouts: [],
      rabais: 0,
      liste: null,
      panier: { ticket: [], enRoute: [], arrivee: [] },
      ...creerKits((c) => options[c] ?? 0),
      reserveDeGrenades: GRENADES.depart,
      reserveDeCocktails: COCKTAILS.depart,
      entrave: 0,
      grappin: null,
      caisseDevant: null,
      tasDevant: null,
      pistolets: pistoletsDuDecor(),
      pistoletDevant: null,
      scelleDevant: null,
      passageVu: null,
      passageDevant: null,
      invite: null,
      apercu: null,
      demontage: null,
      signal: false,
      evenements: [],
    }
    if (equipement) {
      const { portees, enMain, argent: _, poches: __, score: ___, ...reste } = structuredClone(equipement)
      // Rien au-dessus du plein : un équipement d'avant ce plafond portait mille balles de pistolet.
      Object.assign(arme.etat, { portees: portees.map((p) => ({ ...p, reserve: Math.min(p.reserve, ARMES[p.nom].reserve) })), enMain })
      Object.assign(perso, reste)
    }
    if (options.seconde) arme.porter(options.seconde)
    return { nom, present: true, perso, arme, corpsACorps: creerCorpsACorps(difficulte.corpsACorps.delai), allant: auRepos(), coupsRecus: 0, coupsVus: 0, repare: 0, appuyait: false, appuiPris: false, finDuGeste: 0, geste: { commandes: COMMANDES_NEUTRES }, avantLePas: perso.joueur, enGeste: false, nage: false, prises: false, interagit: false }
  }
  const joueurs = [neuf(0, '', options.equipement)]
  /** Celui dont parlent l'état et la physique. Hors des gestes de chacun, le premier. */
  let moi = joueurs[0]!
  function incarner(j: Joueur) {
    if (moi === j) return
    moi = j
    physique.incarner(j.perso.rang)
  }
  function pour(j: Joueur, faire: () => void) {
    const avant = moi
    incarner(j)
    try {
      faire()
    } finally {
      incarner(avant)
    }
  }
  /** Ceux qui bougent encore, même à terre ; ceux qui sont debout. */
  const presents = () => joueurs.filter((j) => j.present && j.perso.chute?.etape !== 'mort')
  const debouts = () => {
    const tous = joueurs.filter((j) => j.present && !j.perso.chute)
    return tous.length ? tous : [joueurs[0]!]
  }
  const equipe: Equipe = {
    debouts: () => debouts().map((j): Place => ({ rang: j.perso.rang, joueur: j.perso.joueur, lacet: j.geste.commandes.lacet, coupsRecus: j.coupsRecus })),
    rang: () => moi.perso.rang,
    pour: (rang, faire) => pour(joueurs[rang]!, faire),
    deplacer,
    renfort: () => renfort(joueurs.filter((j) => j.present).length),
  }
  /** Met là celui dont l'état parle ; chez un invité, sa page suit. */
  function deplacer(x: number, z: number, pieds?: number) {
    physique.placerJoueur(x, z, pieds)
    moi.perso.remis++
    lireJoueur()
  }
  const journal: Journal = {
    rang: options.rang ?? null,
    date: options.date ?? null,
    version: options.version ?? null,
    decor: decor.nom ?? null,
    difficulte: difficulte.nom,
    graine: options.graine ?? 1,
    score: 0,
    acces: [],
    vagueDeMort: null,
    victoire: false,
    duree: 0,
    argentGagne: 0,
    argentDepense: 0,
    partConstructions: 0,
    toutAchete: null,
    vagues: [],
  }
  /** Ouvre la vague suivante du journal, dès l'intermède qui la précède : les achats et les poses de cet intermède sont pour elle. */
  const ouvrir = (numero: number) => journal.vagues[journal.vagues.push({ numero, duree: 0, entreDeuxDerniers: null, tuesParTourelle: 0, achats: [], constructions: [], detruites: [], casses: [], degats: [], replacements: 0 }) - 1]!
  let vagueDuJournal = ouvrir(1)
  let resteDeVictoire = PAS_DE_VICTOIRE
  /** Ce que le joueur a dépensé en poses et en réparations. */
  let construit = 0
  /** Les pas où sont morts les deux derniers ennemis tués de la vague en cours. */
  let morts: number[] = []
  /** Pour chaque ennemi qui donne au joueur le signal d'un coup, depuis combien de pas l'état le montre : c'est ce que l'écran a affiché avant le dégât. */
  let signaux = new Map<number, number>()
  /** « Tout est acheté » : toutes les armes payantes au moins une fois, et les trois atouts. */
  const TOUT: string[] = [...Object.keys(ARMES).filter((nom) => nom in difficulte.prix), ...Object.keys(ATOUTS)]
  const commun: Omit<Etat, keyof Personnel> = {
    pas: 0,
    equipiers: [],
    argent: difficulte.argentDeDepart,
    gisants: revenants.etat(),
    boites: [],
    mines: [],
    barbeles: [],
    grenades: [],
    cocktails: [],
    feux: [],
    filets: [],
    emplacements: emplacements.map(([nom, volume]) => ({ nom, volume, solidite: 0, etat: 'vide', touche: false, ...(decor.cassables?.[nom] && { cassable: decor.cassables[nom] }) })),
    bidons: bidons.map(([nom, { centre, taille }]) => ({ nom, x: centre[0], z: centre[2], pieds: centre[1] - taille[1] / 2, etat: 'pose' })),
    caisses: caisses.etat,
    // Leur propre tirage, comme les caisses.
    materiaux: repandre(decor.materiaux ?? {}, creerHasard((options.graine ?? 1) ^ 0x7a5de)),
    poches: { bois: 0, ferraille: 0, poudre: 0 },
    scelles: acces.etat,
    ouvertures: ouvertures.etat,
    score: 0,
    multiplicateur: 1,
    vague: 0,
    moment: 'intermede',
    compteARebours: PAS_INTERMEDE,
    restants: 0,
    ennemis: [],
    // Le compagnon marche avec eux : il prend une de leurs places.
    // Deux palanquins en marche aussi, au temple.
    plafond: decor.sanctuaire ? MAX_ENNEMIS - 2 : decor.lagune ? MAX_ENNEMIS - 1 : MAX_ENNEMIS,
    lagune: null,
    sanctuaire: null,
    blindee: decor.blindee ? 'fermee' : null,
    sortie: null,
    victoire: false,
    finie: false,
    journal,
    compteurs: { mursTraverses: 0, sorties: 0, tues: 0, coupsRecus: 0, replacements: 0 },
  }
  // Chaque champ d'un joueur se lit et s'écrit chez celui dont l'état parle. L'ordre des clés compte : seul, l'état est celui d'avant.
  const etat = commun as Etat
  for (const cle of Object.keys(moi.perso) as (keyof Personnel)[])
    Object.defineProperty(etat, cle, { enumerable: true, configurable: true, get: () => moi.perso[cle], set: (valeur) => void Object.assign(moi.perso, { [cle]: valeur }) })
  if (options.equipement) {
    const { argent, poches, score } = structuredClone(options.equipement)
    Object.assign(etat, { argent, poches, score })
    if (decor.lagune) etat.argent = Math.min(etat.argent, RATION.argent)
    if (decor.sanctuaire) etat.argent = Math.min(etat.argent, BOURSE)
    journal.score = etat.score
  }
  function gagner(montant: number) {
    etat.argent += montant
    journal.argentGagne += montant
  }
  function marquer(points: number) {
    journal.score = etat.score += Math.round(points * etat.multiplicateur)
  }
  function depenser(prix: number, construction: boolean) {
    etat.argent -= prix
    journal.argentDepense += prix
    if (construction) construit += prix
    journal.partConstructions = journal.argentDepense > 0 ? construit / journal.argentDepense : 0
  }

  function lireJoueur() {
    const j = physique.joueur()
    etat.joueur = { x: j.x, z: j.z, pieds: j.y, auSol: j.auSol, yeux: etat.joueur.yeux }
  }
  lireJoueur()

  /** Le point d'achat dont le carré porte les pieds du joueur, à son niveau. */
  function pointDAchat() {
    const { x, z, pieds } = ennemis.descendu(etat.joueur)
    return (Object.keys(ARTICLES) as PointDAchat[]).find((nom) => {
      const carre = nom === 'atelier' ? decor.atelier?.carre : nom === 'ravitailleur' ? (lagune ?? sanctuaire)?.carre() : decor.pointsDAchat?.[nom]
      return carre && x >= carre.x[0] && x <= carre.x[1] && z >= carre.z[0] && z <= carre.z[1] && Math.abs(pieds - carre.niveau) <= MEME_NIVEAU
    })
  }
  /** De ces objets à prendre, le plus proche à portée de main, au même niveau, sans rien entre les yeux et lui. */
  function aPrendre<T extends { x: number; z: number; pieds: number; haut?: number }>(objets: T[]): T | undefined {
    const { x, z, pieds, yeux } = ennemis.descendu(etat.joueur) // du haut d'un tas de morts, il se penche
    const loin = (t: T) => Math.hypot(t.x - x, t.z - z)
    return objets
      .filter((t) => {
        if (loin(t) > PORTEE_DU_TAS || Math.abs(t.pieds - pieds) > MEME_NIVEAU) return false
        // Un peu au-dessus de ce qui le porte : une table ne le cache pas.
        const [dx, dy, dz] = [t.x - x, t.pieds + (t.haut ?? 0) + 0.3 - pieds - yeux, t.z - z]
        const d = Math.hypot(dx, dy, dz)
        return d < 0.01 || physique.lancerRayon([x, pieds + yeux, z], [dx / d, dy / d, dz / d], d, true) === null
      })
      .sort((a, b) => loin(a) - loin(b))[0]
  }
  /** Au village flottant et au temple, le joueur arrive armé : la tourelle s'y vend dès le premier calme. */
  const enVente = (vague: number) => !!decor.lagune || !!decor.sanctuaire || tourelleEnVente(vague)
  /** Le prix d'un article, quand le ticket en porte déjà `inscrits`. */
  const prixDe = (nom: Article, inscrits = 0) => (estKit(nom) ? prixDuKit(nom, difficulte, etat.rabais, tourellesPayees(journal) + inscrits) : difficulte.prix[nom])
  /** La liste à afficher : les articles du point d'achat où se tient le joueur. Pendant une vague, seuls servent l'atelier et, au temple, la marchande (porteur, 2027-01-02). */
  function lister(): Etat['liste'] {
    const point = pointDAchat()
    if (!point || (etat.moment !== 'intermede' && point !== 'atelier' && !(sanctuaire && point === 'ravitailleur'))) return null
    const { portees } = moi.arme.etat
    const possede = (article: Article) => portees.some((portee) => portee.nom === article) || etat.atouts.some((atout) => atout === article)
    const plein = (article: Article) =>
      (article === 'munitions' && moi.arme.plein()) ||
      (article === 'soins' && etat.vie >= etat.vieMax && !lagune?.blesse()) ||
      (article === 'grenades' && etat.reserveDeGrenades >= GRENADES.auPlus) ||
      (article === 'cocktails' && etat.reserveDeCocktails >= COCKTAILS.auPlus) ||
      (article === 'armure' && etat.armure >= JOUEUR.armure && !lagune?.decouvert())
    if (point === 'panier') {
      // Au panier tout se commande une vague à l'avance : rien n'est « plein », sauf les poches. Une livraison se prend en entrant dans le carré, avant la liste : ce qui est
      // en route pendant l'intermède est donc ce que le joueur vient d'y payer.
      const { ticket, enRoute } = etat.panier
      const combien = (liste: Article[], nom: Article) => liste.filter((a) => a === nom).length
      const sommeDe = (nom: Article) => Array.from({ length: combien(ticket, nom) }, (_, rang) => prixDe(nom, rang)).reduce((a, b) => a + b, 0)
      const total = ARTICLES.panier.reduce((somme, nom) => somme + sommeDe(nom), 0)
      const reste = etat.argent - total
      return {
        point,
        total,
        reste,
        articles: ARTICLES.panier.map((nom) => {
          const inscrits = combien(ticket, nom)
          const prix = prixDe(nom, inscrits)
          const unique = nom in ARMES || nom in ATOUTS
          // Un lot de grenades qui ne tiendrait pas sur lui serait payé pour rien : ce qu'il porte déjà compte.
          const place = nom === 'kit' ? KITS_PAR_COMMANDE : nom === 'kitMine' ? MINES_PAR_COMMANDE : nom === 'kitBarbele' ? BARBELES_PAR_COMMANDE : nom === 'kitTourelle' ? Infinity : nom === 'grenades' ? Math.floor((GRENADES.auPlus - etat.reserveDeGrenades) / GRENADES.lot) : nom === 'cocktails' ? Math.floor((COCKTAILS.auPlus - etat.reserveDeCocktails) / COCKTAILS.lot) : 1
          const complet = inscrits + combien(enRoute, nom) >= place
          const poches = !place && !inscrits && !combien(enRoute, nom)
          const etatArticle: EtatArticle =
            nom === 'kitTourelle' && !enVente(etat.vague) ? 'tropTot' : unique && possede(nom) ? 'possede' : poches ? 'plein' : complet ? (inscrits ? 'inscrit' : 'commande') : prix > reste ? 'tropCher' : 'disponible'
          return { nom, prix, etat: etatArticle, inscrits, somme: sommeDe(nom) }
        }),
      }
    }
    if (point === 'atelier')
      return {
        point,
        total: 0,
        reste: etat.argent,
        articles: ARTICLES.atelier.filter((nom) => nom !== 'kitPetards' || decor.sanctuaire).map((nom) => {
          // Ce qui est déjà payé au panier compte : il ne tiendrait plus sur lui.
          const attendus = [...etat.panier.enRoute, ...etat.panier.arrivee].filter((a) => a === nom).length + 1
          const sansPlace = (nom === 'grenades' && etat.reserveDeGrenades + attendus * GRENADES.lot > GRENADES.auPlus) || (nom === 'cocktails' && etat.reserveDeCocktails + attendus * COCKTAILS.lot > COCKTAILS.auPlus) || (nom === 'munitions' && moi.arme.plein())
          const manque = MATERIAUX.some((sorte) => etat.poches[sorte] < (RECETTES[nom][sorte] ?? 0))
          const finies = etat.moment === 'vague' ? etat.vague - 1 : etat.vague
          return { nom, prix: 0, etat: nom === 'kitTourelle' && !enVente(finies) ? 'tropTot' : sansPlace ? 'plein' : manque ? 'manque' : 'disponible', inscrits: 0, somme: 0 }
        }),
      }
    return {
      point,
      total: 0,
      reste: etat.argent,
      articles: ARTICLES[point].filter((nom) => nom !== 'bateau' || sanctuaire).map((nom) => {
        const prix = prixDe(nom)
        return { nom, prix, etat: possede(nom) ? 'possede' : plein(nom) || (nom === 'bateau' && !sanctuaire!.bateauDePlus.possible()) ? 'plein' : prix > etat.argent ? 'tropCher' : 'disponible', inscrits: 0, somme: 0 }
      }),
    }
  }

  const lagune = decor.lagune
    ? creerLagune({
        etat, equipe, decor, difficulte, navigation, physique, ennemis, blesser,
        hasard: creerHasard((options.graine ?? 1) ^ 0x1a6e),
        atteindre: (touche, origine, direction) => atteindre(touche, origine, direction, 'tourelle'),
        abimer: (nom, degats) => void (construction.abimer(nom, degats) && tomber(nom, 'explosion')),
        barrer: () => navigation.barrer([...ouvertures.absents(), ...lagune!.absents()]),
        balayer(centre) {
          vagues.vider()
          souffler(centre, 0, (cible) => (joueurs.some(({ perso: { joueur } }) => cible[0] === joueur.x && cible[2] === joueur.z) ? 0 : Infinity), 0, 'crabe')
        },
      })
    : null
  etat.lagune = lagune?.etat ?? null
  for (const { nom, volume } of lagune?.travees ?? []) grenades.ajouter(nom, volume)
  const sanctuaire = decor.sanctuaire
    ? creerSanctuaire({
        etat, equipe, decor: { ...decor, sanctuaire: decor.sanctuaire }, difficulte, navigation, physique, ennemis,
        hasard: creerHasard((options.graine ?? 1) ^ 0x7e3b1e),
        atteindre: (touche, origine, direction) => atteindre(touche, origine, direction, 'tourelle'),
        porte: (nom, solidite) => construction.dresser(nom, solidite),
        entrouvrir: (nom, ouverte) => construction.entrouvrir(nom, ouverte),
        barrer: () => navigation.barrer([...ouvertures.absents(), ...sanctuaire!.absents()]),
        balayer(centre) {
          vagues.vider()
          souffler(centre, 0, (cible) => (joueurs.some(({ perso: { joueur } }) => cible[0] === joueur.x && cible[2] === joueur.z) ? 0 : Infinity), 0, 'crabe')
        },
      })
    : null
  etat.sanctuaire = sanctuaire?.etat ?? null
  etat.liste = lister()

  const vagues = creerVagues(etat, difficulte, ennemis, !!decor.gong, ouverts, revenants.enAttente, couches.length, lagune ? { calme: enPas(ACCALMIE.duree), finie: lagune.finie, entrer: (ennemi) => lagune.entrer(ennemi), presse: lagune.presse } : sanctuaire ? { calme: enPas(REPIT.entre), premier: enPas(REPIT.premier), dernier: sanctuaire.dernier, finie: sanctuaire.finie, entrer: sanctuaire.entrer } : undefined, () => joueurs.filter((j) => j.present).length)
  if (options.sortie && decor.blindee) resteDeVictoire = enPas(1)
  const porte = decor.blindee ? physique.ajouter(decor.blindee.volume, 'mur') : null
  if (porte !== null) {
    physique.barricade(porte, true)
    grenades.ajouter('blindee', decor.blindee!.volume)
  }
  const construction = creerConstruction(etat, emplacements, difficulte, physique, navigation, (prix) => depenser(prix, true), decor.cassables, new Set(Object.keys(decor.sanctuaire?.portes ?? {})), () => moi.perso.rang)
  for (const nom of options.barricades ?? []) construction.dresser(nom)
  etat.invite = construction.inviter()
  for (const rang of bidons.keys()) physique.barricade(PREMIER_BIDON + rang, true)

  /** Un ennemi tué : son gain, ses points, et peut-être une boîte de munitions là où il est mort. */
  function tuer({ id, type, corps, perdus, revenu }: { id: number; type: TypeEnnemi; corps: { x: number; z: number; pieds: number }; perdus: readonly Membre[]; revenu?: number }, cause: Exclude<Cause, 'ennemi'>, zone: Zone | null, direction: Triplet) {
    etat.compteurs.tues++
    // Tué en l'air ou sur un mur, il tombe au sol dessous.
    const vide = (physique.lancerRayon([corps.x, corps.pieds + 0.5, corps.z], [0, -1, 0], 50) ?? 0.5) - 0.5
    const auSol = corps.pieds - (vide > 0.05 ? vide : 0)
    // Touché à la tête dans le même pas, même si le plomb qui le tue est ailleurs : elle est partie.
    const sansTete = etat.evenements.some((e) => e.type === 'touche' && e.ennemi === id && e.zone === 'tete')
    // Soufflé, il est en morceaux, loin d'ici.
    const enMorceaux = sansTete || cause === 'explosion'
    const revient = etat.moment === 'vague' && revenants.tomber({ ennemi: id, type, x: corps.x, z: corps.z, pieds: auSol, perdus }, etat.vague, enMorceaux || revenu !== undefined)
    if (revient) etat.gisants = revenants.etat()
    etat.evenements.push({ type: 'mort', ennemi: id, sorte: type, point: [corps.x, corps.pieds, corps.z], cause, zone, direction, ...(revient && { revient }) })
    morts = [...morts.slice(-1), etat.pas]
    if (cause === 'tourelle') vagueDuJournal.tuesParTourelle++
    gagner(difficulte.ennemis[type].gain)
    marquer(POINTS[type])
    // Munitions lâchées : par tirage à graine, et seulement si le joueur a une réserve à remplir. La boîte reste où l'ennemi est mort.
    if (joueurs.some((j) => j.arme.etat.portees.some((portee) => portee.reserve < Infinity)) && hasard() < difficulte.chanceMunitions) {
      etat.boites.push({ x: corps.x, z: corps.z, pieds: auSol })
    }
  }
  /** Une balle, du joueur ou d'une tourelle, a atteint cet ennemi. */
  function atteindre(touche: NonNullable<ReturnType<typeof ennemis.tirer>>, origine: Triplet, balle: Triplet, cause: 'balle' | 'tourelle') {
    const { distance: d } = touche
    const point: Triplet = [origine[0] + balle[0] * d, origine[1] + balle[1] * d, origine[2] + balle[2] * d]
    if (touche.plomb) return void etat.evenements.push({ type: 'plomb', ennemi: touche.id, ...touche.plomb, point, direction: balle })
    // Rien ne le blesse encore : la balle ricoche.
    if (touche.degats === 0 && !touche.mort && sanctuaire) {
      if (cause === 'balle') sanctuaire.parer(touche.id)
      return void etat.evenements.push({ type: 'impact', point })
    }
    etat.evenements.push({ type: 'touche', ennemi: touche.id, sorte: touche.type, zone: touche.zone, point, direction: balle, degats: touche.degats, cause })
    if (touche.mort) tuer(touche, cause, touche.zone, balle)
  }
  /**
   * Le joueur perd ces points : tant qu'il en reste, l'armure prend sa part, dans la limite de ce qu'il en reste ; la vie prend le
   * reste. Le journal note les pas de signal que l'état a montrés avant.
   */
  function blesser(degats: number, signal: number) {
    if (etat.chute) return
    const pare = Math.min(etat.armure, degats * JOUEUR.partArmure)
    etat.armure -= pare
    etat.vie = Math.max(0, etat.vie - (degats - pare))
    moi.coupsRecus++
    etat.compteurs.coupsRecus++
    vagueDuJournal.degats.push({ points: degats, signal })
  }
  /** Ce qui vient de tomber entre au journal : un cassable parmi les objets cassés, avec ce qui l'a cassé ; une barricade parmi les détruites. */
  const tomber = (nom: string, cause: Cause) => void (decor.cassables?.[nom] ? vagueDuJournal.casses.push({ nom, cause }) : vagueDuJournal.detruites.push(nom))

  /** Ce qui arrête une balle, hors du décor : un cassable debout, un bidon qui n'a pas explosé. Les barricades la laissent passer (E2). */
  function obstacle(origine: Triplet, direction: Triplet, portee: number) {
    let objet: { nom: string; distance: number } | null = null
    const voir = (nom: string, volume: Volume) => {
      const distance = distanceAuRayon(origine, direction, volume)
      if (distance !== null && distance < (objet?.distance ?? portee)) objet = { nom, distance }
    }
    for (const [rang, [nom, volume]] of emplacements.entries()) if (decor.cassables?.[nom] && etat.emplacements[rang]!.solidite > 0) voir(nom, volume)
    for (const [rang, [nom, volume]] of bidons.entries()) if (etat.bidons[rang]!.etat !== 'explose') voir(nom, volume)
    return objet as { nom: string; distance: number } | null
  }

  /** Allume le premier bidon en vue que cette balle frôle : l'écart permis grandit avec la distance, comme la dispersion. Tirée sans viser, elle touche le sol un peu avant lui ; arrêtée bien plus tôt, elle n'y est pour rien. */
  function frolerUnBidon(origine: Triplet, balle: Triplet, impact: number) {
    const frole = bidons.find(([nom, { centre }], rang) => {
      const vers = centre.map((c, axe) => c - origine[axe]!) as Triplet
      const loin = Math.hypot(...vers)
      const le = vers[0] * balle[0] + vers[1] * balle[1] + vers[2] * balle[2]
      if (etat.bidons[rang]!.etat !== 'pose' || le <= 0 || impact < 0.6 * le || Math.sqrt(Math.max(0, loin * loin - le * le)) > Math.min(1.5, 0.3 + BIDON_FROLE * loin)) return false
      const droit: Triplet = [vers[0] / loin, vers[1] / loin, vers[2] / loin]
      return physique.lancerRayon(origine, droit, loin - 0.5) === null && obstacle(origine, droit, loin)?.nom === nom
    })
    if (frole) allumer(frole[0], 'balle')
  }

  const tourelles = creerTourelles(
    etat,
    difficulte.tourelle,
    () => ennemis.etat().filter((e) => !sanctuaire?.invulnerable(e.id)),
    (origine, direction, portee) => physique.lancerRayon(origine, direction, portee) === null && obstacle(origine, direction, portee) === null && !sanctuaire?.croiser(origine, direction, portee),
    (origine, direction, portee) => {
      const touche = ennemis.tirer(origine, direction, portee, difficulte.tourelle.degats, undefined, FACTEUR_TOURELLE)
      if (touche) atteindre(touche, origine, direction, 'tourelle')
    },
    creerHasard((options.graine ?? 1) ^ 0x70e11e),
  )

  const PAS_DE_MECHE = enPas(difficulte.bidon.meche)
  /** Les bidons allumés : le pas où chacun explose, et ce qui l'a allumé. */
  const meches = new Map<string, { pas: number; cause: Cause }>()
  function allumer(nom: string, cause: Cause) {
    const bidon = etat.bidons.find((b) => b.nom === nom)
    if (bidon?.etat !== 'pose') return
    bidon.etat = 'allume'
    meches.set(nom, { pas: etat.pas + PAS_DE_MECHE, cause })
    etat.evenements.push({ type: 'allumage', bidon: nom })
  }
  /**
   * Une explosion en ce point, ou un feu, qui lui ne touche pas aux pièces : elle retire à tout ennemi, au joueur (`signal` pas après son avertissement), à tout cassable et à
   * toute barricade les points que `retire` donne pour leur place (un joueur n'en prend que cette `part`), et allume les bidons qu'elle atteint. Rend ceux de chaque joueur, à son rang.
   */
  function souffler(centre: Triplet, signal: number, retire: (cible: Triplet) => number, part = 1, cause: 'explosion' | 'feu' | 'crabe' = 'explosion') {
    const [parExplosion, sa] = [cause === 'explosion', cause === 'crabe' ? ('explosion' as const) : cause]
    if (cause !== 'crabe') lagune?.souffler(retire)
    const { morts: souffles, plombs } = ennemis.souffler(retire, centre, parExplosion)
    for (const { id, corps, plaque, tombe } of plombs) {
      const vers: Triplet = [corps.x - centre[0], 0, corps.z - centre[2]]
      const l = Math.hypot(...vers) || 1
      etat.evenements.push({ type: 'plomb', ennemi: id, plaque, tombe, point: [corps.x, corps.pieds + MESURES.boss.bassin, corps.z], direction: [vers[0] / l, 0, vers[2] / l] })
    }
    for (const mort of souffles) {
      const vers: Triplet = [mort.corps.x - centre[0], mort.corps.pieds + hauteurDe(mort) / 2 - centre[1], mort.corps.z - centre[2]]
      const l = Math.hypot(...vers) || 1
      tuer(mort, sa, null, [vers[0] / l, vers[1] / l, vers[2] / l])
    }
    etat.ennemis = ennemis.etat()
    const recus = joueurs.map((j) => {
      const { joueur, chute } = j.perso
      const points = etat.victoire || !j.present || chute ? 0 : Math.round(part * retire([joueur.x, joueur.pieds + HAUTEUR_JOUEUR / 2, joueur.z]))
      if (points > 0) pour(j, () => blesser(points, signal))
      return points
    })
    if (parExplosion) for (const [cible, v] of emplacements) {
      const points = retire(auPlusPres(centre, v))
      if (points > 0 && construction.abimer(cible, points)) tomber(cible, 'explosion')
    }
    if (cause !== 'crabe') for (const [autre, v] of bidons) if (retire(auPlusPres(centre, v)) > 0) allumer(autre, sa)
    return recus
  }
  /** Ce que chacun a reçu d'une explosion : l'événement ne le dit que de celui qui le lit. */
  const recusDe = new WeakMap<Evenement, number[]>()
  function eclater(e: Extract<Evenement, { type: 'explosion' }>, recus: number[]) {
    recusDe.set(e, recus)
    etat.evenements.push(e)
  }
  /** À combien de mètres ce point est de l'explosion ; Infinity si un pavé ou une barricade debout l'en protège. */
  function aDecouvert(centre: Triplet, cible: Triplet) {
    const vers: Triplet = [cible[0] - centre[0], cible[1] - centre[1], cible[2] - centre[2]]
    const distance = Math.hypot(...vers)
    if (distance < 1e-6) return 0
    const obstacle = physique.lancerRayon(centre, [vers[0] / distance, vers[1] / distance, vers[2] / distance], distance, true)
    return obstacle === null || obstacle >= distance - 0.05 ? distance : Infinity
  }
  /**
   * L'explosion du bidon de ce rang. Elle atteint un point à moins de son rayon, s'il n'y a ni pavé ni barricade debout entre eux ; pour
   * un volume, le point qu'il a de plus près d'elle. Le journal la porte parmi les objets cassés, avec ce qui a allumé le bidon.
   */
  function exploser(rang: number) {
    const [nom, volume] = bidons[rang]!
    const { rayon, degats } = difficulte.bidon
    etat.bidons[rang]!.etat = 'explose'
    physique.barricade(PREMIER_BIDON + rang, false)
    vagueDuJournal.casses.push({ nom, cause: meches.get(nom)!.cause })
    meches.delete(nom)
    // Le souffle part de 5 cm au-dessus du bidon : son propre volume, encore là pour les rayons de ce pas, ne l'arrête pas.
    const centre: Triplet = [volume.centre[0], volume.centre[1] + volume.taille[1] / 2 + 0.05, volume.centre[2]]
    // Le signal du bidon a duré toute sa mèche : c'est ce que l'écran a montré avant le dégât.
    const recus = souffler(centre, PAS_DE_MECHE, (cible) => (aDecouvert(centre, cible) <= rayon ? degats : 0))
    eclater({ type: 'explosion', bidon: nom, point: centre, rayon, degats: recus[0]! }, recus)
  }

  /** La mine de ce rang saute, son signal donné. */
  function sauter(rang: number) {
    const [{ nom, x, z, pieds }] = etat.mines.splice(rang, 1) as [Etat['mines'][number]]
    // Un peu au-dessus du sol, pour qu'une marche ou un pavé en saillie ne l'étouffe pas.
    const centre: Triplet = [x, pieds + 0.3, z]
    const { rayon, degats, plein, auPoseur } = MINE
    const recus = souffler(centre, enPas(MINE.meche), (cible) => Math.round(degats * Math.max(0, Math.min(1, (rayon - aDecouvert(centre, cible)) / (rayon - plein)))), auPoseur)
    eclater({ type: 'explosion', bidon: null, mine: nom, point: centre, rayon, degats: recus[0]! }, recus)
  }

  /** Un ennemi se tient dans ce volume : rien ne s'y pose. */
  const surUnEnnemi = (volume: Volume) =>
    etat.ennemis.some((e) => distanceAuVolume(e, volume) < TYPES[e.type].rayon && e.pieds < volume.centre[1] + volume.taille[1] / 2 && e.pieds + hauteurDe(e) > volume.centre[1] - volume.taille[1] / 2)

  /** Rien ne se pose sur une mine : une pièce dressée dessus étoufferait son explosion. */
  const surUneMine = (volume: Volume) => etat.mines.some((m) => distanceAuVolume(m, volume) < 0.3 && Math.abs(m.pieds - (volume.centre[1] - volume.taille[1] / 2)) < MEME_NIVEAU)
  let minees = 0
  function miner({ centre: [x, y, z], taille }: Volume) {
    const [nom, pieds] = [`mine-${++minees}`, y - taille[1] / 2]
    etat.kitsMine--
    etat.mines.push({ nom, x, z, pieds, armee: etat.pas + enPas(MINE.armement), saute: null })
    etat.evenements.push({ type: 'mine', mine: nom, point: [x, pieds, z] })
    return nom
  }
  /** Les ennemis que chacun a déjà freinés : c'est ce qui l'use. */
  const pris = new Map<string, Set<number>>()
  let barbelees = 0
  const volumeDe = ({ x, z, pieds, lacet }: Etat['barbeles'][number]): Volume => ({ centre: [x, pieds + TAILLES.barbele[1] / 2, z], taille: TAILLES.barbele, lacet })
  /** Rien ne se pose sur des barbelés, à commencer par d'autres : leurs volumes se touchent au plus. */
  const surDesBarbeles = (volume: Volume) =>
    etat.barbeles.some((b) => Math.abs(b.pieds - (volume.centre[1] - volume.taille[1] / 2)) < MEME_NIVEAU && seRecouvrent(volumeDe(b), volume))
  function barbeler({ centre: [x, y, z], taille, lacet = 0 }: Volume) {
    const [nom, pieds] = [`barbele-${++barbelees}`, y - taille[1] / 2]
    etat.kitsBarbele--
    etat.barbeles.push({ nom, x, z, pieds, lacet, reste: 1 })
    pris.set(nom, new Set())
    etat.evenements.push({ type: 'barbele', etape: 'pose', barbele: nom, point: [x, pieds, z] })
    return nom
  }
  /** Freine ceux qui sont dedans, et retire les barbelés que trop d'ennemis ont traversés. */
  function freiner() {
    const dedans = new Set<number>()
    for (const b of etat.barbeles) {
      const passes = pris.get(b.nom)!
      for (const e of etat.ennemis)
        if (!e.passage && Math.abs(e.pieds - b.pieds) < 0.6 && distanceAuVolume(e, volumeDe(b)) < TYPES[e.type].rayon) {
          dedans.add(e.id)
          passes.add(e.id)
        }
      b.reste = Math.max(0, 1 - passes.size / BARBELE.passages)
      if (b.reste === 0) etat.evenements.push({ type: 'barbele', etape: 'ecrase', barbele: b.nom, point: [b.x, b.pieds, b.z] })
    }
    etat.barbeles = etat.barbeles.filter((b) => b.reste > 0)
    ennemis.gener(dedans)
  }
  /** Un ennemi marche dessus, ou juste à côté ; pas de l'autre côté d'un mur, qui arrêterait le souffle. */
  const foulee = (m: Etat['mines'][number]) =>
    etat.ennemis.some((e) => Math.hypot(e.x - m.x, e.z - m.z) < TYPES[e.type].rayon + MINE.declic && Math.abs(e.pieds - m.pieds) < 0.6 && aDecouvert([m.x, m.pieds + 0.3, m.z], [e.x, e.pieds + 0.3, e.z]) < Infinity)

  /** Vrai si l'emplacement de ce nom porte encore quelque chose, ou si le bidon de ce nom n'a pas explosé. */
  const debout = (nom: string) => etat.emplacements.some((e) => e.nom === nom && e.solidite > 0) || etat.bidons.some((b) => b.nom === nom && b.etat !== 'explose') || ouvertures.debout(nom) || !!lagune?.debout(nom) || (nom === 'blindee' && etat.blindee !== 'enfoncee')

  /** Le pas des grenades. La réserve se vide au cordon ; l'élan est celui du joueur depuis l'avant-pas, sans la hauteur d'un rebord franchi ni un saut qu'un plafond arrête ; il en demande une, les mains libres ; un cocktail, de même. */
  function lancerEtExploser() {
    const lanceurs = joueurs.map(({ perso: { joueur: { x, z, pieds, auSol, yeux }, reserveDeGrenades, reserveDeCocktails }, avantLePas: avant, allant, corpsACorps, enGeste, nage, geste: { commandes: { lancer, cocktail, lacet, tangage } } }) => {
      const libres = !enGeste && !corpsACorps.occupe() && !nage
      return { lancer: lancer && libres && reserveDeGrenades > 0, cocktail: cocktail && libres && reserveDeCocktails > 0, yeux: [x, pieds + yeux, z] as Triplet, lacet, tangage, vitesse: [(x - avant.x) / PAS, auSol ? 0 : Math.min(allant.vy, (pieds - avant.pieds) / PAS), (z - avant.z) / PAS] as Triplet }
    })
    const [premier, ...autres] = lanceurs
    for (const e of grenades.avancer({ ...premier!, autres, ennemis: etat.ennemis, debout })) {
      if (e.type === 'explosion') {
        const recus = souffler(e.point, enPas(GRENADE.delai), (cible) => Math.round(e.souffle(cible)), GRENADE.auLanceur)
        eclater({ type: 'explosion', bidon: null, grenade: e.grenade, point: e.point, rayon: GRENADE.rayon, degats: recus[0]! }, recus)
        continue
      }
      if (e.type === 'cocktail' && e.etape === 'brise' && e.sol != null) etat.feux.push({ id: e.cocktail, x: e.point[0], z: e.point[2], pieds: e.sol, rayon: FEU.rayon, reste: 1 })
      if (e.type === 'cordon' || (e.type === 'cocktail' && e.etape === 'allume'))
        pour(joueurs[e.lanceur ?? 0]!, () => {
          if (e.type === 'cordon') etat.reserveDeGrenades--
          else etat.reserveDeCocktails--
          moi.finDuGeste = etat.pas + enPas(GRENADE.geste)
          moi.arme.lacher()
        })
      etat.evenements.push(e)
    }
    etat.grenades = grenades.etat()
    etat.cocktails = grenades.etat('cocktail')
  }

  /** Les feux : à chaque `tic`, ils brûlent ceux qui se tiennent dedans, et allument les bidons ; un mur ou une barricade debout arrête les flammes. */
  function bruler() {
    for (const feu of etat.feux) {
      const age = Math.round((1 - feu.reste) * enPas(FEU.duree)) + 1
      feu.reste = Math.max(0, 1 - age / enPas(FEU.duree))
      if (age % enPas(FEU.tic)) continue
      const centre: Triplet = [feu.x, feu.pieds + 0.3, feu.z]
      // Une pièce posée sur lui l'étouffe : ses flammes partent de là.
      if (physique.lancerRayon(centre, [0, 1, 0], 0.01, true) !== null) feu.reste = 0
      const dedans = ([x, y, z]: Triplet) => Math.hypot(x - feu.x, z - feu.z) < feu.rayon && y > feu.pieds - 0.3 && y < feu.pieds + 1.8 && aDecouvert(centre, [x, y, z]) < Infinity
      const recus = souffler(centre, age, (cible) => (dedans(cible) ? FEU.degats : 0), FEU.auLanceur, 'feu')
      for (const [rang, degats] of recus.entries()) if (degats > 0) pour(joueurs[rang]!, () => void etat.evenements.push({ type: 'brulure', feu: feu.id, point: centre, degats }))
    }
    etat.feux = etat.feux.filter((feu) => feu.reste > 0)
  }

  /** L'air irradié, au fond de l'avenue du temple : il prend la vie, jamais l'armure. */
  function irradier() {
    if (etat.pas % enPas(RADIATION.tic)) return
    for (const j of debouts()) pour(j, () => {
      const degats = RADIATION.degats * RADIATION.tic * irradiation(decor.sanctuaire, etat.joueur) ** 2
      if (!degats || etat.victoire) return
      etat.vie = Math.max(0, etat.vie - degats)
      vagueDuJournal.degats.push({ points: degats, signal: 0 })
      etat.evenements.push({ type: 'radiation', degats })
    })
  }
  /** À chaque répit, la zone irradiée rend des tas : il y a toujours de quoi y retourner. */
  function regarnir() {
    const vides = Object.entries(decor.materiaux ?? {}).filter(([nom, { z }]) => irradiation(decor.sanctuaire, { z }) > 0 && !etat.materiaux.some((t) => t.nom === nom))
    for (let i = 0; i < RADIATION.tas && vides.length; i++) {
      const [[nom, { x, z, pieds, haut = 0 }]] = vides.splice(Math.floor(hasardDesTas() * vides.length), 1) as [(typeof vides)[number]]
      etat.materiaux = [...etat.materiaux, { nom, sorte: MATERIAUX[Math.floor(hasardDesTas() * MATERIAUX.length)]!, x, z, pieds, haut }]
    }
  }

  /** L'achat de l'article de ce rang dans la liste affichée : fait, son prix est retiré ; refusé, rien n'est retiré. Les deux se disent. */
  function acheter(rang: number) {
    const article = etat.liste?.articles[rang]
    if (!etat.liste || !article) return
    const { nom, prix } = article
    if (article.etat !== 'disponible') return void etat.evenements.push({ type: 'refus', article: nom, raison: article.etat })
    if (etat.liste.point === 'panier') {
      etat.panier.ticket.push(nom)
      return void etat.evenements.push({ type: 'achat', article: nom, point: 'panier', prix })
    }
    if (etat.liste.point === 'atelier') for (const sorte of MATERIAUX) etat.poches[sorte] -= RECETTES[nom as keyof typeof RECETTES][sorte] ?? 0
    depenser(prix, estKit(nom))
    recevoir(nom)
    // Servi, il n'attend plus : l'assaut suit de près le dernier achat, jamais plus tard que l'accalmie prévue (porteur, 2026-12-31).
    if (lagune && etat.liste.point === 'ravitailleur') {
      if (ecourtee.vague !== etat.vague) ecourtee = { vague: etat.vague, fin: etat.pas + etat.compteARebours }
      etat.compteARebours = Math.min(ecourtee.fin - etat.pas, enPas(ACCALMIE.servi))
    }
    etat.evenements.push({ type: 'achat', article: nom, point: etat.liste.point, prix })
    noter({ article: nom, point: etat.liste.point, prix })
  }
  /** Ôte du ticket un article de ce rang, le dernier inscrit. */
  function retirer(rang: number) {
    const article = etat.liste?.point === 'panier' ? etat.liste.articles[rang] : undefined
    if (!article?.inscrits) return
    etat.panier.ticket.splice(etat.panier.ticket.lastIndexOf(article.nom), 1)
    etat.evenements.push({ type: 'rature', article: article.nom, prix: prixDe(article.nom, article.inscrits - 1) })
  }
  /** Le ticket se paie d'un coup et le panier part avec, sans attendre la vague (porteur, 2026-12-27) ; un second ticket part de même. Rien ne s'y inscrit sans avoir de quoi le payer, mais une tourelle fabriquée depuis fait monter les prix : il attend alors qu'on en raye. */
  function valider() {
    if (etat.liste?.point !== 'panier' || !etat.panier.ticket.length || etat.liste.reste < 0) return
    const { articles, total } = etat.liste
    for (const nom of etat.panier.ticket) {
      const prix = prixDe(nom)
      depenser(prix, estKit(nom))
      noter({ article: nom, point: 'panier', prix })
    }
    // Le boss mort, aucune vague ne le ramènera plus : il redescend aussitôt.
    etat.panier[etat.victoire ? 'arrivee' : 'enRoute'].push(...etat.panier.ticket)
    etat.panier.ticket = []
    etat.evenements.push({ type: 'commande', lignes: articles.filter((a) => a.inscrits).map(({ nom, inscrits, somme }) => ({ nom, quantite: inscrits, prix: somme })), total })
  }
  /** L'achat entre au journal de la vague qui vient, un objet fabriqué pendant une vague à celui de cette vague ; tout acheté se note au premier achat qui complète la liste. */
  function noter(achat: (typeof vagueDuJournal.achats)[number]) {
    vagueDuJournal.achats.push(achat)
    const achetes = journal.vagues.flatMap((v) => v.achats.map((a): string => a.article))
    if (journal.toutAchete === null && TOUT.every((article) => achetes.includes(article))) journal.toutAchete = vagueDuJournal.numero
  }
  /** L'effet d'un article, au moment où le joueur l'a en main. */
  function recevoir(nom: Article) {
    if (estKit(nom)) etat[KITS[SORTE_DU_KIT[nom]]]++
    else if (nom === 'bateau') sanctuaire?.bateauDePlus.ajouter()
    else if (nom === 'grenades') etat.reserveDeGrenades = Math.min(GRENADES.auPlus, etat.reserveDeGrenades + GRENADES.lot)
    else if (nom === 'cocktails') etat.reserveDeCocktails = Math.min(COCKTAILS.auPlus, etat.reserveDeCocktails + COCKTAILS.lot)
    else if (nom === 'chasse' || nom === 'assaut' || nom === 'sulfateuse') moi.arme.porter(nom)
    else if (nom === 'munitions') moi.arme.remplir()
    else if (nom === 'soins') soigner()
    else if (nom === 'armure') {
      etat.armure = JOUEUR.armure
      lagune?.armer()
    } else {
      etat.atouts.push(nom)
      if (nom === 'cuirEpais') etat.vieMax += ATOUTS.cuirEpais.vie
      if (nom === 'bricoleur') etat.rabais = ATOUTS.bricoleur.rabais
    }
  }

  /** Tout soin rend toute la vie, la sienne et celle du compagnon, d'où qu'il vienne (porteur, 2026-12-31). */
  function soigner() {
    etat.vie = etat.vieMax
    lagune?.soigner()
  }

  /** Ce que le joueur peut prendre de ce contenu, au plus `reste`. */
  function prendreDansLaCaisse(contenu: Contenu, reste: number) {
    if (contenu === 'munitions') {
      if (moi.arme.plein()) return 0
      moi.arme.remplir()
    } else if (contenu === 'mine') etat.kitsMine += reste
    else if (contenu === 'grenades') {
      reste = Math.min(reste, GRENADES.auPlus - etat.reserveDeGrenades)
      etat.reserveDeGrenades += reste
    } else {
      if (etat.vie >= etat.vieMax && !lagune?.blesse()) return 0
      soigner()
    }
    return reste
  }

  /** Où remettre celui qui arrive ou revient : à côté d'un coéquipier debout, les pieds au sec ; sans personne, au départ. */
  function placer(j: Joueur) {
    const places = joueurs.filter((h) => h !== j && h.present && !h.perso.chute).map((h) => h.perso.joueur).sort((a, b) => Number(b.auSol) - Number(a.auSol)).map(({ x, z, pieds, auSol }) => {
      // Tous sautent : le sol sous l'un d'eux.
      const sous = auSol ? 0 : physique.lancerRayon([x, pieds + 0.2, z], [0, -1, 0], 20, true)
      return { x, z, pieds: sous === null ? -Infinity : auSol ? pieds : pieds + 0.2 - sous }
    })
    const la = places.find((p) => p.pieds > (decor.lagune ? decor.lagune.eau - 0.2 : -1e3)) ?? { x: decor.depart.x, z: decor.depart.z, pieds: decor.depart.pieds }
    pour(j, () => {
      moi.allant = auRepos()
      lagune?.sortirDeLEau()
      deplacer(la.x, la.z, la.pieds)
    })
  }
  /** Qui vient d'arriver ou de partir : dit au pas suivant. */
  const passages: { rang: number; geste: 'arrive' | 'part' }[] = []
  const dire = (j: Joueur, geste: FaitDEquipier['geste'], plus: Partial<FaitDEquipier> = {}) => void j.perso.evenements.push({ type: 'equipier', rang: j.perso.rang, geste, ...plus })
  /** Debout, avec cette vie. */
  function redresser(j: Joueur, vie: number, geste: 'releve' | 'revient') {
    j.perso.chute = null
    j.perso.vie = Math.max(j.perso.vie, vie)
    dire(j, geste)
  }
  /** Le calme : ceux à terre se relèvent, les morts reviennent. */
  function ramener() {
    for (const j of joueurs) {
      const { chute } = j.perso
      if (!chute) continue
      if (chute.etape === 'mort' && j.present) placer(j)
      physique.absenter(j.perso.rang, !j.present)
      redresser(j, EQUIPE.retour, 'revient')
    }
  }
  /** Ceux qui viennent de tomber, ceux qu'on relève, ceux que personne n'a relevés à temps. */
  function veillerSurLesChutes() {
    for (const j of joueurs) {
      const { perso } = j
      // Tombé en l'air, ou sa travée brisée sous lui, il ne touche l'eau que plus tard.
      if (perso.chute?.etape === 'aTerre') pour(j, () => {
        const bord = lagune?.sortirDeLEau()
        if (bord) deplacer(bord[0], bord[2], bord[1])
      })
      if (!perso.chute) {
        if (perso.vie > 0 || !j.present) continue
        perso.chute = { etape: 'aTerre', reste: enPas(EQUIPE.secours), releve: 0 }
        Object.assign(perso, { entrave: 0, apercu: null, invite: null, demontage: null })
        dire(j, 'aTerre')
      } else if (perso.chute.etape === 'aTerre') {
        const aide = joueurs.filter((h) => h !== j && h.present && h.geste.commandes.interagir && aRelever({ ...h.perso, equipiers: etat.equipiers })?.rang === perso.rang).length
        if (aide) perso.chute = { ...perso.chute, releve: perso.chute.releve + aide / enPas(EQUIPE.geste) }
        else perso.chute = { ...perso.chute, releve: 0, reste: perso.chute.reste - 1 }
        if (perso.chute.releve >= 1) redresser(j, EQUIPE.releve, 'releve')
        else if (perso.chute.reste <= 0) {
          perso.chute = { etape: 'mort', reste: 0, releve: 0 }
          physique.absenter(perso.rang, true)
          dire(j, 'mort')
        }
      }
    }
  }
  /** Ce que chacun montre aux autres. */
  const lEquipe = (): Equipier[] =>
    joueurs.length < 2 ? [] : joueurs.map(({ nom, present, geste: { commandes: { lacet, tangage } }, perso: { rang, joueur, vie, vieMax, armure, arme, chute } }) => ({ rang, nom, present, joueur, lacet, tangage, vie, vieMax, armure, arme: armeEnMain(arme) ?? null, vise: arme.vise, recharge: arme.recharge > 0, chute }))
  /** À plusieurs, chacun lit ce qu'il a fait, et ce qu'il perçoit des autres. */
  function partager() {
    const miens = joueurs.map((j) => j.perso.evenements)
    for (const lecteur of joueurs) {
      const { rang } = lecteur.perso
      lecteur.perso.evenements = miens.flatMap((liste, par) =>
        liste.flatMap((e): Evenement[] => {
          const recus = recusDe.get(e)
          if (recus) return [{ ...e, degats: recus[rang] ?? 0 } as Evenement]
          if (par === rang) return [e]
          return PRIVES.includes(e.type) ? [] : [{ ...e, par }]
        }),
      )
    }
  }

  /** L'achat, le coup, le tir, la marche, puis ce qu'il ramasse. Rend si le gong a sonné. */
  function agir(): boolean {
    const { commandes, tetes, recul = 0, place } = moi.geste
    const { lacet, tangage, tir: gachette, viser, recharger, frapper, prendre, acheter: rang, retirer: rangOte, valider: payer, interagir } = commandes
    const { arme, corpsACorps } = moi
    moi.avantLePas = etat.joueur
    // L'achat d'abord, dans la liste que le joueur avait sous les yeux : une arme achetée peut tirer à ce pas.
    if (rang !== null) {
      // Un coéquipier a pu vider la bourse à ce pas même.
      etat.liste = lister()
      acheter(rang)
    }
    if (rangOte !== null) retirer(rangOte)
    if (payer) {
      etat.liste = lister()
      valider()
    }

    const enGeste = (moi.enGeste = etat.pas < moi.finDuGeste)
    // Le coup au corps à corps, puis le tir, avant le déplacement du pas. Pendant le geste, l'arme à feu se tait.
    let gong = false
    const sonner = (volume: Volume) => {
      gong = true
      etat.evenements.push({ type: 'gong', point: [...volume.centre], ...(volume === decor.cloche && { cloche: true as const }) })
    }
    /** Ses coéquipiers debout, et la place que chacun tient. */
    const amis = joueurs.filter((j) => j !== moi && j.present && !j.perso.chute).map((j) => {
      const { x, z, pieds, yeux } = j.perso.joueur
      const haut = yeux + HAUTEUR_JOUEUR - HAUTEUR_YEUX
      return { j, volume: { centre: [x, pieds + haut / 2, z], taille: [2 * RAYON_JOUEUR, haut, 2 * RAYON_JOUEUR] } as Volume }
    })
    const toucherUnAmi = (j: Joueur, degats: number) => {
      if (!etat.victoire) pour(j, () => {
        etat.evenements.push({ type: 'coup', ennemi: -1, degats: Math.round(degats * EQUIPE.partAmie), allonge: false })
        blesser(Math.round(degats * EQUIPE.partAmie), 0)
      })
    }
    if (corpsACorps.avancer(frapper && !enGeste)) {
      arme.lacher()
      const coup = difficulte.corpsACorps
      const hallebarde = !!etat.sanctuaire?.hallebarde
      const touches = ennemis.aRebours(recul, () => (hallebarde ? ennemis.faucher({ ...etat.joueur, lacet }) : [ennemis.cogner({ ...etat.joueur, lacet, tangage }, coup.degats, coup.portee, tetes)]))
      const ennemi = touches[0]
      for (const ennemi of touches) if (ennemi) {
        const { corps } = ennemi
        const sens: Triplet = [-Math.sin(lacet), 0, -Math.cos(lacet)]
        const point: Triplet = [corps.x, corps.pieds + hauteurDe(ennemi) * 0.7, corps.z]
        if (ennemi.plomb) etat.evenements.push({ type: 'plomb', ennemi: ennemi.id, ...ennemi.plomb, point, direction: sens })
        else etat.evenements.push({ type: 'touche', ennemi: ennemi.id, sorte: ennemi.type, zone: ennemi.zone, point, direction: sens, degats: ennemi.degats, cause: 'coup' })
        if (ennemi.mort) tuer(ennemi, 'coup', ennemi.zone, sens)
      }
      const enFace = amis.filter(({ volume }) => atteintVolume(etat.joueur, lacet, volume, coup.portee))
      if (hallebarde) for (const { j } of enFace) toucherUnAmi(j, coup.degats)
      else if (!ennemi && enFace[0]) toucherUnAmi(enFace[0].j, coup.degats)
      const auSol = ennemis.descendu(etat.joueur) // un tas de morts au pied de la cloche ne doit pas la mettre hors d'atteinte
      const sonne = ennemi ? undefined : sonnants.find(({ volume }) => atteintVolume(auSol, lacet, volume, coup.portee))
      const objet = ennemi || sonne ? undefined : emplacements.find(([nom, volume], rang) => decor.cassables?.[nom] && etat.emplacements[rang]!.solidite > 0 && atteintVolume(auSol, lacet, volume, coup.portee))
      if (objet && construction.abimer(objet[0], coup.degats)) tomber(objet[0], 'coup')
      etat.evenements.push({ type: 'corpsACorps', touche: ennemi ? 'ennemi' : sonne ? 'gong' : objet ? 'cassable' : null, ...(hallebarde && { hallebarde }) })
      if (amis.length) dire(moi, 'coup')
      if (sonne) sonner(sonne.volume)
    }
    // Dans l'eau, il nage : ni tir, ni pose, ni lancer.
    const nage = (moi.nage = !!etat.lagune?.dansLEau || (etat.lagune?.hisse ?? null) !== null)
    if (nage) commandes.apercu = null
    const { apercu } = commandes
    const prises = (moi.prises = corpsACorps.occupe() || enGeste || nage)
    const tir = gachette && !prises && !apercu
    // Le tir part des yeux.
    const balles = arme.avancer({ tir, viser, recharger: recharger && !prises, prendre, lacet, tangage, rechargement: etat.atouts.includes('mainsSures') ? ATOUTS.mainsSures.rechargement : 1 })
    if (balles) {
      const yeux: Triplet = [etat.joueur.x, etat.joueur.pieds + etat.joueur.yeux, etat.joueur.z]
      const nom = armeEnMain(arme.etat)!
      const { degats, plombs, perce = 0 }: (typeof ARMES)[NomArme] & { perce?: number } = ARMES[nom]
      etat.evenements.push({ type: 'tir' })
      if (amis.length) dire(moi, 'tir', { arme: nom, de: yeux, vers: yeux.map((v, axe) => v + balles[0]![axe]! * (physique.lancerRayon(yeux, balles[0]!, PORTEE) ?? PORTEE)) as Triplet })
      for (const balle of balles) {
        const pave = physique.lancerRayon(yeux, balle, PORTEE)
        // Le palanquin arrête les balles comme un mur (#123).
        const mur = sanctuaire?.croiser(yeux, balle, pave ?? PORTEE) ?? pave
        const objet = obstacle(yeux, balle, mur ?? PORTEE)
        const fond = objet?.distance ?? mur
        const sonne = sonnants.map(({ volume, cible }) => ({ volume, distance: distanceAuRayon(yeux, balle, cible) ?? Infinity })).find((s) => s.distance < (fond ?? PORTEE))
        const surLui = lagune?.croiser(yeux, balle, sonne?.distance ?? fond ?? PORTEE) ?? null
        const avantLui = surLui?.distance ?? sonne?.distance ?? fond
        // Un coéquipier l'arrête comme le reste.
        const [ami] = amis.map(({ j, volume }) => ({ j, distance: distanceAuRayon(yeux, balle, volume) ?? Infinity })).filter((a) => a.distance < (avantLui ?? PORTEE)).sort((a, b) => a.distance - b.distance)
        const distance = ami?.distance ?? avantLui
        // La balle s'arrête au premier obstacle : un ennemi devant le décor la reçoit, un ennemi derrière un mur non.
        const tirer = () => ennemis.aRebours(recul, () => ennemis.tirer(yeux, balle, distance ?? PORTEE, degats, tetes, undefined, plombs > 1 ? BOSS.chasse : BOSS.balle))
        const touche = tirer()
        if (touche) atteindre(touche, yeux, balle, 'balle')
        // Celle qui perce continue tant qu'elle tue : le mort n'est plus là, elle touche le suivant.
        for (let [reste, avant] = [perce, touche]; reste > 0 && avant?.mort; reste--) if ((avant = tirer())) atteindre(avant, yeux, balle, 'balle')
        if (touche || distance === null) continue
        if (ami) {
          toucherUnAmi(ami.j, degats)
          continue
        }
        if (surLui) {
          lagune!.toucher(surLui, degats, [yeux[0] + balle[0] * distance, yeux[1] + balle[1] * distance, yeux[2] + balle[2] * distance])
          continue
        }
        if (sonne) {
          if (etat.pas - derniereBalle > RAFALE) sonner(sonne.volume)
          derniereBalle = etat.pas
          continue
        }
        // De loin, une balle qui passe tout près d'un bidon l'allume aussi : sinon il fallait être dessus (porteur, #122).
        if (!objet) frolerUnBidon(yeux, balle, distance)
        // Une balle qui finit sous l'eau l'éclabousse, là où elle y entre.
        const eau = decor.lagune && yeux[1] + balle[1] * distance < decor.lagune.eau ? (decor.lagune.eau - yeux[1]) / balle[1] : null
        const la = eau ?? distance
        etat.evenements.push({ type: 'impact', point: [yeux[0] + balle[0] * la, yeux[1] + balle[1] * la, yeux[2] + balle[2] * la], ...(eau !== null && { eau: true as const }) })
        // Elle allume le bidon, ou retire ses dégâts au cassable.
        if (objet && decor.bidons?.[objet.nom]) allumer(objet.nom, 'balle')
        else if (objet && construction.abimer(objet.nom, degats)) tomber(objet.nom, 'balle')
      }
    }

    const tire = etat.grappin?.etape === 'tient' && !etat.grappin.autre ? etat.grappin : null
    const pris = etat.entrave > 0 || tire !== null
    if (etat.entrave > 0) etat.entrave--
    const hisse = etat.lagune?.hisse ?? null
    if (place && place.remis === etat.remis && hisse === null && !horsDuDecor(decor, place.x, place.pieds, place.z)) {
      // Il a déjà marché, chez lui ; ici, son corps le suit. Seul le bord où il se hisse se décide ici.
      physique.accroupir(commandes.accroupi)
      const { x, z, pieds, auSol, yeux } = place
      // shortcut: sa place est crue sur parole, une page modifiée se téléporte dans le décor ; à borner par la distance si des inconnus jouent ensemble.
      physique.placerJoueur(x, z, pieds)
      moi.allant.vy = auSol ? 0 : Infinity
      etat.joueur = { x, z, pieds, auSol, yeux }
      const [sin, cos] = [Math.sin(lacet), Math.cos(lacet)]
      const bord = nage ? lagune?.hisser(-sin * commandes.avant + cos * commandes.droite, -cos * commandes.avant - sin * commandes.droite) : null
      if (bord) deplacer(bord[0], bord[2], bord[1])
    } else {
      // Sa place n'arrive plus, il était en l'air : il retombe d'ici.
      if (moi.allant.vy === Infinity) moi.allant.vy = 0
      etat.joueur = marcher(physique, moi.allant, etat.joueur, commandes, { ennemis: etat.ennemis, pris, tire: tire?.de ?? null, nage, lourde: estLourde(armeEnMain(arme.etat)), occupe: tir || viser || arme.etat.recharge > 0, ...(lagune && { hisser: lagune.hisser }) })
      // Hissé, sa page le reprend là-haut.
      if (hisse !== null && etat.lagune!.hisse === null) moi.perso.remis++
    }

    const { x, z, pieds } = etat.joueur
    const sorti = horsDuDecor(decor, x, pieds, z)
    if (sorti || physique.joueurDansLeDecor()) etat.compteurs.mursTraverses++
    if (sorti) {
      etat.compteurs.sorties++
      moi.allant = { ...auRepos(), auSolDepuis: moi.allant.auSolDepuis }
      deplacer(decor.depart.x, decor.depart.z, decor.depart.pieds)
    }
    // Une boîte de munitions est ramassée en passant à moins d'un mètre d'elle, au même niveau : elle rend sa part à chaque réserve.
    const sol = ennemis.descendu(etat.joueur).pieds
    const loin = (objet: { x: number; z: number; pieds: number }) => Math.hypot(objet.x - etat.joueur.x, objet.z - etat.joueur.z) >= RAYON_RAMASSAGE || Math.abs(sol - objet.pieds) > MEME_NIVEAU
    if (!etat.chute) etat.boites = etat.boites.filter((boite) => {
      if (loin(boite)) return true
      arme.remplir(PART_BOITE, BALLES_BOITE)
      return false
    })
    // Relever un coéquipier passe avant tout ce que la même touche fait au même endroit.
    if (aRelever(etat)) moi.appuiPris = interagir
    // Un tas se prend d'un appui, puis ce qu'une caisse ouverte contient. Ils passent avant tout ce que la même touche fait au même endroit : tous partis, elle y est rendue, à l'appui suivant.
    const pistolet = apercu ? undefined : aPrendre(etat.pistolets)
    const tas = apercu ? undefined : aPrendre(etat.materiaux)
    const caisseOuverte = apercu ? undefined : caisses.devant(ennemis.descendu(etat.joueur))
    moi.appuiPris &&= interagir
    const appuie = interagir && !moi.appuyait && !moi.appuiPris
    if (pistolet && appuie) {
      moi.appuiPris = true
      etat.pistolets = etat.pistolets.filter((p) => p !== pistolet)
      arme.prendrePistolet(pistolet.balles)
      etat.evenements.push({ type: 'pistolet', nom: armeEnMain(arme.etat) as 'pistolet' | 'paire' })
    } else if (tas && appuie) {
      moi.appuiPris = true
      etat.materiaux = etat.materiaux.filter((t) => t !== tas)
      etat.poches[tas.sorte] += tas.lot ?? 1
      etat.evenements.push({ type: 'materiau', sorte: tas.sorte })
    } else if (caisseOuverte?.ouverte && caisseOuverte.reste > 0 && appuie) {
      const combien = prendreDansLaCaisse(caisseOuverte.contenu, caisseOuverte.reste)
      caisseOuverte.reste -= combien
      if (combien > 0) {
        moi.appuiPris = true
        etat.evenements.push({ type: 'butin', caisse: caisseOuverte.nom, contenu: caisseOuverte.contenu })
      }
    }
    etat.pistoletDevant = (apercu ? undefined : aPrendre(etat.pistolets))?.nom ?? null
    etat.tasDevant = (apercu || etat.pistoletDevant ? undefined : aPrendre(etat.materiaux))?.nom ?? null
    moi.appuyait = interagir
    moi.interagit = interagir && !moi.appuiPris && !etat.tasDevant && !etat.pistoletDevant
    return gong
  }

  /** Construire, démonter, voir où se poserait la pièce en main, et la poser. */
  function batir() {
    const { apercu, demonter, poser, lacet, tangage } = moi.geste.commandes
    const construit = construction.construire(moi.interagit)
    if (construit) vagueDuJournal.constructions.push(construit)
    construction.demonter(demonter && !apercu, [etat.joueur.x, etat.joueur.pieds + etat.joueur.yeux, etat.joueur.z], [-Math.sin(lacet) * Math.cos(tangage), Math.sin(tangage), -Math.cos(lacet) * Math.cos(tangage)])
    for (const e of etat.evenements) if (e.type === 'demontage') vagueDuJournal.constructions.push({ geste: 'demontage', sorte: e.sorte, emplacement: e.emplacement, prix: 0 })
    // Une tourelle qu'on change de place reste debout à la sienne jusqu'au clic : là seulement, elle ne gêne pas son propre aperçu. Détruite entre-temps, il n'y a plus rien en main.
    const deplacee = apercu?.deplace === undefined ? undefined : construction.tourelleDebout(apercu.deplace)
    const sonde = { lancerRayon: physique.lancerRayon, encombre: (volume: Volume) => physique.encombre(volume, deplacee) }
    etat.apercu = apercu && (apercu.deplace === undefined || deplacee !== undefined) ? viserLaPose(sonde, decor, etat.joueur, { lacet, tangage }, etat.joueur.yeux, deplacee === undefined ? apercu : { ...apercu, sorte: 'tourelle' }) : null
    if (etat.apercu?.sorte === 'tourelle' && !etat.apercu.refus && !ennemis.atteignable(etat.apercu.volume)) etat.apercu.refus = 'horsDAtteinte'
    if (etat.apercu?.sorte === 'tourelle' && etat.apercu.deplace === undefined && etat.emplacements.filter((e) => e.sorte === 'tourelle' && e.solidite > 0).length >= (decor.tourelles ?? Infinity)) etat.apercu.refus = 'tourelles'
    if (etat.apercu) etat.apercu.refus = construction.refuser(etat.apercu) ?? etat.apercu.refus ?? (seDresse(etat.apercu.sorte) ? (lagune?.refuser(etat.apercu.volume, etat.apercu.deplace) ?? sanctuaire?.refuser(etat.apercu.volume)) : null) ?? (surUnEnnemi(etat.apercu.volume) || surUneMine(etat.apercu.volume) || surDesBarbeles(etat.apercu.volume) ? 'encombre' : null)
    if (poser && etat.apercu?.refus === null) {
      const { sorte, volume, deplace } = etat.apercu
      const nom = sorte === 'mine' ? miner(volume) : sorte === 'barbele' ? barbeler(volume) : sorte === 'petards' ? (etat.kitsPetards--, sanctuaire!.accrocher(volume)) : construction.poser({ ...etat.apercu, sorte })
      if (seDresse(sorte)) {
        volumes[nom] = volume
        grenades.ajouter(nom, volume)
      }
      // Entre deux vagues, le plan de marche attend la suivante. Ici, les ennemis en jeu doivent la voir tout de suite.
      // shortcut: 0,25 à 0,55 s de calcul dans le quartier avec trente ennemis, l'image se fige d'autant ; à découper si le porteur le sent.
      if (etat.moment === 'vague' && seDresse(sorte)) construction.dresserLePlan()
      vagueDuJournal.constructions.push({ geste: deplace ? 'deplacement' : 'pose', sorte, emplacement: nom, prix: 0 })
      etat.apercu = deplace ? null : { ...etat.apercu, refus: construction.refuser(etat.apercu) ?? 'encombre' }
    }
  }

  /** Ce qui se force en tenant la touche : les caisses, les accès, les fermetures et les passages. */
  function forcer() {
    const { apercu, tir: gachette, frapper, lancer, cocktail, lacet, tangage } = moi.geste.commandes
    const { rang } = moi.perso
    // Une caisse scellée se force à tout moment, sans tirer, frapper, lancer ni poser ; blessé, on recommence.
    const caisse = caisses.devant(ennemis.descendu(etat.joueur))
    etat.caisseDevant = caisse?.nom ?? null
    const tient = moi.interagit && !gachette && !frapper && !lancer && !cocktail && !moi.prises && !apercu && moi.coupsRecus === moi.coupsVus
    const force = caisses.forcer(caisse, tient, rang)
    moi.coupsVus = moi.coupsRecus
    if (force) etat.evenements.push({ type: force === 'debut' ? 'force' : 'descelle', caisse: caisse!.nom })
    // Un accès scellé se force de même, entre deux vagues seulement.
    const aPortee = etat.moment === 'intermede' && !poses ? acces.devant(ennemis.descendu(etat.joueur)) : undefined
    const scelle = aPortee && voit(aPortee.volume, lacet, tangage) ? aPortee : undefined
    etat.scelleDevant = scelle?.nom ?? null
    const cede = acces.forcer(scelle, tient, rang)
    if (cede) etat.evenements.push({ type: 'acces', etape: cede === 'debut' ? 'force' : 'ouvert', scelle: scelle!.nom })
    if (cede === 'ouverte') {
      for (const sorte of MATERIAUX) etat.poches[sorte] += ACCES.materiaux
      etat.multiplicateur = multiplicateur(acces.etat)
      journal.acces.push({ nom: scelle!.nom, vague: vagueDuJournal.numero })
    }
    // Une fermeture se débarre de même, de l'intérieur et au calme ; un passage se refait à tout moment, avec assez de bois.
    const ici = zoneEn(decor, etat.joueur)
    const devant = caisse && !caisse.ouverte ? null : ouvertures.devant(ennemis.descendu(etat.joueur), ici, etat.moment === 'intermede' && !poses)
    const manque = devant?.sorte === 'passage' ? Math.max(0, devant.objet.bois - etat.poches.bois) : 0
    const refait = ouvertures.forcer(devant, tient && !manque, ici, etat.vague, rang)
    if (refait?.etape === 'debut') etat.evenements.push({ type: 'passage', etape: 'debut', sorte: devant!.sorte, nom: devant!.objet.nom })
    else if (refait) {
      if (devant!.sorte === 'passage') {
        etat.poches.bois -= devant!.objet.bois
        etat.evenements.push({ type: 'passage', etape: 'fait', sorte: 'passage', nom: devant!.objet.nom })
      } else etat.evenements.push({ type: 'zone', etape: 'ouverte', de: 'joueur', zones: [ici!], fermetures: refait.tombees })
      amenager()
    }
    etat.passageVu = ouvertures.etat.passages.find((p) => !p.fait && ouvertures.praticable(p.nom) && etat.joueur.pieds > p.volume.centre[1] - 1 && distanceAuVolume(etat.joueur, p.volume) < PRES_DU_PASSAGE && voit(p.volume, lacet, tangage))?.nom ?? null
    // Un mur du temple se répare à tout moment, tant qu'il tient.
    const mur = sanctuaire && !(caisse && !caisse.ouverte) ? sanctuaire.aReparer(ennemis.descendu(etat.joueur)) : null
    const manqueAuMur = Math.max(0, REPARATION.bois - etat.poches.bois)
    moi.repare = mur && tient && !manqueAuMur ? moi.repare + 1 : 0
    if (moi.repare >= enPas(REPARATION.duree)) {
      moi.repare = 0
      etat.poches.bois -= REPARATION.bois
      sanctuaire!.reparer()
      etat.evenements.push({ type: 'murRepare', point: decor.sanctuaire!.portes[mur!]!.centre })
    }
    etat.passageDevant = mur ? { sorte: 'mur', nom: mur, force: moi.repare / enPas(REPARATION.duree), manque: manqueAuMur } : devant && !refait?.tombees ? { sorte: devant.sorte, nom: devant.objet.nom, force: devant.objet.force, manque } : null
  }

  /** Il prend ce qui l'attend au panier. Les soins en dernier : ils rendent toute la vie, celle du Cuir épais du même papier comprise. */
  function prendreLaLivraison() {
    if (!etat.panier.arrivee.length || etat.finie || etat.chute || pointDAchat() !== 'panier') return
    for (const nom of etat.panier.arrivee.toSorted((a, b) => +(a === 'soins') - +(b === 'soins'))) recevoir(nom)
    etat.evenements.push({ type: 'livraison', articles: etat.panier.arrivee })
    etat.panier.arrivee = []
  }

  return {
    etat,
    avancer(commandes, tetes, autres = []) {
      if (etat.finie) return
      for (const [rang, j] of joueurs.entries()) {
        j.perso.evenements = []
        const geste = rang === 0 ? { commandes, tetes } : (autres[rang] ?? { commandes: { ...COMMANDES_NEUTRES, lacet: j.geste.commandes.lacet, tangage: j.geste.commandes.tangage } })
        const { lacet, tangage } = geste.commandes
        // À terre, il ne fait que regarder.
        j.geste = { ...geste, commandes: j.perso.chute ? { ...COMMANDES_NEUTRES, lacet, tangage } : { ...geste.commandes } }
        if (!j.present || j.perso.chute) Object.assign(j, { interagit: false, prises: false, appuyait: false, appuiPris: false })
      }
      for (const { rang, geste } of passages.splice(0)) dire(joueurs[rang]!, geste)
      let gong = false
      for (const j of presents()) pour(j, () => (gong = agir() || gong))

      // Le déroulement. Des ennemis posés à la création en tiennent lieu : ils apparaissent au premier pas, et rien d'autre.
      if (poses) {
        if (etat.pas === 0) for (const depart of poses) ennemis.ajouter(depart.type, depart, difficulte.ennemis[depart.type].vie)
      } else if (!etat.victoire && vagues.lancer(debouts().some((j) => j.geste.commandes.ecourter), gong)) {
        // Les munitions lâchées pendant la vague précédente disparaissent à la fin de l'intermède qui l'a suivie.
        etat.boites = []
        morts = []
        // Le boss vient seul (#122) : la terre tremble, et rien de ce que le joueur a construit n'y résiste.
        lagune?.assaut(!!difficulte.vagues[etat.vague - 1]?.crabe)
        sanctuaire?.assaut(vagues.laDerniere())
        if (difficulte.vagues[etat.vague - 1]?.boss) {
          etat.evenements.push({ type: 'seisme' })
          if (etat.blindee) {
            etat.blindee = 'coups'
            etat.evenements.push({ type: 'blindee', etape: 'coups' })
          }
          for (const { nom, posee, solidite } of etat.emplacements) if (posee && solidite > 0 && construction.abimer(nom, Infinity)) tomber(nom, 'explosion')
          etat.mines = []
          etat.barbeles = []
          vagues.attendre(SEISME)
        }
        construction.dresserLePlan()
        if (ouvertures.annoncer(etat.vague)) {
          etat.evenements.push({ type: 'zone', etape: 'coups', de: 'vague', ...ouvertures.aTomber() })
          if (etat.ouvertures.cogne) vagues.enfermer(derriere(decor.fermetures![etat.ouvertures.cogne]!))
        }
      }
      if (etat.blindee === 'coups' && vagues.prete()) {
        // La porte cède, et il entre par là.
        etat.blindee = 'enfoncee'
        physique.barricade(porte!, false)
        etat.evenements.push({ type: 'blindee', etape: 'enfoncee' })
        vagues.poser(decor.blindee!.boss)
      }
      const vue = () => {
        const { volume } = decor.fermetures![etat.ouvertures.cogne!]!
        let vu = false
        for (const j of debouts()) pour(j, () => (vu ||= voit(volume, j.geste.commandes.lacet, j.geste.commandes.tangage)))
        return vu
      }
      const cedees = etat.moment === 'vague' && !etat.victoire ? ouvertures.avancer(etat.vague, debouts().map((j) => zoneEn(decor, j.perso.joueur)), !etat.ouvertures.cogne || vue()) : null
      if (cedees === 'encore') etat.evenements.push({ type: 'zone', etape: 'coups', de: 'vague', ...ouvertures.aTomber() })
      else if (cedees) {
        amenager()
        if (!cedees.parJoueur) vagues.ouvrir(navigation.places.filter((p) => cedees.zones.includes(zoneEn(decor, { x: p.x, z: p.z, pieds: p.y }) ?? '')))
        etat.evenements.push({ type: 'zone', etape: 'ouverte', de: cedees.parJoueur ? 'joueur' : 'vague', zones: cedees.zones, fermetures: cedees.tombees })
      }
      for (const j of presents()) if (!j.perso.chute) pour(j, batir)

      const tenu = grappin.tenu()
      const visibles = debouts()
      const regards = visibles.map(({ perso: { rang, joueur, entrave }, geste: { commandes: { lacet } } }) => ({ ...joueur, lacet, rang, pris: entrave > 0 || tenu === rang, grappin: grappin.etat() !== null }))
      // Chacun son tour d'être celui autour de qui ils arrivent.
      const tour = etat.pas % regards.length
      if (!ouvertures.enAttente()) vagues.apparaitre([...regards.slice(tour), ...regards.slice(0, tour)])
      if (etat.moment === 'vague' && !etat.victoire && !ouvertures.enAttente()) revenants.avancer(etat.vague, vagues.vide(), (g) => ennemis.relever(g, difficulte.ennemis[g.type].vie, regards, etat.plafond))
      etat.gisants = revenants.etat()
      if (lagune && !poses && etat.pas === 0) {
        lagune.encercler()
        lagune.accalmie()
      }
      tourelles()

      const cogne = etat.ouvertures.cogne ? decor.fermetures![etat.ouvertures.cogne]! : null
      const { coups, coupsAllie, frappes, lancers, grappins, balances, replacements } = ennemis.avancer(cogne ? regards.map((regard) => ({ ...regard, ...contre(cogne) })) : regards, etat.emplacements, cogne !== null, lagune?.leurre(), sanctuaire?.cibles(), sanctuaire?.places)
      // La partie gagnée, plus rien ne lui fait de mal.
      if (etat.victoire) coups.length = lancers.length = grappins.length = 0
      for (const { ennemi, type, part, sur } of coupsAllie)
        if (sanctuaire) sanctuaire.saisir(ennemi, type, sur, part)
        else lagune!.frapperLeCompagnon(difficulte.ennemis[type].degats * part)
      // Enfermés, c'est la percée qu'ils frappent, pas lui.
      if (cogne) coups.length = lancers.length = grappins.length = 0
      for (const { de, vers } of lancers) etat.evenements.push({ type: 'filet', etape: 'lance', filet: filets.lancer(de, vers), point: de })
      for (const { joueur = 0, ...fini } of filets.avancer(visibles.map((j) => j.perso.joueur))) {
        // Un second filet ne rallonge pas le premier.
        const { perso } = visibles[joueur]!
        if (fini.etape === 'prise' && !perso.entrave && !etat.victoire) perso.entrave = enPas(FILET.prise)
        etat.evenements.push({ type: 'filet', ...fini })
      }
      etat.filets = filets.etat()
      for (const { ennemi, point } of balances) etat.evenements.push({ type: 'grappin', etape: 'balance', ennemi, point })
      const mene = grappin.avancer(joueurs.map((j) => (visibles.includes(j) ? j.perso.joueur : null)), ennemis.boss())
      if (mene) etat.evenements.push({ type: 'grappin', ...mene })
      for (const { ennemi, de, vers } of grappins) {
        grappin.lancer(ennemi, de, vers)
        etat.evenements.push({ type: 'grappin', etape: 'lance', ennemi, point: de })
      }
      for (const { perso } of joueurs) {
        const g = grappin.etat()
        const quel = grappin.tenu()
        perso.grappin = g && quel !== null && quel !== perso.rang ? { ...g, autre: true } : g
      }
      etat.ennemis = ennemis.etat()
      physique.entasser(ennemis.tas())
      for (const { perso } of joueurs) perso.signal = !perso.chute && etat.ennemis.some((e) => contreLui(e, perso.rang))
      etat.compteurs.replacements += replacements
      vagueDuJournal.replacements += replacements
      for (const nom of construction.frapper(frappes)) tomber(nom, 'ennemi')
      for (const { joueur, ennemi, type, allonge, part } of coups) {
        const degats = difficulte.ennemis[type].degats * part
        pour(joueurs[joueur]!, () => {
          etat.evenements.push({ type: 'coup', ennemi, degats, allonge })
          // Le journal note ce que l'état a montré avant ce coup : les pas de signal de cet ennemi, comptés jusqu'au pas précédent.
          blesser(degats, signaux.get(ennemi) ?? 0)
        })
      }
      const mainsVides = (rang: number) => {
        const { geste: { commandes: { tir, frapper } }, prises } = joueurs[rang]!
        return !tir && !frapper && !prises
      }
      lagune?.avancer((rang) => joueurs[rang]!.geste.commandes.interagir && mainsVides(rang))
      sanctuaire?.avancer((rang) => joueurs[rang]!.interagit && mainsVides(rang) && !joueurs[rang]!.geste.commandes.apercu)
      // Le crabe ressort et il n'a presque plus de balles : les veilleurs lui en lancent. Rien d'autre ne perce une ficelle, et le bateau ne vient plus.
      if (etat.evenements.some((e) => e.type === 'crabe' && e.etape === 'sort'))
        for (const j of debouts()) if (j.arme.etat.portees.reduce((n, p) => n + p.balles + p.reserve, 0) < PRESQUE_VIDE) pour(j, () => {
          recevoir('munitions')
          etat.evenements.push({ type: 'livraison', articles: ['munitions'], lancees: true })
        })
      etat.ennemis = ennemis.etat()
      for (const j of joueurs) pour(j, forcer)
      lancerEtExploser()
      bruler()
      irradier()
      freiner()
      for (let rang = etat.mines.length - 1; rang >= 0; rang--) {
        const mine = etat.mines[rang]!
        if (mine.saute === null && etat.pas >= mine.armee && foulee(mine)) {
          mine.saute = etat.pas + enPas(MINE.meche)
          etat.evenements.push({ type: 'declic', mine: mine.nom, point: [mine.x, mine.pieds, mine.z] })
        } else if (etat.pas === mine.saute) sauter(rang)
      }
      // Les bidons dont le signal a duré toute la mèche explosent.
      for (const [rang, [nom]] of bidons.entries()) if (meches.has(nom) && etat.pas >= meches.get(nom)!.pas) exploser(rang)
      signaux = new Map(etat.ennemis.filter((e) => e.signal && e.vise === null).map((e) => [e.id, (signaux.get(e.id) ?? 0) + 1]))
      if (joueurs.length > 1 && !etat.victoire) veillerSurLesChutes()
      if (etat.victoire) {
        const la = etat.sortie
        const vivants = joueurs.filter((j) => j.present)
        const arrives = la ? vivants.filter(({ perso: { joueur: { x, z } } }) => x >= la.x[0] && x <= la.x[1] && z >= la.z[0] && z <= la.z[1]).length : 0
        // À plusieurs, on part ensemble ; mais celui qui ne vient pas n'empêche personne de partir.
        if (arrives && arrives < vivants.length) etat.attente = (etat.attente ?? EQUIPE.attente) - PAS
        else delete etat.attente
        if (!options.sortie || (!decor.blindee && !lagune && !sanctuaire)) etat.finie = --resteDeVictoire <= 0
        else if (arrives && (arrives === vivants.length || etat.attente! <= 0)) {
          // Ce qu'il avait payé et pas encore pris part avec lui.
          for (const j of joueurs) pour(j, () => {
            for (const nom of etat.panier.arrivee) recevoir(nom)
            etat.panier.arrivee = []
          })
          etat.finie = true
        }
        else if (!la && --resteDeVictoire <= 0 && (etat.sortie = decor.blindee?.sortie ?? (lagune ?? sanctuaire)!.etat.depart)) etat.evenements.push({ type: 'sortie' })
      }
      else if ((joueurs.length > 1 ? !joueurs.some((j) => j.present && !j.perso.chute) : etat.vie <= 0) || etat.sanctuaire?.perdu) {
        etat.finie = true
        journal.vagueDeMort = etat.vague
      }
      if (etat.moment === 'vague' && !etat.victoire) vagueDuJournal.duree++
      // À la fin de la vague, sa prime est versée.
      if (!etat.finie && vagues.finir()) {
        // Le panier redescend avec la commande de l'intermède précédent : tout attend le joueur au pied de la grue.
        for (const { perso: { panier } } of joueurs) {
          panier.arrivee.push(...panier.enRoute)
          panier.enRoute = []
        }
        ramener()
        if (etat.victoire) (lagune ?? sanctuaire)?.partir()
        else {
          ;(lagune ?? sanctuaire)?.accalmie()
          regarnir()
        }
        ouvertures.finir(etat.vague)
        gagner(difficulte.prime)
        marquer(POINTS.vague * etat.vague)
        etat.evenements.push({ type: 'prime', montant: difficulte.prime })
        vagueDuJournal.entreDeuxDerniers = morts.length === 2 ? morts[1]! - morts[0]! : null
        if (etat.victoire) {
          journal.victoire = true
          etat.evenements.push({ type: 'victoire' })
          // Le calme revient : il peut encore acheter et ramasser avant de partir ; ce qu'il a commandé est là.
          if (options.sortie && (decor.blindee || lagune || sanctuaire)) etat.moment = 'intermede'
        } else vagueDuJournal = ouvrir(etat.vague + 1)
      }
      // Une livraison se prend en passant au panier, à tout moment, même pendant une vague.
      for (const j of presents()) pour(j, prendreLaLivraison)
      etat.restants = vagues.enAttente() + etat.ennemis.length + (lagune?.nageuses() ?? 0) + (etat.moment === 'vague' ? (sanctuaire?.enAttente() ?? 0) : 0)
      if (etat.vague > 0 && etat.moment === 'vague' && etat.restants <= DERNIERS) ennemis.presser()
      for (const j of joueurs) pour(j, () => (etat.liste = etat.chute ? null : lister()))
      etat.equipiers = lEquipe()
      if (joueurs.length > 1) partager()
      journal.duree = ++etat.pas
    },
    rejoindre(nom, equipement) {
      const j = neuf(joueurs.length, nom, equipement)
      joueurs.push(j)
      physique.accueillir(decor.depart)
      placer(j)
      pour(j, () => {
        etat.invite = construction.inviter()
        etat.liste = lister()
      })
      etat.equipiers = lEquipe()
      passages.push({ rang: j.perso.rang, geste: 'arrive' })
      return j.perso.rang
    },
    presenter(rang, present) {
      const j = joueurs[rang]!
      if (j.present === present) return
      j.present = present
      physique.absenter(rang, !present || j.perso.chute?.etape === 'mort')
      if (present && !j.perso.chute) placer(j)
      passages.push({ rang, geste: present ? 'arrive' : 'part' })
      etat.equipiers = lEquipe()
    },
    nommer(rang, nom) {
      joueurs[rang]!.nom = nom
      etat.equipiers = lEquipe()
    },
    vueDe(rang) {
      let vue = etat
      pour(joueurs[rang]!, () => {
        const { lagune: eau, sanctuaire: temple } = etat
        vue = { ...etat, lagune: eau && { ...eau, compagnon: { ...eau.compagnon } }, sanctuaire: temple && { ...temple } }
      })
      return vue
    },
    solides: physique.solides,
    liberer() {
      navigation.liberer()
      grenades.liberer()
      physique.liberer()
    },
  }
}
