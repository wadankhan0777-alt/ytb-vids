/* The library. Every book is stored sealed, cut into pieces (see seal.py). The passcode opens them on this device only.
   Library: load() has(id) open pages(id) unlock(code) download(id, file name, progress)
   Reader:  open(id, {page, title, marks, onpage, onclose}) close() isOpen ask() */
const Library = (() => {
  const FILES = new URL(window.LIBRARY || 'https://raw.githubusercontent.com/wadankhan0777-alt/ytb-vids/downloads/library/', location.href).href;
  const un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), words = s => s.normalize('NFKC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).join('-'), enc = new TextEncoder();
  let ix = null, key = null; const maps = {}, kept = new Map();
  const box = (n, tag, data) => crypto.subtle.decrypt({ name: 'AES-GCM', iv: n, additionalData: enc.encode('athari-library|1|' + tag) }, key, data);
  async function use(raw) {
    const k = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un(ix.check.n), additionalData: enc.encode('athari-library|1|check') }, k, un(ix.check.c)); key = k; api.open = true;
  }
  const count = id => Math.ceil(ix.books[id].size / ix.piece);
  const nonce = (id, i) => { const n = new Uint8Array(12); n.set(un(ix.books[id].n)); new DataView(n.buffer).setUint32(8, i); return n; };
  /* one sealed piece of a book (its own small file), kept on the device after the first time */
  async function bytes(id, name, size) {
const at = `${FILES}${id}/${name}.bin`, tag = `${at}?${encodeURIComponent(ix.books[id].n)}`; let c = null;
    try { c = await caches.open('books'); const r = await c.match(tag); if (r) return r.arrayBuffer(); } catch {}
    for (let go = 0; ; go++) try {
      const r = await fetch(at); if (!r.ok) throw Error(r.status);
      const d = await r.arrayBuffer(); if (d.byteLength !== size) throw Error('short');
      try { await c?.put(tag, new Response(d.slice(0))); } catch {} return d;
    } catch (e) { if (go > 2) throw e; await new Promise(f => setTimeout(f, 700 * 2 ** go)); }
  }
  function piece(id, i) {
    const k = id + i; if (kept.has(k)) { const v = kept.get(k); kept.delete(k); kept.set(k, v); return v; }
    const B = ix.books[id], P = ix.piece, size = Math.min(P, B.size - i * P) + 16;
    const v = bytes(id, i, size).then(d => box(nonce(id, i), `${id}|${i}|${count(id)}`, d)).then(d => new Uint8Array(d));
    kept.set(k, v); v.catch(() => kept.delete(k)); while (kept.size > 24) kept.delete(kept.keys().next().value); return v;
  }
  function map(id) {
    return maps[id] ||= bytes(id, 'map', ix.books[id].map).then(d => box(nonce(id, 0xffffffff), `${id}|map|${count(id)}`, d)).then(d => {
      const n = new DataView(d).getUint32(0), m = JSON.parse(new TextDecoder().decode(new Uint8Array(d, 4, n))); m.first = new Uint8Array(d, 4 + n, m.head); m.tail = new Uint8Array(d, 4 + n + m.head); return m;
    }).catch(e => { delete maps[id]; throw e; });
  }
  const api = {
    open: false,
    async load() {
      const r = await fetch('library/index.json?v=8'); if (!r.ok) throw Error(r.status); ix = await r.json();
      const s = localStorage.getItem('library'); if (s && crypto.subtle) try { await use(un(s)); } catch { localStorage.removeItem('library'); }
    },
    has: id => !!(ix && ix.books[id]), size: id => ix.books[id].size, pages: id => ix && ix.books[id] ? ix.books[id].pages : 0, map, piece,
    async unlock(code) {
      try {
        if (!ix) await api.load();
        const raw = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: un(ix.salt), iterations: ix.rounds }, await crypto.subtle.importKey('raw', enc.encode(words(code)), 'PBKDF2', false, ['deriveBits']), 256);
        await use(raw); try { localStorage.setItem('library', btoa(String.fromCharCode(...new Uint8Array(raw)))); } catch {} return true;
      } catch { return false; }
    },
    async download(id, name, tell = () => {}) {
      const n = count(id), out = Array(n); let next = 0, done = 0;
      await Promise.all([0, 1, 2].map(async () => { while (next < n) { const i = next++; out[i] = new Blob([await piece(id, i)]); kept.delete(id + i); tell(++done / n); } }));
      const f = new File(out, name, { type: 'application/pdf' });
      if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) try { return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
    }
  };
  return api;
})();

const Reader = (() => {
  const E = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h) e.innerHTML = h; return e; }, icon = n => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const B = (c, i, l, f) => { const b = E('button', c, icon(i)); b.type = 'button'; b.ariaLabel = b.title = l; b.onclick = f; return b; };
  let lib = null, R = null;
  const engine = () => lib ||= import(new URL('pdf/pdf.min.js', document.baseURI).href).then(m => { m.GlobalWorkerOptions.workerSrc = new URL('pdf/pdf.worker.min.js', document.baseURI).href; return m; }).catch(e => { lib = null; throw e; });

  /* asks for the passcode; gives true when the books are open */
  function ask() {
    if (Library.open) return Promise.resolve(true);
    return new Promise(end => {
      const d = E('div', 'ask'), f = E('form', '', icon('lock')), i = E('input'), b = B('', 'right', 'Open', null); b.type = 'submit'; i.type = 'text'; i.autocomplete = 'off'; i.autocapitalize = 'none'; i.spellcheck = false; i.ariaLabel = 'Passcode'; i.placeholder = '•  •  •  •  •';
      const over = ok => { removeEventListener('keydown', k, true); d.remove(); end(ok); }, k = e => { e.stopPropagation(); if (e.key === 'Escape') over(false); };
      f.append(i, b); d.append(f); document.body.append(d); i.focus(); addEventListener('keydown', k, true); d.onclick = e => { if (e.target === d) over(false); };
      f.onsubmit = async e => { e.preventDefault(); if (!i.value.trim() || f.classList.contains('wait')) return; f.classList.add('wait'); const ok = await Library.unlock(i.value); f.classList.remove('wait'); if (ok) return over(true); f.classList.remove('no'); void f.offsetWidth; f.classList.add('no'); i.select(); };
    });
  }

  function close() { if (!R) return; const r = R; R = null; api.isOpen = false; r.off(); r.box.remove(); r.task?.destroy(); }

  async function open(id, o = {}) {
    close(); const r = R = { id, zoom: 1, live: new Map(), off() {} }; api.isOpen = true;
    const box = r.box = E('div'); box.id = 'rdr'; const bar = E('header'), room = E('div', 'room'), pages = E('div', 'pages'), foot = E('footer'), name = E('b'), num = E('input'), all = E('span'), slide = E('input');
    name.textContent = o.title || ''; num.inputMode = 'numeric'; num.ariaLabel = 'Page'; slide.type = 'range'; slide.min = 1; slide.ariaLabel = 'Page'; box.classList.toggle('day', localStorage.getItem('day') === '1');
    const day = B('', 'spark', 'Light or dark page', () => localStorage.setItem('day', box.classList.toggle('day') ? 1 : 0)), size = B('', 'search', 'Larger', () => zoom(r.zoom < 1.3 ? 1.5 : r.zoom < 1.9 ? 2.2 : 1));
    bar.append(B('', 'left', 'Back', () => o.onclose ? o.onclose() : close()), name, size, day); const tick = E('div', 'ticks'), track = E('div', 'track'); track.append(tick, slide); foot.append(num, all, track); room.append(pages); box.append(bar, room, foot, E('div', 'turn')); document.body.append(box); room.tabIndex = 0; room.focus({ preventScroll: true });
    if (!Library.open && !(await ask())) { if (R === r) o.onclose ? o.onclose() : close(); return; } if (R !== r) return;
    let m, pdf;
    try {
      const L = await engine(); m = await Library.map(id); if (R !== r) return; const P = 524288, size = m.start + m.tail.length;
      class Way extends L.PDFDataRangeTransport {
        async requestDataRange(a, b) {
          try {
            const out = new Uint8Array(b - a), book = Library.size(id); let t = [];
            for (let i = Math.floor(a / P); i * P < Math.min(b, book); i++) t.push(Library.piece(id, i).then(d => { const s = i * P, x = Math.max(a, s), y = Math.min(b, s + d.length); if (y > x) out.set(d.subarray(x - s, y - s), x - a); }));
            await Promise.all(t); if (b > m.start) { const x = Math.max(a, m.start); out.set(m.tail.subarray(x - m.start, b - m.start), x - a); }
            this.onDataRange(a, out);
          } catch { if (R === r) fail(); }
        }
      }
      r.task = L.getDocument({ range: new Way(size, m.first.slice()), rangeChunkSize: 65536, disableAutoFetch: true, disableStream: true, standardFontDataUrl: new URL('pdf/fonts/', document.baseURI).href, isEvalSupported: false }); pdf = await r.task.promise; r.L = L;
    } catch (e) { console.warn(e); if (R === r) fail(); return; }
    if (R !== r) return; box.classList.add('on');
    const N = m.pages.length, S = m.pages.map((p, i) => { const e = E('div', 'pg'); e.style.aspectRatio = p[0] + '/' + p[1]; e.dataset.p = i + 1; return e; }); let now = 0, still = 0;
    pages.append(...S); all.textContent = N; slide.max = N; new Set(o.marks || []).forEach(p => { const t = E('i'); t.style.left = (p - 1) / Math.max(1, N - 1) * 100 + '%'; tick.append(t); S[p - 1]?.classList.add('mk'); });
    function fail() { box.classList.add('bad'); const b = B('again', 'auto', 'Try again', () => open(id, { ...o, page: now || o.page })); if (!box.querySelector('.again')) box.append(b); }
    async function draw(i) {
      const s = S[i], w = Math.round(s.clientWidth * Math.min(devicePixelRatio || 1, 2.5)), had = r.live.get(i); if (!w || had && had.w === w) return; const me = { w }; r.live.set(i, me); had?.job?.cancel();
      try {
        const p = await pdf.getPage(i + 1); if (r.live.get(i) !== me || R !== r) return; const v0 = p.getViewport({ scale: 1 }); let k = w / v0.width; k = Math.min(k, Math.sqrt(9e6 / (v0.width * v0.height))); const v = p.getViewport({ scale: k }), c = E('canvas'); c.width = v.width; c.height = v.height;
        me.job = p.render({ canvasContext: c.getContext('2d', { alpha: false }), viewport: v }); await me.job.promise; if (r.live.get(i) !== me || R !== r) return; s.querySelector('canvas')?.remove(); s.append(c); s.classList.add('ok'); me.p = p;
        const t = p.streamTextContent(), lay = E('div', 'textLayer'); lay.style.setProperty('--scale-factor', s.clientWidth / v0.width); const T = new L_.TextLayer({ textContentSource: t, container: lay, viewport: p.getViewport({ scale: s.clientWidth / v0.width }) }); s.querySelector('.textLayer')?.remove(); s.append(lay); await T.render();
      } catch (e) { if (e?.name !== 'RenderingCancelledException' && r.live.get(i) === me) r.live.delete(i); }
    }
    const L_ = r.L;
    function look() {
      if (R !== r) return; const y = room.scrollTop + room.clientHeight * .4; let a = 0, b = N - 1; while (a < b) { const c = (a + b + 1) >> 1; S[c].offsetTop <= y ? a = c : b = c - 1; }
      if (a + 1 !== now) { now = a + 1; if (document.activeElement !== num) num.value = now; slide.value = now; foot.style.setProperty('--n', N > 1 ? a / (N - 1) : 1); o.onpage?.(now, N); }
      clearTimeout(still); still = setTimeout(() => { for (const i of [a, a + 1, a - 1, a + 2]) if (S[i]) draw(i); for (const [i, x] of r.live) if (Math.abs(i - a) > 5) { x.job?.cancel(); r.live.delete(i); S[i].replaceChildren(); S[i].classList.remove('ok'); x.p?.cleanup(); } }, 90);
    }
    const to = (p, soft) => { p = Math.max(1, Math.min(N, Math.round(p) || 1)); room.scrollTo({ top: S[p - 1].offsetTop - 8, behavior: soft ? 'smooth' : 'instant' }); look(); };
    function zoom(z, x = .5, y = .5) { const a = (room.scrollTop + room.clientHeight * y) / room.scrollHeight; r.zoom = Math.max(1, Math.min(3, z)); pages.style.setProperty('--z', r.zoom); size.classList.toggle('on', r.zoom > 1); room.scrollTop = a * room.scrollHeight - room.clientHeight * y; room.scrollLeft = (room.scrollWidth - room.clientWidth) * x; look(); }
    r.to = to; r.set = zoom; room.onscroll = look; slide.oninput = () => { num.value = slide.value; to(+slide.value); }; num.onchange = () => { to(+num.value); num.blur(); }; num.onfocus = () => num.select();
    room.ondblclick = e => { const q = room.getBoundingClientRect(); getSelection()?.removeAllRanges(); zoom(r.zoom > 1 ? 1 : 1.9, (e.clientX - q.left) / q.width, (e.clientY - q.top) / q.height); };
    let pin = null; const gap = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    room.addEventListener('touchstart', e => { if (e.touches.length === 2) pin = { d: gap(e.touches), z: r.zoom }; }, { passive: true }); room.addEventListener('touchmove', e => { if (pin && e.touches.length === 2) { e.preventDefault(); zoom(pin.z * gap(e.touches) / pin.d); } }, { passive: false }); room.addEventListener('touchend', () => pin = null);
    const keys = e => {
      if (R !== r || e.metaKey || e.ctrlKey || e.target === num) { if (e.target === num) e.stopPropagation(); return; } const k = e.key; let hit = true;
      if (k === 'Escape') o.onclose ? o.onclose() : close(); else if (k === 'ArrowRight' || k === 'PageDown') to(now + 1, 1); else if (k === 'ArrowLeft' || k === 'PageUp') to(now - 1, 1); else if (k === 'ArrowDown') room.scrollBy({ top: 90 }); else if (k === 'ArrowUp') room.scrollBy({ top: -90 });
      else if (k === ' ') room.scrollBy({ top: room.clientHeight * (e.shiftKey ? -.85 : .85), behavior: 'smooth' }); else if (k === 'Home') to(1); else if (k === 'End') to(N); else if (k === '+' || k === '=') zoom(r.zoom + .25); else if (k === '-') zoom(r.zoom - .25); else hit = k !== 'Tab'; if (hit) { e.stopPropagation(); if (k !== 'Tab') e.preventDefault(); }
    };
    const fit = () => { const p = now; if (p) to(p); }; addEventListener('keydown', keys, true); addEventListener('resize', fit); r.off = () => { removeEventListener('keydown', keys, true); removeEventListener('resize', fit); clearTimeout(still); };
    to(o.page || o.at || 1);
  }
  const api = { isOpen: false, open, close, ask, get state() { return R; } };
  return api;
})();
