'use strict';
const shipButton=document.getElementById('shipSearch'),shipStatus=document.getElementById('shipStatus'),shipResults=document.getElementById('shipResults');
const shipToken=document.getElementById('shipToken');
try{shipToken.value=localStorage.getItem('rg_ai_admin_token')||sessionStorage.getItem('rg_ai_admin_token')||'';}catch(e){shipStatus.textContent='Device storage unavailable; token cannot be remembered.';}
shipToken.addEventListener('input',()=>{try{const value=shipToken.value.trim();if(value){localStorage.setItem('rg_ai_admin_token',value);sessionStorage.setItem('rg_ai_admin_token',value);}else{localStorage.removeItem('rg_ai_admin_token');sessionStorage.removeItem('rg_ai_admin_token');}}catch(e){shipStatus.textContent='Device storage unavailable; token cannot be remembered.';}});
shipButton.dataset.ready='true';
shipStatus.textContent='Ready to search ships.';
shipButton.addEventListener('click',async()=>{
 shipStatus.textContent='Checking ship search…';
 try{
 const name=document.getElementById('shipName').value.trim(),token=document.getElementById('shipToken').value;
 shipResults.textContent='';if(!name){shipStatus.textContent='Enter a ship name.';return;}if(!token){shipStatus.textContent='Enter the RoadGuardian access token.';return;}
 shipButton.disabled=true;shipStatus.textContent='Searching Wingo…';
 const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),20000);
 try{const r=await fetch('/api/ship/search?name='+encodeURIComponent(name),{headers:{'x-roadguardian-admin-token':token},cache:'no-store',signal:controller.signal});const data=await r.json();if(!r.ok||!data.ok){shipStatus.textContent=data.error||'Ship search unavailable.';return;}
 shipStatus.textContent=data.vessels.length?'Results from Wingo. Last reported positions may be old; not for navigation.':'No ships found.';
 for(const v of data.vessels){const card=document.createElement('div');card.className='result';const title=document.createElement('strong');title.textContent=v.name||'Unnamed vessel';card.append(title);const coords=v.lat!=null&&v.lon!=null?String(v.lat)+', '+String(v.lon):'Not available';for(const [label,val] of [['MMSI',v.mmsi],['IMO',v.imo],['Flag',v.flag],['Last reported position',coords],['Position time',v.positionTs],['Destination',v.destination]]){const row=document.createElement('div');row.textContent=label+': '+(val??'Not available');card.append(row);}if(v.positionAccuracyM!=null){const row=document.createElement('div');row.textContent='Estimated position uncertainty: '+v.positionAccuracyM+' m';card.append(row);}shipResults.append(card);}
 }catch{shipStatus.textContent='Ship search unavailable. Check your connection and try again.';}finally{clearTimeout(timeout);shipButton.disabled=false;}
 }catch(e){shipStatus.textContent='Ship search could not start. Reload the page and try again.';shipButton.disabled=false;}
});
