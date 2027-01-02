const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const script=fs.readFileSync('public/app-satellite-home-2.js','utf8');const catalogSource=fs.readFileSync('public/car-catalog.js','utf8');
function boot(saved){
 const store={...(saved||{})}; const storage={getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v};
 function node(){return {value:'',children:[],events:{},appendChild(x){this.children.push(x)},replaceChildren(){this.children=[]},addEventListener(k,fn){this.events[k]=fn}}}
 const select=node(),search=node(),status=node();let icon=null,location=null;let inner={style:{}};const marker={setIcon(x){icon=x},setLatLng(x){location=x},getElement(){return {querySelector(){return inner}}}};
 const ctx={window:{},localStorage:storage,document:{createElement:()=>node()},$:id=>({vehicleStyle:select,vehicleStyleSearch:search,vehicleStyleStatus:status})[id],L:{divIcon:x=>x},marker,current:{lat:40,lon:-74,heading:90},map:{},Number};vm.createContext(ctx);vm.runInContext(catalogSource,ctx);vm.runInContext(script.slice(script.indexOf('const vehicleCatalog='),script.indexOf('function updateMovementTrail()')),ctx);
 return {ctx,store,select,search,status,inner,getIcon:()=>icon,getLocation:()=>location};
}
test('catalog has unique IDs and built-in SVG',()=>{const b=boot();const c=b.ctx.window.roadGuardianCarCatalog;assert.equal(new Set(c.map(x=>x.id)).size,c.length);assert.ok(c.length>=22);assert.ok(c.every(x=>x.name&&x.group&&x.svg.startsWith('<svg')&&!x.svg.includes('http')));});
test('default, selection, GPS position and heading, and reload',()=>{const b=boot();assert.equal(b.select.value,'maserati');b.select.value='pickup';b.select.events.change();assert.equal(b.store.rg_vehicle_style,'pickup');assert.match(b.status.textContent,/Pickup/);assert.deepEqual(Array.from(b.getLocation()),[40,-74]);assert.equal(b.inner.style.transform,'rotate(90deg)');assert.match(b.getIcon().html,/<svg/);let again=boot(b.store);assert.equal(again.select.value,'pickup');assert.match(again.status.textContent,/Pickup/);});
test('search filters groups while preserving selected item',()=>{const b=boot();b.search.value='taxi';b.search.events.input();assert.deepEqual(b.select.children.flatMap(g=>g.children.map(x=>x.value)),['maserati','taxi']);});
