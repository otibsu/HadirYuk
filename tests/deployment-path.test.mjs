import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {normalizeBase,withBase} from '../src/deployment-path.mjs';
import {inspectEnvironment} from '../scripts/preflight.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('deployment base works for root domains and case-sensitive Pages project paths',()=>{
 for(const v of [undefined,null,'','/'])assert.equal(normalizeBase(v),'/');
 for(const v of ['HadirYuk','/HadirYuk','/HadirYuk/'])assert.equal(normalizeBase(v),'/HadirYuk/');
 assert.equal(withBase('/HadirYuk','icons/logo.svg'),'/HadirYuk/icons/logo.svg');
 assert.equal(withBase('/HadirYuk','/sw.js'),'/HadirYuk/sw.js');
 assert.equal(withBase('/HadirYuk'),'/HadirYuk/');
 for(const v of ['https://evil.test','/../','/a/./b','/a//b','/a?x','/a#b','/a\\b'])assert.throws(()=>normalizeBase(v));
});
test('manifest URLs are relative to the deployed manifest and logos use runtime base',()=>{
 const manifest=JSON.parse(read('public/manifest.webmanifest'));
 for(const prop of ['start_url','scope','id'])assert.equal(manifest[prop],'./');
 for(const i of manifest.icons)assert.equal(new URL(i.src,'https://app.github.io/HadirYuk/manifest.webmanifest').pathname,'/HadirYuk/'+i.src);
 for(const file of ['src/main.tsx','src/SuperAdmin.tsx']){assert.doesNotMatch(read(file),/src="\/icons\//);assert.match(read(file),/appPath\('icons\/logo.svg'\)/)}
 assert.match(read('src/AppStatus.tsx'),/register\(appPath\('sw.js'\),\{scope:appPath\(\)/);
 assert.match(read('index.html'),/%BASE_URL%manifest.webmanifest/);
});
test('subpath shell includes correct scope and distinct cache identity from root build',()=>{
 const root=mkdtempSync(join(tmpdir(),'hy-pages-'));
 try{
  mkdirSync(join(root,'assets'));mkdirSync(join(root,'icons'));
  for(const p of ['index.html','manifest.webmanifest','icons/logo.svg','icons/logo-192.png','icons/logo-512.png','assets/main.js'])writeFileSync(join(root,p),p);
  const build=base=>{
   writeFileSync(join(root,'sw.js'),read('public/sw.js'));
   execFileSync(process.execPath,[new URL('../scripts/build-sw.mjs',import.meta.url).pathname,root],{env:{...process.env,HADIRYUK_BASE_PATH:base}});
   return JSON.parse(readFileSync(join(root,'sw.js'),'utf8').match(/const BUILD = (\{[^\n]+\});/)[1]);
  };
  const pages=build('/HadirYuk'),main=build('/');
  assert.equal(pages.base,'/HadirYuk/');assert.equal(main.base,'/');
  assert.ok(pages.files.every(p=>p.startsWith('/HadirYuk/')));
  assert.ok(pages.files.includes('/HadirYuk/index.html'));
  assert.notEqual(pages.id,main.id);
 }finally{rmSync(root,{recursive:true,force:true})}
});
test('Pages deployment builds dist with configure-pages base path and refuses missing configuration',async()=>{
 const workflow=read('.github/workflows/deploy-pages.yml');
 for(const pattern of [/actions\/configure-pages@v5/,/steps.pages.outputs.base_path/,/npm ci --include=dev/,/npm test/,/npm run build/,/HADIRYUK_REQUIRE_CONFIG: 'true'/,/path: dist/,/actions\/deploy-pages@v4/,/vars.VITE_SUPABASE_URL/,/vars.VITE_SUPABASE_PUBLISHABLE_KEY/])assert.match(workflow,pattern);
 const required=await inspectEnvironment({},true);assert.equal(required.errors.length,1);assert.equal(required.warnings.length,0);
 assert.equal((await inspectEnvironment({VITE_SUPABASE_URL:'https://school.supabase.co',VITE_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fixture'},true)).errors.length,0);
});
