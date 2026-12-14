'use strict';
(function(){
 const button=document.getElementById('sidebarToggle'),nav=document.getElementById('sidebarNav');if(!button||!nav)return;
 let open=false;try{open=localStorage.getItem('rg_sidebar_open')==='true'}catch{}
 function render(){nav.classList.toggle('drawer-open',open);document.body.classList.toggle('sidebar-drawer-open',open);button.setAttribute('aria-expanded',String(open));button.textContent=open?'✕ Close menu':'☰ Menu';}
 button.addEventListener('click',()=>{open=!open;try{localStorage.setItem('rg_sidebar_open',String(open))}catch{}render()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&open){open=false;try{localStorage.setItem('rg_sidebar_open','false')}catch{}render();button.focus()}});
 render();
})();
