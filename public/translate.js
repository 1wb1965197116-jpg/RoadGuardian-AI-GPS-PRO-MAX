'use strict';
(()=>{
 const $=id=>document.getElementById(id), input=$('translateInput'),language=$('translateLanguage'),direction=$('translateDirection'),status=$('translateStatus'),original=$('translateOriginal'),result=$('translateResult'),copy=$('translateCopy'),mic=$('translateMic'),go=$('translateGo');
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 let recognition=null,speaking=false,generation=0;
 function handoff(){const url=new URL('https://translate.google.com/');url.searchParams.set('sl',direction.value==='english'?'en':language.value);url.searchParams.set('tl',direction.value==='english'?language.value:'en');url.searchParams.set('text',input.value);url.searchParams.set('op','translate');$('translateGoogle').href=url.toString();}
 input.addEventListener('input',handoff);language.addEventListener('change',handoff);direction.addEventListener('change',handoff);handoff();
 function announce(t){status.textContent=t;}
 function reset(){generation++;result.textContent='—';original.textContent='—';copy.disabled=true;}
 input.addEventListener('input',reset);language.addEventListener('change',reset);direction.addEventListener('change',reset);
 if(!Speech){mic.disabled=true;announce('Speech input is unavailable in this browser. Type or paste instead. Internet is required.');}
 mic.addEventListener('click',()=>{
  if(!Speech)return;if(speaking){recognition?.stop();return;}
  const voice=$('voiceAssistantBtn');if(voice&&!voice.disabled&&/listening|starting|reconnecting/i.test(voice.textContent))voice.click();
  try{recognition=new Speech();recognition.lang=direction.value==='english'?'en-US':language.value;recognition.interimResults=false;recognition.continuous=false;
   recognition.onstart=()=>{speaking=true;mic.textContent='■ Stop listening';announce('Listening. Speak now.');};
   recognition.onresult=e=>{input.value=Array.from(e.results).map(r=>r[0].transcript).join(' ');handoff();reset();announce('Speech captured. Tap Translate.');};
   recognition.onerror=e=>{speaking=false;mic.textContent='🎙 Speak';announce('Speech input unavailable or permission denied ('+(e.error||'error')+'). Allow microphone and speech recognition, or type instead.');};
   recognition.onend=()=>{speaking=false;mic.textContent='🎙 Speak';if(status.textContent==='Listening. Speak now.')announce('No speech captured. Try again or type instead.');};
   recognition.start();announce('Starting microphone. Allow access if asked.');
  }catch(e){speaking=false;mic.textContent='🎙 Speak';announce('Speech input could not start. Type or paste instead.');}
 });
 go.addEventListener('click',async()=>{
  const text=input.value.trim();reset();if(!text){announce('Type or speak a phrase first.');return;}
  if(new TextEncoder().encode(text).length>500){announce('Please use a shorter phrase or paragraph, up to 500 UTF-8 bytes.');return;}
  if(/\n\s*\n/.test(text)){announce('Please translate one paragraph at a time.');return;}
  const from=direction.value==='english'?'en':language.value,to=direction.value==='english'?language.value:'en';
  const n=++generation;original.textContent=text;announce('Translating…');go.disabled=true;
  try{const url=new URL('https://api.mymemory.translated.net/get');url.searchParams.set('q',text);url.searchParams.set('langpair',from+'|'+to);
   const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),15000);let response;try{response=await fetch(url,{signal:controller.signal});}finally{clearTimeout(timer);}if(!response.ok)throw Error('service unavailable');const data=await response.json();if(data.responseStatus!==200||data.quotaFinished||!data.responseData?.translatedText)throw Error('service unavailable');if(n!==generation)return;result.textContent=data.responseData.translatedText;copy.disabled=false;announce('Translation ready. Check important information with a fluent speaker.');
  }catch(e){if(n===generation)announce('Translation unavailable. Check your internet connection or try again later; the free service may have reached its limit.');}finally{go.disabled=false;}
 });
 copy.addEventListener('click',async()=>{const text=result.textContent;if(copy.disabled)return;try{await navigator.clipboard.writeText(text);announce('Translation copied.');}catch(e){announce('Copy unavailable. Press and hold the translation to select and copy it.');}});
})();
