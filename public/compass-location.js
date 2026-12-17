'use strict';
(()=>{
 const output=document.getElementById('coordinates'),start=document.getElementById('startLocation'),drop=document.getElementById('dropPin'),status=document.getElementById('pinStatus');
 let watch=null, map=null, centered=false;
 if(window.L){map=L.map('compassMap').setView([39.5,-98.35],4);L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(map);}
 else status.textContent='Map unavailable. Coordinates can still work.';
 function available(){if(!window.isSecureContext||!navigator.geolocation){output.textContent='Location unavailable on this device or connection.';return false;}return true;}
 function update(position){const lat=position.coords.latitude,lon=position.coords.longitude;if(!Number.isFinite(lat)||!Number.isFinite(lon)){output.textContent='Coordinates unavailable';return;}output.textContent='Latitude: '+lat.toFixed(6)+'°  Longitude: '+lon.toFixed(6)+'°';if(map&&!centered){map.setView([lat,lon],15);centered=true;}}
 function failure(error){output.textContent=error.code===1?'Location permission denied. Check Safari location access.':'Coordinates unavailable. Waiting for location…';if(error.code===1 && watch!==null){navigator.geolocation.clearWatch(watch);watch=null;}}
 start.addEventListener('click',()=>{if(!available()||watch!==null)return;output.textContent='Waiting for location…';watch=navigator.geolocation.watchPosition(update,failure,{enableHighAccuracy:true,maximumAge:0,timeout:20000});});
 drop.addEventListener('click',()=>{if(!available())return;if(!map){status.textContent='Map unavailable. Cannot drop a pin.';return;}status.textContent='Finding your current location…';navigator.geolocation.getCurrentPosition(position=>{const lat=position.coords.latitude,lon=position.coords.longitude;if(!Number.isFinite(lat)||!Number.isFinite(lon)){status.textContent='Cannot drop a pin: location unavailable.';return;}update(position);L.marker([lat,lon]).addTo(map);map.setView([lat,lon],15);status.textContent='Pin dropped at your current location.';},error=>{status.textContent=error.code===1?'Location permission denied. Check Safari location access.':'Cannot drop a pin: current location unavailable.';},{enableHighAccuracy:true,maximumAge:0,timeout:20000});});
})();
