// Relier deux navigateurs (#124) : PeerJS les présente l'un à l'autre par un code court, puis ils se parlent directement, ou par notre relais si rien d'autre ne passe. https://peerjs.com/docs/
// Chargé à la demande : seul, le jeu ne contacte personne.
import type { DataConnection, Peer } from 'peerjs'
import type { Lien } from './messages.ts'

/** Ni 0 ni O, ni 1 ni I ni L : le code se lit à voix haute. */
const LETTRES = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const LONGUEUR = 5
export const nouveauCode = () => [...crypto.getRandomValues(new Uint8Array(LONGUEUR))].map((n) => LETTRES[n % LETTRES.length]).join('')
/** Le code tel qu'on l'a tapé, remis au propre ; null : ce n'en est pas un. */
export function lireCode(texte: string) {
  const code = texte.toUpperCase().replace(/[\s-]/g, '')
  return code.length === LONGUEUR && [...code].every((l) => LETTRES.includes(l)) ? code : null
}
const adresse = (code: string) => `canton-xiguan-${code}`
const RELAIS = 'srv705363.hstgr.cloud:3478'
/** Le mot de passe du relais se lit forcément dans la page : ce sont les limites de débit du serveur qui le protègent. */
const OPTIONS = {
  debug: 0,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: [`turn:${RELAIS}?transport=udp`, `turn:${RELAIS}?transport=tcp`], username: 'canton', credential: 'aa1fc220b28d74c34b9dfc8ae99f184b' },
    ],
  },
}

const [BATTEMENT, SILENCE] = [1000, 10]
const VIVANT = '.'
/** Habille une liaison ouverte. Muette trop longtemps, elle est perdue : le navigateur met parfois une demi-minute à le dire. */
function habiller(c: DataConnection): Lien {
  let muet = 0
  let finie = false
  const finir = () => {
    if (finie) return
    finie = true
    clearInterval(battement)
    c.close()
    lien.surFin()
  }
  // Compté en battements d'ici, pas en secondes : après un gel de la page, les messages en attente se lisent d'abord.
  const battement = setInterval(() => {
    if (++muet > SILENCE) return finir()
    c.send(VIVANT)
  }, BATTEMENT)
  const lien: Lien = {
    envoyer: (message) => void (!finie && c.open && c.send(message)),
    charge: () => c.dataChannel?.bufferedAmount ?? 0,
    surMessage: () => {},
    surFin: () => {},
    fermer() {
      if (finie) return
      finie = true
      clearInterval(battement)
      // Ce qui vient d'être dit part avant.
      c.close({ flush: true })
    },
  }
  c.on('data', (m) => {
    muet = 0
    if (typeof m === 'string' && m !== VIVANT) lien.surMessage(m)
  })
  c.on('close', finir)
  c.on('error', finir)
  return lien
}

/** Ouvre ce code aux invités. `accueillir` : chacun qui arrive ; `dire` : null quand le code répond, sinon ce qui l'empêche. */
export async function ouvrirLeCode(code: string, accueillir: (lien: Lien) => void, dire: (souci: string | null) => void) {
  const { Peer: Pair } = await import('peerjs')
  let pair: Peer
  let ferme = false
  const ouvrir = () => {
    pair = new Pair(adresse(code), OPTIONS)
    pair.on('open', () => dire(null))
    pair.on('connection', (c) => c.on('open', () => accueillir(habiller(c))))
    // Le service de présentation oublie parfois : on se présente à nouveau. Ceux qui jouent déjà ne le sentent pas.
    pair.on('disconnected', () => setTimeout(() => !ferme && !pair.destroyed && pair.reconnect(), 2000))
    pair.on('error', (e) => {
      if (ferme || e.type === 'peer-unavailable' || e.type === 'webrtc') return
      dire(e.type === 'browser-incompatible' ? 'Ce navigateur ne sait pas jouer à plusieurs' : 'Le code ne répond pas encore : internet est-il là ?')
      console.warn(`Code ${code} : ${e.type}, ${e.message}`)
      // Refusé ou coupé avant d'avoir répondu : l'adresse est détruite, juste après cette annonce ; il en faut une neuve.
      if (e.type !== 'browser-incompatible') setTimeout(() => !ferme && pair.destroyed && ouvrir(), 3000)
    })
  }
  ouvrir()
  return () => {
    ferme = true
    // Les derniers messages partent d'abord.
    setTimeout(() => pair.destroy(), 300)
  }
}

export type Echec = 'introuvable' | 'injoignable'
/** Appelle l'hôte qui a ce code. Échoue par un `Echec`. */
export async function appeler(code: string): Promise<Lien> {
  const { Peer: Pair } = await import('peerjs')
  const pair = new Pair(OPTIONS)
  return new Promise<Lien>((oui, non) => {
    const rater = (echec: Echec) => {
      clearTimeout(delai)
      pair.destroy()
      non(echec)
    }
    const delai = setTimeout(() => rater('injoignable'), 20_000)
    pair.on('error', (e) => rater(e.type === 'peer-unavailable' ? 'introuvable' : 'injoignable'))
    pair.on('open', () => {
      const c = pair.connect(adresse(code), { reliable: true })
      c.on('open', () => {
        clearTimeout(delai)
        pair.removeAllListeners('error')
        pair.on('error', () => {})
        oui(habiller(c))
        // Présentés, ils n'ont plus besoin du service.
        pair.disconnect()
      })
    })
  })
}
