// Both Vite and the generated PWA shell must use the same deployment prefix.
export function normalizeBase(value='/') {
  const path=String(value??'').trim();
  if(!path||path==='/')return '/';
  const clean=path.replace(/^\/+|\/+$/g,'');
  if(!clean||!clean.split('/').every(segment=>/^[A-Za-z0-9._-]+$/.test(segment)&&segment!=='.'&&segment!=='..'))throw new Error('HADIRYUK_BASE_PATH tidak valid. Gunakan / atau /NamaRepository/.');
  return '/'+clean+'/';
}
export function withBase(base,relative=''){
  return normalizeBase(base)+String(relative).replace(/^\/+/,'');
}
