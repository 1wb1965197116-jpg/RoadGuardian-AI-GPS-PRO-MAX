const CACHE="roadguardian-shell-v176";
const FILES=["/car-images/ferrari.png","/car-images/lamborghini.png","/car-images/porsche.png","/car-images/corvette.png","/car-images/mustang.png","/car-images/lamborghini-sian-fkp-37.png","/car-images/ford-gt.png","/car-images/maserati-mc20.png","/car-images/pagani-zonda-cinque.png","/car-images/bugatti-divo.png","/car-images/rimac-nevera.png","/car-images/mercedes-amg-one.png","/car-images/maserati.png","/car-images/bugatti-chiron.png","/car-images/laferrari.png","/car-images/rolls-royce-phantom.png","/car-images/mclaren-senna.png","/car-images/koenigsegg-agera-rs.png","/car-catalog.js?v=1","/street-view-everywhere-4.js","/all-map-choices-category-3.js","/nearby-categories-3.js","/smart-handoff-category-5.js","/destination-memory-4.js","/all-map-choices.js?v=organic-route-1","/shared-assistant.js?v=1","/compass-app-rows.js?v=3","/compass.css?v=5","/vendor/wmm2025.js","/compass.js?v=8","/compass-location.js?v=15","/compass-design.js?v=2","/styles.css","/styles.css?v=realistic-batch1","/app-satellite-home-2.js?v=realistic-batch1","/smart-handoff.js?v=gps-diagnostics-3","/top-weather.js","/sidebar.js","/floating-guardian.js","/nav-options.js","/online-street-view.js?v=1","/map-position.js?v=shared-3","/aerial-view-5.js","/aerial-sweep-8.js","/alcohol-arrival.js","/state-lines.js","/state-boundaries.json","/dashcam.js","/dashcam-loop.js","/dashcam-recovery.js","/ai-hub.js","/ai-hub.css","/manifest.webmanifest","/offline-app-notice.js?v=shared-3","/map-signals.js","/map-overlay.js","/vendor/leaflet.js","/vendor/leaflet.css","/vendor/images/marker-icon.png","/vendor/images/marker-icon-2x.png","/vendor/images/marker-shadow.png","/vendor/images/layers.png","/vendor/images/layers-2x.png","/styles.css?v=voice-control-1","/ai-hub.css?v=rg-20261203-fixes1","/explore-categories.js?v=2","/explore-waze.js?v=visible-2","/map-signals.js?v=2","/map-overlay.js?v=1","/nj-ticket-lookup.js","/dashcam-loop.js?v=rg-loop-1","/dashcam.js?v=assistant-embed-1","/ai-hub.js?v=quiet-errors-1","/permission-diagnostics.js?v=rg-permissions-1","/fixer-ai.js?v=rg-fixer-1","/translate.js?v=1","/sidebar-13.js","/nav-options.js?v=organic-route-1","/top-weather.js?v=days-2","/forecast-radar.js?v=4"];

self.addEventListener("install",event=>{
 event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(FILES);
  try{const shell=await fetch("/",{cache:"no-store",credentials:"same-origin"});if(shell.ok&&!shell.redirected)await cache.put("/",shell);}catch(e){}
  await self.skipWaiting();})());
});
self.addEventListener("activate",event=>{
 event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(key=>key.startsWith("roadguardian-shell-")&&key!==CACHE).map(key=>caches.delete(key)));await caches.delete("roadguardian-offline-jackson-v1");await self.clients.claim();})());
});
self.addEventListener("fetch",event=>{
 if(new URL(event.request.url).origin!==location.origin)return;
 if(event.request.method==="POST"&&new URL(event.request.url).pathname==="/api/access/logout"){event.respondWith((async()=>{const response=await fetch(event.request);if(response.ok)await (await caches.open(CACHE)).delete("/");return response;})());return;}
 if(event.request.method!=="GET")return;
 const requestURL=new URL(event.request.url);
 if(event.request.mode==="navigate"||requestURL.pathname==="/"){
  event.respondWith((async()=>{try{const response=await fetch(event.request,{cache:"no-store"}); if(requestURL.pathname==="/"||requestURL.pathname==="/index.html"){const cache=await caches.open(CACHE);if(response.ok&&!response.redirected)await cache.put("/",response.clone());else if(response.redirected||response.status===401||response.status===403)await cache.delete("/");} return response;}catch(error){if(requestURL.pathname==="/"||requestURL.pathname==="/index.html")return (await (await caches.open(CACHE)).match("/"))||Response.error();return Response.error();}})());
  return;
 }
 event.respondWith((async()=>{try{const fresh=await fetch(event.request,{cache:"no-cache"});if(fresh.ok){const cache=await caches.open(CACHE);cache.put(event.request,fresh.clone());}return fresh;}catch(error){return (await caches.match(event.request))||(await caches.match(requestURL.pathname))||Response.error();}})());
});
