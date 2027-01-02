function readSavedJSON(key,fallback){try{const raw=localStorage.getItem(key);if(!raw)return fallback;const value=JSON.parse(raw);if(Array.isArray(fallback))return Array.isArray(value)?value:fallback;if(fallback&&typeof fallback==="object")return value&&typeof value==="object"&&!Array.isArray(value)?value:fallback;if(fallback===null)return value===null||(typeof value==="object"&&!Array.isArray(value))?value:fallback;return value;}catch(error){console.warn("Could not read saved Road Guardian data:",key);return fallback;}}
const $=id=>document.getElementById(id);let current=null,watchId=null,map=null,marker=null,routeLayer=null,movementTrail=null,lastTrailPoint=null,currentRoad="",lastRoadLookup=0,lastRoadLookupPosition=null,currentAddress="",pendingDestination=null,activeDestination=null,savedLocations=readSavedJSON("rg_saved_locations",[]),events=readSavedJSON("rg_events",[]),parking=readSavedJSON("rg_parking",null),lastSpeedAlert=0,handsFreeMode=false,voiceSpeaking=false,voiceRestartTimer=null,drivingModeActive=false,drivingIdleSince=0,lastAutoWeather=0,tripActive=readSavedJSON("rg_trip_active",null),savedPins=readSavedJSON("rg_saved_pins",[]),pinMarkers=[];
const mph=m=>m==null?null:Math.round(m*2.236936);const stamp=()=>new Date().toLocaleString();
const voiceChoiceKey="rg_device_voice";
function selectedDeviceVoice(){
 let saved="";try{saved=localStorage.getItem(voiceChoiceKey)||"";}catch(e){}
 if(!saved||!("speechSynthesis" in window))return null;
 return speechSynthesis.getVoices().find(v=>JSON.stringify([v.voiceURI,v.name,v.lang])===saved)||null;
}
let speechGeneration=0,remoteAudio=null,remoteAbort=null,remoteUrl=null;
function cancelVoice(){++speechGeneration;if(remoteAbort)remoteAbort.abort();remoteAbort=null;if(remoteAudio){remoteAudio.pause();remoteAudio=null;}if(remoteUrl){URL.revokeObjectURL(remoteUrl);remoteUrl=null;}window.speechSynthesis?.cancel();}
function speak(text,preview=false,conversation=false){
 if(!preview&&!$("voiceToggle")?.checked)return;
 cancelVoice();const generation=speechGeneration;voiceSpeaking=true;
 if(voiceRecognition&&(voiceListening||voiceStarting)){try{voiceRecognition.stop();}catch(e){}}
 function finish(){if(generation!==speechGeneration)return;voiceSpeaking=false;if(remoteUrl){URL.revokeObjectURL(remoteUrl);remoteUrl=null;}remoteAudio=null;remoteAbort=null;if(handsFreeMode)scheduleVoiceRestart();}
 let fellBack=false;function device(){if(generation!==speechGeneration||fellBack)return;fellBack=true;if(!("speechSynthesis" in window)){finish();return;}const utterance=new SpeechSynthesisUtterance(String(text));const selected=selectedDeviceVoice();if(selected)utterance.voice=selected;utterance.onend=finish;utterance.onerror=finish;speechSynthesis.speak(utterance);}
 let engine="george",token="";try{engine=localStorage.getItem("rg_voice_engine")||"george";token=sessionStorage.getItem("rg_ai_admin_token")||localStorage.getItem("rg_ai_admin_token")||"";}catch(e){}
 if(!conversation||!token||!["george","adam"].includes(engine)){device();return;}
 remoteAbort=new AbortController();const controller=remoteAbort;const timeout=setTimeout(()=>controller.abort(),9000);
 fetch("/api/ai/speech",{method:"POST",headers:{"content-type":"application/json","x-roadguardian-admin-token":token},body:JSON.stringify({text:String(text).slice(0,1200),voice:engine}),signal:controller.signal}).then(r=>{if(!r.ok)throw Error("unavailable");return r.blob()}).then(blob=>{clearTimeout(timeout);if(generation!==speechGeneration)return;remoteUrl=URL.createObjectURL(blob);remoteAudio=new Audio(remoteUrl);remoteAudio.onended=finish;remoteAudio.onerror=()=>{if(generation===speechGeneration){if(remoteUrl)URL.revokeObjectURL(remoteUrl);remoteUrl=null;remoteAudio=null;device();}};return remoteAudio.play().catch(()=>{if(generation===speechGeneration){if(remoteUrl)URL.revokeObjectURL(remoteUrl);remoteUrl=null;remoteAudio=null;device();}})}).catch(()=>{clearTimeout(timeout);device()});
}
function initVoicePicker(){
 const select=$("deviceVoiceSelect"),preview=$("previewDeviceVoice"),status=$("deviceVoiceStatus"),engine=$("voiceEngineSelect");if(!select||!preview||!status)return;
 if(engine){try{engine.value=localStorage.getItem("rg_voice_engine")||"george";}catch(e){}engine.addEventListener("change",()=>{try{localStorage.setItem("rg_voice_engine",engine.value);status.textContent="Conversation voice saved on this device.";}catch(e){status.textContent="Could not save this voice.";}});}
 if(!("speechSynthesis" in window)){select.disabled=true;preview.disabled=true;status.textContent="This browser does not support spoken voices.";return;}
 function refresh(){
  let saved="";try{saved=localStorage.getItem(voiceChoiceKey)||"";}catch(e){}
  const voices=speechSynthesis.getVoices();select.replaceChildren();const defaultOption=document.createElement("option");defaultOption.value="";defaultOption.textContent="Device default";select.appendChild(defaultOption);
  for(const voice of voices){const option=document.createElement("option");option.value=JSON.stringify([voice.voiceURI,voice.name,voice.lang]);option.textContent=voice.name+" ("+voice.lang+")"+(voice.default?" · device default":"");select.appendChild(option);}
  const available=voices.some(v=>JSON.stringify([v.voiceURI,v.name,v.lang])===saved);select.value=available?saved:"";
  status.textContent=!voices.length?"Device voices are still loading. Open Voice settings again if needed.":saved&&!available?"Saved voice is not available. Using device default until it returns or you choose another.":"Choose a voice and tap Hear selected voice. This choice is saved on this device.";
 }
 select.addEventListener("change",()=>{try{if(select.value)localStorage.setItem(voiceChoiceKey,select.value);else localStorage.removeItem(voiceChoiceKey);status.textContent="Voice saved on this device.";}catch(e){status.textContent="Could not save this voice on this device.";}});
 preview.addEventListener("click",()=>speak("Hi Bill. This is how RoadGuardian sounds with this voice.",true,true));
 speechSynthesis.addEventListener("voiceschanged",refresh);$("voiceSettings")?.addEventListener("toggle",refresh);refresh();
}

window.RoadGuardianSpeak=speak; window.RoadGuardianCancelVoice=cancelVoice;

function recordTripTrack(position=current){
 if(!window.__roadguardianMasterOn||!tripActive||!position)return;
 if(!Array.isArray(tripActive.track))tripActive.track=tripActive.start?[tripActive.start]:[];
 const last=tripActive.track[tripActive.track.length-1];
 if(last&&tripDistanceMeters(last,position)<8)return;
 if(tripActive.track.length>=12000)return;
 const point={lat:position.lat,lon:position.lon,accuracy:position.accuracy??null,speedMph:mph(position.speed),time:new Date().toISOString()};
 tripActive.track.push(point);
 try{localStorage.setItem("rg_trip_active",JSON.stringify(tripActive));}
 catch(e){tripActive.track.pop();if(!tripTrackStorageWarned){tripTrackStorageWarned=true;showAlert("Trip history storage full","RoadGuardian could not save more GPS path points on this device. Free browser storage before continuing.","warning");}}
}
let tripTrackStorageWarned=false;
function persistTripPoint(kind,position=current){
 if(!position)return null;
 const point={lat:position.lat,lon:position.lon,accuracy:position.accuracy??null,time:new Date().toISOString()};
 if(kind==="start"){
  if(tripActive)return tripActive;
  tripActive={id:Date.now(),vehicleId:selectedVehicleId(),start:point,end:null,track:[point]};localStorage.setItem("rg_trip_active",JSON.stringify(tripActive));
  addPin("Trip start",position,false);
  addEvent("Trip GPS start saved",{summary:"Starting GPS pin · "+point.lat.toFixed(5)+", "+point.lon.toFixed(5)},position);
  addEvent("Trip started",{summary:"GPS start location recorded"},position);
  return tripActive;
 }
 if(kind==="end"){
  if(!tripActive)return null;
  recordTripTrack(position);
  tripActive.end=point;const completed=tripActive;tripActive=null;
  localStorage.removeItem("rg_trip_active");
  localStorage.setItem("rg_last_trip",JSON.stringify(completed));
  const history=readSavedJSON("rg_trips",[]);
  history.unshift(completed);localStorage.setItem("rg_trips",JSON.stringify(history.slice(0,200)));
  addPin("Trip end",position,false);
  addEvent("Trip GPS end saved",{summary:"Ending GPS pin · "+point.lat.toFixed(5)+", "+point.lon.toFixed(5)},position);
  addEvent("Trip ended",{summary:"Trip start and end GPS locations saved on this device"},position);
  return completed;
 }
}
function addPin(label="Dropped pin",position=current,focus=true){
 if(!position){showAlert("GPS needed","Wait for GPS to find your location, then ask me to drop a pin.","warning");return null;}
 const pin={id:Date.now(),label:String(label||"Dropped pin").trim().slice(0,70),lat:position.lat,lon:position.lon,accuracy:position.accuracy??null,time:new Date().toISOString()};
 savedPins.unshift(pin);localStorage.setItem("rg_saved_pins",JSON.stringify(savedPins));
 if(map){const m=L.marker([pin.lat,pin.lon]).addTo(map).bindPopup("<strong>"+escapeHtml(pin.label)+"</strong><br>"+new Date(pin.time).toLocaleString());pinMarkers.push(m);if(focus){m.openPopup();map.setView([pin.lat,pin.lon],17);}}
 addEvent("GPS pin dropped",{summary:pin.label},position);
 $("locationMemoryStatus").textContent=pin.label+" saved at "+pin.lat.toFixed(5)+", "+pin.lon.toFixed(5);
 return pin;
}
function renderSavedPins(){
 if(!map||!window.L)return;
 pinMarkers.forEach(m=>map.removeLayer(m));pinMarkers=[];
 savedPins.forEach(pin=>{const m=L.marker([pin.lat,pin.lon]).addTo(map).bindPopup("<strong>"+escapeHtml(pin.label)+"</strong><br>"+new Date(pin.time).toLocaleString());pinMarkers.push(m);});
}


let tripReviewLayer=null;
function tripDistanceMeters(a,b){
 const rad=x=>x*Math.PI/180,R=6371000,dLat=rad(b.lat-a.lat),dLon=rad(b.lon-a.lon);
 const v=Math.sin(dLat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLon/2)**2;
 return 2*R*Math.atan2(Math.sqrt(v),Math.sqrt(1-v));
}
function renderTripReview(){
 const list=$("tripReviewList"),summary=$("tripReviewSummary");if(!list||!summary)return;
 const fuelSettings=readSavedJSON("rg_fuel_settings",{});
 renderVehicleCenter();
 const mpgInput=$("fuelMpgInput"),priceInput=$("fuelPriceInput");
 if(mpgInput&&document.activeElement!==mpgInput)mpgInput.value=fuelSettings.mpg??"";
 if(priceInput&&document.activeElement!==priceInput)priceInput.value=fuelSettings.pricePerGallon??"";
 const mpg=Number(fuelSettings.mpg),fuelPrice=Number(fuelSettings.pricePerGallon);
 const fuelReady=Number.isFinite(mpg)&&mpg>0&&Number.isFinite(fuelPrice)&&fuelPrice>0;
 const trips=readSavedJSON("rg_trips",[]);
 const all=trips.map((trip,index)=>({...trip,_index:index,_active:false}));
 const active=readSavedJSON("rg_trip_active",null);
 if(active?.start)all.unshift({...active,_index:-1,_active:true});
 summary.textContent=all.length+" "+(all.length===1?"trip":"trips")+" available · "+(active?"One trip is currently active. ":"")+"Saved locally on this device.";
 if(!all.length){list.innerHTML='<div class="result">No completed trips yet. Turn RoadGuardian AI ON, allow GPS to record a trip, then turn it OFF to save the ending location.</div>';return;}
 list.innerHTML=all.map((t,i)=>{
  const start=t.start||{},end=t.end||{},startDate=start.time?new Date(start.time):null,endDate=end.time?new Date(end.time):null;
  const path=Array.isArray(t.track)&&t.track.length?t.track:[start,...(end?[end]:[])].filter(Boolean);
  const traveled=path.slice(1).reduce((sum,p,i)=>sum+tripDistanceMeters(path[i],p),0);
  const miles=traveled/1609.344;
  const distance=path.length>1?miles.toFixed(2)+" mi GPS path estimate": "Waiting for more GPS points";
  const tripVehicle=getVehicles().find(v=>v.id===t.vehicleId)||getVehicles()[0];
  const tripMpg=Number(tripVehicle?.mpg??fuelSettings.mpg),tripPrice=Number(tripVehicle?.pricePerGallon??fuelSettings.pricePerGallon);
  const tripFuelReady=Number.isFinite(tripMpg)&&tripMpg>0&&Number.isFinite(tripPrice)&&tripPrice>0;
  const gallons=tripFuelReady?miles/tripMpg:null,estimatedFuelCost=tripFuelReady?gallons*tripPrice:null;
  const fuelText=tripFuelReady&&path.length>1?"~"+gallons.toFixed(2)+" gal · ~$"+estimatedFuelCost.toFixed(2):"Enter MPG and fuel price";
  const costPerMile=tripFuelReady&&path.length>1?"$"+((estimatedFuelCost/miles)||0).toFixed(2)+"/mi":"Unavailable";
  const startMs=startDate&&!Number.isNaN(startDate.getTime())?startDate.getTime():null,endMs=endDate&&!Number.isNaN(endDate.getTime())?endDate.getTime():Date.now();
  const elapsed=startMs==null?null:Math.max(0,endMs-startMs),duration=elapsed==null?"Unavailable":Math.floor(elapsed/3600000)+"h "+Math.floor(elapsed%3600000/60000)+"m";
  const speeds=path.filter(p=>p.speedMph!=null).map(p=>Number(p.speedMph)).filter(v=>Number.isFinite(v)&&v>=0&&v<=180);
  const moving=speeds.filter(v=>v>=2),avg=moving.length?(moving.reduce((a,b)=>a+b,0)/moving.length).toFixed(1)+" MPH":"Unavailable",max=moving.length?Math.max(...moving).toFixed(0)+" MPH":"Unavailable";
  let possibleStoppedMs=0;for(let j=1;j<path.length;j++){const gap=new Date(path[j].time||0)-new Date(path[j-1].time||0);if(gap>120000)possibleStoppedMs+=gap;}
  const stopped=possibleStoppedMs?Math.round(possibleStoppedMs/60000)+" min possible stop/GPS gap":"No long gaps detected";
  const startText=startDate&&!Number.isNaN(startDate.getTime())?startDate.toLocaleString():"Start time unavailable";
  const endText=endDate&&!Number.isNaN(endDate.getTime())?endDate.toLocaleString():"Not ended";
  const coords=p=>p&&Number.isFinite(Number(p.lat))&&Number.isFinite(Number(p.lon))?Number(p.lat).toFixed(5)+", "+Number(p.lon).toFixed(5):"GPS unavailable";
  return '<article class="trip-review-item"><div class="trip-review-title"><strong>'+(t._active?"Current trip":"Trip "+(trips.length-i+1))+'</strong><span class="tag">'+(t._active?"Active":"Completed")+'</span></div><div class="trip-review-meta"><span><b>Start:</b> '+escapeHtml(startText)+'</span><span><b>Start GPS:</b> '+escapeHtml(coords(start))+'</span><span><b>End:</b> '+escapeHtml(endText)+'</span><span><b>End GPS:</b> '+escapeHtml(coords(end))+'</span><span><b>Vehicle:</b> '+escapeHtml(tripVehicle?.name||"Unassigned") +'</span><span><b>Distance:</b> '+escapeHtml(distance)+'</span><span><b>Estimated fuel:</b> '+escapeHtml(fuelText)+'</span><span><b>Fuel cost per mile:</b> '+escapeHtml(costPerMile)+'</span><span><b>Elapsed time:</b> '+escapeHtml(duration)+'</span><span><b>Average moving speed:</b> '+escapeHtml(avg)+'</span><span><b>Highest recorded speed:</b> '+escapeHtml(max)+'</span><span><b>Stops / GPS gaps:</b> '+escapeHtml(stopped)+'</span></div><button type="button" class="subtle trip-preview-one" data-trip-review-index="'+i+'">Preview this trip on map</button> <button type="button" class="subtle trip-export-one" data-trip-export-index="'+i+'">Export trip report CSV</button></article>';
 }).join("");
 list.querySelectorAll("[data-trip-export-index]").forEach(button=>button.addEventListener("click",()=>{
  const trip=all[Number(button.dataset.tripExportIndex)];if(!trip)return;
  const path=Array.isArray(trip.track)&&trip.track.length?trip.track:[trip.start,trip.end].filter(Boolean);
  const rows=[["trip_id","point_number","time","latitude","longitude","accuracy_m","speed_mph"],...path.map((p,n)=>[trip.id||"",n+1,p.time||"",p.lat??"",p.lon??"",p.accuracy??"",p.speedMph??""])];
  const csv=rows.map(row=>row.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(",")).join(String.fromCharCode(10));
  const blob=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");
  a.href=blob;a.download="roadguardian-trip-"+(trip.id||Date.now())+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(blob),1000);
 }));
 renderExpenseDashboard();
 list.querySelectorAll("[data-trip-review-index]").forEach(button=>button.addEventListener("click",()=>{
  const trip=all[Number(button.dataset.tripReviewIndex)];if(!trip)return;
  const recorded=Array.isArray(trip.track)&&trip.track.length?trip.track:[trip.start,trip.end].filter(Boolean);
  const points=recorded.filter(p=>p&&Number.isFinite(Number(p.lat))&&Number.isFinite(Number(p.lon)));
  if(!points.length){summary.textContent="This trip does not have valid GPS coordinates to preview.";return;}
  if(!map){summary.textContent="The map is not available right now.";return;}
  if(tripReviewLayer)map.removeLayer(tripReviewLayer);
  const latlngs=points.map(p=>[Number(p.lat),Number(p.lon)]);
  tripReviewLayer=L.layerGroup().addTo(map);
  L.marker([Number(trip.start.lat),Number(trip.start.lon)]).addTo(tripReviewLayer).bindPopup("Trip start · "+(trip.start.time?new Date(trip.start.time).toLocaleString():"Time unavailable"));
  if(trip.end&&Number.isFinite(Number(trip.end.lat))&&Number.isFinite(Number(trip.end.lon))){
   L.marker([Number(trip.end.lat),Number(trip.end.lon)]).addTo(tripReviewLayer).bindPopup("Trip end · "+(trip.end.time?new Date(trip.end.time).toLocaleString():"Time unavailable"));
  }
  if(latlngs.length>1){
   L.polyline(latlngs,{color:"#58a6ff",weight:5}).addTo(tripReviewLayer);
   map.fitBounds(L.latLngBounds(latlngs),{padding:[35,35],maxZoom:15});
  }else{map.setView(latlngs[0],16);}
  $("tripReviewPanel").scrollIntoView({behavior:"smooth",block:"start"});
  summary.textContent="Map preview shown for "+(trip._active?"your active trip":"the selected trip")+". The solid line follows GPS points recorded by this device; gaps may occur if GPS or the browser was unavailable.";
 }));
}


// Local vehicle garage. Vehicle and trip data remain on this device.
function getVehicles(){
 let vehicles=readSavedJSON("rg_vehicles",[]);
 if(!vehicles.length){
  const legacy=readSavedJSON("rg_fuel_settings",{});
  vehicles=[{id:"vehicle-"+Date.now(),name:"My vehicle",mpg:legacy.mpg||"",pricePerGallon:legacy.pricePerGallon||"",maintenanceInterval:5000,lastServiceOdometer:0,currentOdometer:"",notes:""}];
  localStorage.setItem("rg_vehicles",JSON.stringify(vehicles));
 }
 return vehicles;
}
function selectedVehicleId(){
 const vehicles=getVehicles();let id=localStorage.getItem("rg_selected_vehicle_id");
 if(!vehicles.some(v=>v.id===id)){id=vehicles[0].id;localStorage.setItem("rg_selected_vehicle_id",id);}
 return id;
}
function renderVehicleCenter(){
 const vehicles=getVehicles(),select=$("vehicleSelect"),chosen=vehicles.find(v=>v.id===selectedVehicleId())||vehicles[0];
 if(select){select.innerHTML=vehicles.map(v=>'<option value="'+escapeHtml(v.id)+'">'+escapeHtml(v.name||"Vehicle")+'</option>').join("");select.value=chosen.id;}
 const fields={vehicleNameInput:chosen.name,vehicleMpgInput:chosen.mpg,vehiclePriceInput:chosen.pricePerGallon,maintenanceIntervalInput:chosen.maintenanceInterval,lastServiceOdometerInput:chosen.lastServiceOdometer,currentOdometerInput:chosen.currentOdometer};
 Object.entries(fields).forEach(([id,value])=>{const el=$(id);if(el&&document.activeElement!==el)el.value=value??"";});
 const trips=readSavedJSON("rg_trips",[]),active=readSavedJSON("rg_trip_active",null);
 const assigned=[...trips,...(active?[active]:[])].filter(t=>t.vehicleId===chosen.id);
 const meters=assigned.reduce((sum,t)=>{const p=Array.isArray(t.track)&&t.track.length?t.track:[t.start,t.end].filter(Boolean);return sum+p.slice(1).reduce((n,x,i)=>n+tripDistanceMeters(p[i],x),0);},0);
 const miles=meters/1609.344,interval=Number(chosen.maintenanceInterval)||0,last=Number(chosen.lastServiceOdometer)||0;
 const currentOdo=Number(chosen.currentOdometer),lastService=Number(chosen.lastServiceOdometer);
 const odoReady=chosen.currentOdometer!==""&&chosen.lastServiceOdometer!==""&&Number.isFinite(currentOdo)&&Number.isFinite(lastService)&&currentOdo>=lastService;
 const until=interval>0&&odoReady?Math.max(0,interval-((currentOdo-lastService)%interval)):null;
 const summary=$("vehicleSummary");
 if(summary)summary.textContent=assigned.length+" trip(s) assigned · "+miles.toFixed(1)+" GPS miles recorded for this vehicle"+(until===null?" · Enter current and last-service odometer readings for a service reminder.":" · Approx. "+until.toFixed(0)+" odometer miles until next interval.");
}
function saveVehicle(){
 const vehicles=getVehicles(),id=selectedVehicleId(),v=vehicles.find(x=>x.id===id);if(!v)return;
 const name=$("vehicleNameInput").value.trim();
 const mpg=Number($("vehicleMpgInput").value),price=Number($("vehiclePriceInput").value),interval=Number($("maintenanceIntervalInput").value),last=Number($("lastServiceOdometerInput").value),currentOdo=Number($("currentOdometerInput").value);
 if(!name){$("vehicleStatus").textContent="Enter a vehicle name.";return;}
 if($("vehicleMpgInput").value&&(mpg<=0||mpg>200)){$("vehicleStatus").textContent="MPG must be between 0 and 200.";return;}
 if($("vehiclePriceInput").value&&(price<=0||price>30)){$("vehicleStatus").textContent="Fuel price must be between $0 and $30.";return;}
 if($("maintenanceIntervalInput").value&&(interval<100||interval>100000)){$("vehicleStatus").textContent="Maintenance interval must be 100–100,000 miles.";return;}
 if($("lastServiceOdometerInput").value&&last<0){$("vehicleStatus").textContent="Last service mileage cannot be negative.";return;}
 if($("currentOdometerInput").value&&currentOdo<last){$("vehicleStatus").textContent="Current odometer must be at least the last-service odometer.";return;}
 Object.assign(v,{name,mpg:$("vehicleMpgInput").value?mpg:"",pricePerGallon:$("vehiclePriceInput").value?price:"",maintenanceInterval:$("maintenanceIntervalInput").value?interval:"",lastServiceOdometer:$("lastServiceOdometerInput").value?last:"",currentOdometer:$("currentOdometerInput").value?currentOdo:""});
 localStorage.setItem("rg_vehicles",JSON.stringify(vehicles));
 localStorage.setItem("rg_fuel_settings",JSON.stringify({mpg:v.mpg,pricePerGallon:v.pricePerGallon}));
 $("vehicleStatus").textContent="Saved "+name+". New trips will use this vehicle.";
 renderVehicleCenter();renderTripReview();
}
function addVehicle(){
 const vehicles=getVehicles(),id="vehicle-"+Date.now();
 vehicles.push({id,name:"New vehicle "+(vehicles.length+1),mpg:"",pricePerGallon:"",maintenanceInterval:5000,lastServiceOdometer:0,notes:""});
 localStorage.setItem("rg_vehicles",JSON.stringify(vehicles));localStorage.setItem("rg_selected_vehicle_id",id);
 $("vehicleStatus").textContent="New vehicle added. Enter its details and save.";
 renderVehicleCenter();
}
$("vehicleSelect")?.addEventListener("change",e=>{localStorage.setItem("rg_selected_vehicle_id",e.target.value);const v=getVehicles().find(x=>x.id===e.target.value);if(v)localStorage.setItem("rg_fuel_settings",JSON.stringify({mpg:v.mpg,pricePerGallon:v.pricePerGallon}));renderVehicleCenter();renderTripReview();});
$("saveVehicleBtn")?.addEventListener("click",saveVehicle);
$("addVehicleBtn")?.addEventListener("click",addVehicle);

function saveEvents(){localStorage.setItem("rg_events",JSON.stringify(events));renderLog();}
function addEvent(type,details={},position=current){const e={id:Date.now()+Math.random(),time:new Date().toISOString(),type,details,lat:position?.lat??null,lon:position?.lon??null};events.unshift(e);saveEvents();return e;}
function renderLog(){$("eventLog").innerHTML=events.length?events.slice(0,60).map(e=>'<div class="log-item"><div><strong>'+escapeHtml(e.type)+'</strong><br><span>'+new Date(e.time).toLocaleString()+' · '+escapeHtml(e.details.summary||"")+'</span></div><span>'+(e.lat?e.lat.toFixed(4)+", "+e.lon.toFixed(4):"No GPS")+'</span></div>').join(""):"<p>No events recorded yet.</p>";}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
let mapFollowing=true, mapFollowPaused=false, mapFollowTimer=null, mapDragActive=false;
function freshMapFix(){return current&&Number.isFinite(current.lat)&&Number.isFinite(current.lon)&&Number.isFinite(current.fixTime)&&Date.now()-current.fixTime>=-5000&&Date.now()-current.fixTime<=30000;}
function resumeMapFollowing(){clearTimeout(mapFollowTimer);mapFollowTimer=null;mapFollowPaused=false;if(freshMapFix()&&map&&!parkingFinding){map.setView([current.lat,current.lon],Math.max(map.getZoom(),16),{animate:true,duration:.4});}else if(!freshMapFix()){startGPS();const status=$("gpsStatus");if(status)status.textContent="Waiting for current GPS location";}}
function pauseMapFollowing(){if(!mapFollowing||parkingFinding)return;clearTimeout(mapFollowTimer);mapFollowPaused=true;mapDragActive=true;}
function scheduleFollowResume(){if(!mapFollowPaused)return;mapDragActive=false;clearTimeout(mapFollowTimer);mapFollowTimer=setTimeout(()=>{if(!mapDragActive&&mapFollowing&&!parkingFinding)resumeMapFollowing();},5000);}

function centerOnVehicle(){if(vehicleManuallyMoved){vehicleManuallyMoved=false;vehicleDragging=false;const reset=$("resetVehicleTracking");if(reset)reset.hidden=true;if(freshMapFix())updateVehicleMarker();}mapFollowing=true;parkingFinding=false;resumeMapFollowing();}
function initMap(){if(!window.L){$("routeStatus").textContent="Map library did not load. Check internet access.";return;}map=L.map("map").setView([39.5,-98.35],4);map.createPane("vehiclePane");map.getPane("vehiclePane").style.zIndex="1100";map.getPane("vehiclePane").style.pointerEvents="none";map.on("dragstart",pauseMapFollowing);map.on("dragend",scheduleFollowResume);const satellite=L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",{maxZoom:19,attribution:"Tiles © Esri and contributors"}).addTo(map);map.createPane("roadLabels");map.getPane("roadLabels").style.zIndex="650";map.getPane("roadLabels").style.pointerEvents="none";const roadLabels=L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}",{maxZoom:19,pane:"roadLabels",attribution:"Road labels © Esri, HERE, Garmin, OpenStreetMap contributors"}).addTo(map);const streets=L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap contributors"});map.on("baselayerchange",e=>{if(e.layer===satellite){if(!map.hasLayer(roadLabels))roadLabels.addTo(map);}else if(map.hasLayer(roadLabels))map.removeLayer(roadLabels);});L.control.layers({"Satellite":satellite,"Streets":streets},null,{collapsed:true,position:"topright"}).addTo(map);window.dispatchEvent(new CustomEvent("roadguardian-map-ready",{detail:satellite}));map.on("baselayerchange",e=>window.dispatchEvent(new CustomEvent("roadguardian-map-ready",{detail:e.layer})));renderSavedPins();}
function bearingBetween(a,b){const toRad=n=>n*Math.PI/180,toDeg=n=>n*180/Math.PI;const p1=toRad(a.lat),p2=toRad(b.lat),dl=toRad(b.lon-a.lon);const y=Math.sin(dl)*Math.cos(p2),x=Math.cos(p1)*Math.sin(p2)-Math.sin(p1)*Math.cos(p2)*Math.cos(dl);return (toDeg(Math.atan2(y,x))+360)%360;}
let vehicleManuallyMoved=false,vehicleDragging=false;
const vehicleSizeKey="rg_vehicle_size_v4";
let vehicleSize=100;
try{const saved=localStorage.getItem(vehicleSizeKey),n=Number(saved);if(saved!==null&&Number.isInteger(n)&&n>=100&&n<=1000)vehicleSize=n;else localStorage.setItem(vehicleSizeKey,"100");localStorage.removeItem("rg_vehicle_half_size");localStorage.removeItem("rg_vehicle_size_v2");localStorage.removeItem("rg_vehicle_size_v3");}catch(e){}
function setVehicleSize(n){vehicleSize=Number.isFinite(n)&&n>=100&&n<=1000?n:100;try{localStorage.setItem(vehicleSizeKey,String(vehicleSize));}catch(e){}renderVehicleSize();}
function renderVehicleSize(){const input=$("vehicleSizeRange"),value=$("vehicleSizeValue");if(input)input.value=String(vehicleSize);if(value)value.textContent=vehicleSize+"%";const art=marker?.getElement()?.querySelector(".rg-car-marker");if(art){const hit=Math.max(60,38*vehicleSize/100),outer=marker.getElement();outer.style.width=hit+"px";outer.style.height=hit+"px";outer.style.marginLeft=(-hit/2)+"px";outer.style.marginTop=(-hit/2)+"px";art.style.width=(38*vehicleSize/100)+"px";art.style.height=(38*vehicleSize/100)+"px";art.style.fontSize=(24*vehicleSize/100)+"px";art.style.borderWidth=(2*vehicleSize/100)+"px";}}
$("vehicleSizeRange")?.addEventListener("input",e=>setVehicleSize(Number(e.target.value)));
window.addEventListener("rg-restore-all-controls",()=>setVehicleSize(100));
renderVehicleSize();
function resetVehicleTracking(){vehicleManuallyMoved=false;vehicleDragging=false;const reset=$("resetVehicleTracking");if(reset)reset.hidden=true;centerOnVehicle();}
$("resetVehicleTracking")?.addEventListener("click",resetVehicleTracking);
const vehicleCatalog=Array.isArray(window.roadGuardianCarCatalog)?window.roadGuardianCarCatalog:[];
const defaultVehicle=vehicleCatalog.find(item=>item.id==="maserati")||vehicleCatalog[0];
let vehicleStyle=defaultVehicle?.id||"maserati";
try{const saved=localStorage.getItem("rg_vehicle_style");if(vehicleCatalog.some(item=>item.id===saved))vehicleStyle=saved;}catch(e){}
const realisticCarIds=new Set(["range-rover","aston-martin","mercedes-amg","sedan","hatchback","scion","suv","minivan","pickup","boxtruck","semi","cargo","tow","motorcycle","rv","taxi","police","bus","ferrari-f50","ferrari-599-gto","ferrari-250-gto","lamborghini-murcielago-lp670-4-sv","mclaren-f1","bugatti-centodieci","aston-martin-one-77","maserati-mc12","jaguar-c-x75","gumpert-apollo-s","ruf-ctr-yellowbird","sports","zenvo-tsr-s","ssc-tuatara","w-motors-lykan-hypersport","lotus-evija","jaguar-xj220","ferrari-daytona-sp3","lamborghini-veneno-roadster","bugatti-bolide","pagani-utopia","mclaren-speedtail","koenigsegg-regera","lamborghini-sesto-elemento","mclaren-p1","ferrari-enzo","bugatti-veyron-grand-sport-vitesse","mercedes-slr-stirling-moss","aston-martin-dbs-superleggera","lamborghini-centenario","mclaren-elva","ferrari-monza-sp2","gordon-murray-t50","apollo-intensa-emozione","hennessey-venom-f5","lamborghini-veneno","porsche-918-spyder","aston-martin-valkyrie","lamborghini-revuelto","ferrari-812-competizione","koenigsegg-jesko","pagani-huayra-bc","ferrari-sf90-stradale","mclaren-765lt","lamborghini-aventador-svj","rolls-royce-cullinan","lamborghini-diablo-sv","ferrari-f40","ferrari","lamborghini","porsche","corvette","mustang","lamborghini-sian-fkp-37","ford-gt","maserati-mc20","pagani-zonda-cinque","bugatti-divo","rimac-nevera","mercedes-amg-one","maserati","bugatti-chiron","laferrari","rolls-royce-phantom","mclaren-senna","koenigsegg-agera-rs"]);
function vehicleArtwork(style){const item=vehicleCatalog.find(item=>item.id===style)||defaultVehicle;if(!item)return "";return realisticCarIds.has(item.id)?'<img src="/car-images/'+item.id+'.png" alt="" draggable="false">':item.svg;}
function makeVehicleIcon(){return L.divIcon({className:"rg-vehicle-icon",html:'<div class="rg-car-marker" aria-label="Your vehicle">'+vehicleArtwork(vehicleStyle)+'</div>',iconSize:[60,60],iconAnchor:[30,30]});}
const vehiclePicker=$("vehicleStyle"),vehicleStyleStatus=$("vehicleStyleStatus"),vehicleSearch=$("vehicleStyleSearch");
function renderVehiclePicker(){if(!vehiclePicker)return;const query=(vehicleSearch?.value||"").trim().toLowerCase();vehiclePicker.replaceChildren();const groups=new Map();for(const item of vehicleCatalog){if(!item.name.toLowerCase().includes(query)&&!item.group.toLowerCase().includes(query)&&item.id!==vehicleStyle)continue;let group=groups.get(item.group);if(!group){group=document.createElement("optgroup");group.label=item.group;groups.set(item.group,group);vehiclePicker.appendChild(group);}const option=document.createElement("option");option.value=item.id;option.textContent=item.name;group.appendChild(option);}vehiclePicker.value=vehicleStyle;}
function selectMapCar(id){const selected=vehicleCatalog.find(item=>item.id===id);if(!selected)return;vehicleStyle=selected.id;try{localStorage.setItem("rg_vehicle_style",vehicleStyle);if(vehicleStyleStatus)vehicleStyleStatus.textContent="Selected: "+selected.name+". Saved on this device.";}catch(e){if(vehicleStyleStatus)vehicleStyleStatus.textContent="Selected: "+selected.name+". This browser could not save your choice.";}renderVehiclePicker();if(marker){marker.setIcon(makeVehicleIcon());updateVehicleMarker();}}
const vehicleSettings=$("vehicleSettings"),vehicleSettingsPreview=$("vehicleSettingsPreview");
if(vehiclePicker){renderVehiclePicker();vehicleSearch?.addEventListener("input",renderVehiclePicker);vehiclePicker.addEventListener("change",()=>{const selected=vehicleCatalog.find(item=>item.id===vehiclePicker.value);if(!selected||!vehicleSettingsPreview)return;vehicleSettingsPreview.replaceChildren();const art=document.createElement("div");art.className="rg-car-preview-art";art.innerHTML=vehicleArtwork(selected.id);vehicleSettingsPreview.appendChild(art);const name=document.createElement("strong");name.textContent=selected.name;vehicleSettingsPreview.appendChild(name);const accept=document.createElement("button");accept.type="button";accept.textContent="Accept";accept.addEventListener("click",()=>{selectMapCar(selected.id);vehicleSettingsPreview.hidden=true;if(vehicleSettings)vehicleSettings.open=false;});vehicleSettingsPreview.appendChild(accept);vehicleSettingsPreview.hidden=false;});vehicleSettings?.addEventListener("toggle",()=>{if(!vehicleSettings.open){if(vehicleSettingsPreview)vehicleSettingsPreview.hidden=true;renderVehiclePicker();}});const selected=vehicleCatalog.find(item=>item.id===vehicleStyle);vehicleStyleStatus.textContent="Selected: "+(selected?.name||"Vehicle");}
function makeMarkerCarPicker(){
 const panel=document.createElement("div");panel.className="rg-marker-picker";
 const title=document.createElement("strong");title.textContent="Choose map car";panel.appendChild(title);
 const search=document.createElement("input");search.type="search";search.placeholder="Search cars";search.setAttribute("aria-label","Search map cars");panel.appendChild(search);
 const list=document.createElement("div");list.className="rg-marker-picker-list";list.setAttribute("aria-label","Map car choices");panel.appendChild(list);
 const preview=document.createElement("div");preview.className="rg-car-preview";preview.hidden=true;panel.appendChild(preview);
 let pending=null;
 function showPreview(item){pending=item;preview.replaceChildren();const art=document.createElement("div");art.className="rg-car-preview-art";art.innerHTML=vehicleArtwork(item.id);preview.appendChild(art);const name=document.createElement("strong");name.textContent=item.name;preview.appendChild(name);const accept=document.createElement("button");accept.type="button";accept.textContent="Accept";accept.addEventListener("click",()=>{if(!pending)return;const id=pending.id;marker.closePopup();selectMapCar(id);});preview.appendChild(accept);preview.hidden=false;}
 function render(){list.replaceChildren();const query=search.value.trim().toLowerCase();for(const item of vehicleCatalog){if(!item.name.toLowerCase().includes(query)&&!item.group.toLowerCase().includes(query))continue;const button=document.createElement("button");button.type="button";const thumb=document.createElement("span");thumb.className="rg-car-thumb";thumb.innerHTML=vehicleArtwork(item.id);button.appendChild(thumb);const label=document.createElement("span");label.textContent=item.name;button.appendChild(label);button.setAttribute("aria-label",item.name);button.setAttribute("aria-pressed",String(item.id===vehicleStyle));button.addEventListener("click",()=>showPreview(item));list.appendChild(button);}}
 search.addEventListener("input",render);render();if(L.DomEvent){L.DomEvent.disableClickPropagation(panel);L.DomEvent.disableScrollPropagation(panel);}return panel;
}
function updateVehicleMarker(){
  if(!map||!current)return;
  if(!marker){marker=L.marker([current.lat,current.lon],{icon:makeVehicleIcon(),zIndexOffset:1000,draggable:true,pane:"vehiclePane"}).addTo(map).bindPopup(()=>makeMarkerCarPicker(),{className:"rg-marker-picker-popup",maxWidth:280,minWidth:200,autoPan:true});
    marker.on("dragstart",()=>{vehicleDragging=true;vehicleManuallyMoved=true;mapFollowing=false;marker.closePopup();const reset=$("resetVehicleTracking");if(reset)reset.hidden=false;});
    marker.on("dragend",()=>{vehicleDragging=false;});
  }else if(!vehicleManuallyMoved&&!vehicleDragging)marker.setLatLng([current.lat,current.lon]);
  renderVehicleSize();
  const el=marker.getElement()?.querySelector(".rg-car-marker");
  if(el&&Number.isFinite(current.heading))el.style.transform="rotate("+current.heading+"deg)";
}
function updateMovementTrail(){
  if(!map||!current)return;
  const point=[current.lat,current.lon];
  if(!lastTrailPoint||map.distance(lastTrailPoint,point)>3){
    if(!movementTrail)movementTrail=L.polyline([point],{color:"#23d7a0",weight:5,opacity:.9,lineCap:"round"}).addTo(map);
    else movementTrail.addLatLng(point);
    lastTrailPoint=point;
  }
}
function compassDirection(degrees){
  if(!Number.isFinite(degrees))return null;
  return ["N","NE","E","SE","S","SW","W","NW"][Math.round(((degrees%360)+360)%360/45)%8];
}
function readableDirection(degrees){
  if(!Number.isFinite(degrees))return "Direction unavailable";
  return ["north","northeast","east","southeast","south","southwest","west","northwest"][Math.round(((degrees%360)+360)%360/45)%8];
}
async function refreshRoadName(force=false){
  if(!current)return;
  const now=Date.now();
  const moved=lastRoadLookupPosition?Math.hypot((current.lat-lastRoadLookupPosition.lat)*111320,(current.lon-lastRoadLookupPosition.lon)*111320*Math.cos(current.lat*Math.PI/180)):Infinity;
  if(!force&&(now-lastRoadLookup<20000||moved<100))return;
  lastRoadLookup=now;lastRoadLookupPosition={lat:current.lat,lon:current.lon};
  try{
    const r=await fetch("https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&lat="+current.lat+"&lon="+current.lon);
    if(!r.ok)throw Error("Road lookup unavailable");
    const data=await r.json(),a=data.address||{};
    currentRoad=a.road||a.pedestrian||a.highway||a.residential||a.footway||a.path||"Road name unavailable";
    renderHeading();
  }catch(e){$("headingText").textContent="Heading: "+(readableDirection(current?.heading)||"waiting")+" · Road: temporarily unavailable";}
}
function renderHeading(){
  if(!current)return;
  const direction=readableDirection(current.heading);
  const road=currentRoad||"locating road";
  $("headingText").textContent="Heading "+direction+" · "+road;
}
const alcoholArrival=RoadGuardianAlcoholArrival.create({
 active:()=>!!window.__roadguardianMasterOn, trip:()=>tripActive, distance:tripDistanceMeters,
 canSpeak:()=>!!$("voiceToggle")?.checked&&"speechSynthesis" in window&&!voiceSpeaking,
 persist:trip=>localStorage.setItem("rg_trip_active",JSON.stringify(trip)),
 lookup:async p=>{
  const q='[out:json][timeout:15];(nwr(around:100,'+p.lat+','+p.lon+')["amenity"~"^(bar|pub|nightclub|biergarten)$"];nwr(around:100,'+p.lat+','+p.lon+')["shop"="alcohol"];);out center tags;';
  const r=await fetch("https://overpass-api.de/api/interpreter",{method:"POST",body:q});if(!r.ok)throw Error("Overpass unavailable");return (await r.json()).elements||[];
 },
 reverse:async p=>{const r=await fetch("https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&lat="+p.lat+"&lon="+p.lon);if(!r.ok)throw Error("Reverse geocoding unavailable");return r.json();},
 warn:msg=>{showAlert("Alcohol location safety warning",msg,"warning");speak(msg);addEvent("Alcohol location safety warning",{summary:msg});}
});
const stateLines=RoadGuardianStateLines.create({load:()=>fetch('/state-boundaries.json').then(r=>{if(!r.ok)throw Error('Boundaries unavailable');return r.json();}),status:text=>{const el=$('stateLineStatus');if(el)el.textContent=text;},announce:text=>{if(voiceSpeaking||!$('voiceToggle')?.checked)return false;speak(text);return true;}});
function setLocationGpsStatus(status){
 const tag=$("locationGpsStatus");if(tag)tag.textContent=status;
 const button=$("whereAmIBtn");if(button)button.disabled=false;
}
function updatePosition(pos){
  const previous=current;
  if(window.roadGuardianPosition)window.roadGuardianPosition.accept(pos);
  current={lat:pos.coords.latitude,lon:pos.coords.longitude,fixTime:pos.timestamp,accuracy:pos.coords.accuracy,speed:pos.coords.speed,heading:Number.isFinite(pos.coords.heading)?pos.coords.heading:null}; window.dispatchEvent(new CustomEvent("roadguardian-live-position",{detail:{lat:current.lat,lon:current.lon}})); updateSearchCenterDisplay();
  try{if(Number.isFinite(pos.timestamp))localStorage.setItem("rg_last_gps_fix",JSON.stringify({lat:current.lat,lon:current.lon,time:pos.timestamp}));}catch(_){}
  if(window.__roadguardianMasterOn&&!tripActive)persistTripPoint("start",current);
  if(window.__roadguardianMasterOn&&tripActive)recordTripTrack(current);
  alcoholArrival.update(current,Date.now());
  stateLines.update(current,Date.now());
  if(current.heading==null&&previous&&pos.coords.speed>1.2)current.heading=bearingBetween(previous,current);
  if(window.__roadguardianMasterOn&&!previous){scanUpcoming(true);getWeather();}
  renderHeading();refreshRoadName();updateTurnInstruction();
  if(pendingDestination){const target=pendingDestination;pendingDestination=null;Promise.resolve(drawRouteTo(target)).then(()=>{$("mapRouteMessage").textContent=$("routeStatus").textContent;});}
  $("gpsStatus").textContent="GPS active · ±"+Math.round(current.accuracy)+" m";
  setLocationGpsStatus("GPS active");
  $("locationText").textContent=current.lat.toFixed(5)+", "+current.lon.toFixed(5);
  if(map){updateVehicleMarker();updateMovementTrail();if(mapFollowing&&!mapFollowPaused&&!parkingFinding&&freshMapFix())map.setView([current.lat,current.lon],Math.max(map.getZoom(),16),{animate:true,duration:.4});}
  if(window.__roadguardianMasterOn)updateAutoParking(current,Date.now(),pos.timestamp);if(parkingFinding)renderParkingGuidance();
  const speed=mph(current.speed);$("speed").textContent=speed==null?"--":speed+" MPH";updateDrivingMode(speed);if(speed!=null){const over=speed-Number($("limitInput").value||0);$("overBy").textContent=(over>0?over:0)+" MPH";$("speedState").textContent=over>=Number($("threshold").value)?"Above selected warning threshold":"Within selected threshold";if(over>=Number($("threshold").value)&&Date.now()-lastSpeedAlert>45000){lastSpeedAlert=Date.now();const msg="Warning. GPS speed is approximately "+speed+" miles per hour. The speed limit you entered is "+$("limitInput").value+".";showAlert("Speed warning",msg,"warning");speak(msg);addEvent("Possible speeding event",{summary:speed+" MPH / entered limit "+$("limitInput").value+" MPH"});}}}
function updateDrivingMode(speed){const now=Date.now();if(speed!=null&&speed>=5){drivingIdleSince=0;if(!drivingModeActive){drivingModeActive=true;window.__roadguardianDrivingMode=true;window.dispatchEvent(new CustomEvent("roadguardian:driving-mode",{detail:{active:true}}));addEvent("Driving mode started",{summary:"Automatic GPS movement detection"});showAlert("Driving mode active","GPS, trip monitoring, mapped-ahead alerts and available safety checks are active. Keep your attention on the road.","neutral");scanUpcoming(true);if(now-lastAutoWeather>10*60*1000){lastAutoWeather=now;getWeather();}}}else if(drivingModeActive){if(!drivingIdleSince)drivingIdleSince=now;if(now-drivingIdleSince>=120000){drivingModeActive=false;drivingIdleSince=0;window.__roadguardianDrivingMode=false;window.dispatchEvent(new CustomEvent("roadguardian:driving-mode",{detail:{active:false}}));addEvent("Driving mode ended",{summary:"Vehicle remained below driving-speed threshold"});showAlert("Driving mode paused","Trip monitoring has paused while the vehicle appears stationary.","neutral");}}}
function showAlert(title,msg,kind="neutral"){$("alertBox").className="alert "+kind;$("alertBox").innerHTML="<strong>"+escapeHtml(title)+"</strong><span>"+escapeHtml(msg)+"</span>";}
function startGPS(){if(!navigator.geolocation){showAlert("GPS unavailable","This browser does not support location.","warning");return;}if(watchId!==null)return;watchId=navigator.geolocation.watchPosition(updatePosition,e=>{current=null;updateSearchCenterDisplay();if(window.roadGuardianPosition)window.roadGuardianPosition.fail(e);showAlert("Location error",e.message+" Check location permission and HTTPS.","warning");$("gpsStatus").textContent="GPS unavailable";setLocationGpsStatus("GPS unavailable");},{enableHighAccuracy:true,maximumAge:3000,timeout:15000});if($("locateBtn"))$("locateBtn").textContent="GPS enabled";}
async function getWeather(){if(!current){showAlert("GPS needed","Enable GPS before checking local weather.","warning");return;}$("weather").innerHTML="<strong>Loading local forecast…</strong>";try{const p=await fetch("https://api.weather.gov/points/"+current.lat+","+current.lon,{headers:{"Accept":"application/geo+json"}});if(!p.ok)throw Error("NWS location lookup unavailable");const point=await p.json();const [f,a]=await Promise.all([fetch(point.properties.forecast,{headers:{"Accept":"application/geo+json"}}),fetch(point.properties.forecastHourly,{headers:{"Accept":"application/geo+json"}})]);const forecast=await f.json();const alerts=await fetch("https://api.weather.gov/alerts/active?point="+current.lat+","+current.lon,{headers:{"Accept":"application/geo+json"}}).then(r=>r.json());const period=forecast.properties.periods[0];const alert=alerts.features?.[0]?.properties?.headline;$("weather").innerHTML="<strong>"+escapeHtml(period.name+": "+period.temperature+"°"+period.temperatureUnit+" · "+period.shortForecast)+"</strong><span>"+escapeHtml(period.detailedForecast)+"</span>"+(alert?'<div class="alert warning">'+escapeHtml(alert)+'</div>':"<span>No active NWS alert returned for this point.</span>");addEvent("Weather checked",{summary:period.shortForecast});}catch(e){$("weather").textContent="Weather unavailable: "+e.message;}}
const searchUrl=(q,location,bounded=false,limit=10)=>{let url="https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit="+limit+"&q="+encodeURIComponent(q);if(location){const lat=location.lat,lon=location.lon,dy=(typeof window!=="undefined"?window.RGSmartHandoff?.radiusMiles?.()??5:5)*1609.344/111320,dx=Math.min(180,dy/Math.max(0.01,Math.cos(lat*Math.PI/180)));url+="&viewbox="+[Math.max(-180,lon-dx),Math.min(90,lat+dy),Math.min(180,lon+dx),Math.max(-90,lat-dy)].join(",")+(bounded?"&bounded=1":"");}return url;}
function isUpperCarlton(q){return /\bupper\s+carlton\b/i.test(q||"");}
function guardDestinationResults(q,places){if(!isUpperCarlton(q))return places;const safe=places.filter(p=>/\bupper\s+carlton\b/i.test(p.display_name||"")&&!/\blower\s+carlton\b/i.test(p.display_name||""));if(!safe.length)throw Error("No verified Upper Carlton match. Check the full address before navigating.");return safe;}
function currentSearchLocation(){return current&&Number.isFinite(current.lat)&&Number.isFinite(current.lon)&&Number.isFinite(current.fixTime)&&Date.now()-current.fixTime<=120000&&Date.now()-current.fixTime>=-5000?{lat:current.lat,lon:current.lon}:null;}
function updateSearchCenterDisplay(){const el=$("smart-search-center");if(!el)return;const fix=currentSearchLocation();el.textContent=fix?"Search center: "+fix.lat.toFixed(5)+", "+fix.lon.toFixed(5):"Search center: location needed";}
setInterval(updateSearchCenterDisplay,5000);
function dedupeDestinationPlaces(places,query){
 const normalize=s=>String(s||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
 function address(p){const a=p.address||{};let number=a.house_number,road=a.road||a.pedestrian||a.street;const parts=String(p.display_name||"").split(",").map(x=>x.trim());if(!number||!road){let i=parts.findIndex(x=>/^\d+[a-z]?$/i.test(x));if(i>=0&&parts[i+1]){number=parts[i];road=parts[i+1];}}return number&&road?normalize(number)+"|"+normalize(road):"";}
 const name=x=>normalize(x.name||String(x.display_name||"").split(",")[0]);const family=x=>name(x).replace(/\s+(?:supercenter|pharmacy|visioncenter|vision center|garden center|auto care center)$/,'');
 const out=[];for(const p of places){const key=address(p);const existing=key?out.findIndex(x=>address(x)===key&&family(x)===family(p)&&distanceMeters({lat:Number(x.lat),lon:Number(x.lon)},{lat:Number(p.lat),lon:Number(p.lon)})<161):-1;if(existing<0){out.push(p);continue;}const target=normalize(query);if(name(p)===target&&name(out[existing])!==target)out[existing]=p;}return out.sort((a,b)=>a.distanceMiles-b.distanceMiles);
}
function normalizedPlaceWords(text){return String(text||'').toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim().split(/\s+/).filter(Boolean).reduce((a,w)=>{if(w.length===1&&a.length&&a[a.length-1].length<=2)a[a.length-1]+=w;else a.push(w);return a},[]).filter(w=>w!=='and').map(w=>w.length>4&&w.endsWith('s')?w.slice(0,-1):w);}
function logSearchAttempt(provider,query,location){console.debug("RoadGuardian search attempt",{provider,query,center:{lat:location.lat,lon:location.lon}});}
async function findSmartFallback(query,location,rank){
 const terms=normalizedPlaceWords(query);if(!terms.length)return [];
 const noTown=/\bson\s*$/i.test(query)?query:query.replace(/\s+[^\s,]+\s*$/,'').trim();const expandInitials=s=>s.replace(/\b([a-z]{2,3})\b/gi,(word)=>word.split('').join('. ') + '.');const bases=[query,noTown,expandInitials(query),expandInitials(noTown)];const variants=[...bases,...bases.map(v=>v.replace(/\b([a-z]{4,})s\b/gi,'$1'))].flatMap(v=>[v,v.replace(/\s+(?:and|&)\s+/gi,' ')]).filter((v,i,a)=>v&&a.indexOf(v)===i);
 let collected=[];for(const q of variants){const u='https://photon.komoot.io/api/?limit=50&q='+encodeURIComponent(q)+'&lat='+location.lat+'&lon='+location.lon;logSearchAttempt('Photon',q,location);const r=await fetch(u);if(!r.ok)throw Error('Place search service unavailable');const data=await r.json();
 const matches=(data.features||[]).filter(f=>{const name=normalizedPlaceWords(f.properties?.name);const wanted=normalizedPlaceWords(q);return wanted.length&&wanted.every(w=>name.includes(w))&&f.geometry?.coordinates?.length>=2}).map(f=>{const p=f.properties;return {lat:f.geometry.coordinates[1],lon:f.geometry.coordinates[0],display_name:[p.name,p.housenumber,p.street,p.city||p.locality,p.state,p.postcode,p.country].filter(Boolean).join(', '),address:{house_number:p.housenumber,road:p.street,city:p.city||p.locality,state:p.state,country:p.country,country_code:(p.countrycode||'').toLowerCase()}}});collected.push(...matches);
 }
 if(!collected.length){logSearchAttempt('Nominatim unbounded',query,location);const r=await fetch(searchUrl(query,location,false,50));if(!r.ok)throw Error('Place search service unavailable');collected.push(...await r.json());}return rank(collected);
}
async function findDestinations(query,includeAlternatives=false,tightOnly=false){
 const location=currentSearchLocation();if(!location)throw Error("Location needed: allow location in Safari and wait for a current GPS fix, then try again");
 const rank=places=>places.filter(p=>p.lat!=null&&p.lon!=null&&Number.isFinite(Number(p.lat))&&Number.isFinite(Number(p.lon))).map(p=>({...p,searchCenter:{lat:location.lat,lon:location.lon},distanceMiles:distanceMeters(location,{lat:Number(p.lat),lon:Number(p.lon)})/1609.344})).sort((a,b)=>a.distanceMiles-b.distanceMiles);
 if(includeAlternatives){
  const radius=typeof window!=="undefined"?window.RGSmartHandoff?.radiusMiles?.()??50:50;
  logSearchAttempt("Nominatim bounded",query,location);const r=await fetch(searchUrl(query,location,true,50));if(!r.ok)throw Error("Place search service unavailable");const bounded=rank(await r.json());
  const extra=!tightOnly&&query.trim().split(/\s+/).length>1?await findSmartFallback(query,location,rank):[];
  const unique=[];for(const p of [...bounded,...extra]){if(!unique.some(x=>x.display_name===p.display_name&&Math.abs(Number(x.lat)-Number(p.lat))<0.00001&&Math.abs(Number(x.lon)-Number(p.lon))<0.00001))unique.push(p);}
  return dedupeDestinationPlaces(guardDestinationResults(query,unique),query).filter(p=>p.distanceMiles<=radius);
 }
 let places=[];for(const bounded of (query.includes(",")?[false]:[true,false])){logSearchAttempt(bounded?"Nominatim bounded":"Nominatim unbounded",query,location);const r=await fetch(searchUrl(query,location,bounded));if(!r.ok)throw Error("Place search service unavailable");places=rank(await r.json());if(places.length){try{return dedupeDestinationPlaces(guardDestinationResults(query,places),query);}catch(e){if(!bounded)throw e;}}}
 const url="https://photon.komoot.io/api/?limit=10&q="+encodeURIComponent(query)+"&lat="+location.lat+"&lon="+location.lon;
 logSearchAttempt("Photon",query,location);const pr=await fetch(url);if(!pr.ok)throw Error("Place search service unavailable");const data=await pr.json();
 const terms=query.trim().split(/\s+/),business=terms[0].toLowerCase();
 const photon=rank((data.features||[]).filter(f=>f.properties?.name?.toLowerCase().includes(business)&&f.geometry?.coordinates?.length>=2).map(f=>({lat:f.geometry.coordinates[1],lon:f.geometry.coordinates[0],display_name:[f.properties.name,f.properties.housenumber,f.properties.street,f.properties.city||f.properties.locality,f.properties.state,f.properties.country].filter(Boolean).join(", "),address:{house_number:f.properties.housenumber,road:f.properties.street,city:f.properties.city||f.properties.locality,state:f.properties.state,country:f.properties.country}})));
 if(photon.length||isUpperCarlton(query))return dedupeDestinationPlaces(guardDestinationResults(query,photon),query);
 return photon;
}

function weatherCondition(code){if(code==null)return "Conditions unavailable";if(code>=95&&code<=99)return "Thunderstorm forecast";if(code>=71&&code<=77||code>=85&&code<=86)return "Snow or snow showers";if(code>=51&&code<=67||code>=80&&code<=82)return "Rain or showers";if(code===45||code===48)return "Fog";if(code===0)return "Clear";if(code>=1&&code<=3)return "Partly cloudy / cloudy";return "Conditions unavailable";}
function weatherIcon(code,day=true){if(code==null)return "❔";if(code>=95)return "⛈️";if(code>=71&&code<=77||code>=85&&code<=86)return "🌨️";if(code>=51&&code<=67||code>=80&&code<=82)return "🌧️";if(code===45||code===48)return "🌫️";if(code===0)return day?"☀️":"🌙";if(code>=1&&code<=3)return day?"🌤️":"☁️";return "❔";}
function weatherValue(v,unit=""){return v==null?"Unavailable":(Number.isInteger(v)?v:Number(v.toFixed(1)))+unit;}
function weatherElement(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
let tripWeatherGeneration=0;
async function checkTripWeather(){
 const generation=++tripWeatherGeneration,out=$("tripWeatherResults"),start=$("tripWeatherStart").value,end=$("tripWeatherEnd").value;
 if(!start||!end||end<start){out.textContent="Choose a first and last travel day in order.";return;}
 const routeVersion=routeRequestVersion;
 const points=navigationGeometry.length?[navigationGeometry[0],navigationGeometry[Math.floor((navigationGeometry.length-1)/2)],navigationGeometry[navigationGeometry.length-1]]:current?[current]:[];
 if(!points.length){out.textContent="No GPS location or RoadGuardian route is available. Turn on location or plan a route first.";return;}
 out.textContent="Loading Open-Meteo trip forecast...";
 const results=await Promise.all(points.map(async(p,i)=>{const label=points.length===1?"Current location":["Route start","Route midpoint","Route destination"][i];
  const q=new URLSearchParams({latitude:String(p.lat),longitude:String(p.lon),current:"temperature_2m,weather_code,is_day",hourly:"temperature_2m,weather_code,is_day",daily:"weather_code,precipitation_probability_max,rain_sum,snowfall_sum,wind_speed_10m_max,temperature_2m_max,temperature_2m_min",temperature_unit:"fahrenheit",wind_speed_unit:"mph",precipitation_unit:"inch",timezone:"auto",forecast_days:"16"});
  try{const r=await fetch("https://api.open-meteo.com/v1/forecast?"+q,{cache:"no-store"});if(!r.ok)throw Error();const d=await r.json();if(!d.daily?.time?.length)throw Error();return {label,d};}catch{return {label,error:true};}
 }));
 if(generation!==tripWeatherGeneration||routeVersion!==routeRequestVersion){if(generation===tripWeatherGeneration)out.textContent="Route changed. Check trip weather again.";return;}
 const cards=results.map(({label,d,error})=>{const card=weatherElement("section","tw-card");card.append(weatherElement("h3","",label));if(error){card.append(weatherElement("p","","Forecast unavailable. Check your internet connection."));return card;}
  const now=d.current||{},day=now.is_day!==0;card.append(weatherElement("div","tw-current",weatherIcon(now.weather_code,day)+" "+weatherValue(now.temperature_2m,"°")+"F"));card.append(weatherElement("p","tw-condition","Current: "+weatherCondition(now.weather_code)+" · local time "+(now.time||"unavailable")+" ("+(d.timezone||"local")+")"));
  card.append(weatherElement("h4","","Next hours (local time)"));const hours=weatherElement("div","tw-hours");const h=d.hourly||{};let first=(h.time||[]).findIndex(t=>t>=String(now.time||"").slice(0,13)+":00");if(first<0)first=0;for(let j=first;j<Math.min(first+6,(h.time||[]).length);j++){const item=weatherElement("div","tw-hour");item.append(weatherElement("span","",h.time[j].replace("T"," ")),weatherElement("span","tw-icon",weatherIcon(h.weather_code?.[j],h.is_day?.[j]!==0)),weatherElement("strong","",weatherValue(h.temperature_2m?.[j],"°")),weatherElement("span","",weatherCondition(h.weather_code?.[j])));hours.append(item);}if(!hours.childNodes.length)hours.textContent="Hourly forecast unavailable.";card.append(hours);
  const daily=d.daily;function addDaily(title,predicate){card.append(weatherElement("h4","",title));let count=0;daily.time.forEach((date,j)=>{if(!predicate(date,j))return;count++;const row=weatherElement("div","tw-day");row.append(weatherElement("strong","tw-date",date),weatherElement("span","tw-icon",weatherIcon(daily.weather_code?.[j])),weatherElement("span","tw-description",weatherCondition(daily.weather_code?.[j])),weatherElement("strong","tw-range",weatherValue(daily.temperature_2m_min?.[j],"°")+" / "+weatherValue(daily.temperature_2m_max?.[j],"°")),weatherElement("span","tw-details","Precipitation chance "+weatherValue(daily.precipitation_probability_max?.[j],"%")+" · rain "+weatherValue(daily.rain_sum?.[j]," in")+" · snow "+weatherValue(daily.snowfall_sum?.[j]," in")+" · max wind "+weatherValue(daily.wind_speed_10m_max?.[j]," mph")));card.append(row);});return count;}addDaily("16-day forecast (local dates)",(date,j)=>j<16);const count=addDaily("Travel-day forecast · "+start+" to "+end,date=>date>=start&&date<=end);if(!count)card.append(weatherElement("p","","Selected travel dates are outside the available forecast."));else if(start<daily.time[0]||end>daily.time[daily.time.length-1])card.append(weatherElement("p","","Some selected travel dates are outside the available forecast."));return card;});
 out.replaceChildren(...cards,weatherElement("p","hint","Source: Open-Meteo. Current and hourly forecasts are for now, not necessarily when you reach this point. Daily figures cover the whole local day, not the entire route. Thunderstorm wording is based on forecast codes, not a probability. Tornado warnings are not provided."));
}
$("tripWeatherButton").addEventListener("click",checkTripWeather);async function prepareMapTrip(){const from=$("mapFromInput").value.trim(),final=$("mapFinalInput").value.trim();if(!final)throw Error("Enter a final destination.");plannedOrigin=from?await geocodeStop(from):null;const destination=await geocodeStop(final);activeDestination=destination;routeStops=[];clearActiveNavigation();$("destination").value=final;return destination;}
$("mapRouteForm").addEventListener("submit",async e=>{e.preventDefault();const msg=$("mapRouteMessage");msg.textContent="Finding places and route…";try{centerOnVehicle();const destination=await prepareMapTrip(),q=$("mapRouteInput").value.trim();if(q)routeStops.push(await geocodeStop(q));await drawRouteTo(destination);msg.textContent=$("routeStatus").textContent;$("mapRouteInput").value="";}catch(err){msg.textContent="Route unavailable: "+err.message;}});
$("mapAddStop").addEventListener("click",async()=>{const q=$("mapRouteInput").value.trim(),msg=$("mapRouteMessage");if(!q){msg.textContent="Enter a stop address or town.";return;}msg.textContent="Finding stop and updating route…";try{if(navigationFinished)throw Error("Trip complete. Start a new route to add stops.");if(!activeDestination){centerOnVehicle();await prepareMapTrip();}if(routeStops.length>=24)throw Error("This route supports up to 24 intermediate stops.");const destination=activeDestination,stop=await geocodeStop(q);if(destination!==activeDestination)throw Error("Destination changed; add the stop again.");if(routeStops.some(p=>tripDistanceMeters(p,stop)<10))throw Error("That stop is already on the trip.");routeStops.push(stop);if(current&&plannedOrigin&&tripDistanceMeters(current,plannedOrigin)>200)plannedOrigin=null;await drawRouteTo(destination);$("mapRouteInput").value="";msg.textContent=$("routeStatus").textContent;}catch(err){msg.textContent="Stop unavailable: "+err.message;}});
$("mapAlternative").addEventListener("click",async()=>{const msg=$("mapRouteMessage");if(!activeDestination||navigationFinished){msg.textContent="Start an active route first.";return;}msg.textContent="Finding another way through remaining stops…";await drawRouteTo(activeDestination,{alternative:true});msg.textContent=$("routeStatus").textContent;});
function saveActiveNavigation(){try{localStorage.setItem("rg_navigation_resume",JSON.stringify({destination:activeDestination,stops:routeStops}));}catch(e){$("mapRouteMessage").textContent="Could not save this trip on this device.";}} function clearActiveNavigation(){try{localStorage.removeItem("rg_navigation_resume");}catch(e){}} const mapTurnObserver=new MutationObserver(()=>{$("mapTurnMessage").textContent=$("turnInstruction").textContent;});mapTurnObserver.observe($("turnInstruction"),{childList:true,subtree:true,characterData:true}); let routeStops=[],routeStopMarkers=[],plannedOrigin=null;
async function geocodeStop(query){
 const found=await findDestinations(query);if(!found.length)throw Error("I couldn't find "+query);
 const p=found[0];return {lat:Number(p.lat),lon:Number(p.lon),display_name:p.display_name};
}
function renderStops(){const el=$("routeStopList");if(el)el.textContent=(routeStops.length?routeStops.map((s,i)=>(i+1)+". "+s.display_name).join(" → "):"No intermediate stops")+(activeDestination?" → Destination: "+activeDestination.display_name:"");}
async function addVerbalStop(query){
 const name=String(query||"").trim().replace(/[.!?]+$/,"");if(!name)return;
 if(!activeDestination){voiceReply("Choose a destination first, then add a stop.");return;}
 if(navigationFinished){voiceReply("Trip complete. Start a new route to add stops.");return;} if(routeStops.length>=24){voiceReply("The route has reached its waypoint limit.");return;}
 try{voiceReply("Finding your stop at "+name+".");const destination=activeDestination,stop=await geocodeStop(name);if(destination!==activeDestination){voiceReply("The destination changed. Please add the stop again.");return;}const previous=routeStops[routeStops.length-1]||plannedOrigin||current;if(previous&&tripDistanceMeters(previous,stop)<10)throw Error("That is already the previous point. Enter the next place instead.");routeStops.push(stop);renderStops();if(current&&plannedOrigin&&tripDistanceMeters(current,plannedOrigin)>200)plannedOrigin=null;const ok=await drawRouteTo(destination);voiceReply("Added stop "+routeStops.length+": "+stop.display_name+(ok===true?". Route updated.":ok===null?". Waiting for GPS.":". Route could not be updated."));}catch(e){voiceReply("I couldn't add that stop. "+e.message);}
}
function stopNumber(w){return ({one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,first:1,second:2,third:3,fourth:4,fifth:5,sixth:6,seventh:7,eighth:8,ninth:9,tenth:10})[w]||Number(w);}
async function editStop(from,to){if(!Number.isInteger(from)||from<1||from>routeStops.length||to!==null&&(!Number.isInteger(to)||to<1||to>routeStops.length)){voiceReply("That stop number is not in the list. Say list stops to hear the order.");return;}const item=routeStops.splice(from-1,1)[0];if(to!==null)routeStops.splice(to-1,0,item);renderStops();const ok=await drawRouteTo(activeDestination);voiceReply((to===null?"Removed "+item.display_name:"Moved "+item.display_name+" to stop "+to)+(ok===true?". Route updated.":ok===null?". Waiting for GPS.":". Route could not be updated."));}
let guidanceMuteState=false;
function guidanceMuted(){return guidanceMuteState;}
function initGuidanceControl(){const b=$("guidanceMute");if(!b)return;try{guidanceMuteState=localStorage.getItem("rg_guidance_muted")==="1";}catch(e){}const render=()=>{b.textContent=guidanceMuteState?"🔇 Guidance muted":"🔊 Guidance on";b.setAttribute("aria-pressed",String(guidanceMuteState));b.setAttribute("aria-label",guidanceMuteState?"Unmute turn guidance":"Mute turn guidance");};b.addEventListener("click",()=>{guidanceMuteState=!guidanceMuteState;try{localStorage.setItem("rg_guidance_muted",guidanceMuteState?"1":"0");}catch(e){}render();});render();}
initGuidanceControl();
let navigationSteps=[],navigationIndex=0,navigationPrompts=new Set(),navigationPreviousDistance=null,navigationFinished=false,navigationRerouting=false,navigationGeometry=[];
function turnText(step){const m=step.maneuver||{},type=m.type||"turn",modifier=m.modifier||"",road=step.name?" onto "+step.name:"";if(type==="arrive")return "Arrive at "+(step.name||"your destination");if(type==="roundabout"||type==="rotary")return "Enter the roundabout"+(m.exit?" and take exit "+m.exit:"")+road;if(type==="merge")return "Merge"+(modifier?" "+modifier:"")+road;if(type==="fork")return "At the fork, keep "+(modifier||"along the route")+road;if(type==="continue"||type==="new name"||type==="notification")return "Continue"+(modifier?" "+modifier:"")+road;return "Turn "+(modifier||"as shown")+road;}
function distanceToRoute(point,vertices){
 const cos=Math.cos(point.lat*Math.PI/180),scale=111320;let nearest=Infinity;
 for(let i=0;i<vertices.length;i++){const a=vertices[i],b=vertices[Math.min(i+1,vertices.length-1)];const ax=(a.lon-point.lon)*cos*scale,ay=(a.lat-point.lat)*scale,bx=(b.lon-point.lon)*cos*scale,by=(b.lat-point.lat)*scale,dx=bx-ax,dy=by-ay,t=(dx||dy)?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy))):0;nearest=Math.min(nearest,Math.hypot(ax+t*dx,ay+t*dy));}return nearest;
}
function updateTurnInstruction(){
 const el=$("turnInstruction");if(!el||!current||!navigationSteps.length||navigationFinished)return;
 if(navigationGeometry.length&&distanceToRoute(current,navigationGeometry)>200){
  el.textContent="You appear off route. Recalculating. Follow posted signs.";
  if(!navigationRerouting&&activeDestination){navigationRerouting=true;if(!guidanceMuted())speak("You appear off route. Recalculating.");Promise.resolve(drawRouteTo(activeDestination)).finally(()=>{navigationRerouting=false;});}return;
 }
 let step=navigationSteps[navigationIndex],distance=tripDistanceMeters(current,step.point);
 if(step.maneuver.type==="arrive"&&distance<=12){if(step.intermediate){const stop=routeStops.shift();plannedOrigin=null;saveActiveNavigation();setWazeCoordinates($("routeWazeLink"),routeStops[0]||activeDestination);renderStops();navigationIndex++;navigationPreviousDistance=null;el.textContent="Arrived at stop: "+(stop?.display_name||step.stopName)+". Continuing to the next location.";if(!guidanceMuted())speak(el.textContent);return;}navigationFinished=true;clearActiveNavigation();el.textContent="Arrived at "+(step.stopName||step.name||"your destination")+". Navigation complete.";if(!guidanceMuted())speak(el.textContent);return;}
 if(navigationPreviousDistance!==null&&navigationPreviousDistance>12&&distance>navigationPreviousDistance+20){
  el.textContent="Navigation position uncertain. Recalculating. Follow posted signs.";
  if(!navigationRerouting&&activeDestination){navigationRerouting=true;if(!guidanceMuted())speak("Navigation position uncertain. Recalculating.");Promise.resolve(drawRouteTo(activeDestination)).finally(()=>{navigationRerouting=false;});}return;
 }
 const passed=navigationPreviousDistance!==null&&navigationPreviousDistance<=12&&distance>navigationPreviousDistance+3;
 if(passed&&navigationIndex<navigationSteps.length-1){navigationIndex++;navigationPreviousDistance=null;step=navigationSteps[navigationIndex];distance=tripDistanceMeters(current,step.point);}
 navigationPreviousDistance=distance;
 const text=turnText(step),rounded=distance<160?Math.max(10,Math.round(distance*3.28084/50)*50)+" feet":(distance/1609.344).toFixed(1)+" miles";
 el.textContent="Next: "+text+" in about "+rounded+". Follow posted signs; GPS and route instructions can be inaccurate.";
 const stage=distance<=12?"now":distance<=100?"approach":null,key=navigationIndex+":"+stage;
 if(stage&&!navigationPrompts.has(key)){navigationPrompts.add(key);if(!guidanceMuted()&&$("voiceToggle")?.checked)speak(stage==="now"?(step.maneuver.type==="turn"?"Turn now.":text+" now."):"In about "+rounded+", "+text+".");}
}
let routeRequestVersion=0;
function nextRealTurn(steps){let distance=0;for(const step of steps){const m=step.maneuver||{},v=(m.modifier||"").toLowerCase();if(m.type==="arrive")break;let direction=null;if(m.type!=="depart"){if(v.includes("uturn")||v.includes("u-turn"))direction="uturn";else if(v.includes("left"))direction="left";else if(v.includes("right"))direction="right";}if(direction)return {direction,distance,name:step.name||"unnamed road"};if(!Number.isFinite(step.distance))return null;distance+=Math.max(0,step.distance);}return null;}
function chooseDifferentTurn(routes,currentSteps,currentGeometry,expectedLegs){const existing=nextRealTurn(currentSteps);if(!existing||!currentGeometry.length)return null;let best=null;for(const route of routes||[]){if(route.legs?.length!==expectedLegs||!route.geometry?.coordinates?.length)continue;const next=nextRealTurn(route.legs[0]?.steps||[]);if(!next||next.direction===existing.direction)continue;const shape=route.geometry.coordinates;if(shape.length===currentGeometry.length&&shape.every(([lon,lat],i)=>Math.abs(lon-currentGeometry[i].lon)<0.000001&&Math.abs(lat-currentGeometry[i].lat)<0.000001))continue;if(!best||next.distance<best.turn.distance)best={route,turn:next};}return best;}
async function drawRouteTo(d,options={}){
 if(!d)return false;activeDestination=d;setWazeCoordinates($("routeWazeLink"),routeStops[0]||d);renderStops();const requestVersion=++routeRequestVersion;
 if(!current){pendingDestination=d;$("routeStatus").textContent="Destination found. Waiting for GPS permission to calculate your route…";startGPS();return null;}
 try{
  let waypoints=[...routeStops,d];const requestedStops=routeStops.slice(),requestedIndex=navigationIndex,requestedGeometry=navigationGeometry;
  if(waypoints.length>25)throw Error("This route has reached the waypoint limit.");
  if(!freshMapFix())throw Error("Current GPS location unavailable. Wait for a fresh GPS fix and try again."); const origin=(!options.alternative&&!navigationRerouting&&plannedOrigin)?plannedOrigin:current; let coords=[origin,...waypoints].map(p=>p.lon+","+p.lat).join(";");
  let optimization="";
  if(routeStops.length>1&&!options.alternative&&!navigationRerouting){const optimized=await fetch("https://router.project-osrm.org/trip/v1/driving/"+coords+"?source=first&destination=last&roundtrip=false&overview=false&steps=false");if(!optimized.ok)throw Error("Stop-order service unavailable; route not updated.");const result=await optimized.json();if(requestVersion!==routeRequestVersion)return false;if(result.code!=="Ok"||!result.waypoints||result.waypoints.length!==waypoints.length+1)throw Error("Could not order all stops; route not updated.");const reordered=routeStops.map((stop,i)=>({stop,index:result.waypoints[i+1].waypoint_index})).sort((a,b)=>a.index-b.index);if(result.waypoints[0].waypoint_index!==0||result.waypoints[result.waypoints.length-1].waypoint_index!==waypoints.length||new Set(reordered.map(x=>x.index)).size!==routeStops.length||reordered.some(x=>x.index<1||x.index>routeStops.length))throw Error("Stop order could not be verified; route not updated.");routeStops=reordered.map(x=>x.stop);waypoints=[...routeStops,d];coords=[origin,...waypoints].map(p=>p.lon+","+p.lat).join(";");optimization="Suggested road-time order · ";renderStops();setWazeCoordinates($("routeWazeLink"),routeStops[0]||d);}
  const route=await fetch("https://router.project-osrm.org/route/v1/driving/"+coords+"?overview=full&geometries=geojson&steps=true"+(options.alternative?"&alternatives=3":""));
  if(!route.ok)throw Error("Routing service unavailable");
  const data=await route.json();if(requestVersion!==routeRequestVersion)return false;if(!data.routes?.length)throw Error("No driving route returned");if(options.alternative){if(activeDestination!==d||navigationIndex!==requestedIndex||navigationGeometry!==requestedGeometry||routeStops.length!==requestedStops.length||routeStops.some((stop,i)=>stop!==requestedStops[i])||!freshMapFix()||tripDistanceMeters(origin,current)>100)throw Error("Trip or position changed while searching. Current route unchanged; try again.");const alt=chooseDifferentTurn(data.routes,navigationSteps.slice(navigationIndex),navigationGeometry,waypoints.length);if(!alt)throw Error("No route with a different next turn was found. Current route unchanged.");data.routes=[alt.route];options.turn=alt.turn;}
  navigationSteps=(data.routes[0].legs||[]).flatMap((leg,legIndex,legs)=>(leg.steps||[]).filter(step=>step.maneuver?.type!=="depart").map(step=>({...step,intermediate:step.maneuver?.type==="arrive"&&legIndex<legs.length-1,stopName:waypoints[legIndex]?.display_name}))).filter(step=>Array.isArray(step.maneuver?.location)).map(step=>({...step,point:{lon:Number(step.maneuver.location[0]),lat:Number(step.maneuver.location[1])}})).filter(step=>Number.isFinite(step.point.lat)&&Number.isFinite(step.point.lon));
  navigationIndex=0;navigationPrompts=new Set();navigationPreviousDistance=null;navigationFinished=false;navigationGeometry=(data.routes[0].geometry.coordinates||[]).map(([lon,lat])=>({lon,lat}));stateLines.setRoute(navigationGeometry);
  $("turnInstruction").hidden=false;if(navigationSteps.length)updateTurnInstruction();else $("turnInstruction").textContent="Turn instructions unavailable for this route. Follow posted signs.";

  if(routeLayer&&map)map.removeLayer(routeLayer);
  if(map)routeLayer=L.geoJSON(data.routes[0].geometry,{style:{color:"#35c58b",weight:5}}).addTo(map);
  routeStopMarkers.forEach(m=>map.removeLayer(m));routeStopMarkers=[];
  if(map){if(plannedOrigin&&!options.alternative&&!navigationRerouting){const icon=L.divIcon({className:"route-pin route-pin-origin",html:"F",iconSize:[28,28],iconAnchor:[14,28]});const m=L.marker([plannedOrigin.lat,plannedOrigin.lon],{icon}).addTo(map).bindPopup("From: "+escapeHtml(plannedOrigin.display_name));routeStopMarkers.push(m);}waypoints.forEach((stop,i)=>{const isDestination=i===waypoints.length-1;const icon=L.divIcon({className:"route-pin "+(isDestination?"route-pin-destination":"route-pin-stop"),html:isDestination?"D":String(i+1),iconSize:[28,28],iconAnchor:[14,28]});const m=L.marker([stop.lat,stop.lon],{icon}).addTo(map).bindPopup((isDestination?"Destination":"Stop "+(i+1))+": "+escapeHtml(stop.display_name));routeStopMarkers.push(m);});if(!mapFollowing)map.fitBounds(routeLayer.getBounds(),{padding:[20,20]});}
  const miles=(data.routes[0].distance/1609.34).toFixed(1),mins=Math.round(data.routes[0].duration/60);
  const names=[origin.display_name||"current GPS",...waypoints.map(w=>w.display_name)];$("routeStatus").textContent=(options.alternative?"Alternative selected: "+options.turn.direction+" onto "+options.turn.name+" after about "+Math.round(options.turn.distance)+" m. Earliest different turn among routes returned; first available turn not verified. Traffic and closures not checked. ":optimization)+"Route · "+miles+" miles · about "+mins+" min. "+waypoints.map((w,i)=>"Leg "+(i+1)+": "+names[i]+" → "+(i===waypoints.length-1?"Destination: ":"Stop "+(i+1)+": ")+names[i+1]).join(" | ");
  if(!navigationFinished)saveActiveNavigation(); addEvent("Multi-stop route planned",{summary:routeStops.length+" stops · "+miles+" miles · "+mins+" min"});
  scanUpcoming(true);getWeather();return true;
 }catch(e){if(requestVersion===routeRequestVersion){if(!options.alternative){navigationSteps=[];navigationGeometry=[];stateLines.setRoute([]);$("turnInstruction").textContent="Route unavailable. Follow posted signs.";}$("routeStatus").textContent="Route unavailable: "+e.message;}return false;}
}

async function navigateNearestPlace(query){
 const target=String(query||"").trim();
 if(!current){voiceReply("Getting your GPS location so I can find the nearest "+target+".");startGPS();return;}
 if(/mcdonald'?s|mcdonalds/i.test(target)){
  const q='[out:json][timeout:20];(nwr(around:20000,'+current.lat+','+current.lon+')["name"~"McDonald",i]["amenity"~"fast_food|restaurant"];);out center tags;';
  const response=await fetch("https://overpass-api.de/api/interpreter",{method:"POST",headers:{"content-type":"text/plain;charset=UTF-8"},body:q});
  if(!response.ok)throw Error("Nearby restaurant search is temporarily unavailable.");
  const data=await response.json();
  const candidates=(data.elements||[]).map(x=>({lat:Number(x.lat??x.center?.lat),lon:Number(x.lon??x.center?.lon),display_name:[x.tags?.name,x.tags?.["addr:street"],x.tags?.["addr:city"]].filter(Boolean).join(", ")||"McDonald's"})).filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lon));
  candidates.sort((a,b)=>tripDistanceMeters(current,a)-tripDistanceMeters(current,b));
  if(!candidates.length)throw Error("No mapped McDonald's was found within 20 km of your current GPS location.");
  const d=candidates[0];routeStops=[];$("destination").value=d.display_name;
  voiceReply("I found the nearest mapped McDonald's: "+d.display_name+". Calculating driving directions.");await drawRouteTo(d);return;
 }
 throw Error("Nearest-place routing is not available for that category yet. Ask for a specific address or destination.");
}
async function searchDestination(asStop=false,fromVoice=false){const q=$("destination").value.trim();if(!q)return;if(asStop){await addVerbalStop(q);return;}try{$("routeStatus").textContent="Finding destination…";const a=await findDestinations(q);if(!a.length)throw Error("No matching place found");const d=a[0];d.lat=Number(d.lat);d.lon=Number(d.lon);if(map&&!mapFollowing)map.setView([d.lat,d.lon],14);routeStops=[];plannedOrigin=null;clearActiveNavigation();addEvent("Destination selected",{summary:d.display_name});const result=await drawRouteTo(d);if(fromVoice)voiceReply(result===true?"Route ready to "+d.display_name+".":result===null?"Destination found: "+d.display_name+". Waiting for GPS location or permission.":"Destination found, but routing failed. Check route status.");}catch(e){$("routeStatus").textContent="Destination search failed: "+e.message;if(fromVoice)voiceReply("Destination search failed. "+e.message);}}
async function nearby(kind){if(!current){showAlert("GPS needed","Enable GPS to search nearby places.","warning");return;}const tags={fuel:'node["amenity"="fuel"]',restaurant:'node["amenity"="restaurant"]',cafe:'node["amenity"="cafe"]',toilets:'node["amenity"="toilets"]'};const query='[out:json][timeout:15];('+tags[kind]+'(around:5000,'+current.lat+','+current.lon+'););out center 12;';$("nearbyResults").textContent="Searching OpenStreetMap…";try{const r=await fetch("https://overpass-api.de/api/interpreter",{method:"POST",body:query});const data=await r.json();const items=(data.elements||[]).slice(0,10);$("nearbyResults").innerHTML=items.length?items.map(x=>{const lat=x.lat??x.center?.lat,lon=x.lon??x.center?.lon,name=x.tags?.name||kind;return '<div class="result"><strong>'+escapeHtml(name)+'</strong><span>'+escapeHtml(x.tags?.["addr:street"]||"Nearby mapped place")+'</span>'+(lat?'<br><a target="_blank" rel="noopener" href="https://waze.com/ul?ll='+lat+','+lon+'&amp;navigate=yes">Open in Waze</a>':"")+'</div>';}).join(""):"No mapped places found nearby.";addEvent("Nearby search",{summary:kind+" · "+items.length+" results"});}catch(e){$("nearbyResults").textContent="Nearby search failed: "+e.message;}}

const announcedUpcoming=new Map();let lastUpcomingScan=0,lastUpcomingPosition=null;
function distanceMeters(a,b){const R=6371000,rad=x=>x*Math.PI/180,dLat=rad(b.lat-a.lat),dLon=rad(b.lon-a.lon),v=Math.sin(dLat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLon/2)**2;return 2*R*Math.atan2(Math.sqrt(v),Math.sqrt(1-v));}
function upcomingBearing(a,b){return bearingBetween(a,b);}
function formatUpcomingDistance(m){
 if(m<=180)return Math.max(1,Math.round(m*3.28084/50)*50)+" feet";
 if(m<1609)return Math.max(1,Math.round(m/160.934)/10)+" miles";
 return (m/1609.34).toFixed(1)+" miles";
}
function classifyUpcoming(x){
 const t=x.tags||{},name=t.name||"",stopSign=[t.traffic_sign,t["traffic_sign:forward"],t["traffic_sign:backward"]].some(v=>v&&/(^|[;| ])(?:US:)?stop(?:$|[;| ])/i.test(v));
 if(t.enforcement==="maxspeed"||t.highway==="speed_camera"||/speed.?camera/i.test(name))return {type:"Speed camera",label:name||"Mapped speed camera",icon:"📷"};
 if(t.highway==="stop"||stopSign)return {type:"Stop sign",label:name||"Stop sign",icon:"🛑"};
 if(t.highway==="construction"||t.highway==="road_works"||t.construction||t.road_works==="yes"||t.traffic_calming==="construction")return {type:"Construction",label:name||"Road construction",icon:"🚧"};
 if(t.highway==="motorway_junction"||t.junction==="motorway_junction"||t["motorway_junction"])return {type:"Highway exit",label:name||(t.ref?"Exit "+t.ref:"Highway exit"),icon:"↗️"};
 if(t.restriction==="no_u_turn"||t.restriction==="no_u_turn:conditional"||t["restriction:motorcar"]==="no_u_turn"||t["restriction:bus"]==="no_u_turn")return {type:"No U-turn restriction",label:name||"No U-turn",icon:"↩️"};
 if(t.traffic_calming&&/^(bump|hump|table|cushion|chicane)$/i.test(t.traffic_calming))return {type:"Speed bump",label:name||"Speed bump",icon:"⚠️"};
 if(t.hazard||t.road_hazard)return {type:"Road hazard",label:name||String(t.hazard||t.road_hazard).replace(/_/g," "),icon:"⚠️"};
 if(t.traffic_calming)return {type:"Road hazard",label:name||"Traffic calming feature",icon:"⚠️"};
 if(t.amenity==="fuel")return {type:"Gas station",label:name||"Gas station",icon:"⛽"};
 if(t.amenity==="bank")return {type:"Bank",label:name||"Bank",icon:"🏦"};
 if(t.amenity==="fast_food"||/mcdonald/i.test(name))return {type:"Fast food",label:name||"Fast-food restaurant",icon:"🍔"};
 return null;
}
async function scanUpcoming(force=false){
 if(!current){$("upcomingStatus").textContent="Enable GPS first.";return;}
 const now=Date.now();
 if(!force&&now-lastUpcomingScan<15000)return;
 if(!force&&current.speed!=null&&current.speed<1.5)return;
 if(!force&&lastUpcomingPosition&&distanceMeters(current,lastUpcomingPosition)<100)return;
 lastUpcomingScan=now;lastUpcomingPosition={lat:current.lat,lon:current.lon};
 $("upcomingStatus").textContent="Checking mapped places and road features ahead…";
 const q='[out:json][timeout:25];(nwr(around:3000,'+current.lat+','+current.lon+')["amenity"~"^(fuel|bank|fast_food)$"];nwr(around:3000,'+current.lat+','+current.lon+')["traffic_calming"];nwr(around:3000,'+current.lat+','+current.lon+')["highway"~"^(stop|construction|road_works|motorway_junction|speed_camera)$"];nwr(around:3000,'+current.lat+','+current.lon+')["construction"];nwr(around:3000,'+current.lat+','+current.lon+')["road_works"];nwr(around:3000,'+current.lat+','+current.lon+')["hazard"];nwr(around:3000,'+current.lat+','+current.lon+')["road_hazard"];nwr(around:3000,'+current.lat+','+current.lon+')["enforcement"="maxspeed"];nwr(around:3000,'+current.lat+','+current.lon+')["junction"="motorway_junction"];nwr(around:3000,'+current.lat+','+current.lon+')["restriction"~"no_u_turn"];nwr(around:3000,'+current.lat+','+current.lon+')["name"~"McDonald",i];);out center tags;';
 try{
  const response=await fetch("https://overpass-api.de/api/interpreter",{method:"POST",body:q});
  if(!response.ok)throw Error("Map data service returned "+response.status);
  const data=await response.json(),items=[];
  for(const x of data.elements||[]){
   const feature=classifyUpcoming(x);if(!feature)continue;
   const lat=x.lat??x.center?.lat,lon=x.lon??x.center?.lon;if(!Number.isFinite(lat)||!Number.isFinite(lon))continue;
   const dest={lat,lon},distance=distanceMeters(current,dest),bearing=upcomingBearing(current,dest);
   const diff=Math.abs(((bearing-(current.heading??bearing)+540)%360)-180);
   if(distance>2200||diff>65)continue;
   items.push({...feature,lat,lon,distance,bearing,id:String(x.type)+":"+x.id});
  }
  items.sort((a,b)=>a.distance-b.distance);
  $("upcomingResults").innerHTML=items.length?items.slice(0,12).map(x=>'<div class="result upcoming-result"><strong>'+x.icon+' '+escapeHtml(x.label)+'</strong><span>'+escapeHtml(x.type)+' · '+formatUpcomingDistance(x.distance)+' ahead</span><a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination='+x.lat+','+x.lon+'">Directions</a></div>').join(""):"No matching mapped features found ahead in the next 2.2 km.";
  $("upcomingStatus").textContent="Updated "+new Date().toLocaleTimeString()+" · "+items.length+" mapped features in your forward corridor.";
  for(const item of items){
   const stage=item.distance<=152.4?"500ft":item.distance<=1609?"1mi":null;
   if(!stage)continue;
   const key=item.id+":"+stage,last=announcedUpcoming.get(key)||0;
   if(now-last<600000)continue;
   announcedUpcoming.set(key,now);
   const msg=item.type+" ahead, about "+(stage==="500ft"?"500 feet":"1 mile")+" away. "+item.label+".";
   showAlert("Coming up: "+item.type,msg,"neutral");
   if($("upcomingVoiceToggle")?.checked)speak(msg);
   addEvent("Upcoming road/place alert",{summary:msg});
  }
 }catch(e){$("upcomingStatus").textContent="Upcoming scan unavailable: "+e.message+" Try again in a moment.";}
}
// GPS estimate only, not proof of parking. Require prior driving and sustained stationary fixes.
let parkingDriving=false,parkingStillSince=null,parkingLastFix=null,parkingFinding=false;
function updateAutoParking(p,now,fixTime=now){
 if(!p||!Number.isFinite(p.accuracy)||p.accuracy>50||!Number.isFinite(p.speed)||!Number.isFinite(fixTime)||Math.abs(now-fixTime)>10000||(parkingLastFix!==null&&now-parkingLastFix>30000)){parkingStillSince=null;parkingLastFix=now;return;}parkingLastFix=now;
 const speed=p.speed*2.236936;
 if(speed>=5){parkingDriving=true;parkingStillSince=null;return;}
 if(!parkingDriving)return;
 if(speed>2){parkingStillSince=null;return;}
 if(parkingStillSince===null){parkingStillSince=now;return;}
 if(now-parkingStillSince<120000)return;
 parkingDriving=false;parkingStillSince=null;
 const candidate={lat:p.lat,lon:p.lon,time:new Date(now).toISOString(),note:"",automatic:true,accuracy:p.accuracy};
 try{localStorage.setItem("rg_parking",JSON.stringify(candidate));parking=candidate;renderParking();$("parkingDirections").textContent="Possible parking spot saved automatically. A traffic stop can look like parking; check the pin before relying on it.";addEvent("Possible parking saved",{summary:"Automatic GPS estimate"});}catch(e){$("parkingDirections").textContent="Could not save the parking spot on this device. Check storage.";}
}
function renderParkingGuidance(){if(!parking)return;let text=(parking.automatic?"Estimated parking pin, possibly a traffic stop: ":"Saved car pin: ")+parking.lat.toFixed(5)+", "+parking.lon.toFixed(5)+". ";if(current){const d=Math.round(distanceMeters(current,parking)),degrees=Math.round(bearingBetween(current,parking))%360;text+="Straight-line distance: "+d+" meters; bearing: "+degrees+"° from north. Not a walking route. ";}else text+="Waiting for GPS to show distance and direction. ";text+="Map detail and walking routes require a connection unless map tiles are cached. Check the pin; automatic stops may be wrong.";$("parkingDirections").textContent=text;$("carGuidance").textContent=text;}
function saveParking(noteOverride=null){if(!current){showAlert("GPS needed","Enable GPS before saving parking.","warning");return;}let note=noteOverride;if(note===null){note=prompt("Where did you park? Add the place/garage, level, section and space. Example: Bally’s Casino garage, Level 2, Section B, Space 214. You can leave this blank.");if(note===null)return;}parkingDriving=false;parkingStillSince=null;parking={lat:current.lat,lon:current.lon,time:new Date().toISOString(),note:String(note).trim()};localStorage.setItem("rg_parking",JSON.stringify(parking));renderParking();addEvent("Parking saved",{summary:parking.note||"Vehicle location saved"});speak("Remembering parking now. Your parking location and garage details have been saved.");$("parkingDirections").textContent="Saved your GPS pin"+(parking.note?" · "+parking.note:"")+". Use Find my car to see the saved pin.";}
function askRememberParking(){const raw=$("parkingAsk").value.trim();if(!raw){$("parkingDirections").textContent="Type or say a request such as: Remember I parked at Bally’s Casino, Level 2, Section B.";return;}const command=raw.replace(/^hey\s+roadguardian[, ]*/i,"");if(!/park|parking|car|vehicle/i.test(command)){ $("parkingDirections").textContent="I can save a parking spot from a request like: Remember where I parked at Bally’s, Level 2, Section B.";return;}let note=command.replace(/^.*?(?:remember(?:\s+where)?\s+i\s+parked|i\s+parked|parked)\s*(?:at|in|on)?\s*/i,"").replace(/[.!?]+$/,"").trim();if(!note)note="Parking spot";saveParking(note);$("parkingAsk").value="";}


let voiceRecognition=null,voiceListening=false,voiceStarting=false,voiceStartTimer=null,voiceSilenceTimer=null,voiceSessionActive=false,voiceRetries=0,voicePhraseTimer=null,voiceFinalParts=[],voiceHasInterim=false;
function voiceReply(message){$("voiceReply").textContent="RoadGuardian: "+message;speak(message,false,true);}
function setVoiceStatus(message){$("voiceStatus").textContent=message;}
function discardVoicePhrase(){clearTimeout(voicePhraseTimer);voicePhraseTimer=null;voiceFinalParts=[];voiceHasInterim=false;}
function commitVoicePhrase(){voicePhraseTimer=null;if(!handsFreeMode||voiceHasInterim)return;const phrase=voiceFinalParts.join(" ").trim();voiceFinalParts=[];if(!phrase)return;voiceRetries=0;$("voiceTranscript").textContent="You: "+phrase;handleVoiceCommand(phrase);}
function voiceNeedsTap(message){discardVoicePhrase();clearTimeout(voiceSilenceTimer);clearTimeout(voiceStartTimer);clearTimeout(voiceRestartTimer);voiceStarting=false;voiceListening=false;handsFreeMode=false;$("voiceAssistantBtn").textContent="🎙️ Tap to start conversation";$("voiceAssistantBtn").setAttribute("aria-label","Tap to start talking to RoadGuardian");setVoiceStatus(message||"Tap to start conversation. If Safari asks, allow microphone and speech recognition access. If access was denied, check Safari settings. You can also type a question below.");}
function requestVoiceStart(){if(!handsFreeMode||!voiceRecognition||voiceListening||voiceStarting)return;if(voiceSessionActive){voiceNeedsTap("The microphone is still closing. Wait a moment, or reload this page if it does not close. You can type below.");return;}voiceStarting=true;$("voiceAssistantBtn").textContent="⏳ Starting conversation…";setVoiceStatus("Starting hands-free conversation. Allow microphone access if Safari asks.");try{voiceSessionActive=true;voiceRecognition.start();voiceStartTimer=setTimeout(()=>{if(voiceStarting){try{voiceRecognition.abort();}catch(e){console.warn("Could not abort voice input:",e);}voiceNeedsTap();}},10000);}catch(e){voiceSessionActive=false;voiceNeedsTap();}}
function scheduleVoiceRestart(){if(!handsFreeMode||voiceSpeaking||!voiceRecognition)return;clearTimeout(voiceRestartTimer);voiceRestartTimer=setTimeout(()=>{if(handsFreeMode&&!voiceSpeaking)requestVoiceStart();},1000);}
function initVoiceAssistant(){
 const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SpeechRecognition){$("voiceAssistantBtn").disabled=true;$("voiceAssistantBtn").textContent="Voice unavailable";setVoiceStatus("Hands-free speech recognition is not supported in this browser. Try a supported browser or use your phone keyboard microphone.");return;}
 voiceRecognition=new SpeechRecognition();voiceRecognition.lang="en-US";voiceRecognition.continuous=true;voiceRecognition.interimResults=true;voiceRecognition.maxAlternatives=1;
 voiceRecognition.onstart=()=>{clearTimeout(voiceStartTimer);voiceStarting=false;if(!handsFreeMode){try{voiceRecognition.stop();}catch(e){}return;}voiceListening=true;clearTimeout(voiceSilenceTimer);voiceSilenceTimer=setTimeout(()=>{if(!handsFreeMode||!voiceListening)return;setVoiceStatus("No speech heard. Trying the microphone once more…");voiceListening=false;try{voiceRecognition.abort();}catch(e){console.warn("Could not stop voice input:",e);}voiceStartTimer=setTimeout(()=>{if(voiceSessionActive)voiceNeedsTap("The microphone did not close. Reload this page or type below.");},3000);},10000);if(voiceSpeaking){try{voiceRecognition.stop();}catch(e){}return;}$("voiceAssistantBtn").textContent="🔴 Listening · Tap to stop";$("voiceAssistantBtn").setAttribute("aria-label","Stop talking to RoadGuardian");setVoiceStatus("Hands-free conversation is on. Speak naturally; RoadGuardian will answer aloud and listen again.");};
 voiceRecognition.onresult=e=>{if(!handsFreeMode||voiceSpeaking)return;clearTimeout(voiceSilenceTimer);clearTimeout(voicePhraseTimer);voiceHasInterim=false;for(let i=e.resultIndex;i<e.results.length;i++){const text=e.results[i][0]?.transcript?.trim()||"";if(e.results[i].isFinal){if(text)voiceFinalParts.push(text);}else if(text)voiceHasInterim=true;}const preview=voiceFinalParts.join(" ").trim();if(preview)$("voiceTranscript").textContent="You: "+preview;if(voiceFinalParts.length&&!voiceHasInterim)voicePhraseTimer=setTimeout(commitVoicePhrase,1200);};
 voiceRecognition.onerror=e=>{clearTimeout(voiceSilenceTimer);if(!handsFreeMode||voiceSpeaking)return;const error=e.error||"unknown";if(["not-allowed","service-not-allowed","audio-capture"].includes(error)){voiceNeedsTap("Microphone or speech access is unavailable. Check Safari permissions, then tap to try again, or type a question below.");}else if(error==="aborted"||error==="no-speech"){setVoiceStatus("Voice input paused. Waiting to retry, or type a question below.");}else{voiceNeedsTap("Voice input stopped ("+error+"). Tap to try again, or type a question below.");}};
 voiceRecognition.onend=()=>{if(voiceFinalParts.length){voiceHasInterim=false;clearTimeout(voicePhraseTimer);voicePhraseTimer=setTimeout(commitVoicePhrase,1200);}voiceSessionActive=false;clearTimeout(voiceSilenceTimer);clearTimeout(voiceStartTimer);voiceStarting=false;voiceListening=false;if(!handsFreeMode||voiceSpeaking)return;if(++voiceRetries>1){voiceNeedsTap("No speech came through. Tap the mic to try again or type below. If the mic is still closing, reload the page.");return;}$("voiceAssistantBtn").textContent="⏳ Reconnecting microphone…";setVoiceStatus("Voice input paused. Retrying shortly, or type a question below.");scheduleVoiceRestart();};
}
function startVoiceAssistant(){if(!voiceRecognition){initVoiceAssistant();if(!voiceRecognition)return;}if(handsFreeMode){handsFreeMode=false;discardVoicePhrase();voiceStarting=false;clearTimeout(voiceSilenceTimer);clearTimeout(voiceStartTimer);clearTimeout(voiceRestartTimer);try{voiceRecognition.stop();}catch(e){}(window.RoadGuardianCancelVoice||(()=>window.speechSynthesis?.cancel()))();voiceSpeaking=false;$("voiceAssistantBtn").textContent="🎙️ Start hands-free conversation";$("voiceAssistantBtn").setAttribute("aria-label","Start talking to RoadGuardian");setVoiceStatus("Hands-free conversation stopped. Tap to start again.");return;}voiceRetries=0;handsFreeMode=true;startGPS();(window.RoadGuardianCancelVoice||(()=>window.speechSynthesis?.cancel()))();voiceSpeaking=false;requestVoiceStart();}
window.RoadGuardianCore={
 activate:()=>{
  window.__roadguardianMasterOn=true;
  startGPS();
  if(current&&!tripActive)persistTripPoint("start",current);
  if(!handsFreeMode)startVoiceAssistant();
  if(current){scanUpcoming(true);getWeather();}

  addEvent("RoadGuardian master system activated",{summary:"GPS, road monitoring, voice assistant and available AI/dashcam systems enabled"});
 },
 deactivate:()=>{
  alcoholArrival.reset();
  stateLines.reset();
  if(current)persistTripPoint("end",current);
  window.__roadguardianMasterOn=false;
  parkingDriving=false;parkingStillSince=null;parkingLastFix=null;
  if(watchId!==null){navigator.geolocation.clearWatch(watchId);watchId=null;} current=null;updateSearchCenterDisplay();
  if(handsFreeMode)startVoiceAssistant();
  if(drivingModeActive){drivingModeActive=false;drivingIdleSince=0;window.__roadguardianDrivingMode=false;window.dispatchEvent(new CustomEvent("roadguardian:driving-mode",{detail:{active:false}}));}
  window.speechSynthesis?.cancel();
  $("gpsStatus").textContent="GPS not connected";
  setLocationGpsStatus("GPS not connected");
  addEvent("RoadGuardian master system deactivated",{summary:"GPS, voice listening and automatic driving monitoring stopped"});
 }
};

// Route navigation requests locally before the general chat model.
function navigationIntent(raw){
 const text=String(raw||"").trim().replace(/^(?:hey\s+roadguardian[, ]*)/i,"");
 const match=text.match(/^(?:(?:please\s+)?(?:show\s+me\s+|give\s+me\s+|get\s+me\s+)?(?:the\s+)?directions\s+to|(?:please\s+)?navigate(?:\s+me)?\s+to|(?:please\s+)?take\s+me\s+to|(?:please\s+)?how\s+do\s+i\s+get\s+to|(?:please\s+)?go\s+to|(?:please\s+)?find\s+(?:a\s+)?route\s+to)\s+(.+?)\s*[.!?]*$/i);
 return match?match[1].replace(/[.!?]+$/,"").trim():null;
}
// Build missing controls for older cached HTML shells as well as the current shell.
function ensureWazeControls(){
 let link=$("wazeOpenLink"),fallback=$("wazeFallbackBtn"),status=$("wazeHandoffStatus");
 const host=document.querySelector(".voice-panel")||$("voiceAssistantBtn")?.parentElement||document.body;
 if(!status){status=document.createElement("div");status.id="wazeHandoffStatus";status.setAttribute("role","status");status.setAttribute("aria-live","polite");host.appendChild(status);}
 if(!link){link=document.createElement("a");link.id="wazeOpenLink";link.textContent="Open in Waze";link.target="_blank";link.rel="noopener noreferrer";host.appendChild(link);}
 if(!fallback){fallback=document.createElement("button");fallback.id="wazeFallbackBtn";fallback.type="button";fallback.textContent="Use RoadGuardian routing instead";host.appendChild(fallback);}
 return {link,fallback,status};
}
function nearbyRadiusMiles(){return window.RGSmartHandoff?.radiusMiles?.()??5;}
let destinationChoices=null,destinationSearchVersion=0,destinationMapApp="automatic";
function destinationLabel(place){
 const a=place.address||{}, town=a.city||a.town||a.village||a.municipality||a.hamlet||a.county||place.name||place.display_name.split(",")[0];
 return [town,a.state||a.country].filter(Boolean).join(", ");
}
function distanceLabel(place){return Number.isFinite(place.distanceMiles)?" · "+(Math.round(place.distanceMiles*10)/10)+" miles away (straight line)":" · distance unavailable";}
function announceDestinationChoices(){
 const box=$("wazeChoices");if(box){box.replaceChildren();destinationChoices.forEach((p,i)=>{const b=document.createElement("button");b.type="button";b.textContent=p.display_name+distanceLabel(p);b.onclick=()=>handleDestinationChoice(String(i+1));box.appendChild(b);});}
 const labels=destinationChoices.map((p,i)=>(i+1)+", "+p.label+distanceLabel(p)).join("; ");
 voiceReply((destinationChoices.length===1?"I found a place outside the nearby radius. ":"I found multiple places. ")+labels+". Tap a place or say a number, repeat, or cancel.");
}
function showPrimaryMapChoices(place,app){
 const host=$("wazeChoices");if(!host)return;host.replaceChildren();const options=window.RGMapDestinations?.(place.lat,place.lon,typeof currentSearchLocation==='function'?currentSearchLocation():null,place.display_name);if(!options?.organic)return;const waze="https://waze.com/ul?ll="+encodeURIComponent(place.lat+","+place.lon)+"&navigate=yes";const links=[["Waze",waze],["Organic Maps",options.organic]];if(app==="organic")links.reverse();for(const [name,url] of links){const a=document.createElement("a");a.href=url;a.textContent="Open in "+name;a.className="primary";a.dataset.navOption="primary";a.target="_blank";a.rel="noopener noreferrer";host.appendChild(a);}
}
function openWazeDestination(place){
 window.RGSetMapDestination?.(place);
 routeStops=[];drawRouteTo(place);const destination=place.display_name, url="https://waze.com/ul?ll="+encodeURIComponent(place.lat+","+place.lon)+"&navigate=yes";
 const {link,fallback,status}=ensureWazeControls();
 const field=$("destination");if(field)field.value=destination;
 link.href=url;link.classList.add("primary");link.style.textDecoration="none";link.style.margin="8px 8px 8px 0";link.hidden=false;fallback.hidden=false;
 link.style.display="inline-block";fallback.style.display="inline-block";
 fallback.onclick=()=>{status.textContent="Using RoadGuardian routing instead.";routeStops=[];drawRouteTo(place);voiceReply("Using RoadGuardian routing instead for "+destination+".");};
 const names={waze:"Waze",organic:"Organic Maps",osmand:"OsmAnd",here:"HERE WeGo",google:"Google Maps",aerial:"Google aerial map",fallback:"OpenStreetMap"};const app=destinationMapApp==="automatic"?(window.navigator?.onLine===false?"organic":"waze"):destinationMapApp;const options=window.RGMapDestinations?.(place.lat,place.lon,typeof currentSearchLocation==='function'?currentSearchLocation():null,place.display_name);const selectedUrl=app==="waze"?url:options?.[app];const name=names[app]||"Waze";
 showPrimaryMapChoices(place,app);
 let opened=null;try{if(selectedUrl){opened=window.open(selectedUrl,"_blank");if(opened)opened.opener=null;}}catch(e){console.warn("Map did not open automatically:",e);}
 const caveat=app==="aerial"?" Satellite view only; use the Google Maps link below to start directions.":app==="organic"?" Organic Maps needs to be installed and may need a recent version.":app==="osmand"?" Check and start the route in OsmAnd.":app==="fallback"?" OpenStreetMap opens web directions and may need a starting point.":"";
 status.textContent=opened?"Opening "+name+". If it did not open, tap its link below."+caveat:name+" could not open automatically. Tap its link below."+caveat;
 voiceReply(status.textContent);
}
function handoffNavigation(raw){
 const names={"waze":"waze","organic maps":"organic","osmand":"osmand","here wego":"here","google maps":"google","google aerial map":"aerial","google satellite map":"aerial","openstreetmap":"fallback","open street map":"fallback"};
 let text=String(raw||"").trim().replace(/^open\s+directions\s+to\s+/i,"directions to ");const match=text.match(/\s+(?:in|on|using|with)\s+(waze|organic maps|osmand|here wego|google aerial map|google satellite map|google maps|openstreetmap|open street map)[.!?]*$/i);const mapApp=match?names[match[1].toLowerCase()]:"automatic";if(match)text=text.slice(0,match.index);
 const destination=navigationIntent(text);if(!destination)return false;destinationMapApp=mapApp;
 const version=++destinationSearchVersion;destinationChoices=null;
 if(isUpperCarlton(destination)){const controls=ensureWazeControls();controls.link.hidden=true;controls.link.removeAttribute("href");controls.fallback.hidden=true;controls.status.textContent="Searching for Upper Carlton. Do not navigate until a matching place is selected.";const box=$("wazeChoices");if(box)box.replaceChildren();}
 (async()=>{try{
  const found=await findDestinations(destination);if(version!==destinationSearchVersion)return;
  if(!Array.isArray(found))throw Error("Invalid place search response");
  const places=found.filter(p=>p.display_name&&p.lat!=null&&p.lon!=null&&p.lat!==""&&p.lon!==""&&Number.isFinite(Number(p.lat))&&Number.isFinite(Number(p.lon))&&Math.abs(Number(p.lat))<=90&&Math.abs(Number(p.lon))<=180).map(p=>({...p,lat:Number(p.lat),lon:Number(p.lon),label:destinationLabel(p)}));
  if(!places.length)throw Error("No matching place found");
  const near=places.filter(p=>Number.isFinite(p.distanceMiles)&&p.distanceMiles<=nearbyRadiusMiles());
  if(near.length===1){openWazeDestination(near[0]);return;}
  const choices=near.length>=2?near:places;
  const labels=choices.map(p=>p.label);
  for(let i=0;i<choices.length;i++)if(labels.filter(x=>x===labels[i]).length>1)choices[i].label=choices[i].display_name;
  destinationChoices=choices;announceDestinationChoices();
 }catch(e){if(version===destinationSearchVersion){if(isUpperCarlton(destination))ensureWazeControls().status.textContent=e.message;voiceReply("Destination search failed. "+e.message+". Please try again.");}}})();
 return true;
}
function handleDestinationChoice(raw){
 if(!destinationChoices)return false;
 const q=String(raw).toLowerCase().trim().replace(/[.!?]+$/,"");
 if(navigationIntent(raw))return false;
 if(/^(?:cancel|never mind|nevermind)$/.test(q)){destinationChoices=null;++destinationSearchVersion;voiceReply("Destination selection cancelled.");return true;}
 if(/^(?:repeat|repeat choices|say that again)$/.test(q)){announceDestinationChoices();return true;}
 const m=q.match(/^(?:(?:choose|option|number|choice)\s+)?(\d+|one|two|three|four|five|first|second|third|fourth|fifth)(?:\s+(?:please|one))?$/);
 const n=m?stopNumber(m[1]):NaN;
 if(!Number.isInteger(n)||n<1||n>destinationChoices.length){voiceReply("Please say a listed number, repeat, or cancel.");return true;}
 const place=destinationChoices[n-1];destinationChoices=null;if($("wazeChoices"))$("wazeChoices").replaceChildren();++destinationSearchVersion;openWazeDestination(place);return true;
}
async function askRoadGuardianAI(question,voice=false){
 const q=String(question||"").trim();if(!q)return;
 if(/(back to my car|directions to my car|find my car)/i.test(q)){returnParking();return;}
 if(handoffNavigation(q))return;
 const output=$("generalAiAnswer");if(output)output.textContent="RoadGuardian AI is thinking…";

 const token=sessionStorage.getItem("rg_ai_admin_token")||"";

 const selected=$("aiProviderSelect");
 const providerIds=selected?[...selected.selectedOptions].map(o=>o.value):[];
 try{
  const controller=new AbortController();let timeout;
  const request=(async()=>{const response=await fetch("/api/ai/chat",{method:"POST",headers:{"content-type":"application/json","x-roadguardian-admin-token":token},body:JSON.stringify({prompt:q,providerIds,singleResponse:true}),signal:controller.signal});let data;try{data=await response.json();}catch{throw new Error("RoadGuardian server returned a non-JSON response (HTTP "+response.status+", content type "+(response.headers?.get("content-type")||"unknown")+"). Reload and try again.");}return {response,data};})();
  const {response,data}=await Promise.race([request,new Promise((_,reject)=>{timeout=setTimeout(()=>{reject(new Error("The AI request timed out. Please try again."));controller.abort();},30000);})]).finally(()=>clearTimeout(timeout));
  if(!response.ok||!data.ok)throw new Error("AI unavailable");
  const successful=(data.results||[]).filter(x=>x.ok&&typeof x.answer==="string"&&x.answer.trim()).slice(0,1);
  const answer=successful[0]?.answer||"Can't reach the AI right now, try again in a moment.";
  if(output)output.textContent=answer;
  if(voice||$("voiceToggle")?.checked)voiceReply(answer.slice(0,1200));
  if(typeof addEvent==="function")addEvent("General AI question",{summary:q.slice(0,180)});
  }catch(e){const message="Can't reach the AI right now, try again in a moment.";if(output)output.textContent=message;if(voice||$("voiceToggle")?.checked)voiceReply(message);}
}

function handleVoiceCommand(raw){
 const q=raw.toLowerCase().trim();if(!q)return; if(handleDestinationChoice(raw))return;
 const dropPin=q.match(/^(?:hey\s+roadguardian[, ]*)?(?:drop|place|mark|save)\s+(?:a\s+)?pin(?:\s+(?:here|at\s+this\s+location))?(?:\s+(?:called|named|as)\s+(.+))?$/i);
 if(dropPin||/^(?:pin|drop a pin|mark this spot|mark here)$/.test(q)){
  if(!current){startGPS();voiceReply("Getting your GPS location. Once it appears, ask me to drop the pin again.");return;}
  const label=(dropPin?.[1]||"Dropped pin").replace(/[.!?]+$/,"").trim()||"Dropped pin";
  const pin=addPin(label);if(pin)voiceReply("Pin dropped. I saved "+label+" at your current GPS location.");return;
 }
  const parkingIntent=/(remember|save|mark).*(park|parking|car)|where i parked|i parked at|parked at/.test(q);
 if(parkingIntent){
   if(!current){startGPS();voiceReply("I need your current location to save the parking pin. Allow location access, then ask me to remember where you parked again.");return;}
   let note=raw.replace(/^.*?(?:remember(?:\s+where)?\s+i\s+parked|i\s+parked|parked|save\s+(?:my\s+)?parking|mark\s+(?:my\s+)?parking)\s*(?:at|in|on)?\s*/i,"").replace(/[.!?]+$/,"").trim();
   if(/^(where|my car|where i parked)$/i.test(note))note="";
   saveParking(note);voiceReply("I've saved your current parking location"+(note?" with the details "+note:"")+". Ask me to take you back to your car whenever you need.");return;
 }
 if(/where am i|what(?:\s+is|\x27s) my location|what is my current location|what street am i on|what town am i in|where am i located/.test(q)){tellWhereAmI();return;}
 const savePlace=q.match(/(?:save|remember|mark)\s+(?:this\s+)?(?:place|location)(?:\s+as)?\s+(.+)$/i)||q.match(/save\s+my\s+location\s+as\s+(.+)$/i);
 if(savePlace){const m=raw.match(/(?:as)\s+(.+)$/i);saveNamedLocation((m?.[1]||savePlace[1]).replace(/[.!?]+$/,""));return;}
 if(/show (?:my )?(?:saved )?locations|list (?:my )?saved places/.test(q)){voiceReply(savedLocations.length?"You have "+savedLocations.length+" saved locations. They are listed in Location Memory.":"You have no named locations saved yet.");$("locationMemoryStatus").scrollIntoView({behavior:"smooth",block:"center"});return;}
 if(/(take me|directions|navigate|guide).*(back|to).*(car|parked|parking)|back to my car|find my car/.test(q)){
   if(!parking){voiceReply("I don't have a saved parking spot yet. Tell me, remember where I parked, while you're at your car.");return;}
   returnParking();voiceReply("Showing your saved car location. The distance and direction are straight line, not a walking route. Check that the pin is right.");return;
 }
 if(/where.*(did i park|is my car)|my parking spot/.test(q)){
   if(!parking){voiceReply("You haven't saved a parking location on this device yet.");return;}
   voiceReply("Your saved parking is "+(parking.note||"at the saved map pin")+". Saved "+new Date(parking.time).toLocaleString()+".");return;
 }
 if(/what.?s coming up|what is coming up|what.?s ahead|anything ahead|scan ahead/.test(q)){voiceReply("Checking mapped places and road features ahead.");scanUpcoming(true);return;}

 if(/^(?:navigate|take me|drive|go)\s+to\s+.+?\s+(?:with stops at|then|and then)\s+/i.test(q)){voiceReply("Waze handoff supports one destination in this version. Please ask for one destination at a time.");return;}
 if(handoffNavigation(raw))return;
 const addStop=q.match(/^(?:hey\s+roadguardian[, ]*)?(?:add|include|make)\s+(?:another\s+)?stop\s+(?:at|to)\s+(.+)$/i)||q.match(/^next\s+stop\s+(?:is\s+)?(.+)$/i);
 if(addStop){addVerbalStop(addStop[1]);return;}
 if(/^(?:list|show|read|what are) (?:my |the )?stops[.!?]*$/.test(q)){voiceReply(routeStops.length?"Your stops in order: "+routeStops.map((s,i)=>(i+1)+", "+s.display_name).join("; ")+". Then destination: "+(activeDestination?.display_name||"not set"):"There are no intermediate stops.");return;}
 const remove=q.match(/^(?:remove|delete) (?:stop )?(\d+|one|two|three|four|five|six|seven|eight|nine|ten|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)[.!?]*$/);
 if(remove){editStop(stopNumber(remove[1]),null);return;}
 const move=q.match(/^move stop (\d+|one|two|three|four|five|six|seven|eight|nine|ten|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth) (?:to|to position) (\d+|one|two|three|four|five|six|seven|eight|nine|ten|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)[.!?]*$/);
 if(move){editStop(stopNumber(move[1]),stopNumber(move[2]));return;}
 if(/share.*(location|pin)|send.*(location|pin)/.test(q)){voiceReply("Sharing your current location.");shareCurrentPin(false);return;}
 const withStops=q.match(/^(?:navigate|take me|drive|go)\s+to\s+(.+?)\s+with stops at\s+(.+)$/i);
 if(withStops){(async()=>{try{const names=[...withStops[2].split(/\s*,\s*|\s+then\s+/i),withStops[1]].map(x=>x.trim()).filter(Boolean);if(names.length>25)throw Error("Too many waypoints");const points=[];for(const name of names)points.push(await geocodeStop(name));routeStops=points.slice(0,-1);const ok=await drawRouteTo(points[points.length-1]);voiceReply(ok===true?"Your route is ready.":ok===null?"Waiting for GPS to calculate your route.":"I could not calculate that route.");}catch(e){voiceReply("I couldn't build that multi-stop route. "+e.message);}})();return;}
 const navSequence=q.match(/^(?:navigate|take me|drive|go)\s+to\s+(.+?)\s+(?:then|and then)\s+(.+)$/i);
 if(navSequence){(async()=>{try{const names=[navSequence[1],...navSequence[2].split(/\s*,\s*|\s+then\s+/i)].map(x=>x.trim()).filter(Boolean);if(names.length>25)throw Error("Too many waypoints");const points=[];for(const name of names)points.push(await geocodeStop(name));routeStops=points.slice(0,-1);const ok=await drawRouteTo(points[points.length-1]);voiceReply(ok===true?"Your route is ready.":ok===null?"Waiting for GPS to calculate your route.":"I could not calculate that route.");}catch(e){voiceReply("I couldn't build that multi-stop route. "+e.message);}})();return;}
 if(/weather|rain|storm|forecast/.test(q)){if(!current){startGPS();voiceReply("I need your location first. Allow GPS and ask me for the weather again.");}else{voiceReply("Checking the latest local weather and official alerts.");getWeather();}return;}
 if(/gas|fuel station|petrol/.test(q)){voiceReply("Looking for nearby gas stations.");nearby("fuel");return;}
 if(/restaurant|food|places to eat/.test(q)){voiceReply("Looking for nearby restaurants.");nearby("restaurant");return;}
 if(/coffee|cafe/.test(q)){voiceReply("Looking for nearby coffee shops.");nearby("cafe");return;}
 if(/restroom|toilet|bathroom/.test(q)){voiceReply("Looking for nearby restrooms.");nearby("toilets");return;}
 const nav=q.match(/^(?:give me directions to|directions to|navigate to|navigate|take me to|take me|find route to|go to)\s+(.+)$/i);
 if(nav){handoffNavigation("directions to "+nav[1]);return;}
 if(/(start|turn on|enable).*(gps|location)/.test(q)){startGPS();voiceReply("Starting GPS location.");return;}
 if(/help|what can you do|commands/.test(q)){voiceReply("You can ask me to remember your parking, take you back to your car, find gas, restaurants, coffee or restrooms, check weather, share your location, start GPS, navigate to a place, add a stop, list stops, remove stop one, or move stop one to two.");return;}
 if(window.RGNJLookup && /39\s*[:\-–—\s]\s*(?:3|4|6b)\s*[:\-–—\s]/i.test(raw)){
  const hit=window.RGNJLookup.lookup(raw);$("ticketQuestion").value=raw;askTicket();window.RGNJLookup.render($("ticketAnswer"),raw);
  voiceReply(hit ? "New Jersey statute "+hit.citation+": "+hit.name+". Points: "+(hit.points||"not verified; do not assume zero")+". Check the cited official sources." : "I could not identify one supported New Jersey citation. Please check the exact number.");return;
 }
 if(/ticket|fine|statute|points|speeding law/.test(q)){ $("ticketQuestion").value=raw;voiceReply("I will ask RoadGuardian AI to explain that. Current fines and penalties must be checked against official sources.");askRoadGuardianAI(raw,true);return;}
 askRoadGuardianAI(raw,true);
}

async function lookupCurrentAddress(){
 if(!current)throw Error("GPS location is not available yet. Enable GPS and allow location access.");
 const r=await fetch("https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&lat="+encodeURIComponent(current.lat)+"&lon="+encodeURIComponent(current.lon));
 if(!r.ok)throw Error("Address lookup is temporarily unavailable.");
 const data=await r.json(),ad=data.address||{};
 const parts=[ad.house_number&&ad.road?ad.house_number+" "+ad.road:(ad.road||ad.pedestrian||ad.neighbourhood),ad.suburb||ad.village||ad.town||ad.city||ad.county,ad.state,ad.postcode].filter(Boolean);
 currentAddress=parts.join(", ")||data.display_name||"Address unavailable";
 return {address:currentAddress,display:data.display_name||currentAddress};
}
function renderSavedLocations(){
 const el=$("savedLocations");if(!el)return;
 el.innerHTML=savedLocations.length?savedLocations.map((p,i)=>'<div class="result"><strong>'+escapeHtml(p.name)+'</strong><span>'+escapeHtml(p.address||"Saved GPS pin")+' · '+new Date(p.time).toLocaleString()+'</span><button class="subtle saved-location-open" data-location-index="'+i+'">Show on map</button></div>').join(""):"<p>No named locations saved yet.</p>";
 el.querySelectorAll("[data-location-index]").forEach(b=>b.onclick=()=>{const p=savedLocations[Number(b.dataset.locationIndex)];if(!p)return;if(map){map.setView([p.lat,p.lon],17);L.marker([p.lat,p.lon]).addTo(map).bindPopup(escapeHtml(p.name)+"<br>"+escapeHtml(p.address||"Saved location")).openPopup();} $("locationMemoryStatus").textContent=p.name+" is saved on this device.";});
}
async function tellWhereAmI(){
 if(!current){startGPS();voiceReply("I need permission to use your phone GPS. Allow location access, then ask where you are again.");return;}
 $("locationMemoryStatus").textContent="Looking up your current address…";
 try{const info=await lookupCurrentAddress();$("locationMemoryStatus").textContent="You are near: "+info.address;addEvent("Current location identified",{summary:info.address});voiceReply("You are near "+info.address+". Your GPS pin is available on the map.");}
 catch(e){$("locationMemoryStatus").textContent=e.message;voiceReply(e.message);}
}
async function saveNamedLocation(name){
 if(!current){startGPS();voiceReply("I need your phone GPS permission first. Allow location access, then ask me to save this location as "+name+".");return;}
 const clean=String(name||"Saved place").trim().slice(0,60)||"Saved place";
 let address=currentAddress||"";
 try{address=(await lookupCurrentAddress()).address;}catch(e){address=address||"Address lookup unavailable";}
 const item={id:Date.now(),name:clean,lat:current.lat,lon:current.lon,accuracy:current.accuracy,address,time:new Date().toISOString()};
 const idx=savedLocations.findIndex(x=>x.name.toLowerCase()===clean.toLowerCase());
 if(idx>=0)savedLocations[idx]=item;else savedLocations.unshift(item);
 localStorage.setItem("rg_saved_locations",JSON.stringify(savedLocations));renderSavedLocations();
 $("locationMemoryStatus").textContent="Saved "+clean+" · "+address;
 addEvent("Named location saved",{summary:clean+" · "+address});
 voiceReply("I've saved this location as "+clean+". "+address+". It is stored on this device.");
}

function renderParking(){if(parking)setWazeCoordinates($("parkingWazeLink"),parking);if(parking)$("parkingInfo").textContent=(parking.automatic?"Possible parking saved automatically ":"Parking saved ")+new Date(parking.time).toLocaleString()+" · "+parking.lat.toFixed(5)+", "+parking.lon.toFixed(5)+(parking.note?" · "+parking.note:"");}
function returnParking(){if(!parking){$("parkingInfo").textContent="No saved parking location.";return;}parkingFinding=true;renderParkingGuidance();$("carGuidance").hidden=false;const link=$("carWalkingLink");link.href="https://www.google.com/maps/dir/?api=1&destination="+parking.lat+","+parking.lon+"&travelmode=walking";link.hidden=false;startGPS();setFullPageMap(true);if(map){map.setView([parking.lat,parking.lon],18);L.marker([parking.lat,parking.lon]).addTo(map).bindPopup((parking.automatic?"Estimated parking location; this may be a traffic stop":"Your saved parking location")+(parking.note?"<br>"+escapeHtml(parking.note):"")).openPopup();}addEvent("Find parked car",{summary:parking.note||"Saved parking pin"});}
async function shareText(title,text){
  try{
    if(navigator.share){await navigator.share({title,text});return "Shared successfully.";}
    if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);return "Share text copied. Paste it into a message.";}
    throw Error("Sharing and clipboard are unavailable in this browser.");
  }catch(e){if(e.name==="AbortError")return "Sharing cancelled.";throw e;}
}
async function shareCurrentPin(includeTrip=false){
  if(!current){showAlert("GPS needed","Enable GPS before sharing your location.","warning");return;}
  const mapUrl="https://www.google.com/maps?q="+current.lat+","+current.lon;
  const destination=$("destination").value.trim();
  const message=includeTrip
    ? "My RoadGuardian trip starting point: "+mapUrl+(destination?"\nPlanned destination: "+destination:"")
    : "My current RoadGuardian location: "+mapUrl;
  try{$("shareStatus").textContent=await shareText(includeTrip?"Share trip starting point":"Share my location",message);addEvent(includeTrip?"Trip starting point shared":"Location pin shared",{summary:includeTrip?(destination||"No destination entered"):"One-time GPS pin"});}
  catch(e){$("shareStatus").textContent="Could not share location: "+e.message;}
}
function explainLiveSharing(){
  $("shareStatus").textContent="Live family tracking is not enabled yet. It requires secure user accounts, an encrypted location service, invitations, consent, expiry controls and a stop-sharing option. No one is being tracked or receiving your location right now.";
  addEvent("Live sharing setup viewed",{summary:"Not enabled; no location shared"});
}
function askTicket(){const q=$("ticketQuestion").value.trim();if(!q)return;$("ticketAnswer").innerHTML="<strong>Preliminary guidance only</strong><br>I can help explain a statute, but this preview does not yet have a connected legal-research AI or verified nationwide fine database. Penalties depend on the exact jurisdiction, charge, facts and current law. Do not rely on an estimated dollar amount without checking the official court or statute.<br><br>For New Jersey, start with the <a target='_blank' rel='noopener' href='https://www.njcourts.gov/'>New Jersey Courts</a> and <a target='_blank' rel='noopener' href='https://www.njleg.state.nj.us/'>New Jersey Legislature</a>. Search question: <em>"+escapeHtml(q)+"</em>";addEvent("Ticket law question",{summary:q});}
$("tripReviewBtn").onclick=()=>{const content=$("tripReviewContent"),button=$("tripReviewBtn");const opening=content.hidden;content.hidden=!opening;button.setAttribute("aria-expanded",String(opening));button.textContent=opening?"Trip Preview & Review: Close":"Trip Preview & Review: Open";if(opening)renderTripReview();};
function submitTypedVoiceCommand(){const text=$("generalAiQuestion").value.trim();if(!text){$("generalAiAnswer").textContent="Type a question or command first.";return;}$("voiceTranscript").textContent="You: "+text;$("generalAiAnswer").textContent="";handleVoiceCommand(text);}$("generalAiAskBtn").onclick=submitTypedVoiceCommand;$("generalAiQuestion").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();submitTypedVoiceCommand();}});$("scanAheadBtn").onclick=()=>scanUpcoming(true);$("whereAmIBtn").onclick=tellWhereAmI;$("saveNamedLocationBtn").onclick=()=>{const n=$("locationNameInput").value.trim();if(!n){$("locationMemoryStatus").textContent="Enter a name such as Home, Work or Hotel.";return;}saveNamedLocation(n);$("locationNameInput").value="";};$("locationNameInput").addEventListener("keydown",e=>{if(e.key==="Enter")$("saveNamedLocationBtn").click();});$("locateBtn")?.addEventListener("click",startGPS);$("centerBtn").onclick=centerOnVehicle;$("searchBtn").onclick=()=>searchDestination();$("addSearchStopBtn").onclick=()=>searchDestination(true);$("destination").addEventListener("keydown",e=>{if(e.key==="Enter")searchDestination();});$("weatherBtn").onclick=getWeather;$("parkBtn").onclick=()=>saveParking(null);$("parkingAskBtn").onclick=askRememberParking;$("parkingAsk").addEventListener("keydown",e=>{if(e.key==="Enter")askRememberParking();});$("returnParkBtn").onclick=returnParking;$("askTicketBtn").onclick=askTicket;$("sharePinBtn").onclick=()=>shareCurrentPin(false);$("shareTripBtn").onclick=()=>shareCurrentPin(true);$("liveShareBtn").onclick=explainLiveSharing;
document.querySelectorAll("[data-alert]").forEach(b=>b.onclick=()=>{showAlert("Road alert",b.dataset.alert);speak(b.dataset.alert);addEvent("Road alert",{summary:b.dataset.alert});});
document.querySelectorAll("[data-near]").forEach(b=>b.onclick=()=>nearby(b.dataset.near));
$("saveEventBtn").onclick=()=>{const type=prompt("Event type (e.g. construction, pothole, stop sign, ticket):");if(type)addEvent(type,{summary:"Manually recorded"});};
$("exportBtn").onclick=()=>{const rows=[["time","event","details","latitude","longitude"],...events.map(e=>[e.time,e.type,e.details.summary||"",e.lat??"",e.lon??""])];const csv=rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(",")).join("\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="roadguardian-driving-log.csv";a.click();URL.revokeObjectURL(a.href);};
$("clearLogBtn").onclick=()=>{if(confirm("Delete all locally saved driving events?")){events=[];saveEvents();}};
$("limitInput").onchange=()=>{addEvent("Speed limit updated",{summary:"User-entered limit: "+$("limitInput").value+" MPH"});};
function setFullPageMap(open){
 const panel=$("mapPanel");panel.hidden=false;panel.classList.toggle("map-full-page",open);
 $("openFullMap").hidden=open;$("closeFullMap").hidden=!open;
 requestAnimationFrame(()=>{if(map)map.invalidateSize();});
}
$("openFullMap").onclick=()=>setFullPageMap(true);
$("closeFullMap").onclick=()=>{setFullPageMap(false);parkingFinding=false;$("carGuidance").hidden=true;$("carWalkingLink").hidden=true;};
$("navigateOnline").onclick=()=>{setFullPageMap(false);};
function setWazeCoordinates(link,p){if(!link||!p||!Number.isFinite(Number(p.lat))||!Number.isFinite(Number(p.lon)))return;link.href="https://waze.com/ul?ll="+encodeURIComponent(p.lat+","+p.lon)+"&navigate=yes";link.hidden=false;}
function setWazeTextLink(input,link){function update(){link.removeAttribute("aria-disabled");link.href="#";}input.addEventListener("input",update);link.addEventListener("click",e=>{e.preventDefault();const status=link.closest('.nav-options')?.querySelector('.nav-option-note')||document.getElementById('wazeHandoffStatus');if(window.RGOpenMap)window.RGOpenMap('waze',input,status);else {input.focus();input.placeholder='Enter a destination';}});update();}
$("onlineRouteBtn").onclick=()=>{const select=$("wazeNavigate").parentElement.querySelector(".nav-options button");if(select)select.click();};
setWazeTextLink($("wazeDestination"),$("wazeNavigate"));setWazeTextLink($("aiWazeDestination"),$("aiWazeLink"));
initMap();try{const saved=JSON.parse(localStorage.getItem("rg_navigation_resume")||"null");const valid=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&typeof p.display_name==="string";if(saved&&valid(saved.destination)&&Array.isArray(saved.stops)&&saved.stops.every(valid)){activeDestination=saved.destination;routeStops=saved.stops;plannedOrigin=null;pendingDestination=activeDestination;$("mapFinalInput").value=activeDestination.display_name;$("mapRouteMessage").textContent="Unfinished trip found. Waiting for GPS to resume remaining stops and destination: "+activeDestination.display_name;startGPS();}}catch(e){}renderLog();renderParking();renderSavedLocations();initVoiceAssistant();initVoicePicker();setInterval(()=>{if(window.__roadguardianMasterOn)scanUpcoming(false);},15000);$("voiceAssistantBtn").onclick=startVoiceAssistant;if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));
// Vehicle maintenance and repair ledger; records are stored locally per vehicle.
function getMaintenanceRecords(){return readSavedJSON("rg_maintenance_records",[]);}
function renderMaintenanceRecords(){
 const box=$("maintenanceRecordList");if(!box)return;
 const vehicleId=selectedVehicleId(),records=getMaintenanceRecords().filter(r=>r.vehicleId===vehicleId).sort((a,b)=>(b.date||"").localeCompare(a.date||""));
 const total=records.reduce((sum,r)=>sum+Number(r.cost||0),0);
 const totalEl=$("maintenanceTotal");if(totalEl)totalEl.textContent=records.length+" record(s) · Total recorded spend $"+total.toFixed(2);
 box.innerHTML=records.length?records.map(r=>'<article class="maintenance-record"><div class="maintenance-record-head"><strong>'+escapeHtml(r.type)+'</strong><span>$'+Number(r.cost||0).toFixed(2)+'</span></div><div class="hint">'+escapeHtml(r.date||"Date not set")+' · '+(r.odometer==null?"Odometer not entered":Number(r.odometer).toLocaleString()+" mi")+'</div>'+(r.shop?'<div class="hint">Shop / provider: '+escapeHtml(r.shop)+'</div>':'')+(r.notes?'<p>'+escapeHtml(r.notes)+'</p>':'')+'</article>').join(""):'<div class="result">No maintenance or repair records for this vehicle yet.</div>';
}
function saveMaintenanceRecord(){
 const vehicleId=selectedVehicleId(),type=$("maintenanceTypeInput").value,date=$("maintenanceDateInput").value,costRaw=$("maintenanceCostInput").value,odoRaw=$("maintenanceOdometerInput").value;
 const cost=Number(costRaw),odo=Number(odoRaw),shop=$("maintenanceShopInput").value.trim(),notes=$("maintenanceNotesInput").value.trim();
 if(!date){$("maintenanceStatus").textContent="Choose the service date.";return;}
 if(costRaw===""||!Number.isFinite(cost)||cost<0||cost>1000000){$("maintenanceStatus").textContent="Enter a valid cost from $0 to $1,000,000.";return;}
 if(odoRaw!==""&&(!Number.isFinite(odo)||odo<0)){$("maintenanceStatus").textContent="Enter a valid non-negative odometer reading.";return;}
 const records=getMaintenanceRecords();records.push({id:"maint-"+Date.now(),vehicleId,type,date,cost,odometer:odoRaw===""?null:odo,shop,notes,createdAt:new Date().toISOString()});
 localStorage.setItem("rg_maintenance_records",JSON.stringify(records));
 if(odoRaw!==""){
  const vehicles=getVehicles(),v=vehicles.find(x=>x.id===vehicleId);
  if(v&&odo>=Number(v.currentOdometer||0)){v.currentOdometer=odo;localStorage.setItem("rg_vehicles",JSON.stringify(vehicles));$("currentOdometerInput").value=odo;}
 }
 if($("resetServiceIntervalInput").checked&&odoRaw!==""){
  const vehicles=getVehicles(),v=vehicles.find(x=>x.id===vehicleId);if(v){v.lastServiceOdometer=odo;localStorage.setItem("rg_vehicles",JSON.stringify(vehicles));$("lastServiceOdometerInput").value=odo;}
 }
 $("maintenanceCostInput").value="";$("maintenanceOdometerInput").value="";$("maintenanceShopInput").value="";$("maintenanceNotesInput").value="";$("resetServiceIntervalInput").checked=false;
 $("maintenanceStatus").textContent="Maintenance record saved for the selected vehicle.";
 addEvent("Vehicle maintenance recorded",{summary:type+" · $"+cost.toFixed(2)+(odoRaw!==""?" · "+odo.toLocaleString()+" mi":"")});
 renderMaintenanceRecords();renderVehicleCenter();renderExpenseDashboard();
}
function exportMaintenanceRecords(){
 const vehicleId=selectedVehicleId(),v=getVehicles().find(x=>x.id===vehicleId),records=getMaintenanceRecords().filter(r=>r.vehicleId===vehicleId);
 if(!records.length){$("maintenanceStatus").textContent="There are no records to export for this vehicle.";return;}
 const rows=[["vehicle","date","type","cost","odometer_miles","shop","notes"],...records.map(r=>[v?.name||"",r.date,r.type,r.cost,r.odometer??"",r.shop||"",r.notes||""])];
 const csv=rows.map(row=>row.map(x=>'"'+String(x??"").replace(/"/g,'""')+'"').join(",")).join(String.fromCharCode(10));
 const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");a.href=url;a.download="roadguardian-maintenance-"+(v?.name||"vehicle").toLowerCase().replace(/[^a-z0-9]+/g,"-")+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$("saveMaintenanceBtn")?.addEventListener("click",saveMaintenanceRecord);
$("exportMaintenanceBtn")?.addEventListener("click",exportMaintenanceRecords);
if($("maintenanceDateInput")&&!$("maintenanceDateInput").value)$("maintenanceDateInput").value=new Date().toISOString().slice(0,10);


function renderExpenseDashboard(){
 const vehicleSelect=$("expenseVehicleFilter"),yearSelect=$("expenseYearFilter");if(!vehicleSelect||!yearSelect)return;
 const vehicles=getVehicles(),trips=readSavedJSON("rg_trips",[]),active=readSavedJSON("rg_trip_active",null),allTrips=[...trips,...(active?[active]:[])],records=getMaintenanceRecords(),years=new Set();
 allTrips.forEach(t=>{const d=t.start?.time?new Date(t.start.time):null;if(d&&!Number.isNaN(d.getTime()))years.add(d.getFullYear());});
 records.forEach(r=>{const d=r.date?new Date(r.date+"T12:00:00"):null;if(d&&!Number.isNaN(d?.getTime()))years.add(d.getFullYear());});
 const oldVehicle=vehicleSelect.value||"all",oldYear=yearSelect.value||"all";
 vehicleSelect.innerHTML='<option value="all">All vehicles</option>'+vehicles.map(v=>'<option value="'+escapeHtml(v.id)+'">'+escapeHtml(v.name)+'</option>').join("");
 vehicleSelect.value=[...vehicleSelect.options].some(o=>o.value===oldVehicle)?oldVehicle:"all";
 yearSelect.innerHTML='<option value="all">All years</option>'+[...years].sort((a,b)=>b-a).map(y=>'<option value="'+y+'">'+y+'</option>').join("");
 yearSelect.value=[...yearSelect.options].some(o=>o.value===oldYear)?oldYear:"all";
 const vf=vehicleSelect.value,yf=yearSelect.value,monthly=new Map();let fuel=0,maintenance=0,miles=0;
 const bucket=k=>{if(!monthly.has(k))monthly.set(k,{fuel:0,maintenance:0,miles:0,trips:0});return monthly.get(k);};
 allTrips.forEach(t=>{if(vf!=="all"&&t.vehicleId!==vf)return;const d=t.start?.time?new Date(t.start.time):null;if(!d||Number.isNaN(d.getTime())||(yf!=="all"&&String(d.getFullYear())!==yf))return;
  const path=Array.isArray(t.track)&&t.track.length?t.track:[t.start,t.end].filter(Boolean),mi=path.slice(1).reduce((sum,p,i)=>sum+tripDistanceMeters(path[i],p),0)/1609.344,v=vehicles.find(x=>x.id===t.vehicleId)||vehicles[0],mpg=Number(v?.mpg),price=Number(v?.pricePerGallon),fc=mpg>0&&price>0?mi/mpg*price:0,key=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0"),m=bucket(key);
  m.fuel+=fc;m.miles+=mi;m.trips++;fuel+=fc;miles+=mi;
 });
 records.forEach(r=>{if(vf!=="all"&&r.vehicleId!==vf)return;const d=r.date?new Date(r.date+"T12:00:00"):null;if(!d||Number.isNaN(d.getTime())||(yf!=="all"&&String(d.getFullYear())!==yf))return;
  const key=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0"),m=bucket(key),cost=Number(r.cost)||0;m.maintenance+=cost;maintenance+=cost;
 });
 const money=n=>"$"+n.toFixed(2);$("expenseFuelTotal").textContent=money(fuel);$("expenseMaintenanceTotal").textContent=money(maintenance);$("expenseCombinedTotal").textContent=money(fuel+maintenance);$("expenseMilesTotal").textContent=miles.toFixed(1)+" mi";
 const rows=[...monthly.entries()].sort((a,b)=>b[0].localeCompare(a[0]));
 $("expenseMonthlyTable").innerHTML=rows.length?'<table><thead><tr><th>Month</th><th>Trips</th><th>GPS miles</th><th>Fuel est.</th><th>Service / repair</th><th>Total</th></tr></thead><tbody>'+rows.map(([key,m])=>{const [y,mo]=key.split("-"),label=new Date(Number(y),Number(mo)-1,1).toLocaleDateString(undefined,{month:"short",year:"numeric"});return '<tr><td>'+label+'</td><td>'+m.trips+'</td><td>'+m.miles.toFixed(1)+'</td><td>'+money(m.fuel)+'</td><td>'+money(m.maintenance)+'</td><td>'+money(m.fuel+m.maintenance)+'</td></tr>';}).join("")+'</tbody></table>':'<div class="result">No trips or service expenses match these filters yet.</div>';
}
$("expenseVehicleFilter")?.addEventListener("change",renderExpenseDashboard);$("expenseYearFilter")?.addEventListener("change",renderExpenseDashboard);$("refreshExpenseDashboard")?.addEventListener("click",renderExpenseDashboard);

window.roadGuardianAppInitialized=true;

window.RGStopAssistant=()=>{if(handsFreeMode)startVoiceAssistant();}; window.addEventListener("pagehide",()=>{if(handsFreeMode)startVoiceAssistant();else if(voiceSessionActive){try{voiceRecognition?.abort();}catch(e){}}});
