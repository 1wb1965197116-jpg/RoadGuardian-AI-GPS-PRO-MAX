'use strict';
(() => {
 const state=document.getElementById('areaState'), port=document.getElementById('areaPort'), status=document.getElementById('areaStatus'), link=document.getElementById('areaWaze'), input=document.getElementById('boatPlace'), boatStatus=document.getElementById('boatPlaceStatus');
 const groups=new Map();
 function option(parent,label,value){const o=document.createElement('option');o.textContent=label;o.value=value;parent.append(o);}
 fetch('/RoadGuardian-AI-GPS-PRO-MAX/',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error();return r.text();}).then(html=>{
  const doc=new DOMParser().parseFromString(html,'text/html'), menu=doc.querySelector('.cruise-menu');if(!menu)throw Error();let current='';
  for(const node of menu.children){if(node.tagName==='STRONG'){current=node.textContent.trim();if(current)groups.set(current,[]);}else if(node.tagName==='A'&&current){const u=new URL(node.getAttribute('href'),location.origin);if((u.hostname==='waze.com'||u.hostname==='www.waze.com')&&u.protocol==='https:')groups.get(current).push({name:node.textContent.trim(),url:u.href});}}
  if(!groups.size)throw Error();state.replaceChildren();option(state,'Choose a state','');for(const [name,items] of groups)if(items.length)option(state,name,name);status.textContent='Choose a state and terminal.';
 }).catch(()=>{state.replaceChildren();option(state,'States could not load','');status.textContent='Could not load the cruise terminal list. Check your connection and try reloading, or enter a pickup place below.';});
 state.addEventListener('change',()=>{port.replaceChildren();option(port,state.value?'Choose a terminal':'Choose a state first','');link.hidden=true;link.removeAttribute('href');for(const p of groups.get(state.value)||[])option(port,p.name,p.url);status.textContent=state.value?'Choose a terminal in '+state.value+'.':'Choose a state and terminal.';});
 port.addEventListener('change',()=>{link.hidden=!port.value;if(port.value){link.href=port.value;link.textContent='Open '+port.selectedOptions[0].textContent+' in Waze';status.textContent='Open Waze and confirm the terminal before starting directions.';}else{link.removeAttribute('href');status.textContent='Choose a terminal.';}});
 document.getElementById('boatPlaceGo').addEventListener('click',()=>{const q=input.value.trim();if(!q){boatStatus.textContent='Enter a marina, port, or city first.';return;}const a=document.createElement('a');a.href='https://waze.com/ul?q='+encodeURIComponent(q);a.target='_blank';a.rel='noopener noreferrer';a.textContent='Open '+q+' in Waze';boatStatus.replaceChildren(a,document.createTextNode(' and confirm the pickup location before navigating.'));});
})();
