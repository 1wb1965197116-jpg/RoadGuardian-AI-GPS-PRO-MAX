'use strict';
const MODEL='gemini-3.8-flash';
function safeMessage(value,key){return String(value||'Unknown Gemini error').split(key||'\0').join('[redacted]').slice(0,1000);}
async function generate({key,prompt,system,fetcher}){
 const {response,text}=await fetcher('https://generativelanguage.googleapis.com/v1beta/models/'+MODEL+':generateContent',{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':key},body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{temperature:0.2}})});
 let data;try{data=JSON.parse(text);}catch{const e=Error('Gemini returned an invalid JSON response.');e.httpStatus=response.status;throw e;}
 if(!response.ok){const e=Error(safeMessage(data.error?.message||'Gemini request failed.',key));e.httpStatus=response.status;throw e;}
 const parts=data.candidates?.[0]?.content?.parts||[];
 const answer=parts.filter(p=>typeof p.text==='string'&&!p.thought).map(p=>p.text).join('').trim();
 if(!answer){const e=Error('Gemini returned no answer.');e.httpStatus=response.status;throw e;}return answer;
}
async function generalChat({key,prompt,system,fetcher,fallback}){
 const diagnostic={keyPresent:Boolean(key),model:MODEL,status:'skipped',httpStatus:null,error:null};
 if(key){try{const answer=await generate({key,prompt,system,fetcher});diagnostic.status='success';return {results:[{provider:'Gemini 3.8 Flash',ok:true,answer}],diagnostic};}catch(e){diagnostic.status='failed';diagnostic.httpStatus=Number.isInteger(e.httpStatus)?e.httpStatus:null;diagnostic.error=safeMessage(e.message,key);}}
 else diagnostic.error='GEMINI_API_KEY is not present.';
 try{return {results:await fallback(),diagnostic};}catch(e){return {results:[{provider:'OpenAI fallback',ok:false,error:'OpenAI fallback is not configured.'}],diagnostic};}
}
module.exports={MODEL,generate,generalChat};
