'use strict';
(()=>{
 const button=document.getElementById('onlineStreetView'),input=document.getElementById('wazeDestination'),results=document.getElementById('onlineStreetViewResults');let version=0;
 function valid(lat,lon){return lat!==null&&lon!==null&&String(lat).trim()!==''&&String(lon).trim()!==''&&Number.isFinite(Number(lat))&&Number.isFinite(Number(lon))&&Math.abs(Number(lat))<=90&&Math.abs(Number(lon))<=180;}
 function show(places){results.replaceChildren();let count=0;for(const p of places){if(!valid(p.lat,p.lon)||!p.display_name)continue;const link=document.createElement('a');link.href='https://www.google.com/maps/@?api=1&map_action=pano&viewpoint='+encodeURIComponent(Number(p.lat)+','+Number(p.lon));link.textContent='Open Street View: '+p.display_name;link.target='_blank';link.rel='noopener noreferrer';link.style.display='block';results.appendChild(link);count++;}if(!count)results.textContent='No location found. Check the address and try again.';}
 input.addEventListener('input',()=>{version++;results.replaceChildren();});
 button.addEventListener('click',async()=>{const q=input.value.trim(),v=++version;results.textContent=q?'Finding destination…':'Finding current location…';if(q){try{const places=await findDestinations(q);if(v!==version)return;show(places);}catch(e){if(v===version)results.textContent='Destination search failed. Check the address and your internet connection.';}return;}
 if(!window.isSecureContext||!navigator.geolocation){results.textContent='Current location unavailable. Check location permissions.';return;}
 navigator.geolocation.getCurrentPosition(p=>{if(v!==version)return;show([{lat:p.coords.latitude,lon:p.coords.longitude,display_name:'current location'}]);},error=>{if(v===version)results.textContent=error.code===1?'Location permission denied. Check location settings.':'Current location unavailable. Try again.';},{enableHighAccuracy:true,maximumAge:0,timeout:20000});
 });
})();
