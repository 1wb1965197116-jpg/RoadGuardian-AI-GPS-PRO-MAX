'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function setup(){let success,fail;const events={};const geo={getCurrentPosition(a,b){success=a;fail=b},watchPosition(){}};const win={isSecureContext:true,navigator:{geolocation:geo},document:{hidden:false,addEventListener(k,f){events[k]=f}},addEventListener(k,f){events[k]=f}};vm.runInNewContext(fs.readFileSync('public/map-position.js','utf8'),{window:win,Date,Number,Math});return {win,events,success:p=>success(p),fail:e=>fail(e)};}
test('fresh position is cached and available for synchronous use',()=>{const x=setup();x.success({coords:{latitude:40,longitude:-74},timestamp:Date.now()});assert.equal(x.win.roadGuardianPosition.current().lat,40)});
test('denial clears fix and reports permission',()=>{const x=setup();x.success({coords:{latitude:40,longitude:-74},timestamp:Date.now()});x.fail({code:1});assert.equal(x.win.roadGuardianPosition.current(),null);assert.match(x.win.roadGuardianPosition.message(),/denied/)});
test('stale position cannot be used as current',()=>{const x=setup();x.success({coords:{latitude:40,longitude:-74},timestamp:Date.now()-61000});assert.equal(x.win.roadGuardianPosition.current(),null)});
test('resume refreshes position',()=>{const x=setup();x.success({coords:{latitude:40,longitude:-74},timestamp:Date.now()});x.events.visibilitychange();x.fail({code:3});assert.equal(x.win.roadGuardianPosition.current(),null)});
test('no async handler opens an empty window',()=>{for(const f of ['public/aerial-view.js','public/explore-waze.js'])assert.doesNotMatch(fs.readFileSync(f,'utf8'),/\.open\(\s*['"]{2}/)});
test('aerial opens only after a fresh cached fix and never opens for denied or stale fixes',()=>{
 let click,opens=[],message='',fix=null;const status={setAttribute(){},replaceChildren(){},append(){},set textContent(v){message=v},get textContent(){return message}};const pair={dataset:{}};const button={dataset:{},closest(){return null},getAttribute(){return ''},after(){},hidden:false};
 const doc={hidden:false,addEventListener(){},removeEventListener(){},documentElement:{nodeType:1,matches(){return false},querySelectorAll(){return [button]}},body:{appendChild(){}},createElement(t){return t==='button'?pair:t==='a'?{style:{},click(){opens.push(this.href)},remove(){}}:status},createTextNode(t){return t}};const win={roadGuardianPosition:{current:()=>fix,message:()=> 'Location permission denied.',refresh(){}},open(u){opens.push(u)}};
 vm.runInNewContext(fs.readFileSync('public/aerial-view.js','utf8'),{document:doc,window:win,MutationObserver:class{observe(){}},URL,WeakMap,Map,Number,String,encodeURIComponent,AbortController,setTimeout:(f,ms)=>ms===2500?0:setTimeout(f,ms),clearTimeout,Date});
 button.onclick();assert.equal(opens.length,0);assert.match(message,/denied/);fix={lat:40,lon:-74};button.onclick();assert.equal(opens.length,1);assert.match(opens[0],/center=40%2C-74/);
});
test('Waze handoff clicks a coordinate anchor synchronously and supplies fallback when page stays visible',()=>{
 let opens=[],timers=[],statusText='',children=[],fix={lat:40.12,lon:-74.28};
 const status={setAttribute(){},replaceChildren(){children=[]},append(...items){children.push(...items)},set textContent(v){statusText=v},get textContent(){return statusText}};
 const pair={dataset:{}};const button={dataset:{},closest(){return null},getAttribute(){return ''},after(){},hidden:false};
 const doc={hidden:false,addEventListener(){},removeEventListener(){},documentElement:{nodeType:1,matches(){return false},querySelectorAll(){return [button]}},body:{appendChild(){}},createElement(t){if(t==='button')return pair;if(t==='a')return {style:{},click(){opens.push({href:this.href,target:this.target,rel:this.rel})},remove(){}};return status},createTextNode(t){return t}};
 const win={roadGuardianPosition:{current:()=>fix,refresh(){},message:()=>''}};
 vm.runInNewContext(fs.readFileSync('public/aerial-view.js','utf8'),{document:doc,window:win,MutationObserver:class{observe(){}},URL,WeakMap,Map,Number,String,encodeURIComponent,AbortController,setTimeout:(fn)=>timers.push(fn),clearTimeout,Date});
 pair.onclick();assert.equal(opens.length,1);assert.equal(opens[0].href,'https://waze.com/ul?ll=40.12%2C-74.28&navigate=yes');assert.equal(opens[0].target,'_blank');assert.match(opens[0].rel,/noopener/);timers[0]();assert.match(statusText,/did not open/);assert.equal(children[0].href,opens[0].href);
});
test('a stale Waze timer cannot overwrite a newer location failure',()=>{
 let timers=[],text='',fix={lat:40,lon:-74};const status={setAttribute(){},replaceChildren(){},append(){},set textContent(v){text=v},get textContent(){return text}};
 const pair={dataset:{}},button={dataset:{},closest(){return null},getAttribute(){return ''},after(){}};
 const doc={hidden:false,addEventListener(){},removeEventListener(){},documentElement:{nodeType:1,matches(){return false},querySelectorAll(){return [button]}},body:{appendChild(){}},createElement(t){return t==='button'?pair:t==='a'?{style:{},click(){},remove(){}}:status},createTextNode(t){return t}};
 const win={roadGuardianPosition:{current:()=>fix,message:()=> 'Location unavailable.',refresh(){}}};
 vm.runInNewContext(fs.readFileSync('public/aerial-view.js','utf8'),{document:doc,window:win,MutationObserver:class{observe(){}},URL,WeakMap,Map,Number,String,encodeURIComponent,AbortController,setTimeout:f=>timers.push(f),clearTimeout,Date});
 pair.onclick();fix=null;button.onclick();timers[0]();assert.equal(text,'Location unavailable.');
});
