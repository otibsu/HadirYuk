import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeDesign,cardStyles,designEqual,logoSrc,printable,cardPositions,cardTitle,contrastText,CARD_WIDTH,CARD_HEIGHT} from '../src/card-design.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('defaults and legacy rows remain printable without migration',()=>{assert.deepEqual(normalizeDesign(undefined),{style:'modern',accent:'#184c92',logo:null,columns:3,gap:4,showPhoto:true,showClass:true});assert.equal(normalizeDesign({style:'ceria'}).accent,cardStyles.ceria.accent);assert.equal(designEqual({},undefined),true)});
test('untrusted design data falls back to allowed fields only',()=>{assert.deepEqual(normalizeDesign({style:'__proto__',accent:'red; background:url(x)',logo:'https://evil.test/logo.svg',columns:4,gap:100,showPhoto:'false',school_id:'other'}),normalizeDesign(null));assert.equal(normalizeDesign({style:'formal',accent:'#ABCDEF',showClass:false,showPhoto:false,columns:2,gap:8}).accent,'#abcdef');assert.equal(logoSrc('data:image/svg+xml;base64,abc'),undefined)});
test('card labels distinguish student, teacher and employee',()=>{assert.equal(cardTitle('student'),'KARTU PELAJAR');assert.equal(cardTitle('teacher'),'KARTU GURU');assert.equal(cardTitle('employee'),'KARTU KARYAWAN')});
test('contrast chooses ink appropriate for accent',()=>{assert.equal(contrastText('#ffffff'),'#101828');assert.equal(contrastText('#000000'),'#ffffff');assert.equal(contrastText('#184c92'),'#ffffff')});
test('all sheet settings preserve exact CR80 size, margins, pagination, and no overlaps',()=>{
 for(const columns of [2,3])for(let gap=2;gap<=8;gap++){
  const boxes=cardPositions({columns,gap},37);assert.equal(boxes.length,37);
  for(const [i,b] of boxes.entries()){
   assert.equal(b.w,CARD_WIDTH);assert.equal(b.h,CARD_HEIGHT);assert.equal(b.page,Math.floor(i/(columns*3)));
   assert.ok(b.x-.5>=0&&b.y-.5>=0&&b.x+b.w+.5<=210&&b.y+b.h+.5<=297);
   for(const other of boxes.slice(0,i).filter(x=>x.page===b.page))assert.ok(other.x+other.w<=b.x||b.x+b.w<=other.x||other.y+other.h<=b.y||b.y+b.h<=other.y);
  }
 }
});
test('only active, valid existing QR credentials print',()=>{const p={active:true,cardActive:true,qr:'HY1.'+'a'.repeat(32)};assert.equal(printable(p),true);for(const v of [{...p,active:false},{...p,cardActive:false},{...p,qr:'example'},{...p,qr:'HY1.'+'a'.repeat(31)},null])assert.equal(printable(v),false)});
test('preview and PDF use same renderer and do not generate new credentials',()=>{const cards=read('src/cards.ts'),ui=read('src/CardStudio.tsx');assert.match(cards,/const canvas=await renderCard\(p,school,options,photo\)/);assert.match(ui,/renderCard\(person,school,options,/);assert.match(cards,/else drawQR\(ctx,person.qr/);assert.match(cards,/QR TIDAK AKTIF/);assert.match(cards,/total=n\+8/);assert.doesNotMatch(cards,/randomUUID|Math\.random|cardAction/);assert.match(cards,/pos\.w,pos\.h/);assert.match(cards,/rows=people\.filter\(printable\)/)});
test('new migration is additive, revision-checked, and guarded by established school authorization',()=>{const sql=read('supabase/migrations/202612280006_school_branding.sql');assert.match(sql,/add column if not exists branding/);assert.match(sql,/hy_private\.lock_school\(p_school,array\['admin'\]\)/);assert.match(sql,/auth\.uid\(\) is null/);assert.match(sql,/p_revision<>sch\.branding_revision/);assert.match(sql,/branding_revision=branding_revision\+1/);assert.match(sql,/security definer set search_path=''/);assert.match(sql,/revoke all on function public\.hy_save_school_branding\(text,integer,jsonb\) from public,anon,authenticated/);assert.doesNotMatch(sql.replace(/^--.*$/gm,''),/grant update|drop table|truncate\s|delete from/i);assert.match(sql,/school\.branding\.update/)});
test('migration limits PNG dimensions and length; UI does not accept URLs or SVG',()=>{const sql=read('supabase/migrations/202612280006_school_branding.sql'),logo=read('src/school-logo.ts');assert.match(sql,/length\(v_logo\)>80000/);assert.match(sql,/89504e470d0a1a0a/);assert.match(sql,/v_width not in \(96,128,160,192\)/);assert.match(logo,/canvas\.toDataURL\('image\/png'\)/);assert.match(logo,/URL\.revokeObjectURL/);assert.doesNotMatch(logo,/image\/svg/);});
test('branding is optional and does not touch SMTP or credentials',()=>{const s=read('src/CardStudio.tsx');assert.match(s,/if\(model\.revision===null\)/);assert.match(s,/Mode sementara/);assert.match(s,/client\.rpc\('hy_save_school_branding'/);assert.doesNotMatch(s,/service_role|auth\.admin|resetPasswordForEmail|localStorage/);assert.match(read('src/main.tsx'),/school-brand-logo/)});
