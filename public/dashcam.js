(()=>{
"use strict";
const $=id=>document.getElementById(id);
const state={stream:null,recorder:null,chunks:[],timer:null,analysisBusy:false,lastAlert:"",startedAt:0,armed:false};
const status=message=>{const el=$("dashcamStatus");if(el)el.textContent=message;const masterStatus=$("masterControlStatus");if(masterStatus&&message){masterStatus.textContent=message;}};
const token=()=>sessionStorage.getItem("rg_ai_admin_token")||"";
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
  status("Camera is armed. Recording will begin automatically when GPS activates Driving Mode at 5 MPH or faster. Keep Safari open and the phone securely mounted.");
  log("Dashcam armed","Rear camera ready for automatic recording");
  if(!token())$("dashcamAnalysis").textContent="AI vision needs the RoadGuardian access token entered in the AI Connection Hub.";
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
 if(!state.armed||!state.stream||state.recorder&&state.recorder.state!=="inactive")return;
 try{
  const mime=["video/mp4;codecs=h264","video/mp4","video/webm;codecs=vp9","video/webm"].find(t=>MediaRecorder.isTypeSupported(t));
  state.recorder=new MediaRecorder(state.stream,mime?{mimeType:mime,videoBitsPerSecond:1800000}:{videoBitsPerSecond:1800000});
  state.chunks=[];state.startedAt=Date.now();
  state.recorder.ondataavailable=e=>{if(e.data&&e.data.size)state.chunks.push(e.data);};
  state.recorder.onerror=()=>status("Recording error. Check available device storage.");
  state.recorder.onstop=saveRecording;
  state.recorder.start(1000);
  $("dashcamLiveBadge").textContent="● AUTO RECORDING";
  $("dashcamLiveBadge").classList.add("recording");
  status("Driving Mode is active. Recording the road ahead locally on this device.");
  log("Dashcam recording started","Automatic recording triggered by GPS Driving Mode");
  if(!token()){$("dashcamAnalysis").textContent="AI vision paused: enter the access token in AI Connection Hub."; }
  else{analyzeFrame();state.timer=setInterval(analyzeFrame,8000);}
 }catch(e){status("Automatic recording could not start: "+e.message);}
}
function endRecording(){
 if(state.timer){clearInterval(state.timer);state.timer=null;}
 if(state.recorder&&state.recorder.state!=="inactive"){
  state.recorder.stop();
  $("dashcamLiveBadge").textContent="CAMERA READY";
  $("dashcamLiveBadge").classList.remove("recording");
  status("Driving Mode paused. Saving this driving segment…");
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
  $("dashcamAnalysis").textContent=data.observation+" · Confidence: "+data.confidence+".";
  if(data.hazard&&data.alert&&data.confidence!=="low"&&data.alert!==state.lastAlert){
   state.lastAlert=data.alert;
   if(typeof window.speak==="function")window.speak("Camera alert. "+data.alert);
   if(typeof window.showAlert==="function")window.showAlert("AI camera alert",data.alert,"warning");
   log("AI camera road alert",data.alert+" · "+data.confidence+" confidence");
  }
 }catch(e){$("dashcamAnalysis").textContent="AI vision paused: "+e.message;}
 finally{state.analysisBusy=false;}
}
function saveRecording(){
 if(!state.chunks.length)return;
 const type=state.recorder?.mimeType||"video/mp4",blob=new Blob(state.chunks,{type}),ext=type.includes("mp4")?"mp4":"webm";
 const url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download="roadguardian-dashcam-"+new Date().toISOString().replace(/[:.]/g,"-")+"."+ext;
 document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 status("Driving segment saved as a video download. Check iPhone Files or Downloads.");
 log("Dashcam recording saved",Math.round((Date.now()-state.startedAt)/1000)+" seconds");state.chunks=[];
}
function disarm(){
 endRecording();state.armed=false;
 if(state.stream){state.stream.getTracks().forEach(t=>t.stop());state.stream=null;}
 $("dashcamPreview").srcObject=null;$("dashcamLiveBadge").textContent="CAMERA OFF";$("dashcamLiveBadge").classList.remove("recording");
 status("RoadGuardian AI is off. Camera disabled; any active driving segment is being saved.");
}
window.addEventListener("roadguardian:driving-mode",e=>{
 window.__roadguardianDrivingMode=!!e.detail?.active;
 if(window.__roadguardianDrivingMode)beginRecording();else endRecording();
});
window.RoadGuardianDashcam={activateFromAI:async()=>{if(state.armed)return true;return await arm();},deactivateFromAI:()=>disarm(),isArmed:()=>state.armed};
const master=$("aiMasterToggle");
master?.addEventListener("click",async()=>{
 if(master.getAttribute("aria-pressed")==="true"){
  disarm();window.RoadGuardianCore?.deactivate();master.setAttribute("aria-pressed","false");master.querySelector(".master-button-text").textContent="TURN ROADGUARDIAN AI ON";master.classList.remove("active");status("SYSTEMS OFF · GPS, voice listening and camera monitoring stopped.");return;
 }
 master.disabled=true;status("TURNING ON: requesting camera permission and starting all connected systems…");
 try{
  const cameraReady=await arm();
  master.setAttribute("aria-pressed","true");master.querySelector(".master-button-text").textContent="TURN ROADGUARDIAN AI OFF";master.classList.add("active");
  window.RoadGuardianCore?.activate();
  const aiReady=!!token();
  status(cameraReady?(aiReady?"SYSTEMS ON · GPS, road scanning, voice assistant, dashcam and AI vision are running where supported.":"SYSTEMS ON · GPS, road scanning, voice assistant and dashcam are running. Enter the access token in AI Hub to enable AI camera analysis."):"SYSTEMS ON · GPS, road scanning and voice assistant are running. Camera unavailable or permission denied; the rest of the system remains ON.");
 }finally{master.disabled=false;}
});
window.addEventListener("pagehide",()=>{if(state.timer)clearInterval(state.timer);if(state.stream)state.stream.getTracks().forEach(t=>t.stop());});
})();
