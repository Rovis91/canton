// Ce que l'on se dit au village flottant, et la phrase de l'ouverture (porteur, 2026-12-31) : le chinois s'écrit signe après signe, et chacun se change aussitôt en français sous
// les yeux, comme si le jeu traduisait à mesure. Ces signes-là prennent la police chinoise de la machine : ceux de l'interface seuls sont dans la nôtre (src/interface/style.css).
import type { Parole } from '../partie/lagune.ts'
import type { Replique as Phrase } from '../partie/sanctuaire.ts'

export type Replique = readonly [chinois: string, francais: string]
export const PAROLES: Record<Parole, Replique> = {
  secours: ['救命！我被包圍了！', 'À moi ! Ils m’ont encerclé !'],
  merci: ['你救了我一命。我來掩護你！', 'Je te dois la vie. Je te couvre !'],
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
  arrivee: ['你來了！死城醒了。船來帶人走，你守住牆！', 'Te voilà ! La ville morte s’est réveillée. Les bateaux emmènent les nôtres : tiens les murs, le temps qu’ils partent.'],
  boutique: ['要買東西，來大殿。多一條船，就早走一步。', 'Pour acheter, viens ici, dans la grande salle. Un bateau de plus, et nous serons tous partis plus tôt.'],
  murs: ['牠們從那邊來。三道牆，破一道，退一道。', 'Ils viennent de là-bas. Trois murs : quand l’un cède, on recule derrière le suivant.'],
  repli: ['牆破了！退到廟門！', 'Le mur est tombé ! Repliez-vous dans la cour !'],
  repliSalle: ['守不住了！退進大殿！', 'La cour est perdue ! Tous dans la grande salle !'],
  repliQuai: ['大殿守不住了！退到船邊！', 'La salle est perdue ! Tous au bateau !'],
  pris: ['放開我！救命！', 'Lâchez-moi ! À moi !'],
  dernier: ['聽，鼓聲……出事那天早上，龍也出來了。', 'Écoute les tambours… Le matin des bombes aussi, le dragon sortait.'],
  dragon: ['龍頭是鐵的。打抬龍的人！', 'Sa tête est de fer. Abats ceux qui le portent !'],
  aube: ['天亮了。四十年沒敲過早晨了。', 'Le jour. Quarante ans que je ne l’avais pas sonné.'],
}
/**
 * Les mêmes phrases en cantonais, écrites comme un Allemand les lirait (porteur, 2026-12-31 : « il devrait avoir une voix »). Sans voix chinoise sur la machine, c'est une voix
 * d'ici qui les dit (src/son/voix.ts) : l'allemand a les « ng », les « ö », les « ü » et les h soufflés du cantonais ; les tons n'y sont pas.
 */
export const PAROLES_DITES: Record<Parole, string> = {
  secours: 'Gau mäng! Ngo bäi bau wai liu!',
  merci: 'Näi gau liu ngo jat mäng. Ngo loi jim wu näi!',
  frere: 'Dsung jat höng, ngo hing dai dik schün dsau kau ngon: höi gan ta mai!',
  derriere: 'Hau min!',
  releve: 'Ngo do ha liu. Lai ngo jat ba!',
  debout: 'Häi loi. Wan mut jün ne.',
  eau: 'Jau häi pau! Ta mun tschung söi löi loi!',
  bateau: 'Schün kau ngon liu, fai höi bo kap!',
  large: 'Ta häi nau liu! Dsoi ngoi min dang ngo mun.',
  crabe: 'Bong sing dik göi hai! Ta dik hok dong dak dsü dsi dan!',
  cordes: 'Sin tün ta säi tiu sing, hung gap dsau wui diu. Dsoi da ta dik to dsi!',
  corde: 'Tün liu jat tiu!',
  ventre: 'To dsi lo tschöt loi liu, da!',
  jet: 'Ta wing dung sai liu! Läi hoi tschang hün!',
  fini: 'Ta tscham liu. Ngo mun jäng liu!',
}
export const REPLIQUES_DITES: Record<Phrase, string> = {
  arrivee: 'Näi loi liu! Säi sing sing liu. Schün loi dai jan dsau, näi sau dsü tschöng!',
  boutique: 'Jiu mai dung sai, loi dai din. Do jat tiu schün, dsau dso dsau jat bo.',
  murs: 'Ta mun tschung na bin loi. Sam do tschöng, po jat do, töi jat do.',
  repli: 'Tschöng po liu! Töi do miu mun!',
  repliSalle: 'Sau bat dsü liu! Töi dsön dai din!',
  repliQuai: 'Dai din sau bat dsü liu! Töi do schün bin!',
  pris: 'Fong hoi ngo! Gau mäng!',
  dernier: 'Ting, gu sing. Tschöt si na tin dso söng, lung ja tschöt loi liu.',
  dragon: 'Lung tau si tit dik. Da toi lung dik jan!',
  aube: 'Tin löng liu. Säi sap nin mut hau gwo dso san liu.',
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
