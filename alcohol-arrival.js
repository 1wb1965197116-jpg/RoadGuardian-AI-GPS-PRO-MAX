(function(root){
 const eligible=t=>['bar','pub','nightclub','biergarten'].includes(t?.amenity)||t?.shop==='alcohol';
 const message=(name,nj)=>`You may be at ${name || 'a place that sells or serves alcohol'}. Please do not drink and drive. ${nj ? 'In New Jersey, a first DWI offense may mean a fine of 250 to 400 dollars, or 300 to 500 dollars depending on the circumstances, plus court costs and loss of driving privileges. A second offense may mean a fine of 500 to 1,000 dollars plus court costs and loss of driving privileges. Exceptions and different sentencing rules may apply. For either offense, the MVC surcharge is one thousand dollars a year for three years. Verify amounts with the court.' : ''}`;
 function create(o){
  let stop=null,pending=false,lastQuery=0,generation=0;
  function reset(){stop=null;generation++;}
  function valid(p){return p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Number.isFinite(p.accuracy)&&p.accuracy<=25&&Number.isFinite(p.speed)&&p.speed>=0&&p.speed<=0.5;}
  async function update(p,now){
   const trip=o.trip();
   if(!o.active()||!trip||!valid(p)){reset();return;}
   if(!stop||stop.tripId!==trip.id||now<=stop.last||now-stop.last>20000||o.distance(stop.anchor,p)>15){stop={tripId:trip.id,anchor:{lat:p.lat,lon:p.lon},since:now,last:now};generation++;return;}
   stop.last=now;
   if(now-stop.since<45000||pending||now-lastQuery<60000||!o.canSpeak())return;
   pending=true;lastQuery=now;const gen=generation,tripId=trip.id,queryPos={...p};
   const current=()=>gen===generation&&o.active()&&o.trip()?.id===tripId&&o.canSpeak()&&stop&&Date.now()-stop.last<=20000;
   try{
    const places=await o.lookup(queryPos);if(!current())return;
    const exact=await o.reverse(queryPos);if(!current())return;
    const place=places.find(x=>eligible(x.tags)&&x.type===exact?.osm_type&&String(x.id)===String(exact?.osm_id)&&Number.isFinite(x.lat??x.center?.lat)&&Number.isFinite(x.lon??x.center?.lon)&&o.distance(queryPos,{lat:x.lat??x.center.lat,lon:x.lon??x.center.lon})<=60);
    if(!place)return;
    const key=place.type+':'+place.id;if((trip.alcoholWarnings||[]).includes(key))return;
    const warned=trip.alcoholWarnings||[];trip.alcoholWarnings=[...warned,key];
    try{o.persist(trip);}catch(e){trip.alcoholWarnings=warned;return;}
    o.warn(message(place.tags?.name,exact?.address?.state==='New Jersey'&&exact?.address?.country_code==='us'),place);
   }catch(e){}finally{pending=false;}
  }
  return {update,reset};
 }
 const api={create,eligible,message};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RoadGuardianAlcoholArrival=api;
})(typeof window!=='undefined'?window:globalThis);
