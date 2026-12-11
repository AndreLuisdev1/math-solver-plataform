// Gera frontend/src/assets/professor.glb a partir do Business Man da Quaternius (CC0).
// Uso: node scripts/build-teacher.mjs caminho/do/business-man.glb
// Fonte: https://poly.pizza/m/JFrLIKqvCH, o terno do Ultimate Modular Men Pack.
import { createRequire } from 'node:module'
import { statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const require = createRequire(new URL('../frontend/package.json', import.meta.url))
const { NodeIO } = require('@gltf-transform/core')
const { EXTMeshoptCompression, KHRMeshQuantization } = require('@gltf-transform/extensions')
const { dedup, meshopt, prune, quantize, resample } = require('@gltf-transform/functions')
const { MeshoptEncoder } = require('meshoptimizer')

// Parado, andando, acenando, escrevendo, apontando e reagindo a um erro.
const KEEP = new Set(['Idle', 'Walk', 'Wave', 'Interact', 'Idle_Gun_Pointing', 'HitRecieve'])

const source = process.argv[2]
if (!source) throw new Error('Informe o caminho do business-man.glb.')
const target = fileURLToPath(new URL('../frontend/src/assets/professor.glb', import.meta.url))

await MeshoptEncoder.ready
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const doc = await io.read(source)

for (const animation of doc.getRoot().listAnimations()) {
  const name = animation.getName().split('|').pop()
  if (KEEP.has(name)) animation.setName(name)
  else animation.dispose()
}

await doc.transform(prune(), dedup(), resample(), quantize(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }))
await io.write(target, doc)

const names = doc.getRoot().listAnimations().map(animation => animation.getName())
console.log(`professor.glb: ${statSync(target).size} bytes, animações ${names.join(', ')}`)
