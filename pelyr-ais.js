'use strict';
// One process only: account-wide budgets shared with other clients must also be respected.
function createAIS({fetcher,key,clock=Date.now}){
 let last=0,cached=null,cacheBox='',busy=null,sources=null,sourcesAt=0;
 return async function nearby(lat,lon){
  lat=Number(lat);lon=Number(lon);if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>84||Math.abs(lon)>179)return {ok:false,error:'Invalid or unsupported location.'};
  if(!key)return {ok:false,error:'Pelyr is not configured. GPS recording remains available.'};
  const box=[lon-0.25,lat-0.25,lon+0.25,lat+0.25].map(n=>n.toFixed(3)).join(',');
  const now=clock();if(busy)return {ok:false,error:'AIS request already in progress. Try again shortly.'};
  if(now-last<61000){if(cached&&box===cacheBox)return {...cached,cached:true};return {ok:false,error:'AIS refresh is rate limited. Try again shortly.'};}
  last=now;
  busy=(async()=>{try{
   if(!sources||now-sourcesAt>86400000){const src=await fetcher('https://api.pelyr.com/v1/sources',{headers:{authorization:'Bearer '+key,accept:'application/json'}});if(!src.response.ok)return {ok:false,error:src.response.status===403?'Pelyr HTTPS capability may not be enabled.':'Pelyr source attribution unavailable.'};let doc=JSON.parse(src.text);if(!Array.isArray(doc.sources))throw Error();sources=Object.fromEntries(doc.sources.map(s=>[String(s.id),String(s.attribution||'')]));sourcesAt=now;}
   const result=await fetcher('https://api.pelyr.com/v1/vessels?bbox='+box+'&max=50',{headers:{authorization:'Bearer '+key,accept:'application/json'}});if(!result.response.ok)return {ok:false,error:result.response.status===403?'Pelyr HTTPS capability may not be enabled.':result.response.status===429?'Pelyr rate limit reached; try again later.':'Pelyr positions unavailable. GPS recording remains available.'};
   const d=JSON.parse(result.text);if(!Array.isArray(d.vessels))throw Error();const ids=new Set();for(const v of d.vessels){if(v.position?.license!=null)ids.add(String(v.position.license));if(v.static?.license!=null)ids.add(String(v.static.license));}if([...ids].some(id=>!(id in sources)))return {ok:false,error:'Vessel source attribution unavailable.'};
   const value={ok:true,generated_at:d.generated_at,truncated:!!d.truncated,attribution:[...new Set(['Data provided by Pelyr',...[...ids].map(id=>sources[id]).filter(Boolean)])],vessels:d.vessels.filter(v=>Number.isFinite(v.position?.lat)&&Number.isFinite(v.position?.lon)).map(v=>({mmsi:v.mmsi,name:v.static?.name||null,position:{lat:v.position.lat,lon:v.position.lon,ts:v.position.ts,plausibility:v.position.plausibility}}))};cached=value;cacheBox=box;return value;
  }catch{return {ok:false,error:'Pelyr is unreachable or returned invalid data. GPS recording remains available.'};}finally{busy=null;}})();return busy;
 };
}
module.exports={createAIS};
