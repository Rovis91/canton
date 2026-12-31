// La lumière et le ton du niveau qu'ouvre cette page : le quartier sous la pluie, ou le village flottant au soleil couchant (#121). Choisis une fois, au chargement : un niveau
// est une page (src/jeu/niveaux.ts), et ces valeurs entrent telles quelles dans les programmes de la carte graphique. Blender fait le même choix (outils/blender/style/reglages.py).
import style from './style.json'

export const VILLAGE = new URLSearchParams((globalThis as { location?: { search: string } }).location?.search ?? '').get('niveau') === '2'
export const LUMIERE = { ...style.lumiere, ...(VILLAGE && style.village.lumiere) }
export const SHADER = { ...style.shader, ...(VILLAGE && style.village.shader) }
