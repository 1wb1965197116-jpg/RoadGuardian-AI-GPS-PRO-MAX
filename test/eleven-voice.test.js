const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
test('fallback and critical alert interrupts pending speech',async()=>{
 const store={rg_voice_engine:'george'},spoken=[],pending=[];
 const synth={getVoices:()=>[],cancel(){},speak:u=>spoken.push(u)};
 const ctx={window:{speechSynthesis:synth},speechSynthesis:synth,localStorage:{getItem:k=>store[k]||null},sessionStorage:{getItem:()=> 'token'},$:()=>({checked:true}),SpeechSynthesisUtterance:function(t){this.text=t},voiceSpeaking:false,voiceRecognition:null,voiceStarting:false,voiceListening:false,handsFreeMode:false,scheduleVoiceRestart(){},AbortController,URL,setTimeout,clearTimeout,fetch:()=>new Promise(resolve=>pending.push(resolve))};
 vm.createContext(ctx);let code=fs.readFileSync('public/app.js','utf8');vm.runInContext(code.slice(code.indexOf('const voiceChoiceKey'),code.indexOf('window.RoadGuardianSpeak')),ctx);
 vm.runInContext('speak("Hello",true,true)',ctx);pending[0]({ok:false});await new Promise(setImmediate);assert.equal(spoken.at(-1).text,'Hello');
 vm.runInContext('speak("slow answer",true,true)',ctx);vm.runInContext('speak("Stop sign",true)',ctx);assert.equal(spoken.at(-1).text,'Stop sign');pending[1]({ok:false});await new Promise(setImmediate);assert.equal(spoken.length,2);
});
