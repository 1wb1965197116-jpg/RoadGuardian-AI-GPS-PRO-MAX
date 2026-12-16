'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const {searchUrl,routeUrl,nearest,matchPhrase,tags}=require('../public/explore-waze');const groups=require('../public/explore-categories');
test('all category phrases are recognized including reordered words',()=>{let count=0;for(const [group,phrases] of Object.entries(groups))for(const phrase of phrases){const match=matchPhrase(phrase,{[group]:phrases});assert.ok(match,phrase);assert.equal(match.phrase,phrase);assert.ok(matchPhrase(phrase.split(' ').reverse().join(' '),{[group]:phrases}),phrase);count++;}console.log('Category entries covered:',count);});
test('search preserves full query and route is exact destination',()=>{assert.equal(new URL(searchUrl('find diesel & open')).searchParams.get('q'),'find diesel & open');assert.equal(routeUrl(40.1,-74.2),'https://waze.com/ul?ll=40.1%2C-74.2&navigate=yes');assert.equal(searchUrl('  '),'');});
test('nearest compares nodes and way centers, skipping invalid coordinates',()=>{assert.deepEqual(nearest([{lat:40,lon:-74},{center:{lat:40.01,lon:-74}},{id:4}],40.009,-74),{lat:40.01,lon:-74,d:nearest([{lat:40.01,lon:-74}],40.009,-74).d});assert.equal(nearest([],0,0),undefined);});
test('key quick categories map to OSM and all groups present',()=>{for(const k of ['gas stations','restaurants','shopping malls','police stations','hospitals','parks','restrooms','coffee shops'])assert.ok(tags[k]);assert.equal(Object.keys(groups).length,18);const html=fs.readFileSync('public/index.html','utf8');assert.ok(html.includes('/explore-categories.js?v=1'));});
test('typed exact category routes; failure opens search; spoken text uses same path',async()=>{
 const vm=require('node:vm');const handlers={};function el(id){return {value:'',dataset:{},hidden:false,addEventListener(t,f){handlers[id+':'+t]=f},focus(){}};}
 const input=el('input'),status=el('status'),mic=el('mic'),go=el('go');let speech,opens=[];
 function Recognition(){speech=this;this.start=()=>{}};
 const doc={getElementById(id){return {exploreWazeInput:input,exploreWazeStatus:status,exploreWazeMic:mic,exploreWazeGo:go,exploreCategories:null}[id]},querySelectorAll(){return []}};
 const win={document:doc,exploreCategories:groups,navigator:{geolocation:{getCurrentPosition(ok){ok({coords:{latitude:40,longitude:-74}})}}},open(url){const tab={location:{href:url}};opens.push(tab);return tab},SpeechRecognition:Recognition,setTimeout,clearTimeout,fetch:async()=>({ok:true,json:async()=>({elements:[{lat:40.1,lon:-74.1},{lat:40.01,lon:-74.01}]})})};
 vm.runInNewContext(fs.readFileSync('public/explore-waze.js','utf8'),{window:win,encodeURIComponent,AbortController});
 input.value='police stations';await handlers['go:click']();await new Promise(r=>setImmediate(r));assert.equal(opens[0].location.href,routeUrl(40.01,-74.01));
 handlers['mic:click']();speech.onresult({results:[[{transcript:'dog parks'}]]});await handlers['go:click']();await new Promise(r=>setImmediate(r));assert.equal(opens[1].location.href,routeUrl(40.01,-74.01));
 win.fetch=async()=>{throw Error('offline')};input.value='police stations';await handlers['go:click']();await new Promise(r=>setImmediate(r));assert.equal(opens[2].location.href,searchUrl('Police stations near me'));assert.match(status.textContent,/search, not a route/);
 input.value='nearest gas station with diesel open on my route';await handlers['go:click']();assert.equal(opens[3].location.href,searchUrl(input.value));
});

test('all taxonomy entries are selectable in their dropdown',()=>{for(const [group,phrases] of Object.entries(groups)){assert.ok(phrases.length,group);for(const phrase of phrases)assert.ok(phrase.trim(),group); } const js=fs.readFileSync('public/explore-waze.js','utf8');assert.match(js,/phrases\.forEach\(phrase/);assert.match(js,/select\.appendChild\(option\)/);});
test('every original requested list entry is represented by a dropdown choice',()=>{const source=require('./explore-taxonomy-source.json');const all=new Set(Object.values(groups).flat());const missing=source.filter(x=>!all.has(x));assert.deepEqual(missing,[]);});
