// Écrit par le sceptique à la revue du ticket #21 : une réserve entamée envoie le robot à la boîte, une réserve vide lui fait acheter.
// Revue du ticket #21 : ce que le test « robots, … » de robot.test.ts ne regarde pas (réserve entamée sans être vide ; réserve vide de l'arme qu'il ne tient pas).
import { expect, test } from 'vitest'
import { ARENE, POINTS_D_ACHAT } from './arene.ts'
import { ARMES, type NomArme } from './arme.ts'
import { DIFFICULTES, type Difficulte } from './difficulte.ts'
import { COMMANDES_NEUTRES, creerPartie, type Commandes } from './partie.ts'
import { creerRobotJoueur } from './robots.ts'

test.for([['chasse', 'assaut'], ['assaut', 'chasse']] as const)('robots, %s puis %s : une réserve entamée sans être vide l’envoie à la boîte sans lui faire acheter de munitions ; la réserve vide de l’arme qu’il ne tient pas lui fait acheter des munitions', async ([premiere, derniere]) => {
  const { x, z, niveau } = POINTS_D_ACHAT.armurerie
  const difficulte: Difficulte = { ...DIFFICULTES.B, argentDeDepart: 100_000 }
  const partie = await creerPartie({ decor: ARENE, depart: { x: x[0] + 1, z: z[0] + 1, pieds: niveau }, ennemis: [], difficulte })
  const robot = await creerRobotJoueur('econome', difficulte, 1, ARENE)
  const { etat } = partie
  const portee = (nom: NomArme) => etat.arme.portees.find((p) => p.nom === nom)!
  const tenue = () => etat.arme.portees[robot.commandes(etat).prendre ?? etat.arme.enMain]!.nom
  const voulu = () => etat.liste!.articles[robot.commandes(etat).acheter ?? -1]?.nom
  const vaALaBoite = () => {
    const boite = { x: etat.joueur.x, z: etat.joueur.z + 2, pieds: etat.joueur.pieds }
    const { lacet, avant, droite } = robot.commandes({ ...etat, boites: [boite] })
    return -Math.cos(lacet) * avant - Math.sin(lacet) * droite > 0.9
  }
  const jouer = (commandes: Partial<Commandes>) => partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
  const vider = (nom: NomArme, encore: () => boolean) => {
    for (let n = 0; n < 20_000 && (encore() || etat.arme.recharge > 0); n++) jouer({ prendre: etat.arme.portees.indexOf(portee(nom)), tir: n % 2 === 0 })
    expect(encore()).toBe(false)
  }
  for (const article of [premiere, derniere]) jouer({ acheter: etat.liste!.articles.findIndex((a) => a.nom === article) })

  // La première arme : un chargeur refait, sa réserve est entamée, pas vide ; l'autre est pleine.
  vider(premiere, () => portee(premiere).reserve === ARMES[premiere].reserve)
  expect(portee(premiere).reserve).toBeGreaterThan(0)
  expect(portee(derniere).reserve).toBe(ARMES[derniere].reserve)
  jouer({ prendre: etat.arme.portees.indexOf(portee(derniere)) })
  expect(etat.arme.portees[etat.arme.enMain]!.nom).toBe(derniere)
  expect(vaALaBoite()).toBe(true)
  expect(voulu()).not.toBe('munitions')
  // Sa réserve vide, la dernière achetée en main et pleine : il veut des munitions.
  vider(premiere, () => portee(premiere).reserve > 0)
  jouer({ prendre: etat.arme.portees.indexOf(portee(derniere)) })
  expect(etat.arme.portees[etat.arme.enMain]!.nom).toBe(derniere)
  expect(tenue()).toBe(derniere)
  expect(voulu()).toBe('munitions')
  robot.liberer()
  partie.liberer()
})
