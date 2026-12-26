// L'entrée du décor et des armes dans le jeu (contrat : src/jeu/modules.ts). Il pose dans la scène du jeu le quartier et sa lumière cuite
// à la place des blocs gris, ce qui se casse, le panier et l'arme en main ; il lit la partie et ne la change jamais.
// Les goules prennent les mêmes images par `chargerCommun(moteur)` ; `qualite.reduite` allège l'image (quartier.ts).
import type { Brancher } from '../jeu/modules.ts'
import { creerArmeEnMain } from './enMain.ts'
import { creerMobiles } from './mobiles.ts'
import { creerQuartier } from './quartier.ts'

export { chargerCommun, qualite } from './quartier.ts'

export const brancher: Brancher = async ({ scene, camera, moteur, decor }) => {
  // Le décor est celui de Xiguan ; ailleurs (l'arène d'essai), seules les armes sont habillées.
  if (decor.nom !== 'Xiguan') {
    const main = await creerArmeEnMain(moteur, camera)
    return { remplace: ['arme'], image: (i) => main.image(i), evenement: (e) => e.type === 'tir' && main.tirer(), nouvellePartie: main.ranger }
  }
  const [quartier, mobiles, main] = await Promise.all([creerQuartier(moteur, scene), creerMobiles(moteur, scene, decor), creerArmeEnMain(moteur, camera)])
  const { x, z, pieds = 0 } = decor.depart
  quartier.photographier(camera.position.clone().set(x, pieds + 1.8, z), true)
  await moteur.compileAsync(scene, camera)
  return {
    remplace: ['blocs', 'lumiere', 'cassables', 'barricades', 'bidons', 'boites', 'arme'],
    image(i) {
      main.image(i)
      mobiles.image(i.etat, i.ecoule)
      quartier.image(camera.position, i.ecoule)
    },
    evenement(e) {
      if (e.type === 'tir') main.tirer()
      else if (e.type === 'explosion') mobiles.exploser(e.point, camera.position)
    },
    nouvellePartie() {
      main.ranger()
      mobiles.remettre()
    },
  }
}
