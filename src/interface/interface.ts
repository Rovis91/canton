// L'interface du jeu, gravée et imprimée comme une vieille affiche : accueil, pause, fin, réglages, touches, affichage en jeu,
// commande au pied de la grue. Elle lit l'état de la partie et ne le change jamais : `src/jeu/main.ts` lui prête de quoi agir
// (`Prise`) et reprend d'elle les demandes de la commande. Dessin validé par le porteur : docs/INTERFACE_PROPOSITION.html.
import type { Article, Atout } from '../partie/achats.ts'
import { ARMES } from '../partie/arme.ts'
import { JOUEUR, PAS, type Etat, type Evenement } from '../partie/partie.ts'
import { RIEN, defiler, geste, refus, type Demande, type Geste, type Ligne } from './commande.ts'
import { GILET, GOURDE, PANIER, PIECE, GRENADE, MUR, PLANCHES, SCEAU, TOURELLE, batons, boite, brosse, cadre, cartouche, caseACocher, zh } from './dessin.ts'
import './style.css'
import { EFFETS, NOMS, PRODUITS, TOUCHES, chiffresChinois, nombre } from './textes.ts'

const images = import.meta.glob<string>('./images/*.avif', { eager: true, query: '?url', import: 'default' })
const url = (nom: string) => images[`./images/${nom}.avif`]!

export interface Reglages {
  sensibilite: number
  volume: number
  difficulte: string
  legere: boolean
}
/** Ce que le jeu prête à l'interface. */
export interface Prise {
  /** Les réglages en cours, relus à chaque affichage. */
  reglages: Readonly<Reglages>
  difficultes: Record<string, { nom: string; derniere?: number }>
  regler<Nom extends keyof Reglages>(nom: Nom, valeur: Reglages[Nom]): void
  /** « Jouer », « Reprendre » ou « Rejouer », dans le geste du joueur : la souris peut être capturée. */
  jouer(): void
  /** Quitter la partie en cours : une neuve attend à l'accueil. */
  quitter(): void
  /** Mesures, journal, version et licences : montrés seulement sur l'écran des réglages. */
  outils: HTMLElement
}
export interface Bilan {
  /** Toutes les vagues sont tenues : l'écran de fin est celui de la victoire. */
  victoire: boolean
  vague: number
  secondes: number
  tues: number
}
export type Racine = 'accueil' | 'pause' | 'fin'
type Ecran = Racine | 'reglages' | 'touches'

export interface Interface {
  /** Le menu à montrer, ou null pour jouer. */
  menu(racine: Racine | null, bilan?: Bilan): void
  /** Faux tant que « Jouer » ne peut rien lancer ; `texte` dit alors pourquoi. */
  pret(oui: boolean, texte?: string): void
  /** L'ouverture : sa phrase, sur l'encre puis sur la descente ; null hors de l'ouverture. */
  ouverture(phrase: string | null, descente: boolean): void
  /** À chaque image : l'état, et les phrases du jeu. `visible` : on joue. */
  image(etat: Etat, phrases: { message: string; invite: string; recit: string }, visible: boolean): void
  evenement(evenement: Evenement, etat: Etat): void
  /** La commande est ouverte : le joueur a posé ses mains, la partie reçoit des commandes neutres et la vue ne tourne plus. */
  readonly ouverte: boolean
  /** Une demande de la commande par pas de la partie. */
  demande(): Demande
}

/** Les crans de la souris : dix pas de plus en plus larges, le quatrième est la vitesse normale. */
const VITESSES = [0.2, 0.4, 0.6, 0.8, 1, 1.3, 1.6, 2, 2.3, 2.6, 3]
const plusProche = (v: number) => VITESSES.reduce((mieux, w, i) => (Math.abs(w - v) < Math.abs(VITESSES[mieux]! - v) ? i : mieux), 0)
/** L'aide du compte à rebours ne se dit qu'à la fin : le porteur ne veut pas de compteur permanent. */
const SECONDES_D_ALERTE = 10
const LIGNES_VUES = 8
const SECONDES_D_ENVOI = 3.8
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
        <div class="p avoirs" style="left:30px;bottom:200px"></div></div>
      <div class="coin droit"><div class="use"><div class="miroir">${brosse(548, 184, 47)}</div><span class="p balles" style="left:98px;top:20px"></span><b class="p" role="img" data-c="chargeur" style="right:32px;top:36px;font-size:88px;line-height:112px"></b></div></div>
      <div class="annonce" aria-live="assertive"></div>
      <p class="phrase message" role="status"></p><p class="phrase invite" role="status"></p><p class="phrase recit" role="status"></p>
    </div>
    <div class="ouverture" role="status" hidden><p></p>${zh('你被選為敲鑼人')}<small>Clic ou Espace : passer</small></div>
    <main class="scene" hidden></main>`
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
  let bilan: Bilan = { victoire: false, vague: 0, secondes: 0, tues: 0 }
  let pret = { oui: false, texte: 'Chargement…' }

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

  /** « sur 15 », quand la partie a une dernière vague. */
  const surCombien = () => (difficultes[reglages.difficulte]?.derniere ? ` sur ${difficultes[reglages.difficulte]!.derniere}` : '')
  /** Une goule à terre, couchée sur le côté. */
  const tombee = (nom: string, x: number, y: number, h: number) => `<div class="p" style="left:${x}px;top:${y}px;transform:rotate(90deg);transform-origin:0 0">${img(nom, 0, 0, h)}</div>`

  const DESSINS: Record<Ecran, () => string> = {
    accueil: () => composer(`${lieu('lieu-quartier', 'height:818px')}<div class="p ciel"></div>`, `${img('gravure-goule-traine', 800, 560, 600)}${img('gravure-brute', 690, 420, 700)}${img('gravure-goule-bras', 640, 640, 620)}${img('gravure-sonneur', -190, 110, 1330)}<div class="p encre use colonne" lang="zh-Hant" aria-hidden="true">你被選為敲鑼人</div>`,
      enseigne('廣州', 'CANTON') + panneau(1062, 160, 640, 760, -0.8, `<h1 class="p use" style="${boite(74, 112, 500, 110)}">Vous avez été désigné comme le sonneur.</h1>${menuVide(66, 236, 508)}`)),
    pause: () => composer(`${lieu('lieu-grue', 'height:100%;opacity:.8')}`, img('gravure-sonneur-dos', 80, 110, 1180), enseigne('暫停', 'PAUSE') + panneau(1062, 260, 640, 560, 0.7, menuVide(66, 76, 508))),
    fin: () => composer(`${lieu('lieu-quartier', 'height:818px')}<div class="p ciel"></div>`, bilan.victoire ? `${tombee('gravure-brute', 1060, 640, 640)}${tombee('gravure-goule-traine', 420, 700, 520)}${img('gravure-sonneur', -60, 60, 1330)}` : `${img('gravure-goule-bras', 60, 520, 640)}${img('gravure-goule-traine', 640, 540, 620)}${img('gravure-brute', 230, 250, 900)}${img('gravure-goule-griffe', 20, 620, 560)}`,
      enseigne('廣州', 'CANTON') + panneau(1062, 160, 640, 760, -0.8, `<h1 class="p use" style="${boite(74, 104, 500, 60)}">${bilan.victoire ? 'Tu as tenu.' : 'Le quartier s’est tu.'}</h1><p class="p encre use bilan" style="${boite(74, 176, 512, 200)}">${zh(`第${chiffresChinois(bilan.vague)}波`)}<b>Vague ${bilan.vague}<small>${surCombien()}</small></b><span class="main">${Math.floor(bilan.secondes / 60)} min ${bilan.secondes % 60} s, ${nombre(bilan.tues)} goule${bilan.tues > 1 ? 's abattues' : ' abattue'}</span></p>${menuVide(66, 372, 508)}`)),
    reglages: () => composer('', `<div class="p portrait">${img('gravure-portrait-sonneur', -160, 30, 1130)}</div>`, enseigne('廣州', 'CANTON') + panneau(762, 210, 940, 660, -0.6, titre('Réglages', '設置', 66) + menuVide(66, 172, 808))),
    touches: () => composer('', img('gravure-haleuse', -170, 60, 1080), enseigne('廣州', 'CANTON') + panneau(762, 40, 940, 1000, 0.5, `${titre('Les touches', '按鍵', 58)}<ul class="p touches encre use" style="${boite(78, 152, 784, 660)}">${TOUCHES.map(([touche, action, chinois]) => `<li><b>${touche}</b><span class="main">${action}</span>${zh(chinois)}</li>`).join('')}</ul>${menuVide(66, 808, 808)}`)),
  }
  const jauge = (n: number) => `<span role="img" aria-label="${n} sur 10">${batons(10, n, 44, 24)}</span>`
  const regle = (montrer: () => string, changer: (sens: number) => void, boucle = false) => ({ montrer, changer, boucle })
  const cran = (n: number, sens: number) => Math.max(0, Math.min(10, n + sens))
  const reglagesEtTouches: Choix[] = [{ texte: 'Réglages', chinois: '設置', va: () => ouvrir('reglages') }, { texte: 'Les touches', chinois: '按鍵', va: () => ouvrir('touches') }]
  const retour: Choix = { texte: 'Retour', chinois: '返回', va: () => ouvrir(racine) }
  const jouer = (texte: string, chinois: string): Choix => ({ texte, chinois, va: () => pret.oui && prise.jouer() })
  const { reglages, difficultes } = prise
  const CHOIX: Record<Ecran, () => Choix[]> = {
    accueil: () => [
      jouer('Jouer', '開始'),
      {
        texte: 'Difficulté',
        chinois: '難度',
        regle: regle(() => `<em>${difficultes[reglages.difficulte]!.nom}</em>`, (sens) => {
          const noms = Object.keys(difficultes)
          const nom = noms[(noms.indexOf(reglages.difficulte) + sens + noms.length) % noms.length]!
          if (pret.oui) prise.regler('difficulte', nom)
        }, true),
      },
      ...reglagesEtTouches,
    ],
    pause: () => [jouer('Reprendre', '繼續'), ...reglagesEtTouches, { texte: 'Recommencer', chinois: '重新開始', va: () => pret.oui && prise.quitter() }],
    fin: () => [jouer('Rejouer', '再來'), reglagesEtTouches[0]!, { texte: 'Accueil', chinois: '首頁', va: () => pret.oui && prise.quitter() }],
    reglages: () => [
      { texte: 'Volume', chinois: '音量', regle: regle(() => jauge(Math.round(reglages.volume * 10)), (sens) => prise.regler('volume', cran(Math.round(reglages.volume * 10), sens) / 10)) },
      { texte: 'Souris', chinois: '鼠標', regle: regle(() => jauge(plusProche(reglages.sensibilite)), (sens) => prise.regler('sensibilite', VITESSES[cran(plusProche(reglages.sensibilite), sens)]!)) },
      { texte: 'Image allégée', chinois: '簡化畫面', regle: regle(() => `<em>${reglages.legere ? 'oui' : 'non'}</em>`, () => prise.regler('legere', !reglages.legere), true) },
      retour,
    ],
    touches: () => [retour],
  }
  let choix: Choix[] = []
  let boutons: HTMLButtonElement[] = []
  let ici = 0
  /** Récrit ce qui change dans un menu ouvert : les valeurs des réglages, et « Jouer » tant que le jeu se prépare. */
  function rafraichir() {
    choix.forEach(({ regle, chinois, texte }, i) => {
      if (regle) boutons[i]!.querySelector('.val')!.innerHTML = `<u data-sens="-1">‹</u>${regle.montrer()}<u data-sens="1">›</u>`
      if (i || ecran !== racine) return
      boutons[0]!.setAttribute('aria-disabled', String(!pret.oui))
      boutons[0]!.querySelector('b')!.innerHTML = pret.oui ? texte + zh(chinois) : pret.texte
    })
  }
  const marquer = (rang: number) => boutons.forEach((b, i) => b.classList.toggle('ici', i === (ici = rang)))
  function aller(rang: number) {
    marquer((rang + boutons.length) % boutons.length)
    boutons[ici]!.focus({ preventScroll: true })
  }
  function ouvrir(nom: Ecran | null) {
    const avant = ecran
    ecran = nom
    ouvertA = performance.now()
    scene.hidden = nom === null
    scene.className = `scene ${nom ?? ''}`
    prise.outils.hidden = nom !== 'reglages'
    if (nom === null) return scene.replaceChildren()
    scene.innerHTML = DESSINS[nom]()
    choix = CHOIX[nom]()
    const menu = scene.querySelector<HTMLElement>('.menu')!
    boutons = choix.map(({ texte, chinois, va, regle }, i) => {
      const bouton = Object.assign(document.createElement('button'), { type: 'button', innerHTML: `${brosse(parseFloat(menu.style.width), 88, 20 + i)}<b>${texte}${zh(chinois)}</b>${regle ? '<span class="val"></span>' : ''}` })
      const changer = (sens: number) => {
        regle!.changer(sens)
        rafraichir()
      }
      bouton.addEventListener('focus', () => marquer(i))
      bouton.addEventListener('pointerenter', () => aller(i))
      bouton.addEventListener('click', (e) => {
        // On meurt en tirant ou en sautant : ces appuis-là ne doivent pas faire passer l'écran de fin.
        if (nom === 'fin' && avant === null && performance.now() - ouvertA < 1200) return
        if (va) return va()
        const sens = Number((e.target as Element).closest<HTMLElement>('[data-sens]')?.dataset.sens ?? 0)
        if (sens || regle!.boucle) changer(sens || 1)
      })
      return bouton
    })
    menu.replaceChildren(...boutons)
    rafraichir()
    // Au retour d'un sous-écran, la ligne par laquelle on y est entré.
    const dou = choix.findIndex((c) => avant && avant !== racine && c.chinois === { reglages: '設置', touches: '按鍵' }[avant as 'reglages'])
    aller(Math.max(0, dou))
  }

  // ---- La commande ----
  let etat: Etat | null = null
  let commande: { choisie: number; haut: number; avis: string; envoi: boolean } | null = null
  let file: Demande[] = []
  let ecrite = ''
  const lignesDuTicket = (articles: Pick<Ligne, 'nom' | 'inscrits' | 'prix'>[]) => articles.filter((a) => a.inscrits).map((a) => `<li><span>${NOMS[a.nom]}${a.inscrits > 1 ? ` × ${a.inscrits}` : ''}</span><b>${nombre(a.inscrits * a.prix)}</b></li>`)
  const trait = (d: string, h: number) => `<svg width="412" height="${h}" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg>`

  function ouvrirCommande() {
    commande = { choisie: 0, haut: 0, avis: '', envoi: false }
    ecrite = ''
    scene.hidden = false
    scene.className = 'scene commande'
    scene.innerHTML = `<div class="p voile"></div><div class="p cote milieu">${feuille(110, 14, 1040, 1052, -0.6, `<div class="p imprime" style="${boite(64, 46, 912, 962)}"><i style="left:78px"></i><i style="left:560px"></i><i style="left:758px"></i><u style="top:112px"></u></div>
      <div class="p encre use rouge" style="${boite(64, 58, 470, 90, 'text-align:center')}">${zh('訂貨單', 'font-size:76px;letter-spacing:12px')}</div><h2 class="p main encre use" style="left:600px;top:66px;transform:rotate(-2deg)">Commande</h2>
      <div class="p liste encre use" style="${boite(64, 160, 912, 800)}"><ol></ol></div><div class="p" style="${boite(46, 160, 940, 800)}"><svg class="p tour encre" width="940" height="100" fill="none" stroke="var(--rouille)" stroke-width="5" stroke-linecap="round" aria-hidden="true"><path d="M70 14C260 3 700 4 880 12C936 18 934 78 886 88C700 97 240 98 50 90C-4 82 2 24 110 9"/></svg></div>
      <span class="p main suite haut encre" style="right:84px;top:122px" aria-hidden="true">↑</span><span class="p main suite bas encre" style="right:84px;top:958px" aria-hidden="true">↓</span>`, 'main')}
      ${feuille(1236, 44, 560, 800, 1.5, `<div class="p imprime" style="${boite(48, 44, 464, 700)}"></div><div class="p cachet">${SCEAU}</div><div class="p main ticket encre use" style="${boite(74, 62, 412, 700)}"><h3>${zh('賬單', 'font-size:52px;margin-right:22px')}Le compte</h3><ul></ul>${trait('M4 8C130 2 280 12 408 5', 14)}<p class="total"><span>Total ${zh('合計')}</span><span></span></p>${trait('M4 6C150 12 280 1 408 6M30 15C160 19 290 10 400 15', 20)}<p class="reste"><span>En poche ${zh('現有')}</span><span></span></p><p class="reste"><span>Il restera ${zh('剩餘')}</span><span></span></p><p class="avis" role="status"></p></div>`)}
      <div class="p envoyer use" style="${boite(1250, 866, 540, 116)}">${brosse(540, 116, 66)}<b class="p">${zh('放入籃中', 'font-size:32px;margin-right:16px')}Mettre au panier</b></div>
      <p class="p aide"><kbd>↑</kbd><kbd>↓</kbd> choisir <kbd>Espace</kbd> cocher <kbd>←</kbd><kbd>→</kbd> quantité<br><kbd>Entrée</kbd> payer <kbd>E</kbd> refermer<br>Souris : molette choisir, clics ajouter et enlever, clic molette payer</p><p class="lu" role="status"></p></div>`
  }
  function fermerCommande() {
    commande = null
    file = []
    if (ecran === null) {
      scene.hidden = true
      scene.replaceChildren()
    }
  }
  function ecrireCommande({ liste, argent, panier, compteARebours }: Etat) {
    if (!commande || commande.envoi || !liste) return
    const secondes = Math.ceil(compteARebours * PAS)
    const alerte = secondes <= SECONDES_D_ALERTE ? `La vague arrive dans ${secondes} s` : ''
    const avis = commande.avis || alerte || (panier.paye.length && !panier.ticket.length ? 'Commande dans le panier. Elle redescendra après la vague.' : '')
    commande.haut = defiler(commande.haut, commande.choisie, LIGNES_VUES, liste.articles.length)
    const cle = JSON.stringify([liste, argent, avis, panier.paye, commande.choisie])
    if (cle === ecrite) return
    ecrite = cle
    const { choisie, haut } = commande
    /** Un article payé reste visible quand un nouveau ticket s'ouvre. */
    const effet = (nom: Article) => {
      const payes = panier.paye.filter((paye) => paye === nom).length
      return payes ? `<small class="paye">payé, dans le panier${payes > 1 ? ` × ${payes}` : ''}</small>` : `<small>${EFFETS[nom]}</small>`
    }
    const ol = scene.querySelector<HTMLElement>('.liste ol')!
    ol.innerHTML = liste.articles.map((a, i) => `<li class="${a.inscrits ? 'coche' : a.etat === 'disponible' ? '' : 'non'}${i === choisie ? ' ici' : ''}">${caseACocher(i)}<strong>${NOMS[a.nom]}${a.inscrits > 1 ? ` × ${a.inscrits}` : ''}${effet(a.nom)}</strong>${zh(PRODUITS[a.nom])}<b>${nombre(a.prix)}</b></li>`).join('')
    ol.style.transform = `translateY(${-haut * 100}px)`
    scene.querySelector<HTMLElement>('.tour')!.style.transform = `translateY(${(choisie - haut) * 100}px)`
    scene.querySelector<HTMLElement>('.suite.haut')!.hidden = haut === 0
    scene.querySelector<HTMLElement>('.suite.bas')!.hidden = haut + LIGNES_VUES >= liste.articles.length
    const inscrits = lignesDuTicket(liste.articles)
    scene.querySelector('.ticket ul')!.innerHTML = inscrits.join('') || '<li>Rien d’inscrit</li>'
    scene.querySelector('.ticket')!.classList.toggle('long', inscrits.length > 5)
    const [total, poche, solde] = scene.querySelectorAll('.ticket p > span:last-child')
    total!.textContent = nombre(liste.total)
    poche!.textContent = nombre(argent)
    solde!.textContent = nombre(liste.reste)
    scene.querySelector('.avis')!.textContent = avis
    const { nom, prix, inscrits: portes } = liste.articles[choisie]!
    scene.querySelector('.lu')!.textContent = `${NOMS[nom]}, ${prix}${portes ? `, ${portes} sur le ticket` : ''}`
    scene.querySelector('.envoyer')!.classList.toggle('pret', liste.total > 0)
  }
  /** Le joueur prend un papier, y écrit chaque ligne, le plie et le pose dans le panier, qui remonte. */
  function envoyer(lignes: { nom: Article; quantite: number }[]) {
    if (!commande) return
    commande.envoi = true
    const envoi = Object.assign(document.createElement('div'), { className: 'p envoi', innerHTML: `<div class="p panier">${PANIER}</div><div class="p mot main" style="background-image:url(${url('feuille-600x640')})"><ul>${lignes.map(({ nom, quantite }) => `<li>${NOMS[nom]}${quantite > 1 ? ` × ${quantite}` : ''}</li>`).join('')}</ul><i class="p crayon"></i></div>` })
    scene.querySelector('.milieu')!.append(envoi)
    const crayon = envoi.querySelector('.crayon')!
    const duree = 1500 / lignes.length
    envoi.querySelectorAll('li').forEach((li, i) => {
      const quand = { duration: duree * 0.85, delay: 350 + i * duree }
      li.animate([{ width: 0 }, { width: '480px' }], { ...quand, fill: 'forwards' })
      crayon.animate([{ opacity: 1, left: '50px', top: `${66 + i * 52}px` }, { opacity: 1, left: '400px', top: `${66 + i * 52}px` }], quand)
    })
    const celleCi = commande
    setTimeout(() => commande === celleCi && fermerCommande(), SECONDES_D_ENVOI * 1000)
  }
  function faire(quoi: Geste) {
    if (!commande || commande.envoi || !etat?.liste) return
    // Une demande encore en file compte déjà : cocher puis payer dans la même image paie.
    const { choisie, demandes } = geste(quoi, commande.choisie, { ...etat.liste, total: etat.liste.total + file.length })
    commande.choisie = choisie
    commande.avis = ''
    file.push(...demandes)
  }

  const GESTES: Record<string, Geste> = { ArrowUp: 'haut', ArrowDown: 'bas', Space: 'cocher', ArrowRight: 'plus', ArrowLeft: 'moins', Enter: 'payer', NumpadEnter: 'payer' }
  // À la capture : la commande ouverte passe avant les touches du jeu. Les touches relâchées, elles, arrivent toujours au jeu.
  addEventListener('keydown', (e) => {
    // Cachée le temps d'une mesure, elle ne répond pas.
    if (racineDOM.hidden) return
    if (ecran !== null) {
      // Tenue depuis le jeu, la touche n'a rien choisi ici.
      if (e.repeat && (e.code === 'Space' || e.code === 'Enter')) return e.preventDefault()
      const sens = { ArrowUp: -1, ArrowDown: 1 }[e.code]
      const cote = { ArrowLeft: -1, ArrowRight: 1 }[e.code]
      const horsMenu = !boutons.includes(document.activeElement as HTMLButtonElement)
      if (sens) aller(ici + sens)
      else if (cote && choix[ici]!.regle) {
        choix[ici]!.regle!.changer(cote)
        rafraichir()
      } else if (e.code === 'Escape' && ecran !== racine) ouvrir(racine)
      else if (e.code === 'Enter' && document.activeElement === document.body && horsMenu) boutons[ici]!.click()
      else return
      return e.preventDefault()
    }
    if (commande) {
      e.stopImmediatePropagation()
      const quoi = GESTES[e.code]
      if (quoi && !(e.repeat && (quoi === 'cocher' || quoi === 'payer'))) faire(quoi)
      if (e.code === 'KeyE' && !e.repeat) fermerCommande()
      if (quoi || e.code === 'KeyE') e.preventDefault()
      return
    }
    if (e.code !== 'KeyE' || e.repeat || !visible || etat?.liste?.point !== 'panier') return
    e.stopImmediatePropagation()
    e.preventDefault()
    ouvrirCommande()
  }, true)
  const sourisDeLaCommande = (e: Event) => {
    if (!commande) return
    e.stopImmediatePropagation()
    if (e instanceof WheelEvent) {
      if (e.deltaY) faire(e.deltaY > 0 ? 'bas' : 'haut')
    } else if (e.type === 'mousedown') {
      e.preventDefault()
      if ((e as MouseEvent).button === 0) faire('plus')
      if ((e as MouseEvent).button === 1) faire('payer')
      if ((e as MouseEvent).button === 2) faire('moins')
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
  function dessinerJeu({ vie, vieMax, armure, argent, arme, kits, kitsMur, kitsTourelle, atouts, reserveDeGrenades, apercu }: Etat) {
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
    const { nom, balles, reserve } = arme.portees[arme.enMain]!
    const recharge = arme.recharge > 0
    const montrees = recharge ? 0 : balles
    // Un kit en main prend la place de l'arme : son signe, et combien il en reste.
    const enMain = apercu && { barricade: { nom: NOMS.kit, signe: PLANCHES, reste: kits }, mur: { nom: NOMS.kitMur, signe: MUR, reste: kitsMur }, tourelle: { nom: NOMS.kitTourelle, signe: TOURELLE, reste: kitsTourelle } }[apercu.sorte]
    siChange('balles', apercu ? apercu.sorte : `${nom} ${montrees}`, () => {
      $('.balles').classList.toggle('kit', !!enMain)
      if (enMain) return void ($('.balles').innerHTML = enMain.signe)
      const { chargeur } = ARMES[nom]
      const serre = chargeur > 8
      $('.balles').style.gridTemplateColumns = `repeat(${serre ? 10 : 4},auto)`
      $('.balles').innerHTML = Array.from({ length: chargeur }, (_, i) => cartouche(serre ? 40 : 62, i < montrees)).join('')
    })
    // Une tourelle qu'on déplace ne dépense pas de kit : rien à compter.
    if (apercu?.deplace) compteur('chargeur', '', 'Tourelle en main')
    else if (enMain) compteur('chargeur', String(enMain.reste), `${enMain.nom} en main, ${enMain.reste} en poche`)
    else compteur('chargeur', `${recharge ? '…' : balles}<small> / ${reserve === Infinity ? '∞' : reserve}</small>`, recharge ? 'Rechargement' : `${NOMS[nom]} : ${balles} balles`)
    const vide = !apercu && !recharge && balles === 0
    siChange('vide', String(vide), () => $('.coin.droit').classList.toggle('vide', vide))
    siChange('avoirs', JSON.stringify([kits, kitsMur, kitsTourelle, atouts, reserveDeGrenades]), () => {
      $('.avoirs').innerHTML = `${atouts.map((a) => `<span class="atout" role="img" aria-label="${NOMS[a]}" title="${NOMS[a]}">${zh(SCEAUX[a])}</span>`).join('')}${([['Kits de barricade', PLANCHES, kits], ['Kits de mur', MUR, kitsMur], ['Kits de tourelle', TOURELLE, kitsTourelle], ['Grenades', GRENADE, reserveDeGrenades]] as const).map(([nom, signe, n]) => (n ? `<span class="kits" role="img" aria-label="${nom} : ${n}">${signe}<b>${n}</b></span>` : '')).join('')}`
    })
  }

  return {
    menu(nom, fin) {
      if (nom === racine) return
      if (fin) bilan = fin
      if (nom !== null && commande) fermerCommande()
      racine = nom
      ouvrir(nom)
    },
    pret(oui, texte = 'Chargement…') {
      pret = { oui, texte }
      if (ecran !== null) rafraichir()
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
    image(nouvel, { message, invite, recit }, joue) {
      etat = nouvel
      visible = joue
      if (commande && !etat.liste) fermerCommande()
      siChange('hud', String(joue && !commande), () => ($('.hud').hidden = !joue || !!commande))
      if (commande) return ecrireCommande(etat)
      if (!joue) return
      dessinerJeu(etat)
      const { moment, compteARebours, panier, liste } = etat
      const secondes = Math.ceil(compteARebours * PAS)
      const repos = moment !== 'intermede' ? '' : secondes <= SECONDES_D_ALERTE ? `La vague arrive dans ${secondes} s${panier.ticket.length ? ' : ton ticket n’est pas payé' : ''}` : panier.ticket.length ? 'Ton ticket n’est pas payé' : panier.arrivee.length ? 'Ta commande t’attend au pied de la grue' : ''
      phrase('message', message || repos)
      phrase('invite', liste?.point === 'panier' && !nouvel.apercu ? 'E : écrire ta commande' : invite)
      phrase('recit', recit)
    },
    evenement(evenement, { liste }) {
      if (evenement.type === 'vague') {
        const annonce = $('.annonce')
        annonce.innerHTML = `<div class="use">${brosse(600, 330, 83)}<b class="p encre" aria-label="Vague ${evenement.numero}${surCombien()}">${evenement.numero}<small>${surCombien()}</small></b>${zh(`第${chiffresChinois(evenement.numero)}波`)}</div>`
      }
      if (evenement.type === 'refus' && commande && liste) commande.avis = refus(evenement.article, evenement.raison, liste)
      if (evenement.type === 'commande') envoyer(evenement.lignes)
    },
    get ouverte() {
      return commande !== null
    },
    demande: () => file.shift() ?? RIEN,
  }
}
