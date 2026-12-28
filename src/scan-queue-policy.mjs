const dateFormat=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'});
export const validQR=value=>typeof value==='string'&&/^HY1\.[A-Za-z0-9_-]{32}$/.test(value);
export const validDevice=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(value);
export const queueDay=value=>dateFormat.format(new Date(value));
export const scoped=(rows,schoolId,uid)=>rows.filter(x=>x.schoolId===schoolId&&x.uid===uid).sort((a,b)=>a.capturedAt.localeCompare(b.capturedAt)||(a.order??0)-(b.order??0)||a.eventId.localeCompare(b.eventId));
// Called inside one IndexedDB readwrite transaction, also serializes concurrent tabs.
export function enqueueDecision(rows,event){
 const own=scoped(rows,event.schoolId,event.uid);
 if(own.some(q=>!q.error&&q.token===event.token&&q.mode===event.mode&&q.deviceId===event.deviceId&&queueDay(q.capturedAt)===queueDay(event.capturedAt)))return 'duplicate';
 return own.length>=500?'full':'added';
}
export function errorKind(code,online){return !online||['retry-auth','retry-permission','retry-network'].includes(code)?'retry':'review'}
export function queueGroups(rows){
 const map=new Map();
 for(const x of rows){const g=map.get(x.deviceId)||{id:x.deviceId,pending:0,failed:0};if(x.error)g.failed++;else g.pending++;map.set(x.deviceId,g)}
 return [...map.values()];
}
