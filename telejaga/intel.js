/* Passive infrastructure lookups for one domain or IP.
   It never contacts the suspicious site: only public registries (RDAP) and Google DNS. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TeleIntel = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/;
  const PRIVATE = /^(?:0|10|127|169\.254|192\.168|172\.(?:1[6-9]|2\d|3[01]))\./;
  const SECOND_LEVEL = new Set(['com', 'net', 'org', 'gov', 'edu', 'co', 'ac', 'name', 'mil', 'or', 'ne', 'go', 'web']);
  // On these, the domain owner is the platform and each subdomain is a customer.
  const PLATFORMS = ['pages.dev', 'workers.dev', 'web.app', 'firebaseapp.com', 'vercel.app', 'netlify.app', 'github.io',
    'blogspot.com', 'weebly.com', 'wixsite.com', 'telegra.ph', 'graph.org'];
  const TYPES = { A: 1, NS: 2, MX: 15, TXT: 16 };

  /** Accepts a URL, a bare host or a defanged link. Returns { host, domain, isIp, platform } or null. */
  function parseTarget(input) {
    const s = String(input || '').trim().replace(/\[\.\]|\(\.\)/g, '.').replace(/^hxxp/i, 'http');
    if (!s || /\s/.test(s)) return null;
    let url;
    try { url = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s); } catch { return null; }
    const host = url.hostname.toLowerCase().replace(/\.$/, '');
    if (IPV4.test(host)) return PRIVATE.test(host) ? null : { host, domain: null, isIp: true, platform: null };
    if (!/^(?:[a-z0-9_](?:[a-z0-9_-]*[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/.test(host)) return null;
    const p = host.split('.');
    const three = p.length > 2 && p[p.length - 1].length === 2 && SECOND_LEVEL.has(p[p.length - 2]);
    return { host, domain: p.slice(three ? -3 : -2).join('.'), isIp: false, platform: PLATFORMS.find((d) => host.endsWith('.' + d)) || null };
  }

  function vcard(entity, field) {
    const row = ((entity.vcardArray || [])[1] || []).find((r) => r[0] === field);
    return row && typeof row[3] === 'string' ? row[3] : '';
  }
  function entitiesWithRole(node, role, out = []) {
    for (const e of node.entities || []) {
      if ((e.roles || []).includes(role)) out.push(e);
      entitiesWithRole(e, role, out);
    }
    return out;
  }
  function abuseEmail(node) {
    return entitiesWithRole(node, 'abuse').map((e) => vcard(e, 'email').replace(/^mailto:/i, '')).find((m) => /^[^\s@]+@[^\s@]+$/.test(m)) || '';
  }

  function parseDomainRdap(d, now = Date.now()) {
    const when = (a) => { const e = (d.events || []).find((x) => x.eventAction === a); const t = e ? Date.parse(e.eventDate) : NaN; return Number.isNaN(t) ? null : t; };
    const created = when('registration');
    const registrar = entitiesWithRole(d, 'registrar')[0];
    return {
      created, expires: when('expiration'),
      ageDays: created === null ? null : Math.max(0, Math.floor((now - created) / 864e5)),
      registrar: registrar ? vcard(registrar, 'fn') || registrar.handle || '' : '',
      registrarAbuse: registrar ? abuseEmail(registrar) || abuseEmail(d) : abuseEmail(d),
      suspended: (d.status || []).some((s) => /\bhold\b/i.test(s)),
    };
  }

  /** Names a scammer might register to imitate a domain. */
  function lookalikes(domain) {
    const dot = domain.indexOf('.');
    const name = domain.slice(0, dot), tld = domain.slice(dot);
    const kinds = [[], [], [], [], []];
    const SWAP = { o: ['0'], l: ['1', 'i'], i: ['1', 'l'], e: ['3'], a: ['4'], m: ['rn'], w: ['vv'], g: ['q'], s: ['5'] };
    ['-login', '-verify', '-my', '-support', '-premium', '-web', '-gift', '-secure'].forEach((x) => kinds[0].push(name + x + tld));
    ['.com', '.net', '.org', '.xyz', '.top', '.online', '.site', '.shop', '.vip', '.info', '.app', '.live'].forEach((t) => kinds[1].push(name + t));
    for (let i = 0; i < name.length; i++) {
      (SWAP[name[i]] || []).forEach((r) => kinds[2].push(name.slice(0, i) + r + name.slice(i + 1) + tld));
      if (name.length > 3) kinds[3].push(name.slice(0, i) + name.slice(i + 1) + tld);
      if (i < name.length - 1) kinds[4].push(name.slice(0, i) + name[i + 1] + name[i] + name.slice(i + 2) + tld);
    }
    return [...new Set(kinds.flat())].filter((d) => d !== domain && /^[a-z0-9]/.test(d)).slice(0, 60);
  }

  function create(fetchFn) {
    async function json(url) {
      const r = await fetchFn(url, { signal: AbortSignal.timeout(15000), referrerPolicy: 'no-referrer', credentials: 'omit' });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }
    async function dns(name, type) {
      const r = await json(`https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`);
      if (!r || (r.Status !== 0 && r.Status !== 3)) throw new Error('DNS');
      return (r.Answer || []).filter((a) => a.type === TYPES[type]).map((a) => a.data.replace(/^"|"$/g, '').replace(/\.$/, ''));
    }
    // Ask the registry directly, using IANA's official list. Shared redirectors such as rdap.org rate-limit quickly.
    let bootstrap = null;
    async function registration(domain) {
      bootstrap = bootstrap || json('https://data.iana.org/rdap/dns.json');
      let list;
      try { list = await bootstrap; } catch (e) { bootstrap = null; throw e; }
      const tld = domain.split('.').pop();
      const service = list.services.find(([tlds]) => tlds.includes(tld));
      const base = service && service[1].find((u) => u.startsWith('https://'));
      return base ? json(base.replace(/\/?$/, '/') + 'domain/' + domain) : null;
    }
    async function network(ip) {
      const [rdap, origin] = await Promise.allSettled([
        json('https://rdap.arin.net/registry/ip/' + ip),
        dns(ip.split('.').reverse().join('.') + '.origin.asn.cymru.com', 'TXT'),
      ]);
      const out = { ip, asn: '', owner: '', country: '', abuse: '', failed: rdap.status === 'rejected' };
      if (rdap.status === 'fulfilled' && rdap.value) {
        out.owner = rdap.value.name || ''; out.country = rdap.value.country || ''; out.abuse = abuseEmail(rdap.value);
      }
      if (origin.status === 'fulfilled' && origin.value[0]) {
        const [asn, , cc] = origin.value[0].split('|').map((x) => x.trim());
        out.asn = asn.split(' ')[0]; out.country = out.country || cc || '';
        try { const [row] = await dns(`AS${out.asn}.asn.cymru.com`, 'TXT'); if (row) { out.owner = row.split('|').pop().trim(); out.country = ''; } } catch { /* keep the RDAP name and country */ }
      }
      return out;
    }

    /** Every source fails on its own; `errors` lists the ones that gave no answer. */
    async function investigate(target) {
      const res = { target, registration: null, ips: [], networks: [], ns: [], mx: [], errors: [], checkedAt: new Date() };
      const step = async (label, job) => { try { return await job(); } catch { res.errors.push(label); return null; } };
      if (target.isIp) res.ips = [target.host];
      else {
        const [reg, a, ns, mx] = await Promise.all([
          step('domain registration', () => registration(target.domain)),
          step('IP address', () => dns(target.host, 'A')),
          step('nameserver', () => dns(target.domain, 'NS')),
          step('mail server', () => dns(target.domain, 'MX')),
        ]);
        if (reg) res.registration = parseDomainRdap(reg);
        res.ips = a || []; res.ns = ns || []; res.mx = mx || [];
      }
      res.networks = await Promise.all(res.ips.slice(0, 3).map(network));
      if (res.networks.some((n) => n.failed)) res.errors.push('hosting contact');
      return res;
    }
    /** Which of these names resolve right now? Six at a time, to stay polite to the DNS service. */
    async function resolveMany(names, onProgress) {
      const live = [];
      let next = 0, done = 0, failed = 0;
      await Promise.all(Array.from({ length: 6 }, async () => {
        while (next < names.length) {
          const name = names[next++];
          try { const ips = await dns(name, 'A'); if (ips.length) live.push({ name, ips }); } catch { failed++; }
          onProgress(++done, names.length);
        }
      }));
      return { live: live.sort((a, b) => names.indexOf(a.name) - names.indexOf(b.name)), failed };
    }
    return { investigate, resolveMany };
  }

  /** Turn raw facts into plain observations: { level, title, why } */
  function interpret(r) {
    const out = [];
    const say = (level, title, why) => out.push({ level, title, why });
    const reg = r.registration;
    if (r.target.platform) {
      say('medium', `This site is hosted on ${r.target.platform}`, 'The domain age and registrar belong to the platform, not the attacker. Report it to the platform directly.');
    } else if (reg && reg.ageDays !== null) {
      if (reg.ageDays < 30) say('high', `Domain is only ${reg.ageDays} day${reg.ageDays === 1 ? '' : 's'} old`, 'Phishing sites often use newly registered domains. Real banks and agencies do not.');
      else if (reg.ageDays < 180) say('medium', `Domain is ${reg.ageDays} days old`, 'That is still new for a service that claims to be established.');
      else say('low', `Domain is ${reg.ageDays < 730 ? reg.ageDays + ' days old' : Math.floor(reg.ageDays / 365) + ' years old'}`, 'Old domains can be hacked or resold, so this does not prove it is safe.');
    }
    if (reg && reg.suspended) say('low', 'The domain is suspended', 'The registrar or registry has removed this domain from DNS.');
    if (!r.target.isIp && !r.ips.length && !r.errors.includes('IP address')) say('low', 'No IP address', 'The site may have been taken down, or is not active yet.');
    if (r.networks.some((n) => n.asn === '13335' || /cloudflare/i.test(n.owner))) {
      say('medium', 'The real server is hidden behind Cloudflare', 'The IPs shown belong to Cloudflare. It accepts phishing reports and can pass them to the real host.');
    }
    return out;
  }

  return { parseTarget, parseDomainRdap, abuseEmail, create, interpret, lookalikes };
});
