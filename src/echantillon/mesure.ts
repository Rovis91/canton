// La mesure des images en retard dans l'échantillon (spec E3, « Mesures ») : une caméra fixe au fond de la ruelle, trente goules
// qui défilent devant elle, et le texte du résultat. Le compte et le seuil sont ceux du jeu (src/jeu/mesure.ts).
import type { Compte } from '../jeu/mesure.ts'
import { TYPES, type TypeEnnemi } from '../partie/ennemis.ts'
import { HAUTEUR_YEUX } from '../partie/physique.ts'
import type { Goule } from './goule.ts'

export const DUREE_MESURE = 30_000
export const RENDU_MESURE: [number, number] = [1920, 1080]
/** Champ de vision vertical, en degrés : celui du jeu. */
export const CHAMP = 75
/** La caméra de la mesure : au fond de la ruelle, à hauteur d'yeux, tournée vers la rue (le nord, −z). */
export const CAMERA = { x: 0, y: HAUTEUR_YEUX, z: 19 }

// Deux boucles dans la ruelle et le carrefour, l'une dans l'autre : les goules font le tour de la grande, les blindées de la petite.
const BOUCLES: { type: TypeEnnemi; nombre: number; x: number; z: [number, number] }[] = [
  { type: 'boule', nombre: 24, x: 2.8, z: [-3.5, 15] },
  { type: 'blindee', nombre: 6, x: 1.2, z: [-1, 13] },
]

/** Les trente goules du défilé à l'instant t, en secondes : chacune court à la vitesse de son type, à la cadence de sa course. */
export function defile(t: number): Goule[] {
  return BOUCLES.flatMap(({ type, nombre, x, z: [nord, sud] }, boucle) => {
    const [large, long] = [2 * x, sud - nord]
    const tour = 2 * (large + long)
    return Array.from({ length: nombre }, (_, rang): Goule => {
      const s = (((rang * tour) / nombre + TYPES[type].vitesse * t) % tour + tour) % tour
      // Le tour : vers le nord le long du côté est, vers l'ouest, vers le sud le long du côté ouest, vers l'est.
      const [gx, gz, cap] =
        s < long ? [x, sud - s, Math.PI] : s < long + large ? [x - (s - long), nord, -Math.PI / 2] : s < 2 * long + large ? [-x, nord + (s - long - large), 0] : [-x + (s - 2 * long - large), sud, Math.PI / 2]
      return { id: 1000 + boucle * 100 + rang, type, x: gx, z: gz, pieds: 0, dx: 0, dz: 0, dpieds: 0, cap, mouvement: 'marche', depuis: t, cadence: 1, touche: false }
    })
  })
}

/** Vrai si la sphère (centre, rayon) est tout entière dans le champ de la caméra de la mesure, pour une image de ce format. */
export function dansLeChamp(centre: { x: number; y: number; z: number }, rayon: number, format = RENDU_MESURE[0] / RENDU_MESURE[1]): boolean {
  const devant = CAMERA.z - centre.z
  const haut = Math.tan((CHAMP * Math.PI) / 360)
  return devant > rayon && Math.abs(centre.x - CAMERA.x) + rayon <= devant * haut * format && Math.abs(centre.y - CAMERA.y) + rayon <= devant * haut
}

/** Le résultat d'une mesure, en texte à lire à l'écran : une ligne par traitement mesuré, puis la machine. */
export function texteMesure(traitement: string, compte: Compte, carte: string, date: Date): string {
  const part = (compte.part * 100).toFixed(1).replace('.', ',')
  return [
    `Traitement ${traitement} — images en retard : ${part} % (${compte.enRetard} sur ${compte.images}) — seuil 5 % : ${compte.seuilTenu ? 'tenu' : 'dépassé'}`,
    `  30 goules, rendu ${RENDU_MESURE.join(' × ')}, écran estimé à ${compte.frequence} Hz, ${carte}, le ${date.toLocaleString('fr-FR')}`,
    ...(compte.peuFiable ? ['  Attention : écran sous 55 Hz, chaque image frôle les 20 ms. Ce chiffre n’est pas fiable.'] : []),
  ].join('\n')
}
