/* OpenStreetMap data is incomplete; these are not real-time signal states. */
(()=>{
 const status=document.getElementById('mapSignalStatus');if(!window.L||!map||!status)return;
 const layer=L.layerGroup().addTo(map);let seq=0,timer=null;
 async function refresh(){
  const ticket=++seq;layer.clearLayers();
  if(!navigator.onLine){status.textContent='Traffic signal and stop sign markers unavailable offline. Do not assume the road is clear.';return;}
  if(map.getZoom()<14){status.textContent='Zoom in to see mapped traffic signals and stop signs. Data may be incomplete.';return;}
  const b=map.getBounds(),box=[b.getSouth(),b.getWest(),b.getNorth(),b.getEast()].map(x=>Number(x).toFixed(6)).join(',');
  if(b.getEast()-b.getWest()>1||b.getNorth()-b.getSouth()>1){status.textContent='Zoom in to load mapped signals and stop signs.';return;}
  status.textContent='Loading mapped traffic signals and stop signs. Data may be incomplete.';
  try{
   const query='[out:json][timeout:20];(node["highway"="traffic_signals"]('+box+');node["highway"="stop"]('+box+'););out body;';
   const res=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'data='+encodeURIComponent(query)});if(!res.ok)throw Error('Lookup failed');const data=await res.json();if(ticket!==seq)return;if(!Array.isArray(data.elements))throw Error('Invalid map data');
   for(const item of data.elements){if(!Number.isFinite(item.lat)||!Number.isFinite(item.lon))continue;const signal=item.tags?.highway==='traffic_signals',stop=item.tags?.highway==='stop';if(!signal&&!stop)continue;const label=signal?'🚦 Signal':'🛑 Stop';L.marker([item.lat,item.lon],{icon:L.divIcon({className:'map-traffic-marker',html:label,iconSize:null}),interactive:false}).addTo(layer);}
   status.textContent=data.elements.length?'Mapped signals and stop signs from OpenStreetMap. Data may be incomplete or outdated; always obey the road.':'No signals or stop signs found in this view. OpenStreetMap may be incomplete.';
  }catch(e){if(ticket===seq)status.textContent='Signal and stop sign lookup unavailable. Data may be incomplete; watch the road.';}
 }
 function schedule(){++seq;layer.clearLayers();status.textContent='Updating map signs; data may be incomplete.';clearTimeout(timer);timer=setTimeout(refresh,900);}
 map.on('moveend zoomend',schedule);window.addEventListener('online',schedule);window.addEventListener('offline',schedule);schedule();
})();
