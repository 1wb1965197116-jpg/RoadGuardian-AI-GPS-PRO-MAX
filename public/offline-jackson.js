/* Jackson offline road-map experiment. The data cache is deliberately separate from the app shell. */
(()=>{
 const url='/offline/jackson-roads.json', cacheName='roadguardian-offline-jackson-v1';
 const status=document.getElementById('offlineStatus'), download=document.getElementById('offlineDownload'), show=document.getElementById('offlineShow');
 let layer, onlineLayers=[], labels=[]; const updateLabels=()=>labels.forEach(l=>map.getZoom()>=16?l.openTooltip():l.closeTooltip());
 if(!status||!download||!show)return;
 const set=t=>status.textContent=t;
 async function getSaved(){const c=await caches.open(cacheName);return c.match(url);}
 async function check(){try{set(await getSaved()?'Jackson test map saved on this device. Tap Show offline test map. Offline directions and search are not available.':'Jackson test map not downloaded yet.');}catch(e){set('On-device storage is unavailable: '+e.message);}}
 download.onclick=async()=>{
  download.disabled=true;set('Downloading Jackson test map. Keep this page open…');
  try{
   if(!navigator.onLine)throw Error('Connect to the internet first');
   const response=await fetch(url,{cache:'no-store'});if(!response.ok)throw Error('Download failed ('+response.status+')');
   const data=await response.clone().json();if(data.type!=='FeatureCollection'||!Array.isArray(data.features)||!data.features.length)throw Error('Map data is invalid');
   const c=await caches.open(cacheName);await c.put(url,response);if(!await c.match(url))throw Error('Map was not saved');
   set('Jackson test map saved on this device. Tap Show offline test map. Offline directions and search are not available.');
  }catch(e){set('Map download did not finish: '+e.message);}finally{download.disabled=false;}
 };
 show.onclick=async()=>{
  try{
   if(!window.L||!map)throw Error('Map library unavailable. Open the app online first');
   const response=await getSaved();if(!response)throw Error('Download the Jackson test map while online first');
   const data=await response.json();
   if(layer)map.removeLayer(layer);
   if(!onlineLayers.length)map.eachLayer(x=>{if(x instanceof L.TileLayer)onlineLayers.push(x);});onlineLayers.forEach(x=>map.removeLayer(x));labels=[];
   layer=L.geoJSON(data,{style:f=>({color:['motorway','trunk','primary'].includes(f.properties.highway)?'#c57b1b':'#627783',weight:['motorway','trunk','primary'].includes(f.properties.highway)?3:2}),onEachFeature:(f,l)=>{if(f.properties.name){const text=document.createElement('span');text.textContent=f.properties.name;l.bindTooltip(text,{permanent:true,direction:'center',className:'offline-road-label'});labels.push(l);}}}).addTo(map);
   map.setView([40.10,-74.34],14);updateLabels();map.off('zoomend',updateLabels);map.on('zoomend',updateLabels);set('Showing saved Jackson-area roads. Zoom in for street names. Offline search and directions do not work yet. Other areas are not included.');
  }catch(e){set('Cannot show the test map: '+e.message);}
 };
 document.getElementById('offlineOnline').onclick=()=>{if(layer){map.removeLayer(layer);layer=null;}map.off('zoomend',updateLabels);onlineLayers.forEach(x=>x.addTo(map));onlineLayers=[];set('Online map restored. Online tiles require an internet connection.');};
 check();
})();
