'use strict';
(()=>{
 const selector='.cruise-menu a, [data-waze-search], #exploreCategories button, #areaWaze, #boatPlaceStatus a, #boatStops a, #routeWazeLink, #wazeOpenLink, #aiWazeLink, #parkingWazeLink, #carWalkingLink, .offline-map-choices a, #mapsMenu a';
 function add(a){if(a.dataset.aerialSweep||a.hasAttribute('data-aerial-current'))return;a.dataset.aerialSweep='1';const b=document.createElement('button');b.type='button';b.dataset.aerialCurrent='';b.textContent='Google aerial map at my location';b.setAttribute('aria-label','Google aerial map at my location, near '+(a.textContent.trim()||'map link'));a.insertAdjacentElement('afterend',b);function update(){b.hidden=a.hidden||a.getAttribute('aria-disabled')==='true';}new MutationObserver(update).observe(a,{attributes:true,attributeFilter:['hidden','aria-disabled']});update();}
 function scan(root){if(root.nodeType!==1)return;if(root.matches(selector))add(root);root.querySelectorAll(selector).forEach(add);}
 scan(document.documentElement);new MutationObserver(changes=>{for(const c of changes)for(const n of c.addedNodes)scan(n)}).observe(document.body,{childList:true,subtree:true});
})();
