import { useEffect, useRef, useState } from 'react'
import {
  Cpu,
  ArrowUp,
  ArrowRight,
  Download,
  FileUp,
  Trash2,
  Check,
  MessageCircle,
  Plus,
  BookOpen,
  RefreshCw,
  Save,
  Sparkles,
  Video,
  Square,
  LoaderCircle,
  Copy,
} from 'lucide-react'
import {
  categories,
  samples,
  sampleCount,
  infer,
  mergeTraining,
  memoryKey,
  planLocal,
} from '@/lib/mentor'
import { installed, install, forget, modelFile, modelUrl, writeLocal, unload } from '@/lib/language'
import { useStudio, Actions, Field, Modal, Select } from './shared'
import { startBrief } from '@/lib/film'
import { copy, download } from '@/lib/client'
import { compose, defaults, disclaimer, topic } from '@/lib/content'
export function useServices() {
  const [ready, set] = useState(false),
    [busy, wait] = useState(false),
    [learned, refresh] = useState(samples)
  const ctrl = useRef()
  useEffect(() => {
    installed().then(set)
  }, [])
  const [chat, history] = useState([])
  async function run(task, input, stream = () => {}, previous = []) {
    if (ctrl.current) throw Error('Selesaikan proses sebelumnya.')
    const c = new AbortController()
    ctrl.current = c
    wait(true)
    try {
      return await writeLocal(task, input, stream, c.signal, previous)
    } catch (e) {
      if (c.signal.aborted) throw Error('Penulisan dihentikan.')
      throw e
    } finally {
      ctrl.current = null
      wait(false)
    }
  }
  return { learned, refresh, ready, set, busy, run, chat, history, cancel: () => ctrl.current?.abort() }
}
export function Services({ close }) {
  const { services: s, notify } = useStudio()
  const [progress, show] = useState(-1),
    [status, say] = useState(''),
    [text, change] = useState(''),
    [category, choose] = useState(categories[0]),
    [saved, ack] = useState(''),
    [remove, confirm] = useState(false)
  const ref = useRef(),
    trainingFile = useRef(),
    file = useRef()
  const active = progress >= 0
  async function load(blob) {
    if (active) return
    const stop = new AbortController()
    ref.current = stop
    say('')
    show(0)
    try {
      const { cache } = await install(blob, show, stop.signal)
      s.set(true)
      say('Qwen sudah bisa dipakai. Salinan untuk sesi berikutnya sedang disimpan.')
      cache.then((kept) =>
        say(
          kept
            ? 'Model tersimpan di browser ini.'
            : 'Penyimpanan penuh atau dibatasi. Model tersedia selama tab terbuka.',
        ),
      )
    } catch (e) {
      say(
        stop.signal.aborted
          ? 'Unduhan dihentikan.'
          : e.message === 'Failed to fetch'
            ? 'Unduhan gagal. Coba gunakan tautan berkas di bawah.'
            : e.message,
      )
    } finally {
      show(-1)
      ref.current = null
    }
  }
  function saveRows(rows) {
    try {
      localStorage.setItem(memoryKey, JSON.stringify(rows))
      s.refresh(rows)
      return true
    } catch {
      ack('Penyimpanan tidak tersedia.')
      return false
    }
  }
  return (
    <Modal title="AI Lokal" close={close} lock={active}>
      <div className="provider">
        <Cpu />
        <div>
          <b>Racik Mini</b>
          <p>
            Aktif di HP · {sampleCount} contoh dasar dan {s.learned.length} tambahan
          </p>
        </div>
      </div>
      <p>
        Model ini mengenali topik untuk memilih pola adegan. Tambah contoh agar istilah produk Anda
        lebih mudah dikenali.
      </p>
      <details className="extra">
        <summary>
          Ajari kategori produk <Plus size={18} />
        </summary>
        <Field
          label="Contoh brief"
          value={text}
          set={(v) => {
            change(v)
            ack('')
          }}
          max={250}
          placeholder="Misalnya, anyaman gedeg Cikarang"
        />
        {text && <p>Prediksi saat ini · {infer(text, s.learned).label}</p>}
        <Field label="Kategori yang benar">
          <Select label="Kategori yang benar" value={category} options={categories} set={choose} />
        </Field>
        <button
          className="btn"
          disabled={text.trim().length < 3}
          onClick={() => {
            const q = text.trim()
            const rows = [
              ...s.learned.filter((x) => x.text.toLowerCase() !== q.toLowerCase()),
              { text: q, label: category },
            ].slice(-60)
            if (saveRows(rows)) {
              change('')
              ack('Hasil latih ulang untuk “' + q + '” · ' + infer(q, rows).label)
            }
          }}
        >
          <RefreshCw />
          Latih ulang
        </button>
        {saved && <p role="status">{saved}</p>}
        <small>
          60 contoh terbaru tersimpan di browser ini. Simpan salinan untuk melatih Racik Mini di HP
          lain.
        </small>
        <div className="row wrap">
          <button
            className="btn"
            disabled={!s.learned.length}
            onClick={() =>
              download(
                new Blob([JSON.stringify({ format: 'racik-mini-v1', samples: s.learned }, null, 2)], {
                  type: 'application/json',
                }),
                'Latihan-Racik-Mini.json',
              )
            }
          >
            <Download />
            Unduh latihan
          </button>
          <button className="btn" onClick={() => trainingFile.current.click()}>
            <FileUp />
            Impor latihan
          </button>
          <input
            type="file"
            hidden
            accept=".json,application/json"
            ref={trainingFile}
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              try {
                if (f.size > 180000) throw Error('Berkas latihan terlalu besar.')
                const rows = mergeTraining(s.learned, JSON.parse(await f.text()))
                if (saveRows(rows)) {
                  infer(rows[0].text, rows)
                  ack(
                    'Latih ulang selesai dengan ' +
                      rows.length +
                      ' contoh tambahan. Contoh yang sama memakai kategori lama.',
                  )
                }
              } catch (err) {
                ack(err instanceof SyntaxError ? 'Berkas JSON tidak terbaca.' : err.message)
              }
            }}
          />
        </div>
        {s.learned
          .slice()
          .reverse()
          .map((r) => (
            <div className="between training" key={r.text}>
              <div>
                {r.text}
                <small>{r.label}</small>
              </div>
              <button
                className="icon"
                aria-label={'Hapus ' + r.text}
                onClick={() => {
                  if (saveRows(s.learned.filter((v) => v !== r))) ack('Contoh latihan dihapus.')
                }}
              >
                <Trash2 />
              </button>
            </div>
          ))}
      </details>
      <div className="provider">
        <MessageCircle />
        <div>
          <b>Qwen3 · 0,6B</b>
          <p>{s.ready ? 'Siap menulis di perangkat' : 'Model bahasa tambahan · 397 MB'}</p>
        </div>
      </div>
      <p>
        Untuk percakapan dan tulisan baru. Model kecil dapat keliru. Unduhan memakai internet, sedangkan
        penulisan terjadi di browser ini. HP dengan memori terbatas bisa menutup tab.
      </p>
      {s.ready ? (
        <div className="row wrap">
          <button className="btn" onClick={close}>
            <Check />
            Selesai
          </button>
          <button
            disabled={s.busy}
            className="btn"
            onClick={async () => {
              if (!remove) {
                confirm(true)
                return
              }
              try {
                await forget()
                s.set(false)
                say('Model telah dihapus.')
                confirm(false)
              } catch (e) {
                say(e.message)
              }
            }}
          >
            <Trash2 />
            {remove ? 'Ya, hapus Qwen' : 'Hapus model'}
          </button>
        </div>
      ) : active ? (
        <>
          <progress value={progress} max="100" />
          <button className="btn" onClick={() => ref.current?.abort()}>
            {progress >= 98 ? 'Memeriksa berkas' : progress + '%'} · Batalkan
          </button>
        </>
      ) : (
        <>
          <button className="btn primary" onClick={() => load()}>
            <Download />
            Unduh Qwen · 397 MB
          </button>
          <input
            type="file"
            hidden
            ref={file}
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) load(f)
              e.target.value = ''
            }}
          />
          <button className="btn" onClick={() => file.current.click()}>
            <FileUp />
            Pilih GGUF di perangkat
          </button>
          <a href={modelUrl} className="link" target="_blank" rel="noreferrer">
            {modelFile}
          </a>
        </>
      )}
      {status && (
        <div className="note" role="status">
          {status}
        </div>
      )}
      <small>
        Untuk model video Wan, buka Video AI lalu pilih Teks ke video. Unduhan terpisah sekitar 6,7 GB.
      </small>
    </Modal>
  )
}
export function TextAI({ task, title, input, disabled, affiliate }) {
  const { services: s, popup, go, notify, save, pref } = useStudio()
  const [visible, toggle] = useState(false),
    [v, set] = useState(''),
    [err, error] = useState('')
  async function run() {
    if (!s.ready) {
      popup('services')
      return
    }
    toggle(true)
    set('')
    error('')
    try {
      const result = await s.run(task, input, set)
      set((affiliate && !/afiliasi|komisi/i.test(result) ? disclaimer + '\n' : '') + result)
    } catch (e) {
      error(e.message)
    }
  }
  return (
    <>
      <button type="button" disabled={disabled || s.busy} onClick={run} className="btn">
        <Sparkles />
        {s.ready ? 'Tulis dengan Qwen' : 'Pasang penulis lokal'}
      </button>
      {visible && (
        <Modal title="Penulis lokal" close={() => toggle(false)} lock={s.busy}>
          <Field label={title} rows={9} value={v} set={set} readOnly={s.busy} max={10000} />
          {err && <p className="alert note">{err}</p>}
          {s.busy ? (
            <button className="btn" onClick={s.cancel}>
              <Square />
              Hentikan
            </button>
          ) : (
            <>
              <Actions title={title} text={v} />
              <div className="row wrap">
                <button
                  className="btn"
                  disabled={!v.trim()}
                  onClick={() =>
                    save({
                      ...compose({ ...defaults, prompt: title }, pref),
                      kind: task === 'idea' ? 'Konsep' : 'Marketing',
                      caption: v,
                    })
                      .then(() => toggle(false))
                      .catch((e) => error(e.message))
                  }
                >
                  <Save />
                  Simpan
                </button>
                <button
                  className="btn primary"
                  disabled={!v.trim()}
                  onClick={() => go('video', { ...defaults, prompt: v, affiliate })}
                >
                  <Video />
                  Jadikan video
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
    </>
  )
}
export function Assistant() {
  const { services: s, pref, go, popup, notify, save } = useStudio()
  const [input, change] = useState(''),
    [pending, update] = useState(''),
    [err, error] = useState('')
  const [question, ask] = useState('')
  const bottom = useRef()
  async function send(e) {
    e.preventDefault()
    const q = input.trim()
    if (!q || s.busy) return
    error('')
    ask(q)
    update('')
    change('')
    try {
      let reply,
        model = 'Racik Mini'
      if (s.ready) {
        model = 'Qwen3'
        reply = await s.run('chat', q, update, s.chat)
      } else {
        const p = planLocal(startBrief({ ...defaults, prompt: q }, pref))
        reply = [
          'Kategori · ' + p.label,
          '',
          ...p.shots.map((shot, i) => 'Adegan ' + (i + 1) + ' — ' + shot.action + ' ' + shot.camera),
          '',
          p.caption,
        ].join('\n')
      }
      s.history(
        [...s.chat, { role: 'user', content: q }, { role: 'assistant', content: reply, model }].slice(
          -16,
        ),
      )
      setTimeout(() => bottom.current?.scrollIntoView({ block: 'nearest' }), 100)
    } catch (e) {
      error(e.message)
      change(q)
    } finally {
      ask('')
      update('')
    }
  }
  return (
    <div className="chat-box stack">
      <div className="between wrap">
        <h1>Asisten kreatif</h1>
        <button className="btn" onClick={() => popup('services')} disabled={s.busy}>
          <Cpu />
          {s.ready ? 'Qwen3' : 'AI Lokal'}
        </button>
      </div>
      {s.chat.length === 0 && (
        <section className="panel stack welcome">
          <span className="pill">
            {s.ready ? 'Model bahasa · Qwen3' : 'Pengenal topik · Racik Mini'}
          </span>
          <h2>{s.ready ? 'Apa yang ingin kita tulis?' : 'Produk apa yang ingin dipromosikan?'}</h2>
          <p>
            {s.ready
              ? 'Tanya ide, revisi caption, atau minta alternatif pembuka. Qwen menerima dua percakapan terakhir sebagai konteks.'
              : 'Masukkan nama produk untuk menyusun ide adegan dari pola yang tersedia. Pasang Qwen untuk percakapan bebas dan revisi naskah.'}
          </p>
          <div className="tags row wrap">
            {[
              'Pemasangan pagar bambu di Karawang',
              'Kopi susu gula aren',
              'Tutorial komputer untuk siswa SMK',
            ].map((t) => (
              <button
                key={t}
                onClick={() => change(s.ready ? 'Buat naskah 3 adegan yang konkret tentang ' + t : t)}
              >
                {t}
              </button>
            ))}
          </div>
          {!s.ready && (
            <button className="btn" onClick={() => popup('services')}>
              <Download />
              Pasang Qwen
            </button>
          )}
        </section>
      )}
      {s.chat.map((x, i) =>
        x.role === 'user' ? (
          <div key={i} className="bubble mine">
            {x.content}
          </div>
        ) : (
          <div className="panel stack" key={i}>
            <small>{x.model}</small>
            <div className="answer">{x.content}</div>
            <div className="row wrap">
              <button className="icon" title="Salin" onClick={() => copy(x.content, notify)}>
                <Copy />
              </button>
              <button
                className="btn"
                disabled={s.busy}
                onClick={() =>
                  save({
                    ...compose({ ...defaults, prompt: s.chat[i - 1].content }, pref),
                    kind: 'Konsep',
                    caption: x.content,
                  }).catch((e) => notify(e.message))
                }
              >
                <Save />
                Simpan
              </button>
              <button
                className="btn"
                disabled={s.busy}
                onClick={() =>
                  go('video', { ...defaults, prompt: s.chat[i - 1].content, script: x.content })
                }
              >
                Ke video
              </button>
              <button
                className="btn"
                disabled={s.busy}
                onClick={() => go('cut', { outline: x.content, title: s.chat[i - 1].content })}
              >
                <Video />
                Ke Studio Pro
              </button>
            </div>
          </div>
        ),
      )}
      {question && (
        <>
          <div className="bubble mine">{question}</div>
          <div className="answer">{pending || 'Memuat model di perangkat…'}</div>
        </>
      )}
      {err && <p className="note alert">{err}</p>}
      <div ref={bottom} />
      <form className="panel stack chat-input" onSubmit={send}>
        <div className="row">
          <textarea
            required
            aria-label="Pesan"
            rows={2}
            maxLength={1300}
            placeholder={s.ready ? 'Tulis pesan…' : 'Nama produk atau topik…'}
            value={input}
            onChange={(e) => change(e.target.value)}
          />
          {s.busy ? (
            <button type="button" className="btn" onClick={s.cancel} aria-label="Hentikan">
              <Square />
            </button>
          ) : (
            <button className="btn primary" disabled={!input.trim()} aria-label="Kirim">
              <ArrowUp />
            </button>
          )}
        </div>
        <div className="between">
          <small>
            {s.ready ? 'Tinjau kembali klaim dan angka.' : 'Mode pola · tanpa percakapan bebas'}
          </small>
          {s.chat.length > 0 && (
            <button type="button" className="link" disabled={s.busy} onClick={() => s.history([])}>
              Bersihkan
            </button>
          )}
        </div>
      </form>
    </div>
  )
}
