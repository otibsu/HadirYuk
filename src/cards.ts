import QRCode from 'qrcode';
import {jsPDF} from 'jspdf';
import type {Person,School} from './types';
import {cardStyles,normalizeDesign,cardPositions,PIXEL_WIDTH,PIXEL_HEIGHT,logoSrc,cardTitle,contrastText,printable,type CardOptions} from './card-design.mjs';
export {cardStyles,type CardOptions};
const W=PIXEL_WIDTH,H=PIXEL_HEIGHT;
type CardPerson=Pick<Person,'name'|'code'|'kind'|'className'|'qr'|'active'|'cardActive'>;
const FONT='Arial, "Helvetica Neue", sans-serif';
function font(ctx:CanvasRenderingContext2D,size:number,weight=400){ctx.font=weight+' '+size+'px '+FONT;}
function lines(ctx:CanvasRenderingContext2D,value:string,width:number){const input=String(value||'').replace(/\s+/g,' ').trim();if(!input)return [''];const list:string[]=[];let line='';for(const word of input.split(' ')){if(ctx.measureText(line?(line+' '+word):word).width<=width){line=line?line+' '+word:word;continue}if(line){list.push(line);line=''}for(const ch of word){if(line&&ctx.measureText(line+ch).width>width){list.push(line);line=''}line+=ch;}}if(line)list.push(line);return list;}
function fitted(ctx:CanvasRenderingContext2D,value:string,x:number,y:number,width:number,maxLines:number,preferred:number,minimum:number,weight:number,color:string,align:CanvasTextAlign='center'){
 let size=preferred,out:string[]=[];for(;size>=minimum;size--){font(ctx,size,weight);out=lines(ctx,value,width);if(out.length<=maxLines)break}if(size<minimum){size=minimum;font(ctx,size,weight);out=lines(ctx,value,width)}
 if(out.length>maxLines){out=out.slice(0,maxLines);let last=out[maxLines-1];while(last&&ctx.measureText(last+'…').width>width)last=last.slice(0,-1);out[maxLines-1]=last+'…'}
 ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='top';const lineHeight=size*1.18;out.forEach((line,i)=>ctx.fillText(line,x,y+i*lineHeight));return out.length*lineHeight;
}
function rounded(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number,fill:string){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
function imageFrom(src:string):Promise<HTMLImageElement>{return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('Gambar kartu tidak dapat dibaca. Coba unggah ulang.'));img.src=src;});}
function fitImage(ctx:CanvasRenderingContext2D,img:HTMLImageElement,x:number,y:number,w:number,h:number,cover:boolean){const scale=cover?Math.max(w/img.naturalWidth,h/img.naturalHeight):Math.min(w/img.naturalWidth,h/img.naturalHeight);ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.drawImage(img,x+(w-img.naturalWidth*scale)/2,y+(h-img.naturalHeight*scale)/2,img.naturalWidth*scale,img.naturalHeight*scale);ctx.restore();}
function drawQR(ctx:CanvasRenderingContext2D,token:string,x:number,y:number,size:number){
 const q=QRCode.create(token,{errorCorrectionLevel:'M'}).modules,n=q.size,total=n+8,scale=Math.floor(size/total),outer=scale*total,startX=Math.round(x+(size-outer)/2),startY=Math.round(y+(size-outer)/2);ctx.fillStyle='#ffffff';ctx.fillRect(x,y,size,size);ctx.fillStyle='#000000';
 for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.get(r,c))ctx.fillRect(startX+(c+4)*scale,startY+(r+4)*scale,scale,scale);
}
export const samplePerson=(kind:Person['kind']):CardPerson=>({kind,name:kind==='student'?'Nama Siswa':kind==='teacher'?'Nama Guru':'Nama Karyawan',code:'0001234567',className:kind==='student'?'X Informatika':kind==='teacher'?'Guru Informatika':'Administrasi',qr:'',active:false,cardActive:false});
/** Same pixel renderer for live preview and PDF, at about 300 dpi. A sample is never a scannable QR. */
export async function renderCard(person:CardPerson,school:School,rawOptions:CardOptions,photo:string|null=null,sample=false):Promise<HTMLCanvasElement>{
 const options=normalizeDesign(rawOptions),style=cardStyles[options.style],accent=options.accent,ink=contrastText(accent);
 if(!sample&&!printable(person))throw Error('Kartu tidak aktif atau QR tidak valid.');
 const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas tidak tersedia.');
 ctx.fillStyle=style.paper;ctx.fillRect(0,0,W,H);ctx.fillStyle=accent;ctx.fillRect(0,0,W,204);
 if(options.style==='ceria'){ctx.fillStyle=ink;ctx.globalAlpha=.10;ctx.beginPath();ctx.arc(640,0,195,0,2*Math.PI);ctx.fill();ctx.globalAlpha=1;}
 if(options.style==='formal'){ctx.fillStyle=ink;ctx.globalAlpha=.24;ctx.fillRect(25,188,W-50,2);ctx.globalAlpha=1;}
 const logo=logoSrc(options.logo);
 if(logo){
  rounded(ctx,27,27,104,104,10,'#ffffff');const img=await imageFrom(logo);fitImage(ctx,img,34,34,90,90,false);
  fitted(ctx,school.name,149,32,462,3,36,23,700,ink,'left');
 }else fitted(ctx,school.name,W/2,30,W-56,3,36,23,700,ink);
 rounded(ctx,27,145,W-54,43,8,ink);
 fitted(ctx,cardTitle(person.kind),W/2,154,W-80,1,24,20,700,accent);
 const photoY=224,photoW=156,photoH=195,photoX=(W-photoW)/2;
 if(options.showPhoto){
  rounded(ctx,photoX-6,photoY-6,photoW+12,photoH+12,9,'#ffffff');
  if(photo){const img=await imageFrom(photo);fitImage(ctx,img,photoX,photoY,photoW,photoH,true);}
  else{rounded(ctx,photoX,photoY,photoW,photoH,5,'#e2e8f0');ctx.fillStyle='#96a4b7';ctx.beginPath();ctx.arc(W/2,photoY+66,33,0,2*Math.PI);ctx.fill();ctx.beginPath();ctx.arc(W/2,photoY+163,57,Math.PI,2*Math.PI);ctx.fill();ctx.fillRect(W/2-57,photoY+163,114,10);}
 }
 const nameY=options.showPhoto?438:266;
 const nameH=fitted(ctx,person.name,W/2,nameY,W-64,3,options.showPhoto?32:36,22,700,'#172538');
 let y=nameY+nameH+10;
 const codeLabel=person.kind==='student'?'NIS / ID SISWA':'ID PEGAWAI';
 fitted(ctx,codeLabel,W/2,y,W-60,1,18,16,600,'#56667a');
 y+=25;const codeH=fitted(ctx,person.code,W/2,y,W-64,2,24,18,700,'#172538');
 y+=codeH+8;if(options.showClass&&person.className)fitted(ctx,person.className,W/2,y,W-62,2,20,16,500,'#475569');
 const qrSize=options.showPhoto?246:302,qrY=options.showPhoto?708:569,qrX=(W-qrSize)/2;
 rounded(ctx,qrX-7,qrY-7,qrSize+14,qrSize+14,9,'#ffffff');
 if(sample){
  ctx.strokeStyle='#a7b2c1';ctx.setLineDash([9,7]);ctx.lineWidth=3;ctx.strokeRect(qrX+18,qrY+18,qrSize-36,qrSize-36);ctx.setLineDash([]);
  fitted(ctx,'CONTOH',W/2,qrY+qrSize/2-35,qrSize-32,1,28,18,700,'#526173');
  fitted(ctx,'QR TIDAK AKTIF',W/2,qrY+qrSize/2+4,qrSize-28,2,19,15,600,'#526173');
 }else drawQR(ctx,person.qr,qrX,qrY,qrSize);
 const footerY=H-43;
 ctx.fillStyle=accent;ctx.fillRect(0,footerY,W,43);
 fitted(ctx,'HadirYuk  ·  '+school.year,W/2,footerY+11,W-30,1,22,17,600,ink);
 return canvas;
}
export async function printCards(people:Person[],school:School,rawOptions:CardOptions,getPhoto?:(person:Person)=>Promise<string|null>){
 const options=normalizeDesign(rawOptions),rows=people.filter(printable);
 if(!rows.length)throw Error('Tidak ada kartu aktif untuk dicetak.');
 if(rows.length>200)throw Error('Cetak maksimal 200 kartu per proses. Pilih sebagian data terlebih dahulu.');
 const pdf=new jsPDF({unit:'mm',format:'a4',orientation:'portrait',compress:true}),positions=cardPositions(options,rows.length);
 let previousPage=0;
 for(let i=0;i<rows.length;i++){
  const p=rows[i],pos=positions[i];if(pos.page!==previousPage){pdf.addPage();previousPage=pos.page;}
  const photo=options.showPhoto&&getPhoto?await getPhoto(p):null;
  const canvas=await renderCard(p,school,options,photo);
  // PNG preserves sharp credentials; keep exact CR80 physical dimensions.
  pdf.addImage(canvas.toDataURL('image/png'),'PNG',pos.x,pos.y,pos.w,pos.h,undefined,'FAST');
  pdf.setDrawColor('#8291a3');pdf.setLineWidth(.12);pdf.rect(pos.x,pos.y,pos.w,pos.h);
  pdf.setLineDashPattern([1,1],0);pdf.rect(pos.x-.5,pos.y-.5,pos.w+1,pos.h+1);pdf.setLineDashPattern([],0);
  canvas.width=0;canvas.height=0;
 }
 pdf.save('HadirYuk-ID-Card-'+options.style+'-'+options.columns*3+'-A4.pdf');
 return {printed:rows.length,skipped:people.length-rows.length};
}
