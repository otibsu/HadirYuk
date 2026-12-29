import { soundtrack } from './reel.js'
import { unload } from './language.js'
import { arrange, cueLines } from './cut.js'

export async function transcribe(mix, tell, signal) {
  await unload()
  const audio = await soundtrack(mix, signal, tell, true)
  if (!audio) throw Error('Suara tidak terbaca. Masukkan rekaman narasi atau video dengan suara.')
  const offline = new OfflineAudioContext(1, Math.ceil(16000 * audio.duration), 16000)
  const src = offline.createBufferSource()
  src.buffer = audio
  src.connect(offline.destination)
  src.start()
  const samples = (await offline.startRendering()).getChannelData(0).slice()
  if (!samples.some((x) => Math.abs(x) > 0.003))
    throw Error('Audio nyaris hening. Periksa narasi dan volume rekaman.')
  signal.throwIfAborted()
  tell('Menyiapkan Whisper…')
  const w = new Worker(new URL('./speech-worker.js', document.baseURI), { type: 'module' })
  const total = arrange(mix.cuts).total
  try {
    return await new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(Error('Transkripsi dihentikan.')), { once: true })
      w.onerror = () =>
        reject(
          Error(
            'Whisper tidak dapat dimuat. Pastikan browser mendukung WebAssembly dan folder ucapan terpasang.',
          ),
        )
      w.onmessage = ({ data }) => {
        if (data.message) tell(data.message)
        if (data.error) reject(Error(data.error))
        if (data.chunks)
          try {
            resolve(cueLines(data.chunks, total))
          } catch (e) {
            reject(e)
          }
      }
      w.postMessage({ samples }, [samples.buffer])
    })
  } finally {
    w.terminate()
  }
}
