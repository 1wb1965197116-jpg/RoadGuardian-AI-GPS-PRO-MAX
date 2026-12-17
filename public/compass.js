'use strict';
(()=>{
 const start=document.getElementById('startCompass'),status=document.getElementById('compassStatus'),bearing=document.getElementById('bearing'),rose=document.getElementById('rose'),dial=document.getElementById('dial'),accuracy=document.getElementById('accuracy');
 let listening=false,timer=null,courseTimer=null,course=null,sensorLive=false;const headingValue=document.getElementById('headingValue'),directionValue=document.getElementById('directionValue');
 const dirs=['N','NE','E','SE','S','SW','W','NW'];
 function unavailable(message){clearTimeout(timer);sensorLive=false;if(course){showCourse(message);return;}start.disabled=false;if(headingValue)headingValue.textContent='--';if(directionValue)directionValue.textContent='--';bearing.textContent='Heading unavailable';accuracy.textContent='Heading accuracy unavailable';status.textContent=message;rose.classList.add('unavailable');dial.style.transform='';}
 function showCourse(message){const value=course, degrees=Math.round(value)%360;const direction=dirs[Math.round(value/45)%8];bearing.textContent='Course over ground: '+degrees+'° '+direction;if(headingValue)headingValue.textContent=degrees+'°';if(directionValue)directionValue.textContent=direction;accuracy.textContent='GPS course, not phone heading';status.textContent=message+' GPS course over ground is shown while moving; it is not phone heading.';rose.classList.remove('unavailable');dial.style.transform='rotate('+(-value)+'deg)';}
 window.roadGuardianCompassCourse=function(position){const c=position&&position.coords,age=position&&Date.now()-position.timestamp;clearTimeout(courseTimer);course=null;if(c&&Number.isFinite(position.timestamp)&&age>=0&&age<=10000&&Number.isFinite(c.speed)&&c.speed>=0.5&&Number.isFinite(c.heading)&&c.heading>=0&&c.heading<360){course=c.heading;courseTimer=setTimeout(()=>{course=null;if(!sensorLive)unavailable('GPS course expired. Motion access may be blocked. Check iPhone Settings > Apps > Safari > Motion & Orientation Access, then tap the compass.');},10000);}if(!sensorLive){if(course)showCourse('Phone compass unavailable or waiting.');else unavailable('GPS course unavailable while stopped or without a fresh fix. Motion access may be blocked. Check iPhone Settings > Apps > Safari > Motion & Orientation Access, then tap the compass.');}};
 function onOrientation(event){
  let value=null, reportedAccuracy=null;
  if(typeof event.webkitCompassHeading==='number' && Number.isFinite(event.webkitCompassHeading) && (typeof event.webkitCompassAccuracy!=='number'||event.webkitCompassAccuracy>=0)) {value=event.webkitCompassHeading;if(Number.isFinite(event.webkitCompassAccuracy) && event.webkitCompassAccuracy>=0) reportedAccuracy=event.webkitCompassAccuracy;}
  else if(event.absolute===true && typeof event.alpha==='number' && Number.isFinite(event.alpha)) value=360-event.alpha;
  if(value===null){unavailable('No usable motion data. Motion access may be blocked or the sensor may need calibration. Check iPhone Settings > Apps > Safari > Motion & Orientation Access, then tap the compass.');return;}
  sensorLive=true;value=((value%360)+360)%360;const degrees=Math.round(value)%360;
  bearing.textContent=degrees+'° '+dirs[Math.round(value/45)%8];if(headingValue)headingValue.textContent=degrees+'°';if(directionValue)directionValue.textContent=dirs[Math.round(value/45)%8];accuracy.textContent=reportedAccuracy===null?'Heading accuracy unavailable':'Heading accuracy: ±'+Math.round(reportedAccuracy*10)/10+'°';status.textContent=reportedAccuracy!==null&&reportedAccuracy>30?'Low heading accuracy. Move away from magnetic interference and recalibrate.':'Live phone heading. North reference depends on device sensor.';rose.classList.remove('unavailable');dial.style.transform='rotate('+(-value)+'deg)';
  clearTimeout(timer);timer=setTimeout(()=>unavailable('Sensor stopped updating. Motion access may be blocked or the sensor may be stalled. Check iPhone Settings > Apps > Safari > Motion & Orientation Access, then tap the compass to retry.'),3000);
 }
 async function activate(){
  if(!window.isSecureContext || !window.DeviceOrientationEvent){unavailable('Compass unavailable on this device or connection.');return;}
  if(listening){unavailable('Waiting for compass sensor… tap the compass again if no heading appears.');timer=setTimeout(()=>unavailable('No motion data. Motion access may be blocked or the sensor may be stalled. In iPhone Settings > Apps > Safari, turn on Motion & Orientation Access, then tap the compass again.'),3000);return;}
  try{
   if(typeof DeviceOrientationEvent.requestPermission==='function'){
    const result=await DeviceOrientationEvent.requestPermission();
    if(result!=='granted'){unavailable('Motion access was not granted. Turn on Motion & Orientation Access in iPhone Settings > Apps > Safari, then tap the compass again.');return;}
   }
   listening=true;window.addEventListener('deviceorientation',onOrientation);window.addEventListener('deviceorientationabsolute',onOrientation);
   unavailable('Waiting for compass sensor…');timer=setTimeout(()=>unavailable('No motion data. Motion access may be blocked or the sensor may be stalled. In iPhone Settings > Apps > Safari, turn on Motion & Orientation Access, then tap the compass again.'),3000);
  }catch(e){unavailable('Motion access could not be requested. Check iPhone Settings > Apps > Safari > Motion & Orientation Access, then tap the compass.');}
 }
 start.addEventListener('click',activate);rose.addEventListener('click',activate);rose.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();activate();}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)unavailable('Heading unavailable while this page is hidden.');else if(listening){unavailable('Waiting for compass sensor…');timer=setTimeout(()=>unavailable('Heading unavailable: no compass data received.'),3000);}});
})();
