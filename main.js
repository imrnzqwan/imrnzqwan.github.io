const $ = (s, el = document) => el.querySelector(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hasGsap = () => window.gsap && !reduce;

/* ---------------- intro: glitch comic title sequence ---------------- */
/* ---------------- sound: plays on its own (sound.js) ----------------
   Sound is on by default. Browsers keep audio silent until the visitor's first
   click, tap or key press, so the audio is resumed on that first gesture. */
const SND = window.SND, sndBtn = $('#snd');
let sndPref = 'on'; try { sndPref = localStorage.getItem('snd') || 'on'; } catch (e) { /* ignore */ }
const soundWanted = () => sndPref !== 'off' && !!SND;
const setMusic = (on, save = true) => {
  if (!SND || !sndBtn) return;
  if (on) { SND.unlock(); SND.music.start(); } else SND.music.stop();
  sndBtn.setAttribute('aria-pressed', String(on));
  sndBtn.setAttribute('aria-label', on ? 'Pause background music' : 'Play background music');
  if (save) { sndPref = on ? 'on' : 'off'; try { localStorage.setItem('snd', sndPref); } catch (e) { /* ignore */ } }
};
let unlockedAt = 0;
if (SND) {
  SND.unlock(); // allowed straight away on sites the browser already trusts
  SND.onState = live => sndBtn && sndBtn.classList.toggle('live', live);
  const wake = () => {
    if (SND.running()) return;
    if (soundWanted()) { SND.unlock(); unlockedAt = performance.now(); }
  };
  ['pointerdown', 'keydown', 'touchstart'].forEach(t => addEventListener(t, wake, { capture: true, passive: true }));
} else if (sndBtn) sndBtn.hidden = true;
if (sndBtn) sndBtn.addEventListener('click', () => {
  // the click that only woke the audio up should not also switch it off
  if (performance.now() - unlockedAt < 600) return setMusic(true);
  setMusic(!(SND.music.playing && SND.running()));
});

function runIntro() {
  const el = $('#intro');
  if (!el) return Promise.resolve();
  let seen = false;
  try { seen = sessionStorage.getItem('introSeen') === '1'; } catch (e) { /* storage blocked */ }
  if (seen) {
    el.remove();
    if (soundWanted()) setMusic(true, false);
    return Promise.resolve();
  }
  document.documentElement.classList.add('intro-lock');
  const stage = $('#iStage'), k = matchMedia('(max-width: 767px)').matches ? 0.5 : 1;
  const SLICES = 5, rnd = (a, b) => a + Math.random() * (b - a), sign = () => (Math.random() < 0.5 ? -1 : 1);
  const build = (cls, inner) => {
    const e = document.createElement('div'); e.className = 'emb ' + cls;
    e.innerHTML = `<div class="layer c">${inner}</div><div class="layer r">${inner}</div>` +
      `<div class="layer m">${Array.from({ length: SLICES }, () => `<div class="slice">${inner}</div>`).join('')}</div>`;
    [...e.querySelectorAll('.slice')].forEach((s, i) => s.style.setProperty('clip-path', `inset(${i * 100 / SLICES}% 0 ${(SLICES - 1 - i) * 100 / SLICES}% 0)`));
    stage.append(e); return e;
  };
  const embs = [build('nm', '<span class="w">saki1k0</span>')];

  let stopped = false, jitter = 0, resolve;
  let soundOn = false;
  const fx = (name, ...a) => { if (soundOn && SND && SND.running() && !stopped) SND.sfx[name](...a); }; // silent until the browser allows audio
  const done = new Promise(r => { resolve = r; });
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const finish = () => {
    if (stopped) return; stopped = true; clearInterval(jitter);
    try { sessionStorage.setItem('introSeen', '1'); } catch (e) { /* ignore */ }
    const a = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: reduce ? 200 : 600, easing: 'cubic-bezier(.7,0,.3,1)', fill: 'forwards' });
    document.documentElement.classList.remove('intro-lock');
    resolve();
    if (soundOn) setMusic(true, false);
    a.onfinish = () => el.remove();
    setTimeout(() => el.remove(), 900); // in case animations are paused (background tab)
  };
  $('#iSkip').addEventListener('click', finish);
  addEventListener('keydown', e => { if (e.key === 'Escape') finish(); });

  const slide = (e, dur, frames) => [...e.querySelectorAll('.slice')].forEach(s =>
    s.animate(frames().map(x => ({ transform: `translateX(${x}px)` })), { duration: dur, easing: `steps(${frames().length + 3})`, fill: 'forwards' }));
  const show = async (e, hold, last) => {
    embs.forEach(x => { x.style.visibility = x === e ? 'visible' : 'hidden'; });
    const r = e.querySelector('.layer.r'), c = e.querySelector('.layer.c');
    if (last) { fx('impact'); fx('glitch', 0.3, 0.6); } else fx('glitch', 0.4, 1);
    e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: 'steps(5)', fill: 'forwards' });
    slide(e, 400, () => [sign() * rnd(20, 40) * k, sign() * rnd(8, 20) * k, 0]);
    jitter = setInterval(() => {
      r.style.transform = `translate(${-rnd(2, 6) * k}px,${rnd(-2, 2) * k}px)`;
      c.style.transform = `translate(${rnd(2, 6) * k}px,${rnd(-2, 2) * k}px)`;
    }, 110);
    setTimeout(() => { if (!stopped) { fx('glitch', 0.15, 0.5); slide(e, 150, () => [sign() * rnd(10, 30) * k, sign() * rnd(6, 16) * k, 0]); } }, 400 + hold / 2);
    await sleep(400 + hold);
    clearInterval(jitter);
    if (stopped || last) return;
    fx('whoosh');
    r.animate([{ transform: r.style.transform }, { transform: `translate(${-12 * k}px,0)` }], { duration: 300, fill: 'forwards' });
    c.animate([{ transform: c.style.transform }, { transform: `translate(${12 * k}px,0)` }], { duration: 300, fill: 'forwards' });
    e.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.04)' }], { duration: 300, fill: 'forwards' });
    await sleep(300);
    e.style.visibility = 'hidden'; // guarantee it is gone even if animations lag (background tab, slow device)
    await sleep(120);
  };
  // start screen: the key press / tap is the gesture browsers need before audio can play
  const gate = $('#iGate'), mute = $('#iMute');
  el.classList.add('gated');
  const entered = new Promise(res => {
    let went = false;
    const go = withSound => {
      if (went || stopped) return; went = true;
      removeEventListener('keydown', onKey, true);
      soundOn = withSound && !!SND;
      if (soundOn) { SND.unlock(); SND.sfx.power(); try { localStorage.setItem('snd', 'on'); } catch (e) { /* ignore */ } sndPref = 'on'; }
      gate.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: 'steps(4)', fill: 'forwards' });
      setTimeout(() => { gate.remove(); el.classList.remove('gated'); res(); }, 320);
    };
    const onKey = e => {
      if (e.key === 'Escape' || e.key === 'Tab' || e.key === 'Shift' || e.altKey || e.ctrlKey || e.metaKey) return; // Esc skips, Tab reaches the mute link
      if (document.activeElement === mute && (e.key === 'Enter' || e.key === ' ')) return; // let the button handle it
      e.preventDefault(); go(true);
    };
    addEventListener('keydown', onKey, true);
    gate.addEventListener('click', e => { if (e.target !== mute) go(true); });
    mute.addEventListener('click', () => go(false));
  });
  (async () => {
    await entered;
    if (stopped) return;
    if (reduce) {
      const n = embs[embs.length - 1];
      n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, fill: 'forwards' });
      await sleep(900); finish(); return;
    }
    for (let i = 0; i < embs.length && !stopped; i++) await show(embs[i], i === embs.length - 1 ? 1500 : 650, i === embs.length - 1);
    finish();
  })();
  return done;
}
const introDone = runIntro();
/* ---------------- content ---------------- */
// Terminal lines are shortened from real results of each project. Leave href out while a project has no public page.
const GH = 'https://github.com/imrnzqwan';
const LAB = [
  { title: 'TeleJaga', kind: 'Featured · Web app', tags: ['JavaScript', 'Phishing', 'MITRE ATT&CK', 'STIX 2.1'], href: GH + '/telejaga', go: 'View on GitHub',
    desc: 'Checks suspicious Telegram messages, links, QR codes and APK files inside the browser, then investigates the domain and links related cases. Tested on 5,485 reported scam texts: it flags 40%, and the tool says so.',
    file: 'telejaga', img: 'work/telejaga.webp',
    term: [['d', '> Scan QR ni dapat RM300, sedekah sikit'], ['d', '  bantuan-tng[.]inst-my[.]example/claim'], ['r', 'High risk. Do not click or reply.'], ['r', '- Combines bait with an outside link'], ['g', 'T1566.002 Spearphishing Link']] },
  { title: 'AutoRecon Framework', kind: 'Recon tool', tags: ['Python', 'Nmap', 'Gobuster', 'Nikto', 'Docker'], href: GH + '/autorecon', go: 'View on GitHub',
    desc: 'One command that chains Nmap, Gobuster and Nikto into a single report for CTFs and authorised tests. It refuses public targets without confirmation and comes with its own isolated Docker lab.',
    file: 'autorecon.py',
    term: [['d', '$ python3 autorecon.py target.lab.test'], ['g', '[+] open: 80'], ['g', '    80/tcp  http  Apache httpd 2.2.8'], ['r', '[+] 6 paths, 13 nikto findings'], ['d', '[*] report: out/target.lab.test/report.md']] },
  { title: 'PhishDetect ML', kind: 'Machine learning', tags: ['Python', 'scikit-learn', 'Text classification'], href: GH + '/phishdetect-ml', go: 'View on GitHub',
    desc: 'Scores a URL for phishing without opening it. Trained on 140,891 URLs and 86% accurate on a dataset it never saw, after removing the shortcuts that let one simple rule score 99.6% on a popular benchmark.',
    file: 'detect.py',
    term: [['d', '$ python detect.py -f urls.txt'], ['g', 'KNOWN   maybank2u[.]com[.]my'], ['r', 'PHISH   telegram-verify[.]example/login'], ['g', 'LOW     en[.]wikipedia[.]org/wiki/Malaysia'], ['d', 'unseen dataset: 86.0% accuracy']] },
];
const CTF_EVENTS = [
  ['Finalist', 'Taming CTF 2026'],
  ['Top 4', 'Clicq CTF'],
  ['Top 34', 'Hack@10 CTF', 'Preliminary round'],
  ['Active', 'Hack The Box player'],
];
const GROUPS = [
  ['Offensive security', 'target', ['Penetration Testing', 'Web App Security', 'Network Exploitation', 'OWASP Top 10']],
  ['Tools', 'wrench', ['Metasploit', 'Burp Suite', 'Nmap', 'Wireshark', 'Ghidra']],
  ['Analysis', 'search', ['Digital Forensics', 'Reverse Engineering', 'Cryptography', 'OSINT']],
  ['Code & platforms', 'term', ['Python', 'Bash', 'C / C++', 'JavaScript', 'Kali Linux', 'Docker']],
];
const TILES = [
  ['Pentesting', 'target', 'Web and network practice, always in scope.'],
  ['CTF', 'flag', 'Finalist at Taming CTF 2026, active on Hack The Box.'],
  ['Tooling', 'term', 'TeleJaga, AutoRecon and PhishDetect ML.'],
  ['Reporting', 'doc', 'Findings written so they can be fixed.'],
];
const PATHS = {
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.500-4.500"/>',
  term: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3M13 15h4"/>',
  wrench: '<path d="M14.500 6.500a4.500 4.500 0 0 0-6 5.700L3 17.700 6.300 21l5.500-5.500a4.500 4.500 0 0 0 5.700-6L14.500 12.500 11.500 9.500z"/>',
  flag: '<path d="M5 21V4h11l-2 4 2 4H5"/>',
  doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
};
const STEPS = [
  ['Recon', 'Map the target: ports, services, subdomains and people.', '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/>'],
  ['Enumerate', 'Dig into each service for versions, users and weak spots.', '<path d="M4 6h16M4 12h10M4 18h6"/>'],
  ['Exploit', 'Turn a weakness into access, carefully and in scope.', '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13 6l-2 12"/>'],
  ['Escalate', 'Move from user to root and see how far it reaches.', '<path d="M12 19V5M6 11l6-6 6 6"/>'],
  ['Report', 'Write it up clearly so it gets fixed, and share the lesson.', '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>'],
];
const CERTS = [
  ['Degree in Computer Science', 'Current. Focus on information security'],
  ['Certified Red Team Analyst (CRTA)', 'CyberWarFare Labs, Nov 2026', 'certs/crta.webp'],
  ['Network Penetration Tester Course', '0day Academy'],
  ['Social Engineering and Phishing Course', '0day Academy'],
  ['Cisco Certified Network Associate (CCNA) 1', 'Cisco'],
];

const ICON = p => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const pad = i => String(i + 1).padStart(2, '0');
const svg = k => ICON(PATHS[k]);
$('#tiles').innerHTML = TILES.map(([t, k, d]) => `<li class="gl">${svg(k)}<h3>${t}</h3><p>${d}</p></li>`).join('');
$('#groups').innerHTML = GROUPS.map(([t, k, l]) => `<li class="gl"><h3>${svg(k)}${t}</h3><ul>${l.map(s => `<li>${s}</li>`).join('')}</ul></li>`).join('');
$('#steps').innerHTML = STEPS.map(([t, d, p], i) => `<li class="gl t${i}"><span class="n">${pad(i)}</span><h3>${t}</h3><p>${d}</p>${ICON(p)}</li>`).join('') +
  '<li class="gl say"><blockquote>The quieter you become, the more you are able to hear.</blockquote><p>Kali Linux motto</p></li>';
$('#tl').innerHTML = CTF_EVENTS.map(([rank, name, note]) => `<li class="gl"><b>${rank}</b><div><h3>${name}</h3>${note ? `<p>${note}</p>` : ''}</div></li>`).join('');
$('#plat').innerHTML = CERTS.map(([n, d, cert]) => `<li><div class="gl"><h3>${n}</h3><p>${d}</p>${cert ? `<a class="cert" href="${cert}" target="_blank" rel="noopener">View certificate</a>` : ''}</div></li>`).join('');
$('#yr').textContent = new Date().getFullYear();

/* ---------------- featured projects: accordion ---------------- */
const acc = $('#acc'), esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
acc.innerHTML = LAB.map((p, i) => `
  <article class="proj" data-i="${i}">
    ${p.img ? `<img class="p-img" src="${p.img}" alt="" loading="lazy">` : `<div class="p-term" aria-hidden="true"><div class="tbar"><i></i><i></i><i></i><span>${p.file}</span></div><pre class="tbody"></pre></div>`}
    <button class="p-tab" type="button" aria-expanded="false" aria-controls="pb${i}"><span class="p-n">${pad(i)}</span><span class="p-vt">${p.title}</span></button>
    <div class="p-body" id="pb${i}">
      <p class="p-kind">${p.kind}</p>
      <h3>${p.title}</h3>
      <p class="p-desc">${p.desc}</p>
      <ul class="p-tags">${p.tags.map(t => `<li>${t}</li>`).join('')}</ul>
      <a class="pbtn is-main" href="${p.href}" target="_blank" rel="noopener noreferrer">${p.go} <svg class="ic"><use href="#arr"/></svg></a>
    </div>
  </article>`).join('');
const projs = [...acc.children];
let typing = 0;
function typeTerm(el, lines) {
  clearInterval(typing);
  let li = 0, ci = 0;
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
let cur = -1;
function openProj(i) {
  if (i === cur) return;
  cur = i;
  projs.forEach((p, k) => {
    const on = k === i;
    p.classList.toggle('on', on);
    $('.p-tab', p).setAttribute('aria-expanded', String(on));
    $('.p-body', p).inert = !on;
  });
  const t = $('.tbody', projs[i]);
  if (t) typeTerm(t, LAB[i].term); else clearInterval(typing);
}
openProj(0);
// a short pause before opening, so crossing the row does not flip every card
let hoverT = 0;
acc.addEventListener('pointerover', e => {
  const p = e.target.closest('.proj');
  if (e.pointerType !== 'mouse' || !p || matchMedia('(max-width: 767px)').matches) return;
  clearTimeout(hoverT); hoverT = setTimeout(() => openProj(+p.dataset.i), 110);
});
acc.addEventListener('pointerleave', () => clearTimeout(hoverT));
acc.addEventListener('click', e => { const p = e.target.closest('.p-tab'); if (p) openProj(+p.closest('.proj').dataset.i); });

/* ---------------- contact form: writes the email, sends nothing itself ---------------- */
$('#cform').addEventListener('submit', e => {
  e.preventDefault();
  const f = new FormData(e.target), v = k => String(f.get(k) || '').trim();
  location.href = `mailto:imrnzqwan@gmail.com?subject=${encodeURIComponent(v('subject') || 'Message from ' + v('name'))}&body=${encodeURIComponent(v('message') + '\n\n' + v('name'))}`;
  $('#fnote').textContent = 'Your email app should be open now. If not, write to imrnzqwan@gmail.com.';
});

/* ---------------- floating nav ---------------- */
const nav = $('#nav'), burger = $('#burger'), menu = $('#menu');
const onScroll = () => {
  nav.classList.toggle('scrolled', scrollY > 40);
  const max = document.documentElement.scrollHeight - innerHeight;
  $('#progress').style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
};
addEventListener('scroll', onScroll, { passive: true }); onScroll();
burger.addEventListener('click', () => {
  const open = burger.getAttribute('aria-expanded') !== 'true';
  burger.setAttribute('aria-expanded', open); menu.classList.toggle('open', open);
});
menu.addEventListener('click', e => { if (e.target.closest('a')) { burger.setAttribute('aria-expanded', 'false'); menu.classList.remove('open'); } });
const navLinks = [...menu.querySelectorAll('a')];
// the outline pill slides to the current section
const pill = $('.navpill');
const movePill = () => {
  const a = navLinks.find(l => l.classList.contains('on'));
  pill.style.opacity = a ? 1 : 0;
  if (a) { pill.style.width = a.offsetWidth + 'px'; pill.style.height = a.offsetHeight + 'px'; pill.style.transform = `translate(${a.offsetLeft}px,${a.offsetTop}px)`; }
};
addEventListener('resize', movePill);
document.fonts?.ready.then(movePill);
const spy = new IntersectionObserver(entries => {
  entries.forEach(en => {
    if (!en.isIntersecting) return;
    const id = en.target.id || 'top';
    navLinks.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + (id === 'skills' ? 'about' : id)));
    movePill();
  });
}, { rootMargin: '-45% 0px -50% 0px' });
[$('.hero'), $('#about'), $('#skills'), $('#projects'), $('#ctf'), $('#method'), $('#contact')].forEach(s => spy.observe(s));

/* ---------------- light that follows the pointer inside cards ---------------- */
document.addEventListener('pointermove', e => {
  const g = e.pointerType === 'mouse' && e.target.closest('.gl');
  if (!g) return;
  const b = g.getBoundingClientRect();
  g.style.setProperty('--mx', e.clientX - b.left + 'px'); g.style.setProperty('--my', e.clientY - b.top + 'px');
}, { passive: true });

/* ---------------- GSAP motion ----------------
   None of this runs with reduced motion. Never give an element animated here a
   CSS transition on opacity or transform: the two fight and it can stick. */
if (hasGsap()) {
  gsap.registerPlugin(ScrollTrigger);
  const me = $('.me'), NAME = me.dataset.text;

  // the name decodes from random characters, then glitches now and then
  const decode = () => {
    const pool = '#$%&/<>*+=?01', o = { n: 0 };
    gsap.to(o, { n: NAME.length, duration: 1.1, ease: 'power1.inOut',
      onUpdate: () => { const k = Math.floor(o.n); me.textContent = NAME.slice(0, k) + [...NAME.slice(k)].map(ch => ch === ' ' ? ' ' : pool[Math.random() * pool.length | 0]).join(''); },
      onComplete: () => { me.textContent = NAME; } });
  };
  const zap = () => { me.classList.add('zap'); setTimeout(() => me.classList.remove('zap'), 420); };

  const tl = gsap.timeline({ paused: true });
  introDone.then(() => tl.play());
  tl.from('.word span', { clipPath: 'inset(100% 0 0 0)', yPercent: 30, duration: 0.9, ease: 'power4.out', stagger: 0.05 })
    .from('.stage', { opacity: 0, scale: 1.05, duration: 1.2, ease: 'power2.out', transformOrigin: '50% 100%' }, 0.2)
    .from('.glow', { opacity: 0, duration: 1.2 }, 0.2)
    .from('.nav', { y: -30, opacity: 0, duration: 0.8, ease: 'power3.out' }, 0.1)
    .from('.name .line > span', { yPercent: 100, y: 40, duration: 0.8, ease: 'power3.out', stagger: 0.1 }, 0.5)
    .add(decode, 0.6)
    .from('.bio, .acts, .stamp, .mouse', { opacity: 0, y: 24, duration: 0.7, ease: 'power3.out', stagger: 0.06 }, 0.75)
    .add(() => { heroDepth(); zap(); setInterval(() => { if (!document.hidden && scrollY < innerHeight * 0.6) zap(); }, 5200); });

  // hero depth: layers separate on scroll and lean away from the pointer
  function heroDepth() {
    const mm = gsap.matchMedia(), st = { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 0.5 };
    mm.add('(min-width: 1024px)', () => {
      gsap.timeline({ scrollTrigger: st, defaults: { ease: 'none' } })
        .fromTo('.word', { opacity: 1 }, { opacity: 0, duration: 0.6 }, 0)
        .fromTo('.stage', { y: 0 }, { y: () => innerHeight * 0.16 }, 0)
        .fromTo('.hgrid', { x: 0, opacity: 1 }, { x: -90, opacity: 0, duration: 0.4 }, 0.05)
        .fromTo('.stamp', { x: 0, opacity: 1 }, { x: 90, opacity: 0, duration: 0.4 }, 0.05);
    });
    mm.add('(min-width: 1024px) and (hover: hover) and (pointer: fine)', () => {
      const to = (s, d) => gsap.quickTo(s, 'x', { duration: d, ease: 'power3.out' });
      const a = to('.stage', 0.9), b = to('.word', 1.3), hero = $('.hero');
      const move = e => { const k = e.clientX / innerWidth - 0.5; a(k * -22); b(k * 46); };
      hero.addEventListener('pointermove', move, { passive: true });
      // buttons pull slightly towards the pointer
      const off = [...document.querySelectorAll('.hero .pbtn')].map(btn => {
        const x = gsap.quickTo(btn, 'x', { duration: 0.35, ease: 'power3.out' }), y = gsap.quickTo(btn, 'y', { duration: 0.35, ease: 'power3.out' });
        const on = e => { const r = btn.getBoundingClientRect(); x((e.clientX - r.left - r.width / 2) * 0.18); y((e.clientY - r.top - r.height / 2) * 0.25); }, out = () => { x(0); y(0); };
        btn.addEventListener('pointermove', on); btn.addEventListener('pointerleave', out);
        return () => { btn.removeEventListener('pointermove', on); btn.removeEventListener('pointerleave', out); };
      });
      return () => { hero.removeEventListener('pointermove', move); off.forEach(f => f()); };
    });
  }
  gsap.to('.word', { y: () => innerHeight * 0.4, ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

  // section labels type in, headings wipe in from the left
  gsap.utils.toArray('.eye').forEach(el => gsap.fromTo(el, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.7,
    ease: `steps(${el.textContent.length})`, scrollTrigger: { trigger: el, start: 'top 88%', once: true } }));
  gsap.utils.toArray('.h, .a-title').forEach(el => gsap.fromTo(el, { clipPath: 'inset(-10% 100% -15% 0)', x: -40 }, { clipPath: 'inset(-10% 0% -15% 0)', x: 0, duration: 1, delay: 0.1,
    ease: 'power4.out', clearProps: 'clipPath,transform', scrollTrigger: { trigger: el, start: 'top 88%', once: true } }));
  gsap.utils.toArray('.reveal').forEach(sec => {
    const kids = [...sec.children].filter(k => !k.matches('.eye, .h, .hrow, .acc'));
    if (kids.length) gsap.from(kids, { opacity: 0, y: 40, duration: 0.6, ease: 'power3.out', stagger: 0.08,
      scrollTrigger: { trigger: sec, start: 'top 80%', once: true } });
  });
  gsap.utils.toArray('.tiles, .groups, .cards, .ranks, .time').forEach(list => {
    gsap.from(list.children, { opacity: 0, y: 30, duration: 0.6, ease: 'power3.out', stagger: 0.07,
      scrollTrigger: { trigger: list, start: 'top 85%', once: true } });
  });

  // about: the photo drifts, and the paragraph lights up word by word
  gsap.fromTo('.a-pic img', { yPercent: 5 }, { yPercent: -5, ease: 'none', scrollTrigger: { trigger: '.a-pic', start: 'top bottom', end: 'bottom top', scrub: 0.5 } });
  const lead = $('.a-lead');
  lead.innerHTML = lead.textContent.split(' ').map(w => `<span>${w}</span>`).join(' ');
  gsap.fromTo(lead.children, { opacity: 0.25 }, { opacity: 1, ease: 'none', stagger: 0.1, scrollTrigger: { trigger: lead, start: 'top 85%', end: 'top 50%', scrub: 0.4 } });

  // skills pop in group by group
  gsap.utils.toArray('.groups > li').forEach(g => gsap.from(g.querySelectorAll('ul li'), { scale: 0.7, opacity: 0, duration: 0.45, ease: 'back.out(2)', stagger: 0.05, delay: 0.25,
    scrollTrigger: { trigger: g, start: 'top 85%', once: true } }));

  // projects rise one after another
  gsap.fromTo('.proj', { clipPath: 'inset(100% 0% 0% 0% round 24px)' }, { clipPath: 'inset(0% 0% 0% 0% round 24px)', duration: 0.9, ease: 'power3.inOut', stagger: 0.12, clearProps: 'clipPath',
    scrollTrigger: { trigger: '.acc', start: 'top 80%', once: true } });

  gsap.fromTo('.time', { '--grow': 0 }, { '--grow': 1, ease: 'none', scrollTrigger: { trigger: '.time', start: 'top 75%', end: 'bottom 60%', scrub: true } });

  // method: each step switches on in order while scrolling
  const steps = [...document.querySelectorAll('.cards li:not(.say)')];
  ScrollTrigger.create({ trigger: '.cards', start: 'top 70%', end: 'bottom 75%',
    onUpdate: s => steps.forEach((li, i) => li.classList.toggle('lit', s.progress > i / steps.length)) });

  document.querySelectorAll('[data-count]').forEach(el => {
    const n = +el.dataset.count, suf = el.dataset.suffix || '', o = { v: 0 };
    el.textContent = '0' + suf;
    gsap.to(o, { v: n, duration: 1.4, ease: 'power2.out', onUpdate: () => { el.textContent = Math.round(o.v) + suf; },
      scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
  });
}
