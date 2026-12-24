/* Dashboard, case list and view switching. Every figure is counted from saved cases. */
(function () {
  'use strict';
  const { el, svg, store, STATUS, LEVEL, badge, toast, download, uuid } = window.UI;
  const { campaigns, attack, toCsv, toStix, extractIocs } = window.TeleCases;
  const $ = (id) => document.getElementById(id);
  const DAY = 864e5;
  const globe = window.TeleGlobe.mount($('globe'));
  const when = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

  /* ---------- views ---------- */
  const VIEWS = ['dashboard', 'messages', 'files', 'case-list', 'ioc', 'practice', 'emergency'];
  history.scrollRestoration = 'manual'; // views share one page, so an old scroll position means nothing
  let first = true;
  function route() {
    const id = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'dashboard';
    document.querySelectorAll('.view').forEach((v) => { v.hidden = v.id !== 'v-' + id; });
    document.querySelectorAll('[data-nav]').forEach((a) => { if (a.dataset.nav === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $('filters').hidden = id !== 'dashboard' && id !== 'case-list';
    if (id === 'dashboard' || id === 'case-list') render();
    scrollTo(0, 0);
    if (!first) { const h = $('v-' + id).querySelector('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
    first = false;
  }
  addEventListener('hashchange', route);

  /* ---------- filters ---------- */
  function filtered() {
    const days = Number($('f-time').value), level = $('f-level').value, q = $('f-text').value.trim().toLowerCase().replace(/\[\.\]/g, '.');
    return store.list().filter((c) => (!days || c.created > Date.now() - days * DAY) && (!level || c.level === level)
      && (!q || [c.title.replace(/\[\.\]/g, '.'), ...c.hosts, ...c.ips, ...c.usernames, ...c.phones, ...c.hashes, c.registrar, c.owner].join(' ').toLowerCase().includes(q)));
  }
  ['f-time', 'f-level', 'f-text'].forEach((id) => $(id).addEventListener('input', () => render()));

  /* ---------- charts ---------- */
  function bars(node, cases, label) {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(start); d.setDate(d.getDate() - 13 + i); return { from: +d, n: 0 }; });
    cases.forEach((c) => { for (let i = 13; i >= 0; i--) if (c.created >= days[i].from) { days[i].n++; break; } });
    const max = Math.max(1, ...days.map((d) => d.n));
    const s = svg('svg', { viewBox: '0 0 210 58', role: 'img', 'aria-label': `${label}: ${days.reduce((a, d) => a + d.n, 0)} in 14 days` });
    days.forEach((d, i) => {
      const h = d.n ? Math.max(5, (d.n / max) * 52) : 2;
      s.append(svg('rect', { x: i * 15 + 2, y: 56 - h, width: 11, height: h, rx: 2, class: d.n ? 'bar' : 'bar none' }, svg('title', {}, `${when(d.from)}: ${d.n} case${d.n === 1 ? '' : 's'}`)));
    });
    node.replaceChildren(s);
  }

  const ROW = { high: 28, medium: 78, low: 128 };
  function sequence(cases) {
    const W = Math.max(320, $('seq').clientWidth || 640), L = 84, R = W - 14;
    const s = svg('svg', { viewBox: `0 0 ${W} 178`, role: 'img', 'aria-label': 'Cases by time and risk level. Full details are on the Cases page.' });
    const oldest = cases.length ? Math.min(...cases.map((c) => c.created)) : 0;
    const now = Date.now(), from = Math.min(oldest || now, now - 6 * DAY), ticks = W < 480 ? 2 : 4;
    const x = (t) => L + 16 + ((t - from) / (now - from)) * (R - L - 32);
    for (const [k, y] of Object.entries(ROW)) s.append(svg('text', { x: 0, y: y + 4, class: 'tick' }, LEVEL[k]), svg('line', { x1: L, x2: R, y1: y, y2: y, class: 'rule' }));
    for (let i = 0; i <= ticks; i++) {
      const t = from + ((now - from) * i) / ticks;
      s.append(svg('line', { x1: x(t), x2: x(t), y1: 8, y2: 146, class: 'rule' }), svg('text', { x: x(t), y: 170, class: 'tick', 'text-anchor': i === 0 ? 'start' : i === ticks ? 'end' : 'middle' }, when(t)));
    }
    cases.forEach((c) => {
      const px = x(c.created), y = ROW[c.level];
      s.append(svg('g', { class: 'mark ' + c.level }, svg('title', {}, `${when(c.created)}: ${c.title}`),
        svg('rect', { x: px - 12, y: y - 14, width: 24, height: 28, class: 'hit' }), svg('rect', { x: px - 9, y: y - 2.5, width: 18, height: 5, rx: 2.5 })));
    });
    $('seq').replaceChildren(s);
  }

  function gauge(open, total) {
    const s = svg('svg', { viewBox: '0 0 220 118', role: 'img', 'aria-label': `${open} of ${total} cases unresolved` });
    const N = 36, on = total ? Math.round((open / total) * N) : 0;
    for (let i = 0; i < N; i++) {
      const a = Math.PI - (Math.PI * i) / (N - 1), c = Math.cos(a), d = Math.sin(a);
      s.append(svg('line', { x1: 110 + c * 82, y1: 108 - d * 82, x2: 110 + c * 98, y2: 108 - d * 98, class: i < on ? 'seg on' : 'seg' }));
    }
    s.append(svg('text', { x: 110, y: 86, class: 'big', 'text-anchor': 'middle' }, String(open)), svg('text', { x: 110, y: 107, class: 'tick', 'text-anchor': 'middle' }, `unresolved of ${total}`));
    $('gauge').replaceChildren(s);
  }

  function meters(node, entries, empty) {
    const max = Math.max(1, ...entries.map((e) => e.n));
    node.replaceChildren(...(entries.length ? entries.map((e) => {
      const fill = el('i'); fill.style.setProperty('--v', (e.n / max) * 100 + '%');
      return el('li', {}, el('span', { textContent: e.label }), el('b', { textContent: e.n }), el('div', { className: 'meter' }, fill));
    }) : [el('li', { className: 'muted', textContent: empty })]));
  }
  function top(items, n) {
    const m = new Map();
    items.forEach(([key, label]) => { const e = m.get(key) || { label, n: 0 }; e.n++; m.set(key, e); });
    return [...m.values()].sort((a, b) => b.n - a.n).slice(0, n);
  }

  /* ---------- dashboard ---------- */
  function render() {
    const all = store.list(), cases = filtered(), high = cases.filter((c) => c.level === 'high');
    $('demo-bar').hidden = !all.some((c) => c.demo);
    $('start').hidden = all.length > 0;
    if (!$('v-dashboard').hidden) {
      const week = (list) => list.filter((c) => c.created > Date.now() - 7 * DAY).length;
      const kpi = (id, list) => { $(id).textContent = list.length; $(id + '-w').textContent = week(list) ? `+${week(list)} this week` : ''; };
      kpi('k-all', cases); kpi('k-high', high); kpi('k-dom', cases.filter((c) => c.kind === 'domain')); kpi('k-rep', cases.filter((c) => c.status !== 'new'));
      bars($('b-all'), cases, 'All cases'); bars($('b-high'), high, 'High risk');
      sequence(cases);
      gauge(cases.filter((c) => c.status !== 'resolved').length, cases.length);
      for (const k of ['high', 'medium', 'low']) $('l-' + k).textContent = cases.filter((c) => c.level === k).length;
      $('l-done').textContent = cases.filter((c) => c.status === 'resolved').length;
      meters($('m-signs'), top(cases.flatMap((c) => c.signals.map((s) => [s.id, s.title])), 6), 'No signs yet.');
      meters($('m-attack'), top(cases.flatMap((c) => attack(c.signals).map((t) => [t.id, `${t.id} ${t.name}`])), 6), 'No techniques yet.');
      const lands = top(cases.filter((c) => c.country).map((c) => [c.country, c.country]), 12);
      globe.setPoints(lands.map((c) => ({ code: c.label, n: c.n, high: cases.some((x) => x.country === c.label && x.level === 'high') })));
      $('globe-note').textContent = lands.length ? `Hosting countries: ${lands.map((c) => c.label).join(', ')}. Not the attacker's location.` : 'Hosting countries appear here after you investigate a domain and save the case.';
      const recent = cases.slice(0, 5);
      $('recent').replaceChildren(...(recent.length ? recent.map((c) => el('li', {}, badge(c.level), el('span', { className: 'clip', textContent: c.title }), el('time', { textContent: when(c.created) })))
        : [el('li', { className: 'muted', textContent: all.length ? 'No cases match the filters.' : 'No cases yet. Check a message, then press "Save to cases".' })]));
    }
    // Campaigns always use every case: a filter must not hide a connection.
    const groups = campaigns(all);
    [$('camp'), $('camp-all')].forEach((node, i) => node.replaceChildren(...(groups.length ? (i ? groups : groups.slice(0, 3)).map(groupCard)
      : [el('p', { className: 'muted', textContent: 'No links found. They appear when two cases share a domain, IP, username, phone number or file.' })])));
    if (!$('v-case-list').hidden) list(cases, all.length);
  }
  function groupCard(g) {
    return el('div', { className: 'group' }, el('h3', { textContent: `${g.cases.length} ${g.strong ? 'linked cases' : 'possibly linked cases'}` }),
      el('ul', {}, ...g.reasons.slice(0, 4).map((r) => el('li', {}, r.type + ': ', el('code', { textContent: r.value.replace(/\./g, '[.]').slice(0, 80) })))),
      el('p', { className: 'muted clip', textContent: g.cases.map((c) => c.title).join(' · ') }));
  }

  /* ---------- case list ---------- */
  function list(cases, total) {
    $('case-count').textContent = `${cases.length} of ${total} cases`;
    $('exp-csv').disabled = $('exp-stix').disabled = $('wipe').disabled = !total;
    $('cases').replaceChildren(...(cases.length ? cases.map(caseRow) : [el('p', { className: 'muted', textContent: total ? 'No cases match the filters.' : 'No cases yet. Check a message, file or domain, then save it.' })]));
  }
  const open = new Set();
  function caseRow(c) {
    const facts = el('dl', { className: 'facts' });
    const fact = (k, v) => { const got = [].concat(v).filter(Boolean); if (got.length) facts.append(el('dt', { textContent: k }), el('dd', {}, ...got.map((x) => el('div', { textContent: x })))); };
    const safe = (l) => l.map((x) => x.replace(/\./g, '[.]'));
    fact('Message', c.text); fact('Signs', c.signals.map((s) => s.title)); fact('MITRE ATT&CK', attack(c.signals).map((t) => `${t.id} ${t.name}`));
    fact('Domain', safe(c.hosts)); fact('IP', safe(c.ips)); fact('Hosting', c.owner && `${c.owner}${c.asn ? ', AS' + c.asn : ''}`); fact('Registrar', c.registrar);
    fact('Abuse contact', c.abuse); fact('Username', c.usernames); fact('Phone', c.phones); fact('SHA-256', c.hashes);
    const status = el('select', { onchange() { store.setStatus(c.id, status.value); render(); toast('Status updated.'); } }, ...Object.entries(STATUS).map(([value, textContent]) => el('option', { value, textContent })));
    status.value = c.status;
    status.setAttribute('aria-label', 'Case status: ' + c.title);
    const remove = el('button', { type: 'button', textContent: 'Delete', onclick() { const old = store.remove(c.id); render(); toast('Case deleted.', 'Undo', () => { store.restore(old); render(); }); } });
    const actions = el('div', { className: 'row' });
    if (c.kind === 'message' && c.hosts[0] && !c.demo) actions.append(el('a', { className: 'btn', href: 'investigate.html#d=' + encodeURIComponent(c.hosts[0]), textContent: 'Investigate domain' }));
    actions.append(remove);
    const d = el('details', { open: open.has(c.id), ontoggle() { if (d.open) open.add(c.id); else open.delete(c.id); } },
      el('summary', {}, badge(c.level), el('span', { className: 'clip', textContent: c.title }), el('time', { textContent: when(c.created) })), facts, actions);
    return el('div', { className: 'case' }, d, status);
  }

  $('exp-csv').onclick = () => { download('telejaga-ioc.csv', toCsv(filtered()), 'text/csv'); toast('CSV saved to your Downloads folder.'); };
  $('exp-stix').onclick = () => {
    const b = toStix(filtered(), uuid);
    if (!b.objects.length) return toast('There are no risky domains, IPs, usernames or hashes to export.');
    download('telejaga-stix.json', JSON.stringify(b, null, 2), 'application/json');
    toast(`${b.objects.length} STIX 2.1 indicator(s) saved.`);
  };
  $('wipe').onclick = () => { if (confirm('Delete every case in this browser? This cannot be undone.')) { store.clear(); render(); } };
  $('demo-clear').onclick = () => { store.clear(); render(); };
  $('demo-load').onclick = () => { try { store.loadDemo(); render(); } catch { toast('Your browser blocks storage.'); } };

  /* ---------- hero bar ---------- */
  const send = () => { const t = $('quick').value.trim(); if (!t) return $('quick').focus(); $('msg').value = t; $('quick').value = ''; location.hash = 'messages'; $('go').click(); };
  $('quick-go').onclick = send;
  $('quick').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } };

  /* ---------- toolkit ---------- */
  let found = [];
  $('ioc-go').onclick = () => {
    found = extractIocs($('ioc-in').value);
    $('ioc-copy').hidden = !found.length;
    $('ioc-out').replaceChildren(...(found.length ? found.map((g) => el('div', { className: 'ioc' }, el('h3', { textContent: `${g.type} (${g.values.length})` }), ...g.values.map((v) => el('code', { textContent: shown(g.type, v) }))))
      : [el('p', { className: 'muted', textContent: 'No indicators found in this text.' })]));
  };
  const shown = (type, v) => (['URL', 'Domain', 'IP', 'Email'].includes(type) ? window.TeleJaga.defang(v) : v);
  $('ioc-copy').onclick = async () => {
    try { await navigator.clipboard.writeText(found.flatMap((g) => g.values.map((v) => `${g.type}\t${shown(g.type, v)}`)).join('\n')); toast('List copied.'); } catch { toast('Your browser blocked copying.'); }
  };

  addEventListener('storage', () => render()); // another tab saved a case
  addEventListener('telejaga:cases', () => render());
  addEventListener('resize', () => { if (!$('v-dashboard').hidden) sequence(filtered()); });
  route();
})();
