(function () {
  'use strict';
  const { analyze, inspectFile, readQr, defang } = window.TeleJaga;
  const $ = (id) => document.getElementById(id);

  const { el, download, saveCase, badge } = window.UI;
  const { fromMessage, fromFile, attack, safeText } = window.TeleCases;

  /* ---------- message check ---------- */
  const SAMPLES = [
    ['Account threat', 'Telegram Support: Your account will be deleted within 24 hours for breaking our policy. Verify immediately at https://telegram-verify.top/login'],
    ['Fake vote', 'Hi! My niece is in a drawing contest, can you vote for her? It only takes a second 🙏 https://art-vote.online/vote'],
    ['Code request', 'Sorry, I entered your number by mistake. You will get a code, please forward the code to me. It\'s urgent'],
    ['Raya QR packet', 'Scan QR ni dapat RM300, sedekah sikit untuk raya https://bantuan-tng.inst-my.example/claim'],
    ['Normal message', 'Tomorrow\'s class moves to 10 am. Notes are in the channel https://t.me/mathclass'],
  ];
  const VERDICT = {
    high: ['High risk. Do not click or reply.', 'This message uses patterns that are common in account theft and money scams. Block and report the sender.'],
    medium: ['Be careful. Verify first.', 'Some signs need checking. Contact the sender by phone or another channel before you do anything.'],
    low: ['No clear signs', 'This does not mean it is safe: the check misses many scams. If you did not expect this message, verify it another way.'],
  };
  let last = null;

  SAMPLES.forEach(([name, text]) => {
    $('samples').append(el('button', { type: 'button', textContent: name, onclick() { $('qrout').textContent = ''; $('msg').value = text; run(); } }));
  });

  function renderBubble(node, text, findings) {
    node.textContent = '';
    const spans = [];
    findings.forEach((f, i) => f.spans.forEach(([s, e]) => spans.push({ s, e, n: i + 1 })));
    const cuts = [...new Set([0, text.length, ...spans.flatMap((x) => [x.s, x.e])])].sort((a, b) => a - b);
    for (let i = 0; i < cuts.length - 1; i++) {
      const [s, e] = [cuts[i], cuts[i + 1]];
      const covered = spans.some((x) => x.s <= s && x.e >= e);
      node.append(covered ? el('mark', { textContent: text.slice(s, e) }) : text.slice(s, e));
      const ends = [...new Set(spans.filter((x) => x.e === e).map((x) => x.n))].sort((a, b) => a - b);
      if (ends.length) node.append(el('sup', { textContent: ends.join(',') }));
    }
  }

  function run() {
    const text = $('msg').value.trim();
    if (!text) { $('msg').focus(); return; }
    const r = analyze(text);
    last = { text, r };
    $('empty').hidden = true;
    $('report').hidden = false;
    $('status').textContent = '';

    $('verdict').className = 'verdict ' + r.level;
    $('vtitle').textContent = VERDICT[r.level][0];
    $('vtext').textContent = r.level === 'low' && r.hasLoginCode
      ? 'This looks like a Telegram login code. Do not give it to anyone. If you did not request it, someone is trying to enter your account.'
      : VERDICT[r.level][1];
    renderBubble($('bubble'), text, r.findings);

    $('signs').replaceChildren(...r.findings.map((f) =>
      el('li', {}, el('h3', { textContent: f.title }), el('p', { textContent: f.why }))));
    $('signs').hidden = !r.findings.length;

    $('linkbox').hidden = !r.links.length;
    $('links').replaceChildren(...r.links.map((l) => {
      const li = el('li', {}, el('code', { textContent: defang(l.raw) }));
      const note = l.official ? 'Official domain, but anyone can still create the content on it.'
        : l.url.protocol === 'tg:' ? '' : 'Not an official domain we recognise.';
      if (note) li.append(el('p', { className: 'small', textContent: note }));
      // Only the host is handed over, in the fragment, so the path (which may hold personal tokens) stays here.
      if (!l.official && l.url.protocol !== 'tg:') li.append(el('a', { href: 'investigate.html#d=' + encodeURIComponent(l.host), textContent: 'Investigate this domain' }));
      return li;
    }));
    const techniques = attack(r.findings);
    $('attackbox').hidden = !techniques.length;
    $('attack').replaceChildren(...techniques.map((t) => el('li', { textContent: `${t.id} ${t.name}` })));
    if (matchMedia('(max-width: 900px)').matches) $('result').scrollIntoView();
  }

  function reportText() {
    const { text, r } = last;
    const list = (title, items) => (items.length ? ['', title, ...items.map((x) => '- ' + x)] : []);
    return [
      'SUSPICIOUS MESSAGE REPORT (TeleJaga)',
      'Checked on: ' + new Date().toLocaleString('en-GB'),
      'Level: ' + { high: 'High risk', medium: 'Be careful', low: 'No clear signs' }[r.level],
      ...list('Signs found:', r.findings.map((f) => f.title)),
      ...list('MITRE ATT&CK:', attack(r.findings).map((t) => `${t.id} ${t.name}`)),
      ...list('Links (deliberately disabled):', r.links.map((l) => defang(l.raw))),
      ...list('Usernames:', r.usernames),
      ...list('Phone numbers:', r.phones),
      '', 'Original message:', safeText(text, r.links),
      '', 'Note: this is an automated check, not an official confirmation.',
    ].join('\r\n');
  }

  /* ---------- QR code ---------- */
  async function scanQr(file) {
    if (!file) return;
    const say = (t) => { $('qrout').textContent = t; };
    if (file.size > 25 * 1024 * 1024) return say('That image is larger than 25 MB. Try a screenshot instead.');
    say('Reading the QR code…');
    let bitmap;
    try { bitmap = await createImageBitmap(file); } catch { return say('This image could not be opened. Try a PNG or JPG screenshot.'); }
    let hit = null;
    // Large photos often read better when scaled down, small screenshots when kept as they are.
    for (const side of [1000, 1800, 500]) {
      const k = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
      const c = el('canvas', { width: Math.max(1, Math.round(bitmap.width * k)), height: Math.max(1, Math.round(bitmap.height * k)) });
      const g = c.getContext('2d', { willReadFrequently: true });
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(bitmap, 0, 0, c.width, c.height);
      hit = window.jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
      if (hit && hit.data) break;
    }
    bitmap.close();
    if (!hit || !hit.data) return say('No QR code found. Crop the image closer to the code and try again.');
    const qr = readQr(hit.data);
    if (qr.kind === 'payment') {
      return say(`This is a payment QR code${qr.name ? ` that names "${qr.name}" as the recipient` : ''}. Money goes out when you scan it, never in. Check the name in your bank app before you pay.`);
    }
    $('msg').value = [$('msg').value.trim(), qr.text].filter(Boolean).join('\n');
    say(qr.kind === 'link' ? 'The link in the QR code was added to the message. It was not opened.' : 'The QR code holds text, not a link. It was added to the message.');
    run();
  }
  $('qr').onchange = (e) => { scanQr(e.target.files[0]); e.target.value = ''; };
  $('msg').onpaste = (e) => {
    const image = [...e.clipboardData.files].find((f) => f.type.startsWith('image/'));
    if (image) { e.preventDefault(); scanQr(image); }
  };

  $('go').onclick = run;
  $('keep').onclick = () => saveCase(fromMessage(last.text, last.r));
  $('msg').onkeydown = (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) run(); };
  $('clear').onclick = () => {
    $('msg').value = ''; $('qrout').textContent = ''; last = null;
    $('report').hidden = true; $('empty').hidden = false; $('msg').focus();
  };
  $('copy').onclick = async () => {
    try { await navigator.clipboard.writeText(reportText()); $('status').textContent = 'Report copied.'; }
    catch { $('status').textContent = 'Your browser blocked copying. Use "Save .txt" instead.'; }
  };
  $('save').onclick = () => {
    download('telegram-report.txt', reportText(), 'text/plain');
    $('status').textContent = 'Report saved to your Downloads folder.';
  };

  /* ---------- emergency steps ---------- */
  const TELL = ['Warn your contacts', 'Call them or use another app. Tell them to ignore messages from your account that ask for codes or money.'];
  const NSRC = ['Call your bank and 997 now', '997 is Malaysia\'s National Scam Response Centre, open 24 hours. The sooner you call, the better the chance of stopping the money.'];
  const STEPS = [
    ['I shared a code but can still log in', [
      ['Open Settings > Devices', 'Tap "Terminate all other sessions" to remove every other device.'],
      ['If Telegram does not allow it', 'A newly added device cannot end other sessions for its first 24 hours. This also slows the scammer down, so act today and do not log out of your original device.'],
      ['Turn on Two-Step Verification', 'Settings > Privacy and Security. Choose a password you have never used elsewhere, and add a recovery email.'],
      TELL,
    ]],
    ['I have been logged out', [
      ['Log in again with your number', 'Request the code by SMS. It goes to your SIM, not to the scammer.'],
      ['End the other sessions right away', 'Settings > Devices > Terminate all other sessions. If it is refused, keep trying from time to time.'],
      ['If it asks for a password you do not know', 'The scammer may have turned on Two-Step Verification. Try "Forgot password". The last resort is resetting the account, which loses your old chats.'],
      TELL,
    ]],
    ['I installed an APK', [
      ['Take the phone offline', 'Turn on airplane mode and turn off Wi-Fi.'],
      ['Call your bank from another phone', 'Ask them to freeze your online banking. If money has already left, call 997 too.'],
      ['Change your passwords on another device', 'Start with your email and bank. Do not do this on the affected phone.'],
      ['Factory reset the phone', 'Removing the app may not be enough. Keep screenshots and the file name as evidence before you reset.'],
    ]],
    ['I lost money', [
      NSRC,
      ['Keep all the evidence', 'Screenshot the chat, username, recipient account number and receipts. Do not delete the chat.'],
      ['Follow the instructions for a police report', 'Ask 997 whether you still need to visit a station, and keep the reference number.'],
      ['Watch out for a second scam', 'Anyone who promises to recover your money for a fee is also a scammer.'],
    ]],
    ['I only want to report', [
      ['Report it in Telegram', 'Tap the message, choose Report, then Block.'],
      ['If someone is pretending to be you', 'Contact @NoToScam on Telegram.'],
      ['Report the phishing site to Cyber999', 'Check mycert.org.my for the current way to report. Attach the report from the Messages page.'],
    ]],
  ];
  function showSteps(i) {
    [...$('choices').children].forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
    $('steps').replaceChildren(el('ol', {}, ...STEPS[i][1].map(([t, d]) =>
      el('li', {}, el('h3', { textContent: t }), el('p', { textContent: d })))));
  }
  STEPS.forEach(([name], i) => $('choices').append(el('button', { type: 'button', textContent: name, onclick: () => showSteps(i) })));
  showSteps(0);

  /* ---------- file check ---------- */
  const TYPE = { apk: 'Android app (APK)', exe: 'Windows program', zip: 'Archive or Office document', pdf: 'PDF document', png: 'PNG image', jpg: 'JPG image', unknown: 'Not recognised' };
  const FILE_TITLE = { high: 'Dangerous. Do not open it.', medium: 'Be careful', low: 'No program found' };
  function permissions(apk) {
    return [el('h3', { textContent: `Permissions: ${apk.permissions.length} requested, ${apk.risky.length} risky` }),
      ...(apk.packageName ? [el('p', {}, 'Package: ', el('code', { textContent: apk.packageName }))] : []),
      el('ul', { className: 'perms' }, ...apk.risky.map((p) => el('li', {}, badge(p.level), el('span', {}, p.why + ' ', el('code', { textContent: p.name })))))];
  }
  let fileJob = 0;
  async function checkFile(file) {
    if (!file) return;
    const job = ++fileJob;
    const out = $('fileout');
    const say = (t) => out.replaceChildren(el('p', { textContent: t }));
    if (file.size > 200 * 1024 * 1024) return say('The file is larger than 200 MB, which is too big to check in the browser.');
    say('Checking…');
    try {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      const digest = await crypto.subtle.digest('SHA-256', buf);
      if (job !== fileJob) return; // a newer file was picked meanwhile
      const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
      const MB = 1024 * 1024;
      const r = inspectFile(file.name, bytes.subarray(0, MB), bytes.subarray(Math.max(0, bytes.length - 4 * MB)));
      let apk = null;
      if (r.type === 'apk') {
        try { apk = await window.TeleApk.inspectApk(bytes); }
        catch { r.notes.push('The APK manifest could not be read. Some malware damages it on purpose to avoid being checked.'); }
        if (job !== fileJob) return;
      }
      if (r.type === 'zip') {
        try {
          const z = window.TeleApk.listZip(bytes);
          if (z.programs.length) {
            r.level = 'high'; r.hasProgram = true;
            r.notes.push(`It contains ${z.programs.length === 1 ? 'a file' : z.programs.length + ' files'} that can run as a program: ${z.programs.slice(0, 5).join(', ')}${z.programs.length > 5 ? '…' : ''}`);
          } else r.notes.push(`It contains ${z.count} file${z.count === 1 ? '' : 's'}, none with a program extension.`);
          if (z.macros) { if (r.level === 'low') r.level = 'medium'; r.notes.push('This document contains macros. Do not press "Enable content".'); }
          if (z.locked) { if (r.level === 'low') r.level = 'medium'; r.notes.push('It is password-protected, so antivirus tools cannot look inside. Scammers use this on purpose.'); }
        } catch { r.notes.push('The list of files inside could not be read.'); }
      }
      out.replaceChildren(el('div', { className: 'filecard ' + r.level },
        el('h3', { textContent: FILE_TITLE[r.level] }),
        el('p', { textContent: `${file.name}. Real type: ${TYPE[r.type]}.` }),
        ...r.notes.map((n) => el('p', { textContent: n })),
        ...(apk ? permissions(apk) : []),
        el('p', { className: 'small' }, 'SHA-256: ', el('code', { textContent: hash })),
        el('p', {}, el('a', { href: 'https://www.virustotal.com/gui/file/' + hash, target: '_blank', rel: 'noopener noreferrer', textContent: 'Look up this hash on VirusTotal' })),
        el('p', { className: 'small', textContent: 'That link only sends the hash, not your file. No record means the file has never been scanned, not that it is safe.' }),
        el('div', { className: 'row' }, el('button', { type: 'button', className: 'primary', textContent: 'Save to cases', onclick: () => saveCase(fromFile(file.name, r, hash, apk)) }))));
    } catch { say('The file could not be read. Please choose it again.'); }
  }
  $('file').onchange = (e) => { checkFile(e.target.files[0]); e.target.value = ''; };
  const drop = $('drop');
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); checkFile(e.dataTransfer.files[0]); };

  /* ---------- quiz ---------- */
  const QUIZ = [
    ['Login code: 48213. Do not give this code to anyone, even if they say they are from Telegram!', false, 'This is what a normal login code looks like, and it tells you not to share it. The message is fine, but if you did not request it, someone is trying to get in.'],
    ['Congratulations! You have been selected for free Telegram Premium. Claim it at https://t-me.premium-gift.xyz', true, 'The real domain is premium-gift.xyz. The "t-me" in front is bait.'],
    ['Hey, is this you in the photo? 😂 https://viral-photos.site/a8x', true, 'Curiosity bait. Even if it comes from a friend, their account may have been stolen.'],
    ['Hi all, the club meeting moves to Thursday 8.30 pm in room 2. Let me know if you can\'t come.', false, 'There is no link, no request for a code and no pressure.'],
    ['You are invited to our wedding. The venue and time are in this file: Wedding_Invite.apk', true, 'Invitations do not come as apps. An APK can read your SMS and bank codes.'],
    ['To avoid being blocked, verify your number at https://telegram.org@account-check.com', true, 'Browsers ignore everything before the @. This link goes to account-check.com, not telegram.org.'],
  ];
  let q = 0, correct = 0;
  function ask() {
    const box = $('quiz');
    if (q === QUIZ.length) {
      box.replaceChildren(el('h3', { textContent: `You got ${correct} of ${QUIZ.length}.` }),
        el('p', { textContent: correct === QUIZ.length ? 'You have a sharp eye. Share this with family members who often get messages like these.' : 'The ones you missed are the ones worth remembering. Try again.' }),
        el('div', { className: 'row' }, el('button', { type: 'button', textContent: 'Practise again', onclick() { q = correct = 0; ask(); } })));
      return;
    }
    const [text, scam, why] = QUIZ[q];
    const bubble = el('div', { className: 'bubble', textContent: text });
    const buttons = [['Scam', true], ['Safe', false]].map(([label, guess]) => el('button', {
      type: 'button', textContent: label,
      onclick() {
        const ok = guess === scam;
        if (ok) correct++;
        q++;
        const next = el('button', { type: 'button', className: 'primary', textContent: q === QUIZ.length ? 'See result' : 'Next', onclick: ask });
        row.replaceChildren(next);
        row.before(el('div', { className: 'why ' + (scam ? 'high' : 'low'), role: 'status' },
          el('h3', { textContent: `${ok ? 'Correct' : 'Wrong'}. This is a ${scam ? 'scam' : 'normal message'}.` }), el('p', { textContent: why })));
        next.focus();
      },
    }));
    const row = el('div', { className: 'row' }, ...buttons);
    box.replaceChildren(el('p', { className: 'small', textContent: `Message ${q + 1} of ${QUIZ.length}` }), bubble, row);
  }
  ask();
})();
