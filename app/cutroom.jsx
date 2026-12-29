import { useEffect, useRef, useState } from 'react'
import {
  Plus,
  Film,
  Scissors,
  Play,
  Pause,
  Save,
  Download,
  Undo2,
  Redo2,
  Copy,
  Trash2,
  ChevronLeft,
  ChevronRight,
  AudioLines,
  Captions,
  SlidersHorizontal,
  Sparkles,
  MessageCircle,
  Clapperboard,
  LoaderCircle,
  FolderOpen,
  FilePlus2,
  Music,
  Mic,
  Check,
  ImagePlus,
  PanelTop,
  Camera,
  ScanLine,
  RotateCcw,
  Square,
  MonitorPlay,
} from 'lucide-react'
import { useStudio, Field, Modal, Select } from './shared'
import {
  newMix,
  arrange,
  lengthOf,
  mm,
  dimensions,
  clamp,
  which,
  splitCut,
  smartCut,
  broll,
  snapToBeats,
  parseSrt,
  srt,
  MAX_SCENES,
  uid,
} from '@/lib/cut'
import { inspect, still, preview, exportMix, grades, soundInfo } from '@/lib/reel'
import { transcribe } from '@/lib/speech'
import { download } from '@/lib/client'
const panels = [
  ['clip', Scissors, 'Potong'],
  ['look', SlidersHorizontal, 'Visual'],
  ['sound', AudioLines, 'Audio'],
  ['subtitle', Captions, 'Subtitle'],
  ['plan', Sparkles, 'Naskah'],
]
const formats = ['9:16', '16:9', '1:1']
const speedOptions = [
  ['0.5', '0,5×'],
  ['0.75', '0,75×'],
  ['1', '1×'],
  ['1.25', '1,25×'],
  ['1.5', '1,5×'],
  ['2', '2×'],
  ['3', '3×'],
]
const speedOpts = (n) =>
  speedOptions.some((x) => Number(x[0]) === n)
    ? speedOptions
    : [[n, n.toFixed(2) + '×'], ...speedOptions]
const sampleIds = [0, 1, 2]
function Icon({ label, children, ...props }) {
  return (
    <button type="button" className="icon" aria-label={label} title={label} {...props}>
      {children}
    </button>
  )
}
function Range({ name, value, min = 0, max = 1, step = 0.01, show, set }) {
  return (
    <label className="pro-range">
      <span>
        {name}
        <b>{show ?? Math.round(value * 100) + '%'}</b>
      </span>
      <input
        aria-label={name}
        type="range"
        value={value}
        min={min}
        max={Math.max(min, max)}
        step={step}
        onChange={(e) => set(Number(e.target.value))}
      />
    </label>
  )
}
const bytes = (cuts) =>
  Array.from(new Map(cuts.map((c) => [c.asset, c.file.size])).values()).reduce((t, n) => t + n, 0)
function check(cuts) {
  if (cuts.length > MAX_SCENES) throw Error('Linimasa dapat menampung 16 klip.')
  if (bytes(cuts) > 420 * 1024 * 1024)
    throw Error('Maksimum total media 420 MB. Pilih berkas lebih kecil.')
  if (arrange(cuts).total > 120.01)
    throw Error('Durasi melebihi 120 detik. Pendekkan klip terlebih dahulu.')
}
function makeFile(b, name) {
  return new File([b], name, { type: b.type || 'video/mp4' })
}
export function CutRoom() {
  const {
    mix: p,
    setMix,
    markMix,
    unsaved,
    mixing,
    seed,
    save,
    busy,
    notify,
    go,
    rows,
    services,
    popup,
  } = useStudio()
  const [time, seek] = useState(0),
    [panel, choose] = useState(seed.outline ? 'plan' : 'clip'),
    [job, task] = useState(''),
    [playing, play] = useState(false),
    [err, fail] = useState(''),
    [dialog, open] = useState(''),
    [result, setResult] = useState(null),
    [quality, qualitySet] = useState(720),
    [pace, setPace] = useState('normal'),
    [undoN, counter] = useState(0),
    [voiceTip, tip] = useState('')
  const video = useRef(),
    importBtn = useRef(),
    audioBtn = useRef(),
    srtBtn = useRef(),
    trackRef = useRef(),
    active = useRef(),
    history = useRef([]),
    ahead = useRef([]),
    drag = useRef(),
    selected = useRef(),
    init = useRef(false),
    jump = useRef()
  const plan = arrange(p.cuts),
    { total, list } = plan
  const a = which(plan, time),
    i = a?.i ?? 0,
    c = a?.cut,
    n = p.cuts.length,
    locked = !!job || playing || busy || services.busy
  const library = (rows || []).filter((r) => r.clip)
  const show = (t) => seek(clamp(t, 0, total))
  const moveTo = (t, cuts) => seek(clamp(t, 0, arrange(cuts).total))
  function change(delta, position, record = true) {
    if (delta.cuts) {
      try {
        check(delta.cuts)
      } catch (e) {
        fail(e.message)
        return false
      }
      if (
        p.subs.length &&
        delta.cuts.some((x, j) => x.id !== p.cuts[j]?.id || lengthOf(x) !== lengthOf(p.cuts[j]))
      )
        tip('Waktu potongan berubah. Periksa posisi subtitle sebelum ekspor.')
    }
    if (record) {
      history.current = [...history.current.slice(-18), p]
      ahead.current = []
      counter((x) => x + 1)
    }
    const q = { ...p, ...delta }
    setMix(q)
    markMix(true)
    fail('')
    if (position !== undefined || delta.cuts) moveTo(position ?? time, q.cuts)
    return true
  }
  function edit(delta, hold = false) {
    const cuts = p.cuts.map((item, j) => (j === i ? { ...item, ...delta } : item))
    const pos = hold ? a.at : Math.min(time, a.at + lengthOf(cuts[i]) - 0.001)
    change({ cuts }, pos)
  }
  function rewind(back) {
    const [start, end] = back ? [history.current, ahead.current] : [ahead.current, history.current]
    const q = start.pop()
    if (!q) return
    end.push(p)
    setMix({ ...q, modified: p.modified })
    markMix(true)
    counter((x) => x + 1)
    moveTo(time, q.cuts)
    fail('')
  }
  function replace(value) {
    history.current = []
    ahead.current = []
    setMix(value)
    markMix(false)
    seek(0)
    choose('clip')
    fail('')
    tip('')
    open('')
  }
  function rearrange(from, to) {
    if (to < 0 || to >= n || to === from) return
    const cuts = p.cuts.slice(),
      m = cuts.splice(from, 1)[0]
    cuts.splice(to, 0, m)
    change({ cuts }, arrange(cuts).list[to].at)
  }
  function divide() {
    try {
      const cuts = p.cuts.slice()
      cuts.splice(i, 1, ...splitCut(c, time - a.at))
      change({ cuts }, arrange(cuts).list[i + 1].at)
    } catch (e) {
      fail(e.message)
    }
  }
  function insert(detail) {
    try {
      const cuts = detail
        ? broll(p.cuts, i)
        : [...p.cuts.slice(0, i + 1), { ...c, id: uid() }, ...p.cuts.slice(i + 1)]
      if (change({ cuts }, arrange(cuts).list[i + 1].at) && detail)
        notify('Cuplikan detail ditambahkan setelah klip terpilih.')
    } catch (e) {
      fail(e.message)
    }
  }
  async function run(label, fn, isPlay = false) {
    if (active.current || busy || services.busy) return
    const ctrl = new AbortController()
    active.current = ctrl
    mixing.current = true
    task(label)
    fail('')
    if (isPlay) play(true)
    try {
      await fn(ctrl.signal, task)
    } catch (e) {
      if (!ctrl.signal.aborted) {
        open('')
        fail(String(e.message || 'Perangkat belum dapat memproses media ini.').slice(0, 250))
      }
    } finally {
      if (active.current === ctrl) {
        active.current = null
        mixing.current = false
        task('')
        play(false)
      }
    }
  }
  function stop() {
    active.current?.abort()
    if (services.busy) services.cancel()
  }
  function append(files, mode = '', extra = {}) {
    open('')
    run('Menyiapkan rekaman…', async (signal, tell) => {
      if (mode === 'demo') {
        files = await Promise.all(
          sampleIds.map(async (k) => {
            const r = await fetch('./demo/racik-' + k + '.mp4', { signal })
            if (!r.ok) throw Error('Contoh belum termuat. Periksa folder demo.')
            return makeFile(await r.blob(), 'Jeruk • ' + ['Pembuka', 'Detail', 'Penutup'][k] + '.mp4')
          }),
        )
      }
      if (mode === 'demo' && !p.music) {
        try {
          const r = await fetch('./demo/jeruk.mp3', { signal })
          if (!r.ok) throw Error('Efek suara belum termuat.')
          const file = new File([await r.blob()], 'Jeruk • Efek suara.mp3', { type: 'audio/mpeg' })
          extra = { ...extra, music: await soundInfo(file, true), trackVolume: 1 }
        } catch {
          signal.throwIfAborted()
          notify('Efek suara belum dapat diputar di sini. Contoh dibuka tanpa audio.')
        }
      }
      if (mode === 'project') {
        files = [makeFile(await (await fetch(files.clip, { signal })).blob(), files.title + '.mp4')]
      }
      if (!files?.length) return
      if (n + files.length > MAX_SCENES)
        throw Error('Pilih maksimal ' + (MAX_SCENES - n) + ' file tambahan.')
      const cuts = [...p.cuts],
        errors = []
      for (const [j, file] of Array.from(files).entries()) {
        signal.throwIfAborted()
        try {
          const say = (v) =>
            tell('Memilih cuplikan ' + (j + 1) + '/' + files.length + ' · ' + Math.round(v * 100) + '%')
          say(0)
          const piece = await inspect(file, signal, say)
          if (mode === 'demo') {
            piece.silent = true
            piece.start = 0
            piece.take = piece.span
          }
          check([...cuts, piece])
          cuts.push(piece)
        } catch (e) {
          signal.throwIfAborted()
          errors.push(file.name + ' · ' + e.message)
        }
      }
      if (cuts.length > n) {
        const title =
          p.title === 'Video baru' && !n
            ? (mode === 'demo'
                ? 'Jeruk Manis'
                : extra.title || cuts[0].name.replace(/\.[^.]+$/, '')
              ).slice(0, 80)
            : p.title
        change({ ...extra, title, cuts }, total)
        choose('clip')
        if (mode === 'demo')
          notify(
            extra.music
              ? 'Tiga klip 3D siap diputar. Ubah efek suara di Audio → Musik.'
              : 'Tiga klip 3D siap disunting tanpa suara. Tekan putar untuk melihat rangkaiannya.',
          )
      }
      if (errors.length) fail(errors.join(' · ').slice(0, 240))
    })
  }
  useEffect(() => {
    if (init.current) return
    init.current = true
    const extra = {}
    if (!n && formats.includes(seed.ratio)) extra.ratio = seed.ratio
    if (seed.title && !n) extra.title = seed.title.slice(0, 80)
    if (seed.outline || (seed.fromHome && seed.prompt))
      extra.brief = [p.brief, seed.outline || seed.prompt].filter(Boolean).join('\n').slice(0, 6000)
    if (seed.addition) append([seed.addition], '', extra)
    else if (extra.brief) change(extra)
    return () => {
      active.current?.abort()
      mixing.current = false
    }
  }, [])
  useEffect(() => {
    if (!c || playing || !video.current) return
    const ctrl = new AbortController()
    const id = setTimeout(
      () =>
        still(video.current, p, time, ctrl.signal).catch((e) => {
          if (!ctrl.signal.aborted) fail(e.message)
        }),
      48,
    )
    return () => {
      clearTimeout(id)
      ctrl.abort()
    }
  }, [c, p.grade, p.ratio, p.subs, time, playing])
  useEffect(() => {
    const node = selected.current
    if (node) {
      const rail = trackRef.current
      if (
        node.offsetLeft < rail.scrollLeft ||
        node.offsetLeft + node.offsetWidth > rail.scrollLeft + rail.clientWidth
      )
        rail.scrollTo({ left: Math.max(0, node.offsetLeft - 60), behavior: 'smooth' })
    }
  }, [i, n])
  useEffect(
    () => () => {
      if (result) URL.revokeObjectURL(result.url)
    },
    [result],
  )
  function playback() {
    if (playing) {
      stop()
      return
    }
    run(
      'Menyiapkan pratinjau…',
      async (signal, tell) => {
        await preview(video.current, p, time >= total - 0.04 ? 0 : time, (t) => seek(t), tell, signal)
        seek(0)
      },
      true,
    )
  }
  function sound(slot, file) {
    if (!file) return
    run('Membaca trek audio…', async (signal) => {
      const track = await soundInfo(file, slot === 'music')
      signal.throwIfAborted()
      change({ [slot]: track })
      if (slot === 'music') notify(track.beats.length + ' ketukan terdeteksi.')
    })
  }
  function sync() {
    try {
      const { cuts, matched } = snapToBeats(p.cuts, p.music.beats)
      if (change({ cuts }, 0)) notify(matched + ' potongan diselaraskan dengan ketukan.')
    } catch (e) {
      fail(e.message)
    }
  }
  function render() {
    open('')
    run('Menyiapkan ekspor…', async (signal, tell) => {
      const blob = await exportMix(p, quality, signal, tell)
      signal.throwIfAborted()
      if (!blob?.size) throw Error('Ekspor kosong. Coba kualitas lebih rendah.')
      setResult({ blob, url: URL.createObjectURL(blob) })
      open('done')
    })
  }
  const [w, h] = dimensions(p.ratio, 360)
  const newProject = () => (unsaved ? open('new') : replace(newMix()))
  const remove = () => {
    const cuts = p.cuts.filter((_, j) => j !== i)
    if (!cuts.length && !window.confirm('Hapus klip terakhir dan subtitle dari draf ini?')) return
    change({ cuts, ...(!cuts.length ? { subs: [] } : {}) }, a.at)
  }
  const getText = () =>
    p.brief
      .trim()
      .split(/\n+|(?<=[.!?])\s+/)
      .map((x) => x.trim())
      .filter(Boolean)
  const pullScript = () => {
    const lines = getText()
    if (!lines.length || !n) return
    if (change({ cuts: p.cuts.map((x, j) => ({ ...x, text: (lines[j] || x.text).slice(0, 96) })) }, 0))
      notify('Teks diterapkan. Periksa setiap klip dan pendekkan kalimat jika perlu.')
  }
  const titleBar = (
    <div className="cuthead">
      <div className="cut-title">
        <small>STUDIO PRO · {unsaved ? 'Draf' : p.modified ? 'Tersimpan' : 'Lokal'}</small>
        <input
          aria-label="Judul film"
          value={p.title}
          maxLength={80}
          onChange={(e) => change({ title: e.target.value })}
          placeholder="Judul film"
        />
      </div>
      <div className="row cutter-buttons">
        <Icon label="Proyek baru" onClick={newProject} disabled={locked}>
          <FilePlus2 />
        </Icon>
        <button
          disabled={locked || !n || !p.title.trim()}
          className="btn pro-save"
          aria-label="Simpan proyek"
          onClick={async () => {
            try {
              const q = await save(p)
              setMix(q)
              markMix(false)
            } catch (e) {
              fail(e.message)
            }
          }}
        >
          <Save />
          <span>Simpan</span>
        </button>
        <button className="btn primary" onClick={() => open('export')} disabled={locked || !n}>
          <Download />
          Ekspor
        </button>
      </div>
    </div>
  )
  const controls = (
    <input
      type="file"
      hidden
      accept="video/*,image/jpeg,image/webp,image/png,image/avif"
      multiple
      ref={importBtn}
      onChange={(e) => {
        const files = Array.from(e.target.files)
        e.target.value = ''
        if (files.length) append(files)
      }}
    />
  )
  const sourceButtons = (
    <div className="source-buttons">
      <button className="btn" onClick={() => go('video', { prompt: p.brief, ratio: p.ratio })}>
        <Sparkles />
        Video AI
      </button>
      <button className="btn" onClick={() => go('assistant')}>
        <MessageCircle />
        Asisten
      </button>
      {!!library.length && (
        <button className="btn" onClick={() => open('library')}>
          <FolderOpen />
          Klip tersimpan
        </button>
      )}
    </div>
  )
  return (
    <div className="cutroom">
      {titleBar}
      {controls}
      <input
        hidden
        type="file"
        ref={audioBtn}
        accept="audio/*"
        onChange={(e) => {
          sound(audioBtn.current.dataset.slot, e.target.files[0])
          e.target.value = ''
        }}
      />
      <input
        hidden
        type="file"
        ref={srtBtn}
        accept=".srt,text/plain"
        onChange={async (e) => {
          const file = e.target.files[0]
          e.target.value = ''
          if (!file) return
          try {
            if (file.size > 180000) throw Error('Ukuran SRT maksimum 180 kB.')
            change({ subs: parseSrt(await file.text(), total) })
            tip('')
          } catch (e) {
            fail(e.message)
          }
        }}
      />
      {err && (
        <div className="note alert pro-error" role="alert">
          {err} <button onClick={() => fail('')}>Tutup</button>
        </div>
      )}
      {!n ? (
        <section className="pro-start">
          <div className="pro-promo">
            <video
              src="./demo/racik-2.mp4"
              playsInline
              autoPlay
              muted
              loop
              preload="metadata"
              aria-label="Contoh produk jeruk berputar dalam animasi 3D"
            />
            <div className="pro-edges">
              <span>Contoh 3D</span>
              <span>9:16</span>
            </div>
          </div>
          <div className="pro-copy">
            <span className="pro-kicker">
              <Clapperboard size={18} /> Editor multiklip
            </span>
            <h1>Rangkai video dari rekamanmu</h1>
            <p>
              Tambahkan beberapa klip sekaligus. Racik memilih cuplikan dari setiap rekaman, lalu kamu
              bisa mengatur urutan, tempo, dan suara.
            </p>
            <fieldset disabled={locked}>
              <button className="btn primary big" onClick={() => importBtn.current.click()}>
                <Plus />
                Pilih video dan foto
              </button>
              <button className="btn big" onClick={() => append([], 'demo')}>
                <Play />
                Coba proyek contoh
              </button>
              <small>Maks. 16 klip · Total 120 detik · Proses lokal</small>
              {p.brief && (
                <details open>
                  <summary>Naskah yang dibawa</summary>
                  <p className="carried">{p.brief}</p>
                </details>
              )}
              {sourceButtons}
            </fieldset>
          </div>
        </section>
      ) : (
        <>
          <div className="mix-grid">
            <div className="cut-surface">
              <div className="screen" style={{ '--ratio': w / h }}>
                <div className="screen-tools">
                  <Select
                    label="Rasio film"
                    options={formats}
                    value={p.ratio}
                    set={(v) => !locked && change({ ratio: v })}
                  />
                </div>
                <span className="screen-mark">
                  {i + 1} / {n}
                </span>
                <canvas
                  width={w}
                  height={h}
                  ref={video}
                  style={{ aspectRatio: w + '/' + h }}
                  aria-label="Monitor video"
                />
              </div>
              <div className="playerbar">
                <Icon label="Awal" disabled={locked} onClick={() => show(0)}>
                  <RotateCcw />
                </Icon>
                <button
                  className="play-cut"
                  aria-label={playing ? 'Jeda' : 'Putar rangkaian'}
                  disabled={!playing && locked}
                  onClick={playback}
                >
                  {playing ? <Pause /> : <Play />}
                </button>
                <span>
                  {mm(time)} <em>/ {mm(total)}</em>
                </span>
                <span className="filler" />
                <Icon
                  label="Urungkan"
                  disabled={locked || !history.current.length}
                  onClick={() => rewind(true)}
                >
                  <Undo2 />
                </Icon>
                <Icon
                  label="Ulangi"
                  disabled={locked || !ahead.current.length}
                  onClick={() => rewind(false)}
                >
                  <Redo2 />
                </Icon>
              </div>
              <fieldset disabled={locked} className="timeline">
                <input
                  aria-label="Posisi putar"
                  type="range"
                  min="0"
                  max={total}
                  step=".01"
                  value={Math.min(total, time)}
                  onChange={(e) => show(+e.target.value)}
                />
                <div className="filmrail" ref={trackRef}>
                  {list.map(({ cut: x, at, duration, i: j }) => (
                    <button
                      key={x.id}
                      title={x.name}
                      ref={j === i ? selected : null}
                      aria-label={'Klip ' + (j + 1) + ' ' + x.name}
                      aria-pressed={i === j}
                      draggable
                      onDragStart={() => (drag.current = j)}
                      onDragEnd={() => (drag.current = null)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault()
                        if (Number.isInteger(drag.current)) rearrange(drag.current, j)
                        drag.current = null
                      }}
                      className="filmcell"
                      style={{ width: clamp(duration * 36, 78, 184) }}
                      onClick={() => show(at)}
                    >
                      <img alt="" draggable={false} src={x.thumb} />
                      <b>{j + 1}</b>
                      <span>
                        {x.insert ? 'Detail · ' : ''}
                        {duration.toFixed(1)} dtk
                      </span>
                      {j === i && (
                        <i style={{ left: clamp(((time - at) / duration) * 100, 0, 99) + '%' }} />
                      )}
                    </button>
                  ))}
                  <button
                    className="film-add"
                    onClick={() => importBtn.current.click()}
                    aria-label="Tambah media"
                  >
                    <Plus />
                  </button>
                </div>
                {p.music && (
                  <div className="beat-view" title={p.music.name}>
                    {p.music.beats
                      .filter((t) => t <= total)
                      .map((t) => (
                        <i key={t} style={{ left: (100 * t) / total + '%' }} />
                      ))}
                    <span>
                      <Music size={14} /> {p.music.name}
                    </span>
                  </div>
                )}
                <div className="edit-shortcuts">
                  <Icon label="Geser ke kiri" disabled={!i} onClick={() => rearrange(i, i - 1)}>
                    <ChevronLeft />
                  </Icon>
                  <Icon
                    label="Geser ke kanan"
                    disabled={i === n - 1}
                    onClick={() => rearrange(i, i + 1)}
                  >
                    <ChevronRight />
                  </Icon>
                  <Icon label="Belah di posisi putar" onClick={divide}>
                    <Scissors />
                  </Icon>
                  <Icon label="Duplikat klip" onClick={() => insert(false)}>
                    <Copy />
                  </Icon>
                  <Icon label="Hapus klip" onClick={remove}>
                    <Trash2 />
                  </Icon>
                  <button className="btn" onClick={() => open('add')}>
                    <Plus />
                    Tambah
                  </button>
                </div>
              </fieldset>
            </div>
            <fieldset disabled={locked} className="edit-shelf">
              <div className="cut-tabs">
                {panels.map(([key, Icon, label]) => (
                  <button key={key} aria-pressed={panel === key} onClick={() => choose(key)}>
                    <Icon />
                    {label}
                  </button>
                ))}
              </div>
              <div className="pro-properties">
                {panel === 'clip' && (
                  <>
                    <div className="cut-name">
                      <b>Klip {i + 1}</b>
                      <span>{c.name}</span>
                      <strong>{a.duration.toFixed(1)} dtk</strong>
                    </div>
                    {!c.photo && (
                      <Range
                        name="Titik awal"
                        value={c.start}
                        max={c.span - c.take}
                        step={0.01}
                        show={mm(c.start)}
                        set={(v) => edit({ start: v }, true)}
                      />
                    )}
                    <Range
                      name={c.photo ? 'Durasi foto' : 'Durasi sumber'}
                      value={c.take}
                      max={c.span}
                      min={0.25}
                      show={mm(c.take)}
                      set={(v) => edit({ take: v, start: Math.min(c.start, c.span - v) }, true)}
                    />
                    {!c.photo && (
                      <div className="pro-pair">
                        <Field label="Kecepatan awal">
                          <Select
                            label="Kecepatan awal"
                            options={speedOpts(c.speed)}
                            value={c.speed}
                            set={(v) => edit({ speed: +v })}
                          />
                        </Field>
                        <Field label="Kecepatan akhir">
                          <Select
                            label="Kecepatan akhir"
                            options={speedOpts(c.endSpeed)}
                            value={c.endSpeed}
                            set={(v) => edit({ endSpeed: +v })}
                          />
                        </Field>
                      </div>
                    )}
                    <button
                      className="btn"
                      onClick={() => insert(true)}
                      disabled={!p.cuts.some((x) => !x.photo && x.asset !== c.asset && !x.insert)}
                    >
                      <ScanLine />
                      Sisipkan detail otomatis
                    </button>
                    <div className="pro-block">
                      <b>Susun otomatis</b>
                      <p>
                        Pilih bagian terbaik dari setiap klip. Pengaturan potongan dan kecepatan akan
                        diganti. Urutan tetap.
                      </p>
                      <div className="pro-pair">
                        <Select
                          label="Tempo"
                          value={pace}
                          set={setPace}
                          options={[
                            ['cepat', 'Cepat'],
                            ['normal', 'Seimbang'],
                            ['cerita', 'Santai'],
                          ]}
                        />
                        <button
                          className="btn primary"
                          onClick={() => {
                            if (change({ cuts: smartCut(p.cuts, pace) }, 0))
                              notify('Cuplikan terpilih. Putar untuk memeriksa hasilnya.')
                          }}
                        >
                          <Sparkles />
                          Susun
                        </button>
                      </div>
                    </div>
                  </>
                )}
                {panel === 'look' && (
                  <>
                    <b>Warna seluruh film</b>
                    <div className="pro-looks">
                      {grades.map(([g, title, filter]) => (
                        <button
                          key={g}
                          aria-pressed={g === p.grade}
                          onClick={() => change({ grade: g })}
                        >
                          <img src={c.thumb} alt="" style={{ filter }} />
                          {title}
                        </button>
                      ))}
                    </div>
                    <b>Bidang klip {i + 1}</b>
                    <Range
                      name="Perbesaran"
                      value={c.zoom}
                      min={1}
                      max={2.3}
                      show={c.zoom.toFixed(2) + '×'}
                      set={(v) => edit({ zoom: v })}
                    />
                    <Range name="Posisi horizontal" value={c.x} set={(v) => edit({ x: v })} />
                    <Range name="Posisi vertikal" value={c.y} set={(v) => edit({ y: v })} />
                    <button className="btn" onClick={() => edit({ zoom: 1, x: 0.5, y: 0.5 })}>
                      Atur ulang bidang
                    </button>
                  </>
                )}

                {panel === 'sound' && (
                  <>
                    {!c.photo && (
                      <Range
                        name={'Suara klip ' + (i + 1)}
                        value={c.volume}
                        set={(v) => edit({ volume: v })}
                      />
                    )}
                    <Range
                      name="Suara seluruh rekaman"
                      value={p.natural}
                      set={(v) => change({ natural: v })}
                    />
                    <small>
                      Perubahan kecepatan klip juga mengubah nada suara aslinya. Gunakan narasi terpisah
                      untuk suara yang stabil.
                    </small>
                    {[
                      ['music', 'Musik', Music, 'trackVolume'],
                      ['voice', 'Narasi', Mic, 'voiceVolume'],
                    ].map(([slot, name, I, key]) => (
                      <div className="pro-block" key={slot}>
                        <div className="between">
                          <b>{name}</b>
                          {p[slot] && (
                            <Icon label={'Hapus ' + name} onClick={() => change({ [slot]: null })}>
                              <Trash2 />
                            </Icon>
                          )}
                        </div>
                        {p[slot] && (
                          <>
                            <small>
                              {p[slot].name} · {mm(p[slot].duration)}
                            </small>
                            <Range
                              name={'Volume ' + name.toLowerCase()}
                              value={p[key]}
                              set={(v) => change({ [key]: v })}
                            />
                          </>
                        )}
                        <button
                          className="btn"
                          onClick={() => {
                            audioBtn.current.dataset.slot = slot
                            audioBtn.current.click()
                          }}
                        >
                          <I />
                          {p[slot] ? 'Ganti ' : 'Pilih '}
                          {name.toLowerCase()}
                        </button>
                        {slot === 'music' && p.music && (
                          <button
                            className="btn primary"
                            onClick={sync}
                            disabled={n < 2 || !p.music.beats.length}
                          >
                            <AudioLines />
                            Ikuti ketukan ({p.music.beats.length})
                          </button>
                        )}
                      </div>
                    ))}
                    <small>
                      Gunakan audio milik sendiri. Kedua trek dimulai dari awal dan berhenti saat video
                      selesai.
                    </small>
                  </>
                )}
                {panel === 'subtitle' && (
                  <>
                    <Field
                      label={'Teks klip ' + (i + 1)}
                      value={c.text}
                      max={96}
                      set={(text) => edit({ text })}
                      placeholder="Opsional, misalnya nama produk"
                    />
                    <Select
                      label="Gaya teks"
                      options={[
                        ['clean', 'Teks bawah'],
                        ['title', 'Judul besar'],
                      ]}
                      value={c.style}
                      set={(style) => edit({ style })}
                    />
                    <div className="pro-block">
                      <b>Subtitle berwaktu</b>
                      <p>
                        Transkripsi bahasa Indonesia dari narasi atau suara klip. Periksa lagi ejaan
                        nama dan waktu ucapan.
                      </p>
                      <button className="btn primary" onClick={() => open('whisper')}>
                        <Mic />
                        Buat subtitle otomatis
                      </button>
                      <div className="pro-pair">
                        <button className="btn" onClick={() => srtBtn.current.click()}>
                          Impor SRT
                        </button>
                        <button
                          className="btn"
                          disabled={!p.subs.length}
                          onClick={() => download(srt(p.subs), p.title + '.srt')}
                        >
                          Unduh SRT
                        </button>
                      </div>
                      {voiceTip && <p>{voiceTip}</p>}
                      <button
                        className="btn"
                        disabled={time > total - 0.1 || p.subs.length >= 250}
                        onClick={() =>
                          change({
                            subs: [
                              ...p.subs,
                              { start: time, end: Math.min(total, time + 1.5), text: '' },
                            ].sort((a, b) => a.start - b.start),
                          })
                        }
                      >
                        <Plus />
                        Tambah di {mm(time)}
                      </button>
                    </div>
                    <div className="cue-list">
                      {p.subs.map((s, j) => {
                        const patch = (fields) =>
                          change({ subs: p.subs.map((x, k) => (j === k ? { ...x, ...fields } : x)) })
                        return (
                          <div className="pro-block" key={j}>
                            <div className="between">
                              <button className="link" onClick={() => show(s.start)}>
                                {mm(s.start)} – {mm(s.end)}
                              </button>
                              <Icon
                                label={'Hapus subtitle ' + (j + 1)}
                                onClick={() => change({ subs: p.subs.filter((_, k) => k !== j) })}
                              >
                                <Trash2 />
                              </Icon>
                            </div>
                            <Field
                              rows={2}
                              label={'Subtitle ' + (j + 1)}
                              max={240}
                              value={s.text}
                              set={(text) => patch({ text })}
                            />
                            <Range
                              name="Mulai"
                              value={s.start}
                              max={s.end - 0.08}
                              show={mm(s.start)}
                              set={(start) => patch({ start })}
                            />
                            <Range
                              name="Selesai"
                              value={s.end}
                              min={s.start + 0.08}
                              max={total}
                              show={mm(s.end)}
                              set={(end) => patch({ end })}
                            />
                          </div>
                        )
                      })}
                    </div>
                  </>
                )}
                {panel === 'plan' && (
                  <>
                    <Field
                      label="Naskah dan arahan"
                      rows={6}
                      value={p.brief}
                      set={(brief) => change({ brief })}
                      placeholder="Tuliskan ide atau satu kalimat singkat per klip"
                      max={6000}
                    />
                    <button
                      className="btn"
                      disabled={!p.brief.trim()}
                      onClick={() => {
                        if (!services.ready) return popup('services')
                        run('Menulis dengan Qwen…', async (signal) => {
                          const brief = await services.run(
                            'script',
                            p.brief + '\nJumlah adegan ' + n + '. Ringkas, satu baris per klip.',
                          )
                          signal.throwIfAborted()
                          change({ brief })
                        })
                      }}
                    >
                      <Sparkles />
                      {services.ready ? 'Tulis ulang dengan Qwen' : 'Pasang Qwen untuk revisi'}
                    </button>
                    <button disabled={!p.brief.trim()} className="btn primary" onClick={pullScript}>
                      <Captions />
                      Terapkan ke klip
                    </button>
                    <small>
                      Teks setiap klip akan diganti. Gunakan satu baris singkat per adegan. Periksa
                      hasilnya lewat menu Subtitle.
                    </small>
                    {sourceButtons}
                  </>
                )}
              </div>
            </fieldset>
          </div>
        </>
      )}
      {job && !playing && (
        <div className="task-running between" role="status">
          <LoaderCircle className="spin" />
          <div>{job}</div>
          <button className="btn" onClick={stop}>
            <Square />
            Hentikan
          </button>
        </div>
      )}
      {dialog === 'new' && (
        <Modal title="Mulai proyek baru?" close={() => open('')}>
          <p>Draf Studio Pro yang belum disimpan akan ditinggalkan.</p>
          <button className="btn" onClick={() => open('')}>
            Kembali ke draf
          </button>
          <button className="btn primary" onClick={() => replace(newMix())}>
            Mulai proyek baru
          </button>
        </Modal>
      )}
      {dialog === 'add' && (
        <Modal title="Tambah ke linimasa" close={() => open('')}>
          <button
            className="btn primary"
            onClick={() => {
              open('')
              importBtn.current.click()
            }}
          >
            <ImagePlus />
            Pilih video dan foto
          </button>
          {sourceButtons}
          <small>Draf tetap ada selama tab terbuka. Simpan proyek sebelum meninggalkan aplikasi.</small>
        </Modal>
      )}
      {dialog === 'library' && (
        <Modal title="Klip tersimpan" close={() => open('')}>
          {library.map((x) => (
            <button className="btn" key={x.id} onClick={() => append(x, 'project')}>
              <Film />
              {x.title}
            </button>
          ))}
        </Modal>
      )}
      {dialog === 'whisper' && (
        <Modal title="Buat subtitle dari ucapan?" close={() => open('')}>
          <p>
            Whisper Tiny bekerja di perangkat. Saat pertama dipakai, browser memuat mesin dan model
            melalui internet. Gunakan Wi-Fi. Audio tetap di perangkat.
          </p>
          <p>
            {p.voice
              ? 'Sumber ucapan dari trek narasi.'
              : 'Sumber ucapan dari suara klip yang tidak dibisukan.'}{' '}
            Hasil akan mengganti daftar subtitle.
          </p>
          <button
            className="btn primary"
            onClick={() => {
              open('')
              run('Memeriksa suara…', async (signal, tell) => {
                const subs = await transcribe(p, tell, signal)
                signal.throwIfAborted()
                change({ subs }, 0)
                tip('')
                notify(subs.length + ' bagian ucapan. Periksa hasil sebelum ekspor.')
              })
            }}
          >
            Mulai transkripsi
          </button>
        </Modal>
      )}
      {dialog === 'export' && (
        <Modal title="Ekspor video" close={() => open('')}>
          <div className="between">
            <b>
              {n} klip · {mm(total)}
            </b>
            <span className="pill">24 fps · {p.ratio}</span>
          </div>
          <Field label="Ukuran video">
            <Select
              label="Ukuran video"
              value={quality}
              set={(v) => qualitySet(+v)}
              options={[540, 720, 1080].map((x, j) => [
                x,
                ['Hemat', 'HD', 'Full HD'][j] + ' · ' + dimensions(p.ratio, x).join(' × '),
              ])}
            />
          </Field>
          <p>
            MP4 jika tersedia, atau WebM sesuai encoder perangkat. Gunakan Hemat untuk uji cepat.
            Pertahankan layar aktif.
          </p>
          {(p.music || p.voice || p.natural > 0) && (
            <small>
              Suara klip ikut diekspor bila formatnya bisa dibaca browser. Dengarkan hasil akhir sebelum
              dibagikan.
            </small>
          )}
          {quality === 1080 && (
            <small>
              Full HD memerlukan lebih banyak memori. Detail gambar mengikuti kualitas rekaman sumber.
            </small>
          )}
          <button className="btn primary" onClick={render}>
            <Download />
            Proses ekspor
          </button>
        </Modal>
      )}
      {dialog === 'done' && result && (
        <Modal
          title="Video siap"
          close={() => {
            open('')
            setResult(null)
          }}
        >
          <video className="finished-cut" src={result.url} controls playsInline />
          <small>
            {(result.blob.size / 1e6).toFixed(1)} MB ·{' '}
            {result.blob.type.includes('mp4') ? 'MP4' : 'WebM'} ·{' '}
            {dimensions(p.ratio, quality).join(' × ')}
          </small>
          <button
            className="btn primary"
            onClick={() =>
              download(
                result.blob,
                (p.title.trim() || 'Racik') + (result.blob.type.includes('mp4') ? '.mp4' : '.webm'),
              )
            }
          >
            <Download />
            Unduh video
          </button>
          <button
            className="btn"
            onClick={() => {
              open('')
              setResult(null)
            }}
          >
            <Check />
            Kembali ke editor
          </button>
        </Modal>
      )}
    </div>
  )
}
