// Une image du jeu depuis un endroit donné, dans un Chrome sans fenêtre.
//   npm run photo -- <x,z[,hauteur de l'œil[,cap[,inclinaison]]]> …
// NIVEAU=2 : au village flottant ; NIVEAU=3 : au temple.  FAIRE='…' : du code joué dans la page avant les images, pour montrer un état.
// INTERFACE=1 : avec tout ce que l'écran affiche en jeu.
// Hauteur en mètres depuis le sol de la rue (1,65 par défaut), cap et inclinaison en degrés (cap 0 : vers les z décroissants).
// Les images vont dans `photos/`, ignoré par git.
import { mkdir, writeFile } from 'node:fs/promises'
import { attendre, ouvrir } from './chrome.mjs'

const lieux = process.argv.slice(2).map((a) => {
  const [x, z, haut = 1.65, cap = 0, pente = 0] = a.split(',').map(Number)
  if (![x, z, haut, cap, pente].every(Number.isFinite)) throw Error(`lieu illisible : « ${a} » (x,z[,hauteur[,cap[,inclinaison]]])`)
  return { a, x, z, haut, cap, pente }
})
if (!lieux.length) throw Error('attendu : npm run photo -- <x,z[,hauteur[,cap[,inclinaison]]]> …')

const { cmd, dire, fermer } = await ouvrir(undefined, 4198)
try {
  const jusqua = async (expression, quoi) => {
    for (let i = 0; i < 200; i++) { if (await dire(expression).catch(() => false)) return; await attendre(150) }
    throw Error(`jamais : ${quoi}`)
  }
  const touche = async (code, key, windowsVirtualKeyCode) => {
    for (const type of ['keyDown', 'keyUp']) await cmd('Input.dispatchKeyEvent', { type, code, key, windowsVirtualKeyCode, ...(type === 'keyDown' && { text: key === 'Enter' ? '\r' : key }) })
    await attendre(100)
  }
  await jusqua(`document.querySelector('.menu button').getAttribute('aria-disabled') === 'false'`, 'le jeu est prêt')
  await touche('Enter', 'Enter', 13)
  for (let i = 0; i < 60 && (await dire('canton.ouverture !== null')); i++) await touche('Space', ' ', 32)
  await jusqua('canton.ouverture === null', 'la partie commence')
  // Rien que le décor : ni interface, ni arcs.
  if (!process.env.INTERFACE) await dire(`document.head.insertAdjacentHTML('beforeend', '<style>body *:not(canvas) { visibility: hidden !important }</style>')`)
  if (process.env.FAIRE) await dire(process.env.FAIRE)
  await mkdir('photos', { recursive: true })
  for (const { a, x, z, haut, cap, pente } of lieux) {
    await dire(`{ const la = { x: ${x}, z: ${z}, pieds: ${haut - 1.65}, auSol: true, yeux: 1.65 }; Object.defineProperty(canton.etat, 'joueur', { get: () => la, set() {}, configurable: true, enumerable: true }); Object.assign(canton.vue, { lacet: ${(cap * Math.PI) / 180}, tangage: ${(pente * Math.PI) / 180} }) }`)
    await attendre(2500) // le temps que l'œil s'habitue et que les reflets soient repris
    const chemin = `photos/${a.replaceAll(',', '_')}.jpg`
    await writeFile(chemin, Buffer.from((await cmd('Page.captureScreenshot', { format: 'jpeg', quality: 88 })).result.data, 'base64'))
    console.log(chemin)
  }
} finally {
  await fermer()
}
