const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const checks = [
  ['public/plane.html', 'Flight apps', [['Flighty', 'https://flighty.com/']]],
  ['public/train.html', 'Train apps', [['TrainsFYI', 'https://apps.apple.com/us/app/trainsfyi-train-map-tracker/id6741248139']]],
  ['public/index.html', 'Weather apps', [['Global Weather 3D', 'https://globalweather3d.com/'], ['Weather &amp; Radar', 'https://apps.apple.com/us/app/weather-radar/id545993260'], ['NOAA Weather Radar', 'https://apps.apple.com/ge/app/noaa-weather-radar/id486059426']]]
];
for (const [file, section, links] of checks) test(`${section} links open the requested destinations in new tabs`, () => {
  const html = fs.readFileSync(file, 'utf8');
  const group = html.match(new RegExp(`<div class="external-app-links" aria-label="${section}">([^]*?)</div>`));
  assert.ok(group, `missing ${section}`);
  for (const [label, url] of links) {
    assert.ok(group[1].includes(`<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`), `missing ${label}`);
  }
  assert.equal((group[1].match(/<a /g) || []).length, links.length);
});
test('external app links have touch-friendly targets and wrap', () => {
  const css = fs.readFileSync('public/styles.css', 'utf8');
  assert.match(css, /\.external-app-links\{[^}]*flex-wrap:wrap/);
  assert.match(css, /\.external-app-links a\{[^}]*min-height:48px/);
});
