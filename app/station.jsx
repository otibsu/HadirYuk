import { useEffect, useRef, useState } from 'react'
import { station, relay } from '@/lib/bridge'
import { checkDevice, synthesize } from '@/lib/videoAI'
import { Modal } from './shared'
export function WorkerStation() {
  const [req, set] = useState(null),
    [msg, say] = useState(''),
    [active, work] = useState(false),
    c = useRef()
  useEffect(() => {
    if (station !== 'pc') return
    let stop = false
    const poll = async () => {
      try {
        const next = await relay('read')
        if (stop) return
        if (next.state === 'ready' && !c.current) {
          set(next)
          say('')
        } else if (!['ready', 'busy'].includes(next.state)) {
          if (next.state === 'stop') c.current?.abort()
          if (!c.current) set(null)
        }
      } catch {
        if (!stop) say('Sambungan ke jaringan lokal terhenti.')
      }
    }
    poll()
    const t = setInterval(poll, 2400)
    return () => {
      stop = true
      clearInterval(t)
    }
  }, [])
  async function start() {
    const { id, payload } = req
    const ctl = new AbortController()
    c.current = ctl
    work(true)
    const update = (detail, state = 'busy') => relay('update', { id, detail, state })
    try {
      if (payload.engine === 'native') {
        await relay('native', id)
        while (!ctl.signal.aborted) {
          const status = await relay('read')
          say(status.detail)
          if (status.id !== id || status.state !== 'busy') return
          await new Promise((resolve) => setTimeout(resolve, 1200))
        }
        await relay('stop', id).catch(() => {})
        return
      }
      await update('Memeriksa GPU komputer…')
      const check = await checkDevice()
      if (!check.ok) throw Error(check.reason)
      let last = 0
      const result = await synthesize(
        payload,
        (v) => {
          if (Date.now() - last > 700) {
            last = Date.now()
            say(v)
            update(v).catch(() => {})
          }
        },
        ctl.signal,
      )
      ctl.signal.throwIfAborted()
      await relay('finish', new Blob([id, result]))
      say('MP4 siap diambil di HP.')
    } catch (e) {
      const detail = ctl.signal.aborted
        ? 'Tugas dihentikan.'
        : 'Video gagal. ' + e.message.slice(0, 180)
      say(detail)
      await update(detail, 'error').catch(() => {})
    } finally {
      c.current = null
      set(null)
      work(false)
    }
  }
  if (station !== 'pc') return null
  return (
    <>
      <div className="station">{msg || 'Komputer siap menerima prompt dari HP.'}</div>
      {req && (
        <Modal title="Tugas dari HP" lock>
          <p className="note">{req.payload?.prompt}</p>
          {req.payload?.image && (
            <img
              src={req.payload.image}
              style={{ maxHeight: 180, objectFit: 'contain' }}
              alt="Referensi dari HP"
            />
          )}
          {req.payload?.engine === 'native' ? (
            <p>
              Wan 2.2 · {req.payload.duration} detik · {req.payload.ratio}. Jalankan di GPU komputer
              menggunakan bobot lokal.
            </p>
          ) : (
            <p>
              Wan · {req.payload?.duration} dtk · {req.payload?.ratio}. Model sekitar 6,7 GB jika belum
              tersimpan. Biarkan tab terbuka.
            </p>
          )}
          {active ? (
            <>
              <p>{msg}</p>
              <button className="btn" onClick={() => c.current?.abort()}>
                Hentikan
              </button>
            </>
          ) : (
            <>
              <button className="btn primary" onClick={start}>
                Proses di komputer ini
              </button>
              <button
                className="btn"
                onClick={() =>
                  relay('stop', req.id)
                    .then(() => set(null))
                    .catch((e) => say(e.message))
                }
              >
                Tolak
              </button>
            </>
          )}
        </Modal>
      )}
    </>
  )
}
