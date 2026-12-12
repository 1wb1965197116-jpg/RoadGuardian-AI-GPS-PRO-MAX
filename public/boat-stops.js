'use strict';
// Based on driving Parking memory: prior movement, fresh accurate fixes, sustained stop.
(function(root){
 function detector(){let moving=false,stillSince=null,last=null;return function(p,now,fixTime=now){if(!p||!Number.isFinite(p.accuracy)||p.accuracy>50||!Number.isFinite(p.speed)||!Number.isFinite(fixTime)||Math.abs(now-fixTime)>10000||(last!==null&&now-last>30000)){moving=false;stillSince=null;last=now;return null;}last=now;const mph=p.speed*2.236936;if(mph>=5){moving=true;stillSince=null;return null;}if(!moving)return null;if(mph>2){stillSince=null;return null;}if(stillSince===null){stillSince=now;return null;}if(now-stillSince<120000)return null;moving=false;stillSince=null;return {lat:p.lat,lon:p.lon,time:new Date(now).toISOString(),accuracy:p.accuracy,automatic:true};};}
 if(typeof module!=='undefined')module.exports={detector};else root.boatStopDetector=detector;
})(typeof window==='undefined'?globalThis:window);
