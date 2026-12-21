'use strict';
(function(root){
 let fix=null, error='Finding location. Please wait.', requested=false;
 const MAX_AGE=60000;
 function display(text){const n=root.document.getElementById('previewLocationStatus');if(n)n.textContent=text;}
 function update(p){const c=p&&p.coords,t=Number(p&&p.timestamp);if(c&&Number.isFinite(c.latitude)&&Number.isFinite(c.longitude)&&Math.abs(c.latitude)<=90&&Math.abs(c.longitude)<=180){const time=Number.isFinite(t)?t:Date.now();if(!fix||time>=fix.time)fix={lat:c.latitude,lon:c.longitude,time};error='Location is ready.';display('Location found. You can test the map buttons.');}}
 function current(){return fix&&Date.now()-fix.time>=0&&Date.now()-fix.time<=MAX_AGE?fix:null;}
 function fail(e){if(e&&e.code===1){fix=null;error='Location denied. In Safari, open Page Menu > Website Settings > Location > Allow. Check iPhone Location Services too.';}else if(!current())error=e&&e.code===3?'Location timed out. Move near a window and tap Try location again.':'Location could not be determined. Check iPhone Location Services, move near a window, then try again.';display(current()?'Location found. You can test the map buttons.':error);}
 function refresh(){if(!root.isSecureContext){error='Location needs HTTPS.';display(error);return;}if(!root.navigator.geolocation){error='This browser cannot access location.';display(error);return;}requested=true;root.navigator.geolocation.getCurrentPosition(update,fail,{enableHighAccuracy:false,maximumAge:30000,timeout:30000});}
 root.roadGuardianPosition={current,refresh,message:()=>error};
 display('Finding location. If Safari asks, choose Allow.');
 root.document.getElementById('previewLocationRetry')?.addEventListener('click',refresh);
 refresh();
 if(root.isSecureContext&&root.navigator.geolocation&&root.navigator.geolocation.watchPosition)root.navigator.geolocation.watchPosition(update,fail,{enableHighAccuracy:false,maximumAge:30000,timeout:60000});
 root.addEventListener('pageshow',()=>{if(requested)refresh();});root.document.addEventListener('visibilitychange',()=>{if(!root.document.hidden)refresh();});
})(window);
