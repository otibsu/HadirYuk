import {useEffect,useRef,useState,type FormEvent} from 'react';
import {ArrowLeft,CheckCircle2,KeyRound,LockKeyhole,Mail,ShieldCheck,UserRound,Eye,EyeOff,RefreshCw} from 'lucide-react';
import {auth,createRecoveryAuth,recoveryEnabled,signOut,type User} from './supabase';
import {displayName,normalizeEmail,passwordRules,validPassword} from './account-policy.mjs';
import {requestRecovery,verifyRecovery,verifyRecoveryMfa,saveRecoveryPassword} from './account-recovery.mjs';
import {message} from './types';

type Stage='email'|'code'|'mfa'|'password'|'done';
type RecoveryAuth=ReturnType<typeof createRecoveryAuth>;

export function RecoveryPanel({email:initialEmail='',expectedUid,onBack,onComplete}:{email?:string;expectedUid?:string;onBack:()=>void;onComplete?:()=>Promise<void>}){
 const [email,setEmail]=useState(initialEmail),[stage,setStage]=useState<Stage>('email'),[code,setCode]=useState(''),[password,setPassword]=useState(''),[confirmation,setConfirmation]=useState(''),[show,setShow]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[uid,setUid]=useState(''),[factorId,setFactorId]=useState(''),[seconds,setSeconds]=useState(0);
 const authRef=useRef<RecoveryAuth|null>(null),lock=useRef(false),live=useRef(true),heading=useRef<HTMLHeadingElement>(null),errorRef=useRef<HTMLDivElement>(null);
 const rules=passwordRules(password);
 useEffect(()=>{live.current=true;return()=>{live.current=false;const isolated=authRef.current;authRef.current=null;if(isolated)void isolated.signOut({scope:'local'}).catch(()=>{})}},[]);
 useEffect(()=>{heading.current?.focus({preventScroll:true})},[stage]);
 useEffect(()=>{if(error){errorRef.current?.focus({preventScroll:true});errorRef.current?.scrollIntoView({block:'nearest'})}},[error]);
 useEffect(()=>{if(seconds<=0)return;const timer=window.setTimeout(()=>setSeconds(s=>Math.max(0,s-1)),1000);return()=>window.clearTimeout(timer)},[seconds]);
 function getRecoveryAuth(){return authRef.current??(authRef.current=createRecoveryAuth())}
 async function submit(event:FormEvent){event.preventDefault();if(lock.current||stage==='done')return;lock.current=true;setBusy(true);setNotice('');setError('');
  try{
   const isolated=getRecoveryAuth();
   if(stage==='email'){
    const address=await requestRecovery(isolated,email);
    if(live.current){setEmail(address);setCode('');setSeconds(60);setStage('code');setNotice('Jika email terdaftar dan layanan email aktif, kode akan dikirim. Periksa juga folder spam.')}
   }else if(stage==='code'){
    const verified=await verifyRecovery(isolated,email,code,expectedUid);
    if(live.current){setUid(verified.uid);setCode('');setFactorId(verified.factorId||'');setStage(verified.factorId?'mfa':'password')}
   }else if(stage==='mfa'){
    await verifyRecoveryMfa(isolated,email,uid,factorId,code);
    if(live.current){setCode('');setStage('password')}
   }else if(stage==='password'){
    const result=await saveRecoveryPassword(isolated,email,uid,password,confirmation);
    if(live.current){
     setPassword('');setConfirmation('');setShow(false);setStage('done');
     setNotice(result.signedOut?'Kata sandi berhasil diperbarui. Silakan masuk kembali.':'Kata sandi berhasil diperbarui. Pengakhiran sesi lain belum terkonfirmasi; hubungi administrator jika diperlukan.');
     if(onComplete&&result.signedOut){try{await onComplete()}catch{if(live.current)setError('Kata sandi berhasil diperbarui, tetapi sesi perangkat ini belum berhasil ditutup. Keluar secara manual sebelum masuk kembali.')}}
    }
   }
  }catch(e){if(live.current)setError(message(e))}finally{lock.current=false;if(live.current)setBusy(false)}
 }
 async function restart(){if(lock.current)return;lock.current=true;setBusy(true);setError('');try{const isolated=authRef.current;authRef.current=null;if(isolated)await isolated.signOut({scope:'local'}).catch(()=>{});if(live.current){setCode('');setUid('');setFactorId('');setPassword('');setConfirmation('');setShow(false);setNotice('');setStage('email')}}finally{lock.current=false;if(live.current)setBusy(false)}}
 async function resend(){if(lock.current||seconds>0||stage!=='code')return;lock.current=true;setBusy(true);setError('');setNotice('');
  try{await requestRecovery(getRecoveryAuth(),email);if(live.current){setCode('');setSeconds(60);setNotice('Jika email terdaftar, kode baru akan dikirim. Gunakan kode terbaru.')}}catch(e){if(live.current)setError(message(e))}finally{lock.current=false;if(live.current)setBusy(false)}
 }
 async function finish(){if(lock.current)return;if(!onComplete){onBack();return}lock.current=true;setBusy(true);try{await onComplete()}catch{if(live.current)setError('Sesi perangkat ini belum berhasil ditutup. Coba keluar kembali.')}finally{lock.current=false;if(live.current)setBusy(false)}}
 const titles:Record<Stage,string>={email:'Pulihkan kata sandi',code:'Periksa email Anda',mfa:'Verifikasi Authenticator',password:'Buat kata sandi baru',done:'Kata sandi diperbarui'};
 return <div className="recovery-box">
  <div className="account-panel-heading"><span className="account-icon">{stage==='done'?<CheckCircle2 size={23}/>:stage==='mfa'?<ShieldCheck size={23}/>:stage==='code'?<Mail size={23}/>:<KeyRound size={23}/>}</span><div><h2 ref={heading} tabIndex={-1}>{titles[stage]}</h2><p>{stage==='email'?'Gunakan email akun HadirYuk untuk menerima kode pemulihan.':stage==='code'?'Masukkan kode 6 digit yang dikirim ke '+email+'.':stage==='mfa'?'Akun ini menggunakan verifikasi dua langkah. Buka aplikasi Authenticator Anda.':stage==='password'?'Kode berhasil diverifikasi. Gunakan kata sandi unik yang belum pernah digunakan.':'Gunakan kata sandi baru pada saat login berikutnya.'}</p></div></div>
  {stage!=='done'&&<ol className="recovery-steps" aria-label="Tahapan pemulihan"><li className={stage==='email'?'current':'complete'}>Email</li><li className={stage==='code'||stage==='mfa'?'current':stage==='password'?'complete':''}>Verifikasi</li><li className={stage==='password'?'current':''}>Kata sandi</li></ol>}
  {notice&&<div className="notice" role="status">{notice}</div>}
  {error&&<div ref={errorRef} className="error" role="alert" tabIndex={-1}>{error}</div>}
  {stage==='done'?<button type="button" disabled={busy} onClick={()=>void finish()}><ArrowLeft size={17}/> {busy?'Memproses…':expectedUid?'Keluar & masuk kembali':'Kembali ke login'}</button>:<form className="recovery-form" onSubmit={submit}>
   {stage==='email'&&<label>Email akun<input required type="email" autoComplete="email" maxLength={254} value={email} readOnly={Boolean(expectedUid)} disabled={busy} onChange={e=>setEmail(e.target.value)}/></label>}
   {(stage==='code'||stage==='mfa')&&<label>{stage==='code'?'Kode email':'Kode Authenticator'}<input required autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="000000" className="otp-input" disabled={busy} value={code} onChange={e=>setCode(e.target.value.replace(/[^0-9]/g,'').slice(0,6))}/></label>}
   {stage==='password'&&<>
    <label htmlFor="recovery-password">Kata sandi baru</label><div className="password-row"><input id="recovery-password" required type={show?'text':'password'} autoComplete="new-password" minLength={12} maxLength={72} disabled={busy} value={password} onChange={e=>setPassword(e.target.value)}/><button type="button" className="secondary icon-button" aria-label={show?'Sembunyikan kata sandi':'Tampilkan kata sandi'} aria-pressed={show} onClick={()=>setShow(v=>!v)}>{show?<EyeOff size={18}/>:<Eye size={18}/>}</button></div>
    <ul className="password-rules recovery-rule-list" aria-label="Persyaratan kata sandi">{rules.map(rule=><li className={rule.ok?'met':''} key={rule.label}><span aria-hidden="true">{rule.ok?'✓':'○'}</span><span>{rule.label}</span><span className="rule-state">{rule.ok?'Terpenuhi':'Belum'}</span></li>)}</ul>
    <label>Ulangi kata sandi<input type={show?'text':'password'} autoComplete="new-password" required maxLength={72} disabled={busy} value={confirmation} onChange={e=>setConfirmation(e.target.value)} aria-invalid={Boolean(confirmation&&confirmation!==password)}/></label>
    {confirmation&&confirmation!==password&&<small className="account-inline-error">Kata sandi belum sama.</small>}
   </>}
   <button type="submit" disabled={busy||(!recoveryEnabled)||(stage==='password'&&!validPassword(password,confirmation))}>{busy?'Memproses…':stage==='email'?'Kirim kode':stage==='password'?'Simpan kata sandi':'Verifikasi kode'}</button>
   {stage==='code'&&<button type="button" className="secondary" disabled={busy||seconds>0} onClick={()=>void resend()}>{seconds>0?'Kirim ulang dalam '+seconds+' dtk':'Kirim ulang kode'}</button>}
   {stage!=='email'&&<button type="button" className="secondary" disabled={busy} onClick={()=>void restart()}><RefreshCw size={16}/> Mulai ulang</button>}
   <button type="button" className="account-text-button" disabled={busy} onClick={onBack}><ArrowLeft size={16}/> {expectedUid?'Batal':'Kembali ke login'}</button>
  </form>}
 </div>
}

export function AccountCenter({user,role,school}:{user:User;role:string;school?:string}){
 const [name,setName]=useState(''),[initialName,setInitialName]=useState(''),[email,setEmail]=useState(user.email||''),[verified,setVerified]=useState(false),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[revision,setRevision]=useState(0),[recover,setRecover]=useState(false);
 const lock=useRef(false);
 useEffect(()=>{let active=true;setLoading(true);setVerified(false);setError('');void auth.getUser().then(({data,error})=>{if(!active)return;if(error||data.user?.id!==user.uid)throw Error('Sesi tidak dapat diverifikasi. Login kembali.');const next=displayName(data.user.user_metadata?.full_name);setName(next);setInitialName(next);setEmail(data.user.email||'');setVerified(Boolean(data.user.email_confirmed_at))}).catch(e=>{if(active)setError(message(e))}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[user.uid,revision]);
 async function save(e:FormEvent){e.preventDefault();if(lock.current)return;const next=displayName(name);if(!next||next.length>120||next===initialName)return;lock.current=true;setBusy(true);setError('');setNotice('');try{
  const current=await auth.getUser();if(current.error||current.data.user?.id!==user.uid)throw Error('Sesi tidak valid. Login kembali.');
  // Display metadata only. Never read/write role, membership or school from user metadata.
  const result=await auth.updateUser({data:{full_name:next}});if(result.error)throw result.error;
  if(result.data.user?.id!==user.uid)throw Error('Penyimpanan profil belum terkonfirmasi. Muat ulang akun.');
  const saved=displayName(result.data.user.user_metadata?.full_name);setName(saved);setInitialName(saved);setNotice('Nama profil berhasil diperbarui.');
 }catch(e){setError(message(e))}finally{lock.current=false;setBusy(false)}}
 return <div className="account-center">
  <div className="page-heading"><div><h1>Akun saya</h1><p>Kelola informasi profil dan keamanan akun Anda.</p></div>{!recover&&<button type="button" className="secondary" disabled={loading||busy} onClick={()=>setRevision(v=>v+1)}><RefreshCw size={16}/> Muat ulang</button>}</div>
  <section className="panel account-identity">
   <span className="account-avatar" aria-hidden="true">{(initialName||email||'A')[0]?.toUpperCase()}</span><div className="account-identity-main"><strong>{initialName||'Akun HadirYuk'}</strong><span>{email||'—'}</span></div><span className="account-role"><ShieldCheck size={15}/>{role}</span>
   <dl className="account-facts"><div><dt>Email terverifikasi</dt><dd>{loading?'Memeriksa…':verified?'Ya':'Belum / tidak diketahui'}</dd></div><div><dt>Lingkup akses</dt><dd>{school||'Platform (global)'}</dd></div></dl>
  </section>
  {error&&<div className="error" role="alert">{error}</div>}{notice&&<div className="notice" role="status">{notice}</div>}
  <div className="account-columns">
   <section className="panel account-profile"><div className="account-panel-heading"><span className="account-icon"><UserRound size={22}/></span><div><h2>Informasi profil</h2><p>Nama ini hanya digunakan untuk tampilan akun.</p></div></div><form onSubmit={save}><label>Nama lengkap<input required value={name} disabled={loading||busy||recover||!verified} maxLength={120} autoComplete="name" onChange={e=>setName(e.target.value)} placeholder="Nama lengkap"/></label><label>Email akun<input readOnly value={email} type="email" aria-describedby="account-email-help"/></label><small id="account-email-help">Perubahan email dan hak akses dilakukan melalui administrator.</small><div className="account-form-actions"><button type="button" className="secondary" disabled={busy||recover||name===initialName} onClick={()=>setName(initialName)}>Batal</button><button type="submit" disabled={loading||busy||recover||!verified||!name.trim()||displayName(name)===initialName}>{busy?'Menyimpan…':'Simpan profil'}</button></div></form></section>
   <section className="panel account-security"><div className="account-panel-heading"><span className="account-icon"><LockKeyhole size={22}/></span><div><h2>Keamanan akun</h2><p>Perubahan kata sandi memerlukan verifikasi pemilik email.</p></div></div>{recover?<RecoveryPanel email={email} expectedUid={user.uid} onBack={()=>setRecover(false)} onComplete={()=>signOut(auth)}/>:<><div className="account-security-row"><div><strong>Kata sandi</strong><small>{recoveryEnabled?'Kode pemulihan dikirim ke email akun.':'Pemulihan email belum diaktifkan. Hubungi administrator.'}</small></div><button type="button" className="secondary" disabled={loading||busy||!verified||!recoveryEnabled} onClick={()=>{setNotice('');setRecover(true)}}><KeyRound size={16}/> Ganti kata sandi</button></div><div className="account-security-row"><div><strong>Hak akses</strong><small>Role dan sekolah ditetapkan oleh administrator, bukan oleh profil.</small></div><ShieldCheck size={20}/></div></>}</section>
  </div>
 </div>
}
