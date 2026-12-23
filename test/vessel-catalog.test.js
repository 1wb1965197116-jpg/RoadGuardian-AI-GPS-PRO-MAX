'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
class Element {
 constructor(tag){this.tag=tag;this.children=[];this.listeners={};this.dataset={};this.value='';this.selectedIndex=-1;this.open=false;this.textContent='';}
 append(e){if(e.tag==='fragment')this.children.push(...e.children);else this.children.push(e);}
 before(e){this.beforeElement=e;}
 scrollIntoView(){}
 replaceChildren(){this.children=[];}
 setAttribute(){}
 addEventListener(n,f){this.listeners[n]=f;}
 dispatchEvent(e){if(this.listeners[e.type])this.listeners[e.type](e);}
}
test('all source records are retained and categories are nonempty',()=>{
 const data=JSON.parse(fs.readFileSync('public/marine-vessels-2015.json'));
 assert.equal(data.reduce((s,c)=>s+c.vessels.length,0),63701);
 assert.equal(data.find(c=>c.type.toLowerCase()==='fishing vessel').vessels.length,7540);
 assert.equal(data.find(c=>c.type==='Passenger (Cruise) Ship').vessels.length,318);
 assert(data.every(c=>c.vessels.length&&c.vessels.every(v=>v[0])));
});
test('selection asks first, cancel costs nothing, yes shows a Waze link without paid search',async()=>{
 const elements={vesselCategories:new Element('div'),catalogStatus:new Element('p'),shipName:new Element('input'),cruiseShip:new Element('input'),shipSearch:new Element('button')};let clicks=0;elements.shipSearch.click=()=>{clicks++;};
 const document={getElementById:id=>elements[id],createElement:t=>new Element(t),createDocumentFragment:()=>new Element('fragment')};
 const ctx={document,Event:class {constructor(type){this.type=type;}},fetch:async()=>({ok:true,json:async()=>[{type:'Fishing vessel',vessels:[['ALPHA','1','2'],['BETA','','']]}]})};
 vm.runInNewContext(fs.readFileSync('public/vessel-catalog.js','utf8'),ctx);await new Promise(r=>setImmediate(r));
 const box=elements.vesselCategories.children[0];box.open=true;box.listeners.toggle();
 const filter=box.children.find(e=>e.tag==='input'),select=box.children.find(e=>e.tag==='select');
 assert.equal(select.children.length,2);filter.value='bet';filter.listeners.input();assert.equal(select.children.length,1);select.value=select.children[0].value;select.selectedIndex=0;select.listeners.change();
 assert.equal(elements.shipName.value,'BETA');assert.equal(elements.cruiseShip.value,'BETA');assert.equal(clicks,0);const confirm=elements.vesselCategories.beforeElement;assert.equal(confirm.hidden,false);assert.match(confirm.children[0].textContent,/BETA/);confirm.children[2].listeners.click();assert.equal(clicks,0);assert.equal(confirm.hidden,true);select.listeners.change();confirm.children[1].listeners.click();assert.equal(clicks,0);assert.equal(confirm.hidden,false);const result=confirm.children[3], link=result.children[0];assert.equal(link.href,'https://waze.com/ul?q=BETA%20marina%20dock');assert.equal(link.textContent,'Tap to search Waze for BETA marina or dock');assert.match(result.children[1].textContent,/not a verified slip/);assert.match(result.children[1].textContent,/matching place in Waze/);confirm.children[1].listeners.click();assert.equal(result.children.length,2);
});
