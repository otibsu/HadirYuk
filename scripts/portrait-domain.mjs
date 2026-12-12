// Validate JPEG envelope and SOF dimensions before saving. This is a structural check,
// not a complete image decoder. Only authorized admins can upload.
export function validPortrait(data){
 if(typeof data!=='string'||data.length>140000||!/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(data))return false;
 const b=Buffer.from(data,'base64');if(b.length>100*1024||b.length<100||b[0]!==255||b[1]!==216||b[b.length-2]!==255||b[b.length-1]!==217||b.toString('base64')!==data)return false;
 let pos=2;
 while(pos+4<b.length){if(b[pos++]!==255)return false;while(b[pos]===255)pos++;const marker=b[pos++];if(marker===0xda||marker===0xd9)return false;if(pos+2>b.length)return false;const len=b.readUInt16BE(pos);if(len<2||pos+len>b.length)return false;if([0xc0,0xc1,0xc2].includes(marker)){if(len<8||b[pos+2]!==8)return false;return b.readUInt16BE(pos+3)===450&&b.readUInt16BE(pos+5)===360&&[1,3].includes(b[pos+7]);}pos+=len;}
 return false;
}
