// La lumière et le ton du niveau qu'ouvre cette page : le quartier sous la pluie, le village flottant au soleil couchant (#121), ou le temple la nuit (#123). Choisis une fois, au chargement : un niveau
// est une page (src/jeu/niveaux.ts), et ces valeurs entrent telles quelles dans les programmes de la carte graphique. Blender fait le même choix (outils/blender/style/reglages.py).
import style from './style.json'

const demande = new URLSearchParams((globalThis as { location?: { search: string } }).location?.search ?? '').get('niveau')
export const VILLAGE = demande === '2'
export const TEMPLE = demande === '3'
const ailleurs = VILLAGE ? style.village : TEMPLE ? style.temple : null
export const LUMIERE = { ...style.lumiere, ...ailleurs?.lumiere }
export const SHADER = { ...style.shader, ...ailleurs?.shader }
