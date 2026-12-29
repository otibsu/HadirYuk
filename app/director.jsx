import { useState, useRef, useEffect } from 'react'
import {
  Clapperboard,
  ScanLine,
  Film,
  Sparkles,
  Video,
  Upload,
  Save,
  Play,
  ArrowRight,
  FileText,
  Wifi,
  RefreshCw,
  LoaderCircle,
  Square,
  ChevronDown,
  Cpu,
  Check,
  Scissors,
  SlidersHorizontal,
  Smartphone,
  Camera,
  PenLine,
} from 'lucide-react'
import { Actions, Field, Select, useStudio, Heading, Modal } from './shared'
import { example, startBrief, intervals, frameSizes, looks, review } from '@/lib/film'
import { compose, defaults, disclaimer, topic } from '@/lib/content'
import { planLocal } from '@/lib/mentor'
import { checkDevice, synthesize } from '@/lib/videoAI'
import { station, paired, connect, relay, remote } from '@/lib/bridge'
import { photo } from '@/lib/client'
import { analyze, editVideo } from '@/lib/footage'
const samples = [
  [
    'BosBambu',
    example,
    'An Indonesian artisan wearing a tan work shirt tightens the final binding of a natural bamboo garden fence, releases his hands and takes one step back. The camera gently follows his movement in warm morning sunlight. Authentic bamboo fibers, coherent shadows, realistic human motion.',
  ],
  [
    'Kopi susu',
    'Barista menuangkan kopi pekat ke gelas berisi es dan susu di kedai.',
    'Close-up in a small Indonesian coffee shop. A barista pours a thin continuous stream of espresso into a glass of iced milk. Brown and white currents swirl around translucent ice cubes. Soft side light and natural movement.',
  ],
  [
    'Produk',
    'Seorang kreator memperagakan ritsleting tas selempang lalu mengeluarkan sebuah buku.',
    'A creator wearing a plain shirt unzips a dark canvas crossbody bag with one hand, then takes out a notebook. Close tracking shot, natural daylight, realistic fabric folds and continuous hand movement.',
  ],
]
const styleMap = [
  'cinematic live action, natural color',
  'handheld smartphone footage, candid',
  'close product demonstration',
  'observational documentary style',
  'professional studio lighting',
  'narrative short film',
]
const methods = [
  ['ai', 'Teks ke video', Sparkles],
  ['record', 'Rekaman HP', Camera],
  ['story', 'Naskah', FileText],
]
function captionLines(text) {
  const lines = []
  for (const sentence of text.trim().split(/\n+|(?<=[.!?])\s+/)) {
    let line = ''
    for (const w of sentence.split(/\s+/)) {
      if (line && line.length + w.length >= 49) {
        lines.push(line)
        line = ''
      }
      line = (line + ' ' + w).trim()
    }
    if (line) lines.push(line)
  }
  return lines.slice(0, 12).join('\n').slice(0, 600)
}
const known = (t) => samples.find((x) => t === x[1])
export function Director() {
  const { seed, pref, services: s, save, go, open, popup, notify } = useStudio()
  const [tab, switchTo] = useState(seed.method || (seed.script ? 'story' : 'ai'))
  const [b, set] = useState(() => ({
    ...startBrief(seed, pref),
    product: seed.product,
    benefit: seed.benefit,
    offer: seed.offer,
  }))
  const [length, duration] = useState([2, 3, 5].includes(seed.duration) ? seed.duration : 3)
  const [quality, choose] = useState('draft'),
    [random, roll] = useState(() => Math.floor(Math.random() * 1000000))
  const [raw, script] = useState(seed.script || ''),
    [prompt, override] = useState(''),
    [device, check] = useState(null),
    [show, dialog] = useState(''),
    [err, error] = useState('')
  const [busy, work] = useState(''),
    ctrl = useRef(),
    picker = useRef(),
    resultPanel = useRef(),
    vid = useRef()
  const [file, pick] = useState(null),
    [url, source] = useState(''),
    [span, total] = useState(0),
    [start, from] = useState(0),
    [clip, limit] = useState(5),
    [scores, rate] = useState([])
  const [audio, sound] = useState(false),
    [overlay, write] = useState(null),
    [withText, enable] = useState(true)
  const [plan, update] = useState(null),
    [index, focus] = useState(0)
  const [native, enableNative] = useState(false),
    [engine, setEngine] = useState('browser'),
    [reference, setPhoto] = useState('')
  const [pin, code] = useState(''),
    [linked, link] = useState(paired)
  const [waiting, progress] = useState(''),
    [last, previous] = useState('')
  const pair = station === 'hp',
    locked = !!busy || s.busy
  const ctx = plan || planLocalPreview(b)
  const vprompt = (
    prompt ||
    [
      known(b.brief)?.[2] || b.brief.trim(),
      b.look && styleMap[looks.indexOf(b.look)],
      'Natural subject motion and contact, consistent lighting, accurate anatomy, one continuous shot.',
    ]
      .filter(Boolean)
      .join(' ')
  ).slice(0, 1550)
  const onPC = pair && native && engine === 'native'
  const videoSettings = {
    duration: length,
    ratio: b.ratio,
    prompt: vprompt,
    quality,
    seed: random,
    ...(onPC ? { engine: 'native', image: reference } : {}),
  }
  const patch = (v) => {
    set((x) => ({ ...x, ...v }))
    if ('brief' in v) {
      override('')
      script('')
      write(null)
    }
    update(null)
    focus(0)
    error('')
  }
  useEffect(
    () => () => {
      ctrl.current?.abort()
    },
    [],
  )
  useEffect(() => {
    if (!file) return
    const u = URL.createObjectURL(file)
    source(u)
    return () => URL.revokeObjectURL(u)
  }, [file])
  useEffect(() => {
    if (pair || tab !== 'ai') return
    let active = true
    checkDevice().then((x) => {
      if (active) check(x)
    })
    return () => {
      active = false
    }
  }, [tab, pair])
  useEffect(() => {
    if (!locked) return
    const fn = (e) => {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', fn)
    return () => window.removeEventListener('beforeunload', fn)
  }, [locked])
  useEffect(() => {
    if (pair && linked && !locked) {
      const read = () =>
        relay('read')
          .then((v) => {
            enableNative(!!v.native)
            previous(v.state === 'done' ? v.id : '')
            if (['busy', 'ready'].includes(v.state)) progress(v.detail)
            else progress('')
          })
          .catch(() => link(false))
      read()
      const id = setInterval(read, 5000)
      return () => clearInterval(id)
    }
  }, [pair, linked, locked])
  async function action(fn) {
    if (locked || ctrl.current) return
    const c = new AbortController()
    ctrl.current = c
    error('')
    work('Menyiapkan…')
    dialog('')
    let result
    try {
      result = await fn(work, c.signal)
      c.signal.throwIfAborted()
    } catch (e) {
      error(
        c.signal.aborted
          ? 'Proses dihentikan.'
          : e.message || 'Proses belum berhasil. Periksa memori dan dukungan perangkat.',
      )
      result = null
    } finally {
      work('')
      ctrl.current = null
    }
    if (result?.blob) finish(result)
  }
  function finish({ blob, detail, seconds, caption }) {
    if (!blob.size) {
      error('Hasil ekspor kosong. Coba lagi dengan durasi lebih pendek.')
      return
    }
    const title = ctx?.title || file?.name?.replace(/\.[^.]*$/, '') || 'Video lokal'
    open({
      ...compose({ ...defaults, ratio: b.ratio, duration: seconds, prompt: b.brief || title }, pref),
      kind: tab === 'record' ? 'Rekaman HP' : 'Klip AI',
      title,
      caption: caption || ctx?.caption || '',
      notes: detail,
      clip: URL.createObjectURL(blob),
    })
  }
  function enter(id) {
    switchTo(id)
    error('')
  }
  function pickFile(f) {
    if (!f) return
    if (f.size > 120 * 1024 * 1024 || !f.type.startsWith('video/')) {
      error('Gunakan video hingga 120 MB.')
      return
    }
    pick(f)
    rate([])
    from(0)
    total(0)
    error('')
  }
  async function language(task) {
    if (!s.ready) {
      popup('services')
      return
    }
    error('')
    try {
      const v = await s.run(
        task,
        [b.brief, b.audience, b.cta].filter(Boolean).join('\n'),
        task === 'wan' ? override : script,
      )
      if (task === 'wan') override(v.slice(0, 1550))
      else {
        script(v)
        enter('story')
        showResult()
      }
    } catch (e) {
      error(e.message)
    }
  }
  function useSample(x) {
    patch({
      brief: x[1],
      brand: x[0] === 'BosBambu' ? 'BosBambu' : '',
      benefit: '',
      offer: '',
      product: '',
      cta: x[0] === 'BosBambu' ? 'Konsultasikan ukuran pagar Anda.' : '',
      audience: '',
    })
  }
  function draft() {
    if (!b.brief.trim()) return
    const next = planLocal({ ...b, duration: Math.max(5, b.duration) })
    update(next)
    focus(0)
    showResult()
  }
  function showResult() {
    requestAnimationFrame(() =>
      resultPanel.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }),
    )
  }
  function draftText() {
    return [
      ctx.title,
      ...ctx.shots.map(
        (v, i) =>
          intervals(Math.max(5, b.duration), ctx.shots.length)[i].join('–') +
          ' dtk · ' +
          v.action +
          ' ' +
          v.camera +
          '\n' +
          v.line,
      ),
      ctx.caption,
      raw,
    ]
      .filter(Boolean)
      .join('\n\n')
  }
  const lines = overlay ?? ctx?.shots.map((x) => x.line).join('\n') ?? ''
  const generate = () =>
    action(async (tell, signal) => {
      const result = await (pair ? remote : synthesize)(videoSettings, tell, signal)
      return { blob: result, detail: vprompt, seconds: length }
    })
  const blocked = locked || !b.brief.trim()
  const ratio = (
    <Field label="Rasio">
      <Select label="Rasio" value={b.ratio} options={frameSizes} set={(ratio) => patch({ ratio })} />
    </Field>
  )
  const controls = (
    <div className="stack">
      <Field
        label="Topik atau aksi utama"
        max={1500}
        rows={4}
        value={b.brief}
        set={(brief) => patch({ brief })}
        placeholder="Contoh, barista menuang espresso ke dalam gelas berisi es dan susu…"
      />
      <div className="tags row wrap">
        {samples.map((x) => (
          <button type="button" key={x[0]} onClick={() => useSample(x)}>
            {x[0]}
          </button>
        ))}
      </div>
    </div>
  )
  return (
    <div className="local-studio stack">
      <div className="between wrap">
        <h1>Studio video</h1>
        <button className="btn" onClick={() => popup('services')} disabled={locked}>
          <Cpu />
          AI Lokal
        </button>
      </div>
      <div className="modebar">
        {methods.map(([id, title, Icon]) => (
          <button key={id} disabled={locked} aria-pressed={id === tab} onClick={() => enter(id)}>
            <Icon size={18} />
            {title}
          </button>
        ))}
      </div>
      <fieldset disabled={locked} className="workspace">
        {tab === 'ai' ? (
          <div className="columns local-grid">
            <section className="panel stack">
              {controls}
              <div className="duo">
                {ratio}
                <Field label="Durasi klip">
                  <Select
                    label="Durasi klip"
                    options={[
                      [2, '2 detik'],
                      [3, '3 detik'],
                      [5, '5 detik'],
                    ]}
                    value={length}
                    set={(v) => duration(+v)}
                  />
                </Field>
              </div>
              <Field label="Gaya video">
                <Select
                  label="Gaya video"
                  options={looks}
                  value={b.look}
                  set={(look) => {
                    patch({ look })
                    override('')
                  }}
                />
              </Field>
              <details className="extra">
                <summary>
                  Prompt dan kualitas
                  <SlidersHorizontal size={17} />
                </summary>
                <Field
                  label="Prompt yang dipakai Wan"
                  value={vprompt}
                  set={override}
                  rows={6}
                  max={1550}
                />
                <button className="link" onClick={() => override('')}>
                  Susun ulang dari topik
                </button>
                <Field label="Kualitas">
                  <Select
                    label="Kualitas"
                    value={quality}
                    options={[
                      ['draft', onPC ? 'Uji · 22 langkah' : 'Uji cepat · sisi pendek 256 px'],
                      ['detail', onPC ? 'Detail · 42 langkah' : 'Detail · sisi pendek 480 px'],
                    ]}
                    set={choose}
                  />
                </Field>
                <button className="link" onClick={() => roll(Math.floor(Math.random() * 1000000))}>
                  <RefreshCw />
                  Acak variasi · {random}
                </button>
              </details>
              {!pair && (
                <button className="btn" disabled={blocked} onClick={() => language('wan')}>
                  <PenLine />
                  {s.ready ? 'Susun prompt Inggris dengan Qwen' : 'Pasang Qwen untuk menyusun prompt'}
                </button>
              )}
            </section>
            <section className="stack">
              <div className="panel stack">
                <button
                  className="btn"
                  onClick={() =>
                    go('cut', { ...seed, outline: raw || b.brief, title: ctx?.title, ratio: b.ratio })
                  }
                >
                  <Scissors />
                  Gabungkan klip di Studio Pro
                </button>
                <div className="clip-banner">
                  <img src="./art/frame.webp" alt="" />
                  <span>{onPC ? 'Wan 2.2 · 5B' : 'Wan 2.1 · 1,3B'}</span>
                </div>
                {pair ? (
                  <>
                    <h2>Proses lewat komputer</h2>
                    <p>
                      Prompt, setelan dan foto pilihan dikirim lewat Wi-Fi pribadi. Setujui di layar
                      komputer.
                    </p>
                    {linked ? (
                      <>
                        <p className="positive">
                          <Check size={16} />
                          Komputer terhubung
                        </p>
                        {native ? (
                          <Field label="Mesin di komputer">
                            <Select
                              label="Mesin di komputer"
                              options={[
                                ['browser', 'Wan 2.1 · dari teks'],
                                ['native', 'Wan 2.2 · foto atau teks'],
                              ]}
                              value={engine}
                              set={(value) => {
                                setEngine(value)
                                if (value === 'browser') setPhoto('')
                              }}
                            />
                          </Field>
                        ) : (
                          <small>
                            Untuk membuat video dari foto, jalankan mode Wan 2.2 di komputer sesuai
                            README.
                          </small>
                        )}
                        {onPC && (
                          <>
                            <label className="field">
                              <span>Foto awal · opsional</span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={async (e) => {
                                  const f = e.target.files?.[0]
                                  e.target.value = ''
                                  if (f)
                                    try {
                                      const jpg = await photo(f)
                                      if (jpg.length > 2800000) throw Error('Kecilkan ukuran foto.')
                                      setPhoto(jpg)
                                      error('')
                                    } catch (ex) {
                                      error(ex.message)
                                    }
                                }}
                              />
                            </label>
                            {reference && (
                              <>
                                <img
                                  src={reference}
                                  alt="Foto awal"
                                  style={{ maxHeight: 190, objectFit: 'contain' }}
                                />
                                <button className="btn" onClick={() => setPhoto('')}>
                                  Lepas foto
                                </button>
                              </>
                            )}
                            <small>
                              Wan 2.2 memakai rasio foto bila ada. Gunakan foto sesuai bentuk hasil.
                              Model membuat klip tanpa suara.
                            </small>
                            {b.ratio === '1:1' && <small>Pilih 9:16 atau 16:9 untuk Wan 2.2.</small>}
                          </>
                        )}
                        {waiting && <small>{waiting}</small>}
                        {last && (
                          <button
                            className="btn"
                            onClick={() =>
                              action(async (_, signal) => ({
                                blob: await relay('video', last, signal),
                                seconds: length,
                                detail: 'Hasil terakhir dari komputer.',
                              }))
                            }
                          >
                            Ambil video terakhir
                          </button>
                        )}
                        <button
                          className="btn primary"
                          disabled={blocked || !!waiting || (onPC && b.ratio === '1:1')}
                          onClick={() => dialog('confirm')}
                        >
                          Kirim ke komputer
                        </button>
                      </>
                    ) : (
                      <>
                        <Field
                          label="Kode dari komputer"
                          value={pin}
                          set={code}
                          max={12}
                          autoComplete="off"
                        />
                        <button
                          className="btn"
                          disabled={!pin.trim()}
                          onClick={async () => {
                            try {
                              connect(pin)
                              enableNative(!!(await relay('read')).native)
                              link(true)
                              error('')
                            } catch (e) {
                              error(e.message)
                            }
                          }}
                        >
                          Sambungkan
                        </button>
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <h2>Video dari teks</h2>
                    <p>
                      Klip bergerak tanpa suara. Model berjalan di GPU perangkat ini dan perlu unduhan
                      awal sekitar 6,7 GB.
                    </p>
                    <div className={'note ' + (device?.ok ? '' : 'warn')}>
                      <b>
                        {device?.ok
                          ? 'Pemeriksaan awal selesai'
                          : device
                            ? 'Perlu perangkat lain'
                            : 'Memeriksa perangkat…'}
                      </b>
                      <p>{device?.warning || device?.reason}</p>
                    </div>
                    {device?.ok ? (
                      <button
                        className="btn primary big"
                        disabled={blocked}
                        onClick={() => dialog('confirm')}
                      >
                        <Sparkles />
                        Buat klip di perangkat
                      </button>
                    ) : (
                      <button className="btn primary big" onClick={() => enter('record')}>
                        <Camera />
                        Pakai rekaman HP
                      </button>
                    )}
                    <button className="btn" onClick={() => dialog('wifi')}>
                      <Wifi />
                      Foto atau teks via komputer
                    </button>
                  </>
                )}
              </div>
              <button className="link" onClick={() => enter('story')}>
                Susun naskah dan caption <ArrowRight />
              </button>
            </section>
          </div>
        ) : tab === 'record' ? (
          <div className="columns local-grid">
            <section className="panel stack">
              <button
                className="btn primary"
                onClick={() =>
                  go('cut', { addition: file || undefined, outline: raw || b.brief, ratio: b.ratio })
                }
              >
                <Scissors />
                Edit beberapa klip di Studio Pro
              </button>
              <h2>Pilih cuplikan terbaik</h2>
              <p>Racik Mini menilai gerakan, ketajaman, kontras, dan cahaya. Video asli tetap di HP.</p>
              <input
                hidden
                type="file"
                ref={picker}
                accept="video/*"
                onChange={(e) => {
                  pickFile(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
              {url && (
                <video
                  ref={vid}
                  controls={!locked}
                  playsInline
                  className="original"
                  preload="auto"
                  src={url}
                  onLoadedMetadata={(e) => {
                    const len = e.target.duration
                    if (!isFinite(len) || len < 2 || len > 90.1) {
                      error('Pilih rekaman berdurasi 2–90 detik.')
                      return
                    }
                    total(len)
                    limit(Math.min(5, Math.floor(len)))
                  }}
                  onError={() => error('Format belum didukung. Coba MP4 H.264.')}
                />
              )}
              <button
                className={'btn ' + (!file ? 'primary big' : '')}
                onClick={() => picker.current.click()}
              >
                <Upload />
                {file ? 'Ganti rekaman' : 'Pilih rekaman HP'}
              </button>
              <small>2–90 detik · Maks. 120 MB · MP4 dianjurkan</small>
              {!!span && (
                <>
                  <Field label={'Durasi hasil · ' + clip + ' detik'}>
                    <input
                      aria-label="Durasi hasil"
                      type="range"
                      min="2"
                      max={Math.min(30, Math.floor(span))}
                      value={clip}
                      onChange={(e) => {
                        limit(+e.target.value)
                        from(Math.min(start, span - +e.target.value))
                        rate([])
                      }}
                    />
                  </Field>
                  <button
                    className="btn"
                    onClick={() =>
                      action(async (tell, signal) => {
                        const r = await analyze(vid.current, clip, tell, signal)
                        from(r.start)
                        rate(r.scores)
                      })
                    }
                  >
                    <ScanLine />
                    Pilih otomatis
                  </button>
                  {!!scores.length && (
                    <div className="scores" aria-label="Penilaian gerak dan kualitas">
                      {scores.map((n, i) => (
                        <i
                          key={i}
                          className={
                            ((i + 0.5) * span) / scores.length >= start &&
                            ((i + 0.5) * span) / scores.length < start + clip
                              ? 'hit'
                              : ''
                          }
                          style={{ height: 6 + n * 94 + '%' }}
                        />
                      ))}
                    </div>
                  )}
                  <Field
                    label={
                      'Mulai ' +
                      start.toFixed(1) +
                      ' dtk · selesai ' +
                      (start + clip).toFixed(1) +
                      ' dtk'
                    }
                  >
                    <input
                      aria-label="Titik mulai"
                      type="range"
                      min="0"
                      max={Math.max(0, span - clip)}
                      step=".1"
                      value={start}
                      onChange={(e) => {
                        from(+e.target.value)
                        vid.current.pause()
                        vid.current.currentTime = +e.target.value
                      }}
                    />
                  </Field>
                </>
              )}
            </section>
            <section className="panel stack">
              <Field
                label="Produk atau topik"
                value={b.brief}
                rows={2}
                max={1500}
                set={(brief) => patch({ brief })}
                placeholder="Pagar bambu untuk rumah"
              />
              {ratio}
              <label className="check">
                <input type="checkbox" checked={withText} onChange={(e) => enable(e.target.checked)} />
                Tambahkan teks di video
              </label>
              {withText && (
                <Field
                  label="Satu baris per adegan"
                  value={lines}
                  max={600}
                  rows={4}
                  set={write}
                  placeholder="Tulis pembuka, isi, dan ajakan…"
                />
              )}
              <label className="check">
                <input type="checkbox" checked={audio} onChange={(e) => sound(e.target.checked)} />
                Pertahankan suara asli
              </label>
              <small>
                Video dipotong dari tengah bidang sesuai rasio. Biarkan layar aktif saat ekspor.
              </small>
              <button
                className="btn primary big"
                disabled={!span}
                onClick={() =>
                  action(async (tell, signal) => {
                    vid.current.pause()
                    const out = await editVideo(
                      {
                        video: vid.current,
                        file,
                        start,
                        duration: clip,
                        lines: withText
                          ? lines
                              .split('\n')
                              .map((t) => t.trim())
                              .filter(Boolean)
                              .slice(0, 12)
                          : [],
                        color: pref.color,
                        ratio: b.ratio,
                        sound: audio,
                      },
                      tell,
                      signal,
                    )
                    return {
                      blob: out,
                      seconds: clip,
                      detail:
                        'Rekaman · ' + start.toFixed(1) + '–' + (start + clip).toFixed(1) + ' detik',
                    }
                  })
                }
              >
                <Scissors />
                Ekspor cuplikan
              </button>
            </section>
          </div>
        ) : (
          <div className="columns local-grid">
            <section className="panel stack">
              {controls}
              <div className="duo">
                <Field label="Durasi naskah">
                  <Select
                    label="Durasi naskah"
                    value={Math.max(5, b.duration)}
                    set={(v) => patch({ duration: +v })}
                    options={[5, 8, 10, 12, 15, 20, 25, 30].map((x) => [x, x + ' dtk'])}
                  />
                </Field>
                <Field
                  label="Audiens"
                  value={b.audience}
                  set={(audience) => patch({ audience })}
                  placeholder="Pemilik rumah"
                />
              </div>
              <Field
                label="Ajakan"
                value={b.cta}
                set={(cta) => patch({ cta })}
                placeholder="Hubungi kami untuk konsultasi"
              />
              <label className="check">
                <input
                  type="checkbox"
                  checked={b.affiliate}
                  onChange={(e) => patch({ affiliate: e.target.checked })}
                />
                Keterangan afiliasi
              </label>
              <button className="btn primary big" disabled={blocked} onClick={draft}>
                <Clapperboard />
                Susun adegan
              </button>
              <button className="btn" disabled={blocked} onClick={() => language('script')}>
                <Sparkles />
                {s.ready ? 'Tulis naskah dengan Qwen' : 'Pasang penulis lokal'}
              </button>
            </section>
            <section className="panel stack" ref={resultPanel} style={{ scrollMarginTop: 80 }}>
              {raw && <Field label="Draf asisten" rows={6} max={6000} value={raw} set={script} />}
              {ctx ? (
                <>
                  <div className="between wrap">
                    <h2>{ctx.label}</h2>
                    <span className="pill">Racik Mini</span>
                  </div>
                  <small>Prediksi topik dan pola adegan. Periksa teks sebelum digunakan.</small>
                  <div className="take-list">
                    {intervals(Math.max(5, b.duration), ctx.shots.length).map(([a, z], i) => (
                      <button key={i} aria-pressed={i === index} onClick={() => focus(i)}>
                        <b>0{i + 1}</b>
                        <span>
                          {a}–{z} dtk
                        </span>
                      </button>
                    ))}
                  </div>
                  {['action', 'camera', 'line'].map((k, i) => (
                    <Field
                      key={k}
                      label={['Aksi', 'Kamera', 'Teks layar'][i]}
                      value={ctx.shots[index]?.[k]}
                      rows={i === 2 ? 1 : 2}
                      max={450}
                      set={(v) => {
                        update({
                          ...ctx,
                          shots: ctx.shots.map((r, j) => (j === index ? { ...r, [k]: v } : r)),
                        })
                        write(null)
                      }}
                    />
                  ))}
                  <Field
                    label="Caption"
                    value={ctx.caption}
                    set={(caption) => update({ ...ctx, caption })}
                    rows={4}
                    max={4500}
                  />
                  {review({ ...b, voice: 'Tanpa suara' }, ctx).map((t) => (
                    <small key={t}>{t}</small>
                  ))}
                  <Actions title={ctx.title} text={draftText()} />
                  <button
                    className="btn"
                    onClick={() =>
                      save({
                        ...compose({ ...defaults, prompt: b.brief }, pref),
                        title: ctx.title,
                        kind: 'Konsep',
                        caption: draftText(),
                      }).catch((e) => error(e.message))
                    }
                  >
                    <Save />
                    Simpan naskah
                  </button>
                  <button
                    className="btn primary"
                    onClick={() => {
                      override(
                        [b.brief, ctx.shots[index].action, ctx.shots[index].camera]
                          .join(' ')
                          .slice(0, 1550),
                      )
                      enter('ai')
                    }}
                  >
                    Buat klip adegan {index + 1}
                    <ArrowRight />
                  </button>
                  <button
                    className="btn"
                    onClick={() => {
                      if (raw) {
                        const lines = captionLines(raw)
                        write(lines)
                        if (raw.trim().length > lines.length + 10)
                          notify('Periksa teks layar. Maksimal 12 baris atau 600 karakter.')
                      }
                      enter('record')
                    }}
                  >
                    Gunakan di rekaman HP
                  </button>
                  <button
                    className="btn"
                    onClick={() =>
                      go('cut', {
                        outline: raw || ctx.shots.map((x) => x.line).join('\n'),
                        title: ctx.title,
                        ratio: b.ratio,
                      })
                    }
                  >
                    <Scissors />
                    Kirim naskah ke Studio Pro
                  </button>
                </>
              ) : (
                <p>
                  Tulis topik atau pilih contoh. Di sini Anda dapat menyunting setiap adegan dan
                  caption.
                </p>
              )}
            </section>
          </div>
        )}
      </fieldset>
      {err && (
        <div className="note alert feedback" role="alert">
          {err.length > 320
            ? 'Terjadi kendala perangkat. Coba klip lebih pendek atau gunakan rekaman HP.'
            : err}
        </div>
      )}
      {locked && (
        <div className="task-running between" role="status">
          <LoaderCircle className="spin" />
          <div>{busy || 'Qwen sedang menulis…'}</div>
          <button
            className="btn"
            onClick={() => {
              ctrl.current?.abort()
              s.cancel()
            }}
          >
            <Square />
            Hentikan
          </button>
        </div>
      )}
      {show === 'confirm' && (
        <Modal
          title={pair ? 'Kirim prompt ke komputer?' : 'Jalankan Wan di perangkat?'}
          close={() => dialog('')}
        >
          <p>
            {length} detik · {b.ratio} · tanpa audio · {quality === 'draft' ? 'uji cepat' : 'detail'}
          </p>
          <div className="output source-copy">{vprompt}</div>
          <p>
            {pair
              ? (onPC && reference
                  ? 'Foto dan prompt dikirim ke komputer pribadi dengan Wan 2.2.'
                  : 'Prompt dikirim ke komputer di jaringan pribadi Anda.') +
                ' Periksa dan setujui tugas di layar komputer.'
              : 'Jika belum tersimpan, model akan diunduh dari Hugging Face, sekitar 6,7 GB. Gunakan Wi-Fi. Pembuatan video bisa lama atau gagal jika memori habis. Jangan tutup tab selama pemrosesan.'}
          </p>
          <button className="btn primary" onClick={generate}>
            {pair ? 'Kirim ke komputer' : 'Lanjut dan buat video'}
          </button>
        </Modal>
      )}
      {show === 'wifi' && (
        <Modal title="Produksi lewat Wi-Fi" close={() => dialog('')}>
          <p>
            Buka paket Racik AI Lokal di komputer dengan GPU dan Chrome atau Edge. Pastikan HP dan
            komputer di Wi-Fi pribadi yang sama.
          </p>
          <ol>
            <li>
              Jalankan Mulai-WiFi.bat di Windows dengan Python 3 atau jalankan python3 runtime/wifi.py.
            </li>
            <li>
              Buka alamat HP yang muncul di terminal, termasuk bagian #hp. Masuk ke Video AI dan
              masukkan kode sementara.
            </li>
            <li>
              Untuk foto ke video, aktifkan Wan 2.2 sesuai README dan pilih mesin Wan 2.2 di HP. Kirim
              tugas, setujui di komputer, lalu tambahkan hasil ke Studio Pro.
            </li>
          </ol>
          <small>
            Sambungan HTTP dalam jaringan pribadi. Hindari Wi-Fi publik. Proyek di alamat ini terpisah
            dari versi di komputer.
          </small>
        </Modal>
      )}
    </div>
  )
}
function planLocalPreview(b) {
  return b.brief.trim() ? planLocal({ ...b, duration: Math.max(5, b.duration) }) : null
}
