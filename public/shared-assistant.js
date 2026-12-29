'use strict';
(function(){
 if(window.top!==window.self)return;
 const open=document.createElement('button');open.type='button';open.textContent='🎙️ Talk or type';open.setAttribute('aria-label','Open RoadGuardian assistant');
 Object.assign(open.style,{position:'fixed',right:'12px',top:'max(12px, env(safe-area-inset-top))',zIndex:'20000',minHeight:'48px',background:'#176fc5',color:'white',border:'2px solid #8bd8ff',borderRadius:'10px'});
 document.body.append(open);let layer=null,frame=null;
 function close(){if(!layer)return;try{frame.contentWindow.RGStopAssistant?.()}catch(e){}layer.hidden=true;layer.style.display='none';open.focus();}
 open.addEventListener('click',()=>{
  if(layer){layer.hidden=false;layer.style.display='flex';return;}
  layer=document.createElement('div');layer.setAttribute('role','dialog');layer.setAttribute('aria-label','RoadGuardian assistant');Object.assign(layer.style,{position:'fixed',inset:'0',zIndex:'21000',background:'#0b1220',display:'flex',flexDirection:'column'});
  const back=document.createElement('button');back.type='button';back.textContent='← Back to this page';back.addEventListener('click',close);Object.assign(back.style,{alignSelf:'flex-start',minHeight:'48px'});
  frame=document.createElement('iframe');frame.title='RoadGuardian talk or type';frame.allow='microphone; geolocation';frame.src='/?assistantEmbed=1';Object.assign(frame.style,{width:'100%',flex:'1',border:'0',minHeight:'0'});
  const status=document.createElement('p');status.textContent='Opening assistant…';status.setAttribute('role','status');
  frame.addEventListener('load',()=>{try{const child=frame.contentWindow;if(!child.openGuardianPanel){status.textContent='Sign in to RoadGuardian if asked, then return and open Talk or type again.';return;}child.openGuardianPanel();const panel=child.document.getElementById('sidebarContentPage');if(panel){panel.style.left='0';panel.style.zIndex='3000';const b=panel.querySelector(':scope > button');if(b)b.hidden=true;}status.textContent='Tap the microphone inside to speak, or type a question or command.';}catch{status.textContent='Assistant could not open. Return to RoadGuardian and sign in.';}});
  layer.append(back,status,frame);document.body.append(layer);
 });
 window.addEventListener('pagehide',close);
})();
