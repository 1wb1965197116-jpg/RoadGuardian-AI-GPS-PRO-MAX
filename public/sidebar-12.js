'use strict';
(function(){
 const button=document.getElementById('sidebarToggle'),nav=document.getElementById('sidebarNav');if(!button||!nav)return;
 let open=false;
 function render(){nav.classList.toggle('drawer-open',open);document.body.classList.toggle('sidebar-drawer-open',open);button.setAttribute('aria-expanded',String(open));button.textContent=open?'✕ Close sidebar':'☰ Open sidebar';}
 button.addEventListener('click',()=>{open=!open;try{localStorage.setItem('rg_sidebar_open',String(open))}catch{}render()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&open){open=false;try{localStorage.setItem('rg_sidebar_open','false')}catch{}render();button.focus()}});
 render();
})();
(function(){
 const nav=document.getElementById('sidebarNav'),main=document.querySelector('main');if(!nav||!main)return;
 const named=(name)=>[...main.querySelectorAll('h2')].find(h=>h.textContent.trim()===name)?.closest('.panel');
 const groups=[['Translate',document.getElementById('translatePanel')],['Master control',main.querySelector('.hero')],['Talk to Guardian',document.getElementById('guardianConversation')],['AI Location Memory',named('AI Location Memory')],["What's Coming Up?",named("What's Coming Up?")],['Weather Guardian',named('Weather Guardian')],['Nearby Stops',named('Nearby stops')],['Share Location',named('Share location')],['AI ticket & statute assistant',named('AI ticket & statute assistant')],['AI Connection Hub',document.getElementById('aiHub')],['Trip Preview & Review',document.getElementById('tripReviewPanel')],['Driving History',named('Driving history')],['Preview limitations',main.querySelector('.disclaimer')]];
 const overlay=document.createElement('section');overlay.id='sidebarContentPage';overlay.hidden=true;overlay.setAttribute('aria-label','Selected RoadGuardian section');const close=document.createElement('button');close.type='button';close.textContent='Back to speed';close.addEventListener('click',()=>{overlay.hidden=true});overlay.append(close);const menu=document.createElement('button');menu.type='button';menu.textContent='Open sidebar';menu.addEventListener('click',()=>document.getElementById('sidebarToggle').click());overlay.append(menu);const fullMap=document.createElement('button');fullMap.type='button';fullMap.textContent='Open full-page map';fullMap.addEventListener('click',()=>document.getElementById('openFullMap')?.click());overlay.append(fullMap);document.body.append(overlay);
 const area=document.createElement('div');overlay.append(area);
 const mapPanel=document.getElementById('mapPanel');const recenter=document.createElement('button');recenter.type='button';recenter.id='homeRecenter';recenter.textContent='Recenter';recenter.addEventListener('click',()=>document.getElementById('centerBtn').click());mapPanel.append(recenter);
 function hideNavigation(){document.body.classList.remove('navigation-view')}
 close.addEventListener('click',hideNavigation);
 const backNav=document.createElement('button');backNav.type='button';backNav.textContent='Back to speed';backNav.id='navigationBack';backNav.addEventListener('click',hideNavigation);mapPanel.prepend(backNav);
 const navigation=document.createElement('button');navigation.className='sidebar-entry';navigation.textContent='Navigation & trip controls';nav.prepend(navigation);navigation.addEventListener('click',()=>{overlay.hidden=true;document.body.classList.add('navigation-view');if(window.innerWidth<=760&&nav.classList.contains('drawer-open'))document.getElementById('sidebarToggle').click();});
 const fullMapEntry=document.createElement('button');fullMapEntry.className='sidebar-entry';fullMapEntry.textContent='Full-page map';nav.prepend(fullMapEntry);fullMapEntry.addEventListener('click',()=>{if(window.innerWidth<=760&&nav.classList.contains('drawer-open'))document.getElementById('sidebarToggle').click();document.getElementById('openFullMap').click()});
 for(const id of ['accessManagerLink']){let link=document.getElementById(id);if(link)nav.append(link)}
 const security=document.querySelector('header a[href="/account-security.html"]');if(security)nav.append(security);
 const version=document.getElementById('smart-search-version');if(version)nav.append(version);
 const entries={};function register(label,element){if(!element)return;groups.push([label,element]);const btn=document.createElement('button');btn.type='button';btn.className='sidebar-entry';btn.textContent=label;nav.append(btn);element.hidden=true;area.append(element);entries[label]=()=>{hideNavigation();for(const [,el] of groups)if(el)el.hidden=true;element.hidden=false;overlay.hidden=false;overlay.scrollTop=0;if(window.innerWidth<=760&&nav.classList.contains('drawer-open'))document.getElementById('sidebarToggle').click()};btn.addEventListener('click',()=>{entries[label]();if(label==='Talk to Guardian'){const voice=document.getElementById('voiceAssistantBtn');if(voice && !voice.disabled && !/stop|listening|starting|reconnecting/i.test(voice.textContent))voice.click();}});}
 for(const [label,element] of [...groups]){groups.shift();register(label,element)}
 function addRequestedPanels(){
 const explore=document.getElementById('explore');register('Explore',explore);register('Fixer AI · System Health',document.getElementById('rgFixerAI'));register('Device & Permission Check',document.getElementById('rgPermissionDiagnostics'));register('All map choices',document.getElementById('rgAllMaps'));register('Weather near you',document.getElementById('topWeather'));
 // Register unclaimed top-level panels without copying controls or breaking listeners.
 for(const el of [...main.children]){if(!el.classList.contains('panel')||el.id==='mapPanel'||groups.some(g=>g[1]===el))continue;const h=el.querySelector('h2');if(h)register(h.textContent.trim(),el);}
 const actions=document.getElementById('exploreWazeButtons'),categories=document.getElementById('exploreCategories');
 function resetExplore(){for(const el of explore.querySelectorAll('[data-sidebar-filtered]')){el.hidden=el.dataset.sidebarWasHidden==='true';delete el.dataset.sidebarFiltered;delete el.dataset.sidebarWasHidden;}}
 function hide(el){el.dataset.sidebarWasHidden=String(el.hidden);el.dataset.sidebarFiltered='1';el.hidden=true;}
 const base=entries.Explore;entries.Explore=()=>{resetExplore();base()};const exploreLink=nav.querySelector('a[href="#explore"]');if(exploreLink)exploreLink.addEventListener('click',e=>{e.preventDefault();entries.Explore()});
 // Make the existing Explore menu button call the reset version as well.
 const exploreBtn=[...nav.querySelectorAll('button.sidebar-entry')].find(b=>b.textContent==='Explore');if(exploreBtn)exploreBtn.addEventListener('click',resetExplore);
 function categoryEntry(label,kind,item){const btn=document.createElement('button');btn.type='button';btn.className='sidebar-entry';btn.textContent='Explore: '+label;nav.append(btn);btn.addEventListener('click',()=>{resetExplore();base();for(const child of [...explore.children])if(child!==actions&&child!==categories&&child.id!=='exploreWazeStatus')hide(child);if(kind==='quick'){hide(categories);let active=false;for(const child of [...actions.children]){if(child.matches('[data-waze-search],details'))active=child===item;if(!active)hide(child);}}else{hide(actions);for(const child of [...categories.children])if(child!==item)hide(child);item.open=true;} });}
 for(const child of [...actions.children])if(child.matches('[data-waze-search],details'))categoryEntry(child.matches('details')?child.querySelector('summary').textContent.trim():child.textContent.trim().replace(/^[^a-zA-Z]+/,''),'quick',child);
 for(const child of [...categories.children]){const summary=child.querySelector('summary');if(summary)categoryEntry(summary.textContent.trim(),'group',child);}
 }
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
