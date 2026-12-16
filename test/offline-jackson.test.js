const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const data=JSON.parse(fs.readFileSync('public/offline/jackson-roads.json'));
function setup(initial=false,connected=true){
 const els=Object.fromEntries(['offlineStatus','offlineDownload','offlineMode','offlineRegion','offlineMapSection','jacksonControls','offlineRegionAvailability','openOfflineRegions','closeOfflineRegions','offlineAppNotice'].map(id=>[id,{textContent:'',checked:false}]));
 els.offlineRegion.value='jackson';els.offlineRegion.focus=()=>{};els.openOfflineRegions.focus=()=>{};
 const events={}, state={stored:initial?response():null,network:connected,layers:[],added:0};
 function response(){return {ok:true,clone:response,json:async()=>data};}
 const cache={match:async()=>state.stored,put:async(_,r)=>{state.stored=r}};
 function Tile(){};const tile=new Tile();tile.addTo=()=>state.added++;
 const map={eachLayer:f=>f(tile),removeLayer:x=>state.layers.push(['remove',x]),setView(){},getZoom:()=>14,off(){},on(){}};
 const L={TileLayer:Tile,geoJSON:(d,opts)=>({addTo(){state.layers.push(['roads',d.features.length]);opts.onEachFeature(d.features.find(x=>x.properties.name),{bindTooltip(el){assert(el.textContent);},openTooltip(){},closeTooltip(){}});return this}})};
 const nav={onLine:connected};const win={L,addEventListener:(e,f)=>{const old=events[e];events[e]=()=>{if(old)old();f();}}};
 const context={document:{getElementById:id=>els[id],createElement:()=>({})},navigator:nav,caches:{open:async()=>cache},fetch:async()=>{if(!state.network)throw Error('offline');return response()},window:win,L,map,console};
 vm.runInNewContext(fs.readFileSync('public/offline-jackson.js','utf8'),context);
 return {els,events,state,nav};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('download and manual mode work even while online',async()=>{const {els,state}=setup();await tick();await els.offlineDownload.onclick();assert(state.stored);els.offlineMode.checked=true;els.offlineMode.onchange();await tick();assert(state.layers.some(x=>x[0]==='roads'));assert.match(els.offlineStatus.textContent,/directions do not work/);els.offlineMode.checked=false;els.offlineMode.onchange();assert.equal(state.added,1);});
test('offline event prompts Organic Maps rather than switching to Jackson',async()=>{const {els,events,state,nav}=setup(true);await tick();nav.onLine=false;events.offline();await tick();assert.match(els.offlineAppNotice.textContent,/Tap Organic Maps/);assert(!state.layers.some(x=>x[0]==='roads'));nav.onLine=true;events.online();assert.match(els.offlineAppNotice.textContent,/installed/);});
test('offline launch prompts Organic Maps whether or not Jackson data was saved',async()=>{for(const saved of [true,false]){const a=setup(saved,false);await tick();assert(!a.els.offlineMode.checked);assert.match(a.els.offlineAppNotice.textContent,/Tap Organic Maps/);}});
test('manual mode stays on after network reconnect',async()=>{const {els,events}=setup(true);await tick();els.offlineMode.checked=true;els.offlineMode.onchange();await tick();events.online();assert(els.offlineMode.checked);});
test('dataset includes named Jackson streets and valid line geometry',()=>{assert(data.features.length>0);assert(data.features.some(x=>x.properties.name==='Jackson Mills Road'));assert(data.features.every(x=>x.geometry.type==='LineString'&&x.geometry.coordinates.length>=2));});
