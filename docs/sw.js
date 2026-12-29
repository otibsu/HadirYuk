
const root=self.registration.scope
const prefix='racik-'+new URL(root).pathname+'@'
const name=prefix+'e7404ba1e92c'
const assets=["./NOTICE.txt","./app.webmanifest","./art/bag.webp","./art/bamboo.webp","./art/beach.webp","./art/burger.webp","./art/coffee.webp","./art/desk.webp","./art/fashion.webp","./art/frame.webp","./art/music.webp","./art/perfume.webp","./art/podcast.webp","./art/serum.webp","./art/shoes.webp","./assets/diffusers-Bw3GGEC7.js","./assets/esm-CP8kYoFM.js","./assets/frame-DMLWB3or.webp","./assets/index-2ePnQAc1.js","./assets/index-Dzz8WhHu.css","./assets/mediabunny-aac-encoder-hpGWo3EA.js","./assets/plus-jakarta-sans-extra-wght-normal-BRlk4pgH.woff2","./assets/plus-jakarta-sans-latin-ext-wght-normal-lDTdmkD6.woff2","./assets/plus-jakarta-sans-latin-wght-normal-CR8a237g.woff2","./assets/plus-jakarta-sans-vietnamese-wght-normal-BHK7hIBp.woff2","./assets/runtime-Dr1mXxZn.js","./assets/src-CXvTuPEW.js","./assets/wllama-CHEUwslq.js","./assets/wllama-CKI8169O.js","./assets/wllama-DS1xX3jb.wasm","./assets/wllama-PiaDxA9P.wasm","./demo/jeruk.mp3","./demo/racik-0.mp4","./demo/racik-1.mp4","./demo/racik-2.mp4","./favicon.svg","./icon-192.png","./icon-512.png","./index.html","./speech-worker.js"]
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
