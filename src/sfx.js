// ===== SFX: every sound effect and all the music, synthesized with Web Audio (no audio files) =====
// SFX.unlock()                 from any tap; creates or resumes the audio context (iPhones need a tap for that)
// SFX.play(name, {pan, gain, step, delay})   fire and forget; delay in seconds; step makes repeats climb
// SFX.music('off'|'home'|'board'|'run'|'win'|'lose')   crossfades; SFX.tension(0..1) while in 'run'
// SFX.set({fx, music})         the player's switches
// SFX.hold(true|false)         silent at once and hands the audio session over (play by sound uses the microphone)
// SFX.names, SFX.render(name, seconds, step) -> Promise<Float32Array>   for tests; also render('music:run:0.6', 20)
// Nothing here ever throws, and nothing is created before the first unlock.
//
// An effect is a short recipe in FX made of T (tone), N (noise) and M (a struck object). Each play is one "voice": a
// gain, a pan and a reverb send, taken apart when its last source ends. Loudness is levelled in LV.
const SFX = (() => {
  'use strict';
  const W = typeof window !== 'undefined' ? window : {}, DOC = typeof document !== 'undefined' ? document : null;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);          // MIDI note to Hz; everything pitched sits around D minor
  const rnd = (a, b) => a + Math.random() * (b - a);
  const any = a => a[Math.floor(Math.random() * a.length)];
  const num = (v, d, lo, hi) => { v = +v; return v === v ? Math.min(hi, Math.max(lo, v)) : d; };
  const ms = () => W.performance ? performance.now() : Date.now();
  const quiet = p => { try { if (p && p.catch) p.catch(() => {}); } catch (_) {} };

  // ---------- one kit per context: buses, limiter, reverb ----------
  const WAVES = {                                            // harmonic levels, first is the fundamental
    brass: [1, .82, .7, .58, .5, .4, .33, .27, .22, .18, .15, .12, .1, .08, .07, .06, .05, .04],
    hum: [0, .55, 0, .6, 0, .6, 0, .4, 0, .4, 0, .3, 0, .2, 0, .12, 0, .12, 0, .06, 0, 0, 0, .08],   // mains: f is 50, heard 100, 200, 300…
    soft: [1, .38, .24, .1, .07, .04, .02],
    sub: [1, .75, .5, .34, .2, .1, .05],
    pluck: Array.from({length: 28}, (_, i) => Math.abs(Math.sin((i + 1) * Math.PI * .17)) / (i + 1)),
  };
  const shared = {};                                         // noise and reverb buffers, made once per sample rate
  function buffers(c){
    const r = c.sampleRate; if (shared[r]) return shared[r];
    const mk = (n, ch) => c.createBuffer(ch, Math.floor(n * r), r);
    const white = mk(1.6, 1), w = white.getChannelData(0); for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1;
    const crackle = mk(1.3, 1), k = crackle.getChannelData(0); let e = 0, s = 1;      // sparks: sparse clicks with tiny tails
    for (let i = 0; i < k.length; i++){ if (Math.random() < 95 / r){ e = Math.pow(Math.random(), 2) * .9 + .1; s = Math.random() < .5 ? -1 : 1; }
      k[i] = e * (s * .6 + (Math.random() * 2 - 1) * .7); e *= .985; }
    const ir = mk(1.35, 2);                                  // a concrete server hall: a few early slaps, a tail that darkens
    for (let ch = 0; ch < 2; ch++){ const d = ir.getChannelData(ch), n = d.length; let y = 0;
      for (let i = 0; i < n; i++){ const t = i / n; y += (.62 * Math.pow(1 - t, 2) + .09) * ((Math.random() * 2 - 1) - y);
        d[i] = y * Math.exp(-5.6 * t) * Math.min(1, i / (.012 * r)) * (1 - t); }
      for (const [at, g] of [[.011, .5], [.019, -.38], [.031, .3], [.043, -.22]]) d[Math.floor((at + ch * .0023) * r)] += g; }
    return shared[r] = {white, crackle, ir};
  }
  const curves = {};
  function curve(k){                                         // soft clip for drive; k = 0 is the master's guard, flat at 0.92
    if (curves[k]) return curves[k];
    const n = 1025, a = new Float32Array(n);
    for (let i = 0; i < n; i++){ const x = i / (n - 1) * 2 - 1;
      if (k) a[i] = Math.tanh(k * x) / Math.tanh(k);
      else { const v = Math.abs(x * 2); a[i] = Math.sign(x) * (v < .6 ? v : .6 + .32 * Math.tanh((v - .6) / .32)); } }
    return curves[k] = a;
  }
  function kit(c){
    const g = v => { const n = c.createGain(); n.gain.value = v; return n; };
    const K = {c, b: buffers(c), waves: {}, fx: g(1), mus: g(1), verb: g(1), master: g(1)};
    const hpf = f => { const n = c.createBiquadFilter(); n.type = 'highpass'; n.frequency.value = f; return n; }, hp = hpf(260), low = hpf(42);
    const conv = c.createConvolver(); conv.buffer = K.b.ir;
    const comp = c.createDynamicsCompressor(), P = {threshold: -9, knee: 6, ratio: 14, attack: .002, release: .16};
    for (const k in P) comp[k].value = P[k];
    const pre = g(.5 * MAKEUP), clip = c.createWaveShaper(); clip.curve = curve(0);
    K.verb.connect(hp); hp.connect(conv); conv.connect(K.master);
    K.fx.connect(K.master); K.mus.connect(K.master);
    K.master.connect(low); low.connect(comp); comp.connect(pre); pre.connect(clip); clip.connect(c.destination);
    return K;
  }
  const MAKEUP = .8;                                         // undoes the compressor's built-in make-up gain

  // ---------- voices ----------
  let V = null;                                              // the voice being built (recipes run start to finish in one go)
  function voice(K, t, o){
    const c = K.c, out = c.createGain(), v = {K, c, t, out, n: [out], src: [], left: 0, name: o.name || '', home: o.home, dead: false};
    out.gain.value = o.gain == null ? 1 : o.gain;
    let end = out;
    if (o.pan && c.createStereoPanner){ end = c.createStereoPanner(); end.pan.value = o.pan; out.connect(end); v.n.push(end); }
    end.connect(o.to || K.fx);
    if (o.wet){ const w = c.createGain(); w.gain.value = o.wet; end.connect(w); w.connect(o.wetTo || K.verb); v.n.push(w); }
    if (v.home) v.home.add(v);
    return v;
  }
  function free(v){
    if (v.dead) return; v.dead = true; if (v.home) v.home.delete(v);
    for (const s of v.src){ s.onended = null; try { s.stop(); } catch (_) {} }
    for (const n of v.n) try { n.disconnect(); } catch (_) {}
    v.n = v.src = [];
  }
  function cutoff(v){                                        // fade a voice out in a few ms, then take it apart
    try { const g = v.out.gain, t = v.c.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(0, t, .006); } catch (_) {}
    if (v.home) v.home.delete(v);
    setTimeout(() => free(v), 45);
  }
  function build(v, fn, a){ V = v; try { fn(a); } finally { V = null; } if (!v.left) free(v); return v; }
  const keep = n => { V.n.push(n); return n; };
  function start(s, t, end, off){
    const v = V; v.src.push(s); v.n.push(s); v.left++;
    s.onended = () => { if (--v.left <= 0) free(v); };
    off == null ? s.start(t) : s.start(t, off); s.stop(end);
  }
  // a value, or [from, to, seconds, to, seconds…] on exponential ramps
  function path(p, s, t){
    if (typeof s === 'number') return p.setValueAtTime(s, t);
    p.setValueAtTime(s[0], t);
    for (let i = 1; i < s.length; i += 2){ t += s[i + 1]; p.exponentialRampToValueAtTime(s[i], t); }
  }
  // filters (lp, hp, bp with q) > wobble (am: [Hz, depth, shape]) > envelope (a, h, d, g; e: a swell that rises late) > pan (p)
  function chain(o, t){
    const c = V.c, a = o.a == null ? .002 : o.a, h = o.h || 0, d = o.d == null ? .1 : o.d, pk = o.g == null ? .3 : o.g;
    const G = keep(c.createGain()), g = G.gain; let head = G;
    g.setValueAtTime(0, t);
    if (o.e){ g.linearRampToValueAtTime(pk * .05, t + .004); g.exponentialRampToValueAtTime(pk, t + a); }
    else g.linearRampToValueAtTime(pk, t + a);
    if (h) g.setValueAtTime(pk, t + a + h);
    g.exponentialRampToValueAtTime(pk * .001, t + a + h + d); g.linearRampToValueAtTime(0, t + a + h + d + .004);
    const end = t + a + h + d + .008;
    if (o.am){ const m = keep(c.createGain()), l = c.createOscillator(), x = keep(c.createGain()); m.gain.value = 1 - o.am[1] / 2; x.gain.value = o.am[1] / 2;
      l.type = o.am[2] || 'sine'; l.frequency.value = o.am[0]; l.connect(x); x.connect(m.gain); start(l, t, end); m.connect(head); head = m; }
    for (const k of ['bp', 'hp', 'lp']) if (o[k]){ const f = keep(c.createBiquadFilter()); f.type = k === 'bp' ? 'bandpass' : k === 'hp' ? 'highpass' : 'lowpass';
      f.Q.value = o.q == null ? .8 : o.q; path(f.frequency, o[k], t); f.connect(head); head = f; }
    let last = G; if (o.p && c.createStereoPanner){ last = keep(c.createStereoPanner()); last.pan.value = o.p; G.connect(last); }
    last.connect(o.to || V.out);
    return {head, end};
  }
  function T(o){                                             // tone: w wave, f pitch path, two: a pair detuned by ± cents, fm: [ratio, index, decay]
    const c = V.c, t = V.t + (o.t || 0), {head, end} = chain(o, t);
    for (const ct of o.two ? [-o.two, o.two] : [0]){
      const s = c.createOscillator(), w = o.w || 'sine';
      if (WAVES[w]) s.setPeriodicWave(V.K.waves[w] = V.K.waves[w] || c.createPeriodicWave(new Float32Array(WAVES[w].length + 1), new Float32Array([0, ...WAVES[w]])));
      else s.type = {saw: 'sawtooth', tri: 'triangle'}[w] || w;
      path(s.frequency, o.f, t); if (ct) s.detune.value = ct;
      if (o.fm){ const m = c.createOscillator(), x = keep(c.createGain()), f = typeof o.f === 'number' ? o.f : o.f[0];
        m.frequency.value = f * o.fm[0]; path(x.gain, [f * o.fm[1], f * o.fm[1] * .02, o.fm[2]], t); m.connect(x); x.connect(s.frequency); start(m, t, end); }
      s.connect(head); start(s, t, end);
    }
  }
  function N(o){                                             // noise: b 'white' or 'crackle', r playback rate
    const s = V.c.createBufferSource(), t = V.t + (o.t || 0), {head, end} = chain(o, t);
    s.buffer = V.K.b[o.b || 'white']; s.loop = true; if (o.r) s.playbackRate.value = o.r;
    s.connect(head); start(s, t, end, rnd(0, 1.2));
  }
  function D(k, g){                                          // drive, for o.to: makes harmonics a phone can play, drops the lows it can't
    const s = keep(V.c.createWaveShaper()), x = keep(V.c.createGain()), f = keep(V.c.createBiquadFilter()); s.curve = curve(k); f.type = 'highpass'; f.frequency.value = 190;
    x.gain.value = g || 1; s.connect(f); f.connect(x); x.connect(V.out); return s;
  }
  const BODY = {bar: [1, 2.76, 5.4], plate: [1, 1.52, 2.04, 2.71, 3.36], rack: [1, 1.64, 2.69, 3.1], wood: [1, 2.57, 4.3]};
  function M(t, f, body, g, d){ f *= rnd(.985, 1.015);       // struck object
    BODY[body].forEach((r, i) => T({t, f: f * r, a: .0012, d: d / (1 + i * .55), g: g / (1 + i * .6)})); }
  const click = (t, g, f) => { f = (f || 2400) * rnd(.96, 1.04);
    N({t, a: .0008, d: .014, g, bp: f, q: .9}); T({t, a: .0008, f: f * .47, d: .024, g: g * .4}); T({t, a: .0008, f: f * .83, d: .014, g: g * .22}); };
  const relay = (t, g) => { click(t, g, 2000); click(t + .012, g * .6, 2800); T({t, w: 'tri', f: [430, 250, .03], d: .055, g: g * .5}); };
  // a heavy hit: the low body, a driven copy a phone can play, a knock, and grit
  const thud = (t, g, f, d) => { const o = {t, f: [f * 2.8, f, .055], a: .0015, d, g: g * .3}; T(o); o.g = g * .5; o.to = D(6, .8); T(o); T({t, w: 'tri', f: [f * 7.4, f * 4.4, .04], a: .0015, d: d * .55, g: g * .5}); N({t, a: .001, d: .07, g, lp: [2300, 380, .06]}); };
  const glass = (t, m, g, d, p) => { const f = hz(m); T({t, two: 5, f, d, g: g * .6, p}); T({t, f: f * 2.76, d: d * .3, g: g * .22, p}); T({t, f: f * 5.4, d: .035, g: g * .1, p}); };
  const horn = (t, m, g, h, d, o) => { const f = hz(m); T(Object.assign({t, w: 'brass', two: 6, f: [f * .972, f, .045], a: .03, h, d, g, lp: [380, 2600, .07, 1300, .35], q: 1}, o)); };
  const PENTA = [0, 3, 5, 7, 10], climb = s => { s = Math.min(s, 8); return PENTA[s % 5] + (s > 4 ? 12 : 0); };
  const DIAL = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19];

  // ---------- the effects ----------
  // [level, reverb send]. Levels come from measuring each effect's loudest 125 ms as a phone speaker plays it (above 250 Hz).
  const LV = {
    tap: [1.53, 0], open: [1.12, .04], close: [1.16, .04], error: [.933, 0], lift: [1.12, 0], drop: [1.39, .03], hover: [.442, 0], pick: [.602, .03], undo: [.442, 0],
    credit: [.617, .05], spend: [1.01, .03], draw: [1.08, .05], install_a: [2.2, .12], install_b: [.544, .2], play_a: [1.03, .16], play_b: [.692, .25],
    advance: [.851, .14], score: [1.66, .32], rez: [1.29, .16], arm: [.803, .08], turn_mine: [.473, .3], turn_theirs: [.556, .22],
    run_start: [.632, .25], approach: [2.03, .3], gate_wall: [2.63, .34], gate_lock: [1.41, .15], gate_hunter: [2.42, .14], cut: [1.72, .18], pass: [.544, .28],
    slip: [.794, .25], fire: [2.55, .03], blocked: [1.62, .26], jackout: [.716, .1], breach: [1.16, .35], reveal: [.474, .28], steal: [1.4, .36], trash: [.767, .06],
    leave: [1.08, .1], trap: [.632, .06], tag: [.408, .1], untag: [.462, .2], damage: [1.68, .07], flatline: [.305, .28], win: [1.75, .34], lose: [.933, .32], join: [.66, .22],
  };
  const BIG = {score: 2, steal: 2.4, win: 2.6, lose: 2.4, flatline: 2.6, breach: 1.2, trap: .8, reveal: .8, damage: .5};   // the music steps back for these (seconds)
  const FX = {
    // hands on the table
    tap(){ click(0, .5, 2300); T({w: 'tri', f: [330, 230, .03], d: .05, g: .4}); },
    open(){ N({a: .05, d: .05, g: .4, bp: [600, 2000, .09], q: 1.1}); click(.082, .45, 2500); T({t: .082, w: 'tri', f: 392, d: .04, g: .2}); },
    close(){ N({a: .015, d: .07, g: .4, bp: [1700, 550, .08], q: 1.1}); click(.055, .35, 1700); T({t: .055, w: 'tri', f: [260, 200, .03], d: .055, g: .35}); },
    error(){ for (const t of [0, .064]){ T({t, w: 'square', f: 156, h: .03, d: .02, g: .3, bp: 900}); T({t, w: 'saw', f: 165, h: .03, d: .02, g: .3, bp: 900}); } },
    lift(){ N({a: .004, d: .05, g: .4, bp: [2000, 3800, .045]}); T({f: [420, 640, .05], d: .06, g: .16}); },
    drop(){ N({a: .003, d: .04, g: .35, bp: [1600, 700, .035]}); M(.012, 250, 'wood', .4, .06); },
    hover(){ T({f: 1318, a: .004, d: .035, g: .25}); T({f: 1975, a: .004, d: .02, g: .08}); },
    pick(){ click(0, .45, 3300); T({two: 6, f: hz(86), d: .06, g: .25}); },
    undo(){ N({a: .06, d: .03, g: .35, bp: [3400, 900, .09], q: 1.4}); T({w: 'tri', f: [620, 980, .04, 420, .06], a: .008, h: .05, d: .04, g: .25}); click(.098, .25, 1600); },
    // money: a counter wheel and a small steel tine; paying steps down
    credit(s){ click(0, .35, 3000); M(.004, hz(74 + climb(s)), 'bar', .45, .12); },
    spend(s){ click(0, .4, 1700); M(.004, hz(72 - DIAL[Math.min(s, 11)]), 'bar', .32, .08); click(.042, .3, 1300); T({t: .042, w: 'tri', f: [240, 170, .03], d: .05, g: .3}); },
    draw(){ N({a: .075, d: .04, g: .35, bp: [900, 3600, .1]}); click(.098, .35, 3000); N({t: .1, a: .001, d: .035, g: .35, bp: 2200}); },
    // the Syndicate builds: rails, weight, a latch
    install_a(){ N({a: .02, h: .08, d: .05, g: .4, bp: [420, 820, .13], q: 1.4, am: [46, .6]}); thud(.13, .8, 85, .28); M(.131, 392, 'rack', .3, .2);
      click(.225, .5, 1900); click(.243, .35, 2500); T({t: .2, w: 'hum', f: 50, a: .06, h: .1, d: .25, g: .3, lp: 900}); },
    play_a(){ M(0, 220, 'wood', .5, .08); thud(0, .5, 110, .13); for (const m of [50, 57, 62, 65]) horn(.018, m, .15, .07, .28); },
    advance(s){ const m = 50 + DIAL[Math.min(s, 11)]; relay(0, .5); relay(.075, .45); horn(.078, m, .3, .08, .24); horn(.078, m + 7, .16, .08, .2); M(.078, hz(m + 12), 'wood', .3, .16);
      T({t: .02, w: 'hum', f: 50, a: .1, d: .22, g: .18, lp: 1000}); },
    rez(){ thud(0, .7, 100, .18); M(0, 520, 'rack', .26, .13); click(0, .5, 2200); click(.03, .4, 1700);
      T({t: .03, w: 'hum', f: [44, 50, .3], a: .28, h: .18, d: .4, g: .5, lp: [260, 2600, .33, 900, .4], q: 2}); N({b: 'crackle', t: .05, a: .01, h: .2, d: .2, g: .7, hp: 1800});
      for (const m of [50, 57]) T({t: .16, w: 'brass', two: 7, f: hz(m), a: .18, h: .12, d: .4, g: .2, lp: [300, 1900, .22, 600, .35]}); },
    arm(){ [0, .06, .108, .146].forEach((t, i) => click(t, .35 + i * .06, 1600 + i * 260)); T({t: .01, w: 'tri', f: [170, 520, .2], a: .16, d: .05, g: .3}); T({t: .01, w: 'hum', f: [30, 65, .2], a: .16, d: .06, g: .25, lp: 1400});
      relay(.225, .7); thud(.225, .45, 120, .12); T({t: .23, w: 'soft', f: hz(62), d: .2, g: .2}); },
    score(){ const hit = [[0, [46, 53, 58, 62, 65], .1, .12], [.2, [48, 55, 60, 64, 67], .1, .12], [.42, [50, 57, 62, 66, 69, 74], .8, 1.1]];
      hit.forEach(([t, ch, h, d], i) => { thud(t, i === 2 ? 1 : .6, i === 2 ? 73 : 65, i === 2 ? .7 : .2); M(t, 196, 'wood', .25, .12);
        ch.forEach((m, j) => horn(t, m, j ? .15 : .24, h, d, {two: i === 2 ? 7 : 0, lp: i === 2 ? [420, 3200, .1, 1500, .8] : [380, 2400, .06, 1400, .1]})); });
      T({t: .42, w: 'sub', f: hz(38), a: .01, h: .5, d: 1, g: .3}); N({t: .42, a: .004, d: .9, g: .1, bp: 5200, q: .6}); M(.42, hz(86), 'bar', .13, 1.1); },
    // the Ghost builds: a plug going home, two notes of glass
    install_b(){ N({a: .01, d: .05, g: .4, bp: [2600, 1500, .05], q: 2}); click(.055, .55, 2600); T({t: .055, w: 'tri', f: [310, 165, .04], d: .09, g: .55});
      N({b: 'crackle', t: .06, d: .1, g: .5, hp: 2200}); glass(.11, 81, .35, .24); glass(.175, 86, .42, .36); },
    play_b(){ click(0, .3, 2800); N({a: .11, d: .09, g: .3, bp: [700, 4600, .16]}); glass(0, 74, .3, .14, -.3); glass(.052, 81, .34, .16, .3); glass(.104, 88, .38, .34); T({t: .104, w: 'tri', two: 9, f: hz(62), d: .22, g: .18}); },
    // whose turn
    turn_mine(){ M(0, hz(57), 'wood', .3, .12); glass(0, 69, .4, .4); T({w: 'soft', f: hz(57), a: .01, d: .3, g: .2}); glass(.13, 74, .5, .7); T({t: .13, w: 'soft', f: hz(62), a: .01, d: .5, g: .28}); },
    turn_theirs(){ click(0, .2, 1500); T({w: 'soft', f: hz(62), a: .006, d: .2, g: .4, lp: 1500}); T({t: .12, w: 'soft', two: 4, f: hz(57), a: .006, d: .36, g: .4, lp: 1300}); },
    // the run
    run_start(){ click(0, .6, 2400); T({w: 'tri', f: [270, 120, .05], d: .1, g: .6}); T({t: .02, w: 'saw', f: [34, 64, .22], a: .02, h: .14, d: .08, g: .9, bp: [620, 980, .25], q: 7});
      N({t: .08, a: .22, h: .1, d: .7, g: .7, bp: [3600, 260, .9], q: 1.6}); T({t: .08, w: 'saw', two: 9, f: [780, 58, .95], a: .12, h: .45, d: .45, g: .24, lp: [2600, 420, .95], q: 3});
      [.25, .42, .56, .68, .78, .87].forEach((t, i) => N({t, a: .018, d: .06, g: .5 + i * .05, bp: [2300 - i * 260, 700, .07], q: 3, p: i % 2 ? .5 : -.5})); thud(.98, .8, 62, .45); },
    approach(){ thud(0, .35, 75, .14); T({w: 'brass', two: 12, f: [hz(38) * .94, hz(38), .7], a: .58, h: .06, d: .3, g: .4, e: 1, lp: [180, 1500, .64], q: 4}); T({w: 'brass', f: hz(51), a: .6, h: .04, d: .28, g: .16, e: 1, lp: [200, 1500, .64]});
      N({a: .5, h: .1, d: .2, g: .4, lp: [220, 800, .6], am: [13, .7]}); thud(.66, .9, 68, .4); M(.66, 212, 'plate', .3, .5); },
    gate_wall(){ thud(0, 1, 58, .5); M(0, 176, 'plate', .6, .85); M(.02, 263, 'plate', .32, .5); N({d: .3, g: .9, bp: [1500, 420, .22], q: .6}); N({b: 'crackle', t: .07, a: .02, h: .1, d: .32, g: 1.6, r: .6, bp: 1300, q: .5});
      for (const m of [38, 45]) T({w: 'brass', two: 5, f: hz(m), a: .02, h: .18, d: .5, g: .4, bp: [700, 380, .5], q: .7}); },
    gate_lock(){ let t = 0; for (let i = 0; i < 9; i++){ click(t, .3 + i * .03, i % 2 ? 1700 : 2350); t += .026 + i * .0072; }
      [74, 75, 80].forEach((m, i) => T({t: .05, w: 'tri', f: hz(m), a: .1, h: .28, d: .12, g: .13, am: [10 + i * 1.7, .9, 'square'], lp: 2400}));
      relay(.5, .9); thud(.5, .7, 112, .2); M(.5, 440, 'rack', .25, .22); T({t: .5, w: 'hum', f: 50, d: .3, g: .25, lp: 1000}); },
    gate_hunter(){ const x = D(4, .7); T({w: 'saw', two: 18, f: [62, 106, .3, 68, .42], a: .05, h: .36, d: .4, g: .5, am: [27, .85], bp: [420, 1250, .3, 500, .42], q: 3.4, to: x});
      T({w: 'saw', f: [93, 160, .3, 101, .42], a: .08, h: .3, d: .35, g: .25, am: [27, .85], bp: [900, 2300, .3, 1100, .42], q: 5, to: x}); N({a: .24, d: .08, g: .45, e: 1, bp: [900, 3000, .26], q: 2.2});
      click(.3, .6, 2600); click(.325, .5, 1900); T({t: .3, two: 16, f: hz(87), d: .32, g: .1}); },
    cut(s){ const m = 57 + climb(s), f = hz(m); N({a: .001, d: .014, g: .7, bp: 4000, q: 1}); N({t: .022, a: .001, d: .02, g: .8, bp: 2800, q: 1}); T({t: .022, f: 1480, a: .001, d: .02, g: .2});
      T({t: .024, w: 'pluck', two: 8, f: [f * 1.05, f, .05], d: .34, g: .6, lp: [5200, 700, .22], q: 2}); N({b: 'crackle', t: .03, d: .2, g: .8, hp: 2000}); glass(.026, m + 24, .2, .16); },
    pass(){ click(0, .2, 1800); N({a: .2, d: .45, g: .7, bp: [500, 3300, .22, 380, .4], q: 1.5}); T({w: 'saw', two: 10, f: [318, 350, .18, 236, .16, 220, .25], a: .18, d: .45, g: .25, lp: [600, 2800, .2, 500, .4], q: 3});
      glass(.17, 74, .25, .34, -.4); glass(.2, 81, .25, .38); glass(.23, 86, .22, .42, .4); },
    slip(){ N({d: .03, g: .15, bp: 1500}); N({a: .2, d: .32, g: .6, bp: [350, 1300, .22, 300, .3], q: 2.2}); T({w: 'soft', two: 11, f: [hz(63), hz(62), .3], a: .12, d: .4, g: .22}); },
    fire(){ const x = D(5, .6); thud(0, .8, 92, .2); T({w: 'square', f: [119, 92, .28], h: .16, d: .14, g: .35, am: [53, .9, 'square'], bp: [1300, 700, .28], q: 1.1, to: x}); T({w: 'saw', f: [189, 150, .28], h: .14, d: .14, g: .25, bp: [1700, 900, .28], q: 1.2, to: x});
      N({b: 'crackle', h: .14, d: .18, g: 1, bp: 2600, q: .6}); },
    blocked(){ thud(0, 1, 64, .45); M(0, 233, 'plate', .36, .5); N({a: .001, d: .16, g: .9, bp: [2200, 500, .12], q: .6}); T({t: .06, w: 'saw', two: 8, f: [hz(62), hz(38), .62], a: .02, h: .1, d: .68, g: .3, lp: [1900, 300, .62], q: 3});
      T({t: .5, w: 'saw', f: [50, 21, .34], a: .03, h: .1, d: .25, g: .7, bp: [760, 520, .3], q: 6}); },
    jackout(){ click(0, .6, 2500); T({w: 'tri', f: [170, 430, .04], d: .08, g: .6}); N({t: .02, a: .13, d: .05, g: .5, bp: [600, 4800, .16], q: 1.7}); T({t: .02, w: 'tri', two: 8, f: [hz(62), hz(84), .16], a: .07, h: .06, d: .06, g: .25});
      click(.205, .5, 1700); T({t: .205, w: 'soft', f: [hz(51), hz(50), .1], d: .28, g: .4}); },
    breach(){ [0, .13, .26].forEach((t, i) => { thud(t, .6 + i * .18, 88 - i * 10, .18); M(t, 330 - i * 45, 'rack', .3, .2); click(t, .4, 1800); });
      N({t: .3, a: .03, h: .1, d: .7, g: .3, bp: [4600, 1500, .6], q: .7}); T({t: .32, w: 'saw', f: [38, 60, .5], a: .1, h: .3, d: .25, g: .7, bp: [380, 640, .5], q: 5});
      [50, 57, 64, 69, 72].forEach((m, i) => T({t: .34, w: 'soft', two: 8, f: hz(m), a: .36, h: .2, d: 1, g: .15, lp: [380, 4200, .5, 1300, .7], p: (i - 2) * .2})); glass(.72, 86, .16, .7, -.4); glass(.83, 88, .16, .8, .4); },
    reveal(){ click(0, .14, 2000); N({a: .42, d: .03, g: .5, e: 1, bp: [500, 3300, .44], q: 1.3}); T({w: 'soft', two: 9, f: hz(62), a: .42, d: .04, g: .35, e: 1, lp: [400, 2400, .44]}); T({w: 'soft', f: hz(69), a: .42, d: .04, g: .2, e: 1});
      N({t: .5, a: .002, d: .04, g: .6, bp: [1400, 3600, .03]}); click(.53, .5, 2500); M(.53, 262, 'wood', .35, .1); glass(.54, 76, .4, .8); T({t: .54, w: 'soft', f: hz(57), a: .02, d: .55, g: .16}); },
    // the cable yanks, tape races up, the floor drops out, and glass rings over it
    steal(){ click(0, .7, 2900); N({a: .001, d: .03, g: .6, bp: 3400}); T({w: 'pluck', f: [hz(57), hz(50), .06], d: .26, g: .5, lp: [4600, 500, .2]});
      N({t: .02, a: .29, d: .03, g: .55, e: 1, bp: [500, 5200, .31], q: 1.4}); T({t: .02, w: 'saw', two: 12, f: [hz(50), hz(86), .31], a: .29, d: .03, g: .25, e: 1, lp: [500, 4600, .31], q: 3});
      [62, 65, 69, 72, 76, 81].forEach((m, i) => glass(.04 + i * .05, m, .16 + i * .03, .2, i % 2 ? .5 : -.5));
      thud(.36, .8, 55, .6); N({t: .36, a: .002, d: .5, g: .35, lp: [5200, 300, .45]}); T({t: .36, w: 'sub', f: [hz(50), hz(38), .09], a: .004, h: .3, d: .5, g: .3, to: D(2, .8)}); T({t: .96, w: 'sub', f: hz(41), a: .01, h: .3, d: 1.3, g: .26, to: D(2, .8)});
      [[.36, [57, 60, 64, 65, 69], .3, .45], [.96, [53, 60, 64, 67, 72], .4, 1.9]].forEach(([t, ch, h, d]) => ch.forEach((m, i) => T({t, w: 'saw', two: 11, f: hz(m), a: .008, h, d, g: .15, am: [6.67, .45], lp: [5200, 900, h + d * .6], q: 2, p: (i - 2) * .25})));
      thud(.96, .5, 82, .3); [[.36, 86, .6], [.51, 88, .6], [.66, 93, .6], [.96, 96, .5], [1.11, 93, .24], [1.26, 96, .22], [1.56, 93, .13], [1.71, 100, .1], [2.01, 96, .07]].forEach(([t, m, g], i) => glass(t, m, g, i < 3 ? .4 : i < 4 ? 1.5 : .6, i < 4 ? 0 : i % 2 ? .6 : -.6)); },
    trash(){ N({a: .008, h: .15, d: .14, g: .6, bp: [2300, 700, .3], am: [57, .85, 'square']}); T({w: 'saw', f: [66, 41, .3], a: .02, h: .16, d: .1, g: .5, bp: 560, q: 1.5}); N({b: 'crackle', h: .16, d: .12, g: .7, bp: 1900, q: .6}); thud(.25, .5, 104, .13); },
    leave(){ N({a: .03, d: .1, g: .4, bp: [1800, 700, .12]}); M(.09, 196, 'wood', .4, .09); T({t: .09, w: 'soft', f: hz(57), d: .2, g: .22}); },
    // trouble: dry and close
    trap(){ click(0, .9, 2400); thud(0, .9, 96, .22); M(0, 740, 'rack', .34, .26); M(.014, 1015, 'rack', .2, .18); const x = D(4, .55);
      for (let i = 0; i < 3; i++) for (const m of [62, 68]) T({t: .13 + i * .19, w: 'square', two: 18, f: [hz(m), hz(m) * .96, .1], h: .085, d: .04, g: .22, bp: 1050, q: .9, to: x});
      T({t: .1, w: 'saw', f: 58.5, a: .02, h: .52, d: .25, g: .4, am: [29, .7], bp: 800, q: .8, to: x}); },
    tag(){ click(0, .5, 3000); click(.03, .45, 2100); for (const [t, m, h, d] of [[.06, 81, .025, .03], [.13, 81, .025, .03], [.2, 87, .06, .2]]) T({t, w: 'tri', two: 7, f: hz(m), h, d, g: .35, lp: 2800}); relay(.2, .5); T({t: .2, w: 'hum', f: 50, h: .06, d: .2, g: .3, lp: 1100}); },
    untag(){ click(0, .4, 1700); T({w: 'tri', two: 7, f: [hz(87), hz(81), .05, hz(74), .06], h: .06, d: .08, g: .28}); N({t: .1, a: .02, d: .28, g: .3, bp: [2900, 900, .25]}); glass(.11, 74, .4, .4); T({t: .11, w: 'soft', f: hz(57), a: .01, d: .3, g: .25}); },
    damage(){ const x = D(6, .7); thud(0, .5, 62, .3); T({f: [420, 150, .1], a: .001, d: .4, g: .6, to: x}); N({a: .001, d: .16, g: .9, bp: [2400, 600, .12], q: .6}); N({b: 'crackle', t: .02, h: .1, d: .3, g: .9, bp: 2200, q: .6});
      T({t: .01, w: 'saw', f: [82, 70, .3], h: .08, d: .4, g: .4, bp: [900, 420, .35], q: 1.2, to: x}); T({t: .01, w: 'saw', f: [87, 73, .3], h: .08, d: .4, g: .35, bp: 640, q: 1}); T({two: 22, f: hz(80), d: .4, g: .1}); },
    flatline(){ [[0, 1], [.17, .7], [.6, .7], [.76, .45]].forEach(([t, g]) => thud(t, g, 62, .16)); T({t: 1.02, w: 'soft', two: 3, f: [784, 784, .85, 330, .75], a: .004, h: .8, d: .85, g: .34, lp: [2000, 2000, .8, 500, .8]});
      T({t: 1.02, w: 'hum', f: [50, 50, .85, 26, .75], a: .02, h: .75, d: .9, g: .4, lp: 900}); N({b: 'crackle', t: 1.02, a: .004, h: .02, d: .16, g: .6, hp: 1500}); T({t: 1.02, w: 'brass', two: 9, f: hz(39), a: .3, h: .5, d: .9, g: .2, lp: [300, 700, .8]}); },
    // endings and visitors
    win(){ [[0, [55, 62, 67, 71]], [.21, [57, 64, 69, 73]]].forEach(([t, ch]) => { thud(t, .5, 98, .16); ch.forEach(m => horn(t, m, .14, .1, .16, {two: 0})); glass(t, ch[3] + 12, .25, .25); });
      thud(.44, 1, 73, .7); [50, 57, 62, 66, 69, 76].forEach((m, i) => horn(.44, m, .14, .9, 1.3, {p: (i - 2.5) * .15, lp: [420, 3000, .12, 1300, 1]})); T({t: .44, w: 'sub', f: hz(38), a: .01, h: .5, d: 1.2, g: .3});
      [74, 78, 81, 86, 90, 93].forEach((m, i) => glass(.5 + i * .085, m, .28 - i * .025, .5 + i * .1, i % 2 ? .45 : -.45)); },
    lose(){ thud(0, .7, 60, .4); [[0, [62, 65, 69]], [.36, [58, 62, 65]]].forEach(([t, ch]) => ch.forEach(m => horn(t, m, .2, .16, .3, {lp: [350, 1500, .08, 700, .3]})));
      thud(.76, .8, 55, .6); [38, 50, 57, 60, 63].forEach(m => { const f = hz(m); T({t: .76, w: 'brass', two: 9, f: [f, f, .6, f * .56, 1], a: .03, h: .6, d: 1.1, g: .19, lp: [400, 1500, .1, 1100, .6, 260, .9], q: 1}); }); },
    join(){ click(0, .5, 2200); T({w: 'tri', f: [300, 180, .04], d: .06, g: .4}); click(.075, .5, 2600); T({t: .1, w: 'soft', f: hz(57), a: .03, h: .08, d: .4, g: .28}); glass(.1, 69, .4, .3, -.3); glass(.205, 76, .48, .55, .3); },
  };
  const names = Object.keys(LV);

  // ---------- music ----------
  // A scene is a few generators that each write their next event and say when to run again; they drift against each
  // other, so it never audibly loops.
  const LEVEL = {home: .32, board: .3, run: .28, win: .3, lose: .32}, FADE = {home: 3, board: 3, run: .7, win: 1.6, lose: 2};
  const CHORDS = {                                           // E against F, or E flat over D: the uneasy notes
    home: [[50, 57, 64, 65], [46, 58, 62, 69], [53, 60, 64, 69], [43, 58, 62, 69], [48, 55, 62, 67]],
    board: [[50, 57, 64, 65], [46, 53, 62, 64], [43, 58, 62, 64], [50, 57, 60, 63], [53, 60, 64, 67], [45, 58, 62, 64], [50, 55, 62, 69]],
    run: [[50, 57, 63], [50, 56, 62], [50, 58, 63], [51, 57, 62], [50, 57, 65]],
    win: [[50, 57, 62, 66], [55, 59, 62, 69], [50, 57, 64, 66], [52, 59, 62, 67]],
    lose: [[50, 57, 60, 65], [46, 53, 60, 62], [43, 55, 58, 65], [45, 52, 58, 62]],
  };
  const TONES = {home: [69, 72, 74, 76, 77, 81, 84], board: [62, 65, 69, 70, 74, 76, 77, 81], run: [74, 75, 80, 81, 87], win: [74, 76, 78, 81, 83, 86], lose: [60, 62, 63, 65, 69, 70]};
  function scene(K, mode, t0, x){
    const c = K.c, gain = v => { const n = c.createGain(); n.gain.value = v; return n; };
    const out = gain(0), wet = gain(0), tone = c.createBiquadFilter(), hi = gain(0), vs = new Set(), S = {mode, vs, x: 0};
    tone.type = 'lowpass'; tone.frequency.value = {home: 1500, board: 1150, run: 700, win: 1900, lose: 850}[mode]; tone.Q.value = 1;
    tone.connect(out); hi.connect(out); out.connect(K.mus); wet.connect(K.verb);
    for (const g of [out.gain, wet.gain]){ g.setValueAtTime(0, t0); g.linearRampToValueAtTime(LEVEL[mode], t0 + FADE[mode]); }
    const ev = (t, o, fn) => build(voice(K, t, Object.assign({to: out, wetTo: wet, home: vs}, o)), fn);
    const gens = [], every = (at, fn) => gens.push({at: t0 + at, fn});
    let last = [], note = 3;
    // pads: long, overlapping, filtered
    const PAD = mode === 'run' ? .045 : .065, len = {home: [11, 16], board: [13, 20], run: [7, 10], win: [9, 13], lose: [12, 18]}[mode];
    every(0, t => { const L = CHORDS[mode], ch = any(L.filter(q => !last.includes(q))), d = rnd(...len), first = !last.length; last = [ch, ...last].slice(0, 2);
      ev(t, {to: tone, wet: .25}, () => ch.forEach((m, i) => { const a = first ? 1.5 : rnd(2.5, 4.5); T({w: 'soft', two: rnd(4, 8), f: hz(m), a, h: d * rnd(.2, .4), d, g: PAD * rnd(.7, 1), lp: [350, rnd(1100, 2400), a + d * .2, 420, d * .7], p: rnd(-.5, .5)}); }));
      return t + d; });
    // distant tones: a slow walk through the scale, sometimes answered
    const gap = {home: [4, 9], board: [6, 15], run: [3.5, 8], win: [2, 5], lose: [7, 14]}[mode], walk = TONES[mode];
    every(rnd(2.5, 5), t => { note = Math.max(0, Math.min(walk.length - 1, note + any([-3, -2, -1, -1, 1, 1, 2, 3]))); const m = walk[note], p = rnd(-.7, .7), g = rnd(.08, .13), kind = Math.random();
      const one = (t, m, g, p) => ev(t, {wet: .9, pan: p, gain: 1}, () => {
        if (kind < .55 || mode === 'win') glass(0, m, g, rnd(1.6, 2.6)); else if (kind < .8) T({w: 'soft', two: 5, f: [hz(m) * .99, hz(m), .5], a: .7, h: .5, d: 2.2, g: g * .8, lp: 1600});
        else horn(0, m - 12, g * .9, .5, 1.8, {a: .3, lp: [300, 900, .5, 400, 1.2]}); });
      one(t, m, g, p); if (Math.random() < .45){ const e = rnd(.5, .9); one(t + e, any([m, walk[Math.min(walk.length - 1, note + 1)]]), g * .5, -p); one(t + e * 2, m, g * .22, p); }
      return t + rnd(...gap); });
    if (mode === 'board' || mode === 'lose'){                // a slow double beat that comes and goes
      let e = .7; const beat = mode === 'board' ? 1.3 : 1.9;
      every(3, t => { e = Math.max(0, Math.min(1, e + rnd(-.16, .16))); if (e > .22) ev(t, {to: tone}, () => { T({w: 'sub', f: [92, hz(38), .05], a: .012, d: .8, g: .3 * e}); T({t: .34, w: 'sub', f: [84, hz(38), .05], a: .012, d: .6, g: .16 * e}); });
        return t + beat * (e > .22 ? 2 : 3); });
    }
    if (mode === 'board') every(rnd(9, 20), t => { const p = rnd(-.8, .8);        // far off, a relay settles
      ev(t, {wet: .5, pan: p, gain: .07}, () => { relay(0, .5); if (Math.random() < .5) relay(rnd(.12, .3), .3); }); return t + rnd(14, 40); });
    if (mode === 'run'){                                     // the tick: eighths whose accents slowly rearrange, faster and brighter with tension
      let i = 0; const pat = [1, 0, 0, 1, 0, 0, 1, 0];
      every(.25, t => { const x = S.x, b = i % 8, step = 30 / (88 + 48 * x), on = pat[b];
        ev(t, {wet: .06}, () => { N({a: .001, d: .02, g: (b ? on ? .24 : .13 : .3) * (.7 + .4 * x), bp: b % 2 ? 3300 : 2500, q: 1.2}); if (on) M(0, b ? 520 : 390, 'wood', .12 + .08 * x, .06);
          if (x > .3 && Math.random() < (x - .2)) N({t: step / 2, a: .001, d: .014, g: .12 * x, bp: 4000, q: 1.2}); });
        if (on || (x > .55 && b % 2 === 0)) ev(t, {to: tone}, () => { const m = b === 6 && Math.random() < .3 + .3 * x ? any([39, 36, 44]) : 38; T({w: 'sub', f: [hz(m) * 1.5, hz(m), .03], a: .004, d: .24, g: (b ? .26 : .36) * (.75 + .4 * x)}); });
        if (++i % 16 === 0){ const k = 1 + Math.floor(Math.random() * 7); pat[k] = pat[k] ? 0 : pat.reduce((a, b) => a + b) < 5 ? 1 : 0; }
        return t + step; });
      every(0, t => { ev(t, {to: hi, wet: .3}, () => { for (const m of any([[74, 75], [69, 75], [74, 80]])) T({w: 'soft', two: 9, f: hz(m), a: 2, h: 2.5, d: 3, g: .055, am: [6.5, .6], p: rnd(-.5, .5)}); }); return t + 4.5; });
    }
    S.tension = (v, t) => { S.x = v; if (mode !== 'run') return; const s = Math.max(0, Math.min(1, (v - .35) / .55));
      tone.frequency.setTargetAtTime(600 * Math.pow(5.5, v), t, .5); hi.gain.setTargetAtTime(s * s * (3 - 2 * s), t, .7); };
    S.fill = (now, until) => { for (const g of gens){ if (g.at < now) g.at = now + .02; while (g.at < until) g.at = g.fn(g.at); } };
    S.clear = () => { for (const v of [...vs]) free(v); for (const n of [out, wet, tone, hi]) try { n.disconnect(); } catch (_) {} };
    S.end = (t, fade) => { for (const g of [out.gain, wet.gain]) try { g.cancelScheduledValues(t); g.setTargetAtTime(0, t, fade / 4); } catch (_) {} setTimeout(S.clear, fade * 1000 + 200); };
    S.tension(x, t0);
    return S;
  }

  // ---------- the live side ----------
  const TICK = 200, AHEAD = .75, MAXV = 14;                  // music is written this far ahead (s), from a coarse timer (ms)
  let ctx = null, K = null, held = false, mode = 'off', tens = 0, live = null, timer = 0, tried = 0, stuckAt = 0, stuckCt = -1;
  const on = {fx: true, music: true}, fxv = new Set(), lastAt = {};
  const hidden = () => !!(DOC && DOC.hidden);
  const session = t => { try { if (W.navigator && navigator.audioSession) navigator.audioSession.type = t; } catch (_) {} };
  const safe = f => (...a) => { try { return f(...a); } catch (_) { V = null; } };

  function write(){ if (live && ctx.state === 'running') live.fill(ctx.currentTime, ctx.currentTime + AHEAD); }
  function band(){                                           // start, change or end the music to match mode and switches
    const want = K && on.music && mode !== 'off' ? mode : null;
    if (live && live.mode !== want){ live.end(ctx.currentTime, want === 'run' ? .7 : 1.8); live = null; }
    if (want && !live){ live = scene(K, want, ctx.currentTime + .03, want === 'run' ? tens : 0); live.fill(ctx.currentTime, ctx.currentTime + AHEAD); }
    if (live && !timer) timer = setInterval(safe(write), TICK);
    if (!live && timer){ clearInterval(timer); timer = 0; }
  }
  function sync(){                                           // run or suspend, whichever the current state calls for
    if (!ctx) return;
    const g = K.master.gain, t = ctx.currentTime;
    if (!held && !hidden() && (on.fx || on.music)){
      if (K.off){ K.off = false; g.cancelScheduledValues(0); g.setValueAtTime(0, t); g.linearRampToValueAtTime(1, t + .06); }
      if (ctx.state !== 'running'){ tried = ms(); quiet(ctx.resume()); }
      band();
    } else if (!K.off){
      K.off = true; g.cancelScheduledValues(0); g.setValueAtTime(0, t);
      if (timer){ clearInterval(timer); timer = 0; }
      if (live){ live.clear(); live = null; }
      for (const v of [...fxv]) free(v);
      quiet(ctx.suspend());
    }
  }
  function unlock(){
    if (held || !(W.AudioContext || W.webkitAudioContext)) return;
    if (!ctx || ctx.state === 'closed'){
      session('ambient');                                    // mixes with the player's own music, obeys the silent switch
      ctx = new (W.AudioContext || W.webkitAudioContext)(); K = kit(ctx); live = null; fxv.clear();
      const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); s.connect(ctx.destination); s.start(0);   // older iPhones need a sound in the tap
      ctx.onstatechange = safe(() => {   // a quick hold and release can finish out of order
        if (ctx.state === 'running') K.off ? quiet(ctx.suspend()) : write(); else if (!K.off && ctx.state !== 'closed') quiet(ctx.resume()); });
    }
    // after a call an iPhone can say "running" with its clock stopped
    const now = ms(), ct = ctx.currentTime;
    if (ctx.state === 'running' && ct === stuckCt && now - stuckAt > 700 && !K.off) quiet(ctx.suspend().then(() => K.off ? 0 : ctx.resume()));
    if (ct !== stuckCt){ stuckCt = ct; stuckAt = now; }
    sync();
  }
  function play(name, o){
    if (!ctx || K.off || !on.fx || !Object.prototype.hasOwnProperty.call(FX, name)) return;
    if (ctx.state !== 'running' && ms() - tried > 600) return;           // won't sound soon: drop it
    o = o || {}; const t = ctx.currentTime + .003 + num(o.delay, 0, 0, 30);
    if (Math.abs(t - (lastAt[name] == null ? -9 : lastAt[name])) < .025) return; lastAt[name] = t;
    if (fxv.size >= MAXV){ const a = [...fxv]; cutoff(a.find(v => !BIG[v.name]) || a[0]); }
    const L = LV[name]; build(voice(K, t, {name, home: fxv, gain: L[0] * num(o.gain, 1, 0, 2), pan: num(o.pan, 0, -1, 1), wet: L[1]}), FX[name], Math.floor(num(o.step, 0, 0, 24)));
    if (BIG[name]){ const g = K.mus.gain; g.cancelScheduledValues(t); g.setTargetAtTime(.35, t, .04); g.setTargetAtTime(1, t + BIG[name], .6); }
  }
  function hold(v){ v = !!v; if (v === held) return; held = v; if (!v) session('ambient'); sync(); }
  function set(o){
    o = o || {}; for (const k of ['fx', 'music']) if (o[k] != null) on[k] = !!o[k];
    if (!on.fx) for (const v of [...fxv]) cutoff(v);
    sync();
  }
  function music(m){ if (m !== 'off' && !CHORDS[m]) return; if (m !== 'run') tens = 0; mode = m; if (ctx && !K.off) band(); }
  function tension(x){ tens = num(x, 0, 0, 1); if (live && live.mode === 'run') live.tension(tens, ctx.currentTime); }
  function render(name, seconds, step){
    const OC = W.OfflineAudioContext || W.webkitOfflineAudioContext, r = 44100, n = Math.ceil(num(seconds, 2, .05, 120) * r), lead = .3, z = lead * r;   // the limiter needs a moment to settle
    try {
      const c = new OC(2, n + z, r), k = kit(c), p = String(name).split(':');
      if (p[0] === 'music'){ const S = scene(k, p[1], lead, num(p[2], 0, 0, 1)); S.fill(lead, lead + n / r); }
      else if (Object.prototype.hasOwnProperty.call(FX, name)) build(voice(k, lead, {gain: LV[name][0], wet: LV[name][1]}), FX[name], step || 0);
      return c.startRendering().then(b => { const L = b.getChannelData(0), R = b.getChannelData(1), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = (L[i + z] + R[i + z]) / 2; return o; });
    } catch (_) { V = null; return Promise.resolve(new Float32Array(n)); }
  }
  if (DOC) for (const [t, e] of [[DOC, 'visibilitychange'], [W, 'pagehide'], [W, 'pageshow']]) try { t.addEventListener(e, safe(sync)); } catch (_) {}
  const count = s => { let n = 0; for (const v of s) n += v.n.length; return n; };
  return {
    names, unlock: safe(unlock), play: safe(play), music: safe(music), tension: safe(tension), set: safe(set), hold: safe(hold), render,
    stats: () => ({state: ctx ? ctx.state : 'none', held, mode, playing: live ? live.mode : null, fx: fxv.size, music: live ? live.vs.size : 0, nodes: count(fxv) + (live ? count(live.vs) : 0)}),
  };
})();
