// Shared browser/build configuration checks. Do not include key values in errors.
export function keyKind(raw) {
  const key=typeof raw==='string'?raw.trim():'';
  if(!key)return 'missing';
  if(/^sb_secret_/i.test(key))return 'secret';
  if(/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)&&!/(REPLACE_ME|YOUR_KEY|PROJECT_REF)/i.test(key))return 'publishable';
  const parts=key.split('.');
  if(parts.length===3&&parts.every(p=>/^[A-Za-z0-9_-]+$/.test(p))){
    try{
      const payload=JSON.parse(atob(parts[1].replace(/-/g,'+').replace(/_/g,'/')));
      if(payload.role==='anon')return 'anon';
      if(payload.role==='service_role'||payload.role==='supabase_admin')return 'secret';
    }catch{}
  }
  return 'invalid';
}
export function readStartupConfig(urlValue,keyValue) {
  const url=typeof urlValue==='string'?urlValue.trim():'',key=typeof keyValue==='string'?keyValue.trim():'';
  const kind=keyKind(key);
  const fail=(code,message)=>({ok:false,code,message});
  if(kind==='secret')return fail('KEY_SECRET','Gunakan publishable key atau anon key, bukan service_role/secret key.');
  if(kind==='invalid')return fail('KEY_INVALID','VITE_SUPABASE_PUBLISHABLE_KEY tidak valid. Gunakan publishable key atau anon key dari proyek Supabase.');
  if(!url||kind==='missing')return fail('CONFIG_MISSING','Supabase belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY pada variabel GitHub Actions atau pengaturan hosting, lalu deploy ulang.');
  try{
    const parsed=new URL(url);
    const local=['localhost','127.0.0.1','[::1]'].includes(parsed.hostname);
    if((parsed.protocol!=='https:'&&!(parsed.protocol==='http:'&&local))||parsed.username||parsed.password||parsed.search||parsed.hash||parsed.hostname.includes('project_ref')||['example.supabase.co','supabase.com','www.supabase.com','app.supabase.com'].includes(parsed.hostname)||/\/(rest|auth|storage|realtime|functions)\/v1(?:\/|$)/i.test(parsed.pathname))throw Error('invalid URL');
    return {ok:true,code:'READY',message:'',url:url.replace(/\/+$/,''),key};
  }catch{return fail('URL_INVALID','VITE_SUPABASE_URL tidak valid. Gunakan URL utama proyek Supabase (https://...), bukan URL halaman dashboard atau endpoint REST.')}
}
export function sessionStorageOrNull(win){
  try{
    const storage=win?.sessionStorage;if(!storage)return null;
    const marker='hy-storage-check-'+Math.random().toString(36).slice(2);
    storage.setItem(marker,'1');storage.removeItem(marker);return storage;
  }catch{return null}
}
