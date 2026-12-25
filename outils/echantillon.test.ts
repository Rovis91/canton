// Les fichiers de l'échantillon (E3) relus sur le disque, sans navigateur : sons, modèles. Ici plutôt que dans `src/`,
// dont les tests n'ont pas les types de Node.
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const fichier = (chemin: string) => readFileSync(new URL(`../src/echantillon/${chemin}`, import.meta.url))

const FICHIERS = ['pistolet-a', 'pistolet-b', 'pistolet-c', 'pompe-a', 'pompe-b', 'pompe-c']
test.each(FICHIERS)('%s.wav : mono 48 kHz 16 bits, un tir qui part tout de suite, sans plafonner', (nom) => {
  const octets = fichier(`sons/${nom}.wav`)
  // En-tête WAV de 44 octets, écrit par outils/blender/sons.py.
  expect(octets.toString('latin1', 0, 4) + octets.toString('latin1', 8, 12)).toBe('RIFFWAVE')
  expect([octets.readUInt16LE(22), octets.readUInt32LE(24), octets.readUInt16LE(34)]).toEqual([1, 48000, 16])
  const signal = new Int16Array(octets.buffer, octets.byteOffset + 44, (octets.length - 44) / 2)
  const duree = signal.length / 48000
  expect(duree).toBeGreaterThanOrEqual(0.3)
  expect(duree).toBeLessThanOrEqual(2)
  const crete = signal.reduce((max, valeur) => Math.max(max, Math.abs(valeur)), 0)
  const decibels = 20 * Math.log10(crete / 32768)
  expect(decibels).toBeGreaterThanOrEqual(-3)
  expect(decibels).toBeLessThanOrEqual(-0.5)
  // L'attaque : le premier échantillon au-dessus du dixième de la crête arrive avant 10 ms.
  expect(signal.findIndex((valeur) => Math.abs(valeur) > crete / 10) / 48000).toBeLessThan(0.01)
})
