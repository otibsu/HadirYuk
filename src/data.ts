// Thin read-only query layer preserving the existing UI while using PostgREST and Realtime.
import {client} from './supabase';
export const db=client;
export type DocumentData=Record<string,any>;
export type QueryDocumentSnapshot<T=DocumentData>={id:string;data:()=>T;exists:()=>boolean;offset:number};
type Snapshot<T=DocumentData>={id:string;data:()=>T|undefined;exists:()=>boolean};
type Result={docs:QueryDocumentSnapshot[];size:number;empty:boolean};
type Filter={kind:'where';field:string;op:string;value:unknown}|{kind:'order';field:string;ascending:boolean}|{kind:'limit';n:number}|{kind:'after';offset:number};
type Ref={table:string;school?:string;id?:string;single:boolean;filters:Filter[]};
const tables:Record<string,string>={superadmins:'hy_superadmins',users:'hy_users',schools:'hy_schools',members:'hy_members',people:'hy_people',classes:'hy_classes',attendance:'hy_attendance',daily:'hy_daily',devices:'hy_devices',corrections:'hy_corrections',yearTransitions:'hy_year_transitions',portraits:'hy_portraits',notifications:'hy_notifications'};
function ref(parts:string[],single:boolean):Ref{const [root,school,sub,id]=parts;const table=tables[sub||root];if(!table)throw Error('Tabel tidak dikenal');return {table,school:sub?school:undefined,id:single?(sub?id:school):undefined,single,filters:[]}}
export const collection=(_db:typeof db,...p:string[])=>({...ref(p,false),single:false as const});
export const doc=(_db:typeof db,...p:string[])=>({...ref(p,true),single:true as const});
export const where=(field:string,op:string,value:unknown):Filter=>({kind:'where',field,op,value});
export const orderBy=(field:string,direction='asc'):Filter=>({kind:'order',field,ascending:direction!=='desc'});
export const limit=(n:number):Filter=>({kind:'limit',n});
export const startAfter=(cursor:QueryDocumentSnapshot):Filter=>({kind:'after',offset:cursor.offset+1});
export const query=<R extends Ref>(r:R,...filters:Filter[]):R=>({...r,filters:[...r.filters,...filters]});
function snapshot(row:DocumentData,offset:number):QueryDocumentSnapshot{return {id:String(row.id),data:()=>row,exists:()=>true,offset}}
export async function getDocs(r:Ref):Promise<Result>{let offset=0,max=5001;for(const f of r.filters){if(f.kind==='limit')max=f.n;if(f.kind==='after')offset=f.offset}const rows:DocumentData[]=[]; // Page below default PostgREST 1000-row limit.
 while(rows.length<max){const pageSize=Math.min(200,max-rows.length);let q=client.from(r.table).select('*');if(r.school)q=q.eq('school_id',r.school);for(const f of r.filters){if(f.kind==='where'){if(f.op==='==')q=q.eq(f.field,f.value as any);else if(f.op==='>=')q=q.gte(f.field,f.value as any);else if(f.op==='<=')q=q.lte(f.field,f.value as any);else throw Error('Filter tidak didukung')}else if(f.kind==='order')q=q.order(f.field,{ascending:f.ascending})}q=q.order('id',{ascending:true}).range(offset+rows.length,offset+rows.length+pageSize-1);const {data,error}=await q;if(error)throw Error(error.message);rows.push(...(data||[]));if(!data||data.length<pageSize)break;}
 return {docs:rows.map((row,i)=>snapshot(row,offset+i)),size:rows.length,empty:rows.length===0};}
export async function getDocFromServer(r:Ref):Promise<Snapshot>{
 const controller=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;
 try{let q=client.from(r.table).select('*').eq('id',r.id!);if(r.school)q=q.eq('school_id',r.school);
 const request=q.abortSignal(controller.signal).maybeSingle();
 const {data,error}=await Promise.race([request,new Promise<never>((_,reject)=>{timer=setTimeout(()=>{reject(Error('Koneksi profil ke Supabase melewati batas 15 detik. Coba lagi.'));controller.abort()},15000)})]);
 if(error)throw Error(error.message);return data?snapshot(data,0):{id:r.id||'',data:()=>undefined,exists:()=>false};
 }finally{if(timer!==undefined)clearTimeout(timer)}
}
const live=new Set(['hy_daily','hy_schools','hy_members','hy_users','hy_classes','hy_devices','hy_corrections','hy_year_transitions','hy_notifications']);
export function onSnapshot(r:Ref & {single:true},fn:(s:Snapshot)=>void,onError?:(e:Error)=>void):()=>void;
export function onSnapshot(r:Ref & {single:false},fn:(s:Result)=>void,onError?:(e:Error)=>void):()=>void;
export function onSnapshot(r:Ref,fn:(s:any)=>void,onError:(e:Error)=>void=()=>{}):()=>void{let stopped=false,running=false,pending=false,last:string|undefined;async function refresh(){if(stopped)return;if(running){pending=true;return}running=true;try{const v=await (r.single?getDocFromServer(r):getDocs(r));const signature=JSON.stringify(r.single?((v as Snapshot).data()??null):(v as Result).docs.map(d=>d.data()));if(!stopped&&signature!==last){last=signature;fn(v)}}catch(e){if(!stopped){last=undefined;onError(e instanceof Error?e:Error(String(e)))}}finally{running=false;if(pending){pending=false;void refresh()}}}const filter=r.school?`school_id=eq.${r.school}`:r.id?`id=eq.${r.id}`:undefined;void refresh();let channel:ReturnType<typeof client.channel>|null=null;try{if(live.has(r.table)){channel=client.channel('hy-'+crypto.randomUUID());channel.on('postgres_changes',{event:'*',schema:'public',table:r.table,...(filter?{filter}:{})},()=>void refresh()).subscribe(status=>{if(status==='SUBSCRIBED')void refresh()})}}catch(e){console.warn('Realtime belum tersedia; menggunakan polling.',e)}const interval=window.setInterval(()=>void refresh(),30000);return()=>{stopped=true;clearInterval(interval);if(channel)void client.removeChannel(channel)}}
