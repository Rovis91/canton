// Rejoue dans le jeu construit les défauts trouvés à la relecture de l'interface. Une minute environ, dans un Chrome sans fenêtre.
//   npm run essai                                    construit le jeu à part, le sert, l'essaie, ferme tout
//   npm run essai -- <adresse> [dossier de captures]  sur un jeu déjà servi
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { RECETTES } from '../../src/partie/achats.ts'
import { XIGUAN } from '../../src/partie/xiguan.ts'
import { attendre, ouvrir } from './chrome.mjs'

const [, , adresseDonnee, captures] = process.argv
process.env.ACCUEIL = '1'
const { cmd, dire, exceptions, fermer } = await ouvrir(adresseDonnee)
try {
  const TOUCHES = { Enter: ['\r', 13], Space: [' ', 32], ArrowUp: ['ArrowUp', 38], ArrowDown: ['ArrowDown', 40], KeyE: ['e', 69], KeyB: ['b', 66], KeyF: ['f', 70], KeyX: ['x', 88], KeyH: ['h', 72], Escape: ['Escape', 27] }
  const cle = (type, code, autoRepeat = false) => cmd('Input.dispatchKeyEvent', { type, code, key: TOUCHES[code][0], windowsVirtualKeyCode: TOUCHES[code][1], autoRepeat, ...(type === 'keyDown' && TOUCHES[code][0].length === 1 ? { text: TOUCHES[code][0] } : {}) })
  const touche = async (code) => { await cle('keyDown', code); await cle('keyUp', code); await attendre(90) }
  const souris = (type, quoi) => dire(`document.dispatchEvent(new MouseEvent('${type}', { bubbles: true, ${quoi} }))`)
  /** Un vrai geste de souris au milieu de cet élément : `boutons` à presser, aucun pour un simple passage. */
  const surElement = async (selecteur, ...boutons) => {
    await jusqua(`document.querySelector(${JSON.stringify(selecteur)})`, selecteur, 20)
    const [x, y] = await dire(`(() => { const r = document.querySelector(${JSON.stringify(selecteur)}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })()`)
    await cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
    for (const button of boutons) for (const type of ['mousePressed', 'mouseReleased']) await cmd('Input.dispatchMouseEvent', { type, x, y, button, clickCount: 1 })
    await attendre(90)
  }
  const jusqua = async (expression, quoi, essais = 200) => {
    for (let i = 0; i < essais; i++) { if (await dire(expression).catch(() => false)) return; await attendre(150) }
    await photo('bloque')
    throw Error(`jamais : ${quoi}`)
  }
  const photo = async (nom) => captures && writeFile(join(captures, `${nom}.jpg`), Buffer.from((await cmd('Page.captureScreenshot', { format: 'jpeg', quality: 88 })).result.data, 'base64'))

  /** La part des points de ce cadre de l'écran dont le vert passe le test. */
  const partDesPoints = async ([g, t, l, h], test) => {
    const png = (await cmd('Page.captureScreenshot', { format: 'png' })).result.data
    return dire(`(async () => { const i = new Image(); i.src = 'data:image/png;base64,${png}'; await i.decode(); const x = new OffscreenCanvas(i.width, i.height).getContext('2d'); x.drawImage(i, 0, 0); const p = x.getImageData(${g}, ${t}, ${l}, ${h}).data; let n = 0; for (let k = 1; k < p.length; k += 4) n += p[k] ${test}; return n / (p.length / 4) })()`)
  }

  await jusqua(`document.querySelector('.menu button').getAttribute('aria-disabled') === 'false'`, 'le jeu est prêt')
  await jusqua(`[...document.querySelectorAll('.scene img')].every((i) => i.complete && i.naturalWidth)`, 'les images de l’accueil sont là', 40)

  // À toute forme de fenêtre, le titre et le menu tiennent à l'écran, sur le noir de la planche et jamais sur la gravure.
  const taille = (width, height) => cmd('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
  for (const [l, h] of [[1366, 768], [1280, 800], [1024, 768], [1720, 720]]) {
    await taille(l, h)
    await attendre(300)
    await photo(`accueil-${l}x${h}`)
    const cadres = await dire(`[...document.querySelectorAll('.titre, .accueil h1, .menu button, .cachet')].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom] })`)
    assert.ok(cadres.length === 9 && cadres.every(([g, t, d, b]) => g >= 0 && t >= 0 && d <= l && b <= h), `accueil hors de l’écran en ${l} × ${h} : ${JSON.stringify(cadres)}`)
    await dire(`document.querySelector('.scene .cote').style.visibility = 'hidden'`)
    const [g, t, d, b] = [0, 1, 2, 3].map((i) => Math[i < 2 ? 'min' : 'max'](...cadres.map((c) => c[i])))
    const clair = await partDesPoints([g, t, d - g, b - t], '> 90')
    await dire(`document.querySelector('.scene .cote').style.visibility = ''`)
    assert.ok(clair < 0.001, `la gravure passe sous le menu en ${l} × ${h} : ${(clair * 100).toFixed(2)} %`)
  }
  await cmd('Emulation.clearDeviceMetricsOverride')
  await attendre(300)

  // Un écran s'ouvre sous une souris qui ne bouge plus : la ligne choisie reste la sienne. Dès qu'elle bouge, elle choisit.
  const ligne = `document.querySelector('.menu .ici').textContent`
  const pointer = async (texte, clic) => {
    const [x, y] = await dire(`(() => { const r = [...document.querySelectorAll('.menu button')].find((b) => b.textContent.includes('${texte}')).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })()`)
    for (const type of ['mouseMoved', ...(clic ? ['mousePressed', 'mouseReleased'] : [])]) await cmd('Input.dispatchMouseEvent', { type, x, y, ...(type === 'mouseMoved' ? {} : { button: 'left', clickCount: 1 }) })
    await attendre(600)
  }
  await pointer('Réglages', true)
  assert.match(await dire(ligne), /Volume/, 'la souris immobile a changé la ligne des réglages')
  await pointer('Retour', true)
  assert.match(await dire(ligne), /Réglages/, 'la souris immobile a changé la ligne de l’accueil')
  await pointer('Les touches', true)
  await photo('touches')
  assert.ok(await dire(`document.querySelector('.touches li:last-child').getBoundingClientRect().bottom <= document.querySelector('.menu button').getBoundingClientRect().top + 8`), 'la liste des touches passe sous « Retour »')
  await pointer('Retour', true)
  await pointer('Jouer')
  assert.match(await dire(ligne), /Jouer/, 'la souris ne choisit plus')

  // Le niveau se choisit sans rien charger ; « Jouer » montre qu'il se prépare.
  await pointer('Niveau', true)
  assert.match(await dire(ligne), /village flottant/, 'le second niveau ne se choisit pas')
  assert.match(await dire(`document.querySelector('.planche').src`), /planche-village/, 'l’image ne suit pas le niveau')
  await photo('accueil-village')
  await pointer('Niveau', true)
  assert.match(await dire(ligne), /Le temple/, 'le troisième niveau ne se choisit pas')
  assert.match(await dire(`document.querySelector('.planche').src`), /planche-temple/, 'l’image ne suit pas le niveau')
  await photo('accueil-temple')
  // Le milieu de la ligne tombe ici sur « ‹ ».
  await dire(`document.querySelector('.menu .ici [data-sens="1"]').click()`)
  assert.match(await dire(ligne), /Le quartier/, 'le choix du niveau ne revient pas au premier')
  assert.equal(await dire(`performance.getEntriesByType('resource').map((r) => r.name).filter((n) => /\.glb|lumiere/.test(n)).join()`), '', 'un niveau se charge avant d’être choisi')
  await pointer('Jouer', true)
  await jusqua(`document.querySelector('.scene.chargement')`, 'l’écran de chargement', 10)
  await jusqua(`document.querySelector('.menu button').getAttribute('aria-disabled') === 'false'`, 'le niveau est prêt')

  // L'arrivée au câble laisse loin de la grue ; « Recommencer », ensuite, met à son pied.
  await touche('Enter')
  let vus = 0
  for (let i = 0; i < 60 && (await dire('canton.ouverture !== null')); i++) {
    await attendre(250)
    if ((await dire(`canton.ouverture?.etape === 'cable'`)) && !vus++) {
      // Ni barre, ni attache, ni câble en noir uni devant le ciel (porteur, 2026-12-26 et 27).
      const sombre = await dire('[innerWidth, innerHeight]').then(([l, h]) => partDesPoints([l * 0.3, 0, l * 0.4, h * 0.15].map(Math.round), '< 60'))
      await photo('descente')
      assert.ok(sombre < 0.005, `un dessin sombre en haut de l’écran pendant la descente : ${(sombre * 100).toFixed(1)} %`)
    }
    await touche('Space')
  }
  await attendre(200)
  assert.ok(vus, 'la descente n’a pas été vue')
  const message = `document.querySelector('.message').textContent`
  const consigne = 'Frappe la cloche, à l’est du quai'
  await jusqua(`${message} === '${consigne}' && !document.querySelector('.hud').hidden`, 'l’envoi vers la cloche, dès l’arrivée', 5)
  await photo('ciel')
  await dire('document.exitPointerLock()')
  await jusqua(`!document.querySelector('.scene').hidden && document.querySelector('.menu button')?.textContent.includes('Reprendre')`, 'la pause s’ouvre')
  await touche('ArrowUp')
  await touche('Enter')
  await attendre(1500)
  await jusqua(`document.querySelector('.menu button')?.getAttribute('aria-disabled') === 'false'`, 'la partie neuve est prête')
  await touche('Enter')
  await jusqua(`canton.etat.liste?.point === 'panier'`, 'au pied de la grue')

  // Les mains vides, rien à compter ; puis le pistolet, comme s'il l'avait trouvé.
  assert.deepEqual(await dire(`[document.querySelector('.balles').children.length, document.querySelector('[data-c="chargeur"]').textContent.trim()]`), [0, ''], 'sans arme, des balles se comptent')
  await photo('mains-vides')
  await dire(`canton.etat.arme.portees.push({ nom: 'pistolet', balles: 8, reserve: 72 })`)
  // Le chargeur le plus plein tient dans l'écran, à gauche de son compte.
  await dire(`canton.etat.arme.portees[1] = { ...canton.etat.arme.portees[0], nom: 'sulfateuse', balles: 60, reserve: 180 }; canton.etat.arme.enMain = 1`)
  await jusqua(`document.querySelector('.balles').children.length === 60`, 'les soixante cartouches', 10)
  await photo('sulfateuse')
  const [basDesBalles, finDesBalles, debutDuCompte] = await dire(`(() => { const b = document.querySelector('.balles').getBoundingClientRect(), t = document.createRange(); t.selectNodeContents(document.querySelector('[data-c="chargeur"]')); return [b.bottom, b.right, t.getBoundingClientRect().left] })()`)
  assert.ok(basDesBalles < await dire(`document.querySelector('.coin.droit > .use').getBoundingClientRect().bottom`) && finDesBalles < debutDuCompte, `les cartouches débordent : ${basDesBalles}, ${finDesBalles}, ${debutDuCompte}`)
  await dire('canton.etat.arme.enMain = 0; canton.etat.arme.portees.length = 1')
  await attendre(200)

  // Un kit en main prend la place des balles, et la rend.
  const coin = `[!!document.querySelector('.balles.kit'), document.querySelector('.balles').children.length, document.querySelector('[data-c="chargeur"]').textContent.trim()]`
  const arme = await dire(coin)
  assert.equal(arme[0], false)
  await dire('canton.etat.kits = 2; canton.etat.kitsMur = 3; canton.etat.kitsTourelle = 1; canton.etat.kitsMine = 6; canton.etat.kitsBarbele = 5')
  await touche('KeyB')
  await attendre(200)
  assert.deepEqual(await dire(coin), [true, 1, '2'], 'le kit en main ne se voit pas')
  await photo('kit')
  // Échap range la pièce en main sans quitter la partie ; un second ouvre le menu (porteur, 2026-12-31).
  await dire('document.exitPointerLock()')
  await attendre(400)
  assert.deepEqual(await dire(`[document.querySelector('.scene').hidden, !!document.querySelector('.balles.kit')]`), [true, false], 'Échap sur une pièce en main n’a pas rendu la partie')
  await touche('Escape')
  await jusqua(`document.querySelector('.menu button')?.textContent.includes('Reprendre')`, 'le second Échap ouvre le menu', 10)
  await touche('Enter')
  await jusqua(`document.querySelector('.scene').hidden`, 'la partie reprend', 10)
  await touche('KeyB')
  await attendre(200)
  const signe = `document.querySelector('.balles').innerHTML`
  const signes = [await dire(signe)]
  await touche('KeyB')
  await attendre(200)
  assert.deepEqual(await dire(coin), [true, 1, '3'], 'le kit de mur en main ne se voit pas')
  signes.push(await dire(signe))
  assert.match(await dire(`document.querySelector('.avoirs').innerHTML`), /Kits de barricade : 2.*Kits de mur : 3/)
  await photo('mur')
  await dire('canton.etat.kitsMur = 4')
  await attendre(100)
  assert.match(await dire(`document.querySelector('.avoirs').innerHTML`), /Kits de mur : 4.*Kits de tourelle : 1/)
  await touche('KeyB')
  await attendre(200)
  assert.deepEqual(await dire(coin), [true, 1, '1'], 'le kit de tourelle en main ne se voit pas')
  signes.push(await dire(signe))
  await photo('tourelle')
  await touche('KeyB')
  await attendre(200)
  assert.deepEqual(await dire(coin), [true, 1, '6'], 'la mine en main ne se voit pas')
  signes.push(await dire(signe))
  await photo('mine')
  await touche('KeyB')
  await attendre(200)
  assert.deepEqual(await dire(coin), [true, 1, '5'], 'les barbelés en main ne se voient pas')
  signes.push(await dire(signe))
  assert.equal(new Set(signes).size, 5, 'deux kits ont le même signe en main')
  assert.deepEqual(await dire(`[...document.querySelectorAll('.avoirs .kits svg')].slice(0, 5).map((s) => s.outerHTML)`), signes, 'un kit n’a pas le même signe en poche et en main')
  await photo('barbele')
  await touche('KeyB')
  await attendre(200)
  assert.deepEqual(await dire(coin), arme, 'l’arme ne revient pas')

  // H lance un cocktail : son feu se voit au sol.
  await touche('KeyH')
  await jusqua('canton.etat.feux.length === 1', 'le feu du cocktail')
  assert.equal(await dire('canton.etat.reserveDeCocktails'), 1)
  await attendre(300)
  await photo('feu')

  await dire('canton.etat.argent = 8000')
  await touche('KeyE')
  // Espace tenue en ouvrant le papier ne paie pas, Entrée non plus, ni le clic de molette ; un appui sur Espace, si.
  await surElement('[data-rang="0"]', 'left')
  await cle('keyDown', 'Space', true)
  await touche('Enter')
  await surElement('[data-rang="0"]', 'middle')
  await attendre(200)
  assert.equal(await dire('canton.etat.panier.enRoute.length'), 0, 'la commande est partie sans un appui sur Espace')
  // La molette descend et remonte, le clic droit enlève.
  const choisie = `[...document.querySelectorAll('.liste li:not(.section)')].findIndex((l) => l.classList.contains('ici'))`
  await dire(`document.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: 100 }))`)
  await jusqua(`${choisie} === 1`, 'la molette descend', 10)
  await dire(`document.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: -100 }))`)
  await jusqua(`${choisie} === 0`, 'la molette remonte', 10)
  await surElement('[data-rang="0"]', 'right')
  await jusqua('canton.etat.liste.total === 0', 'le clic droit enlève', 10)
  // La ligne sous le curseur est choisie ; à côté du papier, un clic ne fait rien.
  await surElement('[data-rang="9"]')
  await jusqua(`${choisie} === 9`, 'la souris choisit la ligne', 10)
  await surElement('.ticket h3', 'left')
  assert.equal(await dire('canton.etat.liste.total'), 0, 'un clic hors de la liste a coché')
  await surElement('[data-rang="4"]', 'left')
  await jusqua('canton.etat.panier.ticket.length === 1', 'le clic coche la ligne visée', 10)
  await photo('commande')
  await surElement('[data-rang="4"]', 'right')
  await jusqua('canton.etat.liste.total === 0', 'le clic droit enlève la ligne visée', 10)
  // Échap referme la commande et rien d'autre : la partie reprend, sans pause, même tenue un moment.
  await cle('keyDown', 'Escape')
  await attendre(250)
  await cle('keyUp', 'Escape')
  await attendre(400)
  assert.deepEqual(await dire(`[document.querySelector('.scene').hidden, !!document.pointerLockElement, document.querySelector('.hud').hidden]`), [true, true, false], 'Échap n’a pas rendu la partie')
  // Quitter la fenêtre, la commande ouverte : la pause.
  await touche('KeyE')
  await jusqua(`document.querySelector('[data-rang]')`, 'la commande s’ouvre', 20)
  await dire(`dispatchEvent(new Event('blur'))`)
  await jusqua(`document.querySelector('.scene.pause')`, 'la fenêtre quittée met en pause', 10)
  await attendre(300)
  await dire(`document.querySelector('.menu button').click()`)
  await jusqua(`document.querySelector('.scene').hidden`, 'la partie reprend', 20)
  await attendre(300)
  await touche('KeyE')
  await surElement('[data-rang="0"]', 'left')
  await cle('keyDown', 'Space')
  await jusqua('canton.etat.panier.enRoute.length', 'cocher puis payer aussitôt paie', 20)
  assert.deepEqual(await dire('[...canton.etat.panier.enRoute]'), ['chasse'])
  await jusqua(`document.querySelector('.scene').hidden`, 'la commande se referme dès qu’elle est payée', 5)
  // Espace encore tenue : elle a payé, elle ne fait pas sauter.
  for (let i = 0; i < 6; i++) { await cle('keyDown', 'Space', true); await attendre(80); assert.ok(await dire('canton.etat.joueur.auSol'), 'payer fait sauter') }
  await cle('keyUp', 'Space')
  assert.match(await dire(`document.querySelector('.message').textContent`), /Commande partie/)
  await touche('KeyE')
  await jusqua(`document.querySelector('[data-rang]')`, 'la commande se rouvre', 20)
  assert.match(await dire(`document.querySelector('.liste li:not(.section)').textContent`), /déjà payé/)
  for (let i = 0; i < 12; i++) { await surElement(`[data-rang="${i + 1}"]`, 'left') }
  await attendre(200)
  const { fin, largeur, lignes, bas } = await dire(`(() => { const t = document.querySelector('.ticket'), s = t.querySelector('.total span:last-child'); return { fin: s.offsetLeft + s.offsetWidth, largeur: t.clientWidth, lignes: t.querySelectorAll('li').length, bas: t.querySelector('.avis').offsetTop + 2 * 36 + (12 - t.querySelectorAll('li').length) * t.querySelector('li').offsetHeight } })()`)
  assert.ok(lignes > 5 && fin <= largeur, `total rogné : ${fin} pour ${largeur}, ${lignes} lignes`)
  // Le cadre imprimé finit à 744, le ticket commence à 62 : douze articles et un avis de deux lignes y tiennent.
  assert.ok(lignes >= 10 && bas <= 682, `ticket trop long : ${bas} pour 682, ${lignes} lignes`)
  // Les quatre sections et tous les articles se voient d'un coup, sans défiler ; aucune ligne ne déborde sur sa voisine.
  const papier = await dire(`(() => { const l = document.querySelector('.liste'), o = l.querySelector('ol'); return { sections: [...l.querySelectorAll('.section b')].map((b) => b.textContent), articles: l.querySelectorAll('li:not(.section)').length, trop: Math.max(0, o.offsetHeight - l.clientHeight), larges: [...l.querySelectorAll('strong')].filter((s) => s.scrollWidth > s.clientWidth).map((s) => s.textContent) } })()`)
  assert.deepEqual(papier, { sections: ['Armes', 'Soins', 'Atouts', 'À construire'], articles: 16, trop: 0, larges: [] })
  // Le trait qui entoure suit la ligne choisie, ici la dernière.
  await attendre(300)
  const ecart = await dire(`(() => { const [a, b] = ['.tour', '.liste .ici'].map((s) => document.querySelector(s).getBoundingClientRect()); return Math.abs(a.top + a.height / 2 - b.top - b.height / 2) })()`)
  assert.ok(ecart < 6, `le trait n’entoure pas la ligne choisie : ${ecart}`)
  await photo('ticket')
  // Rien n'annonce la vague : elle attend la cloche. Le compte de la partie, même presque fini, ne se lit nulle part.
  await dire('canton.etat.compteARebours = 400')
  await attendre(200)
  assert.doesNotMatch(await dire(`document.querySelector('.avis').textContent`), /vague arrive/)
  await touche('KeyE')
  await jusqua(`${message} === '${consigne}'`, 'la consigne revient', 40)

  // Un tas de matériaux : l'invite le nomme, un appui sur E le ramasse et lui seul.
  const tasAvant = await dire(`(() => { const t = canton.etat.materiaux.find((t) => !t.lot), la = { x: t.x, z: t.z, pieds: t.pieds, auSol: true, yeux: 1.65 }; Object.defineProperty(canton.etat, 'joueur', { get: () => la, set() {}, configurable: true, enumerable: true }); return { sorte: t.sorte, combien: canton.etat.materiaux.length } })()`)
  await jusqua(`document.querySelector('.invite').textContent === 'E : ramasser ${{ bois: 'du bois', ferraille: 'de la ferraille', poudre: 'de la poudre' }[tasAvant.sorte]}'`, 'l’invite d’un tas', 10)
  await photo('tas')
  await touche('KeyE')
  await jusqua(`canton.etat.poches.${tasAvant.sorte} === 1 && canton.etat.materiaux.length === ${tasAvant.combien - 1}`, 'E ramasse le tas', 10)

  // Une caisse scellée : E tenue l'ouvre sans rien prendre, l'invite dit ce qu'elle contient, un nouvel appui le prend.
  const caisse = `canton.etat.caisses[0]`
  await dire(`{ const c = ${caisse}, { centre: [x, y, z], taille, lacet = 0 } = c.volume, la = { x: x + Math.sin(lacet) * (taille[2] / 2 + 0.9), z: z + Math.cos(lacet) * (taille[2] / 2 + 0.9), pieds: y - taille[1] / 2, auSol: true, yeux: 1.65 }; canton.etat.materiaux = canton.etat.materiaux.filter((t) => Math.hypot(t.x - la.x, t.z - la.z) > 3); Object.defineProperty(canton.etat, 'joueur', { get: () => la, set() {}, configurable: true, enumerable: true }); c.contenu = 'grenades'; c.reste = 1; canton.etat.reserveDeGrenades = 0 }`)
  await jusqua(`document.querySelector('.invite').textContent === 'E tenue : ouvrir la caisse'`, 'l’invite de la caisse')
  await cle('keyDown', 'KeyE')
  await jusqua(`${caisse}.ouverte`, 'E tenue ouvre la caisse')
  await attendre(300)
  await cle('keyUp', 'KeyE')
  await attendre(500)
  assert.deepEqual(await dire(`[${caisse}.reste, canton.etat.reserveDeGrenades]`), [1, 0], 'ouvrir a pris le contenu')
  await jusqua(`document.querySelector('.invite').textContent === 'E : prendre la grenade'`, 'l’invite du contenu')
  await photo('caisse')
  await touche('KeyE')
  await jusqua(`${caisse}.reste === 0 && canton.etat.reserveDeGrenades === 1`, 'E prend le contenu')

  // L'atelier : le joueur y est mis, de quoi faire deux murs et une unité de reste ; un clic fabrique, l'objet est en main.
  const { x: ax, z: az } = XIGUAN.atelier.carre
  const mur = RECETTES.kitMur
  await dire(`{ const la = { x: ${(ax[0] + ax[1]) / 2}, z: ${(az[0] + az[1]) / 2}, pieds: 0, auSol: true, yeux: 1.65 }; Object.defineProperty(canton.etat, 'joueur', { get: () => la, set() {}, configurable: true, enumerable: true }); Object.assign(canton.etat.poches, { bois: ${2 * mur.bois + 1}, ferraille: ${2 * mur.ferraille + 1}, poudre: 4 }) }`)
  await jusqua(`document.querySelector('.invite').textContent === 'E : fabriquer'`, 'l’invite de l’atelier', 10)
  assert.match(await dire(`document.querySelector('.poches').innerHTML`), RegExp(`Bois : ${2 * mur.bois + 1}.*Ferraille : ${2 * mur.ferraille + 1}.*Poudre : 4`))
  await photo('poches')
  // Un tas au pied de l'établi : le premier appui le ramasse sans rien ouvrir, le second ouvre l'atelier.
  await dire(`canton.etat.materiaux.push({ nom: 'essai', sorte: 'bois', x: canton.etat.joueur.x, z: canton.etat.joueur.z, pieds: 0 })`)
  await jusqua(`document.querySelector('.invite').textContent === 'E : ramasser du bois'`, 'le tas passe avant l’atelier', 10)
  const boisAvant = await dire('canton.etat.poches.bois')
  await touche('KeyE')
  await jusqua(`canton.etat.poches.bois === ${boisAvant + 1}`, 'E ramasse le tas devant l’atelier', 10)
  assert.ok(await dire(`document.querySelector('.scene').hidden`), 'l’appui qui ramasse a ouvert l’atelier')
  await dire(`canton.etat.poches.bois = ${boisAvant}`)
  await jusqua(`document.querySelector('.invite').textContent === 'E : fabriquer'`, 'l’invite de l’atelier revient', 10)
  const [mursAvant, argentAvant] = await dire('[canton.etat.kitsMur, canton.etat.argent]')
  await touche('KeyE')
  await jusqua(`document.querySelectorAll('.atelier .objets [data-rang]').length === 8`, 'l’atelier s’ouvre', 20)
  await surElement('[data-rang="4"]', 'left')
  await jusqua(`canton.etat.kitsMur === ${mursAvant + 1}`, 'le clic fabrique', 10)
  assert.ok(await dire(`canton.etat.argent === ${argentAvant} && canton.etat.poches.bois === ${mur.bois + 1} && canton.etat.poches.ferraille === ${mur.ferraille + 1}`), 'fabriquer n’a pas pris les matériaux, ou a pris de l’argent')
  await touche('Space')
  await jusqua(`canton.etat.kitsMur === ${mursAvant + 2}`, 'Espace fabrique la ligne choisie', 10)
  await attendre(300)
  const atelier = await dire(`(() => { const boite = (e) => e.getBoundingClientRect(), l = [...document.querySelectorAll('.objets li')]; return { reserves: [...document.querySelectorAll('.reserves li')].map((e) => e.textContent), avis: document.querySelector('.atelier .avis').textContent, vie: !document.querySelector('.hud').hidden, choisie: document.querySelector('.objets .ici strong').firstChild.textContent, larges: l.filter((e) => e.querySelector('strong').scrollWidth > e.querySelector('strong').clientWidth).length, dehors: boite(document.querySelector('.pied')).bottom > boite(document.querySelector('.coin.droit .miroir')).top + 8, manque: l[4].querySelectorAll('.manque').length } })()`)
  assert.deepEqual(atelier, { reserves: ['1Bois', '1Ferraille', '4Poudre'], avis: 'Kit de mur : c’est fait, tu l’as sur toi', vie: true, choisie: 'Kit de mur', larges: 0, dehors: false, manque: 2 })
  await photo('atelier')
  await touche('Escape')
  await jusqua(`document.querySelector('.scene').hidden`, 'l’atelier se referme', 10)

  // Un accès scellé : ce qu'il change se lit avant de l'ouvrir ; E tenue l'ouvre, et les points se comptent davantage.
  const porte = XIGUAN.scelles.porteDeLaCour.volume
  await dire(`{ const la = { x: ${porte.centre[0] + 1}, z: ${porte.centre[2]}, pieds: 0, auSol: true, yeux: 1.65 }; Object.defineProperty(canton.etat, 'joueur', { get: () => la, set() {}, configurable: true, enumerable: true }); canton.vue.lacet = Math.PI / 2 }`)
  await jusqua(`document.querySelector('.invite').textContent === 'E tenue : ouvrir la porte, sans retour — 10 % de goules en plus, plus de points, des matériaux'`, 'l’invite de l’accès scellé', 10)
  await photo('scelle')
  await cle('keyDown', 'KeyE')
  await jusqua(`canton.etat.multiplicateur === 1.25`, 'l’accès s’ouvre', 60)
  await cle('keyUp', 'KeyE')
  await dire('canton.etat.score = 1240')
  await jusqua(`document.querySelector('.points').textContent.replace(/\\s/g, ' ') === '1 240points × 1,25'`, 'les points et leur multiplicateur', 10)
  await photo('points')
  await jusqua(`${message} === '${consigne}'`, 'le message de l’accès s’efface', 60)

  // On meurt en sautant, la touche encore tenue à l'écran de fin.
  // La vague part d'un coup sur la cloche : le joueur y est mis le temps de frapper.
  const { centre: [x, y, z], taille: [, haut] } = XIGUAN.cloche
  const aide = `document.querySelector('.invite').textContent`
  await dire(`{ const ici = { x: ${x}, z: ${z - 4}, pieds: ${y - haut / 2}, auSol: true, yeux: 1.65 }; globalThis.ici = ici; Object.defineProperty(canton.etat, 'joueur', { get: () => ici, set() {}, configurable: true, enumerable: true }); canton.vue.lacet = Math.PI }`)
  await attendre(300)
  assert.deepEqual([await dire(aide), await dire(message)], ['', consigne], 'à quatre mètres de la cloche')
  await dire(`ici.z = ${z - 1.2}`)
  await jusqua(`${aide} === 'F ou tir : frapper'`, 'l’invite devant la cloche', 10)
  await photo('gong')
  // Le dos tourné, F ne le toucherait pas ; en s'éloignant non plus.
  await dire('canton.vue.lacet = 0')
  await jusqua(`${aide} === ''`, 'l’invite s’efface le dos tourné à la cloche', 10)
  await dire(`canton.vue.lacet = Math.PI; ici.z = ${z - 4}`)
  await attendre(300)
  assert.equal(await dire(aide), '', 'l’invite reste en s’éloignant')
  await dire(`ici.z = ${z - 1.2}`)
  await jusqua(`${aide} === 'F ou tir : frapper'`, 'l’invite revient', 10)
  await touche('KeyF')
  await jusqua(`document.querySelector('.annonce b')?.textContent === '1 sur 15'`, 'la cloche lance la vague, annoncée « 1 sur 15 »', 20)
  assert.deepEqual([await dire(aide), await dire(message)], ['', ''], 'la vague partie, ni invite ni phrase, toujours devant la cloche')
  await dire(`Object.defineProperty(canton.etat, 'joueur', { value: canton.etat.joueur, writable: true, configurable: true, enumerable: true })`)
  // Un coup reçu se marque d'un arc rouge, du côté d'où il vient.
  await dire('canton.etat.vie = 1e6')
  await jusqua(`[...document.querySelectorAll('#marques .signal')].some((arc) => arc.checkVisibility())`, 'l’arc d’un ennemi qui arme son coup', 400)
  await photo('signal')
  await jusqua(`[...document.querySelectorAll('#marques .coup')].some((arc) => arc.checkVisibility() && arc.style.opacity > 0.5)`, 'l’arc du coup reçu', 400)
  await photo('coup')
  // L'atelier s'ouvre en pleine vague : la vie, les phrases et les arcs restent à l'écran, la partie continue, et E le referme.
  await dire(`{ const la = { x: ${(ax[0] + ax[1]) / 2}, z: ${(az[0] + az[1]) / 2}, pieds: 0, auSol: true, yeux: 1.65 }; Object.defineProperty(canton.etat, 'joueur', { get: () => la, set() {}, configurable: true, enumerable: true }) }`)
  await jusqua(`canton.etat.moment === 'vague' && ${aide} === 'E : fabriquer'`, 'l’invite de l’atelier pendant la vague', 20)
  await touche('KeyE')
  await jusqua(`document.querySelectorAll('.atelier .objets [data-rang]').length === 8`, 'l’atelier s’ouvre pendant la vague', 20)
  const pasAvant = await dire('canton.etat.pas')
  await attendre(400)
  assert.deepEqual(await dire(`[document.querySelector('.hud').hidden, document.querySelector('#marques').hidden, canton.etat.pas > ${pasAvant}, canton.etat.moment]`), [false, false, true, 'vague'], 'l’atelier ouvert cache ou arrête la partie')
  await photo('atelier-vague')
  // En 16:9, les bandes couvrent la droite du viseur : un arc de ce côté passe devant elles, la phrase du haut reste à côté.
  await taille(1920, 1080)
  await dire(`{ const arc = document.querySelector('#marques .coup').cloneNode(true); arc.id = 'arc-essai'; arc.innerHTML += '<style>#arc-essai { display: block !important; opacity: 1 !important; transform: rotate(90deg) !important; }</style>'; document.querySelector('#marques').append(arc); document.querySelector('.message').textContent ||= 'Ta commande t’attend au pied de la grue' }`)
  await attendre(300)
  await photo('atelier-1920')
  assert.deepEqual(await dire(`{ const rang = (qui) => Number(getComputedStyle(document.querySelector(qui)).zIndex); 
    [rang('#marques') > rang('.interface'), document.querySelector('.message').getBoundingClientRect().right <= document.querySelector('.atelier .objets').getBoundingClientRect().left] }`), [true, true], 'les bandes de l’atelier couvrent l’arc d’un coup ou la phrase du haut')
  await dire(`document.querySelector('#arc-essai').remove()`)
  await cmd('Emulation.clearDeviceMetricsOverride')
  await touche('KeyE')
  await jusqua(`document.querySelector('.scene').hidden`, 'E referme l’atelier', 10)
  assert.equal(await dire(`getComputedStyle(document.querySelector('#marques')).zIndex`), 'auto', 'hors de l’atelier, les arcs passeraient devant la pause')
  // Mourir l'atelier ouvert le referme aussitôt : on voit sa chute, puis l'écran de fin.
  await touche('KeyE')
  await jusqua(`document.querySelector('.atelier .objets [data-rang]')`, 'l’atelier se rouvre', 20)
  await dire('canton.etat.vie = 0')
  await jusqua(`canton.etat.finie && document.querySelector('.scene').hidden`, 'la mort referme l’atelier', 10)
  await dire(`Object.defineProperty(canton.etat, 'joueur', { value: canton.etat.joueur, writable: true, configurable: true, enumerable: true })`)
  const graine = await dire('canton.graine')
  for (let i = 0; i < 3; i++) await touche('Space')
  // La touche reste tenue pendant la chute, l'écran de fin arrive dessous, et on appuie encore.
  for (let i = 0, vu = 0; i < 200 && vu < 8; i++) { await cle('keyDown', 'Space', true); await attendre(80); if (await dire(`!!document.querySelector('.scene.fin')`)) vu++ }
  await cle('keyUp', 'Space')
  await touche('Space')
  await attendre(300)
  assert.equal(await dire(`document.querySelector('.scene').className`), 'scene fin', 'l’écran de fin a sauté')
  assert.equal(await dire('canton.graine'), graine, 'la partie est repartie seule')
  const lu = `document.querySelector('.scene').innerText`
  assert.match(await dire(lu), /Le quartier s’est tu\.[^]*Vague 1 sur 15[^]*1.240 points : nouveau record/)
  assert.ok(await dire(`document.querySelector('.bilan .score').getBoundingClientRect().bottom <= document.querySelector('.menu button').getBoundingClientRect().top + 8`), 'le score passe sous le menu')
  await photo('fin')
  // L'écran de fin ne prend aucune touche pendant 1,2 seconde.
  await attendre(1200)
  await touche('Enter')
  await jusqua(`canton.graine !== ${JSON.stringify(graine)}`, '« Rejouer » relance', 40)

  // La victoire : on la déclare, la porte déjà passée.
  await jusqua(`document.querySelector('.scene').hidden && !canton.etat.finie && canton.etat.pas > 10`, 'la partie relancée')
  await dire('canton.etat.vague = 15; canton.etat.victoire = true; canton.etat.finie = true')
  await jusqua(`document.querySelector('.scene').className === 'scene fin' && !document.querySelector('.scene').hidden`, 'l’écran de victoire', 60)
  assert.match(await dire(lu), /Tu as tenu\.[^]*Vague 15 sur 15[^]*0 points, record : 1.240/)
  assert.doesNotMatch(await dire(lu), /s’est tu/)
  await photo('victoire')
  await attendre(1300)
  await touche('ArrowDown') // « Continuer » d'abord, passage.mjs l'essaie
  await touche('Enter')
  await jusqua('!canton.etat.victoire && canton.etat.vague === 0', '« Rejouer » après une victoire', 40)

  // Une tourelle qu'on change de place : son signe, sans compte. En dernier : debout, elle retarderait la mort jouée plus haut.
  await jusqua(`document.querySelector('.scene').hidden && canton.etat.liste?.point === 'panier'`, 'de retour au pied de la grue')
  await dire('canton.etat.kitsTourelle = 1')
  await touche('KeyB')
  // Regard baissé : posée tout près, elle reste à portée de main sous la visée.
  const pres = `canton.etat.apercu?.refus === null && Math.hypot(canton.etat.apercu.volume.centre[0] - canton.etat.joueur.x, canton.etat.apercu.volume.centre[2] - canton.etat.joueur.z) < 2.2`
  for (let i = 0; i < 40 && !(await dire(pres)); i++) { await souris('mousemove', 'movementY: 12'); await attendre(50) }
  assert.ok(await dire(pres), 'la tourelle ne se pose pas ici')
  await souris('mousedown', 'button: 0')
  await souris('mouseup', 'button: 0')
  await jusqua('canton.etat.kitsTourelle === 0 && !canton.etat.apercu', 'la tourelle est posée', 20)
  await jusqua(`canton.etat.demontage?.sorte === 'tourelle'`, 'X propose de déplacer la tourelle', 20)
  const invite = `document.querySelector('.invite').textContent`
  await jusqua(`${invite} === 'X : changer la tourelle de place'`, 'l’aide dit que X la déplace', 10)
  await touche('KeyX')
  await jusqua('canton.etat.apercu?.deplace', 'X prend la tourelle en main', 20)
  await attendre(200)
  assert.deepEqual(await dire(coin), [true, 1, ''], 'une tourelle déplacée ne compte pas de kit')
  assert.equal(await dire(signe), signes[2], 'une tourelle déplacée n’a pas son signe')
  assert.equal(await dire(invite), 'Clic : poser la tourelle — molette : tourner — B : la laisser où elle est')
  await photo('deplace')
  await touche('KeyB')
  await attendre(200)
  assert.deepEqual(await dire(coin), [false, 0, ''], 'les mains, vides dans une partie neuve, ne le redeviennent pas après un déplacement')

  // Un robot joueur, lui, joue le quartier tout ouvert, pistolet en main.
  // En jeu, la page demande avant de partir : on répond oui dès que la question est posée.
  const adresse = `${await dire('location.origin')}/?robot=coureur`
  const partir = cmd('Page.navigate', { url: adresse })
  await attendre(500)
  cmd('Page.handleJavaScriptDialog', { accept: true })
  await partir
  await jusqua('globalThis.canton?.etat.pas > 300', 'le robot joue', 400)
  assert.deepEqual(await dire(`[canton.etat.arme.portees[0]?.nom, canton.etat.ouvertures.zones.size]`), ['pistolet', Object.keys(XIGUAN.zones).length], 'le robot n’a pas le quartier ouvert ou son pistolet')
  assert.deepEqual(exceptions, [])
  console.log('Interface : tout passe.')
} finally {
  await fermer()
}
