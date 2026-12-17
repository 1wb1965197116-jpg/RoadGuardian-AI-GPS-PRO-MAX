const {test}=require('node:test'),assert=require('node:assert/strict'),{url}=require('../public/aerial-view');
test('satellite URL is centered on the supplied coordinates',()=>assert.equal(url(40.1,-74.2),'https://www.google.com/maps/@?api=1&map_action=map&center=40.1%2C-74.2&zoom=18&basemap=satellite'));
