// `npm run journal -- chemin/vers/canton-journal.json` : lit un fichier enregistré par « Exporter le journal » et affiche,
// pour ses parties, les mesures du cahier § 6 qui se lisent « dans le journal, toutes parties ».
import { readFileSync } from 'node:fs'
import { mesurerJournaux } from '../src/partie/journal.ts'

const fichier = process.argv[2]
if (!fichier) {
  console.error('Usage : npm run journal -- <fichier enregistré par « Exporter le journal »>')
  process.exit(1)
}
const journaux: unknown = JSON.parse(readFileSync(fichier, 'utf8'))
// Le fichier vient d'ailleurs : sa forme est vérifiée avant toute lecture.
const liste = (valeur: unknown): valeur is unknown[] => Array.isArray(valeur)
const champ = (objet: unknown, nom: string): unknown => (typeof objet === 'object' && objet !== null ? (objet as Record<string, unknown>)[nom] : undefined)
function exporte(lu: unknown): lu is Parameters<typeof mesurerJournaux>[0] {
  return liste(lu) && lu.every((journal) => {
    const vagues = champ(journal, 'vagues')
    return liste(vagues) && vagues.every((vague) => liste(champ(vague, 'degats')))
  })
}
if (!exporte(journaux)) throw new Error(`${fichier} : attendu la liste de journaux que le jeu exporte, chacun avec ses vagues.`)

const m = mesurerJournaux(journaux)
const virgule = (nombre: number, decimales: number) => nombre.toFixed(decimales).replace('.', ',')
console.log(
  [
    `Journal ${fichier}, parties : ${m.parties}`,
    `- Dégâts reçus sans signal complet : ${m.degatsSansSignal} sur ${m.degats} (attendu : 0)`,
    `- Temps entre les deux derniers ennemis tués d’une vague, médiane : ${m.entreDeuxDerniers === null ? 'aucune vague finie' : `${virgule(m.entreDeuxDerniers, 1)} s sur ${m.vaguesFinies} vagues finies`} (attendu : moins de 10 s)`,
    `- Part de l’argent dépensé en constructions et réparations, médiane des parties : ${m.partConstructions === null ? 'rien de dépensé' : `${virgule(m.partConstructions * 100, 0)} %`} (attendu : entre 10 % et 50 %)`,
    `- Relances : ${m.relances} sur ${m.parties} parties`,
  ].join('\n'),
)
