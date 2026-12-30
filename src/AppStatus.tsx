import {appPath} from './app-path';
import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {RefreshCw,WifiOff,X} from 'lucide-react';
// Never reload automatically: the user may be entering data or scanning a card.
const StatusContext=createContext<ReactNode>(null);
export function AppStatusSlot(){return <>{useContext(StatusContext)}</>}
export function AppStatus({children}:{children:ReactNode}){
 const [online,setOnline]=useState(navigator.onLine),[update,setUpdate]=useState(false),[activated,setActivated]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[dismissed,setDismissed]=useState(false);
 const reg=useRef<ServiceWorkerRegistration|null>(null),intent=useRef(false),timer=useRef<number|undefined>(undefined);
 useEffect(()=>{const change=()=>setOnline(navigator.onLine);window.addEventListener('online',change);window.addEventListener('offline',change);return()=>{window.removeEventListener('online',change);window.removeEventListener('offline',change)}},[]);
 useEffect(()=>{
  if(!import.meta.env.PROD||!('serviceWorker' in navigator))return;
  let live=true;let hadController=Boolean(navigator.serviceWorker.controller);let installing:ServiceWorker|null=null;let seenWaiting:ServiceWorker|null=null;
  const inspect=()=>{const worker=reg.current?.waiting;if(live&&worker&&navigator.serviceWorker.controller&&worker!==seenWaiting){seenWaiting=worker;setActivated(false);setUpdate(true);setDismissed(false)}};
  const state=()=>{inspect();};
  const found=()=>{installing?.removeEventListener('statechange',state);installing=reg.current?.installing||null;installing?.addEventListener('statechange',state);inspect()};
  const controller=()=>{if(!live)return;if(intent.current){window.clearTimeout(timer.current);window.location.reload();return}if(hadController){setActivated(true);setUpdate(true);setDismissed(false)}hadController=true};
  const check=()=>{if(document.visibilityState==='visible'&&navigator.onLine&&reg.current)void reg.current.update().then(inspect).catch(()=>{})};
  navigator.serviceWorker.addEventListener('controllerchange',controller);
  document.addEventListener('visibilitychange',check);window.addEventListener('online',check);
  const interval=window.setInterval(check,15*60*1000);
  void navigator.serviceWorker.register(appPath('sw.js'),{scope:appPath(),updateViaCache:'none'}).then(r=>{if(!live)return;reg.current=r;r.addEventListener('updatefound',found);found();check()}).catch(()=>{if(live)setError('Pembaruan aplikasi tidak dapat diperiksa. Fitur offline mungkin belum tersedia.')});
  return()=>{live=false;window.clearInterval(interval);window.clearTimeout(timer.current);reg.current?.removeEventListener('updatefound',found);installing?.removeEventListener('statechange',state);navigator.serviceWorker.removeEventListener('controllerchange',controller);document.removeEventListener('visibilitychange',check);window.removeEventListener('online',check)};
 },[]);
 function apply(){if(busy||!online)return;if(!window.confirm('Pastikan formulir telah disimpan dan pemindaian selesai. Halaman akan dimuat ulang. Antrean absensi yang sudah tersimpan lokal tidak dihapus. Lanjutkan?'))return;
  if(activated){window.location.reload();return}
  const worker=reg.current?.waiting;if(!worker){setError('Pembaruan belum siap. Coba buka ulang aplikasi setelah pekerjaan selesai.');return}
  intent.current=true;setBusy(true);setError('');worker.postMessage('ACTIVATE');timer.current=window.setTimeout(()=>{intent.current=false;setBusy(false);setError('Pembaruan belum terkonfirmasi. Simpan pekerjaan sebelum memuat ulang secara manual.')},12000);
 }
 const status= <div className="app-status" aria-live="polite">{!online&&<div className="app-status-line offline"><WifiOff size={16}/><span>Perangkat offline. Data server mungkin belum terbaru; scan lokal belum sah hingga terkonfirmasi.</span></div>}{error&&<div className="app-status-line"><span>{error}</span><button type="button" className="secondary small" aria-label="Tutup pemberitahuan" onClick={()=>setError('')}><X size={15}/></button></div>}{update&&!dismissed&&<div className="app-status-line"><RefreshCw size={16}/><span>Versi baru tersedia. Perbarui setelah pekerjaan selesai.</span><button type="button" disabled={!online||busy} onClick={apply}>{busy?'Memperbarui…':'Perbarui'}</button><button type="button" className="secondary small" disabled={busy} onClick={()=>setDismissed(true)} aria-label="Nanti saja">Nanti</button></div>}</div>;
 return <StatusContext.Provider value={status}>{children}</StatusContext.Provider>
}
