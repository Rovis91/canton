// L'entrée du décor et des armes dans le jeu (contrat : src/jeu/modules.ts). Il pose dans la scène du jeu le quartier et sa lumière cuite
// à la place des blocs gris, ce qui se casse, le panier et l'arme en main ; il lit la partie et ne la change jamais.
// Les goules prennent les mêmes images par `chargerCommun(moteur)` ; `qualite.reduite` allège l'image (quartier.ts).
import { Group } from 'three'
import type { Brancher } from '../jeu/modules.ts'
import { arrache } from '../goules/membres.ts'
import type { Trio } from './donnees.ts'
import { creerEffets } from './effets.ts'
import type { Feu } from './feux.ts'
import { creerArmeEnMain } from './enMain.ts'
import { creerMobiles } from './mobiles.ts'
import { creerQuartier } from './quartier.ts'

export { chargerCommun, qualite } from './quartier.ts'

export const brancher: Brancher = async ({ scene, camera, moteur, decor }) => {
  // Le décor est celui de Xiguan ; ailleurs (l'arène d'essai), seules les armes sont habillées.
  if (decor.nom !== 'Xiguan') {
    const main = await creerArmeEnMain(moteur, camera)
    return {
      remplace: ['arme', 'mailloche'],
      image: (i) => main.image(i),
      evenement: (e) => (e.type === 'tir' ? main.tirer() : e.type === 'corpsACorps' ? main.frapper(e.touche) : e.type === 'cordon' && main.degoupiller()),
      nouvellePartie: main.ranger,
    }
  }
  // Tout se monte à part et n'entre dans la scène qu'à la fin : un chargement raté n'y laisse rien.
  const lieu = new Group()
  const [quartier, mobiles, main] = await Promise.all([creerQuartier(moteur, lieu), creerMobiles(moteur, lieu, decor), creerArmeEnMain(moteur, camera)])
  const effets = creerEffets(moteur, lieu, quartier.jour, decor)
  lieu.add(main.envol)
  const { x, z, pieds = 0 } = decor.depart
  quartier.photographier(camera.position.clone().set(x, pieds + 1.8, z), true)
  scene.add(lieu)
  await moteur.compileAsync(lieu, camera)
  return {
    remplace: ['blocs', 'lumiere', 'cassables', 'barricades', 'tourelles', 'mines', 'barbeles', 'caisses', 'bidons', 'boites', 'marques', 'arme', 'mailloche', 'gong', 'grenades', 'feux' as 'grenades'], // `feux` entre dans PARTS avec sa règle
    image(i) {
      main.image(i)
      main.voler(i.etat.grenades)
      mobiles.image(i.etat, i.ecoule)
      effets.image(i.ecoule)
      effets.bruler((i.etat as { feux?: Feu[] }).feux ?? [], [...i.etat.emplacements.filter((e) => e.solidite > 0).map((e) => e.volume), ...i.etat.bidons.filter((b) => b.etat !== 'explose').map((b) => decor.bidons![b.nom]!)], i.ecoule)
      quartier.image(camera.position, i.ecoule)
    },
    evenement(e, etat) {
      const cocktail = e as { type: string; etape?: string; point: Trio } // entre dans la partie avec sa règle
      if (cocktail.type === 'cocktail' && cocktail.etape === 'brise') effets.briser(cocktail.point)
      if (e.type === 'tir') main.tirer()
      else if (e.type === 'corpsACorps') main.frapper(e.touche)
      else if (e.type === 'cordon') main.degoupiller()
      else if (e.type === 'gong') mobiles.sonner()
      else if (e.type === 'tirTourelle') mobiles.tirer(e.emplacement)
      else if (e.type === 'impact') effets.impact(e.point, camera.position)
      else if (e.type === 'touche') effets.saigner(e)
      else if (e.type === 'mort' && arrache(e, etat).length) effets.eclabousser(e.point)
      else if (e.type === 'explosion') {
        mobiles.exploser(e.point, camera.position)
        effets.explosion(e.point, e.rayon)
        if (e.bidon) effets.boucher(decor.bidons![e.bidon]!)
      } else if (e.type === 'frappe' || e.type === 'chute') {
        const { volume } = etat.emplacements.find((x) => x.nom === e.emplacement)!
        effets.bois(volume, e.type === 'chute')
        if (e.type === 'chute') effets.boucher(volume)
      } else if (e.type === 'demontage') effets.boucher(e.volume)
    },
    nouvellePartie() {
      main.ranger()
      mobiles.remettre()
      effets.effacer()
      quartier.rouvrir()
    },
  }
}
