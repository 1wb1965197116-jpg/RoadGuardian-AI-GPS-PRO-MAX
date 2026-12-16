/* Optional Jackson road extract; separate storage survives shell upgrades. */
(()=>{
 const url='/offline/jackson-roads.json', cacheName='roadguardian-offline-jackson-v1';
 const status=document.getElementById('offlineStatus'), download=document.getElementById('offlineDownload'), toggle=document.getElementById('offlineMode');
 if(!status||!download||!toggle)return;
 const region=document.getElementById('offlineRegion'), picker=document.getElementById('offlineMapSection'), details=document.getElementById('jacksonControls'), availability=document.getElementById('offlineRegionAvailability');
 function updateRegion(){details.hidden=false;availability.textContent=region.value==='jackson'?'Jackson test area is stored on this device.':'No areas are stored on this device yet.';}
 async function updateStored(){const saved=await getSaved();region.replaceChildren();const option=document.createElement('option');option.value=saved?'jackson':'';option.textContent=saved?'Jackson test area, NJ':'No areas downloaded yet';region.appendChild(option);updateRegion();}

 document.getElementById('closeOfflineRegions').onclick=()=>{picker.hidden=true;document.getElementById('openOfflineRegions').focus();};
 region.onchange=updateRegion;updateRegion();
 let layer=null, onlineLayers=[], labels=[], automatic=false, operation=0;
 const set=t=>status.textContent=t;
 const updateLabels=()=>labels.forEach(l=>map.getZoom()>=16?l.openTooltip():l.closeTooltip());
 async function getSaved(){const c=await caches.open(cacheName);return c.match(url);}
 async function showOffline(isAutomatic){
  const seq=++operation;
  try{
   if(!window.L||!map)throw Error('Map library unavailable. Open the app online first');
   const response=await getSaved();if(!response)throw Error('Download the Jackson test map while online first');
   const data=await response.json();if(seq!==operation)return;
   if(layer)map.removeLayer(layer);
   if(!onlineLayers.length)map.eachLayer(x=>{if(x instanceof L.TileLayer)onlineLayers.push(x);});
   onlineLayers.forEach(x=>map.removeLayer(x));labels=[];
   layer=L.geoJSON(data,{style:f=>({color:['motorway','trunk','primary'].includes(f.properties.highway)?'#c57b1b':'#627783',weight:['motorway','trunk','primary'].includes(f.properties.highway)?3:2}),onEachFeature:(f,l)=>{if(f.properties.name){const text=document.createElement('span');text.textContent=f.properties.name;l.bindTooltip(text,{permanent:true,direction:'center',className:'offline-road-label'});labels.push(l);}}}).addTo(map);
   updateLabels();map.off('zoomend',updateLabels);map.on('zoomend',updateLabels);
   automatic=isAutomatic;toggle.checked=true;
   set((isAutomatic?'Connection lost. Automatically showing':'Showing')+' saved Jackson-area roads. Zoom in for street names. Offline search and directions do not work yet; other areas are not included.');
  }catch(e){if(seq===operation){toggle.checked=false;set('Cannot show the offline map: '+e.message);}}
 }
 function showOnline(){++operation;if(layer){map.removeLayer(layer);layer=null;}map.off('zoomend',updateLabels);onlineLayers.forEach(x=>x.addTo(map));onlineLayers=[];automatic=false;toggle.checked=false;set('Online map restored. Online tiles require an internet connection.');}
 toggle.onchange=()=>{if(toggle.checked)showOffline(false);else showOnline();};
 download.onclick=async()=>{
  download.disabled=true;set('Downloading Jackson test map. Keep this page open…');
  try{
   if(!navigator.onLine)throw Error('Connect to the internet first');
   const response=await fetch(url,{cache:'no-store'});if(!response.ok)throw Error('Download failed ('+response.status+')');
   const data=await response.clone().json();if(data.type!=='FeatureCollection'||!Array.isArray(data.features)||!data.features.length)throw Error('Map data is invalid');
   const c=await caches.open(cacheName);await c.put(url,response);if(!await c.match(url))throw Error('Map was not saved');await updateStored();
   set('Jackson test map saved on this device. Turn on Offline map mode to see it, or it will appear if the device loses connection. Offline directions and search are not available.');
  }catch(e){set('Map download did not finish: '+e.message);}finally{download.disabled=false;}
 };
 const notice=document.getElementById('offlineAppNotice');function updateConnection(){if(notice)notice.textContent=navigator.onLine?'Organic Maps needs to be installed, with maps downloaded before going offline.':'You are offline. Tap Organic Maps · Offline map to open your downloaded maps.';} window.addEventListener('offline',updateConnection);window.addEventListener('online',updateConnection);updateConnection();
 window.addEventListener('online',()=>{if(automatic)showOnline();});
 (async()=>{try{const saved=await getSaved();await updateStored();if(!navigator.onLine){set('Offline. Use Organic Maps for downloaded maps.');return;}set(saved?'Jackson test map saved on this device. Turn on Offline map mode to see it. Offline directions and search are not available.':'Jackson test map not downloaded yet.');}catch(e){set('On-device storage is unavailable: '+e.message);}})();
})();
