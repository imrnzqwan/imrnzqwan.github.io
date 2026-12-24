/* Dotted globe on a canvas. Lit points are the hosting countries of saved cases, joined to Malaysia. */
window.TeleGlobe = (function () {
  'use strict';
  const HOME = [3.1, 101.7];
  const PLACES = { US: [39, -98], CA: [56, -106], BR: [-10, -52], AR: [-34, -64], MX: [23, -102], PA: [9, -80], BZ: [17, -88], VG: [18, -64], GB: [53, -1.5],
    IE: [53, -8], NL: [52.2, 5.3], DE: [51, 10], FR: [47, 2], ES: [40, -4], PT: [39, -8], IT: [42, 12], CH: [47, 8], AT: [47.5, 14], BE: [50.6, 4.6],
    LU: [49.8, 6.1], SE: [62, 15], NO: [61, 9], FI: [64, 26], DK: [56, 10], PL: [52, 19], CZ: [50, 15], RO: [46, 25], BG: [43, 25], HU: [47, 19], MD: [47, 29],
    UA: [49, 32], RU: [56, 38], TR: [39, 35], LT: [55, 24], LV: [57, 25], EE: [59, 26], GR: [39, 22], CY: [35, 33], IL: [31, 35], AE: [24, 54], SA: [24, 45],
    IR: [32, 53], PK: [30, 69], IN: [21, 78], BD: [24, 90], CN: [35, 104], HK: [22.3, 114.2], TW: [23.7, 121], JP: [36, 138], KR: [36.5, 128], SG: [1.35, 103.8],
    MY: HOME, ID: [-3, 114], TH: [15, 101], VN: [16, 107], PH: [13, 122], KH: [12.5, 105], AU: [-25, 134], NZ: [-41, 174], ZA: [-30, 25], NG: [9, 8],
    KE: [0, 38], EG: [27, 30], SC: [-4.7, 55.5], MU: [-20, 57.5] };
  const rad = Math.PI / 180;
  const vec = ([lat, lon]) => { const a = lat * rad, o = lon * rad; return [Math.cos(a) * Math.sin(o), Math.sin(a), Math.cos(a) * Math.cos(o)]; };

  function mount(canvas) {
    const ctx = canvas.getContext('2d');
    const land = [];
    for (let i = 0; i < window.TELE_LAND.length; i += 2) land.push(vec([window.TELE_LAND[i] / 10, window.TELE_LAND[i + 1] / 10]));
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    let points = [], w = 0, h = 0, raf = 0, visible = true, last = 0, spin = -95 * rad, dash = 0;
    const tilt = 12 * rad;

    function turn([x, y, z]) {
      const a = x * Math.cos(spin) + z * Math.sin(spin), b = -x * Math.sin(spin) + z * Math.cos(spin);
      return [a, y * Math.cos(tilt) - b * Math.sin(tilt), y * Math.sin(tilt) + b * Math.cos(tilt)];
    }
    function arc(from, to) {
      const dot = Math.min(1, Math.max(-1, from[0] * to[0] + from[1] * to[1] + from[2] * to[2])), t = Math.acos(dot);
      if (t < 0.02) return [];
      return Array.from({ length: 41 }, (_, i) => {
        const k = i / 40, a = Math.sin((1 - k) * t) / Math.sin(t), b = Math.sin(k * t) / Math.sin(t), up = 1 + 0.15 * Math.sin(k * Math.PI) * Math.min(1, t);
        return [0, 1, 2].map((j) => (from[j] * a + to[j] * b) * up);
      });
    }
    function draw() {
      const R = Math.min(w, h) * 0.41, cx = w / 2, cy = h / 2;
      const at = (p) => [cx + p[0] * R, cy - p[1] * R];
      ctx.clearRect(0, 0, w, h);
      const glow = ctx.createRadialGradient(cx, cy, R * 0.86, cx, cy, R * 1.22);
      glow.addColorStop(0, 'rgba(62,221,207,.34)'); glow.addColorStop(0.42, 'rgba(62,221,207,.13)'); glow.addColorStop(1, 'rgba(62,221,207,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, R * 1.22, 0, 7); ctx.fill();
      const ball = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.45, R * 0.1, cx, cy, R);
      ball.addColorStop(0, '#12383d'); ball.addColorStop(0.6, '#0b2126'); ball.addColorStop(1, '#0c2f33');
      ctx.fillStyle = ball; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(62,221,207,.55)'; ctx.lineWidth = 1.2; ctx.stroke();

      const size = Math.max(1.1, R / 125);
      for (const p of land) {
        const q = turn(p);
        if (q[2] < 0) continue;
        ctx.fillStyle = `rgba(110,232,220,${(0.18 + q[2] * 0.72).toFixed(2)})`;
        const [x, y] = at(q);
        ctx.fillRect(x - size / 2, y - size / 2, size, size);
      }
      const home = vec(HOME);
      ctx.lineWidth = 1.4; ctx.strokeStyle = '#9ff5ec'; ctx.setLineDash([7, 5]); ctx.lineDashOffset = -dash;
      for (const pt of points) {
        ctx.beginPath();
        let pen = false;
        for (const p of arc(pt.v, home)) {
          const q = turn(p), front = q[2] > 0 || Math.hypot(q[0], q[1]) > 1;
          const [x, y] = at(q);
          if (front && pen) ctx.lineTo(x, y); else if (front) ctx.moveTo(x, y);
          pen = front;
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.font = '600 12px Inter, sans-serif';
      for (const pt of [{ v: home, code: 'MY', home: true }, ...points]) {
        const q = turn(pt.v);
        if (q[2] < 0.05) continue;
        const [x, y] = at(q), color = pt.home ? '#ffffff' : pt.high ? '#ff8573' : '#e6ae4c';
        ctx.globalAlpha = 0.25; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill();
        ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(x, y, 3.6, 0, 7); ctx.fill();
        ctx.fillStyle = '#e9f2f1'; ctx.textAlign = pt.home ? 'right' : 'left';
        ctx.fillText(pt.n > 1 ? `${pt.code} ${pt.n}` : pt.code, x + (pt.home ? -12 : 12), y + 4);
      }
    }
    function frame(t) {
      raf = 0;
      const dt = Math.min(60, t - last); last = t;
      if (!still.matches) { spin -= (dt / 80000) * Math.PI * 2; dash += dt / 60; }
      draw();
      if (visible && !document.hidden && !still.matches) raf = requestAnimationFrame(frame);
    }
    const wake = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame); };
    new ResizeObserver(() => {
      const k = Math.min(2, devicePixelRatio || 1);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * k; canvas.height = h * k; ctx.setTransform(k, 0, 0, k, 0, 0);
      if (w) draw();
      wake();
    }).observe(canvas);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(canvas);
    document.addEventListener('visibilitychange', wake);
    return {
      /** countries: [{ code, n, high }] */
      setPoints(countries) { points = countries.filter((c) => PLACES[c.code] && c.code !== 'MY').map((c) => ({ ...c, v: vec(PLACES[c.code]) })); if (w) draw(); wake(); },
    };
  }
  return { mount };
})();
