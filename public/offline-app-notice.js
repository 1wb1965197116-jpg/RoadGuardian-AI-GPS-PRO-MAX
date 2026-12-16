(()=>{
 const notice=document.getElementById('offlineAppNotice'), mode=document.getElementById('mapModeStatus'), prompt=document.getElementById('offlineMapPrompt'), reason=document.getElementById('offlinePromptReason');if(!notice||!mode||!prompt)return;
 let tiles=null,failed=false,retry=null;
 function render(){const offline=!navigator.onLine,unavailable=offline||failed;mode.textContent=offline?'Offline · Organic Maps recommended':failed?'Live map tiles unavailable · Organic Maps recommended':'Online · live OpenStreetMap';notice.textContent=unavailable?'Tap Organic Maps to open your downloaded maps.':'Organic Maps needs to be installed, with maps downloaded before going offline.';reason.textContent=offline?'You are offline':'Live map tiles unavailable';prompt.hidden=!unavailable;}
 function retryTiles(){if(navigator.onLine&&tiles)tiles.redraw();}
 window.addEventListener('roadguardian-map-ready',e=>{tiles=e.detail;tiles.on('tileerror',()=>{failed=true;render();if(!retry)retry=setInterval(retryTiles,15000);});tiles.on('tileload',()=>{if(navigator.onLine&&failed){failed=false;if(retry){clearInterval(retry);retry=null;}render();}});});
 window.addEventListener('offline',()=>render());window.addEventListener('online',()=>{failed=true;render();retryTiles();});render();
})();
