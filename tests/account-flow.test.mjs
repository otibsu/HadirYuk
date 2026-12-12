import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../src/SuperAdmin.tsx',import.meta.url),'utf8');
const submit=source.slice(source.indexOf(' async function assign('),source.indexOf(' const selection='));
test('submit remains actionable before MFA, while busy it is disabled',()=>{
 assert.match(source,/ref=\{submitButton\} type="submit" disabled=\{busy\}/);
 assert.match(source,/!mfaReady\?'Verifikasi & lanjutkan'/);
});
test('local MFA gate and fresh AAL2 gate precede both writes',()=>{
 const gate=submit.indexOf('if(!mfaReady){focusMfa();return}');
 const fresh=submit.indexOf("if(assurance.data.currentLevel!=='aal2')");
 assert.ok(gate>=0 && fresh>gate && fresh<submit.indexOf('await userAdmin(') && fresh<submit.indexOf("await globalCall('setMember'"));
 assert.match(submit,/setMfaReady\(false\).*?focusMfa\(\);return/);
});
test('same MFA component remains mounted across users and security screens',()=>{
 assert.equal((source.match(/<AdminMfa\b/g)||[]).length,1);
 assert.match(source,/hidden=\{!\(screen==='security'\|\|\(screen==='users'&&mode!==null\)\)\}/);
});
