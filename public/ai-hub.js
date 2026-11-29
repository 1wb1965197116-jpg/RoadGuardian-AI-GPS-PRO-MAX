(()=>{
"use strict";
const $=id=>document.getElementById(id);
const state={providers:[],token:sessionStorage.getItem("rg_ai_admin_token")||""};
const tokenInput=$("aiAdminToken");if(tokenInput){tokenInput.value=state.token;tokenInput.addEventListener("input",()=>{state.token=tokenInput.value.trim();if(state.token)sessionStorage.setItem("rg_ai_admin_token",state.token);else sessionStorage.removeItem("rg_ai_admin_token");});}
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
 el.innerHTML=state.providers.length?state.providers.map(p=>'<div class="ai-provider"><div><strong>'+esc(p.name)+'</strong><small>'+esc(p.model)+' · '+esc(p.endpoint)+'</small></div><button type="button" data-remove-provider="'+esc(p.id)+'">Disconnect</button></div>').join(""):"<p>No custom AI providers connected in this server session.</p>";
 el.querySelectorAll("[data-remove-provider]").forEach(b=>b.onclick=async()=>{try{await api("/api/ai/disconnect",{id:b.dataset.removeProvider});await loadProviders();status("Provider disconnected.");}catch(e){status(e.message);}});
 const select=$("aiProviderSelect");if(select){const previous=[...select.selectedOptions].map(o=>o.value);select.innerHTML=state.providers.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+" — "+esc(p.model)+"</option>").join("");for(const o of select.options)o.selected=previous.includes(o.value);}
}
async function loadProviders(){
 try{const d=await api("/api/ai/providers");state.providers=d.providers||[];renderProviders();$("openRouterEnvStatus").textContent=(d.openAIEnvConfigured?"OpenAI PRIMARY ready ("+d.openAIModel+"). ":"OpenAI primary key not configured in Render. ")+(d.openRouterEnvConfigured?"OpenRouter optional provider ready ("+d.openRouterModel+").":"OpenRouter optional key not configured; you can add it later.");status("AI connection manager ready. OpenAI is primary when configured; OpenRouter is optional.");}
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
  $("aiCollabResults").innerHTML="<p>"+esc(d.summary)+"</p>"+(d.results||[]).map(r=>'<div class="ai-result"><strong>'+esc(r.provider)+(r.ok?"":" · Failed")+'</strong><p>'+esc(r.ok?r.answer:r.error)+'</p></div>').join("");
  status(d.mode==="multi-ai collaboration"?"Multi-AI collaboration completed. Compare provider answers and disagreements.":"AI response completed.");
  if(typeof window.addEvent==="function")window.addEvent("Multi-AI question",{summary:prompt.slice(0,160)});
 }catch(e){$("aiCollabResults").textContent=e.message;status(e.message);}
 finally{$("aiAskBtn").disabled=false;}
}
$("aiConnectBtn")?.addEventListener("click",connect);
$("aiInspectBtn")?.addEventListener("click",inspect);
$("aiAskBtn")?.addEventListener("click",ask);
$("aiRefreshBtn")?.addEventListener("click",loadProviders);
loadProviders();
})();