'use strict';
(function(){
 const button=document.getElementById('sidebarToggle'),nav=document.getElementById('sidebarNav');if(!button||!nav)return;
 let open=false;try{open=localStorage.getItem('rg_sidebar_open')==='true'}catch{}
 function render(){nav.classList.toggle('drawer-open',open);document.body.classList.toggle('sidebar-drawer-open',open);button.setAttribute('aria-expanded',String(open));button.textContent=open?'✕ Close sidebar':'☰ Open sidebar';}
 button.addEventListener('click',()=>{open=!open;try{localStorage.setItem('rg_sidebar_open',String(open))}catch{}render()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&open){open=false;try{localStorage.setItem('rg_sidebar_open','false')}catch{}render();button.focus()}});
 render();
})();
(function(){
 const nav=document.getElementById('sidebarNav'),main=document.querySelector('main');if(!nav||!main)return;
 const named=(name)=>[...main.querySelectorAll('h2')].find(h=>h.textContent.trim()===name)?.closest('.panel');
 const groups=[['Translate',document.getElementById('translatePanel')],['Master control',main.querySelector('.hero')],['Talk to Guardian',document.getElementById('guardianConversation')],['AI Location Memory',named('AI Location Memory')],["What's Coming Up?",named("What's Coming Up?")],['Weather Guardian',named('Weather Guardian')],['Nearby Stops',named('Nearby stops')],['Share Location',named('Share location')],['AI ticket & statute assistant',named('AI ticket & statute assistant')],['AI Connection Hub',document.getElementById('aiHub')],['Trip Preview & Review',document.getElementById('tripReviewPanel')],['Driving History',named('Driving history')],['Preview limitations',main.querySelector('.disclaimer')]];
 const overlay=document.createElement('section');overlay.id='sidebarContentPage';overlay.hidden=true;overlay.setAttribute('aria-label','Selected RoadGuardian section');const close=document.createElement('button');close.type='button';close.textContent='Back to map';close.addEventListener('click',()=>{overlay.hidden=true});overlay.append(close);document.body.append(overlay);
 const area=document.createElement('div');overlay.append(area);
 const entries={};function register(label,element){if(!element)return;groups.push([label,element]);const btn=document.createElement('button');btn.type='button';btn.className='sidebar-entry';btn.textContent=label;nav.append(btn);element.hidden=true;area.append(element);entries[label]=()=>{for(const [,el] of groups)if(el)el.hidden=true;element.hidden=false;overlay.hidden=false;overlay.scrollTop=0;if(window.innerWidth<=760&&nav.classList.contains('drawer-open'))document.getElementById('sidebarToggle').click()};btn.addEventListener('click',()=>{entries[label]();if(label==='Talk to Guardian'){const voice=document.getElementById('voiceAssistantBtn');if(voice && !voice.disabled && !/stop|listening|starting|reconnecting/i.test(voice.textContent))voice.click();}});}
 for(const [label,element] of [...groups]){groups.shift();register(label,element)}
 function addRequestedPanels(){register('Explore',document.getElementById('explore'));register('Fixer AI · System Health',document.getElementById('rgFixerAI'));register('Device & Permission Check',document.getElementById('rgPermissionDiagnostics'));register('All map choices',document.getElementById('rgAllMaps'));}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addRequestedPanels);else addRequestedPanels();
 window.openGuardianPanel=entries['Talk to Guardian'];
 const dash=document.getElementById('openDashcam');if(dash){dash.classList.remove('wide','primary');nav.append(dash);dash.addEventListener('click',()=>{overlay.hidden=true;if(window.innerWidth<=760&&nav.classList.contains('drawer-open'))document.getElementById('sidebarToggle').click()})}
 const aliases=[['navigateOnline','Talk to Guardian','onlineNavigate'],[null,'Nearby Stops','nearbyResults'],[null,'Driving History','eventLog'],[null,'AI ticket & statute assistant','ticketQuestion']];for(const [id,label,target] of aliases){const link=id?document.getElementById(id):nav.querySelector('a[href="#'+target+'"]');if(link&&entries[label])link.addEventListener('click',e=>{e.preventDefault();entries[label]();document.getElementById(target)?.scrollIntoView({block:'start'});});}
})();

(function(){
 const button=document.getElementById('globalVoiceButton');if(!button)return;
 button.addEventListener('click',()=>{if(window.openGuardianPanel)window.openGuardianPanel();const overlay=document.getElementById('sidebarContentPage');if(overlay)overlay.style.zIndex='2200';const voice=document.getElementById('voiceAssistantBtn');if(voice&&!voice.disabled&&!/stop|listening|starting|reconnecting/i.test(voice.textContent))voice.click();});
 document.getElementById('sidebarContentPage')?.querySelector('button')?.addEventListener('click',()=>{document.getElementById('sidebarContentPage').style.zIndex='';});
})();
