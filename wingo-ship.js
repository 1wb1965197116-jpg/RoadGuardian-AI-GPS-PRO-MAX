'use strict';
let lastSucceeded=null,lastStatus=null;
function diagnostic(key){return {keyConfigured:!!key,lastSucceeded,lastStatus};}
async function searchShip({name,key,fetcher}){
 name=typeof name==='string'?name.trim():'';
 if(!name||name.length>64)return {status:400,body:{ok:false,error:'Enter a ship name, MMSI or IMO up to 64 characters.'}};
 if(!key)return {status:503,body:{ok:false,error:'Wingo ship search is not configured: WINGO_API_KEY is missing on the server.'}};
 const url=new URL('https://wingo-marine.com/api/public/v1/vessels');url.search=new URLSearchParams({search:name,pageSize:'20'}).toString();
 lastStatus=null;lastSucceeded=null;
 try{const {response,text}=await fetcher(url.toString(),{headers:{'X-API-Key':key}});lastStatus=response.status;lastSucceeded=response.ok;
 if(response.status===402)return {status:402,body:{ok:false,error:'Wingo is out of credits.'}};
 if(response.status===401||response.status===403)return {status:503,body:{ok:false,error:'Wingo did not accept the API key or account.'}};
 if(!response.ok)return {status:503,body:{ok:false,error:'Wingo ship search is temporarily unavailable.'}};
 const d=JSON.parse(text);if(!Array.isArray(d.items)){lastSucceeded=false;throw Error('Unexpected response');}
 const vessels=d.items.slice(0,20).map(v=>({name:v.name??null,mmsi:v.mmsi??null,imo:v.imo??null,flag:v.flag??null,lat:v.lat??null,lon:v.lon??null,positionTs:v.positionTs??null,positionAccuracyM:v.positionAccuracyM??null,destination:v.destination??null}));
 return {status:200,body:{ok:true,vessels,total:d.total??null}};
 }catch{lastSucceeded=false;return {status:503,body:{ok:false,error:'Wingo ship search is temporarily unavailable.'}};}
}
module.exports={searchShip,diagnostic};
async function extra({kind,id,to,query,hours,key,fetcher}){
 if(!key)return {status:503,body:{ok:false,error:'Wingo is not configured on the server.'}};
 if(!['ports','eta','route','track'].includes(kind))return {status:400,body:{ok:false,error:'Unknown ship request.'}};
 if(kind!=='ports'&&!/^(\d{7}|\d{9})$/.test(id||''))return {status:400,body:{ok:false,error:'This ship has no valid MMSI or IMO for this lookup.'}};
 if(kind==='ports'&&(!query||query.trim().length>80))return {status:400,body:{ok:false,error:'Enter a port name or code.'}};
 if(kind==='track'&&(!Number.isInteger(Number(hours))||Number(hours)<1||Number(hours)>168))return {status:400,body:{ok:false,error:'Choose a track period from 1 to 168 hours.'}};
 if(kind==='route'&&!/^[A-Z0-9]{5}$/.test(to||''))return {status:400,body:{ok:false,error:'Choose a port with a valid code first.'}};
 let u=new URL('https://wingo-marine.com/api/public/v1/'+(kind==='ports'?'ports':'vessels/'+id+'/'+kind));
 if(kind==='ports')u.search=new URLSearchParams({search:query.trim(),pageSize:'20'}).toString();else if(kind==='track')u.search=new URLSearchParams({hours:String(hours)}).toString();else if(to)u.search=new URLSearchParams({to}).toString();
 lastStatus=null;lastSucceeded=null;
 try{const {response,text}=await fetcher(u.toString(),{headers:{'X-API-Key':key}});lastStatus=response.status;lastSucceeded=response.ok;
 if(response.status===402)return {status:402,body:{ok:false,error:'Wingo is out of credits.'}};
 if(response.status===401||response.status===403)return {status:503,body:{ok:false,error:'Wingo did not accept the API key or account.'}};
 if(!response.ok)return {status:503,body:{ok:false,error:'Wingo could not provide this '+(kind==='route'?'route':kind==='ports'?'port search':'ETA')+'. Try another port or try again later.'}};
 const data=JSON.parse(text);
 if(kind==='ports'){if(!Array.isArray(data.items))throw Error('invalid');return {status:200,body:{ok:true,ports:data.items.filter(p=>typeof p.name==='string'&&/^[A-Z0-9]{5}$/.test(p.locode||'')).slice(0,20).map(p=>({name:p.name,locode:p.locode,country:p.country})),total:data.total}};}
 if(kind==='track'){if(!Array.isArray(data))throw Error('invalid');const points=data.filter(p=>Number.isFinite(p.lat)&&p.lat>=-90&&p.lat<=90&&Number.isFinite(p.lon)&&p.lon>=-180&&p.lon<=180&&typeof p.ts==='string').map(p=>({lat:p.lat,lon:p.lon,ts:p.ts}));return {status:200,body:{ok:true,points}};}
 if(kind==='eta')return {status:200,body:{ok:true,to:data.to,reportedEta:data.reportedEta,calculatedEta:data.calculatedEta,basis:data.basis,confidence:data.confidence}};
 if(data.route?.type!=='LineString'||!Array.isArray(data.route.coordinates)||data.route.coordinates.length<2||!data.route.coordinates.every(c=>Array.isArray(c)&&c.length>=2&&Number.isFinite(c[0])&&Number.isFinite(c[1])&&c[1]>=-90&&c[1]<=90))return {status:200,body:{ok:true,route:null}};
 return {status:200,body:{ok:true,route:data.route,distanceNm:data.distanceNm}};
 }catch{lastSucceeded=false;return {status:503,body:{ok:false,error:'Wingo lookup unavailable. Check your connection and try again.'}};}
}
module.exports.extra=extra;
