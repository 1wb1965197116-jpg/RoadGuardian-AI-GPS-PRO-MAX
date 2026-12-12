const CACHE="roadguardian-shell-v53";
const FILES=["/","/styles.css","/app.js","/nav-options.js","/alcohol-arrival.js","/state-lines.js","/state-boundaries.json","/dashcam.js","/dashcam-loop.js","/dashcam-recovery.js","/ai-hub.js","/ai-hub.css","/manifest.webmanifest","/nj-offline-map.js","/vendor/maplibre/maplibre-gl.js","/vendor/maplibre/maplibre-gl.css","/vendor/maplibre/pmtiles.js","/maps/font/Open%20Sans%20Regular/0-255.pbf","/maps/font/Open%20Sans%20Regular/256-511.pbf","/maps/font/Open%20Sans%20Regular/512-767.pbf","/maps/font/Open%20Sans%20Regular/768-1023.pbf","/offline-jackson.js","/map-signals.js","/map-overlay.js","/vendor/leaflet.js","/vendor/leaflet.css","/vendor/images/marker-icon.png","/vendor/images/marker-icon-2x.png","/vendor/images/marker-shadow.png","/vendor/images/layers.png","/vendor/images/layers-2x.png"];

self.addEventListener("install",event=>{
 event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(FILES);await self.skipWaiting();})());
});
self.addEventListener("activate",event=>{
 event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(key=>key.startsWith("roadguardian-shell-")&&key!==CACHE).map(key=>caches.delete(key)));await self.clients.claim();})());
});
self.addEventListener("fetch",event=>{
 if(event.request.method!=="GET"||new URL(event.request.url).origin!==location.origin)return;
 const requestURL=new URL(event.request.url);
 if(requestURL.pathname==="/offline/jackson-roads.json"||requestURL.pathname==="/maps/new-jersey.pmtiles"||requestURL.pathname==="/maps/new-jersey-search.gz")return;
 if(event.request.mode==="navigate"||requestURL.pathname==="/"){
  event.respondWith((async()=>{const cacheKey=requestURL.pathname==="/"?"/":requestURL.pathname;try{const fresh=await fetch(event.request,{cache:"no-store"});if(fresh.ok){const cache=await caches.open(CACHE);await cache.put(cacheKey,fresh.clone());}return fresh;}catch(error){return (await caches.match(cacheKey))||Response.error();}})());
  return;
 }
 event.respondWith((async()=>{try{const fresh=await fetch(event.request,{cache:"no-cache"});if(fresh.ok){const cache=await caches.open(CACHE);cache.put(event.request,fresh.clone());}return fresh;}catch(error){return (await caches.match(event.request))||(await caches.match(requestURL.pathname))||Response.error();}})());
});
