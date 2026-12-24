/* Shared page helpers. Every string goes in as text, never as HTML. */
window.UI = (function () {
  'use strict';
  function el(tag, props, ...kids) {
    const n = Object.assign(document.createElement(tag), props || {});
    n.append(...kids);
    return n;
  }
  function svg(tag, attrs, ...kids) {
    const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs || {})) n.setAttribute(k, v);
    n.append(...kids);
    return n;
  }
  function download(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
    el('a', { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  let timer;
  function toast(text, action, onAction) {
    const box = document.getElementById('toast');
    clearTimeout(timer);
    box.replaceChildren(el('span', { textContent: text }));
    if (action) box.append(el('button', { type: 'button', textContent: action, onclick() { box.hidden = true; onAction(); } }));
    box.hidden = false;
    timer = setTimeout(() => { box.hidden = true; }, action ? 8000 : 4000);
  }
  const uuid = () => crypto.randomUUID();
  // Some privacy modes throw as soon as localStorage is touched.
  let storage = null;
  try { storage = window.localStorage; } catch { /* cases cannot be kept */ }
  const store = window.TeleCases.createStore(storage || { getItem: () => null, setItem() { throw new Error('blocked'); } }, uuid);
  function saveCase(c) {
    try {
      const { updated } = store.add(c);
      dispatchEvent(new Event('telejaga:cases'));
      toast(updated ? 'This case already exists, so its details were updated.' : 'Saved to your cases.', 'View cases', () => { location.href = 'index.html#case-list'; });
    } catch { toast('Your browser blocks storage, so the case could not be saved.'); }
  }
  const LEVEL = { high: 'High', medium: 'Medium', low: 'Low' };
  const STATUS = { new: 'New', reported: 'Reported', resolved: 'Resolved' };
  const badge = (level) => el('span', { className: 'badge ' + level, textContent: LEVEL[level] });
  const full = document.getElementById('full');
  if (document.fullscreenEnabled) {
    full.hidden = false;
    full.onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => toast('Your browser blocked full screen. Try pressing F11.'));
    document.addEventListener('fullscreenchange', () => { full.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen'; });
  }
  return { el, svg, download, toast, uuid, store, saveCase, LEVEL, STATUS, badge };
})();
