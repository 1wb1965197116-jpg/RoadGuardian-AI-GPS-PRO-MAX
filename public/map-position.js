'use strict';
(function(root){
 let fix=null,error='Location is not ready. Allow location, then tap again.';
 const MAX_AGE=60000;let pending=false;const listeners=new Set();function notify(){listeners.forEach(f=>f(current(),error));}
 function update(p){const c=p&&p.coords,t=p&&p.timestamp;if(Number.isFinite(t)&&c&&Number.isFinite(c.latitude)&&Number.isFinite(c.longitude)&&Math.abs(c.latitude)<=90&&Math.abs(c.longitude)<=180){fix={lat:c.latitude,lon:c.longitude,time:t};error='Location is not ready. Tap again.';}else{fix=null;error='Location unavailable. Enable location, then tap again.';}pending=false;notify();}
 function fail(e){fix=null;error=e&&e.code===1?'Location permission denied. Check location settings.':'Location unavailable. Enable location, then tap again.';pending=false;notify();}
 function refresh(){if(root.document.getElementById('map')){if(typeof root.startGPS==='function')root.startGPS();else fail();return;}if(!root.isSecureContext||!root.navigator.geolocation){fail();return;}if(pending)return;pending=true;root.navigator.geolocation.getCurrentPosition(update,fail,{enableHighAccuracy:true,maximumAge:0,timeout:10000});}
 function current(){return fix&&Date.now()-fix.time>=0&&Date.now()-fix.time<=MAX_AGE?fix:null;}
 root.roadGuardianPosition={current,refresh,accept:update,fail,subscribe:f=>{listeners.add(f);return ()=>listeners.delete(f)},message:()=>error};

 root.addEventListener('pageshow',refresh);root.document.addEventListener('visibilitychange',()=>{if(!root.document.hidden)refresh();});
})(window);
