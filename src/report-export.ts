import {countLabels,metricValues,kindName,className,filterText,timestamp,fullDate,pct,rate,fileBase,chartSeries,type Analytics,type Details,type Filter,type PersonRow} from './report-model.mjs';
import type {School} from './types';
export type ExportContext={school:School;filter:Filter};
type Sheet={name:string;rows:(string|number)[][];widths?:number[]};
const peopleHeader=['Nama','ID','Kelompok','Kelas/jabatan','Tahun ajaran',...countLabels];
const personValues=(p:PersonRow)=>[p.name,String(p.code),kindName(p.kind),className(p.className),p.year,...metricValues(p)];
const detailHeader=['Tanggal','Nama','ID','Kelompok','Kelas/jabatan','Tahun ajaran','Masuk','Pulang','Status'];
const detailValues=(d:Details)=>d.rows.map(r=>[r.date,r.name,String(r.code),kindName(r.kind),className(r.className),r.year,r.inTime||'—',r.outTime||'—',r.status]);
const period=(f:Filter)=>fullDate(f.from)+' – '+fullDate(f.to);
function metadata(ctx:ExportContext,generatedAt:string){return [['Sekolah',ctx.school.name],['Periode (WIB)',period(ctx.filter)],['Filter',filterText(ctx.filter)],['Data diambil',timestamp(generatedAt)],['Kerahasiaan','Data internal sekolah; jangan dibagikan secara terbuka.']]}
export function summarySheets(ctx:ExportContext,data:Analytics):Sheet[]{
 const meta:(string|number)[][]=[...metadata(ctx,data.generatedAt),['Definisi','Hadir mencakup terlambat. Persentase hadir hanya terhadap catatan yang tersedia, bukan jumlah wajib hadir.'],['Hari tanpa catatan','Ditandai kosong, tidak dianggap Alpa.'],['Rekap per profil','Dikelompokkan berdasarkan profil, jenis, tahun dan kelas saat catatan dibuat.'],['Kelengkapan kelas',data.classes.length===data.classCount?'Lengkap':'Tidak disertakan: persempit filter.'],['Kelengkapan profil',data.people.length===data.peopleCount?'Lengkap':'Tidak disertakan: persempit filter.'],[],['Indikator','Jumlah'],...countLabels.map((label,i)=>[label,metricValues(data.totals)[i]]),['Persentase hadir dari catatan',pct(rate(data.totals.present,data.totals.total))]];
 const sheets:Sheet[]=[{name:'Ringkasan',rows:meta,widths:[38,95]},{name:'Harian',rows:[['Tanggal',...countLabels],...chartSeries(data).map(d=>[d.date,...(d.row?metricValues(d.row):countLabels.map(()=>''))])],widths:[16,18,25,18,18,12,12,12,15]}];
 if(data.classes.length===data.classCount)sheets.push({name:'Per kelas',rows:[['Kelompok','Kelas/jabatan','Tahun ajaran',...countLabels],...data.classes.map(c=>[kindName(c.kind),className(c.className),c.year,...metricValues(c)])],widths:[15,28,15,18,25,18,18,12,12,12,15]});
 if(data.people.length===data.peopleCount)sheets.push({name:'Per profil',rows:[peopleHeader,...data.people.map(personValues)],widths:[32,18,15,28,15,18,25,18,18,12,12,12,15]});
 sheets.push({name:'Sering terlambat',rows:[peopleHeader,...data.lateTop.map(personValues)]},{name:'Alpa tercatat',rows:[peopleHeader,...data.alpaTop.map(personValues)]});
 return sheets;
}
async function saveWorkbook(sheets:Sheet[],filename:string){
 const XLSX=await import('xlsx');const wb=XLSX.utils.book_new();
 for(const s of sheets){
  const ws=XLSX.utils.aoa_to_sheet(s.rows);
  // Data is explicitly typed; never create a formula from a user-controlled name or ID.
  for(let r=0;r<s.rows.length;r++)for(let c=0;c<s.rows[r].length;c++)if(typeof s.rows[r][c]==='string'){const cell=ws[XLSX.utils.encode_cell({r,c})];if(cell){cell.t='s';cell.v=s.rows[r][c];delete cell.f}}
  ws['!cols']=(s.widths||s.rows[0].map((_,i)=>i===0?32:i===1?20:18)).map(wch=>({wch}));
  if(s.name!=='Ringkasan'&&ws['!ref'])ws['!autofilter']={ref:ws['!ref']};
  XLSX.utils.book_append_sheet(wb,ws,s.name);
 }
 XLSX.writeFile(wb,filename);
}
export async function exportSummaryExcel(ctx:ExportContext,data:Analytics){await saveWorkbook(summarySheets(ctx,data),fileBase(ctx.filter)+'-Ringkasan.xlsx')}
export async function exportDetailExcel(ctx:ExportContext,data:Details){
 if(data.rows.length!==data.total)throw Error('Catatan ekspor belum lengkap.');
 await saveWorkbook([{name:'Ringkasan',rows:[...metadata(ctx,data.generatedAt),['Jumlah catatan',data.total]],widths:[28,85]},{name:'Catatan',rows:[detailHeader,...detailValues(data)],widths:[16,32,19,15,28,15,14,14,16]}],fileBase(ctx.filter)+'-Catatan.xlsx');
}
const safe=(v:unknown)=>String(v??'—').replace(/[\u0000-\u001f\u007f-\u009f]/g,' ').replace(/[^\u0020-\u00ff\u2013\u2014\u2018\u2019\u201c\u201d\u2022]/g,'?');
async function createPDF(ctx:ExportContext,generatedAt:string,title:string){
 const {jsPDF}=await import('jspdf');const pdf=new jsPDF({orientation:'landscape',format:'a4',unit:'mm',compress:true});
 const left=12,right=285,bottom=193,usable=right-left;let y=0;
 const line=(text:string,x:number,yy:number,size=9,bold=false,color=[30,42,59])=>{pdf.setFont('helvetica',bold?'bold':'normal');pdf.setFontSize(size);pdf.setTextColor(color[0],color[1],color[2]);pdf.text(safe(text),x,yy)};
 function wrap(text:string,width:number,size:number,bold=false){pdf.setFont('helvetica',bold?'bold':'normal');pdf.setFontSize(size);return pdf.splitTextToSize(safe(text),width) as string[]}
 function header(){
  pdf.setFillColor(24,76,146);pdf.rect(left,10,usable,2,'F');y=18;
  const schoolLines=wrap(ctx.school.name,usable,14,true);
  for(const t of schoolLines){line(t,left,y,14,true);y+=6}
  line(title,left,y,12,true);y+=5;
  line(period(ctx.filter)+' | '+timestamp(generatedAt),left,y,8,false);y+=4;
  for(const t of wrap(filterText(ctx.filter),usable,8)){line(t,left,y,8);y+=4}
  y+=4;
 }
 function newPage(){pdf.addPage();header()}
 function ensure(height:number){if(y+height>bottom)newPage()}
 function note(text:string){for(const t of wrap(text,usable,9)){ensure(5);line(t,left,y,9);y+=4.5}y+=2}
 function section(name:string){ensure(15);line(name,left,y+1,11,true,[24,76,146]);y+=7}
 function table(headers:string[],rows:(string|number)[][],widths:number[]){
  const sum=widths.reduce((a,b)=>a+b,0);const w=widths.map(x=>x/sum*usable);const size=8;
  const getLines=(r:(string|number)[],bold:boolean)=>r.map((v,i)=>wrap(String(v??'—'),w[i]-4,size,bold));
  function draw(lines:string[][],height:number,head:boolean,stripe:boolean){
   if(head)pdf.setFillColor(230,238,248);else pdf.setFillColor(stripe?248:255,stripe?250:255,stripe?252:255);
   pdf.rect(left,y,usable,height,'F');pdf.setDrawColor(220,228,238);pdf.line(left,y+height,right,y+height);
   let x=left;lines.forEach((ls,i)=>{ls.forEach((t,j)=>line(t,x+2,y+4+j*3.6,size,head));x+=w[i]});y+=height;
  }
  const hlines=getLines(headers,true);const height=(ls:string[][])=>Math.max(7,Math.max(...ls.map(x=>x.length))*3.6+3.4);
  const hh=height(hlines);
  ensure(hh+8);draw(hlines,hh,true,false);
  rows.forEach((r,i)=>{const ls=getLines(r,false);const h=height(ls);if(y+h>bottom){newPage();draw(hlines,hh,true,false)}draw(ls,h,false,i%2===1)});
  if(!rows.length){ensure(8);line('Tidak ada catatan untuk filter ini.',left,y+4,9);y+=8}y+=5;
 }
 function finish(filename:string){
  const n=pdf.getNumberOfPages();for(let i=1;i<=n;i++){pdf.setPage(i);pdf.setDrawColor(220,228,238);pdf.line(left,197,right,197);line('HadirYuk | Dokumen internal sekolah',left,202,8,false,[83,101,122]);line(i+' / '+n,right-12,202,8,false,[83,101,122])}pdf.save(filename);
 }
 header();return {note,section,table,finish};
}
export async function exportSummaryPDF(ctx:ExportContext,data:Analytics){
 const p=await createPDF(ctx,data.generatedAt,'Ringkasan kehadiran');
 p.section('Ringkasan periode');p.table(['Catatan','Hadir*','Terlambat','Pulang','Izin','Sakit','Alpa','Dispensasi'],[metricValues(data.totals)],[1,1,1,1,1,1,1,1]);
 p.note('* Hadir termasuk terlambat. Proporsi hadir terhadap catatan: '+pct(rate(data.totals.present,data.totals.total))+'. Bukan tingkat hadir terhadap seluruh siswa wajib hadir.');
 p.section('Rekap harian');p.table(['Tanggal','Catatan','Hadir*','Terlambat','Pulang','Izin','Sakit','Alpa','Dispensasi'],chartSeries(data).map(d=>[d.date,...(d.row?metricValues(d.row):countLabels.map(()=>'—'))]),[1.4,1,1,1,1,1,1,1,1]);p.note('Tanda — berarti tidak ada catatan, bukan Alpa.');
 p.section('Rekap kelas / kelompok');if(data.classes.length!==data.classCount)p.note('Rekap kelas tidak disertakan karena melebihi batas. Persempit filter.');else p.table(['Kelompok','Kelas/jabatan','Tahun','Catatan','Hadir*','Terlambat','Pulang','Izin','Sakit','Alpa','Dispensasi'],data.classes.map(c=>[kindName(c.kind),className(c.className),c.year,...metricValues(c)]),[1.3,2,1.25,1,1,1,1,.8,.8,.8,1.15]);
 for(const [label,list,key] of [['Pemantauan keterlambatan',data.lateTop,'late'],['Pemantauan Alpa tercatat',data.alpaTop,'alpa']] as const){p.section(label+' (maksimal 10)');p.table(['Nama','ID','Kelompok','Kelas/jabatan','Tahun','Jumlah kejadian'],list.map(r=>[r.name,r.code,kindName(r.kind),className(r.className),r.year,r[key]]),[3,1.5,1.3,2.5,1.3,1.25])}
 p.note('Rekap profil dikelompokkan berdasarkan jenis, tahun dan kelas saat catatan dibuat. Identitas di PDF memakai font Latin; gunakan Excel jika ada aksara lain.');
 p.finish(fileBase(ctx.filter)+'-Ringkasan.pdf');
}
export async function exportDetailPDF(ctx:ExportContext,data:Details){
 if(data.total!==data.rows.length||data.total>300)throw Error('PDF catatan maksimal 300 baris lengkap.');
 const p=await createPDF(ctx,data.generatedAt,'Catatan kehadiran');p.section('Jumlah catatan: '+data.total);p.table(detailHeader,detailValues(data),[1.4,2.7,1.5,1.3,2.1,1.2,1,1,1.3]);p.note('Identitas di PDF memakai font Latin; gunakan Excel jika ada aksara lain.');p.finish(fileBase(ctx.filter)+'-Catatan.pdf');
}
