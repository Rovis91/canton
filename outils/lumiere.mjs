// Tout le calcul du décor fixe, d'une seule commande : modèle, lumière, sondes, liste du visible, fiches. Attend son tour (tour.mjs).
//   npm run lumiere                  ce qui a bougé et ce qui l'entoure : quelques minutes ; si un mur ou une maison a bougé, il s'arrête après la lumière et dit comment refaire la liste du visible entière (35 à 50 min)
//   npm run lumiere -- --brouillon   pareil, image réduite et sans liste du visible : pour juger un réglage ; à ne pas enregistrer
//   npm run lumiere -- --reglages    un réglage de lumière a changé, pas les objets : toute la lumière, sans refaire la liste
//   npm run lumiere -- --complet     tout, une à deux heures, à lancer en arrière-plan ; arrêté, il reprend la lumière où elle en était. Arrêté pendant la liste du visible : npm run tour -- node outils/blender/decor/vues.mjs
// Rien n'est remplacé dans src/ avant que Blender ait fini.
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const BLENDER = process.env.BLENDER ?? 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
const MODES = ['--brouillon', '--reglages', '--complet']
const args = process.argv.slice(2), inconnu = args.find((a) => !MODES.includes(a))
if (inconnu) throw Error(`option inconnue : ${inconnu} (attendu : ${MODES.join(', ')})`)
const [brouillon, reglages, complet] = MODES.map((m) => args.includes(m))
const debut = Date.now()
const lancer = (programme, ...mots) => spawnSync(programme, mots, { stdio: 'inherit' }).status
const arreter = (message) => { console.error(message); process.exit(1) }

const sortie = join(tmpdir(), `canton-lumiere${brouillon ? '-brouillon' : ''}${complet || reglages ? '-complet' : ''}`)
mkdirSync(sortie, { recursive: true })
const cuire = (...mots) => lancer(BLENDER, '--threads', '4', '--background', '--factory-startup', '--python-exit-code', '1', '--python', 'outils/blender/decor/fabriquer.py', '--', '--sortie', sortie, ...(brouillon ? ['--lumiere', '2048', '--passes', '16', '--passes-sondes', '64'] : []), ...mots)
let code = cuire(...(complet || reglages ? ['--reprendre'] : ['--partiel']))
// Un brouillon complet est court : il se lance tout seul. Un vrai calcul complet, jamais sans qu'on le demande.
if (code === 3 && brouillon) code = cuire('--reprendre')
if (code === 3) arreter('Rien n’a été changé dans src/. Il faut un calcul complet : npm run lumiere -- --reglages (objets inchangés) ou --complet.')
if (code !== 0) arreter(`Blender s’est arrêté (code ${code}). Rien n’a été changé dans src/.`)
for (const f of ['quartier.glb', 'quartier.json', 'lumiere.webp', 'sondes.webp']) copyFileSync(join(sortie, f), join('src/objets/modeles', f))
rmSync(sortie, { recursive: true, force: true })
if (brouillon) console.log('Brouillon : à regarder, pas à enregistrer. Le vrai calcul : npm run lumiere')
else {
  if (lancer('python', 'outils/blender/decor/lister.py') !== 0) arreter('Les fiches n’ont pas été écrites : python outils/blender/decor/lister.py')
  const voir = (...mots) => lancer(process.execPath, 'outils/blender/decor/vues.mjs', ...mots)
  let vues = complet ? voir() : voir('--partiel')
  // Trop de changements depuis `main` : la branche a peut-être déjà commité un calcul entier, dont repartir.
  if (vues === 3) vues = voir('--partiel', 'HEAD')
  if (vues === 3) arreter('La lumière est faite. La liste du visible doit se refaire en entier : npm run tour -- node outils/blender/decor/vues.mjs')
  if (vues !== 0) arreter('La lumière est faite, pas la liste du visible : npm run tour -- node outils/blender/decor/vues.mjs')
}
console.log(`Fini en ${Math.round((Date.now() - debut) / 60000)} min`)
