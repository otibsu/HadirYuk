import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
const paths = readdirSync('./docs', { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name !== 'sw.js' && !f.parentPath.endsWith('ucapan'))
  .map((f) => f.parentPath.replaceAll('\\', '/').replace(/^.*?docs/, '') + '/' + f.name)
  .map((s) => '.' + s)
const hash = createHash('sha256')
for (const file of paths.sort()) hash.update(file).update(readFileSync('docs/' + file))
const version = hash.digest('hex').slice(0, 12)
writeFileSync(
  'docs/sw.js',
  `
const root=self.registration.scope
const prefix='racik-'+new URL(root).pathname+'@'
const name=prefix+'${version}'
const assets=${JSON.stringify(paths)}
const known=new Set(assets.map(file=>new URL(file,root).href))
self.addEventListener('install',e=>e.waitUntil(caches.open(name).then(c=>c.addAll(assets.filter(x=>!x.endsWith('.wasm')&&!x.includes('/demo/')&&!x.includes('mediabunny-aac-encoder'))))))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(names=>Promise.all(names.filter(k=>k!==name&&k.startsWith(prefix)).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(root))return
 const url=new URL(e.request.url)
 url.search=''
 if(url.href===root)url.pathname+='index.html'
 if(!known.has(url.href))return
 if(e.request.headers.has('range'))return
 e.respondWith(caches.open(name).then(async c=>{
   const saved=await c.match(url.href)
   if(saved)return saved
   const res=await fetch(e.request)
   if(res.ok&&res.status===200)await c.put(url.href,res.clone()).catch(()=>{})
   return res
 }))
})
`,
)
// Aset transkripsi besar hanya dimuat saat pengguna menyetujui penggunaan Whisper.
import { voiceAssets } from './voice-assets.mjs'
voiceAssets('docs')
