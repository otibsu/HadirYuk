import {createClient} from '@supabase/supabase-js';
const env=import.meta.env;
export const configured=Boolean(env.VITE_SUPABASE_URL&&env.VITE_SUPABASE_PUBLISHABLE_KEY);
export const emulator=false;
export const client=createClient(env.VITE_SUPABASE_URL||'https://example.supabase.co',env.VITE_SUPABASE_PUBLISHABLE_KEY||'not-configured',{auth:{persistSession:true,storage:typeof window!=='undefined'?window.sessionStorage:undefined,autoRefreshToken:true,detectSessionInUrl:false}});
export const auth=client.auth;
export type User={uid:string;email?:string};
export function onAuthStateChanged(_auth:typeof auth,fn:(u:User|null)=>void){const {data}=auth.onAuthStateChange((_event,session)=>{fn(session?{uid:session.user.id,email:session.user.email}:null)});return()=>data.subscription.unsubscribe()}
export async function signInWithEmailAndPassword(_auth:typeof auth,email:string,password:string){if(!configured)throw Error('Supabase belum dikonfigurasi');const {error}=await auth.signInWithPassword({email,password});if(error)throw Error(error.message)}
export async function signOut(_auth:typeof auth){const {error}=await auth.signOut({scope:'local'});if(error)throw Error(error.message)}
export async function call<T=any>(name:string,data:Record<string,unknown>):Promise<T>{if(!configured)throw Error('Supabase belum dikonfigurasi');const {data:result,error,status}=await client.rpc('hy_action',{action:name,payload:data});if(error){const e=Object.assign(new Error(error.message),{code: status===401?'retry-auth':status===403||error.code==='42501'?'retry-permission':status===0||status===429||status>=500||error.code==='57014'||error.code==='40001'||error.code==='40P01'?'retry-network':'rejected'});throw e}return result as T}

export const db=client;
