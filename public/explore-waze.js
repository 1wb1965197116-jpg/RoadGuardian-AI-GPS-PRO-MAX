(function (root) {
  'use strict';
  function searchUrl(value) {
    const query = String(value || '').trim();
    return query ? 'https://waze.com/ul?q=' + encodeURIComponent(query) + '&utm_source=roadguardian' : '';
  }
  const tags = {'gas stations':['amenity','fuel'],'restaurants':['amenity','restaurant'],'shopping malls':['shop','mall'],'police stations':['amenity','police'],'hospitals':['amenity','hospital'],'parks':['leisure','park'],'restrooms':['amenity','toilets'],'coffee shops':['amenity','cafe'],'fire stations':['amenity','fire_station'],'tire shops':['shop','tyres'],'car rentals':['amenity','car_rental'],'urgent care':['amenity','clinic'],'medical clinic':['amenity','clinic'],'atms':['amenity','atm'],'banks':['amenity','bank'],'post offices':['amenity','post_office'],'public libraries':['amenity','library'],'casinos':['amenity','casino'],'movie theaters':['amenity','cinema'],'museums':['tourism','museum'],'zoos':['tourism','zoo'],'aquariums':['tourism','aquarium'],'hotels':['tourism','hotel'],'motels':['tourism','motel'],'campgrounds':['tourism','camp_site'],'supermarkets':['shop','supermarket'],'convenience stores':['shop','convenience'],'fast food':['amenity','fast_food'],'bakeries':['shop','bakery'],'weigh stations':['amenity','weighbridge'],'recycling centers':['amenity','recycling'],'schools':['amenity','school'],'colleges':['amenity','college'],'universities':['amenity','university'],'daycare center':['amenity','kindergarten'],'public laundromats':['shop','laundry'],'airports':['aeroway','aerodrome'],'train stations':['railway','station'],'bus stations':['amenity','bus_station'],'ferry terminals':['amenity','ferry_terminal'],'waterfalls':['waterway','waterfall'],'dog parks':['leisure','dog_park'],'dump stations':['amenity','sanitary_dump_station']};
  Object.assign(tags, {
    'electric vehicle charging':['amenity','charging_station'], 'auto repair shops':['shop','car_repair'], 'auto parts stores':['shop','car_parts'], 'car washes':['amenity','car_wash'], 'automotive dealerships':['shop','car'],
    'grocery stores':['shop','supermarket'], 'clothing stores':['shop','clothes'], 'shoe stores':['shop','shoes'], 'electronics stores':['shop','electronics'], 'furniture stores':['shop','furniture'], 'hardware stores':['shop','hardware'], 'home improvement stores':['shop','doityourself'], 'appliance stores':['shop','appliance'], 'phone stores':['shop','mobile_phone'], 'computer stores':['shop','computer'], 'jewelry stores':['shop','jewelry'], 'liquor stores':['shop','alcohol'], 'department stores':['shop','department_store'],
    'ice cream shops':['amenity','ice_cream'], 'rv parks':['tourism','caravan_site'], 'guest houses':['tourism','guest_house'], 'courthouses':['amenity','courthouse'], 'city halls':['amenity','townhall'], 'embassies':['diplomatic','embassy'], 'consulates':['diplomatic','consulate'],
    'playgrounds':['leisure','playground'], 'bowling alleys':['leisure','bowling_alley'], 'sports stadiums':['leisure','stadium'], 'golf courses':['leisure','golf_course'], 'amusement parks':['tourism','theme_park'], 'water parks':['leisure','water_park'], 'marinas':['leisure','marina'], 'swimming pools':['leisure','swimming_pool'], 'beaches':['natural','beach'],
    'public parking lots':['amenity','parking'], 'parking garages':['parking','multi-storey'], 'boat launches':['leisure','slipway'], 'subway stations':['station','subway'], 'light rail stations':['station','light_rail'],
    'mountains':['natural','peak'], 'forests':['landuse','forest'], 'islands':['place','island'], 'wetlands':['natural','wetland'], 'dams':['waterway','dam'], 'caves':['natural','cave_entrance'], 'scenic viewpoints':['tourism','viewpoint'], 'toll booths':['barrier','toll_booth'], 'public showers':['amenity','shower'], 'drinking water stations':['amenity','drinking_water'], 'public shelters':['amenity','shelter']
  });
  Object.assign(tags, {
    'diesel stations':['fuel:diesel','yes'], 'hydrogen fueling stations':['fuel:hydrogen','yes'], 'towing services':['shop','car_repair'],
    'oil change shops':['service:vehicle:oil_change','yes'], 'tire installation':['service:vehicle:tyres','yes'], 'vehicle inspection stations':['amenity','vehicle_inspection'],
    'pharmacies':['amenity','pharmacy'], 'fire departments':['amenity','fire_station'], 'ambulance stations':['emergency','ambulance_station'],
    'emergency shelters':['social_facility','shelter'], 'disaster evacuation shelters':['emergency','disaster_response'],
    'pizza shops':['cuisine','pizza'], 'caribbean restaurants':['cuisine','caribbean'], 'jamaican restaurants':['cuisine','jamaican'], 'chinese restaurants':['cuisine','chinese'], 'indian restaurants':['cuisine','indian'], 'italian restaurants':['cuisine','italian'], 'mexican restaurants':['cuisine','mexican'], 'seafood restaurants':['cuisine','seafood'], 'steakhouses':['cuisine','steak_house'], 'cafes':['amenity','cafe'],
    'discount stores':['shop','discount'], 'wholesale stores':['shop','wholesale'], 'farmers markets':['amenity','marketplace'], 'storage facilities':['shop','storage_rental'],
    'resorts':['tourism','resort'], 'bed and breakfasts':['tourism','guest_house'], 'cabins':['tourism','wilderness_hut'], 'credit unions':['amenity','bank'], 'currency exchange':['amenity','bureau_de_change'],
    'tax offices':['office','tax'], 'immigration offices':['office','immigration'], 'public utility offices':['office','utility'],
    'national parks':['boundary','national_park'], 'state parks':['leisure','nature_reserve'], 'concert venues':['amenity','arts_centre'],
    'taxi stands':['amenity','taxi'], 'shipping ports':['landuse','port'], 'farms':['landuse','farmyard'], 'apartment complexes':['building','apartments'], 'mobile home parks':['landuse','residential'],
    'electricians':['craft','electrician'], 'plumbers':['craft','plumber'], 'roofers':['craft','roofer'], 'painters':['craft','painter'], 'general contractors':['craft','builder'],
    'tunnels':['tunnel','yes'], 'bridges':['man_made','bridge'], 'roundabouts':['junction','roundabout'], 'ferry connections':['route','ferry'], 'railroad crossings':['railway','level_crossing'],
    'public wi-fi':['internet_access','wlan'], 'recycling centers':['amenity','recycling'], 'charging outlets':['amenity','charging_station']
  });
  // Never silently substitute an imprecise broad facility for a specialized request.
  for (const name of ['towing services','disaster evacuation shelters','credit unions','state parks','concert venues','mobile home parks','charging outlets','urgent care','light rail stations','subway stations','pizza shops','caribbean restaurants','jamaican restaurants','chinese restaurants','indian restaurants','italian restaurants','mexican restaurants','seafood restaurants','steakhouses','national parks','ferry connections','tunnels','bridges','bed and breakfasts','general contractors']) delete tags[name];
  function routeUrl(lat,lon){return 'https://waze.com/ul?ll='+encodeURIComponent(lat+','+lon)+'&navigate=yes';}
  function nearest(elements,lat,lon){const r=Math.PI/180;return elements.map(e=>{const p=e.center||e;if(!Number.isFinite(p.lat)||!Number.isFinite(p.lon))return null;const d=Math.sin((p.lat-lat)*r/2)**2+Math.cos(lat*r)*Math.cos(p.lat*r)*Math.sin((p.lon-lon)*r/2)**2;return {lat:p.lat,lon:p.lon,d};}).filter(Boolean).sort((a,b)=>a.d-b.d)[0];}
  function normalize(s){return s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().split(/\s+/).map(w=>w.endsWith('s')&&w.length>3?w.slice(0,-1):w);}
  function matchPhrase(text,groups){const words=normalize(text);let best=null;for(const [group,phrases] of Object.entries(groups)){for(const phrase of phrases){const tokens=normalize(phrase);if(tokens.every(t=>words.includes(t)) && (!best || tokens.length>best.tokens.length))best={group,phrase,tokens};}}return best;}
  if (typeof module !== 'undefined' && module.exports) module.exports = { searchUrl, routeUrl, nearest, matchPhrase, tags };
  if (!root.document) return;
  const doc = root.document;
  const input = doc.getElementById('exploreWazeInput');
  const status = doc.getElementById('exploreWazeStatus');
  const mic = doc.getElementById('exploreWazeMic');
  function openSearch(value) {
    const url = searchUrl(value);
    if (!url) { status.textContent = 'Enter or dictate a place first.'; input.focus(); return; }
    root.open(url, '_blank', 'noopener,noreferrer');
    const match=matchPhrase(value, root.exploreCategories || {}); status.textContent=(match ? 'Recognized ' + match.phrase + '. ' : '') + 'Waze search, not a route. Choose a result; requested filters are not verified.';
  }
  async function openNearby(phrase, streetResult) {
    const tag = tags[phrase.toLowerCase()];
    if(streetResult && (!tag || !root.navigator.geolocation)){streetResult.textContent='Cannot determine a nearby place. Choose a specific place.';return;} if (!tag || !root.navigator.geolocation) { status.textContent = 'No mapped category or location available. Opening Waze search, not a route.'; root.open(searchUrl(phrase + ' near me'), '_blank', 'noopener,noreferrer'); return; }
    const tab = streetResult ? null : root.open('', '_blank');
    if (!tab && !streetResult) { status.textContent = 'Popup blocked. Allow popups and try again.'; return; }
    if(tab) try { tab.opener = null; } catch (_) {}
    status.textContent = 'Finding a nearby mapped place within 25 km. Please wait.';
    try {
      const pos = await new Promise((resolve,reject) => root.navigator.geolocation.getCurrentPosition(resolve,reject,{timeout:6000,maximumAge:60000}));
      const lat=pos.coords.latitude, lon=pos.coords.longitude;
      if (!Number.isFinite(lat)||!Number.isFinite(lon)) throw new Error('Invalid position');
      async function attempt(url, parse) {
        const controller=new AbortController(), timer=root.setTimeout(()=>controller.abort(),3000);
        try {const response=await root.fetch(url,{signal:controller.signal});if(!response.ok)return null;return parse(await response.json());} catch (_) {return null;} finally {root.clearTimeout(timer);}
      }
      const maxDistance=25000;
      const distance=(p)=>{const r=Math.PI/180,a=Math.sin((p.lat-lat)*r/2)**2+Math.cos(lat*r)*Math.cos(p.lat*r)*Math.sin((p.lon-lon)*r/2)**2;return 12742000*Math.asin(Math.min(1,Math.sqrt(a)));};
      const photon='https://photon.komoot.io/api/?q='+encodeURIComponent(phrase)+'&lat='+lat+'&lon='+lon+'&limit=20';
      let place=await attempt(photon, data=>{
        const items=(data.features||[]).filter(f=>f.properties && f.properties.osm_key===tag[0] && f.properties.osm_value===tag[1] && f.geometry && Array.isArray(f.geometry.coordinates)).map(f=>({lat:f.geometry.coordinates[1],lon:f.geometry.coordinates[0]}));
        const p=nearest(items,lat,lon);return p && distance(p)<=maxDistance ? p : null;
      });
      if(!place){const query='[out:json][timeout:3];nwr["'+tag[0]+'"="'+tag[1]+'"](around:25000,'+lat+','+lon+');out center;';
        place=await attempt('https://overpass.private.coffee/api/interpreter?data='+encodeURIComponent(query),data=>nearest(data.elements||[],lat,lon));}
      if(!place)throw new Error('No match');
      if(streetResult){streetResult.replaceChildren();const link=doc.createElement('a');link.href='https://www.google.com/maps/@?api=1&map_action=pano&viewpoint='+encodeURIComponent(place.lat+','+place.lon);link.textContent='Open Street View for nearby '+phrase;link.target='_blank';link.rel='noopener noreferrer';streetResult.append(link);}else tab.location.href=routeUrl(place.lat,place.lon);
      status.textContent='Opening Waze navigation to a nearby mapped match. Check the destination before driving; results may not be complete.';
    } catch (_) {if(streetResult){streetResult.textContent='Could not find a nearby match. Check location access and internet.';}else{tab.location.href=searchUrl(phrase+' near me');status.textContent='Location or lookup failed. Opening Waze search, not a route.';}}
  }
  doc.querySelectorAll('[data-waze-search]').forEach(button => {button.addEventListener('click', () => openNearby(button.dataset.wazeSearch));const sv=doc.createElement('button'),result=doc.createElement('span');sv.type='button';sv.textContent='Street View';sv.setAttribute('aria-label','Street View for nearby '+button.dataset.wazeSearch);sv.onclick=()=>openNearby(button.dataset.wazeSearch,result);button.insertAdjacentElement('afterend',sv);sv.insertAdjacentElement('afterend',result);});
  doc.querySelectorAll('[data-track-select]').forEach(select => select.addEventListener('change', () => { const value=select.value; if (!value) return; if(value === 'nearby') openNearby(select.dataset.trackSelect); else openSearch(value); select.value=''; }));
  function runText() { const text=input.value.trim(); if(!text){openSearch(text);return;} const match=matchPhrase(text, root.exploreCategories || {}); const words=normalize(text); const onlyCategory=match && words.length===match.tokens.length; if(onlyCategory) openNearby(match.phrase); else openSearch(text); }
  doc.getElementById('exploreWazeGo').addEventListener('click', runText);
  input.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); runText(); } });

  const categoryRoot = doc.getElementById('exploreCategories');
  if (categoryRoot && root.exploreCategories) {
    Object.entries(root.exploreCategories).forEach(([name, phrases], index) => {
      const details = doc.createElement('details');
      const summary = doc.createElement('summary'); summary.textContent = name; details.appendChild(summary);
      const label = doc.createElement('label'); label.textContent = 'Choose a ' + name + ' phrase'; label.htmlFor = 'exploreCategory' + index; details.appendChild(label);
      const select = doc.createElement('select'); select.id = label.htmlFor;
      const placeholder = doc.createElement('option'); placeholder.value = ''; placeholder.textContent = 'Choose a phrase'; select.appendChild(placeholder);
      phrases.forEach(phrase => { const option = doc.createElement('option'); option.value = phrase; option.textContent = phrase; select.appendChild(option); });
      details.appendChild(select);
      const button = doc.createElement('button'); button.type = 'button'; button.textContent = 'Find nearby in Waze';
      button.addEventListener('click', () => { if (!select.value) { status.textContent = 'Choose a phrase first.'; select.focus(); return; } openNearby(select.value); });
      details.appendChild(button);const sv=doc.createElement('button'),result=doc.createElement('span');sv.type='button';sv.textContent='Street View';sv.onclick=()=>{if(!select.value){result.textContent='Choose a phrase first.';return;}openNearby(select.value,result);};details.appendChild(sv);details.appendChild(result);categoryRoot.appendChild(details);
    });
  }
  const aiButton=doc.getElementById('exploreGroq'), aiStatus=doc.getElementById('exploreGroqStatus');
  if(aiButton && aiStatus){
    function token(){try{return root.sessionStorage.getItem('rg_ai_admin_token')||root.localStorage.getItem('rg_ai_admin_token')||'';}catch{return '';}}
    let generation=0;async function refresh(){const serial=++generation;const t=token();if(!t){aiButton.disabled=true;aiStatus.textContent='Sentence understanding off. Admin access required. Regular search still works.';return;}try{const r=await root.fetch('/api/explore/interpret/status',{headers:{'x-roadguardian-admin-token':t}});const d=await r.json();if(serial!==generation)return;aiButton.disabled=!r.ok||!d.configured;aiStatus.textContent=r.status===401?'Sentence understanding off. RoadGuardian admin access was not accepted. Regular search still works.':r.status===503?'Sentence understanding off. RoadGuardian admin access is not configured on the server. Regular search still works.':!r.ok?'Sentence understanding status unavailable. Regular search still works.':!d.configured?'Sentence understanding off. Groq is not configured on the server. Regular search still works.':'Sentence understanding ready. This button sends your sentence to Groq; review its suggestion before searching.';}catch{if(serial!==generation)return;aiButton.disabled=true;aiStatus.textContent='Sentence understanding status unavailable. Regular search still works.';}}
    aiButton.addEventListener('click',async()=>{const text=input.value.trim();if(!text){aiStatus.textContent='Enter or dictate a sentence first.';return;}aiButton.disabled=true;aiStatus.textContent='Asking Groq for a search suggestion…';try{const r=await root.fetch('/api/explore/interpret',{method:'POST',headers:{'content-type':'application/json','x-roadguardian-admin-token':token()},body:JSON.stringify({text})});const d=await r.json();if(!r.ok||!d.ok||!d.search)throw Error();if(input.value.trim()!==text){aiStatus.textContent='Input changed. Try again if you want a suggestion.';return;}aiStatus.textContent='Groq suggested: '+d.search+'. Your original text is unchanged. Review all conditions; locations and conditions are not verified.';}catch{aiStatus.textContent='Sentence understanding unavailable. Your original text is unchanged; use regular search.';}finally{await refresh();}});
    refresh();const admin=doc.getElementById('aiAdminToken');if(admin){admin.addEventListener('change',refresh);admin.addEventListener('input',()=>{clearTimeout(admin._exploreTimer);admin._exploreTimer=setTimeout(refresh,400);});}root.addEventListener('storage',refresh);doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)refresh();});
  }
  const Recognition = root.SpeechRecognition || root.webkitSpeechRecognition;
  if (!Recognition) { mic.hidden = true; status.textContent = 'Type a place or use your keyboard microphone. Choose a result in Waze for directions.'; return; }
  mic.addEventListener('click', () => {
    const recognition = new Recognition();
    recognition.lang = 'en-US'; recognition.interimResults = false;
    recognition.onresult = event => { input.value = event.results[0][0].transcript; status.textContent = 'Place heard. Tap Search in Waze, then choose a result for directions.'; };
    recognition.onerror = () => { status.textContent = 'Speech was not available. Type a place or use your keyboard microphone.'; };
    try { recognition.start(); status.textContent = 'Listening for a place…'; } catch (_) { status.textContent = 'Speech was not available. Type a place or use your keyboard microphone.'; }
  });
})(typeof window === 'undefined' ? globalThis : window);
