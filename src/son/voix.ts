// Les voix chinoises (porteur, 2026-12-31) : celles que le navigateur prête, le cantonais d'abord. Aucun fichier n'est livré ; sans voix chinoise sur la machine, on ne lit que le texte.
// https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis

export type Qui = 'compagnon' | 'sonneur' | 'annonce' | 'habitant'
/** Le timbre et l'allure de chacun : le vieux sonneur est grave et lent, l'habitant qu'on emporte crie. */
const TIMBRES: Record<Qui, { pitch: number; rate: number }> = { compagnon: { pitch: 0.85, rate: 1.25 }, sonneur: { pitch: 0.55, rate: 1 }, annonce: { pitch: 0.7, rate: 1.05 }, habitant: { pitch: 1.25, rate: 1.35 } }

/** La meilleure voix : de Canton, puis de Taïwan, qui lit les mêmes signes, puis toute autre chinoise ; d'homme si son nom le dit. */
export function choisirLaVoix<V extends { lang: string; name: string }>(voix: V[]): V | undefined {
  const note = ({ lang, name }: V) => {
    const langue = lang.replace('_', '-').toLowerCase()
    const rang = /^(zh-hk|yue)/.test(langue) ? 6 : langue === 'zh-tw' ? 4 : langue.startsWith('zh') ? 2 : 0
    return rang && rang + (/wanlung|yunjhe|yunxi|yunyang|kangkang|danny|zhiwei/i.test(name) ? 1 : 0)
  }
  const [mieux] = voix.toSorted((a, b) => note(b) - note(a))
  return mieux && note(mieux) ? mieux : undefined
}

export function creerVoix() {
  const synthese = globalThis.speechSynthesis as SpeechSynthesis | undefined
  let volume = 1
  // La liste n'arrive souvent qu'après la première demande.
  synthese?.getVoices()
  return {
    dire(texte: string, qui: Qui) {
      const voix = synthese && choisirLaVoix(synthese.getVoices())
      if (!voix || !volume) return
      synthese.cancel()
      synthese.speak(Object.assign(new SpeechSynthesisUtterance(texte), { voice: voix, lang: voix.lang, volume, ...TIMBRES[qui] }))
    },
    taire: () => synthese?.cancel(),
    volume: (part: number) => void (volume = Math.min(1, part)),
  }
}
