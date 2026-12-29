'use client'
import { useState, useEffect, useRef } from 'react'
import {
  LayoutGrid,
  Scissors,
  Clapperboard,
  MessageCircle,
  Cpu,
  ShieldCheck,
  FolderOpen,
  PanelsTopLeft,
  Heart,
  PanelLeft,
  Menu,
  X,
  Sun,
  Moon,
  Sunrise,
  Sunset,
  ChevronsUpDown,
  CircleHelp,
  Settings,
  Sparkles,
  Film,
  RectangleVertical,
  RectangleHorizontal,
  Square,
  Clock3,
  Play,
  ChevronRight,
  Search,
  Trash2,
  Plus,
} from 'lucide-react'
import { useStudio, tools, Art, Picture, Select } from './shared'
import { catalog, cats, defaults, ratios, durations, compose, clock } from '@/lib/content'
const nav = [
  ['home', 'Beranda', LayoutGrid],
  ['cut', 'Studio Pro', Clapperboard],
  ['assistant', 'Asisten AI', MessageCircle],
  ['projects', 'Proyek Saya', FolderOpen],
  ['gallery', 'Template', PanelsTopLeft],
  ['favorites', 'Favorit', Heart],
]
export function Sidebar({ mini, toggle, menu, show }) {
  const { go, page, pref, popup } = useStudio(),
    initials = pref.name
      .split(/\s+/)
      .map((w) => w[0])
      .slice(0, 2)
      .join('')
      .toUpperCase()
  const logo = (
    <button className="wordmark" onClick={() => go('home')} aria-label="Racik AI Lokal beranda">
      <img width="36" height="36" src="./favicon.svg" alt="" />
      <strong>
        Racik<span>AI</span>
        <small className="lokal-mark">Lokal</small>
      </strong>
    </button>
  )
  const item = ([id, name, Icon]) => (
    <button
      key={id}
      title={name}
      className="navlink"
      aria-current={
        (page === 'edit' ? 'projects' : page === 'clip' ? 'video' : page) === id ? 'page' : undefined
      }
      onClick={() => go(id)}
    >
      <Icon size={20} />
      <span>{name}</span>
    </button>
  )
  return (
    <>
      <header className="mobile">
        <button className="icon" aria-label="Buka menu" onClick={() => show(true)}>
          <Menu />
        </button>
        {logo}
        <button className="avatar" aria-label="Profil" onClick={() => popup('settings')}>
          {initials}
        </button>
      </header>
      {menu && <button className="shade" onClick={() => show(false)} aria-label="Tutup menu" />}
      <aside className={menu ? 'opened' : ''}>
        <div className="brand-row">
          {logo}
          <button
            className="icon collapse"
            aria-label="Ubah ukuran menu"
            title={mini ? 'Perluas menu' : 'Ringkas menu'}
            onClick={toggle}
          >
            <PanelLeft size={18} />
          </button>
          <button className="icon mob-close" aria-label="Tutup menu" onClick={() => show(false)}>
            <X />
          </button>
        </div>
        <nav>
          {nav.map(item)}
          <div className="nav-label">
            <span>STUDIO KREATIF</span>
          </div>
          {tools.map(item)}
        </nav>
        <div className="bottom-nav">
          <button className="navlink" onClick={() => popup('services')} title="AI Lokal">
            <Cpu size={20} />
            <span>AI Lokal</span>
          </button>
          <button className="navlink" title="Panduan" onClick={() => popup('guide')}>
            <CircleHelp size={20} />
            <span>Panduan</span>
          </button>
          <button className="navlink" title="Pengaturan" onClick={() => popup('settings')}>
            <Settings size={20} />
            <span>Pengaturan</span>
          </button>
        </div>
        <button className="profile" title="Profil kreator" onClick={() => popup('settings')}>
          <span className="avatar">{initials}</span>
          <span className="username">
            <b>{pref.name}</b>
            <small>{pref.role}</small>
          </span>
          <ChevronsUpDown size={16} />
        </button>
      </aside>
    </>
  )
}
export function Hero() {
  const { pref, notify, go, popup, services } = useStudio()
  const [mode, setMode] = useState('video'),
    [b, set] = useState(defaults),
    [hour, time] = useState(12)
  const area = useRef()
  useEffect(() => time(new Date().getHours()), [])
  const greet =
      hour < 4 ? 'malam' : hour < 11 ? 'pagi' : hour < 15 ? 'siang' : hour < 18 ? 'sore' : 'malam',
    T = { pagi: Sunrise, siang: Sun, sore: Sunset, malam: Moon }[greet]
  const M = mode === 'photo' ? Film : tools.find((t) => t[0] === mode)[2],
    R = b.ratio === '16:9' ? RectangleHorizontal : b.ratio === '1:1' ? Square : RectangleVertical
  const update = (v) => set((s) => ({ ...s, ...v }))
  function submit() {
    if (!b.prompt.trim() && (!b.image || mode === 'idea') && mode !== 'video') {
      area.current.focus()
      notify('Tulis ide atau pilih foto untuk memulai.')
      return
    }
    go(mode, mode === 'video' ? { ...b, image: '', duration: 15 } : b)
  }
  return (
    <>
      <section className="hero">
        <div className="hero-content">
          <p className="greeting">
            <T size={18} />
            Selamat {greet}, {pref.name}!
          </p>
          <h1>Mau bikin apa hari ini?</h1>
          <div className="composer">
            <textarea
              aria-label="Ide konten"
              ref={area}
              value={b.prompt}
              maxLength={1200}
              placeholder={
                mode === 'ad'
                  ? 'Sebutkan produk dan keunggulannya...'
                  : mode === 'idea'
                    ? 'Apa topik yang ingin kamu bahas?'
                    : mode === 'clip'
                      ? 'Deskripsikan subjek, gerakan, dan suasana klip...'
                      : 'Ceritakan subjek, gerakan, dan suasana yang ingin kamu rekam...'
              }
              onChange={(e) => update({ prompt: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit()
              }}
            />
            <div className="composer-actions">
              {['ad', 'photo'].includes(mode) && (
                <>
                  <Picture src={b.image} set={(image) => update({ image })} mini />
                  <i />
                </>
              )}
              <Select
                label="Jenis konten"
                cl="mode"
                icon={<M size={17} />}
                options={[...tools.slice(0, 3), ['photo', 'Animasi foto']]}
                value={mode}
                set={(id) => {
                  setMode(id)
                  if (id === 'video' || id === 'ad')
                    update({
                      ratio: b.ratio === '4:5' ? '9:16' : b.ratio,
                      duration: id === 'video' ? 15 : Math.min(30, b.duration),
                    })
                  else if (id === 'clip')
                    update({ duration: 10, ratio: b.ratio === '16:9' ? '16:9' : '9:16' })
                  else if (b.duration < 10) update({ duration: 15 })
                }}
              />
              {mode !== 'idea' && (
                <>
                  <Select
                    label="Rasio video"
                    cl="ratio"
                    icon={<R size={16} />}
                    options={mode === 'photo' ? ratios : ratios.slice(0, 3)}
                    value={b.ratio}
                    set={(ratio) => update({ ratio })}
                  />
                  {mode !== 'video' && (
                    <Select
                      label="Durasi"
                      cl="duration"
                      icon={<Clock3 size={16} />}
                      options={(mode === 'photo' ? durations : [5, 8, 10, 12, 15, 20, 25, 30]).map(
                        (t) => [t, t + ' dtk'],
                      )}
                      value={b.duration}
                      set={(v) => update({ duration: +v })}
                    />
                  )}
                </>
              )}
              <button className="btn primary create" onClick={submit}>
                <Sparkles size={18} />
                {mode === 'video' ? 'Buka studio' : mode === 'idea' ? 'Cari Ide' : 'Lanjut'}
              </button>
            </div>
          </div>
        </div>
        <button className="sample-btn" aria-label="AI Lokal" onClick={() => popup('services')}>
          <Cpu size={16} /> AI Lokal
        </button>
      </section>
      <div className="local-strip between wrap">
        <button onClick={() => popup('services')}>
          <span className="local-dot" />
          {services.ready ? 'Qwen tersedia' : 'Racik Mini aktif'} <ChevronRight size={15} />
        </button>
        <button onClick={() => go('assistant')}>
          <MessageCircle size={16} /> Asisten AI
        </button>
      </div>
      <button className="pro-entry" onClick={() => go('cut', { ...b, fromHome: true })}>
        <span className="pro-badge">
          <Scissors size={21} />
        </span>
        <span>
          <b>Studio Pro</b>
          <small>Gabungkan rekaman, potong sesuai irama, dan buat subtitle.</small>
        </span>
        <span className="pro-go">Buka editor</span>
      </button>
      <section className="shortcuts" aria-label="Akses cepat">
        {tools.map(([id, name, Icon, hint]) => (
          <button
            key={id}
            onClick={() => go(id, { ...b, duration: id === 'video' ? 15 : Math.min(30, b.duration) })}
          >
            <Art id={id} />
            <span>
              <b>{name}</b>
              <small>{hint}</small>
            </span>
          </button>
        ))}
      </section>
    </>
  )
}
export function Gallery({ likes, toggle }) {
  const { page, preview, go, seed } = useStudio(),
    home = page === 'home',
    fav = page === 'favorites'
  const [cat, filter] = useState(seed.category || 'Semua'),
    [q, query] = useState('')
  const items = catalog.filter(
    (c) =>
      (!fav || likes.includes(c.id)) &&
      (cat === 'Semua' || c.category === cat) &&
      [c.title, c.category, c.terms].join(' ').toLowerCase().includes(q.trim().toLowerCase()),
  )
  return (
    <section className="gallery">
      <div className="between title-row">
        {home ? (
          <>
            <h2>Template animasi foto</h2>
            <button className="link" onClick={() => go('gallery', { category: cat })}>
              Lihat semua
              <ChevronRight size={17} />
            </button>
          </>
        ) : (
          <>
            <h1>{fav ? 'Favorit' : 'Template'}</h1>
            <div className="search">
              <Search size={18} />
              <input
                placeholder="Cari template..."
                value={q}
                aria-label="Cari template"
                onChange={(e) => query(e.target.value)}
              />
            </div>
          </>
        )}
      </div>
      <div className="filters">
        {cats.map((c) => (
          <button key={c} aria-pressed={cat === c} onClick={() => filter(c)}>
            {c}
          </button>
        ))}
      </div>
      <div className="cards">
        {items.slice(0, home ? 5 : catalog.length).map((c) => (
          <article key={c.id}>
            <button className="template" aria-label={'Pratinjau ' + c.title} onClick={() => preview(c)}>
              <div className="poster">
                <img alt="" src={c.image} />
                <span className="runtime">
                  <Play size={11} fill="white" />
                  {clock(c.duration)}
                </span>
                <span className="hoverplay">
                  <Play fill="currentColor" size={18} />
                </span>
              </div>
              <b>{c.title}</b>
              <small>{c.category} · 9:16</small>
            </button>
            <button
              className="fav"
              aria-pressed={likes.includes(c.id)}
              aria-label={(likes.includes(c.id) ? 'Hapus dari favorit ' : 'Favoritkan ') + c.title}
              onClick={() => toggle(c.id)}
            >
              <Heart size={18} fill={likes.includes(c.id) ? 'currentColor' : 'none'} />
            </button>
          </article>
        ))}
      </div>
      {!items.length && (
        <div className="empty">
          <Heart />
          <h3>{fav && !likes.length ? 'Belum ada favorit' : 'Template tidak ditemukan'}</h3>
          <p>
            {fav && !likes.length
              ? 'Tekan ikon hati untuk menyimpan template di perangkat ini.'
              : 'Coba kategori atau kata kunci lain.'}
          </p>
          <button className="btn" onClick={() => go('gallery')}>
            Jelajahi template
          </button>
        </div>
      )}
    </section>
  )
}
export function Projects({ rows, remove, error, refresh }) {
  const { page, open, go } = useStudio(),
    home = page === 'home'
  const [q, query] = useState(''),
    [type, set] = useState('Semua')
  const list = (rows || [])
    .filter(
      (p) =>
        (type === 'Semua' || p.kind === type) && p.title.toLowerCase().includes(q.trim().toLowerCase()),
    )
    .slice(0, home ? 4 : 500)
  if (home && !list.length) return null
  return (
    <section className="projects">
      <div className="between title-row">
        {home ? (
          <>
            <h2>Proyek terbaru</h2>
            <button className="link" onClick={() => go('projects')}>
              Lihat semua
              <ChevronRight size={17} />
            </button>
          </>
        ) : (
          <>
            <h1>Proyek Saya</h1>
            <button className="btn primary" onClick={() => go('cut')}>
              <Plus />
              Proyek baru
            </button>
          </>
        )}
      </div>
      {!home && (
        <div className="between searchrow">
          <div className="search">
            <Search size={18} />
            <input
              aria-label="Cari proyek"
              placeholder="Cari proyek..."
              value={q}
              onChange={(e) => query(e.target.value)}
            />
          </div>
          <Select
            label="Jenis proyek"
            value={type}
            set={set}
            options={[
              'Semua',
              'Video',
              'Iklan',
              'Konsep',
              'Marketing',
              'Klip AI',
              'Rekaman HP',
              'Studio Pro',
            ]}
          />
        </div>
      )}
      {error && (
        <div className="note alert">
          {error} <button onClick={refresh}>Coba lagi</button>
        </div>
      )}
      {!list.length && !error ? (
        <div className="empty">
          <FolderOpen />
          <h3>
            {!rows ? 'Memuat proyek...' : rows.length ? 'Proyek tidak ditemukan' : 'Belum ada proyek'}
          </h3>
          <p>
            {!rows
              ? 'Mohon tunggu sebentar.'
              : rows.length
                ? 'Coba kata kunci lain.'
                : 'Pilih template atau buat video pertamamu dari ide sendiri.'}
          </p>
          {rows && !rows.length && (
            <button className="btn" onClick={() => go('gallery')}>
              Pilih template
            </button>
          )}
        </div>
      ) : (
        <div className="projgrid">
          {list.map((p) => (
            <article key={p.id}>
              <button className="template" onClick={() => open(p, false)}>
                <div className="projimg">
                  {p.clip ? (
                    <video src={p.clip} muted playsInline preload="metadata" />
                  ) : (
                    <img alt="" src={p.cuts?.[0]?.thumb || p.scenes?.[0]?.image || './favicon.svg'} />
                  )}
                  <span className="runtime">{p.kind}</span>
                </div>
                <b>{p.title}</b>
                <small>
                  {new Date(p.modified).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </small>
              </button>
              <button aria-label={'Hapus ' + p.title} className="fav" onClick={() => remove(p)}>
                <Trash2 size={16} />
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
