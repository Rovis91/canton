// D'un niveau au suivant, dans le jeu construit : la victoire, « Continuer », l'équipement gardé, l'entrée dans le village, l'achat au bateau, le fusil gagné, le temple, sa hallebarde et sa fin.
//   npm run essai:passage -- [dossier de captures]
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { attendre, ouvrir } from './chrome.mjs'

const captures = process.argv[2]
const { cmd, dire, exceptions, fermer } = await ouvrir(undefined, 4199)
try {
  const photo = async (nom) => captures && writeFile(join(captures, `passage-${nom}.jpg`), Buffer.from((await cmd('Page.captureScreenshot', { format: 'jpeg', quality: 88 })).result.data, 'base64'))
  const jusqua = async (expression, quoi, essais = 300) => {
    for (let i = 0; i < essais; i++) { if (await dire(expression).catch(() => false)) return; await attendre(150) }
    await photo('bloque')
    throw Error(`jamais : ${quoi}`)
  }
  const touche = async (code, key, windowsVirtualKeyCode) => {
    for (const type of ['keyDown', 'keyUp']) await cmd('Input.dispatchKeyEvent', { type, code, key, windowsVirtualKeyCode, ...(type === 'keyDown' && key.length === 1 && { text: key }) })
    await attendre(120)
  }
  const entree = () => touche('Enter', '\r', 13)
  const pret = `document.querySelector('.menu button')?.getAttribute('aria-disabled') === 'false'`
  const lignes = () => dire(`[...document.querySelectorAll('.menu button b')].map((b) => b.firstChild.textContent)`)

  await jusqua(pret, 'le premier niveau est prêt')
  await entree()
  for (let i = 0; i < 60 && (await dire('canton.ouverture !== null')); i++) await touche('Space', ' ', 32)
  // La partie gagnée d'un coup : l'essai porte sur le passage, pas sur les seize vagues (outils et tests les jouent).
  await dire(`Object.assign(canton.etat, { argent: 1234, arme: { ...canton.etat.arme, portees: [{ nom: 'chasse', balles: 1, reserve: 9 }] }, kitsMine: 3, vie: 12, victoire: true, finie: true })`)
  await jusqua(`document.querySelector('.scene.fin')`, 'l’écran de fin')
  assert.equal((await lignes())[0], 'Continuer')
  assert.match(await dire(`document.querySelector('.scene.fin').textContent`), /te suit/)
  await photo('fin-1')
  await attendre(1300)
  await entree()
  await jusqua(`location.search.includes('niveau=2') && ${pret}`, 'le second niveau est prêt')
  await photo('accueil-2')
  await entree()
  await jusqua('canton.etat.pas > 5', 'le second niveau commence')
  assert.ok(Number(await dire(`getComputedStyle(document.querySelector('#noir')).opacity`)) > 0.2, 'on sort du tunnel sans fondu')
  assert.deepEqual(await dire(`[canton.etat.argent, canton.etat.kitsMine, canton.etat.vie > 90]`), [500, 3, true], "l’équipement n’a pas suivi, ou l’argent dépasse ce qu’on emporte")
  await jusqua('canton.etat.lagune.compagnon.etape === "encercle" && canton.etat.pas > 200', 'le compagnon est encerclé')
  await photo('village')

  // Au bateau : la partie ne nous y téléporte pas, on prête sa liste à l'écran.
  await dire(`{ const articles = ['chasse','assaut','sulfateuse','munitions','grenades','cocktails','soins','armure','mainsSures','cuirEpais','bricoleur','kit','kitMur','kitTourelle','kitMine','kitBarbele'].map((nom, i) => ({ nom, prix: 200 + 100 * i, etat: i === 1 ? 'possede' : 'disponible', inscrits: 0, somme: 0 })); Object.defineProperty(canton.etat, 'liste', { get: () => ({ point: 'ravitailleur', total: 0, reste: 1234, articles }), set() {}, configurable: true }) }`)
  await attendre(200)
  assert.match(await dire(`document.querySelector('.invite').textContent`), /bateau/)
  await touche('KeyE', 'e', 69)
  await touche('ArrowDown', 'ArrowDown', 40)
  await touche('ArrowDown', 'ArrowDown', 40)
  assert.match(await dire(`document.querySelector('.scene.commande .envoyer').textContent`), /Acheter/)
  await photo('bateau')
  await touche('KeyE', 'e', 69)
  await dire('delete canton.etat.liste')

  // Gagné, le compagnon vivant : on emporte son fusil au temple.
  await dire(`Object.assign(canton.etat.lagune.compagnon, { etape: 'suit' }); Object.assign(canton.etat, { liste: null, victoire: true, finie: true })`)
  await jusqua(`document.querySelector('.scene.fin')`, 'la fin du village')
  assert.match(await dire(`document.querySelector('.scene.fin').textContent`), /Son fusil aussi/)
  assert.equal((await lignes())[0], 'Continuer')
  await photo('fin-2')
  await attendre(1300)
  await entree()
  await jusqua(`location.search.includes('niveau=3') && ${pret}`, 'le troisième niveau est prêt')
  await photo('accueil-3')
  await entree()
  await jusqua('canton.etat.pas > 5', 'le troisième niveau commence')
  assert.ok(await dire(`canton.etat.arme.portees.some((p) => p.nom === 'precision')`), 'le fusil gagné n’est pas là')
  await touche('Digit2', '2', 50)
  await attendre(1200)
  await dire(`document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 2 }))`)
  await attendre(1500)
  await photo('lunette')
  await dire(`document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 2 }))`)

  // La place est celle du joueur (`Personnel`), que l'état ne fait que relire : c'est en l'écrivant qu'on trouve à qui elle est.
  // La hallebarde : on l'y place, l'invite la propose, la touche la prend.
  await dire(`{ const la = { x: 39.2, z: 169.4, pieds: 4.2, auSol: true, yeux: 1.65 }; let lui; const vrai = Object.assign; Object.assign = (a, ...b) => vrai((lui = a), ...b); canton.etat.joueur = la; Object.assign = vrai; Object.defineProperty(lui, 'joueur', { get: () => la, set() {}, configurable: true, enumerable: true }); Object.assign(canton.vue, { lacet: Math.PI / 2, tangage: -0.1 }) }`)
  await jusqua(`/hallebarde/.test(document.querySelector('.invite').textContent)`, 'la hallebarde se propose')
  await photo('temple')
  await touche('KeyE', 'e', 69)
  await jusqua('canton.etat.sanctuaire.hallebarde', 'la hallebarde se prend')
  await dire(`Object.assign(canton.etat, { victoire: true, finie: true })`)
  await jusqua(`document.querySelector('.scene.fin')`, 'la fin du temple')
  assert.match(await dire(`document.querySelector('.scene.fin').textContent`), /Le jour se lève/)
  assert.equal((await lignes())[0], 'Rejouer')
  await photo('fin-3')
  assert.deepEqual(exceptions, [])
  console.log('Du premier niveau au troisième : tout suit.')
} finally {
  await fermer()
}
