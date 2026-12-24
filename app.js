/* athari ilm. All the content lives in cards.json. */
const $ = s => document.querySelector(s);
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
const txt = (t, c, s) => { const e = el(t, c); e.textContent = s; return e; };
const ico = n => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;
const store = {
  get(k) { try { const v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v) ? v : []; } catch { return []; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
let BOOKS = {}, CARDS = [], BY = {}, liked = store.get('liked'), saved = store.get('saved'), seen = store.get('seen');

/* ---------- card ---------- */
const src = c => c.b ? [BOOKS[c.b].t, BOOKS[c.b].a] : [c.n, ''];
const where = c => c.b ? `p. ${c.p}` + (c.r ? ` · ${c.r}` : '') : '';

function avatar(c, tag) {
  const a = el(tag || 'a', 'av', ico(c.b ? 'book' : 'clip'));
  a.style.setProperty('--h', c.b ? BOOKS[c.b].h : 150);
  if (!tag) { a.href = c.b ? '#/book/' + c.b : '#/clips'; a.setAttribute('aria-label', src(c)[0]); }
  return a;
}
function mark(c) {
  document.querySelectorAll(`.card[data-id="${c.id}"]`).forEach(s => {
    s.querySelector('.like').classList.toggle('on', liked.includes(c.id));
    s.querySelector('.save').classList.toggle('on', saved.includes(c.id));
  });
}
const toggle = (list, id) => list.includes(id) ? list.filter(x => x !== id) : [id, ...list];
const like = (c, only) => { if (!(only && liked.includes(c.id))) liked = toggle(liked, c.id); store.set('liked', liked); mark(c); };
const save = c => { saved = toggle(saved, c.id); store.set('saved', saved); mark(c); };

async function share(c, b) {
  const url = location.origin + location.pathname + '#/c/' + c.id;
  const text = c.b ? [c.w, c.t, '', src(c).join(', ') + ', ' + where(c)].filter((x, i) => x || i === 2).join('\n') : c.n;
  try {
    if (navigator.share && matchMedia('(pointer:coarse)').matches) return await navigator.share({ text, url });
    await navigator.clipboard.writeText(text + '\n' + url);
    b.innerHTML = ico('ok'); setTimeout(() => b.innerHTML = ico('share'), 1400);
  } catch {}
}

function card(c) {
  const s = el('section', 'card'); s.dataset.id = c.id; s.c = c;
  if (c.b) {
    s.append(el('div', 'bg'), el('div', 'shade'));
    const q = el('div', 'q'), d = el('div');
    if (c.w) d.append(txt('span', 'w', c.w));
    d.append(document.createTextNode(c.t)); q.append(d); s.append(q);
  } else {
    const v = el('div', 'vid' + (c.yt ? ' yt' : ''));
    if (c.i) { const i = el('img'); i.src = c.i; i.alt = ''; i.loading = 'lazy'; v.append(i); }
    s.append(v, el('div', 'big', ico('play')));
  }
  const cap = el('div', 'cap'), [t, a] = src(c);
  if (c.b) { const l = txt('a', '', t); l.href = '#/book/' + c.b; cap.append(l, txt('span', '', a), txt('span', '', where(c))); }
  else cap.append(txt('b', '', t));
  s.append(cap);

  const r = el('div', 'rail');
  const btn = (cls, i, label, fn) => { const b = el('button', cls, ico(i)); b.setAttribute('aria-label', label); b.onclick = e => { e.stopPropagation(); fn(b); }; r.append(b); return b; };
  if (!c.b) btn('snd', muted ? 'mut' : 'snd', 'Sound', () => setMuted(!isMuted()));
  r.append(avatar(c));
  btn('like' + (liked.includes(c.id) ? ' on' : ''), 'heart', 'Like', () => like(c));
  btn('save' + (saved.includes(c.id) ? ' on' : ''), 'save', 'Save', () => save(c));
  btn('', 'share', 'Share', b => share(c, b));
  s.append(r);

  if (c.v) {
    const bar = el('div', 'bar', '<i></i>'); s.append(bar);
    const to = e => { const b = bar.getBoundingClientRect(); if (V.duration) V.currentTime = Math.min(.999, Math.max(0, (e.clientX - b.left) / b.width)) * V.duration; };
    bar.onpointerdown = e => { bar.setPointerCapture(e.pointerId); bar.classList.add('drag'); to(e); };
    bar.onpointermove = e => bar.classList.contains('drag') && to(e);
    bar.onpointerup = bar.onpointercancel = () => bar.classList.remove('drag');
    bar.onclick = e => e.stopPropagation();
  }

  /* one tap plays or pauses a clip, two taps like */
  let last = 0, timer;
  s.onclick = e => {
    if (e.target.closest('a,button')) return;
    const now = Date.now();
    if (now - last < 300) {
      clearTimeout(timer); last = 0; like(c, true);
      const b = el('div', 'burst', ico('heart')), o = s.getBoundingClientRect();
      b.style.left = e.clientX - o.left + 'px'; b.style.top = e.clientY - o.top + 'px';
      s.append(b); setTimeout(() => b.remove(), 850);
    } else { last = now; if (!c.b) timer = setTimeout(() => tapClip(s), 300); }
  };
  return s;
}

/* biggest lettering that still fits */
function fit(s) {
  const q = s.querySelector('.q'); if (!q || !s.clientHeight) return;
  const d = q.firstChild, ok = z => { d.style.fontSize = z + 'px'; return d.offsetHeight <= q.clientHeight && d.scrollWidth <= q.clientWidth + 1; };
  const go = (max, min) => { for (let z = max; z >= min; z--) if (ok(z)) return true; return false; };
  q.classList.remove('low');
  if (go(Math.min(38, s.clientWidth * .092), 21)) return;
  q.classList.add('low');
  q.style.setProperty('--room', s.querySelector('.cap').offsetHeight + 26 + 'px');
  go(24, 12);
}

/* ---------- playing ---------- */
const V = el('video'); V.loop = V.playsInline = true; V.preload = 'auto'; V.setAttribute('playsinline', '');
let muted = false, forced = false, active = null;
const isMuted = () => muted || forced;
function paint() {
  document.querySelectorAll('.snd').forEach(b => { b.innerHTML = ico(isMuted() ? 'mut' : 'snd'); b.classList.toggle('hint', forced); });
}
function yt(fn, ...args) { const f = active && active.querySelector('iframe'); if (f) f.contentWindow.postMessage(JSON.stringify({ event: 'command', func: fn, args }), '*'); }
function setMuted(m) { muted = m; forced = false; V.muted = m; yt(m ? 'mute' : 'unMute'); if (!m && active && active.c.v && V.paused) play(); paint(); }
async function play() {
  if (active) active.classList.remove('paused');
  V.muted = isMuted();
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
V.ontimeupdate = () => active && active.c.v && active.style.setProperty('--p', V.duration ? V.currentTime / V.duration : 0);

function stop() {
  if (!active) return;
  active.classList.remove('on', 'paused');
  if (active.c.v) { V.pause(); V.remove(); }
  const f = active.querySelector('iframe'); if (f) f.remove();
  active = null;
}
function activate(s) {
  if (s === active) return; stop(); if (!s) return;
  active = s; s.classList.add('on'); const c = s.c;
  seen = [c.id, ...seen.filter(x => x !== c.id)].slice(0, 2000); store.set('seen', seen);
  if (c.v) { V.src = c.v; s.style.setProperty('--p', 0); s.querySelector('.vid').append(V); play(); }
  if (c.yt) {
    const f = el('iframe'), a = c.s || 0;
    f.allow = 'autoplay; encrypted-media; picture-in-picture'; f.title = c.n; f.referrerPolicy = 'strict-origin-when-cross-origin';
    if (!navigator.userActivation?.hasBeenActive && !muted) forced = true;
    f.src = `https://www.youtube.com/embed/${encodeURIComponent(c.yt)}?autoplay=1&playsinline=1&controls=0&rel=0&enablejsapi=1&mute=${isMuted() ? 1 : 0}&start=${a}${c.e ? '&end=' + c.e : ''}&origin=${encodeURIComponent(location.origin)}`;
    f.onload = () => f.contentWindow.postMessage('{"event":"listening"}', '*');
    s.querySelector('.vid').append(f); paint();
  }
}
/* a YouTube clip goes back to its own start when it ends */
addEventListener('message', e => {
  if (e.origin !== 'https://www.youtube.com' || !active || !active.c.yt) return;
  try { const d = JSON.parse(e.data); if (d.event === 'onStateChange' && d.info === 0 || d.info?.playerState === 0) { yt('seekTo', active.c.s || 0, true); yt('playVideo'); } } catch {}
});
/* the browser only allows sound after a touch */
const wake = e => { if (forced && !e.target.closest?.('.snd') && !e.target.closest?.('.vid,.big')) setMuted(false); };
addEventListener('click', wake); addEventListener('keydown', wake);
document.addEventListener('visibilitychange', () => { if (!active || !active.c.v) return; if (document.hidden) V.pause(); else if (!active.classList.contains('paused')) play(); });

/* ---------- feeds ---------- */
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
function order(first) {
  const age = {}; seen.forEach((id, i) => age[id] = i + 1);
  const fresh = l => [...shuffle(l.filter(c => !age[c.id])), ...l.filter(c => age[c.id]).sort((a, b) => age[b.id] - age[a.id])];
  const q = fresh(CARDS.filter(c => c.b)), v = fresh(CARDS.filter(c => !c.b)), out = [];
  if (first) out.push(first);
  let prev = first && first.b;
  while (q.length) {
    let i = q.slice(0, 12).findIndex(c => c.b !== prev); if (i < 0) i = 0;
    const c = q.splice(i, 1)[0]; if (c === first) continue;
    prev = c.b; out.push(c);
    if (out.length % 6 === 3 && v.length) { const x = v.shift(); if (x !== first) out.push(x); }
  }
  return out.concat(v.filter(x => x !== first));
}
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && e.target.closest('.feed') === view) { activate(e.target); more(view); } }), { threshold: .6 });
function add(f, list) { list.forEach(c => { const s = card(c); f.append(s); io.observe(s); fit(s); }); }
function start(f, queue, refill) { f.querySelectorAll('.card').forEach(s => io.unobserve(s)); f.replaceChildren(); f.scrollTop = 0; f.queue = queue; f.refill = refill; more(f); }
function more(f) {
  const left = (f.scrollHeight - f.scrollTop) / (f.clientHeight || 1);
  if (left > 5) return;
  if (!f.queue.length && f.refill) f.queue = f.refill();
  if (f.queue.length) add(f, f.queue.splice(0, 8));
}
const current = f => f.children[Math.round(f.scrollTop / f.clientHeight)];
function step(d) { if (view && view.classList.contains('feed')) view.scrollBy({ top: d * view.clientHeight, behavior: 'smooth' }); }
$('#up').onclick = () => step(-1); $('#down').onclick = () => step(1);
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key, on = !!(active && view && view.classList.contains('feed'));
  if (k === 'ArrowDown' || k === 'PageDown') { if (on) { e.preventDefault(); step(1); } }
  else if (k === 'ArrowUp' || k === 'PageUp') { if (on) { e.preventDefault(); step(-1); } }
  else if (k === ' ' && on && !e.target.closest('button,a')) { e.preventDefault(); if (!active.c.b) tapClip(active); }
  else if (k === 'l' && on) like(active.c);
  else if (k === 's' && on) save(active.c);
  else if (k === 'm' && on) setMuted(!isMuted());
});

/* ---------- pages ---------- */
function tile(c, base) {
  const a = el('a', 'tile'); a.href = base + '/' + c.id; a.setAttribute('aria-label', src(c)[0]);
  if (c.b) a.append(txt('p', '', c.t)); else { if (c.i) { const i = el('img'); i.src = c.i; i.alt = ''; i.loading = 'lazy'; a.append(i); } a.insertAdjacentHTML('beforeend', ico('play')); }
  return a;
}
function grid(list, base, icon) {
  if (!list.length) return el('div', 'none', ico(icon));
  const g = el('div', 'grid'); g.append(...list.map(c => tile(c, base))); return g;
}
function books() {
  return Object.keys(BOOKS).map(k => {
    const n = CARDS.filter(c => c.b === k).length, r = el('a', 'row'), d = el('div');
    r.href = '#/book/' + k; d.append(txt('b', '', BOOKS[k].t), txt('span', '', BOOKS[k].a));
    r.append(avatar({ b: k }, 'i'), d, txt('em', '', n)); return r;
  });
}
function head(k) { const h = el('div', 'head'); h.append(avatar({ b: k }, 'i'), txt('b', '', BOOKS[k].t), txt('span', '', BOOKS[k].a)); return h; }

/* ---------- moving around ---------- */
let view = null;
function show(v) {
  if (view !== v) stop();
  view = v;
  ['home', 'clips', 'list', 'page'].forEach(id => $('#' + id).hidden = $('#' + id) !== v);
  $('#step').classList.toggle('off', !v.classList.contains('feed'));
  $('#top').classList.toggle('solid', v.id === 'page');
}
const pick = ids => ids.map(i => BY[i]).filter(Boolean);
function route() {
  const [, a = '', b, c] = location.hash.split('/').map(decodeURIComponent);
  const deep = a === 'book' || ((a === 'saved' || a === 'liked') && b);
  document.querySelectorAll('#nav a').forEach(x => x.classList.toggle('on', x.dataset.v === ({ '': 'home', c: 'home', book: 'books' }[a] ?? a)));
  $('#back').hidden = !deep;
  const page = (...n) => { show($('#page')); $('#page').replaceChildren(...n); $('#page').scrollTop = 0; };
  const from = (list, id) => { const f = $('#list'); show(f); const i = Math.max(0, list.findIndex(x => x.id === id)); start(f, [...list]); while (f.children.length <= i && f.queue.length) add(f, f.queue.splice(0, 8)); f.scrollTop = i * f.clientHeight; activate(f.children[i]); };
  if (a === 'books') return page(...books());
  if (a === 'book' && BOOKS[b]) { const l = CARDS.filter(x => x.b === b); return c ? from(l, c) : page(head(b), grid(l, '#/book/' + b, 'book')); }
  if (a === 'saved' || a === 'liked') { const l = pick(a === 'saved' ? saved : liked); return b && l.length ? from(l, b) : page(grid(l, '#/' + a, a === 'saved' ? 'save' : 'heart')); }
  const f = a === 'clips' ? $('#clips') : $('#home'), first = a === 'c' && BY[b];
  show(f);
  if (f.id === 'clips') { if (!f.children.length) start(f, CARDS.filter(x => !x.b), () => shuffle(CARDS.filter(x => !x.b))); }
  else if (!f.children.length || first) start(f, order(first), () => order());
  f.querySelectorAll('.card').forEach(fit);
  activate(current(f));
}
$('#back').onclick = () => { const p = location.hash.split('/'); location.hash = p[1] === 'book' ? (p[3] ? '#/book/' + p[2] : '#/books') : '#/' + p[1]; };
document.querySelector('#nav').onclick = e => { const a = e.target.closest('a'); if (a && a.getAttribute('href') === (location.hash || '#/')) { e.preventDefault(); if (view.id === 'home') { start(view, order(), () => order()); activate(current(view)); } else view.scrollTo({ top: 0, behavior: 'smooth' }); } };
addEventListener('hashchange', route);
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (!view || !view.classList.contains('feed')) return; view.querySelectorAll('.card').forEach(fit); if (active) view.scrollTop = active.offsetTop; }, 120); });

(async () => {
  const d = await (await fetch('cards.json', { cache: 'no-cache' })).json();
  BOOKS = d.books; CARDS = d.cards; CARDS.forEach(c => BY[c.id] = c);
  await Promise.race([Promise.all(['30px Pen', '30px Naskh', '15px Ui', '600 15px Ui'].map(f => document.fonts.load(f, 'aāḥﷺ'))), new Promise(r => setTimeout(r, 2500))]);
  route();
})();
