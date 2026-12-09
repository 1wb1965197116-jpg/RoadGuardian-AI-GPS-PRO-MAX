const CACHE="roadguardian-shell-v27";
const FILES=["/offline-chunks.js","/vendor/noble/sha2.js","/vendor/noble/_md.js","/vendor/noble/_u64.js","/vendor/noble/utils.js","/offline-areas.js","/offline-areas.json","/vendor/protomaps/pmtiles.js","/vendor/protomaps/protomaps-leaflet.js","/","/styles.css","/app.js?v=rg-20261203-voice-destination1","/alcohol-arrival.js","/dashcam.js?v=rg-20261203-fixes1","/dashcam-recovery.js?v=rg-20261203-recovery1","/ai-hub.js?v=rg-20261203-fixes1","/ai-hub.css","/manifest.webmanifest","/nj-ticket-lookup.js","/vendor/leaflet/leaflet.js","/vendor/leaflet/leaflet.css","/vendor/leaflet/images/marker-icon.png","/vendor/leaflet/images/marker-icon-2x.png","/vendor/leaflet/images/marker-shadow.png","/vendor/leaflet/images/layers.png","/vendor/leaflet/images/layers-2x.png"];
self.addEventListener("install",event=>{
 event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(FILES);await self.skipWaiting();})());
});
self.addEventListener("activate",event=>{
 event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(key=>key.startsWith("roadguardian-shell-")&&key!==CACHE).map(key=>caches.delete(key)));await self.clients.claim();})());
});
self.addEventListener("fetch",event=>{
 if(event.request.method!=="GET"||new URL(event.request.url).origin!==location.origin||new URL(event.request.url).pathname.startsWith("/api/offline-area/"))return;
 const requestURL=new URL(event.request.url);
 if(event.request.mode==="navigate"||requestURL.pathname==="/"){
  event.respondWith((async()=>{try{const fresh=await fetch(event.request,{cache:"no-store"});const cache=await caches.open(CACHE);cache.put("/",fresh.clone());return fresh;}catch(error){return (await caches.match("/"))||Response.error();}})());
  return;
 }
 event.respondWith((async()=>{try{const fresh=await fetch(event.request,{cache:"no-cache"});if(fresh.ok){const cache=await caches.open(CACHE);cache.put(event.request,fresh.clone());}return fresh;}catch(error){return (await caches.match(event.request))||Response.error();}})());
});
