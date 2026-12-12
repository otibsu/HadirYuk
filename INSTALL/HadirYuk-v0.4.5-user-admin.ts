import { createClient } from 'npm:@supabase/supabase-js@2.78.0';
const cors = {'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
const reply = (status:number, message:string, extra:Record<string,unknown>={}) => new Response(JSON.stringify({message,...extra}),{status,headers:{...cors,'Content-Type':'application/json'}});
const opts={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
function defaultKey(name:string):string|undefined {try {const raw=Deno.env.get(name);const key=raw?JSON.parse(raw)?.default:undefined;return typeof key==='string'&&key?key:undefined;}catch{return undefined;}}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return reply(405,'Metode tidak diizinkan.');
 try {
  const bearer=req.headers.get('Authorization')||'';
  if(!/^Bearer [^\s]+$/.test(bearer))return reply(401,'Login diperlukan.');
  const url=Deno.env.get('SUPABASE_URL');
  const pub=Deno.env.get('HY_USER_ADMIN_PUBLIC')||defaultKey('SUPABASE_PUBLISHABLE_KEYS')||Deno.env.get('SUPABASE_ANON_KEY');
  const secret=Deno.env.get('HY_USER_ADMIN_SECRET')||defaultKey('SUPABASE_SECRET_KEYS')||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if(!url||!pub||!secret)return reply(503,'Konfigurasi backend belum tersedia. Periksa Edge Function Secrets.',{code:'CONFIG_MISSING'});
  const caller=createClient(url,pub,{...opts,global:{headers:{Authorization:bearer}}});
  const {data:identity,error:authError}=await caller.auth.getUser(bearer.slice(7));
  if(authError||!identity.user)return reply(401,'Sesi tidak valid. Login kembali.');
  if(Number(req.headers.get('content-length')||0)>8192)return reply(413,'Permintaan terlalu besar.');
  if(!req.headers.get('content-type')?.includes('application/json'))return reply(415,'Format permintaan tidak valid.');
  const raw=await req.text();if(raw.length>8192)return reply(413,'Permintaan terlalu besar.');
  let body;try{body=JSON.parse(raw)}catch{return reply(400,'Format JSON tidak valid.');}
  if(!body||typeof body!=='object'||Array.isArray(body))return reply(400,'Data tidak valid.');
  if(body.action==='health'){
   const {error:access}=await caller.rpc('hy_superadmin_action',{action:'summary',payload:{}});
   if(access)return reply(access.code==='42501'?403:503,'Akses global belum dapat diverifikasi.',{code:access.code||'GLOBAL_CHECK'});
   const {data:status,error:statusError}=await caller.rpc('hy_provision_status');
   return reply(200,'Backend merespons.',{version:'0.4.5',ready:true,migration:!statusError&&status===true});
  }
  const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
  const name=typeof body.name==='string'?body.name.trim():'';
  const password=typeof body.password==='string'?body.password:'';
  const role=body.role;
  const school=role==='superadmin'?null:typeof body.schoolId==='string'?body.schoolId.trim():'';
  if(!['admin','principal','operator','superadmin'].includes(role)||!name||name.length>120||email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<12||new TextEncoder().encode(password).length>72||!/[a-z]/.test(password)||!/[A-Z]/.test(password)||!/[0-9]/.test(password)||!/[^a-zA-Z0-9\s]/.test(password)|| (role!=='superadmin'&&!/^[A-Za-z0-9_-]{1,80}$/.test(school||'')))return reply(400,'Periksa nama, email, role, sekolah dan kekuatan kata sandi (12–72 byte, huruf besar/kecil, angka, simbol).');
  if(body.confirmed!==true)return reply(400,'Konfirmasi otorisasi pemilik email diperlukan.');
  const {data:allowed,error:check}=await caller.rpc('hy_provision_reserve',{p_school:school,p_role:role});
  if(check)return reply(check.code==='42501'?403:check.code==='22023'?400:503,check.code==='42501'?'Hanya Super Admin aktif dengan MFA yang dapat membuat akun.':check.code==='22023'?'Role atau sekolah tidak valid.':'Validasi backend gagal. Pastikan SQL migrasi sudah terpasang.',{code:check.code||'RESERVE_FAILED'});
  if(allowed!==true)return reply(429,'Batas 10 percobaan per 10 menit. Coba kembali nanti.');
  // Privileged client created only AFTER caller authorization; no caller headers copied.
  const admin=createClient(url,secret,opts);
  const nonce=crypto.randomUUID();
  const {data:created,error:creation}=await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{full_name:name},app_metadata:{hy_provision_nonce:nonce}});
  if(creation||!created.user){const code=creation?.code||'';return reply(['email_exists','user_already_exists'].includes(code)?409:400,['email_exists','user_already_exists'].includes(code)?'Email sudah terdaftar. Gunakan mode Atur akses akun lama.':'Pembuatan akun Auth gagal. Periksa kebijakan password atau email yang sudah digunakan.',{code:code||'AUTH_CREATE_FAILED'});}
  if(created.user.app_metadata?.hy_provision_nonce!==nonce)return reply(409,'Identitas akun baru tidak dapat diverifikasi. Periksa Authentication sebelum mengulang.');
  const uid=created.user.id;
  const {error:attach}=await admin.rpc('hy_provision_attach',{p_actor:identity.user.id,p_target:uid,p_email:email,p_school:school,p_role:role,p_nonce:nonce});
  // Do NOT delete Auth user on ambiguous network/transaction failure. No role by default.
  if(attach)return reply(409,'Akun Auth dibuat, tetapi penyimpanan akses belum dapat dikonfirmasi. Periksa daftar pengguna; untuk role sekolah gunakan Atur akses akun lama. Untuk Super Admin, hubungi pemilik project.',{uid,code:attach.code||'ATTACH_UNCERTAIN'});
  return reply(201,'Akun berhasil dibuat dan hak akses aktif.',{uid});
 }catch{return reply(503,'Koneksi backend bermasalah. Periksa daftar akun sebelum mengulang.');}
});
