// `npm run simulation` : la série de la spec E2 (« Simulation »). Les trois robots jouent chacun N parties, graines 1 à N, dans
// le décor du jeu (`-- --decor <nom>` pour un autre décor de src/partie/decors.ts), sur un préréglage de difficulté (B ;
// `-- --prereglage A` ou `C` pour un autre), réparties sur des fils d'exécution qui se servent
// dans une file commune (docs/recherche/simulation.md). Elle commence par rejouer la graine 1 de chaque robot, affiche le
// tableau, et sort en erreur si un seuil des critères C32 et C33 est franchi. Hors du hook pre-commit : elle dure.
// `-- --sortie <fichier>` écrit aussi ce qu'elle affiche dans ce fichier : la série de référence se régénère par
// `npm run simulation -- --sortie docs/recherche/simulation-e2.md`.
// Pour mesurer et pour l'essai de `npm test` : `--parties`, `--plafond` (secondes de jeu par partie) et `--fils`.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { isDeepStrictEqual, parseArgs } from 'node:util'
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import { DECORS, DECOR_DES_OUTILS, type NomDecor } from '../src/partie/decors.ts'
import type { NomDifficulte } from '../src/partie/difficulte.ts'
import { mesurerJournaux, type Journal } from '../src/partie/journal.ts'
import { PAS, enPas } from '../src/partie/pas.ts'
import { ROBOTS, type NomRobot } from '../src/partie/robots.ts'
import { jouerPartie, limitesDe, type Fin, type Limites } from '../src/partie/simulation.ts'

/**
 * N, le nombre de parties par robot : 1 000, le plafond de la spec. Mesuré le 2026-12-25 sur la machine du projet (Node 24,
 * 16 cœurs logiques), sur 231 parties du préréglage B : 42 parties par minute sur un fil, 200 sur huit, 277 sur seize. La
 * série entière, 3 006 parties sur seize fils, a duré de 522 à 1 384 s selon la charge de la machine : loin sous l'heure de la spec (docs/recherche/simulation-e2.md).
 */
const PARTIES = 1000
/** Un fil par cœur logique : c'est le plus rapide de la mesure ci-dessus. Le nombre de fils ne change pas les parties. */
const FILS = availableParallelism()

/** Personne n'a tout acheté avant cette vague (cahier § 6). */
const VAGUE_SANS_TOUT = 10

interface Tache {
  robot: NomRobot
  graine: number
  decor: NomDecor
  prereglage: NomDifficulte
  limites: Limites
}
interface Resultat {
  fin: Fin
  journal: Journal
}

if (!isMainThread) {
  // Un fil : il joue la partie qu'on lui donne et rend comment elle a fini, avec son journal.
  parentPort!.on('message', async ({ robot, graine, decor, prereglage, limites }: Tache) => {
    const { fin, etat } = await jouerPartie(robot, DECORS[decor].decor, DECORS[decor].difficultes[prereglage], graine, limites)
    parentPort!.postMessage({ fin, journal: etat.journal } satisfies Resultat)
  })
} else {
  const { values: options } = parseArgs({ options: { decor: { type: 'string', default: DECOR_DES_OUTILS }, prereglage: { type: 'string', default: 'B' }, parties: { type: 'string' }, plafond: { type: 'string' }, fils: { type: 'string' }, sortie: { type: 'string' } } })
  const decor = options.decor as NomDecor
  if (!Object.hasOwn(DECORS, decor)) throw new Error(`Décor inconnu : ${decor}. Attendu : ${Object.keys(DECORS).join(', ')}.`)
  const DIFFICULTES = DECORS[decor].difficultes
  const prereglage = options.prereglage as NomDifficulte
  if (!Object.hasOwn(DIFFICULTES, prereglage)) throw new Error(`Préréglage inconnu : ${prereglage}. Attendu : ${Object.keys(DIFFICULTES).join(', ')}.`)
  const parties = Number(options.parties ?? PARTIES)
  const limites = { ...limitesDe(DIFFICULTES[prereglage]), ...(options.plafond && { pas: enPas(Number(options.plafond)) }) }
  const fils = Number(options.fils ?? FILS)
  const debut = performance.now()
  /** Ce qui est affiché, gardé pour `--sortie`. */
  const lignes: string[] = []
  const dire = (texte: string) => {
    console.log(texte)
    lignes.push(texte)
  }
  // Sans git (archive du dépôt), la série tourne quand même : le commit est dit inconnu.
  const git = (...arguments_: string[]) => {
    try {
      return execFileSync('git', arguments_, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    } catch {
      return ''
    }
  }
  dire(`# Simulation de Canton, décor « ${DECORS[decor].decor.nom} », préréglage ${prereglage} « ${DIFFICULTES[prereglage].nom} »\n`)
  dire(`Sortie de \`npm run simulation\` du ${new Date().toISOString().slice(0, 10)}, sur le commit ${git('rev-parse', '--short', 'HEAD') || 'inconnu'}${git('status', '--porcelain') ? ' avec des modifications non commitées' : ''}, Node ${process.version}, ${availableParallelism()} cœurs logiques.\n`)

  /** Joue ces parties sur les fils : chacun prend la suivante de la file dès qu'il a fini la sienne. */
  async function jouer(taches: Tache[]): Promise<Resultat[]> {
    const resultats: Resultat[] = []
    let suivante = 0
    await Promise.all(
      Array.from({ length: Math.min(fils, taches.length) }, () => {
        const fil = new Worker(new URL(import.meta.url))
        return new Promise<void>((fini, echec) => {
          let rang = -1
          const servir = () => {
            rang = suivante++
            if (rang < taches.length) fil.postMessage(taches[rang])
            else void fil.terminate().then(() => fini())
          }
          fil.on('message', (resultat: Resultat) => {
            resultats[rang] = resultat
            servir()
          })
          fil.on('error', echec)
          servir()
        })
      }),
    )
    return resultats
  }

  // D'abord le rejeu : la partie de graine 1 de chaque robot, jouée deux fois, donne deux journaux identiques.
  const rejeux = await jouer(ROBOTS.flatMap((robot) => [1, 1].map((graine) => ({ robot, graine, decor, prereglage, limites }))))
  for (const [i, robot] of ROBOTS.entries()) {
    const identique = isDeepStrictEqual(rejeux[2 * i], rejeux[2 * i + 1])
    dire(`Rejeu de la graine 1, ${robot} : ${identique ? 'deux journaux identiques' : 'LES DEUX JOURNAUX DIFFÈRENT'}`)
    if (!identique) process.exitCode = 1
  }
  if (process.exitCode) {
    console.error('Simulation : le rejeu n’est pas identique, la série n’est pas jouée.')
    process.exit()
  }

  const taches = ROBOTS.flatMap((robot) => Array.from({ length: parties }, (_, i) => ({ robot, graine: i + 1, decor, prereglage, limites })))
  const resultats = await jouer(taches)
  const duree = (performance.now() - debut) / 1000

  const virgule = (nombre: number | null, decimales = 0) => (nombre === null ? '—' : nombre.toFixed(decimales).replace('.', ','))
  /** La valeur au rang donné, de 0 (la plus petite) à 1 (la plus grande), entre les deux voisines s'il tombe entre deux : 0,5 est la médiane. */
  const quantile = (valeurs: number[], part: number) => {
    const triees = valeurs.toSorted((a, b) => a - b)
    const rang = (triees.length - 1) * part
    return (triees[Math.floor(rang)]! + triees[Math.ceil(rang)]!) / 2
  }
  /** Les seuils franchis : chacun avec la graine de sa première partie fautive, quand il en a une. */
  const franchis: string[] = []

  dire(`\nSimulation sur le préréglage ${prereglage} « ${DIFFICULTES[prereglage].nom} » : N = ${parties} parties par robot, graines 1 à ${parties}, ${fils} fils, ${virgule(duree)} s de calcul.`)
  dire(`Une partie s’arrête à la mort, une fois tenue la vague ${limites.vague} ou à ${virgule((limites.pas * PAS) / 60, 1)} min de jeu.`)
  for (const robot of ROBOTS) {
    const jouees = resultats.filter((_, i) => taches[i]!.robot === robot)
    const journaux = jouees.map((r) => r.journal)
    const mesures = mesurerJournaux(journaux)
    // Une partie qui ne finit pas par la mort n'a pas de vague de mort : elle compte au-delà de la dernière vague jouée.
    const morts = jouees.map((r) => r.journal.vagueDeMort ?? limites.vague + 1)
    const fautives = (regle: (r: Resultat) => boolean) => jouees.filter(regle).map((r) => r.journal.graine)
    const finies = fautives((r) => r.fin === 'vague' || r.fin === 'victoire')
    const auPlafond = fautives((r) => r.fin === 'plafond')
    // Un achat se fait à l'intermède : la vague du journal où le dernier article est acheté n'a pas commencé.
    const toutAchete = fautives((r) => r.journal.toutAchete !== null && r.journal.toutAchete <= VAGUE_SANS_TOUT)
    const replaces = fautives((r) => r.journal.vagues.some((v) => v.replacements > 0))
    const sansSignal = fautives((r) => mesurerJournaux([r.journal]).degatsSansSignal > 0)
    const medianeDesMorts = quantile(morts, 0.5)
    dire(
      [
        `\n## ${robot}\n`,
        `- Vague de mort : médiane ${medianeDesMorts}, quartiles ${quantile(morts, 0.25)} et ${quantile(morts, 0.75)}, minimum ${quantile(morts, 0)}, maximum ${quantile(morts, 1)} (${limites.vague + 1} : pas mort)`,
        `- Parties par vague de mort : ${[...new Set(morts)].sort((a, b) => a - b).map((vague) => `${vague} : ${morts.filter((m) => m === vague).length}`).join(' ; ')}`,
        `- Durée d’une partie, médiane : ${virgule((quantile(journaux.map((j) => j.duree), 0.5) * PAS) / 60, 1)} min de jeu`,
        `- Parties qui tiennent la vague ${limites.vague}, la dernière écrite : ${finies.length}`,
        `- Parties au plafond de durée : ${auPlafond.length}`,
        `- Parties où tout est acheté avant la vague ${VAGUE_SANS_TOUT} : ${toutAchete.length}`,
        `- Ennemis replacés : ${journaux.reduce((somme, j) => somme + j.vagues.reduce((s, v) => s + v.replacements, 0), 0)}`,
        `- Dégâts reçus sans signal complet : ${mesures.degatsSansSignal} sur ${mesures.degats}`,
        `- Temps entre les deux derniers ennemis tués d’une vague, médiane : ${virgule(mesures.entreDeuxDerniers, 1)} s sur ${mesures.vaguesFinies} vagues finies`,
        `- Part de l’argent dépensé en constructions et réparations, médiane des parties : ${mesures.partConstructions === null ? '—' : `${virgule(mesures.partConstructions * 100)} %`}`,
      ].join('\n'),
    )
    const seuil = (texte: string, graines: number[]) => graines.length > 0 && franchis.push(`${robot} : ${texte} (${graines.length} parties, la première : graine ${graines[0]})`)
    seuil(`tout est acheté avant la vague ${VAGUE_SANS_TOUT}`, toutAchete)
    seuil('des ennemis sont replacés', replaces)
    seuil('des dégâts arrivent sans signal complet', sansSignal)
    // Au préréglage A, un robot peut gagner (spec #68, S20).
    if (robot !== 'econome' && prereglage !== 'A') seuil(`la vague ${limites.vague}, la dernière écrite, est tenue`, finies)
    if (robot !== 'econome') seuil('la partie atteint le plafond de durée', auPlafond)
    if (mesures.entreDeuxDerniers === null || mesures.entreDeuxDerniers >= 10) franchis.push(`${robot} : la médiane du temps entre les deux derniers ennemis tués n’est pas sous 10 s`)
    if (robot === 'econome' && (medianeDesMorts < 3 || medianeDesMorts > 9)) franchis.push(`${robot} : la vague de mort médiane n’est pas entre 3 et 9`)
  }

  dire(franchis.length === 0 ? '\nTous les seuils sont tenus (C32, C33).' : `\nSeuils franchis :\n${franchis.map((f) => `- ${f}`).join('\n')}`)
  if (duree > 3600) franchis.push('durée')
  if (duree > 3600) dire('La série a duré plus d’une heure : N est à baisser.')
  if (options.sortie) writeFileSync(options.sortie, `${lignes.join('\n')}\n`)
  if (franchis.length > 0) process.exitCode = 1
}
