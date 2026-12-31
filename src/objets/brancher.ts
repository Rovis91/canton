// L'entrée du décor et des armes dans le jeu (contrat : src/jeu/modules.ts). Il pose dans la scène du jeu le quartier et sa lumière cuite
// à la place des blocs gris, ce qui se casse, le panier et l'arme en main ; il lit la partie et ne la change jamais.
// Les goules prennent les mêmes images par `chargerCommun(moteur)` ; `qualite.reduite` allège l'image (quartier.ts).
import { Group } from 'three'
import type { Brancher } from '../jeu/modules.ts'
import { mondeDe } from '../goules/commun.ts'
import { facon } from '../goules/membres.ts'
import { preparerChute } from '../goules/monde.ts'
import { creerEffets } from './effets.ts'
import { creerArmeEnMain } from './enMain.ts'
import { creerMobiles } from './mobiles.ts'
import { creerMobilier } from './mobilier.ts'
import { creerQuartier } from './quartier.ts'
import { TEMPLE, VILLAGE } from '../style/ambiance.ts'

export { chargerCommun, qualite } from './quartier.ts'

export const brancher: Brancher = async ({ scene, camera, moteur, decor }) => {
  // Le décor est celui de Xiguan, du village flottant ou du temple quand la page ouvre le niveau 2 ou 3 ; ailleurs (l'arène d'essai), seules les armes sont habillées.
  if (decor.nom !== (VILLAGE ? 'Village flottant' : TEMPLE ? 'Temple' : 'Xiguan')) {
    const main = await creerArmeEnMain(moteur, camera)
    return {
      remplace: ['arme', 'mailloche'],
      image: (i) => main.image(i),
      evenement: (e) => (e.type === 'tir' ? main.tirer() : e.type === 'corpsACorps' ? main.frapper(e.touche) : e.type === 'cordon' ? main.degoupiller() : e.type === 'cocktail' && e.etape === 'allume' && main.degoupiller('cocktail')),
      nouvellePartie: main.ranger,
    }
  }
  // Tout se monte à part et n'entre dans la scène qu'à la fin : un chargement raté n'y laisse rien.
  const lieu = new Group()
  const [quartier, mobiles, main] = await Promise.all([creerQuartier(moteur, lieu), preparerChute().then(() => creerMobiles(moteur, lieu, decor, mondeDe(decor))), creerArmeEnMain(moteur, camera)])
  mobiles.coller(quartier.affiches)
  const mobilier = creerMobilier(quartier, lieu, decor, mondeDe(decor))
  const effets = creerEffets(moteur, lieu, quartier.jour, decor)
  lieu.add(main.envol)
  const lagune = decor.lagune && (await import('./lagune.ts').then(({ creerLagune }) => creerLagune(moteur, lieu, decor.lagune!, effets.eclabousser)))
  const temple = decor.sanctuaire && (await import('./temple.ts').then(({ creerTemple }) => creerTemple(moteur, lieu, decor.sanctuaire!)))
  if (temple) main.armer(temple.hallebarde)
  const { x, z, pieds = 0 } = decor.depart
  quartier.photographier(camera.position.clone().set(x, pieds + 1.8, z), true)
  scene.add(lieu)
  await moteur.compileAsync(lieu, camera)
  return {
    remplace: ['blocs', 'lumiere', 'cassables', 'barricades', 'tourelles', 'mines', 'barbeles', 'caisses', 'materiaux', 'atelier', 'scelles', 'bidons', 'boites', 'marques', 'arme', 'mailloche', 'gong', 'zones', 'pistolets', 'grenades', 'cocktails', 'feux'],
    image(i) {
      main.image(i)
      main.voler(i.etat.grenades)
      main.voler(i.etat.cocktails, 'cocktail')
      main.etaler(i.etat.pistolets)
      mobiles.image(i.etat, i.ecoule)
      mobilier?.image(i.etat, i.ecoule)
      effets.image(i.ecoule)
      effets.suivre(i.etat.ennemis)
      effets.bruler(i.etat.feux, [...i.etat.emplacements.filter((e) => e.solidite > 0).map((e) => e.volume), ...i.etat.bidons.filter((b) => b.etat !== 'explose').map((b) => decor.bidons![b.nom]!)], i.ecoule)
      if (i.etat.lagune) lagune?.image(i.etat.lagune, i.ecoule)
      if (i.etat.sanctuaire) temple?.image(i)
      // Le jour commence à venir au dernier assaut ; le dragon mort, il se lève.
      quartier.image(camera.position, i.ecoule, undefined, !i.etat.sanctuaire ? 0 : i.etat.victoire ? 1 : i.etat.sanctuaire.dragon ? 0.3 : 0)
    },
    evenement(e, etat) {
      if (e.type === 'tir') main.tirer()
      else if (e.type === 'corpsACorps') main.frapper(e.touche)
      else if (e.type === 'cordon') { if ((e.lanceur ?? 0) === etat.rang) main.degoupiller() }
      else if (e.type === 'equipier') { if (e.de && e.vers) effets.tracer(e.de, e.vers) }
      else if (e.type === 'cocktail') {
        if (e.etape === 'allume' && (e.lanceur ?? 0) === etat.rang) main.degoupiller('cocktail')
        else if (e.etape === 'brise') effets.briser(e.point)
      } else if (e.type === 'gong') mobiles.sonner(e.cloche)
      else if (e.type === 'zone') {
        if (e.etape === 'coups') mobiles.cogner(e.fermetures)
        for (const nom of e.fermetures) {
          const { volume } = decor.fermetures![nom]!
          effets.bois(volume, e.etape === 'ouverte')
          if (e.etape === 'ouverte') effets.boucher(volume)
        }
      }
      else if (e.type === 'tirTourelle') mobiles.tirer(e.emplacement)
      else if (e.type === 'impact') e.eau ? effets.eclabousser(e.point, 0.3) : effets.impact(e.point, camera.position)
      else if (e.type === 'touche') effets.saigner(e)
      else if (e.type === 'mort') effets.mourir(e, facon(e, etat))
      else if (e.type === 'explosion') {
        mobiles.exploser(e.point, camera.position, e.rayon)
        mobilier?.exploser(e.point, e.rayon)
        effets.explosion(e.point, e.rayon)
        if (e.bidon) effets.boucher(decor.bidons![e.bidon]!)
      } else if (e.type === 'frappe' || e.type === 'chute') {
        const { volume } = etat.emplacements.find((x) => x.nom === e.emplacement)!
        effets.bois(volume, e.type === 'chute')
        if (e.type === 'chute') effets.boucher(volume)
      } else if (e.type === 'demontage') effets.boucher(e.volume)
      else if (e.type === 'tirAllie') effets.tracer(e.de, e.vers)
      else if (e.type === 'surgit' || e.type === 'plonge') effets.eclabousser(e.point, 1.2)
      else if (e.type === 'eau' && e.etape !== 'froid') effets.eclabousser(e.point, 1.4)
      else if (e.type === 'crabe') {
        lagune?.evenement(e)
        if (e.etape === 'sort' || e.etape === 'plonge' || e.etape === 'mort') effets.eclabousser(e.point, 5)
        else if (e.etape === 'coup' && e.sorte) effets.eclabousser(e.point, e.sorte === 'jet' ? 1.5 : 2.5)
        else if (e.etape === 'carapace' || e.etape === 'touche') effets.impact(e.point, camera.position)
        else if (e.etape === 'ficelle' || e.etape === 'travee') {
          effets.bois({ centre: e.point, taille: e.etape === 'travee' ? [9, 0.4, 3.6] : [1, 1, 1] }, true)
          if (e.etape === 'travee') effets.eclabousser(e.point, 5)
        }
      }
    },
    nouvellePartie() {
      main.ranger()
      mobiles.remettre()
      mobilier?.remettre()
      effets.effacer()
      quartier.rouvrir()
      lagune?.remettre()
      temple?.remettre()
    },
  }
}
