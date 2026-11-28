// Never cache a player's session, payment status or mutable API response.
const CACHE='blitz-static-v3';
const PRACTICE='/downloads/BlitzSim-training.html';
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.add(PRACTICE)).catch(()=>{}));self.skipWaiting();});
self.addEventListener('activate',e=>e.waitUntil(Promise.all([caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('wot-blitz-')||k.startsWith('blitz-static-')&&k!==CACHE).map(k=>caches.delete(k)))),self.clients.claim()])));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==self.location.origin||u.pathname.startsWith('/api/')||u.searchParams.has('_rsc'))return;
 if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(async()=>await caches.match(PRACTICE)||Response.error()));return;}
 if(!/^\/(?:_next\/static|tanks|images|cosmetics|containers|fonts)\//.test(u.pathname))return;
 e.respondWith((async()=>{const cache=await caches.open(CACHE);const hit=await cache.match(e.request);if(hit)return hit;const r=await fetch(e.request);if(r.ok)await cache.put(e.request,r.clone());return r;})());
});
