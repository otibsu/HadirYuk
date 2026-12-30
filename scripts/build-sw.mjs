// Generate a version-specific shell manifest after Vite finishes. No user data.
import {readdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {normalizeBase,withBase} from '../src/deployment-path.mjs';
const base=normalizeBase(process.env.HADIRYUK_BASE_PATH);
const root=process.argv[2]||'dist';
async function list(dir){const items=await readdir(join(root,dir),{withFileTypes:true});return (await Promise.all(items.map(x=>x.isDirectory()?list(join(dir,x.name)):[join(dir,x.name)]))).flat()}
const files=(await list('assets')).filter(x=>!x.endsWith('.map')).sort();
const shell=['index.html','manifest.webmanifest','icons/logo.svg','icons/logo-192.png','icons/logo-512.png',...files];
const hash=createHash('sha256').update(base);for(const file of shell){hash.update(file);hash.update(await readFile(join(root,file)))}
const path=join(root,'sw.js');const source=await readFile(path,'utf8');
if(!source.includes('/* BUILD_MANIFEST */ null'))throw Error('Template Service Worker tidak sesuai. Jalankan vite build terlebih dahulu.');
await writeFile(path,source.replace('/* BUILD_MANIFEST */ null',JSON.stringify({id:hash.update(source).digest('hex').slice(0,20),base,files:shell.map(x=>withBase(base,x.replaceAll('\\','/')))}))); 
