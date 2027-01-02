// L'interface du jeu, gravée et imprimée comme une vieille affiche : accueil, pause, fin, réglages, touches, affichage en jeu,
// commande au pied de la grue, atelier. Elle lit l'état de la partie et ne le change jamais : `src/jeu/main.ts` lui prête de quoi agir
// (`Prise`) et reprend d'elle les demandes de la commande. Dessin validé par le porteur (docs/DECISIONS.md, 2026-12-26).
import { EQUIPE } from '../partie/equipe.ts'
import { MATERIAUX } from '../partie/decor.ts'
import { SORTE_DU_KIT, TOURELLE_DES_LA_VAGUE, type Article, type Atout } from '../partie/achats.ts'
import { ARMES } from '../partie/arme.ts'
import { COMPAGNON, CRABE } from '../partie/lagune.ts'
import { MUR, assautsEncore } from '../partie/sanctuaire.ts'
import { PAROLES, REPLIQUES, dureeDe, traduire, type Replique } from '../jeu/paroles.ts'
import { aRelever } from '../partie/equipe.ts'
import { JOUEUR, type Etat, type Evenement } from '../partie/partie.ts'
import { SORTES, kitsPortes, type SorteDeKit } from '../partie/pose.ts'
import { CADRE_DE_L_ATELIER, DESSINS, SIGNES, dire, objets, reserves } from './atelier.ts'
import { RIEN, geste, refus, type Demande, type Geste, type Ligne } from './commande.ts'
import { CHAPEAU, CORDE, GILET, GOURDE, PIECE, COCKTAIL, GRENADE, SCEAU, batons, boite, brosse, cadre, cartouche, caseACocher, zh } from './dessin.ts'
import './style.css'
import { EFFETS, NOMS, NOMS_DES_MATERIAUX, PRODUITS, SECTIONS, TOUCHES, chiffresChinois, fois, nombre, recette } from './textes.ts'

const images = import.meta.glob<string>('./images/*.avif', { eager: true, query: '?url', import: 'default' })
const url = (nom: string) => images[`./images/${nom}.avif`]!

/** Ce que l'écran dit et dessine de chaque kit. */
const A_POSER: Record<SorteDeKit, { nom: string; plusieurs: string; signe: string }> = {
  barricade: { nom: NOMS.kit, plusieurs: 'Kits de barricade', signe: DESSINS.kit },
  tourelle: { nom: NOMS.kitTourelle, plusieurs: 'Kits de tourelle', signe: DESSINS.kitTourelle },
  mine: { nom: NOMS.kitMine, plusieurs: 'Mines', signe: DESSINS.kitMine },
  barbele: { nom: NOMS.kitBarbele, plusieurs: 'Barbelés', signe: DESSINS.kitBarbele },
  petards: { nom: NOMS.kitPetards, plusieurs: 'Pétards', signe: DESSINS.kitPetards },
}

export interface Reglages {
  sensibilite: number
  volume: number
  difficulte: string
  legere: boolean
  /** De 0, l'image ne tremble jamais, à 1. */
  secousses: number
}
type NiveauAffiche = Readonly<{ numero: 1 | 2 | 3; titre: string; chinois: string; phrase: string; vague: string }>
/** Ce que le jeu prête à l'interface. */
export interface Prise {
  /** Les réglages en cours, relus à chaque affichage. */
  reglages: Readonly<Reglages>
  /** Le niveau de cette page, et ce qui en ouvre un autre. */
  niveau: NiveauAffiche
  niveaux: readonly NiveauAffiche[]
  changerDeNiveau(numero: 1 | 2 | 3): void
  /** « Jouer » pour la première fois : le niveau de cette page commence à se charger. */
  charger(): void
  difficultes: Record<string, { nom: string; derniere?: number; vagues?: readonly { boss?: boolean }[] }>
  regler<Nom extends keyof Reglages>(nom: Nom, valeur: Reglages[Nom]): void
  /** « Jouer », « Reprendre » ou « Rejouer », dans le geste du joueur : la souris peut être capturée. */
  jouer(): void
  /** Quitter la partie en cours : une neuve attend à l'accueil. */
  quitter(): void
  /** La commande s'ouvre et rend le curseur (faux), ou se referme et la partie reprend la souris (vrai). */
  tenirLaSouris(oui: boolean, /** Échap vient de refermer : la touche est encore enfoncée. */ parEchap?: boolean): void
  /** Un geste dans les menus, pour le son : la ligne change, on la choisit, une valeur bouge, on revient d'un sous-écran, « Jouer » n'est pas prêt. */
  bruit?(geste: Bruit): void
  /** L'écran montré, ou null en jeu : pour l'ambiance. */
  ecran?(nom: Ecran | null): void
  /** Jouer à plusieurs (#124) : de quoi s'y mettre, et ce qu'on y est dans cette page. */
  equipe: {
    /** null : on joue seul. */
    role: 'hote' | 'invite' | null
    /** Ce qu'on a tapé la dernière fois. */
    nom: string
    code: string
    /** Un ami l'invite par un lien : `code` est le sien. */
    appele: boolean
    creer(nom: string, niveau: 1 | 2 | 3): void
    /** Rend ce qui empêche d'entrer ; vide : on y va. */
    rejoindre(nom: string, code: string): Promise<string>
    quitter(): void
  }
  /** Mesures, journal, version et licences : montrés seulement sur l'écran des réglages. */
  outils: HTMLElement
}
export interface Bilan {
  /** Toutes les vagues sont tenues : l'écran de fin est celui de la victoire. */
  victoire: boolean
  vague: number
  secondes: number
  tues: number
  score: number
  /** Ce qu'il emporte, dit sous le score ; vide : rien. */
  emporte: string
  /** Le meilleur score d'avant cette partie, à cette difficulté ; null : la partie ne compte pas. */
  record: number | null
}
/** `chargement` : le niveau choisi se prépare ; prêt, un clic le commence. */
export type Racine = 'accueil' | 'chargement' | 'pause' | 'fin'
export type Ecran = Racine | 'reglages' | 'touches' | 'plusieurs'
/** Ce que le salon montre dans les menus : le code et les liens à donner, qui est là, l'hôte d'abord (`toi` : son rang dans la liste), où en est la liaison. */
export interface Salon {
  code: string
  liens: readonly string[]
  joueurs: readonly { nom: string; joue: boolean }[]
  toi: number
  texte: string
}
export type Bruit = 'survol' | 'choix' | 'cran' | 'retour' | 'refus'

export interface Interface {
  /** Le menu à montrer, ou null pour jouer. */
  menu(racine: Racine | null, bilan?: Bilan): void
  /** Faux tant que « Jouer » ne peut rien lancer ; `texte` dit alors pourquoi. */
  pret(oui: boolean, texte?: string): void
  /** La part du niveau déjà chargée ; elle ne recule jamais. */
  avancer(part: number): void
  /** À plusieurs, ce que les menus en disent. */
  salon(salon: Salon): void
  /** L'ouverture : sa phrase, sur l'encre puis sur la descente ; null hors de l'ouverture. */
  ouverture(phrase: string | null, descente: boolean): void
  /** À chaque image : l'état, et les phrases du jeu. `pieces` : le menu des pièces à poser, et la phrase de son pied ; null, il est fermé. `visible` : on joue. */
  image(etat: Etat, phrases: { message: string; invite: string; pieces: string | null }, visible: boolean): void
  evenement(evenement: Evenement, etat: Etat): void
  /** La commande ou l'atelier est ouvert : le joueur a posé ses mains, la partie reçoit des commandes neutres et la vue ne tourne plus. */
  readonly ouverte: boolean
  /** Une demande de la commande par pas de la partie. */
  demande(): Demande
}

/** Les crans de la souris : dix pas de plus en plus larges, le quatrième est la vitesse normale. */
const VITESSES = [0.2, 0.4, 0.6, 0.8, 1, 1.3, 1.6, 2, 2.3, 2.6, 3]
const plusProche = (v: number) => VITESSES.reduce((mieux, w, i) => (Math.abs(w - v) < Math.abs(VITESSES[mieux]! - v) ? i : mieux), 0)
const SCEAUX: Record<Atout, string> = { mainsSures: '穩', cuirEpais: '厚', bricoleur: '巧' }

interface Choix {
  texte: string
  chinois: string
  va?: () => void
  /** Un réglage : ce qu'il montre, et ce que font ‹ et ›. */
  regle?: { montrer: () => string; changer: (sens: number) => void; boucle: boolean }
}

export function creerInterface(racineDOM: HTMLElement, prise: Prise): Interface {
  racineDOM.classList.add('interface')
  racineDOM.innerHTML = `<svg width="0" height="0" class="p" aria-hidden="true"><filter id="encre" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="4" xChannelSelector="R" yChannelSelector="G"/></filter><filter id="plume"><feTurbulence type="fractalNoise" baseFrequency=".07" numOctaves="1" seed="5"/><feDisplacementMap in="SourceGraphic" scale="2.6" xChannelSelector="R" yChannelSelector="G"/></filter></svg>
    <div class="hud" hidden>
      <div class="coin gauche"><div class="use">${brosse(520, 190, 31)}<span class="p signe" style="left:24px;top:14px">${GOURDE}</span><span class="p vie" style="left:112px;top:18px"></span><b class="p" role="img" data-c="vie" style="left:380px;top:14px;font-size:50px;line-height:80px"></b>
        <span class="p armure" style="left:36px;top:102px">${GILET}</span><svg class="p encre armure" style="left:112px;top:124px" width="124" height="18" stroke="#f0e6ca" stroke-linecap="round" fill="none" aria-hidden="true"><path d="M6 10H118" stroke-width="2.5" opacity=".6"/><path class="reste" d="M6 9Q60 4 118 10" pathLength="100" stroke-width="12"/></svg>
        <span class="p argent" style="left:256px;top:102px">${PIECE}</span><b class="p argent" role="img" data-c="argent" style="left:330px;top:100px;font-size:46px;line-height:66px"></b></div>
        <div class="p avoirs" style="left:30px;bottom:200px"></div><div class="p avoirs poches" style="left:30px;bottom:274px"></div></div>
      <div class="coin droit"><div class="use"><div class="miroir">${brosse(548, 184, 47)}</div><span class="p balles" style="left:98px;top:20px"></span><b class="p" role="img" data-c="chargeur" style="right:32px;top:36px;font-size:88px;line-height:112px"></b></div></div>
      <p class="points" role="img"></p>
      <ul class="equipe"></ul>
      <div class="annonce" aria-live="assertive"></div>
      <div class="crabe" role="img" hidden><b></b><div class="jauge"><i></i></div><p></p></div>
      <div class="compagnon" role="img" hidden>${CHAPEAU}<div><b></b><div class="jauge"><i></i></div><div class="jauge armure"><u></u></div></div></div>
      <div class="compagnon gens" role="img" hidden><p class="civils"><b></b><span></span></p><p class="peine"></p><ul>${['Mur du faubourg', 'Mur de la cour', 'Porte de la salle'].map((nom) => `<li><span>${nom}</span><div class="jauge"><i></i></div><em></em></li>`).join('')}</ul><small></small></div>
      <p class="phrase alerte" role="alert"></p>
      <p class="phrase parole" role="status"></p>
      <div class="pieces" hidden></div><p class="phrase message" role="status"></p><p class="phrase invite" role="status"></p>
    </div>
    <div class="ouverture" role="status" hidden><p></p><small>Clic ou Espace : passer</small></div>
    <main class="scene" hidden></main>
    <aside class="salon" hidden><section class="code"><h3>Code de la partie</h3><p></p></section><section class="liens"><h3>Lien d’invitation</h3><div></div></section><section class="joueurs"><h3></h3><ol></ol></section><p class="texte" role="status"></p></aside>`
  const $ = <T extends Element = HTMLElement>(s: string) => racineDOM.querySelector<T>(s)!
  const scene = $('.scene')
  // Déjà en mémoire quand un écran s'ouvre : une feuille qui arrive en retard se voit.
  const reserve = Object.values(images).map((src) => Object.assign(new Image(), { src }))
  void Promise.allSettled(reserve.map((image) => image.decode()))

  // Tout est dessiné pour 1920 × 1080, puis mis à l'échelle de la fenêtre ; une fenêtre plus large ou plus haute montre plus de papier.
  const placer = () => {
    const e = Math.min(innerWidth / 1920, innerHeight / 1080)
    racineDOM.style.setProperty('--e', String(e))
    racineDOM.style.setProperty('--l', `${innerWidth / e}px`)
    racineDOM.style.setProperty('--h', `${innerHeight / e}px`)
  }
  placer()
  addEventListener('resize', placer)

  // ---- Les menus ----
  let racine: Racine | null = null
  let ecran: Ecran | null = null
  let ouvertA = 0
  let bilan: Bilan = { victoire: false, vague: 0, secondes: 0, tues: 0, score: 0, emporte: '', record: null }
  /** `dort` : rien ne se charge encore, le niveau n'est pas choisi. */
  let pret = { oui: false, texte: 'Chargement…', dort: true }

  const img = (nom: string, x: number, y: number, h: number) => `<img class="p" alt="" src="${url(nom)}" style="left:${x}px;top:${y}px;height:${h}px">`
  const lieu = (nom: string, style = '') => `<div class="p lieu" style="background-image:url(${url(nom)});${style}"></div>`
  const feuille = (x: number, y: number, l: number, h: number, tourne: number, dedans: string, classe = '') => `<div class="p feuille ${classe}" style="${boite(x, y, l, h, `transform:rotate(${tourne}deg)`)}"><img class="p" alt="" src="${url(`feuille-${l}x${h}`)}">${dedans}</div>`
  const panneau = (x: number, y: number, l: number, h: number, tourne: number, dedans: string) => feuille(x, y, l, h, tourne, cadre(l, h) + dedans)
  const titre = (texte: string, chinois: string, y: number) => `<h2 class="p encre use" style="left:118px;top:${y}px">${zh(chinois, 'font-size:70px;margin-right:26px')}${texte}</h2>`
  const menuVide = (x: number, y: number, l: number) => `<div class="p menu" style="left:${x}px;top:${y}px;width:${l}px"></div>`
  /** Le nom du lieu en colonne, d'abord en chinois, comme sur une enseigne. */
  const enseigne = (chinois: string, mot: string) => `<div class="p use bande"></div><div class="p encre use enseigne">${[...chinois].map((c) => zh(c)).join('')}<b>${mot}</b></div><div class="p cachet">${SCEAU}</div>`
  const usure = `<div class="p papier"></div><div class="p ecaille"></div>`
  const composer = (fond: string, gauche: string, droite: string) => `${fond}<div class="p cote">${gauche}</div>${usure}<div class="p cote droite">${droite}</div>`

  /** « sur 15 » : celle du boss vient en plus, « 16 sur 15 » (porteur, #122). Rien au temple : le nombre dépend des bateaux, et le panneau dit ce qu'il en reste. */
  const surCombien = () => {
    const { derniere, vagues } = difficultes[reglages.difficulte] ?? {}
    return derniere && prise.niveau.numero !== 3 ? ` sur ${derniere - (vagues?.at(-1)?.boss ? 1 : 0)}` : ''
  }
  /** Une goule à terre, couchée sur le côté. */
  const tombee = (nom: string, x: number, y: number, h: number) => `<div class="p" style="left:${x}px;top:${y}px;transform:rotate(90deg);transform-origin:0 0">${img(nom, 0, 0, h)}</div>`

  const fins = { 1: ['Tu as tenu.', 'Le quartier s’est tu.'], 2: ['Tu es parti. À suivre…', 'Le village s’est tu.'], 3: ['Le jour se lève.', 'Le temple s’est tu.'] } as const
  const FONDS = { 1: 'planche-accueil', 2: 'planche-village', 3: 'planche-temple' } as const
  /** Le niveau que l'accueil montre : il ne se charge qu'à « Jouer ». */
  let choisi = prise.niveau.numero
  const niveauChoisi = () => prise.niveaux.find((n) => n.numero === choisi)!
  const DESSINS: Record<Ecran, () => string> = {
    chargement: () => `<img class="p planche" alt="" src="${url(FONDS[prise.niveau.numero])}"><div class="p cote milieu"><div class="p encre use titre">${zh(prise.niveau.chinois)}<b>${prise.niveau.titre}</b></div>
      <h1 class="p use" style="${boite(1300, 340, 540, 110)}">${prise.niveau.phrase}</h1><div class="p attente" role="progressbar" aria-label="Chargement" style="${boite(1290, 470, 560, 66)}">${brosse(560, 66, 47)}<span>${brosse(560, 66, 47)}</span></div>${menuVide(1290, 560, 560)}<div class="p cachet">${SCEAU}</div></div>`,
    accueil: () => `<img class="p planche" alt="" src="${url(FONDS[choisi])}"><div class="p cote milieu"><div class="p encre use titre">${zh('廣州')}<b>CANTON</b></div>
      <h1 class="p use" style="${boite(1300, 300, 540, 110)}">${niveauChoisi().phrase}</h1>${menuVide(1290, 436, 560)}<div class="p cachet">${SCEAU}</div></div>`,
    pause: () => composer(`${lieu('lieu-grue', 'height:100%;opacity:.8')}`, img('gravure-sonneur-dos', 80, 110, 1180), enseigne('暫停', 'PAUSE') + panneau(1062, 260, 640, 560, 0.7, menuVide(66, 76, 508))),
    fin: () => composer(`${lieu('lieu-quartier', 'height:818px')}<div class="p ciel"></div>`, bilan.victoire ? `${tombee('gravure-brute', 1060, 640, 640)}${tombee('gravure-goule-traine', 420, 700, 520)}${img('gravure-sonneur', -60, 60, 1330)}` : `${img('gravure-goule-bras', 60, 520, 640)}${img('gravure-goule-traine', 640, 540, 620)}${img('gravure-brute', 230, 250, 900)}${img('gravure-goule-griffe', 20, 620, 560)}`,
      enseigne('廣州', 'CANTON') + panneau(1062, 160, 640, 760, -0.8, `<h1 class="p use" style="${boite(74, 104, 500, 60)}">${fins[prise.niveau.numero][bilan.victoire ? 0 : 1]}</h1><p class="p encre use bilan" style="${boite(74, 176, 512, 200)}">${zh(`第${chiffresChinois(bilan.vague)}波`)}<b>${prise.niveau.vague} ${bilan.vague}<small>${surCombien()}</small></b><span class="main">${Math.floor(bilan.secondes / 60)} min ${bilan.secondes % 60} s, ${nombre(bilan.tues)} goule${bilan.tues > 1 ? 's abattues' : ' abattue'}</span><span class="main score">${nombre(bilan.score)} points${bilan.record === null ? '' : bilan.score > bilan.record ? ' : nouveau record' : `, record : ${nombre(bilan.record)}`}</span>${bilan.emporte ? `<span class="main">${bilan.emporte}</span>` : ''}</p>${menuVide(66, bilan.emporte ? 392 : 372, 508)}`)),
    plusieurs: () => `<img class="p planche" alt="" src="${url(FONDS[choisi])}"><div class="p cote milieu"><div class="p encre use titre">${zh('四人')}<b>À QUATRE</b></div>
      <h1 class="p use" style="${boite(1300, 272, 560, 110)}">Jusqu’à quatre, chacun sur son ordinateur.</h1>
      <div class="p champs" style="${boite(1300, 400, 540, 190)}"><label>Ton nom<input class="nom" maxlength="16" autocomplete="off" spellcheck="false"></label><label>Code de l’ami<input class="code" maxlength="7" autocomplete="off" spellcheck="false" placeholder="pour rejoindre"></label></div>
      <p class="p avis" role="status" style="${boite(1300, 596, 560, 76)}"></p>${menuVide(1290, 676, 560)}</div>`,
    reglages: () => composer('', `<div class="p portrait">${img('gravure-portrait-sonneur', -160, 30, 1130)}</div>`, enseigne('廣州', 'CANTON') + panneau(762, 158, 940, 764, -0.6, titre('Réglages', '設置', 66) + menuVide(66, 172, 808))),
    touches: () => composer('', img('gravure-haleuse', -170, 60, 1080), enseigne('廣州', 'CANTON') + panneau(762, 40, 940, 1000, 0.5, `${titre('Les touches', '按鍵', 58)}<ul class="p touches encre use" style="${boite(78, 152, 784, 660)}">${TOUCHES.map(([touche, action, chinois]) => `<li><b>${touche}</b><span class="main">${action}</span>${zh(chinois)}</li>`).join('')}</ul>${menuVide(66, 808, 808)}`)),
  }
  const jauge = (n: number) => `<span role="img" aria-label="${n} sur 10">${batons(10, n, 44, 24)}</span>`
  const regle = (montrer: () => string, changer: (sens: number) => void, boucle = false) => ({ montrer, changer, boucle })
  const cran = (n: number, sens: number) => Math.max(0, Math.min(10, n + sens))
  const entrer = (nom: Ecran) => {
    prise.bruit?.('choix')
    ouvrir(nom)
  }
  const revenir = () => {
    prise.bruit?.('retour')
    ouvrir(racine)
  }
  const reglagesEtTouches: Choix[] = [{ texte: 'Réglages', chinois: '設置', va: () => entrer('reglages') }, { texte: 'Les touches', chinois: '按鍵', va: () => entrer('touches') }]
  const retour: Choix = { texte: 'Retour', chinois: '返回', va: revenir }
  const equipe = prise.equipe
  const quitter: Choix = { texte: 'Quitter la partie', chinois: '走', va: () => equipe.quitter() }
  const champ = (nom: string) => scene.querySelector<HTMLInputElement>(`.champs .${nom}`)!
  const avertir = (texte: string) => (scene.querySelector('.avis')!.textContent = texte)
  let appelle = false
  let { appele } = equipe
  async function copier(texte: Element, bouton: HTMLButtonElement) {
    prise.bruit?.('choix')
    // Hors d'une adresse sûre (le jeu ouvert depuis un autre ordinateur de la maison), le navigateur n'offre que l'ancienne façon.
    const fait = await navigator.clipboard?.writeText(texte.textContent!).then(() => true, () => false)
    if (!fait) {
      getSelection()!.selectAllChildren(texte)
      if (!document.execCommand('copy')) return void (bouton.textContent = 'Ctrl + C')
    }
    bouton.textContent = 'Copié'
    setTimeout(() => (bouton.textContent = 'Copier'), 2000)
  }
  async function rejoindre() {
    if (appelle) return
    appelle = true
    prise.bruit?.('choix')
    avertir('Je cherche ton ami…')
    const souci = await equipe.rejoindre(champ('nom').value, champ('code').value)
    appelle = false
    if (souci && ecran === 'plusieurs') {
      prise.bruit?.('refus')
      avertir(souci)
    }
  }
  const quandPret = (agir: () => void) => () => {
    prise.bruit?.(pret.oui ? 'choix' : 'refus')
    if (pret.oui) agir()
  }
  /** L'autre niveau n'a rien à attendre de celui-ci. */
  const ailleurs = () => ecran === 'accueil' && choisi !== prise.niveau.numero
  const partir = () => {
    prise.bruit?.('choix')
    if (ailleurs()) prise.changerDeNiveau(choisi)
    else prise.charger()
  }
  const jouable = () => pret.oui || (ecran === 'accueil' && pret.dort) || ailleurs()
  const jouer = (texte: string, chinois: string): Choix => ({ texte, chinois, va: quandPret(prise.jouer) })
  const { reglages, difficultes } = prise
  const rejoint: Choix = { texte: 'Rejoindre', chinois: '入', va: () => void rejoindre() }
  const difficulte: Choix = {
    texte: 'Difficulté',
    chinois: '難度',
    regle: regle(() => `<em>${difficultes[reglages.difficulte]!.nom}</em>`, (sens) => {
      const noms = Object.keys(difficultes)
      const nom = noms[(noms.indexOf(reglages.difficulte) + sens + noms.length) % noms.length]!
      if (pret.oui || pret.dort) prise.regler('difficulte', nom)
    }, true),
  }
  const CHOIX: Record<Ecran, () => Choix[]> = {
    chargement: () => [jouer('Commencer', '開始'), ...(equipe.role === 'hote' ? [difficulte] : []), ...(equipe.role ? [quitter] : [])],
    accueil: () => [
      { texte: 'Jouer', chinois: '開始', va: () => (ailleurs() || pret.dort ? partir() : quandPret(prise.jouer)()) },
      {
        texte: 'Niveau',
        chinois: '',
        regle: regle(() => `<em>${niveauChoisi().titre}</em>`, (sens) => {
          choisi = prise.niveaux[(prise.niveaux.indexOf(niveauChoisi()) + sens + prise.niveaux.length) % prise.niveaux.length]!.numero
          scene.querySelector<HTMLImageElement>('.planche')!.src = url(FONDS[choisi])
          scene.querySelector('h1')!.textContent = niveauChoisi().phrase
        }, true),
      },
      difficulte,
      { texte: 'À plusieurs', chinois: '四人', va: () => entrer('plusieurs') },
      ...reglagesEtTouches,
    ],
    plusieurs: () => [
      // Il vient par un lien : rejoindre d'abord.
      ...(equipe.appele ? [rejoint] : []),
      {
        texte: 'Créer une partie',
        chinois: '開始',
        va: () => {
          prise.bruit?.('choix')
          equipe.creer(champ('nom').value, choisi)
        },
      },
      difficulte,
      ...(equipe.appele ? [] : [rejoint]),
      retour,
    ],
    // À plusieurs, la partie continue derrière ce menu : on ne la recommence pas, on la quitte.
    pause: () => [jouer('Reprendre', '繼續'), ...reglagesEtTouches, equipe.role ? quitter : { texte: 'Recommencer', chinois: '重新開始', va: quandPret(prise.quitter) }],
    // L'hôte mène : ses invités attendent la partie qu'il prépare.
    fin: () => equipe.role === 'invite' ? [jouer('Rejouer', '再來'), quitter] : [...(bilan.victoire && prise.niveau.numero < 3 ? [{ texte: 'Continuer', chinois: '繼續', va: quandPret(() => prise.changerDeNiveau(prise.niveau.numero === 1 ? 2 : 3)) }, jouer('Rejouer', '再來')] : [jouer('Rejouer', '再來'), equipe.role ? difficulte : reglagesEtTouches[0]!]), equipe.role ? quitter : { texte: 'Accueil', chinois: '首頁', va: quandPret(prise.quitter) }],
    reglages: () => [
      { texte: 'Volume', chinois: '音量', regle: regle(() => jauge(Math.round(reglages.volume * 10)), (sens) => prise.regler('volume', cran(Math.round(reglages.volume * 10), sens) / 10)) },
      { texte: 'Souris', chinois: '鼠標', regle: regle(() => jauge(plusProche(reglages.sensibilite)), (sens) => prise.regler('sensibilite', VITESSES[cran(plusProche(reglages.sensibilite), sens)]!)) },
      { texte: 'Secousses', chinois: '畫面跳', regle: regle(() => jauge(Math.round(reglages.secousses * 10)), (sens) => prise.regler('secousses', cran(Math.round(reglages.secousses * 10), sens) / 10)) },
      { texte: 'Image allégée', chinois: '簡化畫面', regle: regle(() => `<em>${reglages.legere ? 'oui' : 'non'}</em>`, () => prise.regler('legere', !reglages.legere), true) },
      retour,
    ],
    touches: () => [retour],
  }
  let choix: Choix[] = []
  let avance = 0
  let boutons: HTMLButtonElement[] = []
  let ici = 0
  /** Récrit ce qui change dans un menu ouvert : les valeurs des réglages, et « Jouer » tant que le jeu se prépare. */
  function rafraichir() {
    choix.forEach(({ regle, chinois, texte }, i) => {
      if (regle) boutons[i]!.querySelector('.val')!.innerHTML = `<u data-sens="-1">‹</u>${regle.montrer()}<u data-sens="1">›</u>`
      if (i || ecran !== racine) return
      boutons[0]!.setAttribute('aria-disabled', String(!jouable()))
      boutons[0]!.querySelector('b')!.innerHTML = jouable() ? texte + zh(chinois) : pret.texte
      scene.querySelector<HTMLElement>('.attente')?.style.setProperty('--part', String(pret.oui ? 1 : avance))
    })
  }
  /** Une valeur bouge ; au bout de sa jauge, rien n'a changé, rien ne s'entend. */
  function changer({ changer, montrer }: NonNullable<Choix['regle']>, sens: number) {
    const avant = montrer()
    changer(sens)
    if (montrer() !== avant) prise.bruit?.('cran')
    rafraichir()
  }
  const marquer = (rang: number) => boutons.forEach((b, i) => b.classList.toggle('ici', i === (ici = rang)))
  function aller(rang: number) {
    const avant = ici
    marquer((rang + boutons.length) % boutons.length)
    if (ici !== avant) prise.bruit?.('survol')
    boutons[ici]!.focus({ preventScroll: true })
  }
  function ouvrir(nom: Ecran | null) {
    const avant = ecran
    ecran = nom
    ouvertA = performance.now()
    scene.hidden = nom === null
    scene.className = `scene ${nom ?? ''}`
    prise.outils.hidden = nom !== 'reglages'
    prise.ecran?.(nom)
    $('.salon').hidden = !equipe.role || nom === null || nom !== racine
    if (nom === null) return scene.replaceChildren()
    scene.innerHTML = DESSINS[nom]()
    choix = CHOIX[nom]()
    const menu = scene.querySelector<HTMLElement>('.menu')!
    boutons = choix.map(({ texte, chinois, va, regle }, i) => {
      const bouton = Object.assign(document.createElement('button'), { type: 'button', innerHTML: `${brosse(parseFloat(menu.style.width), 88, 20 + i)}<b>${texte}${zh(chinois)}</b>${regle ? '<span class="val"></span>' : ''}` })
      bouton.addEventListener('focus', () => aller(i))
      // Au mouvement, pas à l'entrée : un écran qui s'ouvre sous une souris immobile garde sa première ligne.
      bouton.addEventListener('pointermove', () => i !== ici && aller(i))
      bouton.addEventListener('click', (e) => {
        // On meurt en tirant ou en sautant : ces appuis-là ne doivent pas faire passer l'écran de fin.
        if (nom === 'fin' && avant === null && performance.now() - ouvertA < 1200) return
        if (va) return va()
        const sens = Number((e.target as Element).closest<HTMLElement>('[data-sens]')?.dataset.sens ?? 0)
        if (sens || regle!.boucle) changer(regle!, sens || 1)
      })
      return bouton
    })
    menu.replaceChildren(...boutons)
    if (nom === 'plusieurs') Object.assign(champ('nom'), { value: equipe.nom }) && Object.assign(champ('code'), { value: equipe.code })
    rafraichir()
    // Au retour d'un sous-écran, la ligne par laquelle on y est entré.
    const dou = choix.findIndex((c) => avant && avant !== racine && c.chinois === { reglages: '設置', touches: '按鍵', plusieurs: '四人' }[avant as 'reglages'])
    ici = Math.max(0, dou)
    aller(ici)
  }

  // ---- La commande ----
  let etat: Etat | null = null
  /** La commande ouverte, ou l'atelier : la ligne choisie, et ce que la partie vient d'en dire. */
  let commande: { choisie: number; avis: string; atelier: boolean; bateau?: boolean } | null = null
  let file: Demande[] = []
  let ecrite = ''
  const lignesDuTicket = (articles: Pick<Ligne, 'nom' | 'inscrits' | 'somme'>[]) => articles.filter((a) => a.inscrits).map((a) => `<li><span>${NOMS[a.nom]}${a.inscrits > 1 ? ` × ${a.inscrits}` : ''}</span><b>${nombre(a.somme)}</b></li>`)
  const trait = (d: string, h: number) => `<svg width="412" height="${h}" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg>`

  /** L'atelier a son écran, au bord de l'image : la vie et la partie se voient toujours. */
  function ouvrirAtelier() {
    commande = { choisie: 0, avis: '', atelier: true }
    prise.tenirLaSouris(false)
    ecrite = ''
    scene.hidden = false
    scene.className = 'scene atelier'
    scene.innerHTML = CADRE_DE_L_ATELIER
  }
  function ecrireAtelier({ liste, poches }: Etat) {
    if (!commande || !liste) return
    const { choisie, avis } = commande
    const cle = JSON.stringify([liste.articles, poches, choisie, avis])
    if (cle === ecrite) return
    ecrite = cle
    scene.querySelector('.reserves')!.innerHTML = reserves(poches)
    scene.querySelector('.objets')!.innerHTML = objets(liste.articles, poches, choisie)
    scene.querySelector('.avis')!.textContent = avis
    scene.querySelector('.lu')!.textContent = dire(liste.articles[choisie]!)
  }
  function ouvrirCommande(bateau: boolean) {
    commande = { choisie: 0, avis: '', atelier: false, bateau }
    prise.tenirLaSouris(false)
    ecrite = ''
    scene.hidden = false
    scene.className = 'scene commande'
    scene.innerHTML = `<div class="p voile"></div><div class="p cote milieu">${feuille(110, 14, 1040, 1052, -0.6, `<div class="p imprime" style="${boite(64, 46, 912, 962)}"><u style="top:109px"></u></div>
      <div class="p encre use rouge" style="${boite(64, 58, 470, 90, 'text-align:center')}">${zh('訂貨單', 'font-size:76px;letter-spacing:12px')}</div><h2 class="p main encre use" style="left:600px;top:66px;transform:rotate(-2deg)">${bateau ? 'Le bateau' : 'Commande'}</h2>
      <div class="p liste encre use" style="${boite(69, 160, 902, 848)}"><ol></ol></div><svg class="p tour encre" style="left:50px;top:160px" width="940" height="56" fill="none" stroke="var(--rouille)" stroke-width="5" stroke-linecap="round" aria-hidden="true"><path d="M70 3C260 -2 700 -2 880 2C936 6 934 49 886 54C700 58 240 58 50 55C-4 50 2 8 110 1"/></svg>`, 'main')}
      ${feuille(1236, 44, 560, 800, 1.5, `<div class="p imprime" style="${boite(48, 44, 464, 700)}"></div><div class="p cachet">${SCEAU}</div><div class="p main ticket encre use" style="${boite(74, 62, 412, 700)}"><h3>${zh('賬單', 'font-size:52px;margin-right:22px')}Le compte</h3><ul></ul>${trait('M4 8C130 2 280 12 408 5', 14)}<p class="total"><span>${bateau ? 'Prix' : 'Total'} ${zh('合計')}</span><span></span></p>${trait('M4 6C150 12 280 1 408 6M30 15C160 19 290 10 400 15', 20)}<p class="reste"><span>En poche ${zh('現有')}</span><span></span></p><p class="reste"><span>Il restera ${zh('剩餘')}</span><span></span></p><p class="avis" role="status"></p></div>`)}
      <div class="p envoyer use" style="${boite(1250, 866, 540, 116)}">${brosse(540, 116, 66)}<b class="p"><kbd>Espace</kbd>${bateau ? 'Acheter' : 'Mettre au panier'}</b></div>
      <p class="p aide">${bateau ? '<kbd>Clic gauche</kbd> acheter, tout de suite sur toi' : '<kbd>Clic gauche</kbd> cocher <kbd>Clic droit</kbd> enlever'}<br><kbd>Échap</kbd> refermer</p><p class="lu" role="status"></p></div>`
  }
  /** `rendre` : la partie continue et reprend la souris ; faux quand un menu prend la place. */
  function fermerCommande(rendre = true, parEchap = false) {
    // Un robot paie sans ouvrir le papier : il n'a pas la souris à reprendre.
    const reprend = rendre && commande
    commande = null
    if (reprend) prise.tenirLaSouris(true, parEchap)
    file = []
    if (ecran === null) {
      scene.hidden = true
      scene.replaceChildren()
    }
  }
  function ecrireCommande({ liste, argent, panier, lagune }: Etat) {
    if (!commande || !liste) return
    const { bateau } = commande
    const avis = commande.avis || (bateau ? '' : liste.reste < 0 ? `Il te manque ${nombre(-liste.reste)} : enlève des articles` : panier.enRoute.length && !panier.ticket.length ? 'Commande partie. Elle redescendra après la vague.' : '')
    const cle = JSON.stringify([liste, argent, avis, panier.enRoute, commande.choisie])
    if (cle === ecrite) return
    ecrite = cle
    const { choisie } = commande
    /** Un article payé reste visible quand un nouveau ticket s'ouvre. */
    const effet = ({ nom, etat }: Ligne) => {
      const payes = panier.enRoute.filter((paye) => paye === nom).length
      return payes ? `<small class="paye">déjà payé${payes > 1 ? ` × ${payes}` : ''}</small>` : `<small>${bateau && etat !== 'plein' && (nom === 'soins' || nom === 'armure') && lagune ? 'pour toi et ton compagnon' : etat === 'tropTot' ? `dès la vague ${TOURELLE_DES_LA_VAGUE}` : EFFETS[nom]}</small>`
    }
    const section = (premier: Article) => {
      const s = SECTIONS[premier]
      return s ? `<li class="section">${zh(s.chinois)}<b>${s.nom}</b></li>` : ''
    }
    const ol = scene.querySelector<HTMLElement>('.liste ol')!
    ol.innerHTML = liste.articles.map((a, i) => `${section(a.nom)}<li class="${a.inscrits ? 'coche' : a.etat === 'disponible' ? '' : 'non'}${i === choisie ? ' ici' : ''}" data-rang="${i}">${caseACocher(i)}<strong>${NOMS[a.nom]}${a.inscrits > 1 ? ` × ${a.inscrits}` : ''}${effet(a)}</strong>${zh(PRODUITS[a.nom])}<b>${nombre(a.prix)}</b></li>`).join('')
    const ici = ol.querySelector<HTMLElement>('.ici')!
    scene.querySelector<HTMLElement>('.tour')!.style.transform = `translateY(${ici.offsetTop + (ici.offsetHeight - 42) / 2}px)`
    const inscrits = lignesDuTicket(liste.articles)
    scene.querySelector('.ticket ul')!.innerHTML = inscrits.join('') || (bateau ? `<li>${NOMS[liste.articles[choisie]!.nom]}</li>` : '<li>Rien d’inscrit</li>')
    scene.querySelector('.ticket')!.classList.toggle('long', inscrits.length > 5)
    const [total, poche, solde] = scene.querySelectorAll('.ticket p > span:last-child')
    const { nom, prix, inscrits: portes, etat: dispo } = liste.articles[choisie]!
    // Au bateau, le compte est celui de la ligne choisie.
    const [somme, restera] = bateau ? [prix, argent - prix] : [liste.total, liste.reste]
    total!.textContent = nombre(somme)
    poche!.textContent = nombre(argent)
    solde!.textContent = nombre(restera)
    scene.querySelector('.avis')!.textContent = avis
    scene.querySelector('.lu')!.textContent = `${NOMS[nom]}, ${prix}${portes ? `, ${portes} sur le ticket` : ''}`
    scene.querySelector('.envoyer')!.classList.toggle('pret', bateau ? dispo === 'disponible' : liste.total > 0 && liste.reste >= 0)
  }
  function faire(quoi: Geste) {
    if (!commande || !etat?.liste) return
    // Une demande encore en file compte déjà : cocher puis payer dans la même image paie.
    const { choisie, demandes } = geste(quoi, commande.choisie, { ...etat.liste, total: etat.liste.total + file.length })
    commande.choisie = choisie
    commande.avis = ''
    file.push(...demandes)
  }

  const GESTES: Record<string, Geste> = { ArrowUp: 'haut', ArrowDown: 'bas', ArrowRight: 'plus', ArrowLeft: 'moins', Space: 'payer' }
  // À la capture : la commande ouverte passe avant les touches du jeu. Les touches relâchées, elles, arrivent toujours au jeu.
  addEventListener('keydown', (e) => {
    // Cachée le temps d'une mesure, elle ne répond pas.
    if (racineDOM.hidden) return
    if (ecran !== null) {
      // Tenue depuis le jeu, la touche n'a rien choisi ici.
      if (e.repeat && (e.code === 'Space' || e.code === 'Enter')) return e.preventDefault()
      const sens = { ArrowUp: -1, ArrowDown: 1 }[e.code]
      const cote = { ArrowLeft: -1, ArrowRight: 1 }[e.code]
      // Dans un champ, les lettres et les flèches de côté sont au texte.
      if (document.activeElement instanceof HTMLInputElement && racineDOM.contains(document.activeElement)) {
        if (e.code === 'Enter' && document.activeElement.classList.contains('code')) void rejoindre()
        if (!sens && e.code !== 'Escape') return
      }
      const horsMenu = !boutons.includes(document.activeElement as HTMLButtonElement)
      if (sens) aller(ici + sens)
      else if (cote && choix[ici]!.regle) {
        changer(choix[ici]!.regle!, cote)
      } else if (e.code === 'Escape' && ecran !== racine) revenir()
      else if (e.code === 'Enter' && document.activeElement === document.body && horsMenu) boutons[ici]!.click()
      else return
      return e.preventDefault()
    }
    if (commande) {
      e.stopImmediatePropagation()
      const quoi = GESTES[e.code]
      if (quoi && !(e.repeat && quoi === 'payer')) faire(quoi)
      const fermer = e.code === 'KeyE' || e.code === 'Escape'
      if (fermer && !e.repeat) fermerCommande(true, e.code === 'Escape')
      if (quoi || fermer || e.ctrlKey) e.preventDefault() // Ctrl, qui accroupit, ferait un raccourci du navigateur
      return
    }
    // Un tas à portée passe avant : l'appui le ramasse ; un ami à terre aussi, on le relève.
    if (e.code !== 'KeyE' || e.repeat || !visible || etat?.tasDevant || etat?.pistoletDevant || !etat?.liste || aRelever(etat) || !['panier', 'atelier', 'ravitailleur'].includes(etat.liste.point)) return
    e.stopImmediatePropagation()
    e.preventDefault()
    if (etat.liste.point === 'atelier') ouvrirAtelier()
    else ouvrirCommande(etat.liste.point === 'ravitailleur')
  }, true)
  const sourisDeLaCommande = (e: Event) => {
    if (!commande) return
    e.stopImmediatePropagation()
    const ou = e.target instanceof Element ? e.target : null
    const rang = ou?.closest<HTMLElement>('[data-rang]')?.dataset.rang
    // Au mouvement, pas à l'entrée : la commande qui s'ouvre sous une souris immobile garde sa première ligne.
    if (rang && e.type !== 'wheel' && Number(rang) !== commande.choisie) {
      commande.choisie = Number(rang)
      commande.avis = ''
    }
    if (e instanceof WheelEvent) {
      e.preventDefault() // avec Ctrl, elle changerait la taille de la page
      if (e.deltaY) faire(e.deltaY > 0 ? 'bas' : 'haut')
    } else if (e.type === 'mousedown') {
      e.preventDefault()
      const { button } = e as MouseEvent
      if (rang && button === 0) faire('cocher')
      if (rang && button === 2) faire('moins')
      if (button === 0 && ou?.closest('.envoyer')) faire('payer')
    }
  }
  for (const type of ['wheel', 'mousedown', 'mousemove']) addEventListener(type, sourisDeLaCommande, { capture: true, passive: false })

  // ---- En jeu ----
  let visible = false
  const deja = new Map<string, string>()
  /** Ne refait un dessin que si ce qu'il montre a changé : l'affichage est relu à chaque image. */
  const siChange = (nom: string, valeur: string, refaire: () => void) => {
    if (deja.get(nom) === valeur) return
    deja.set(nom, valeur)
    refaire()
  }
  const phrase = (nom: string, texte: string) => siChange(nom, texte, () => ($(`.${nom}`).textContent = texte))
  const compteur = (nom: string, html: string, dit: string) => siChange(nom, html + dit, () => {
    const b = $(`[data-c="${nom}"]`)
    b.innerHTML = html
    b.setAttribute('aria-label', dit)
  })
  // Finie, elle s’en va : cachée, elle se rejouerait au retour de la pause.
  $('.annonce').addEventListener('animationend', () => $('.annonce').replaceChildren())
  const compte = (nom: string, signe: string, n: number) => `<span class="kits" role="img" aria-label="${nom} : ${n}">${signe}<b>${n}</b></span>`
  function dessinerJeu(etat: Etat) {
    const { vie, vieMax, armure, argent, arme, atouts, reserveDeGrenades, reserveDeCocktails, poches, score, multiplicateur, apercu, sanctuaire } = etat
    const portes = kitsPortes(etat)
    siChange('points', `${score} ${multiplicateur}`, () => {
      const b = $('.points')
      b.innerHTML = `${nombre(score)}<small>points${multiplicateur > 1 ? ` × ${fois(multiplicateur)}` : ''}</small>`
      b.setAttribute('aria-label', `${nombre(score)} points${multiplicateur > 1 ? `, comptés ${fois(multiplicateur)} fois` : ''}`)
    })
    const pleins = Math.ceil((vie / vieMax) * 10)
    siChange('batons', String(pleins), () => {
      $('.vie').innerHTML = batons(10, pleins, 72, 26)
      $('.coin.gauche').classList.toggle('basse', vie < vieMax * 0.35)
    })
    compteur('vie', String(Math.ceil(vie)), `Vie : ${Math.ceil(vie)}`)
    const part = Math.ceil((armure / JOUEUR.armure) * 100)
    siChange('armure', String(part), () => {
      $('.coin.gauche').classList.toggle('nue', part <= 0)
      $<SVGElement>('.armure .reste').style.strokeDasharray = `${part} 200`
    })
    compteur('argent', nombre(argent), `Argent : ${nombre(argent)}`)
    // Les mains vides : la mailloche, sans rien à compter.
    const { nom, balles, reserve } = arme.portees[arme.enMain] ?? { nom: null, balles: 0, reserve: 0 }
    const recharge = arme.recharge > 0
    const montrees = recharge ? 0 : balles
    // Un kit en main prend la place de l'arme : son signe, et combien il en reste.
    const enMain = apercu && { ...A_POSER[apercu.sorte], reste: portes[apercu.sorte] }
    siChange('balles', apercu ? apercu.sorte : `${nom} ${montrees}`, () => {
      $('.balles').classList.toggle('kit', !!enMain)
      if (enMain) return void ($('.balles').innerHTML = enMain.signe)
      if (!nom) return void ($('.balles').innerHTML = '')
      const { chargeur } = ARMES[nom]
      // Sur le trait de pinceau, à gauche du compte : au plus 132 points de haut et 215 de large.
      const [colonnes, haut, ecart] = chargeur > 30 ? [15, 28, 4] : chargeur > 8 ? [10, 40, 6] : [4, 62, 6]
      Object.assign($('.balles').style, { gridTemplateColumns: `repeat(${colonnes},auto)`, gap: `${ecart}px` })
      $('.balles').innerHTML = Array.from({ length: chargeur }, (_, i) => cartouche(haut, i < montrees)).join('')
    })
    // Une tourelle qu'on déplace ne dépense pas de kit : rien à compter.
    if (apercu?.deplace) compteur('chargeur', '', 'Tourelle en main')
    else if (enMain) compteur('chargeur', String(enMain.reste), `${enMain.nom} en main, ${enMain.reste} en poche`)
    else if (!nom) compteur('chargeur', '', `${sanctuaire?.hallebarde ? 'Hallebarde' : 'Mailloche'} : F pour frapper`)
    else compteur('chargeur', `${recharge ? '…' : balles}<small> / ${reserve === Infinity ? '∞' : reserve}</small>`, recharge ? 'Rechargement' : `${NOMS[nom]} : ${balles} balles`)
    const vide = !apercu && !!nom && !recharge && balles === 0
    siChange('vide', String(vide), () => $('.coin.droit').classList.toggle('vide', vide))
    siChange('avoirs', JSON.stringify([portes, atouts, reserveDeGrenades, reserveDeCocktails]), () => {
      $('.avoirs').innerHTML = `${atouts.map((a) => `<span class="atout" role="img" aria-label="${NOMS[a]}" title="${NOMS[a]}">${zh(SCEAUX[a])}</span>`).join('')}${([...SORTES.map((sorte) => [A_POSER[sorte].plusieurs, A_POSER[sorte].signe, portes[sorte]] as const), ['Grenades', GRENADE, reserveDeGrenades], ['Cocktails', COCKTAIL, reserveDeCocktails]] as const).map(([nom, signe, n]) => (n ? compte(nom, signe, n) : '')).join('')}`
    })
    siChange('poches', JSON.stringify(poches), () => {
      $('.poches').innerHTML = MATERIAUX.some((sorte) => poches[sorte]) ? MATERIAUX.map((sorte) => compte(NOMS_DES_MATERIAUX[sorte], SIGNES[sorte], poches[sorte])).join('') : ''
    })
  }

  /** Le menu des pièces à poser (B) : ce qu'on en porte, celle qu'on tient, ce que chacune demande à l'atelier. `pied` : null, il est fermé. */
  function dessinerPieces(etat: Etat, pied: string | null) {
    const { apercu, sanctuaire } = etat
    const portes = kitsPortes(etat)
    const lignes = (Object.entries(SORTE_DU_KIT) as [keyof typeof SORTE_DU_KIT, SorteDeKit][]).filter(([, sorte]) => sorte !== 'petards' || sanctuaire)
    siChange('pieces', JSON.stringify([pied, apercu?.sorte, portes]), () => {
      $('.pieces').hidden = pied === null
      if (pied === null) return
      $('.pieces').innerHTML = `<h2>À poser${zh('設障')}</h2><ul>${lignes.map(([nom, sorte], i) => `<li class="${sorte === apercu?.sorte ? 'ici' : ''}${portes[sorte] ? '' : ' rien'}">${brosse(300, 150, 60 + i)}${A_POSER[sorte].signe}<b>${portes[sorte]}</b><strong>${NOMS[nom].replace('Kit de ', '')}</strong><small>${recette(nom)}</small></li>`).join('')}</ul>${pied && `<p>${pied}</p>`}`
    })
  }

  // ---- À plusieurs ----
  function dessinerEquipe({ equipiers, rang }: Etat) {
    const autres = equipiers.filter((e) => e.rang !== rang && e.present)
    const dits = autres.map(({ nom, vie, vieMax, chute }) => ({ nom, etape: chute?.etape ?? 'debout', dit: chute?.etape === 'aTerre' ? (chute.releve > 0 ? 'on le relève…' : `à terre : ${Math.ceil(chute.reste / 60)} s`) : chute ? 'revient au calme' : '', part: chute?.etape === 'aTerre' && chute.releve > 0 ? chute.releve : chute ? 0 : vie / vieMax }))
    siChange('equipe', JSON.stringify(dits.map((d) => ({ ...d, part: jauge10(d.part) }))), () => {
      const liste = $('.equipe')
      liste.replaceChildren(...dits.map(({ nom, etape, dit, part }) => {
        const li = Object.assign(document.createElement('li'), { className: etape, innerHTML: '<b></b><small></small><div class="jauge"><i></i></div>' })
        // Un nom vient d'un autre ordinateur : jamais lu comme de la page.
        li.querySelector('b')!.textContent = nom
        li.querySelector('small')!.textContent = dit
        li.querySelector<HTMLElement>('i')!.style.width = jauge10(part)
        return li
      }))
    })
  }

  // ---- Le village flottant ----
  let parole: { dite: Replique; depuis: number } | null = null
  /** Ce qu'il y a à faire, quand rien d'autre ne s'écrit. */
  function auVillage({ lagune, moment, vague, victoire, sortie, joueur }: Etat) {
    if (victoire) return sortie ? 'Le bateau t’attend au chantier : embarque !' : 'Tu as tenu. Un bateau vient te chercher.'
    if (lagune!.dansLEau) return 'L’eau est glacée : nage vers un bord, tu t’y hisseras'
    if (lagune!.compagnon.etape === 'encercle') return 'Sauve l’homme encerclé'
    const { crabe, jets } = lagune!
    if (crabe && crabe.etape !== 'mort') {
      const cible = [...(crabe.coup && crabe.coup.sorte !== 'balayage' ? [[crabe.coup.x, crabe.coup.z, CRABE.coups[crabe.coup.sorte].rayon]] : []), ...jets.map((j) => [j.vers[0], j.vers[2], CRABE.coups.jet.rayon])]
      if (cible.some(([x, z, rayon]) => Math.hypot(x! - joueur.x, z! - joueur.z) < rayon! + 0.4)) return 'Il te vise : sors du cercle orange !'
      const cordes = crabe.ficelles.filter((f) => f > 0).length
      return cordes ? `Coupe ses cordes en tirant dessus : encore ${cordes}` : 'Son ventre est nu : tire dedans !'
    }
    return moment === 'intermede' && vague === 0 ? 'Prépare-toi : le premier assaut arrive' : ''
  }
  /** Au temple : ce qu'il y a à faire, quand rien d'autre ne s'écrit. */
  function auTemple({ sanctuaire, moment, vague, victoire, sortie, compteARebours }: Etat) {
    if (victoire) return sortie ? 'Le dernier bateau t’attend en bas de l’escalier' : 'Le jour se lève. Le dernier bateau vous attend.'
    if (moment !== 'intermede') return ''
    return `${sanctuaire!.accueil ? 'Suis le vieux sonneur — ' : ''}${vague ? 'prochain' : 'premier'} assaut dans ${Math.ceil(compteARebours / 60)} s`.replace(/^p/, 'P')
  }
  function dessinerTemple({ sanctuaire: s, vague }: Etat) {
    const combien = (...etapes: string[]) => s!.survivants.filter((v) => etapes.includes(v.etape)).length
    const [la, pris, sauves, morts] = s ? [combien('la', 'va', 'traine'), combien('traine'), combien('sauve'), combien('perdu')] : [0, 0, 0, 0]
    const encore = s ? Math.min(assautsEncore(s, vague), (difficultes[reglages.difficulte]?.derniere ?? Infinity) - vague) : 0
    const murs = s ? s.murs.map((part) => Math.ceil(part * 100)) : []
    siChange('gens', s ? `${la} ${pris} ${sauves} ${morts} ${s.ligne} ${murs} ${encore} ${s.dernier}` : '', () => {
      const bloc = $('.gens')
      bloc.hidden = !s
      if (!s) return
      bloc.className = `compagnon gens${pris ? ' pris' : ''}`
      const peine = [pris ? `${pris} emporté${pris > 1 ? 's' : ''} : tue qui ${pris > 1 ? 'les' : 'le'} traîne !` : '', morts ? `${morts} perdu${morts > 1 ? 's' : ''}` : ''].filter(Boolean).join(' — ')
      const nuit = s.dernier ? 'Dernier assaut' : encore > 1 ? `Encore ${encore} assauts` : 'Le prochain assaut est le dernier'
      bloc.querySelector('.civils b')!.textContent = `${sauves} / ${s.survivants.length}`
      bloc.querySelector('.civils span')!.textContent = `civils sauvés, ${la} encore là`
      bloc.querySelector('.peine')!.textContent = peine
      bloc.querySelector('small')!.textContent = nuit
      const dits = [...bloc.querySelectorAll('li')].map((li, i) => {
        const etat = i < s.ligne ? 'tombé' : `${murs[i]} %`
        li.className = i < s.ligne ? 'tombe' : i > s.ligne ? 'attend' : murs[i]! < 100 * MUR.cede ? 'cede' : 'tient'
        li.querySelector<HTMLElement>('i')!.style.width = i < s.ligne ? '0' : `${murs[i]}%`
        li.querySelector('em')!.textContent = etat
        return `${li.querySelector('span')!.textContent} : ${etat}`
      })
      bloc.setAttribute('aria-label', `${sauves} civils sauvés sur ${s.survivants.length}, ${la} encore là. ${peine}. ${dits.join(', ')}. ${nuit}`)
    })
    const dragon = s?.dragon && !s.dragon.mort ? s.dragon : null
    if (s) siChange('crabe', dragon ? `${jauge10(dragon.vie)} ${dragon.corps.length}` : '', () => {
      const bloc = $('.crabe')
      bloc.hidden = !dragon
      if (!dragon) return
      const n = dragon.corps.length
      bloc.setAttribute('aria-label', `Le dragon de toile : ${jauge10(dragon.vie)}, ${n} porteurs`)
      bloc.querySelector('b')!.textContent = 'Le dragon de toile'
      bloc.querySelector<HTMLElement>('i')!.style.width = jauge10(dragon.vie)
      bloc.querySelector('p')!.innerHTML = n ? `<small>${n > 1 ? `${n} le portent encore : abats-les` : 'Un seul le porte encore : abats-le'}</small>` : '<small>il est seul sous la tête : tire !</small>'
    })
  }
  const jauge10 = (part: number) => `${Math.round(Math.max(0, part) * 100)}%`
  function dessinerParole(pas: number) {
    // Une partie neuve recompte ses pas : la phrase d'avant se tait.
    const secondes = parole ? (pas - parole.depuis) / 60 : -1
    phrase('parole', secondes >= 0 && secondes < dureeDe(parole!.dite) ? traduire(parole!.dite, secondes) : '')
  }
  function dessinerLagune({ lagune, pas }: Etat) {
    dessinerParole(pas)
    const c = lagune?.compagnon
    phrase('alerte', c?.etape === 'aTerre' && !c.geste ? 'Ton compagnon est à terre : va le relever !' : '')
    siChange('compagnon', c ? `${c.etape} ${jauge10(c.vie)} ${jauge10(c.armure)} ${Math.ceil(c.reste)} ${jauge10(c.geste)}` : '', () => {
      const bloc = $('.compagnon')
      bloc.hidden = !c || c.etape === 'encercle'
      if (!c) return
      const dit = { encercle: '', suit: 'Compagnon', aTerre: c.geste > 0 ? 'Tu le relèves…' : `À terre : ${Math.ceil(c.reste)} s`, mort: 'Mort' }[c.etape]
      bloc.className = `compagnon ${c.etape}`
      bloc.setAttribute('aria-label', dit)
      bloc.querySelector('b')!.textContent = dit
      bloc.querySelector<HTMLElement>('i')!.style.width = jauge10(c.etape === 'aTerre' ? c.geste || c.reste / COMPAGNON.aTerre : c.vie)
      bloc.querySelector<HTMLElement>('u')!.style.width = jauge10(c.armure)
    })
    const crabe = lagune?.crabe && lagune.crabe.etape !== 'mort' ? lagune.crabe : null
    // Au village seulement : le dragon du temple se sert du même bloc.
    if (lagune) siChange('crabe', crabe ? `${jauge10(crabe.vie)} ${crabe.ficelles.map(jauge10)}` : '', () => {
      const bloc = $('.crabe')
      bloc.hidden = !crabe
      if (!crabe) return
      const cordes = crabe.ficelles.filter((f) => f > 0).length
      bloc.setAttribute('aria-label', `Le crabe ficelé : ${jauge10(crabe.vie)}, ${cordes} cordes`)
      bloc.querySelector('b')!.textContent = 'Le crabe ficelé'
      bloc.querySelector<HTMLElement>('i')!.style.width = jauge10(crabe.vie)
      bloc.querySelector('p')!.innerHTML = cordes ? crabe.ficelles.map((f) => `<span style="opacity:${f > 0 ? 0.45 + 0.55 * f : 0.12}">${CORDE}</span>`).join('') + '<small>coupe ses cordes</small>' : '<small>son ventre est nu : tire dedans</small>'
    })
  }

  return {
    menu(nom, fin) {
      if (nom === racine) return
      if (fin) bilan = fin
      if (nom !== null && commande) fermerCommande(false)
      racine = nom
      ouvrir(appele && nom === 'accueil' ? 'plusieurs' : nom)
      if (appele && nom === 'accueil') {
        avertir('Un ami t’invite : ton nom, puis « Rejoindre ».')
        if (!equipe.nom) champ('nom').focus()
      }
      appele = false
    },
    avancer(part) {
      avance = Math.max(avance, part)
      if (ecran === 'chargement') rafraichir()
    },
    pret(oui, texte = 'Chargement…') {
      pret = { oui, texte, dort: false }
      if (ecran !== null) rafraichir()
    },
    salon({ code, liens, joueurs, toi, texte }) {
      siChange('salon', JSON.stringify([code, liens, joueurs, toi, texte]), () => {
        $('.salon .code').hidden = !code
        $('.salon .code p').textContent = code
        $('.salon .liens').hidden = !liens.length
        $('.salon .liens div').replaceChildren(...liens.map((lien) => {
          const ligne = Object.assign(document.createElement('p'), { innerHTML: '<span></span><button type="button">Copier</button>' })
          ligne.querySelector('span')!.textContent = lien
          ligne.querySelector('button')!.addEventListener('click', (e) => void copier(ligne.querySelector('span')!, e.currentTarget as HTMLButtonElement))
          return ligne
        }))
        $('.salon .joueurs').hidden = !joueurs.length
        $('.salon h3 + ol').previousElementSibling!.textContent = `Joueurs : ${joueurs.length} sur ${EQUIPE.places}`
        $('.salon ol').replaceChildren(...Array.from({ length: EQUIPE.places }, (_, i) => {
          const j = joueurs[i]
          const ligne = Object.assign(document.createElement('li'), { className: j ? (j.joue ? 'joue' : '') : 'libre', innerHTML: '<b></b><small></small>' })
          ligne.querySelector('b')!.textContent = j ? j.nom + (i === toi ? ' (toi)' : '') : 'Place libre'
          if (j) ligne.querySelector('small')!.textContent = `${i ? '' : 'hôte, '}${j.joue ? 'en jeu' : 'attend'}`
          return ligne
        }))
        $('.salon .texte').textContent = texte
      })
    },
    ouverture(texte, descente) {
      siChange('ouverture', `${texte} ${descente}`, () => {
        const bloc = $('.ouverture')
        bloc.hidden = texte === null
        bloc.classList.toggle('descente', descente)
        bloc.classList.toggle('muette', !texte)
        bloc.querySelector('p')!.textContent = texte
      })
    },
    image(nouvel, { message, invite, pieces }, joue) {
      etat = nouvel
      visible = joue
      if (commande && (!etat.liste || etat.finie)) fermerCommande(!etat.finie)
      const cachee = !joue || commande?.atelier === false
      siChange('hud', String(cachee), () => ($('.hud').hidden = cachee))
      if (commande?.atelier) ecrireAtelier(etat)
      else if (commande) return ecrireCommande(etat)
      if (!joue) return
      dessinerJeu(etat)
      dessinerPieces(etat, commande ? null : pieces)
      const { moment, vague, panier, liste } = etat
      dessinerLagune(etat)
      dessinerTemple(etat)
      dessinerEquipe(etat)
      const { lagune, sanctuaire } = etat
      const repos = lagune ? auVillage(etat) : sanctuaire ? auTemple(etat) : moment !== 'intermede' ? '' : !vague ? 'Frappe la cloche, à l’est du quai' : panier.arrivee.length ? 'Ta commande t’attend au pied de la grue' : ''
      phrase('message', message || repos)
      // Ce qu'on tient ou ce qu'on vise passe avant la commande.
      phrase('invite', commande ? '' : invite || (liste?.point === 'panier' ? 'E : écrire ta commande' : liste?.point === 'atelier' ? 'E : fabriquer' : liste?.point === 'ravitailleur' ? etat.sanctuaire ? 'E : acheter à la marchande' : 'E : acheter au bateau' : ''))
    },
    evenement(evenement, { liste, pas }) {
      if (evenement.type === 'vague') {
        const annonce = $('.annonce')
        annonce.innerHTML = `<div class="use">${brosse(600, 330, 83)}<b class="p encre" aria-label="${prise.niveau.vague} ${evenement.numero}${surCombien()}">${evenement.numero}<small>${surCombien()}</small></b>${zh(`第${chiffresChinois(evenement.numero)}波`)}</div>`
      }
      if (evenement.type === 'refus' && commande && liste) commande.avis = refus(evenement.article, evenement.raison, liste)
      if (evenement.type === 'achat' && evenement.point !== 'panier' && commande) commande.avis = `${NOMS[evenement.article]} : c’est fait, tu l’as sur toi`
      if (evenement.type === 'parole') parole = { dite: PAROLES[evenement.phrase], depuis: pas }
      if (evenement.type === 'replique') parole = { dite: REPLIQUES[evenement.phrase], depuis: pas }
      // Payée, elle part : le papier se referme.
      if (evenement.type === 'commande') fermerCommande()
    },
    get ouverte() {
      return commande !== null
    },
    demande: () => file.shift() ?? RIEN,
  }
}
