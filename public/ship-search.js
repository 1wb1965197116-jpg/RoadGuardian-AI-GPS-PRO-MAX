'use strict';
const shipButton=document.getElementById('shipSearch'),shipStatus=document.getElementById('shipStatus'),shipResults=document.getElementById('shipResults');
shipButton.addEventListener('click',async()=>{
 const name=document.getElementById('shipName').value.trim(),token=document.getElementById('shipToken').value;
 shipResults.replaceChildren();if(!name){shipStatus.textContent='Enter a ship name.';return;}if(!token){shipStatus.textContent='Enter the RoadGuardian access token.';return;}
 shipButton.disabled=true;shipStatus.textContent='Searching Wingo…';
 try{const r=await fetch('/api/ship/search?name='+encodeURIComponent(name),{headers:{'x-roadguardian-admin-token':token},cache:'no-store'});const data=await r.json();if(!r.ok||!data.ok){shipStatus.textContent=data.error||'Ship search unavailable.';return;}
 shipStatus.textContent=data.vessels.length?'Results from Wingo. Last reported positions may be old; not for navigation.':'No ships found.';
 for(const v of data.vessels){const card=document.createElement('div');card.className='result';const title=document.createElement('strong');title.textContent=v.name||'Unnamed vessel';card.append(title);const coords=v.lat!=null&&v.lon!=null?String(v.lat)+', '+String(v.lon):'Not available';for(const [label,val] of [['MMSI',v.mmsi],['IMO',v.imo],['Flag',v.flag],['Last reported position',coords],['Position time',v.positionTs],['Destination',v.destination]]){const row=document.createElement('div');row.textContent=label+': '+(val??'Not available');card.append(row);}if(v.positionAccuracyM!=null){const row=document.createElement('div');row.textContent='Estimated position uncertainty: '+v.positionAccuracyM+' m';card.append(row);}shipResults.append(card);}
 }catch{shipStatus.textContent='Ship search unavailable. Check your connection and try again.';}finally{shipButton.disabled=false;}
});
