(()=>{
"use strict";
const $=id=>document.getElementById(id);
const rememberToken=$("rememberAiAdminToken");
const savedToken=localStorage.getItem("rg_ai_admin_token")||"";
const state={providers:[],token:savedToken||sessionStorage.getItem("rg_ai_admin_token")||""};
if(savedToken)sessionStorage.setItem("rg_ai_admin_token",savedToken);
const tokenInput=$("aiAdminToken");
if(tokenInput){tokenInput.value=state.token;if(rememberToken)rememberToken.checked=Boolean(savedToken);tokenInput.addEventListener("input",()=>{state.token=tokenInput.value.trim();if(rememberToken?.checked&&state.token)localStorage.setItem("rg_ai_admin_token",state.token);else localStorage.removeItem("rg_ai_admin_token");if(state.token)sessionStorage.setItem("rg_ai_admin_token",state.token);else sessionStorage.removeItem("rg_ai_admin_token");});}
rememberToken?.addEventListener("change",()=>{if(rememberToken.checked&&state.token){localStorage.setItem("rg_ai_admin_token",state.token);status("Access token will be remembered on this device.");}else{localStorage.removeItem("rg_ai_admin_token");status("Access token will only remain for this browser session.");}});
const status=(msg)=>{const el=$("aiHubStatus");if(el)el.textContent=msg;};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function api(path,body){
 const r=await fetch(path,{method:body?"POST":"GET",headers:{"content-type":"application/json","x-roadguardian-admin-token":state.token},body:body?JSON.stringify(body):undefined});
 const data=await r.json().catch(()=>({error:"Server returned an invalid response."}));
 if(!r.ok||data.ok===false)throw new Error(data.error||"Request failed.");
 return data;
}
function renderProviders(){
 const el=$("aiProviderList");if(!el)return;
 el.innerHTML=state.providers.length?state.providers.map(p=>'<div class="ai-provider"><div><strong>'+esc(p.name)+'</strong><small>'+esc(p.model)+' · '+esc(p.endpoint)+'</small></div><button type="button" data-remove-provider="'+esc(p.id)+'">Disconnect</button></div>').join(""):"<p>No AI providers connected yet.</p>";
 el.querySelectorAll("[data-remove-provider]").forEach(b=>b.onclick=async()=>{try{await api("/api/ai/disconnect",{id:b.dataset.removeProvider});await loadProviders();status("Provider disconnected.");}catch(e){status(e.message);}});
 const select=$("aiProviderSelect");if(select){const previous=[...select.selectedOptions].map(o=>o.value);select.innerHTML=state.providers.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+" — "+esc(p.model)+"</option>").join("");for(const o of select.options)o.selected=previous.includes(o.value);}
}
async function loadProviders(){
 try{const d=await api("/api/ai/providers");state.providers=d.providers||[];renderProviders();$("openRouterEnvStatus").textContent=d.openAIEnvConfigured?"OpenAI primary key detected ("+d.openAIModel+").":"OpenAI primary key is not configured in Render yet.";status("AI connection manager ready. Saved provider keys are encrypted in the RoadGuardian database.");}
 catch(e){status("AI service locked or unavailable: "+e.message+" Configure the Render access token, then enter it above.");}
}
async function connect(){
 const name=$("aiProviderName").value.trim(),endpoint=$("aiEndpoint").value.trim(),model=$("aiModel").value.trim(),apiKey=$("aiApiKey").value.trim();
 if(!name||!endpoint||!model||!apiKey){status("Enter provider name, HTTPS API endpoint, model and API key.");return;}
 $("aiConnectBtn").disabled=true;status("Testing provider securely…");
 try{const d=await api("/api/ai/connect",{name,endpoint,model,apiKey});$("aiApiKey").value="";await loadProviders();status(d.test+" "+d.notice);}
 catch(e){status("Connection failed: "+e.message);}
 finally{$("aiConnectBtn").disabled=false;}
}
async function inspect(){
 const url=$("aiWebsiteUrl").value.trim();if(!url){status("Paste an HTTPS AI website or API documentation URL first.");return;}
 $("aiInspectBtn").disabled=true;status("Inspecting public website…");
 try{const d=await api("/api/ai/inspect-url",{url});$("aiInspectResult").innerHTML="<strong>"+esc(d.title)+"</strong><p>"+esc(d.description||"No description published.")+"</p><p>"+esc(d.message)+"</p><small>"+esc(d.contentType)+" · "+esc(d.url)+"</small>";status("Website inspection complete. Check its official API documentation before connecting.");}
 catch(e){status("Website inspection failed: "+e.message);}
 finally{$("aiInspectBtn").disabled=false;}
}
async function ask(){
 const prompt=$("aiCollabPrompt").value.trim();if(!prompt){status("Enter a question for the connected AIs.");return;}
 const ids=[...$("aiProviderSelect").selectedOptions].map(o=>o.value);
 $("aiAskBtn").disabled=true;$("aiCollabResults").innerHTML="<p>Asking selected AI providers independently…</p>";
 try{
  const d=await api("/api/ai/chat",{prompt,providerIds:ids});
  const answers=(d.results||[]).filter(r=>r.ok&&r.answer);$("aiCollabResults").innerHTML=answers.length?answers.map(r=>'<div class="ai-result"><p>'+esc(r.answer)+'</p></div>').join(""):"<p>Can't reach the AI right now, try again in a moment.</p>";
  status(answers.length?(d.mode==="multi-ai collaboration"?"AI responses completed. Compare the answers.":"AI response completed."):"Can't reach the AI right now, try again in a moment.");
  if(typeof window.addEvent==="function")window.addEvent("Multi-AI question",{summary:prompt.slice(0,160)});
  }catch(e){const message="Can't reach the AI right now, try again in a moment.";$("aiCollabResults").textContent=message;status(message);}
 finally{$("aiAskBtn").disabled=false;}
}
$("aiConnectBtn")?.addEventListener("click",connect);
$("aiInspectBtn")?.addEventListener("click",inspect);
$("aiAskBtn")?.addEventListener("click",ask);
$("aiRefreshBtn")?.addEventListener("click",loadProviders);
loadProviders();
})();