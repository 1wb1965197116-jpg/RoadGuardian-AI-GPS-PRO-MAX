"use strict";
(function(){
 if(window.__rgFixerLoaded)return;window.__rgFixerLoaded=true;
 const $=id=>document.getElementById(id);
 const results={gps:null,mic:null,voice:null,speech:null,map:null,trip:null};
 let gpsWatch=null,micStream=null,recognizer=null,recognitionTimer=null;
 const css=document.createElement("style");
 css.textContent=".rg-fixer{margin:16px 0;padding:16px;border:1px solid #64748b66;border-radius:14px;background:var(--panel,#172033);color:var(--text,inherit)}.rg-fixer h2{margin:0 0 6px}.rg-fixer p{line-height:1.45}.rg-fixer-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;margin:12px 0}.rg-fixer-card{border:1px solid #64748b55;border-radius:10px;padding:12px;min-width:0}.rg-fixer-card strong{display:block;margin-bottom:5px}.rg-fixer-state{font-weight:700}.rg-fixer-detail{font-size:.9em;opacity:.85;line-height:1.4}.rg-fixer button{min-height:44px;padding:10px 14px;margin:4px 6px 4px 0;border:0;border-radius:9px;font-weight:700;cursor:pointer}.rg-fixer .ok{color:#16a34a}.rg-fixer .warn{color:#d97706}.rg-fixer .bad{color:#dc2626}.rg-fixer-actions{display:flex;flex-wrap:wrap;gap:4px}.rg-fixer-summary{padding:10px;border-radius:9px;background:#64748b18}";
 document.head.appendChild(css);
 const panel=document.createElement("section");panel.id="rgFixerAI";panel.className="rg-fixer";
 panel.innerHTML='<h2>RoadGuardian Fixer AI · System Health</h2><p>Run live checks to find why a device feature or navigation component is not working. Tests only start when you tap a button. GPS test runs briefly; microphone test does not record or upload audio.</p><div class="rg-fixer-grid">'+[
 ["gps","GPS live updates","Checks that the device can obtain repeated location fixes."],
 ["mic","Microphone input","Opens the microphone briefly and checks for an audio track."],
 ["voice","Voice recognition","Checks browser speech recognition and listens for a short test phrase."],
 ["speech","Spoken response","Checks device text-to-speech playback."],
 ["map","Map display","Checks Leaflet, map container and loaded map tiles."],
 ["trip","Trip tracking","Checks the trip controls and RoadGuardian core activation interface."]
 ].map(([id,title,desc])=>'<div class="rg-fixer-card"><strong>'+title+'</strong><span id="rgfx-'+id+'" class="rg-fixer-state">Not tested</span><p id="rgfx-'+id+'-detail" class="rg-fixer-detail">'+desc+'</p></div>').join("")+'</div><div class="rg-fixer-actions"><button id="rgfx-all">Run safe checks</button><button id="rgfx-gps-test">Test live GPS</button><button id="rgfx-mic-test">Test microphone</button><button id="rgfx-voice-test">Test voice recognition</button><button id="rgfx-speech-test">Test spoken response</button><button id="rgfx-map-test">Test map</button><button id="rgfx-trip-test">Test trip system</button><button id="rgfx-stop">Stop GPS test</button></div><p id="rgfx-summary" class="rg-fixer-summary" role="status" aria-live="polite">Ready. Run checks while parked.</p><p class="rg-fixer-detail">Privacy: test audio is never recorded or uploaded. GPS test coordinates are not saved by this panel. The normal RoadGuardian trip feature may separately save GPS points when you activate it. iPhone permissions must be changed by you in iOS/Safari settings; this panel cannot override them.</p>';
 const host=document.querySelector("main")||document.body;const existing=$("rgPermissionDiagnostics");if(existing&&existing.parentNode)existing.parentNode.insertBefore(panel,existing);else host.insertBefore(panel,host.firstChild);
 function show(id,state,detail,kind){const s=$("rgfx-"+id),d=$("rgfx-"+id+"-detail");if(s){s.textContent=state;s.className="rg-fixer-state "+(kind||"");}if(d)d.textContent=detail;results[id]={state,detail,kind};}
 function summary(){const bad=Object.values(results).filter(x=>x&&x.kind==="bad").length,warn=Object.values(results).filter(x=>x&&x.kind==="warn").length,done=Object.values(results).filter(Boolean).length;$("rgfx-summary").textContent=done+" checks completed · "+bad+" failed · "+warn+" need attention. "+(bad?"Review failed checks below; follow the suggested device or app fix.":warn?"Some capabilities need attention or are not supported by this browser.":"No failures reported by the checks completed.");}
 async function gpsTest(){
  if(!navigator.geolocation){show("gps","Failed","This browser does not provide the Geolocation API.","bad");summary();return;}
  if(gpsWatch!==null)navigator.geolocation.clearWatch(gpsWatch);
  show("gps","Testing…","Waiting for repeated GPS/location fixes for up to 18 seconds.","warn");
  let count=0,last=0,best=Infinity,done=false;
  const finish=()=>{if(done)return;done=true;if(gpsWatch!==null){navigator.geolocation.clearWatch(gpsWatch);gpsWatch=null;}if(count>=2)show("gps","Working","Received "+count+" location updates. Best reported accuracy: about "+Math.round(best)+" m. Live updates were received; this test did not save coordinates.","ok");else if(count===1)show("gps","Warning","Received one fix, but not enough repeated updates to verify continuous tracking. Keep Safari open and retry outdoors.","warn");summary();};
  gpsWatch=navigator.geolocation.watchPosition(pos=>{count++;last=Date.now();best=Math.min(best,pos.coords.accuracy||Infinity);show("gps","Receiving updates","Update "+count+" · accuracy about "+Math.round(pos.coords.accuracy)+" m. Waiting for another update.","warn");if(count>=2)finish();},err=>{const msg=err.code===1?"Location access denied. Enable iPhone Settings > Privacy & Security > Location Services, then allow Safari for this website.":err.code===2?"Location unavailable. Check Location Services and try outdoors with a clearer sky view.":"Location timed out. Keep the app in the foreground and retry.";show("gps","Failed",msg,"bad");finish();},{enableHighAccuracy:true,maximumAge:0,timeout:15000});
  setTimeout(finish,18000);
 }
 async function micTest(){
  if(!navigator.mediaDevices?.getUserMedia){show("mic","Failed","Microphone access is unavailable. Use HTTPS in a supported browser and check iPhone Safari permissions.","bad");summary();return;}
  try{micStream=await navigator.mediaDevices.getUserMedia({audio:true});const tracks=micStream.getAudioTracks();show("mic",tracks.length?"Working":"Failed",tracks.length+" audio track(s) opened successfully. No audio was recorded or sent. The stream is stopped now.",tracks.length?"ok":"bad");}
  catch(e){show("mic","Failed",e.name==="NotAllowedError"?"Microphone permission was denied. Check iPhone Settings > Privacy & Security > Microphone and Safari website settings.":e.name==="NotFoundError"?"No microphone input was detected.":"Microphone could not start ("+e.name+"). Close other apps using the microphone and retry.","bad");}
  finally{if(micStream){micStream.getTracks().forEach(t=>t.stop());micStream=null;}summary();}
 }
 function voiceTest(){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){show("voice","Unsupported","This browser does not expose SpeechRecognition. On iPhone, speech recognition support varies by iOS/Safari version; use the keyboard microphone as a fallback or a supported browser.","warn");summary();return;}
  try{if(recognizer){try{recognizer.abort();}catch(e){}}recognizer=new SR();recognizer.lang="en-US";recognizer.continuous=false;recognizer.interimResults=false;let heard=false;
   recognizer.onstart=()=>show("voice","Listening","Say: RoadGuardian voice test. Waiting for speech for up to 8 seconds.","warn");
   recognizer.onresult=e=>{const phrase=e.results?.[0]?.[0]?.transcript||"";heard=!!phrase;show("voice",heard?"Working":"Warning",heard?"Speech recognition received your test phrase: "+phrase:"Recognition started but no phrase was returned.",heard?"ok":"warn");summary();};
   recognizer.onerror=e=>{show("voice","Failed","Speech recognition error: "+(e.error||"unknown")+". Check microphone permission and network availability; browser speech recognition may use an online service.","bad");summary();};
   recognizer.onend=()=>{if(!heard&&results.voice?.state!=="Failed")show("voice","Warning","Recognition stopped without a recognized phrase. Tap the test again and speak clearly.","warn");summary();};
   recognizer.start();clearTimeout(recognitionTimer);recognitionTimer=setTimeout(()=>{try{recognizer.stop();}catch(e){}},8000);
  }catch(e){show("voice","Failed","Could not start speech recognition: "+e.name+". Tap the button again; browser requires a user gesture.","bad");summary();}
 }
 function speechTest(){
  if(!("speechSynthesis" in window)||!("SpeechSynthesisUtterance" in window)){show("speech","Unsupported","This browser does not provide device text-to-speech.","warn");summary();return;}
  try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance("RoadGuardian spoken response test. Audio is working.");u.onend=()=>{show("speech","Working","The device speech engine completed the spoken test.","ok");summary();};u.onerror=e=>{show("speech","Failed","Speech playback error: "+(e.error||"unknown")+". Check silent mode, volume and audio output.","bad");summary();};speechSynthesis.speak(u);show("speech","Testing…","Listen for the RoadGuardian spoken test phrase.","warn");}
  catch(e){show("speech","Failed","Could not start speech playback: "+e.name,"bad");summary();}
 }
 function mapTest(){
  const node=$("map"),L=window.L;
  if(!node){show("map","Failed","The map container (#map) is missing from the page. Check the map section markup.","bad");summary();return;}
  if(!L||typeof L.map!=="function"){show("map","Failed","Leaflet map library did not load. Check /vendor/leaflet.js and the browser network panel.","bad");summary();return;}
  const rect=node.getBoundingClientRect();if(rect.width<10||rect.height<10){show("map","Failed","Map container exists but has no usable size. Open the Navigate section and make sure it is visible, then retry.","bad");summary();return;}
  const tiles=[...node.querySelectorAll("img.leaflet-tile")],loaded=tiles.filter(x=>x.complete&&x.naturalWidth>0).length,broken=tiles.filter(x=>x.complete&&x.naturalWidth===0).length;
  if(!tiles.length)show("map","Warning","Leaflet and the map container are present, but no map tiles are currently in the DOM. Open the map and retry; tiles may load only when the map is visible.","warn");
  else if(loaded>0&&broken===0)show("map","Working","Map container is visible and "+loaded+" tile image(s) loaded. This confirms map rendering, not route calculation or offline coverage.","ok");
  else if(loaded>0)show("map","Warning",loaded+" tile(s) loaded and "+broken+" tile(s) failed. Check connectivity or tile-provider availability.","warn");
  else show("map","Failed","Map tile images are present but none loaded. Check internet access, tile provider and content blockers.","bad");
  summary();
 }
 function tripTest(){
  const core=window.RoadGuardianCore,buttons=["masterToggle","masterPowerBtn","systemPower","startTripBtn","tripStartBtn"].filter(id=>$(id));
  const mapExists=!!$("map"),gpsStatus=$("gpsStatus")?.textContent||"not shown";
  if(!core||typeof core.activate!=="function"||typeof core.deactivate!=="function"){show("trip","Failed","RoadGuardian core activate/deactivate interface is missing. Reload the app; if it persists, the main app script may not have initialized.","bad");}
  else show("trip","Working","RoadGuardian core controls are loaded. GPS status: "+gpsStatus+". This is a non-invasive check; it does not start or save a trip. "+(buttons.length?"Trip/power controls found: "+buttons.join(", ")+".":"Map and core loaded; trip control IDs were not identified, so verify trip start/end manually."),"ok");
  summary();
 }
 function safeChecks(){mapTest();tripTest();if("speechSynthesis"in window)show("speech","Available","Speech engine is present. Tap Test spoken response to verify audible playback.","warn");else show("speech","Unsupported","Device speech engine is not available.","warn");if(window.SpeechRecognition||window.webkitSpeechRecognition)show("voice","Available","Speech recognition API is present. Tap Test voice recognition to request microphone access and speak a test phrase.","warn");else show("voice","Unsupported","SpeechRecognition is not exposed in this browser.","warn");if(navigator.geolocation)show("gps","Available","Geolocation API is present. Tap Test live GPS to check actual updates.","warn");else show("gps","Failed","Geolocation API is unavailable.","bad");if(navigator.mediaDevices?.getUserMedia)show("mic","Available","Microphone API is present. Tap Test microphone to verify actual access.","warn");else show("mic","Failed","Microphone API is unavailable.","bad");summary();}
 $("rgfx-all").addEventListener("click",safeChecks);$("rgfx-gps-test").addEventListener("click",gpsTest);$("rgfx-mic-test").addEventListener("click",micTest);$("rgfx-voice-test").addEventListener("click",voiceTest);$("rgfx-speech-test").addEventListener("click",speechTest);$("rgfx-map-test").addEventListener("click",mapTest);$("rgfx-trip-test").addEventListener("click",tripTest);$("rgfx-stop").addEventListener("click",()=>{if(gpsWatch!==null){navigator.geolocation.clearWatch(gpsWatch);gpsWatch=null;show("gps","Stopped","Live GPS test stopped by user.","warn");summary();}});
 window.addEventListener("pagehide",()=>{if(gpsWatch!==null)navigator.geolocation.clearWatch(gpsWatch);if(micStream)micStream.getTracks().forEach(t=>t.stop());if(recognizer)try{recognizer.abort();}catch(e){}});
})();
