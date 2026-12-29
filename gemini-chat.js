'use strict';
const MODEL='gemini-3.8-flash', ALTERNATE='gemini-3-flash-preview';
function safeMessage(value,key){return String(value||'Unknown Gemini error').split(key||'\0').join('[redacted]').slice(0,1000);}
async function generate({key,prompt,system,fetcher,model=MODEL,timeoutMs=30000}){
 const {response,text}=await fetcher('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{method:'POST',timeoutMs,headers:{'content-type':'application/json','x-goog-api-key':key},body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{temperature:0.2}})});
 let data;try{data=JSON.parse(text);}catch{const e=Error('Gemini returned an invalid JSON response.');e.httpStatus=response.status;throw e;}
 if(!response.ok){const e=Error(safeMessage(data.error?.message||'Gemini request failed.',key));e.httpStatus=response.status;throw e;}
 const parts=data.candidates?.[0]?.content?.parts||[];
 const answer=parts.filter(p=>typeof p.text==='string'&&!p.thought).map(p=>p.text).join('').trim();
 if(!answer){const e=Error('Gemini returned no answer.');e.httpStatus=response.status;throw e;}return answer;
}
async function generalChat({key,prompt,system,fetcher,fallback,fast=false,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))}){
 const diagnostic={keyPresent:Boolean(key),model:MODEL,status:'skipped',httpStatus:null,error:null,attempts:[]};
 if(key&&fast){
  try{const answer=await generate({key,prompt,system,fetcher,model:MODEL,timeoutMs:8000});diagnostic.status='success';diagnostic.httpStatus=200;diagnostic.attempts.push({model:MODEL,status:'success',httpStatus:200});return {results:[{provider:MODEL,ok:true,answer}],diagnostic};}
  catch(e){diagnostic.status='failed';diagnostic.httpStatus=Number.isInteger(e.httpStatus)?e.httpStatus:null;diagnostic.error=safeMessage(e.message,key);diagnostic.attempts.push({model:MODEL,status:'failed',httpStatus:diagnostic.httpStatus,error:diagnostic.error});}
 }else if(key){
  for(const model of [MODEL,ALTERNATE]){
   for(let n=0;n<2;n++){
    try{const answer=await generate({key,prompt,system,fetcher,model});diagnostic.model=model;diagnostic.status='success';diagnostic.httpStatus=200;diagnostic.error=null;diagnostic.attempts.push({model,status:'success',httpStatus:200});return {results:[{provider:model,ok:true,answer}],diagnostic};}
    catch(e){const status=Number.isInteger(e.httpStatus)?e.httpStatus:null;const message=safeMessage(e.message,key);diagnostic.status='failed';diagnostic.model=model;diagnostic.httpStatus=status;diagnostic.error=message;diagnostic.attempts.push({model,status:'failed',httpStatus:status,error:message});
     if(status!==429&&status!==503)break;
     if(n===0){await wait(500);continue;}
    }
   }
   if(diagnostic.httpStatus!==429&&diagnostic.httpStatus!==503&&diagnostic.error!=='Remote request timed out.')break;
  }
 }else diagnostic.error='GEMINI_API_KEY is not present.';
 try{return {results:await fallback(),diagnostic};}catch(e){return {results:[{provider:'OpenAI fallback',ok:false,error:'OpenAI fallback is not configured.'}],diagnostic};}
}
module.exports={MODEL,ALTERNATE,generate,generalChat};
