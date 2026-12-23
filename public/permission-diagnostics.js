"use strict";
(function(){
  if(window.__rgPermissionDiagnosticsLoaded)return;
  window.__rgPermissionDiagnosticsLoaded=true;
  const style=document.createElement("style");
  style.textContent=".rg-perm-panel{margin:14px 0;padding:16px;border:1px solid #64748b55;border-radius:14px;background:var(--panel,#172033);color:var(--text,inherit)}.rg-perm-panel h2{margin:0 0 8px}.rg-perm-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;margin:12px 0}.rg-perm-item{padding:12px;border:1px solid #64748b55;border-radius:10px}.rg-perm-item strong{display:block;margin-bottom:5px}.rg-perm-state{font-weight:700}.rg-perm-panel button{min-height:44px;padding:10px 14px;margin:4px 6px 4px 0;border:0;border-radius:9px;font-weight:700;cursor:pointer}.rg-perm-note{font-size:.9em;opacity:.85;line-height:1.45}.rg-perm-ok{color:#16a34a}.rg-perm-warn{color:#d97706}.rg-perm-bad{color:#dc2626}";
  document.head.appendChild(style);
  const panel=document.createElement("section");
  panel.className="rg-perm-panel";
  panel.id="rgPermissionDiagnostics";
  panel.innerHTML='<h2>Device & Permission Check</h2><p class="rg-perm-note">Check whether RoadGuardian can access location, GPS and microphone. iPhone permission prompts only appear after you tap the related test.</p><div class="rg-perm-grid"><div class="rg-perm-item"><strong>Location permission</strong><span id="rgLocPermission" class="rg-perm-state">Not checked</span><p id="rgLocDetail" class="rg-perm-note">Checks browser permission state.</p></div><div class="rg-perm-item"><strong>GPS signal</strong><span id="rgGpsState" class="rg-perm-state">Not tested</span><p id="rgGpsDetail" class="rg-perm-note">A one-time location test checks whether coordinates are received.</p></div><div class="rg-perm-item"><strong>Microphone permission</strong><span id="rgMicPermission" class="rg-perm-state">Not checked</span><p id="rgMicDetail" class="rg-perm-note">Microphone test requires your tap and asks for access.</p></div><div class="rg-perm-item"><strong>Audio input</strong><span id="rgAudioState" class="rg-perm-state">Not tested</span><p id="rgAudioDetail" class="rg-perm-note">Checks whether an audio input is available after permission.</p></div></div><button type="button" id="rgCheckPermissions">Check permission status</button><button type="button" id="rgTestGps">Test GPS location</button><button type="button" id="rgTestMic">Test microphone</button><p id="rgPermSummary" class="rg-perm-note" role="status" aria-live="polite">Run the checks above. No location or audio is recorded or uploaded by these tests.</p>';
  const main=document.querySelector("main")||document.body;
  const anchor=document.getElementById("aiHub")||main.firstElementChild;
  if(anchor&&anchor.parentNode)anchor.parentNode.insertBefore(panel,anchor);else main.appendChild(panel);
  const el=id=>document.getElementById(id);
  function set(id,state,detail,kind){
    const n=el(id);if(n){n.textContent=state;n.className="rg-perm-state "+(kind||"");}
    const d=el(id.replace(/State|Permission/,"Detail"));if(d&&detail)d.textContent=detail;
  }
  async function permission(name){
    if(!navigator.permissions||!navigator.permissions.query)return "unsupported";
    try{return (await navigator.permissions.query({name})).state;}catch{return "unsupported";}
  }
  async function check(){
    const [loc,mic]=await Promise.all([permission("geolocation"),permission("microphone")]);
    set("rgLocPermission",loc==="granted"?"Allowed":loc==="denied"?"Blocked":loc==="prompt"?"Not yet allowed":"Unavailable / not exposed",loc==="denied"?"Safari or iPhone Settings may be blocking location.":loc==="granted"?"Browser reports location permission granted.":"Tap Test GPS location to request access if needed.",loc==="granted"?"rg-perm-ok":loc==="denied"?"rg-perm-bad":"rg-perm-warn");
    set("rgMicPermission",mic==="granted"?"Allowed":mic==="denied"?"Blocked":mic==="prompt"?"Not yet allowed":"Unavailable / not exposed",mic==="denied"?"Check iPhone Settings > Privacy & Security > Microphone and Safari website settings.":mic==="granted"?"Browser reports microphone permission granted.":"Tap Test microphone to request access.",mic==="granted"?"rg-perm-ok":mic==="denied"?"rg-perm-bad":"rg-perm-warn");
    el("rgPermSummary").textContent="Permission status checked. A granted permission does not guarantee GPS reception or a working microphone; run the live tests too.";
  }
  function gpsTest(){
    if(!navigator.geolocation){set("rgGpsState","Unavailable","This browser does not expose geolocation.","rg-perm-bad");return;}
    set("rgGpsState","Testing…","Waiting for a location fix. Make sure Location Services are enabled.","rg-perm-warn");
    navigator.geolocation.getCurrentPosition(pos=>{
      const accuracy=Math.round(pos.coords.accuracy);
      set("rgGpsState","Location received","Accuracy estimate: about "+accuracy+" metres. Coordinates are used only to display this result and are not uploaded.",accuracy<=50?"rg-perm-ok":"rg-perm-warn");
      el("rgGpsDetail").textContent="A GPS/location fix was received. Accuracy: about "+accuracy+" m. This may use GPS, Wi-Fi or cellular positioning.";
      el("rgPermSummary").textContent="GPS/location test succeeded. For turn-by-turn navigation, keep Location access enabled while using RoadGuardian.";
    },err=>{
      const msg=err.code===1?"Permission denied. Enable Location Services and allow this website in Safari.":err.code===2?"Position unavailable. Move outdoors or check iPhone Location Services.":"Location request timed out. Try again with a clear view of the sky.";
      set("rgGpsState",err.code===1?"Blocked":"No fix",msg,"rg-perm-bad");el("rgPermSummary").textContent=msg;
    },{enableHighAccuracy:true,timeout:15000,maximumAge:0});
  }
  async function micTest(){
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){set("rgMicPermission","Unavailable","Microphone access requires a supported browser and a secure HTTPS page.","rg-perm-bad");return;}
    let stream;
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:true});
      const tracks=stream.getAudioTracks();
      set("rgMicPermission","Allowed","Microphone access was granted for this test.","rg-perm-ok");
      set("rgAudioState",tracks.length?"Audio input available":"No audio track","Detected "+tracks.length+" microphone audio track(s). Audio is not recorded or uploaded.",tracks.length?"rg-perm-ok":"rg-perm-bad");
      el("rgPermSummary").textContent="Microphone test succeeded. The test immediately stops the microphone and does not record or upload audio.";
    }catch(e){
      const msg=e&&e.name==="NotAllowedError"?"Microphone permission denied. Check iPhone Settings > Privacy & Security > Microphone and Safari website settings.":e&&e.name==="NotFoundError"?"No microphone input was found.":"Microphone could not be opened: "+(e&&e.name||"unknown error")+".";
      set("rgMicPermission","Blocked / unavailable",msg,"rg-perm-bad");set("rgAudioState","Not available",msg,"rg-perm-bad");el("rgPermSummary").textContent=msg;
    }finally{if(stream)stream.getTracks().forEach(t=>t.stop());}
  }
  el("rgCheckPermissions").addEventListener("click",check);
  el("rgTestGps").addEventListener("click",gpsTest);
  el("rgTestMic").addEventListener("click",micTest);
  check();
})();