// Build check: a zip uploaded to the wrong folder must fail with exact file paths.
import {existsSync,readdirSync,statSync,readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {loadEnv} from 'vite';
export const requiredFiles=[
  "package.json",
  "package-lock.json",
  "index.html",
  "tsconfig.json",
  "vite.config.ts",
  "postcss.config.cjs",
  "tailwind.config.cjs",
  "scripts/build-sw.mjs",
  "scripts/preflight.mjs",
  "vercel.json",
  "src/deployment-path.mjs",
  "src/deployment-path.d.mts",
  "src/app-path.ts",
  "src/Academic.tsx",
  "src/AccountCenter.tsx",
  "src/Admin.tsx",
  "src/AdminMfa.tsx",
  "src/AppStatus.tsx",
  "src/AttendanceOverview.tsx",
  "src/CardStudio.tsx",
  "src/Health.tsx",
  "src/MissingAttendance.tsx",
  "src/Reports.tsx",
  "src/Scanner.tsx",
  "src/ScannerSchedule.tsx",
  "src/Schedule.tsx",
  "src/SuperAdmin.tsx",
  "src/WhatsApp.tsx",
  "src/account-policy.d.mts",
  "src/account-policy.mjs",
  "src/account-recovery.d.mts",
  "src/account-recovery.mjs",
  "src/attendance-overview.d.mts",
  "src/attendance-overview.mjs",
  "src/card-design.d.mts",
  "src/card-design.mjs",
  "src/cards.ts",
  "src/data.ts",
  "src/main.tsx",
  "src/portraits.ts",
  "src/queue.ts",
  "src/report-export.ts",
  "src/report-model.d.mts",
  "src/report-model.mjs",
  "src/reports.css",
  "src/scan-queue-policy.d.mts",
  "src/scan-queue-policy.mjs",
  "src/scanner.css",
  "src/schedule-policy.d.mts",
  "src/schedule-policy.mjs",
  "src/schedule.css",
  "src/school-logo.ts",
  "src/startup-policy.d.mts",
  "src/startup-policy.mjs",
  "src/styles.css",
  "src/supabase.ts",
  "src/types.ts",
  "src/workspace.css",
  "public/icons/logo-192.png",
  "public/icons/logo-512.png",
  "public/icons/logo.svg",
  "public/manifest.webmanifest",
  "public/sw.js"
];
export function inspectFiles(root){
  function exact(path){let current=root;try{for(const segment of path.split('/')){if(!readdirSync(current).includes(segment))return false;current=join(current,segment)}return statSync(current).isFile()&&statSync(current).size>0}catch{return false}}
  return requiredFiles.filter(file=>!exact(file));
}
export async function inspectEnvironment(env,requireConfig=false){
  const {keyKind,readStartupConfig}=await import('../src/startup-policy.mjs');
  const warnings=[],errors=[];
  for(const [name,value] of Object.entries(env))if(/^VITE_.*(?:SERVICE_ROLE|SECRET_KEY)/i.test(name)&&String(value||'').trim())errors.push('Variabel '+name+' tidak boleh digunakan pada frontend.');
  const kind=keyKind(env.VITE_SUPABASE_PUBLISHABLE_KEY);
  const cfg=readStartupConfig(env.VITE_SUPABASE_URL,env.VITE_SUPABASE_PUBLISHABLE_KEY);
  if(kind==='secret'||kind==='invalid')errors.push(cfg.message);
  else if(!cfg.ok&&/[?#@]/.test(String(env.VITE_SUPABASE_URL||'')))errors.push('VITE_SUPABASE_URL tidak boleh menyertakan kredensial, query atau fragmen. Gunakan URL proyek.');
  else if(!cfg.ok&&requireConfig)errors.push(cfg.message+' Periksa Settings → Secrets and variables → Actions → Variables.');
  else if(!cfg.ok)warnings.push(cfg.message+' Build dilanjutkan agar halaman konfigurasi tetap dapat dibuka.');
  return {warnings,errors};
}
async function main(){
  const root=resolve(process.cwd());
  const missing=inspectFiles(root);
  if(missing.length){
    console.error('[HADIRYUK PREFLIGHT] File belum lengkap atau salah huruf besar/kecil:');
    for(const file of missing)console.error(' - '+file);
    console.error('Unggah file ke path tersebut pada root repository, bukan folder ZIP tambahan.');
    process.exitCode=1;return;
  }
  const pkg=JSON.parse(readFileSync(join(root,'package.json'),'utf8')),lock=JSON.parse(readFileSync(join(root,'package-lock.json'),'utf8'));
  if(pkg.version!==lock.version||pkg.version!==lock.packages?.['']?.version){console.error('[HADIRYUK PREFLIGHT] package.json dan package-lock.json tidak satu versi. Unggah keduanya dari patch yang sama.');process.exitCode=1;return}
  const {warnings,errors}=await inspectEnvironment(loadEnv('production',root,'VITE_'),process.env.HADIRYUK_REQUIRE_CONFIG==='true');
  for(const warning of warnings)console.warn('[HADIRYUK PREFLIGHT] '+warning);
  if(errors.length){for(const error of errors)console.error('[HADIRYUK PREFLIGHT] '+error);process.exitCode=1;return}
  console.log('[HADIRYUK PREFLIGHT] '+requiredFiles.length+' file build tersedia. Lanjutkan TypeScript dan Vite.');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)await main();
