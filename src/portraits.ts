import {doc,getDocFromServer} from './data';
import {db} from './supabase';
export async function compressPortrait(file:File){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)throw Error('Gunakan JPG, PNG, atau WebP maksimal 8 MB');
 const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>32000000)throw Error('Dimensi foto terlalu besar');const canvas=document.createElement('canvas');canvas.width=360;canvas.height=450;const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas tidak tersedia');ctx.fillStyle='#fff';ctx.fillRect(0,0,360,450);const scale=Math.max(360/img.naturalWidth,450/img.naturalHeight),w=img.naturalWidth*scale,h=img.naturalHeight*scale;ctx.drawImage(img,(360-w)/2,(450-h)/2,w,h);for(const quality of [.86,.72,.55,.4]){const jpeg=canvas.toDataURL('image/jpeg',quality).split(',')[1];if(jpeg.length<=136500)return jpeg;}throw Error('Foto terlalu besar setelah kompresi');}finally{URL.revokeObjectURL(url)}
}
export async function getPortrait(schoolId:string,personId:string){const s=await getDocFromServer(doc(db,'schools',schoolId,'portraits',personId));const jpeg=s.data()?.jpeg;return typeof jpeg==='string'?`data:image/jpeg;base64,${jpeg}`:null;}
