(()=>{
"use strict";
const $=id=>document.getElementById(id);
const state={stream:null,recorder:null,chunks:[],timer:null,analysisBusy:false,lastAlert:"",lastAlertAt:0,startedAt:0,armed:false};
const status=message=>{const el=$("dashcamStatus");if(el)el.textContent=message;const masterStatus=$("masterControlStatus");if(masterStatus&&message){masterStatus.textContent=message;}};
const token=()=>sessionStorage.getItem("rg_ai_admin_token")||"";
// Each segment is written incrementally; final commits cannot be guaranteed during suspension.
let backupDb, wakeLock=null, interrupted=false, stopping=false, resumePending=false, manualRecording=false, manualStopped=false, loopTimer=null, segmentInterrupted=false, storageFailed=false;
function openBackup(){if(!backupDb)backupDb=new Promise((resolve,reject)=>{const r=indexedDB.open("roadguardian-dashcam",2);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains("chunks"))r.result.createObjectStore("chunks",{keyPath:"key"});if(!r.result.objectStoreNames.contains("segments"))r.result.createObjectStore("segments",{keyPath:"id"});};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});return backupDb;}
async function persistChunk(id,seq,blob,mime){const db=await openBackup();return new Promise((resolve,reject)=>{const tx=db.transaction("chunks","readwrite");tx.objectStore("chunks").put({key:id+":"+String(seq).padStart(10,"0"),id,seq,blob,mime});tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error("Storage aborted"));});}
async function requestWake(){if(document.visibilityState!=="visible"||!navigator.wakeLock||wakeLock)return;try{const lock=await navigator.wakeLock.request("screen");if(!state.recorder||state.recorder.state!=="recording"||document.visibilityState!=="visible"){await lock.release();return;}wakeLock=lock;lock.addEventListener("release",()=>{if(wakeLock===lock)wakeLock=null;});}catch{status("Recording; screen wake lock unavailable. Keep Safari visible.");}}
function releaseWake(){const lock=wakeLock;wakeLock=null;if(lock)lock.release().catch(()=>{});}
function interruptRecording(){if(!state.armed)return;interrupted=true;segmentInterrupted=true;endRecording();releaseWake();$("dashcamLiveBadge").textContent="RECORDING INTERRUPTED";status("Recording interrupted: Safari is not visible or the screen may be locked. Keep Safari visible and the phone unlocked. Saved chunks may be recoverable; recent data can be lost.");}
async function resumeRecording(){if(!interrupted||!state.armed||document.visibilityState!=="visible")return;if(stopping){resumePending=true;return;}interrupted=false;try{if(!state.stream||!state.stream.getVideoTracks().some(t=>t.readyState==="live")){state.stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:24,max:30}}});$("dashcamPreview").srcObject=state.stream;}if(manualRecording||(window.__roadguardianDrivingMode&&!manualStopped)){beginRecording();if(state.recorder?.state==="recording")status("Recording resumed. Keep Safari visible and the phone unlocked; background or locked-screen recording is not reliable.");}else status("Camera returned to foreground; waiting for Driving Mode.");}catch(e){status("Recording could not resume. Check camera permission: "+e.message);}}

function log(type,summary){if(typeof window.addEvent==="function")window.addEvent(type,{summary});}
async function arm(){
 if(!navigator.mediaDevices?.getUserMedia){status("Camera access is unavailable in this browser. GPS and other RoadGuardian systems can still run.");return false;}
 if(!window.MediaRecorder){status("This browser does not support video recording. GPS and other RoadGuardian systems can still run.");return false;}
 try{
  state.stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:24,max:30}}});
  $("dashcamPreview").srcObject=state.stream;
  state.armed=true;
  $("dashcamLiveBadge").textContent="CAMERA READY";
  $("dashcamLiveBadge").classList.remove("recording");
  status("Camera ready. Keep Safari visible and the phone unlocked for recording.");
  log("Dashcam armed","Rear camera ready for automatic recording");
  if(!token()){$("dashcamAnalysis").textContent="AI vision needs the RoadGuardian access token entered in the AI Connection Hub.";$("cameraRoadAlert").textContent="Camera alerts unavailable: vision access token needed.";}
  if(window.__roadguardianDrivingMode===true)beginRecording();
  return true;
 }catch(e){
  status("Could not enable camera: "+e.message+". Check Safari camera permission in iPhone Settings.");
  if(state.stream)state.stream.getTracks().forEach(t=>t.stop());
  state.stream=null;
  return false;
 }
}
function beginRecording(){
 if(storageFailed)return; if(stopping){resumePending=true;return;} if(document.visibilityState!=="visible"||!state.armed||!state.stream||state.recorder&&state.recorder.state!=="inactive")return;
 try{
  const mime=["video/mp4;codecs=h264","video/mp4","video/webm;codecs=vp9","video/webm"].find(t=>MediaRecorder.isTypeSupported(t));
  state.recorder=new MediaRecorder(state.stream,mime?{mimeType:mime,videoBitsPerSecond:1800000}:{videoBitsPerSecond:1800000});
  state.chunks=[];state.startedAt=Date.now();const segmentId=(globalThis.crypto?.randomUUID?.()||Date.now()+"-"+Math.random());let segmentSeq=0;const segmentMime=state.recorder.mimeType;segmentInterrupted=false;window.__rgActiveSegment=segmentId;let writes=window.RoadGuardianClips.metadata(segmentId,{createdAt:state.startedAt,finished:false,verified:false,kept:false});
  state.recorder.ondataavailable=e=>{if(e.data&&e.data.size){const seq=segmentSeq++;writes=writes.then(()=>persistChunk(segmentId,seq,e.data,segmentMime));writes.catch(()=>{storageFailed=true;manualRecording=false;manualStopped=true;resumePending=false;endRecording();status("Storage failed. Recording stopped; existing data was preserved. Check storage.");});}};
  state.recorder.onerror=()=>{storageFailed=true;status("Recording error. Existing footage was preserved; check storage.");endRecording();};
  state.recorder.onstop=async()=>{try{await writes;await window.RoadGuardianClips.finalize(segmentId,segmentInterrupted);await window.RoadGuardianClips.prune(segmentId);status("Segment saved and checked on this device.");}catch(e){storageFailed=true;manualRecording=false;manualStopped=true;resumePending=false;status("Loop stopped to preserve footage: "+e.message);}finally{window.__rgActiveSegment=null;stopping=false;if(storageFailed){$("dashcamLiveBadge").textContent="RECORDING STOPPED";$("dashcamLiveBadge").classList.remove("recording");}if(resumePending&&!storageFailed){resumePending=false;if(interrupted)resumeRecording();else if(state.armed&&(manualRecording||(window.__roadguardianDrivingMode&&!manualStopped)))beginRecording();}}};
  state.recorder.start(1000);requestWake();loopTimer=setTimeout(()=>{if(state.recorder?.state==="recording"){resumePending=true;endRecording();}},60000);
  $("dashcamLiveBadge").textContent=manualRecording?"● RECORDING":"● AUTO RECORDING";
  $("dashcamLiveBadge").classList.add("recording");
  status("Recording on this device. You can view the map or dashboard, but Safari cannot reliably record in the background or with the screen locked. Keep Safari visible and the phone unlocked.");
  log("Dashcam recording started",manualRecording?"Recording started by master switch":"Automatic recording triggered by GPS Driving Mode");
  if(!token()){$("dashcamAnalysis").textContent="AI vision paused: enter the access token in AI Connection Hub."; }
  if(token())analyzeFrame();
  state.timer=setInterval(analyzeFrame,8000);
 }catch(e){$("dashcamLiveBadge").textContent="RECORDING FAILED";status("Recording could not start: "+e.message);}
}
function endRecording(){ $("cameraRoadAlert").textContent="Camera alerts paused: recording stopped.";releaseWake();if(loopTimer){clearTimeout(loopTimer);loopTimer=null;}
 if(state.timer){clearInterval(state.timer);state.timer=null;}
 state.lastAlert="";state.lastAlertAt=0;
 if(state.recorder&&state.recorder.state!=="inactive"){
  stopping=true;state.recorder.stop();
  $("dashcamLiveBadge").textContent="CAMERA READY";
  $("dashcamLiveBadge").classList.remove("recording");
  status("Recording stopped. Saving this segment…");
 }else if(state.armed){$("dashcamLiveBadge").textContent="CAMERA READY";}
}
async function analyzeFrame(){
 if(state.analysisBusy||!state.stream||!state.recorder||state.recorder.state!=="recording"||!token())return;
 const video=$("dashcamPreview");if(video.readyState<2||!video.videoWidth)return;
 state.analysisBusy=true;
 try{
  const canvas=document.createElement("canvas"),scale=Math.min(640/video.videoWidth,1);
  canvas.width=Math.round(video.videoWidth*scale);canvas.height=Math.round(video.videoHeight*scale);
  canvas.getContext("2d",{alpha:false}).drawImage(video,0,0,canvas.width,canvas.height);
  const response=await fetch("/api/vision/analyze",{method:"POST",headers:{"content-type":"application/json","x-roadguardian-admin-token":token()},body:JSON.stringify({image:canvas.toDataURL("image/jpeg",0.48)})});
  const data=await response.json();if(!response.ok||data.ok===false)throw Error(data.error||"AI camera analysis failed.");
  if(!state.armed||document.visibilityState!=="visible"||!state.recorder||state.recorder.state!=="recording")return;
  if(!window.RoadGuardianRoadAlertsAllowed?.()){$("cameraRoadAlert").textContent="Driving alerts paused for this travel mode.";return;}
  $("dashcamAnalysis").textContent=data.observation+" · Confidence: "+data.confidence+".";$("cameraRoadAlert").textContent=(data.hazard&&data.alert&&data.confidence!=="low"?"Camera: "+data.alert:"Camera: "+data.observation)+" · "+data.confidence+" confidence. Watch the road.";
  if(data.hazard&&data.alert&&data.confidence!=="low"&&(data.alert!==state.lastAlert||Date.now()-state.lastAlertAt>60000)){
   state.lastAlert=data.alert;state.lastAlertAt=Date.now();
   if(typeof window.RoadGuardianSpeak==="function")window.RoadGuardianSpeak("Camera alert. "+data.alert);
   if(typeof window.showAlert==="function")window.showAlert("AI camera alert",data.alert,"warning");
   log("AI camera road alert",data.alert+" · "+data.confidence+" confidence");
  }
 }catch(e){$("dashcamAnalysis").textContent="AI vision paused: "+e.message;$("cameraRoadAlert").textContent="Camera alerts unavailable. Check AI vision connection.";}
 finally{state.analysisBusy=false;}
}
function saveRecording(){
 if(!state.chunks.length)return;
 const type=state.recorder?.mimeType||"video/mp4",blob=new Blob(state.chunks,{type}),ext=type.includes("mp4")?"mp4":"webm";
 const url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download="roadguardian-dashcam-"+new Date().toISOString().replace(/[:.]/g,"-")+"."+ext;
 document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 status("Recording stopped. Video download requested; check iPhone Files or Downloads.");
 log("Dashcam recording saved",Math.round((Date.now()-state.startedAt)/1000)+" seconds");state.chunks=[];
}
function disarm(){
 interrupted=false;resumePending=false;manualRecording=false;manualStopped=false;endRecording();state.armed=false;
 if(state.stream){state.stream.getTracks().forEach(t=>t.stop());state.stream=null;}
 $("dashcamPreview").srcObject=null;$("dashcamLiveBadge").textContent="CAMERA OFF";$("dashcamLiveBadge").classList.remove("recording");
 status("RoadGuardian AI is off. Camera disabled; any active driving segment is being saved.");
}
window.addEventListener("roadguardian:driving-mode",e=>{
 window.__roadguardianDrivingMode=!!e.detail?.active;
 if(window.__roadguardianDrivingMode&&!manualStopped)beginRecording();else if(!window.__roadguardianDrivingMode&&!manualRecording)endRecording();
});
$("openDashcam")?.addEventListener("click",()=>{$("dashcamPanel").hidden=false;});
$("closeDashcam")?.addEventListener("click",()=>{$("dashcamPanel").hidden=true;});
$("stopDashcam")?.addEventListener("click",()=>{manualRecording=false;manualStopped=true;resumePending=false;endRecording();status("Recording stopped. Turn the master switch off and on to start recording again.");});
window.RoadGuardianDashcam={activateFromAI:async()=>{if(state.armed)return true;return await arm();},deactivateFromAI:()=>disarm(),isArmed:()=>state.armed};
const master=$("aiMasterToggle");
async function startSystems(){
 if(!master||master.disabled||master.getAttribute("aria-pressed")==="true")return;
 master.disabled=true;status("Starting GPS and requesting camera permission…");
 master.setAttribute("aria-pressed","true");master.querySelector(".master-button-text").textContent="TURN ROADGUARDIAN AI OFF";master.classList.add("active");
 window.RoadGuardianCore?.activate();
 try{
  storageFailed=false;manualStopped=false;manualRecording=true;
  const cameraReady=await arm();
  if(cameraReady)beginRecording();else manualRecording=false;
  if(!cameraReady)$("dashcamLiveBadge").textContent="CAMERA UNAVAILABLE";
  else if(state.recorder?.state!=="recording"&&!stopping)status("Camera ready, but recording did not start. Check camera and storage.");
 }finally{master.disabled=false;}
}
master?.addEventListener("click",async()=>{
 if(master.getAttribute("aria-pressed")==="true"){
  disarm();window.RoadGuardianCore?.deactivate();master.setAttribute("aria-pressed","false");master.querySelector(".master-button-text").textContent="TURN ROADGUARDIAN AI ON";master.classList.remove("active");status("SYSTEMS OFF · GPS, voice listening and camera monitoring stopped.");return;
 }
 await startSystems();
});
window.addEventListener("load",()=>{startSystems();});
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")interruptRecording();else resumeRecording();});
window.addEventListener("pagehide",()=>{interruptRecording();if(state.timer)clearInterval(state.timer);if(state.stream)state.stream.getTracks().forEach(t=>t.stop());state.stream=null;});
window.addEventListener("pageshow",()=>resumeRecording());
window.addEventListener("beforeunload",()=>interruptRecording());
})();
