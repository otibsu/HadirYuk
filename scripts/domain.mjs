import {createHash,randomBytes} from 'node:crypto';
export const hash=s=>createHash('sha256').update(s).digest('hex');
export const token=()=>`HY1.${randomBytes(24).toString('base64url')}`;
export const validToken=t=>typeof t==='string' && /^HY1\.[A-Za-z0-9_-]{32}$/.test(t);
export const attendanceKey=(personId,date)=>hash(`${personId}|${date}`);
export const localTime=(date,zone='Asia/Jakarta')=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(date).map(x=>[x.type,x.value]));return {date:`${p.year}-${p.month}-${p.day}`,time:`${p.hour}:${p.minute}:${p.second}`}};
export const identityKey=(kind,code)=>hash(`${kind}|${code.trim().toUpperCase()}`);
export const normalizePhone=v=>{let s=String(v||'').trim().replace(/[\s()+.-]/g,'');if(s.startsWith('0'))s='62'+s.slice(1);if(s&&!/^62[0-9]{8,13}$/.test(s))throw Error('Nomor WhatsApp tidak valid');return s;};
export const nextAttendance=(previous,mode,clock,lateAfter)=>{if(mode==='in'){if(previous?.inAt)return {duplicate:true};return {status:clock.slice(0,5)>lateAfter?'Terlambat':'Hadir'};}if(mode==='out'){if(!previous?.inAt)throw Error('Belum tercatat masuk');if(previous.outAt)return {duplicate:true};return {status:previous.status};}throw Error('Mode absensi tidak valid');};

export const absenceStatuses=['Izin','Sakit','Alpa','Dispensasi'];
export function validDate(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;}
export function correctionFields({status,inTime='',outTime=''},lateAfter){
 const clock=v=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
 if(absenceStatuses.includes(status)){if(inTime||outTime)throw Error('Status tidak hadir tidak boleh memiliki jam masuk/pulang');return {status,inTime:null,outTime:null};}
 if(status!=='Hadir')throw Error('Status tidak valid');
 if(!clock(inTime)||(outTime&&(!clock(outTime)||outTime<inTime)))throw Error('Jam masuk/pulang tidak valid');
 return {status:inTime>lateAfter?'Terlambat':'Hadir',inTime:inTime+':00',outTime:outTime?outTime+':00':null};
}
export function attendanceDelta(kind,before,after){
 const counts=r=>({[kind+'In']:Number(!!r?.inAt),[kind+'Out']:Number(!!r?.outAt),late:Number(r?.status==='Terlambat'&&!!r?.inAt),...Object.fromEntries(absenceStatuses.map(s=>[s.toLowerCase(),Number(r?.status===s)]))});
 const a=counts(before),b=counts(after);return Object.fromEntries(Object.keys(a).map(k=>[k,b[k]-a[k]]));
}
export function validYear(v){return typeof v==='string'&&/^20\d\d\/20\d\d$/.test(v)&&Number(v.slice(5))===Number(v.slice(0,4))+1;}
