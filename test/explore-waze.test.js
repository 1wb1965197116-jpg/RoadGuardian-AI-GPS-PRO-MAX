'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { searchUrl } = require('../public/explore-waze');
test('Waze search uses HTTPS, URL encoding and nearby intent', () => {
  assert.equal(searchUrl('  gas stations  '), 'https://waze.com/ul?q=gas%20stations%20near%20me&utm_source=roadguardian');
  assert.equal(new URL(searchUrl('coffee & bagels')).searchParams.get('q'), 'coffee & bagels near me');
  assert.equal(searchUrl('  '), '');
});
test('Explore contains requested categories, custom and speech controls', () => {
  const html = fs.readFileSync('public/index.html', 'utf8');
  assert.ok(html.includes('href="#explore">Explore'));
  const panel = html.slice(html.indexOf('id="explore"'), html.indexOf('<h2>Nearby stops</h2>'));
  for (const term of ['gas stations', 'restaurants', 'shopping malls', 'police stations', 'hospitals', 'parks', 'restrooms']) assert.ok(panel.includes('data-waze-search="' + term + '"'));
  for (const id of ['exploreWazeInput', 'exploreWazeMic', 'exploreWazeGo']) assert.ok(panel.includes('id="' + id + '"'));
  assert.ok(html.includes('/explore-waze.js?v=1'));
});
test('category and custom clicks hand off the expected URLs and speech fills the input', () => {
  const vm = require('node:vm');
  const handlers = {};
  function el(id) { return { id, value:'', dataset:{}, addEventListener(type, cb){handlers[id+':'+type]=cb;}, focus(){}, hidden:false }; }
  const input=el('input'), status=el('status'), mic=el('mic'), go=el('go'), gas=el('gas'); gas.dataset.wazeSearch='gas stations';
  const elements={exploreWazeInput:input,exploreWazeStatus:status,exploreWazeMic:mic,exploreWazeGo:go};
  const opened=[]; let speech;
  function Recognition(){speech=this; this.start=()=>{};}
  const window={document:{getElementById:id=>elements[id],querySelectorAll:()=>[gas]},open:(...args)=>opened.push(args),SpeechRecognition:Recognition};
  vm.runInNewContext(fs.readFileSync('public/explore-waze.js','utf8'),{window,encodeURIComponent});
  handlers['gas:click'](); assert.equal(opened[0][0],searchUrl('gas stations'));
  input.value='coffee & bagels'; handlers['go:click'](); assert.equal(opened[1][0],searchUrl('coffee & bagels'));
  input.value='  '; handlers['go:click'](); assert.equal(opened.length,2);
  handlers['mic:click'](); speech.onresult({results:[[{transcript:'parks'}]]}); assert.equal(input.value,'parks');
});
