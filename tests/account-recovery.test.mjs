import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeEmail,validEmail,passwordRules,validPassword,displayName} from '../src/account-policy.mjs';
import {requestRecovery,verifyRecovery,verifyRecoveryMfa,saveRecoveryPassword} from '../src/account-recovery.mjs';
const email='person@example.com',uid='owner-1',password='VeryStrong!987';
function fixture(opts={}){
 const calls=[];let currentLevel=opts.currentLevel||'aal1';
 const user={id:opts.userId||uid,email:opts.userEmail||email};
 const auth={
  resetPasswordForEmail:async address=>{calls.push(['request',address]);return {error:opts.requestError?{message:'sensitive detail'}:null}},
  verifyOtp:async payload=>{calls.push(['otp',payload]);return opts.badCode?{error:{},data:{session:null,user:null}}:{error:null,data:{user,session:{access_token:'opaque'}}}},
  getUser:async()=>{calls.push(['identity']);return {data:{user},error:opts.identityError?{}:null}},
  mfa:{
   getAuthenticatorAssuranceLevel:async()=>{calls.push(['assurance']);return {data:{currentLevel,nextLevel:opts.mfa?'aal2':currentLevel},error:opts.assuranceError?{}:null}},
   listFactors:async()=>({data:{all:opts.mfa||opts.serverFactor?[{id:'factor-1',status:'verified'}]:[],totp:(opts.mfa||opts.serverFactor)&&!opts.noTotp?[{id:'factor-1',status:'verified'}]:[]},error:opts.factorsError?{}:null}),
   challengeAndVerify:async payload=>{calls.push(['mfa',payload]);if(!opts.badMfa)currentLevel='aal2';return {error:opts.badMfa?{}:null}}
  },
  updateUser:async payload=>{calls.push(['update',payload]);return {error:opts.updateError?{}:null}},
  signOut:async payload=>{calls.push(['signout',payload]);if(opts.signoutThrow)throw Error('network');return {error:opts.signoutError?{}:null}}
 };return {auth,calls};
}
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('password policy matches existing account creation rules, including byte limit and confirmation',()=>{
 assert.equal(passwordRules(password).every(x=>x.ok),true);assert.equal(validPassword(password,password),true);
 for(const weak of ['short','abcdefghijklm!1','ABCDEFGHIJKLM!1','Abcdefghijkl!','Abcdefghijkl1','Aa1!'+ 'é'.repeat(35)])assert.equal(validPassword(weak,weak),false);
 assert.equal(validPassword(password,password+'x'),false);assert.equal(displayName('  Nama  '),'Nama');assert.equal(displayName(null),'');assert.equal(displayName('a'.repeat(150)).length,120);
});
test('email normalization and rejection before network request',async()=>{
 const h=fixture();assert.equal(normalizeEmail(' PERSON@Example.COM '),email);assert.equal(validEmail('a@@b.com'),false);
 await assert.rejects(requestRecovery(h.auth,'invalid'),/email/);assert.equal(h.calls.length,0);
 assert.equal(await requestRecovery(h.auth,' PERSON@Example.COM '),email);assert.deepEqual(h.calls,[['request',email]]);
});
test('request failures are generic and do not expose server information',async()=>{const h=fixture({requestError:true});await assert.rejects(requestRecovery(h.auth,email),e=>!/sensitive detail/.test(e.message));});
test('six digit OTP uses recovery type, not signUp or magiclink',async()=>{const h=fixture();await assert.rejects(verifyRecovery(h.auth,email,'123'),/6 digit/);assert.deepEqual(await verifyRecovery(h.auth,email,'123456'),{uid,factorId:null});assert.deepEqual(h.calls[0],['otp',{email,token:'123456',type:'recovery'}]);assert.equal(h.calls.some(x=>x[0]==='update'),false)});
test('invalid or missing session fails without update',async()=>{const h=fixture({badCode:true});await assert.rejects(verifyRecovery(h.auth,email,'123456'),/Kode salah/);assert.equal(h.calls.some(x=>x[0]==='update'),false)});
test('recovery from profile must match existing user id and email',async()=>{
 const h=fixture({userId:'different'});await assert.rejects(verifyRecovery(h.auth,email,'123456',uid),/tidak sesuai/);
 const k=fixture({userEmail:'different@example.com'});await assert.rejects(verifyRecovery(k.auth,email,'123456'),/Sesi pemulihan/);
});
test('MFA-protected account requests second factor before password update',async()=>{
 const h=fixture({mfa:true});assert.deepEqual(await verifyRecovery(h.auth,email,'123456'),{uid,factorId:'factor-1'});
 await assert.rejects(saveRecoveryPassword(h.auth,email,uid,password,password),/Authenticator/);
 assert.equal(h.calls.some(x=>x[0]==='update'),false);
 await verifyRecoveryMfa(h.auth,email,uid,'factor-1','987654');
 assert.deepEqual(await saveRecoveryPassword(h.auth,email,uid,password,password),{signedOut:true});
 assert.deepEqual(h.calls.filter(x=>x[0]==='update'),[['update',{password}]]);
 assert.deepEqual(h.calls.at(-1),['signout',{scope:'global'}]);
});
test('fresh server factor listing catches MFA even when local session has stale factor metadata',async()=>{const h=fixture({serverFactor:true});assert.deepEqual(await verifyRecovery(h.auth,email,'123456'),{uid,factorId:'factor-1'});await assert.rejects(saveRecoveryPassword(h.auth,email,uid,password,password),/Authenticator/)});
test('unsupported MFA and unverified factor fail closed',async()=>{const h=fixture({mfa:true,noTotp:true});await assert.rejects(verifyRecovery(h.auth,email,'123456'),/tidak didukung/);assert.equal(h.calls.some(x=>x[0]==='update'),false);});
test('wrong MFA code or factor does not update',async()=>{const h=fixture({mfa:true,badMfa:true});await assert.rejects(verifyRecoveryMfa(h.auth,email,uid,'other','987654'),/berubah/);await assert.rejects(verifyRecoveryMfa(h.auth,email,uid,'factor-1','987654'),/tidak valid/);assert.equal(h.calls.some(x=>x[0]==='update'),false);});
test('identity and assurance rechecked immediately before password update',async()=>{for(const opts of [{identityError:true},{userId:'another'},{assuranceError:true}]){const h=fixture(opts);await assert.rejects(saveRecoveryPassword(h.auth,email,uid,password,password));assert.equal(h.calls.some(x=>x[0]==='update'),false)}});
test('password mismatch does not reach network or mutation',async()=>{const h=fixture();await assert.rejects(saveRecoveryPassword(h.auth,email,uid,password,'different'),/persyaratan/);assert.deepEqual(h.calls,[])});
test('password update errors are separate from session expiry failures and no mutation is repeated',async()=>{
 const h=fixture({updateError:true});await assert.rejects(saveRecoveryPassword(h.auth,email,uid,password,password),/belum berhasil/);assert.equal(h.calls.some(x=>x[0]==='signout'),false);
 for(const opts of [{signoutError:true},{signoutThrow:true}]){const k=fixture(opts);assert.deepEqual(await saveRecoveryPassword(k.auth,email,uid,password,password),{signedOut:false});assert.equal(k.calls.filter(x=>x[0]==='update').length,1)}
});
test('isolated recovery auth is memory-only, has no persisted or shared session and is opt-in',()=>{
 const s=read('src/supabase.ts').split('export const recoveryEnabled')[1];assert.match(s,/VITE_HY_RECOVERY_ENABLED==='true'/);assert.match(s,/persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'hy-recovery-'/);assert.doesNotMatch(s,/sessionStorage|localStorage|service_role/i);
});
test('profile metadata is display only and all school roles and global role get account center',()=>{
 const ui=read('src/AccountCenter.tsx'),main=read('src/main.tsx'),global=read('src/SuperAdmin.tsx');assert.match(ui,/auth\.updateUser\(\{data:\{full_name:next\}\}\)/);assert.doesNotMatch(ui,/rpc\(|app_metadata|auth\.admin/);
 assert.match(main,/\['profile','Akun saya',UserRound,\['admin','principal','operator'\]\]/);assert.match(main,/current==='profile'&&<AccountCenter/);assert.match(global,/screen==='profile'&&<AccountCenter user=\{user\} role="Super Admin"/);
 assert.match(main,/recoveryEnabled\?<button type="button"/);
});
test('direct membership editing locks the email and school and requires explicit inactive confirmation',()=>{
 const s=read('src/SuperAdmin.tsx');assert.match(s,/setEditingMember\(m\)/);assert.match(s,/readOnly=\{Boolean\(editingMember\)\}/);assert.match(s,/editingMember\?<label>Sekolah<input readOnly/);assert.match(s,/mode==='assign'&&!member.active&&!confirmed/);assert.match(s,/konfirmasi penonaktifan/i);
});
test('scanner and heavy admin pages are loaded on demand behind an accessible suspense boundary',()=>{
 const s=read('src/main.tsx');assert.match(s,/const Scanner=lazy\(\(\)=>import\('\.\/Scanner'\)/);assert.match(s,/const People=lazy\(\(\)=>import\('\.\/Admin'\)/);assert.match(s,/<Suspense fallback=/);assert.match(s,/class RouteBoundary extends Component/);
});
