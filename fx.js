/* Moving light, rain, fog and dust for the photos, the star avatars, and "save as picture". */
const PHOTO = {
  tide: { w: 920, h: 1376, x: .5, y: 1, ac: '#a9cbe6' },
  dusk: { w: 1080, h: 1620, x: .5, y: .5, ac: '#ffb49a' },
  shore: { w: 1080, h: 1836, x: .55, y: .6, ac: '#d5dfe9' },
  mist: { w: 1080, h: 1620, x: .93, y: .6, ac: '#ecd29c' },
  lamp: { w: 1080, h: 1836, x: .4, y: .75, ac: '#f3a963' }
};
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

const FX = (() => {
  const cv = document.createElement('canvas'); cv.className = 'fx';
  const g = cv.getContext('2d'), R = (a, b) => a + Math.random() * (b - a), T = Math.PI * 2;
  let raf = 0, kind = '', W = 0, H = 0, P = [], last = 0, t = 0, on = true;
  const soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), r = x.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(.4, '#ffffff66'); r.addColorStop(1, '#fff0'); x.fillStyle = r; x.fillRect(0, 0, 128, 128); return c; })();
  const tint = {}; const glow = col => tint[col] || (tint[col] = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.drawImage(soft, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, 128, 128); return c; })());
  const blob = (col, x, y, r, a, ry) => { g.globalAlpha = a; g.drawImage(glow(col), x - r, y - (ry || r), r * 2, (ry || r) * 2); };
  /* a point of the photo -> a point of the box (the photo covers the box) */
  const at = (u, v) => { const p = PHOTO[kind], s = Math.max(W / p.w, H / p.h); return [u * p.w * s - (p.w * s - W) * p.x, v * p.h * s - (p.h * s - H) * p.y]; };

  const make = {
    tide: () => Array.from({ length: 80 }, () => glint({})),
    dusk: () => Array.from({ length: 34 }, () => ({ x: R(0, W), y: R(0, H), r: R(.7, 2.3), v: R(5, 17), s: R(.3, 1), o: R(0, T), a: R(.18, .7) })),
    shore: () => Array.from({ length: 84 }, () => ({ x: R(-20, W), y: R(-H, H), l: R(9, 24), v: R(420, 760), a: R(.05, .19) })),
    mist: () => Array.from({ length: 8 }, (_, i) => ({ x: R(-.2, 1.2) * W, y: H * (.42 + i * .075), r: R(.5, .95) * W, v: R(5, 13) * (i % 2 ? 1 : -1), a: R(.05, .11) })),
    lamp: () => [...Array.from({ length: 26 }, () => ({ x: R(.2, 1) * W, y: R(.3, 1) * H, r: R(.6, 1.800), v: R(3, 10), s: R(.3, 1), o: R(0, T), a: R(.2, .75) })), ...Array.from({ length: 5 }, () => leaf({}, true))]
  };
  function glint(q) { const v = Math.pow(Math.random(), .8), [cx, top] = at(.5, .715), bot = H; q.y = top + (bot - top) * v; q.x = cx + (R(-1, 1) + R(-1, 1)) * W * (.07 + .09 * v); q.w = R(4, 13) + 24 * v * Math.random(); q.l = R(.7, 2.200); q.t = R(0, q.l); q.a = R(.25, .85); return q; }
  function leaf(q, any) { q.leaf = 1; q.x = R(.1, 1.1) * W; q.y = any ? R(-.2, .9) * H : -20; q.v = R(15, 32); q.r = R(2.600, 5); q.o = R(0, T); q.s = R(.5, 1.200); q.a = R(.35, .7); q.c = Math.random() < .5 ? '#b5652a' : '#d08a3c'; return q; }

  const draw = {
    tide(d) { g.fillStyle = '#d7e9f7'; for (const q of P) { q.t += d; if (q.t > q.l) { glint(q); q.t = 0; } g.globalAlpha = Math.sin(q.t / q.l * Math.PI) * q.a; g.beginPath(); g.ellipse(q.x + Math.sin(t + q.y) * 3, q.y, q.w / 2, .9, 0, 0, T); g.fill(); } const [x, y] = at(.5, .9); blob('#9cc3e0', x, y, W * .34, .10 + .04 * Math.sin(t * .8), H * .16); },
    dusk(d) { for (const q of P) { q.y -= q.v * d; q.x += Math.sin(t * q.s + q.o) * 8 * d; if (q.y < -8) { q.y = H + 8; q.x = R(0, W); } blob('#ffc9a6', q.x, q.y, q.r * 3.200, q.a * (.55 + .45 * Math.sin(t * q.s * 1.700 + q.o))); } const [x, y] = at(.5, .6); blob('#ff7a52', x, y, W * .8, .10 + .035 * Math.sin(t * .5), H * .16); },
    shore(d) { g.strokeStyle = '#dfe9f3'; g.lineWidth = 1; for (const q of P) { q.y += q.v * d; q.x -= q.v * d * .12; if (q.y > H + 20) { q.y = R(-60, -10); q.x = R(0, W * 1.150); } g.globalAlpha = q.a; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x + q.l * .12, q.y - q.l); g.stroke(); } },
    mist(d) { for (const q of P) { q.x += q.v * d; if (q.v > 0 && q.x - q.r > W) q.x = -q.r; if (q.v < 0 && q.x + q.r < 0) q.x = W + q.r; blob('#b9c4c6', q.x, q.y, q.r, q.a, q.r * .34); } const [x, y] = at(.868, .305), f = .75 + .16 * Math.sin(t * 1.300) + .09 * Math.sin(t * 7.300) * Math.sin(t * 2.100); blob('#ffe2a0', x, y, W * .52, .20 * f); blob('#fff2c8', x, y, W * .13, .55 * f); },
    lamp(d) { const [x, y] = at(1.02, .86); blob('#ff9a45', x, y, W * .95, .20 + .035 * Math.sin(t * 1.100) + .015 * Math.sin(t * 6), H * .42); for (const q of P) { if (q.leaf) { q.y += q.v * d; q.x += Math.sin(t * q.s + q.o) * 22 * d; if (q.y > H * .93) leaf(q); g.globalAlpha = q.a * Math.min(1, (H * .93 - q.y) / 60); g.fillStyle = q.c; g.beginPath(); g.ellipse(q.x, q.y, q.r * 1.900, q.r * Math.abs(Math.cos(t * q.s * 1.500 + q.o)) + .5, t * q.s * .6 + q.o, 0, T); g.fill(); } else { q.y -= q.v * d; q.x += Math.sin(t * q.s + q.o) * 6 * d; if (q.y < H * .28) q.y = H; blob('#ffcf8a', q.x, q.y, q.r * 3, q.a * (.5 + .5 * Math.sin(t * q.s * 1.500 + q.o))); } } }
  };
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < 30) return;                      /* about 30 pictures a second is plenty */
    const d = Math.min(.06, (now - last) / 1000); last = now; t += d;
    g.clearRect(0, 0, W, H); draw[kind](d); g.globalAlpha = 1;
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; cv.remove(); }
  function start(box, k) {
    stop(); if (!on || CALM || !PHOTO[k] || !box) return;
    W = box.clientWidth; H = box.clientHeight; if (!W) return;
    const D = Math.min(1.5, devicePixelRatio || 1); cv.width = W * D; cv.height = H * D; g.setTransform(D, 0, 0, D, 0, 0);
    kind = k; g.globalCompositeOperation = 'lighter'; P = make[k](); box.append(cv); last = performance.now(); raf = requestAnimationFrame(frame);
  }
  const pause = p => { if (!cv.isConnected) return; cancelAnimationFrame(raf); if (!p) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  document.addEventListener('visibilitychange', () => pause(document.hidden));
  return { start, stop, toggle(v) { on = v; if (!v) stop(); } };
})();

/* a different star for every account, drawn from its number of points */
function star(n, m, h) {
  const pt = (i, r, o = 0) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2 + o; return (Math.cos(a) * r).toFixed(1) + ' ' + (Math.sin(a) * r).toFixed(1); };
  const web = (r, k, o) => { let d = ''; const done = new Set(); for (let s = 0; s < n; s++) { if (done.has(s)) continue; let i = s; d += 'M' + pt(i, r, o); do { done.add(i); i = (i + k) % n; if (i !== s) d += 'L' + pt(i, r, o); } while (i !== s); d += 'Z'; } return d; };
  const id = "st" + (star.n = (star.n || 0) + 1);
  return `<svg class="star" viewBox="-50 -50 100 100" aria-hidden="true"><defs><radialGradient id="${id}" cx=".35" cy=".25" r=".95"><stop offset="0" stop-color="hsl(${h} 42% 38%)"/><stop offset=".6" stop-color="hsl(${h} 48% 18%)"/><stop offset="1" stop-color="hsl(${h} 55% 9%)"/></radialGradient></defs><circle r="50" fill="url(#${id})"/><path d="${web(39, m)}" fill="hsl(${h} 60% 70% / .13)" stroke="hsl(${h} 62% 84%)" stroke-width="1.900" stroke-linejoin="round"/><path d="${web(17, Math.max(2, m - 1), Math.PI / n)}" fill="hsl(${h} 60% 80% / .25)" stroke="hsl(${h} 70% 90%)" stroke-width="1.500" stroke-linejoin="round"/></svg>`;
}

/* little stars that fly out of a like */
function sparks(box, x, y, col) {
  if (CALM) return;
  for (let i = 0; i < 12; i++) {
    const s = document.createElement('i'), a = i / 12 * Math.PI * 2 + Math.random() * .4, r = 62 + Math.random() * 62, z = 8 + Math.random() * 12;
    s.className = 'spk'; s.style.cssText = `left:${x - z / 2}px;top:${y - z / 2}px;width:${z}px;height:${z}px;background:${i % 3 ? col : '#fff'}`; box.append(s);
    s.animate([{ transform: 'scale(0) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * r * .8}px,${Math.sin(a) * r * .8}px) scale(1) rotate(90deg)`, opacity: 1, offset: .55 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r + 22}px) scale(0) rotate(180deg)`, opacity: 0 }], { duration: 720 + Math.random() * 260, easing: 'cubic-bezier(.15,.7,.3,1)' }).onfinish = () => s.remove();
  }
}

/* one slide as a 1080 x 1920 picture */
async function picture({ photo, font, who, text, open, close, title, line, extra }) {
  const W = 1080, H = 1920, c = document.createElement('canvas'), g = c.getContext('2d'), p = PHOTO[photo]; c.width = W; c.height = H;
  const im = new Image(); im.src = `bg/${photo}.webp`; await im.decode();
  const s = Math.max(W / p.w, H / p.h); g.drawImage(im, -(p.w * s - W) * p.x, -(p.h * s - H) * p.y, p.w * s, p.h * s);
  const sh = g.createLinearGradient(0, 0, 0, H); sh.addColorStop(0, '#07090dA0'); sh.addColorStop(.25, '#07090d40'); sh.addColorStop(.62, '#07090d30'); sh.addColorStop(1, '#07090dE6'); g.fillStyle = sh; g.fillRect(0, 0, W, H);
  const fam = `${font}, Naskh, serif`, wide = W - 190; await Promise.all([`60px ${font}`, '60px Naskh', '600 30px Ui', '30px Ui'].map(f => document.fonts.load(f, 'aāḥﷺ')));
  const wrap = (t, z) => { g.font = `${z}px ${fam}`; const out = []; for (const para of t.split('\n')) { let l = ''; for (const w of para.split(' ')) { const n = l ? l + ' ' + w : w; if (l && g.measureText(n).width > wide) { out.push(l); l = w; } else l = n; } out.push(l); } return out; };
  let z = 86, L; for (; z > 34; z -= 2) { L = wrap(text, z); if (L.length * z * 1.300 + (who ? z : 0) < H * .56) break; }
  const wl = who ? wrap(who, z * .6) : [], lh = z * 1.300, tall = wl.length * z * .8 + (wl.length ? z * .5 : 0) + L.length * lh; let y = Math.max(230, H * .40 - tall / 2);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'ltr'; g.shadowColor = '#000c'; g.shadowBlur = 26;
  g.font = `${z * .6}px ${fam}`; g.fillStyle = p.ac; wl.forEach(l => { g.fillText(l, W / 2, y); y += z * .8; }); if (wl.length) y += z * .5;
  L.forEach((l, i) => {
    g.font = `${z}px ${fam}`; g.fillStyle = '#f1f5f9'; g.fillText(l, W / 2, y); const w = g.measureText(l).width / 2; g.fillStyle = p.ac; g.font = `${z * 1.500}px ${fam}`;
    if (!i && open) g.fillText(open, W / 2 - w - z * .32, y + z * .2); if (i === L.length - 1 && close) g.fillText(close, W / 2 + w + z * .32, y + z * .2); y += lh;
  });
  if (title) { y += z * .5; g.fillStyle = p.ac; g.globalAlpha = .8; g.fillRect(W / 2 - 44, y - 6, 88, 3); g.globalAlpha = 1; y += 46; const fitF = (t, w, z0) => { let k = z0; do { g.font = `${w} ${k}px Ui, Naskh, sans-serif`; } while (g.measureText(t).width > W - 120 && --k > 20); }; fitF(title, 600, 40); g.fillText(title, W / 2, y); y += 52; g.fillStyle = '#cfd8e0'; fitF(line, 400, 34); g.fillText(line, W / 2, y); if (extra) { y += 46; g.globalAlpha = .75; fitF(extra, 400, 28); g.fillText(extra, W / 2, y); g.globalAlpha = 1; } }
  g.font = `50px ${fam}`; g.fillStyle = '#ffffffb8'; g.fillText('athari ilm', W / 2, H - 96);
  return new Promise(r => c.toBlob(r, 'image/png'));
}
