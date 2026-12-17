'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('public/app.js','utf8');
function harness({current={lat:40,lon:-74,timestamp:Date.now()},parking=null}={}){let saved=[],replies=[],returned=0,started=0;const c={current,parking,Date,Number,handleDestinationChoice:()=>false,saveParking:note=>saved.push(note),voiceReply:t=>replies.push(t),startGPS:()=>started++,returnParking:()=>returned++};vm.createContext(c);vm.runInContext(source.slice(source.indexOf('function handleVoiceCommand(raw)'),source.indexOf('async function tellWhereAmI()')),c);return {c,saved,replies,returned:()=>returned,started:()=>started};}
test('pin my car saves a fresh GPS position without invented label',()=>{const h=harness();h.c.handleVoiceCommand('pin my car');assert.deepEqual(h.saved,['']);});
test('pin my car refuses stale GPS',()=>{const h=harness({current:{lat:40,lon:-74,timestamp:Date.now()-60000}});h.c.handleVoiceCommand('pin my car');assert.equal(h.saved.length,0);assert.equal(h.started(),1);});
test('find my car opens saved position and offers route choices',()=>{const h=harness({parking:{lat:40,lon:-74}});h.c.handleVoiceCommand('find my car');assert.equal(h.returned(),1);assert.match(h.replies[0],/walking or driving/i);});
test('find my car gives useful message when no saved pin',()=>{const h=harness();h.c.handleVoiceCommand('find my car');assert.equal(h.returned(),0);assert.match(h.replies[0],/don't have a saved parking spot/i);});
