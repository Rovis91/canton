// À plusieurs (#124), dans le jeu construit et par le vrai service de codes : créer, rejoindre, jouer, tomber, relever, partir, revenir, changer de niveau, finir.
//   npm run essai:equipe -- [joueurs, 2 à 4] [dossier de captures]      NIVEAU=2 : au village ; RELAIS=1 : par le relais seul ; internet nécessaire
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { attendre, ouvrir } from './chrome.mjs'

const joueurs = Number(process.argv[2] ?? 2)
const captures = process.argv[3]
const niveau = Number(process.env.NIVEAU ?? 1)
process.env.ACCUEIL = '1'
const pages = []
async function arriver(adresse) {
  const page = await ouvrir(adresse, 4195)
  const nom = `J${pages.push(page)}`
  page.photo = async (quoi) => captures && writeFile(join(captures, `equipe-${nom}-${quoi}.jpg`), Buffer.from((await page.cmd('Page.captureScreenshot', { format: 'jpeg', quality: 85 })).result.data, 'base64'))
  page.jusqua = async (expression, quoi, essais = 300) => {
    for (let i = 0; i < essais; i++) { if (await page.dire(expression).catch(() => false)) return; await attendre(150) }
    await page.photo('bloque')
    throw Error(`${nom}, jamais : ${quoi}\n${await page.dire('document.body.innerText').catch(() => '')}\n${[...page.exceptions, ...page.avertis].join('\n')}`)
  }
  page.ligne = async (texte) => {
    await page.jusqua(`[...document.querySelectorAll('.menu button')].some((b) => b.textContent.includes(${JSON.stringify(texte)}) && b.getAttribute('aria-disabled') !== 'true')`, `la ligne « ${texte} »`)
    await page.dire(`[...document.querySelectorAll('.menu button')].find((b) => b.textContent.includes(${JSON.stringify(texte)})).click()`)
  }
  if (!adresse?.includes('rejoindre=')) await page.ligne('À plusieurs')
  await page.jusqua(`document.querySelector('.champs .nom')`, 'l’écran « À plusieurs »')
  await page.dire(`document.querySelector('.champs .nom').value = '${nom}'`)
  return Object.assign(page, { nom })
}
const rejoindre = async (page, code) => {
  if (code) await page.dire(`document.querySelector('.champs .code').value = '${code.toLowerCase()}'`)
  await page.ligne('Rejoindre')
  await page.jusqua('window.canton?.equipee?.role === "invite"', 'il entre chez l’hôte')
}
const entrer = async (page) => {
  await page.ligne('Commencer')
  await page.jusqua(`canton.etat.pas > 5 && document.querySelector('.menu')?.offsetParent == null`, 'il joue')
}
const etape = (quoi) => console.log(`${Math.round(performance.now() / 1000)} s : ${quoi}`)
try {
  const hote = await arriver(process.env.ADRESSE)
  const adresse = await hote.dire('location.origin + location.pathname')
  await hote.photo('plusieurs')
  await hote.ligne('Créer une partie')
  await hote.jusqua('window.canton?.salon?.joueurs.length && /Rejoindre/.test(canton.salon.texte)', 'le code répond')
  let code = await hote.dire('canton.salon.code')
  etape(`l’hôte a son code, ${await hote.dire('canton.salon.texte')}`)
  await hote.photo('salon')
  // Il change la difficulté au salon : une autre partie se prépare, et il y reste.
  const [nomDe, avant] = [`document.querySelector('.menu .val em').textContent`, await hote.dire('canton.etat.journal.difficulte')]
  await hote.ligne('Difficulté')
  await hote.jusqua(`canton.etat.journal.difficulte !== ${JSON.stringify(avant)} && document.querySelector('.scene.chargement') && ${nomDe}`, 'la difficulté change')
  const choisie = await hote.dire(nomDe)
  const invites = []
  // Le lien, sur cet ordinateur : l'adresse de la maison y mène aussi, mais un pare-feu peut la fermer.
  assert.match(await hote.dire(`document.querySelector('.salon .liens span').textContent`), new RegExp(`[?]rejoindre=${code}$`))
  // Un vrai clic : le navigateur ne copie que dans le geste du joueur.
  const [x, y] = await hote.dire(`(({ left, top, width, height }) => [left + width / 2, top + height / 2])(document.querySelector('.salon .liens button').getBoundingClientRect())`)
  for (const type of ['mousePressed', 'mouseReleased']) await hote.cmd('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 })
  await hote.jusqua(`document.querySelector('.salon .liens button').textContent === 'Copié'`, 'le lien se copie', 10)
  for (let i = 1; i < joueurs; i++) {
    const parLeLien = i > 1 || joueurs === 2
    const invite = await arriver(parLeLien ? `${adresse}?rejoindre=${code}` : adresse)
    if (i === 1) {
      if (parLeLien) assert.equal(await invite.dire(`document.querySelector('.champs .code').value`), code)
      await invite.photo('invite')
      await invite.dire(`document.querySelector('.champs .code').value = 'ZZZZZ'`)
      await invite.ligne('Rejoindre')
      await invite.jusqua(`/Personne ne répond/.test(document.body.innerText)`, 'un mauvais code le dit')
    }
    await rejoindre(invite, i === 1 ? code : null)
    invites.push(invite)
  }
  const [premier] = invites
  await premier.jusqua(`/pas encore commencé/.test(document.body.innerText)`, 'il attend l’hôte')
  await premier.jusqua(`document.querySelectorAll('.salon li:not(.libre)').length === ${joueurs} && /J2 \\(toi\\)/.test(document.querySelector('.salon ol').textContent)`, 'il se voit dans la liste')
  await premier.photo('attente')
  await hote.photo('salon-plein')
  await entrer(hote)
  await premier.jusqua(`document.body.innerText.includes('Difficulté : ${choisie}.')`, 'il lit la difficulté de l’hôte')
  for (const i of invites) await entrer(i)
  await hote.jusqua(`canton.etat.equipiers.filter((e) => e.present).length === ${joueurs}`, 'tous là')
  etape(`${joueurs} joueurs dans la partie`)

  // Il marche chez lui : l'hôte le voit au même endroit.
  const touche = (page, type, code, key, n) => page.cmd('Input.dispatchKeyEvent', { type, code, key, windowsVirtualKeyCode: n })
  const la = await premier.dire('[canton.etat.joueur.x, canton.etat.joueur.z]')
  await touche(premier, 'keyDown', 'KeyW', 'w', 87)
  await attendre(900)
  await touche(premier, 'keyUp', 'KeyW', 'w', 87)
  await attendre(700)
  const [chezLui, chezLHote] = [await premier.dire('[canton.etat.joueur.x, canton.etat.joueur.z]'), await hote.dire('[canton.etat.equipiers[1].joueur.x, canton.etat.equipiers[1].joueur.z]')]
  assert.ok(Math.hypot(chezLui[0] - la[0], chezLui[1] - la[1]) > 1, 'il n’a pas marché')
  assert.ok(Math.hypot(chezLui[0] - chezLHote[0], chezLui[1] - chezLHote[1]) < 0.3, `pas au même endroit : ${chezLui} et ${chezLHote}`)
  await hote.dire(`{ const e = canton.etat.equipiers[1].joueur, j = canton.etat.joueur; canton.vue.lacet = Math.atan2(-(e.x - j.x), -(e.z - j.z)); canton.vue.tangage = 0 }`)
  await attendre(600)
  await hote.photo('coequipier')
  await premier.dire(`{ const e = canton.etat.equipiers[0].joueur, j = canton.etat.joueur; canton.vue.lacet = Math.atan2(-(e.x - j.x), -(e.z - j.z)); canton.vue.tangage = 0 }`)
  await attendre(400)
  await premier.photo('hote-vu')

  // Il pose une tourelle, puis la change de place (il n'en a une, en arrivant, qu'aux niveaux 2 et 3).
  if (niveau > 1) {
    const appuyer = async (code, key, n) => { await touche(premier, 'keyDown', code, key, n); await attendre(80); await touche(premier, 'keyUp', code, key, n); await attendre(350) }
    const cliquer = () => premier.dire(`document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 })); setTimeout(() => document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 0 })), 60)`)
    const tourner = async (jusqua, quoi, depuis = 0) => {
      for (let i = depuis; i < depuis + 48; i++) {
        await premier.dire(`Object.assign(canton.vue, { lacet: ${i * 0.26}, tangage: ${[-0.5, -0.3, -0.7][Math.floor(i / 16) % 3]} })`)
        await attendre(250)
        if (await premier.dire(jusqua)) return
      }
      await premier.photo('bloque')
      throw Error(`${quoi} : ${await premier.dire('JSON.stringify([canton.etat.apercu, canton.etat.demontage])')}`)
    }
    const debout = `canton.etat.emplacements.filter((e) => e.sorte === 'tourelle' && e.solidite > 0)`
    for (let i = 0; i < 8 && (await premier.dire('canton.etat.apercu?.sorte')) !== 'tourelle'; i++) await appuyer('KeyB', 'b', 66)
    await tourner(`canton.etat.apercu?.sorte === 'tourelle' && !canton.etat.apercu.refus`, 'aucune place pour la tourelle')
    await cliquer()
    await premier.jusqua(`${debout}.length === 1 && canton.etat.kitsTourelle === 0 && !canton.etat.apercu`, 'sa tourelle est posée, sa main vide', 40)
    const ou = await premier.dire(`JSON.stringify(${debout}[0].volume.centre)`)
    await tourner(`canton.etat.demontage?.sorte === 'tourelle'`, 'il ne vise pas sa tourelle')
    await appuyer('KeyX', 'x', 88)
    await premier.jusqua('canton.etat.apercu?.deplace', 'X la prend en main', 40)
    await tourner(`canton.etat.apercu?.deplace && !canton.etat.apercu.refus`, 'aucune autre place', 6)
    await cliquer()
    await hote.jusqua(`${debout}.length === 1 && JSON.stringify(${debout}[0].volume.centre) !== ${JSON.stringify(ou)}`, 'la tourelle a changé de place', 40)
    etape('tourelle posée, déplacée')
  }

  // Le menu de l'hôte n'arrête personne.
  await hote.dire('document.exitPointerLock()')
  await hote.jusqua(`/Reprendre/.test(document.querySelector('.menu')?.innerText)`, 'son menu')
  const pas = await premier.dire('canton.etat.pas')
  const des = performance.now()
  await premier.jusqua(`canton.etat.pas - ${pas} > 60`, 'la partie continue pendant le menu de l’hôte')
  etape(`menu de l’hôte ouvert, la partie continue : ${Math.round(((await premier.dire('canton.etat.pas')) - pas) / (performance.now() - des) * 1000)} pas par seconde, 60 si la machine suit`)
  await hote.photo('pause')
  await hote.ligne('Reprendre')

  // Il recharge sa page : il revient à sa place.
  void premier.cmd('Page.reload')
  await attendre(300)
  await premier.cmd('Page.handleJavaScriptDialog', { accept: true })
  await hote.jusqua('!canton.etat.equipiers[1].present', 'on le voit partir')
  await premier.ligne('À plusieurs')
  assert.equal(await premier.dire(`document.querySelector('.champs .code').value`), code)
  await premier.ligne('Rejoindre')
  await premier.jusqua('window.canton?.equipee?.role === "invite"', 'il revient chez l’hôte')
  await entrer(premier)
  await hote.jusqua('canton.etat.equipiers[1].present', 'il est revenu à sa place')
  etape('parti, revenu')

  // À terre : il le voit, l'autre le relève en tenant la touche.
  // L'hôte lui tire dessus pour de vrai, d'un pas ou deux, sans que le recul ne monte.
  await hote.dire(`canton.etat.arme.portees.push({ nom: 'assaut', balles: 900, reserve: 900 })`)
  await touche(hote, 'keyDown', 'KeyS', 's', 83)
  await attendre(400)
  await touche(hote, 'keyUp', 'KeyS', 's', 83)
  const abattre = async () => {
    await hote.dire(`window.vise = setInterval(() => { const e = canton.etat.equipiers[1].joueur, j = canton.etat.joueur; Object.assign(canton.vue, { lacet: Math.atan2(-(e.x - j.x), -(e.z - j.z)), tangage: Math.atan2(-0.45, Math.hypot(e.x - j.x, e.z - j.z)) - canton.etat.arme.recul * Math.PI / 180 }) }, 8); document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))`)
    await hote.jusqua('canton.vueDe(1).chute', 'il tombe sous les balles de l’hôte')
    await hote.dire(`clearInterval(vise); document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 0 }))`)
  }
  await abattre()
  await touche(hote, 'keyDown', 'KeyW', 'w', 87)
  await hote.jusqua(`/relever J2/.test(document.querySelector('.invite').textContent)`, 'il s’approche')
  await touche(hote, 'keyUp', 'KeyW', 'w', 87)
  await premier.jusqua(`canton.etat.chute?.etape === 'aTerre' && /pour te relever/.test(document.querySelector('.invite').textContent)`, 'il est à terre')
  await hote.jusqua(`/relever J2/.test(document.querySelector('.invite').textContent)`, 'on lui propose de le relever')
  await attendre(900)
  await premier.photo('a-terre')
  await hote.photo('a-relever')
  await touche(hote, 'keyDown', 'KeyE', 'e', 69)
  await premier.jusqua('canton.etat.chute === null && canton.etat.vie > 0', 'il est relevé')
  await touche(hote, 'keyUp', 'KeyE', 'e', 69)
  etape('tombé, relevé')

  // Hors de combat : il voit par les yeux de l'hôte. Puis plus personne debout : perdu, et l'on rejoue ensemble.
  await abattre()
  await hote.dire('canton.vueDe(1).chute.reste = 1')
  await premier.jusqua(`/par les yeux de J1/.test(document.querySelector('.invite').textContent)`, 'il regarde l’hôte')
  await attendre(400)
  await premier.photo('spectateur')
  if (joueurs === 2) {
    await hote.dire('canton.etat.vie = 0')
    for (const p of pages) await p.jusqua(`document.querySelector('.scene.fin')`, 'la partie perdue')
    await premier.photo('perdu')
    await attendre(1300)
    await hote.photo('perdu')
    const perdue = await hote.dire('canton.etat.journal.difficulte')
    await hote.ligne('Difficulté')
    await hote.ligne('Rejouer')
    await premier.ligne('Rejouer')
    await hote.jusqua('canton.etat.pas > 5 && canton.etat.equipiers[1]?.present', 'on rejoue ensemble')
    await premier.jusqua(`canton.etat.pas > 5 && !canton.etat.finie && canton.etat.equipiers.length === 2 && !document.querySelector('.scene.fin')`, 'il rejoue lui aussi')
    assert.notEqual(await hote.dire('canton.etat.journal.difficulte'), perdue)
    etape('perdu, rejoué à une autre difficulté')
  }

  // Gagné : tous au niveau suivant, sur le nouveau code.
  await hote.dire('Object.assign(canton.etat, { victoire: true, finie: true }); canton.hote.diffuser()')
  await hote.jusqua(`document.querySelector('.scene.fin')`, 'la fin')
  await premier.jusqua(`document.querySelector('.scene.fin')`, 'la fin chez l’invité')
  await premier.photo('fin')
  await attendre(1300)
  if (niveau < 3) {
    await hote.ligne('Continuer')
    await hote.jusqua(`location.search.includes('niveau=${niveau + 1}') && /Rejoindre/.test(canton.salon.texte)`, 'le niveau suivant')
    assert.notEqual(await hote.dire('canton.salon.code'), code)
    await entrer(hote)
    for (const i of invites) await i.jusqua(`location.search.includes('niveau=${niveau + 1}')`, 'il suit').then(() => entrer(i))
    await hote.jusqua(`canton.etat.equipiers.filter((e) => e.present).length === ${joueurs}`, 'tous là, au niveau suivant')
    await premier.photo('niveau-suivant')
    etape('tous au niveau suivant')
  }
  // L'hôte s'en va : on le dit.
  if (niveau === 3) {
    // Sans prévenir : son onglet se ferme.
    void hote.cmd('Page.navigate', { url: 'about:blank' })
    await attendre(300)
    await hote.cmd('Page.handleJavaScriptDialog', { accept: true })
  } else {
    await hote.dire('document.exitPointerLock()')
    await hote.ligne('Quitter la partie')
  }
  // Parti d'un coup, son adieu se perd parfois : on le rappelle deux minutes avant de le dire.
  await premier.jusqua(`/hôte (a quitté|ne répond plus)/.test(document.body.innerText)`, 'le départ de l’hôte se dit', 1400)
  for (const { nom, exceptions } of pages) assert.deepEqual(exceptions, [], nom)
  etape('tout suit')
} finally {
  await Promise.all(pages.map((p) => p.fermer()))
}
