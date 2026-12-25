/* Accounts and sending things in. Talks straight to Firebase (free plan). Who may do what is decided by the rules in tools/firestore.rules, not here.
   Without a project in account.json this whole part stays hidden. */
const Account = (() => {
  const PART = 900000, MOST = 250, OPEN = 3; let C = null, me = store.get('user', {}), own = false, gin = null;
  const say = { EMAIL_EXISTS: 'This email already has an account. Sign in instead.', INVALID_LOGIN_CREDENTIALS: 'Wrong email or password.', INVALID_PASSWORD: 'Wrong email or password.', EMAIL_NOT_FOUND: 'Wrong email or password.', INVALID_EMAIL: 'That email does not look right.', USER_DISABLED: 'This account is closed.', WEAK_PASSWORD: 'Use at least 8 letters or numbers.', TOO_MANY_ATTEMPTS_TRY_LATER: 'Too many tries. Wait a few minutes.', CREDENTIAL_TOO_OLD_LOGIN_AGAIN: 'Sign in again first, then delete.' };
  const put = u => { me = u; store.set('user', u); };
  async function api(url, body, method = 'POST', head = {}) {
    let r; try { r = await fetch(url, { method, headers: { 'content-type': 'application/json', ...head }, body: body && JSON.stringify(body) }); } catch { throw Object.assign(Error('No connection. Try again.'), { code: 0 }); }
    const j = await r.json().catch(() => ({})); if (r.ok) return j;
    const m = String(j.error?.message || (j[0] && j[0].error?.message) || r.status).split(' ')[0]; throw Object.assign(Error(say[m] || 'That did not work. Try again.'), { code: r.status, m });
  }
  const auth = (what, body) => api(`${C.auth || 'https://identitytoolkit.googleapis.com'}/v1/accounts:${what}?key=${C.key}`, body);
  async function fresh(force) {
    if (!me.rt) throw Error('Sign in first.'); if (!force && me.exp > Date.now() + 60000) return me.id;
    try { const j = await api(`${C.token || 'https://securetoken.googleapis.com'}/v1/token?key=${C.key}`, { grant_type: 'refresh_token', refresh_token: me.rt }); put({ ...me, id: j.id_token, rt: j.refresh_token, exp: Date.now() + j.expires_in * 1000 }); return me.id; }
    catch (e) { if (e.code === 400) { put({}); own = false; } throw e; }
  }
  const base = () => `${C.db || 'https://firestore.googleapis.com'}/v1/projects/${C.project}/databases/(default)/documents`;
  const db = async (path, body, method = 'GET') => api(`${base()}/${path}`, body, method, { authorization: 'Bearer ' + await fresh() });
  const enc = v => typeof v === 'number' ? { integerValue: String(v) } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : { stringValue: String(v) };
  const dec = v => v.integerValue != null ? +v.integerValue : v.doubleValue != null ? v.doubleValue : v.arrayValue ? (v.arrayValue.values || []).map(dec) : v.bytesValue ?? v.stringValue ?? v.booleanValue;
  const doc = d => ({ id: d.name.split('/').pop(), at: d.createTime, ...Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, dec(v)])) });
  const fields = o => ({ fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, enc(v)])) });
  const change = (id, o) => db(`submissions/${id}?${Object.keys(o).map(k => 'updateMask.fieldPaths=' + k).join('&')}&currentDocument.exists=true`, fields(o), 'PATCH');
  const again = async f => { for (let k = 0; ; k++) try { return await f(); } catch (e) { if (k > 3 || e.code === 403) throw e; await new Promise(r => setTimeout(r, 800 * 2 ** k)); } };
  const list = async path => { let o = [], t = ''; do { const j = await db(`${path}?pageSize=100${t && '&pageToken=' + t}`); o.push(...(j.documents || []).map(doc)); t = j.nextPageToken || ''; } while (t); return o; };
  const pool = async (n, f, w = 3) => { let k = 0; await Promise.all(Array.from({ length: Math.min(w, n) }, async () => { while (k < n) { const i = k++; await f(i); } })); };
  async function signed(j) {
    put({ uid: j.localId, email: j.email, id: j.idToken, rt: j.refreshToken, exp: Date.now() + j.expiresIn * 1000 }); await check();
  }
  async function check() { const u = (await auth('lookup', { idToken: await fresh() })).users[0]; if (u.emailVerified && !me.ok) await fresh(true); put({ ...me, ok: !!u.emailVerified, name: u.displayName || me.email.split('@')[0] }); await who(); return me.ok; }
  async function who() { own = false; if (me.ok) try { await db('gate/owner'); own = true; } catch (e) { own = e.code === 404; } return own; }
  const b64 = blob => new Promise((r, x) => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.onerror = x; f.readAsDataURL(blob); });
  const mine = async () => (await Promise.all(Array.from({ length: OPEN }, (_, i) => db(`submissions/${me.uid}_${i}`).then(doc).catch(e => { if (e.code === 404) return null; throw e; })))).filter(Boolean);
  async function clear(s) {
    for (const d of s.kind === 'video' ? await list(`submissions/${s.id}/drafts`).catch(() => []) : []) { for (const v of ['a', 'b']) await pool(d[v] || 0, i => again(() => db(`submissions/${s.id}/drafts/${d.id}/parts/${v}${i}`, null, 'DELETE'))); await db(`submissions/${s.id}/drafts/${d.id}`, null, 'DELETE'); }
    await pool(s.parts || 0, i => again(() => db(`submissions/${s.id}/parts/${i}`, null, 'DELETE')), 6); await db(`submissions/${s.id}`, null, 'DELETE');
  }
  async function send(o, file, onp) {
    const used = await mine(), slot = [...Array(OPEN).keys()].find(i => !used.some(u => u.id === `${me.uid}_${i}`)); if (slot == null) throw Error(`You can have ${OPEN} things waiting. Delete one first.`);
    const id = `${me.uid}_${slot}`, parts = file ? Math.ceil(file.size / PART) : 0; if (parts > MOST) throw Error(`This file is too big. The most is ${Math.floor(PART * MOST / 1e6)} MB.`);
    await db(`submissions/${id}?currentDocument.exists=false`, fields({ uid: me.uid, kind: o.kind, title: o.title, by: o.by, who: (me.name || '').slice(0, 40), url: o.url || '', name: file ? file.name.slice(-120) : '', size: file ? file.size : 0, parts, state: 'sending' }), 'PATCH');
    let done = 0; await pool(parts, async i => { const d = await b64(file.slice(i * PART, (i + 1) * PART)); await again(() => db(`submissions/${id}/parts/${i}`, { fields: { d: { bytesValue: d } } }, 'PATCH')); onp(++done / parts); });
    await change(id, { state: 'new' });
  }
  async function load(path, n, type, onp, pre = '') { const B = []; let k = 0; await pool(n, async i => { const j = await again(() => db(`${path}/parts/${pre}${i}`)); B[i] = Uint8Array.from(atob(j.fields.d.bytesValue), c => c.charCodeAt(0)); onp && onp(++k / n); }); return new Blob(B, { type }); }
  return {
    get on() { return !!C; }, get me() { return me; }, get owner() { return own; }, MB: Math.floor(PART * MOST / 1e6), send, mine, clear, change, load, list, check, who,
    async start(then) { try { const j = await (await fetch('account.json')).json(); if (j.key && j.project) C = j; } catch {} if (C && me.rt) check().then(then).catch(() => {}); return !!C; },
    async join(email, password) { await signed(await auth('signUp', { email, password, returnSecureToken: true })); await this.mail(); }, async enter(email, password) { await signed(await auth('signInWithPassword', { email, password, returnSecureToken: true })); },
    async mail() { const b = { requestType: 'VERIFY_EMAIL', idToken: await fresh() }; await auth('sendOobCode', { ...b, continueUrl: location.origin + location.pathname + '#/me' }).catch(e => { if (!/UNAUTHORIZED|INVALID_CONTINUE/.test(e.m)) throw e; return auth('sendOobCode', b); }); },
    async rename(n) { await auth('update', { idToken: await fresh(), displayName: n }); put({ ...me, name: n }); },
    get from() { return `noreply@${C.project}.firebaseapp.com`; },
    /* the Google button only shows when this address is on the project's list, otherwise it could not work */
    async google() {
      if (gin) return gin; const j = await api(`${C.auth || 'https://identitytoolkit.googleapis.com'}/v1/projects?key=${C.key}`, null, 'GET').catch(() => ({})); if (!C.emu && !(j.authorizedDomains || []).includes(location.hostname)) return null;
      if (!window.GoogleIn) await new Promise((ok, no) => { const x = document.createElement('script'); x.src = 'google.js?v=8'; x.onload = ok; x.onerror = no; document.head.append(x); });
      const f = GoogleIn(C); return gin = async () => { try { await signed(await f()); } catch (e) { if (/closed-by-user|cancelled/.test(e.code)) return; throw Error(/blocked/.test(e.code) ? 'Your browser blocked the Google window. Allow pop-ups and try again.' : 'Google sign-in did not work. Try again.'); } };
    }, async forgot(email) { await auth('sendOobCode', { requestType: 'PASSWORD_RESET', email }).catch(e => { if (e.m !== 'EMAIL_NOT_FOUND') throw e; }); },
    leave() { put({}); own = false; }, async remove() { for (const s of me.ok ? await mine() : []) await clear(s); await auth('delete', { idToken: await fresh() }); this.leave(); }
  };
})();

/* ---------- the page ---------- */
const STATES = { sending: 'Not finished sending', new: 'Waiting', edit: 'In line for editing', work: 'Being edited', ready: 'Clips are ready', fail: 'Editing did not work', publish: 'On its way into the app', live: 'In the app', kept: 'Kept' };
const mbs = n => n > 1e6 ? Math.round(n / 1e6) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB';
function form(rows, label, go) {
  const f = el('form', 'fm'), I = {}, err = txt('p', 'er', ''), b = txt('button', 'go', label); err.setAttribute('role', 'alert');
  for (const [k, name, o = {}] of rows) { const l = el('label', ''), i = el('input'); l.append(txt('span', '', name), i); Object.assign(i, { name: k, required: true, maxLength: 120, ...o }); I[k] = i; f.append(l); }
  f.append(err, b); f.onsubmit = async e => { e.preventDefault(); if (b.disabled) return; b.disabled = true; err.textContent = ''; try { await go(Object.fromEntries(Object.entries(I).map(([k, i]) => [k, i.type === 'file' ? i.files[0] : i.value.trim()])), b); } catch (x) { err.textContent = x.message; } b.disabled = false; };
  f.I = I; return f;
}
const AFTER = { go: '' };
/* signup, signin, account, send (publish) and inbox */
function accountPages(which) {
  const box = el('div', 'snd1'), A = Account, h = t => txt('h2', '', t), small = (t, fn) => { const b = txt('button', 'tx', t); b.type = 'button'; b.onclick = async () => { b.disabled = true; try { await fn(b); } catch (e) { b.textContent = e.message; } b.disabled = false; }; return b; };
  const sure = (t, fn) => small(t, async b => { if (b.dataset.ask) return fn(b); b.dataset.ask = 1; b.classList.add('ask1'); b.textContent = t + '? Tap again'; });
  const big = (t, href, c = '') => { const a = link('go ' + c, t, href); return a; }, move = to => { location.replace(to); }, draw = () => { box.replaceChildren(); view_(); };
  const into = () => { const to = AFTER.go || '#/me'; AFTER.go = ''; move(to); };
  function view_() {
    if (which === 'signup' || which === 'signin') return A.me.rt ? void queueMicrotask(into) : door(which === 'signup');
    if (!A.me.rt) { AFTER.go = which === 'account' ? '' : '#/' + which; box.append(h(which === 'account' ? 'Your account' : 'Sign up to publish'), big('Sign up', '#/signup'), big('Sign in', '#/signin', 'line')); return; }
    if (which === 'account') return mine();
    if (!A.me.ok) return wait();
    if (which === 'inbox') { if (A.owner) inbox(); else if (A.owner === false) A.check().then(() => A.owner ? draw() : move('#/send')).catch(e => box.append(txt('p', 'er', e.message))); return; }
    box.append(h('Publish')); sender(); sent();
  }
  function door(join) {
    const g = el('div', ''), eye = button('eye', 'eye', 'Show the password', () => { const i = f.I.password; i.type = i.type === 'text' ? 'password' : 'text'; eye.classList.toggle('on', i.type === 'text'); });
    const f = form([['email', 'Email', { type: 'email', autocomplete: 'email', inputMode: 'email' }], ['password', join ? 'Password (at least 8 letters or numbers)' : 'Password', { type: 'password', minLength: join ? 8 : 1, autocomplete: join ? 'new-password' : 'current-password' }]], join ? 'Sign up' : 'Sign in', async v => { await A[join ? 'join' : 'enter'](v.email, v.password); into(); });
    f.I.password.parentNode.append(eye); box.append(h(join ? 'Make an account' : 'Welcome back'), g, f);
    if (!join) box.append(small('I forgot my password', async b => { if (!f.I.email.reportValidity()) return; await A.forgot(f.I.email.value.trim()); b.textContent = 'Sent. Look in your email, also in spam'; }));
    const o = el('p', 'or2'); o.append(txt('span', '', join ? 'Already have an account?' : 'New here?'), link('tx', join ? 'Sign in' : 'Sign up', join ? '#/signin' : '#/signup')); box.append(o);
    A.google().then(go => { if (!go) return; const b = el('button', 'go goog', '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z"/><path fill="#4285F4" d="M46.980 24.550c0-1.570-.150-3.090-.380-4.550H24v9.020h12.940c-.580 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z"/><path fill="#FBBC05" d="M10.530 28.590c-.480-1.450-.760-2.990-.760-4.590s.270-3.140.760-4.590l-7.980-6.190C.920 16.460 0 20.120 0 24c0 3.880.920 7.540 2.560 10.780l7.970-6.190z"/><path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z"/></svg>'); b.type = 'button'; b.append('Continue with Google');
      const er = txt('p', 'er', ''); b.onclick = async () => { b.disabled = true; er.textContent = ''; try { await go(); if (A.me.rt) into(); } catch (e) { er.textContent = e.message; } b.disabled = false; }; g.append(b, er, txt('p', 'or', 'or')); }).catch(() => {});
  }
  function wait() {
    box.append(h('One last thing'), txt('p', '', `To publish, open the link we sent to ${A.me.email}.`), txt('p', 'ds', `It comes from ${A.from}. If you do not see it, look in spam. This page goes on by itself when you have opened it.`), small('Send it again', async b => { await A.mail(); b.textContent = 'Sent'; }));
    const t = setInterval(() => { if (!box.isConnected && t2) return clearInterval(t); t2 = 1; if (!document.hidden) A.check().then(ok => { if (ok && box.isConnected) { clearInterval(t); draw(); } }).catch(() => {}); }, 5000); let t2 = 0;
  }
  function mine() {
    const f = form([['name', 'Your name', { value: A.me.name || '', maxLength: 40, autocomplete: 'nickname' }]], 'Save', async (v, b) => { await A.rename(v.name); b.textContent = 'Saved'; setTimeout(() => b.textContent = 'Save', 1500); });
    box.append(h('Your account'), txt('p', 'ds', A.me.email), f); const d = el('div', 'ft'); d.append(small('Sign out', () => { A.leave(); move('#/me'); }), sure('Delete my account', async () => { await A.remove(); move('#/me'); })); box.append(d);
  }
  function sender() {
    let kind = 'video'; const wrap = el('div', ''), tabs = el('div', 'chips3');
    const paint = () => {
      const rows = [['title', 'Title', {}], ['by', kind === 'book' ? 'Who wrote it' : 'Who is speaking', { maxLength: 80 }]];
      rows.push(kind === 'link' ? ['url', 'Link', { type: 'url', pattern: 'https://.*', maxLength: 300, placeholder: 'https://' }] : ['file', kind === 'book' ? `PDF, up to ${A.MB} MB` : `Video or audio, up to ${A.MB} MB`, { type: 'file', accept: kind === 'book' ? 'application/pdf,.pdf' : 'video/*,audio/*' }]);
      const f = form(rows, 'Send', async (v, b) => {
        if (kind === 'book' && !/^%PDF-/.test(await v.file.slice(0, 5).text())) throw Error('That is not a PDF.');
        const hold = e => e.preventDefault(); addEventListener('beforeunload', hold); try { await A.send({ kind, ...v }, v.file, p => b.textContent = `Sending ${Math.round(p * 100)}%`); } finally { removeEventListener('beforeunload', hold); b.textContent = 'Send'; }
        buzz([12, 40, 18]); draw();
      });
      wrap.replaceChildren(f); [...tabs.children].forEach(x => x.classList.toggle('on', x.dataset.k === kind));
    };
    for (const [k, t] of [['video', 'Video'], ['book', 'Book'], ['link', 'Link']]) { const b = txt('button', '', t); b.type = 'button'; b.dataset.k = k; b.onclick = () => { kind = k; paint(); }; tabs.append(b); }
    paint(); box.append(tabs, wrap, txt('p', 'ds', 'Only send things you are allowed to share. The owner of the app looks at everything first and chooses what is used.'));
  }
  const row = (s, more) => { const c = el('div', 'sb', ico({ video: 'film', book: 'book', link: 'link' }[s.kind])), d = el('div', ''); d.append(txt('b', '', s.title), txt('small', '', [s.by, s.size ? mbs(s.size) : '', s.who && more ? 'from ' + s.who : '', STATES[s.state] || s.state].filter(Boolean).join(' · '))); c.append(d); return c; };
  function sent() { const b = el('div', ''); box.append(b); A.mine().then(L => { if (!L.length) return; b.append(h('What you sent')); L.forEach(s => { const c = row(s), a = el('div', 'ac'); a.append(sure('Delete', async () => { await A.clear(s); draw(); })); c.append(a); b.append(c); }); }).catch(() => {}); }
  /* only the owner gets answers here: the rules refuse everybody else */
  function inbox() {
    const b = el('div', ''); box.append(h('Inbox'), b); b.append(txt('p', 'ds', '…'));
    A.list('submissions').then(L => {
      L = L.filter(s => s.state !== 'sending' || Date.now() - new Date(s.at) > 864e5).sort((x, y) => (y.state === 'ready') - (x.state === 'ready') || (x.at < y.at ? 1 : -1)); b.replaceChildren(); if (!L.length) return b.append(txt('p', 'ds', 'Nothing here right now.'));
      if (L.some(s => ['edit', 'publish'].includes(s.state))) { const l = link('go line', 'Start the editor now', `https://github.com/${location.hostname.split('.')[0]}/${location.pathname.split('/')[1]}/actions/workflows/editor.yml`); l.target = '_blank'; l.rel = 'noopener'; b.append(l, txt('p', 'ds', 'Opens GitHub. Press "Run workflow", then the green "Run workflow" button.')); }
      L.forEach(s => {
        const c = row(s, true), a = el('div', 'ac'), to = (st, o = {}) => async () => { await A.change(s.id, { state: st, ...o }); draw(); }, bar = b => p => b.textContent = Math.round(p * 100) + '%';
        if (s.kind === 'link' && /^https:\/\//.test(s.url)) { const l = link('tx', 'Open the link', s.url); l.target = '_blank'; l.rel = 'noopener noreferrer'; a.append(l); }
        if (s.kind === 'book') a.append(small('Download', async b => { const f = await A.load('submissions/' + s.id, s.parts, 'application/pdf', bar(b)); b.textContent = 'Download'; fetchAs(URL.createObjectURL(f), s.title.replace(/[^\p{L}\p{N} -]/gu, '').slice(0, 80) + '.pdf'); }));
        if (s.kind === 'video' && s.parts && !['publish', 'live'].includes(s.state)) a.append(small('Watch', async b => { const f = await A.load('submissions/' + s.id, s.parts, /\.(mp3|m4a|wav|ogg|opus)$/i.test(s.name) ? 'audio/mpeg' : 'video/mp4', bar(b)); b.remove(); const v = el('video'); v.controls = v.playsInline = true; v.src = URL.createObjectURL(f); c.after(v); v.play().catch(() => {}); }));
        if (s.kind === 'video' && ['new', 'fail'].includes(s.state)) a.append(small('Make clips', () => { const f = form([['title', 'Name under the clips', { value: s.title }], ['by', 'Who is speaking', { value: s.by, maxLength: 80 }]], 'Start editing', async v => { await to('edit', v)(); }); a.replaceWith(f); }));
        if (s.kind !== 'video' && s.state === 'new') a.append(small('Keep', to('kept')));
        if (s.state === 'fail' && s.note) c.firstChild.nextSibling.append(txt('small', '', s.note));
        a.append(sure('Delete', async () => { await A.clear(s); draw(); })); c.append(a); b.append(c); if (s.state === 'ready') drafts(s, c);
      });
    }).catch(e => b.replaceChildren(txt('p', 'er', e.message)));
  }
  function drafts(s, after) {
    const g = el('div', 'dr'), pick = new Set(); after.after(g);
    A.list(`submissions/${s.id}/drafts`).then(D => {
      const go = txt('button', 'go', ''); go.type = 'button'; const n = () => { go.textContent = pick.size ? `Put ${pick.size} in the app` : 'Choose the ones you want'; go.disabled = !pick.size; };
      D.sort((x, y) => x.id - y.id).forEach(d => {
        const t = el('div', 'dt'), i = el('img'); i.src = 'data:image/jpeg;base64,' + d.jpg; i.alt = ''; const p = button('pl', 'play', 'Play', async () => { p.classList.add('wait'); const f = await A.load(`submissions/${s.id}/drafts/${d.id}`, d.b, 'video/mp4', null, 'b'), v = el('video'); v.controls = v.playsInline = v.loop = true; v.src = URL.createObjectURL(f); i.replaceWith(v); p.remove(); v.play().catch(() => {}); });
        const c = button('ck', 'ok', 'Use this clip', () => { pick.has(+d.id) ? pick.delete(+d.id) : pick.add(+d.id); c.classList.toggle('on', pick.has(+d.id)); n(); }); t.append(i, p, c, txt('small', '', d.text)); g.append(t);
      });
      go.onclick = async () => { go.disabled = true; try { await A.change(s.id, { pick: [...pick], state: 'publish' }); draw(); } catch (e) { go.textContent = e.message; } }; n(); g.after(go);
    });
  }
  view_(); return box;
}

/* the top of the Me page */
function accountCard() {
  const A = Account, c = el('div', 'acc'), b = (t, href, i, k = '') => { const a = el('a', 'bt ' + k, i ? ico(i) : ''); a.href = href; a.append(txt('b', '', t)); return a; }, r = el('div', 'bts'), n = el('div', 'who');
  if (!A.me.rt) { n.append(el('span', 'pf', ico('me'))); const d = el('div', ''); d.append(txt('b', '', 'Your account'), txt('small', '', 'Sign up to publish videos and books')); n.append(d); r.append(b('Sign up', '#/signup', '', 'full'), b('Sign in', '#/signin', '')); }
  else { n.append(txt('span', 'pf', (A.me.name || A.me.email)[0].toUpperCase())); const d = el('div', ''); d.append(txt('b', '', A.me.name || ''), txt('small', '', A.me.email)); const s = link('tx', 'Edit', '#/account'); n.append(d, s); r.append(b('Publish', '#/send', 'plus', 'full')); if (A.owner) r.append(b('Inbox', '#/inbox', 'send')); }
  c.append(n, r); return c;
}
