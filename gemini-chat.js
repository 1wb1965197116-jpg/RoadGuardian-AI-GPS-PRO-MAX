'use strict';
const MODEL='gemini-3.8-flash';
async function generate({key,prompt,system,fetcher}){
 const {response,text}=await fetcher('https://generativelanguage.googleapis.com/v1beta/models/'+MODEL+':generateContent',{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':key},body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{temperature:0.2}})});
 if(!response.ok)throw Error('Gemini request failed.');
 let data;try{data=JSON.parse(text);}catch{throw Error('Gemini returned an invalid response.');}
 const parts=data.candidates?.[0]?.content?.parts||[];
 const answer=parts.filter(p=>typeof p.text==='string'&&!p.thought).map(p=>p.text).join('').trim();
 if(!answer)throw Error('Gemini returned no answer.');return answer;
}
async function generalChat({key,prompt,system,fetcher,fallback}){
 if(key){try{return [{provider:'Gemini 3.8 Flash',ok:true,answer:await generate({key,prompt,system,fetcher})}];}catch{}}
 return fallback();
}
module.exports={MODEL,generate,generalChat};
