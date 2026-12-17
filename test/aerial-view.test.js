const {test}=require('node:test'),assert=require('node:assert/strict'),{url}=require('../public/aerial-view');
test('satellite URL is centered on the supplied coordinates',()=>assert.equal(url(40.1,-74.2),'https://www.google.com/maps/@?api=1&map_action=map&center=40.1%2C-74.2&zoom=18&basemap=satellite'));
const {good,search}=require('../public/aerial-view.js');
test('rejects wrong railway and preserves fallback place',()=>{
 const q='Monmouth Park, Oceanport, NJ';
 const rail={name:'Monmouth Park',display_name:'Monmouth Park, Oceanport, New Jersey',category:'railway',lat:'40.31',lon:'-74.01'};
 assert.equal(good(q,rail),false);
 assert.equal(search('Wheeling Island Greyhound Racing, Wheeling, WV'),'https://waze.com/ul?q=Wheeling%20Island%20Greyhound%20Racing%2C%20Wheeling%2C%20WV');
 assert.equal(good(q,{...rail,category:'leisure'}),true);
 assert.equal(good(q,{...rail,category:'leisure',display_name:'Monmouth Park, another town'}),false);
});
