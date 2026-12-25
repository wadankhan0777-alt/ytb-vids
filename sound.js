/* Soft nature sounds behind the quotes: waves, rain, wind, fire, stream, night, drops.
   All of it is made here by code. No sound files, no instruments, no voices, no animals.

   Sound.play('waves')  starts it, or fades over from the sound before (1.5 s). 'none' fades to silence.
   Sound.stop()         fades out in 0.6 s, then the audio engine sleeps and uses no processor time.
   Sound.on = false     sound off; Sound.on = true brings back the one that was asked for last.
   Sound.level = .5     0 to 1. .5 is the gentle default (about -28 LUFS), 1 sounds about twice as loud.
   Sound.kind           what is asked for now ('none' if nothing).

   Before the first touch nothing starts (browsers forbid it): the wish is kept and begins with that touch.
   While the page is hidden everything sleeps, and it comes back by itself.
   When a lecture clip starts, call Sound.stop(): on an iPhone that also gives back the normal audio mode,
   so the clip can be heard with the silent switch on (these soft sounds follow the switch). */
var Sound = (() => {
  const KINDS = ['waves', 'rain', 'wind', 'fire', 'stream', 'night', 'drops'];
  const FADE = 1.5, QUICK = .6, AHEAD = 3;

  /* ---------- the workshop ----------
     Makes the raw material of one sound: a few long loops without a seam, and a set of single drops, snaps or bubbles.
     It runs once per sound in a worker, so the page never waits. It must not use anything from outside itself. */
  function make(kind, sr, seed) {
    const PI = Math.PI, sec = t => Math.round(t * sr), arr = n => new Float32Array(n), two = f => [f(0), f(1)];
    let a = seed | 0, w = (seed * 7919 + 12345 | 0) || 1;
    const rnd = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const white = () => { w ^= w << 13; w ^= w >>> 17; w ^= w << 5; return w / 2147483648; };
    const R = (lo, hi) => lo + (hi - lo) * rnd(), LR = (lo, hi) => lo * (hi / lo) ** rnd();

    /* One filter over a loop. It runs over the end of the loop first, so the seam is as smooth as every other place. */
    const filt = (x, type, f, q = .71, db = 0) => {
      const o = 2 * PI * Math.min(f, sr * .45) / sr, c = Math.cos(o), al = Math.sin(o) / 2 / q, A = 10 ** (db / 40), n = x.length;
      let a0 = 1 + al, a1 = -2 * c, a2 = 1 - al, b0, b1, b2;
      if (type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; } else if (type === 'hp') { b1 = -1 - c; b0 = b2 = -b1 / 2; }
      else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; } else { b0 = 1 + al * A; b1 = a1; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; }
      b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let i = Math.max(0, n - sec(.3)); i < n; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; }
      for (let i = 0; i < n; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; }
      return x;
    };
    const both = (p, ...f) => { filt(p[0], ...f); filt(p[1], ...f); return p; };
    /* white noise, and noise with the same strength in every octave */
    const hiss = n => { const x = arr(n); for (let i = 0; i < n; i++) x[i] = white(); return x; };
    const pink = n => {
      const x = hiss(n); let p = 0, q = 0, r = 0;
      for (let k = 0; k < 2; k++) for (let i = k ? 0 : n - sec(.2); i < n; i++) { const v = x[i]; p = .99765 * p + v * .099046; q = .963 * q + v * .2965164; r = .57 * r + v * 1.0526913; if (k) x[i] = p + q + r + v * .1848; }
      return x;
    };
    /* slow random curve, 0 to 1, a new goal about every `every` seconds; it closes in itself */
    const curve = (n, every) => {
      const k = Math.max(4, Math.round(n / sr / every)), p = Array.from({ length: k }, rnd), o = arr(n);
      for (let i = 0; i < n; i++) { const u = i / n * k, j = u | 0, f = u - j; o[i] = p[j] + (p[(j + 1) % k] - p[j]) * f * f * (3 - 2 * f); }
      return o;
    };
    /* swells and dips of about +-`db`, each ear with its own (or nearly the same with `tie` near 1) */
    const lumps = (p, every, db, tie = 0) => {
      const n = p[0].length, c = curve(n, every), k = db * .23;
      p.forEach(x => { const d = curve(n, every); for (let i = 0; i < n; i++) x[i] *= Math.exp(k * (c[i] * tie + d[i] * (1 - tie) - .5)); });
      return p;
    };
    const mix = (...m) => { const o = two(() => arr(m[0][0].length)); for (let k = 0; k < m.length; k += 2) for (let c = 0; c < 2; c++) { const y = o[c], x = m[k][c], g = m[k + 1]; for (let i = 0; i < y.length; i++) y[i] += x[i] * g; } return o; };
    /* the same loudness on both ears, always the same strength */
    const even = (p, to = .1) => { for (const x of p) { let e = 0; for (let i = 0; i < x.length; i++) e += x[i] * x[i]; const g = to / Math.sqrt(e / x.length || 1); for (let i = 0; i < x.length; i++) x[i] *= g; } return p; };
    /* part of the sound common to both ears, as low tones are in nature */
    const tie = (p, k) => { const [L, Q] = p; for (let i = 0; i < L.length; i++) { const m = (L[i] + Q[i]) * .5 * k; L[i] = L[i] * (1 - k) + m; Q[i] = Q[i] * (1 - k) + m; } return p; };
    /* Many small hits: each one a puff of noise that dies in `tau` seconds. Loudness follows distance: many far and faint, few near (up to `top` times). */
    const hits = (n, rate, tau, top) => {
      const p = two(() => arr(n)), k = Math.exp(-1 / (tau * sr)), g = 1 - 1 / (top * top);
      for (let i = rate * n / sr; i > 0; i--) { const v = 1 / Math.sqrt(1 - rnd() * g), q = rnd() * PI / 2, j = rnd() * n | 0; p[0][j] += v * Math.cos(q); p[1][(j + n + R(-.0005, .0005) * sr | 0) % n] += v * Math.sin(q); }
      for (const x of p) { let e = 0; for (let i = Math.max(0, n - sec(.15)); i < n; i++) e = e * k + x[i]; for (let i = 0; i < n; i++) { e = e * k + x[i]; x[i] = e * white(); } }
      return p;
    };
    const SIN = arr(4096); for (let i = 0; i < 4096; i++) SIN[i] = Math.sin(i / 4096 * 2 * PI);
    /* A ringing tone that dies away, added into a pair: bubbles, plips, glass, wood. d = how fast it dies (1/s), up = how much the pitch rises */
    const ring = (p, at, f, d, amp, pan, up = 0, soft = .0004) => {
      const [L, Q] = p, n = L.length, len = Math.min(n, sec(5.5 / d + soft)), k = Math.exp(-d / sr), gl = amp * Math.cos(pan), gr = amp * Math.sin(pan), off = Math.round((pan - PI / 4) * -.0005 * sr), at2 = sec(soft);
      let ph = rnd() * 4096, st = f / sr * 4096, e = 1; const ds = st * up * d / sr;
      at = Math.round(at) + n;
      for (let i = 0; i < len; i++) { const v = SIN[ph & 4095] * e * (i < at2 ? i / at2 : 1); L[(at + i) % n] += v * gl; Q[(at + i + off) % n] += v * gr; ph += st; st += ds; e *= k; }
    };
    /* one single puff of noise for the drops and snaps */
    const puff = (n, at, tau, soft = .0002) => { const x = arr(n), k = Math.exp(-1 / (tau * sr)), s = sec(soft) || 1; let e = 1; at = Math.round(at); for (let i = at; i < n && e > 1e-4; i++) { x[i] = white() * e * Math.min(1, (i - at) / s); e *= k; } return x; };
    const put = (p, x, amp, pan) => { const gl = amp * Math.cos(pan), gr = amp * Math.sin(pan), n = x.length, off = Math.round((pan - PI / 4) * -.0005 * sr); for (let i = 0; i < n; i++) { p[0][i] += x[i] * gl; const j = i + off; if (j >= 0 && j < n) p[1][j] += x[i] * gr; } };
    /* a single sound ends in silence and has its loudest point at 1 */
    const done = (p, peak = 1) => { let m = 0; const n = p[0].length, t = sec(.02); for (const x of p) for (let i = 0; i < n; i++) { if (i > n - t) x[i] *= (n - i) / t; m = Math.max(m, Math.abs(x[i])); } for (const x of p) for (let i = 0; i < n; i++) x[i] *= peak / m; return p; };
    const many = (k, f) => Array.from({ length: k }, (_, i) => f(i));
    const pan = (wide = .8) => PI / 4 * (1 + R(-wide, wide));

    const work = {
      waves() {
        const sea = lumps(tie(both(both(two(() => pink(sec(13.3))), 'lp', 520), 'hp', 70), .45), 1.6, 5, .5);
        const n = sec(9.7), band = (lo, hi, every, db) => lumps(both(both(two(() => pink(n)), 'hp', lo), 'lp', hi), every, db, .4);
        const roll = mix(tie(band(90, 330, .5, 6), .5), 1, band(330, 1100, .22, 6), 1.15, band(1100, 6500, .12, 5), .8);
        const m = sec(7.9), foam = mix(both(both(hits(m, 2600, .0007, 9), 'hp', 1500), 'lp', 7000), 1, both(both(two(() => pink(m)), 'hp', 1800), 'lp', 6500), .5);
        return { sea: even(sea), roll: even(roll), foam: even(foam) };
      },
      rain() {
        const n = sec(12.7), far = both(both(two(() => pink(n)), 'hp', 260), 'lp', 7800), fine = both(both(hits(n, 1300, .0011, 14), 'hp', 900), 'lp', 7000);
        const m = sec(9.1), near = mix(both(both(hits(m, 90, .0026, 7), 'hp', 700), 'lp', 5200), 1, both(both(hits(m, 45, .006, 5), 'hp', 180), 'lp', 900), 1.1);
        return { bed: even(mix(even(far), 1, even(fine), .75)), near: even(near), shots: many(20, i => {
          const k = sec(.16), p = two(() => arr(k)), q = pan(), t = sec(.002);
          if (i % 3) { put(p, filt(filt(puff(k, t, LR(.0014, .005)), 'bp', LR(900, 3400), R(.7, 1.6)), 'lp', 6000), 1, q); }
          else { put(p, filt(puff(k, t, .0012), 'bp', LR(1800, 4200), 1), .8, q); ring(p, t + sec(R(.004, .012)), LR(1100, 2900), R(60, 120), .28, q, R(.03, .12), .0012); }
          return done(p);
        }) };
      },
      wind() {
        const low = lumps(tie(both(both(two(() => pink(sec(14.3))), 'lp', 260), 'hp', 55), .5), .9, 6, .5);
        const mid = lumps(both(both(two(() => pink(sec(11.9))), 'hp', 210), 'lp', 1100), .45, 5, .4);
        const n = sec(10.3), leaf = lumps(both(both(hits(n, 1500, .0024, 6), 'hp', 1500), 'lp', 5200), .17, 8, .3);
        return { low: even(low), mid: even(mid), leaf: even(leaf) };
      },
      night() {
        const air = lumps(tie(mix(both(both(two(() => pink(sec(14.9))), 'lp', 330), 'hp', 60), 1, both(both(two(() => pink(sec(14.9))), 'hp', 400), 'lp', 1500), .3), .3), 2.1, 3, .5);
        const n = sec(11.1), leaf = lumps(both(both(hits(n, 900, .003, 5), 'hp', 700), 'lp', 2600), .24, 9, .2);
        return { air: even(air), leaf: even(leaf) };
      },
      stream() {
        const n = sec(12.1), m = sec(8.7), near = two(() => arr(n)), far = two(() => arr(m));
        for (let i = 0; i < 260 * 12.1; i++) { const r = LR(1.1, 7), q = pan(.9), g = r / 1000; ring(near, rnd() * n, 3 / g, .13 / g + .0072 * g ** -1.5, rnd() ** 2 * r ** .6, q, rnd() < .4 ? R(.02, .12) : 0, .0008); }
        for (let i = 0; i < 700 * 8.7; i++) { const r = LR(.7, 4), q = pan(1), g = r / 1000; ring(far, rnd() * m, 3 / g, .13 / g + .0072 * g ** -1.5, rnd() ** 2 * r ** .4, q, 0, .0008); }
        const wash = both(both(two(() => pink(m)), 'hp', 280), 'lp', 2400);
        return { near: even(near), far: even(mix(even(far), 1, even(wash), .6)), shots: many(12, () => {
          const k = sec(.34), p = two(() => arr(k)), q = pan(.6); let t = .004;
          for (let j = 0, c = 1 + rnd() * 4 | 0; j < c; j++) { const g = LR(4.5, 9) / 1000; ring(p, sec(t), 3 / g, .13 / g + .0072 * g ** -1.5, R(.4, 1), q + R(-.1, .1), R(.05, .2), .002); t += R(.02, .07); }
          return done(p);
        }) };
      },
      fire() {
        const n = sec(11.3), glow = lumps(lumps(tie(both(both(two(() => pink(n)), 'lp', 210), 'hp', 45), .5), .13, 9, .6), .7, 5, .6);
        const m = sec(9.3), hissing = mix(even(lumps(both(both(two(() => pink(m)), 'hp', 1400), 'lp', 7000), .3, 5, .3)), .5, even(both(both(hits(m, 45, .0007, 12), 'hp', 1200), 'lp', 7500)), 1);
        const snap = (p, t, amp, q) => { const k = p[0].length; put(p, filt(filt(puff(k, t, LR(.0006, .0028), .0001), 'hp', LR(700, 2200)), 'lp', LR(4500, 9000)), amp, q); ring(p, t, LR(350, 1100), R(90, 220), amp * .22, q, 0, .0003); };
        return { glow: even(glow), hiss: even(hissing), shots: many(22, i => {
          const k = sec(i % 4 ? .2 : .42), p = two(() => arr(k)), q = pan(.55); let t = .002;
          if (i % 4 === 0) for (let j = 0, c = 5 + rnd() * 9 | 0; j < c && t < .33; j++) { snap(p, sec(t), R(.15, 1) * (1 - t * 1.8), q + R(-.08, .08)); t += -Math.log(1 - rnd()) * .028; }
          else { snap(p, sec(t), 1, q); if (rnd() < .5) snap(p, sec(t + R(.012, .07)), R(.2, .6), q); if (i % 4 === 3) ring(p, sec(t), LR(95, 170), R(35, 60), .8, q, 0, .003); }
          return done(p);
        }) };
      },
      drops() {
        const n = sec(12.3), out = both(both(mix(even(two(() => pink(n))), 1, even(hits(n, 700, .002, 9)), .5), 'hp', 130), 'lp', 850);
        const m = sec(10.7), pane = both(both(hits(m, 38, .0021, 6), 'hp', 900), 'lp', 4200);
        return { out: even(out), pane: even(pane), shots: many(24, i => {
          const k = sec(.26), p = two(() => arr(k)), q = pan(.75), t = sec(.002), f = LR(1500, 3600);
          put(p, filt(filt(puff(k, t, LR(.0009, .0024)), 'bp', f, 1.1), 'lp', 5500), 1, q);
          ring(p, t, f * R(.55, .8), R(130, 300), .3, q); ring(p, t, LR(330, 800), R(55, 120), R(.2, .5), q, 0, .0012);
          for (let j = 0; j < 7; j++) put(p, filt(puff(k, sec(R(.007, .05)), .006, .002), 'lp', 2200), .05 * (1 - j / 9), pan(1));
          return done(p);
        }) };
      }
    };
    return work[kind]();
  }

  /* ---------- the stock: finished raw material of the last three sounds ---------- */
  const shelf = new Map();
  let link = '';
  const craft = (kind, sr) => new Promise(ok => {
    const seed = Math.random() * 2 ** 31 | 0, here = () => setTimeout(() => ok(make(kind, sr, seed)), 30);
    try {
      link = link || URL.createObjectURL(new Blob(['onmessage=e=>{const m=(' + make + ')(...e.data);postMessage(m,Object.values(m).flat(2).map(x=>x.buffer))}'], { type: 'text/javascript' }));
      const k = new Worker(link); k.onmessage = e => { ok(e.data); k.terminate(); }; k.onerror = e => { e.preventDefault(); k.terminate(); here(); }; k.postMessage([kind, sr, seed]);
    } catch { here(); }
  });
  const buffer = (ac, pair, sr) => { const b = ac.createBuffer(2, pair[0].length, sr); pair.forEach((x, c) => b.getChannelData(c).set(x)); return b; };
  const buffers = (ac, raw, sr) => { const o = {}; for (const k in raw) o[k] = k === 'shots' ? raw[k].map(p => buffer(ac, p, sr)) : buffer(ac, raw[k], sr); return o; };
  function stock(kind) {
    let p = shelf.get(kind); shelf.delete(kind);
    if (!p) { const sr = Math.min(ctx.sampleRate, 48000); p = craft(kind, sr).then(raw => buffers(ctx, raw, sr)); p.catch(() => shelf.delete(kind)); }
    shelf.set(kind, p); while (shelf.size > 3) shelf.delete(shelf.keys().next().value);
    return p;
  }

  /* ---------- one running sound ---------- */
  const TRIM = { waves: .59, rain: .204, wind: .279, fire: .343, stream: .226, night: .285, drops: .299 };
  function scene(ac, to, kind, mat, t0, rnd = Math.random) {
    const R = (a, b) => a + (b - a) * rnd(), nodes = [], live = new Set(), plans = [];
    const knob = (v, out) => { const g = ac.createGain(); g.gain.value = v; g.connect(out); nodes.push(g); return g; };
    /* three knobs in a row, each used for one thing only, so no curve is ever cut off: leave, arrive, strength (and hurry) */
    const leave = knob(1, to), arrive = knob(0, leave), bus = knob(TRIM[kind], arrive);
    const glide = (p, from, up, t, d) => { p.setValueAtTime(from, t); for (let i = 1; i <= 16; i++) p.linearRampToValueAtTime(up ? Math.sin(i / 32 * Math.PI) : i < 16 ? Math.cos(i / 32 * Math.PI) : 0, t + d * i / 16); };
    glide(arrive.gain, 0, true, t0, FADE);

    /* a value that moves in small straight pieces, always on from where it is: there is never a step */
    const line = (p, v) => { let t = t0; p.value = v; p.setValueAtTime(v, t); const l = (y, d) => { const now = ac.currentTime; if (t < now) { t = now + .05; p.setValueAtTime(v, t); } t += Math.max(.01, d); v = y; p.linearRampToValueAtTime(y, t); }; l.t = () => t; l.v = () => v; return l; };
    const bend = (l, y, d) => { const v = l.v(); for (let i = 1; i <= 6; i++) l(v + (y - v) * (.5 - .5 * Math.cos(Math.PI * i / 6)), d / 6); };
    const drift = (p, lo, hi, a, b) => { const l = line(p, R(lo, hi)); plans.push(u => { while (l.t() < u) bend(l, R(lo, hi), R(a, b)); }); return l; };
    const loop = (name, out = bus, v = 1) => {
      const s = ac.createBufferSource(), g = knob(v, out); s.buffer = mat[name]; s.loop = true; s.connect(g); s.start(t0, rnd() * mat[name].duration); live.add(s); return g.gain;
    };
    /* one single drop, snap or bubble; five fixed distances instead of a knob for each */
    let far; const hit = (t, near, rate) => {
      far = far || [1, .62, .38, .24, .15].map(v => knob(v, bus));
      const s = ac.createBufferSource(); s.buffer = mat.shots[rnd() * mat.shots.length | 0]; s.playbackRate.value = rate; s.connect(far[Math.min(4, near | 0)]);
      s.onended = () => { s.disconnect(); live.delete(s); }; s.start(Math.max(t, ac.currentTime)); live.add(s);
    };
    /* things that happen by chance, `rate` times a second on average */
    const chance = (rate, f, from = .4) => { let t = t0 + from; plans.push(u => { while (t < u) { t = Math.max(t, ac.currentTime); f(t); t -= Math.log(1 - rnd()) / (typeof rate === 'function' ? rate(t) : rate); } }); };
    const filter = (type, f, q, out) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; try { n.frequency.automationRate = 'k-rate'; } catch {} n.connect(out); nodes.push(n); return n; };
    const side = out => { if (!ac.createStereoPanner) return knob(1, out); const n = ac.createStereoPanner(); n.connect(out); nodes.push(n); return n; };

    ({
      waves() {
        drift(loop('sea'), .28, .42, 5, 11);
        const roll = ac.createBufferSource(), foam = ac.createBufferSource();
        for (const [s, n] of [[roll, 'roll'], [foam, 'foam']]) { s.buffer = mat[n]; s.loop = true; s.start(t0, rnd() * mat[n].duration); live.add(s); }
        const voice = [0, 1].map(() => {
          const p = side(bus), lp = filter('lowpass', 500, .5, p), a = knob(0, lp), b = knob(0, p); roll.connect(a); foam.connect(b);
          return { body: line(a.gain, 0), tone: line(lp.frequency, 420), fizz: line(b.gain, 0), pan: p.pan && line(p.pan, 0) };
        });
        let next = t0 + R(2.6, 4), k = 0, size = R(.6, .9);
        plans.push(u => {
          while (next - 5 < u) {
            const v = voice[k ^= 1], t = next, S = size, rise = R(2.6, 3.9), hit = R(.45, .9), long = R(1.35, 2) * (.8 + S * .35), dir = R(-.45, .45);
            const upto = (l, x) => Math.max(.05, x - l.t());
            /* it comes nearer, breaks, and runs out */
            v.body(0, upto(v.body, t - rise - .2)); for (const [y, x] of [[.05, .62], [.13, .36], [.27, .16], [.42, .04]]) v.body(y * S, upto(v.body, t - rise * x)); v.body(S, hit * .75); v.body(S * .93, .3);
            for (let i = 1; i <= 9; i++) v.body(i < 9 ? S * .93 * Math.exp(-i * .5) : 0, long * .5);
            v.tone(420, upto(v.tone, t - rise)); v.tone(900, rise * .8); v.tone(R(5200, 7800), rise * .2 + hit * .7); v.tone(R(3600, 4600), long * .8); v.tone(1500, long * 1.3); v.tone(420, long * 1.4);
            v.fizz(0, upto(v.fizz, t - .4)); v.fizz(.12 * S, .5); v.fizz(.5 * S, hit); const f = R(1.7, 2.6); for (let i = 1; i <= 8; i++) v.fizz(i < 8 ? .5 * S * Math.exp(-i * .5) : 0, f * .5);
            if (v.pan) { v.pan(-dir, upto(v.pan, t - rise)); v.pan(dir, rise + long * 2); }
            size = Math.max(.5, Math.min(1, size + R(-.25, .25))); next += R(7, 13);
          }
        });
      },
      rain() {
        drift(loop('bed'), .8, 1.1, 5, 12); drift(loop('near'), .3, .6, 4, 9);
        chance(6, t => hit(t, 1 + rnd() * 4, R(.8, 1.25)));
      },
      drops() {
        drift(loop('out'), .7, 1, 5, 11); drift(loop('pane'), .12, .5, 3, 8);
        chance(3.2, t => hit(t, rnd() * 5, R(.8, 1.2)));
        chance(.11, t => { let x = t, d = R(.07, .16); for (let i = 0, n = 4 + rnd() * 5; i < n; i++) { hit(x, 2 + rnd() * 3, R(1, 1.35)); x += d * R(.7, 1.3); d *= R(.88, 1.1); } }, 5);
      },
      wind() {
        const low = line(loop('low'), .4), mid = line(loop('mid'), .3), leaf = line(loop('leaf'), .05), h = knob(.3, bus), bp = filter('bandpass', 420, 2.2, h), howl = loop('mid', bp, 1);
        drift(bp.frequency, 300, 760, 2, 6); const hw = line(howl, .3);
        plans.push(u => {
          while (low.t() < u) {
            const g = .22 + .78 * rnd() ** 1.4, d = R(1.4, 3.4);
            bend(low, .45 + .55 * g, d); bend(mid, .16 + .84 * g ** 1.2, d); bend(leaf, .03 + .6 * g ** 2.1, d * 1.05); bend(hw, .1 + .9 * g ** 1.5, d);
          }
        });
      },
      night() {
        drift(loop('air'), .75, 1, 6, 12);
        const L = [0, 1].map(i => { const p = side(bus); if (p.pan) p.pan.value = i ? .5 : -.5; return line(loop('leaf', p), 0); });
        L.forEach((l, i) => plans.push(u => { while (l.t() < u) { const h = .12 + .5 * rnd() ** 1.6; bend(l, h * .1, R(2, 7) + (l.t() === t0 ? i * 4 : 0)); bend(l, h, R(1.8, 4)); bend(l, h * R(.4, .9), R(1, 2.5)); bend(l, 0, R(2.5, 5)); } }));
      },
      stream() {
        drift(loop('near'), .7, 1.1, 3, 8); drift(loop('far'), .6, .9, 4, 10);
        chance(1.6, t => hit(t, 1 + rnd() * 4, R(.8, 1.3)));
      },
      fire() {
        drift(loop('glow'), .5, 1, 1.5, 5); drift(loop('hiss'), .3, .6, 3, 8);
        chance(.9, t => { for (let i = 0, n = 1 + rnd() ** 2 * 7, x = t; i < n; i++) { hit(x, rnd() ** .6 * 5, R(.75, 1.35)); x -= Math.log(1 - rnd()) * .16; } });
      }
    })[kind]();

    return {
      kind, plan(until) { for (const f of plans) f(until); },
      /* fade out within d seconds; asked twice, it hurries */
      leave(d) { const t = ac.currentTime + .02; if (this.end) { bus.gain.setTargetAtTime(0, t, d / 5); this.end = Math.min(this.end, t + d * 1.3); return; } this.plan(t + d); glide(leave.gain, 1, false, t, d); this.end = t + d; },
      kill() { live.forEach(s => { s.onended = null; try { s.stop(); } catch {} s.disconnect(); }); live.clear(); nodes.forEach(n => n.disconnect()); }
    };
  }

  /* ---------- loudness and the way out ---------- */
  const loud = l => (l / .5) ** 1.66;
  function outlet(ac) {
    const g = ac.createGain(), s = ac.createWaveShaper(), c = new Float32Array(2049);
    /* a straight line up to .6 and a soft bend above it: a rare loud snap can never crackle */
    for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1, y = Math.abs(x); c[i] = Math.sign(x) * (y < .6 ? y : .6 + .35 * Math.tanh((y - .6) / .35)); }
    s.curve = c; g.connect(s); s.connect(ac.destination); return g;
  }

  /* ---------- the player ---------- */
  let ctx, vol, want = '', on = true, level = .5, cur = null, clock = 0, settle = 0, nap = 0, armed = false;
  const dying = new Set(), doc = document, sleeping = () => doc.hidden;
  const session = t => { try { if (navigator.audioSession) navigator.audioSession.type = t; } catch {} };
  const allowed = () => { const u = navigator.userActivation; return u ? u.hasBeenActive : false; };
  const calm = p => { if (p && p.catch) p.catch(() => {}); };

  function open() {
    if (ctx) return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC({ latencyHint: 'playback' }); vol = outlet(ctx); vol.gain.value = 0;
    ctx.onstatechange = () => { if (ctx.state === 'running') { if (busy()) { sync(); } else rest(); } else if (busy() && !sleeping()) arm(); };
  }
  const busy = () => on && !!want || dying.size > 0;
  function rest() { clearInterval(clock); clock = 0; if (ctx && ctx.state === 'running') calm(ctx.suspend()); }
  function power() { if (ctx.state !== 'running') calm(ctx.resume()); vol.gain.setTargetAtTime(loud(level), ctx.currentTime, .12); if (!clock) clock = setInterval(tick, 800); }
  function tick() { if (!ctx) return; if (cur) cur.plan(ctx.currentTime + AHEAD); for (const s of dying) if (ctx.currentTime >= s.end) { s.kill(); dying.delete(s); } if (!cur && !dying.size && !(on && want)) rest(); }

  function part(d) { if (!cur) return; dying.forEach(s => s.leave(.2)); cur.leave(d); dying.add(cur); cur = null; setTimeout(tick, d * 1000 + 120); }
  /* bring what is heard in line with what is wanted */
  function sync(d = FADE) {
    clearTimeout(settle); clearTimeout(nap);
    if (sleeping()) { if (ctx && ctx.state === 'running') { vol.gain.setTargetAtTime(0, ctx.currentTime, .05); nap = setTimeout(rest, 300); } return; }
    const kind = on ? want : '';
    if (!kind) { session('auto'); part(d); return; }
    if (!ctx || ctx.state !== 'running') { if (!allowed()) { arm(); if (!ctx) return; } open(); if (!ctx) return; }
    session('ambient'); power();
    if (cur && cur.kind === kind) return;
    stock(kind).then(mat => { if (sleeping() || !on || want !== kind || cur && cur.kind === kind) return; part(FADE); cur = scene(ctx, vol, kind, mat, ctx.currentTime + .06); cur.plan(ctx.currentTime + AHEAD); }).catch(() => {});
  }

  /* the first touch opens the audio; also after a call or another app has taken it away */
  const TOUCH = ['pointerup', 'touchend', 'mousedown', 'click', 'keydown'];
  function touch() {
    if (!on || navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    open(); if (!ctx) return disarm();
    if (ctx.state !== 'running') calm(ctx.resume()); if (ctx.state === 'running') disarm(); if (want) sync();
  }
  function arm() { if (armed) return; armed = true; TOUCH.forEach(e => doc.addEventListener(e, touch, { capture: true, passive: true })); }
  function disarm() { if (!armed) return; armed = false; TOUCH.forEach(e => doc.removeEventListener(e, touch, { capture: true })); }

  doc.addEventListener('visibilitychange', () => sync()); addEventListener('pageshow', e => e.persisted && sync());
  arm();

  return {
    play(kind) { want = KINDS.includes(kind) ? kind : ''; clearTimeout(settle); settle = setTimeout(sync, 120); },
    stop() { want = ''; sync(QUICK); },
    get kind() { return want || 'none'; }, kinds: KINDS,
    get on() { return on; }, set on(v) { v = !!v; if (v === on) return; on = v; if (on) touch(); sync(QUICK); },
    get level() { return level; }, set level(v) { level = Math.max(0, Math.min(1, +v || 0)); if (ctx && cur) vol.gain.setTargetAtTime(loud(level), ctx.currentTime, .12); },
    /* for checks: a stretch of one sound as an AudioBuffer, faster than real time */
    async render(kind, seconds = 40, rate = 48000, seed = 1) {
      const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, ac = new OC(2, Math.round(seconds * rate), rate); let a = seed * 9301 + 49297;
      const rnd = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      const g = outlet(ac); g.gain.value = loud(level); const s = scene(ac, g, kind, buffers(ac, make(kind, rate, seed), rate), 0, rnd); s.plan(seconds + 1); return ac.startRendering();
    }
  };
})();
