const CACHE="roadguardian-shell-v25";
const FILES=["/","/styles.css","/app.js","/alcohol-arrival.js","/state-lines.js","/state-boundaries.json","/dashcam.js","/dashcam-recovery.js","/ai-hub.js","/ai-hub.css","/manifest.webmanifest"];
self.addEventListener("install",event=>{
 event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(FILES);await self.skipWaiting();})());
});
self.addEventListener("activate",event=>{
 event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(key=>key.startsWith("roadguardian-shell-")&&key!==CACHE).map(key=>caches.delete(key)));await self.clients.claim();})());
});
self.addEventListener("fetch",event=>{
 if(event.request.method!=="GET"||new URL(event.request.url).origin!==location.origin)return;
 const requestURL=new URL(event.request.url);
 if(event.request.mode==="navigate"||requestURL.pathname==="/"){
  event.respondWith((async()=>{try{const fresh=await fetch(event.request,{cache:"no-store"});const cache=await caches.open(CACHE);cache.put("/",fresh.clone());return fresh;}catch(error){return (await caches.match("/"))||Response.error();}})());
  return;
 }
 event.respondWith((async()=>{try{const fresh=await fetch(event.request,{cache:"no-cache"});if(fresh.ok){const cache=await caches.open(CACHE);cache.put(event.request,fresh.clone());}return fresh;}catch(error){return (await caches.match(event.request))||Response.error();}})());
});
