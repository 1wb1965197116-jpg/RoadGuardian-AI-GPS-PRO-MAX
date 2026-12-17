'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const {install}=require('../public/switch-map-layers');
test('changes only the base layer and restores persisted style',()=>{
 const overlays={name:'radar'}, layers=new Set([overlays]);
 const map={hasLayer:x=>layers.has(x),removeLayer:x=>layers.delete(x)};
 const mk=()=>({addTo(){layers.add(this);return this},bringToBack(){}});
 const street=mk(),satellite=mk();street.addTo(map);let value='satellite';
 const store={getItem:()=>value,setItem:(k,v)=>{value=v;}};
 const api=install(map,street,satellite,store);
 assert.ok(layers.has(satellite));assert.ok(layers.has(overlays));assert.ok(!layers.has(street));
 assert.equal(api.apply('street'),true);assert.equal(value,'street');assert.ok(layers.has(street));assert.ok(layers.has(overlays));assert.ok(!layers.has(satellite));
 assert.equal(api.apply('bogus'),false);assert.equal(value,'street');
});
test('continues when browser storage is denied',()=>{
 const layers=new Set();const map={hasLayer:x=>layers.has(x),removeLayer:x=>layers.delete(x)};
 const mk=()=>({addTo(){layers.add(this);return this}});const s=mk(),t=mk();s.addTo(map);
 const api=install(map,s,t,{getItem(){throw Error()},setItem(){throw Error()}});
 assert.equal(api.apply('satellite'),true);assert.ok(layers.has(t));
});
