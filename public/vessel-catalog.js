'use strict';
(() => {
 const root=document.getElementById('vesselCategories'), status=document.getElementById('catalogStatus');
 const shipName=document.getElementById('shipName'), cruiseShip=document.getElementById('cruiseShip'); 
 let pending=null;
 const confirm=document.createElement('div');confirm.className='vessel-confirm';confirm.hidden=true;root.before(confirm);
 const question=add('p',confirm,'');question.setAttribute('role','status');
 const yes=add('button',confirm,'Yes, this is the boat');yes.type='button';
 const cancel=add('button',confirm,'Cancel');cancel.type='button';
 const result=add('p',confirm,'');result.setAttribute('role','status');
 yes.addEventListener('click',()=>{if(!pending)return;const v=pending;pending=null;yes.hidden=true;cancel.hidden=true;question.textContent='Selected '+v[0]+'.';const link=add('a',result,'Tap to search Waze for '+v[0]+' marina or dock');link.href='https://waze.com/ul?q='+encodeURIComponent(v[0]+' marina dock');link.target='_blank';link.rel='noopener noreferrer';add('p',result,'Choose a matching place in Waze. This is not a verified slip or pickup point; confirm the location before navigating.');});
 cancel.addEventListener('click',()=>{pending=null;confirm.hidden=true;result.replaceChildren();});
 function add(tag,parent,text){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;parent.append(el);return el;}
 function makeCategory(category,index){
  const box=add('details',root);add('summary',box,category.type+' ('+category.vessels.length+')');
  box.addEventListener('toggle',()=>{
   if(!box.open||box.dataset.built)return;
   box.dataset.built='yes';
   const id='vessel-filter-'+index, selectId='vessel-select-'+index;
   const label=add('label',box,'Filter '+category.type+' names');label.htmlFor=id;
   const filter=add('input',box);filter.id=id;filter.type='search';filter.placeholder='Type part of a name';filter.autocomplete='off';
   const count=add('p',box,'');count.setAttribute('aria-live','polite');
   const selectLabel=add('label',box,'Select a ship');selectLabel.htmlFor=selectId;
   const select=add('select',box);select.id=selectId;select.size=6;
   const help=add('p',box,'Tap a name, then confirm to search Waze. Confirm the pickup location before navigating.');help.className='vessel-selection';
   function render(){
    const term=filter.value.trim().toLocaleLowerCase();select.replaceChildren();
    let n=0;const fragment=document.createDocumentFragment();
    category.vessels.forEach((v,i)=>{if(term&&!v[0].toLocaleLowerCase().includes(term))return;const opt=document.createElement('option');opt.value=String(i);opt.textContent=v[0]+(v[1]?' | IMO '+v[1]:'')+(v[2]?' | MMSI '+v[2]:'');fragment.append(opt);n++;});
    select.append(fragment);select.selectedIndex=-1;count.textContent=n+' matching records';
   }
   filter.addEventListener('input',render);
   select.addEventListener('change',()=>{if(select.selectedIndex<0)return;const v=category.vessels[Number(select.value)];if(!v)return;shipName.value=v[0];cruiseShip.value=v[0];shipName.dispatchEvent(new Event('input',{bubbles:true}));cruiseShip.dispatchEvent(new Event('input',{bubbles:true}));pending=v;result.replaceChildren();yes.hidden=false;cancel.hidden=false;question.textContent='Is this the right boat: '+v[0]+'?';confirm.hidden=false;help.textContent='Selected '+v[0]+'. Confirm above to search Waze.';confirm.scrollIntoView({behavior:'smooth',block:'center'});});
   render();
  });
 }
 fetch('/marine-vessels-2015.json').then(r=>{if(!r.ok)throw Error('Download failed');return r.json();}).then(categories=>{
  let total=0;categories.forEach((c,i)=>{if(c.vessels.length){makeCategory(c,i);total+=c.vessels.length;}});
  status.textContent=total.toLocaleString()+' historical vessel records across '+categories.length+' categories. Open a category to see its names.';
 }).catch(()=>{status.textContent='Could not load the historical ship list. Check your connection and reload; you can still type a ship name below.';});
})();
