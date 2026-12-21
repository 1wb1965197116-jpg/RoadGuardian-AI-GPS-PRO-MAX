'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function setup(){let success,fail;const events={};const geo={getCurrentPosition(a,b){success=a;fail=b},watchPosition(){}};const win={isSecureContext:true,navigator:{geolocation:geo},document:{hidden:false,addEventListener(k,f){events[k]=f}},addEventListener(k,f){events[k]=f}};vm.runInNewContext(fs.readFileSync('public/map-position.js','utf8'),{window:win,Date,Number,Math});return {win,events,success:p=>success(p),fail:e=>fail(e)};}
test('fresh position is cached and available for synchronous use',()=>{const x=setup();x.success({coords:{latitude:40,longitude:-74},timestamp:Date.now()});assert.equal(x.win.roadGuardianPosition.current().lat,40)});
test('denial clears fix and reports permission',()=>{const x=setup();x.success({coords:{latitude:40,longitude:-74},timestamp:Date.now()});x.fail({code:1});assert.equal(x.win.roadGuardianPosition.current(),null);assert.match(x.win.roadGuardianPosition.message(),/denied/)});
test('stale position cannot be used as current',()=>{const x=setup();x.success({coords:{latitude:40,longitude:-74},timestamp:Date.now()-61000});assert.equal(x.win.roadGuardianPosition.current(),null)});
test('resume refreshes position',()=>{const x=setup();x.success({coords:{latitude:40,longitude:-74},timestamp:Date.now()});x.events.visibilitychange();x.fail({code:3});assert.equal(x.win.roadGuardianPosition.current(),null)});
test('no async handler opens an empty window',()=>{for(const f of ['public/aerial-view.js','public/explore-waze.js'])assert.doesNotMatch(fs.readFileSync(f,'utf8'),/\.open\(\s*['"]{2}/)});
test('aerial opens only after a fresh cached fix and never opens for denied or stale fixes',()=>{
 let click,opens=[],message='',fix=null;const status={setAttribute(){},replaceChildren(){},append(){},set textContent(v){message=v},get textContent(){return message}};const pair={dataset:{}};const button={dataset:{},closest(){return null},after(){},hidden:false};
 const doc={addEventListener(){},documentElement:{nodeType:1,matches(){return false},querySelectorAll(){return [button]}},body:{},createElement(t){return t==='button'?pair:status},createTextNode(t){return t}};const win={roadGuardianPosition:{current:()=>fix,message:()=> 'Location permission denied.',refresh(){}},open(u){opens.push(u)}};
 vm.runInNewContext(fs.readFileSync('public/aerial-view.js','utf8'),{document:doc,window:win,MutationObserver:class{observe(){}},URL,WeakMap,Map,Number,String,encodeURIComponent,AbortController,setTimeout,clearTimeout,Date});
 button.onclick();assert.equal(opens.length,0);assert.match(message,/denied/);fix={lat:40,lon:-74};button.onclick();assert.equal(opens.length,1);assert.match(opens[0],/center=40%2C-74/);
});
