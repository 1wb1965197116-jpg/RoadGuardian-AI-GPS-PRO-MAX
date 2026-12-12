const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync('public/app.js','utf8');
const code=src.slice(src.indexOf('function setFullPageMap('),src.indexOf('initMap();renderLog();'));
test('map opens, closes and resizes',()=>{
 let full=false,resizes=0;const elements={mapPanel:{classList:{toggle:(name,value)=>{assert.equal(name,'map-full-page');full=value}}},openFullMap:{},closeFullMap:{},navigateFullMap:{},carGuidance:{},carWalkingLink:{}};
 const ctx={parkingFinding:false,$:id=>elements[id],map:{invalidateSize:()=>resizes++},requestAnimationFrame:f=>f()};vm.createContext(ctx);vm.runInContext(code,ctx);
 elements.openFullMap.onclick();assert.equal(full,true);assert.equal(elements.openFullMap.hidden,true);assert.equal(elements.closeFullMap.hidden,false);
 elements.closeFullMap.onclick();assert.equal(full,false);assert.equal(elements.closeFullMap.hidden,true);
 let prevented=false;elements.navigateFullMap.onclick({preventDefault:()=>prevented=true});assert.equal(prevented,true);assert.equal(full,true);assert.equal(resizes,3);
});
