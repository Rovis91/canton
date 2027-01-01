// L'hôte (#124) : il joue la seule vraie partie, y fait entrer les gestes de ses invités, et rend à chacun l'état vu de sa place. Sans navigateur : la liaison lui est prêtée.
import { COMMANDES_NEUTRES, type Commandes, type Equipement, type Geste, type Partie } from '../partie/partie.ts'
import { EQUIPE } from '../partie/equipe.ts'
import { aplatir, appliquer, ecart, type Arbre } from './ecart.ts'
import { lireGeste, nomPropre, REPRISE, type AuSalon, type DeLHote, type DeLInvite, type Lien } from './messages.ts'

/** Un état tous les deux pas : trente par seconde. */
const CADENCE = 2
/** Au-delà de ces gestes en attente, il en joue deux d'un coup : sinon son retard resterait. */
const AVANCE = 6
/** Sans nouvelles, il continue ce qu'il faisait pendant ces pas, puis il s'arrête. */
const A_SEC = 20
/** Au-delà de ces octets qui attendent de partir, l'état suivant attend aussi : les événements, eux, se gardent. */
const ENGORGE = 200_000
/** De combien de pas, au plus, un tir remonte (`ennemis.aRebours`). */
const RECUL = 40
/** Autant de personnes différentes dans une même partie, parties comprises : des entrées sans fin l'alourdiraient. */
const PASSAGES = 16

interface Invite {
  lien: Lien
  jeton: string
  nom: string
  /** Sa place dans la partie en cours ; null : il n'y est pas encore entré. */
  rang: number | null
  file: (ReturnType<typeof lireGeste> & { n: number })[]
  dernier: Invite['file'][number] | null
  sec: number
  /** Le dernier geste qu'il a envoyé, et le dernier état qu'on lui a envoyé. */
  brut: Arbre
  base: Arbre
  evenements: Arbre[]
}

const CLES = Object.keys(REPRISE) as (keyof Commandes)[]
const choisir = (c: Commandes, cles: (keyof Commandes)[]) => Object.fromEntries(cles.map((cle) => [cle, c[cle]])) as Partial<Commandes>
/** Le second geste, avec ce que le premier demandait et que lui ne demande pas. */
const reunir = (un: Commandes, deux: Commandes): Commandes => ({ ...deux, ...choisir(un, CLES.filter((cle) => REPRISE[cle] !== 'tenu' && deux[cle] === COMMANDES_NEUTRES[cle])) })
/** Le même geste, continué : ce qui se demande une fois ne se redemande pas. */
const continuer = (c: Commandes): Commandes => ({ ...c, ...choisir(COMMANDES_NEUTRES, CLES.filter((cle) => REPRISE[cle] === 'une fois')) })

export interface OptionsDeLHote {
  version: string
  niveau: 1 | 2 | 3
  /** Celle de la partie en cours : l'hôte peut en changer d'une partie à l'autre. */
  difficulte(): string
  nom: string
  /** Ce que cet invité portait en quittant le niveau d'avant, ou de quoi commencer celui-ci ; undefined : comme le premier. */
  equipement(jeton: string): Equipement | undefined
  /** Quelqu'un arrive, entre, ou s'en va. */
  surChangement?(): void
}

export function creerHote({ version, niveau, difficulte, nom, equipement, surChangement }: OptionsDeLHote) {
  let partie: Partie | null = null
  let numero = 0
  let commence = false
  let invites: Invite[] = []
  /** La place de chacun dans la partie en cours, même parti : il la retrouve en revenant. */
  let places = new Map<string, number>()
  const dire = (i: { lien: Lien }, m: DeLHote) => i.lien.envoyer(JSON.stringify(m))
  const annoncer = (i: Invite) => dire(i, { t: 'partie', partie: numero, commence: commence && !partie?.etat.finie, difficulte: difficulte() })

  const joueurs = (): AuSalon[] => [{ nom: nomPropre(nom), joue: commence }, ...invites.map((i) => ({ nom: i.nom, joue: i.rang !== null }))]
  function changer() {
    for (const [k, i] of invites.entries()) dire(i, { t: 'joueurs', joueurs: joueurs(), toi: k + 1 })
    surChangement?.()
  }

  function partir(i: Invite) {
    if (!invites.includes(i)) return
    invites = invites.filter((autre) => autre !== i)
    if (i.rang !== null) partie?.presenter(i.rang, false)
    changer()
  }
  function entrer(i: Invite) {
    if (!partie || partie.etat.finie || i.rang !== null) return
    const place = places.get(i.jeton)
    if (place === undefined) {
      i.rang = partie.rejoindre(i.nom, equipement(i.jeton))
      places.set(i.jeton, i.rang)
    } else {
      i.rang = place
      partie.nommer(place, i.nom)
      partie.presenter(place, true)
    }
    Object.assign(i, { file: [], dernier: null, sec: 0, brut: null, base: null, evenements: [] })
    changer()
  }

  return {
    /** Une liaison s'ouvre : on ne sait pas encore de qui. */
    accueillir(lien: Lien) {
      let i: Invite | null = null
      lien.surFin = () => i && partir(i)
      lien.surMessage = (texte) => {
        let m: DeLInvite
        try {
          m = JSON.parse(texte)
        } catch {
          return
        }
        if (typeof m !== 'object' || m === null) return
        if (m.t === 'bonjour' && !i) {
          const refus = m.version !== version ? 'version' : null
          const jeton = String(m.jeton).slice(0, 64)
          // Le même, revenu avant qu'on ait su son départ.
          const deja = invites.find((autre) => autre.jeton === jeton)
          if (!refus && deja) {
            partir(deja)
            // Deux onglets jumeaux se chasseraient sans fin.
            dire(deja, { t: 'refus', raison: 'ailleurs' })
            deja.lien.fermer()
          }
          if (refus || invites.length >= EQUIPE.places - 1 || (places.size >= PASSAGES && !places.has(jeton))) return dire({ lien }, { t: 'refus', raison: refus ?? 'complet' })
          i = { lien, jeton, nom: nomPropre(m.nom), rang: null, file: [], dernier: null, sec: 0, brut: null, base: null, evenements: [] }
          invites.push(i)
          dire(i, { t: 'bienvenue', niveau })
          if (partie) annoncer(i)
          changer()
        } else if (!i || !invites.includes(i)) return
        else if (m.t === 'entre' && m.partie === numero && commence) entrer(i)
        else if (m.t === 'gestes' && m.partie === numero && i.rang !== null && Array.isArray(m.g) && Number.isInteger(m.n)) {
          for (const [k, change] of m.g.slice(0, 60).entries()) {
            if (typeof change !== 'object' && change !== 0) continue
            try {
              if (change) i.brut = appliquer(i.brut, change)
              i.file.push({ ...lireGeste(i.brut), n: m.n + k })
            } catch {
              // Une page modifiée envoie ce qu'elle veut : ce geste-là se perd.
            }
          }
          // Un onglet qui se réveille n'a pas des secondes de gestes à rejouer.
          if (i.file.length > 60) i.file.splice(0, i.file.length - AVANCE)
        }
      }
    },
    /** La partie d'avant n'est plus là, la suivante se prépare : on peut arriver et partir, pas entrer. */
    preparer() {
      partie = null
    },
    /** Cette partie remplace la précédente : chacun y entre à son clic. */
    suivre(nouvelle: Partie) {
      partie = nouvelle
      partie.nommer(0, nomPropre(nom))
      numero++
      commence = false
      places = new Map()
      for (const i of invites) {
        i.rang = null
        annoncer(i)
      }
      changer()
    },
    /** L'hôte joue : ses invités peuvent entrer. */
    commencer() {
      if (commence) return
      commence = true
      changer()
      invites.forEach(annoncer)
    },
    /** Ce que font les invités au pas qui vient, chacun à son rang. */
    gestes(): (Geste | undefined)[] {
      const liste: (Geste | undefined)[] = []
      for (const i of invites) {
        if (i.rang === null) continue
        let g = i.file.shift()
        if (g && i.file.length > AVANCE) {
          const suivant = i.file.shift()!
          g = { ...suivant, commandes: reunir(g.commandes, suivant.commandes), tetes: suivant.tetes ?? g.tetes }
        }
        if (g) {
          i.dernier = g
          i.sec = 0
        } else if (i.dernier && ++i.sec < A_SEC) g = i.dernier = { ...i.dernier, commandes: continuer(i.dernier.commandes) }
        if (g) liste[i.rang] = { ...g, recul: Math.max(0, Math.min(RECUL, partie!.etat.pas - g.vu)) }
      }
      return liste
    },
    /** Après chaque pas : à chacun ce qui a changé pour lui. */
    diffuser() {
      if (!partie) return
      const { pas, finie } = partie.etat
      const solides = pas % CADENCE === 0 || finie ? aplatir(partie.solides()) : null
      for (const i of invites) {
        if (i.rang === null) continue
        const { evenements, journal: _, ennemis, equipiers, sanctuaire, ...vue } = partie.vueDe(i.rang)
        i.evenements.push(...(aplatir(evenements) as Arbre[]))
        if (!solides || (i.lien.charge() > ENGORGE && !finie)) continue
        // Ceux qu'il ne fait que voir, au centimètre : ce sont eux qui pèsent.
        const etat: Arbre = { ...(aplatir(vue) as Record<string, Arbre>), ...(aplatir({ ennemis, equipiers, sanctuaire }, 100) as Record<string, Arbre>), solides }
        dire(i, { t: 'etat', partie: numero, pas, fait: i.dernier?.n ?? -1, d: ecart(i.base, etat) ?? 0, e: i.evenements })
        i.base = etat
        i.evenements = []
      }
    },
    /** Tous au niveau suivant, par ce nouveau code : la page de l'hôte va se recharger. */
    changerDeNiveau(suivant: 1 | 2 | 3, code: string) {
      for (const i of invites) dire(i, { t: 'niveau', numero: suivant, code })
    },
    /** Ce que porte chaque invité de cette partie, même parti. */
    equipements: <T>(lire: (rang: number) => T): Record<string, T> => Object.fromEntries([...places].map(([jeton, rang]) => [jeton, lire(rang)])),
    get commence() {
      return commence
    },
    joueurs,
    fermer() {
      for (const i of invites) {
        dire(i, { t: 'fin' })
        i.lien.fermer()
      }
      invites = []
    },
  }
}
export type Hote = ReturnType<typeof creerHote>
