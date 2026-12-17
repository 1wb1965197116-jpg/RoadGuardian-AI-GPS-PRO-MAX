'use strict';
(function(root){
 function attach(map,street){
  const sat=L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,maxNativeZoom:16,attribution:'USDA, USGS The National Map: Orthoimagery'});
  const layers=root.RoadGuardianMapLayers.install(map,street,sat,localStorage);
  const label=document.createElement('label'),select=document.createElement('select');label.textContent='Switch map ';select.setAttribute('aria-label','Switch map');
  for(const [v,t] of [['street','Street'],['satellite','Satellite (USGS)']]){const o=document.createElement('option');o.value=v;o.textContent=t;select.appendChild(o);}
  try{select.value=localStorage.getItem('roadguardian-map-style')==='satellite'?'satellite':'street';}catch(_){}
  select.addEventListener('change',()=>layers.apply(select.value));label.appendChild(select);map.getContainer().before(label);
 }
 root.RoadGuardianSwitchMap={attach};
})(window);
