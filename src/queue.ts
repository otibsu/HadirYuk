import {enqueueDecision,scoped} from './scan-queue-policy.mjs';
export type Queued={eventId:string;schoolId:string;uid:string;deviceId:string;token:string;mode:'in'|'out';capturedAt:string;order?:number;error?:string};
function open():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const req=indexedDB.open('hadiryuk-supabase-queue-v1',1);req.onupgradeneeded=()=>req.result.createObjectStore('scans',{keyPath:'eventId'});req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Penyimpanan antrean diblokir. Tutup tab HadirYuk lain.'))})}
async function transaction<T>(mode:IDBTransactionMode,fn:(s:IDBObjectStore,set:(v:T)=>void)=>void):Promise<T>{
 const db=await open();return new Promise((resolve,reject)=>{
 let value:T;const tx=db.transaction('scans',mode);
 tx.oncomplete=()=>{db.close();resolve(value)};tx.onerror=tx.onabort=()=>{db.close();reject(tx.error||Error('Penyimpanan antrean gagal'))};
 try{fn(tx.objectStore('scans'),v=>{value=v})}catch(e){tx.abort();db.close();reject(e)}
 })
}
export const enqueue=(q:Queued)=>transaction<'added'|'duplicate'|'full'>('readwrite',(s,set)=>{
 const request=s.getAll();request.onsuccess=()=>{const result=enqueueDecision(request.result,q);set(result);if(result==='added')s.add(q)}
});
export const remove=(id:string)=>transaction<void>('readwrite',(s,set)=>{s.delete(id);set()});
// Never recreate a processed event if a second tab confirmed it first.
export const fail=(id:string,error:string)=>transaction<void>('readwrite',(s,set)=>{const req=s.get(id);req.onsuccess=()=>{if(req.result)s.put({...req.result,error});set()}});
export const queued=(schoolId:string,uid:string)=>transaction<Queued[]>('readonly',(s,set)=>{const req=s.getAll();req.onsuccess=()=>set(scoped(req.result,schoolId,uid))});
