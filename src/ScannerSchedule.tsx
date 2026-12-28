import {useEffect,useState} from 'react';
import {CalendarDays} from 'lucide-react';
import {client} from './supabase';
import {kinds} from './types';
import {groups,ruleFor,lateLimit,type Config} from './schedule-policy.mjs';
type Info={today:string;current:Config|null;legacyLateAfter:string};
export function ScannerSchedule({schoolId}:{schoolId:string}){
 const [info,setInfo]=useState<Info|null>(null);
 useEffect(()=>{let active=true,busy=false;async function load(){if(busy||!navigator.onLine)return;busy=true;try{const {data,error}=await client.rpc('hy_get_schedule',{p_school:schoolId});if(active&&!error&&typeof data?.today==='string')setInfo(data)}finally{busy=false}}void load().catch(()=>{});const timer=setInterval(()=>void load().catch(()=>{}),30000);return()=>{active=false;clearInterval(timer)}},[schoolId]);
 if(!info)return null;
 const cfg=info.current;
 const holiday=cfg?.enabled&&cfg.holidays.find(h=>h.date===info.today);
 return <section className="panel"><h2><CalendarDays size={18}/> Jadwal {info.today}</h2>{!cfg?.enabled?<p className="muted">Mode lama · terlambat setelah {info.legacyLateAfter} WIB.</p>:holiday?<div className="notice" role="status">Libur: {holiday.label}. Scan baru ditolak oleh server.</div>:<details><summary>Jadwal dan batas masuk/pulang</summary>{groups.map(k=>{const r=ruleFor(cfg,k,'',info.today);return <div className="footer-row" key={k}><strong>{kinds[k]}</strong><span>{!r||!r.active?'Nonaktif':r.start+' – '+r.end+' WIB · toleransi sampai '+lateLimit(r)}</span></div>})}{cfg.classes.length>0&&<p className="muted">Kelas khusus dapat mengikuti jadwal berbeda. Periksa menu Jadwal & kalender.</p>}</details>}<p className="muted">Keputusan resmi tetap mengikuti aturan server saat menyimpan scan.</p></section>
}
