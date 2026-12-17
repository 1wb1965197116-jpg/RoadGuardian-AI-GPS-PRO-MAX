'use strict';
(()=>{
 const start=document.getElementById('startCompass'),status=document.getElementById('compassStatus'),bearing=document.getElementById('bearing'),rose=document.getElementById('rose'),dial=document.getElementById('dial'),accuracy=document.getElementById('accuracy');
 let listening=false,timer=null;const headingValue=document.getElementById('headingValue'),directionValue=document.getElementById('directionValue');
 const dirs=['N','NE','E','SE','S','SW','W','NW'];
 function unavailable(message){clearTimeout(timer);if(headingValue)headingValue.textContent='--';if(directionValue)directionValue.textContent='--';bearing.textContent='Heading unavailable';accuracy.textContent='Heading accuracy unavailable';status.textContent=message;rose.classList.add('unavailable');dial.style.transform='';}
 function onOrientation(event){
  let value=null, reportedAccuracy=null;
  if(typeof event.webkitCompassHeading==='number' && Number.isFinite(event.webkitCompassHeading) && (typeof event.webkitCompassAccuracy!=='number'||event.webkitCompassAccuracy>=0)) {value=event.webkitCompassHeading;if(Number.isFinite(event.webkitCompassAccuracy) && event.webkitCompassAccuracy>=0) reportedAccuracy=event.webkitCompassAccuracy;}
  else if(event.absolute===true && typeof event.alpha==='number' && Number.isFinite(event.alpha)) value=360-event.alpha;
  if(value===null){unavailable('Heading unavailable. Check motion permission and compass calibration.');return;}
  value=((value%360)+360)%360;const degrees=Math.round(value)%360;
  bearing.textContent=degrees+'° '+dirs[Math.round(value/45)%8];if(headingValue)headingValue.textContent=degrees+'°';if(directionValue)directionValue.textContent=dirs[Math.round(value/45)%8];accuracy.textContent=reportedAccuracy===null?'Heading accuracy unavailable':'Heading accuracy: ±'+Math.round(reportedAccuracy*10)/10+'°';status.textContent=reportedAccuracy!==null&&reportedAccuracy>30?'Low heading accuracy. Move away from magnetic interference and recalibrate.':'Live phone heading. North reference depends on device sensor.';rose.classList.remove('unavailable');dial.style.transform='rotate('+(-value)+'deg)';
  clearTimeout(timer);timer=setTimeout(()=>unavailable('Heading unavailable: sensor stopped updating. Keep this page visible.'),3000);
 }
 start.addEventListener('click',async()=>{
  if(!window.isSecureContext || !window.DeviceOrientationEvent){unavailable('Compass unavailable on this device or connection.');return;}
  if(listening)return;
  try{
   if(typeof DeviceOrientationEvent.requestPermission==='function'){
    const result=await DeviceOrientationEvent.requestPermission();
    if(result!=='granted'){unavailable('Compass permission was not granted. Check Safari motion and orientation access.');return;}
   }
   listening=true;window.addEventListener('deviceorientation',onOrientation);window.addEventListener('deviceorientationabsolute',onOrientation);
   start.disabled=true;unavailable('Waiting for compass sensor…');timer=setTimeout(()=>unavailable('Heading unavailable: no compass data received. Check Safari motion access and calibration.'),3000);
  }catch(e){unavailable('Compass permission could not be requested. Check Safari motion and orientation access.');}
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden)unavailable('Heading unavailable while this page is hidden.');else if(listening){unavailable('Waiting for compass sensor…');timer=setTimeout(()=>unavailable('Heading unavailable: no compass data received.'),3000);}});
})();
