// Les bruits des menus. Ils ont leur propre sortie : celle de la partie est suspendue dès qu'un menu est ouvert.
import type { Bruit, Ecran } from '../interface/interface.ts'
import { BANQUE, SONS, type NomSon } from './banque.ts'

const GESTES: Partial<Record<Bruit, NomSon>> = { survol: 'menu-bois', choix: 'menu-tampon', cran: 'menu-crayon', refus: 'achat-refuse' }
const PAGE = 'menu-page'
/** Secondes entre l'écran qu'un tampon ouvre et sa page. */
const APRES_LE_TAMPON = 0.15
/** Millisecondes après un tampon où un écran vient de lui : préparer une partie prend du temps. */
const DU_TAMPON = 1000

export function creerMenu() {
  let contexte: AudioContext | undefined
  let volume = 1
  let ecran: Ecran | null = null
  let tamponAu = -Infinity
  /** La dernière page, et l'instant où elle tourne. */
  let page: AudioBufferSourceNode | undefined
  let pageA = 0
  // Décodés sans attendre le premier geste : il s'entend. Un son qui manque se tait.
  const tampons = new Map<string, AudioBuffer>()
  const decodeur = new OfflineAudioContext(1, 1, 48000)
  for (const nom of [...Object.values(GESTES), PAGE] as NomSon[])
    for (const { adresse } of BANQUE[nom].a!)
      void fetch(adresse).then((r) => r.arrayBuffer()).then((b) => decodeur.decodeAudioData(b)).then((tampon) => tampons.set(adresse, tampon), () => console.warn('Son non chargé :', adresse))

  function jouer(nom: NomSon, dans = 0) {
    // Avant un premier clic ou une première touche, le navigateur refuse tout son. Un vieux Firefox ne sait pas le dire : pas de bruits de menu, mais le jeu garde les siens.
    if (!navigator.userActivation?.hasBeenActive) return
    const prises = BANQUE[nom].a!
    const { adresse, sonie } = prises[Math.floor(Math.random() * prises.length)]!
    const buffer = tampons.get(adresse)
    if (!buffer) return
    contexte ??= new AudioContext()
    void contexte.resume()
    const force = new GainNode(contexte, { gain: volume * 10 ** ((SONS[nom].niveau - sonie) / 20) })
    const source = new AudioBufferSourceNode(contexte, { buffer })
    source.connect(force).connect(contexte.destination)
    source.start(contexte.currentTime + dans)
    return source
  }

  return {
    bruit(geste: Bruit) {
      if (geste === 'choix') tamponAu = performance.now()
      const nom = GESTES[geste]
      // « retour » n'a que la page qui tourne.
      if (nom) jouer(nom)
    },
    ecran(nom: Ecran | null) {
      // « Rejouer » montre l'accueil un instant avant la partie : cet écran-là n'a pas de page.
      if (!nom && page && page.context.currentTime < pageA) page.stop()
      // La fin de la partie a son silence, ou son gong.
      if (nom && !(nom === 'fin' && ecran === null)) {
        const dans = performance.now() - tamponAu < DU_TAMPON ? APRES_LE_TAMPON : 0
        page = jouer(PAGE, dans)
        if (page) pageA = page.context.currentTime + dans
      }
      ecran = nom
    },
    volume: (part: number) => void (volume = part),
  }
}
