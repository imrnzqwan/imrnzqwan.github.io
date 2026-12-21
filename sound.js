/* Sound for the site, all generated live with the Web Audio API.
   No audio files: the intro effects and the background track are original
   synthesis, so there is nothing copyrighted to license. */
(() => {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) { window.SND = null; return; }
  let ctx = null, master, sfxBus, musicBus, verb, noiseBuf;

  const init = () => {
    if (ctx) return ctx;
    ctx = new AC();
    ctx.onstatechange = () => { if (window.SND && window.SND.onState) window.SND.onState(ctx.state === 'running'); };
    master = ctx.createGain(); master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.55; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(master);
    // white noise source buffer
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // generated reverb impulse
    verb = ctx.createConvolver();
    const len = ctx.sampleRate * 3, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const ch = ir.getChannelData(c); for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    verb.buffer = ir;
    const verbOut = ctx.createGain(); verbOut.gain.value = 0.35;
    verb.connect(verbOut).connect(master);
    return ctx;
  };
  const unlock = () => { init(); if (ctx.state !== 'running') ctx.resume(); };
  const now = () => ctx.currentTime;

  const env = (g, t, a, peak, dec) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  };
  const noise = (t, dur, out) => {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    s.loopStart = Math.random(); s.loop = true;
    s.connect(out); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
    return s;
  };
  const osc = (type, f, t, dur, out) => {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    o.connect(out); o.start(t); o.stop(t + dur + 0.05); return o;
  };

  /* ---------------- intro sound effects ---------------- */
  const sfx = {
    // stuttering digital glitch: chopped noise + square blips
    glitch(len = 0.4, amt = 1) {
      if (!ctx) return; const t0 = now();
      const n = Math.round(6 + 6 * amt);
      for (let i = 0; i < n; i++) {
        const t = t0 + (i / n) * len + Math.random() * 0.02, d = 0.015 + Math.random() * 0.04;
        const g = ctx.createGain(); env(g, t, 0.002, 0.25 * amt, d);
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 800 + Math.random() * 5000; bp.Q.value = 2;
        noise(t, d + 0.02, bp); bp.connect(g).connect(sfxBus);
        if (Math.random() < 0.5) {
          const g2 = ctx.createGain(); env(g2, t, 0.002, 0.06 * amt, d);
          osc('square', 200 + Math.random() * 1600, t, d + 0.02, g2); g2.connect(sfxBus);
        }
      }
      // low thump on the first frame
      const g = ctx.createGain(); env(g, t0, 0.005, 0.5 * amt, 0.25);
      const o = osc('sine', 110, t0, 0.3, g); o.frequency.exponentialRampToValueAtTime(40, t0 + 0.25); g.connect(sfxBus);
    },
    // short filtered noise sweep between emblems
    whoosh(dur = 0.32, up = false) {
      if (!ctx) return; const t = now();
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
      f.frequency.setValueAtTime(up ? 400 : 3000, t);
      f.frequency.exponentialRampToValueAtTime(up ? 4000 : 300, t + dur);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.35, t + dur * 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      noise(t, dur, f); f.connect(g); g.connect(sfxBus); g.connect(verb);
    },
    // cinematic impact for the name: sub drop + noise crack + reverb tail
    impact() {
      if (!ctx) return; const t = now();
      const g = ctx.createGain(); env(g, t, 0.004, 0.9, 1.4);
      const o = osc('sine', 90, t, 1.5, g); o.frequency.exponentialRampToValueAtTime(32, t + 1.2);
      g.connect(sfxBus);
      const g2 = ctx.createGain(); env(g2, t, 0.002, 0.45, 0.35);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2500;
      noise(t, 0.4, lp); lp.connect(g2); g2.connect(sfxBus); g2.connect(verb);
      const g3 = ctx.createGain(); env(g3, t, 0.01, 0.12, 1.6);
      [220, 329.6, 440].forEach(fq => osc('sawtooth', fq, t, 1.7, g3));
      const lp3 = ctx.createBiquadFilter(); lp3.type = 'lowpass'; lp3.frequency.value = 1400;
      g3.connect(lp3); lp3.connect(sfxBus); lp3.connect(verb);
    },
    // click on the enter button
    power() {
      if (!ctx) return; const t = now();
      const g = ctx.createGain(); env(g, t, 0.005, 0.25, 0.35);
      const o = osc('triangle', 220, t, 0.4, g); o.frequency.exponentialRampToValueAtTime(880, t + 0.25);
      g.connect(sfxBus); g.connect(verb);
    },
  };

  /* ---------------- background track (original, generated) ----------------
     Dark cinematic synthwave in A minor, 92 BPM:
     Am - F - C - G, two bars each, pads + bass pulse + arpeggio + soft drums. */
  const BPM = 92, BEAT = 60 / BPM, STEP = BEAT / 4;            // 16th notes
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];  // Am F C G
  const ARP = [0, 1, 2, 1, 0, 2, 1, 2];
  let playing = false, timer = 0, step = 0, nextT = 0, bar = 0, musicOut, delay;

  const musicGraph = () => {
    if (musicOut) return;
    musicOut = ctx.createGain(); musicOut.gain.value = 1; musicOut.connect(musicBus);
    delay = ctx.createDelay(1); delay.delayTime.value = BEAT * 0.75;
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const dlp = ctx.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 2200;
    delay.connect(dlp).connect(fb).connect(delay); dlp.connect(musicOut);
  };
  const pad = (notes, t, dur) => {
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.05, t + 1.2); g.gain.setValueAtTime(0.05, t + dur - 0.6);
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.4);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 3;
    lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(1600, t + dur / 2); lp.frequency.linearRampToValueAtTime(700, t + dur);
    notes.forEach(m => [-7, 7].forEach(det => { const o = osc('sawtooth', mtof(m), t, dur + 0.5, lp); o.detune.value = det; }));
    lp.connect(g); g.connect(musicOut); g.connect(verb);
  };
  const bass = (m, t) => {
    const g = ctx.createGain(); env(g, t, 0.01, 0.22, STEP * 1.6);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
    osc('sawtooth', mtof(m - 12), t, STEP * 2, lp); osc('sine', mtof(m - 24), t, STEP * 2, lp);
    lp.connect(g).connect(musicOut);
  };
  const pluck = (m, t, v) => {
    const g = ctx.createGain(); env(g, t, 0.003, 0.07 * v, 0.22);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(4000, t); lp.frequency.exponentialRampToValueAtTime(600, t + 0.2);
    osc('square', mtof(m + 12), t, 0.3, lp); lp.connect(g); g.connect(musicOut); g.connect(delay);
  };
  const kick = t => {
    const g = ctx.createGain(); env(g, t, 0.002, 0.5, 0.32);
    const o = osc('sine', 120, t, 0.35, g); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); g.connect(musicOut);
  };
  const snare = t => {
    const g = ctx.createGain(); env(g, t, 0.002, 0.13, 0.2);
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1500;
    noise(t, 0.25, hp); hp.connect(g); g.connect(musicOut); g.connect(verb);
  };
  const hat = (t, v) => {
    const g = ctx.createGain(); env(g, t, 0.001, 0.035 * v, 0.04);
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000;
    noise(t, 0.06, hp); hp.connect(g).connect(musicOut);
  };

  const schedule = (s, t) => {
    const inBar = s % 16, chord = CHORDS[Math.floor(bar / 2) % 4], section = Math.floor(bar / 8) % 4;
    if (inBar === 0 && bar % 2 === 0) pad(chord, t, BEAT * 8);
    if (s % 2 === 0) bass(chord[0], t);                              // 8th-note bass pulse
    if (section >= 1) pluck(chord[ARP[(s / 2 | 0) % 8]], t, s % 4 === 0 ? 1 : 0.7); // arp joins after 8 bars
    if (section >= 2) {                                                // drums join after 16 bars
      if (inBar === 0 || inBar === 8) kick(t);
      if (inBar === 4 || inBar === 12) snare(t);
      if (s % 2 === 0) hat(t, inBar % 4 === 2 ? 1 : 0.6);
    }
    if (section === 3 && s % 2 === 1) pluck(chord[2] + 12, t, 0.35); // lift in the last section
  };
  const tick = () => {
    while (nextT < ctx.currentTime + 0.15) {
      schedule(step, nextT);
      nextT += STEP; step++;
      if (step % 16 === 0) bar++;
    }
  };
  const music = {
    start() {
      if (!ctx || playing) return;
      musicGraph(); playing = true;
      nextT = ctx.currentTime + 0.1;
      timer = setInterval(tick, 40);
      musicBus.gain.cancelScheduledValues(now());
      musicBus.gain.setValueAtTime(musicBus.gain.value, now());
      musicBus.gain.linearRampToValueAtTime(0.75, now() + 3);
    },
    stop() {
      if (!ctx || !playing) return;
      playing = false;
      musicBus.gain.cancelScheduledValues(now());
      musicBus.gain.setValueAtTime(musicBus.gain.value, now());
      musicBus.gain.linearRampToValueAtTime(0, now() + 0.8);
      setTimeout(() => { if (!playing) clearInterval(timer); }, 900);
    },
    get playing() { return playing; },
  };

  // pause everything while the tab is hidden
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else if (playing) ctx.resume(); // resume only works after a gesture
  });

  window.SND = { unlock, sfx, music, running: () => !!ctx && ctx.state === 'running', onState: null };
})();
