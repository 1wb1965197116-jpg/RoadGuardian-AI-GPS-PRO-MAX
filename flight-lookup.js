'use strict';
async function lookupFlight({number,date,key,fetcher}){
 if(!key)return {ok:false,error:'Flight lookup is not configured. GPS recording only.'};
 if(!/^[A-Z0-9]{2,8}$/.test(number)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(date+'T00:00:00Z'))||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date)return {ok:false,error:'Enter a valid flight number and date. GPS recording only.'};
 try{
  const url='https://aerodatabox.p.rapidapi.com/flights/number/'+encodeURIComponent(number)+'/'+date+'?dateLocalRole=Departure&withLocation=true';
  const {response,text}=await fetcher(url,{headers:{'x-rapidapi-host':'aerodatabox.p.rapidapi.com','x-rapidapi-key':key,'accept':'application/json'}});
  if(!response.ok){const status=Number.isInteger(response.status)?response.status:null;const message=typeof text==='string'?text.split(key).join('[redacted]').slice(0,2000):'';console.error('Flight provider failure',JSON.stringify({status,message}));return {ok:false,error:'Flight lookup failed. GPS recording only.',providerStatus:status,providerMessage:message};}
  const data=JSON.parse(text);if(!Array.isArray(data)||!data.length)return {ok:false,error:'No flight was found for that number and date. GPS recording only.'};
  if(data.length!==1)return {ok:false,error:'More than one flight matched. Flight not selected; GPS recording only.'};
  const f=data[0];if(!f.departure?.airport?.name||!f.arrival?.airport?.name)return {ok:false,error:'Flight coverage is incomplete. GPS recording only.'};
  const movement=m=>({airport:{name:m.airport.name,iata:m.airport.iata||null,location:m.airport.location||null},scheduled:m.scheduledTime||null,revised:m.revisedTime||null,gate:m.gate||null});
  return {ok:true,flight:{number:f.number,status:f.status||'Unknown',departure:movement(f.departure),arrival:movement(f.arrival),lastUpdatedUtc:f.lastUpdatedUtc||null},attribution:'Flight data: AeroDataBox'};
 }catch(e){const message=String(e&&e.message||'');const category=message.includes('timed out')?'timeout':message.includes('too large')?'response too large':message.includes('redirects')?'unexpected redirect':message.includes('public internet')?'DNS validation':e instanceof SyntaxError?'invalid response JSON':['ERR_INVALID_CHAR','ERR_HTTP_INVALID_HEADER_VALUE','ENOTFOUND','EAI_AGAIN','ECONNRESET','ECONNREFUSED','ETIMEDOUT','ERR_TLS_CERT_ALTNAME_INVALID'].includes(e&&e.code)?e.code:'network or processing error';return {ok:false,error:'Flight lookup could not be reached. GPS recording only.',diagnostic:category};}
}
module.exports={lookupFlight};
