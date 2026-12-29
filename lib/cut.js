import { highlight } from './footage.js'
export const MAX_SCENES = 16
export const clamp = (n, min, max) => Math.min(max, Math.max(min, n))
export const uid = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) => x.toString(16).padStart(2, '0')).join(
    '',
  )
export function newMix(title = 'Video baru', ratio = '9:16') {
  return {
    id: uid(),
    kind: 'Studio Pro',
    title: title.slice(0, 80) || 'Video baru',
    ratio: ['9:16', '1:1', '16:9'].includes(ratio) ? ratio : '9:16',
    cuts: [],
    grade: 'asli',
    music: null,
    voice: null,
    trackVolume: 0.28,
    voiceVolume: 1,
    natural: 0.85,
    subs: [],
    brief: '',
    modified: undefined,
  }
}
export const lengthOf = (c) => (c.photo ? c.take : (c.take * 2) / (c.speed + c.endSpeed))
export function sourceAt(c, offset) {
  const d = lengthOf(c),
    t = clamp(offset, 0, d)
  if (c.photo) return 0
  return clamp(
    c.start + t * (c.speed + ((c.endSpeed - c.speed) * t) / (2 * d)),
    c.start,
    c.start + c.take,
  )
}
export function arrange(cuts) {
  let total = 0
  const list = cuts.map((cut, i) => {
    const at = total,
      duration = lengthOf(cut)
    total += duration
    return { cut, at, duration, end: total, i }
  })
  return { list, total }
}
export function which(plan, time) {
  return plan.list.find((a) => time < a.end) || plan.list.at(-1)
}
export function splitCut(c, t) {
  const d = lengthOf(c),
    x = clamp(t, 0, d)
  const mid = sourceAt(c, x),
    speed = c.speed + ((c.endSpeed - c.speed) * x) / d
  const a = c.photo ? { ...c, take: x } : { ...c, take: mid - c.start, endSpeed: speed }
  const b = c.photo ? { ...c, take: d - x } : { ...c, take: c.take - a.take, start: mid, speed }
  if (Math.min(x, d - x, a.take, b.take) < 0.25)
    throw Error('Potong sedikit lebih jauh dari tepi adegan.')
  return [a, { ...b, id: uid(), text: '' }]
}
export function bestStart(c, take) {
  return c.photo || !c.scores.length ? 0 : clamp(highlight(c.scores, c.span, take), 0, c.span - take)
}
export function smartCut(cuts, pace = 'normal') {
  const target = pace === 'cepat' ? 1.7 : pace === 'cerita' ? 4.7 : 2.85
  return cuts.map((c, i) => {
    const d = target * (i === 0 ? 0.81 : i === cuts.length - 1 ? 1.14 : i % 2 ? 0.94 : 1.07)
    const take = Math.min(c.span, Math.round(d * 10) / 10)
    return { ...c, take, start: bestStart(c, take), speed: 1, endSpeed: 1 }
  })
}
// Potongan sisipan diambil dari bagian paling tajam pada sumber lain, tanpa menghapus klip utamanya.
export function broll(cuts, at) {
  const pool = cuts.filter((c) => c.asset !== cuts[at]?.asset && !c.photo && !c.insert)
  if (!pool.length) throw Error('Tambahkan satu rekaman lain untuk cuplikan detail.')
  const c = pool.sort((a, b) => Math.max(0, ...b.scores) - Math.max(0, ...a.scores))[0]
  const take = Math.min(c.span, 1.45)
  const insert = {
    ...c,
    id: uid(),
    take,
    start: bestStart(c, take),
    speed: 1,
    endSpeed: 1,
    text: '',
    zoom: Math.min(1.9, c.zoom * 1.21),
    insert: true,
    volume: 0,
  }
  return [...cuts.slice(0, at + 1), insert, ...cuts.slice(at + 1)]
}
export function detectBeats(data, rate) {
  // Serangan energi per 20 ms dibandingkan dengan setengah detik sebelumnya.
  const size = Math.max(1, Math.round(0.02 * rate)),
    e = [],
    peaks = []
  for (let i = 0; i + size <= data.length; i += size) {
    let power = 0
    for (let j = 0; j < size; j++) power += data[i + j] ** 2
    e.push(Math.sqrt(power / size))
  }
  for (let i = 2; i < e.length - 1; i++) {
    const avg = e.slice(Math.max(0, i - 24), i).reduce((s, v) => s + v, 0) / Math.min(i, 24)
    if (e[i] > 0.01 && e[i] > 1.42 * avg && e[i] >= e[i - 1] && e[i] > e[i + 1]) {
      const t = (i * size) / rate,
        prev = peaks.at(-1)
      if (prev && t - prev.t < 0.23) {
        if (e[i] > prev.v) peaks.pop()
        else continue
      }
      peaks.push({ t, v: e[i] })
    }
  }
  return peaks.map((p) => p.t)
}
export function snapToBeats(cuts, beats) {
  if (!beats.length) throw Error('Ketukan tidak terdeteksi. Gunakan trek dengan irama lebih jelas.')
  let at = 0,
    matched = 0
  const result = cuts.map((c, i) => {
    const duration = lengthOf(c)
    const near = beats.filter(
      (t) =>
        Math.abs(t - at - duration) < 0.52 &&
        t - at > 0.42 &&
        t - at <= (c.span * duration) / c.take + 0.00001,
    )
    const next =
      i === cuts.length - 1
        ? null
        : near.sort((a, b) => Math.abs(a - at - duration) - Math.abs(b - at - duration))[0]
    if (!next) {
      at += duration
      return c
    }
    const take = Math.min(c.span, (c.take * (next - at)) / duration)
    at = next
    matched++
    return { ...c, take, start: clamp(c.start, 0, c.span - take) }
  })
  if (!matched)
    throw Error('Belum ada ketukan dekat titik potong. Coba lebih dari satu klip atau ubah durasinya.')
  return { cuts: result, matched }
}
export function mm(ss) {
  let n = Math.max(0, Math.round(ss * 10))
  return Math.floor(n / 600) + ':' + String(Math.floor(n / 10) % 60).padStart(2, '0') + '.' + (n % 10)
}
export function parseSrt(text, duration) {
  function stamp(v) {
    const nums = v.replace(',', '.').split(':').map(Number)
    return nums[0] * 3600 + nums[1] * 60 + nums[2]
  }
  const out = []
  for (const block of text
    .trim()
    .replace(/\r/g, '')
    .split(/\n\s*\n/)) {
    const [, s, e, v] =
      block.match(
        /(\d{1,2}:\d\d:\d\d[.,]\d{1,3})\s*-->\s*(\d{1,2}:\d\d:\d\d[.,]\d{1,3})[^\n]*\n([\s\S]*)/,
      ) || []
    if (!s || !v?.trim()) continue
    const start = stamp(s),
      end = Math.min(stamp(e), duration)
    if (end > start)
      out.push({
        start,
        end,
        text: v
          .trim()
          .replace(/<[^>]*>/g, '')
          .replace(/\s+/g, ' ')
          .slice(0, 240),
      })
  }
  if (!out.length || out.length > 250)
    throw Error('Periksa durasi dan format SRT. Gunakan maksimum 250 baris waktu.')
  return out.sort((a, b) => a.start - b.start)
}
export function srt(subs) {
  const stamp = (n) => new Date(Math.round(n * 1000)).toISOString().slice(11, 23).replace('.', ',')
  return (
    subs
      .map((s, i) => [i + 1, stamp(s.start) + ' --> ' + stamp(s.end), s.text.trim()].join('\n'))
      .join('\n\n') + '\n'
  )
}
export function cueLines(chunks, duration) {
  const cues = []
  for (const [i, c] of chunks.entries()) {
    const a = Math.max(0, c.timestamp?.[0] ?? 0),
      b = Math.min(duration, c.timestamp?.[1] ?? chunks[i + 1]?.timestamp?.[0] ?? duration)
    if (b <= a || !c.text?.trim()) continue
    const words = c.text.trim().split(/\s+/),
      count = Math.ceil(words.length / 7)
    for (let j = 0; j < count; j++) {
      const end = Math.min(words.length, (j + 1) * 7)
      cues.push({
        start: a + ((b - a) * j * 7) / words.length,
        end: a + ((b - a) * end) / words.length,
        text: words.slice(j * 7, end).join(' '),
      })
    }
  }
  if (!cues.length) throw Error('Tidak ada ucapan yang dikenali. Periksa suara dan bahasa rekaman.')
  return cues.slice(0, 250)
}
export function dimensions(ratio, short) {
  const x = short,
    y = { 360: 640, 540: 960, 720: 1280, 1080: 1920 }[short]
  return ratio === '9:16' ? [x, y] : ratio === '1:1' ? [x, x] : [y, x]
}
