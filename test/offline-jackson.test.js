const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('Jackson download persists road data and can display it without network',async()=>{
 const els=Object.fromEntries(['offlineStatus','offlineDownload','offlineShow','offlineOnline'].map(id=>[id,{textContent:''}]));
 let stored=null,network=true,layers=[],view=null, added=0;
 const data=JSON.parse(fs.readFileSync('public/offline/jackson-roads.json'));
 const response=()=>({ok:true,clone:response,json:async()=>data});
 const cache={match:async()=>stored,put:async(_,r)=>{stored=r}};
 const tile={}; const map={eachLayer:f=>[tile].forEach(f),removeLayer:x=>layers.push(['remove',x]),setView:(...x)=>view=x,getZoom:()=>14,off(){},on(){}};
 function Tile(){};Object.setPrototypeOf(tile,Tile.prototype);tile.addTo=()=>added++;
 const L={TileLayer:Tile,geoJSON:(d,opts)=>({addTo(){layers.push(['roads',d.features.length]);opts.onEachFeature(d.features.find(x=>x.properties.name),{bindTooltip(el){assert(el.textContent);},openTooltip(){},closeTooltip(){}});return this}})};
 const context={document:{getElementById:id=>els[id],createElement:()=>({})},navigator:{onLine:true},caches:{open:async()=>cache},fetch:async()=>{if(!network)throw Error('offline');return response()},window:{L},L,map,console};
 vm.runInNewContext(fs.readFileSync('public/offline-jackson.js','utf8'),context);
 await els.offlineDownload.onclick();assert(stored);assert.match(els.offlineStatus.textContent,/saved/);
 network=false;await els.offlineShow.onclick();assert(layers.some(x=>x[0]==='roads'));assert(view);assert.match(els.offlineStatus.textContent,/directions do not work/);
 els.offlineOnline.onclick();assert.equal(added,1);
});
test('dataset includes named Jackson streets and valid line geometry',()=>{const d=JSON.parse(fs.readFileSync('public/offline/jackson-roads.json'));assert(d.features.length>0);assert(d.features.some(x=>x.properties.name==='Jackson Mills Road'));assert(d.features.every(x=>x.geometry.type==='LineString'&&x.geometry.coordinates.length>=2));});
