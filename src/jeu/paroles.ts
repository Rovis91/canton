// Ce que l'on se dit au village flottant, et la phrase de l'ouverture (porteur, 2026-12-31) : le chinois s'écrit signe après signe, et chacun se change aussitôt en français sous
// les yeux, comme si le jeu traduisait à mesure. Ces signes-là prennent la police chinoise de la machine : ceux de l'interface seuls sont dans la nôtre (src/interface/style.css).
import type { Parole } from '../partie/lagune.ts'
import type { Replique as Phrase } from '../partie/sanctuaire.ts'

export type Replique = readonly [chinois: string, francais: string]
export const PAROLES: Record<Parole, Replique> = {
  secours: ['救命！我被包圍了！', 'À moi ! Ils m’ont encerclé !'],
  merci: ['你救了我一命。我來掩護你！', 'Je te dois la vie. Je te couvre !'],
  berges: ['牠們從城裡來，也從水裡爬上來。小心背後！', 'Ils viennent de la ville et de l’eau. Surveille ton dos !'],
  frere: ['鐘一響，我兄弟的船就靠岸：去跟他買！', 'Quand la cloche sonne, mon frère est à quai : va acheter à son bateau !'],
  derriere: ['後面！', 'Derrière toi !'],
  releve: ['我倒下了……拉我一把！', 'Je suis blessé… relève-moi !'],
  debout: ['起來。還沒完呢。', 'Debout. On n’a pas fini.'],
  eau: ['有氣泡！牠們從水裡來！', 'Des bulles ! Ils viennent de l’eau !'],
  bateau: ['船靠岸了，快去補給！', 'Le bateau est à quai, va te ravitailler !'],
  large: ['他起錨了！在外面等我們。', 'Il lève l’ancre ! Il nous attend au large.'],
  crabe: ['綁繩的巨蟹！牠的殼擋得住子彈！', 'Le crabe ficelé ! Sa carapace arrête les balles !'],
  cordes: ['先斷牠四條繩，胸甲就會掉。再打牠的肚子！', 'Coupe ses quatre cordes : son plastron tombera. Ensuite, tire dans son ventre !'],
  corde: ['斷了一條！', 'Une corde de moins !'],
  ventre: ['肚子露出來了，打！', 'Son ventre est nu : tire dedans !'],
  jet: ['牠扔東西了！離開橙圈！', 'Il lance ! Sors du cercle orange !'],
  fini: ['牠沉了……我們贏了！', 'Il coule… On a réussi !'],
}
/** Ce que dit le vieux sonneur, au temple (#123). */
export const REPLIQUES: Record<Phrase, Replique> = {
  arrivee: ['快上來！上面有十四個人。', 'Monte, vite ! Nous sommes quatorze là-haut.'],
  reste: ['船一次只能載兩個。你留下，讓他們走。', 'Le bateau n’en prend que deux à la fois. Reste, qu’ils partent.'],
  bateau: ['船到了。誰先走，由你說。', 'Il est là. À toi de dire qui descend.'],
  pris: ['放開我！救命！', 'Lâchez-moi ! À moi !'],
  dernier: ['聽，鼓聲……出事那天早上，龍也出來了。', 'Écoute les tambours… Le matin des bombes aussi, le dragon sortait.'],
  dragon: ['龍頭是鐵的。打抬龍的人！', 'Sa tête est de fer. Abats ceux qui le portent !'],
  aube: ['天亮了。三十年沒敲過早晨了。', 'Le jour. Trente ans que je ne l’avais pas sonné.'],
}
export const OUVERTURE_EN_CHINOIS = '你被選為敲鑼人'

/** Signes chinois par seconde, et l'instant que chacun reste avant de se changer en sa part de français : la phrase n'attend pas d'être entière (porteur, 2026-12-31). */
const [ECRIT, RESTE] = [15, 0.22]
/** Ce qui est écrit de cette réplique après tant de secondes. */
export function traduire([chinois, francais]: Replique, secondes: number): string {
  const signes = [...chinois]
  const traduits = Math.min(signes.length, Math.max(0, Math.floor((secondes - RESTE) * ECRIT)))
  return francais.slice(0, Math.round((traduits / signes.length) * francais.length)) + signes.slice(traduits, Math.floor(secondes * ECRIT) + 1).join('')
}
/** Le temps qu'elle reste à l'écran (s) : celui de se traduire, puis de se lire. */
export const dureeDe = ([chinois, francais]: Replique) => [...chinois].length / ECRIT + RESTE + 1.4 + francais.length / 40
