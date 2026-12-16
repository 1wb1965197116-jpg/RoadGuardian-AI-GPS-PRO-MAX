'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
test('sidebar has a touch-sized Find my car App Store link opening a new tab', () => {
  const html = fs.readFileSync('public/index.html', 'utf8');
  const nav = html.match(/<nav id="sidebarNav"[^>]*>([\s\S]*?)<\/nav>/);
  assert.ok(nav);
  const link = '<a href="https://apps.apple.com/us/app/find-my-car-parking-location/id1556987076?l=en-US" target="_blank" rel="noopener noreferrer" style="min-height:44px">Find my car</a>';
  assert.ok(nav[1].includes(link));
  assert.equal(nav[1].split(link).length - 1, 1);
});
