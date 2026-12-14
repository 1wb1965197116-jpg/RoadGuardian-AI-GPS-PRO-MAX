'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
test('ship map draws actual position and route endpoints, rejects missing position',()=>{
 const script=fs.readFileSync('public/ship-search.js','utf8');const nodes={};for(const id of ['shipSearch','shipStatus','shipResults','shipToken'])nodes[id]={value:'',textContent:'',dataset:{},addEventListener(){}};
 const markers=[],lines=[],bounds=[],map={removeLayer(){},setView(p,z){this.center=p},fitBounds(b){this.bounds=b}}, L={marker(p){markers.push(p);return {addTo(){return this},bindPopup(el){this.popup=el.textContent;return this},openPopup(){}}},polyline(p){lines.push(p);return {addTo(){return this}}},latLngBounds(c){return {coordinates:c,extend(p){bounds.push(p)}}}};
 const ctx={document:{getElementById:id=>nodes[id],createElement:()=>({textContent:''})},localStorage:{getItem(){return null}},sessionStorage:{getItem(){return null}},window:{},map,L,expandRouteMap(){ctx.expanded=true}};vm.createContext(ctx);vm.runInContext(script,ctx);
 assert.throws(()=>ctx.showShipMap({name:'ship',lat:null,lon:2}),/No valid reported position/);
 ctx.showShipMap({name:'ship',lat:12,lon:-45,positionTs:'2026-12-14T00:00:00Z'});assert.equal(markers[0][0],12);assert.equal(markers[0][1],-45);assert(ctx.expanded);
 ctx.showShipMap({name:'ship',lat:12,lon:-45}, {coordinates:[[-45,12],[-44,13]]},{name:'Port',locode:'ZZABC'});assert.equal(lines[0][1][0],13);assert.equal(markers[2][1],-44);assert.equal(bounds[0][0],12);assert(map.bounds);
});
