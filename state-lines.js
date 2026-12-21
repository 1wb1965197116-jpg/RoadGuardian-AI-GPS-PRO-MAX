/* U.S. Census Bureau 2024 1:5,000,000 generalized state boundaries; approximate. */
(function(root){
 const MILE=1609.344;
 function distance(a,b){const r=Math.PI/180,dy=(b.lat-a.lat)*r,dx=(b.lon-a.lon)*r,la=a.lat*r,lb=b.lat*r;return 12742000*Math.asin(Math.min(1,Math.sqrt(Math.sin(dy/2)**2+Math.cos(la)*Math.cos(lb)*Math.sin(dx/2)**2)));}
 function ringContains(r,p){let yes=false;for(let i=0,j=r.length-1;i<r.length;j=i++){let a=r[i],b=r[j];if((a[1]>p.lat)!==(b[1]>p.lat)&&p.lon<(b[0]-a[0])*(p.lat-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;}
 function stateAt(data,p){for(const s of data){const b=s.bbox;if(p.lon<b[0]||p.lon>b[2]||p.lat<b[1]||p.lat>b[3])continue;const polygons=s.geometry.type==='Polygon'?[s.geometry.coordinates]:s.geometry.coordinates;for(const poly of polygons)if(ringContains(poly[0],p)&&!poly.slice(1).some(r=>ringContains(r,p)))return s.name;}return null;}
 function lerp(a,b,t){return {lat:a.lat+(b.lat-a.lat)*t,lon:a.lon+(b.lon-a.lon)*t};}
 function nextCrossing(data,route,pos,state){
  if(!state||route.length<2)return null;
  let best=Infinity,start=0,startT=0;
  for(let i=0;i<route.length-1;i++){let a=route[i],b=route[i+1],scale=Math.cos(pos.lat*Math.PI/180),dx=(b.lon-a.lon)*scale,dy=b.lat-a.lat,den=dx*dx+dy*dy,t=den?Math.max(0,Math.min(1,((pos.lon-a.lon)*scale*dx+(pos.lat-a.lat)*dy)/den)):0;let d=distance(pos,lerp(a,b,t));if(d<best){best=d;start=i;startT=t;}}
  if(best>250)return null;
  let total=0,prev=lerp(route[start],route[start+1],startT);
  if(stateAt(data,prev)!==state)return null;
  for(let i=start;i<route.length-1;i++){
   const end=route[i+1],len=distance(prev,end),n=Math.max(1,Math.ceil(len/500));let last=prev;
   for(let k=1;k<=n;k++){const p=lerp(prev,end,k/n),s=stateAt(data,p);if(s&&s!==state){let lo=last,hi=p;for(let j=0;j<15;j++){let mid=lerp(lo,hi,.5);if(stateAt(data,mid)===state)lo=mid;else hi=mid;}return {state:s,miles:(total+distance(last,hi))/MILE};}total+=distance(last,p);last=p;}
   prev=end;
  }return null;
 }
 function create(options){let data=null,load=null,current=null,candidate=null,count=0,route=[],lastNotice='',stage='',lastRouteCheck=0,cached=null,pendingEntry=null;
  function ensure(){if(!load)load=options.load().then(x=>data=x).catch(()=>{load=null;options.status('State boundaries unavailable. Connect to the internet and try again.');});return load;}
  function setRoute(points){route=points||[];cached=null;lastRouteCheck=0;lastNotice='';stage='';}
  function reset(){current=null;candidate=null;count=0;pendingEntry=null;setRoute([]);options.status('Enable GPS to see state-line updates.');}
  function update(p,now){if(!data){ensure();return;}if(!Number.isFinite(p.lat)||!Number.isFinite(p.lon)||!Number.isFinite(p.accuracy)||p.accuracy>100){options.status('Waiting for an accurate GPS fix for state lines.');return;}let found=stateAt(data,p);if(!found){options.status('Current state could not be determined from this GPS position.');return;}
   if(!current){current=found;}else if(found!==current){if(candidate===found)count++;else{candidate=found;count=1;}if(count>=2){current=found;candidate=null;count=0;lastRouteCheck=0;lastNotice='';stage='';pendingEntry='You have entered '+current+'.';}}else{candidate=null;count=0;}
   if(found!==current){options.status('Confirming state crossing near '+found+'.');return;}
   if(pendingEntry&&options.announce(pendingEntry))pendingEntry=null;
   if(!route.length){options.status('Current state: '+current+'. Set a RoadGuardian driving route to see distance to the next state line.');return;}
   if(!lastRouteCheck||now-lastRouteCheck>10000){cached=nextCrossing(data,route,p,current);lastRouteCheck=now;}
   if(!cached){options.status('Current state: '+current+'. Next state line not available on this route or position is off route.');return;}
   let miles=cached.miles,rounded=miles<1?(Math.round(miles*10)/10).toFixed(1):String(Math.round(miles));options.status('Current state: '+current+'. About '+rounded+' miles along your route to '+cached.state+'.');
   let newStage=miles<=1?'1':miles<=10?'10':miles<=50?'50':'far',key=current+':'+cached.state+':'+newStage;
   if(!pendingEntry&&key!==lastNotice&&(newStage!==stage||!lastNotice)){if(options.announce('About '+rounded+' miles along your route to the '+cached.state+' state line.')){lastNotice=key;stage=newStage;}}
  }
  ensure();return {update,setRoute,reset};
 }
 const api={stateAt,nextCrossing,create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RoadGuardianStateLines=api;
})(typeof window!=='undefined'?window:globalThis);
