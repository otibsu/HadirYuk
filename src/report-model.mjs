export const PAGE_SIZE=100;
export const EXPORT_LIMIT=5000;
export const PDF_DETAILS_LIMIT=300;
export const fields=['total','present','late','out','izin','sakit','alpa','dispensasi'];
export const countLabels=['Total catatan','Hadir termasuk terlambat','Terlambat','Pulang tercatat','Izin','Sakit','Alpa','Dispensasi'];
const dayMs=86400000;
export function dateValid(v){return typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v}
export function shiftDate(v,n){return new Date(Date.parse(v+'T12:00:00Z')+n*dayMs).toISOString().slice(0,10)}
export function daysBetween(from,to){return Math.round((Date.parse(to+'T12:00:00Z')-Date.parse(from+'T12:00:00Z'))/dayMs)+1}
export function validRange(from,to,today){return dateValid(from)&&dateValid(to)&&from>='2000-01-01'&&to<=today&&from<=to&&daysBetween(from,to)<=93}
export function presetRange(today,preset){return {from:preset==='month'?today.slice(0,7)+'-01':preset==='7'?shiftDate(today,-6):today,to:today}}
export const dateList=(from,to)=>Array.from({length:Math.max(0,Math.min(93,daysBetween(from,to)))},(_,i)=>shiftDate(from,i));
export function rate(count,total){return total>0?Math.round(count*1000/total)/10:null}
export const nf=new Intl.NumberFormat('id-ID');
export const pct=(r)=>r===null?'—':new Intl.NumberFormat('id-ID',{maximumFractionDigits:1}).format(r)+'%';
export const shortDate=d=>new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
export const fullDate=d=>new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
export const timestamp=v=>new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'medium',timeZone:'Asia/Jakarta'}).format(new Date(v))+' WIB';
export const kindName=k=>({student:'Siswa',teacher:'Guru',employee:'Karyawan'}[k]||'Semua kelompok');
export const className=v=>v===''?'Tanpa kelas/jabatan':v??'Semua kelas/jabatan';
export const metricValues=r=>fields.map(k=>r[k]);
export function filterText(f){return [kindName(f.kind),className(f.classFilter),f.search?'Pencarian: '+f.search:'Semua nama/ID'].join(' · ')}
export function chartSeries(data){const lookup=new Map(data.daily.map(r=>[r.date,r]));return dateList(data.from,data.to).map(date=>({date,row:lookup.get(date)||null}))}
export function validatedAnalytics(data,filter){
 if(!data||data.from!==filter.from||data.to!==filter.to||!Number.isFinite(Date.parse(data.generatedAt))||!data.totals||
  !fields.every(k=>Number.isInteger(data.totals[k])&&data.totals[k]>=0)||
  !['daily','classes','people','lateTop','alpaTop','classOptions'].every(k=>Array.isArray(data[k]))||
  !Number.isInteger(data.peopleCount)||data.peopleCount<data.people.length||!Number.isInteger(data.classCount)||data.classCount<data.classes.length)throw Error('Respons analitik tidak valid.');
 if(data.totals.present+data.totals.izin+data.totals.sakit+data.totals.alpa+data.totals.dispensasi!==data.totals.total||data.totals.late>data.totals.present||data.totals.out>data.totals.present)throw Error('Ringkasan status tidak konsisten.');
 return data;
}
export function validatedDetails(data,exporting=false){
 if(!data||!Array.isArray(data.rows)||!Number.isInteger(data.total)||data.total<data.rows.length||!Number.isFinite(Date.parse(data.generatedAt))||
  (exporting&&data.total!==data.rows.length))throw Error('Data catatan tidak lengkap.');
 return data;
}
export function fileBase(filter){return 'HadirYuk-'+filter.from+'-'+filter.to}
