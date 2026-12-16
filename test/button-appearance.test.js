'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const css = fs.readFileSync('public/styles.css', 'utf8');
test('buttons and app links have a visible accent, fill and touch target', () => {
  const controls = css.slice(css.indexOf('/* Consistent touch-friendly controls'));
  assert.match(controls, /button\{[^}]*min-height:44px/);
  assert.match(controls, /\.sidebar-nav a[^}]*\.external-app-links a[^}]*min-height:44px/);
  assert.match(controls, /border:2px solid #58a6ff/);
  assert.match(controls, /background:#1e4169/);
  assert.match(controls, /color:#eef4ff/);
  assert.match(controls, /:focus-visible[^}]*outline:3px solid #8bd8ff/);
  assert.match(controls, /button:disabled\{opacity:\.6;cursor:not-allowed/);
});
test('shell cache is updated for the new stylesheet', () => {
  assert.match(fs.readFileSync('public/sw.js', 'utf8'), /roadguardian-shell-v65/);
});
