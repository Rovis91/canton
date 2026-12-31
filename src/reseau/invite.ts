// L'invité (#124) : sa page ne joue pas la partie. Elle marche et tire tout de suite, chez elle, envoie ses gestes à l'hôte, et montre les états qu'il lui rend, un peu en retard pour que les ennemis glissent d'un état au suivant.
import { ATOUTS } from '../partie/achats.ts'
import { armeEnMain, creerArme, estLourde, type EtatArme } from '../partie/arme.ts'
import { auRepos, marcher } from '../partie/marche.ts'
import { COMMANDES_NEUTRES, PERSONNEL, type Commandes, type Etat, type Evenement } from '../partie/partie.ts'
import { creerPhysique, type Physique, type Solides } from '../partie/physique.ts'
import type { Tetes } from '../partie/zones.ts'
import type { Decor } from '../partie/decor.ts'
import { garnir } from '../partie/caisses.ts'
import { aplatir, appliquer, ecart, entre, relever, type Arbre, type Ecart } from './ecart.ts'
import type { DeLHote, DeLInvite, Lien } from './messages.ts'

/** Les pas de retard de ce qu'il voit des autres : de quoi couvrir un état en retard. */
const RETARD = 5
/** Un envoi porte ces pas de gestes. */
const LOT = 2
/** Au-delà de cet écart (pas), le temps de l'écran saute au lieu de glisser : onglet réveillé, réseau coupé un moment. */
const PERDU = 40
/** Ce qui bouge : à dessiner entre deux états. */
const MOBILES = ['ennemis', 'equipiers', 'grenades', 'cocktails', 'filets', 'lagune', 'sanctuaire', 'grappin'] as const
/** Ce qui est à lui et se montre autrement : sa marche et son arme se jouent ici, ses événements se disent une fois, le grappin glisse. */
const A_PART = ['joueur', 'arme', 'evenements', 'grappin'] as const satisfies readonly (typeof PERSONNEL)[number][]
/** Ce qui ne regarde que lui se lit au dernier état reçu, sans le retard ; de même ce qui est à tous et qu'il vient de changer, ou qui l'arrête. */
const A_LUI = [...PERSONNEL.filter((cle) => !(A_PART as readonly string[]).includes(cle)), 'attente', 'argent', 'poches', 'finie', 'victoire'] as const
/** Ce qu'il a fait lui-même se montre dès que l'hôte le confirme. */
const TOUT_DE_SUITE: readonly Evenement['type'][] = ['corpsACorps', 'touche', 'plomb', 'impact', 'achat', 'refus', 'rature', 'commande', 'livraison', 'butin', 'pistolet', 'materiau', 'force', 'cordon', 'hallebarde']
/** Les états gardés, au plus : un onglet caché en reçoit sans les montrer. */
const GARDES = 90

interface Recu {
  pas: number
  etat: Etat & { solides: Solides }
  evenements: Evenement[]
}

/** Le décor en dur, comme la partie de l'hôte le commence : les rangs de ses solides sont les siens. */
export function creerSolides(brut: Decor): Promise<Physique> {
  const decor = garnir(brut)
  return creerPhysique(decor.paves, decor.depart, [...Object.values(decor.emplacements ?? {}), ...Object.values(decor.bidons ?? {})])
}

/** @param depart L'état d'une partie qui n'a pas commencé : ce que l'écran montre en attendant le premier de l'hôte. */
export function creerInvite(physique: Physique, depart: Etat) {
  let etat = depart
  let lien: Lien | null = null
  /** La partie de l'hôte, et celle où il est entré. */
  let partie = 0
  let commence = false
  let entree = false
  let recus: Recu[] = []
  let dernier: Recu | null = null
  let brut: Arbre = null
  /** Le pas que l'écran montre, fraction comprise. */
  let temps: number | null = null
  let aDire: Evenement[] = []
  let joueur = depart.joueur
  let allant = auRepos()
  let remis = -1
  let solides: Solides | null = null
  let arme = creerArme(Math.random)
  /** Ses derniers gestes que l'hôte n'a pas encore joués, et l'arme telle qu'elle était après chacun. */
  let attente: { n: number; commandes: Parameters<typeof arme.avancer>[0]; apres: EtatArme }[] = []
  let accorde: (typeof attente)[number] | undefined
  /** Il a cliqué « Commencer » dans cette partie : une liaison retrouvée l'y ramène sans un geste de lui. */
  let dedans = false
  let n = 0
  let envoye: Arbre = null
  let lot: (Ecart | 0)[] = []
  const dire = (m: DeLInvite) => lien?.envoyer(JSON.stringify(m))

  function oublier() {
    recus = []
    dernier = null
    brut = envoye = null
    temps = null
    aDire = []
    lot = []
    attente = []
    accorde = undefined
    n = 0
    remis = -1
    entree = false
  }

  /** L'arme de l'hôte fait foi : si celle d'ici s'en est écartée, on la reprend et on rejoue ce qu'il n'a pas encore vu. */
  function accorder(vraie: EtatArme, fait: number) {
    const la = (accorde = attente.find((g) => g.n === fait) ?? (accorde?.n === fait ? accorde : undefined))
    attente = attente.filter((g) => g.n > fait)
    const memes = la && la.apres.enMain === vraie.enMain && Math.abs(la.apres.recharge - vraie.recharge) < 7 && JSON.stringify(la.apres.portees) === JSON.stringify(vraie.portees)
    if (memes) return
    const { recul } = arme.etat
    Object.assign(arme.etat, structuredClone(vraie))
    for (const g of attente) {
      arme.avancer(g.commandes)
      g.apres = structuredClone(arme.etat)
    }
    arme.etat.recul = recul
  }

  function recevoir(m: Extract<DeLHote, { t: 'etat' }>) {
    if (m.partie !== partie || !entree) return
    if (m.d) brut = appliquer(brut, m.d)
    const lu = brut as unknown as Recu['etat']
    const evenements = relever(m.e) as unknown as Evenement[]
    const siens = (e: Evenement) => e.par === undefined && TOUT_DE_SUITE.includes(e.type)
    // Son tir s'est déjà vu et entendu, au clic.
    aDire.push(...evenements.filter(siens))
    dernier = { pas: m.pas, etat: lu, evenements: evenements.filter((e) => !siens(e) && !(e.type === 'tir' && e.par === undefined)) }
    recus.push(dernier)
    if (recus.length > GARDES) recus.shift()
    if (lu.solides !== solides) physique.suivre((solides = lu.solides))
    accorder(lu.arme, m.fait)
    if (lu.remis !== remis) {
      remis = lu.remis
      ;({ joueur } = lu)
      allant = auRepos()
      physique.placerJoueur(joueur.x, joueur.z, joueur.pieds)
    }
  }

  /** Les deux états reçus autour de l'instant montré, et ce qui s'est passé jusque-là. */
  function montrer(): { a: Recu; b: Recu; part: number } {
    const fin = dernier!
    const cible = fin.etat.finie ? fin.pas : fin.pas - RETARD
    if (temps === null || Math.abs(cible - temps) > PERDU) {
      temps = cible
      // Ce qui s'est passé pendant l'absence est passé.
      for (const r of recus) if (r.pas < temps - PERDU) r.evenements = []
    } else temps = Math.min(fin.pas, temps + Math.max(0.5, Math.min(1.5, 1 + (cible - temps) * 0.05)))
    while (recus[1] && recus[1].pas <= temps) {
      aDire.push(...recus[0]!.evenements)
      recus[0]!.evenements = []
      recus.shift()
    }
    const a = recus[0]!
    if (a.pas <= temps) {
      aDire.push(...a.evenements)
      a.evenements = []
    }
    const b = recus[1] ?? a
    return { a, b, part: b === a ? 0 : Math.max(0, Math.min(1, (temps - a.pas) / (b.pas - a.pas))) }
  }

  return {
    get etat() {
      return etat
    },
    /** L'hôte joue, et lui peut entrer. */
    get commence() {
      return commence
    },
    get entree() {
      return entree
    },
    /** Une liaison avec l'hôte, neuve ou retrouvée. */
    relier(nouveau: Lien) {
      lien = nouveau
      commence = false
      oublier()
    },
    /** Ce que l'hôte dit de la partie ; le reste (niveau, refus, fin) regarde la page. Rend vrai s'il en prépare une autre. */
    entendre(m: DeLHote): boolean {
      if (m.t === 'etat') recevoir(m)
      if (m.t !== 'partie') return false
      const neuve = m.partie !== partie
      if (neuve) {
        oublier()
        dedans = false
      }
      ;({ partie, commence } = m)
      if (dedans) this.entrer()
      return neuve
    },
    /** Il clique « Commencer ». */
    entrer() {
      if (!commence || entree) return
      oublier()
      // La page ne joue aucun pas d'une partie finie : sans cela elle resterait sur l'ancienne.
      if (etat.finie) etat = depart
      dedans = true
      arme = creerArme(Math.random)
      allant = auRepos()
      solides = null
      entree = true
      dire({ t: 'entre', partie })
    },
    avancer(commandes: Commandes, tetes?: Tetes) {
      if (!dernier) return
      const ici = dernier.etat
      const { a, b, part } = montrer()
      const lacetSeul = { ...COMMANDES_NEUTRES, lacet: commandes.lacet, tangage: commandes.tangage }
      const faites = ici.chute || ici.finie ? lacetSeul : commandes
      const evenements = aDire
      aDire = []

      const nage = !!ici.lagune && (ici.lagune.dansLEau || ici.lagune.hisse !== null)
      const occupe = faites.apercu !== null || nage
      const { lacet, tangage, viser, prendre } = faites
      const geste = { tir: faites.tir && !occupe, viser, recharger: faites.recharger && !nage, prendre, lacet, tangage, rechargement: ici.atouts.includes('mainsSures') ? ATOUTS.mainsSures.rechargement : 1 }
      // shortcut: ni la mailloche ni le lancer ne font taire l'arme ici, l'hôte la corrige un aller-retour plus tard, et le coup qu'il tire alors seul ne se voit pas d'ici ; à jouer ici aussi si cela se remarque.
      if (arme.avancer(geste)) evenements.push({ type: 'tir' })
      attente.push({ n, commandes: geste, apres: structuredClone(arme.etat) })
      if (attente.length > 600) attente.shift()

      const ennemis = entre(a.etat.ennemis, b.etat.ennemis, part)
      if (ici.lagune && ici.lagune.hisse !== null) {
        // L'hôte le hisse sur le bord : ici, on le suit.
        ;({ joueur } = ici)
        physique.placerJoueur(joueur.x, joueur.z, joueur.pieds)
        allant = auRepos()
      } else if (!ici.finie && ici.chute?.etape !== 'mort') {
        const tire = ici.grappin?.etape === 'tient' && !ici.grappin.autre ? ici.grappin.de : null
        joueur = marcher(physique, allant, joueur, faites, { ennemis, pris: ici.entrave > 0 || tire !== null, tire, nage, lourde: estLourde(armeEnMain(arme.etat)), occupe: geste.tir || viser || arme.etat.recharge > 0 })
      }

      const glisse = Object.fromEntries(MOBILES.map((cle) => [cle, cle === 'ennemis' ? ennemis : entre(a.etat[cle], b.etat[cle], part)])) as Pick<Etat, (typeof MOBILES)[number]>
      const aLui = Object.fromEntries(A_LUI.filter((cle) => cle in ici).map((cle) => [cle, ici[cle]])) as Pick<Etat, (typeof A_LUI)[number]>
      const { solides: _, attente: __, ...monde } = a.etat
      etat = {
        ...monde, ...glisse, ...aLui,
        pas: Math.floor(temps!),
        joueur,
        arme: structuredClone(arme.etat),
        // Le journal reste chez l'hôte.
        journal: depart.journal,
        ouvertures: { ...a.etat.ouvertures, zones: new Set(a.etat.ouvertures.zones) },
        lagune: glisse.lagune && { ...glisse.lagune, dansLEau: ici.lagune!.dansLEau, hisse: ici.lagune!.hisse, compagnon: { ...glisse.lagune.compagnon, devant: ici.lagune!.compagnon.devant } },
        sanctuaire: glisse.sanctuaire && { ...glisse.sanctuaire, devant: ici.sanctuaire!.devant, hallebarde: ici.sanctuaire!.hallebarde },
        evenements,
      }

      const vu = Math.floor(temps!)
      const g = aplatir({ c: faites, vu, l: { ...joueur, remis }, ...(tetes && { t: [...tetes].map(([id, { ecart: [x, y, z], rayon }]) => [id, x, y, z, rayon]) }) })
      lot.push(ecart(envoye, g) ?? 0)
      envoye = g
      n++
      if (lot.length >= LOT) {
        dire({ t: 'gestes', partie, n: n - lot.length, g: lot })
        lot = []
      }
    },
    liberer: () => physique.liberer(),
  }
}
export type InviteDeLHote = ReturnType<typeof creerInvite>
