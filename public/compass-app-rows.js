'use strict';
(()=>{
 function isWaze(el){if(el.closest('[data-compass-app-row]'))return false;const h=el.getAttribute('href')||'';return /^(https?:\/\/([^/]+\.)?waze\.com\/|waze:\/\/)/i.test(h)||/waze/i.test(el.id||'')||el.hasAttribute('data-waze-search')||/\bWaze\b/i.test(el.textContent||'');}
 function scan(){for(const el of document.querySelectorAll('a,button')){if(!isWaze(el))continue;const parent=el.parentElement;if(!parent||parent.querySelector(':scope > [data-compass-app-row]'))continue;const box=document.createElement('div');box.setAttribute('data-compass-app-row','');const a=document.createElement('a');a.href='compass://';a.textContent='Try opening Apple Compass';a.className=el.className;const p=document.createElement('p');p.textContent='If the link does nothing, open the Compass app from your Home Screen.';box.append(a,p);parent.append(box);}}
 scan();let pending=false;new MutationObserver(()=>{if(pending)return;pending=true;queueMicrotask(()=>{pending=false;scan();});}).observe(document.body,{childList:true,subtree:true});
})();
