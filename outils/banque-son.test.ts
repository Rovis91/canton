// La banque de sons relue sur le disque : registre des licences, format, poids. Ici plutôt que dans `src/`, dont les tests n'ont pas
// les types de Node.
import { readdirSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const DOSSIER = new URL('../src/son/sons/', import.meta.url)
const fichiers = readdirSync(DOSSIER)
const octets = new Map(fichiers.map((nom) => [nom, readFileSync(new URL(nom, DOSSIER))]))
const candidatDe = (nom: string) => nom.replace(/\d+\.ogg$/, '')

/** Les lignes du registre : le candidat, son nombre de variantes, sa source, sa licence. */
const registre = readFileSync(new URL('../docs/SONS.md', import.meta.url), 'utf8')
  .split(/\r?\n/)
  .flatMap((ligne) => {
    const [, candidat, , variantes, source, licence] = /^\| `([a-z-]+)\*` \|([^|]*)\| (\d+) \|(.*)\|([^|]*)\|$/.exec(ligne) ?? []
    return candidat ? [{ candidat, variantes: Number(variantes), source: source!, licence: licence!.trim() }] : []
  })

test('chaque fichier de la banque a sa ligne CC0 dans docs/SONS.md, avec sa source, et chaque ligne a ses fichiers', () => {
  const compte = new Map<string, number>()
  for (const nom of fichiers) compte.set(candidatDe(nom), (compte.get(candidatDe(nom)) ?? 0) + 1)
  expect(Object.fromEntries(registre.map((l) => [l.candidat, l.variantes]))).toEqual(Object.fromEntries(compte))
  expect(new Set(registre.map((l) => l.candidat)).size).toBe(registre.length)
  for (const { licence, source } of registre) {
    expect(licence).toBe('CC0')
    expect(source).toMatch(/https:\/\/freesound\.org\/people\/[^/]+\/sounds\/\d+\/|The Free Firearm Sound Library|https:\/\/opengameart\.org\/|https:\/\/commons\.wikimedia\.org\//)
  }
})

test('le registre donne pour chaque candidat les pages Freesound que le script de découpe emploie', () => {
  const script = readFileSync(new URL('./blender/banque-son.py', import.meta.url), 'utf8')
  const numeros = (texte: string, motif: RegExp) => [...new Set([...texte.matchAll(motif)].map((t) => t[1]))].sort()
  for (const { candidat, source } of registre) {
    const recette = script.split(/\r?\n/).find((ligne) => ligne.trim().startsWith(`'${candidat}':`))
    expect(recette, candidat).toBeDefined()
    expect(numeros(source, /\/sounds\/(\d+)\//g), candidat).toEqual(numeros(recette!, /fsd\/(\d+)/g))
  }
})

test('des Ogg Vorbis mono à 48 kHz', () => {
  for (const [nom, contenu] of octets) {
    expect(contenu.toString('latin1', 0, 4), nom).toBe('OggS')
    // L'en-tête d'identification Vorbis suit l'en-tête de page de 28 octets : « \x01vorbis », version, canaux, fréquence.
    expect(contenu.toString('latin1', 29, 35), nom).toBe('vorbis')
    expect([contenu.readUInt8(39), contenu.readUInt32LE(40)], nom).toEqual([1, 48000])
  }
})

// La part du son dans les 15 Mo du jeu : 1,5 Mo pour la V1, 2 depuis E5 (mur, sprinteuse, victoire, tourelle).
test('la radio : la liste dit les morceaux du dossier et leur durée, et le registre leurs droits', () => {
  const dossier = new URL('../public/radio/', import.meta.url)
  const liste: { fichier: string; duree: number }[] = JSON.parse(readFileSync(new URL('morceaux.json', dossier), 'utf8'))
  expect(liste.map((m) => m.fichier)).toEqual(readdirSync(dossier).filter((nom) => nom !== 'morceaux.json').sort())
  for (const { fichier, duree } of liste) {
    const contenu = readFileSync(new URL(fichier, dossier))
    // La dernière page Ogg porte le nombre d'échantillons ; la fréquence est dans l'en-tête.
    expect(Number(contenu.readBigInt64LE(contenu.lastIndexOf('OggS') + 6)) / contenu.readUInt32LE(40), fichier).toBeCloseTo(duree, 0)
  }
  expect(readFileSync(new URL('../docs/SONS.md', import.meta.url), 'utf8')).toContain('`public/radio/01.ogg` à `09.ogg`')
})

test('poids : 3 Mo au plus pour tous les candidats, 2 Mo au plus avec un seul par son, même les plus lourds', () => {
  const poids = (liste: string[]) => liste.reduce((s, nom) => s + octets.get(nom)!.length, 0)
  const parSon = new Map<string, Map<string, string[]>>()
  for (const nom of fichiers) {
    const candidat = candidatDe(nom)
    const son = candidat.slice(0, -2)
    if (!parSon.has(son)) parSon.set(son, new Map())
    parSon.get(son)!.set(candidat, [...(parSon.get(son)!.get(candidat) ?? []), nom])
  }
  const pire = [...parSon.values()].reduce((s, candidats) => s + Math.max(...[...candidats.values()].map(poids)), 0)
  expect(poids(fichiers)).toBeLessThan(3_000_000)
  expect(pire).toBeLessThan(2_000_000)
})
