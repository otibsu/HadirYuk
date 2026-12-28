// Pure, shared card options for preview, PDF generation and server payload.
export const cardStyles={
 modern:{name:'Modern',accent:'#184c92',paper:'#f3f6fb'},
 ceria:{name:'Ceria',accent:'#0f766e',paper:'#eef9f5'},
 formal:{name:'Formal',accent:'#334155',paper:'#f7f8fa'}
};
export const CARD_WIDTH=53.98, CARD_HEIGHT=85.60;
export const PIXEL_WIDTH=640, PIXEL_HEIGHT=1015;
export const MAX_LOGO_LENGTH=80000;
export const own=(value,key)=>Object.prototype.hasOwnProperty.call(value,key);
export const validAccent=(value)=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);
export const validLogo=(value)=>typeof value==='string'&&value.length>0&&value.length<=MAX_LOGO_LENGTH&&value.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(value)&&value.startsWith('iVBORw0KGgo');
export function normalizeDesign(value){
 const x=value&&typeof value==='object'&&!Array.isArray(value)?value:{};
 const style=typeof x.style==='string'&&own(cardStyles,x.style)?x.style:'modern';
 return {style,accent:validAccent(x.accent)?x.accent.toLowerCase():cardStyles[style].accent,logo:validLogo(x.logo)?x.logo:null,columns:x.columns===2?2:3,gap:Number.isInteger(x.gap)&&x.gap>=2&&x.gap<=8?x.gap:4,showPhoto:x.showPhoto!==false,showClass:x.showClass!==false};
}
export function designEqual(a,b){return JSON.stringify(normalizeDesign(a))===JSON.stringify(normalizeDesign(b))}
export function logoSrc(value){return validLogo(value)?'data:image/png;base64,'+value:undefined}
export function cardTitle(kind){return kind==='student'?'KARTU PELAJAR':kind==='teacher'?'KARTU GURU':'KARTU KARYAWAN'}
export function contrastText(color){
 const rgb=(validAccent(color)?color:'#184c92').match(/[0-9a-f]{2}/gi).map(x=>parseInt(x,16)/255);
 const [r,g,b]=rgb.map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 return (.2126*r+.7152*g+.0722*b)>.179?'#101828':'#ffffff';
}
export function cardPositions(options,count){
 const {columns,gap}=normalizeDesign(options),perPage=columns*3;
 const x0=(210-columns*CARD_WIDTH-(columns-1)*gap)/2,y0=(297-3*CARD_HEIGHT-2*gap)/2;
 return Array.from({length:Math.max(0,Math.floor(count))},(_,i)=>({page:Math.floor(i/perPage),x:x0+(i%columns)*(CARD_WIDTH+gap),y:y0+Math.floor((i%perPage)/columns)*(CARD_HEIGHT+gap),w:CARD_WIDTH,h:CARD_HEIGHT}));
}
export function printable(person){return Boolean(person?.active&&person?.cardActive&&typeof person.qr==='string'&&/^HY1\.[A-Za-z0-9_-]{32}$/.test(person.qr))}
