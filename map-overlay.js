(()=>{
 const overlay=document.getElementById('mapOverlay'),panel=document.getElementById('mapPanel');let drag=null;
 const clamp=(v,max)=>Math.max(0,Math.min(v,Math.max(0,max)));
 function apply(x,y){overlay.style.left=clamp(x,innerWidth-overlay.offsetWidth)+'px';overlay.style.top=clamp(y,innerHeight-overlay.offsetHeight)+'px';}
 overlay.addEventListener('pointerdown',e=>{if(!panel.classList.contains('map-full-page')||e.target.closest('button,input,a,select'))return;const rect=overlay.getBoundingClientRect();drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:rect.left,top:rect.top};overlay.setPointerCapture(e.pointerId);e.preventDefault();});
 overlay.addEventListener('pointermove',e=>{if(drag&&e.pointerId===drag.id)apply(drag.left+e.clientX-drag.x,drag.top+e.clientY-drag.y);});
 function end(e){if(!drag||e.pointerId!==drag.id)return;sessionStorage.setItem('rg_map_overlay_position',JSON.stringify({left:parseFloat(overlay.style.left)||0,top:parseFloat(overlay.style.top)||0}));drag=null;}
 overlay.addEventListener('pointerup',end);overlay.addEventListener('pointercancel',end);window.addEventListener('resize',()=>{if(overlay.style.left)apply(parseFloat(overlay.style.left),parseFloat(overlay.style.top));});
 try{const p=JSON.parse(sessionStorage.getItem('rg_map_overlay_position')||'null');if(p)apply(p.left,p.top);}catch(e){}
})();
