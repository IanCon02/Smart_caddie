// App offline halten; angesehene Kartenkacheln merken, damit der Platz auch bei schlechtem Netz da ist.
const APP='caddie-app-21',TILES='caddie-tiles-1';
const FILES=['./','index.html','app.js','platz.js','gruen.js','swing.js','sound.js','manifest.webmanifest','icon.png','img/hetzenhof.jpg','img/haghof.jpg','lib/maplibre-gl.js','lib/maplibre-gl.css','lib/barlow-condensed-latin-600-normal.woff2','lib/barlow-condensed-latin-700-normal.woff2','lib/barlow-latin-400-normal.woff2','lib/barlow-latin-600-normal.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(APP).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==APP&&x!==TILES).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request; if(r.method!=='GET')return; const u=new URL(r.url);
  if(u.pathname.endsWith('/version.json'))return;
  if(u.origin===location.origin){ // erst Netz, damit Updates ankommen, sonst Speicher
    e.respondWith(fetch(r.url,{cache:'no-cache'}).then(x=>{if(x.ok){const c=x.clone();caches.open(APP).then(k=>k.put(r,c))}return x}).catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||caches.match('index.html'))));
  }else if(/arcgisonline|lgl-bw|elevation-tiles/.test(u.host+u.pathname)){
    e.respondWith(caches.open(TILES).then(c=>c.match(r).then(m=>m||fetch(r).then(x=>{if(x.ok)c.put(r,x.clone());return x}))));
  }
});
