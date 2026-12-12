const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
test('picker loads delayed voices, saves selection, previews and falls back',()=>{
 const events={}, store={}, spoken=[]; let voices=[];
 const make=()=>({value:'',children:[],handlers:{},addEventListener(n,f){this.handlers[n]=f},replaceChildren(){this.children=[]},appendChild(o){this.children.push(o)}});
 const els={deviceVoiceSelect:make(),previewDeviceVoice:make(),deviceVoiceStatus:make(),voiceSettings:make(),voiceToggle:{checked:true}};
 const synth={getVoices:()=>voices,addEventListener:(n,f)=>events[n]=f,cancel(){},speak:u=>spoken.push(u)};
 const ctx={window:{speechSynthesis:synth},speechSynthesis:synth,localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>store[k]=v,removeItem:k=>delete store[k]},document:{createElement:()=>make()},$:id=>els[id],SpeechSynthesisUtterance:function(t){this.text=t},voiceSpeaking:false,voiceRecognition:null,voiceListening:false,handsFreeMode:false,scheduleVoiceRestart(){}};
 vm.createContext(ctx);let code=fs.readFileSync('public/app.js','utf8');vm.runInContext(code.slice(code.indexOf('const voiceChoiceKey'),code.indexOf('window.RoadGuardianSpeak')),ctx);
 vm.runInContext('initVoicePicker()',ctx);assert.equal(els.deviceVoiceSelect.children.length,1);
 voices=[{voiceURI:'v1',name:'Voice One',lang:'en-US',default:true},{voiceURI:'v2',name:'Voice Two',lang:'en-US'}];events.voiceschanged();assert.equal(els.deviceVoiceSelect.children.length,3);
 els.deviceVoiceSelect.value=els.deviceVoiceSelect.children[2].value;els.deviceVoiceSelect.handlers.change();els.previewDeviceVoice.handlers.click();assert.equal(spoken.at(-1).voice.name,'Voice Two');
 vm.runInContext('speak("Camera alert")',ctx);assert.equal(spoken.at(-1).voice.name,'Voice Two');
 voices=voices.slice(0,1);events.voiceschanged();vm.runInContext('speak("Reply")',ctx);assert.equal(spoken.at(-1).voice,undefined);assert.match(els.deviceVoiceStatus.textContent,/Using device default/);
 voices.push({voiceURI:'v2',name:'Voice Two',lang:'en-US'});events.voiceschanged();assert.equal(els.deviceVoiceSelect.value,store.rg_device_voice);
});
