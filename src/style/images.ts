// Charge dans le navigateur les images que lit la matière commune (matiere.ts). Notice : docs/STYLE.md.
import * as THREE from 'three'
import urlCouches from './images/couches.webp'
import moyennes from './images/moyennes.json'
import urlReliefs from './images/reliefs.webp'
import { MASQUES, type Sondes } from './matiere.ts'
import style from './style.json'

let uneFois: ReturnType<typeof lireCouches> | undefined
/** Les deux images (couleurs empilées ; reliefs et masques sur deux colonnes) réunies en une texture à étages, mipmaps compris. Elle pèse
 *  65 Mo en mémoire : le décor, les armes et les goules reçoivent la même, avec l'anisotropie du premier qui la demande. */
export const chargerCouches = (anisotropie: number) => (uneFois ??= lireCouches(anisotropie))
async function lireCouches(anisotropie: number) {
  const N = style.textures.taille
  const pixels = async (url: string, colonnes: number, rangees: number) => {
    const [large, haut] = [N * colonnes, N * rangees]
    // Pas de `Image.decode()` : il attend son tour quand la page n'est pas au premier plan (7 s relevées).
    const reponse = await fetch(url)
    if (!reponse.ok) throw new Error(`${url} : ${reponse.status}`)
    const image = await createImageBitmap(await reponse.blob())
    const toile = document.createElement('canvas')
    ;[toile.width, toile.height] = [large, haut]
    const dessin = toile.getContext('2d', { willReadFrequently: true })!
    // Case par case, chacune découpée d'abord : agrandir (les reliefs sont deux fois plus petits) mélange sinon le bord de deux cases
    // voisines, même avec un rectangle de départ, et le ciel en garde une rayure.
    const [l, h] = [image.width / colonnes, image.height / rangees]
    for (let y = 0; y < rangees; y++) for (let x = 0; x < colonnes; x++) dessin.drawImage(await createImageBitmap(image, x * l, y * h, l, h), x * N, y * N, N, N)
    return dessin.getImageData(0, 0, large, haut).data
  }
  const [couleurs, reliefs] = await Promise.all([pixels(urlCouches, 1, MASQUES), pixels(urlReliefs, 2, Math.ceil((MASQUES + 3) / 2))])
  const etage = N * N * 4
  const donnees = new Uint8Array(etage * (MASQUES + 1))
  donnees.set(couleurs)
  // La case (rang) des reliefs : deux colonnes, de haut en bas.
  const gris = (rang: number, x: number, y: number) => reliefs[((Math.floor(rang / 2) * N + y) * N * 2 + (rang % 2) * N + x) * 4]!
  for (let y = 0, i = 0; y < N; y++)
    for (let x = 0; x < N; x++, i += 4) {
      for (let c = 0; c < MASQUES; c++) donnees[c * etage + i + 3] = gris(c, x, y)
      for (let k = 0; k < 3; k++) donnees[MASQUES * etage + i + k] = gris(MASQUES + k, x, y)
    }
  const texture = new THREE.DataArrayTexture(donnees, N, N, MASQUES + 1)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = anisotropie
  texture.needsUpdate = true
  return { couches: texture, moyennes: moyennes as Record<string, number[]> }
}

/** Une image cuite par Blender : la lumière du quartier, ou les creux d'une arme ou d'un corps. */
export async function chargerLumiere(url: string) {
  const t = await new THREE.TextureLoader().loadAsync(url)
  t.colorSpace = THREE.SRGBColorSpace
  t.flipY = false
  t.anisotropy = 4
  // Pas d'image réduite : elle mélangerait les rectangles voisins, et l'image n'est presque jamais plus fine que l'écran.
  t.generateMipmaps = false
  t.minFilter = THREE.LinearFilter
  return t
}

/** La lumière des lieux, pour ce qui bouge. grille : `sondes` de quartier.json. */
export const chargerSondes = async (url: string, grille: Omit<Sondes, 'image'>): Promise<Sondes> => ({ ...grille, image: await chargerLumiere(url) })
