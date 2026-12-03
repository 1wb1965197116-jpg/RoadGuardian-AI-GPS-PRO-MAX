const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync('public/app.js','utf8');
function setup(initial=[],throwOpen=false,throwVoice=false){
 const elements={},children=[],queue=[],calls=[];
 function element(tag,id){return {tagName:tag.toUpperCase(),id,hidden:true,style:{},classList:{add(){}},setAttribute(){}}}
 const host={appendChild(el){children.push(el);elements[el.id]=el;}};
 for(const id of initial){elements[id]=element(id==='wazeOpenLink'?'a':id==='wazeFallbackBtn'?'button':'div',id);host.appendChild(elements[id]);}
 elements.destination={value:''};
 const document={querySelector:s=>s==='.voice-panel'?host:null,body:host,createElement:tag=>element(tag,'')};
 const context={document,$:id=>elements[id]||null,requestAnimationFrame:f=>queue.push(f),setTimeout:f=>queue.push(f),voiceReply:()=>{if(throwVoice)throw Error('speech');},searchDestination:(...a)=>calls.push(a),window:{open:()=>{assert.equal(elements.wazeOpenLink.hidden,false);assert.equal(elements.wazeFallbackBtn.hidden,false);if(throwOpen)throw Error('blocked');return null;}}};
 vm.createContext(context);vm.runInContext(src.slice(src.indexOf('// Route navigation requests locally'),src.indexOf('async function askRoadGuardianAI')),context);
 return {context,elements,children,queue,calls};
}
for(const ids of [[],['wazeOpenLink'],['wazeFallbackBtn'],['wazeHandoffStatus','wazeOpenLink','wazeFallbackBtn']]) test('renders with existing shell: '+ids.join(','),()=>{
 const t=setup(ids);assert.equal(t.context.handoffNavigation("show me directions to McDonald's"),true);
 const e=t.elements;assert.equal(e.wazeOpenLink.tagName,'A');assert.equal(e.wazeOpenLink.href,"https://waze.com/ul?q=McDonald's&navigate=yes");assert.equal(e.wazeOpenLink.hidden,false);assert.equal(e.wazeFallbackBtn.hidden,false);assert.equal(e.wazeOpenLink.style.display,'inline-block');assert.equal(t.queue.length,1);
 t.queue.shift()();t.queue.shift()(); e.wazeFallbackBtn.onclick();assert.deepEqual(t.calls,[[false,true]]);assert.equal(e.destination.value,"McDonald's");
});
test('speech and popup failures preserve both controls and routing',()=>{const t=setup([],true,true);t.context.handoffNavigation('navigate to Albany');t.queue.shift()();t.queue.shift()();assert.match(t.elements.wazeHandoffStatus.textContent,/could not be started/);t.elements.wazeFallbackBtn.onclick();assert.deepEqual(t.calls,[[false,true]]);assert.equal(t.elements.wazeOpenLink.hidden,false);});
