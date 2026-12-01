(()=>{
"use strict";
const $=id=>document.getElementById(id);
const state={stream:null,recorder:null,chunks:[],timer:null,analysisBusy:false,lastAlert:"",startedAt:0};
const status=(message)=>{const el=$("dashcamStatus");if(el)el.textContent=message;};
const token=()=>sessionStorage.getItem("rg_ai_admin_token")||"";
function log(type,summary){if(typeof window.addEvent==="function")window.addEvent(type,{summary});}
async function start(){
 if(!navigator.mediaDevices?.getUserMedia){status("Camera access is unavailable in this browser. Open RoadGuardian in Safari over HTTPS.");return;}
 if(!window.MediaRecorder){status("This browser does not support video recording. Camera preview may still be available, but recording cannot start.");return;}
 $("dashcamStart").disabled=true;
 try{
  state.stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:24,max:30}}});
  $("dashcamPreview").srcObject=state.stream;
  const mime=["video/mp4;codecs=h264","video/mp4","video/webm;codecs=vp9","video/webm"].find(t=>MediaRecorder.isTypeSupported(t));
  state.recorder=new MediaRecorder(state.stream,mime?{mimeType:mime,videoBitsPerSecond:1800000}:{videoBitsPerSecond:1800000});
  state.chunks=[];
  state.recorder.ondataavailable=e=>{if(e.data&&e.data.size)state.chunks.push(e.data);};
  state.recorder.onerror=()=>status("Recording error. Stop the camera and try again.");
  state.recorder.onstop=saveRecording;
  state.recorder.start(1000);
  state.startedAt=Date.now();
  $("dashcamStop").disabled=false;
  $("dashcamLiveBadge").textContent="● RECORDING";
  $("dashcamLiveBadge").classList.add("recording");
  status("Recording the road ahead on this device. Keep Safari open and the phone mounted securely.");
  log("Dashcam recording started","Rear-facing camera recording started");
  if($("dashcamAiConsent").checked){
   if(!token()){$("dashcamAnalysis").textContent="AI vision needs your RoadGuardian access token. Enter it in the AI Connection Hub while parked.";status("Recording is active. AI vision is paused because the access token is missing.");}
   else{analyzeFrame();state.timer=setInterval(analyzeFrame,8000);}
  }
 }catch(e){
  status("Could not start camera: "+e.message+". Check Safari camera permission in iPhone Settings.");
  if(state.stream)state.stream.getTracks().forEach(t=>t.stop());
  state.stream=null;$("dashcamStart").disabled=false;
 }
}
async function analyzeFrame(){
 if(state.analysisBusy||!state.stream||!$("dashcamAiConsent").checked||!token())return;
 const video=$("dashcamPreview");
 if(video.readyState<2||!video.videoWidth)return;
 state.analysisBusy=true;
 try{
  const canvas=document.createElement("canvas"),scale=Math.min(640/video.videoWidth,1);
  canvas.width=Math.round(video.videoWidth*scale);canvas.height=Math.round(video.videoHeight*scale);
  canvas.getContext("2d",{alpha:false}).drawImage(video,0,0,canvas.width,canvas.height);
  const image=canvas.toDataURL("image/jpeg",0.48);
  const response=await fetch("/api/vision/analyze",{method:"POST",headers:{"content-type":"application/json","x-roadguardian-admin-token":token()},body:JSON.stringify({image})});
  const data=await response.json();
  if(!response.ok||data.ok===false)throw Error(data.error||"AI camera analysis failed.");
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
 if(!state.chunks.length){status("No video data was captured.");return;}
 const type=state.recorder?.mimeType||"video/mp4";
 const blob=new Blob(state.chunks,{type});
 const ext=type.includes("mp4")?"mp4":"webm";
 const url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download="roadguardian-dashcam-"+new Date().toISOString().replace(/[:.]/g,"-")+"."+ext;
 document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),60000);
 status("Recording saved as a video download. Duration: "+Math.round((Date.now()-state.startedAt)/1000)+" seconds. Check your iPhone Files or Downloads.");
 log("Dashcam recording saved",Math.round((Date.now()-state.startedAt)/1000)+" seconds");
 state.chunks=[];
}
function stop(){
 if(state.timer){clearInterval(state.timer);state.timer=null;}
 if(state.recorder&&state.recorder.state!=="inactive")state.recorder.stop();
 if(state.stream){state.stream.getTracks().forEach(t=>t.stop());state.stream=null;}
 $("dashcamPreview").srcObject=null;
 $("dashcamLiveBadge").textContent="CAMERA OFF";$("dashcamLiveBadge").classList.remove("recording");
 $("dashcamStart").disabled=false;$("dashcamStop").disabled=true;
 status("Camera stopped. Preparing your video download…");
}
$("dashcamStart")?.addEventListener("click",start);
$("dashcamStop")?.addEventListener("click",stop);
window.addEventListener("pagehide",()=>{if(state.timer)clearInterval(state.timer);if(state.stream)state.stream.getTracks().forEach(t=>t.stop());});
})();
