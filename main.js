const $ = (s, el = document) => el.querySelector(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hasGsap = () => window.gsap && !reduce;

/* ---------------- content (from the old portfolio) ---------------- */
const GH = 'https://github.com/imrnzqwan';
const LAB = [
  { title: 'AutoRecon Framework', kind: 'Featured · Tool', tags: ['Python', 'Nmap', 'Bash', 'Docker'], href: GH, go: 'View on GitHub',
    desc: 'Automated reconnaissance and enumeration that chains Nmap, Gobuster and Nikto into one workflow for CTF and pentest environments.',
    file: 'autorecon.py', hue: '#5a0f1c',
    term: [['d', '$ ./autorecon 10.10.11.42'], ['g', '[+] nmap      22,80,443 open'], ['g', '[+] gobuster  /admin /backup /api'], ['r', '[!] nikto     3 findings'], ['d', '[*] report -> ./out/10.10.11.42.md']] },
  { title: 'PhishDetect ML', kind: 'Machine learning', tags: ['Python', 'scikit-learn', 'NLP'], href: GH, go: 'View on GitHub',
    desc: 'A phishing URL detector reaching 97.3% accuracy, trained on 50,000+ URLs with feature engineering and Random Forest classification.',
    file: 'detect.py', hue: '#6b1230',
    term: [['d', '$ python detect.py urls.txt'], ['r', 'paypa1-login.xyz     PHISH  0.98'], ['g', 'github.com           SAFE   0.01'], ['r', 'secure-bank.co.in    PHISH  0.91'], ['d', 'accuracy: 97.3%']] },
  { title: 'Network Packet Analyzer', kind: 'Research', tags: ['Python', 'Scapy', 'Flask', 'WebSocket'], href: GH, go: 'View on GitHub',
    desc: 'Real-time packet capture and analysis with anomaly detection for encrypted traffic, a live topology view and alerts for suspicious patterns.',
    file: 'sniff.py', hue: '#3d0d15',
    term: [['d', '$ sudo ./sniff -i eth0'], ['g', 'TLS  192.168.1.12 > 104.16.8.1'], ['g', 'DNS  192.168.1.12 > 1.1.1.1'], ['r', '[!] anomaly: beacon every 60s'], ['d', 'dashboard on http://localhost:5000']] },
  { title: 'CryptoSolver Toolkit', kind: 'CTF tool', tags: ['Python', 'PyCryptodome', 'CLI'], href: GH, go: 'View on GitHub',
    desc: 'Encode and decode RSA, AES and classical ciphers with frequency analysis. Built for CTF crypto challenges with a clean CLI.',
    file: 'cryptosolve', hue: '#7a1626',
    term: [['d', '$ cryptosolve rsa -n n.txt -e 65537'], ['g', '[+] n is small, factoring...'], ['g', '[+] p, q found'], ['g', '[+] d computed'], ['r', 'flag{sm4ll_n_b1g_tr0ubl3}']] },
  { title: 'PicoCTF 2024', kind: 'CTF writeups · Top 10%', tags: ['Web', 'Crypto', 'Forensics', 'Pwn'], href: 'writeups/picoctf-2024.html', go: 'Read the writeups', same: true,
    desc: 'Solved 35+ challenges across Web, Crypto, Forensics and Binary Exploitation for 4,200 points.',
    file: 'picoctf-2024.md', hue: '#4a0c18',
    term: [['d', '$ cat scoreboard.txt'], ['g', 'points     4,200'], ['g', 'solved     35+'], ['r', 'rank       top 10%'], ['d', '$ ls writeups/  ->  web crypto forensics pwn']] },
  { title: 'NahamCon CTF', kind: 'CTF writeups · Finalist', tags: ['OSINT', 'Web'], href: 'writeups/nahamcon-2024.html', go: 'Read the writeups', same: true,
    desc: 'Played in a team of 4, focusing on OSINT and web exploitation challenges, for 2,800 points.',
    file: 'nahamcon.md', hue: '#61101f',
    term: [['d', '$ whois team'], ['g', 'members    4'], ['g', 'focus      osint, web'], ['r', 'result     finalist'], ['d', 'points     2,800']] },
  { title: 'CTFtime events', kind: 'CTF writeups · 12+ events', tags: ['Pwn', 'Reverse engineering'], href: 'writeups/ctftime-2023.html', go: 'Read the writeups', same: true,
    desc: 'Took part in 12+ events on CTFtime, building experience in Pwn and Reverse Engineering.',
    file: 'ctftime.md', hue: '#350a12',
    term: [['d', '$ ctftime --profile'], ['g', 'events     12+'], ['g', 'rating     127'], ['d', 'focus      pwn, reversing']] },
];
const SKILLS = ['Penetration Testing', 'Web App Security', 'Network Exploitation', 'Reverse Engineering', 'Cryptography', 'OSINT', 'Digital Forensics',
  'Metasploit', 'Burp Suite', 'Wireshark', 'Nmap', 'Ghidra', 'Python', 'Bash', 'C / C++', 'JavaScript', 'Kali Linux', 'Docker', 'OWASP Top 10'];
const STEPS = [
  ['Recon', 'Map the target: ports, services, subdomains and people.', '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/>'],
  ['Enumerate', 'Dig into each service for versions, users and weak spots.', '<path d="M4 6h16M4 12h10M4 18h6"/>'],
  ['Exploit', 'Turn a weakness into access, carefully and in scope.', '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13 6l-2 12"/>'],
  ['Escalate', 'Move from user to root and see how far it reaches.', '<path d="M12 19V5M6 11l6-6 6 6"/>'],
  ['Report', 'Write it up clearly so it gets fixed, and share the lesson.', '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>'],
];
const CTFS = LAB.filter(x => x.same).map((x, i) => ({ yr: ['2024', '2024', '2023'][i], ...x }));
const PLATFORMS = [
  ['TryHackMe', 'Top 5% global ranking', 90],
  ['HackTheBox', 'Pro Hacker rank, 20+ machines', 75],
  ['Google Cybersecurity Certificate', 'Coursera, 2024', 100],
  ['CompTIA Security+', 'In progress', 55],
];

const ICON = p => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const pad = i => String(i + 1).padStart(2, '0');
$('#pills').innerHTML = SKILLS.map(s => `<li>${s}</li>`).join('');
$('#steps').innerHTML = STEPS.map(([t, d, p], i) => `
  <li><span class="n">${pad(i)}</span><span class="ring">${ICON(p)}</span><div><h3>${t}</h3><p>${d}</p></div></li>`).join('');
$('#tl').innerHTML = CTFS.map(c => `
  <li><a href="${c.href}"><span class="yr">${c.yr}</span>
    <div><h3>${c.title}<span class="badge">${c.kind.split('· ')[1] || ''}</span></h3><p>${c.desc}</p></div>
    <span class="go">Writeups <svg><use href="#arr"/></svg></span></a></li>`).join('');
$('#plat').innerHTML = PLATFORMS.map(([n, d, w]) => `
  <li><div class="row"><h3>${n}</h3><span>${d}</span></div><div class="bar"><b data-w="${w}"></b></div></li>`).join('');
document.querySelectorAll('.plat .bar b').forEach(b => b.style.setProperty('--w', b.dataset.w + '%'));
$('#yr').textContent = new Date().getFullYear();

/* ---------------- project lab: genre strip explorer ---------------- */
const HEIGHTS = [70, 78, 73, 80, 74, 69, 76], OFFS = [0, 14, 28, 12, 0, 26, 10];
const strips = $('#strips'), side = $('#xside'), explorer = $('#explorer'), detail = $('#xdetail');
$('#xcount').textContent = `${LAB.length} entries`;
strips.innerHTML = LAB.map((p, i) => `
  <button class="strip" type="button" role="listitem" data-i="${i}" aria-label="Open ${p.title}">
    <span class="art"></span>
    <span class="code">${p.term.map(t => t[1]).join('\n')}\n${p.term.map(t => t[1]).join('\n')}</span>
    <span class="big">${pad(i)}</span><span class="shade"></span>
    <span class="n">${pad(i)}</span>
    <span class="vt">${p.title}</span>
    <span class="open"><h3>${p.title}</h3><p>${p.kind}</p></span>
  </button>`).join('');
stripEls0();
side.innerHTML = LAB.map((p, i) => `<button type="button" data-i="${i}"><b>${pad(i)}</b>${p.title}</button>`).join('');
if (matchMedia('(hover: none)').matches) $('.xhint').textContent = 'Swipe the strips · tap to open';
function stripEls0() {
  [...strips.children].forEach((s, i) => {
    const p = LAB[i], st = s.style;
    st.setProperty('--h', HEIGHTS[i % 7] + '%'); st.setProperty('--off', OFFS[i % 7] + 'px'); st.setProperty('--bgc', p.hue);
    st.setProperty('--art', `radial-gradient(140% 55% at 50% 108%,#ec2254 0%,rgb(236 34 84/0) 70%),linear-gradient(170deg,${p.hue} 0%,#1a0a0d 75%)`);
  });
}
const stripEls = [...strips.children], sideEls = [...side.children];
const info = i => { const p = LAB[i];
  $('#xiK').textContent = p ? `Now previewing · ${pad(i)}` : 'Now previewing';
  $('#xiT').textContent = p ? p.title : 'Pick a strip';
  $('#xiD').textContent = p ? p.desc : 'Hover a strip to preview a project, then click to open it.'; };
const mark = i => { stripEls.forEach((s, j) => s.classList.toggle('on', j === i)); sideEls.forEach((s, j) => s.classList.toggle('on', j === i)); info(i); };
side.addEventListener('mouseover', e => { const b = e.target.closest('button'); if (b) mark(+b.dataset.i); });
side.addEventListener('mouseleave', () => mark(-1));
strips.addEventListener('mouseover', e => { const b = e.target.closest('.strip'); if (!b) return; sideEls.forEach((s, j) => s.classList.toggle('on', j === +b.dataset.i)); info(+b.dataset.i); });
strips.addEventListener('mouseleave', () => { sideEls.forEach(s => s.classList.remove('on')); info(-1); });

let typing = 0, lastStrip = null;
function typeTerm(p) {
  clearInterval(typing);
  const el = $('#xdTerm'), lines = p.term; let li = 0, ci = 0;
  el.innerHTML = '';
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const draw = () => {
    el.innerHTML = lines.slice(0, li).map(([c, t]) => `<span class="${c}">${esc(t)}</span>`).join('\n') +
      (li < lines.length ? (li ? '\n' : '') + `<span class="${lines[li][0]}">${esc(lines[li][1].slice(0, ci))}</span>` : '') + '<span class="caret"></span>';
  };
  if (reduce) { li = lines.length; draw(); return; }
  typing = setInterval(() => {
    if (li >= lines.length) { clearInterval(typing); return; }
    ci += 2; if (ci >= lines[li][1].length) { li++; ci = 0; }
    draw();
  }, 22);
}
function openItem(i) {
  const p = LAB[i], s = stripEls[i]; lastStrip = s;
  $('#xdNum').textContent = pad(i); $('#xdKind').textContent = p.kind; $('#xdTitle').textContent = p.title; $('#xdDesc').textContent = p.desc;
  $('#xdTags').innerHTML = p.tags.map(t => `<li>${t}</li>`).join('');
  const go = $('#xdGo'); go.href = p.href; go.target = p.same ? '_self' : '_blank'; $('#xdGoTxt').textContent = p.go;
  $('#xdFile').textContent = p.file;
  detail.hidden = false; detail.scrollTop = 0;
  typeTerm(p);
  if (hasGsap() && getComputedStyle(detail).position === 'absolute') {
    const e = explorer.getBoundingClientRect(), r = s.getBoundingClientRect();
    const clip = `inset(${r.top - e.top}px ${e.right - r.right}px ${e.bottom - r.bottom}px ${r.left - e.left}px round 14px)`;
    gsap.timeline()
      .fromTo(detail, { clipPath: clip }, { clipPath: 'inset(0px 0px 0px 0px round 24px)', duration: 0.8, ease: 'expo.inOut' })
      .from(detail.querySelectorAll('.xback, .xd-text > *, .xd-term'), { opacity: 0, y: 24, duration: 0.5, stagger: 0.05, ease: 'power3.out' }, 0.45);
  } else if (hasGsap()) {
    gsap.from(detail, { opacity: 0, duration: 0.3 });
  }
  $('#xback').focus({ preventScroll: true });
}
function closeItem() {
  clearInterval(typing);
  const done = () => { detail.hidden = true; detail.style.clipPath = ''; detail.style.opacity = ''; lastStrip?.focus({ preventScroll: true }); };
  if (!hasGsap()) { done(); return; }
  gsap.timeline()
    .to(detail, { opacity: 0, duration: 0.4, ease: 'power2.in' })
    .add(done)
    .set(stripEls, { opacity: 0 })
    .to({}, { duration: 0.3 })
    .fromTo(stripEls, { clipPath: 'inset(100% 0% 0% 0%)', y: 30, opacity: 1 },
      { clipPath: 'inset(0% 0% 0% 0%)', y: 0, duration: 0.7, ease: 'expo.out', stagger: 0.06, clearProps: 'clipPath,transform' });
}
strips.addEventListener('click', e => { const b = e.target.closest('.strip'); if (b) openItem(+b.dataset.i); });
side.addEventListener('click', e => { const b = e.target.closest('button'); if (b) openItem(+b.dataset.i); });
$('#xback').addEventListener('click', closeItem);
addEventListener('keydown', e => { if (e.key === 'Escape' && !detail.hidden) closeItem(); });

/* ---------------- floating nav ---------------- */
const nav = $('#nav'), burger = $('#burger'), menu = $('#menu');
const onScroll = () => nav.classList.toggle('scrolled', scrollY > 40);
addEventListener('scroll', onScroll, { passive: true }); onScroll();
burger.addEventListener('click', () => {
  const open = burger.getAttribute('aria-expanded') !== 'true';
  burger.setAttribute('aria-expanded', open); menu.classList.toggle('open', open);
});
menu.addEventListener('click', e => { if (e.target.closest('a')) { burger.setAttribute('aria-expanded', 'false'); menu.classList.remove('open'); } });
const navLinks = [...menu.querySelectorAll('a')];
const spy = new IntersectionObserver(entries => {
  entries.forEach(en => {
    if (!en.isIntersecting) return;
    const id = en.target.id || 'top';
    navLinks.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + id));
  });
}, { rootMargin: '-45% 0px -50% 0px' });
[$('.hero'), $('#projects'), $('#skills'), $('#ctf'), $('#contact')].forEach(s => spy.observe(s));

/* ---------------- custom cursor (whole page, mouse only) ---------------- */
const cursor = $('#cursor');
let ringHook = null; // lets the mask reveal ride on the cursor ring
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  document.documentElement.classList.add('has-cur');
  let mx = -100, my = -100, rx = -100, ry = -100, cr = 0;
  const loop = () => {
    rx += (mx - rx) * (reduce ? 1 : 0.2); ry += (my - ry) * (reduce ? 1 : 0.2);
    cursor.style.setProperty('--rx', rx + 'px'); cursor.style.setProperty('--ry', ry + 'px');
    if (ringHook) ringHook(rx, ry);
    cr = (Math.abs(mx - rx) + Math.abs(my - ry) > 0.2) ? requestAnimationFrame(loop) : 0;
  };
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    mx = e.clientX; my = e.clientY;
    cursor.style.setProperty('--dx', mx + 'px'); cursor.style.setProperty('--dy', my + 'px');
    cursor.classList.add('on');
    if (!cr) cr = requestAnimationFrame(loop);
  }, { passive: true });
  document.addEventListener('pointerover', e => {
    cursor.classList.toggle('link', !!e.target.closest('a, button, .strip, .pills li'));
  });
  document.documentElement.addEventListener('mouseleave', () => cursor.classList.remove('on'));
  addEventListener('pointerdown', () => cursor.classList.add('down'));
  addEventListener('pointerup', () => cursor.classList.remove('down'));
}

/* ---------------- Behind The Mask ---------------- */const stage = $('#stage'), hero = $('.hero'), hint = $('#hint');
const touchOnly = matchMedia('(hover: none)').matches;
if (touchOnly) $('#hintTxt').textContent = "Tap to find the hero behind the suit";
const FACE = [0.47, 0.18];
let x = 0, y = 0, r = 0, tx = 0, ty = 0, tr = 0, raf = 0, touched = false, open = false;
const radius = () => 30;
const paint = () => {
  const s = stage.style;
  s.setProperty('--x', x + 'px'); s.setProperty('--y', y + 'px'); s.setProperty('--r', r + 'px');
  s.setProperty('--px', x + 'px'); s.setProperty('--py', y + 'px');
  s.setProperty('--o', open || cursor.classList.contains('mask') ? 0 : Math.min(1, r / 20));
  cursor.style.setProperty('--lr', r + 'px');
};
const tick = () => {
  const k = reduce ? 1 : 0.15;
  x += (tx - x) * k; y += (ty - y) * k; r += (tr - r) * (reduce ? 1 : 0.18);
  paint();
  raf = (Math.abs(tx - x) + Math.abs(ty - y) + Math.abs(tr - r) > 0.3) ? requestAnimationFrame(tick) : 0;
};
const go = () => { if (!raf) raf = requestAnimationFrame(tick); };
const toFace = () => { tx = stage.offsetWidth * FACE[0]; ty = stage.offsetHeight * FACE[1]; };
toFace(); x = tx; y = ty; paint();
if (document.documentElement.classList.contains('has-cur')) ringHook = (px, py) => {
  const b = stage.getBoundingClientRect();
  x = tx = px - b.left; y = ty = py - b.top; paint();
};
const used = () => { if (!touched) { touched = true; hint.classList.add('gone'); } };

hero.addEventListener('pointermove', e => {
  if (e.pointerType === 'touch') return;
  const b = stage.getBoundingClientRect();
  const px = e.clientX - b.left, py = e.clientY - b.top;
  if (!ringHook) { tx = px; ty = py; }
  const inside = px > -30 && px < b.width + 30 && py > -30 && py < b.height + 30;
  tr = inside ? radius() : 0;
  cursor.classList.toggle('mask', inside);
  if (inside) used();
  go();
});
hero.addEventListener('pointerleave', () => { cursor.classList.remove('mask'); if (!open) { tr = 0; go(); } });
stage.addEventListener('click', e => {
  if (e.pointerType === 'mouse' || (!e.pointerType && !touchOnly)) return; // mouse uses hover
  used(); open = !open;
  toFace(); tr = open ? stage.offsetHeight * 1.1 : 0; go();
});
addEventListener('resize', () => { if (open) { toFace(); tr = stage.offsetHeight * 1.1; go(); } });
setTimeout(() => { if (touched) return; toFace(); tr = radius() * 0.9; go();
  setTimeout(() => { if (!touched) { tr = 0; go(); } }, 1300); }, reduce ? 600 : 2300);

/* ---------------- GSAP motion ---------------- */
if (hasGsap()) {
  gsap.registerPlugin(ScrollTrigger);
  const tl = gsap.timeline();
  tl.from('.word span', { clipPath: 'inset(100% 0 0 0)', yPercent: 30, duration: 0.9, ease: 'power4.out', stagger: 0.05 })
    .from('.stage', { opacity: 0, scale: 1.05, duration: 1.2, ease: 'power2.out', transformOrigin: '50% 100%' }, 0.2)
    .from('.glow', { opacity: 0, duration: 1.2 }, 0.2)
    .from('.nav', { y: -30, opacity: 0, duration: 0.8, ease: 'power3.out' }, 0.1)
    .from('.script', { opacity: 0, y: 20, duration: 0.6 }, 0.5)
    .from('.name .line span', { yPercent: 100, y: 40, duration: 0.8, ease: 'power3.out', stagger: 0.1 }, 0.55)
    .from('.title, .bio, .world, .side, .hint, .scrolldown', { opacity: 0, y: 20, duration: 0.6, stagger: 0.08 }, 0.8);

  gsap.to('.word', { y: () => innerHeight * 0.4, ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

  gsap.utils.toArray('.reveal').forEach(sec => {
    gsap.from(sec.children, { opacity: 0, y: 30, duration: 0.6, ease: 'power2.out', stagger: 0.08,
      scrollTrigger: { trigger: sec, start: 'top 80%', once: true } });
  });
  // strips enter one by one, rising out of a clip, the first time the lab is seen
  gsap.fromTo(stripEls, { clipPath: 'inset(100% 0% 0% 0%)', y: 30 },
    { clipPath: 'inset(0% 0% 0% 0%)', y: 0, duration: 0.7, ease: 'expo.out', stagger: 0.06, clearProps: 'clipPath,transform',
      scrollTrigger: { trigger: '#explorer', start: 'top 70%', once: true } });
  gsap.utils.toArray('.plat .bar b').forEach(b => gsap.from(b, { width: 0, duration: 1.1, ease: 'power2.out',
    scrollTrigger: { trigger: b, start: 'top 90%', once: true } }));

  document.querySelectorAll('[data-count]').forEach(el => {
    const n = +el.dataset.count, suf = el.dataset.suffix || '', o = { v: 0 };
    el.textContent = '0' + suf;
    gsap.to(o, { v: n, duration: 1.4, ease: 'power2.out', onUpdate: () => { el.textContent = Math.round(o.v) + suf; },
      scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
  });
}

/* ---------------- contact: live terminal ---------------- */
(() => {
  const out = $('#tOut'), form = $('#tForm'), input = $('#tCmd'), term = $('#term');
  if (!out) return;
  const EMAIL = 'student@security.dev', GHURL = 'https://github.com/imrnzqwan';
  const line = (parts, cls) => {
    const p = document.createElement('p'); if (cls) p.className = cls;
    (Array.isArray(parts) ? parts : [parts]).forEach(x => {
      if (typeof x === 'string') p.append(x);
      else if (x.href) { const a = document.createElement('a'); a.href = x.href; a.textContent = x.text;
        if (/^https:/.test(x.href)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; } p.append(a); }
      else { const s = document.createElement('span'); s.className = x.c; s.textContent = x.t; p.append(s); }
    });
    out.append(p); out.scrollTop = out.scrollHeight;
  };
  const CMDS = {
    help: () => ['Available commands:',
      { c: 'hl', t: '\n  whoami   about    skills   projects   ctf' }, { c: 'hl', t: '\n  contact  socials  ls       date       clear' },
      { c: 'dim', t: '\n  ...and maybe a flag hidden somewhere.' }],
    whoami: () => [{ c: 'ok', t: 'rangkheng' }, ' | cybersecurity student, CTF player, aspiring security researcher'],
    about: () => ['I break systems to make them safer. Studying Computer Science (InfoSec),',
      'grinding CTFs on TryHackMe and HackTheBox, building small security tools in Python.'],
    skills: () => [{ c: 'hl', t: 'offense ' }, 'pentesting, web app security, network exploitation',
      { c: 'hl', t: '\nanalysis' }, ' reverse engineering, forensics, OSINT, crypto',
      { c: 'hl', t: '\ntooling ' }, ' Burp, Nmap, Metasploit, Wireshark, Ghidra, Python, Bash'],
    projects: () => LAB.filter(p => !p.same).map((p, i) => ({ c: i ? '' : 'ok', t: `\n  ${pad(i)}  ${p.title.padEnd(26)} ${p.kind}` })).concat(['\nScroll up to the lab to open one.']),
    ctf: () => CTFS.map(c => `\n  ${c.yr}  ${c.title.padEnd(16)} ${c.kind.split('· ')[1] || ''}`),
    contact: () => ['email   ', { href: 'mailto:' + EMAIL, text: EMAIL }, '\ngithub  ', { href: GHURL, text: 'github.com/imrnzqwan' }, '\nstatus  ', { c: 'ok', t: 'open to internships' }],
    socials: () => CMDS.contact(),
    ls: () => [{ c: 'hl', t: 'about.txt  projects/  writeups/  contact.txt  .flag' }],
    'ls -la': () => CMDS.ls(),
    date: () => [new Date().toString()],
    'cat .flag': () => [{ c: 'ok', t: 'flag{y0u_r34d_th3_s0urc3_0f_my_h34rt}' }, { c: 'dim', t: '  nice. now hire me :)' }],
    'cat flag.txt': () => [{ c: 'err', t: 'cat: flag.txt: No such file or directory' }, { c: 'dim', t: '  (hint: it is hidden)' }],
    'cat contact.txt': () => CMDS.contact(),
    'cat about.txt': () => CMDS.about(),
    'sudo hire-me': () => [{ c: 'p', t: '[sudo] password for recruiter: ' }, '********\n', { c: 'ok', t: 'Access granted. ' }, 'Opening mail client...'],
    sudo: () => [{ c: 'err', t: 'rangkheng is not in the sudoers file. This incident will be reported.' }],
    exit: () => [{ c: 'dim', t: 'There is no escape. Try "contact" instead.' }],
    'rm -rf /': () => [{ c: 'err', t: 'Nice try.' }],
  };
  const hist = []; let hi = 0;
  const run = cmd => {
    const raw = cmd.slice(0, 60).trim(); const key = raw.toLowerCase().replace(/\s+/g, ' ');
    line([{ c: 'p', t: '└─$ ' }, raw]);
    if (!key) return;
    hist.push(raw); hi = hist.length;
    if (key === 'clear') { out.textContent = ''; return; }
    if (key.startsWith('echo ')) { line(raw.slice(5)); return; }
    const f = CMDS[key] || (key.startsWith('sudo ') && key !== 'sudo hire-me' ? CMDS.sudo : null);
    if (!f) { line([{ c: 'err', t: `zsh: command not found: ${raw.split(' ')[0]}` }, { c: 'dim', t: '  (type "help")' }]); return; }
    line(f());
    if (key === 'sudo hire-me') setTimeout(() => { location.href = 'mailto:' + EMAIL + '?subject=Internship%20opportunity'; }, 900);
  };
  form.addEventListener('submit', e => { e.preventDefault(); run(input.value); input.value = ''; });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowUp' && hi > 0) { input.value = hist[--hi]; e.preventDefault(); }
    else if (e.key === 'ArrowDown') { hi = Math.min(hist.length, hi + 1); input.value = hist[hi] || ''; e.preventDefault(); }
  });
  term.addEventListener('click', e => { if (!e.target.closest('a')) input.focus({ preventScroll: true }); });
  $('#chips').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { run(b.textContent); input.focus({ preventScroll: true }); } });

  // boot sequence: type "whoami" then "help" the first time the terminal is seen
  line({ c: 'dim', t: 'Kali GNU/Linux 2026.4  ·  type "help" to get started' });
  const typeRun = (cmd, done) => {
    if (reduce) { run(cmd); done && done(); return; }
    let i = 0; const t = setInterval(() => { input.value = cmd.slice(0, ++i);
      if (i >= cmd.length) { clearInterval(t); setTimeout(() => { input.value = ''; run(cmd); done && done(); }, 250); } }, 70);
  };
  new IntersectionObserver((en, ob) => {
    if (!en[0].isIntersecting) return; ob.disconnect();
    setTimeout(() => typeRun('whoami', () => setTimeout(() => typeRun('help'), 500)), 500);
  }, { threshold: 0.5 }).observe(term);
})();