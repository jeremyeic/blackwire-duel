// ===== WORLD: the 3D network. Pictures only: it knows nothing about rules, and the page works without it =====
// The Syndicate's servers are towers at the far end of parallel lanes; a black cable runs down each lane and the
// firewalls stand across it as gates. A run is the same scene with the camera flown down into the lane.
// The interface puts its own buttons and labels on top, at the screen positions anchors() gives.
// If WebGL isn't available everything here still computes positions, so the labels alone carry the game.
const WORLD = (() => {
  const T = self.THREE;
  const COL = {amber:'#ffae3b', lamp:'#ffe2ad', ice:'#7fe3ff', red:'#ff4d4d', ok:'#8dffb8', wall:'#ff8a4c', lock:'#ffd04a', hunter:'#ff5a6e',
    project:'#ffd23f', asset:'#e39a5b'};
  const LANE = 1.62, GAP = 0.34, SLOT0 = 1.75; let SLOT = 1.2;   // SLOT (the depth between gates) stretches to use the height of the screen
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
  const ease = {io: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, out: t => 1 - Math.pow(1 - t, 3), in: t => t * t * t,
    back: t => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2), lin: t => t, sine: t => .5 - Math.cos(Math.PI * t) / 2};
  let gl = null, ok = false, canvas = null, scene, cam, W = 390, H = 844, dpr = 1, quality = 2, autoQ = true;
  let time = 0, lastT = 0, raf = 0, paused = true, activeUntil = 0, frameSkip = 0, onFrame = () => {}, artOf = () => '';
  let mode = 'home', region = {x: 0, y: 90, w: 390, h: 380};
  const lanes = new Map(); let order = [], maxIce = 2;
  const tweens = new Set();
  const M = {}, X = {};          // materials, geometries
  const c3 = (h, k = 1) => new T.Color(h).multiplyScalar(k);
  const wake = (ms = 1200) => { activeUntil = Math.max(activeUntil, performance.now() + ms); };

  // ---------- tweens (driven by the render loop; also settle by the clock when frames stop) ----------
  function tween(ms, f, e = ease.io, delay = 0){
    wake(ms + delay + 200);
    if (RM) ms = Math.min(ms, 1);
    return new Promise(res => { const tw = {t0: performance.now() + delay, ms: Math.max(1, ms), f, e, res}; tweens.add(tw); });
  }
  function runTweens(now){
    for (const tw of [...tweens]) { const t = (now - tw.t0) / tw.ms; if (t < 0) continue;
      const k = clamp(t); try { tw.f(tw.e(k), k); } catch (_) {} if (k >= 1) { tweens.delete(tw); tw.res(); } }
  }

  // ---------- textures ----------
  function canvasTex(w, h, draw, opt = {}){
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = opt.linear ? T.NoColorSpace : T.SRGBColorSpace;
    if (opt.repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; } t.anisotropy = 4; return t;
  }
  let rs = 7; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
  const windowsTex = (cols, rows, lit, seed) => { rs = seed; return canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const cw = w / cols, ch = h / rows;
    for (let y = 0; y < rows; y++) { const floorLit = rnd() < .18; for (let x = 0; x < cols; x++) { const r = rnd(); if (r > lit && !floorLit) continue;
      const v = .35 + rnd() * .65; g.fillStyle = `rgba(${255},${Math.round(170 + 50 * rnd())},${Math.round(70 + 80 * rnd())},${v})`;
      g.fillRect(x * cw + cw * .18, y * ch + ch * .22, cw * .64, ch * .5); } } }); };
  const radial = () => canvasTex(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.45)'); r.addColorStop(.6, 'rgba(255,255,255,.1)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, w); });
  const runway = () => canvasTex(64, 256, (g, w, h) => {
    const l = g.createLinearGradient(0, 0, w, 0); l.addColorStop(0, 'rgba(255,255,255,1)'); l.addColorStop(.06, 'rgba(255,255,255,.95)'); l.addColorStop(.1, 'rgba(255,255,255,.16)'); l.addColorStop(.5, 'rgba(255,255,255,.07)'); l.addColorStop(.9, 'rgba(255,255,255,.16)'); l.addColorStop(.94, 'rgba(255,255,255,.95)'); l.addColorStop(1, 'rgba(255,255,255,1)');
    g.fillStyle = l; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-in';
    const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(0,0,0,.9)'); v.addColorStop(.7, 'rgba(0,0,0,.75)'); v.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = v; g.fillRect(0, 0, w, h); });

  // ---------- post: bloom, tone, grain, glitch ----------
  const FS = {}; const post = {expo: 1.12, flash: 0, flashCol: null, glitch: 0, sat: 1, warp: 0, dark: 0};
  const VS = 'varying vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
  function pass(frag, uniforms){ return new T.ShaderMaterial({vertexShader: VS, fragmentShader: 'varying vec2 v;\n' + frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false}); }
  function initPost(){
    FS.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); FS.scene = new T.Scene();
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    FS.mesh = new T.Mesh(g, null); FS.mesh.frustumCulled = false; FS.scene.add(FS.mesh);
    FS.down = pass(`uniform sampler2D t; uniform vec2 px; uniform float first; void main(){
      vec3 c = texture2D(t, v).rgb * .5; c += (texture2D(t, v + px * vec2(-1., -1.)).rgb + texture2D(t, v + px * vec2(1., -1.)).rgb + texture2D(t, v + px * vec2(-1., 1.)).rgb + texture2D(t, v + px).rgb) * .125;
      if (first > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.7, 1.9, l); c = min(c, vec3(4.)); }
      gl_FragColor = vec4(c, 1.); }`, {t: {value: null}, px: {value: new T.Vector2()}, first: {value: 0}});
    FS.up = pass(`uniform sampler2D t, b; uniform vec2 px; uniform float k; void main(){
      vec3 c = vec3(0.); for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { float w = (i == 0 ? 2. : 1.) * (j == 0 ? 2. : 1.); c += texture2D(t, v + px * vec2(float(i), float(j))).rgb * w; }
      gl_FragColor = vec4(texture2D(b, v).rgb + c / 16. * k, 1.); }`, {t: {value: null}, b: {value: null}, px: {value: new T.Vector2()}, k: {value: 1}});
    FS.final = pass(`uniform sampler2D t, b; uniform float time, glitch, flash, sat, warp, dark, bloom, expo; uniform vec3 flashCol; uniform vec2 res;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
      void main(){ vec2 u = v; float band = step(1. - glitch * .55, h(vec2(floor(v.y * 34.), floor(time * 22.))));
        u.x += band * (h(vec2(floor(v.y * 34.), floor(time * 31.))) - .5) * .16 * glitch;
        vec2 d = (v - .5); float r2 = dot(d, d); float ca = (.0016 + glitch * .012 + warp * .006) * (.4 + r2 * 3.);
        vec3 c = vec3(texture2D(t, u + d * ca * 2.).r, texture2D(t, u).g, texture2D(t, u - d * ca * 2.).b);
        c += texture2D(b, u).rgb * bloom;
        c *= 1. - dark; c = aces(c * expo);
        float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, sat);
        c *= 1. - smoothstep(.16, .62, r2) * .55;
        c = pow(c, vec3(.4545)); c += (h(v * res + fract(time) * 61.) - .5) * .028;
        c = mix(c, flashCol, flash);
        gl_FragColor = vec4(c, 1.); }`, {t: {value: null}, b: {value: null}, time: {value: 0}, glitch: {value: 0}, flash: {value: 0}, sat: {value: 1}, warp: {value: 0}, dark: {value: 0}, bloom: {value: .5}, expo: {value: 1.12}, flashCol: {value: new T.Color(1, 1, 1)}, res: {value: new T.Vector2()}});
  }
  function drawPass(mat, target){ FS.mesh.material = mat; gl.setRenderTarget(target); gl.render(FS.scene, FS.cam); }
  function makeTargets(){
    ['main', 'refl'].forEach(k => { if (FS[k]) { FS[k].dispose(); FS[k] = null; } }); (FS.mips || []).forEach(m => m.dispose()); FS.mips = [];
    const w = Math.max(2, Math.round(W * dpr)), h = Math.max(2, Math.round(H * dpr));
    const opt = {type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false};
    FS.main = new T.WebGLRenderTarget(w, h, Object.assign({}, opt, {depthBuffer: true, samples: quality >= 2 ? 4 : quality === 1 ? 2 : 0}));
    let mw = w, mh = h; for (let i = 0; i < (quality ? 5 : 3); i++) { mw = Math.max(2, mw >> 1); mh = Math.max(2, mh >> 1); FS.mips.push(new T.WebGLRenderTarget(mw, mh, opt)); }
    if (quality) { FS.refl = new T.WebGLRenderTarget(Math.max(2, Math.round(w * .4)), Math.max(2, Math.round(h * .4)), Object.assign({}, opt, {depthBuffer: true})); }
    if (X.floorMat) { X.floorMat.uniforms.refl.value = FS.refl ? FS.refl.texture : null; X.floorMat.uniforms.hasRefl.value = FS.refl ? 1 : 0; }
  }

  // ---------- floor: wet black ground that mirrors the towers ----------
  function makeFloor(){
    X.floorMat = new T.ShaderMaterial({uniforms: {rk: {value: 1}, refl: {value: null}, hasRefl: {value: 0}, tm: {value: new T.Matrix4()}, time: {value: 0}, fogC: {value: M.fog}, fogD: {value: .032}, warm: {value: c3('#ff9a3c')}, cold: {value: c3('#3c7f9e')}},
      vertexShader: 'uniform mat4 tm; varying vec4 rp; varying vec3 wp; varying float vd; void main(){ vec4 w = modelMatrix * vec4(position, 1.); wp = w.xyz; rp = tm * w; vec4 m = viewMatrix * w; vd = -m.z; gl_Position = projectionMatrix * m; }',
      fragmentShader: `uniform sampler2D refl; uniform float hasRefl, time, fogD, rk; uniform vec3 fogC, warm, cold; varying vec4 rp; varying vec3 wp; varying float vd;
        float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
        float ring(vec2 p, float t){ vec2 c = floor(p); float o = 0.; vec2 q = p - c - .5; float s = h(c); float a = fract(t * .55 + s * 7.); vec2 off = (vec2(h(c + 3.), h(c + 9.)) - .5) * .5; float d = length(q - off); o = smoothstep(.06, 0., abs(d - a * .42)) * (1. - a); return o * step(.45, s); }
        void main(){
          float wet = n(wp.xz * .55) * .6 + n(wp.xz * 2.1) * .4; wet = smoothstep(.22, .72, wet);
          vec2 rip = vec2(n(wp.xz * 9. + time * .6), n(wp.xz * 9. - time * .5 + 7.)) - .5; float rg = ring(wp.xz * 1.7, time) + ring(wp.zx * 2.3 + 4., time * 1.1);
          vec3 base = vec3(.010, .0095, .012) + vec3(.006) * n(wp.xz * 22.);
          vec2 g = abs(fract(wp.xz / vec2(1.62, 1.62)) - .5); base += vec3(.010) * smoothstep(.494, .5, max(g.x, g.y));
          base += warm * .05 * exp(-abs(wp.z + .4) * .5) + warm * .012 * smoothstep(9., 0., abs(wp.z - 2.)) + cold * .02 * exp(-abs(wp.z - 9.) * .3);
          if (wp.z < -1.9) { vec2 q = vec2(wp.x, wp.z + 1.9) / 1.9, a = abs(fract(q) - .5), sd = .5 - a; float on = smoothstep(.0, -1.2, wp.z + 1.9);
            float sx = smoothstep(.13, .0, sd.x), sz = smoothstep(.13, .0, sd.y); base += warm * (.10 * max(sx, sz) + .30 * (smoothstep(.022, .0, abs(sd.x - .05)) + smoothstep(.022, .0, abs(sd.y - .05)))) * on;
            float id = floor(q.x + .5), jd = floor(q.y + .5), f1 = fract(q.y * .8 + time * (.22 + .1 * h(vec2(id, 3.))) * (mod(id, 2.) < 1. ? 1. : -1.)), f2 = fract(q.x * .8 + time * (.2 + .1 * h(vec2(jd, 5.))) * (mod(jd, 2.) < 1. ? 1. : -1.));
            base += (vec3(1.5, 1.2, .8) * smoothstep(.06, 0., abs(f1 - .5)) * smoothstep(.035, .0, abs(sd.x - .03)) + vec3(1.4, .25, .12) * smoothstep(.05, 0., abs(f2 - .5)) * smoothstep(.035, .0, abs(sd.y - .03))) * on; }
          vec3 c = base; rg *= .45;
          if (hasRefl > .5) { vec2 u = rp.xy / rp.w; u += (rip * (.012 + .02 * (1. - wet)) + rg * .012) * rk;
            vec3 r = texture2D(refl, u).rgb * .34 + texture2D(refl, u + vec2(0., .006)).rgb * .22 + texture2D(refl, u - vec2(0., .006)).rgb * .22 + texture2D(refl, u + vec2(.004, .013)).rgb * .11 + texture2D(refl, u - vec2(.004, .013)).rgb * .11;
            c += r * mix(.20, .62, wet) * rk; }
          c += rg * vec3(.018, .02, .024);
          float f = 1. - exp(-fogD * fogD * vd * vd); gl_FragColor = vec4(mix(c, fogC, f), 1.); }`});
    const m = new T.Mesh(new T.PlaneGeometry(90, 90), X.floorMat); m.rotation.x = -Math.PI / 2; m.position.set(0, 0, -10); scene.add(m); X.floor = m;
    X.vcam = new T.PerspectiveCamera();
  }
  const _v = [], V = i => _v[i] || (_v[i] = new T.Vector3());
  function renderReflection(){
    const vc = X.vcam, p = V(0).setFromMatrixPosition(cam.matrixWorld);
    vc.position.set(p.x, -p.y, p.z);
    const f = V(1).set(0, 0, -1).applyQuaternion(cam.quaternion), up = V(2).set(0, 1, 0).applyQuaternion(cam.quaternion);
    vc.up.set(up.x, -up.y, up.z); vc.lookAt(V(3).set(p.x + f.x, -(p.y + f.y), p.z + f.z)); vc.updateMatrixWorld();
    vc.projectionMatrix.copy(cam.projectionMatrix); vc.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    const tm = X.floorMat.uniforms.tm.value; tm.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); tm.multiply(vc.projectionMatrix); tm.multiply(vc.matrixWorldInverse);
    X.floor.visible = false; X.noRefl.forEach(o => { o.userData.v = o.visible; o.visible = false; });
    gl.setRenderTarget(FS.refl); gl.clear(); gl.render(scene, vc);
    X.floor.visible = true; X.noRefl.forEach(o => { o.visible = o.userData.v; });
  }

  // ---------- shared materials and shapes ----------
  function makeEnv(){
    const s = new T.Scene(); s.background = new T.Color(0x040406);
    const panel = (col, k, w, h, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({color: c3(col, k), side: T.DoubleSide})); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    panel('#ffab52', 7, 9, 1.1, 0, 3.4, -8); panel('#ff8a2c', 3, 3, 6, -8, 2, -4); panel('#6fd4ff', 5, 1.4, 7, 8, 3, 3); panel('#9fdcff', 2.2, 7, .8, 0, 7, 5); panel('#ffffff', 1.2, 2, 2, -4, 8, 2);
    const g = new T.PMREMGenerator(gl); const rt = g.fromScene(s, .03); g.dispose(); return rt.texture;
  }
  const basic = (h, k, o = {}) => new T.MeshBasicMaterial(Object.assign({color: c3(h, k), toneMapped: false, fog: true}, o));
  const glowMat = (h, k = 1) => new T.SpriteMaterial({map: X.radial, color: c3(h, k), blending: T.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false, fog: false});
  function makeShared(){
    X.radial = radial(); X.runway = runway(); X.noRefl = [];
    M.lac = new T.MeshStandardMaterial({color: 0x15151c, roughness: .28, metalness: .4, envMapIntensity: 1.6});
    M.body = new T.MeshStandardMaterial({color: 0x241d17, roughness: .46, metalness: .55, envMapIntensity: 1.35});
    M.steel = new T.MeshStandardMaterial({color: 0x2a2622, roughness: .38, metalness: .85, envMapIntensity: 1});
    M.brick = new T.MeshStandardMaterial({color: 0x3a2116, roughness: .5, metalness: .2, envMapIntensity: 1.3});
    M.cable = new T.MeshStandardMaterial({color: 0x050506, roughness: .16, metalness: .1, envMapIntensity: 1.7});
    M.dead = new T.MeshStandardMaterial({color: 0x2b2c35, roughness: .38, metalness: .6, envMapIntensity: 1.5});
    X.box = new T.BoxGeometry(1, 1, 1); X.plane = new T.PlaneGeometry(1, 1);
    X.cable = new T.CylinderGeometry(.055, .055, 1, 10, 1); X.cable.rotateX(Math.PI / 2);
    X.pulse = new T.SphereGeometry(.05, 8, 6);
  }
  const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const b = new T.Mesh(X.box, m); b.scale.set(w, h, d); b.position.set(x, y, z); return b; };
  const sprite = (h, k, s, x = 0, y = 0, z = 0) => { const p = new T.Sprite(glowMat(h, k)); p.scale.set(s, s, 1); p.position.set(x, y, z); return p; };
  function pool(h, k, w, d){ const m = new T.Mesh(X.plane, new T.MeshBasicMaterial({map: X.radial, color: c3(h, k), blending: T.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false})); m.rotation.x = -Math.PI / 2; m.scale.set(w, d, 1); m.position.y = .012; return m; }

  // ---------- towers ----------
  function towerR(){          // Research: one rack slab per card left in the deck
    const g = new T.Group(), N = 30, slab = new T.InstancedMesh(X.box, M.body, N), slit = new T.InstancedMesh(X.box, basic(COL.amber, .82), N), m = new T.Matrix4();
    g.add(slab, slit, box(1.24, .1, 1.1, M.lac, 0, .05, 0)); const mast = box(.03, .5, .03, M.steel, .34, 0, -.2), lamp = sprite(COL.red, 1.4, .34); g.add(mast, lamp);
    let shown = 0;
    const set = n => { for (let i = 0; i < N; i++) { const y = .12 + i * .072, on = i < n, tw = Math.sin(i * 1.7) * .035; m.makeScale(on ? 1.06 - (i % 6 === 5 ? .12 : 0) : 0, .052, .9); m.setPosition(tw, y + .026, 0); slab.setMatrixAt(i, m);
      m.makeScale(on ? .92 : 0, .02, .86); m.setPosition(tw, y + .062, .012); slit.setMatrixAt(i, m); } slab.instanceMatrix.needsUpdate = slit.instanceMatrix.needsUpdate = true;
      const top = .12 + Math.max(1, n) * .072; mast.position.y = top + .25; lamp.position.set(.34, top + .5, -.2); };
    g.scale.set(1.06, 1.4, 1); return {g, h: 2.6, up(m2){ if (m2.count === shown) return; const a = shown; shown = m2.count; if (!a || RM) set(shown); else tween(420, k => set(Math.round(lerp(a, shown, k)))); }, tick(t){ lamp.material.opacity = .35 + .65 * Math.pow(Math.max(0, Math.sin(t * 1.8)), 6); }};
  }
  function towerH(){          // Boardroom: a lit top floor with one bright window per card in hand
    const g = new T.Group(); rs = 91;
    const body = new T.MeshStandardMaterial({color: 0x14110e, roughness: .42, metalness: .6, emissive: 0xffffff, emissiveMap: windowsTex(9, 16, .2, 133), emissiveIntensity: .75});
    g.add(box(1.12, 1.12, .92, body, 0, .56, 0), box(1.26, .07, 1.06, M.lac, 0, 1.15, 0), box(1.26, .07, 1.06, M.lac, 0, 1.55, 0), box(.98, .34, .8, basic('#5a3310', 1), 0, 1.35, 0), box(.5, .12, .5, M.lac, 0, 1.64, 0));
    const wins = new T.InstancedMesh(X.box, basic(COL.lamp, 1.05), 10), m = new T.Matrix4(); g.add(wins); let n0 = -1;
    g.scale.set(1.06, 1.42, 1); return {g, h: 2.5, up(q){ if (q.count === n0) return; n0 = q.count; const n = Math.min(10, n0), w = Math.min(.15, 1.0 / Math.max(5, n) * .72); for (let i = 0; i < 10; i++) { m.makeScale(i < n ? w : 0, .25, .02); m.setPosition((i - (n - 1) / 2) * (1.02 / Math.max(5, n)), 1.35, .415); wins.setMatrixAt(i, m); } wins.instanceMatrix.needsUpdate = true; }, tick(){}};
  }
  function towerX(){          // Archive: a low bunker, one pale sheet per discarded card
    const g = new T.Group(); g.add(box(1.22, .5, 1, M.body, 0, .25, 0), box(1.3, .07, 1.08, M.lac, 0, .53, 0), box(.8, .05, .03, basic(COL.amber, 1.1), 0, .3, .505), box(1.0, .04, .03, basic(COL.amber, .45), 0, .14, .505));
    const N = 30, sh = new T.InstancedMesh(X.box, new T.MeshStandardMaterial({color: 0xcdb389, roughness: .8, emissive: 0x6a4a22, emissiveIntensity: .35}), N), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(); g.add(sh); let n0 = -1;
    g.scale.set(1.04, 1.35, 1); return {g, h: 1.6, up(p){ if (p.count === n0) return; n0 = p.count; for (let i = 0; i < N; i++) { e.set(0, Math.sin(i * 2.3) * .22, 0); q.setFromEuler(e); const on = i < n0 ? 1 : 0; m.compose(V(5).set(Math.sin(i * 5.1) * .05, .585 + i * .027, Math.cos(i * 3.7) * .05), q, V(6).set(.62 * on, .016, .46 * on)); sh.setMatrixAt(i, m); } sh.instanceMatrix.needsUpdate = true; }, tick(){}};
  }
  const artTex = {};
  function artTexture(id, done){
    if (artTex[id]) { if (artTex[id].ready) done(artTex[id].t); else artTex[id].w.push(done); return; }
    const a = artTex[id] = {w: [done]}; let svg = artOf(id); if (!svg) return;
    if (!/xmlns=/.test(svg)) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'); svg = svg.replace('<svg', '<svg width="400" height="300"');
    const im = new Image(); im.onload = () => { try { a.t = canvasTex(256, 320, (g, w, h) => { const s = Math.max(w / 400, h / 300); g.drawImage(im, (w - 400 * s) / 2, (h - 300 * s) / 2, 400 * s, 300 * s); }); a.ready = 1; a.w.forEach(f => f(a.t)); wake(200); } catch (_) {} };
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  function siteTower(){       // a remote site: a pad with a gantry; the installed card stands in it
    const g = new T.Group(); g.add(box(1.24, .1, 1.1, M.lac, 0, .05, 0), box(1.1, .02, .96, basic(COL.amber, .22), 0, .105, 0));
    for (const [x, z] of [[-.54, -.44], [.54, -.44]]) g.add(box(.05, 1.25, .05, M.steel, x, .7, z)); g.add(box(1.13, .05, .05, M.steel, 0, 1.32, -.44));
    const lampM = basic(COL.amber, .5), lamp = box(.5, .03, .03, lampM, 0, 1.285, -.42); g.add(lamp);
    const card = new T.Group(); card.position.set(0, .12, -.12); card.visible = false; g.add(card);
    const slab = box(.72, .92, .07, M.lac, 0, .5, 0); const rimM = basic(COL.amber, .9), rim = box(.76, .96, .05, rimM, 0, .5, -.012);
    const faceM = new T.MeshBasicMaterial({color: 0xffffff, toneMapped: false, transparent: true, opacity: 0}), face = new T.Mesh(X.plane, faceM); face.scale.set(.67, .87, 1); face.position.set(0, .5, .037); card.add(rim, slab, face); card.rotation.x = -.2;
    const mark = new T.Mesh(X.plane, new T.MeshBasicMaterial({map: X.mark, transparent: true, opacity: .55, toneMapped: false, color: c3(COL.amber, .8)})); mark.scale.set(.42, .42, 1); mark.position.set(0, .5, .038); card.add(mark);
    const ringG = X.ringG || (X.ringG = (() => { const s = new T.Shape(); s.moveTo(-.52, -.42); s.lineTo(.52, -.42); s.lineTo(.52, .42); s.lineTo(-.52, .42); s.closePath(); const h = new T.Path(); h.moveTo(-.47, -.37); h.lineTo(-.47, .37); h.lineTo(.47, .37); h.lineTo(.47, -.37); h.closePath(); s.holes.push(h); const e = new T.ExtrudeGeometry(s, {depth: .035, bevelEnabled: false}); e.rotateX(-Math.PI / 2); return e; })());
    const rings = [], ringM = basic(COL.project, 1.0), glow = sprite(COL.amber, .5, 2.2, 0, .5, -.2); glow.material.opacity = 0; g.add(glow);
    let st = {}, hot = 0;
    g.scale.setScalar(1.16); const o = {g, h: 1.75, site: 1, tick(t){ if (rings.length) ringM.color.copy(X.cProj).multiplyScalar(.95 + (hot ? .5 : .15) * Math.sin(t * (hot ? 5 : 2))); },
      up(q){ const r = q.root;
        if (!!r !== !!st.on || (r && r.u !== st.u)) { if (r) { card.visible = true; rim.scale.set(.76, .96, .05); tween(520, k => { card.position.y = lerp(2.1, .12, k); }, ease.in); } else if (st.on) tween(300, k => { card.scale.setScalar(1 - k); }).then(() => { card.visible = false; card.scale.setScalar(1); }); }
        st.on = !!r; st.u = r && r.u;
        const id = r && r.id; if (id !== st.id) { st.id = id; mark.visible = !id; if (id) artTexture(id, tx => { if (st.id !== id) return; faceM.map = tx; faceM.needsUpdate = true; tween(260, k => { faceM.opacity = k; }); }); else faceM.opacity = 0; }
        rimM.color.copy(c3(r && r.col || COL.amber, r && r.live ? 1.2 : .6)); lampM.color.copy(c3(COL.amber, r && r.live ? 1.5 : .5)); glow.material.opacity = r && r.live ? .34 : r ? .12 : 0;
        const n = r ? r.prog || 0 : 0; hot = r && r.hot;
        while (rings.length < n) { const m = new T.Mesh(ringG, ringM), i = rings.length; m.position.set(0, .16 + i * .13, -.12); g.add(m); rings.push(m); tween(460, k => { m.scale.set(lerp(1.8, 1, k), 1, lerp(1.8, 1, k)); m.position.y = lerp(1.2, .16 + i * .13, k); }, ease.out); }
        while (rings.length > n) g.remove(rings.pop()); }};
    return o;
  }

  // ---------- gates (firewalls) ----------
  // dormant: a dark plate flat on the lane. active: it stands up across the lane in its own colour.
  function gateBody(t, id, str){
    const g = new T.Group(), o = {g, parts: [], tick(){}, open(){}, reset(){}}; const col = COL[t];
    g.add(sprite(col, .26, 2.3, 0, .55, -.14));
    if (t === 'wall') {
      const big = str >= 4, rows = big ? 5 : 4, cols = 4, bw = 1.36 / cols, bh = (big ? 1.4 : 1.1) / rows, d = big ? .3 : .19;
      const core = box(1.3, bh * rows - .03, d * .72, basic(col, .95), 0, bh * rows / 2, 0); g.add(core); const bl = [];
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols + (y % 2); x++) { const half = y % 2 && (x === 0 || x === cols), w = (half ? bw / 2 : bw) - .035; const px = y % 2 ? (half ? (x ? .68 - bw / 4 : -.68 + bw / 4) : -.68 + bw * x) : -.68 + bw * (x + .5);
        const b = box(w, bh - .035, d, M.brick, px, bh * (y + .5), 0); b.userData.p = b.position.clone(); g.add(b); bl.push(b); }
      o.open = k => { core.visible = k < .05; bl.forEach((b, i) => { const p = b.userData.p, s = Math.sin(i * 12.9) , a = k * k; b.position.set(p.x * (1 + k * 1.6) + s * k * .3, Math.max(.03, p.y + k * (.9 + s * .5) - a * 1.9), p.z - k * (1.1 + s * .7)); b.rotation.set(k * 3 * s, k * 2 * Math.cos(i * 7), k * 3 * Math.cos(i * 3)); }); };
      o.top = bh * rows;
    } else if (t === 'lock') {
      const mk = s => { const h = new T.Group(); const half = new T.Mesh(X.half || (X.half = (() => { const c = new T.CylinderGeometry(.53, .53, .15, 26, 1, false, 0, Math.PI); c.rotateX(Math.PI / 2); return c; })()), M.lac); half.rotation.z = s > 0 ? Math.PI / 2 * 0 : Math.PI; half.position.y = .56; h.add(half, box(.24, 1.02, .12, M.steel, s * .6, .51, 0)); g.add(h); return h; };
      // the half cylinders are made for +x, the other is turned round
      const L = mk(-1), Rr = mk(1); const ringA = new T.Mesh(X.tor1 || (X.tor1 = new T.TorusGeometry(.44, .022, 8, 40, Math.PI * 1.62)), basic(col, 1.15)), ringB = new T.Mesh(X.tor2 || (X.tor2 = new T.TorusGeometry(.3, .018, 8, 32, Math.PI * 1.3)), basic(col, .9)); ringA.position.set(0, .56, .085); ringB.position.set(0, .56, .09); g.add(ringA, ringB);
      const bolts = []; const nb = str >= 4 ? 8 : 6; for (let i = 0; i < nb; i++) { const a = i / nb * Math.PI * 2, b = box(.05, .13, .06, M.steel, Math.cos(a) * .37, .56 + Math.sin(a) * .37, .1); b.rotation.z = a + Math.PI / 2; b.userData.a = a; g.add(b); bolts.push(b); }
      const hub = new T.Mesh(X.hub || (X.hub = (() => { const c = new T.CylinderGeometry(.13, .15, .1, 6); c.rotateX(Math.PI / 2); return c; })()), M.steel), eye = new T.Mesh(X.hub2 || (X.hub2 = (() => { const c = new T.CylinderGeometry(.05, .05, .11, 6); c.rotateX(Math.PI / 2); return c; })()), basic(col, 1.6)); hub.position.set(0, .56, .1); eye.position.set(0, .56, .105); g.add(hub, eye);
      let k0 = 0; o.tick = t2 => { ringA.rotation.z = t2 * .5 + k0 * 7; ringB.rotation.z = -t2 * .8 - k0 * 9; hub.rotation.z = t2 * .2; };
      o.open = k => { k0 = k; const a = clamp(k * 1.8 - .5); bolts.forEach(b => { const r = .37 - k * .2; b.position.set(Math.cos(b.userData.a) * r, .56 + Math.sin(b.userData.a) * r, .1); b.visible = a < .3; }); L.position.x = -a * .75; Rr.position.x = a * .75; ringA.visible = ringB.visible = hub.visible = eye.visible = a < .25; };
      o.top = 1.09;
    } else {
      const big = str >= 4; for (const s of [-1, 1]) { g.add(box(.09, big ? 1.3 : 1.1, .14, M.lac, s * .62, big ? .65 : .55, 0), box(.02, big ? 1.1 : .9, .02, basic(col, 1.0), s * .62, big ? .62 : .52, .08)); }
      const wires = []; for (let i = 0; i < 4; i++) { const w = box(1.2, .012, .012, basic(col, 1.25), 0, .14 + i * .17, 0); g.add(w); wires.push(w); }
      const head = new T.Group(); head.position.set(0, big ? 1.12 : .98, .02); g.add(head); const ball = new T.Mesh(X.eyeG || (X.eyeG = new T.SphereGeometry(.2, 20, 14)), M.lac), iris = new T.Mesh(X.irisG || (X.irisG = new T.CircleGeometry(.095, 20)), basic(col, 1.5)), halo = new T.Mesh(X.haloG || (X.haloG = new T.TorusGeometry(.14, .01, 6, 28)), basic(col, .9)); iris.position.z = .182; halo.position.z = .15; head.add(ball, iris, halo);
      const beam = new T.Mesh(X.beamG || (X.beamG = (() => { const c = new T.ConeGeometry(.5, 1.7, 20, 1, true); c.translate(0, -.85, 0); c.rotateX(-Math.PI / 2 + .62); return c; })()), new T.MeshBasicMaterial({color: c3(col, .5), transparent: true, opacity: .13, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false})); beam.position.z = .1; head.add(beam); X.noRefl.push(beam);
      if (big) for (const s of [-1, 1]) { const bl = new T.Mesh(X.bladeG || (X.bladeG = new T.TorusGeometry(.5, .035, 4, 22, Math.PI * .8)), M.steel); bl.position.set(s * .16, .62, .06); bl.scale.z = .4; bl.rotation.z = s > 0 ? -.35 : Math.PI + .35 - Math.PI * .8 + .6; g.add(bl); }
      let shut = 0; o.tick = t2 => { head.rotation.y = Math.sin(t2 * .9 + str) * .55 * (1 - shut); head.rotation.x = .1 + Math.sin(t2 * .6) * .12; };
      o.look = () => { head.rotation.set(0, 0, 0); };
      o.open = k => { shut = k; wires.forEach((w, i) => { w.visible = k * 5 < i + 1; }); iris.scale.set(1, Math.max(.04, 1 - k * 1.3), 1); beam.visible = k < .15; halo.visible = k < .5; head.position.y = (big ? 1.12 : .98) - k * .12; };
      o.top = big ? 1.3 : 1.15; o.dispose = () => { X.noRefl = X.noRefl.filter(x => x !== beam); };
    }
    o.reset = () => o.open(0);
    return o;
  }
  function makeGate(lane, I){
    const g = new T.Group(); lane.g.add(g);
    const plate = new T.Group(); plate.add(box(1.32, .075, .54, M.dead, 0, .035, 0), box(1.2, .02, .42, M.lac, 0, .078, 0)); const lampM = basic('#8a8f9c', .35), edgeM = basic('#9aa3b8', .34); plate.add(box(1.38, .05, .6, edgeM, 0, .03, 0)); plate.add(box(1.0, .016, .035, lampM, 0, .09, .17)); g.add(plate);
    const wash = pool(COL.amber, 0, 2.3, 1.9); g.add(wash);
    const o = {g, u: I.u, plate, lampM, wash, body: null, rez: false, z: 0, open: 0};
    tween(380, k => { plate.position.y = lerp(2.2, 0, k); }, ease.in);
    return o;
  }
  function gateUp(G, I, quiet){
    G.lock = I.t === 'lock'; G.lampM.color.copy(I.arm === true ? c3(COL.ok, 1.3) : I.arm === false ? c3(COL.red, .9) : c3('#8a8f9c', .6));
    if (I.rez && !G.rez) {
      G.rez = true; const b = G.body = gateBody(I.t, I.id, I.str); G.g.add(b.g); const col = COL[I.t]; G.col = col;
      const set = k => { b.g.scale.set(1, Math.max(.01, k), 1); G.plate.scale.set(1, 1, lerp(1, .4, clamp(k))); G.wash.material.color.copy(c3(col, .24 * k)); };
      if (quiet) set(1); else { tween(620, set, ease.back); }
      G.plate.children[0].visible = G.plate.children[3].visible = false;
    }
  }

  // ---------- lanes ----------
  function applySlots(){ boardPose(); for (const L of lanes.values()) L.m.ice.forEach((I, p) => { const G = L.gates.get(I.u); if (G) G.tz = slotZ(p, L.m.ice.length); }); }
  const slotZ = (p, n) => SLOT0 + p * (n > 4 ? SLOT * 3 / (n - 1) : SLOT);
  function makeLane(m){
    const g = new T.Group(); scene.add(g);
    const kind = m.kind, tw = kind === 'R' ? towerR() : kind === 'H' ? towerH() : kind === 'X' ? towerX() : siteTower(); g.add(tw.g);
    const rwM = new T.MeshBasicMaterial({map: X.runway, transparent: true, depthWrite: false, blending: T.AdditiveBlending, color: c3(COL.amber, .3), toneMapped: false}), rw = new T.Mesh(X.plane, rwM); rw.rotation.x = -Math.PI / 2; rw.scale.set(1.42, 8.2, 1); rw.position.set(0, .008, 4.55); g.add(rw);
    const cable = new T.Mesh(X.cable, M.cable); cable.scale.set(1, 1, 16); cable.position.set(0, .045, 8.4); g.add(cable);
    const spill = pool(COL.amber, .5, 2.8, 3); spill.position.z = .7; g.add(spill);
    const pulses = [0, 1].map(i => { const p = new T.Mesh(X.pulse, basic(COL.amber, 2.2)); p.scale.set(.7, .7, 2.6); p.position.y = .1; p.userData.o = Math.random(); g.add(p); return p; });
    const L = {key: m.key, kind, g, tw, rwM, rwCol: c3(COL.amber, .3), pulses, gates: new Map(), x: 0, tx: 0, born: performance.now(), m, spill};
    return L;
  }
  function killLane(L){ L.dead = true; L.gates.forEach(G => { if (G.body && G.body.dispose) G.body.dispose(); }); tween(420, k => { L.g.scale.setScalar(Math.max(.001, 1 - k)); L.g.position.y = -k; }, ease.in).then(() => scene.remove(L.g)); }
  // model: [{key, kind:'R'|'H'|'X'|'S'|'N', count, root:{u,id,col,prog,live,hot}|null, ice:[{u,id,t,str,rez,arm}]}]   (ice: innermost first)
  function sync(model, o = {}){
    if (!scene) return; const seen = new Set(), was = order.length;
    order = model.map(m => m.key); maxIce = Math.max(2, ...model.map(m => m.ice.length));
    model.forEach((m, i) => {
      seen.add(m.key); let L = lanes.get(m.key), fresh = false;
      if (!L) { L = makeLane(m); lanes.set(m.key, L); fresh = true; }
      L.m = m; L.i = i; L.tx = laneX(i, model); if (fresh || o.quiet) { L.x = L.tx; L.g.position.x = L.x; }
      if (fresh && !o.quiet) tween(520, k => { L.g.scale.setScalar(Math.max(.001, k)); }, ease.out);
      L.tw.up(m);
      const have = new Set(m.ice.map(I => I.u)); for (const [u, G] of [...L.gates]) if (!have.has(u)) { if (G.body && G.body.dispose) G.body.dispose(); L.g.remove(G.g); L.gates.delete(u); }
      m.ice.forEach((I, p) => { let G = L.gates.get(I.u); if (!G) { G = makeGate(L, I); L.gates.set(I.u, G); G.z = slotZ(p, m.ice.length); } G.tz = slotZ(p, m.ice.length); if (o.quiet) G.z = G.tz; gateUp(G, I, o.quiet); });
    });
    for (const [k, L] of [...lanes]) if (!seen.has(k)) { lanes.delete(k); if (o.quiet) scene.remove(L.g); else killLane(L); }
    if (was !== order.length || o.quiet || boardKey !== order.length + ':' + maxIce) { boardKey = order.length + ':' + maxIce; if (mode === 'board') { const b = boardPose(); applySlots(); look(1.85, vyBoard, 0); if (o.quiet) for (const L of lanes.values()) for (const G of L.gates.values()) G.z = G.tz; pose(b, o.quiet ? 0 : 700); } }
    applyVy(); wake(900);
  }
  let boardKey = '';
  const laneX = (i, model) => { const c = model.filter(m => 'RHX'.includes(m.kind)).length, w = model.length * LANE + (model.length > c ? GAP : 0); return -w / 2 + LANE * (i + .5) + (i >= c ? GAP : 0); };
  function targets(t){        // {key: {col, k}} lights lanes as places to drop on; null clears
    for (const [k, L] of lanes) { const q = t && t[k]; L.rwCol = q ? c3(q.col, q.k) : c3(COL.amber, t ? .07 : .3); } wake(800);
  }

  // ---------- backdrop ----------
  function makeCity(){
    const N = 260, tex = windowsTex(8, 22, .3, 511), mat = new T.MeshStandardMaterial({color: 0x0b0a0c, roughness: .8, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .62}), im = new T.InstancedMesh(X.box, mat, N), m = new T.Matrix4(); rs = 2024;
    for (let i = 0; i < N; i++) { const col = i % 20, row = Math.floor(i / 20), z = -1.9 - 1.9 * (row + 1.5), x = (col - 9.5) * 1.9 * (1 + row * .0) , h = .35 + Math.pow(rnd(), 1.8) * (1.1 + row * .62), w = .95 + rnd() * .42; m.makeScale(w, h, .95 + rnd() * .42); m.setPosition(x, h / 2, z); im.setMatrixAt(i, m); }
    scene.add(im); X.city = im;
    const hz = sprite('#ff7a22', .42, 44, 0, 1.5, -30); hz.scale.set(64, 17, 1); hz.material.fog = false; scene.add(hz); X.hz = hz;
    // rain
    const n = 420, pos = new Float32Array(n * 6), a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = (rnd() - .5) * 20, y = rnd() * 9, z = -8 + rnd() * 22, s = .5 + rnd(); pos.set([x, y, z, x, y + .28 * s, z], i * 6); a[i * 2] = a[i * 2 + 1] = s; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('s', new T.BufferAttribute(a, 1));
    X.rainM = new T.ShaderMaterial({uniforms: {time: {value: 0}, k: {value: 1}}, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute float s; uniform float time; varying float a; void main(){ vec3 p = position; float o = mod(time * (5. + s * 3.) , 9.); p.y -= o; if (p.y < 0.) p.y += 9.; vec4 m = modelViewMatrix * vec4(p, 1.); a = .16 * smoothstep(24., 4., -m.z) * smoothstep(.3, 2., -m.z); gl_Position = projectionMatrix * m; }', fragmentShader: 'varying float a; uniform float k; void main(){ gl_FragColor = vec4(vec3(.62, .74, .85), a * k); }'});
    const r = new T.LineSegments(g, X.rainM); r.frustumCulled = false; scene.add(r); X.rain = r; X.noRefl.push(r);
  }

  // ---------- the wordmark: one black wire that spells the name ----------
  const GLY = {                                // polylines on a 0..1 x 0..1.5 cell; every letter starts bottom-left and ends bottom-right so the wire runs on
    B: [[0, 0], [0, 1.5], [.62, 1.5], [.8, 1.3], [.8, .98], [.62, .8], [.12, .8], [.62, .8], [.86, .6], [.86, .2], [.66, 0], [.2, 0], [1.02, 0]],
    L: [[0, 0], [0, 1.5], [0, 0], [.95, 0]],
    A: [[0, 0], [.02, .3], [.42, 1.5], [.52, 1.5], [.78, .55], [.2, .55], [.78, .55], [.94, .02], [1.02, 0]],
    C: [[.1, 0], [0, .22], [0, 1.28], [.22, 1.5], [.7, 1.5], [.88, 1.3], [.7, 1.5], [.22, 1.5], [0, 1.28], [0, .22], [.22, 0], [1.0, 0]],
    K: [[0, 0], [0, 1.5], [0, .62], [.8, 1.5], [.28, .92], [.9, 0], [1.02, 0]],
    W: [[0, 0], [0, 1.5], [.26, 0], [.36, 0], [.6, 1.05], [.84, 0], [.94, 0], [1.2, 1.5], [1.2, 0], [1.3, 0]],
    I: [[0, 0], [0, 1.5], [0, 0], [.1, 0]],
    R: [[0, 0], [0, 1.5], [.62, 1.5], [.84, 1.28], [.84, .95], [.62, .74], [.1, .74], [.42, .74], [.88, 0], [1.0, 0]],
    E: [[0, 0], [0, 1.5], [.82, 1.5], [0, 1.5], [0, .78], [.68, .78], [0, .78], [0, 0], [.9, 0]]};
  function wirePath(word, k){ const pts = []; let x = 0; for (const ch of word) { const g = GLY[ch]; g.forEach(p => { const q = [x + p[0] * k, p[1] * k]; const l = pts[pts.length - 1]; if (!l || Math.hypot(l[0] - q[0], l[1] - q[1]) > .01) pts.push(q); }); x += (g[g.length - 1][0] + .2) * k; } return {pts, w: x - .2 * k}; }
  function rounded(pts, r, z = 0){            // corners become small arcs, so the tube bends like cable
    const out = new T.CurvePath(), P3 = (a, d = 0) => new T.Vector3(a[0], a[1], z + d); let cur = pts[0], dz = 0;
    for (let i = 1; i < pts.length - 1; i++) { const a = pts[i - 1], b = pts[i], c = pts[i + 1], d1 = Math.hypot(b[0] - a[0], b[1] - a[1]), d2 = Math.hypot(c[0] - b[0], c[1] - b[1]), q = Math.min(r, d1 * .45, d2 * .45);
      const s = [b[0] + (a[0] - b[0]) / d1 * q, b[1] + (a[1] - b[1]) / d1 * q], e = [b[0] + (c[0] - b[0]) / d2 * q, b[1] + (c[1] - b[1]) / d2 * q], nz = dz + ((i % 5) - 2) * .0; out.add(new T.LineCurve3(P3(cur, dz), P3(s, nz))); out.add(new T.QuadraticBezierCurve3(P3(s, nz), P3(b, nz), P3(e, nz))); cur = e; dz = nz; }
    out.add(new T.LineCurve3(P3(cur, dz), P3(pts[pts.length - 1], dz))); return out;
  }
  function makeHome(){
    const g = new T.Group(); scene.add(g); X.home = g; const parts = [];
    const a = wirePath('BLACK', 1), b = wirePath('WIRE', 1); const kb = 1.0; const ax = -a.w / 2, bx = -b.w * kb / 2;
    const l1 = a.pts.map(p => [p[0] + ax, p[1] + 2.02]), l2 = b.pts.map(p => [p[0] * kb + bx, p[1] * kb]);
    const geos = [[[-12, 2.02], ...l1, [12, 2.02]], [[-12, 0], ...l2, [12, 0]]].map(q => new T.TubeGeometry(rounded(q, .13), 900, .062, 9, false)), len = 40;
    const wm = new T.MeshStandardMaterial({color: 0x060607, roughness: .13, metalness: .15, envMapIntensity: 2.4}); geos.forEach(q => g.add(new T.Mesh(q, wm)));
    X.wireM = new T.ShaderMaterial({uniforms: {time: {value: 0}, a: {value: c3(COL.amber, 2.6)}, b: {value: c3(COL.ice, 2.6)}, len: {value: len}}, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: 'varying float u; varying vec3 n; varying vec3 e; void main(){ u = uv.x; vec4 m = modelViewMatrix * vec4(position + normal * .006, 1.); n = normalize(normalMatrix * normal); e = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
      fragmentShader: `uniform float time, len; uniform vec3 a, b; varying float u; varying vec3 n, e; float p(float x, float w){ x = fract(x); return smoothstep(1. - w, 1., x) * step(x, .9995); }
        void main(){ float rim = pow(1. - abs(dot(n, e)), 2.); vec3 c = a * p(u - time * .045, .05) * 1.; c += b * p(u - time * .045 + .5, .05); c += mix(a, b, .5 + .5 * sin(u * 22. - time * .4)) * (.05 + rim * .22); gl_FragColor = vec4(c, 1.); }`});
    geos.forEach(q => g.add(new T.Mesh(q, X.wireM))); g.position.set(0, .55, 2.2); g.userData.w = Math.max(a.w, b.w);
  }

  // ---------- the Ghost, particles, debris ----------
  function makeGhost(){
    const g = new T.Group(); g.visible = false; scene.add(g);
    const pts = [[0, -.24], [.1, -.1], [.19, -.04], [.23, .0], [.205, .1], [.2, .2], [.185, .33], [.14, .43], [.07, .49], [0, .5]].map(p => new T.Vector2(p[0], p[1]));
    const hood = new T.Mesh(new T.LatheGeometry(pts, 7), new T.MeshStandardMaterial({color: 0x0b141b, roughness: .24, metalness: .5, envMapIntensity: 2, flatShading: true})); hood.scale.z = .8;
    const rim = new T.Mesh(new T.LatheGeometry(pts.map(p => p.clone().multiplyScalar(1.045)), 7), new T.MeshBasicMaterial({color: c3(COL.ice, .95), side: T.BackSide, toneMapped: false})); rim.scale.z = .8;
    const visor = box(.2, .035, .05, basic(COL.ice, 1.6), 0, .27, -.14); g.add(rim, hood, visor, sprite(COL.ice, .32, 1.5, 0, .15, -.1));
    const tail = new T.Mesh(X.plane, new T.MeshBasicMaterial({map: X.runway, color: c3(COL.ice, .32), transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false})); tail.rotation.x = Math.PI / 2; tail.scale.set(.2, 3, 1); tail.position.set(0, -.05, 1.6); g.add(tail);
    const wash = pool(COL.ice, .5, 1.8, 1.8); g.add(wash); g.scale.setScalar(.52); X.ghost = g; X.ghostWash = wash; X.noRefl.push(tail);
    // particles
    const N = 420, geo = new T.BufferGeometry(); X.pp = new Float32Array(N * 3); X.pc = new Float32Array(N * 3); X.ps = new Float32Array(N); X.pv = new Float32Array(N * 3); X.pl = new Float32Array(N); X.pi = 0; X.pbase = new Float32Array(N * 3);
    geo.setAttribute('position', new T.BufferAttribute(X.pp, 3)); geo.setAttribute('color', new T.BufferAttribute(X.pc, 3)); geo.setAttribute('size', new T.BufferAttribute(X.ps, 1));
    X.partM = new T.ShaderMaterial({uniforms: {scale: {value: 400}}, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute vec3 color; attribute float size; uniform float scale; varying vec3 c; void main(){ c = color; vec4 m = modelViewMatrix * vec4(position, 1.); gl_PointSize = size * scale / max(.4, -m.z); gl_Position = projectionMatrix * m; }',
      fragmentShader: 'varying vec3 c; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(c * smoothstep(.5, 0., d), 1.); }'});
    X.part = new T.Points(geo, X.partM); X.part.frustumCulled = false; scene.add(X.part); X.noRefl.push(X.part);
  }
  function burst(p, col, n = 30, speed = 2.2, size = .05, up = 1){
    if (!ok || RM) return; const c = c3(col, 2.4), N = X.pl.length; wake(1400);
    for (let k = 0; k < n; k++) { const i = X.pi = (X.pi + 1) % N, a = Math.random() * 6.283, b = Math.random() * 1.6 - .3, s = speed * (.35 + Math.random()); X.pp[i * 3] = p.x + (Math.random() - .5) * .2; X.pp[i * 3 + 1] = p.y + (Math.random() - .5) * .2; X.pp[i * 3 + 2] = p.z;
      X.pv[i * 3] = Math.cos(a) * s; X.pv[i * 3 + 1] = b * s * up + .6; X.pv[i * 3 + 2] = Math.sin(a) * s; X.pl[i] = 1; X.ps[i] = size * (.5 + Math.random()); X.pbase[i * 3] = c.r; X.pbase[i * 3 + 1] = c.g; X.pbase[i * 3 + 2] = c.b; }
  }
  function tickParticles(dt){
    const N = X.pl.length; let any = false; for (let i = 0; i < N; i++) { let l = X.pl[i]; if (l <= 0) continue; any = true; l = X.pl[i] = l - dt * .95; const j = i * 3; X.pv[j + 1] -= 4.6 * dt; X.pp[j] += X.pv[j] * dt; X.pp[j + 1] += X.pv[j + 1] * dt; X.pp[j + 2] += X.pv[j + 2] * dt; if (X.pp[j + 1] < .02) { X.pp[j + 1] = .02; X.pv[j + 1] *= -.35; X.pv[j] *= .6; X.pv[j + 2] *= .6; } const k = Math.max(0, l); X.pc[j] = X.pbase[j] * k; X.pc[j + 1] = X.pbase[j + 1] * k; X.pc[j + 2] = X.pbase[j + 2] * k; if (l <= 0) X.ps[i] = 0; }
    if (any || X.partDirty) { const a = X.part.geometry.attributes; a.position.needsUpdate = a.color.needsUpdate = a.size.needsUpdate = true; X.partDirty = any; }
  }

  // ---------- camera ----------
  // pose: eye, target, vertical field of view for the full height, and where on screen the target sits (px from the centre)
  let P0 = {e: [0, 3, 12], a: [0, 1, 0], fov: 40, sx: 0, sy: 0, roll: 0}, cur = JSON.parse(JSON.stringify(P0)), camTween = null, shake = 0, sway = 1;
  function pose(p, ms = 900, e = ease.io){
    if (camTween) { tweens.delete(camTween); camTween.res(); camTween = null; }
    if (!ms || RM) { cur = JSON.parse(JSON.stringify(p)); moved = true; wake(300); return Promise.resolve(); }
    const a = JSON.parse(JSON.stringify(cur)); wake(ms + 300);
    return new Promise(res => { camTween = {t0: performance.now(), ms, e, res, f: k => { for (let i = 0; i < 3; i++) { cur.e[i] = lerp(a.e[i], p.e[i], k); cur.a[i] = lerp(a.a[i], p.a[i], k); } cur.fov = lerp(a.fov, p.fov, k); cur.sx = lerp(a.sx, p.sx, k); cur.sy = lerp(a.sy, p.sy, k); cur.roll = lerp(a.roll || 0, p.roll || 0, k); moved = true; }}; tweens.add(camTween); });
  }
  let moved = true;
  function applyCam(pz, c, w = W, h = H, sw = 0){
    const s = shake; c.fov = pz.fov; c.aspect = w / h; c.near = .08; c.far = 70;
    c.position.set(pz.e[0] + (sw ? Math.sin(time * .31) * .05 * sw : 0) + (s ? (Math.random() - .5) * s : 0), pz.e[1] + (sw ? Math.sin(time * .23 + 1) * .035 * sw : 0) + (s ? (Math.random() - .5) * s : 0), pz.e[2]);
    c.up.set(Math.sin(pz.roll || 0), Math.cos(pz.roll || 0), 0); c.lookAt(pz.a[0], pz.a[1], pz.a[2]);
    c.setViewOffset(w, h, -pz.sx, -pz.sy, w, h); c.updateMatrixWorld();
  }
  const tmpCam = T ? new T.PerspectiveCamera() : null;
  function projectWith(c, x, y, z){ const v = V(8).set(x, y, z).project(c); return [(v.x * .5 + .5) * W, (-v.y * .5 + .5) * H, v.z]; }
  function boardPose(){       // find the distance and aim that fit every lane into the free part of the screen
    const n = Math.max(4, order.length), w = n * LANE + (order.length > 3 ? GAP : 0), pitch = .66, fov = 32;
    SLOT = 1.2; vyBoard = 1; let d = 16, zc = 2, r = region, p, zn = 0; const depth = Math.min(4, Math.max(2, maxIce)); const cx = r.x + r.w / 2 - W / 2, cy = r.y + r.h / 2 - H / 2, foc = H / 2 / Math.tan(fov * Math.PI / 360);
    for (let i = 0; i < 40; i++) {
      zn = SLOT0 + depth * SLOT - .35; const pts = [[-w / 2, 0, zn], [w / 2, 0, zn], [-w / 2, 0, -.5], [w / 2, 0, -.5], [-w / 2 + .3, 2.55 * vyBoard, -.4], [w / 2 - .3, 2.1 * vyBoard, -.4]];
      p = {e: [0, Math.sin(pitch) * d, zc + Math.cos(pitch) * d], a: [0, 0, zc], fov, sx: cx, sy: cy, roll: 0}; applyCam(p, tmpCam);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const q of pts) { const s = projectWith(tmpCam, ...q); x0 = Math.min(x0, s[0]); x1 = Math.max(x1, s[0]); y0 = Math.min(y0, s[1]); y1 = Math.max(y1, s[1]); }
      const kx = (x1 - x0) / (r.w - 6), ky = (y1 - y0) / (r.h - 4); SLOT = clamp(SLOT * lerp(1, kx / ky, .3), .95, 2); if (i > 12) vyBoard = clamp(vyBoard * lerp(1, kx / ky, .4), .62, 1.75); const k = Math.max(kx, ky); d *= lerp(1, k, .7); d = clamp(d, 5, 90); zc = clamp(zc + ((y0 + y1) / 2 - (r.y + r.h / 2)) * d / (foc * .613) * .8, -12, 24);
    }
    return p;
  }
  const homePose = () => { const wd = X.home ? X.home.userData.w : 5, f = 34, px = Math.min(W, 560) - 56, focal = H / 2 / Math.tan(f * Math.PI / 360), d = clamp(wd * focal / px, 9, 30); const cy = Math.max(118, H * .185); return {e: [.0, 2.1, 2.2 + d], a: [0, 2.3, 2.2], fov: f, sx: 0, sy: cy - H / 2, roll: 0}; };
  // run poses: the free area is the upper part of the screen, above the choice panel
  function runPose(k, at, p){
    const L = lanes.get(k); if (!L) return cur; const x = L.tx, n = L.m.ice.length, wide = 1, mid = region.y + region.h * .5, sy = mid - H / 2, sx = region.x + region.w / 2 - W / 2, focal = Math.max(120, Math.min(region.w * .8 / 1.42, region.h * .66 / 1.3)) * 3.75, f = clamp(2 * Math.atan(H / 2 / focal) * 180 / Math.PI, 20, 82);
    if (at === 'enc') { const z = slotZ(p, n); return {e: [x, 1.12, z + 3.75 * wide], a: [x, .56, z], fov: f, sx, sy, roll: 0}; }
    if (at === 'gap') { const z = p > 0 ? slotZ(p, n) - .1 : SLOT0 + .1; return {e: [x + .34, 1.0, z + 2.6], a: [x, .5, z - 2.4], fov: f + 6, sx, sy, roll: .035}; }
    if (at === 'in') { const s = L.kind === 'S'; return {e: [x, s ? 1.15 : 1.2, s ? 3.5 : 4.4], a: [x, s ? .78 : 1.2, 0], fov: f, sx, sy, roll: 0}; }
    return {e: [x, 1.5, SLOT0 + maxIce * SLOT + 5], a: [x, .5, 0], fov: f, sx, sy, roll: 0};
  }
  const ghostAt = (k, at, p) => { const L = lanes.get(k); if (!L) return null; const n = L.m.ice.length; return {x: L.tx, y: .24, z: at === 'enc' ? slotZ(p, n) + 1.0 : at === 'gap' ? (p > 0 ? slotZ(p, n) - .5 : SLOT0 - .1) : at === 'in' ? 1.35 : slotZ(Math.max(0, n - 1), n) + 4}; };
  let gpos = null;
  // On a tall screen the towers and gates stretch upwards to use the room; a run brings them back to true size.
  let vy = 1, vyBoard = 1, vyT = 0;
  function applyVy(){ for (const L of lanes.values()) { if (L.sy == null) { L.sy = L.tw.g.scale.y; } L.tw.g.scale.y = L.sy * (L.kind === 'S' ? 1 + (vy - 1) * .5 : vy); for (const G of L.gates.values()) G.g.scale.y = 1 + (vy - 1) * (G.lock ? .3 : .7); } }
  function look(e, v, ms){ if (X.floorMat) X.floorMat.uniforms.rk.value = mode === 'board' ? .3 : 1; const a = post.expo, b = vy, id = ++vyT; if (!ms) { post.expo = e; vy = v; applyVy(); return; } tween(ms, k => { if (id !== vyT) return; post.expo = lerp(a, e, k); vy = lerp(b, v, k); applyVy(); }); }
  function moveGhost(to, ms, e = ease.io){ if (!to) return Promise.resolve(); X.ghost.visible = true; if (!gpos || !ms) { gpos = Object.assign({}, to); return Promise.resolve(); } const a = Object.assign({}, gpos); return tween(ms, k => { gpos = {x: lerp(a.x, to.x, k), y: lerp(a.y, to.y, k) + Math.sin(k * Math.PI) * .1, z: lerp(a.z, to.z, k)}; }, e); }
  // Fly to a point of the run. at: 'start' (top of the lane), 'enc' (facing gate p), 'gap' (just past gate p), 'in' (at the server)
  let runAt = null;
  async function runTo(k, at, p, ms = 900){
    if (!scene) return; runAt = [k, at, p]; if (mode !== 'run') { look(1.2, 1, ms); mode = 'run'; sway = .5; X.home.visible = false; setLanes(true); gpos = ghostAt(k, 'start', 0); X.ghost.visible = true; }
    const late = at !== 'gap'; if (!late) passed(k, at, p); else setTimeout(() => { if (mode === 'run') passed(k, at, p); }, ms * .55); warpTo(at === 'enc' ? .35 : at === 'gap' ? .7 : .2, ms); moveGhost(ghostAt(k, at, p), ms * .9, ease.io); await pose(runPose(k, at, p), ms);
  }
  let warpT = 0; function warpTo(v, ms){ const a = post.warp; tween(ms * .5, q => { post.warp = lerp(a, 1, q); }, ease.out).then(() => tween(ms * .7, q => { post.warp = lerp(1, 0, q); }, ease.io)); }
  async function board(ms = 1000){ if (!scene) return; mode = 'board'; passed(); applySlots(); look(1.85, vyBoard, ms); if (X.home) X.home.visible = false; gpos = null; X.ghost.visible = false; setLanes(true); sway = 0; for (const L of lanes.values()) for (const G of L.gates.values()) if (G.body) { G.body.reset(); G.open = 0; } await pose(boardPose(), ms); }
  async function home(ms = 0){ if (!scene) return; mode = 'home'; look(1.2, 1, 0); X.home.visible = true; X.ghost.visible = false; gpos = null; setLanes(false); sway = 2.2; await pose(homePose(), ms); }
  function passed(k, at, p){ for (const L of lanes.values()) L.m.ice.forEach((I, i) => { const G = L.gates.get(I.u); if (G) G.g.visible = mode !== 'run' || L.key !== k || (at === 'in' ? false : at === 'enc' ? i <= p : at === 'gap' ? i <= p : true); }); }
  function setLanes(v){ for (const L of lanes.values()) L.g.visible = v; }
  function peek(k){ if (!scene || mode !== 'board') return; if (!k) { pose(boardPose(), 500); return; } const L = lanes.get(k); if (!L) return; const b = boardPose(); b.a[0] = L.tx * .3; b.e[0] = L.tx * .3; pose(b, 500); }

  // ---------- effects ----------
  const gateOf = u => { for (const L of lanes.values()) { const G = L.gates.get(u); if (G) return [G, L]; } return [null, null]; };
  const spot = (k, y = .6, z = .6) => { const L = lanes.get(k); return L ? {x: L.g.position.x, y, z} : {x: 0, y, z}; };
  const flash = (col, a = .5, ms = 400) => { if (RM) return Promise.resolve(); post.flashCol = new T.Color(col).convertLinearToSRGB(); return tween(ms, k => { post.flash = a * (1 - k); }, ease.out); };
  const quake = (a = .12, ms = 380) => tween(ms, k => { shake = a * (1 - k); }, ease.out);
  const glitch = (a = 1, ms = 600) => tween(ms, k => { post.glitch = a * (1 - k); }, ease.out);
  const FX = {
    rez(u){ const [G, L] = gateOf(u); if (G) { burst({x: L.g.position.x, y: .3, z: G.z}, G.col || COL.amber, 34, 2, .045); quake(.05, 260); } else { for (const Q of lanes.values()) if (Q.m.root && Q.m.root.u === u) burst({x: Q.g.position.x, y: .7, z: .1}, COL.amber, 34, 1.8, .045); } },
    cut(u, i){ const [G, L] = gateOf(u); if (!G) return; burst({x: L.g.position.x + (Math.random() - .5) * .7, y: .35 + i * .22, z: G.z + .18}, COL.ice, 26, 2.4, .035); quake(.04, 180); },
    pass(u){ const [G, L] = gateOf(u); if (!G || !G.body) return Promise.resolve(); burst({x: L.g.position.x, y: .5, z: G.z + .1}, G.col, 40, 3, .05); quake(.07, 300); return tween(560, k => { G.body.open(k); G.open = k; }, ease.out); },
    fire(u, kind){ const [G, L] = gateOf(u); if (!G) return; flash(kind === 'lose' ? COL.lock : COL.red, .28, 360); quake(kind === 'end' ? .2 : .12, 420); burst({x: L.g.position.x, y: .5, z: G.z + .6}, G.col || COL.red, 30, 2.6, .05); if (kind !== 'lose') glitch(.7, 480); },
    blocked(){ quake(.26, 520); flash(COL.red, .34, 520); return tween(420, k => { if (gpos) gpos.z += .09 * (1 - k); }, ease.out); },
    breach(k){ flash(COL.ice, .3, 520); burst(spot(k, .6, .9), COL.ice, 60, 3, .05); },
    steal(k){ burst(spot(k, .8, .8), COL.ice, 80, 3.6, .06, 1.5); burst(spot(k, .8, .8), COL.project, 50, 2.6, .05, 1.5); quake(.1, 400); },
    score(k){ const p = spot(k, .7, .1); burst(p, COL.amber, 80, 3.2, .06, 1.7); burst(p, COL.lamp, 40, 2, .04, 1.9); flash(COL.amber, .22, 600); quake(.09, 400); },
    trap(k){ burst(spot(k, .6, .8), COL.red, 90, 4, .06); flash(COL.red, .6, 700); quake(.3, 700); glitch(1, 800); },
    damage(n){ flash(COL.red, .35, 420); glitch(Math.min(1, .45 + n * .15), 620); quake(.1 + n * .04, 420); },
    advance(k){ burst(spot(k, .4, .4), COL.project, 22, 1.5, .04); }, install(k){ quake(.05, 200); burst(spot(k, .1, .5), COL.lamp, 14, 1.2, .03); },
    trash(k){ burst(spot(k, .6, .4), COL.asset, 40, 2.4, .05); quake(.06, 260); },
    over(who){ if (who === 'flat') { glitch(1, 1600); tween(1800, k => { post.sat = lerp(1, .08, k); post.dark = .3 * k; }); } else { let i = 0; const go = () => { if (i++ > 7) return; const ks = [...lanes.keys()], k = ks[Math.floor(Math.random() * ks.length)]; burst(spot(k, 1.5, .5), who === 'A' ? COL.amber : COL.ice, 50, 3.4, .06, 1.6); setTimeout(go, 260); }; go(); } },
    calm(){ post.sat = 1; post.dark = 0; post.glitch = 0; post.flash = 0; shake = 0; }
  };

  // ---------- where things are on screen ----------
  function anchors(){
    if (!scene) return null; const out = {lanes: {}, gates: {}, roots: {}}, px = (x, y, z) => projectWith(cam, x, y, z);
    for (const L of lanes.values()) { const x = L.g.position.x, a = px(x - LANE / 2, 0, 1), b = px(x + LANE / 2, 0, 1), s = L.kind === 'S' || L.kind === 'N';
      const l = px(x, s ? .16 : .34, .62), t = px(x, L.tw.h * (L.kind === 'S' ? 1 + (vy - 1) * .5 : vy), 0), zn = SLOT0 + Math.min(4, Math.max(2, maxIce)) * SLOT - .35, n = px(x, 0, zn), n0 = px(x - LANE / 2, 0, zn), n1 = px(x + LANE / 2, 0, zn);
      out.lanes[L.key] = {x: l[0], y: l[1], w: b[0] - a[0], top: t[1], bottom: n[1], nx: n[0], bw: n1[0] - n0[0]};
      if (L.m.root) { const c = px(x, .62, 0), c2 = px(x, .1, .1); out.roots[L.m.root.u] = {x: c[0], y: c[1], w: b[0] - a[0], h: Math.abs(c2[1] - c[1]) * 2}; }
      for (const G of L.gates.values()) { const up = G.rez && G.open < .5, c = px(x, up ? .5 * G.g.scale.y : .1, G.z + (up ? .1 : 0)), e1 = px(x - .67, 0, G.z + .1), e2 = px(x + .67, 0, G.z + .1), h = px(x, G.body ? G.body.top * G.g.scale.y : .1, G.z + .1); out.gates[G.u] = {x: c[0], y: c[1], w: e2[0] - e1[0], x0: e1[0], x1: e2[0], y0: h[1], y1: e1[1]}; } }
    return out;
  }
  function laneAt(px, py){    // which lane is under a point on the screen
    if (!scene) return null; let best = null, bd = 1e9; const o = V(9).setFromMatrixPosition(cam.matrixWorld), d = V(10).set(px / W * 2 - 1, -(py / H) * 2 + 1, .5).unproject(cam).sub(o).normalize(); if (d.y > -.01) return null;
    const hit = y => { const t = (y - o.y) / d.y; return [o.x + d.x * t, o.z + d.z * t]; };
    const g = hit(0), h = hit(.9); for (const L of lanes.values()) { const a = Math.abs(g[0] - L.tx), b = Math.abs(h[0] - L.tx); const z = g[1]; const e = z < 1 ? b : a; if (e < LANE * .56 && e < bd && z > -6 && z < SLOT0 + 6 * SLOT) { bd = e; best = L.key; } } return best;
  }

  // ---------- loop ----------
  let slow = 0, frames = 0;
  function frame(now){
    raf = requestAnimationFrame(frame); if (paused) return;
    const active = now < activeUntil || tweens.size; if (!active) { frameSkip = (frameSkip + 1) % 2; if (frameSkip) return; }
    const dt = Math.min(.05, (now - lastT) / 1000 || .016); lastT = now; time += dt; if (time > 3000) time = 0;
    step(now, dt);
    if (autoQ && active && dt > 0) { frames++; if (dt > .03) slow++; if (frames >= 90) { if (slow > 45 && quality > 0) setQuality(quality - 1); frames = slow = 0; } }
  }
  function step(now, dt){
    runTweens(now); let lay = false;
    for (const L of lanes.values()) { if (Math.abs(L.x - L.tx) > .001) { L.x = lerp(L.x, L.tx, 1 - Math.pow(.0008, dt)); L.g.position.x = L.x; lay = true; }
      L.rwM.color.lerp(L.rwCol, 1 - Math.pow(.002, dt)); L.tw.tick(time);
      for (const p of L.pulses) { const run = mode === 'run', o = (p.userData.o + time * .09 * (1 + (p.userData.o * 7 % 1))) % 1; p.position.z = .7 + o * 11; p.material.color.copy(run ? X.cIce : X.cAmb); }
      for (const G of L.gates.values()) { if (G.tz != null && Math.abs(G.z - G.tz) > .001) { G.z = lerp(G.z, G.tz, 1 - Math.pow(.001, dt)); lay = true; } G.g.position.z = G.z; if (G.body) G.body.tick(time); } }
    if (gpos) { X.ghost.position.set(gpos.x, gpos.y + Math.sin(time * 2.6) * .035, gpos.z); X.ghost.rotation.z = Math.sin(time * 1.4) * .06; X.ghostWash.position.y = (.012 - X.ghost.position.y) / .52; }
    tickParticles(dt);
    if (X.wireM) X.wireM.uniforms.time.value = time; X.rainM.uniforms.time.value = time; X.floorMat.uniforms.time.value = time; X.rainM.uniforms.k.value = mode === 'run' ? 1.6 : 1;
    applyCam(cur, cam, W, H, RM ? 0 : sway); render(); onFrame(moved || lay || shake > 0 || sway > 0 && !RM); moved = false;
  }
  function render(){
    if (!ok) return; gl.info.reset(); const f = FS.final.uniforms;
    if (FS.refl) renderReflection();
    X.partM.uniforms.scale.value = H * dpr / 2 / Math.tan(cam.fov * Math.PI / 360) * 1;
    gl.setRenderTarget(FS.main); gl.clear(); gl.render(scene, cam);
    let src = FS.main.texture, sw = FS.main.width, sh = FS.main.height; FS.mips.forEach((m, i) => { const u = FS.down.uniforms; u.t.value = src; u.px.value.set(1 / sw, 1 / sh); u.first.value = i ? 0 : 1; drawPass(FS.down, m); src = m.texture; sw = m.width; sh = m.height; });
    // back up the chain, adding each level (needs a copy target per level: ping through X.upT)
    if (!X.upT || X.upT.length !== FS.mips.length - 1 || X.upT[0].width !== FS.mips[0].width || X.upT[0].height !== FS.mips[0].height) { (X.upT || []).forEach(t => t.dispose()); X.upT = FS.mips.slice(0, -1).map(m => new T.WebGLRenderTarget(m.width, m.height, {type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false})); }
    let up = FS.mips[FS.mips.length - 1]; for (let i = FS.mips.length - 2; i >= 0; i--) { const u = FS.up.uniforms; u.t.value = up.texture; u.b.value = FS.mips[i].texture; u.px.value.set(1 / up.width, 1 / up.height); u.k.value = .82; drawPass(FS.up, X.upT[i]); up = X.upT[i]; }
    f.t.value = FS.main.texture; f.b.value = up.texture; f.time.value = time % 10; f.glitch.value = post.glitch; f.flash.value = post.flash; if (post.flashCol) f.flashCol.value.copy(post.flashCol); f.sat.value = post.sat; f.warp.value = post.warp; f.expo.value = post.expo; f.dark.value = post.dark; f.res.value.set(FS.main.width, FS.main.height);
    drawPass(FS.final, null);
  }
  function setQuality(q){ quality = q; dpr = Math.min(self.devicePixelRatio || 1, q >= 2 ? 2 : q === 1 ? 1.5 : 1); if (ok) { gl.setPixelRatio(dpr); gl.setSize(W, H, false); makeTargets(); wake(300); } }
  function size(){ if (!canvas) return; const w = innerWidth, h = innerHeight; if (w === W && h === H && ok && FS.main) return; W = w; H = h; if (ok) { gl.setPixelRatio(dpr); gl.setSize(W, H, false); makeTargets(); } moved = true; }
  function layout(r){ size(); const same = Math.abs(r.x - region.x) + Math.abs(r.y - region.y) + Math.abs(r.w - region.w) + Math.abs(r.h - region.h) < 1; region = r; if (!same || moved) { if (mode === 'board') { const b = boardPose(); applySlots(); look(1.85, vyBoard, 0); pose(b, tweens.size ? 300 : 0); } else if (mode === 'home') pose(homePose(), 0); else if (mode === 'run' && runAt) pose(runPose(...runAt), 350); } }

  function init(cv, o = {}){
    if (!T) return false; canvas = cv; onFrame = o.onFrame || onFrame; artOf = o.art || artOf; W = innerWidth; H = innerHeight;
    scene = new T.Scene(); cam = new T.PerspectiveCamera(); M.fog = new T.Color('#0b0c11'); scene.background = M.fog; scene.fog = new T.FogExp2(M.fog, .032);
    try { gl = new T.WebGLRenderer({canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false}); gl.toneMapping = T.NoToneMapping; gl.info.autoReset = false; ok = true; } catch (_) { ok = false; }
    if (o.quality != null && o.quality !== 'auto') { quality = +o.quality; autoQ = false; } dpr = Math.min(self.devicePixelRatio || 1, quality >= 2 ? 2 : quality === 1 ? 1.5 : 1);
    X.cAmb = c3(COL.amber, 2.2); X.cIce = c3(COL.ice, 2.4); X.cProj = c3(COL.project);
    X.mark = canvasTex(128, 128, (g, w) => { g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineJoin = 'round'; g.beginPath(); g.moveTo(w * .5, w * .08); g.lineTo(w * .87, w * .29); g.lineTo(w * .87, w * .71); g.lineTo(w * .5, w * .92); g.lineTo(w * .13, w * .71); g.lineTo(w * .13, w * .29); g.closePath(); g.stroke(); g.lineWidth = 6; for (const y of [.38, .5, .62]) { g.beginPath(); g.moveTo(w * .33, w * y); g.lineTo(w * (y === .62 ? .52 : .67), w * y); g.stroke(); } });
    makeShared(); if (ok) { scene.environment = makeEnv(); initPost(); }
    scene.add(new T.HemisphereLight(0x8fb4d8, 0x2a1406, .55)); const back = new T.DirectionalLight(0xffa24a, 2.1); back.position.set(-4, 6, -9); scene.add(back); const key = new T.DirectionalLight(0x9fd8ff, 1.0); key.position.set(5, 8, 9); scene.add(key);
    makeFloor(); makeCity(); makeHome(); makeGhost();
    if (ok) { gl.setPixelRatio(dpr); gl.setSize(W, H, false); makeTargets(); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; }); canvas.addEventListener('webglcontextrestored', () => { ok = true; X.upT = null; makeTargets(); wake(500); }); }
    cur = homePose(); home(0); raf = requestAnimationFrame(frame); return ok;
  }
  return {init, sync, targets, board, home, runTo, runPose, peek, layout, size, anchors, laneAt, fx: FX, burst, flash, glitch, quake, wake, COL,
    pause(v){ paused = !!v; if (!v) { lastT = performance.now(); wake(300); } }, setQuality(q){ if (q === 'auto') { autoQ = true; setQuality(2); } else { autoQ = false; setQuality(+q); } },
    snap(){ const n = performance.now() + 1e7; for (let i = 0; i < 4; i++) runTweens(n); }, stepNow(dt = .033){ time += dt; step(performance.now(), dt); },
    get ok(){ return ok; }, get mode(){ return mode; }, get busy(){ return tweens.size > 0; }, get quality(){ return quality; }, get info(){ return ok ? {calls: gl.info.render.calls, tris: gl.info.render.triangles, geos: gl.info.memory.geometries, tex: gl.info.memory.textures} : null; }};
})();
