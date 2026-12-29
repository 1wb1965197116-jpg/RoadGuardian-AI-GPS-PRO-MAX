"use strict";
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const dns = require("node:dns").promises;
const net = require("node:net");
const crypto = require("node:crypto");
const { Pool } = require("pg");
const accessControl = require("./access-control");
const root = path.join(__dirname, "public");
const types = {".jpg":"image/jpeg",".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".json":"application/json; charset=utf-8",".webmanifest":"application/manifest+json"};
const aiProviders = new Map();
const speechRequests=[];
let aisPool=null,aisReady=false;
async function initAIS(){if(!process.env.DATABASE_URL)return;aisPool=new Pool({connectionString:process.env.DATABASE_URL,max:3,connectionTimeoutMillis:10000});await aisPool.query("CREATE TABLE IF NOT EXISTS rg_ais_budget (budget TEXT PRIMARY KEY,next_at TIMESTAMPTZ NOT NULL)");aisReady=true;}
let credentialPool = null;
let credentialStoreReady = false;
function credentialCipherKey(){const key=Buffer.from(process.env.ROADGUARDIAN_CREDENTIALS_ENCRYPTION_KEY||"", "hex");if(key.length!==32)throw new Error("Credential encryption is not configured.");return key;}
function encryptCredential(value){const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv("aes-256-gcm",credentialCipherKey(),iv);const ciphertext=Buffer.concat([cipher.update(value,"utf8"),cipher.final()]);return {ciphertext:ciphertext.toString("base64"),iv:iv.toString("base64"),tag:cipher.getAuthTag().toString("base64")};}
function decryptCredential(row){const decipher=crypto.createDecipheriv("aes-256-gcm",credentialCipherKey(),Buffer.from(row.iv,"base64"));decipher.setAuthTag(Buffer.from(row.auth_tag,"base64"));return Buffer.concat([decipher.update(Buffer.from(row.encrypted_key,"base64")),decipher.final()]).toString("utf8");}
async function initCredentialStore(){
 if(!process.env.DATABASE_URL){console.warn("RoadGuardian credential store is not connected: DATABASE_URL is missing.");return;}
 credentialCipherKey();
 credentialPool=new Pool({connectionString:process.env.DATABASE_URL, max:3, idleTimeoutMillis:30000, connectionTimeoutMillis:10000});
 await credentialPool.query("CREATE TABLE IF NOT EXISTS roadguardian_ai_credentials (id TEXT PRIMARY KEY, name TEXT NOT NULL, endpoint TEXT NOT NULL, model TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'additional', encrypted_key TEXT NOT NULL, iv TEXT NOT NULL, auth_tag TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())");
 const result=await credentialPool.query("SELECT id,name,endpoint,model,role,encrypted_key,iv,auth_tag FROM roadguardian_ai_credentials ORDER BY created_at ASC");
 for(const row of result.rows){try{aiProviders.set(row.id,{id:row.id,name:row.name,endpoint:row.endpoint,model:row.model,apiKey:decryptCredential(row),kind:"openai-compatible",role:row.role||"additional"});}catch{console.error("A saved RoadGuardian provider could not be decrypted; its secret was not logged.");}}
 credentialStoreReady=true;
 console.log("RoadGuardian encrypted credential store ready; loaded "+aiProviders.size+" provider(s).");
}
function requireCredentialStore(res){if(!credentialStoreReady){send(res,503,{ok:false,error:"Secure credential storage is not ready. Check the RoadGuardian database and encryption settings in Render."});return false;}return true;}
const MAX_BODY = 2 * 1024 * 1024;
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
const safeFetch = require("./pinned-fetch").createPinnedFetch();
function requireAdmin(req,res){
  if(req.roadguardianUser)return true;
  const expected=process.env.ROADGUARDIAN_ADMIN_TOKEN||"";
  const supplied=String(req.headers["x-roadguardian-admin-token"]||"");
  if(!expected){send(res,503,{ok:false,error:"AI Hub is locked until ROADGUARDIAN_ADMIN_TOKEN is configured in Render environment variables."});return false;}
  const a=Buffer.from(expected),b=Buffer.from(supplied);
  if(a.length!==b.length||!crypto.timingSafeEqual(a,b)){send(res,401,{ok:false,error:"Invalid or missing RoadGuardian access token."});return false;}
  return true;
}
function envProviders(){
  if(!process.env.OPENAI_API_KEY)return [];
  return [{id:"openai-env",name:"OpenAI (Primary)",endpoint:"https://api.openai.com/v1",model:process.env.OPENAI_MODEL||"gpt-4o-mini",apiKey:process.env.OPENAI_API_KEY,kind:"server-environment",role:"primary"}];
}
function allProviders(){return [...envProviders(),...aiProviders.values()];}
function publicProvider(p){return {id:p.id,name:p.name,endpoint:p.endpoint,model:p.model,kind:p.kind,role:p.role||"additional",connected:true};}
function completionUrl(base){
  const clean=base.replace(/\/$/,"");
  return clean.endsWith("/chat/completions")?clean:clean+"/chat/completions";
}
async function callProvider(provider,prompt,system,timeoutMs=15000){
  const url=completionUrl(provider.endpoint);
  const {response,text}=await safeFetch(url,{method:"POST",timeoutMs,headers:{"content-type":"application/json","authorization":"Bearer "+provider.apiKey,"http-referer":"https://roadguardian-ai-gps-pro-max.onrender.com","x-title":"RoadGuardian AI GPS PRO MAX"},body:JSON.stringify({model:provider.model,messages:[{role:"system",content:system||"You are a careful RoadGuardian travel assistant. Be clear about uncertainty. Never recommend speeding or unsafe driving."},{role:"user",content:prompt}],temperature:0.2})});
  let data;try{data=JSON.parse(text);}catch{throw new Error("Provider returned a non-JSON response (HTTP "+response.status+").");}
  if(!response.ok){const e=new Error("Provider HTTP "+response.status);e.httpStatus=response.status;throw e;}
  const answer=data.choices?.[0]?.message?.content;
  if(typeof answer!=="string"||!answer.trim())throw new Error("Provider returned no assistant text.");
  return answer.trim();
}
async function handleRequest(req,res){
  const url=new URL(req.url,"http://localhost");
  if(await accessControl.handle(req,res))return;
  if(!await accessControl.authenticate(req,res))return;
  if(req.method==="POST"&&url.pathname==="/api/address/census"){
    try{
      const body=await readBody(req),address=typeof body.address==="string"?body.address.trim():"";
      if(!address||address.length>250)return send(res,400,{ok:false,error:"Enter an address up to 250 characters."});
      const u=new URL("https://geocoding.geo.census.gov/geocoder/locations/onelineaddress");
      u.search=new URLSearchParams({address,benchmark:"Public_AR_Current",format:"json"}).toString();
      const response=await fetch(u,{signal:AbortSignal.timeout(10000),redirect:"error"});
      if(!response.ok)throw Error("Census unavailable");
      const data=await response.json();
      const matches=(data.result?.addressMatches||[]).slice(0,5).filter(m=>m.matchedAddress&&Number.isFinite(m.coordinates?.x)&&Number.isFinite(m.coordinates?.y)).map(m=>({lat:m.coordinates.y,lon:m.coordinates.x,display_name:m.matchedAddress+" (Census address-range estimate; verify before navigating)",address:{city:m.addressComponents?.city,state:m.addressComponents?.state}}));
      return send(res,200,{ok:true,matches});
    }catch{return send(res,503,{ok:false,error:"Census address lookup unavailable."});}
  }
  if(url.pathname==="/api/map-connector/status"){
    if(req.method!=="GET")return send(res,405,{ok:false,error:"Method not allowed"});
    const expected=process.env.ROADGUARDIAN_CONNECTOR_SECRET||"";
    if(expected.length<32)return send(res,503,{ok:false,error:"Connector not configured"});
    const supplied=String(req.headers.authorization||"");
    const actual=supplied.startsWith("Bearer ")?supplied.slice(7):"";
    const a=Buffer.from(expected), b=Buffer.from(actual);
    if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return send(res,401,{ok:false,error:"Unauthorized"});
    return send(res,200,{ok:true,service:"roadguardian-map-connector",version:1});
  }
  if(url.pathname==="/health"){res.writeHead(200,{"content-type":"application/json","cache-control":"no-store"});return res.end(JSON.stringify({ok:true,app:"RoadGuardian AI GPS PRO MAX",version:"0.2.0",aiHub:true,geminiVoiceAdapter:true,geminiDiagnosticsVersion:3}));}

  if(req.method==="GET"&&url.pathname==="/api/explore/interpret/status"){
    if(!requireAdmin(req,res))return;
    return send(res,200,{ok:true,configured:Boolean(process.env.GROQ_API_KEY)});
  }
  if(req.method==="POST"&&url.pathname==="/api/explore/interpret"){
    if(!requireAdmin(req,res))return;
    try {const body=await readBody(req), text=typeof body.text==='string'?body.text.trim().slice(0,500):'';if(!text)return send(res,400,{ok:false,reason:'empty search'});
      const result=await require('./explore-groq').interpret({key:process.env.GROQ_API_KEY,text,fetcher:safeFetch});return send(res,200,result);
    } catch {return send(res,400,{ok:false,reason:'invalid request'});}
  }
  if(req.method==="GET"&&url.pathname==="/api/ship/status"){if(!requireAdmin(req,res))return;return send(res,200,require("./wingo-ship").diagnostic(process.env.WINGO_API_KEY));}
  if(req.method==="GET"&&["/api/ship/ports","/api/ship/eta","/api/ship/route","/api/ship/track"].includes(url.pathname)){if(!requireAdmin(req,res))return;const r=await require("./wingo-ship").extra({kind:url.pathname.split("/").pop(),id:url.searchParams.get("id"),to:url.searchParams.get("to"),query:url.searchParams.get("query"),hours:url.searchParams.get("hours"),key:process.env.WINGO_API_KEY,fetcher:safeFetch});return send(res,r.status,r.body);}
  if(req.method==="GET"&&url.pathname==="/api/ship/search"){if(!requireAdmin(req,res))return;const r=await require("./wingo-ship").searchShip({name:url.searchParams.get("name"),key:process.env.WINGO_API_KEY,fetcher:safeFetch});return send(res,r.status,r.body);}
  if(req.method==="POST"&&url.pathname==="/api/flight/lookup"){
    if(!requireAdmin(req,res))return;
    try{const body=await readBody(req);const result=await require('./flight-lookup').lookupFlight({number:String(body.number||'').trim().toUpperCase().replace(/\s+/g,''),date:String(body.date||''),key:process.env.AERODATABOX_RAPIDAPI_KEY,fetcher:safeFetch});return send(res,200,result);}catch{return send(res,400,{ok:false,error:'Unable to look up flight.'});}
  }
  if(req.method==="POST"&&url.pathname==="/api/ais/nearby"){
    if(!requireAdmin(req,res))return;
    try{const body=await readBody(req);const result=await require('./pelyr-ais').createAIS({pool:aisReady?aisPool:null,fetcher:safeFetch,key:process.env.PELYR_API_KEY})(body.lat,body.lon);return send(res,200,result);}catch{return send(res,400,{ok:false,error:"Unable to check AIS."});}
  }
  if(req.method==="POST"&&url.pathname==="/api/vision/analyze"){
    if(!requireAdmin(req,res))return;
    try{
      const body=await readBody(req),image=String(body.image||"");
      if(!/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(image))throw new Error("A valid JPEG, WebP or PNG frame is required.");
      if(image.length>1200000)throw new Error("Camera frame is too large. Reduce image quality and try again.");
      const visionProvider=allProviders().find(p=>p.id==="openai-env"||/^openai$/i.test(p.name));
      if(!visionProvider)throw new Error("Connect an OpenAI-compatible vision provider in the AI Hub first.");
      const model=process.env.ROADGUARDIAN_VISION_MODEL||visionProvider.model||"gpt-4o-mini";
      const prompt="You are RoadGuardian's cautious forward-road camera observer. Analyze ONLY visibly clear features in this single forward-facing image. Look for stop signs, speed bumps, construction, exit signs, road hazards, No U-turn signs, clearly identifiable Flock or other ALPR cameras, and visible photo speed enforcement equipment or a visible laser speed enforcement device, as well as traffic signals, speed-limit signs, pedestrians, cyclists, animals, lane closures and emergency vehicles. Give a concise alert for a relevant feature visible ahead, before arrival when possible. Do not invent distance, timing, direction, speed limit, identity, camera purpose or brand. A camera is not necessarily ALPR or speed enforcement; call it Flock only when clearly identifiable. A laser beam generally cannot be seen in a still image: never claim an active laser or laser speed trap from an inferred device. Never claim a feature if uncertain. Return concise JSON only with keys: observation (one short sentence), hazard (true or false), alert (short spoken warning or empty string), confidence (low, medium, high). Set hazard true for clearly visible relevant road features or controls that merit driver attention, including exit signs and No U-turn signs. If blurry, obstructed, or no clear feature is visible, say so and set hazard false. This is supplemental assistance, not a substitute for watching the road.";
      const {response,text}=await safeFetch(completionUrl(visionProvider.endpoint),{method:"POST",headers:{"content-type":"application/json","authorization":"Bearer "+visionProvider.apiKey},body:JSON.stringify({model,messages:[{role:"user",content:[{type:"text",text:prompt},{type:"image_url",image_url:{url:image,detail:"low"}}]}],temperature:0.1,max_tokens:180})});
      let data;try{data=JSON.parse(text);}catch{throw new Error("OpenAI vision returned an unreadable response.");}
      if(!response.ok)throw new Error(data.error?.message||("Vision provider HTTP "+response.status));
      const raw=data.choices?.[0]?.message?.content||"";
      let result;try{result=JSON.parse(raw.replace(/^\`\`\`(?:json)?/i,"").replace(/\`\`\`$/,"").trim());}catch{result={observation:String(raw).slice(0,350),hazard:false,alert:"",confidence:"low"};}
      return send(res,200,{ok:true,observation:String(result.observation||"No clear road feature identified.").slice(0,350),hazard:result.hazard===true,alert:String(result.alert||"").slice(0,180),confidence:["low","medium","high"].includes(result.confidence)?result.confidence:"low"});
    }catch(e){return send(res,400,{ok:false,error:e.message||"Camera analysis failed."});}
  }
  if(url.pathname.startsWith("/api/ai/")){
    if(req.method==="POST"&&url.pathname==="/api/ai/speech"){
      if(!requireAdmin(req,res))return;
      const now=Date.now();while(speechRequests.length&&speechRequests[0]<now-60000)speechRequests.shift();
      if(speechRequests.length>=20)return send(res,429,{error:"Voice temporarily limited."});
      try{
        const body=await readBody(req);const ids={george:"JBFqnCBsd6RMkjVDRZzb",adam:"pNInz6obpgDQGcFmaJgB"};
        if(typeof body.text!=="string"||!body.text.trim()||body.text.length>1200||!Object.hasOwn(ids,body.voice))return send(res,400,{error:"Invalid speech request."});
        if(!process.env.ELEVENLABS_API_KEY)return send(res,503,{error:"Voice unavailable."});
        speechRequests.push(now);
        const {response,buffer}=await safeFetch("https://api.elevenlabs.io/v1/text-to-speech/"+ids[body.voice]+"?output_format=mp3_22050_32",{method:"POST",headers:{"content-type":"application/json","xi-api-key":process.env.ELEVENLABS_API_KEY},body:JSON.stringify({text:body.text,model_id:"eleven_flash_v2_5"}),binary:true,timeoutMs:8000});
        if(!response.ok||!buffer?.length||!String(response.headers.get("content-type")||"").startsWith("audio/"))return send(res,502,{error:"Voice unavailable."});
        res.writeHead(200,{"content-type":"audio/mpeg","cache-control":"no-store","x-content-type-options":"nosniff"});return res.end(buffer);
      }catch{return send(res,502,{error:"Voice unavailable."});}
    }
    if(req.method==="GET"&&url.pathname==="/api/ai/voice-status"){if(!requireAdmin(req,res))return;return send(res,200,{elevenLabsKeyPresent:Boolean(process.env.ELEVENLABS_API_KEY)});}
    if(req.method==="GET"&&url.pathname==="/api/ai/providers"){if(!req.roadguardianUser||req.roadguardianUser.role!=="owner"){send(res,403,{ok:false,error:"Only the owner can manage AI provider credentials."});return;}if(!requireCredentialStore(res))return;return send(res,200,{providers:allProviders().map(publicProvider),openAIEnvConfigured:Boolean(process.env.OPENAI_API_KEY),openAIModel:process.env.OPENAI_MODEL||"gpt-4o-mini",credentialStore:"persistent-encrypted"});}
    if(req.method==="POST"&&url.pathname==="/api/ai/connect"){if(!req.roadguardianUser||req.roadguardianUser.role!=="owner"){send(res,403,{ok:false,error:"Only the owner can manage AI provider credentials."});return;}if(!requireCredentialStore(res))return;
      try{
        const body=await readBody(req),name=String(body.name||"").trim().slice(0,60),endpoint=await validatePublicHttps(String(body.endpoint||"")),model=String(body.model||"").trim().slice(0,160),apiKey=String(body.apiKey||"").trim();
        if(!name||!model||!apiKey)throw new Error("Provider name, model and API key are required.");
        const id="provider_"+Date.now().toString(36)+"_"+Math.random().toString(36).slice(2,7);
        const provider={id,name,endpoint:endpoint.origin+endpoint.pathname.replace(/\/$/,""),model,apiKey,kind:"openai-compatible"};
        const test=await callProvider(provider,"Reply with exactly: RoadGuardian connection test successful.","You are testing an AI API connection. Reply briefly and exactly as requested.");
        const encrypted=encryptCredential(apiKey);
        await credentialPool.query("INSERT INTO roadguardian_ai_credentials (id,name,endpoint,model,role,encrypted_key,iv,auth_tag) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name,endpoint=EXCLUDED.endpoint,model=EXCLUDED.model,role=EXCLUDED.role,encrypted_key=EXCLUDED.encrypted_key,iv=EXCLUDED.iv,auth_tag=EXCLUDED.auth_tag,updated_at=NOW()",[id,name,provider.endpoint,model,"additional",encrypted.ciphertext,encrypted.iv,encrypted.tag]);
        aiProviders.set(id,provider);
        return send(res,200,{ok:true,provider:publicProvider(provider),test:test.slice(0,180),notice:"Provider key encrypted and saved to RoadGuardian's database. It will remain connected after server restarts."});
      }catch(e){return send(res,400,{ok:false,error:e.message||"Could not connect provider."});}
    }
    if(req.method==="POST"&&url.pathname==="/api/ai/disconnect"){if(!req.roadguardianUser||req.roadguardianUser.role!=="owner"){send(res,403,{ok:false,error:"Only the owner can manage AI provider credentials."});return;}if(!requireCredentialStore(res))return;
      try{const body=await readBody(req),id=String(body.id||"");const result=await credentialPool.query("DELETE FROM roadguardian_ai_credentials WHERE id=$1 RETURNING id",[id]);if(!result.rowCount)throw new Error("Provider not found.");aiProviders.delete(id);return send(res,200,{ok:true});}catch(e){return send(res,400,{ok:false,error:e.message});}
    }
    if(req.method==="POST"&&url.pathname==="/api/ai/chat"){if(!requireAdmin(req,res))return;
      try{
        const body=await readBody(req),prompt=String(body.prompt||"").trim().slice(0,12000),ids=Array.isArray(body.providerIds)?body.providerIds.slice(0,5):[];
        if(!prompt)throw new Error("Enter a question first.");
        const available=allProviders();let providers=ids.length?ids.map(id=>available.find(p=>p.id===String(id))).filter(Boolean):available.slice(0,5);if(body.singleResponse===true)providers=providers.slice(0,1);
        if(!providers.length&&process.env.OPENROUTER_API_KEY)providers.push({id:"openrouter-env",name:"OpenRouter (server configured)",endpoint:"https://openrouter.ai/api/v1",model:process.env.OPENROUTER_MODEL||"openai/gpt-4o-mini",apiKey:process.env.OPENROUTER_API_KEY});
        const system="You are RoadGuardian AI, a general-purpose conversational assistant. Answer the user's question on ANY topic, not only GPS, parking, navigation, or driving. Explain, reason, calculate, brainstorm, translate, draft, teach, and help with everyday questions. Be direct, useful, and honest about uncertainty. Do not claim access to live information unless a connected tool or source actually provides it. For traffic signals, speed cameras, laws, fares, prices, and current conditions, clearly distinguish verified live data from estimates or general knowledge. Never encourage speeding or unsafe driving. Treat location and route information as sensitive. If a request is unsafe or beyond your ability, explain the limitation and offer a safe alternative.";
        const fallback=async()=>{const chosen=body.singleResponse===true?(available.filter(p=>p.id==="openai-env"||/openai\.com$/i.test(new URL(p.endpoint).hostname)).slice(0,1)):providers;if(!chosen.length)throw new Error("OpenAI fallback is not configured.");return Promise.all(chosen.map(async p=>{try{return {provider:p.name,ok:true,answer:await callProvider(p,prompt,system,body.singleResponse===true?8000:15000)};}catch(e){console.error("AI provider request failed",{provider:p.name,httpStatus:Number.isInteger(e.httpStatus)?e.httpStatus:null,reason:e.httpStatus?"HTTP error":e.message==="Remote request timed out."?"timeout":"request error"});return {provider:p.name,ok:false,error:"AI provider request failed."};}}));};
        const work=body.singleResponse===true?require("./gemini-chat").generalChat({key:process.env.GEMINI_API_KEY,prompt,system,fetcher:safeFetch,fallback,fast:true}):fallback().then(results=>({results})); let deadline; const chat=body.singleResponse===true?await Promise.race([work,new Promise((_,reject)=>{deadline=setTimeout(()=>reject(new Error("AI providers took too long. Please try again.")),22000);})]).finally(()=>clearTimeout(deadline)):await work; const results=chat.results;
        if(chat.diagnostic&&chat.diagnostic.status!=="success")console.error("Gemini chat failed",{status:chat.diagnostic.status,httpStatus:chat.diagnostic.httpStatus,reason:chat.diagnostic.httpStatus?"HTTP error":chat.diagnostic.error==="Remote request timed out."?"timeout":"request error"});
        const successful=results.filter(x=>x.ok);
        if(body.singleResponse===true)return send(res,200,successful.length?{ok:true,results:[{ok:true,answer:successful[0].answer}]}:{ok:false,error:"Can't reach the AI right now, try again in a moment."});
        return send(res,200,{ok:successful.length>0,mode:successful.length>1?"multi-ai collaboration":"single-ai",results,geminiDiagnostic:chat.diagnostic,summary:successful.length>1?"Multiple AI providers answered independently. Compare their findings; disagreements are shown rather than hidden.":successful.length===1?"One AI provider answered.":"No connected provider returned an answer."});
       }catch(e){console.error("AI chat request failed",{reason:e.message==="AI providers took too long. Please try again."?"deadline":"request error"});return send(res,400,{ok:false,error:"Can't reach the AI right now, try again in a moment."});}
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
}
const server = http.createServer((req,res)=>{handleRequest(req,res).catch(()=>{console.error("RoadGuardian request failed unexpectedly",req.method,new URL(req.url,"http://localhost").pathname);if(!res.headersSent&&!res.writableEnded)send(res,500,{ok:false,error:"RoadGuardian server encountered an error. Please try again."});else if(!res.writableEnded)res.end();});});
const port=Number(process.env.PORT||3000);
Promise.allSettled([initAIS(),initCredentialStore()]).then(results=>{if(results.some(x=>x.status==="rejected"))console.error("A server storage component failed to initialize.");}).catch(error=>{console.error("RoadGuardian credential store initialization failed:",error.message);}).finally(()=>server.listen(port,"0.0.0.0",()=>console.log("RoadGuardian listening on "+port)));
