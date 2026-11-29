"use strict";
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const dns = require("node:dns").promises;
const net = require("node:net");
const crypto = require("node:crypto");
const root = path.join(__dirname, "public");
const types = {".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".json":"application/json; charset=utf-8",".webmanifest":"application/manifest+json"};
const aiProviders = new Map();
const MAX_BODY = 64 * 1024;
const MAX_RESPONSE = 1024 * 1024;

function send(res,status,data){
  res.writeHead(status,{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"});
  res.end(JSON.stringify(data));
}
function readBody(req){
  return new Promise((resolve,reject)=>{
    let raw="",size=0;
    req.on("data",chunk=>{size+=chunk.length;if(size>MAX_BODY){reject(new Error("Request too large"));req.destroy();return;}raw+=chunk;});
    req.on("end",()=>{try{resolve(raw?JSON.parse(raw):{});}catch{reject(new Error("Invalid JSON request"));}});
    req.on("error",reject);
  });
}
function isPrivateAddress(address){
  if(net.isIPv4(address)){
    const p=address.split(".").map(Number);
    return p[0]===0||p[0]===10||p[0]===127||p[0]>=224||
      (p[0]===169&&p[1]===254)||(p[0]===172&&p[1]>=16&&p[1]<=31)||
      (p[0]===192&&p[1]===168)||(p[0]===100&&p[1]>=64&&p[1]<=127);
  }
  if(net.isIPv6(address)){
    const a=address.toLowerCase();
    return a==="::"||a==="::1"||a.startsWith("fc")||a.startsWith("fd")||
      /^fe[89ab]/.test(a)||a.startsWith("::ffff:")||a.startsWith("2001:db8:");
  }
  return true;
}
async function validatePublicHttps(raw){
  let u;
  try{u=new URL(raw);}catch{throw new Error("Enter a complete HTTPS URL.");}
  if(u.protocol!=="https:"||!u.hostname||u.username||u.password)throw new Error("Only public HTTPS URLs without embedded credentials are allowed.");
  if(u.port&&u.port!=="443")throw new Error("Only standard HTTPS port 443 is supported.");
  if(["localhost","localhost.localdomain","metadata.google.internal"].includes(u.hostname.toLowerCase()))throw new Error("Private or local network addresses are blocked.");
  const literal=net.isIP(u.hostname);
  const addresses=literal?[{address:u.hostname}]:await dns.lookup(u.hostname,{all:true,verbatim:true}).catch(()=>[]);
  if(!addresses.length||addresses.some(x=>isPrivateAddress(x.address)))throw new Error("The host must resolve only to public internet addresses.");
  u.hash="";
  return u;
}
async function safeFetch(url,options={}){
  const response=await fetch(url,{...options,redirect:"error",signal:AbortSignal.timeout(15000)});
  const length=Number(response.headers.get("content-length")||0);
  if(length>MAX_RESPONSE)throw new Error("Remote response is too large.");
  const text=await response.text();
  if(text.length>MAX_RESPONSE)throw new Error("Remote response is too large.");
  return {response,text};
}
function requireAdmin(req,res){
  const expected=process.env.ROADGUARDIAN_ADMIN_TOKEN||"";
  const supplied=String(req.headers["x-roadguardian-admin-token"]||"");
  if(!expected){send(res,503,{ok:false,error:"AI Hub is locked until ROADGUARDIAN_ADMIN_TOKEN is configured in Render environment variables."});return false;}
  const a=Buffer.from(expected),b=Buffer.from(supplied);
  if(a.length!==b.length||!crypto.timingSafeEqual(a,b)){send(res,401,{ok:false,error:"Invalid or missing RoadGuardian access token."});return false;}
  return true;
}
function envProviders(){
  const list=[];
  if(process.env.OPENAI_API_KEY)list.push({id:"openai-env",name:"OpenAI (Primary)",endpoint:"https://api.openai.com/v1",model:process.env.OPENAI_MODEL||"gpt-4o-mini",apiKey:process.env.OPENAI_API_KEY,kind:"server-environment",role:"primary"});
  if(process.env.OPENROUTER_API_KEY)list.push({id:"openrouter-env",name:"OpenRouter (Optional)",endpoint:"https://openrouter.ai/api/v1",model:process.env.OPENROUTER_MODEL||"openai/gpt-4o-mini",apiKey:process.env.OPENROUTER_API_KEY,kind:"server-environment",role:"optional"});
  return list;
}
function allProviders(){return [...envProviders(),...aiProviders.values()];}
function publicProvider(p){return {id:p.id,name:p.name,endpoint:p.endpoint,model:p.model,kind:p.kind,role:p.role||"additional",connected:true};}
function completionUrl(base){
  const clean=base.replace(/\/$/,"");
  return clean.endsWith("/chat/completions")?clean:clean+"/chat/completions";
}
async function callProvider(provider,prompt,system){
  const url=completionUrl(provider.endpoint);
  const {response,text}=await safeFetch(url,{method:"POST",headers:{"content-type":"application/json","authorization":"Bearer "+provider.apiKey,"http-referer":"https://roadguardian-ai-gps-pro-max.onrender.com","x-title":"RoadGuardian AI GPS PRO MAX"},body:JSON.stringify({model:provider.model,messages:[{role:"system",content:system||"You are a careful RoadGuardian travel assistant. Be clear about uncertainty. Never recommend speeding or unsafe driving."},{role:"user",content:prompt}],temperature:0.2})});
  let data;try{data=JSON.parse(text);}catch{throw new Error("Provider returned a non-JSON response (HTTP "+response.status+").");}
  if(!response.ok)throw new Error(data.error?.message||data.message||("Provider HTTP "+response.status));
  const answer=data.choices?.[0]?.message?.content;
  if(typeof answer!=="string"||!answer.trim())throw new Error("Provider returned no assistant text.");
  return answer.trim();
}
const server = http.createServer(async(req,res)=>{
  const url=new URL(req.url,"http://localhost");
  if(url.pathname==="/health"){res.writeHead(200,{"content-type":"application/json","cache-control":"no-store"});return res.end(JSON.stringify({ok:true,app:"RoadGuardian AI GPS PRO MAX",version:"0.2.0",aiHub:true}));}
  if(url.pathname.startsWith("/api/ai/")){
    if(req.method==="GET"&&url.pathname==="/api/ai/providers"){if(!requireAdmin(req,res))return;return send(res,200,{providers:allProviders().map(publicProvider),openAIEnvConfigured:Boolean(process.env.OPENAI_API_KEY),openAIModel:process.env.OPENAI_MODEL||"gpt-4o-mini",openRouterEnvConfigured:Boolean(process.env.OPENROUTER_API_KEY),openRouterModel:process.env.OPENROUTER_MODEL||"openai/gpt-4o-mini"});}
    if(req.method==="POST"&&url.pathname==="/api/ai/connect"){if(!requireAdmin(req,res))return;
      try{
        const body=await readBody(req),name=String(body.name||"").trim().slice(0,60),endpoint=await validatePublicHttps(String(body.endpoint||"")),model=String(body.model||"").trim().slice(0,160),apiKey=String(body.apiKey||"").trim();
        if(!name||!model||!apiKey)throw new Error("Provider name, model and API key are required.");
        const id="provider_"+Date.now().toString(36)+"_"+Math.random().toString(36).slice(2,7);
        const provider={id,name,endpoint:endpoint.origin+endpoint.pathname.replace(/\/$/,""),model,apiKey,kind:"openai-compatible"};
        const test=await callProvider(provider,"Reply with exactly: RoadGuardian connection test successful.","You are testing an AI API connection. Reply briefly and exactly as requested.");
        aiProviders.set(id,provider);
        return send(res,200,{ok:true,provider:publicProvider(provider),test:test.slice(0,180),notice:"Connection is held in server memory only and will need to be reconnected after a server restart."});
      }catch(e){return send(res,400,{ok:false,error:e.message||"Could not connect provider."});}
    }
    if(req.method==="POST"&&url.pathname==="/api/ai/disconnect"){if(!requireAdmin(req,res))return;
      try{const body=await readBody(req);if(!aiProviders.delete(String(body.id||"")))throw new Error("Provider not found.");return send(res,200,{ok:true});}catch(e){return send(res,400,{ok:false,error:e.message});}
    }
    if(req.method==="POST"&&url.pathname==="/api/ai/chat"){if(!requireAdmin(req,res))return;
      try{
        const body=await readBody(req),prompt=String(body.prompt||"").trim().slice(0,12000),ids=Array.isArray(body.providerIds)?body.providerIds.slice(0,5):[];
        if(!prompt)throw new Error("Enter a question first.");
        const providers=ids.length?ids.map(id=>aiProviders.get(String(id))).filter(Boolean):[...aiProviders.values()];
        if(!providers.length&&process.env.OPENROUTER_API_KEY)providers.push({id:"openrouter-env",name:"OpenRouter (server configured)",endpoint:"https://openrouter.ai/api/v1",model:process.env.OPENROUTER_MODEL||"openai/gpt-4o-mini",apiKey:process.env.OPENROUTER_API_KEY});
        if(!providers.length)throw new Error("Connect an AI provider first.");
        const system="You are RoadGuardian AI, a general-purpose conversational assistant. Answer the user's question on ANY topic, not only GPS, parking, navigation, or driving. Explain, reason, calculate, brainstorm, translate, draft, teach, and help with everyday questions. Be direct, useful, and honest about uncertainty. Do not claim access to live information unless a connected tool or source actually provides it. For traffic signals, speed cameras, laws, fares, prices, and current conditions, clearly distinguish verified live data from estimates or general knowledge. Never encourage speeding or unsafe driving. Treat location and route information as sensitive. If a request is unsafe or beyond your ability, explain the limitation and offer a safe alternative.";
        const results=await Promise.all(providers.map(async p=>{try{return {provider:p.name,ok:true,answer:await callProvider(p,prompt,system)};}catch(e){return {provider:p.name,ok:false,error:e.message};}}));
        const successful=results.filter(x=>x.ok);
        return send(res,200,{ok:successful.length>0,mode:successful.length>1?"multi-ai collaboration":"single-ai",results,summary:successful.length>1?"Multiple AI providers answered independently. Compare their findings; disagreements are shown rather than hidden.":successful.length===1?"One AI provider answered.":"No connected provider returned an answer."});
      }catch(e){return send(res,400,{ok:false,error:e.message||"AI request failed."});}
    }
    if(req.method==="POST"&&url.pathname==="/api/ai/inspect-url"){
      try{
        const body=await readBody(req),u=await validatePublicHttps(String(body.url||""));
        const {response,text}=await safeFetch(u.toString(),{headers:{"user-agent":"RoadGuardian-Connector-Inspector/1.0","accept":"text/html,application/json,text/plain"}});
        if(!response.ok)throw new Error("Website returned HTTP "+response.status);
        const title=(text.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]||"").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim().slice(0,180);
        const description=(text.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)/i)?.[1]||"").slice(0,300);
        return send(res,200,{ok:true,url:u.origin+u.pathname,title:title||"No page title found",description,contentType:response.headers.get("content-type")||"unknown",message:"Website inspected. This does not automatically grant API access or download executable code. Find the provider's official API documentation and connect its HTTPS API endpoint."});
      }catch(e){return send(res,400,{ok:false,error:e.message||"Could not inspect website."});}
    }
    return send(res,405,{error:"Method not allowed."});
  }
  let pathname;try{pathname=decodeURIComponent(url.pathname);}catch{return send(res,400,{error:"Invalid path"});}
  if(pathname==="/")pathname="/index.html";
  const file=path.resolve(root,"."+pathname);
  if(!file.startsWith(root+path.sep)&&file!==path.join(root,"index.html")){res.writeHead(403);return res.end("Forbidden");}
  fs.readFile(file,(err,data)=>{
    if(err){res.writeHead(404,{"content-type":"text/plain"});return res.end("Not found");}
    res.writeHead(200,{"content-type":types[path.extname(file)]||"application/octet-stream","x-content-type-options":"nosniff","referrer-policy":"strict-origin-when-cross-origin"});
    res.end(data);
  });
});
const port=Number(process.env.PORT||3000);
server.listen(port,"0.0.0.0",()=>console.log("RoadGuardian listening on "+port));
