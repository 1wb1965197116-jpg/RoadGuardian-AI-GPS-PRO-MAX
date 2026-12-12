'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const tick=()=>new Promise(r=>setImmediate(r));
function setup(){
 const listeners={}, els={}, spoken=[],alerts=[];let scan,answer={observation:'Stop sign ahead',hazard:true,alert:'Stop sign ahead',confidence:'high'};
 const el=id=>els[id]||=( {textContent:'',checked:true,videoWidth:640,videoHeight:480,readyState:2,attrs:{},classList:{add(){},remove(){}},setAttribute(k,v){this.attrs[k]=v},getAttribute(k){return this.attrs[k]||'false'},querySelector(){return {}},addEventListener(n,f){listeners[id+':'+n]=f},appendChild(){},click(){},remove(){},getContext(){return {drawImage(){}}},toDataURL(){return 'data:image/jpeg;base64,AA=='}});
 const document={visibilityState:'visible',getElementById:el,createElement:()=>el('canvas'),body:el('body'),addEventListener:(n,f)=>listeners['doc:'+n]=f};
 const window={addEventListener:(n,f)=>listeners[n]=f,RoadGuardianSpeak:t=>spoken.push(t),showAlert:(...a)=>alerts.push(a)};
 class MediaRecorder{constructor(){this.state='inactive'}static isTypeSupported(){return true}start(){this.state='recording'}stop(){this.state='inactive';this.onstop?.()}}
 window.MediaRecorder=MediaRecorder;let token='token';
 const context={window,document,MediaRecorder,navigator:{mediaDevices:{getUserMedia:async()=>({getTracks:()=>[],getVideoTracks:()=>[{readyState:'live'}]})}},sessionStorage:{getItem:()=>token},fetch:async()=>({ok:true,json:async()=>answer}),setInterval:f=>(scan=f,1),clearInterval(){},setTimeout(){},Date,Math,Blob,URL:{},Promise};
 vm.runInNewContext(fs.readFileSync('public/dashcam.js','utf8'),context);
 return {window,document,listeners,el,spoken,alerts,scan:()=>scan(),answer:x=>answer=x,token:x=>token=x};
}
test('camera speaks and displays confident alerts, suppresses duplicates and low confidence',async()=>{const h=setup();await h.listeners['aiMasterToggle:click']();await tick();assert.deepEqual(h.spoken,['Camera alert. Stop sign ahead']);assert.equal(h.alerts.length,1);await h.scan();assert.equal(h.spoken.length,1);h.answer({observation:'uncertain',hazard:true,alert:'Maybe a camera',confidence:'low'});await h.scan();assert.equal(h.spoken.length,1);h.answer({observation:'construction',hazard:true,alert:'Construction ahead',confidence:'high'});await h.scan();assert.equal(h.spoken[1],'Camera alert. Construction ahead');});
test('no token means no scan; stopped recorder does not speak',async()=>{const h=setup();h.token('');await h.listeners['aiMasterToggle:click']();await h.scan();assert.equal(h.spoken.length,0);assert.match(h.el('dashcamAnalysis').textContent,/token/i);h.listeners['stopDashcam:click']();h.token('token');await h.scan();assert.equal(h.spoken.length,0)});
test('server prompts for requested visible features and warns against invented laser detection',()=>{const s=fs.readFileSync('server.js','utf8');for(const phrase of ['stop signs','speed bumps','construction','exit signs','road hazards','No U-turn signs','Flock','ALPR','photo speed enforcement','laser speed enforcement device','never claim an active laser'])assert.ok(s.includes(phrase),phrase)});
test('mapped upcoming toggle gates only automatic scan speech, not manual alert playback',()=>{const s=fs.readFileSync('public/app.js','utf8');assert.match(s,/if\(\$\("upcomingVoiceToggle"\)\?\.checked\)speak\(msg\)/);assert.match(s,/data-alert[\s\S]*?speak\(b\.dataset\.alert\)/);assert.match(s,/window\.RoadGuardianSpeak=speak/)});
