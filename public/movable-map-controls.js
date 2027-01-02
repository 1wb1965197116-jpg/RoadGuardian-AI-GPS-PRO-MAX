'use strict';
(()=>{
 const key='rg_home_control_positions_v1',map=document.getElementById('map'),panel=document.getElementById('mapPanel');
 const entries=[['speed','.stats'],['street','#homeStreetView'],['recenter','#homeRecenter'],['position','#resetVehicleTracking'],['sidebar','#sidebarToggle'],['zoom','.leaflet-control-zoom'],['layers','.leaflet-control-layers']];
 let positions={};try{positions=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{}
 const enabled=()=>!document.body.classList.contains('navigation-view')&&!panel.classList.contains('map-full-page');
 const save=()=>{try{localStorage.setItem(key,JSON.stringify(positions))}catch{}};
 const clamp=(n,low,high)=>Math.max(low,Math.min(n,Math.max(low,high)));
 function apply(el,pos){if(!enabled()||!pos)return;const bounds=map.getBoundingClientRect(),rect=el.getBoundingClientRect();if(!bounds.width||!bounds.height||!rect.width||!rect.height)return;el.classList.add('rg-moved-control');el.style.setProperty('left',clamp(bounds.left+pos.x,bounds.left,bounds.right-rect.width)+'px','important');el.style.setProperty('top',clamp(bounds.top+pos.y,bounds.top,bounds.bottom-rect.height)+'px','important');}
 function restore(el){el.classList.remove('rg-moved-control');el.style.removeProperty('left');el.style.removeProperty('top');}
 function update(){for(const [id,selector] of entries){const el=document.querySelector(selector);if(!el)continue;if(enabled()&&positions[id])apply(el,positions[id]);else if(el.classList.contains('rg-moved-control'))restore(el);}}
 function setup(el,id){if(el.dataset.rgMovable)return;el.dataset.rgMovable='1';let drag=null,suppress=false;
 el.addEventListener('pointerdown',e=>{if(!enabled()||!e.isPrimary||e.button!==0||e.target.closest('[role=region],input,select,textarea'))return;const r=el.getBoundingClientRect();drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:r.left,top:r.top,moved:false};e.target.setPointerCapture(e.pointerId);},true);
 el.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;let dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<8)return;drag.moved=true;const b=map.getBoundingClientRect();apply(el,{x:drag.left+dx-b.left,y:drag.top+dy-b.top});e.preventDefault();e.stopPropagation();},true);
 function end(e){if(!drag||drag.id!==e.pointerId)return;if(drag.moved){const b=map.getBoundingClientRect(),r=el.getBoundingClientRect();positions[id]={x:r.left-b.left,y:r.top-b.top};save();suppress=true;e.preventDefault();e.stopPropagation();setTimeout(()=>{suppress=false},500);}drag=null;}
 el.addEventListener('pointerup',end,true);el.addEventListener('pointercancel',end,true);el.addEventListener('click',e=>{if(suppress){e.preventDefault();e.stopImmediatePropagation();suppress=false}},true);
 }
 const names={speed:'Current speed',street:'Street View',recenter:'Recenter',position:'Back to my position',sidebar:'Open sidebar',zoom:'Zoom controls',layers:'Map layers chevron'};
 const menu=document.createElement('details');menu.id='rgControlReset';const summary=document.createElement('summary');summary.textContent='Reset controls';const select=document.createElement('select');select.setAttribute('aria-label','Choose a map control to reset');for(const [id] of entries){const option=document.createElement('option');option.value=id;option.textContent=names[id];select.append(option)}const reset=document.createElement('button');reset.type='button';reset.textContent='Reset selected';reset.onclick=()=>{const id=select.value;delete positions[id];save();const spec=entries.find(x=>x[0]===id);const el=spec&&document.querySelector(spec[1]);if(el)restore(el);};menu.append(summary,select,reset);document.body.append(menu);
 function scan(){for(const [id,selector] of entries){const el=document.querySelector(selector);if(el)setup(el,id)}update();}
 new MutationObserver(scan).observe(panel,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});new MutationObserver(update).observe(document.body,{attributes:true,attributeFilter:['class']});new MutationObserver(update).observe(panel,{attributes:true,attributeFilter:['class']});window.addEventListener('resize',update);scan();
})();
