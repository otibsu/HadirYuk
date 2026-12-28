export const weekdays=['Senin','Selasa','Rabu','Kamis','Jumat','Sabtu','Minggu'];
export const groups=['student','teacher','employee'];
export const isDate=v=>typeof v==='string'&&/^20\d{2}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
export const minutes=v=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v)?Number(v.slice(0,2))*60+Number(v.slice(3)):NaN;
export function defaultSchedule(late='07:00'){
 const start=Number.isFinite(minutes(late))&&minutes(late)<minutes('14:00')?late:'07:00';
 const days=()=>weekdays.map((_,i)=>({active:i<5,open:minutes(start)<minutes('05:30')?start:'05:30',start,end:'14:00',grace:0,strict:false}));
 return {enabled:false,weekly:Object.fromEntries(groups.map(k=>[k,days()])),classes:[],holidays:[]};
}
export function validateDays(days){
 if(!Array.isArray(days)||days.length!==7)return 'Jadwal harus memuat 7 hari.';
 for(let i=0;i<7;i++){
  const r=days[i],open=minutes(r?.open),start=minutes(r?.start),end=minutes(r?.end);
  if(typeof r?.active!=='boolean'||typeof r?.strict!=='boolean'||![open,start,end].every(Number.isFinite)||!Number.isInteger(r.grace)||r.grace<0||r.grace>120||open>start||start>=end||start+r.grace>end)return weekdays[i]+': periksa urutan jam, batas toleransi 0–120 menit, serta jam pulang.';
 }
 return '';
}
export function validateSchedule(cfg,classes){
 if(typeof cfg?.enabled!=='boolean'||!cfg.weekly||!Array.isArray(cfg.classes)||!Array.isArray(cfg.holidays)||cfg.classes.length>40||cfg.holidays.length>120)return 'Konfigurasi tidak valid atau melebihi batas.';
 for(const k of groups){const err=validateDays(cfg.weekly[k]);if(err)return k+': '+err}
 const names=new Set();for(const c of cfg.classes){if(!classes.includes(c.name)||names.has(c.name))return 'Kelas khusus tidak terdaftar atau ganda.';names.add(c.name);const err=validateDays(c.days);if(err)return c.name+': '+err}
 const dates=new Set();for(const h of cfg.holidays){if(!isDate(h.date)||typeof h.label!=='string'||!h.label.trim()||h.label.length>80||dates.has(h.date))return 'Tanggal atau nama libur tidak valid atau ganda.';dates.add(h.date)}
 return '';
}
export function ruleFor(cfg,kind,className,date){
 if(!cfg?.enabled||!isDate(date))return null;
 const h=cfg.holidays.find(x=>x.date===date);if(h)return {active:false,reason:h.label};
 const i=(new Date(date+'T12:00:00Z').getUTCDay()+6)%7;
 const days=(kind==='student'?cfg.classes.find(c=>c.name===className)?.days:undefined)||cfg.weekly[kind];
 return days?.[i]||null;
}
export function lateLimit(rule){if(!rule?.active)return '';const min=minutes(rule.start)+rule.grace;if(!Number.isFinite(min)||min<0||min>1439)return '—';return String(Math.floor(min/60)).padStart(2,'0')+':'+String(min%60).padStart(2,'0')}
