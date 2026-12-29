'use client'
import { useState, useEffect, useRef } from 'react'
import { Save, KeyRound, ChevronDown, Trash2, Check } from 'lucide-react'
import { Sidebar, Hero, Gallery, Projects } from './discover'
import { Preview, Editor } from './editor'
import { StudioForm, Concepts, Marketing } from './studio'
import { Field, Select, Modal, Studio } from './shared'
import { initial, defaults } from '@/lib/content'
import { projects, save } from '@/lib/local'
import { Director } from './director'
import { Services, useServices } from './services'
import { Assistant } from './services'
import { station } from '@/lib/bridge'
import { WorkerStation } from './station'
import { CutRoom } from './cutroom'
import { newMix } from '@/lib/cut'
import './cutroom.css'
import { House, PanelsTopLeft, Clapperboard, Folder, MessageCircle, Cpu } from 'lucide-react'
const faq = [
  [
    'Bagaimana menyunting beberapa video?',
    'Buka Studio Pro. Pilih rekaman atau Coba proyek contoh. Susun otomatis memilih bagian dari tiap rekaman. Ketuk klip untuk memotong, mengatur suara dan menempatkan teks. Simpan untuk melanjutkan nanti.',
  ],
  [
    'Apa yang bisa berjalan tanpa unduhan model?',
    'Studio Pro dapat menyunting beberapa rekaman, menyelaraskan ketukan, dan mengekspor di HP. Fitur subtitle otomatis memakai Whisper lokal. Pembuatan adegan baru dari foto dengan Wan 2.2 memerlukan komputer sendiri dan sambungan Wi-Fi.',
  ],
  [
    'Bagaimana mulai dari HP?',
    'Pilih Video AI, buka Naskah, tulis brief atau coba contoh, lalu pilih Susun adegan. Racik Mini akan memperkirakan topik dan mengisi rancangan dari pola tulisan. Sunting hasilnya sesuai fakta.',
  ],
  [
    'Bagaimana membuat video bergerak?',
    'Di Video AI pilih Rekaman HP untuk menyeleksi dan memotong video Anda. Pilih Teks ke video untuk membuat frame baru dengan Wan. Animasi foto hanya menggerakkan gambar pilihan.',
  ],
  [
    'Di mana AI bekerja?',
    'Racik Mini berjalan di perangkat. Qwen, Whisper, dan Wan memakai unduhan tambahan. Mode Wi-Fi mengirim prompt, pengaturan, dan foto pilihan ke komputer pribadi yang dipasangkan.',
  ],
  [
    'Apakah bisa belajar?',
    'Buka AI Lokal, tambahkan contoh lalu pilih kategori. Racik Mini melatih ulang pengenal topik di browser ini. Bobot model bahasa dan video tidak diubah.',
  ],
  [
    'Di mana proyek saya?',
    'Pilih Simpan dan buka Proyek Saya di browser yang sama. Unduh salinan sebelum menghapus data browser atau berganti perangkat.',
  ],
  [
    'Bagaimana memakai aplikasi tanpa internet?',
    'Di versi GitHub Pages, buka situs saat terhubung internet, lalu pilih Tambahkan ke Layar Utama di browser. Coba mode pesawat setelah proses penyimpanan selesai. Wan mungkin memerlukan unduhan ulang.',
  ],
]
function Settings({ cfg, change, apply, keys }) {
  const set = (value) => change({ ...cfg, ...value })
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        if (cfg.name.trim()) apply({ ...cfg, name: cfg.name.trim() })
      }}
    >
      <div className="duo">
        <Field label="Nama tampilan" required value={cfg.name} max={30} set={(name) => set({ name })} />
        <Field label="Profil kreator">
          <Select
            label="Profil kreator"
            value={cfg.role}
            set={(role) => set({ role })}
            options={[
              'Kreator konten',
              'Afiliator',
              'Digital marketer',
              'UMKM',
              'Perorangan',
              'Agensi',
              'Pendidik',
            ]}
          />
        </Field>
      </div>
      <div className="duo">
        <Field
          label="Merek di video"
          placeholder="Opsional"
          max={40}
          value={cfg.brand}
          set={(brand) => set({ brand })}
        />
        <Field label="Warna merek">
          <div className="row">
            <input type="color" value={cfg.color} onChange={(e) => set({ color: e.target.value })} />
            {cfg.color.toUpperCase()}
          </div>
        </Field>
      </div>
      <Field
        label="Ajakan bawaan"
        placeholder="Contoh, Hubungi kami hari ini"
        value={cfg.cta}
        set={(cta) => set({ cta })}
      />
      <small>Preferensi di perangkat ini berlaku untuk proyek baru.</small>
      <button type="button" className="btn" onClick={keys}>
        <Cpu />
        AI Lokal
      </button>
      <button className="btn primary" disabled={!cfg.name.trim()}>
        <Save />
        Simpan pengaturan
      </button>
    </form>
  )
}
export default function Home() {
  const services = useServices()
  const [page, show] = useState(
      station === 'hp' ? 'video' : location.hash === '#studio' ? 'cut' : 'home',
    ),
    [pop, dialog] = useState(''),
    [pref, configure] = useState(initial),
    [cfg, setCfg] = useState(initial)
  const [mini, toggle] = useState(false),
    [menu, setMenu] = useState(false),
    [likes, like] = useState([])
  const [mix, setMix] = useState(() => newMix()),
    [unsaved, markMix] = useState(false)
  const mixing = useRef(false)
  const [seed, brief] = useState(defaults),
    [version, bump] = useState(0)
  const [rows, setRows] = useState(null),
    [fail, problem] = useState('')
  const [p, edit] = useState(null),
    [card, peek] = useState(null),
    [old, drop] = useState(null)
  const [dirty, mark] = useState(false),
    [busy, wait] = useState(false),
    [toast, say] = useState('')
  const next = useRef(),
    timer = useRef(),
    lock = useRef(false)
  function notify(s) {
    say(s)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => say(''), 3900)
  }
  function remember(k, v) {
    try {
      localStorage.setItem('racik-' + k, JSON.stringify(v))
    } catch {
      notify('Browser tidak dapat menyimpan preferensi.')
    }
  }
  async function refresh() {
    problem('')
    try {
      const list = await projects('GET')
      setRows((prev) => [...(prev || []).filter((p) => !list.some((q) => q.id === p.id)), ...list])
    } catch (e) {
      problem(e.message)
    }
  }
  useEffect(() => {
    try {
      const read = (k) => JSON.parse(localStorage.getItem('racik-' + k) || 'null')
      configure({ ...initial, ...read('prefs') })
      like(read('likes') || [])
      toggle(!!read('mini'))
    } catch {}
    refresh()
    const esc = (e) => {
      if (e.key === 'Escape') setMenu(false)
    }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [])
  useEffect(() => {
    if (!dirty && !unsaved) return
    const leave = (e) => {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', leave)
    return () => window.removeEventListener('beforeunload', leave)
  }, [dirty, unsaved])
  function close() {
    dialog('')
  }
  function popup(id) {
    setMenu(false)
    if (id === 'settings') setCfg(pref)

    dialog(id)
  }
  function redirect(id) {
    close()
    setMenu(false)
    show(id)
    bump((n) => n + 1)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  function protect(fn) {
    if (lock.current || services.busy || mixing.current) {
      notify('Tunggu hingga proses selesai atau tekan Hentikan.')
      return
    }
    if (page === 'edit' && dirty) {
      next.current = fn
      popup('discard')
    } else fn()
  }
  function go(id, data = defaults) {
    protect(() => {
      mark(false)
      edit(null)
      brief(data)
      redirect(id)
    })
  }
  function open(v, isNew = true) {
    protect(() => {
      if (v.kind === 'Studio Pro') {
        if (
          unsaved &&
          !window.confirm('Ganti draf Studio Pro yang belum disimpan dengan versi tersimpan?')
        )
          return
        setMix(v)
        markMix(false)
        brief(defaults)
        edit(null)
        mark(false)
        redirect('cut')
        return
      }
      edit(v)
      mark(isNew)
      redirect('edit')
    })
  }
  async function persist(v) {
    if (lock.current) throw Error('Tunggu hingga penyimpanan selesai.')
    lock.current = true
    wait(true)
    try {
      const saved = await save(v, rows?.find((q) => q.id === v.id)?.modified)
      setRows((prev) => [saved, ...(prev || []).filter((x) => x.id !== saved.id)])
      if (page === 'edit' && p?.id === v.id) {
        edit(saved)
        mark(false)
        for (const url of [v.audio, v.clip]) if (url?.startsWith('blob:')) URL.revokeObjectURL(url)
      }
      notify('Proyek tersimpan di Proyek Saya.')
      return saved
    } finally {
      lock.current = false
      wait(false)
    }
  }
  const home = page === 'home'
  return (
    <Studio.Provider
      value={{
        services,
        mix,
        setMix,
        markMix,
        unsaved,
        mixing,
        rows,
        page,
        pref,

        seed,
        notify,
        busy,
        save: persist,
        go,
        open,
        popup,
        preview: (c) => {
          peek(c)
          popup('preview')
        },
      }}
    >
      <div className={'shell ' + (mini ? 'compact ' : '') + (menu ? 'menuopen' : '')}>
        <Sidebar
          mini={mini}
          toggle={() => {
            toggle(!mini)
            remember('mini', !mini)
          }}
          menu={menu}
          show={setMenu}
        />
        <main>
          <div
            className={'content ' + (home ? 'home' : page === 'cut' ? 'mixview' : 'subpage')}
            key={version}
          >
            {home && <Hero />}
            {(home || page === 'gallery' || page === 'favorites') && (
              <Gallery
                likes={likes}
                toggle={(id) => {
                  const list = likes.includes(id) ? likes.filter((v) => v !== id) : [...likes, id]
                  like(list)
                  remember('likes', list)
                  notify(likes.includes(id) ? 'Dihapus dari favorit.' : 'Template disimpan di Favorit.')
                }}
              />
            )}
            {(home || page === 'projects') && (
              <Projects
                rows={rows}
                error={fail}
                refresh={refresh}
                remove={(p) => {
                  drop(p)
                  popup('remove')
                }}
              />
            )}
            {page === 'cut' && <CutRoom />}
            {page === 'video' && <Director />}
            {['photo', 'ad'].includes(page) && <StudioForm />}
            {page === 'assistant' && <Assistant />}
            {page === 'idea' && <Concepts />}
            {page === 'tools' && <Marketing />}
            {page === 'edit' && p && (
              <Editor
                p={p}
                dirty={dirty}
                update={(delta) => {
                  if (!lock.current) {
                    edit((v) => ({ ...v, ...delta }))
                    mark(true)
                  }
                }}
              />
            )}
          </div>
        </main>
        <WorkerStation />
        <nav className="mobile-tabs" aria-label="Navigasi utama">
          {[
            [House, 'home', 'Beranda'],
            [PanelsTopLeft, 'cut', 'Editor'],
            [Clapperboard, 'video', 'Video AI'],
            [MessageCircle, 'assistant', 'Asisten'],
            [Folder, 'projects', 'Proyek'],
          ].map(([Icon, id, label]) => (
            <button
              key={id}
              aria-current={page === id ? 'page' : undefined}
              onClick={() => page !== id && go(id)}
            >
              <Icon size={21} />
              {label}
            </button>
          ))}
        </nav>
        {pop === 'preview' && <Preview card={card} close={close} />}
        {pop === 'services' && <Services close={close} />}
        {pop === 'settings' && (
          <Modal title="Pengaturan" close={close}>
            <Settings
              cfg={cfg}
              change={setCfg}
              keys={() => popup('services')}
              apply={(v) => {
                configure(v)
                remember('prefs', v)
                close()
                notify('Pengaturan disimpan.')
              }}
            />
          </Modal>
        )}
        {pop === 'guide' && (
          <Modal title="Panduan Racik AI" close={close}>
            <div>
              {faq.map(([q, a], i) => (
                <details key={q} open={!i}>
                  <summary>
                    {q}
                    <ChevronDown size={17} />
                  </summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </Modal>
        )}
        {pop === 'remove' && (
          <Modal title="Hapus proyek?" close={close} lock={busy}>
            <p>Proyek “{old.title}” beserta medianya akan dihapus permanen.</p>
            <div className="row end">
              <button className="btn" disabled={busy} onClick={close}>
                Batal
              </button>
              <button
                className="btn danger"
                disabled={busy}
                onClick={async () => {
                  wait(true)
                  try {
                    await projects('DELETE', { id: old.id, modified: old.modified })
                    if (old.id === mix.id) {
                      setMix(newMix())
                      markMix(false)
                    }
                    setRows(rows.filter((x) => x.id !== old.id))
                    notify('Proyek dihapus.')
                  } catch (e) {
                    notify(e.message)
                  } finally {
                    wait(false)
                    close()
                  }
                }}
              >
                <Trash2 />
                Hapus
              </button>
            </div>
          </Modal>
        )}
        {pop === 'discard' && (
          <Modal title="Simpan perubahan?" close={close} lock={busy}>
            <p>Perubahan di “{p.title}” belum disimpan.</p>
            <div className="row wrap end">
              <button className="btn" disabled={busy} onClick={() => next.current()}>
                Tinggalkan tanpa menyimpan
              </button>
              <button
                className="btn primary"
                disabled={busy || !p.title.trim()}
                onClick={() =>
                  persist(p)
                    .then(() => next.current())
                    .catch((e) => {
                      close()
                      notify(e.message)
                    })
                }
              >
                <Save />
                Simpan
              </button>
            </div>
          </Modal>
        )}
        {toast && (
          <div className="toast" role="status" onClick={() => say('')}>
            {toast}
          </div>
        )}
      </div>
    </Studio.Provider>
  )
}
