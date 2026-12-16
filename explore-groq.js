'use strict';
const MODEL='openai/gpt-oss-20b';
async function interpret({key,text,fetcher}) {
 if(!key)return {ok:false,reason:'not configured'};
 try {
  const {response,text:raw}=await fetcher('https://api.groq.com/openai/v1/chat/completions',{method:'POST',timeoutMs:6000,headers:{'content-type':'application/json',authorization:'Bearer '+key},body:JSON.stringify({model:MODEL,temperature:0,messages:[{role:'system',content:'Return JSON only with field search: a short location or business search phrase. Preserve every user condition and place name. Do not invent details. Do not claim a place is open, along a route, or suitable. If unsure return the exact user text.'},{role:'user',content:text}],response_format:{type:'json_object'}})});
  if(!response.ok)return {ok:false,reason:'service unavailable'};
  const data=JSON.parse(raw),answer=JSON.parse(data.choices[0].message.content),search=typeof answer.search==='string'?answer.search.trim():'';
  if(!search||search.length>500)return {ok:false,reason:'invalid response'};
  return {ok:true,search};
 }catch{return {ok:false,reason:'service unavailable'};}
}
module.exports={MODEL,interpret};
