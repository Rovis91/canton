// Le salon (#124) : la page se souvient, d'un niveau au suivant, de qui joue ensemble ; elle ouvre le code de l'hôte, ou appelle l'hôte et le rappelle quand la liaison tombe.
import type { Equipement } from '../partie/partie.ts'
import type { InviteDeLHote } from './invite.ts'
import { creerHote, type OptionsDeLHote } from './hote.ts'
import { appeler, ouvrirLeCode, type Echec } from './liaison.ts'
import type { AuSalon, DeLHote, DeLInvite, Lien } from './messages.ts'

export interface Equipee {
  role: 'hote' | 'invite'
  code: string
  nom: string
  /** Ce qui le reconnaît quand il revient. */
  jeton: string
  /** Chez l'hôte : ce que chaque invité portait en quittant le niveau d'avant, par son jeton. */
  equipements?: Record<string, Equipement>
}
type Stockage = () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
const CLE = 'canton-equipee'
export function lireEquipee(stockage: Stockage): Equipee | null {
  try {
    const lue = JSON.parse(stockage().getItem(CLE) ?? 'null')
    return lue && ['hote', 'invite'].includes(lue.role) && typeof lue.code === 'string' && typeof lue.nom === 'string' && typeof lue.jeton === 'string' ? lue : null
  } catch {
    return null
  }
}
export function rangerEquipee(stockage: Stockage, equipee: Equipee | null) {
  try {
    if (equipee) stockage().setItem(CLE, JSON.stringify(equipee))
    else stockage().removeItem(CLE)
    return true
  } catch {
    return false
  }
}
export const nouveauJeton = () => [...crypto.getRandomValues(new Uint32Array(4))].map((n) => n.toString(36)).join('')

const RATES: Record<Echec, string> = {
  introuvable: 'Personne ne répond à ce code : vérifie-le, et que l’hôte a bien sa partie ouverte',
  injoignable: 'Impossible de joindre l’hôte : réessaie. Sinon, essayez un autre réseau, ou un autre hôte',
}
const REFUS = {
  version: 'Vous n’avez pas la même version du jeu : rechargez tous la page',
  complet: 'La partie est complète',
  ailleurs: 'Tu as rejoint la partie dans un autre onglet',
}
const bonjour = (lien: Lien, version: string, { jeton, nom }: Pick<Equipee, 'jeton' | 'nom'>) => lien.envoyer(JSON.stringify({ t: 'bonjour', version, jeton, nom } satisfies DeLInvite))
const lire = (texte: string): DeLHote | null => {
  try {
    const m = JSON.parse(texte)
    return typeof m === 'object' && m !== null ? m : null
  } catch {
    return null
  }
}

/** Demande à l'hôte de ce code à quel niveau il joue. Rend son niveau, ou la phrase qui dit pourquoi on n'entre pas. */
export async function frapperALaPorte(code: string, version: string, qui: Pick<Equipee, 'jeton' | 'nom'>): Promise<1 | 2 | 3 | string> {
  let lien: Lien
  try {
    lien = await appeler(code)
  } catch (echec) {
    return RATES[echec as Echec] ?? RATES.injoignable
  }
  return new Promise((rendre) => {
    const finir = (quoi: 1 | 2 | 3 | string) => {
      clearTimeout(delai)
      lien.surFin = () => {}
      lien.fermer()
      rendre(quoi)
    }
    const delai = setTimeout(() => finir(RATES.injoignable), 10_000)
    lien.surFin = () => finir(RATES.injoignable)
    lien.surMessage = (texte) => {
      const m = lire(texte)
      if (m?.t === 'refus') finir(REFUS[m.raison] ?? RATES.injoignable)
      if (m?.t === 'bienvenue') finir([1, 2, 3].includes(m.niveau) ? m.niveau : RATES.injoignable)
    }
    bonjour(lien, version, qui)
  })
}

export function ouvrirSalon(options: OptionsDeLHote & { code: string; dire(souci: string | null): void }) {
  const hote = creerHote(options)
  const fermeture = ouvrirLeCode(options.code, hote.accueillir, options.dire).catch(() => {
    options.dire('Le code n’a pas pu s’ouvrir : recharge la page')
    return () => {}
  })
  return {
    hote,
    async fermer() {
      hote.fermer()
      ;(await fermeture)()
    },
  }
}

export interface OptionsDeLInvite {
  equipee: Equipee
  version: string
  niveau: 1 | 2 | 3
  invite: InviteDeLHote
  /** Où en est la liaison, et si l'on peut entrer. */
  dire(texte: string | null): void
  /** L'hôte prépare une autre partie : l'écran s'y remet. */
  surPartie(neuve: boolean): void
  surDifficulte(nom: string): void
  surJoueurs(joueurs: AuSalon[], toi: number): void
  surNiveau(numero: 1 | 2 | 3, code: string): void
  /** Plus rien à attendre de l'hôte. */
  surFin(pourquoi: string): void
}
/** L'hôte recharge sa page entre deux niveaux : on l'appelle tant qu'il peut encore être en train de le faire. */
const [ESSAIS, ENTRE_DEUX] = [40, 2000]
export function rejoindreSalon({ equipee, version, niveau, invite, dire, surPartie, surDifficulte, surJoueurs, surNiveau, surFin }: OptionsDeLInvite) {
  let fini = false
  let lien: Lien | null = null
  const finir = (pourquoi: string) => {
    if (fini) return
    fini = true
    lien?.fermer()
    surFin(pourquoi)
  }
  async function chercher(phrase: string, perdu = false) {
    for (let essai = 0; !fini; essai++) {
      dire(phrase)
      try {
        lien = await appeler(equipee.code)
        break
      } catch (echec) {
        if (essai >= ESSAIS) return finir(perdu ? 'L’hôte ne répond plus' : RATES[echec as Echec] ?? RATES.injoignable)
        await new Promise((r) => setTimeout(r, ENTRE_DEUX))
      }
    }
    if (!lien || fini) return lien?.fermer()
    lien.surFin = () => void (!fini && chercher('Liaison perdue : je rappelle l’hôte…', true))
    lien.surMessage = (texte) => {
      const m = lire(texte)
      if (!m || fini) return
      if (m.t === 'refus') return finir(REFUS[m.raison] ?? RATES.injoignable)
      if (m.t === 'fin') return finir('L’hôte a quitté la partie')
      if (m.t === 'bienvenue') {
        if (m.niveau !== niveau && [1, 2, 3].includes(m.niveau)) surNiveau(m.niveau, equipee.code)
        return
      }
      if (m.t === 'niveau') return void ([1, 2, 3].includes(m.numero) && surNiveau(m.numero, String(m.code)))
      if (m.t === 'joueurs') return surJoueurs(m.joueurs, m.toi)
      const neuve = invite.entendre(m)
      if (m.t === 'partie') {
        surDifficulte(m.difficulte)
        dire(m.commence ? null : 'L’hôte n’a pas encore commencé…')
        surPartie(neuve)
      }
    }
    invite.relier(lien)
    bonjour(lien, version, equipee)
  }
  void chercher('Je cherche l’hôte…')
  return {
    fermer() {
      fini = true
      lien?.fermer()
    },
  }
}
