(function (root) {
  'use strict';
  // Only displayed result areas in the currently open section are read.
  const selectors = ['.aianswer', '.comparison-summary', '[id$="Results"]', '[id$="Result"]', '[id$="Summary"]', '#sellerQueue', '#buyerBoard', '#acquisitionOpportunityQueue', '#dealRiskBoard'];
  function getCurrentResults(view) {
    if (!view) return '';
    const candidates = Array.from(view.querySelectorAll(selectors.join(',')));
    return candidates.filter(el => {
      if (el.closest('[hidden], .hidden') || !el.getClientRects().length || el.classList.contains('empty')) return false;
      return !candidates.some(parent => parent !== el && parent.contains(el) && parent.getClientRects().length && !parent.closest('[hidden], .hidden'));
    }).map(el => el.innerText.trim()).filter(Boolean).join('. ');
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = {getCurrentResults};
  if (!root.document) return;
  const read = root.document.getElementById('voiceReadCurrent');
  const stop = root.document.getElementById('voiceStopCurrent');
  const status = root.document.getElementById('voiceControlStatus');
  // Providers are deliberately browser-only. A future paid provider must be
  // implemented explicitly before VOICE_PROVIDER can enable it; no keys or calls here.
  let provider = 'browser';
  fetch('/api/voice-config').then(r => r.ok ? r.json() : null).then(config => {
    if (config && config.provider !== 'browser') status.textContent = 'Using free browser voice';
  }).catch(() => {});
  read.addEventListener('click', () => {
    const text = getCurrentResults(root.document.querySelector('.view.active'));
    if (!text) { status.textContent = 'No results to read yet'; return; }
    if (provider !== 'browser' || !('speechSynthesis' in root) || !('SpeechSynthesisUtterance' in root)) {
      status.textContent = 'Voice is unavailable in this browser'; return;
    }
    root.speechSynthesis.cancel();
    const utterance = new root.SpeechSynthesisUtterance(text);
    utterance.rate = 0.96;
    utterance.onend = () => { status.textContent = ''; };
    utterance.onerror = () => { status.textContent = 'Voice could not play'; };
    status.textContent = 'Reading results';
    root.speechSynthesis.speak(utterance);
  });
  stop.addEventListener('click', () => {
    if ('speechSynthesis' in root) root.speechSynthesis.cancel();
    status.textContent = 'Stopped';
  });
})(typeof window !== 'undefined' ? window : globalThis);
