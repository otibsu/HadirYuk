import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  newMix,
  arrange,
  sourceAt,
  splitCut,
  broll,
  uid,
  smartCut,
  snapToBeats,
  detectBeats,
  srt,
  parseSrt,
  cueLines,
  dimensions,
} from '../lib/cut.js'
import { existsSync, readFileSync } from 'node:fs'
const clip = (over = {}) => ({
  asset: uid(),
  id: uid(),
  photo: false,
  start: 1,
  take: 4,
  span: 8,
  speed: 1,
  endSpeed: 1,
  zoom: 1,
  scores: [0.1, 0.1, 0.1, 0.7, 0.9, 0.8, 0.7, 0.1],
  ...over,
})
test('Multi-klip, foto dan durasi speed ramp', () => {
  const p = newMix('Tes', '16:9')
  p.cuts = [clip({ speed: 1, endSpeed: 3 }), clip({ photo: true }), clip({ speed: 0.5, endSpeed: 0.5 })]
  assert.equal(arrange(p.cuts).total, 14)
  assert.equal(sourceAt(p.cuts[0], 0), 1)
  assert.equal(sourceAt(p.cuts[0], 1), 2.5)
  assert.equal(sourceAt(p.cuts[0], 2), 5)
})
test('Belah klip mempertahankan posisi sumber dan panjang film', () => {
  const c = clip({ speed: 0.75, endSpeed: 2 })
  const [a, b] = splitCut(c, 1)
  assert.equal(a.speed, 0.75)
  assert.equal(b.speed, a.endSpeed)
  assert.equal(a.start + a.take, b.start)
  assert.ok(Math.abs(arrange([c]).total - arrange([a, b]).total) < 0.00001)
  assert.throws(() => splitCut(c, 0.07))
})
test('Susun otomatis dan potongan detail memilih rekaman lain yang tajam', () => {
  const cuts = smartCut([clip(), clip(), clip({ photo: true })], 'cepat')
  assert.ok(cuts[0].start >= 3)
  assert.equal(cuts[2].start, 0)
  const detail = broll(cuts, 0)
  assert.equal(detail[1].asset, cuts[1].asset)
  assert.equal(detail[1].volume, 0)
  assert.equal(detail.length, 4)
  assert.throws(() => broll([cuts[0]], 0))
})
test('Ketukan audio menggeser ujung potongan tanpa melewati sumber', () => {
  const data = new Float32Array(5000)
  for (const t of [880, 1830, 2900, 4170]) data.fill(0.78, t, t + 20)
  const beats = detectBeats(data, 1000)
  assert.equal(beats.length, 4)
  const res = snapToBeats([clip(), clip()], beats)
  assert.equal(res.matched, 1)
  assert.equal(res.cuts[0].take, beats.at(-1))
  assert.ok(res.cuts.every((c) => c.start + c.take <= c.span))
  assert.throws(() => snapToBeats([clip()], []))
})
test('Subtitle dan format Full HD', () => {
  const cues = cueLines(
    [
      { text: 'Sudah memilih pagar?', timestamp: [0.05, 2] },
      { text: 'Kirim ukuran lahan', timestamp: [2, null] },
    ],
    4,
  )
  assert.equal(cues.at(-1).end, 4)
  assert.deepEqual(parseSrt(srt(cues), 4), cues)
  assert.throws(() => parseSrt('salah', 4))
  assert.deepEqual(dimensions('9:16', 1080), [1080, 1920])
  assert.deepEqual(dimensions('16:9', 720), [1280, 720])
})
test('Model ucapan dimuat sesuai permintaan, aset contoh tersedia', () => {
  const sw = readFileSync('docs/sw.js', 'utf8')
  for (const name of [
    'transformers.min.js',
    'ort-wasm-simd-threaded.jsep.wasm',
    'ort-wasm-simd-threaded.jsep.mjs',
  ]) {
    assert.ok(existsSync('docs/ucapan/' + name))
    assert.ok(!sw.includes('ucapan/' + name))
  }
  assert.ok(existsSync('docs/demo/jeruk.mp3'))
  for (let i = 0; i < 3; i++) assert.ok(existsSync('docs/demo/racik-' + i + '.mp4'))
})

test('Aset ekspor kompatibel dengan Pages, modul AAC dimuat sesuai kebutuhan', () => {
  const sw = readFileSync('docs/sw.js', 'utf8')
  const files = JSON.parse(sw.match(/const assets=(\[[^\n]+\])/)[1])
  assert.ok(files.some((x) => x.includes('mediabunny-aac-encoder')))
  assert.ok(!files.some((x) => x.includes('/_')))
  assert.ok(sw.includes("!x.includes('mediabunny-aac-encoder')"))
})
test('Enkoder cadangan membuat trek AAC dari sampel audio lokal', async () => {
  const m = await import('mediabunny')
  const { registerAacEncoder } = await import('@mediabunny/aac-encoder')
  registerAacEncoder()
  const target = new m.BufferTarget()
  const output = new m.Output({ target, format: new m.Mp4OutputFormat() })
  const audio = new m.AudioSampleSource({ codec: 'aac', bitrate: 128000 })
  output.addAudioTrack(audio)
  await output.start()
  const sample = new m.AudioSample({
    data: new Float32Array(4800 * 2),
    format: 'f32',
    numberOfChannels: 2,
    sampleRate: 48000,
    timestamp: 0,
  })
  try {
    await audio.add(sample)
  } finally {
    sample.close()
    audio.close()
  }
  await output.finalize()
  const input = new m.Input({ source: new m.BufferSource(target.buffer), formats: m.ALL_FORMATS })
  try {
    const track = await input.getPrimaryAudioTrack()
    assert.equal(await track.getCodec(), 'aac')
    assert.equal(await track.getNumberOfChannels(), 2)
    assert.ok((await track.computeDuration()) >= 0.09)
  } finally {
    input.dispose()
  }
})
