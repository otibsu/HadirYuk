import {createHmac,timingSafeEqual} from 'node:crypto';
export const MAX_ATTEMPTS=3, MAX_AGE_MS=30*60*1000;
export const enabledFor=(school,mode)=>school.waEnabled===true&&['both',mode].includes(school.waMode||'both');
export const retryDelay=attempt=>Math.min(300,60*2**Math.max(0,attempt-1))*1000;
export const responseStatus=(http,body,attempt)=>{
 if(http>=200&&http<300&&typeof body?.messages?.[0]?.id==='string')return 'accepted';
 if(http===429&&body?.error&& !body?.messages?.length)return attempt<MAX_ATTEMPTS?'retry':'failed';
 if(http>=400&&http<500&&http!==408&&http!==429&&body?.error&&!body?.messages?.length)return 'failed';
 return 'unknown';
};
export const verifySignature=(raw,header,secret)=>{
 if(!Buffer.isBuffer(raw)||typeof header!=='string'||!/^sha256=[a-f0-9]{64}$/i.test(header)||!secret||secret==='DISABLED')return false;
 return timingSafeEqual(Buffer.from(header.slice(7),'hex'),createHmac('sha256',secret).update(raw).digest());
};
export const statusAfter=(old,incoming)=>{
 const rank={accepted:1,sent:2,delivered:3,read:4};
 if(!['sent','delivered','read','failed'].includes(incoming))return old;
 if(old==='read'||old==='delivered')return (rank[incoming]||0)>rank[old]?incoming:old;
 if(old==='failed'&&incoming==='sent')return old;
 if(incoming==='failed')return ['sending','unknown','accepted','sent','failed'].includes(old)?'failed':old;
 if(['sending','unknown','accepted','sent','failed'].includes(old))return (rank[incoming]||0)>(rank[old]||0)?incoming:old;
 return old;
};
export const safeCallback=(id,attempt)=>`hy3:${id}:${attempt}`;
export function parseCallback(value){const m=typeof value==='string'&&/^hy3:([a-f0-9]{64}):([1-3])$/.exec(value);return m?{id:m[1],attempt:Number(m[2])}:null;}
