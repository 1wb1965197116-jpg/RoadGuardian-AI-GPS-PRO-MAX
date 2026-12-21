'use strict';
(function(root){
 let fix=null,error='Location is not ready. Allow location, then tap again.';
 const MAX_AGE=60000;
 function update(p){const c=p&&p.coords,t=Number(p&&p.timestamp);if(c&&Number.isFinite(c.latitude)&&Number.isFinite(c.longitude)&&Math.abs(c.latitude)<=90&&Math.abs(c.longitude)<=180){fix={lat:c.latitude,lon:c.longitude,time:Number.isFinite(t)?t:Date.now()};error='Location is not ready. Tap again.';}}
 function fail(e){fix=null;error=e&&e.code===1?'Location permission denied. Check location settings.':'Location unavailable. Tap again.';}
 function refresh(){if(!root.isSecureContext||!root.navigator.geolocation){fail();return;}root.navigator.geolocation.getCurrentPosition(update,fail,{enableHighAccuracy:true,maximumAge:0,timeout:10000});}
 function current(){return fix&&Date.now()-fix.time>=0&&Date.now()-fix.time<=MAX_AGE?fix:null;}
 root.roadGuardianPosition={current,refresh,message:()=>error};
 refresh();if(root.navigator.geolocation&&root.navigator.geolocation.watchPosition)root.navigator.geolocation.watchPosition(update,fail,{enableHighAccuracy:true,maximumAge:0,timeout:20000});
 root.addEventListener('pageshow',refresh);root.document.addEventListener('visibilitychange',()=>{if(!root.document.hidden)refresh();});
})(window);
