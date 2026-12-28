import {normalizeEmail, validEmail, validPassword} from './account-policy.mjs';

// The caller supplies a dedicated in-memory Auth client, not the workspace client.
export async function requestRecovery(auth,email){
 const address=normalizeEmail(email);
 if(!validEmail(address))throw Error('Masukkan alamat email yang valid.');
 const result=await auth.resetPasswordForEmail(address);
 if(result.error)throw Error('Permintaan kode tidak dapat diproses. Tunggu sebentar atau hubungi administrator.');
 // Never disclose whether an account exists.
 return address;
}
async function assertRecoveryIdentity(auth,email,uid){
 const {data,error}=await auth.getUser();
 if(error||!data?.user||data.user.id!==uid||normalizeEmail(data.user.email)!==normalizeEmail(email))throw Error('Sesi pemulihan tidak valid. Ulangi dari awal.');
 return data.user;
}
export async function verifyRecovery(auth,email,token,expectedUid){
 if(!/^\d{6}$/.test(token))throw Error('Masukkan 6 digit kode dari email.');
 const {data,error}=await auth.verifyOtp({email:normalizeEmail(email),token,type:'recovery'});
 if(error||!data?.session||!data.user)throw Error('Kode salah, kedaluwarsa, atau sudah digunakan. Coba lagi.');
 const uid=data.user.id;
 if(expectedUid&&uid!==expectedUid)throw Error('Kode tidak sesuai akun. Ulangi dari awal.');
 await assertRecoveryIdentity(auth,email,uid);
 const security=await recoveryAssurance(auth);
 return {uid,...security};
}
async function recoveryAssurance(auth){
 const {data,error}=await auth.mfa.getAuthenticatorAssuranceLevel();
 if(error||!data?.currentLevel)throw Error('Status keamanan tidak dapat diverifikasi. Ulangi dari awal.');
 if(data.currentLevel!=='aal2'){
  const factors=await auth.mfa.listFactors();
  if(factors.error)throw Error('Authenticator tidak dapat diperiksa. Ulangi dari awal.');
  const verified=factors.data?.all?.filter(item=>item.status==='verified')??[];
  const factor=factors.data?.totp?.find(item=>item.status==='verified');
  if(data.nextLevel!=='aal2'&&!verified.length&&!factor)return {factorId:null};
  if(!factor)throw Error('Metode verifikasi akun tidak didukung di halaman ini. Hubungi administrator.');
  return {factorId:factor.id};
 }
 return {factorId:null};
}
export async function verifyRecoveryMfa(auth,email,uid,factorId,code){
 if(!/^\d{6}$/.test(code))throw Error('Masukkan 6 digit kode Authenticator.');
 await assertRecoveryIdentity(auth,email,uid);
 const {factorId:required}=await recoveryAssurance(auth);
 if(!required)return;
 if(required!==factorId)throw Error('Authenticator berubah. Ulangi pemulihan.');
 const {error}=await auth.mfa.challengeAndVerify({factorId,code});
 if(error)throw Error('Kode Authenticator tidak valid. Coba lagi.');
 if((await recoveryAssurance(auth)).factorId)throw Error('Verifikasi dua langkah belum selesai.');
}
export async function saveRecoveryPassword(auth,email,uid,password,confirmation){
 if(!validPassword(password,confirmation))throw Error('Pastikan kedua kata sandi sama dan memenuhi semua persyaratan.');
 await assertRecoveryIdentity(auth,email,uid);
 if((await recoveryAssurance(auth)).factorId)throw Error('Verifikasi Authenticator diperlukan sebelum mengganti kata sandi.');
 const {error}=await auth.updateUser({password});
 if(error)throw Error('Kata sandi belum berhasil diperbarui. Periksa kebijakan kata sandi atau ulangi pemulihan.');
 // Do not repeat the password mutation if revoking sessions afterwards fails.
 let signedOut=false;
 try{const result=await auth.signOut({scope:'global'});signedOut=!result.error;}catch{}
 return {signedOut};
}
