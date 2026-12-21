'use strict';
(function(){
 const shell=document.getElementById('guardianFloat'),close=document.getElementById('closeGuardianFloat'),restore=document.getElementById('restoreGuardian'),button=document.getElementById('floatingGuardian'),panel=document.getElementById('guardianConversation'),voice=document.getElementById('voiceAssistantBtn');if(!shell||!close||!restore||!button||!panel||!voice)return;
 const key='rg_guardian_button_position',closedKey='rg_guardian_button_closed';let start=null,suppress=false;
 function show(showing){shell.hidden=!showing;restore.hidden=showing;try{localStorage.setItem(closedKey,String(!showing))}catch{}}
 let closed=false;try{closed=localStorage.getItem(closedKey)==='true'}catch{};show(!closed);close.addEventListener('click',()=>show(false));restore.addEventListener('click',()=>show(true));
 function position(x,y){x=Math.max(0,Math.min(x,window.innerWidth-shell.offsetWidth));y=Math.max(0,Math.min(y,window.innerHeight-shell.offsetHeight));shell.style.left=x+'px';shell.style.top=y+'px';shell.style.right='auto';return {x,y};}
 try{const saved=JSON.parse(localStorage.getItem(key));if(saved&&Number.isFinite(saved.x)&&Number.isFinite(saved.y))position(saved.x,saved.y)}catch{}
 window.addEventListener('resize',()=>{const r=shell.getBoundingClientRect();position(r.left,r.top)});
 button.addEventListener('pointerdown',e=>{if(e.button!==0)return;const r=shell.getBoundingClientRect();start={x:e.clientX,y:e.clientY,left:r.left,top:r.top,moved:false,id:e.pointerId};button.setPointerCapture(e.pointerId)});
 button.addEventListener('pointermove',e=>{if(!start||e.pointerId!==start.id)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;if(Math.hypot(dx,dy)>6)start.moved=true;if(start.moved)position(start.left+dx,start.top+dy)});
 button.addEventListener('pointerup',e=>{if(!start||e.pointerId!==start.id)return;if(start.moved){const r=shell.getBoundingClientRect();try{localStorage.setItem(key,JSON.stringify({x:r.left,y:r.top}))}catch{}suppress=true;setTimeout(()=>{suppress=false},0)}start=null});
 button.addEventListener('pointercancel',()=>{start=null});
 button.addEventListener('click',e=>{if(suppress){e.preventDefault();suppress=false;return}if(window.openGuardianPanel)window.openGuardianPanel();else panel.scrollIntoView({behavior:'smooth',block:'start'});if(!voice.disabled&&!/stop|listening|starting|reconnecting/i.test(voice.textContent))voice.click();});
})();
