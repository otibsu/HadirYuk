import {useState,useEffect,useRef} from 'react';
import {ClipboardCheck,RefreshCw,Search,ChevronLeft,ChevronRight,AlertCircle} from 'lucide-react';
import {client,call} from './supabase';
import {kinds,message,type Person} from './types';
import './schedule.css';
type Row=Pick<Person,'id'|'name'|'code'|'kind'|'className'>&{pastDue:boolean};
type Results={date:string;time:string;scheduled:boolean;total:number;pastDue:number;rows:Row[]};
type Filter={kind:string;search:string;offset:number};
export function MissingAttendance({schoolId}:{schoolId:string}){
 const [kind,setKind]=useState('all'),[term,setTerm]=useState(''),[filter,setFilter]=useState<Filter>({kind:'all',search:'',offset:0}),[result,setResult]=useState<Results|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState(''),[missing,setMissing]=useState(false),[selected,setSelected]=useState<Row|null>(null),[status,setStatus]=useState('Izin'),[reason,setReason]=useState(''),[busy,setBusy]=useState(false);
 const gen=useRef(0),alive=useRef(true),eventId=useRef(''),formRef=useRef<HTMLElement>(null),feedbackRef=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(error||notice)feedbackRef.current?.scrollIntoView({block:'nearest',behavior:'smooth'})},[error,notice]);
 async function load(f:Filter){
  const g=++gen.current;setLoading(true);setError('');setMissing(false);setSelected(null);
  try{
   const {data,error:err}=await client.rpc('hy_missing_today',{p_school:schoolId,p_kind:f.kind,p_search:f.search,p_offset:f.offset});
   if(err){if(err.code==='PGRST202'||err.code==='42883'){if(alive.current&&g===gen.current){setMissing(true);setResult(null)}return}throw Error(err.message)}
   const r=data as Results;if(!Array.isArray(r?.rows)||!Number.isInteger(r.total))throw Error('Respons daftar belum tercatat tidak valid');
   if(!alive.current||g!==gen.current)return;
   if(f.offset>0&&r.rows.length===0){setFilter({...f,offset:Math.max(0,f.offset-50)});return}
   setResult(r);
  }catch(e){if(alive.current&&g===gen.current){setResult(null);setError(message(e))}}
  finally{if(alive.current&&g===gen.current)setLoading(false)}
 }
 useEffect(()=>{alive.current=true;void load(filter);return()=>{alive.current=false;gen.current++}},[schoolId,filter]);
 function choose(r:Row){setSelected(r);setStatus('Izin');setReason('');eventId.current=crypto.randomUUID();setNotice('');setTimeout(()=>formRef.current?.scrollIntoView({behavior:'smooth',block:'nearest'}),60)}
 async function save(){
  if(!result||!selected||busy||loading||reason.trim().length<5||status==='Alpa'&&!selected.pastDue)return;
  if(!confirm(`Catat ${status} untuk ${selected.name} pada ${result.date}? Periksa bukti/keterangan terlebih dahulu.`))return;
  setBusy(true);setError('');setNotice('');
  try{
   await call('correctAttendance',{schoolId,personId:selected.id,date:result.date,status,inTime:'',outTime:'',reason:reason.trim(),expected:null,eventId:eventId.current},15000);
   if(alive.current){setNotice('Status '+status+' tersimpan. Dashboard dan rekap diperbarui.');setSelected(null);setReason('');setFilter({...filter})}
  }catch(e){if(alive.current)setError(message(e))}
  finally{if(alive.current)setBusy(false)}
 }
 return <div className="missing-page"><header className="section-heading"><div><h1>Belum tercatat</h1><p>Periksa profil aktif yang belum memiliki status kehadiran hari ini.</p></div><button type="button" className="secondary" disabled={busy||loading} onClick={()=>{if(selected&&!confirm('Batalkan formulir status yang belum disimpan?'))return;setNotice('');setFilter({...filter})}}><RefreshCw size={17}/> Muat ulang</button></header>
 {(error||notice)&&<div ref={feedbackRef}>{notice&&<div className="notice" role="status">{notice}</div>}{error&&<div className="error" role="alert">{error}</div>}</div>}
 {missing?<section className="panel"><h2><AlertCircle size={20}/> Migrasi diperlukan</h2><p>Jalankan SQL v0.7.0 untuk menampilkan daftar ini. Absensi manual masih tersedia di menu Koreksi absensi.</p></section>:<section className="panel"><form className="missing-controls" onSubmit={e=>{e.preventDefault();if(selected&&!confirm('Batalkan formulir status yang belum disimpan?'))return;setFilter({kind,search:term.trim(),offset:0});setNotice('')}}><label>Kelompok<select value={kind} disabled={busy||loading} onChange={e=>setKind(e.target.value)}><option value="all">Semua</option>{Object.entries(kinds).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>Cari nama, ID, atau kelas<input value={term} maxLength={100} disabled={busy||loading} onChange={e=>setTerm(e.target.value)} placeholder="Cari profil"/></label><button disabled={busy||loading}><Search size={17}/> Cari</button></form>
 {loading?<p role="status">Memuat data…</p>:result?<><div className="missing-metrics"><div><small>Belum tercatat</small><strong>{result.total.toLocaleString('id-ID')}</strong></div><div><small>Lewat batas masuk</small><strong>{result.pastDue.toLocaleString('id-ID')}</strong></div></div><p className="muted">{result.date} · per {result.time} WIB · {result.scheduled?'Mengikuti jadwal aktif (hari libur dikecualikan).':'Mode lama: tanpa pengecualian kalender.'} Belum tercatat tidak berarti Alpa.</p>
 {selected&&<section ref={formRef} className="panel missing-edit"><h2><ClipboardCheck size={20}/> Catat status manual</h2><p><strong>{selected.name}</strong> · {selected.code} · {selected.className||kinds[selected.kind]}</p><form onSubmit={e=>{e.preventDefault();void save()}}><div className="form-grid"><label>Status<select aria-label="Status" value={status} disabled={busy} onChange={e=>{setStatus(e.target.value);eventId.current=crypto.randomUUID()}}>{['Izin','Sakit','Dispensasi','Alpa'].map(s=><option key={s} disabled={s==='Alpa'&&!selected.pastDue}>{s}</option>)}</select></label><label>Alasan / keterangan<input aria-label="Alasan / keterangan" required minLength={5} maxLength={300} value={reason} disabled={busy} onChange={e=>{setReason(e.target.value);eventId.current=crypto.randomUUID()}} placeholder="Minimal 5 karakter"/></label></div><p className="muted">Jika profil telah dipindai atau dicatat oleh petugas lain, server menolak perubahan. Status manual tidak mengirim WhatsApp otomatis.</p><div className="actions"><button disabled={busy||reason.trim().length<5}>{busy?'Menyimpan…':'Simpan status'}</button><button type="button" className="secondary" disabled={busy} onClick={()=>setSelected(null)}>Batal</button></div></form></section>}
 <div className="missing-list">{result.rows.map(r=><article className="missing-row" key={r.id}><div><strong>{r.name}</strong><small>{r.code} · {kinds[r.kind]}{r.className?' · '+r.className:''}</small></div><span className={'pill '+(r.pastDue?'amber':'blue')}>{r.pastDue?'Lewat batas masuk':'Belum tercatat'}</span><button type="button" className="secondary small" disabled={busy||!!selected} onClick={()=>choose(r)}>Catat status</button></article>)}</div>{result.rows.length===0&&<p>Semua profil dalam filter telah tercatat atau tidak dijadwalkan hari ini.</p>}<div className="missing-pagination"><button className="secondary" type="button" disabled={busy||!!selected||filter.offset===0} onClick={()=>setFilter({...filter,offset:Math.max(0,filter.offset-50)})}><ChevronLeft size={17}/> Sebelumnya</button><small>{result.total?filter.offset+1:0}–{Math.min(filter.offset+result.rows.length,result.total)} dari {result.total}</small><button type="button" className="secondary" disabled={busy||!!selected||filter.offset+50>=result.total} onClick={()=>setFilter({...filter,offset:filter.offset+50})}>Berikutnya <ChevronRight size={17}/></button></div>
 </>:<p className="muted">Daftar tidak dapat ditampilkan. Coba muat ulang.</p>}</section>}
 </div>
}
