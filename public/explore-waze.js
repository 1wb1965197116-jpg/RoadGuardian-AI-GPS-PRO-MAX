(function (root) {
  'use strict';
  function searchUrl(value) {
    const query = String(value || '').trim();
    return query ? 'https://waze.com/ul?q=' + encodeURIComponent(query + ' near me') + '&utm_source=roadguardian' : '';
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { searchUrl };
  if (!root.document) return;
  const doc = root.document;
  const input = doc.getElementById('exploreWazeInput');
  const status = doc.getElementById('exploreWazeStatus');
  const mic = doc.getElementById('exploreWazeMic');
  function openSearch(value) {
    const url = searchUrl(value);
    if (!url) { status.textContent = 'Enter or dictate a place first.'; input.focus(); return; }
    root.open(url, '_blank', 'noopener,noreferrer');
    status.textContent = 'Choose a result in Waze for directions. Location access may be needed for nearby results.';
  }
  doc.querySelectorAll('[data-waze-search]').forEach(button => button.addEventListener('click', () => openSearch(button.dataset.wazeSearch)));
  doc.getElementById('exploreWazeGo').addEventListener('click', () => openSearch(input.value));
  input.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); openSearch(input.value); } });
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
