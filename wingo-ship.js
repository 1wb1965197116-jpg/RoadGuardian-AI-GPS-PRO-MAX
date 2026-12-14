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
