import { copyFileSync, mkdirSync } from 'node:fs'
export function voiceAssets(root) {
  const target = root + '/ucapan/'
  mkdirSync(target, { recursive: true })
  for (const name of [
    'transformers.min.js',
    'ort-wasm-simd-threaded.jsep.mjs',
    'ort-wasm-simd-threaded.jsep.wasm',
  ]) {
    copyFileSync('node_modules/@huggingface/transformers/dist/' + name, target + name)
  }
}
