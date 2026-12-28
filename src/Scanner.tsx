import {useState,useRef,useEffect,useCallback} from 'react';
import {BrowserQRCodeReader,type IScannerControls} from '@zxing/browser';
import {ArrowDownToLine,ArrowUpFromLine,Camera,ScanLine,Wifi,WifiOff,Volume2,VolumeX,AlertCircle,CheckCircle2,RefreshCw,Maximize,Minimize,Keyboard,Clock3,History,Monitor,Lightbulb} from 'lucide-react';
import {call,client} from './supabase';
import {enqueue,fail,remove,queued,type Queued} from './queue';
import {validQR,validDevice,errorKind,queueGroups} from './scan-queue-policy.mjs';
import {doc,db,onSnapshot} from './data';
import {dailyTotals,type DailyRow} from './attendance-overview.mjs';
import {day,kinds,message,type ScanResult} from './types';
import './scanner.css';
import {ScannerSchedule} from './ScannerSchedule';

type Mode='in'|'out';
type Station={id:string;name:string};
type Stations={state:'loading'|'ready'|'legacy'|'unavailable'|'denied';list:Station[];detail?:string};
type Feedback={tone:'neutral'|'success'|'warning'|'error';text:string;result?:ScanResult;mode?:Mode};
type Receipt={id:string;result:ScanResult;mode:Mode;deviceId:string};
const fmt=new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const fmtDate=new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',weekday:'long',day:'numeric',month:'long',year:'numeric'});
const modeLabel=(m:Mode)=>m==='in'?'Masuk':'Pulang';
const kindLabel=(k:string)=>kinds[k as keyof typeof kinds]||k;
const defaultFeedback:Feedback={tone:'neutral',text:'Siap memindai'};
const getStored=(key:string)=>{try{return localStorage.getItem(key)||''}catch{return ''}};
const store=(key:string,value:string)=>{try{localStorage.setItem(key,value)}catch{/* selection remains in memory */}};

export function Scanner({schoolId,uid}:{schoolId:string;uid:string}){
 const key=`hy-device-${schoolId}-${uid}`;
 const [mode,setMode]=useState<Mode>('in'),[device,setDevice]=useState(()=>getStored(key)),[stationInfo,setStationInfo]=useState<Stations>({state:'loading',list:[]}),[stationRefresh,setStationRefresh]=useState(0);
 const [source,setSource]=useState<'camera'|'external'>(()=>window.matchMedia('(pointer: fine)').matches?'external':'camera');
 const [input,setInput]=useState(''),[cameraState,setCameraState]=useState<'off'|'starting'|'on'>('off'),[cams,setCams]=useState<MediaDeviceInfo[]>([]),[cam,setCam]=useState(''),[torch,setTorch]=useState(false),[torchCap,setTorchCap]=useState(false);
 const [feedback,setFeedback]=useState<Feedback>(defaultFeedback),[online,setOnline]=useState(navigator.onLine),[voice,setVoice]=useState(true),[rows,setRows]=useState<Queued[]>([]),[busy,setBusy]=useState(false),[writing,setWriting]=useState(0),[queueError,setQueueError]=useState(''),[blocked,setBlocked]=useState<{id:string;text:string}|null>(null),[receipts,setReceipts]=useState<Receipt[]>([]),[showHistory,setShowHistory]=useState(false),[kiosk,setKiosk]=useState(false),[clock,setClock]=useState(new Date()),[today,setToday]=useState(day),[summary,setSummary]=useState<{date:string;row?:DailyRow;error?:string}|null>(null);
 const video=useRef<HTMLVideoElement>(null),hid=useRef<HTMLInputElement>(null),controls=useRef<IScannerControls|null>(null),root=useRef<HTMLDivElement>(null),mounted=useRef(true),cameraEpoch=useRef(0),locked=useRef(false),nextRetry=useRef(0),writes=useRef(0),order=useRef(0),chain=useRef(Promise.resolve()),lastFrame=useRef({token:'',time:0}),voiceRef=useRef(voice);
 voiceRef.current=voice;
 const speak=useCallback((text:string)=>{if(voiceRef.current&&'speechSynthesis'in window){try{speechSynthesis.cancel();const a=new SpeechSynthesisUtterance(text);a.lang='id-ID';speechSynthesis.speak(a)}catch{/* visual feedback remains */}}},[]);
 const focusScanner=()=>hid.current?.focus({preventScroll:true});
 const refresh=useCallback(async()=>{try{const list=await queued(schoolId,uid);if(mounted.current){setRows(list);setQueueError('')}}catch(e){if(mounted.current)setQueueError(message(e))}},[schoolId,uid]);
 const show=useCallback((r:ScanResult,q:Queued)=>{
  const text=r.duplicate?'Sudah tercatat':r.replayed?'Terkonfirmasi kembali':`Absensi ${modeLabel(q.mode).toLowerCase()} berhasil`;
  setFeedback({tone:r.duplicate?'warning':'success',text,result:r,mode:q.mode});
  setReceipts(old=>[{id:q.eventId,result:r,mode:q.mode,deviceId:q.deviceId},...old.filter(x=>x.id!==q.eventId)].slice(0,20));
  speak(r.duplicate?'Sudah tercatat':r.status==='Terlambat'&&q.mode==='in'?'Terlambat, absensi berhasil':'Absensi berhasil');
 },[speak]);

 // Ordered local queue is shared across all devices belonging to the same user and school.
 // Keep eventId unchanged on timeout or ambiguous transport failure.
 const sync=useCallback(async(force=false)=>{
  if(!mounted.current||!navigator.onLine||locked.current||(!force&&Date.now()<nextRetry.current))return;
  locked.current=true;
  const drain=async()=>{
   const pending=(await queued(schoolId,uid)).filter(q=>!q.error);if(!pending.length){if(mounted.current)setBlocked(null);return}
   if(mounted.current)setBusy(true);
   for(const q of pending){
    if(!mounted.current||!navigator.onLine)break;
    let r:ScanResult;
    try{const {uid:_,error:__,order:___,...payload}=q;r=await call<ScanResult>('scanAttendance',payload,15000)}
    catch(e){
     const code=(e as {code?:string})?.code;
     // Unknown exceptions may be a transport failure. Never discard or permanently reject them.
     if(!code||errorKind(code,navigator.onLine)==='retry'){
      nextRetry.current=Date.now()+8000;
      if(mounted.current)setBlocked({id:q.eventId,text:`${q.deviceId}: ${message(e)}`});
      break;
     }
     await fail(q.eventId,message(e));if(mounted.current){setFeedback({tone:'error',text:`Perlu koreksi: ${message(e)}`,mode:q.mode});speak('Absensi perlu diperiksa')}
     continue;
    }
    await remove(q.eventId);
    if(mounted.current){setBlocked(null);show(r,q)}
   }
  };
  try{
   // Optional cross-tab mutex. On browsers without Web Locks, the server's idempotent event ID
   // and unique attendance constraint still prevent duplicate attendance.
   if(navigator.locks)await navigator.locks.request(`hy-scanner-${schoolId}-${uid}`,{ifAvailable:true},async lock=>{if(lock)await drain()});
   else await drain();
  }catch(e){nextRetry.current=Date.now()+8000;if(mounted.current)setQueueError(message(e))}
  finally{locked.current=false;if(mounted.current){setBusy(false);void refresh()}}
 },[schoolId,uid,refresh,show,speak]);

 const selectable=stationInfo.state==='ready'?stationInfo.list.some(x=>x.id===device):stationInfo.state==='legacy'||stationInfo.state==='unavailable';
 const ready=selectable&&validDevice(device);
 const submit=useCallback((raw:string)=>{
  const token=raw.trim();
  if(!validQR(token)){setFeedback({tone:'error',text:'Format QR tidak dikenal'});return}
  if(!ready){setFeedback({tone:'warning',text:'Pilih perangkat scanner yang terdaftar terlebih dahulu'});return}
  if(writes.current>=30){setFeedback({tone:'error',text:'Penyimpanan sedang penuh. Pindai ulang kartu ini setelah antrean berkurang.'});return}
  const q:Queued={schoolId,uid,deviceId:device,mode,token,eventId:crypto.randomUUID(),capturedAt:new Date().toISOString(),order:++order.current};
  writes.current++;setWriting(writes.current);
  chain.current=chain.current.then(async()=>{
   try{
    const state=await enqueue(q);
    if(state==='full')throw Error('Antrean penuh (500). Sinkronkan atau selesaikan catatan gagal, lalu pindai ulang kartu ini.');
    if(mounted.current){
     setFeedback({tone:'warning',text:state==='duplicate'?'Kartu sudah dalam antrean lokal':'Tersimpan lokal · menunggu server',mode:q.mode});
     void refresh();void sync();
    }
   }catch(e){if(mounted.current){setFeedback({tone:'error',text:message(e)});speak('Gagal menyimpan, pindai ulang')}}
   finally{writes.current--;if(mounted.current)setWriting(writes.current)}
  });
 },[ready,schoolId,uid,device,mode,refresh,sync,speak]);
 const latest=useRef(submit);latest.current=submit;

 useEffect(()=>{
  mounted.current=true;
  const change=()=>{setOnline(navigator.onLine);if(navigator.onLine){setStationRefresh(x=>x+1);void sync(true)}};
  window.addEventListener('online',change);window.addEventListener('offline',change);
  const i=setInterval(()=>void sync(),2000);void refresh();void sync();
  return()=>{mounted.current=false;window.removeEventListener('online',change);window.removeEventListener('offline',change);clearInterval(i)}
 },[sync,refresh]);
 useEffect(()=>{
  let active=true;let loading=false;
  async function load(){
   if(loading||!navigator.onLine)return;loading=true;
   const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),10000);
   try{
    const {data,error,status}=await client.rpc('hy_my_scanner_stations',{p_school_id:schoolId}).abortSignal(controller.signal);
    if(!active)return;
    if(error){if(error.code==='PGRST202'||error.code==='42883'){setStationInfo({state:'legacy',list:[]});return}
     if(status===401||status===403||error.code==='42501'){setStationInfo({state:'denied',list:[],detail:'Akses stasiun ditolak. Hubungi administrator.'});return}
     throw Error(error.message)}
    if(!Array.isArray(data?.stations)||!data.stations.every((x:Station)=>validDevice(x.id)&&typeof x.name==='string'))throw Error('Respons daftar perangkat tidak valid');
    const list:Station[]=data.stations;setStationInfo({state:'ready',list});
    setDevice(old=>{const next=list.some(x=>x.id===old)?old:list.length===1?list[0].id:'';store(key,next);return next})
   }catch(e){if(active)setStationInfo(old=>old.state==='ready'?{...old,detail:'Daftar perangkat terakhir; pembaruan gagal.'}:old.state==='denied'?old:{state:'unavailable',list:[],detail:message(e)})}
   finally{loading=false;clearTimeout(timer)}
  }
  if(!navigator.onLine)setStationInfo(old=>old.state==='loading'?{state:'unavailable',list:[]}:old);
  void load();const i=setInterval(load,30000);
  return()=>{active=false;clearInterval(i)};
 },[schoolId,key,stationRefresh]);
 useEffect(()=>{
  const i=setInterval(()=>{setClock(new Date());const d=day();setToday(old=>old===d?old:d)},1000);
  const full=()=>setKiosk(document.fullscreenElement===root.current);
  document.addEventListener('fullscreenchange',full);
  return()=>{clearInterval(i);document.removeEventListener('fullscreenchange',full);cameraEpoch.current++;controls.current?.stop();const stream=video.current?.srcObject as MediaStream|null;stream?.getTracks().forEach(t=>t.stop());if(document.fullscreenElement===root.current)void document.exitFullscreen().catch(()=>{})}
 },[]);
 useEffect(()=>onSnapshot(doc(db,'schools',schoolId,'daily',today),s=>setSummary({date:today,row:s.data()}),e=>setSummary({date:today,error:e.message})),[schoolId,today]);
 useEffect(()=>{if(!feedback.result)return;const timer=setTimeout(()=>setFeedback(old=>old===feedback?defaultFeedback:old),8000);return()=>clearTimeout(timer)},[feedback]);

 function stop(){cameraEpoch.current++;controls.current?.stop();controls.current=null;const stream=video.current?.srcObject as MediaStream|null;stream?.getTracks().forEach(t=>t.stop());if(video.current)video.current.srcObject=null;setCameraState('off');setTorch(false);setTorchCap(false);lastFrame.current={token:'',time:0}}
 useEffect(()=>{if(!ready&&cameraState!=='off')stop()},[ready,cameraState]);
 async function start(){
  if(cameraState!=='off'||!ready)return;
  if(!navigator.mediaDevices?.getUserMedia){setFeedback({tone:'error',text:'Kamera membutuhkan HTTPS dan izin browser.'});return}
  const epoch=++cameraEpoch.current;const element=video.current;if(!element)return;
  setCameraState('starting');setFeedback({tone:'neutral',text:'Meminta izin kamera…'});
  try{
   // Fixed moderate resolution; only one decoder, no parallel camera requests.
   const reader=new BrowserQRCodeReader(undefined,{delayBetweenScanAttempts:150,delayBetweenScanSuccess:300});
   const ctl=await reader.decodeFromConstraints({video:{...(cam?{deviceId:{exact:cam}}:{facingMode:{ideal:'environment'}}),width:{ideal:960},height:{ideal:720}},audio:false},element,r=>{
    if(!r||epoch!==cameraEpoch.current||!mounted.current)return;
    const token=r.getText(),now=Date.now(),previous=lastFrame.current;
    lastFrame.current={token,time:now};
    if(previous.token===token&&now-previous.time<1600)return;
    latest.current(token);
   });
   if(epoch!==cameraEpoch.current||!mounted.current){ctl.stop();return}
   controls.current=ctl;setCameraState('on');
   const track=(element.srcObject as MediaStream|null)?.getVideoTracks()[0];
   setTorchCap(!!(track?.getCapabilities?.() as MediaTrackCapabilities&{torch?:boolean}|undefined)?.torch);
   try{const list=await BrowserQRCodeReader.listVideoInputDevices();if(epoch===cameraEpoch.current)setCams(list)}catch{/* selection optional */}
   if(epoch===cameraEpoch.current)setFeedback(old=>old.text==='Meminta izin kamera…'?{tone:'neutral',text:'Kamera aktif · arahkan QR ke area pemindaian'}:old)
  }catch(e){if(epoch===cameraEpoch.current){stop();setFeedback({tone:'error',text:'Kamera gagal: '+message(e)})}}
 }
 async function light(){try{const track=(video.current?.srcObject as MediaStream|null)?.getVideoTracks()[0];if(!track)throw Error('Kamera belum aktif');await track.applyConstraints({advanced:[{torch:!torch} as MediaTrackConstraintSet]});setTorch(!torch)}catch(e){setFeedback({tone:'error',text:'Lampu kamera tidak tersedia: '+message(e)})}}
 async function fullscreen(){if(kiosk){setKiosk(false);if(document.fullscreenElement===root.current)await document.exitFullscreen().catch(()=>{});return}setKiosk(true);try{await root.current?.requestFullscreen?.()}catch{/* fixed overlay fallback */}}
 function selectDevice(value:string){setDevice(value);store(key,value)}
 function changeMode(value:Mode){if(value!==mode){setMode(value);setFeedback({tone:'neutral',text:`Mode ${modeLabel(value).toLowerCase()} · siap memindai`})}}
 function externalSubmit(){const token=input;setInput('');submit(token);if(window.matchMedia('(pointer: fine)').matches)hid.current?.focus({preventScroll:true})}
 const failures=rows.filter(x=>x.error),pending=rows.length-failures.length,groups=queueGroups(rows);
 const currentSummary=summary?.date===today?summary:null,totals=dailyTotals(currentSummary?.row);
 const displayTotal=(n:number)=>currentSummary&&!currentSummary.error&&currentSummary.row?n.toLocaleString('id-ID'):'—';
 return <div ref={root} className={`smart-scanner ${kiosk?'kiosk-wrap':'scanner-wrap'}`}>
  <header className="scanner-heading section-heading"><div><h1>Scanner absensi</h1><p>{fmtDate.format(clock)} · <strong>{fmt.format(clock)} WIB</strong></p></div><div className="actions scanner-header-actions"><span className={'pill '+(online?'green':'amber')}>{online?<Wifi size={15}/>:<WifiOff size={15}/>} {online?'Jaringan aktif':'Offline'}</span><button type="button" className="secondary" aria-label={voice?'Matikan suara':'Aktifkan suara'} aria-pressed={voice} onClick={()=>{setVoice(!voice);if(voice&&'speechSynthesis'in window)speechSynthesis.cancel()}}>{voice?<Volume2 size={18}/>:<VolumeX size={18}/>}</button><button type="button" className="secondary" onClick={fullscreen}>{kiosk?<Minimize size={17}/>:<Maximize size={17}/>} {kiosk?'Keluar kiosk':'Kiosk'}</button></div></header>
  <div className="scanner-live-metrics" aria-label="Ringkasan sekolah hari ini"><div><span><ArrowDownToLine size={16}/> Masuk hari ini</span><strong>{displayTotal(totals.in)}</strong></div><div><span><ArrowUpFromLine size={16}/> Pulang hari ini</span><strong>{displayTotal(totals.out)}</strong></div><div><span><Clock3 size={16}/> Terlambat</span><strong>{displayTotal(totals.late)}</strong></div><div className={pending||failures.length?'queue-attention':''}><span><History size={16}/> Antrean lokal</span><strong>{pending}<small>{failures.length? ` + ${failures.length} gagal`:''}</small></strong></div></div>
  <div className="scanner-columns">
   <section className="panel scanner-station">
    <div className="panel-head"><h2><Monitor size={18}/> Perangkat scanner</h2><button type="button" className="secondary icon-button" aria-label="Muat ulang perangkat" title="Muat ulang perangkat" onClick={()=>setStationRefresh(x=>x+1)}><RefreshCw size={17}/></button></div>
    {stationInfo.state==='ready'?<label>Stasiun aktif<select aria-label="Stasiun aktif" value={device} disabled={cameraState!=='off'} onChange={e=>selectDevice(e.target.value)}><option value="">Pilih stasiun</option>{stationInfo.list.map(d=><option key={d.id} value={d.id}>{d.name} · {d.id}</option>)}</select></label>:stationInfo.state==='loading'?<p role="status">Memuat perangkat terdaftar…</p>:stationInfo.state==='denied'?<p className="error">{stationInfo.detail}</p>:<label>ID perangkat terdaftar<input aria-label="ID perangkat terdaftar" value={device} maxLength={80} disabled={cameraState!=='off'} placeholder="Contoh: gerbang-01" onChange={e=>selectDevice(e.target.value)}/></label>}
    {stationInfo.state==='ready'&&!stationInfo.list.length&&<p className="notice">Belum ada scanner yang ditugaskan pada akun ini. Hubungi admin sekolah untuk mendaftarkan perangkat.</p>}
    {stationInfo.state==='legacy'&&<p className="muted">Daftar otomatis belum tersedia. Gunakan ID perangkat lama atau jalankan migrasi v0.6.0.</p>}
    {stationInfo.state==='unavailable'&&<p className="muted">Daftar belum terverifikasi. Gunakan ID yang sudah didaftarkan; server akan memeriksa setiap scan.</p>}
    {stationInfo.state==='ready'&&stationInfo.detail&&<p className="muted">{stationInfo.detail}</p>}
    <div className="scanner-mode-label">Jenis absensi</div><div className="scanner-mode segmented"><button type="button" aria-pressed={mode==='in'} className={mode==='in'?'selected':''} onClick={()=>changeMode('in')}><ArrowDownToLine size={20}/> Masuk</button><button type="button" aria-pressed={mode==='out'} className={mode==='out'?'selected exit-mode':''} onClick={()=>changeMode('out')}><ArrowUpFromLine size={20}/> Pulang</button></div>
    <div className="scanner-feedback" data-tone={feedback.tone} role="status" aria-live="polite">
     <div className="scanner-feedback-icon">{feedback.tone==='success'?<CheckCircle2 size={28}/>:feedback.tone==='error'||feedback.tone==='warning'?<AlertCircle size={28}/>:<ScanLine size={28}/>}</div><div><strong>{feedback.text}</strong>{feedback.result&&<><b className="scanner-result-name">{feedback.result.name}</b><span>{kindLabel(feedback.result.kind)}{feedback.result.className?' · '+feedback.result.className:''}</span><small>{modeLabel(feedback.mode!)} · {feedback.result.time} WIB · {feedback.result.status} · {feedback.result.date}</small></>}</div>
    </div>
    <div className="scanner-source" aria-label="Sumber pemindaian"><button type="button" aria-pressed={source==='camera'} onClick={()=>setSource('camera')}><Camera size={17}/> Kamera</button><button type="button" aria-pressed={source==='external'} onClick={()=>{stop();setSource('external')}}><Keyboard size={17}/> USB / Bluetooth</button></div>
    {source==='camera'&&<><div className="actions scanner-camera-actions">{cameraState==='off'?<button type="button" disabled={!ready} onClick={start}><Camera size={17}/> Aktifkan kamera</button>:<button type="button" className="secondary" onClick={stop}>Hentikan kamera</button>}{torchCap&&<button type="button" className="secondary" onClick={light}><Lightbulb size={17}/> {torch?'Matikan lampu':'Lampu'}</button>}<select aria-label="Pilih kamera" value={cam} disabled={cameraState!=='off'} onChange={e=>setCam(e.target.value)}><option value="">Kamera otomatis</option>{cams.map((c,i)=><option key={c.deviceId} value={c.deviceId}>{c.label||`Kamera ${i+1}`}</option>)}</select></div><div className={'camera smart-camera '+(cameraState==='off'?'camera-inactive':'')}><video ref={video} muted playsInline style={{display:cameraState==='off'?'none':'block'}}/>{cameraState!=='on'&&<div className="camera-placeholder"><Camera size={35}/><span>{cameraState==='starting'?'Meminta izin…':'Kamera belum aktif'}</span></div>}<div className="scan-frame"/></div></>}
    {source==='external'&&<form className="scanner-external" onSubmit={e=>{e.preventDefault();externalSubmit()}}><label>Token QR<input ref={hid} aria-label="Token QR" autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={100} value={input} disabled={!ready} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==='Tab'&&input){e.preventDefault();externalSubmit()}}} placeholder="Pindai dengan scanner eksternal"/></label><div className="actions"><button disabled={!ready||!input}>Catat absensi</button><button type="button" className="secondary" disabled={!ready} onClick={focusScanner}><Keyboard size={16}/> Fokus input</button></div><p className="muted">Gunakan scanner dengan akhiran Enter atau Tab. Ketuk kolom token sebelum memindai.</p></form>}
    <p className="muted scanner-safety">Cocokkan identitas pemegang kartu. QR statis dapat disalin. Absensi pulang bukan bukti penjemputan.</p>
   </section>
   <aside className="scanner-aside">
    <section className="panel scanner-queue">
     <div className="panel-head"><h2><History size={18}/> Sinkronisasi</h2><button type="button" className="secondary small" disabled={!online||busy} onClick={()=>void sync(true)}><RefreshCw size={16}/> Sinkronkan</button></div>
     <div role="status" className="queue-caption">{queueError?'Penyimpanan bermasalah':busy?'Mengirim ke server…':writing?'Menyimpan input…':pending?'Menunggu konfirmasi server':failures.length?'Perlu koreksi admin':'Tidak ada antrean aktif'}</div>
     {queueError&&<p className="error">{queueError}</p>}
     {blocked&&<div className="notice"><strong>Sinkronisasi tertunda</strong><p>{blocked.text}</p><p>Pastikan sesi dan perangkat masih diotorisasi. Antrean aman untuk dicoba ulang dengan ID kejadian yang sama.</p>{rows.some(x=>x.eventId===blocked.id&&!x.error)&&<button type="button" className="secondary small" disabled={busy} onClick={async()=>{if(confirm('Tandai catatan ini untuk koreksi admin? Absensi belum tentu gagal di server. Periksa rekap terlebih dahulu.')){try{await fail(blocked.id,'Ditandai operator; verifikasi rekap dan koreksi admin');setBlocked(null);await refresh();void sync(true)}catch(e){setQueueError(message(e))}}}}>Tandai perlu koreksi</button>}</div>}
     {groups.length>0&&<ul className="scanner-queue-groups">{groups.map(g=><li key={g.id}><strong>{g.id}</strong><span>{g.pending} menunggu{g.failed?` · ${g.failed} gagal`:''}</span></li>)}</ul>}
     {failures.length>0&&<details className="scanner-errors"><summary>{failures.length} catatan perlu koreksi</summary>{failures.map(q=><div className="scanner-failed" key={q.eventId}><strong>{modeLabel(q.mode)} · {q.deviceId}</strong><small>{q.capturedAt}</small><p>{q.error}</p><button type="button" className="secondary small" onClick={async()=>{if(confirm('Hapus hanya setelah admin memeriksa atau mengoreksi rekap?')){try{await remove(q.eventId);await refresh()}catch(e){setQueueError(message(e))}}}}>Hapus setelah ditangani</button></div>)}</details>}
     <p className="muted">Waktu resmi dan status ditentukan server (WIB). Scan offline belum sah; scan lintas tanggal memerlukan koreksi admin.</p>
    </section>
    <section className="panel scanner-history"><div className="panel-head"><h2><CheckCircle2 size={18}/> Riwayat pemindaian</h2><button type="button" className="secondary small" aria-pressed={showHistory} onClick={()=>setShowHistory(x=>!x)}>{showHistory?'Sembunyikan':'Tampilkan'}</button></div>{!showHistory?<p className="muted">{receipts.length?receipts.length+' hasil terakhir pada sesi ini disembunyikan.':'Hasil setelah server mengonfirmasi akan tampil di sini.'}</p>:receipts.length?<ul>{receipts.map(r=><li key={r.id}><div className={r.result.duplicate?'receipt-icon duplicate':'receipt-icon'}>{r.result.duplicate?<AlertCircle size={17}/>:<CheckCircle2 size={17}/>}</div><div><strong>{r.result.name}</strong><small>{modeLabel(r.mode)} · {r.result.time} · {r.deviceId}</small></div><span className="pill">{r.result.duplicate?'Duplikat':r.result.replayed?'Ulangan':r.result.status}</span></li>)}</ul>:<p className="muted">Belum ada hasil pada sesi ini.</p>}</section>
    <ScannerSchedule schoolId={schoolId}/>
   </aside>
  </div>
  {currentSummary?.error&&<p className="muted">Ringkasan sekolah belum dapat dimuat. Antrean scanner tetap terpisah.</p>}
 </div>
}
