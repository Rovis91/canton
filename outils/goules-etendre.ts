// Rend un GLB de goule tel qu'il était avant son codage Meshopt (outils/blender/goules_tasser.py, `coder`) : le contrôle de style lit les octets nus.
//   node outils/goules-etendre.ts <entrée.glb> <sortie.glb>
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

const CODAGE = 'EXT_meshopt_compression'
interface Codee { byteOffset: number; byteLength: number; byteStride: number; count: number; mode: string; filter?: string }

export async function etendre(octets: Buffer): Promise<Buffer> {
  await MeshoptDecoder.ready
  // Un GLB : 12 octets d'en-tête, puis un bloc JSON (longueur, type, texte) et un bloc binaire.
  const longueur = octets.readUInt32LE(12)
  const table = JSON.parse(octets.toString('utf8', 20, 20 + longueur))
  if (!table.extensionsUsed?.includes(CODAGE)) return octets
  const binaire = octets.subarray(28 + longueur)
  const etendu = Buffer.alloc(table.buffers[1].byteLength)
  for (const vue of table.bufferViews) {
    const { byteOffset, byteLength, byteStride, count, mode, filter } = vue.extensions[CODAGE] as Codee
    MeshoptDecoder.decodeGltfBuffer(etendu.subarray(vue.byteOffset, vue.byteOffset + vue.byteLength), count, byteStride, binaire.subarray(byteOffset, byteOffset + byteLength), mode, filter)
    vue.buffer = 0
    delete vue.extensions
  }
  table.buffers = [{ byteLength: etendu.length }]
  for (const cle of ['extensionsUsed', 'extensionsRequired']) table[cle] = table[cle].filter((nom: string) => nom !== CODAGE)
  const texte = Buffer.from(JSON.stringify(table))
  const json = Buffer.concat([texte, Buffer.alloc(-texte.length & 3, 0x20)])
  const tete = Buffer.alloc(20)
  for (const [rang, valeur] of [0x46546c67, 2, 28 + json.length + etendu.length, json.length, 0x4e4f534a].entries()) tete.writeUInt32LE(valeur, 4 * rang)
  const suite = Buffer.alloc(8)
  suite.writeUInt32LE(etendu.length, 0)
  suite.writeUInt32LE(0x004e4942, 4)
  return Buffer.concat([tete, json, suite, etendu])
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) writeFileSync(process.argv[3]!, await etendre(readFileSync(process.argv[2]!)))
