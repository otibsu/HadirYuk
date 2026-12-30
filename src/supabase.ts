import {createClient} from '@supabase/supabase-js';
import {readStartupConfig,sessionStorageOrNull} from './startup-policy.mjs';
const config=readStartupConfig(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);
const storage=sessionStorageOrNull(typeof window!=='undefined'?window:undefined);
const placeholder=()=>createClient('https://example.supabase.co','not-configured',{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
function initialize(){
 if(!config.ok)return {client:placeholder(),ready:false,message:config.message};
 try{return {client:createClient(config.url,config.key,{auth:{persistSession:Boolean(storage),storage:storage||undefined,autoRefreshToken:true,detectSessionInUrl:false}}),ready:true,message:''}}
 catch{return {client:placeholder(),ready:false,message:'Inisialisasi Supabase gagal. Periksa URL, key publik dan konfigurasi deployment.'}}
}
const startup=initialize();
export const configured=startup.ready,configurationMessage=startup.message,sessionPersistenceAvailable=Boolean(storage);
export const emulator=false;
export const client=startup.client;
export const auth=client.auth;
export type User={uid:string;email?:string};
export function onAuthStateChanged(_auth:typeof auth,fn:(u:User|null)=>void){let active=true;let pending:ReturnType<typeof setTimeout>|undefined;const {data}=auth.onAuthStateChange((_event,session)=>{if(pending!==undefined)clearTimeout(pending);pending=setTimeout(()=>{if(active)fn(session?{uid:session.user.id,email:session.user.email}:null)},0)});return()=>{active=false;if(pending!==undefined)clearTimeout(pending);data.subscription.unsubscribe()}}
export async function signInWithEmailAndPassword(_auth:typeof auth,email:string,password:string){if(!configured)throw Error('Supabase belum dikonfigurasi');const {error}=await auth.signInWithPassword({email:email.trim(),password});if(error){const descriptions:Record<string,string>={invalid_credentials:'Email atau kata sandi salah. Pastikan akun dibuat di Supabase Authentication.',email_not_confirmed:'Email belum dikonfirmasi. Periksa status akun di Supabase Authentication.',email_provider_disabled:'Login email belum diaktifkan di Supabase.',user_banned:'Akun diblokir. Hubungi administrator.',over_request_rate_limit:'Terlalu banyak percobaan. Tunggu sebelum mencoba lagi.'};throw Error((descriptions[error.code||'']||error.message)+(error.code?' ('+error.code+')':''))}}
export async function signOut(_auth:typeof auth){const {error}=await auth.signOut({scope:'local'});if(error)throw Error(error.message)}
export async function call<T=any>(name:string,data:Record<string,unknown>,timeoutMs?:number):Promise<T>{
 if(!configured)throw Error('Supabase belum dikonfigurasi');
 const controller=new AbortController();const timer=timeoutMs?setTimeout(()=>controller.abort(),timeoutMs):undefined;
 try{
 const {data:result,error,status}=await client.rpc('hy_action',{action:name,payload:data}).abortSignal(controller.signal);
 if(error){const e=Object.assign(new Error(error.message),{code: controller.signal.aborted?'retry-network':status===401?'retry-auth':status===403||error.code==='42501'?'retry-permission':status===0||status===429||status>=500||error.code==='57014'||error.code==='40001'||error.code==='40P01'?'retry-network':'rejected'});throw e}return result as T;
 }finally{if(timer!==undefined)clearTimeout(timer)}
}

export const db=client;

// Recovery sessions are intentionally isolated from the workspace and never persisted.
// Feature is enabled after the owner has configured the recovery email template/SMTP.
export const recoveryEnabled=configured&&import.meta.env.VITE_HY_RECOVERY_ENABLED==='true';
export function createRecoveryAuth(){
 if(!recoveryEnabled||!config.ok)throw Error('Pemulihan email belum diaktifkan oleh administrator.');
 return createClient(config.url,config.key,{
  auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'hy-recovery-'+crypto.randomUUID()}
 }).auth;
}
