'use client'
import { useState, useRef, useEffect } from 'react'
import {
  Play,
  Pause,
  RotateCcw,
  ImagePlus,
  Images,
  Plus,
  Trash2,
  AudioLines,
  ChevronUp,
  ChevronDown,
  Save,
  Download,
  Film,
  FileText,
  WandSparkles,
  Sparkles,
  X,
  Check,
} from 'lucide-react'
import { sizes, loadPics, paint, render } from '@/lib/render'
import { clock, catalog, compose, defaults, ratios, durations } from '@/lib/content'
import { download } from '@/lib/client'
import { useStudio, Field, Actions, Picture, Modal, Select } from './shared'
function Player({ p, control, setControl }) {
  const ref = useRef(),
    music = useRef()
  const [state, set] = useState({ t: 0, play: true }),
    [pics, load] = useState(new Map()),
    [err, error] = useState('')
  const { t, play } = control || state,
    change = setControl || set,
    max = p.duration
  const signature = [...new Set(p.scenes.map((s) => s.image))].join('|')
  useEffect(() => {
    let live = true
    error('')
    loadPics(p)
      .then((v) => {
        if (live) load(v)
      })
      .catch(() => {
        if (live) error('Foto tidak terbaca. Ganti foto adegan ini.')
      })
    return () => {
      live = false
    }
  }, [signature])
  useEffect(() => {
    if (!play || !pics.size) return
    const start = performance.now() - Math.min(t, max) * 1000
    let id
    function tick(now) {
      const seconds = Math.max(0, (now - start) / 1000)
      change({ t: Math.min(max, seconds), play: seconds < max })
      if (seconds < max) id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [play, max, pics, change])
  useEffect(() => {
    if (ref.current && pics.size) paint(ref.current, p, pics, Math.min(max, t))
  }, [t, pics, p, max])
  useEffect(() => {
    const a = music.current
    if (!a) return
    if (play) {
      a.currentTime = t
      a.play().catch(() => error('Audio belum dapat diputar.'))
    } else a.pause()
    return () => a.pause()
  }, [play, p.audio])
  const [w, h] = sizes[p.ratio],
    icon = play ? (
      <Pause fill="currentColor" />
    ) : t >= max ? (
      <RotateCcw />
    ) : (
      <Play fill="currentColor" />
    )
  const toggle = () => change({ play: !play, t: t >= max ? 0 : t })
  return (
    <div className="player">
      {p.audio && <audio preload="auto" ref={music} src={p.audio} />}
      <div className="stage">
        <button aria-label={play ? 'Jeda pratinjau' : 'Putar pratinjau'} onClick={toggle}>
          <canvas width={w} height={h} ref={ref} />
          {!play && <span className="centerplay">{icon}</span>}
        </button>
        {err && <p className="note alert">{err}</p>}
      </div>
      <div className="transport">
        <button aria-label={play ? 'Jeda' : 'Putar'} className="icon" onClick={toggle}>
          {icon}
        </button>
        {clock(t)}
        <input
          type="range"
          min="0"
          max={max}
          step=".01"
          aria-label="Posisi video"
          value={Math.min(max, t)}
          onChange={(e) => change({ t: +e.target.value, play: false })}
        />
        {clock(max)}
      </div>
    </div>
  )
}
export function Preview({ card, close }) {
  const { open, pref } = useStudio(),
    [p] = useState(() => compose(defaults, undefined, card))
  return (
    <Modal title={card.title} close={close} wide>
      <div className="sample">
        <Player p={p} />
        <div className="stack">
          <div className="row wrap tags">
            <span>{card.category}</span>
            <span>9:16</span>
            <span>{card.duration} dtk</span>
          </div>
          <h3>Naskah video</h3>
          <ol>
            {card.lines.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <p>Ganti foto dan teks untuk menyesuaikan video dengan produkmu.</p>
          <button className="btn primary" onClick={() => open(compose(defaults, pref, card))}>
            <Film />
            Gunakan template
          </button>
        </div>
      </div>
    </Modal>
  )
}
function Exporter({ p, close }) {
  const [progress, update] = useState(-1),
    [result, done] = useState(null),
    [err, setErr] = useState(''),
    ref = useRef()
  const working = progress >= 0 && !result,
    ext = result?.type === 'video/mp4' ? 'mp4' : 'webm'
  async function run() {
    const ac = new AbortController()
    ref.current = ac
    update(0)
    setErr('')
    try {
      const blob = await render(p, update, ac.signal)
      if (!blob.size) throw Error('Video kosong. Coba lagi.')
      done(blob)
    } catch (e) {
      if (!ac.signal.aborted) {
        update(-1)
        setErr(e.message)
      }
    }
  }
  useEffect(() => () => ref.current?.abort(), [])
  return (
    <Modal title="Ekspor video" close={close} lock={working}>
      <div className="export-meta">
        <img src={p.scenes[0].image} alt="" />
        <div>
          <h3>{p.title}</h3>
          <p>
            {sizes[p.ratio].join(' × ')} · {p.duration} detik ·{' '}
            {p.audio ? 'Dengan audio' : 'Tanpa audio'}
          </p>
        </div>
      </div>
      {err && <div className="note alert">{err}</div>}
      {working ? (
        <>
          <b>Memproses video · {progress}%</b>
          <progress max={100} value={progress} />
          <p>Biarkan tab ini tetap terbuka selama video diproses.</p>
          <button className="btn" onClick={close}>
            Batalkan
          </button>
        </>
      ) : result ? (
        <>
          <p className="success">
            <Check />
            Video siap · {ext.toUpperCase()} · {(result.size / 1048576).toFixed(1)} MB
          </p>
          <button className="btn primary" onClick={() => download(result, p.title + '.' + ext)}>
            <Download />
            Unduh video
          </button>
        </>
      ) : (
        <>
          <p>
            Video dibuat di perangkat ini. Format MP4 digunakan jika didukung browser. Pilihan kedua
            adalah WebM.
          </p>
          <button className="btn primary" onClick={run}>
            <Film />
            Proses video
          </button>
        </>
      )}
    </Modal>
  )
}
export function Editor({ p, update, dirty }) {
  const { pref, save, busy, notify, services, popup, go, open } = useStudio()
  const [tab, choose] = useState(0),
    [control, set] = useState({ t: 0, play: false }),
    [picker, pick] = useState(-2),
    [exporting, exp] = useState(false),
    [thinking, wait] = useState(false)
  const visual = ['Video', 'Iklan'].includes(p.kind),
    count = p.scenes.length,
    idx = Math.min(count - 1, Math.floor((control.t * count) / p.duration))
  const audio = useRef()
  function seek(i, n = count) {
    set({ t: Math.min(p.duration, ((i + 0.2) * p.duration) / n), play: false })
  }
  function changeScenes(scenes) {
    const before = p.scenes.map((s) => s.text).join('\n'),
      after = scenes.map((s) => s.text).join('\n')
    update({
      scenes,
      ...(before && p.caption.includes(before)
        ? { caption: p.caption.replace(before, () => after) }
        : {}),
    })
  }
  function line(i, delta) {
    changeScenes(p.scenes.map((s, n) => (n === i || i === -1 ? { ...s, ...delta } : s)))
  }
  function move(i, d) {
    const scenes = p.scenes.slice()
    if (!d) scenes.splice(i, 1)
    else [scenes[i], scenes[i + d]] = [scenes[i + d], scenes[i]]
    seek(Math.min(scenes.length - 1, i + d), scenes.length)
    changeScenes(scenes)
  }
  async function rewrite() {
    if (!services.ready) {
      popup('services')
      return
    }
    wait(true)
    try {
      const caption = await services.run('caption', [p.prompt, p.brand, p.caption].join('\n'))
      if (caption) update({ caption })
    } catch (e) {
      notify(e.message)
    } finally {
      wait(false)
    }
  }
  function dump() {
    download(
      [
        p.title,
        p.prompt,
        '',
        ...(visual ? p.scenes.map((s, i) => clock((i * p.duration) / count) + '  ' + s.text) : []),
        '',
        p.caption,
      ].join('\n'),
      p.title + '.txt',
    )
  }
  async function exportFile() {
    set({ ...control, play: false })
    if (visual) exp(true)
    else if (p.clip) {
      try {
        const res = await fetch(p.clip)
        if (!res.ok) throw Error()
        const blob = await res.blob()
        download(blob, p.title + (blob.type.includes('webm') ? '.webm' : '.mp4'))
      } catch {
        notify('Klip belum bisa diunduh.')
      }
    } else dump()
  }
  function videoFromText() {
    go('video', {
      ...defaults,
      prompt: (p.notes ? p.prompt : p.caption).slice(0, 2200),
      ratio: p.ratio,
      duration: Math.min(30, p.duration),
      savedPrompt: p.notes,
    })
  }
  return (
    <>
      <div className="editor-head between">
        <div className="edit-title">
          <small>
            {visual ? 'Editor ' + p.kind.toLowerCase() : p.kind} ·{' '}
            {dirty ? 'Belum disimpan' : 'Tersimpan'}
          </small>
          <input
            aria-label="Judul proyek"
            maxLength={80}
            value={p.title}
            placeholder="Judul proyek"
            onChange={(e) => update({ title: e.target.value })}
          />
        </div>
        <div className="row">
          <button
            className="btn"
            disabled={busy || thinking || !p.title.trim()}
            onClick={() => save(p).catch((e) => notify(e.message))}
          >
            <Save />
            {busy ? 'Menyimpan...' : 'Simpan'}
          </button>
          <button className="btn primary" onClick={exportFile}>
            <Download />
            {visual ? 'Ekspor video' : p.clip ? 'Unduh video' : 'Unduh TXT'}
          </button>
        </div>
      </div>
      {visual ? (
        <div className="editor-grid">
          <div className="stagebox panel">
            <div className="between">
              <h3>Pratinjau</h3>
              <span className="pill">
                {p.ratio} · {p.duration} dtk
              </span>
            </div>
            <Player p={p} control={control} setControl={set} />
            <div className="strip">
              {p.scenes.map((s, i) => (
                <button
                  className={idx === i ? 'current' : ''}
                  key={i}
                  aria-label={'Ke adegan ' + (i + 1)}
                  onClick={() => seek(i)}
                >
                  <img src={s.image} alt="" />
                  <span>{i + 1}</span>
                </button>
              ))}
            </div>
            <small>Animasi foto · {p.audio ? 'Dengan audio' : 'Tanpa audio'}</small>
          </div>
          <div className="panel">
            <div className="tabs">
              {['Adegan', 'Tampilan', 'Caption'].map((n, i) => (
                <button key={n} className={tab === i ? 'on' : ''} onClick={() => choose(i)}>
                  {n}
                </button>
              ))}
            </div>
            {tab === 0 ? (
              <div className="stack">
                <div className="between">
                  <h3>{count} adegan</h3>
                  <button className="link" onClick={() => pick(-1)}>
                    <Images />
                    Ganti semua foto
                  </button>
                </div>
                <div className="scene-list">
                  {p.scenes.map((s, i) => (
                    <div key={i} className={'scene ' + (i === idx ? 'current' : '')}>
                      <button
                        className="scene-img"
                        aria-label={'Ganti foto ' + (i + 1)}
                        onClick={() => pick(i)}
                      >
                        <img src={s.image} alt="" />
                        <span>
                          <ImagePlus size={16} />
                        </span>
                      </button>
                      <div>
                        <div className="between">
                          <button className="scene-time" onClick={() => seek(i)}>
                            Adegan {i + 1} · {clock((i * p.duration) / count)}
                          </button>
                          <div className="row">
                            <button
                              className="tiny"
                              aria-label="Naik"
                              disabled={!i}
                              onClick={() => move(i, -1)}
                            >
                              <ChevronUp />
                            </button>
                            <button
                              className="tiny"
                              aria-label="Turun"
                              disabled={i === count - 1}
                              onClick={() => move(i, 1)}
                            >
                              <ChevronDown />
                            </button>
                            <button
                              className="tiny"
                              disabled={count === 1}
                              aria-label={'Hapus adegan ' + (i + 1)}
                              onClick={() => move(i, 0)}
                            >
                              <Trash2 />
                            </button>
                          </div>
                        </div>
                        <textarea
                          rows={2}
                          value={s.text}
                          maxLength={100}
                          aria-label={'Teks adegan ' + (i + 1)}
                          placeholder="Tambahkan teks..."
                          onFocus={() => seek(i)}
                          onChange={(e) => line(i, { text: e.target.value })}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                {count < 12 && (
                  <button
                    className="btn"
                    onClick={() => {
                      changeScenes([...p.scenes, { image: p.scenes[count - 1].image, text: '' }])
                      seek(count, count + 1)
                    }}
                  >
                    <Plus />
                    Tambah adegan
                  </button>
                )}
                <div className="note">
                  <b>Video generatif</b>
                  <p>Gunakan brief ini untuk membuat klip baru dengan Wan.</p>
                  <button
                    className="link"
                    onClick={() =>
                      go('video', {
                        prompt: (p.prompt + '\n' + p.scenes.map((s) => s.text).join('. ')).slice(
                          0,
                          1200,
                        ),
                        image: p.scenes[0].image.includes('art/') ? '' : p.scenes[0].image,
                        ratio: p.ratio === '16:9' ? p.ratio : '9:16',
                        duration: p.duration >= 15 ? 15 : 10,
                      })
                    }
                  >
                    <Sparkles />
                    Buka pembuat klip AI
                  </button>
                </div>
              </div>
            ) : tab === 1 ? (
              <div className="stack">
                <div className="duo">
                  <Field label="Rasio video">
                    <Select
                      label="Rasio"
                      options={ratios}
                      value={p.ratio}
                      set={(ratio) => update({ ratio })}
                    />
                  </Field>
                  <Field label="Durasi">
                    <Select
                      label="Durasi"
                      options={durations.map((t) => [t, t + ' detik'])}
                      value={p.duration}
                      set={(v) => {
                        set({ t: 0, play: false })
                        update({ duration: +v })
                      }}
                    />
                  </Field>
                </div>
                <div className="seg">
                  {['Modern', 'Elegan', 'Bold'].map((style) => (
                    <button
                      key={style}
                      className={style === p.style ? 'on' : ''}
                      onClick={() => update({ style })}
                    >
                      {style}
                    </button>
                  ))}
                </div>
                <Field
                  label="Nama merek"
                  value={p.brand}
                  set={(brand) => update({ brand })}
                  max={40}
                  placeholder="Contoh, BosBambu"
                />
                <Field label="Warna aksen">
                  <div className="row">
                    <input
                      type="color"
                      value={p.color}
                      onChange={(e) => update({ color: e.target.value })}
                    />
                    {p.color.toUpperCase()}
                  </div>
                </Field>
                <input
                  type="file"
                  hidden
                  accept="audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/x-m4a,audio/aac"
                  ref={audio}
                  onChange={(e) => {
                    const f = e.target.files[0]
                    e.target.value = ''
                    if (!f) return
                    if (!f.type.startsWith('audio/') || f.size > 15728640)
                      return notify('Gunakan audio hingga 15 MB.')
                    set({ t: 0, play: false })
                    update({ audio: URL.createObjectURL(f), audioName: f.name.slice(0, 140) })
                  }}
                />
                <div className="row">
                  <button className="btn" onClick={() => audio.current.click()}>
                    <AudioLines />
                    {p.audioName || 'Unggah audio'}
                  </button>
                  {p.audio && (
                    <button
                      className="icon"
                      aria-label="Hapus audio"
                      onClick={() => update({ audio: undefined, audioName: undefined })}
                    >
                      <X />
                    </button>
                  )}
                </div>
                <small>
                  Narasi atau audio milikmu diputar dari awal hingga selesai atau sampai video berakhir.
                  Maks. 15 MB.
                </small>
              </div>
            ) : (
              <div className="stack">
                <Field
                  label="Caption & hashtag"
                  rows={9}
                  value={p.caption}
                  max={6500}
                  set={(caption) => update({ caption })}
                />
                <Actions text={p.caption} title={p.title + ' - Caption'} />
                <button className="btn" onClick={dump}>
                  <FileText />
                  Unduh naskah lengkap
                </button>
                <div className="note">
                  <b>Penulis lokal</b>
                  <p>Tulis ulang caption dengan Qwen di perangkat ini.</p>
                  <button className="link" onClick={thinking ? services.cancel : rewrite}>
                    <WandSparkles />
                    {thinking ? 'Hentikan' : services.ready ? 'Tulis ulang' : 'Pasang Qwen'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className={p.clip ? 'columns' : 'doc-panel'}>
          {p.clip && (
            <div className="panel preview-clip">
              <video controls playsInline src={p.clip} />
              <button
                className="btn primary"
                disabled={busy}
                onClick={async () => {
                  try {
                    const file = await (await fetch(p.clip)).blob()
                    const name = p.title + (file.type.includes('mp4') ? '.mp4' : '.webm')
                    go('cut', {
                      addition: new File([file], name, { type: file.type }),
                      title: p.title,
                      ratio: p.ratio,
                    })
                  } catch {
                    notify('Klip tidak terbaca. Unduh lalu tambahkan ke Studio Pro.')
                  }
                }}
              >
                <Film />
                Tambah ke Studio Pro
              </button>
            </div>
          )}
          <div className="panel stack">
            <Field
              label={p.clip ? 'Deskripsi klip' : 'Materi ' + p.kind.toLowerCase()}
              rows={p.clip ? 7 : 16}
              max={11000}
              value={p.caption}
              set={(caption) => update({ caption })}
            />
            <Actions title={p.title} text={p.caption} />
            {p.notes && (
              <details>
                <summary>Prompt produksi</summary>
                <div className="output">{p.notes}</div>
                <Actions title="Prompt" text={p.notes} />
              </details>
            )}
            {!p.clip && (
              <button disabled={!p.caption.trim()} className="btn" onClick={videoFromText}>
                <Film />
                Jadikan video baru
              </button>
            )}
          </div>
        </div>
      )}
      {picker !== -2 && (
        <Modal title="Pilih visual" close={() => pick(-2)}>
          <Picture
            set={(image) => {
              line(picker, { image })
              pick(-2)
            }}
          />
          <h3>Koleksi studio</h3>
          <div className="mini-grid">
            {catalog.map((c) => (
              <button
                key={c.id}
                title={c.title}
                onClick={() => {
                  line(picker, { image: c.image })
                  pick(-2)
                }}
              >
                <img alt={c.title} src={c.image} />
              </button>
            ))}
          </div>
        </Modal>
      )}
      {exporting && <Exporter p={p} close={() => exp(false)} />}
    </>
  )
}
