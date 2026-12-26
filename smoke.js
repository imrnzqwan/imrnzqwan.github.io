/* Smoke trail behind the pointer: a small fluid simulation in WebGL2.
   Mouse only. It stops drawing once the smoke has faded, and does nothing when
   the visitor prefers reduced motion or the browser has no WebGL2. */
(() => {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = document.createElement('canvas');
  cv.className = 'smoke'; cv.setAttribute('aria-hidden', 'true');
  const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return;
  document.body.append(cv);

  const COLOR = [0.85, 0.24, 0.40];  // hot pink; the display pass whitens the dense core
  const SIM = 128, DYE = 640, CURL = 22, RADIUS = 0.00034, FORCE = 5200, PRESSURE_STEPS = 14;

  const VERT = `#version 300 es
  in vec2 p; out vec2 v; void main(){ v = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;
  const HEAD = `#version 300 es
  precision highp float; in vec2 v; out vec4 o; uniform vec2 t; uniform sampler2D a, b;
  `;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const vs = sh(gl.VERTEX_SHADER, VERT);
  const program = body => {
    const p = gl.createProgram(); gl.attachShader(p, vs); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, HEAD + body));
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k] = gl.getUniformLocation(p, k); }
    return { p, u };
  };
  const NEAR = 'float L=texture(a,v-vec2(t.x,0.)).x, R=texture(a,v+vec2(t.x,0.)).x, B=texture(a,v-vec2(0.,t.y)).x, T=texture(a,v+vec2(0.,t.y)).x;';
  const P = {
    splat: program('uniform float ar, r; uniform vec2 q; uniform vec3 c; void main(){ vec2 d=v-q; d.x*=ar; o=vec4(texture(a,v).xyz+exp(-dot(d,d)/r)*c,1.); }'),
    advect: program('uniform float dt, fade; uniform vec2 vt; void main(){ vec2 c=v-dt*texture(a,v).xy*vt; o=texture(b,c)/(1.+fade*dt); }'),
    div: program('void main(){ float L=texture(a,v-vec2(t.x,0.)).x,R=texture(a,v+vec2(t.x,0.)).x,B=texture(a,v-vec2(0.,t.y)).y,T=texture(a,v+vec2(0.,t.y)).y; vec2 C=texture(a,v).xy; if(v.x<t.x)L=-C.x; if(v.x>1.-t.x)R=-C.x; if(v.y<t.y)B=-C.y; if(v.y>1.-t.y)T=-C.y; o=vec4(.5*(R-L+T-B),0.,0.,1.); }'),
    curl: program('void main(){ float L=texture(a,v-vec2(t.x,0.)).y,R=texture(a,v+vec2(t.x,0.)).y,B=texture(a,v-vec2(0.,t.y)).x,T=texture(a,v+vec2(0.,t.y)).x; o=vec4(.5*(R-L-T+B),0.,0.,1.); }'),
    vort: program('uniform float k, dt; void main(){ ' + NEAR + ' float C=texture(a,v).x; vec2 f=.5*vec2(abs(T)-abs(B),abs(R)-abs(L)); f/=length(f)+.0001; f*=k*C; f.y*=-1.; o=vec4(clamp(texture(b,v).xy+f*dt,-1000.,1000.),0.,1.); }'),
    press: program(NEAR.replace(/^/, 'void main(){ ') + ' o=vec4((L+R+B+T-texture(b,v).x)*.25,0.,0.,1.); }'),
    grad: program('void main(){ ' + NEAR + ' o=vec4(texture(b,v).xy-vec2(R-L,T-B),0.,1.); }'),
    show: program('void main(){ vec3 c=1.-exp(-texture(a,v).rgb*.9); float m=max(c.r,max(c.g,c.b)); c=mix(c,vec3(m,m*.62,m*.72),smoothstep(.45,1.,m)*.6)*.88; o=vec4(c,m*.8); }'),
  };
  if (Object.values(P).some(x => !x)) { cv.remove(); return; }

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const target = (w, h) => {
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, w, h };
  };
  const pair = (w, h) => { const d = { r: target(w, h), w: target(w, h) }; d.swap = () => { [d.r, d.w] = [d.w, d.r]; }; return d; };
  const free = x => { gl.deleteTexture(x.tex); gl.deleteFramebuffer(x.fb); };
  let vel, dye, prs, dv, cu;
  const size = () => {
    const w = innerWidth, h = innerHeight, ar = w / h;
    if (vel) [vel.r, vel.w, dye.r, dye.w, prs.r, prs.w, dv, cu].forEach(free);
    cv.width = w; cv.height = h;
    const sw = Math.round(SIM * Math.max(1, ar)), shh = Math.round(SIM * Math.max(1, 1 / ar));
    const dh = Math.min(DYE, h);
    vel = pair(sw, shh); prs = pair(sw, shh); dv = target(sw, shh); cu = target(sw, shh); dye = pair(Math.round(dh * ar), dh);
  };
  const run = (prog, out, a, b, set) => {
    gl.useProgram(prog.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.fb : null);
    gl.viewport(0, 0, out ? out.w : cv.width, out ? out.h : cv.height);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a.tex); gl.uniform1i(prog.u.a, 0);
    if (b) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b.tex); gl.uniform1i(prog.u.b, 1); }
    if (prog.u.t) gl.uniform2f(prog.u.t, 1 / vel.r.w, 1 / vel.r.h);
    if (set) set(prog.u);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const splat = (x, y, dx, dy, amt) => {
    const put = (d, c) => { run(P.splat, d.w, d.r, null, u => { gl.uniform1f(u.ar, cv.width / cv.height); gl.uniform1f(u.r, RADIUS); gl.uniform2f(u.q, x, y); gl.uniform3f(u.c, ...c); }); d.swap(); };
    put(vel, [dx * FORCE, dy * FORCE, 0]); put(dye, COLOR.map(k => k * amt));
  };
  const advect = (d, dt, fade) => { run(P.advect, d.w, vel.r, d.r, u => { gl.uniform1f(u.dt, dt); gl.uniform1f(u.fade, fade); gl.uniform2f(u.vt, 1 / vel.r.w, 1 / vel.r.h); }); d.swap(); };
  const step = dt => {
    run(P.curl, cu, vel.r);
    run(P.vort, vel.w, cu, vel.r, u => { gl.uniform1f(u.k, CURL); gl.uniform1f(u.dt, dt); }); vel.swap();
    run(P.div, dv, vel.r);
    for (let i = 0; i < PRESSURE_STEPS; i++) { run(P.press, prs.w, prs.r, dv); prs.swap(); }
    run(P.grad, vel.w, prs.r, vel.r); vel.swap();
    advect(vel, dt, 2.2); advect(dye, dt, 1.7);
  };

  let raf = 0, last = 0, moved = 0, mx = null, my = 0, px = 0, py = 0;
  const frame = now => {
    const dt = Math.min((now - last) / 1000, 1 / 60) || 1 / 60; last = now;
    if (px !== mx || py !== my) {
      const W = cv.width, H = cv.height, dx = (mx - px) / W, dy = -(my - py) / H;
      const n = Math.min(8, Math.max(1, Math.ceil(Math.hypot(mx - px, my - py) / 14))); // fill the gap on fast moves
      for (let i = 1; i <= n; i++) splat((px + (mx - px) * i / n) / W, 1 - (py + (my - py) * i / n) / H, dx / n * 1.6, dy / n * 1.6, 0.42);
      px = mx; py = my;
    }
    step(dt); run(P.show, null, dye.r);
    if (now - moved < 3200 && !document.hidden) raf = requestAnimationFrame(frame);
    else { raf = 0; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); size(); }
  };
  size();
  addEventListener('resize', size);
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    if (mx === null) { px = e.clientX; py = e.clientY; }
    mx = e.clientX; my = e.clientY; moved = performance.now();
    if (!raf) { px = mx; py = my; last = moved; raf = requestAnimationFrame(frame); }
  }, { passive: true });
  cv.addEventListener('webglcontextlost', () => { cancelAnimationFrame(raf); raf = -1; cv.remove(); });
})();
