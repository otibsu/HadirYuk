import {useEffect,useState,useRef} from 'react';
import {CalendarDays,Clock3,Copy,Plus,Trash2,RefreshCw,Save,ShieldCheck,CalendarOff} from 'lucide-react';
import {client,db} from './supabase';
import {collection,getDocs} from './data';
import {kinds,message} from './types';
import {defaultSchedule,weekdays,groups,validateSchedule,ruleFor,lateLimit,isDate,type Config,type Group,type Rule} from './schedule-policy.mjs';
import './schedule.css';
type State={today:string;effectiveFrom:string;revision:number;current:Config|null;next:Config|null;planned:boolean;legacyLateAfter:string};
const dateText=(d:string)=>isDate(d)?new Intl.DateTimeFormat('id-ID',{weekday:'short',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z')):d;
const clone=<T,>(v:T):T=>JSON.parse(JSON.stringify(v));
export function Schedule({schoolId,editable}:{schoolId:string;editable:boolean}){
 const [meta,setMeta]=useState<State|null>(null),[draft,setDraft]=useState<Config|null>(null),[classes,setClasses]=useState<string[]>([]),[tab,setTab]=useState('student'),[mobileDay,setMobileDay]=useState(0),[classChoice,setClassChoice]=useState(''),[holidayDate,setHolidayDate]=useState(''),[holidayName,setHolidayName]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[notice,setNotice]=useState(''),[error,setError]=useState(''),[missing,setMissing]=useState(false);
 const gen=useRef(0),alive=useRef(true),feedbackRef=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(error||notice)feedbackRef.current?.scrollIntoView({block:'nearest',behavior:'smooth'})},[error,notice]);
 async function load(){
  const g=++gen.current;setLoading(true);setError('');setNotice('');setMissing(false);
  try{
   const {data,error:err}=await client.rpc('hy_get_schedule',{p_school:schoolId});
   if(err){if(err.code==='PGRST202'||err.code==='42883'){if(alive.current&&g===gen.current){setMissing(true);setMeta(null);setDraft(null)}return}throw Error(err.message)}
   const m=data as State;if(!isDate(m?.today)||!isDate(m?.effectiveFrom)||!Number.isInteger(m.revision))throw Error('Respons jadwal tidak valid');
   const names=editable?(await getDocs(collection(db,'schools',schoolId,'classes'))).docs.map(x=>String(x.data().name)).sort():[];
   if(!alive.current||g!==gen.current)return;
   setMeta(m);setDraft(clone(m.next||defaultSchedule(m.legacyLateAfter)));setClasses(names);setTab('student');setClassChoice('');setHolidayDate(m.effectiveFrom);
  }catch(e){if(alive.current&&g===gen.current)setError(message(e))}
  finally{if(alive.current&&g===gen.current)setLoading(false)}
 }
 useEffect(()=>{alive.current=true;void load();return()=>{alive.current=false;gen.current++}},[schoolId,editable]);
 const dirty=!!draft&&!!meta&&JSON.stringify(draft)!==JSON.stringify(meta.next||defaultSchedule(meta.legacyLateAfter));
 function reload(){if(dirty&&!confirm('Buang perubahan jadwal yang belum disimpan?'))return;void load()}
 async function save(){
  if(!draft||!meta||!editable||busy||loading)return;
  const invalid=validateSchedule(draft,classes);if(invalid){setError(invalid);return}
  if(!confirm(`Simpan aturan ${draft.enabled?'aktif':'nonaktif'} mulai ${dateText(meta.effectiveFrom)} WIB? Data hari ini dan riwayat sebelumnya tidak diubah.`))return;
  setBusy(true);setError('');setNotice('');
  try{
   const {error:err,data}=await client.rpc('hy_save_schedule',{p_school:schoolId,p_revision:meta.revision,p_effective:meta.effectiveFrom,p_config:draft});
   if(err)throw Error(err.code==='40001'?'Jadwal sudah berubah. Muat ulang sebelum menyimpan.':err.message);
   if(alive.current){setMeta({...meta,revision:data.revision,next:clone(draft),planned:true});setNotice('Jadwal tersimpan. Berlaku mulai '+dateText(meta.effectiveFrom)+' WIB.')}
  }catch(e){if(alive.current)setError(message(e))}
  finally{if(alive.current)setBusy(false)}
 }
 const cfg=draft;const className=tab.startsWith('class:')?tab.slice(6):'';
 const activeDays=cfg?(className?cfg.classes.find(c=>c.name===className)?.days:cfg.weekly[tab as Group]):undefined;
 function setDays(days:Rule[]){if(!cfg)return;setDraft(className?{...cfg,classes:cfg.classes.map(c=>c.name===className?{...c,days}:c)}:{...cfg,weekly:{...cfg.weekly,[tab]:days}})}
 function updateDay(i:number,change:Partial<Rule>){if(activeDays)setDays(activeDays.map((d,j)=>j===i?{...d,...change}:d))}
 function addClass(){if(!cfg||!classes.includes(classChoice)||cfg.classes.some(c=>c.name===classChoice)||cfg.classes.length>=40)return;setDraft({...cfg,classes:[...cfg.classes,{name:classChoice,days:clone(cfg.weekly.student)}]});setTab('class:'+classChoice);setClassChoice('')}
 function addHoliday(){if(!cfg)return;if(!isDate(holidayDate)||!holidayName.trim()||holidayName.trim().length>80||cfg.holidays.some(h=>h.date===holidayDate)||cfg.holidays.length>=120){setError('Tanggal dan nama libur wajib valid serta tidak ganda.');return}setDraft({...cfg,holidays:[...cfg.holidays,{date:holidayDate,label:holidayName.trim()}].sort((a,b)=>a.date.localeCompare(b.date))});setHolidayName('');setError('')}
 return <div className="schedule-page">
  <header className="section-heading"><div><h1>Jadwal & kalender</h1><p>Aturan jam sekolah, toleransi, hari aktif, dan jadwal khusus kelas.</p></div><button type="button" className="secondary" disabled={busy||loading} onClick={reload}><RefreshCw size={17}/> Muat ulang</button></header>
  {loading&&<section className="panel" role="status">Memuat jadwal sekolah…</section>}
  {missing&&<section className="panel"><h2><CalendarDays size={20}/> Jadwal belum tersedia</h2><p>Jalankan SQL v0.7.0 agar jadwal dan kalender aktif. Scanner dan absensi lama tetap berfungsi.</p></section>}
  {(error||notice)&&<div ref={feedbackRef}>{error&&<div className="error" role="alert">{error}</div>}{notice&&<div className="notice" role="status">{notice}</div>}</div>}
  {!loading&&meta&&cfg&&<>
   <section className="panel schedule-today"><div className="panel-head"><div><h2><CalendarDays size={20}/> Berlaku hari ini</h2><p>{dateText(meta.today)} · WIB</p></div><span className={'pill '+(meta.current?.enabled?'green':'amber')}>{meta.current?.enabled?'Jadwal aktif':'Mode lama'}</span></div>
    <div className="schedule-today-grid">{groups.map(k=>{const r=ruleFor(meta.current,k,'',meta.today);return <article key={k}><small>{kinds[k]}</small>{r===null?<><strong>{meta.legacyLateAfter} WIB</strong><span>Batas terlambat lama</span></>:!r.active?<><strong>Libur / nonaktif</strong><span>{'reason'in r?r.reason:'Hari tidak terjadwal'}</span></>:<><strong>{r.start} – {r.end}</strong><span>Terlambat setelah {lateLimit(r)}</span></>}</article>})}</div>
    {meta.current?.enabled&&meta.current.classes.length>0&&<p className="muted">Jadwal kelas khusus dapat berbeda dari jadwal umum siswa.</p>}
   </section>
   <section className="panel schedule-editor"><div className="panel-head"><div><h2><Clock3 size={20}/> {editable?'Atur jadwal':'Jadwal berikutnya'}</h2><p>Mulai {dateText(meta.effectiveFrom)} WIB {meta.planned?'· Tersimpan':''}</p></div>{editable?<label className="check schedule-enabled"><input type="checkbox" checked={cfg.enabled} disabled={busy} onChange={e=>setDraft({...cfg,enabled:e.target.checked})}/> Aktifkan aturan</label>:<span className={'pill '+(cfg.enabled?'green':'amber')}>{cfg.enabled?'Aktif':'Nonaktif'}</span>}</div>
    {!cfg.enabled&&<p className="notice">Aturan nonaktif: sekolah tetap memakai batas keterlambatan lama. Aktifkan bila pengaturan semua hari sudah sesuai.</p>}
    <div className="schedule-tools"><label>Kelompok jadwal<select value={tab} disabled={busy} onChange={e=>setTab(e.target.value)}>{groups.map(k=><option key={k} value={k}>{kinds[k]}</option>)}{cfg.classes.map(c=><option key={c.name} value={'class:'+c.name}>Kelas · {c.name}</option>)}</select></label>
    {editable&&activeDays&&<button className="secondary" disabled={busy} type="button" onClick={()=>setDays(activeDays.map((d,i)=>i>0&&i<5?{...activeDays[0]}:d))}><Copy size={16}/> Salin Senin ke Selasa–Jumat</button>}</div>
    {activeDays&&<div className="schedule-mobile-days" aria-label="Pilih hari">{weekdays.map((name,i)=><button type="button" key={name} aria-label={name} aria-pressed={mobileDay===i} onClick={()=>setMobileDay(i)}>{name.slice(0,3)}<small>{activeDays[i].active?'Aktif':'Libur'}</small></button>)}</div>}
    {activeDays&&<div className="schedule-week" aria-label="Jadwal mingguan">{activeDays.map((r,i)=><article className={'schedule-day '+(!r.active?'off':'')+(mobileDay===i?' current-day':'')} key={i}>
     <div className="schedule-day-name"><strong>{weekdays[i]}</strong><label className="check"><input type="checkbox" checked={r.active} disabled={!editable||busy} onChange={e=>updateDay(i,{active:e.target.checked})}/> {r.active?'Aktif':'Libur'}</label></div>
     <div className="schedule-fields">
      <label>Buka scan<input type="time" aria-label={weekdays[i]+' buka scan'} value={r.open} disabled={!editable||busy||!r.active} onChange={e=>updateDay(i,{open:e.target.value})}/></label>
      <label>Masuk<input type="time" aria-label={weekdays[i]+' jam masuk'} value={r.start} disabled={!editable||busy||!r.active} onChange={e=>updateDay(i,{start:e.target.value})}/></label>
      <label>Pulang<input type="time" aria-label={weekdays[i]+' jam pulang'} value={r.end} disabled={!editable||busy||!r.active} onChange={e=>updateDay(i,{end:e.target.value})}/></label>
      <label>Toleransi (mnt)<input type="number" aria-label={weekdays[i]+' toleransi'} min={0} max={120} value={Number.isNaN(r.grace)?'':r.grace} disabled={!editable||busy||!r.active} onChange={e=>updateDay(i,{grace:e.target.value===''?NaN:Number(e.target.value)})}/></label>
     </div>
     <div className="schedule-day-end"><label className="check"><input type="checkbox" checked={r.strict} disabled={!editable||busy||!r.active} onChange={e=>updateDay(i,{strict:e.target.checked})}/> Batasi scan</label><small>{r.active?'Lewat '+lateLimit(r)+' terlambat':'Tidak wajib hadir'}</small></div>
    </article>)}</div>}
    <p className="muted">Batasi scan: masuk sejak jam buka sampai sebelum jam pulang; pulang baru dapat dipindai setelah jam pulang. Tanpa pembatasan, jam hanya menentukan keterlambatan. Hari libur menolak scan baru saat aturan aktif.</p>
    {editable&&<div className="schedule-class"><h3>Jadwal khusus kelas</h3><div className="actions"><select aria-label="Pilih kelas khusus" value={classChoice} disabled={busy} onChange={e=>setClassChoice(e.target.value)}><option value="">Pilih kelas</option>{classes.filter(c=>!cfg.classes.some(x=>x.name===c)).map(c=><option key={c} value={c}>{c}</option>)}</select><button type="button" className="secondary" disabled={!classChoice||busy||cfg.classes.length>=40} onClick={addClass}><Plus size={16}/> Tambah jadwal kelas</button></div>{className&&<button type="button" className="secondary" disabled={busy} onClick={()=>{if(confirm('Hapus pengaturan khusus kelas ini? Kelas mengikuti jadwal umum siswa.')){setDraft({...cfg,classes:cfg.classes.filter(c=>c.name!==className)});setTab('student')}}}><Trash2 size={16}/> Hapus jadwal khusus {className}</button>}<p className="muted">Kelas khusus menggantikan jadwal umum siswa, misalnya shift pagi/siang atau PKL. Tidak mendukung shift lintas tengah malam.</p></div>}
   </section>
   <section className="panel schedule-calendar"><h2><CalendarOff size={20}/> Kalender libur</h2><p>Hari libur berlaku bagi semua kelompok pada tanggal tersebut.</p>
    {editable&&<div className="schedule-holiday-form"><label>Tanggal libur<input type="date" value={holidayDate} disabled={busy} onChange={e=>setHolidayDate(e.target.value)}/></label><label>Nama kegiatan / libur<input value={holidayName} maxLength={80} disabled={busy} onChange={e=>setHolidayName(e.target.value)} placeholder="Contoh: Libur semester"/></label><button type="button" className="secondary" disabled={busy||!holidayName.trim()} onClick={addHoliday}><Plus size={16}/> Tambah</button></div>}
    {cfg.holidays.length?<ul className="schedule-holidays">{cfg.holidays.map(h=><li key={h.date}><div><strong>{h.label}</strong><small>{dateText(h.date)}</small></div>{editable&&<button type="button" className="secondary icon-button" aria-label={'Hapus '+h.label} disabled={busy} onClick={()=>setDraft({...cfg,holidays:cfg.holidays.filter(x=>x.date!==h.date)})}><Trash2 size={16}/></button>}</li>)}</ul>:<p className="muted">Belum ada tanggal libur khusus.</p>}
   </section>
   {editable&&<section className="panel schedule-save"><div><strong><ShieldCheck size={18}/> {dirty?'Perubahan belum disimpan':'Konfigurasi terbaru'}</strong><p>Perubahan berlaku besok WIB. Riwayat hari sebelumnya tetap dipertahankan.</p></div><button type="button" disabled={!dirty||busy} onClick={save}><Save size={17}/> {busy?'Menyimpan…':'Simpan jadwal'}</button></section>}
  </>}
 </div>
}
