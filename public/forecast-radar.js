"use strict";
(function(){
 const el=document.getElementById("forecastRadar"), status=document.getElementById("forecastRadarStatus"); if(!el||!status||!window.L)return;
 const map=L.map(el,{scrollWheelZoom:false,dragging:true,touchZoom:true,doubleClickZoom:true,boxZoom:false,keyboard:true,zoomControl:true}).setView([39,-98],3);
 const street=L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap contributors"}).addTo(map);if(typeof window!=='undefined'&&window.RoadGuardianSwitchMap)window.RoadGuardianSwitchMap.attach(map,street);
 const radar=L.tileLayer.wms("https://nowcoast.noaa.gov/geoserver/observations/weather_radar/wms",{layers:"conus_base_reflectivity_mosaic",format:"image/png",transparent:true,opacity:0.7,attribution:"NOAA nowCOAST"});
 let failed=false;radar.on("tileerror",()=>{if(failed)return;failed=true;map.removeLayer(radar);status.textContent="Radar unavailable. Showing the plain map. Source: NOAA nowCOAST.";});radar.addTo(map);
 let centered=false; if(navigator.geolocation)navigator.geolocation.watchPosition(p=>{if(!centered){map.setView([p.coords.latitude,p.coords.longitude],7);centered=true;}if(!failed)status.textContent="Radar: NOAA nowCOAST, continental US only. Radar may be delayed or unavailable.";},()=>{status.textContent="Allow location to center the map. Radar: NOAA nowCOAST; coverage is limited to the continental US.";},{maximumAge:60000,timeout:15000});
 const frame=document.getElementById("forecastRadarFrame"),expand=document.getElementById("expandRadar");if(frame&&expand)expand.addEventListener("click",()=>{const open=frame.classList.toggle("radar-expanded");expand.textContent=open?"↙ Restore weather map":"⛶ Enlarge weather map";expand.setAttribute("aria-expanded",String(open));requestAnimationFrame(()=>map.invalidateSize({pan:false}));});
 const toggle=document.getElementById("topWeatherToggle");if(toggle)toggle.addEventListener("click",()=>setTimeout(()=>map.invalidateSize(),0));
})();
