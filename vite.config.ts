/// <reference types="vitest/config" />
import { execFileSync } from 'node:child_process'
import { networkInterfaces } from 'node:os'
import { defineConfig, type Connect } from 'vite'

/**
 * Le numéro de version : l'empreinte courte du commit construit, suivie de « + » quand des fichiers suivis ont changé depuis.
 * Sans git (archive du dépôt, machine sans git), le jeu se construit quand même et le dit : « inconnue ».
 */
function version() {
  const git = (...mots: string[]) => execFileSync('git', mots, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  try {
    return git('rev-parse', '--short=7', 'HEAD') + (git('status', '--porcelain', '--untracked-files=no') ? '+' : '')
  } catch {
    return 'inconnue'
  }
}
const VERSION = version()

/** L'adresse, ou les adresses, de cet ordinateur sur le réseau de la maison, que l'hôte d'une partie donne aux autres (#124) : la page, servie en local, ne peut pas la savoir seule. */
const adresseLocale: Connect.NextHandleFunction = (requete, reponse, suite) => {
  if (!requete.url?.endsWith('/adresse-locale.txt')) return suite()
  // Un VPN (seul sur son réseau) et les machines virtuelles ont aussi une adresse privée : personne à la maison ne les atteint.
  const la = Object.entries(networkInterfaces()).filter(([nom]) => !/vEthernet|WSL|Docker|Virtual|VMware/i.test(nom)).flatMap(([, liste]) => liste ?? [])
    .filter((i) => i.family === 'IPv4' && !i.internal && i.netmask !== '255.255.255.255' && /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(i.address))
  reponse.setHeader('Content-Type', 'text/plain')
  reponse.end(la.map((i) => `http://${i.address}:${requete.socket.localPort}/`).join(' ou '))
}

export default defineConfig({
  base: './',
  // Le même numéro dans le jeu (écran de départ, journal) et dans `version.txt`, servi à côté : https://vite.dev/config/shared-options#define
  define: { VERSION_DU_JEU: JSON.stringify(VERSION) },
  plugins: [{ name: 'adresse-locale', configureServer: ({ middlewares }) => void middlewares.use(adresseLocale), configurePreviewServer: ({ middlewares }) => void middlewares.use(adresseLocale) }, { name: 'version', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.txt', source: `${VERSION}\n` }) } }],
  build: {
    // Le jeu tient en un seul fichier de 5 Mo, moteur physique compris : pas d'avertissement de taille dans la fenêtre du lanceur.
    chunkSizeWarningLimit: 6000,
    // Les licences des paquets embarqués, rassemblées à chaque construction. Nom sans point initial : la mise en ligne écarte
    // les fichiers cachés (docs/recherche/bibliotheques.md, « Vite »). https://vite.dev/config/build-options#build-license
    license: { fileName: 'licences.txt' },
  },
  // L'échantillon de l'étape 3 suit les règles d'avant la carte : gardé pour mémoire, plus contrôlé (seul son calcul de poids sert encore).
  // Délai large : la machine du projet est lente quand plusieurs choses tournent, et les tests rejouent de longues parties.
  // `.claude/` : les copies de travail d'autres sessions (une autre branche) ne sont pas les tests de celle-ci.
  // Trois processus au plus : plusieurs sessions partagent la mémoire de la machine du porteur.
  // Étiquette « long » : les essais de plus de cinq secondes, des parties entières ; `test:court` (le hook) les saute, `test:long` ne joue qu'eux.
  test: { environment: 'node', maxWorkers: 3, testTimeout: 120_000, tags: [{ name: 'long' }], exclude: ['**/node_modules/**', '**/dist/**', '.claude/**', 'outils/echantillon.test.ts', 'src/echantillon/!(poids).test.ts'] },
})
