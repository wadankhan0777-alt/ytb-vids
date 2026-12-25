/* athari ilm. Everything you read is in cards.json, the words of the clips are in subs.json. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
const txt = (t, c, s) => { const e = el(t, c); e.textContent = s; return e; };
const ico = n => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;
const root = document.documentElement;
const DESK = matchMedia('(min-width:760px) and (min-height:520px)'), WIDE = matchMedia('(min-width:1180px) and (min-height:520px)'), TOUCH = matchMedia('(pointer:coarse)');

/* ---------- kept on this device ---------- */
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' && Array.isArray(v) === Array.isArray(d) ? v : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
let liked = store.get('liked', []), saved = store.get('saved', []), seen = store.get('seen', []), follows = store.get('follows', []);
let notes = store.get('notes', {}), days = store.get('days', {}), told = store.get('told', {});
const prefs = { sub: 'both', auto: false, rate: 1, fx: true, font: 0, panel: true, hint: 0, peek: 0, hum: false, ...store.get('prefs', {}) };
if (prefs.look !== 6) { prefs.look = 6; prefs.fx = false; }   // the photos stand still unless you turn the moving effects on
if (prefs.cc === false) prefs.sub = ''; delete prefs.cc;
const keep = () => store.set('prefs', prefs);
const RATES = [1, 1.25, 1.5, 2], TONGUES = ['both', 'en', 'no', ''];
const FILES = 'https://raw.githubusercontent.com/wadankhan0777-alt/ytb-vids/downloads/';
let FONTS = [{ id: 'Pen' }], BOOKS = {}, PEOPLE = {}, CARDS = [], BY = {}, SUBS = {}, NORSK = {};

const acc = c => c.b ? BOOKS[c.b].k : c.k || 'jibril';
const title = c => c.b ? BOOKS[c.b].t : c.n;
const spot = c => (c.s ? `sentence${/–/.test(c.s) ? 's' : ''} ${c.s}` : c.r.split(' · ')[0]) + ` · p. ${c.p}`;
const extra = c => c.s ? c.r || '' : c.r.split(' · ').slice(1).join(' · ');
const parts = c => { const p = [0, ...(c.x || []), c.t.length]; return p.slice(1).map((e, i) => c.t.slice(p[i], e).trim()); };
const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const clock = s => `${s / 60 | 0}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const toggle = (list, id) => list.includes(id) ? list.filter(x => x !== id) : [id, ...list];
const readTime = t => Math.max(4.5, Math.min(18, t.split(/\s+/).length / 3.1 + 2.6));
const fontOf = c => (prefs.font ? FONTS[prefs.font - 1] : FONTS.find(f => f.id === c.f)) || FONTS[0];
/* the lettering of a quote: its own, or the one you picked for all */
function dress(e, c) { const f = fontOf(c); e.style.setProperty('--qf', f.id); e.style.setProperty('--lh', f.lh || 1.3); e.style.setProperty('--ls', (f.ls || 0) + 'em'); e.style.setProperty('--wt', f.wt || 400); return f; }
{ const st = document.createElement('style'); st.textContent = Object.entries(PHOTO).map(([k, p]) => `.g-${k}{--ac:${p.ac};--im:url(bg/${k}.webp);--sm:url(bg/${k}-s.webp);--at:${p.x * 100}% ${p.y * 100}%}`).join(''); document.head.append(st); }
const buzz = n => { try { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(n); } catch {} };

/* ---------- small pieces ---------- */
function button(cls, icon, label, fn) { const b = el('button', cls, icon ? ico(icon) : ''); b.type = 'button'; b.setAttribute('aria-label', label); b.onclick = e => { e.stopPropagation(); e.preventDefault(); fn(b, e); }; return b; }
function face(k, tag = 'a') { const p = PEOPLE[k], a = el(tag, 'av', sign(p)); if (tag === 'a') { a.href = '#/u/' + k; a.setAttribute('aria-label', p.n); } return a; }
function follow(k, cls = '') { const b = button('fl ' + cls, 'plus', 'Follow', () => { follows = toggle(follows, k); store.set('follows', follows); buzz(8); $$('.fl').forEach(x => { x.classList.remove('gone'); x.classList.toggle('on', follows.includes(x.dataset.k)); }); }); b.insertAdjacentHTML('beforeend', ico('ok')); b.dataset.k = k; b.classList.toggle('on', follows.includes(k)); if (cls === 'mini' && follows.includes(k)) b.classList.add('gone'); return b; }
function link(cls, t, href) { const a = txt('a', cls, t); a.href = href; return a; }
function cover(b, cls = 'cv') { const i = el('img', cls); i.src = BOOKS[b].c; i.alt = ''; i.loading = 'lazy'; i.draggable = false; return i; }

const AR = /[\u0600-\u06ff\ufb50-\ufdff\ufe70-\ufeff]/;
/* every word in its own box so the text can appear word by word; Arabic phrases stay in one piece */
function words(p, t, open, close) {
  const all = [];
  t.split('\n').forEach((line, i) => {
    if (i) p.append(el('br'));
    let run = null;
    line.split(' ').filter(Boolean).forEach(w => {
      const ar = AR.test(w) && !/[a-z]/i.test(w);
      if (ar && run) return run.append(' ' + w);
      const s = txt('span', 'wd', w); s.style.setProperty('--i', all.length); p.append(s, ' '); all.push(s); run = ar ? s : null;
    });
  });
  if (open) all[0].prepend(txt('i', 'qm o', open));
  if (close) { const z = all[all.length - 1]; z.append(txt('i', 'qm z', close[0])); if (close[1]) z.append(close[1]); }
  return all.length;
}
/* the marks around the whole quote; a text that already has its own keeps just one pair */
function marked(c) {
  const P = parts(c), own = /^[“‘]/.test(c.t) && /[”’]\.?$/.test(c.t), n = P.length - 1; let end = '”';
  if (own) { P[0] = P[0].slice(1); if (P[n].endsWith('.')) { P[n] = P[n].slice(0, -2); end = '”.'; } else P[n] = P[n].slice(0, -1); }
  return P.map((t, i) => ({ t, open: i ? '' : '“', close: i === n ? end : '' }));
}
const hasBook = b => typeof Library !== 'undefined' && Library.has(b);
/* where it stands; with the book in the library a tap opens that very page */
function place1(c, cls) {
  if (!c.pg || !hasBook(c.b)) return txt('span', cls, spot(c));
  const b = button(cls + ' pg', '', 'Open this page in the book', () => read(c.b, c.pg)); b.append(txt('span', '', spot(c))); b.insertAdjacentHTML('beforeend', ico('book')); return b;
}
function source(c) {
  const r = el('div', 'ref'); r.append(link('', BOOKS[c.b].t, '#/book/' + c.b), place1(c, 'at')); if (extra(c)) r.append(txt('small', '', extra(c))); return r;
}

/* ---------- a post ---------- */
function build(s) {
  if (s.f) return; const c = s.c;
  s.className = 'card ' + (c.b ? 'quote' : 'clip') + (c.g ? ' g-' + c.g : '') + (c.m ? ' ' + c.m : '') + (c.sent ? ' sent' : '') + (s.st ? ' st' : '') + (s === active ? ' on' : '');
  s.f = el('div', 'frame'); s.append(s.f); s.i = s.i || 0; s.k = -2;
  c.b ? quote(s, c) : clip(s, c);
  const cap = s.cap = el('div', 'cap');
  if (c.b) { cap.append(link('nm', PEOPLE[acc(c)].n, '#/u/' + acc(c))); if (c.h) { const h = el('div', 'tags'); c.h.slice(0, 3).forEach(t => h.append(link('', '#' + t, '#/tag/' + t))); cap.append(h); } }
  else cap.append(txt('b', 'nm', c.n));
  s.f.append(cap); if (s.num) s.num.style.bottom = cap.offsetHeight + 36 + 'px';
  const r = s.r = el('div', 'rail'), a = el('div', 'who'); a.append(ring(acc(c)), follow(acc(c), 'mini')); r.append(a);
  r.append(button('like' + (liked.includes(c.id) ? ' on' : ''), 'heart', 'Like', () => like(c)), button('note' + (notes[c.id] ? ' on' : ''), 'note', 'Details and notes', () => details(c)),
    button('save' + (saved.includes(c.id) ? ' on' : ''), 'save', 'Save', () => save(c)), button('', 'share', 'Share', () => options(c)));
  if (c.v) r.append(button('', 'get', 'Download', () => getClip(c)));
  if (c.b) { const d = el('a', 'disc'); d.href = '#/book/' + c.b; d.setAttribute('aria-label', BOOKS[c.b].t); d.append(cover(c.b)); r.append(d); }
  s.append(r); gestures(s); fit(s);
  if (c.b) { const f = fontOf(c), spec = `${f.wt || 400} 30px ${f.id}`; if (!document.fonts.check(spec, 'aāḥ')) document.fonts.load(spec, 'aāḥ').then(() => s.f && fit(s)); }
}
function drop(s) { if (!s.f || s === active) return; s.replaceChildren(); s.f = s.cv = s.r = s.cap = s.bg = s.sl = s.sls = s.seg = s.cc = null; }

function quote(s, c) {
  dress(s.f, c); s.classList.add('rv' + (c.id.charCodeAt(c.id.length - 1) + c.t.length) % 4);
  const M = marked(c), far = el('div', 'far'), K = c.c ? 1 : 0, n = M.length + K; s.bg = el('div', 'bg'); far.append(s.bg);
  s.sl = el('div', 'slides'); s.sls = []; s.qs = []; s.seg = el('div', 'seg' + (n < 2 ? ' one' : '')); s.num = el('div', 'num');
  if (K) { const x = el('div', 'sl cov'), g = el('i'); s.cv = coverOf(c); x.append(s.cv); s.sl.append(x); s.sls.push(x); g.style.setProperty('--d', '2.8s'); s.seg.append(g); }
  M.forEach((m, i) => {
    const x = el('div', 'sl'), q = el('div', 'q'), b = el('div', 'qi'), p = el('p', 'p'); let k = 0;
    if (!i && c.w) { const w = el('p', 'w'); k = words(w, c.w); b.append(w); }
    k += words(p, m.t, m.open, m.close); b.append(p); if (i === M.length - 1) b.append(source(c));
    b.style.setProperty('--n', k); b.style.setProperty('--st', Math.min(42, 1500 / k) + 'ms');
    q.append(b); x.append(q); s.sl.append(x); s.sls.push(x); s.qs.push(q);
    const g = el('i'); g.style.setProperty('--d', readTime((i ? '' : c.w || '') + ' ' + m.t) + 's'); s.seg.append(g);
  });
  s.f.append(far, el('div', 'shade'), s.sl, s.seg);
  if (n > 1) {
    s.f.append(s.num); s.append(button('pv', 'left', 'Previous slide', () => slide(s, -1, true)), button('nx', 'right', 'Next slide', () => slide(s, 1, true)));
    let tick = 0; s.sl.onscroll = () => { cancelAnimationFrame(tick); tick = requestAnimationFrame(() => { const w = s.sl && s.sl.clientWidth; if (!w) return; const at = s.sl.scrollLeft / w; s.bg.style.setProperty('--px', (-at / (n - 1) * 5).toFixed(2) + '%'); if (performance.now() - (s.mv || 0) > 900) s.classList.add('man'); const i = Math.round(at); if (i !== s.i) setSlide(s, i); }); };
  }
  s.seg.addEventListener('animationend', () => { if (s !== active || s.classList.contains('hold')) return; if (s.i < n - 1) slide(s, 1); else if (tale) nextTale(1); else if (prefs.auto) step(1); });
  setSlide(s, s.i, true);
}
/* the first picture of a slideshow: a line from the quote itself, then who wrote it */
function coverOf(c) {
  const b = el('div', 'tc'), h = el('h2'); c.c.split(' ').forEach((w, i) => { if (i) h.append(' '); const x = txt('span', 'wd', w); x.style.setProperty('--i', i); h.append(x); });
  b.append(h, el('div', 'orn', '<svg viewBox="0 0 240 14" aria-hidden="true"><circle cx="5" cy="5" r="3.500"/><path d="M12 5H222q9 0 9 8"/></svg>'), txt('p', '', PEOPLE[acc(c)].n), txt('small', '', BOOKS[c.b].t)); return b;
}
function setSlide(s, i, quiet) {
  s.i = i; s.f.classList.toggle('dk', !!s.c.c && i > 0); s.sls.forEach((x, k) => x.classList.toggle('now', k === i)); if (s === active) s.sls[i].classList.add('said');
  [...s.seg.children].forEach((x, k) => x.className = k < i ? 'd' : k === i ? 'now' : '');
  s.dataset.end = i === 0 ? 'a' : i === s.sls.length - 1 ? 'z' : ''; s.num.textContent = `${i + 1}/${s.sls.length}`;
  if (!quiet) { s.num.classList.remove('go'); void s.num.offsetWidth; s.num.classList.add('go'); }
}
function slide(s, d, hand) {
  const i = Math.max(0, Math.min(s.sls.length - 1, s.i + d)); if (hand) s.classList.add('man'); if (i === s.i) return;
  s.mv = performance.now(); s.sl.scrollTo({ left: i * s.sl.clientWidth, behavior: CALM ? 'auto' : 'smooth' });
}

function clip(s, c) {
  const v = el('div', 'vid' + (c.yt ? ' yt' : '')); s.v = v;
  if (c.g) { const far = el('div', 'far'); s.bg = el('div', 'bg'); far.append(s.bg); s.f.append(far); if (c.m === 'voice') { const o = el('div', 'orbit'); o.append(face(acc(c), 'span')); v.append(o); } }
  else if (c.i) { const i = el('img'); i.src = c.i; i.alt = ''; v.append(i); }
  s.cc = el('div', 'cc'); const t = el('div', 'ctl');
  t.append(button('snd', muted || forced ? 'mut' : 'snd', 'Sound', () => setMuted(!(muted || forced))));
  if (!c.yt) t.append(button('ccb', '', 'Subtitles', () => turn('cc')));
  s.f.append(v, s.cc, el('div', 'big', ico('play')), el('div', 'x2t', '2×'), t); $('.ccb', t) && ccFace($('.ccb', t));
  if (c.yt) return;
  const bar = el('div', 'bar', '<i></i><em></em>'); s.f.append(bar);
  const to = e => { const b = bar.getBoundingClientRect(); if (V.duration) { V.currentTime = Math.min(.998, Math.max(0, (e.clientX - b.left) / b.width)) * V.duration; tick(); } };
  bar.onpointerdown = e => { e.stopPropagation(); bar.setPointerCapture(e.pointerId); bar.classList.add('drag'); to(e); };
  bar.onpointermove = e => bar.classList.contains('drag') && to(e);
  bar.onpointerup = bar.onpointercancel = () => bar.classList.remove('drag'); bar.onclick = e => e.stopPropagation();
}

/* one tap: play, pause or turn the slide. two taps: like. hold: more */
function gestures(s) {
  const f = s.f, c = s.c; let last = 0, timer, hold, held = false, fast = false, x0 = 0, y0 = 0;
  const skip = e => e.target.closest('a,button,.bar');
  f.onpointerdown = e => {
    if (e.button || skip(e) || s.st) return; held = false; x0 = e.clientX; y0 = e.clientY; const b = f.getBoundingClientRect(), r = (x0 - b.left) / b.width;
    if (s.mem) return; hold = setTimeout(() => { held = true; buzz(12); if (c.v && (r < .27 || r > .73)) { fast = true; V.playbackRate = 2; s.classList.add('x2'); } else options(c); }, 480);
  };
  const off = () => { clearTimeout(hold); if (fast) { fast = false; V.playbackRate = prefs.rate; s.classList.remove('x2'); } };
  f.onpointermove = e => { if (Math.hypot(e.clientX - x0, e.clientY - y0) > 9) clearTimeout(hold); };
  f.onpointerup = f.onpointercancel = f.onpointerleave = off;
  f.oncontextmenu = e => { if (TOUCH.matches) e.preventDefault(); };
  f.onclick = e => {
    if (held) { held = false; return; } if (skip(e) || s.st) return; if (s.mem) return uncover(s);
    const now = performance.now(), b = f.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    if (now - last < 300) { clearTimeout(timer); last = 0; like(c, true); burst(f, x, y); return; }
    last = now; timer = setTimeout(() => { last = 0; tap(s, x / b.width); }, 280);
  };
}
/* learn it by heart: the words are covered, a tap uncovers the next few, at the end they are covered again */
function mem(s) {
  if (s.mem) return unmem(s); if (s.c.c && !s.i) slide(s, 1); s.mem = true; s.classList.add('mem', 'hold'); s.classList.remove('clear'); const x = button('ib mx', 'x', 'Done', () => unmem(s)); s.mx = x; s.f.append(x); $$('.wd', s.f).forEach(w => w.classList.remove('up')); flash(s, 'mem');
}
function unmem(s) { if (!s.mem) return; s.mem = false; s.classList.remove('mem', 'hold'); if (s.mx) s.mx.remove(); }
function uncover(s) {
  const W = $$('.sl.now .wd', s.f).filter(w => !w.closest('.w')), L = W.filter(w => !w.classList.contains('up')); buzz(5);
  if (!L.length) { if (s.i < s.sls.length - 1) return slide(s, 1, true); return W.forEach(w => w.classList.remove('up')); }
  for (let i = 0; i < L.length && i < 6; i++) { L[i].classList.add('up'); if (i > 1 && /[,.;:!?”)]$/.test(L[i].textContent)) break; }
}
function tap(s, r) {
  if (s !== active) return;
  if (!s.c.b) return tapClip(s);
  if (s.sls.length > 1) { if (r > .74) return slide(s, 1, true); if (r < .26) return slide(s, -1, true); s.classList.remove('man'); s.classList.toggle('hold'); flash(s, s.classList.contains('hold') ? 'pause' : 'play'); return; }
  s.classList.toggle('clear');
}
function flash(s, i) { const b = el('div', 'flash', ico(i)); s.f.append(b); setTimeout(() => b.remove(), 650); }
function burst(box, x, y) { const b = el('div', 'burst', ico('heart')); b.style.left = x + 'px'; b.style.top = y + 'px'; box.append(b); setTimeout(() => b.remove(), 900); sparks(box, x, y, '#ff6b86'); }

function mark(c) {
  $$(`.card[data-id="${c.id}"]`).forEach(s => { if (!s.r) return; $('.like', s).classList.toggle('on', liked.includes(c.id)); $('.save', s).classList.toggle('on', saved.includes(c.id)); $('.note', s).classList.toggle('on', !!notes[c.id]); });
}
function like(c, only) { const was = liked.includes(c.id); buzz(was ? 6 : [10, 30, 14]); if (!(only && was)) liked = toggle(liked, c.id); store.set('liked', liked); mark(c); }
function save(c) { buzz(8); saved = toggle(saved, c.id); store.set('saved', saved); mark(c); }

/* the biggest lettering that fits on every slide of the post */
const NAVTOP = () => $('#top').offsetHeight || 56;
/* the few longest words of a slide: only one of them can be too wide (their moving in does not count as width) */
const longest = q => q.lw ||= [...q.querySelectorAll('.wd')].sort((a, b) => b.textContent.length - a.textContent.length).slice(0, 5);
function fit(s) {
  const f = s.f; if (!s.c.b || !f || !f.clientHeight) return;
  const H = f.clientHeight, W = f.clientWidth, out = DESK.matches, cap = s.cap.offsetHeight, max = Math.min(42, Math.round(W * .1));
  const box = (l, r, t, b) => ['l', 'r', 't', 'b'].forEach((k, i) => f.style.setProperty('--q' + k, [l, r, t, b][i] + 'px'));
  if (s.cv) { const h = s.cv.firstChild, w = s.cv.parentNode; let z = Math.min(66, W * .142, H * .085); const ws = [...h.children]; do h.style.fontSize = z + 'px'; while ((ws.some(x => x.offsetWidth > h.clientWidth) || s.cv.offsetHeight > H * .47) && (z -= 2) > 20); }
  const size = z => { f.style.setProperty('--fs', z + 'px'); return s.qs.every(q => q.firstChild.offsetHeight <= q.clientHeight && longest(q).every(w => w.offsetWidth <= q.clientWidth + 1)); };
  const best = top => { let a = 11, b = top, ok = 11; while (a <= b) { const z = a + b >> 1; if (size(z)) { ok = z; a = z + 1; } else b = z - 1; } size(ok); return ok; };
  if (s.st) { box(30, 30, 96, 104); return best(max); }
  if (out) { box(38, 38, 46, Math.max(cap + 46, H * .27)); if (best(max) >= 27) return; box(38, 38, 46, cap + 46); return best(max); }
  const top = NAVTOP() + 6, A = [26, 26, top, H - s.r.offsetTop + 12], B = [24, 78, top, cap + 44];
  if (H - A[2] - A[3] > 150) { box(...A); const a = best(max); if (a >= 24) return; box(...B); const b = best(Math.min(max, 29)); if (b > a + 1) return; box(...A); size(a); }
  else { box(...B); best(Math.min(max, 29)); }
}

/* ---------- playing ---------- */
const V = el('video'); V.playsInline = true; V.loop = true; V.preload = 'auto'; V.setAttribute('playsinline', ''); V.disablePictureInPicture = true;
let muted = false, forced = false, active = null, raf = 0, tale = null;
const quiet = () => muted || forced;
function paint() { $$('.snd').forEach(b => { b.innerHTML = ico(quiet() ? 'mut' : 'snd'); b.classList.toggle('hint', forced); }); }
function yt(fn, ...args) { const f = active && $('iframe', active); if (f) f.contentWindow.postMessage(JSON.stringify({ event: 'command', func: fn, args }), '*'); }
function setMuted(m) { muted = m; forced = false; V.muted = m; yt(m ? 'mute' : 'unMute'); if (!m && active && active.c.v && V.paused) play(); paint(); }
async function play() {
  if (active) active.classList.remove('paused');
  V.muted = quiet();
  try { await V.play(); }
  catch (e) {
    if (e.name !== 'NotAllowedError') return;
    if (!V.muted) { forced = true; V.muted = true; paint(); try { await V.play(); } catch { if (active) active.classList.add('paused'); } }
    else if (active) active.classList.add('paused');
  }
}
function tapClip(s) {
  if (s !== active) return;
  if (forced) return setMuted(false);
  if (s.c.yt) { const p = s.classList.toggle('paused'); yt(p ? 'pauseVideo' : 'playVideo'); return; }
  if (V.paused) play(); else { V.pause(); s.classList.add('paused'); }
}
/* progress, subtitles and the written text follow the video */
function tick() {
  if (!active || !active.c.v || !active.f) return; const t = V.currentTime, d = V.duration || active.c.d || 1;
  active.style.setProperty('--p', t / d); const e = $('.bar em', active); if (e && $('.bar.drag', active)) e.textContent = `${clock(t)} / ${clock(d)}`;
  if (tale) $('#story').style.setProperty('--p', t / d);
  subtitle(active, t);
}
const loop = () => { tick(); raf = requestAnimationFrame(loop); };
V.onplaying = () => { V.classList.add('vis'); cancelAnimationFrame(raf); loop(); }; V.onpause = V.onseeked = () => { if (V.paused) cancelAnimationFrame(raf); tick(); };
V.onended = () => { if (tale) nextTale(1); else if (prefs.auto) step(1); };
V.onloadedmetadata = () => { V.playbackRate = prefs.rate; };

/* English, Norwegian, both or none. The line grows upwards from one fixed height, the second language stands under it */
const norsk = (id, k) => (NORSK[id] || [])[k] || '';
function ccFace(b) { const l = { both: 'EN<br>NO', en: 'EN', no: 'NO' }[prefs.sub]; b.innerHTML = l ? `<b class="lg">${l}</b>` : ico('cc'); b.classList.toggle('no', !l); }
function wordsOf(p, t) { t.split(' ').forEach((w, i) => p.append(i ? ' ' : '', txt('span', '', w))); return p; }
function subtitle(s, t) {
  const L = SUBS[s.c.id]; if (!L || !s.cc) return;
  let k = L.findIndex(x => t < x[1]); if (k >= 0 && t < L[k][0]) k = -1;
  if (k !== s.k) {
    s.k = k; s.j = s.n = -1; s.cc.replaceChildren(); s.cc.className = 'cc';
    if (k >= 0) {
      const x = L[k], no = norsk(s.c.id, k);
      if (x[4] === 1) { const p = txt('p', 'ar', x[2]); p.dir = 'rtl'; p.lang = 'ar'; s.cc.append(p); }
      else if (prefs.sub === 'no' && no) { const p = wordsOf(el('p', 'nb' + (x[4] ? ' all' : '')), no); p.lang = 'nb'; s.cc.append(p); }
      else { s.cc.append(wordsOf(el('p', 'en' + (x[4] ? ' all' : '')), x[2])); if (prefs.sub === 'both' && no) { const p = txt('p', 'sm', no); p.lang = 'nb'; s.cc.append(p); s.cc.classList.add('two'); } }
      spoken(s.c.id, k);
    }
  }
  if (k < 0 || L[k][4]) return;
  const p = s.cc.firstChild; if (!p) return; let j = 0;
  if (p.classList.contains('en')) { const T = L[k][3]; while (j + 1 < T.length && T[j + 1] <= t) j++; }
  else { const W = [...p.children].map(x => x.textContent.length + 1), all = W.reduce((a, b) => a + b, 0), at = (t - L[k][0]) / Math.max(.2, L[k][1] - L[k][0] - .15) * all; let n = 0; while (j + 1 < W.length && (n += W[j]) <= at) j++; }
  if (j !== s.j) { s.j = j; [...p.children].forEach((x, i) => x.className = i < j ? 'a' : i === j ? 'b' : ''); }
}
function spoken(id, k) { $$(`.script[data-id="${id}"]`).forEach(b => { const o = $('.b', b), n = b.children[k]; if (o) o.classList.remove('b'); if (!n) return; n.classList.add('b'); if (!b.matches(':hover') || TOUCH.matches) b.scrollTo({ top: n.offsetTop - b.clientHeight * .4, behavior: 'smooth' }); }); }

function stop() {
  if (!active) return; const s = active; active = null; s.classList.remove('on', 'paused', 'hold', 'x2'); FX.stop(); hum(); unmem(s);
  if (s.c.v) { cancelAnimationFrame(raf); V.pause(); V.remove(); V.classList.remove('vis'); if (s.cc) s.cc.replaceChildren(); s.k = -2; }
  const f = $('iframe', s); if (f) f.remove();
}
const counted = new Set();
function remember(c) {
  seen = [c.id, ...seen.filter(x => x !== c.id)].slice(0, 2000); store.set('seen', seen);
  if (!counted.has(c.id)) { counted.add(c.id); const d = today(); days[d] = (days[d] || 0) + 1; const k = Object.keys(days).sort(); while (k.length > 400) delete days[k.shift()]; store.set('days', days); }
}
function activate(s) {
  if (s === active) return; stop(); if (!s) return;
  active = s; build(s); s.classList.add('on'); const c = s.c; remember(c); ambient(c);
  if (c.b) {
    s.sls[s.i].classList.add('said');
    if (s.sls.length > 1 && prefs.peek < 2 && !s.mem && !s.st && !CALM) { prefs.peek++; keep(); setTimeout(() => s === active && s.sls && s.sls.forEach(x => x.animate([{ transform: 'none' }, { transform: 'translateX(-46px)', offset: .45, easing: 'ease-in-out' }, { transform: 'none' }], { duration: 1100, easing: 'ease-in-out' })), 1900); }
  }
  if (c.g) FX.start(s.bg, c.g);
  hum();
  if (c.v) {
    V.loop = !prefs.auto && !tale; V.src = c.v; s.style.setProperty('--p', 0); s.v.append(V); if (ctx && ctx.t && ctx.id === c.id) { const at = ctx.t; ctx.t = 0; V.addEventListener('loadedmetadata', () => V.currentTime = at, { once: true }); } play();
    try { navigator.mediaSession.metadata = new MediaMetadata({ title: c.n, artwork: [{ src: new URL(c.i, location.href).href, sizes: '405x720', type: 'image/jpeg' }] }); } catch {}
  }
  if (c.yt) {
    const f = el('iframe'), a = c.s || 0;
    f.allow = 'autoplay; encrypted-media; picture-in-picture'; f.title = c.n; f.referrerPolicy = 'strict-origin-when-cross-origin';
    if (!navigator.userActivation?.hasBeenActive && !muted) forced = true;
    f.src = `https://www.youtube.com/embed/${encodeURIComponent(c.yt)}?autoplay=1&playsinline=1&controls=0&rel=0&enablejsapi=1&mute=${quiet() ? 1 : 0}&start=${a}${c.e ? '&end=' + c.e : ''}&origin=${encodeURIComponent(location.origin)}`;
    f.onload = () => f.contentWindow.postMessage('{"event":"listening"}', '*'); s.v.append(f); paint();
  }
  if (!s.st) syncPanel();
}
/* a YouTube clip goes back to its own start when it ends */
addEventListener('message', e => {
  if (e.origin !== 'https://www.youtube.com' || !active || !active.c.yt) return;
  try { const d = JSON.parse(e.data); if (d.event === 'onStateChange' && d.info === 0 || d.info?.playerState === 0) { if (prefs.auto) return step(1); yt('seekTo', active.c.s || 0, true); yt('playVideo'); } } catch {}
});
/* the browser only allows sound after a touch */
const wake = e => { if (forced && !e.target.closest?.('.snd') && !e.target.closest?.('.clip .frame')) setMuted(false); };
addEventListener('click', wake); addEventListener('keydown', wake);
document.addEventListener('visibilitychange', () => { root.classList.toggle('away', document.hidden); if (document.hidden) V.pause(); else { if (active && active.c.v && !active.classList.contains('paused')) play(); awake(); } });
let lock = null;
async function awake() { try { if (prefs.auto && !document.hidden && !lock) { lock = await navigator.wakeLock.request('screen'); lock.onrelease = () => lock = null; } else if (!prefs.auto && lock) lock.release(); } catch {} }

/* the colour of the photo flows into the whole app */
/* the sound of the place in the photo: sea, rain, wind, fire. Never under a clip */
function hum() { if (typeof Sound === 'undefined') return; const c = active && active.c, k = prefs.hum && c && c.b && !document.hidden ? PHOTO[c.g].snd || 'wind' : ''; k ? Sound.play(k) : Sound.stop(); root.classList.toggle('onq', !!(c && c.b)); }
let layer = 0, lit = '';
function ambient(c) {
  root.style.setProperty('--ac', '#d8d5cf'); if (!DESK.matches) return;
  const u = !c ? 'url(bg/tide-grey-b.webp)' : c.g ? `url(bg/${c.g}-b.webp)` : `url(${c.i})`; if (u === lit) return; lit = u; layer ^= 1;
  const L = $('#amb').children; L[layer].style.backgroundImage = u; L[layer].classList.add('on'); L[layer ^ 1].classList.remove('on');
}
function flags() {
  root.classList.toggle('nocc', !prefs.sub); root.classList.toggle('auto', prefs.auto); root.style.setProperty('--qf', (FONTS[prefs.font - 1] || FONTS[0]).id); FX.toggle(prefs.fx); root.classList.toggle('plain', !prefs.fx);
  $('#auto').hidden = !prefs.auto; const h = $('#hum'); h.innerHTML = ico(prefs.hum ? 'wave' : 'wave0'); h.classList.toggle('on', prefs.hum); $$('.ccb').forEach(ccFace); V.loop = !prefs.auto && !tale; V.playbackRate = prefs.rate;
}

/* ---------- feeds ---------- */
const shuffle = (a, r = Math.random) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
/* new posts first, a little more of what you like and follow, never the same scholar, book or photo twice in a row */
function order(pool, first) {
  const age = new Map(seen.map((id, i) => [id, i])), taste = {}; [...liked, ...saved].forEach(id => (BY[id]?.h || []).forEach(h => taste[h] = (taste[h] || 0) + 1));
  const score = c => Math.random() * 3 + (follows.includes(acc(c)) ? .8 : 0) + Math.min(1.2, (c.h || []).reduce((n, h) => n + (taste[h] || 0), 0) * .1) - (age.has(c.id) ? 100 - age.get(c.id) / 25 : 0);
  const rank = l => l.map(c => [score(c), c]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  const q = rank(pool.filter(c => c.b && c !== first)), v = rank(pool.filter(c => !c.b && c !== first)), out = first ? [first] : [], gap = (q.length - 2) / (v.length || 1);
  let p = first && first.b ? first : null, used = 0, clips = 0;
  while (q.length) {
    const big = p && (p.x || []).length > 2, ok = q.slice(0, 26);
    let i = p ? ok.findIndex(c => acc(c) !== acc(p) && c.g !== p.g && c.f !== p.f && !(big && (c.x || []).length > 2)) : 0;
    if (i < 0) i = ok.findIndex(c => c.b !== p.b && c.g !== p.g); if (i < 0) i = ok.findIndex(c => c.g !== p.g); if (i < 0) i = 0;
    p = q.splice(i, 1)[0]; out.push(p);
    used++; while (v.length && used >= 2 + clips * gap) { out.push(v.shift()); clips++; }
  }
  return out.concat(v);
}
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && !tale && e.target.parentNode === view) { activate(e.target); near(view); } }), { threshold: .6 });
function shell(c) { const s = el('section', 'card ' + (c.b ? 'quote' : 'clip') + (c.l ? ' gl' : '')); s.c = c; s.dataset.id = c.id; return s; }
function pour(f, list) { list.forEach(c => { const s = shell(c); f.append(s); io.observe(s); }); }
function start(f, list, refill, at = 0) { if (active && active.parentNode === f) stop(); [...f.children].forEach(s => io.unobserve(s)); f.replaceChildren(); f.refill = refill; pour(f, list); f.scrollTop = at * f.clientHeight; near(f); activate(f.children[at]); }
const place = f => Math.max(0, Math.min(f.children.length - 1, Math.round(f.scrollTop / (f.clientHeight || 1))));
/* only the posts around you are drawn, so it stays light */
function near(f) { const i = place(f), all = f.children; for (let k = 0; k < all.length; k++) { const d = Math.abs(k - i); if (d < 4) build(all[k]); else if (d > 9) drop(all[k]); } if (all.length - i < 6 && f.refill) pour(f, f.refill()); }
const isFeed = () => view && view.classList.contains('feed');
function step(d) { if (!isFeed()) return; const i = place(view) + d; if (i < 0 || i >= view.children.length) return; view.scrollTo({ top: i * view.clientHeight, behavior: CALM ? 'auto' : 'smooth' }); }
$('#up').onclick = () => step(-1); $('#down').onclick = () => step(1);

/* ---------- stories: a few short ones from every account, new every day ---------- */
const seeded = str => { let h = 2166136261; for (const ch of str) h = Math.imul(h ^ ch.codePointAt(0), 16777619); return () => { h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; };
const heard = k => told.d === today() && (told.k || []).includes(k);
function storyOf(k) { const mine = CARDS.filter(c => acc(c) === k), short = mine.filter(c => c.b ? !c.x : c.d < 66); return shuffle(short.length > 1 ? short : mine, seeded(today() + k)).slice(0, k === 'jibril' ? 3 : 4); }
const keys = () => { const k = Object.keys(PEOPLE); return [...k.filter(x => !heard(x)), ...k.filter(heard)]; };
function ring(k, big) { const b = el('button', 'ring' + (heard(k) ? ' old' : '')); b.type = 'button'; b.dataset.k = k; b.setAttribute('aria-label', PEOPLE[k].n); b.append(face(k, 'span')); b.onclick = e => { e.stopPropagation(); heard(k) && !big ? go('#/u/' + k) : openTale(k, b); }; return b; }
function openTale(k, from) {
  const box = $('#story'), wasFeed = active; closeSheet(); tale = { k, list: storyOf(k), i: 0, back: wasFeed }; box.hidden = false; const r = from && from.getBoundingClientRect();
  if (r && !CALM) box.animate([{ clipPath: `circle(${r.width / 2}px at ${r.left + r.width / 2}px ${r.top + r.height / 2}px)`, opacity: .6 }, { clipPath: `circle(150% at ${r.left + r.width / 2}px ${r.top + r.height / 2}px)`, opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.3,.7,.2,1)' });
  showTale(1);
}
function showTale(dir) {
  const box = $('#story'), { k, list, i } = tale, s = shell(list[i]), h = el('div', 'th'), g = el('div', 'tl'); stop(); s.st = true; box.style.setProperty('--p', 0);
  list.forEach((_, n) => g.append(el('i', n < i ? 'd' : n === i ? 'now' : ''))); g.classList.toggle('byp', !!list[i].v);
  const nm = link('', PEOPLE[k].n, '#/u/' + k); h.append(face(k), nm, button('ib', 'x', 'Close', closeTale)); box.replaceChildren(s, g, h); V.loop = false; build(s); fit(s); activate(s);
  if (list[i].b) { g.style.setProperty('--d', readTime((list[i].w || '') + ' ' + parts(list[i])[0]) + 's'); if (!list[i].x) $('.now', g).addEventListener('animationend', () => nextTale(1)); }
  if (!CALM) s.f.animate([{ transform: `translateX(${dir * 34}px) scale(.97)`, opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'ease-out' });
}
function nextTale(d, skip) {
  if (!tale) return; const { k, list } = tale; let i = tale.i + d; if (skip) i = d > 0 ? list.length : -1;
  if (i >= 0 && i < list.length) { tale.i = i; return showTale(d); }
  if (i >= list.length) { if (told.d !== today()) told = { d: today(), k: [] }; if (!told.k.includes(k)) told.k.push(k); store.set('told', told); $$(`.ring[data-k="${k}"]`).forEach(r => r.classList.add('old')); }
  const all = Object.keys(PEOPLE), at = all.indexOf(k); let n = null;
  if (d > 0) n = [...all.slice(at + 1), ...all.slice(0, at)].find(x => !heard(x)); else n = all[at - 1];
  if (!n) return d > 0 ? closeTale() : showTale(-1);
  tale.k = n; tale.list = storyOf(n); tale.i = 0; showTale(d);
}
function closeTale() { if (!tale) return; const back = tale.back; stop(); tale = null; const box = $('#story'); const done = () => { box.hidden = true; box.replaceChildren(); }; CALM ? done() : box.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.94) translateY(30px)' }], { duration: 200, easing: 'ease-in' }).onfinish = done; V.loop = !prefs.auto; if (isFeed()) activate(back && back.isConnected ? back : view.children[place(view)]); }
{
  const box = $('#story'); let x, y, t = 0;
  box.onpointerdown = e => { if (e.target.closest('a,button,.bar')) { t = 0; return; } x = e.clientX; y = e.clientY; t = performance.now(); root.classList.add('held'); if (active && active.c.v) V.pause(); };
  box.onpointerup = e => {
    root.classList.remove('held'); if (!t || !tale) return; const dx = e.clientX - x, dy = e.clientY - y, quick = performance.now() - t < 280; t = 0; if (active && active.c.v && !active.classList.contains('paused')) play();
    if (dy > 90 && dy > Math.abs(dx)) return closeTale(); if (Math.abs(dx) > 60) return nextTale(dx < 0 ? 1 : -1, true);
    if (quick && Math.hypot(dx, dy) < 12) { const b = $('.frame', box).getBoundingClientRect(); if (forced) setMuted(false); nextTale((e.clientX - b.left) / b.width < .3 ? -1 : 1); }
  };
  box.onpointercancel = () => { root.classList.remove('held'); t = 0; if (active && active.c.v) play(); };
}

/* ---------- sheets and the side panel ---------- */
function openSheet(node, tall) {
  const box = $('#sheet'), sh = el('div', 'sh' + (tall ? ' tall' : '')), grip = el('div', 'grip'); sh.append(grip, node); const veil = el('div', 'veil'); let armed = false; veil.onpointerdown = () => armed = true; veil.onclick = () => armed && closeSheet(); /* the finger that opened it does not close it */
  box.replaceChildren(veil, sh); box.hidden = false; root.classList.add('busy'); void sh.offsetWidth; box.classList.add('in');
  let y = null; grip.onpointerdown = e => { y = e.clientY; grip.setPointerCapture(e.pointerId); sh.style.transition = 'none'; }; grip.onpointermove = e => { if (y != null) sh.style.transform = `translateY(${Math.max(0, e.clientY - y)}px)`; };
  grip.onpointerup = grip.onpointercancel = e => { if (y == null) return; const d = e.clientY - y; y = null; sh.style.transition = sh.style.transform = ''; if (d > 70 || d < 4) closeSheet(); };
}
function closeSheet() { const box = $('#sheet'); if (box.hidden || !box.classList.contains('in')) return; box.classList.remove('in'); root.classList.remove('busy'); setTimeout(() => { if (!box.classList.contains('in')) { box.hidden = true; box.replaceChildren(); } }, 280); }
if (window.visualViewport) visualViewport.addEventListener('resize', () => root.style.setProperty('--kb', Math.max(0, innerHeight - visualViewport.height - visualViewport.offsetTop) + 'px'));

function jot(c) {
  const list = el('div', 'nl'), f = el('form', 'ni'), a = el('textarea'), b = button('', 'send', 'Save note', () => put());
  a.rows = 1; a.setAttribute('aria-label', 'Note'); f.append(face(acc(c), 'span'), a, b);
  const show = () => list.replaceChildren(...(notes[c.id] || []).map((n, i) => { const r = el('div', 'n'), d = new Date(n.d); r.append(txt('p', '', n.t), txt('time', '', `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`), button('', 'bin', 'Delete note', () => { notes[c.id].splice(i, 1); if (!notes[c.id].length) delete notes[c.id]; store.set('notes', notes); mark(c); show(); })); return r; }));
  const put = () => { const t = a.value.trim(); if (!t) return a.focus(); (notes[c.id] = notes[c.id] || []).push({ t, d: Date.now() }); store.set('notes', notes); a.value = ''; size(); mark(c); show(); };
  const size = () => { a.style.height = 'auto'; a.style.height = Math.min(120, a.scrollHeight) + 'px'; f.classList.toggle('has', !!a.value.trim()); };
  a.oninput = size; a.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey && !TOUCH.matches) { e.preventDefault(); put(); } if (e.key === 'Escape') a.blur(); }; f.onsubmit = e => { e.preventDefault(); put(); };
  show(); return [list, f];
}
/* where it comes from, your notes, and what is near it (or the written text of a clip) */
function detail(c) {
  const d = el('div', 'dt'), b = el('div', 'db'), [list, form] = jot(c);
  if (c.b) {
    const h = el('div', 'dh'), a = el('a', 'dc'), t = el('div'); a.href = '#/book/' + c.b; a.setAttribute('aria-label', BOOKS[c.b].t); a.append(cover(c.b));
    t.append(link('tt', BOOKS[c.b].t, '#/book/' + c.b), link('nm', BOOKS[c.b].a, '#/u/' + acc(c)), place1(c, 'sp')); if (extra(c)) t.append(txt('small', '', extra(c))); h.append(a, t); b.append(h, list);
    const pg = x => parseInt(x.p) || 0, mates = CARDS.filter(x => x.b === c.b && x !== c).sort((x, y) => Math.abs(pg(x) - pg(c)) - Math.abs(pg(y) - pg(c))).slice(0, 9); b.append(grid(mates));
  } else {
    const h = el('div', 'dh'), t = el('div'); t.append(txt('b', 'tt', c.n)); h.append(face(acc(c)), t, follow(acc(c))); b.append(h, list); const L = SUBS[c.id];
    if (L) { const s = el('div', 'script'); s.dataset.id = c.id; L.forEach((x, i) => { const p = el('button', x[4] === 1 ? 'ar' : ''); p.type = 'button'; const no = norsk(c.id, i), y = x[4] === 1 ? x[2] : prefs.sub === 'no' && no ? no : x[2]; p.append(txt('time', '', clock(x[0])), txt('span', '', y)); if (x[4] === 1) { p.lastChild.dir = 'rtl'; p.lastChild.lang = 'ar'; } else if (no && prefs.sub !== 'no' && prefs.sub !== 'en') p.append(txt('i', '', no)); p.onclick = () => { if (active && active.c === c) { V.currentTime = x[0] + .02; if (V.paused) play(); } }; s.append(p); }); b.append(s); }
  }
  d.append(b, form); return d;
}
function details(c) {
  if (tale) closeTale();
  if (WIDE.matches && isFeed()) { prefs.panel = !prefs.panel; keep(); syncPanel(); refit(); return; }
  openSheet(detail(c), true); if (active && active.k >= 0) spoken(c.id, active.k);
}
function syncPanel() {
  const on = WIDE.matches && prefs.panel && isFeed(), p = $('#panel'), was = root.classList.contains('side'); root.classList.toggle('side', on);
  if (!on || !active) { if (!on) p.replaceChildren(); p.dataset.id = ''; return was !== on; }
  if (p.dataset.id !== active.c.id) { p.dataset.id = active.c.id; p.replaceChildren(detail(active.c)); }
  return was !== on;
}

/* ---------- sharing and settings ---------- */
const address = c => location.origin + location.pathname + '#/c/' + c.id;
const written = c => c.b ? [c.w, marked(c).map(m => m.open + m.t + m.close).join(' ').replace(/\s+([”.])/g, '$1'), '', BOOKS[c.b].t, BOOKS[c.b].a, spot(c) + (extra(c) ? ' · ' + extra(c) : '')].filter((x, i) => x || i === 2).join('\n') : c.n;
const copy = async t => { try { await navigator.clipboard.writeText(t); return true; } catch { const a = el('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return ok; } };
const done = b => { const h = b.innerHTML; b.innerHTML = ico('ok'); b.classList.add('ok'); buzz(8); setTimeout(() => { b.innerHTML = h; b.classList.remove('ok'); }, 1300); };
async function asPicture(c, b) {
  const M = marked(c), K = c.c ? 1 : 0, i = (active && active.c === c && active.i || 0) - K, last = i === M.length - 1; b.classList.add('wait');
  try {
    const blob = i < 0 ? await picture({ photo: c.g, cover: c.c, title: PEOPLE[acc(c)].n, line: BOOKS[c.b].t }) : await picture({ deep: K, photo: c.g, font: fontOf(c).id, look: fontOf(c), who: i ? '' : c.w, text: M[i].t, open: M[i].open, close: M[i].close, title: last ? BOOKS[c.b].t : '', line: spot(c), extra: extra(c) });
    const file = new File([blob], `athari-ilm-${c.id}${M.length + K > 1 ? '-' + (i + 1 + K) : ''}.png`, { type: 'image/png' });
    const keepIt = () => fetchAs(URL.createObjectURL(blob), file.name);
    if (TOUCH.matches && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] }).catch(e => { if (e.name !== 'AbortError') keepIt(); }); else keepIt();
    b.classList.remove('wait'); done(b);
  } catch { b.classList.remove('wait'); }
}
function fetchAs(url, name) { const a = el('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); }
/* a download with a ring that fills up; on a phone the file goes to the share sheet, where it can be saved to the photos */
const parked = {};
async function take(b, url, name, type) {
  if (b.classList.contains('wait')) return;
  const hand = async file => {
    if (TOUCH.matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return true; if (e.name === 'NotAllowedError') { b.classList.add('ready'); return false; } fetchAs(URL.createObjectURL(file), name); } }
    else fetchAs(URL.createObjectURL(file), name); return true;
  };
  if (parked[url]) { b.classList.remove('ready'); if (await hand(parked[url])) done(b); return; }
  const h = b.innerHTML; b.classList.add('wait', 'ringed'); b.insertAdjacentHTML('beforeend', '<svg class="prog" viewBox="0 0 64 64"><circle cx="32" cy="32" r="29" pathLength="100"/></svg>');
  try {
    const r = await fetch(url); if (!r.ok) throw 0; const all = +r.headers.get('content-length') || 0, rd = r.body.getReader(), bits = []; let n = 0;
    for (;;) { const { done: end, value } = await rd.read(); if (end) break; bits.push(value); n += value.length; b.style.setProperty('--g', all ? Math.min(100, n / all * 100) : 50); }
    const file = parked[url] = new File(bits, name, { type }); b.classList.remove('wait', 'ringed'); b.innerHTML = h; if (await hand(file)) done(b);
  } catch { b.classList.remove('wait', 'ringed'); b.innerHTML = h; b.classList.add('bad'); setTimeout(() => b.classList.remove('bad'), 900); }
}
function getClip(c) {
  const g = el('div', 'og big3'), f = `athari-ilm-${c.id}`, one = (html, label, url, name) => { const b = button('op', '', label, () => take(b, url, name, 'video/mp4')); b.innerHTML = html; g.append(b); };
  if (c.sent) one(`<b class="lg">EN</b>${ico('cc')}`, 'Download with subtitles', c.v.replace('.mp4', '-en.mp4'), f + '-en.mp4'); else {
  one(`<b class="lg">EN</b>${ico('cc')}`, 'Download with English subtitles', `${FILES}${c.id}-en.mp4`, f + '-en.mp4');
  one(`<b class="lg">NO</b>${ico('cc')}`, 'Download with Norwegian subtitles', `${FILES}${c.id}-no.mp4`, f + '-no.mp4');
  }
  if (!c.m) one(ico('film'), 'Download without subtitles', c.v, f + '.mp4'); const d = el('div', 'ops'); d.append(g); openSheet(d);
}
const TOGGLES = {
  auto: b => { prefs.auto = !prefs.auto; if (prefs.auto && active && active.c.v) V.loop = false; awake(); },
  spark: () => { prefs.fx = !prefs.fx; }, pen: () => { prefs.font = (prefs.font + 1) % (FONTS.length + 1); }, hum: () => { prefs.hum = !prefs.hum; },
  cc: () => { prefs.sub = TONGUES[(TONGUES.indexOf(prefs.sub) + 1) % TONGUES.length]; }
};
const IS = { auto: () => prefs.auto, spark: () => prefs.fx, cc: () => !!prefs.sub, pen: () => prefs.font > 0, hum: () => prefs.hum };
function turn(k) {
  TOGGLES[k](); keep(); flags(); if (k === 'hum') hum();
  if (k === 'cc') { if (active && active.c.v) { active.k = -2; tick(); } if (root.classList.contains('side')) { $('#panel').dataset.id = ''; syncPanel(); } }
  if (k === 'pen') { $$('.card.quote').forEach(s => s.f && dress(s.f, s.c)); $$('.tile[data-id]').forEach(a => BY[a.dataset.id].b && dress(a, BY[a.dataset.id])); const c = active && active.c.b ? active.c : null; document.fonts.load(`30px ${c ? fontOf(c).id : (FONTS[prefs.font - 1] || FONTS[0]).id}`, 'aāḥ').then(refit); refit(); }
  if (k === 'spark' && prefs.fx && active && active.c.g) FX.start(active.bg, active.c.g);
}
function switches(list) { return list.map(([k, label]) => { const b = button('op' + (IS[k]() ? ' on' : ''), k, label, () => { turn(k); $$(`.op[data-k="${k}"]`).forEach(x => { x.classList.toggle('on', IS[k]()); if (k === 'cc') ccFace(x); }); buzz(8); }); b.dataset.k = k; if (k === 'cc') ccFace(b); return b; }); }
function options(c) {
  const d = el('div', 'ops'), g = el('div', 'og'), h = el('div', 'og'), url = address(c);
  if (navigator.share) g.append(button('op', 'share', 'Share', () => navigator.share({ text: written(c), url }).catch(() => {})));
  g.append(button('op', 'link', 'Copy link', async b => await copy(url) && done(b)));
  if (c.b) g.append(button('op', 'copy', 'Copy text', async b => await copy(written(c)) && done(b)), button('op', 'pic', 'Save as picture', b => asPicture(c, b)));
  if (c.v) g.append(button('op', 'get', 'Download', () => getClip(c)));
  if (c.b && active && active.c === c && !active.st) g.append(button('op', 'mem', 'Learn by heart', () => { closeSheet(); mem(active); }));
  h.append(...switches([['auto', 'Auto scroll'], ...(c.b ? [['pen', 'Lettering'], ['spark', 'Moving picture'], ['hum', 'Nature sound']] : [['cc', 'Subtitles']])]));
  if (c.v) { const r = button('op sp' + (prefs.rate > 1 ? ' on' : ''), '', 'Speed', b => { prefs.rate = RATES[(RATES.indexOf(prefs.rate) + 1) % RATES.length]; keep(); flags(); b.textContent = prefs.rate + '×'; b.classList.toggle('on', prefs.rate > 1); }); r.textContent = prefs.rate + '×'; h.append(r); }
  d.append(g, h); openSheet(d);
}
$('#auto').onclick = () => { turn('auto'); }; $('#hum').onclick = () => { turn('hum'); buzz(8); };

/* ---------- pages ---------- */
function tile(c, list, big, at) {
  const a = el('a', 'tile ' + (c.b ? 'g-' + c.g : 'tv' + (c.m || c.sent ? ' m' : '') + (c.l ? ' gl' : ''))); a.href = '#/c/' + c.id; a.dataset.id = c.id; if (c.b) dress(a, c); a.setAttribute('aria-label', title(c)); a.onclick = e => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); openAt(list, c.id, a, at != null ? Math.max(.05, SUBS[c.id][at][0] - .3) : 0); };
  if (c.b) { if (c.c) a.classList.add('ti'); a.append(txt('p', '', c.c || c.t.replace(/\n/g, ' '))); if (c.x) a.insertAdjacentHTML('beforeend', `<em>${ico('stack')}</em>`); if (big) { a.style.setProperty('--l', c.c ? 6 : Math.max(4, Math.min(9, Math.round(c.t.length / 17)))); const w = el('span', 'by'); w.append(face(acc(c), 'i'), txt('b', '', PEOPLE[acc(c)].n)); a.append(w); } }
  else {
    const i = el('img'); i.src = c.i; i.alt = ''; i.loading = 'lazy'; a.append(i); a.insertAdjacentHTML('beforeend', `<em>${ico('play')}${at != null ? clock(SUBS[c.id][at][0]) : c.d ? clock(c.d) : ''}</em>`); if (at != null) { a.classList.add('hit'); a.append(txt('span', 'tn', SUBS[c.id].slice(at, at + 3).filter(x => x[4] !== 1).map(x => x[2]).join(' '))); } else if (big) a.append(txt('span', 'tn', c.n));
    if (c.v && !TOUCH.matches) { let v; a.onpointerenter = () => { v = el('video'); v.src = c.v; v.muted = v.loop = v.playsInline = true; a.append(v); v.play().catch(() => {}); v.onplaying = () => v.classList.add('on'); }; a.onpointerleave = () => { if (v) { v.pause(); v.removeAttribute('src'); v.remove(); v = null; } }; }
  }
  if (liked.includes(c.id)) a.insertAdjacentHTML('beforeend', `<u>${ico('heart')}</u>`);
  return a;
}
const stagger = g => { [...g.children].slice(0, 24).forEach((x, i) => x.style.setProperty('--i', i)); return g; };
function grid(list, icon) { if (!list.length) return el('div', 'none', ico(icon || 'quote')); const g = el('div', 'grid'); g.append(...list.map(c => tile(c, list))); return stagger(g); }
function wall(list, at = {}) { if (!list.length) return el('div', 'none', ico('search')); const g = el('div', 'wall'); g.append(...list.map(c => tile(c, list, true, at[c.id]))); return stagger(g); }
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f\u064b-\u0652ʿʾ'‘’`]/g, '').toLowerCase();
const hay = c => c.hay || (c.hay = plain([c.t || '', c.w || '', c.b ? BOOKS[c.b].t + ' ' + BOOKS[c.b].a : c.n, PEOPLE[acc(c)].n, c.r || '', (c.h || []).join(' '), (SUBS[c.id] || []).map(x => x[2]).join(' '), (NORSK[c.id] || []).join(' ')].join(' ')));
/* the moment in a clip where the searched words are said */
function moment(c, s) {
  const L = SUBS[c.id]; if (!L || s.every(w => plain(c.n).includes(w))) return; const T = L.map((x, i) => plain(x[2] + ' ' + norsk(c.id, i)));
  for (let n = 1; n < 4; n++) for (let i = 0; i + n <= T.length; i++) { const j = T.slice(i, i + n).join(' '); if (s.every(w => j.includes(w))) return i; }
}
const count = (i, n) => `<span class="ct">${ico(i)}<b>${n}</b></span>`;
function person(k) { const r = el('a', 'row'), d = el('div'); r.href = '#/u/' + k; const n = CARDS.filter(c => acc(c) === k).length; d.append(txt('b', '', PEOPLE[k].n)); d.insertAdjacentHTML('beforeend', count(PEOPLE[k].b.length ? 'quote' : 'play', n)); r.append(face(k, 'span'), d, follow(k)); return r; }
function book(k) {
  const a = el('a', 'bk'), n = CARDS.filter(c => c.b === k), s = n.filter(c => seen.includes(c.id)).length, w = el('div', 'bw'); a.href = '#/book/' + k; w.append(cover(k));
  const r = reads()[k], done = r ? r.p / r.n : 0; a.append(w, txt('b', '', BOOKS[k].t), txt('span', '', BOOKS[k].a), el('i', 'pr' + (r ? ' rd' : ''), `<i style="width:${(r ? done : s / n.length) * 100}%"></i>`)); return a;
}
function rings() { const r = el('div', 'rings'); r.append(...keys().map(k => { const d = el('div', 'rg'); d.append(ring(k, true), link('', PEOPLE[k].n, '#/u/' + k)); return d; })); return r; }

let asked = '';
function discover(tag) {
  const w = el('div', 'dsc'), f = el('label', 'sf', ico('search')), q = el('input'), out = el('div'), n = {}; CARDS.forEach(c => (c.h || []).forEach(h => n[h] = (n[h] || 0) + 1));
  q.type = 'search'; q.autocomplete = 'off'; q.enterKeyHint = 'search'; q.setAttribute('aria-label', 'Search'); q.value = tag ? '' : asked; f.append(q);
  const chips = el('div', 'chips'); chips.append(...Object.keys(n).sort((a, b) => (b === tag) - (a === tag) || n[b] - n[a]).map(h => { const a = link(h === tag ? 'on' : '', '#' + h, h === tag ? '#/discover' : '#/tag/' + h); return a; }));
  const fill = () => {
    const s = plain(q.value.trim()).split(/\s+/).filter(Boolean);
    if (!s.length) return out.replaceChildren(wall(shuffle(CARDS.filter(c => !tag || (c.h || []).includes(tag)), seeded(today() + (tag || '')))));
    const hit = t => s.every(x => t.includes(x)), P = Object.keys(PEOPLE).filter(k => hit(plain(PEOPLE[k].n))), B = Object.keys(BOOKS).filter(k => hit(plain(BOOKS[k].t + ' ' + BOOKS[k].a))), L = CARDS.filter(c => hit(hay(c)));
    const o = []; if (P.length) o.push(...P.map(person)); if (B.length) { const g = el('div', 'shelf low'); g.append(...B.map(book)); o.push(g); } const at = {}; L.forEach(c => { const k = c.v ? moment(c, s) : null; if (k != null) at[c.id] = k; }); o.push(wall(L, at)); out.replaceChildren(...o);
  };
  let t; q.oninput = () => { asked = q.value; clearTimeout(t); t = setTimeout(fill, 130); }; q.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') q.blur(); };
  fill(); w.append(f, rings(), chips, out); return w;
}
const reads = () => store.get('reads', {});
/* the books you are in the middle of, the last one first */
function going() { const r = reads(); return Object.keys(r).filter(k => BOOKS[k] && r[k].p > 1 && r[k].p < r[k].n).sort((a, b) => (r[b].t || 0) - (r[a].t || 0)); }
function lockChip() { const o = typeof Library !== 'undefined' && Library.open; const b = button('ib lk' + (o ? ' on' : ''), o ? 'open' : 'lock', o ? 'Books are open on this device' : 'Unlock the books', () => o || Reader.ask?.().then(ok => ok && route(true))); return b; }
function shelf() { const g = el('div', 'shelf'); g.append(...Object.keys(BOOKS).map(book)); return stagger(g); }
function bookPage(k) {
  const L = CARDS.filter(c => c.b === k), h = el('div', 'bh'), B = BOOKS[k], s = L.filter(c => seen.includes(c.id)).length, w = el('div', 'bw'), a = el('a', 'by'); h.style.setProperty('--cv', `url(${B.c})`); w.append(cover(k)); tilt(w);
  a.href = '#/u/' + B.k; a.append(face(B.k, 'span'), txt('b', '', B.a)); const c = el('div', 'cts', (hasBook(k) && Library.pages?.(k) ? count('book', Library.pages(k)) : '') + count('quote', L.length) + count('eye', s) + count('heart', L.filter(x => liked.includes(x.id)).length));
  h.append(w, txt('h1', '', B.t), a, c, el('i', 'pr', `<i style="width:${s / (L.length || 1) * 100}%"></i>`), el('div', 'gos')); const g = $('.gos', h);
  if (hasBook(k)) g.append(button('go main', 'book', 'Read the book', () => read(k)));
  if (L.length) g.append(button('go', 'play', 'Play the quotes', () => openAt(L, (L.find(x => !seen.includes(x.id)) || L[0]).id)));
  if (hasBook(k)) g.append(button('go', 'get', 'Download the book', b => getBook(k, b))); const r = reads()[k]; if (r) $('.pr i', h).style.width = r.p / r.n * 100 + '%'; return [h, grid(L)];
}
async function getBook(k, b) {
  if (!Library.open) return read(k); if (b.classList.contains('wait')) return; const h = b.innerHTML; b.classList.add('wait', 'ringed');
  b.insertAdjacentHTML('beforeend', '<svg class="prog" viewBox="0 0 74 46"><rect x="2" y="2" width="70" height="42" rx="21" pathLength="100"/></svg>');
  try { await Library.download(k, BOOKS[k].t.replace(/[^\p{L}\p{N} ,'()-]/gu, '').trim() + '.pdf', p => b.style.setProperty('--g', p * 100)); b.classList.remove('wait', 'ringed'); b.innerHTML = h; done(b); }
  catch { b.classList.remove('wait', 'ringed'); b.innerHTML = h; b.classList.add('bad'); setTimeout(() => b.classList.remove('bad'), 900); }
}
function userPage(k) {
  const p = PEOPLE[k], L = CARDS.filter(c => acc(c) === k), h = el('div', 'uh g-' + p.g), c = el('div', 'cts', count(p.b.length ? 'quote' : 'play', L.length) + (p.b.length ? count('books', p.b.length) : '') + count('heart', L.filter(x => liked.includes(x.id)).length));
  h.append(el('div', 'ban'), ring(k, true), txt('h1', '', p.n), c, follow(k, 'wide')); const out = [h];
  if (p.b.length) { const g = el('div', 'shelf row1'); g.append(...p.b.map(book)); out.push(g); } out.push(grid(L)); return out;
}
function streak() { let n = 0; const d = new Date(); if (!days[today(d)]) d.setDate(d.getDate() - 1); while (days[today(d)]) { n++; d.setDate(d.getDate() - 1); } return n; }
function mePage(tab) {
  const h = el('div', 'mh'), pct = CARDS.filter(c => seen.includes(c.id)).length / CARDS.length, w = el('div', 'wk'), N = CARDS.filter(c => notes[c.id]);
  h.append(el('div', 'orb', `<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="54"/><circle cx="60" cy="60" r="54" pathLength="100" style="stroke-dasharray:${(pct * 100).toFixed(1)} 100"/></svg><div>${ico('flame')}<b>${streak()}</b></div>`));
  const D = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; }), top = Math.max(1, ...D.map(d => days[today(d)] || 0));
  D.forEach((d, i) => { const n = days[today(d)] || 0; w.insertAdjacentHTML('beforeend', `<div class="${i === 6 ? 'on' : ''}"><u>${n || ''}</u><i style="--h:${n / top}"></i><b>${d.getDate()}</b></div>`); });
  h.append(w); const g = el('div', 'og'); g.append(...switches([['auto', 'Auto scroll'], ['pen', 'Lettering'], ['spark', 'Moving picture'], ['hum', 'Nature sound'], ['cc', 'Subtitles']])); h.append(g);
  const G = going(), sh = el('div', 'shelf row1'); sh.append(...G.map(book));
  const T = { liked: ['heart', pick(liked)], saved: ['save', pick(saved)], notes: ['note', N], seen: ['eye', pick(seen)] }, t = el('div', 'tabs2'); if (!T[tab]) tab = 'liked';
  Object.entries(T).forEach(([k, [i, l]]) => { const a = el('a', k === tab ? 'on' : '', ico(i) + `<b>${l.length}</b>`); a.href = '#/me/' + k; a.setAttribute('aria-label', k); t.append(a); });
  let body = grid(T[tab][1], T[tab][0]);
  if (tab === 'notes' && N.length) { body = el('div', 'nlist'); N.forEach(c => { const r = el('div', 'nr'), x = el('div'); (notes[c.id] || []).forEach(n => x.append(txt('p', '', n.t))); x.append(txt('span', '', title(c) + (c.b ? ' · ' + spot(c) : ''))); r.append(tile(c, N), x); body.append(r); }); }
  if (Account.on) h.prepend(accountCard());
  return G.length ? [h, sh, t, body] : [h, t, body];
}
function tilt(w) { if (TOUCH.matches || CALM) return; w.onpointermove = e => { const b = w.getBoundingClientRect(); w.style.setProperty('--rx', ((e.clientX - b.left) / b.width - .5) * 26 + 'deg'); w.style.setProperty('--ry', ((e.clientY - b.top) / b.height - .5) * -20 + 'deg'); }; w.onpointerleave = () => { w.style.removeProperty('--rx'); w.style.removeProperty('--ry'); }; }

/* ---------- moving around ---------- */
let view = null, ctx = null, shown = null, trail = [], pos = {}, backing = false;
const pick = ids => ids.map(i => BY[i]).filter(Boolean);
const go = h => { if (location.hash !== h) location.hash = h; else route(); };
function openAt(list, id, node, from = 0) {
  ctx = { list: [...list], id, t: from }; closeSheet(); const jump = () => { location.hash = '#/v/' + id; route(); };
  if (!node || !document.startViewTransition || CALM || document.hidden) return jump();
  node.style.viewTransitionName = 'hero'; const t = document.startViewTransition(() => { node.style.viewTransitionName = ''; jump(); if (active) active.f.style.viewTransitionName = 'hero'; }); const f = () => { if (active && active.f) active.f.style.viewTransitionName = ''; $$('.frame').forEach(x => x.style.viewTransitionName = ''); }; t.finished.then(f, f); t.ready.catch(() => {});
}
function show(v) {
  if (view !== v && !tale) stop(); view = v;
  ['home', 'fol', 'clips', 'list', 'page'].forEach(id => $('#' + id).hidden = $('#' + id) !== v);
  root.classList.toggle('paged', v.id === 'page'); $('#step').classList.toggle('off', v.id === 'page');
}
/* the reader lies over the page or post that is open; closing it leaves you exactly there */
let under = null;
const read = (b, p) => go(`#/read/${b}` + (p ? '/' + p : ''));
function openBook(b, p) {
  stop(); const marks = CARDS.filter(c => c.b === b && c.pg).map(c => c.pg);
  Reader.open(b, { page: p || undefined, title: BOOKS[b].t, marks, at: reads()[b]?.p, onpage: (n, all) => { const r = reads(); r[b] = { p: n, n: all, t: Date.now() }; store.set('reads', r); }, onclose: () => under && goBack() });
}
async function unlock(code) {
  const ok = await Library.unlock(code); history.replaceState(null, '', '#/books'); shown = null; route(); if (ok) { const s = el('div', 'opened', ico('open')); document.body.append(s); buzz([12, 40, 18]); setTimeout(() => s.remove(), 1900); }
}
function route(again) {
  const h = location.hash; if (h === shown && again !== true) return;
  const [, R = '', RB, RP] = h.split('/');
  if (R === 'read' && BOOKS[RB] && hasBook(RB)) {
    if (!view) { shown = '#/books'; show($('#page')); $('#page').className = 'page p-books'; $('#page').replaceChildren(shelf()); $('#nav [data-v=books]').classList.add('on'); }
    closeSheet(); if (tale) closeTale(); backing = false; if (!under) under = { h: shown }; shown = h; return openBook(RB, +RP);
  }
  if (under) { const u = under; under = null; Reader.close(); if (h === u.h) { shown = h; backing = false; if (isFeed()) activate(view.children[place(view)]); else if (h.startsWith('#/book') || h.startsWith('#/me')) { shown = null; backing = true; route(); } return; } shown = u.h; }
  if (R === 'unlock' && RB && typeof Library !== 'undefined') { unlock(decodeURIComponent(RB)); return; }
  if (shown != null) { if (view && view.id === 'page') pos[shown] = view.scrollTop; if (!backing) trail.push(shown); }
  const wasBack = backing; backing = false; shown = h; closeSheet(); if (tale) closeTale();
  const [, a = '', b, c] = h.split('/').map(x => { try { return decodeURIComponent(x); } catch { return x; } });
  const tab = { '': 'home', c: 'home', tag: 'discover', book: 'books', u: 'discover', saved: 'me', liked: 'me', send: 'me', inbox: 'me', account: 'me', signup: 'me', signin: 'me' }[a] ?? a;
  if (tab !== 'v') $$('#nav a, #tabs a').forEach(x => x.classList.toggle('on', x.dataset.v === tab));
  $('#back').hidden = !['book', 'u', 'tag', 'v', 'send', 'inbox', 'account', 'signup', 'signin'].includes(a) && !((a === 'saved' || a === 'liked') && b);
  root.classList.toggle('deep', !$('#back').hidden);
  const page = (...n) => { show($('#page')); const p = $('#page'); p.className = 'page p-' + (a || 'x'); p.replaceChildren(...n); p.scrollTop = wasBack ? pos[h] || 0 : 0; p.classList.toggle('still', wasBack); ambient(null); syncPanel(); };
  const from = (list, id) => { const f = $('#list'); show(f); syncPanel(); start(f, list, null, Math.max(0, list.findIndex(x => x.id === id))); };
  if (a === 'discover' || a === 'tag') { page(discover(a === 'tag' ? b : '')); return; }
  if (a === 'books') return page(...(typeof Library !== 'undefined' && Library.ok ? [lockChip()] : []), shelf());
  if (a === 'book' && BOOKS[b]) { const l = CARDS.filter(x => x.b === b); return c ? from(l, c) : page(...bookPage(b)); }
  if (a === 'u' && PEOPLE[b]) return page(...userPage(b));
  if (a === 'saved' || a === 'liked') { const l = pick(a === 'saved' ? saved : liked); return b && l.length ? from(l, b) : page(...mePage(a)); }
  if (['signup', 'signin', 'account', 'send', 'inbox'].includes(a) && Account.on) return page(accountPages(a));
  if (a === 'me') return page(...mePage(b));
  if (a === 'v' && ctx && ctx.list.some(x => x.id === b)) return from(ctx.list, b);
  if (a === 'following') {
    if (!follows.length) { const d = el('div', 'folk'); d.append(...Object.keys(PEOPLE).map(person)); return page(d); }
    const f = $('#fol'), mine = () => CARDS.filter(x => follows.includes(acc(x))), key = follows.join(); show(f); syncPanel(); if (f.key !== key || !f.children.length) { f.key = key; start(f, order(mine()), () => order(mine())); } else resume(f); return;
  }
  if (a === 'clips') { const f = $('#clips'), v = () => CARDS.filter(x => !x.b); show(f); syncPanel(); f.children.length ? resume(f) : start(f, order(v()), () => order(v())); return; }
  const f = $('#home'), first = (a === 'c' || a === 'v') && BY[b]; show(f); syncPanel();
  !f.children.length || first ? start(f, order(CARDS, first), () => order(CARDS)) : resume(f);
}
function resume(f) { $$('.card', f).forEach(s => { if (!s.f) return; fit(s); if (s.sl) { s.mv = performance.now(); s.sl.scrollLeft = s.i * s.sl.clientWidth; } }); near(f); activate(f.children[place(f)]); }
const goBack = () => { if (under) { const h = under.h; backing = true; location.hash = h || '#/'; return; } const p = trail.pop(); backing = true; if (p == null || p === shown) { location.hash = '#/'; } else location.hash = p || '#/'; if (location.hash === shown) backing = false; };
$('#back').onclick = goBack;
/* pressing the page you are on takes you to the top, and the feed brings new posts */
$('#nav').onclick = $('#tabs').onclick = e => { const a = e.target.closest('a'); if (!a || a.getAttribute('href') !== (location.hash || '#/')) return; e.preventDefault(); if (isFeed()) { const i = a.querySelector('svg'); if (i && !CALM) i.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 700, easing: 'ease-in-out' }); start(view, view.refill ? view.refill() : [...view.children].map(s => s.c), view.refill); } else view.scrollTo({ top: 0, behavior: 'smooth' }); };
$('#mark').onclick = e => { if ((location.hash || '#/') === '#/') { e.preventDefault(); $('#nav [data-v=home]').click(); } };
addEventListener('hashchange', () => route());
function refit() { if (!isFeed()) return; $$('.card', view).forEach(s => { if (s.f) { fit(s); if (s.sl) { s.mv = performance.now(); s.sl.scrollLeft = s.i * s.sl.clientWidth; } } }); if (active && active.parentNode === view) view.scrollTop = active.offsetTop; if (active && active.c.g) FX.start(active.bg, active.c.g); if (tale && active) fit(active); }
let rz; addEventListener('resize', () => { if (document.activeElement?.matches('textarea,input') && TOUCH.matches) return; clearTimeout(rz); rz = setTimeout(() => { syncPanel(); refit(); }, 120); });

addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || under || e.target.matches?.('input,textarea')) return;
  const k = e.key, on = active && isFeed() && !tale, stopIt = () => e.preventDefault();
  if (k === 'Escape') { if (!$('#sheet').hidden) return closeSheet(); if (tale) return closeTale(); if (!$('#back').hidden) return goBack(); return; }
  if (tale) { if (k === 'ArrowRight' || k === ' ' || k === 'ArrowDown') { stopIt(); nextTale(1); } if (k === 'ArrowLeft' || k === 'ArrowUp') { stopIt(); nextTale(-1); } return; }
  if (k === '/') { stopIt(); go('#/discover'); setTimeout(() => $('.sf input')?.focus(), 60); return; }
  if (!on) return;
  if (k === 'ArrowDown' || k === 'PageDown' || k === 'j') { stopIt(); step(1); } else if (k === 'ArrowUp' || k === 'PageUp' || k === 'k') { stopIt(); step(-1); }
  else if (k === 'ArrowRight' || k === 'ArrowLeft') { stopIt(); const d = k === 'ArrowRight' ? 1 : -1; if (active.sls && active.sls.length > 1) slide(active, d, true); else if (active.c.v && V.duration) V.currentTime = Math.max(0, Math.min(V.duration - .2, V.currentTime + d * 5)); }
  else if (k === ' ' && !e.target.closest('button,a')) { stopIt(); tap(active, .5); }
  else if (k === 'l') { like(active.c); if (liked.includes(active.c.id)) burst(active.f, active.f.clientWidth / 2, active.f.clientHeight / 2); }
  else if (k === 's') save(active.c); else if (k === 'm') setMuted(!quiet()); else if (k === 'c') turn('cc'); else if (k === 'n') details(active.c); else if (k === 'h') turn('hum'); else if (k === 'b' && active.c.pg && hasBook(active.c.b)) read(active.c.b, active.c.pg); else if (k === 'a') turn('auto');
});

/* ---------- begin ---------- */
(async () => {
  const t0 = performance.now(); flags();
  const d = await (await fetch('cards.json?v=7')).json();
  FONTS = d.fonts || FONTS; flags(); BOOKS = d.books; PEOPLE = d.people; CARDS = d.cards; CARDS.forEach(c => BY[c.id] = c);
  $('#side').append(...Object.keys(PEOPLE).map(k => ring(k)));
  const x = await fetch('sent/cards.json').then(r => r.json()).catch(() => null);   // clips that people sent in and the owner chose
  if (x && x.cards) { Object.entries(x.people || {}).forEach(([k, p]) => PEOPLE[k] ||= p); x.cards.forEach(c => { if (PEOPLE[c.k] && !BY[c.id]) CARDS.push(BY[c.id] = c); }); }
  await Account.start(() => { if (location.hash.startsWith('#/me')) route(true); });
  Promise.all(['subs.json?v=7', 'subs-no.json?v=7'].map(f => fetch(f).then(r => r.json()).catch(() => ({})))).then(([s, n]) => { SUBS = { ...s, ...(x && x.subs) }; NORSK = { ...n, ...(x && x.no) }; if (active && active.c.v) { active.k = -2; tick(); if (root.classList.contains('side')) { $('#panel').dataset.id = ''; syncPanel(); } } });
  const lib = typeof Library === 'undefined' ? null : Library.load().then(() => Library.ok = true).catch(() => {});
  await Promise.race([Promise.all([lib, ...['30px Pen', '30px Naskh', '15px Ui', '600 15px Ui'].map(f => document.fonts.load(f, 'aāḥﷺ'))]), new Promise(r => setTimeout(r, 2500))]);
  route(true);
  setTimeout(() => { const s = $('#splash'); s.classList.add('out'); setTimeout(() => s.remove(), 700); }, Math.max(0, (CALM ? 300 : 1250) - (performance.now() - t0)));
  if (prefs.hint < 3 && !DESK.matches && isFeed()) { prefs.hint++; keep(); const h = el('div', 'swipe', ico('up') + ico('up')); $('#views').append(h); view.addEventListener('scroll', () => h.remove(), { once: true }); setTimeout(() => h.remove(), 9000); }
})();
