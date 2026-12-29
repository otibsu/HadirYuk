import {
  arrange,
  bestStart,
  clamp,
  sourceAt,
  lengthOf,
  which,
  dimensions,
  uid,
  detectBeats,
} from './cut.js'
import { evaluateImage } from './footage.js'

function canvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
function waitOn(el, event, signal) {
  return new Promise((ok, no) => {
    function done(e) {
      clearTimeout(timer)
      el.removeEventListener(event, done)
      el.removeEventListener('error', done)
      signal?.removeEventListener('abort', done)
      if (e?.type === event) ok()
      else no(Error('Media tidak dapat dibaca. Pilih MP4 H.264, JPG, atau PNG.'))
    }
    const timer = setTimeout(done, 12000)
    el.addEventListener(event, done)
    el.addEventListener('error', done)
    signal?.addEventListener('abort', done)
  })
}
async function element(file, photo, signal) {
  signal.throwIfAborted()
  const el = document.createElement(photo ? 'img' : 'video')
  if (!photo) {
    el.muted = true
    el.playsInline = true
    el.preload = 'auto'
  }
  const url = URL.createObjectURL(file)
  const release = () => {
    el.pause?.()
    el.removeAttribute('src')
    el.load?.()
    URL.revokeObjectURL(url)
  }
  try {
    const loaded = waitOn(el, photo ? 'load' : 'loadedmetadata', signal)
    el.src = url
    await loaded
    signal.throwIfAborted()
    return { el, release }
  } catch (e) {
    release()
    throw e
  }
}
async function seek(el, t, signal) {
  signal.throwIfAborted()
  t = clamp(t, 0, Math.max(0, el.duration - 0.02))
  if (Math.abs(el.currentTime - t) < 0.002 && el.readyState >= 2) return
  if (Math.abs(el.currentTime - t) < 0.002 && el.readyState < 2) {
    await waitOn(el, 'loadeddata', signal)
    return
  }
  const done = waitOn(el, 'seeked', signal)
  el.currentTime = t
  await done
}
export async function inspect(file, signal, progress = () => {}) {
  const photo = file.type.startsWith('image/') || /\.(png|jpe?g|webp|avif)$/i.test(file.name)
  if (!photo && !file.type.startsWith('video/') && !/\.(m4v|mov|mp4|webm)$/i.test(file.name))
    throw Error('Pilih gambar atau rekaman video.')
  if (file.size > (photo ? 20 : 180) * 1024 * 1024)
    throw Error('Maksimum 20 MB per foto atau 180 MB per video.')
  const { el, release } = await element(file, photo, signal)
  try {
    const span = photo ? 15 : el.duration
    if (!Number.isFinite(span) || span < 0.35 || span > 180)
      throw Error('Gunakan klip berdurasi 0,35 sampai 180 detik.')
    const w = photo ? el.naturalWidth : el.videoWidth,
      h = photo ? el.naturalHeight : el.videoHeight
    const n = photo ? 1 : Math.max(4, Math.min(18, Math.ceil(span * 1.7)))
    const tiny = canvas(64, 48),
      ctx = tiny.getContext('2d', { willReadFrequently: true })
    const thumb = canvas(
      Math.max(1, Math.round((240 * w) / Math.max(w, h))),
      Math.max(1, Math.round((240 * h) / Math.max(w, h))),
    )
    let prev,
      best = -1
    const scores = []
    for (let i = 0; i < n; i++) {
      if (!photo) await seek(el, ((i + 0.45) * span) / n, signal)
      ctx.drawImage(el, 0, 0, 64, 48)
      const f = evaluateImage(ctx.getImageData(0, 0, 64, 48).data, prev, 64)
      scores.push(f.score)
      prev = f.px
      if (f.score > best) {
        thumb.getContext('2d').drawImage(el, 0, 0, thumb.width, thumb.height)
        best = f.score
      }
      progress((i + 1) / n)
    }
    const c = {
      file,
      photo,
      asset: uid(),
      id: uid(),
      width: w,
      height: h,
      name: file.name,
      thumb: thumb.toDataURL('image/jpeg', 0.83),
      span,
      scores,
      take: Math.min(span, photo ? 1.8 : 3.2),
      speed: 1,
      endSpeed: 1,
      zoom: 1,
      x: 0.5,
      y: 0.5,
      volume: 1,
      text: '',
      style: 'clean',
    }
    c.start = bestStart(c, c.take)
    return c
  } finally {
    release()
  }
}
export const grades = [
  ['asli', 'Asli', 'none', null],
  ['hangat', 'Hangat', 'saturate(1.16) contrast(1.07) brightness(1.02)', '#fc9d3b13'],
  ['film', 'Sinematik', 'saturate(.87) contrast(1.16) brightness(.99)', '#084f6215'],
  ['tegas', 'Tajam', 'contrast(1.16) saturate(1.25)', null],
  ['mono', 'Monokrom', 'grayscale(1) contrast(1.08)', '#221d1710'],
]
function words(g, s, w) {
  const a = ['']
  for (const word of s.trim().split(/\s+/)) {
    const line = (a.at(-1) + ' ' + word).trim()
    if (g.measureText(line).width > w && a.at(-1)) a.push(word)
    else a[a.length - 1] = line
  }
  return a
}
function overlay(g, line, y, bold, tint) {
  if (!line?.trim()) return
  const { width: w, height: h } = g.canvas,
    u = Math.min(w, h)
  g.save()
  g.textBaseline = 'middle'
  g.textAlign = bold ? 'left' : 'center'
  let size = u * (bold ? 0.074 : 0.049)
  g.font = '800 ' + size + 'px "Plus Jakarta Sans Variable", sans-serif'
  let rows = words(g, line, w * 0.82)
  if (rows.length > 3) {
    size *= Math.max(0.55, Math.sqrt(2.6 / rows.length))
    g.font = '800 ' + size + 'px "Plus Jakarta Sans Variable", sans-serif'
    rows = words(g, line, w * 0.84)
  }
  const lineHeight = size * 1.24
  if (bold) {
    const grad = g.createLinearGradient(0, h * 0.25, 0, h * 0.83)
    grad.addColorStop(0, '#10101800')
    grad.addColorStop(0.43, '#0f101598')
    grad.addColorStop(1, '#10101800')
    g.fillStyle = grad
    g.fillRect(0, h * 0.25, w, h * 0.6)
    g.fillStyle = '#ff6535'
    g.fillRect(w * 0.074, y * h - lineHeight * rows.length * 0.5 - u * 0.024, u * 0.13, u * 0.012)
  }
  rows.forEach((row, i) => {
    const yy = y * h + (i - (rows.length - 1) / 2) * lineHeight
    const ww = Math.min(g.measureText(row).width, w * 0.84) + u * 0.042
    if (!bold) {
      g.fillStyle = '#080912d8'
      g.beginPath()
      if (g.roundRect)
        g.roundRect((w - ww) / 2, yy - lineHeight * 0.51, ww, lineHeight * 1.04, u * 0.013)
      else g.rect((w - ww) / 2, yy - lineHeight * 0.51, ww, lineHeight * 1.04)
      g.fill()
    }
    g.fillStyle = tint || '#fff'
    g.fillText(row, bold ? w * 0.074 : w / 2, yy, w * 0.84)
  })
  g.restore()
}
export function draw(c, src, a, t, mix) {
  const g = c.getContext('2d'),
    { width: w, height: h } = c,
    cut = a.cut
  const ww = src.videoWidth || src.naturalWidth || src.width,
    hh = src.videoHeight || src.naturalHeight || src.height
  if (!ww || !hh) return
  const k = Math.max(w / ww, h / hh) * cut.zoom
  const [, , filter, color] = grades.find((x) => x[0] === mix.grade) || grades[0]
  g.save()
  g.fillStyle = '#111'
  g.fillRect(0, 0, w, h)
  const filters = 'filter' in g
  if (filters) g.filter = filter
  g.drawImage(src, (w - ww * k) * cut.x, (h - hh * k) * cut.y, ww * k, hh * k)
  g.restore()
  if (!filters && mix.grade === 'mono') {
    g.save()
    g.globalCompositeOperation = 'saturation'
    g.fillStyle = '#888'
    g.fillRect(0, 0, w, h)
    g.restore()
  }
  if (color || (mix.grade === 'tegas' && !filters)) {
    g.fillStyle = color || '#ee850611'
    g.fillRect(0, 0, w, h)
  }
  const sub = mix.subs.find((s) => t >= s.start && t < s.end)
  if (cut.text)
    overlay(
      g,
      cut.text,
      sub?.text?.trim() || cut.style === 'title' ? 0.515 : 0.72,
      cut.style === 'title',
    )
  if (sub) overlay(g, sub.text, 0.81, false)
}
export async function still(c, mix, time, signal) {
  const a = which(arrange(mix.cuts), time)
  if (!a) return
  const src = await element(a.cut.file, a.cut.photo, signal)
  try {
    if (!a.cut.photo) await seek(src.el, sourceAt(a.cut, time - a.at), signal)
    signal.throwIfAborted()
    draw(c, src.el, a, time, mix)
  } finally {
    src.release()
  }
}
const SR = 44100
const decoded = new WeakMap()
async function decode(file) {
  if (decoded.has(file)) return decoded.get(file)
  const ctx = new OfflineAudioContext(2, 1, SR)
  const result = await ctx.decodeAudioData(await file.arrayBuffer())
  if (result.duration < 35) decoded.set(file, result)
  return result
}
export async function soundInfo(file, music) {
  if (file.size > 38 * 1024 * 1024) throw Error('Pilih audio hingga 38 MB.')
  const src = await decode(file).catch(() => {
    throw Error('Audio tidak terbaca. Coba MP3, WAV, atau M4A.')
  })
  return {
    file,
    name: file.name,
    duration: src.duration,
    beats: music ? detectBeats(src.getChannelData(0).subarray(0, SR * 120), SR) : [],
  }
}
export async function soundtrack(mix, signal, tell, voiceOnly = false) {
  const plan = arrange(mix.cuts)
  const total = plan.total
  if (total > 120.01) throw Error('Potong durasi hingga maksimum 120 detik.')
  if (!total) return null
  const useTracks =
    mix.natural && (!voiceOnly || !mix.voice) && plan.list.some((a) => !a.cut.photo && a.cut.volume)
  if (!useTracks && !mix.voice && (!mix.music || voiceOnly)) return null
  const len = Math.ceil(total * SR)
  const ctx = new OfflineAudioContext(2, len, SR)
  const buffer = ctx.createBuffer(2, len, SR)
  let used = false
  const overlayAudio = (src, start, n, gain, at, fade) => {
    if (!gain) return
    used = true
    const count = Math.min(Math.round(n * SR), len - start)
    for (let ch = 0; ch < 2; ch++) {
      const to = buffer.getChannelData(ch),
        from = src.getChannelData(Math.min(ch, src.numberOfChannels - 1))
      for (let j = 0; j < count; j++) {
        const x = at(j / SR) * src.sampleRate,
          i = Math.floor(x),
          frac = x - i
        if (i >= from.length) break
        const v = from[i] + ((from[i + 1] ?? from[i]) - from[i]) * frac
        const ramp = Math.min(1, j / (SR * fade), (count - j) / (SR * fade))
        to[start + j] += v * gain * ramp
      }
    }
  }
  if (useTracks)
    for (const a of plan.list) {
      signal.throwIfAborted()
      const c = a.cut
      if (c.photo || !c.volume || c.silent) continue
      tell('Menyelaraskan suara klip ' + (a.i + 1))
      let audio
      try {
        audio = await decode(c.file)
      } catch {
        continue
      }
      overlayAudio(
        audio,
        Math.round(a.at * SR),
        a.duration,
        c.volume * mix.natural,
        (t) => sourceAt(c, t),
        0.012,
      )
    }
  if (mix.voice)
    overlayAudio(
      await decode(mix.voice.file),
      0,
      Math.min(total, mix.voice.duration),
      voiceOnly ? 1 : mix.voiceVolume,
      (t) => t,
      0.012,
    )
  if (mix.music && !voiceOnly)
    overlayAudio(
      await decode(mix.music.file),
      0,
      Math.min(total, mix.music.duration),
      mix.trackVolume,
      (t) => t,
      0.18,
    )
  if (!used) return null
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch)
    for (let j = 0; j < data.length; j++) data[j] = clamp(data[j], -0.985, 0.985)
  }
  return buffer
}
async function progressive(c, mix, signal, tell, from, onFrame, record) {
  const plan = arrange(mix.cuts)
  const ctx = new AudioContext()
  let stream, rec, audioSrc, done, front, next
  const chunks = []
  const release = (src) => src?.then((v) => v.release()).catch(() => {})
  const load = (a) =>
    a
      ? element(a.cut.file, a.cut.photo, signal).then(async (item) => {
          try {
            if (!a.cut.photo) await seek(item.el, sourceAt(a.cut, Math.max(0, from - a.at)), signal)
            return item
          } catch (e) {
            item.release()
            throw e
          }
        })
      : null
  try {
    await ctx.resume()
    const track = await soundtrack(mix, signal, tell)
    if (record) {
      if (!globalThis.MediaRecorder || !c.captureStream)
        throw Error('Ekspor tidak tersedia di browser ini. Coba browser terbaru melalui HTTPS.')
      const type = ['video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'].find((x) =>
        MediaRecorder.isTypeSupported(x),
      )
      if (!type) throw Error('Encoder video tidak tersedia.')
      stream = c.captureStream(24)
      rec = { type }
    }
    if (track) {
      audioSrc = ctx.createBufferSource()
      audioSrc.buffer = track
      if (record) {
        const destination = ctx.createMediaStreamDestination()
        audioSrc.connect(destination)
        stream.addTrack(destination.stream.getAudioTracks()[0])
      } else audioSrc.connect(ctx.destination)
    }
    let active = which(plan, from)
    front = load(active)
    const src = await front
    draw(c, src.el, active, from, mix)
    signal.throwIfAborted()
    if (record) {
      rec = new MediaRecorder(stream, {
        mimeType: rec.type,
        videoBitsPerSecond: c.width * c.height * 4.5,
      })
      done = new Promise((ok, no) => {
        rec.ondataavailable = (e) => {
          if (e.data.size) chunks.push(e.data)
        }
        rec.onstop = () => ok(new Blob(chunks, { type: rec.mimeType.split(';')[0] }))
        rec.onerror = () => no(Error('Perekaman terhenti.'))
      })
      done.catch(() => {})
      rec.start()
    }
    let origin = performance.now() - from * 1000
    audioSrc?.start(0, from)
    while (active) {
      const { cut } = active
      const { el } = await front
      next = load(plan.list[active.i + 1])
      next?.catch(() => {})
      const current = (performance.now() - origin) / 1000
      if (!cut.photo) {
        el.playbackRate = cut.speed
        if (current > active.at + 0.09) el.currentTime = sourceAt(cut, current - active.at)
        await el.play()
      }
      while (true) {
        signal.throwIfAborted()
        if (document.hidden) throw Error('Layar tidak aktif. Buka kembali lalu coba lagi.')
        const t = (performance.now() - origin) / 1000
        if (t >= active.end) break
        if (!cut.photo && cut.endSpeed !== cut.speed)
          el.playbackRate = clamp(
            cut.speed + ((cut.endSpeed - cut.speed) * (t - active.at)) / active.duration,
            0.25,
            4,
          )
        draw(c, el, active, t, mix)
        onFrame(t)
        if (record) tell('Merekam video · ' + Math.round((t / plan.total) * 100) + '%')
        await new Promise((resolve) => setTimeout(resolve, record ? 30 : 28))
      }
      el.pause?.()
      release(front)
      front = next
      next = null
      active = plan.list[active.i + 1]
    }
    if (record) {
      rec.stop()
      return await done
    }
  } finally {
    release(front)
    release(next)
    if (rec?.state === 'recording') rec.stop()
    stream?.getTracks().forEach((t) => t.stop())
    await ctx.close().catch(() => {})
  }
}
export function preview(c, mix, start, onFrame, tell, signal) {
  return progressive(c, mix, signal, tell, start, onFrame, false)
}
export async function exportMix(mix, short, signal, tell, webmOnly = false) {
  const { list, total } = arrange(mix.cuts)
  if (total > 120.01 || !list.length) throw Error('Gunakan 1 hingga 120 detik di linimasa.')
  const [w, h] = dimensions(mix.ratio, +short)
  const c = canvas(w, h)
  const m = await import('mediabunny')
  const bitrate = short >= 1080 ? 9000000 : short >= 720 ? 5200000 : 2300000
  const fps = 24
  const inputs = new Map()
  let out,
    aacFailure = false
  try {
    const fallback = () => progressive(c, mix, signal, tell, 0, () => {}, true)
    if (!globalThis.VideoEncoder) return await fallback()
    for (const { cut } of list) {
      if (cut.photo || inputs.has(cut.asset)) continue
      signal.throwIfAborted()
      const input = new m.Input({ source: new m.BlobSource(cut.file), formats: m.ALL_FORMATS })
      const item = { input, track: null }
      inputs.set(cut.asset, item)
      const track = await input.getPrimaryVideoTrack().catch(() => null)
      if (!track || !(await track.canDecode())) return await fallback()
      item.track = track
    }
    const soundtrackBuffer = await soundtrack(mix, signal, tell)
    const supported = async (v, a) =>
      (await m.canEncodeVideo(v, { width: w, height: h, bitrate })) &&
      (!soundtrackBuffer ||
        (await m.canEncodeAudio(a, { numberOfChannels: 2, sampleRate: SR, bitrate: 128000 })))
    let mp4 = !webmOnly && (await supported('avc', 'aac'))
    // Beberapa HP dapat menulis H.264, tetapi tidak menawarkan AAC melalui WebCodecs.
    if (
      !webmOnly &&
      !mp4 &&
      soundtrackBuffer &&
      globalThis.Worker &&
      (await m.canEncodeVideo('avc', { width: w, height: h, bitrate }))
    ) {
      try {
        tell('Menyiapkan audio MP4 di perangkat…')
        const { registerAacEncoder } = await import('@mediabunny/aac-encoder')
        registerAacEncoder()
        mp4 = await supported('avc', 'aac')
      } catch {
        mp4 = false
      }
    }
    signal.throwIfAborted()
    if (!mp4 && !(await supported('vp8', 'opus'))) return await fallback()
    out = new m.Output({
      target: new m.BufferTarget(),
      format: mp4 ? new m.Mp4OutputFormat({ fastStart: 'in-memory' }) : new m.WebMOutputFormat(),
    })
    const v = new m.CanvasSource(c, { codec: mp4 ? 'avc' : 'vp8', bitrate })
    out.addVideoTrack(v, { frameRate: fps })
    const audio = soundtrackBuffer
      ? new m.AudioBufferSource({ codec: mp4 ? 'aac' : 'opus', bitrate: 128000 })
      : null
    if (audio) out.addAudioTrack(audio)
    await out.start()
    let frame = 0
    const paint = async (src, a) => {
      signal.throwIfAborted()
      if (aacFailure) throw Error('Audio MP4 tidak tersedia.')
      draw(c, src, a, frame / fps, mix)
      await v.add(frame / fps, 1 / fps)
      frame++
      if (!(frame % 4))
        tell(
          'Ekspor ' +
            (a.i + 1) +
            '/' +
            list.length +
            ' · ' +
            Math.min(100, Math.round((frame / (fps * total)) * 100)) +
            '%',
        )
    }
    async function frames() {
      for (const a of list) {
        const { cut } = a,
          n = Math.round(a.end * fps) - frame
        if (cut.photo) {
          const item = await element(cut.file, true, signal)
          try {
            for (let i = 0; i < n; i++) await paint(item.el, a)
          } finally {
            item.release()
          }
        } else {
          const { track } = inputs.get(cut.asset)
          const offset = Math.max(0, await track.getFirstTimestamp())
          const scale = Math.min(1, Math.max(w / cut.width, h / cut.height) * cut.zoom)
          const sink = new m.CanvasSink(track, {
            poolSize: 2,
            width: Math.ceil(cut.width * scale),
            height: Math.ceil(cut.height * scale),
            fit: 'fill',
          })
          const times = Array.from(
            { length: n },
            (_, i) => offset + Math.min(cut.span - 0.005, sourceAt(cut, (frame + i) / fps - a.at)),
          )
          let last
          for await (const f of sink.canvasesAtTimestamps(times)) {
            if (f) last = f.canvas
            if (!last)
              throw Error('Frame pertama tidak terbaca. Geser titik awal klip ' + (a.i + 1) + '.')
            await paint(last, a)
          }
        }
      }
      v.close()
    }
    const writeAudio = async () => {
      if (!audio) return
      try {
        await audio.add(soundtrackBuffer)
        audio.close()
      } catch (e) {
        aacFailure = mp4
        throw e
      }
    }
    await Promise.all([frames(), writeAudio()])
    signal.throwIfAborted()
    await out.finalize()
    return new Blob([out.target.buffer], { type: mp4 ? 'video/mp4' : 'video/webm' })
  } catch (error) {
    if (out) await out.cancel().catch(() => {})
    if (aacFailure && !signal.aborted && !webmOnly) {
      tell('Audio MP4 tidak tersedia. Mencoba WebM…')
      for (const i of inputs.values()) i.input.dispose()
      inputs.clear()
      return exportMix(mix, short, signal, tell, true)
    }
    throw error
  } finally {
    for (const i of inputs.values()) i.input.dispose()
  }
}
