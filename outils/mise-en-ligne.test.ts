// Ticket #19, critères C42 et C43 de la spec E2 : ce qui doit rester vrai pour que la version de test se publie sans
// surprise. Les textes de licence sont ceux de l'inventaire du ticket #19 (commentaire de l'issue).
import { readFileSync, readdirSync } from 'node:fs'
import { expect, test } from 'vitest'

const lire = (fichier: string) => readFileSync(fichier, 'utf8')
const autres = lire('public/licences-autres.txt')

// Une phrase propre au texte de chaque licence jointe, et le nombre de fois où elle doit se lire : chercher le nom de la
// bibliothèque ne suffirait pas (le texte d'Emscripten cite musl, celui de compiler_builtins reprend la licence Apache).
const TEXTES: [bibliotheque: string, phrase: string, fois?: number][] = [
  ['le son du tir', 'Prepared SFX Library/1911/A_42P.wav'],
  ['Recast et Detour', 'Copyright (c) 2009 Mikko Mononen memon@inside.org'],
  ['FastLZ', 'FastLZ - lightning-fast lossless compression library'],
  ['Emscripten', 'Emscripten is available under 2 licenses, the MIT license and the'],
  ['musl', 'musl as a whole is licensed under the following standard MIT license'],
  ['libc++', 'The libc++ library is dual licensed under both the University of Illinois'],
  ['libc++abi', 'The libc++abi library is dual licensed under both the University of Illinois'],
  ['compiler-rt', 'The compiler_rt library is dual licensed under both the University of Illinois'],
  ['dlmalloc', 'Doug Lea and released to the public domain, as explained at'],
  ['bincode', 'Copyright (c) 2014 Ty Overby'],
  ['ordered-float', 'Copyright (c) 2015 Jonathan Reem'],
  ['phf', 'Copyright (c) 2014-2022 Steven Fackler, Yuki Okushi'],
  ['slab', 'Copyright (c) 2019 Carl Lerche'],
  ['foldhash', 'Copyright (c) 2024 Orson Peters'],
  ['libm', 'rust-lang/libm as a whole is available for use under the MIT license'],
  ['la bibliothèque standard de Rust', 'The Rust Project is dual-licensed under Apache 2.0 and MIT'],
  ['compiler_builtins', 'The compiler-builtins crate is available for use under both the MIT license'],
  // Deux textes Unicode : celui de unicode-ident et celui des tables de la bibliothèque standard de Rust.
  ['Unicode-3.0', 'UNICODE LICENSE V3', 2],
  ['Merienda', 'with Reserved Font Name "Merienda"'],
  ['Noto Serif', 'Copyright 2022 The Noto Project Authors'],
  ['Noto Serif TC', 'Copyright 2012 Google Inc.'],
  ['SIL OFL 1.1', 'SIL OPEN FONT LICENSE Version 1.1'],
  // Le texte Apache-2.0 seul, plus celui que reprennent libc++, libc++abi, compiler-rt, libm et compiler_builtins.
  ['Apache-2.0', 'TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION', 6],
]

test.each(TEXTES)('C43 : le texte de licence de %s est joint au jeu', (_, phrase, fois = 1) => {
  expect(autres.split(phrase).length - 1).toBe(fois)
})

test('V7 : chaque son, modèle et mouvement de tiers du jeu a sa source dans le fichier de licences', () => {
  // Une ligne de tableau par fichier (docs/SONS.md, docs/ASSETS.md) ; l'échantillon de E3 n'entre pas dans le jeu.
  const lignes = ['docs/SONS.md', 'docs/ASSETS.md'].flatMap((doc) => lire(doc).split(/\r?\n/)).filter((ligne) => /^\| `(src\/(jeu|goules|objets|style)\/|[a-z0-9-]+\.glb|[a-z-]+-[a-z]\*)/.test(ligne))
  const sources = lignes.flatMap((ligne) => ligne.match(/https:\/\/(freesound|opengameart|commons|extensions|github|quaternius)[^\s>|)]+/g) ?? [])
  expect(sources.length).toBeGreaterThan(40)
  expect(sources.filter((source) => !autres.includes(source))).toEqual([])
  // Et chaque ligne dit CC0 : une autre licence demanderait plus que ce fichier.
  expect(lignes.filter((ligne) => !ligne.includes('CC0'))).toEqual([])
})

test('C43 : l’inventaire des licences est celui des versions installées de Rapier et de recast-navigation', () => {
  const { dependencies } = JSON.parse(lire('package.json'))
  expect(autres).toContain(`Inventaire établi pour @dimforge/rapier3d-compat ${dependencies['@dimforge/rapier3d-compat']} et recast-navigation ${dependencies['recast-navigation']}.`)
})

test('C43, C42 : la page lie les deux fichiers de licences et demande à ne pas être indexée', () => {
  const page = lire('index.html')
  expect(page).toContain('<a href="licences.txt"')
  expect(page).toContain('<a href="licences-autres.txt"')
  expect(page).toContain('<meta name="robots" content="noindex" />')
  // Le premier fichier est écrit à la construction, sous le nom que le lien attend.
  expect(lire('vite.config.ts')).toContain("license: { fileName: 'licences.txt' }")
})

test('C42 : le flux de publication ne se lance qu’à la demande', () => {
  const flux = lire('.github/workflows/en-ligne.yml').replace(/\r\n/g, '\n')
  // Tout ce que porte la clé `on`, jusqu'à la clé suivante en début de ligne.
  const declencheurs = /^on:\n((?:[ \t#].*\n|\n)*)/m.exec(flux)![1]!.split('\n').map((ligne) => ligne.trim()).filter((ligne) => ligne && !ligne.startsWith('#'))
  expect(declencheurs).toEqual(['workflow_dispatch:'])
})

test('la plage déclarée de la police chinoise couvre chaque caractère chinois écrit dans l’interface', () => {
  const plage = /"Canton chinois"; src.*unicode-range: ([^;]+);/.exec(lire('src/interface/style.css'))![1]!
  const portes = plage.split(', ').map((p) => p.slice(2).split('-').map((n) => parseInt(n, 16)))
  const textes = readdirSync('src/interface').filter((f) => /(?<!\.test)\.ts$/.test(f)).map((f) => lire(`src/interface/${f}`)).join('')
  const chinois = [...new Set(textes.match(/\p{Script=Han}/gu))]
  expect(chinois.length).toBeGreaterThan(90)
  expect(chinois.filter((c) => !portes.some(([de, a = de]) => c.codePointAt(0)! >= de! && c.codePointAt(0)! <= a!))).toEqual([])
})
