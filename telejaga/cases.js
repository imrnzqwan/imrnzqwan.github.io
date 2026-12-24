/* Case file: storage, campaign correlation, ATT&CK mapping, indicator extraction and exports.
   Cases stay in this browser's localStorage. */
(function (root, factory) {
  const engine = typeof module === 'object' && module.exports ? require('./engine.js') : root.TeleJaga;
  const api = factory(engine);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TeleCases = api;
})(typeof self !== 'undefined' ? self : this, function (engine) {
  'use strict';
  const KEY = 'telejaga.cases.v1';
  const DAY = 864e5;

  // signal id -> MITRE ATT&CK technique
  const LINK = ['T1566.002', 'Spearphishing Link'];
  const DOMAIN = ['T1583.001', 'Acquire Infrastructure: Domains'];
  const MONEY = ['T1657', 'Financial Theft'];
  const ATTACK = {
    'ask-code': ['T1111', 'Multi-Factor Authentication Interception'], 'login-link': ['T1528', 'Steal Application Access Token'],
    'app-file': ['T1204.002', 'User Execution: Malicious File'], download: ['T1204.002', 'User Execution: Malicious File'],
    'personal-data': ['T1598', 'Phishing for Information'], 'fake-staff': ['T1656', 'Impersonation'],
    'lure-link': LINK, 'photo-bait': LINK, vote: LINK, 'free-gift': LINK, 'account-threat': LINK, shortener: LINK, userinfo: LINK,
    'telegram-lookalike': DOMAIN, 'brand-lookalike': DOMAIN, 'gov-lookalike': DOMAIN, punycode: DOMAIN, 'new-domain': DOMAIN,
    'open-hosting': ['T1583.006', 'Acquire Infrastructure: Web Services'],
    homoglyph: ['T1036', 'Masquerading'], 'hidden-chars': ['T1027', 'Obfuscated Files or Information'],
    borrow: MONEY, deposit: MONEY, invest: MONEY, 'job-offer': MONEY, 'money-owed': MONEY, prize: MONEY,
    'approve-login': ['T1621', 'Multi-Factor Authentication Request Generation'], 'qr-scan': LINK, 'personal-link': LINK,
    'new-number': ['T1656', 'Impersonation'], 'verify-request': ['T1598', 'Phishing for Information'],
  };
  function attack(signals) {
    const out = new Map();
    signals.forEach((s) => { const t = ATTACK[s.id]; if (t) out.set(t[0], t[1]); });
    return [...out].map(([id, name]) => ({ id, name }));
  }

  const blank = () => ({ status: 'new', signals: [], hosts: [], ips: [], ns: [], registrar: '', registered: null, asn: '', owner: '',
    country: '', abuse: [], usernames: [], phones: [], hashes: [], text: '' });

  function safeText(text, links) {
    let out = text;
    [...links].sort((a, b) => b.start - a.start).forEach((l) => { out = out.slice(0, l.start) + engine.defang(l.raw) + out.slice(l.end); });
    return out;
  }
  function fromMessage(text, r) {
    const hosts = [...new Set(r.links.filter((l) => !l.official && l.url.protocol !== 'tg:').map((l) => l.host))];
    return { ...blank(), kind: 'message', level: r.level, title: safeText(text, r.links).replace(/\s+/g, ' ').slice(0, 90),
      signals: r.findings.map((f) => ({ id: f.id, title: f.title })), hosts, usernames: r.usernames, phones: r.phones, text: safeText(text, r.links).slice(0, 4000) };
  }
  function fromInvestigation(r, notes) {
    const n = r.networks[0] || {}, reg = r.target.platform ? null : r.registration;
    const signals = notes.some((x) => x.level === 'high') ? [{ id: 'new-domain', title: 'Newly registered domain' }] : [];
    return { ...blank(), kind: 'domain', level: ['high', 'medium', 'low'].find((l) => notes.some((x) => x.level === l)) || 'low',
      title: engine.defang(r.target.host), signals, hosts: r.target.isIp ? [] : [r.target.host], ips: r.ips, ns: r.ns,
      registrar: (reg && reg.registrar) || '', registered: (reg && reg.created) || null, asn: n.asn || '', owner: n.owner || '',
      country: n.country || (/, ([A-Z]{2})$/.exec(n.owner || '') || [])[1] || '',
      abuse: [...new Set([reg && reg.registrarAbuse, ...r.networks.map((x) => x.abuse)].filter(Boolean))] };
  }
  function fromFile(name, r, hash, apk) {
    return { ...blank(), kind: 'file', level: r.level, title: name.slice(0, 90), hashes: [hash],
      signals: [...(r.type === 'apk' || r.type === 'exe' || r.hasProgram ? [{ id: 'app-file', title: 'App file sent through a chat' }] : []),
        ...((apk && apk.risky) || []).filter((p) => p.level === 'high').map((p) => ({ id: 'perm-' + p.name, title: p.why }))] };
  }

  /** Cases saved by the first, Malay version used other status and kind names. */
  const OLD = { baru: 'new', dilaporkan: 'reported', selesai: 'resolved', mesej: 'message', fail: 'file' };
  function upgrade(c) {
    if (!OLD[c.status]) return { ...blank(), ...c };
    if (c.demo) return { ...(demo().find((d) => d.id === c.id) || { ...blank(), ...c }), created: c.created, status: OLD[c.status] };
    const TITLE = { 'new-domain': 'Newly registered domain', 'app-file': 'App file sent through a chat' };
    const signals = c.text ? engine.analyze(c.text).findings.map((f) => ({ id: f.id, title: f.title })) : (c.signals || []).map((s) => ({ ...s, title: TITLE[s.id] || s.title }));
    return { ...blank(), ...c, signals, status: OLD[c.status], kind: OLD[c.kind] || c.kind };
  }

  function createStore(storage, uuid) {
    const list = () => {
      try { const v = JSON.parse(storage.getItem(KEY) || '[]'); return Array.isArray(v) ? v.filter((c) => c && c.id).map(upgrade) : []; }
      catch { return []; }
    };
    const write = (cases) => storage.setItem(KEY, JSON.stringify(cases));
    return {
      list,
      /** Saving the same domain or file again updates its case. Real data replaces the demo data. */
      add(c, now = Date.now()) {
        const all = list().filter((x) => !x.demo);
        const same = (x) => x.kind === c.kind && (c.kind === 'domain' ? x.title === c.title : c.kind === 'file' ? x.hashes[0] === c.hashes[0] : x.text === c.text);
        const old = all.find(same);
        const saved = old ? { ...old, ...c, status: old.status } : { ...c, id: uuid(), created: now };
        write(old ? all.map((x) => (x === old ? saved : x)) : [saved, ...all]);
        return { saved, updated: !!old };
      },
      setStatus(id, status) { write(list().map((c) => (c.id === id ? { ...c, status } : c))); },
      remove(id) { const all = list(); write(all.filter((c) => c.id !== id)); return all.find((c) => c.id === id); },
      restore(c) { write([c, ...list()].sort((a, b) => b.created - a.created)); },
      clear() { write([]); },
      loadDemo() { write(demo()); },
    };
  }

  /* ---------- campaigns ---------- */
  const CDN = new Set(['13335', '20940', '54113', '16625']); // thousands of unrelated sites share these addresses
  const SHARED_NS = /cloudflare|google|akam|awsdns|azure-dns|domaincontrol|registrar-servers|dns-parking|hostinger|nsone|vercel|wixdns/i;
  const GENERIC_HOSTS = new Set([...engine.SHORTENERS, ...engine.OPEN_PUBLISHING]);

  /** Group cases that share an indicator. Shared CDNs, shorteners and big DNS providers do not count. */
  function campaigns(cases) {
    const parent = new Map(cases.map((c) => [c.id, c.id]));
    const find = (x) => { while (parent.get(x) !== x) x = parent.get(x); return x; };
    const links = [];
    const seen = new Map();
    const tie = (c, type, value, strong) => {
      const k = type + '|' + value;
      if (seen.has(k)) { parent.set(find(c.id), find(seen.get(k))); links.push({ id: c.id, type, value, strong }); } else seen.set(k, c.id);
    };
    for (const c of cases) {
      new Set(c.hosts.filter((h) => !GENERIC_HOSTS.has(h))).forEach((h) => tie(c, 'Same domain', h, true));
      if (!CDN.has(c.asn)) new Set(c.ips).forEach((ip) => tie(c, 'Same IP', ip, true));
      new Set(c.usernames.map((u) => u.toLowerCase())).forEach((u) => tie(c, 'Same username', u, true));
      new Set(c.phones.map((p) => p.replace(/\D/g, '').replace(/^60?/, '0').replace(/^0+/, '0'))).forEach((p) => tie(c, 'Same number', p, true));
      c.hashes.forEach((h) => tie(c, 'Same file', h, true));
      const ns = c.ns.map((n) => n.toLowerCase()).filter((n) => !SHARED_NS.test(n)).sort();
      if (ns.length) tie(c, 'Same nameserver', ns.join(', '), false);
    }
    const dated = cases.filter((c) => c.registrar && c.registered).sort((a, b) => a.registered - b.registered);
    for (let i = 1; i < dated.length; i++) {
      const a = dated[i - 1], b = dated[i];
      if (a.registrar === b.registrar && b.registered - a.registered <= 3 * DAY && a.hosts[0] !== b.hosts[0]) {
        parent.set(find(b.id), find(a.id));
        links.push({ id: b.id, type: 'Registered close together at the same registrar', value: a.registrar, strong: false });
      }
    }
    const groups = new Map();
    for (const c of cases) { const r = find(c.id); if (!groups.has(r)) groups.set(r, { cases: [], reasons: [] }); groups.get(r).cases.push(c); }
    for (const l of links) { const g = groups.get(find(l.id)); if (!g.reasons.some((r) => r.type === l.type && r.value === l.value)) g.reasons.push({ type: l.type, value: l.value, strong: l.strong }); }
    return [...groups.values()].filter((g) => g.cases.length > 1).map((g) => ({ ...g, strong: g.reasons.some((r) => r.strong) }))
      .sort((a, b) => b.cases.length - a.cases.length);
  }

  /* ---------- indicators ---------- */
  function extractIocs(input) {
    const text = String(input || '').replace(/\[\.\]|\(\.\)/g, '.').replace(/\[@\]|\[at\]/gi, '@').replace(/hxxp/gi, 'http');
    const all = (re) => [...new Set([...text.matchAll(re)].map((m) => m[0]))];
    const links = engine.extractLinks(text).filter((l) => l.url.protocol !== 'tg:');
    const r = engine.analyze(text);
    const isIp = (h) => /^\d+(\.\d+){3}$/.test(h);
    const ips = all(/(?<![\d.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\d.])/g);
    return [
      ['URL', [...new Set(links.filter((l) => l.hasScheme).map((l) => l.raw))]],
      ['Domain', [...new Set(links.map((l) => l.host).filter((h) => !isIp(h)))]],
      ['IP', ips],
      ['Email', all(/[\w.+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+/gi)],
      ['Username', r.usernames], ['Phone', r.phones],
      ['Hash', all(/\b(?:[a-f0-9]{64}|[a-f0-9]{40}|[a-f0-9]{32})\b/gi)],
      ['Wallet (pattern only)', all(/\b(?:0x[a-f0-9]{40}|bc1[ac-hj-np-z02-9]{11,71}|T[1-9A-HJ-NP-Za-km-z]{33})\b/gi)],
    ].filter(([, v]) => v.length).map(([type, values]) => ({ type, values }));
  }

  /* ---------- exports ---------- */
  // A leading = + - @ would run as a formula when the file is opened in Excel.
  const cell = (v) => { let s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  function rows(cases) {
    return cases.flatMap((c) => [['domain', c.hosts], ['ip', c.ips], ['sha256', c.hashes], ['telegram', c.usernames], ['phone', c.phones]]
      .flatMap(([type, values]) => values.map((value) => ({ type, value, c }))));
  }
  function toCsv(cases) {
    const head = ['type', 'value', 'level', 'status', 'date', 'attack', 'case'];
    return '\uFEFF' + [head, ...rows(cases).map(({ type, value, c }) => [type, type === 'domain' || type === 'ip' ? engine.defang(value) : value, c.level, c.status,
      new Date(c.created).toISOString(), attack(c.signals).map((t) => t.id).join(' '), c.title])].map((r) => r.map(cell).join(',')).join('\r\n');
  }
  function toStix(cases, uuid, now = Date.now()) {
    const q = (v) => String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const pattern = { domain: (v) => `[domain-name:value = '${q(v)}']`, ip: (v) => `[ipv4-addr:value = '${q(v)}']`,
      sha256: (v) => `[file:hashes.'SHA-256' = '${q(v)}']`, telegram: (v) => `[user-account:account_login = '${q(v.replace(/^@/, ''))}']` };
    const ts = new Date(now).toISOString();
    // Shared CDN addresses are left out: blocking them would hit innocent sites.
    const use = rows(cases).filter(({ type, c }) => pattern[type] && c.level !== 'low' && !(type === 'ip' && CDN.has(c.asn)));
    const once = [...new Map(use.map((x) => [x.type + x.value, x])).values()];
    return { type: 'bundle', id: 'bundle--' + uuid(), objects: once.map(({ type, value, c }) => ({
      type: 'indicator', spec_version: '2.1', id: 'indicator--' + uuid(), created: ts, modified: ts,
      name: `Suspected Telegram phishing: ${value}`, indicator_types: ['anomalous-activity'], pattern: pattern[type](value), pattern_type: 'stix',
      valid_from: new Date(c.created).toISOString(), labels: attack(c.signals).map((t) => t.id).concat('telegram-scam') })) };
  }

  /* ---------- demo ---------- */
  // Reserved names and documentation addresses only, so nothing here points at a real site.
  function demo(now = Date.now()) {
    const S = { code: { id: 'ask-code', title: 'Asks for a code or password' }, tele: { id: 'telegram-lookalike', title: 'The domain pretends to be Telegram' },
      vote: { id: 'vote', title: 'Asks you to vote in a contest' }, lure: { id: 'lure-link', title: 'Combines bait with an outside link' },
      gift: { id: 'free-gift', title: 'Offers a gift, aid or free Premium' }, threat: { id: 'account-threat', title: 'Threatens to block or delete the account' },
      apk: { id: 'app-file', title: 'Tells you to install an outside app' }, fresh: { id: 'new-domain', title: 'Newly registered domain' }, rush: { id: 'urgency', title: 'Pressures you to hurry' } };
    const mk = (days, kind, level, title, signals, more = {}) => ({ ...blank(), id: 'demo-' + Math.round(days * 10), demo: true, created: now - days * DAY, kind, level, title, signals, ...more });
    const net = (ip, asn, owner, country) => ({ ips: [ip], asn, owner, country });
    return [
      mk(0.2, 'message', 'high', 'Your account will be deleted. Verify at hxxps://telegram-verify[.]example', [S.tele, S.threat, S.lure, S.rush], { hosts: ['telegram-verify.example'] }),
      mk(0.4, 'domain', 'high', 'telegram-verify[.]example', [S.fresh], { hosts: ['telegram-verify.example'], registrar: 'Example Registrar', registered: now - 5 * DAY, ...net('203.0.113.24', '64500', 'EXAMPLE-HOST-A', 'NL') }),
      mk(1.3, 'domain', 'high', 'art-vote[.]example', [S.fresh], { hosts: ['art-vote.example'], registrar: 'Example Registrar', registered: now - 6 * DAY, status: 'reported', ...net('203.0.113.24', '64500', 'EXAMPLE-HOST-A', 'NL') }),
      mk(1.6, 'message', 'high', 'Please vote for my niece hxxps://art-vote[.]example/vote', [S.vote, S.lure], { hosts: ['art-vote.example'], usernames: ['@sample_voter'] }),
      mk(3.1, 'file', 'high', 'Wedding_Invite.apk', [S.apk], { hashes: ['0'.repeat(63) + '1'] }),
      mk(4.5, 'message', 'high', 'Wrong number, please send me that code', [S.code, S.rush], { usernames: ['@sample_voter'], status: 'reported' }),
      mk(6.2, 'domain', 'medium', 'free-premium[.]example', [], { hosts: ['free-premium.example'], ...net('198.51.100.7', '64501', 'EXAMPLE-HOST-B', 'US') }),
      mk(6.4, 'message', 'high', 'Free Telegram Premium, claim it here', [S.gift, S.lure], { hosts: ['free-premium.example'] }),
      mk(8.8, 'message', 'medium', 'Last chance, today only', [S.rush, S.gift], { status: 'resolved' }),
      mk(10.3, 'domain', 'medium', 'cash-aid[.]example', [], { hosts: ['cash-aid.example'], status: 'resolved', ...net('192.0.2.55', '64502', 'EXAMPLE-HOST-C', 'SG') }),
      mk(12.6, 'message', 'low', 'Tomorrow\'s class moves to 10 am', [], { status: 'resolved' }),
    ];
  }

  return { createStore, fromMessage, fromInvestigation, fromFile, campaigns, attack, extractIocs, toCsv, toStix, safeText, demo };
});
