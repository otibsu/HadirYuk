import {useEffect,useMemo,useRef,useState,lazy,Suspense} from 'react';
import {BarChart3,CalendarDays,Download,FileSpreadsheet,FileText,RefreshCw,ChevronLeft,ChevronRight,Filter as FilterIcon,Users,Clock3,CheckCircle2,AlertCircle,ArrowDownToLine,ArrowUpFromLine} from 'lucide-react';
import {client} from './supabase';
import {day,message,type School} from './types';
import {PAGE_SIZE,EXPORT_LIMIT,PDF_DETAILS_LIMIT,countLabels,fields,nf,pct,rate,kindName,className,presetRange,validRange,fullDate,shortDate,timestamp,chartSeries,filterText,validatedAnalytics,validatedDetails,type Filter,type Analytics,type Details,type Counts,type PersonRow,type ClassRow} from './report-model.mjs';
import './reports.css';
const LegacyReports=lazy(()=>import('./Admin').then(m=>({default:m.Reports})));
type Tab='summary'|'classes'|'people'|'details';
const tabs:[Tab,string][]=[['summary','Ringkasan'],['classes','Per kelas'],['people','Per profil'],['details','Catatan rinci']];
const rpcArgs=(schoolId:string,f:Filter)=>({p_school:schoolId,p_from:f.from,p_to:f.to,p_kind:f.kind,p_class:f.classFilter,p_search:f.search});
const recordKey=(r:ClassRow|PersonRow)=>JSON.stringify([r.kind,r.className,r.year,'personId'in r?r.personId:'']);
const fmt=(n:number)=>nf.format(n);
const statusClass=(s:string)=>s==='Hadir'?'green':s==='Terlambat'?'amber':s==='Alpa'?'red':'blue';
function Pagination({offset,total,size,onPage,disabled=false}:{offset:number;total:number;size:number;onPage:(v:number)=>void;disabled?:boolean}){
 return <div className="report-pagination"><button className="secondary" type="button" aria-label="Halaman sebelumnya" disabled={disabled||offset===0} onClick={()=>onPage(Math.max(0,offset-size))}><ChevronLeft size={17}/><span>Sebelumnya</span></button><small>{total?fmt(offset+1):'0'}–{fmt(Math.min(offset+size,total))} dari {fmt(total)}</small><button className="secondary" type="button" aria-label="Halaman berikutnya" disabled={disabled||offset+size>=total} onClick={()=>onPage(offset+size)}><span>Berikutnya</span><ChevronRight size={17}/></button></div>
}
function CountCells({row}:{row:Counts}){return <>{fields.map((k,i)=><td role="cell" key={k} data-label={countLabels[i]} className="report-number">{fmt(row[k])}</td>)}</>}
function CountTable({rows,people}:{rows:(ClassRow|PersonRow)[];people:boolean}){
 return <div className="table-wrap responsive-cards report-table" role="region" aria-label={people?'Rekap per profil':'Rekap per kelas'} tabIndex={0}><table role="table"><thead><tr role="row"><th role="columnheader">{people?'Profil':'Kelompok / kelas'}</th>{countLabels.map(x=><th role="columnheader" key={x}>{x}</th>)}</tr></thead><tbody>{rows.map(r=><tr role="row" key={recordKey(r)}><td role="cell" data-label={people?'Profil':'Kelompok / kelas'}>{'name'in r?<><strong>{r.name}</strong><small>{r.code} · {kindName(r.kind)} · {className(r.className)} · {r.year}</small></>:<><strong>{className(r.className)}</strong><small>{kindName(r.kind)} · {r.year}</small></>}</td><CountCells row={r}/></tr>)}</tbody></table>{!rows.length&&<p className="empty">Tidak ada catatan untuk filter ini.</p>}</div>
}
function MonitorList({title,rows,metric}:{title:string;rows:PersonRow[];metric:'late'|'alpa'}){
 return <section className="panel report-monitor"><h2>{title}</h2><p className="muted">Maksimal 10 hasil dengan kejadian tercatat terbanyak.</p>{rows.length?<ol>{rows.map((r,i)=><li key={recordKey(r)}><span className="report-rank">{i+1}</span><div><strong>{r.name}</strong><small>{r.code} · {kindName(r.kind)} · {className(r.className)} · {r.year}</small></div><span className={'pill '+(metric==='late'?'amber':'red')}>{fmt(r[metric])} kali</span></li>)}</ol>:<p className="empty">Tidak ada kejadian tercatat.</p>}</section>
}
function Summary({data}:{data:Analytics}){
 const totals=data.totals,series=useMemo(()=>chartSeries(data),[data]),[selected,setSelected]=useState(data.to),chartRef=useRef<HTMLDivElement>(null);
 useEffect(()=>{setSelected(data.to);const el=chartRef.current;if(el)el.scrollLeft=el.scrollWidth},[data.from,data.to]);
 const chosen=series.find(x=>x.date===selected),max=Math.max(1,...series.map(x=>Math.max(x.row?.present||0,x.row?.out||0)));
 const statuses=[['Hadir tepat waktu',totals.present-totals.late,'#287957'],['Terlambat',totals.late,'#d39a37'],['Izin',totals.izin,'#6485ba'],['Sakit',totals.sakit,'#8b79b8'],['Alpa',totals.alpa,'#c85b57'],['Dispensasi',totals.dispensasi,'#7c99a0']] as const;
 return <>
 <div className="report-metrics">
  {[[CheckCircle2,'Hadir',totals.present,'Termasuk terlambat'],[Clock3,'Terlambat',totals.late,'Bagian dari hadir'],[ArrowUpFromLine,'Pulang',totals.out,'Catatan pulang'],[AlertCircle,'Alpa',totals.alpa,'Status yang ditetapkan admin']].map(([Icon,label,num,sub])=>{const MetricIcon=Icon as typeof CheckCircle2;return <article className="panel report-metric" key={String(label)}><div><MetricIcon size={18}/><span>{String(label)}</span></div><strong>{fmt(Number(num))}</strong><small>{String(sub)}</small></article>})}
 </div>
 <div className="report-insight"><div><span>Proporsi hadir dari catatan</span><strong>{pct(rate(totals.present,totals.total))}</strong></div><p>{fmt(totals.present)} hadir dari {fmt(totals.total)} catatan status. Ini bukan persentase terhadap seluruh profil yang wajib hadir.</p></div>
 <div className="report-analysis-grid">
  <section className="panel report-chart"><div className="panel-head"><div><h2><BarChart3 size={19}/> Tren harian</h2><p>{fullDate(data.from)} – {fullDate(data.to)}</p></div></div>
   <div className="report-legend"><span><i className="report-in"/> Hadir</span><span><i className="report-out"/> Pulang</span></div>
   <div ref={chartRef} className="report-chart-scroll" role="region" aria-label="Grafik tren harian, geser untuk tanggal lainnya" tabIndex={0}><div className="report-bars" style={{minWidth:Math.max(0,series.length*42)}}>{series.map(({date,row})=><button type="button" className={'report-day '+(selected===date?'selected':'')} key={date} aria-pressed={date===selected} aria-label={fullDate(date)+': '+(row?fmt(row.present)+' hadir, '+fmt(row.out)+' pulang':'tidak ada catatan')} onClick={()=>setSelected(date)}><span className="report-bar-value">{row?fmt(row.present):'—'}</span><span className="report-bar-area" aria-hidden="true">{row?<><i className="report-in" style={{height:row.present/max*100+'%'}}/><i className="report-out" style={{height:row.out/max*100+'%'}}/></>:<i className="report-no-data"/>}</span><span className="report-bar-label">{shortDate(date)}</span></button>)}</div></div>
   <div className="report-chart-detail" aria-live="polite"><strong>{fullDate(selected)}</strong>{chosen?.row?<><span><ArrowDownToLine size={15}/> {fmt(chosen.row.present)} hadir</span><span><ArrowUpFromLine size={15}/> {fmt(chosen.row.out)} pulang</span><span>{fmt(chosen.row.late)} terlambat</span></>:<span>Tidak ada catatan pada tanggal ini.</span>}</div>
   <p className="muted">Tanda — berarti tidak ada catatan, bukan 0 kehadiran wajib atau Alpa.</p>
  </section>
  <section className="panel report-status"><h2>Komposisi status</h2><p>{fmt(totals.total)} catatan</p><div className="report-status-track" aria-hidden="true">{statuses.map(([label,n,color])=><i key={label} style={{width:totals.total?n/totals.total*100+'%':'0%',background:color}}/>)}</div><div className="report-status-list">{statuses.map(([label,n,color])=><div key={label}><span><i style={{background:color}}/>{label}</span><strong>{fmt(n)}</strong></div>)}</div></section>
 </div>
 <div className="report-analysis-grid monitors"><MonitorList title="Pemantauan keterlambatan" rows={data.lateTop} metric="late"/><MonitorList title="Pemantauan Alpa tercatat" rows={data.alpaTop} metric="alpa"/></div>
 <p className="muted">Rekap profil dikelompokkan berdasarkan identitas, jenis, tahun ajaran dan kelas saat catatan dibuat. Perubahan kelas dapat menghasilkan lebih dari satu kelompok untuk profil yang sama.</p>
 </>
}
export function Reports({schoolId,school}:{schoolId:string;school:School}){
 const init=()=>({...presetRange(day(),'month'),kind:'all',classFilter:null,search:''}) as Filter;
 const [draft,setDraft]=useState<Filter>(init),[applied,setApplied]=useState<Filter>(init),[data,setData]=useState<Analytics|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[legacy,setLegacy]=useState(false),[options,setOptions]=useState<string[]>([]),[tab,setTab]=useState<Tab>('summary'),[offset,setOffset]=useState(0),[sort,setSort]=useState('name'),[details,setDetails]=useState<Details|null>(null),[detailLoading,setDetailLoading]=useState(false),[detailError,setDetailError]=useState(''),[exporting,setExporting]=useState(false),[exportNotice,setExportNotice]=useState('');
 const request=useRef(0),detailRequest=useRef(0),alive=useRef(true);
 const dirty=JSON.stringify(draft)!==JSON.stringify(applied);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 useEffect(()=>{
  const g=++request.current;setLoading(true);setData(null);setError('');setExportNotice('');setLegacy(false);
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),20000);
  (async()=>{try{
   const {data:raw,error:err}=await client.rpc('hy_report_analytics',rpcArgs(schoolId,applied)).abortSignal(controller.signal);
   if(g!==request.current||!alive.current)return;
   if(err){if(err.code==='PGRST202'||err.code==='42883'){setLegacy(true);return}throw Error(err.message)}
   const result=validatedAnalytics(raw,applied);setData(result);setOptions(result.classOptions.slice(0,500));
  }catch(e){if(g===request.current&&alive.current)setError(controller.signal.aborted?'Koneksi laporan melewati batas waktu. Persempit periode atau coba lagi.':message(e))}
  finally{clearTimeout(timer);if(g===request.current&&alive.current)setLoading(false)}})();
  return()=>{request.current++;clearTimeout(timer);controller.abort()}
 },[schoolId,applied]);
 useEffect(()=>{
  const g=++detailRequest.current;setDetails(null);setDetailError('');setDetailLoading(false);
  if(tab!=='details'||!data||loading)return;
  const controller=new AbortController();setDetailLoading(true);const timer=setTimeout(()=>controller.abort(),20000);
  (async()=>{try{
   const {data:raw,error:err}=await client.rpc('hy_report_details',{...rpcArgs(schoolId,applied),p_offset:offset,p_export:false}).abortSignal(controller.signal);
   if(g!==detailRequest.current||!alive.current)return;if(err)throw Error(err.message);
   const r=validatedDetails(raw);if(offset>0&&!r.rows.length){setOffset(Math.max(0,offset-PAGE_SIZE));return}setDetails(r);
  }catch(e){if(g===detailRequest.current&&alive.current)setDetailError(message(e))}
  finally{clearTimeout(timer);if(g===detailRequest.current&&alive.current)setDetailLoading(false)}})();
  return()=>{detailRequest.current++;clearTimeout(timer);controller.abort()}
 },[schoolId,applied,tab,offset,data,loading]);
 function apply(f:Filter){if(!validRange(f.from,f.to,day())){setError('Periode maksimal 93 hari, mulai 1 Januari 2000 hingga hari ini.');return}setError('');setOffset(0);setApplied({...f,search:f.search.trim()});setDraft({...f,search:f.search.trim()})}
 function selectTab(v:Tab){setTab(v);setOffset(0);setExportNotice('')}
 const orderedPeople=useMemo(()=>{if(!data)return [];const rows=[...data.people];if(sort==='late'||sort==='alpa')rows.sort((a,b)=>b[sort]-a[sort]||a.name.localeCompare(b.name,'id'));return rows},[data,sort]);
 async function download(format:'excel'|'pdf',detail=false){
  if(!data||loading||exporting||dirty)return;
  if(detail&&(!details||detailLoading||details.total> (format==='pdf'?PDF_DETAILS_LIMIT:EXPORT_LIMIT)||details.total===0))return;
  if(!confirm('Unduh laporan internal sekolah? Simpan file dengan aman dan jangan bagikan data pribadi secara publik.'))return;
  setExporting(true);setExportNotice('');setError('');
  try{
   const api=await import('./report-export');const ctx={school,filter:applied};
   if(detail){
    const ctrl=new AbortController();const timer=setTimeout(()=>ctrl.abort(),30000);let r:Details;
    try{const {data:raw,error:err}=await client.rpc('hy_report_details',{...rpcArgs(schoolId,applied),p_offset:0,p_export:true}).abortSignal(ctrl.signal);if(err)throw Error(err.message);r=validatedDetails(raw,true)}finally{clearTimeout(timer)}
    if(!alive.current)return;
    if(format==='pdf'&&r.total>PDF_DETAILS_LIMIT)throw Error('Catatan bertambah melebihi batas PDF 300 baris. Persempit filter.');
    if(!r.total)throw Error('Tidak ada catatan untuk diekspor.');
    if(format==='pdf')await api.exportDetailPDF(ctx,r);else await api.exportDetailExcel(ctx,r);
   }else{
    if(!alive.current)return;
    if(format==='pdf')await api.exportSummaryPDF(ctx,data);else await api.exportSummaryExcel(ctx,data);
   }
   if(alive.current)setExportNotice('File laporan telah dibuat. Periksa unduhan perangkat.');
  }catch(e){if(alive.current)setExportNotice('Ekspor gagal: '+message(e))}
  finally{if(alive.current)setExporting(false)}
 }
 if(legacy)return <><section className="panel"><h2><AlertCircle size={19}/> Rekap dasar</h2><p>SQL v0.8.0 belum tersedia. Rekap lama masih dapat digunakan; jalankan migrasi reporting untuk analitik dan PDF.</p><button className="secondary" onClick={()=>setApplied({...applied})}><RefreshCw size={16}/> Periksa migrasi</button></section><Suspense fallback={<section className="panel">Memuat rekap dasar…</section>}><LegacyReports schoolId={schoolId}/></Suspense></>;
 const disabled=loading||exporting,completeClasses=data?.classes.length===data?.classCount,completePeople=data?.people.length===data?.peopleCount;
 return <div className="reports-page">
 <header className="section-heading reports-heading"><div><h1>Analitik & rekap kehadiran</h1><p>{school.name}</p></div><button type="button" className="secondary" disabled={disabled} onClick={()=>apply(applied)}><RefreshCw size={17}/> Muat ulang</button></header>
 <form className="panel report-filters" onSubmit={e=>{e.preventDefault();apply(draft)}}>
  <div className="report-filter-head"><h2><FilterIcon size={18}/> Periode & filter</h2><div className="report-presets">{[['today','Hari ini'],['7','7 hari'],['month','Bulan ini']].map(([v,label])=><button type="button" className="secondary small" disabled={disabled} key={v} onClick={()=>{const f={...draft,...presetRange(day(),v)};apply(f)}}>{label}</button>)}</div></div>
  <div className="report-filter-grid"><label>Dari<input aria-label="Dari" type="date" min="2000-01-01" max={day()} value={draft.from} disabled={disabled} required onChange={e=>setDraft({...draft,from:e.target.value})}/></label><label>Sampai<input aria-label="Sampai" type="date" min="2000-01-01" max={day()} value={draft.to} disabled={disabled} required onChange={e=>setDraft({...draft,to:e.target.value})}/></label><label>Kelompok<select aria-label="Kelompok" value={draft.kind} disabled={disabled} onChange={e=>setDraft({...draft,kind:e.target.value,classFilter:null})}><option value="all">Semua</option><option value="student">Siswa</option><option value="teacher">Guru</option><option value="employee">Karyawan</option></select></label><label>Kelas/jabatan<select aria-label="Kelas/jabatan" value={draft.classFilter===null?'all':'class:'+draft.classFilter} disabled={disabled} onChange={e=>setDraft({...draft,classFilter:e.target.value==='all'?null:e.target.value.slice(6)})}><option value="all">Semua</option>{[...new Set([...options,...(draft.classFilter!==null?[draft.classFilter]:[])])].map(c=><option key={c} value={'class:'+c}>{className(c)}</option>)}</select></label><label className="report-search">Nama atau ID<input aria-label="Nama atau ID" value={draft.search} disabled={disabled} maxLength={100} placeholder="Cari nama atau ID" onChange={e=>setDraft({...draft,search:e.target.value})}/></label><button disabled={disabled}>Terapkan filter</button></div>
  <small>Maksimal 93 hari. Pilihan kelas berasal dari catatan pada periode dan kelompok yang terakhir dimuat.</small>
 </form>
 {error&&<div className="error" role="alert">{error}</div>}
 {dirty&&<p className="notice">Filter belum diterapkan. Klik Terapkan filter untuk memperbarui data dan ekspor.</p>}
 {loading?<section className="panel" role="status">Menghitung laporan di server…</section>:data?<div className="report-content">
  <div className="report-context"><div><strong><CalendarDays size={17}/> {fullDate(applied.from)} – {fullDate(applied.to)}</strong><small>{filterText(applied)} · Data {timestamp(data.generatedAt)}</small></div><div className="report-export-actions"><button className="secondary" type="button" disabled={exporting||dirty} onClick={()=>void download('excel')}><FileSpreadsheet size={17}/> Excel ringkasan</button><button type="button" className="secondary" disabled={exporting||dirty} onClick={()=>void download('pdf')}><FileText size={17}/> PDF ringkasan</button></div></div>
  {exportNotice&&<div className={exportNotice.startsWith('Ekspor gagal')?'error':'notice'} role="status">{exportNotice}</div>}
  {(!completeClasses||!completePeople)&&<p className="notice">Ringkasan total dan harian lengkap. Rekap kelas/profil yang melebihi batas tidak disertakan dalam ekspor; persempit filter untuk memperoleh bagian lengkap.</p>}
  <nav className="report-tabs" aria-label="Bagian laporan">{tabs.map(([v,label])=><button type="button" key={v} disabled={exporting} aria-pressed={tab===v} onClick={()=>selectTab(v)}>{label}</button>)}</nav>
  {tab==='summary'&&<Summary data={data}/>}
  {tab==='classes'&&<section className="panel"><div className="panel-head"><div><h2>Rekap per kelas / kelompok</h2><p>{fmt(data.classCount)} kelompok tercatat</p></div></div>{!completeClasses?<p className="notice">Lebih dari 1.000 kelompok. Persempit filter untuk melihat daftar lengkap.</p>:<><CountTable rows={data.classes.slice(offset,offset+50)} people={false}/><Pagination offset={offset} total={data.classes.length} size={50} onPage={setOffset} disabled={exporting}/></>}</section>}
  {tab==='people'&&<section className="panel"><div className="panel-head"><div><h2><Users size={19}/> Rekap per profil</h2><p>{fmt(data.peopleCount)} kelompok profil tercatat</p></div><label className="report-sort">Urutkan<select aria-label="Urutkan" value={sort} disabled={exporting} onChange={e=>{setSort(e.target.value);setOffset(0)}}><option value="name">Nama</option><option value="late">Terlambat terbanyak</option><option value="alpa">Alpa terbanyak</option></select></label></div>{!completePeople?<p className="notice">Lebih dari 5.000 kelompok profil. Pilih kelas atau kelompok agar daftar lengkap.</p>:<><CountTable rows={orderedPeople.slice(offset,offset+50)} people/><Pagination offset={offset} total={orderedPeople.length} size={50} onPage={setOffset} disabled={exporting}/></>}</section>}
  {tab==='details'&&<section className="panel"><div className="panel-head"><div><h2>Catatan rinci</h2><p>100 catatan per halaman · dimuat dari server</p></div><div className="report-export-actions"><button className="secondary" type="button" disabled={exporting||dirty||detailLoading||!details?.total||details.total>EXPORT_LIMIT} onClick={()=>void download('excel',true)}><Download size={16}/> Excel catatan</button><button className="secondary" type="button" disabled={exporting||dirty||detailLoading||!details?.total||details.total>PDF_DETAILS_LIMIT} onClick={()=>void download('pdf',true)}><FileText size={16}/> PDF catatan</button></div></div>
  {detailError&&<p className="error" role="alert">{detailError}</p>}{detailLoading?<p role="status">Memuat catatan…</p>:details?<><p className="muted">{fmt(details.total)} catatan cocok · data {timestamp(details.generatedAt)}. Excel detail maksimal 5.000, PDF detail maksimal 300 baris; persempit filter bila perlu.</p><div className="table-wrap responsive-cards report-table" role="region" aria-label="Catatan kehadiran" tabIndex={0}><table role="table"><thead><tr role="row">{['Tanggal','Profil','Kelas/jabatan','Masuk','Pulang','Status'].map(h=><th role="columnheader" key={h}>{h}</th>)}</tr></thead><tbody>{details.rows.map(r=><tr role="row" key={r.id}><td role="cell" data-label="Tanggal">{shortDate(r.date)} {r.date.slice(0,4)}</td><td role="cell" data-label="Profil"><strong>{r.name}</strong><small>{r.code} · {kindName(r.kind)}</small></td><td role="cell" data-label="Kelas/jabatan">{className(r.className)}<small>{r.year}</small></td><td role="cell" data-label="Masuk">{r.inTime||'—'}</td><td role="cell" data-label="Pulang">{r.outTime||'—'}</td><td role="cell" data-label="Status"><span className={'pill '+statusClass(r.status)}>{r.status}</span></td></tr>)}</tbody></table>{!details.rows.length&&<p className="empty">Tidak ada catatan pada filter ini.</p>}</div><Pagination offset={offset} total={details.total} size={PAGE_SIZE} onPage={setOffset} disabled={exporting||detailLoading}/></>:null}</section>}
 </div>:null}
 {exporting&&<p role="status" className="muted">Menyiapkan file laporan…</p>}
 </div>
}
