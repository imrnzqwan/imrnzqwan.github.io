/* Guided tour. A modal dialog points at the real controls, so keyboard focus and Esc work by themselves. */
(function () {
  'use strict';
  const { el } = window.UI;
  const $ = (id) => document.getElementById(id);
  const SEEN = 'telejaga.tour.v1';
  const SAMPLE = 'Telegram Support: Your account will be deleted within 24 hours. Verify at https://telegram-verify.top/login';
  const nav = (k) => () => document.querySelector(`[data-nav="${k}"]`);

  const STEPS = [
    { view: 'dashboard', at: () => document.querySelector('.hero .ask'), title: 'Paste a message here', text: 'Copy a suspicious message or link from Telegram, paste it, then press Check. Do not click the link yet.' },
    { view: 'messages', at: () => $('verdict'), sample: true, title: 'Read the risk level', text: 'This is a sample result. Suspicious parts are marked in the message, and each number has its reason below.' },
    { view: 'messages', at: () => $('keep'), sample: true, title: 'Save to cases', text: 'Press this button to save. The dashboard counts only the cases you save.' },
    { view: 'dashboard', at: nav('investigate'), title: 'Investigate a domain', text: 'See the domain\'s age, its host and where to report it. This page sends the domain name to outside services, so it only runs when you press Investigate.' },
    { view: 'dashboard', at: nav('files'), title: 'Check a file', text: 'Got a strange APK or "receipt"? Check it here without opening it. The file never leaves your browser.' },
    { view: 'dashboard', at: nav('case-list'), title: 'Manage your cases', text: 'Change the status, find links between scams, and export the list as CSV or STIX.' },
    { view: 'dashboard', at: nav('emergency'), title: 'If you have been hit', text: 'Shared a code, installed an APK or lost money? Press here first for the emergency steps.' },
  ];

  const spot = el('div', { className: 'spot' });
  const count = el('p', { className: 'muted small' }), title = el('h2', { id: 'tour-title' }), text = el('p', { id: 'tour-text' });
  const back = el('button', { type: 'button', textContent: 'Back', onclick: () => go(i - 1) });
  const next = el('button', { type: 'button', className: 'primary', onclick: () => (i === STEPS.length - 1 ? box.close() : go(i + 1)) });
  const skip = el('button', { type: 'button', className: 'plain', textContent: 'Close', onclick: () => box.close() });
  const card = el('div', { className: 'tour-card' }, count, title, text, el('div', { className: 'row' }, next, back, skip));
  const box = el('dialog', { className: 'tour' }, spot, card);
  box.setAttribute('aria-labelledby', 'tour-title');
  box.setAttribute('aria-describedby', 'tour-text');
  document.body.append(box);
  let i = 0, usedSample = false;

  function place() {
    if (!box.open) return;
    const t = STEPS[i].at(), r = t.getBoundingClientRect(), pad = 6, gap = 16;
    const set = (n, o) => { for (const [k, v] of Object.entries(o)) n.style[k] = Math.round(v) + 'px'; };
    set(spot, { left: r.left - pad, top: r.top - pad, width: r.width + pad * 2, height: r.height + pad * 2 });
    const w = card.offsetWidth, h = card.offsetHeight;
    let left = r.left, top = r.bottom + gap;
    if (r.width < 200 && innerWidth > 900 && r.right + gap + w < innerWidth) { left = r.right + gap; top = r.top; } // beside sidebar items
    else if (top + h > innerHeight - 12) top = r.top - h - gap;
    set(card, { left: Math.max(12, Math.min(left, innerWidth - w - 12)), top: Math.max(12, Math.min(top, innerHeight - h - 12)) });
  }
  function go(n) {
    i = n;
    const s = STEPS[i];
    if (s.sample && $('report').hidden) { usedSample = true; $('msg').value = SAMPLE; $('go').click(); }
    count.textContent = `Step ${i + 1} of ${STEPS.length}`;
    title.textContent = s.title; text.textContent = s.text;
    back.hidden = i === 0; skip.hidden = i === STEPS.length - 1;
    next.textContent = i === STEPS.length - 1 ? 'Get started' : 'Next';
    const show = () => {
      if (!box.open) box.showModal();
      s.at().scrollIntoView({ block: 'nearest', inline: 'center' });
      place(); next.focus();
    };
    if (location.hash.slice(1) === s.view) show();
    else { addEventListener('hashchange', () => setTimeout(show), { once: true }); location.hash = s.view; }
  }
  box.addEventListener('close', () => {
    try { localStorage.setItem(SEEN, '1'); } catch { /* it will simply show again */ }
    if (usedSample) { usedSample = false; if ($('msg').value === SAMPLE) $('clear').click(); }
    if (location.hash !== '#dashboard') location.hash = 'dashboard';
    scrollTo(0, 0);
  });
  addEventListener('resize', place);
  addEventListener('scroll', place, { passive: true });

  $('tour-start').onclick = () => go(0);
  let seen = true;
  try { seen = !!localStorage.getItem(SEEN); } catch { /* do not nag when storage is blocked */ }
  if (location.hash === '#tutorial' || (!seen && ['', '#dashboard'].includes(location.hash))) go(0);
})();
