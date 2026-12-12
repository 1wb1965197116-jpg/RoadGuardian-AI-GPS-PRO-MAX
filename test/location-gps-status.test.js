const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync('public/app.js','utf8');
const fn=src.slice(src.indexOf('function setLocationGpsStatus('),src.indexOf('function updatePosition('));
test('location memory tracks GPS states and action remains enabled',()=>{
 const elements={locationGpsStatus:{textContent:''},whereAmIBtn:{disabled:true}};
 const ctx={$:id=>elements[id]};vm.createContext(ctx);vm.runInContext(fn,ctx);
 for(const status of ['GPS active','GPS unavailable','GPS not connected']){ctx.setLocationGpsStatus(status);assert.equal(elements.locationGpsStatus.textContent,status);assert.equal(elements.whereAmIBtn.disabled,false);}
 for(const status of ['GPS active','GPS unavailable','GPS not connected'])assert.ok(src.includes('setLocationGpsStatus("'+status+'")'));
 assert.ok(fs.readFileSync('public/index.html','utf8').includes('id="locationGpsStatus"'));
});
