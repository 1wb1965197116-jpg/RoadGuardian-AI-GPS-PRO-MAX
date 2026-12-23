const CACHE="roadguardian-shell-v113";
const FILES=["/","/compass.html","/compass-app-rows.js?v=3","/compass.css?v=5","/vendor/wmm2025.js","/compass.js?v=8","/compass-location.js?v=15","/compass-design.js?v=2","/styles.css","/app.js?v=shared-gps-2","/top-weather.js","/sidebar.js","/floating-guardian.js","/nav-options.js","/online-street-view.js?v=1","/map-position.js?v=shared-3","/aerial-view.js?v=visible-3","/aerial-sweep.js?v=5","/alcohol-arrival.js","/state-lines.js","/state-boundaries.json","/dashcam.js","/dashcam-loop.js","/dashcam-recovery.js","/ai-hub.js","/ai-hub.css","/manifest.webmanifest","/offline-app-notice.js?v=shared-3","/map-signals.js","/map-overlay.js","/vendor/leaflet.js","/vendor/leaflet.css","/vendor/images/marker-icon.png","/vendor/images/marker-icon-2x.png","/vendor/images/marker-shadow.png","/vendor/images/layers.png","/vendor/images/layers-2x.png"];

self.addEventListener("install",event=>{
 event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(FILES);await self.skipWaiting();})());
});
self.addEventListener("activate",event=>{
 event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(key=>key.startsWith("roadguardian-shell-")&&key!==CACHE).map(key=>caches.delete(key)));await caches.delete("roadguardian-offline-jackson-v1");await self.clients.claim();})());
});
self.addEventListener("fetch",event=>{
 if(event.request.method!=="GET"||new URL(event.request.url).origin!==location.origin)return;
 const requestURL=new URL(event.request.url);
 if(event.request.mode==="navigate"||requestURL.pathname==="/"){
  event.respondWith((async()=>{const cacheKey=requestURL.pathname==="/"?"/":requestURL.pathname;try{const fresh=await fetch(event.request,{cache:"no-store"});if(fresh.ok){const cache=await caches.open(CACHE);await cache.put(cacheKey,fresh.clone());}return fresh;}catch(error){return (await caches.match(cacheKey))||Response.error();}})());
  return;
 }
 event.respondWith((async()=>{try{const fresh=await fetch(event.request,{cache:"no-cache"});if(fresh.ok){const cache=await caches.open(CACHE);cache.put(event.request,fresh.clone());}return fresh;}catch(error){return (await caches.match(event.request))||(await caches.match(requestURL.pathname))||Response.error();}})());
});
