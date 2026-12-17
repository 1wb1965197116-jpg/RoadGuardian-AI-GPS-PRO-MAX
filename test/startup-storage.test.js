const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('public/app.js','utf8').split(String.fromCharCode(10))[0];
function read(value,throws=false){const ctx={localStorage:{getItem(){if(throws)throw Error('denied');return value}},console:{warn(){}}};vm.runInNewContext(source,ctx);return ctx.readSavedJSON;}
test('saved JSON handles malformed and blocked storage without deleting data',()=>{assert.equal(JSON.stringify(read('{')('rg_saved_pins',[])),'[]');assert.equal(read('',true)('rg_parking',null),null)});
test('saved JSON retains correct values and rejects wrong container types',()=>{assert.equal(JSON.stringify(read('[1]')('pins',[])),'[1]');assert.equal(JSON.stringify(read('{}')('pins',[])),'[]');assert.equal(read('3')('parking',null),null)});
test('startup error monitor installed before app and marker exists',()=>{const html=fs.readFileSync('public/index.html','utf8'),app=fs.readFileSync('public/app.js','utf8');assert.ok(html.indexOf("addEventListener('error'")<html.indexOf('/app.js?v=startup-84'));assert.match(app,/window.roadGuardianAppInitialized=true/)});
