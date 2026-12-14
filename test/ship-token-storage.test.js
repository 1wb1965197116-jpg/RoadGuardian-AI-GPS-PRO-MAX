'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
test('ship token uses shared persistent storage across script reload, and clearing removes it',()=>{
 const script=fs.readFileSync('public/ship-search.js','utf8'),local=new Map(),session=new Map();
 const storage=map=>({getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)});
 function load(){const elements={};for(const id of ['shipSearch','shipStatus','shipResults','shipToken','shipName'])elements[id]={value:'',textContent:'',dataset:{},events:{},addEventListener(n,fn){this.events[n]=fn;},replaceChildren(){}};vm.runInNewContext(script,{document:{getElementById:id=>elements[id]},localStorage:storage(local),sessionStorage:storage(session)});return elements;}
 let first=load();first.shipToken.value='fake-token-only';first.shipToken.events.input();assert.equal(local.get('rg_ai_admin_token'),'fake-token-only');session.clear();let second=load();assert.equal(second.shipToken.value,'fake-token-only');second.shipToken.value='';second.shipToken.events.input();assert.equal(local.has('rg_ai_admin_token'),false);assert.equal(session.has('rg_ai_admin_token'),false);
});
