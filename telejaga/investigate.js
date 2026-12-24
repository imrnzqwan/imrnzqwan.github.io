(function () {
  'use strict';
  const { parseTarget, create, interpret, lookalikes } = window.TeleIntel;
  const { el, saveCase } = window.UI;
  const intel = create((...a) => fetch(...a));
  const $ = (id) => document.getElementById(id);
  const date = (t) => (t ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
  const defang = (s) => s.replace(/\./g, '[.]');
  let job = 0, current = null;

  async function run() {
    const target = parseTarget($('target').value);
    if (!target) { $('status').textContent = 'Enter one valid public domain, link or IP address, such as example-scam.top.'; $('target').focus(); return; }
    const mine = ++job;
    $('go').disabled = true;
    $('out').hidden = true;
    $('status').textContent = 'Checking registries and DNS…';
    let r = null;
    try { r = await intel.investigate(target); } catch { /* handled below */ }
    if (mine !== job) return;
    $('go').disabled = false;
    if (!r) { $('status').textContent = 'The lookup failed. Check your internet connection and try again.'; return; }
    $('status').textContent = r.errors.length ? `No answer for: ${r.errors.join(', ')}. Try again shortly.` : '';
    current = r;
    render(r);
  }

  function render(r) {
    const { target: t, registration: reg } = r;
    $('title').textContent = defang(t.host);
    $('notes').replaceChildren(...interpret(r).map((n) =>
      el('div', { className: 'note ' + n.level }, el('h3', { textContent: n.title }), el('p', { textContent: n.why }))));

    const facts = [];
    const fact = (k, ...v) => { const got = v.filter(Boolean); if (got.length) facts.push(el('dt', { textContent: k }), el('dd', {}, ...got.map((x) => el('div', { textContent: x })))); };
    if (!t.isIp) {
      if (reg) {
        fact('Registered', date(reg.created));
        fact('Expires', date(reg.expires));
        fact('Registrar', reg.registrar);
        fact('Registrar abuse', reg.registrarAbuse);
      } else if (!r.errors.includes('domain registration')) {
        fact('Registration', 'No record. The domain may not exist, or its registry (such as .my) does not provide this data.');
      }
    }
    fact('IP address', ...r.ips);
    fact('Hosting', ...new Set(r.networks.map((n) => [n.owner, n.asn && 'AS' + n.asn, n.country].filter(Boolean).join(', '))));
    fact('Hosting abuse', ...new Set(r.networks.map((n) => n.abuse)));
    fact('Nameserver', ...r.ns);
    fact('Mail server', ...r.mx);
    $('facts').replaceChildren(...facts);

    const q = encodeURIComponent(t.host);
    const pivots = [
      ['urlscan.io: past scans and screenshots', `https://urlscan.io/search/#${t.isIp ? 'page.ip' : 'page.domain'}:${q}`],
      ['VirusTotal: reputation', `https://www.virustotal.com/gui/${t.isIp ? 'ip-address' : 'domain'}/${q}`],
    ];
    if (!t.isIp) pivots.push(['crt.sh: subdomains from certificates', `https://crt.sh/?q=${encodeURIComponent(t.platform ? t.host : t.domain)}`]);
    $('pivots').replaceChildren(...pivots.map(([textContent, href]) => el('a', { textContent, href, target: '_blank', rel: 'noopener noreferrer' })));

    const to = [...new Set([...(t.platform ? [] : [reg && reg.registrarAbuse]), ...r.networks.map((n) => n.abuse)].filter(Boolean))];
    $('sendto').textContent = t.platform ? `Use the abuse form at ${t.platform}. Hosting contact: ${to.join(', ') || 'none'}.`
      : to.length ? `Send to: ${to.join(', ')}. Fill in the parts in brackets first.` : r.errors.length ? 'Some lookups failed, so the abuse contacts are incomplete. Press Investigate again.' : 'No abuse email found. Look for a report form on the registrar\'s or host\'s site.';
    $('mail').value = [
      `Subject: Phishing report: ${defang(t.host)}`, '', 'Hello,', '',
      `I am reporting suspected phishing at ${defang(t.host)}. It was sent to me through Telegram.`, '',
      'Full URL (defanged): [paste the link here]',
      'What the page does: [for example, copies the Telegram login page and asks for the login code]',
      'Date and time received: [fill in]', '',
      'Technical details:',
      ...(reg && reg.created && !t.platform ? [`- Domain registered: ${new Date(reg.created).toISOString().slice(0, 10)}`] : []),
      ...(reg && reg.registrar && !t.platform ? [`- Registrar: ${reg.registrar}`] : []),
      ...r.networks.map((n) => `- IP: ${n.ip}${n.asn ? ` (AS${n.asn}, ${n.owner})` : ''}`),
      `- Checked: ${r.checkedAt.toISOString()}`, '',
      'Please review it and take action under your abuse policy. Screenshots are attached.', '', 'Thank you.',
    ].join('\n');
    $('copied').textContent = '';
    $('out').hidden = false;
  }

  $('go').onclick = run;
  $('target').onkeydown = (e) => { if (e.key === 'Enter') run(); };
  $('copy').onclick = async () => {
    try { await navigator.clipboard.writeText($('mail').value); $('copied').textContent = 'Report copied.'; }
    catch { $('mail').select(); $('copied').textContent = 'Press Ctrl+C to copy.'; }
  };
  $('keep').onclick = () => saveCase(window.TeleCases.fromInvestigation(current, interpret(current)));

  /* ---------- lookalike domains ---------- */
  $('scan').onclick = async () => {
    const t = parseTarget($('brand').value);
    if (!t || t.isIp) { $('scan-status').textContent = 'Enter one valid domain, such as telegram.org.'; $('brand').focus(); return; }
    const names = lookalikes(t.domain);
    $('scan').disabled = true;
    $('fakes').replaceChildren();
    const { live, failed } = await intel.resolveMany(names, (n, all) => { $('scan-status').textContent = `Checking ${n} of ${all}…`; });
    $('scan').disabled = false;
    $('scan-status').textContent = `${live.length} of ${names.length} names are live. Some may belong to the company itself or be unrelated, so investigate first.${failed ? ` ${failed} names could not be checked.` : ''}`;
    $('fakes').replaceChildren(...live.map((f) => el('div', { className: 'case fake' }, el('code', { textContent: defang(f.name) }), el('span', { className: 'muted', textContent: defang(f.ips[0]) }),
      el('button', { type: 'button', textContent: 'Investigate', onclick() { $('target').value = f.name; scrollTo(0, 0); run(); } }))));
  };
  $('brand').onkeydown = (e) => { if (e.key === 'Enter' && !$('scan').disabled) $('scan').click(); };

  // A domain handed over from the message check is only filled in. Nothing is sent until the user presses the button.
  const m = location.hash.match(/^#d=(.+)$/);
  if (m) { try { $('target').value = decodeURIComponent(m[1]); } catch { /* bad link, leave empty */ } }
})();
