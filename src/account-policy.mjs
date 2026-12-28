// Shared UI policy. Actual authentication and authorization are enforced by Supabase.
export function passwordRules(value) {
 const password=typeof value==='string'?value:'';
 return [
  {label:'12 karakter atau lebih, maksimal 72 byte',ok:password.length>=12&&new TextEncoder().encode(password).length<=72},
  {label:'Huruf besar dan kecil',ok:/[a-z]/.test(password)&&/[A-Z]/.test(password)},
  {label:'Angka',ok:/[0-9]/.test(password)},
  {label:'Simbol',ok:/[^a-zA-Z0-9\s]/.test(password)}
 ];
}
export function validPassword(password,confirmation) {
 return passwordRules(password).every(rule=>rule.ok)&&password===confirmation;
}
export function normalizeEmail(email){return String(email??'').trim().toLowerCase()}
export function validEmail(email){return email.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)}
export function displayName(value){return typeof value==='string'?value.trim().slice(0,120):''}
