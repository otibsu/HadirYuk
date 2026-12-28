import {MAX_LOGO_LENGTH,validLogo} from './card-design.mjs';
// Local decode/re-encode strips metadata and remote references; only a small square PNG is uploaded.
export async function compressSchoolLogo(file:File):Promise<string>{
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5*1024*1024)throw Error('Gunakan PNG, JPG atau WebP maksimal 5 MB.');
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();img.src=url;await img.decode();
  if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>16000000)throw Error('Dimensi logo terlalu besar.');
  for(const size of [192,160,128,96]){
   const canvas=document.createElement('canvas');canvas.width=size;canvas.height=size;
   const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas tidak tersedia.');
   const scale=Math.min((size-6)/img.naturalWidth,(size-6)/img.naturalHeight),w=img.naturalWidth*scale,h=img.naturalHeight*scale;
   ctx.drawImage(img,(size-w)/2,(size-h)/2,w,h);
   const png=canvas.toDataURL('image/png').split(',')[1];
   if(png.length<=MAX_LOGO_LENGTH&&validLogo(png))return png;
  }
  throw Error('Logo terlalu besar setelah kompresi. Gunakan gambar yang lebih sederhana.');
 }finally{URL.revokeObjectURL(url)}
}
