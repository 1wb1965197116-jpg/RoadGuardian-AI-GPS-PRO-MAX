'use strict';
const cruiseStatus=document.getElementById('cruiseStatus'),cruiseResults=document.getElementById('cruiseResults');
let cruiseLayer=null,cruiseAnimation=null,cruiseSerial=0,playCruise=null;
document.getElementById('playCruise').onclick=()=>playCruise?.();
document.getElementById('addCruiseStop').onclick=()=>{const input=document.getElementById('cruiseNext'),list=document.getElementById('cruiseStops'),value=input.value.trim();if(!value)return;list.value+=(list.value.trim()?'\n':'')+value;input.value='';};
document.getElementById('drawCruise').onclick=async()=>{
 const serial=++cruiseSerial,ship=document.getElementById('cruiseShip').value.trim(),departure=document.getElementById('cruiseDeparture').value.trim(),stops=document.getElementById('cruiseStops').value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 if(cruiseAnimation!==null)cancelAnimationFrame(cruiseAnimation);cruiseAnimation=null;playCruise=null;document.getElementById('playCruise').disabled=true;if(cruiseLayer)map.removeLayer(cruiseLayer);cruiseLayer=null;cruiseResults.replaceChildren();
 if(!ship||!departure||!stops.length){cruiseStatus.textContent='Enter a ship name, departure port and at least one stop.';return;}
 const names=[departure,...stops];if(names.length>25){cruiseStatus.textContent='Please enter no more than 25 ports.';return;}
 cruiseStatus.textContent='Finding your supplied ports…';const found=[],cache=new Map();let lastRequest=0;
 for(const name of names){let result=cache.get(name.toLowerCase());
  if(!result){try{const wait=Math.max(0,1100-(Date.now()-lastRequest));if(wait)await new Promise(resolve=>setTimeout(resolve,wait));if(serial!==cruiseSerial)return;lastRequest=Date.now();const response=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&q='+encodeURIComponent(name),{signal:AbortSignal.timeout(12000)});if(!response.ok)throw Error();const matches=await response.json(),p=matches[0],lat=Number(p?.lat),lon=Number(p?.lon);if(!p||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180||(/\bupper\s+carlton\b/i.test(name)&&(!/\bupper\s+carlton\b/i.test(p.display_name||'')||/\blower\s+carlton\b/i.test(p.display_name||''))))throw Error();result={lat,lon,label:p.display_name};cache.set(name.toLowerCase(),result);}catch{result={error:true};}}
  if(serial!==cruiseSerial)return;found.push({name,...result});const li=document.createElement('li');li.textContent=name+': '+(result.error?'Could not find this port. Try a more specific name.':result.label);cruiseResults.append(li);
 }
 const valid=found.filter(p=>!p.error);cruiseLayer=L.layerGroup().addTo(map);valid.forEach(p=>L.marker([p.lat,p.lon]).addTo(cruiseLayer).bindPopup(document.createTextNode(p.name+' — '+p.label)));
 const legs=[];for(let i=1;i<found.length;i++)if(!found[i-1].error&&!found[i].error)legs.push([[found[i-1].lat,found[i-1].lon],[found[i].lat,found[i].lon]]);
 legs.forEach(leg=>L.polyline(leg,{color:'#f8a625',weight:4}).addTo(cruiseLayer));
 if(valid.length)map.fitBounds(L.latLngBounds(valid.map(p=>[p.lat,p.lon])),{padding:[30,30],maxZoom:12});
 const failed=found.filter(p=>p.error).map(p=>p.name),warning=failed.length?' Could not find: '+failed.join(', ')+'. Missing legs are not drawn.':'';
 if(!legs.length){cruiseStatus.textContent='No complete leg to animate. '+(warning||'Check the ports.');return;}
 if(failed.length){cruiseStatus.textContent='Ports found are shown. Correct missing ports before playing, so the boat will not jump over a gap.'+warning;return;}
 const icon=L.divIcon({className:'cruise-boat-icon',html:'<span aria-hidden="true" style="font-size:28px">🚢</span>',iconSize:[32,32],iconAnchor:[16,16]}),boat=L.marker(legs[0][0],{icon,keyboard:false}).addTo(cruiseLayer);cruiseStatus.textContent=ship+' · Your supplied route is ready. Press Play to watch the simulation. It is not live or a published schedule.'; document.getElementById('playCruise').disabled=false;
 playCruise=()=>{if(cruiseAnimation!==null)cancelAnimationFrame(cruiseAnimation);boat.setLatLng(legs[0][0]);expandRouteMap();map.fitBounds(L.latLngBounds(found.map(p=>[p.lat,p.lon])),{padding:[60,60],maxZoom:12});cruiseStatus.textContent=ship+' · Playing your supplied route, not a live or published schedule. Straight lines are not navigation.';const begin=performance.now(),duration=20000;function frame(now){const t=Math.min(1,(now-begin)/duration),n=t*legs.length,i=Math.min(legs.length-1,Math.floor(n)),f=t===1?1:n-i,a=legs[i][0],b=legs[i][1];boat.setLatLng([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]);if(t<1)cruiseAnimation=requestAnimationFrame(frame);else{cruiseAnimation=null;cruiseStatus.textContent=ship+' · Simulation complete. Your supplied route, not live or published. Straight lines are not navigation.'+warning;}}cruiseAnimation=requestAnimationFrame(frame);};
};
