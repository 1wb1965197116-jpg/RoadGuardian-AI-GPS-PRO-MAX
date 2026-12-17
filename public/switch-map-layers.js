'use strict';
// Only replace the registered base layer. Radar, tracks, pins and routes stay intact.
(function(root){
 function install(map, street, satellite, storage){
  const key='roadguardian-map-style';
  let current=street;
  function apply(style){
   if(style!=='street'&&style!=='satellite')return false;
   const next=style==='street'?street:satellite;
   if(next!==current){if(map.hasLayer(current))map.removeLayer(current);next.addTo(map);if(next.bringToBack)next.bringToBack();current=next;}
   try{storage.setItem(key,style);}catch(_){}
   return true;
  }
  let saved='street';try{saved=storage.getItem(key)||saved;}catch(_){}
  apply(saved);
  return {apply};
 }
 if(typeof module!=='undefined')module.exports={install};
 root.RoadGuardianMapLayers={install};
})(typeof window!=='undefined'?window:globalThis);
