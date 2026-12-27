// Le timbre des haut-parleurs du quartier : la version « nasillard » retenue par le porteur (« garde le haut-parleur nasillard », 2026-12-27).

/** Ce que laisse passer le pavillon, en hertz. */
const [BAS, HAUT] = [480, 3500]
/** Là où il résonne ou manque : hertz, décibels, étroitesse. */
const BOSSES = [[1050, 7, 2.9], [1550, -5, 4.3], [2300, 6, 3.5]] as const
/** Une pente de 24 dB par octave en deux filtres ; ici `Q` se compte en décibels. */
const PENTE = [-5.3, 2.3]
/** La membrane qui bute, d'un côté plus que de l'autre. */
const [FORCE, BIAIS] = [9.5, 0.09]
/** Ramène la sortie au niveau de l'entrée, à deux décibels près : mesuré sur neuf morceaux et sur le souffle, amenés à -20 LUFS. */
const RENDU = 0.13

/** Fait passer `entree`, à -20 LUFS comme la banque, par un vieux pavillon ; rend le nœud où le reprendre, au même niveau. */
export function nasillard(contexte: BaseAudioContext, entree: AudioNode): AudioNode {
  const bande = (depart: AudioNode, haut: number) =>
    PENTE.flatMap((Q) => [{ type: 'highpass', frequency: BAS, Q }, { type: 'lowpass', frequency: haut, Q }] as const)
      .reduce<AudioNode>((noeud, options) => noeud.connect(new BiquadFilterNode(contexte, options)), depart)
  const curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh(FORCE * (i / 512 - 1) + BIAIS) - Math.tanh(BIAIS))
  const bute = bande(entree, HAUT).connect(new WaveShaperNode(contexte, { curve }))
  return BOSSES.reduce<AudioNode>((noeud, [frequency, gain, Q]) => noeud.connect(new BiquadFilterNode(contexte, { type: 'peaking', frequency, gain, Q })), bande(bute, HAUT * 1.15))
    .connect(new GainNode(contexte, { gain: RENDU }))
}
