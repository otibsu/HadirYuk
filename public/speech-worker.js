// Seluruh inferensi ucapan terjadi di worker ini.
import { env, pipeline } from './ucapan/transformers.min.js'
env.allowLocalModels = false
env.useBrowserCache = !!self.caches
env.backends.onnx.wasm.wasmPaths = new URL('./ucapan/', self.location.href).href
env.backends.onnx.wasm.numThreads = 1
env.backends.onnx.wasm.proxy = false
self.onmessage = async ({ data }) => {
  try {
    let last
    const model = await pipeline('automatic-speech-recognition', 'onnx-community/whisper-tiny', {
      device: 'wasm',
      dtype: 'q8',
      progress_callback(p) {
        if (p.status === 'progress' && p.total) {
          const message =
            'Memuat Whisper · ' +
            p.file?.split('/').pop() +
            ' ' +
            Math.round((100 * p.loaded) / p.total) +
            '%'
          if (message !== last) {
            self.postMessage({ message })
            last = message
          }
        }
      },
    })
    self.postMessage({ message: 'Mengenali ucapan di perangkat…' })
    const output = await model(data.samples, {
      language: 'indonesian',
      task: 'transcribe',
      return_timestamps: true,
      chunk_length_s: 24,
      stride_length_s: 4,
      condition_on_prev_tokens: false,
    })
    self.postMessage({
      chunks: output.chunks?.length ? output.chunks : [{ timestamp: [0, null], text: output.text }],
    })
  } catch (e) {
    self.postMessage({
      error: 'Whisper belum dapat memproses audio. ' + String(e.message).slice(0, 150),
    })
  }
}
