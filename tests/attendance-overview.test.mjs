import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {shiftDate,weekDates,dailyTotals,count} from '../src/attendance-overview.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('seven-day range crosses year and leap day without timezone shift',()=>{assert.deepEqual(weekDates('2027-01-03'),['2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03']);assert.equal(shiftDate('2028-03-01',-1),'2028-02-29')});
test('daily counts sum pupils and both staff groups and distinguish entry and exit',()=>{assert.deepEqual(dailyTotals({studentIn:10,teacherIn:2,employeeIn:3,studentOut:6,teacherOut:1,employeeOut:2,late:4}),{students:10,staff:5,in:15,out:9,late:4});assert.equal(count({x:-1},'x'),0);assert.equal(count(undefined,'x'),0)});
test('dashboard query scoped to school and seven days; missing data not displayed as zero',()=>{const ui=read('src/AttendanceOverview.tsx');assert.match(ui,/collection\(db,'schools',schoolId,'daily'\)/);assert.match(ui,/where\('id','>=',shiftDate\(anchor,-6\)\)/);assert.match(ui,/limit\(7\)/);assert.match(ui,/ready&&row\?nf\.format\(n\):'—'/);assert.match(ui,/aria-pressed=\{selected===d\}/)});
test('member filters are page-scoped and do not replace backend authorization',()=>{const ui=read('src/SuperAdmin.tsx');assert.match(ui,/members\.slice\(0,PAGE\)\.filter/);assert.match(ui,/Filter hanya pada halaman aktif/);assert.match(ui,/await globalCall\('setMember',member\)/);assert.match(ui,/currentLevel!=='aal2'/)});
