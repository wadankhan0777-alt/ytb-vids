"""The automatic editor. Runs on GitHub (see .github/workflows/editor.yml).
  fetch   takes the next thing the owner said yes to          (needs the key)
  make    finds the best parts, cuts, colours and subtitles   (no key, no network: the file came from a stranger)
  send    puts the drafts in the owner's inbox                (needs the key)
  publish writes the clips the owner chose into sent/         (needs the key)
  done    marks them as live and empties the storage          (needs the key)"""
import sys, os, json, re, subprocess, base64, hashlib, math, glob, datetime, random
D = os.environ.get('JOB', '/tmp/job'); HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PART = 900000; W, H = 540, 960
J = lambda f: json.load(open(f, encoding='utf-8'))
def save(f, o): json.dump(o, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)

# ---------- Firestore ----------
class Store:
    def __init__(s):
        import requests; s.r = requests.Session(); emu = os.environ.get('FIRESTORE_EMULATOR_HOST')
        if emu: s.root = f'http://{emu}/v1/projects/{os.environ["PROJECT"]}/databases/(default)/documents'; s.r.headers['authorization'] = 'Bearer owner'; return
        from google.oauth2 import service_account; from google.auth.transport.requests import Request
        k = json.loads(os.environ['FIREBASE_KEY']); c = service_account.Credentials.from_service_account_info(k, scopes=['https://www.googleapis.com/auth/datastore']); c.refresh(Request())
        s.root = f'https://firestore.googleapis.com/v1/projects/{k["project_id"]}/databases/(default)/documents'; s.r.headers['authorization'] = 'Bearer ' + c.token
    def go(s, m, path, body=None, ok=()):
        for k in range(5):
            r = s.r.request(m, f'{s.root}{path}', json=body, timeout=120)
            if r.status_code < 400: return r.json()
            if r.status_code in ok: return None
            if r.status_code not in (429, 500, 502, 503, 504): break
            import time; time.sleep(2 ** k)
        raise SystemExit(f'Firestore said {r.status_code} to {m}')        # never print the address or the answer: the log is public
    @staticmethod
    def enc(v): return {'integerValue': str(v)} if isinstance(v, int) else {'doubleValue': v} if isinstance(v, float) else {'bytesValue': base64.b64encode(v).decode()} if isinstance(v, bytes) else {'arrayValue': {'values': [Store.enc(x) for x in v]}} if isinstance(v, list) else {'stringValue': str(v)}
    @staticmethod
    def dec(v): (k, x), = v.items(); return int(x) if k == 'integerValue' else [Store.dec(y) for y in x.get('values', [])] if k == 'arrayValue' else base64.b64decode(x) if k == 'bytesValue' else x
    def doc(s, d): return {'id': d['name'].split('/')[-1], 'made': d['createTime'], 'changed': d['updateTime'], **{k: s.dec(v) for k, v in d.get('fields', {}).items()}}
    def get(s, p): return s.doc(s.go('GET', p))
    def put(s, p, o, mask=False): s.go('PATCH', p + ('?currentDocument.exists=true&' + '&'.join('updateMask.fieldPaths=' + k for k in o) if mask else ''), {'fields': {k: s.enc(v) for k, v in o.items()}})
    def list(s, p):
        o, t = [], ''
        while True:
            j = s.go('GET', f'{p}?pageSize=100' + (f'&pageToken={t}' if t else '')); o += [s.doc(d) for d in j.get('documents', [])]; t = j.get('nextPageToken')
            if not t: return o
    def rm(s, p): s.go('DELETE', p, ok=(404,))
    def pull(s, p, n, f, pre=''):
        with open(f, 'wb') as h:
            for i in range(n): h.write(s.get(f'{p}/parts/{pre}{i}')['d'])
    def push(s, p, f, pre):
        b = open(f, 'rb').read(); n = math.ceil(len(b) / PART)
        for i in range(n): s.put(f'{p}/parts/{pre}{i}', {'d': b[i * PART:(i + 1) * PART]})
        return n
    def clear(s, x):
        p = f'/submissions/{x["id"]}'
        for d in s.list(p + '/drafts'):
            for v in 'ab':
                for i in range(d.get(v, 0)): s.rm(f'{p}/drafts/{d["id"]}/parts/{v}{i}')
            s.rm(f'{p}/drafts/{d["id"]}')
        for i in range(x.get('parts', 0)): s.rm(f'{p}/parts/{i}')

def out(**k):
    if os.environ.get('GITHUB_OUTPUT'): open(os.environ['GITHUB_OUTPUT'], 'a').write(''.join(f'{a}={b}\n' for a, b in k.items()))
    print(k)
def fetch():
    if not os.environ.get('FIREBASE_KEY') and not os.environ.get('FIRESTORE_EMULATOR_HOST'): return out(what='nothing')
    s = Store(); L = s.list('/submissions'); now = datetime.datetime.now(datetime.timezone.utc)
    old = lambda x: (now - datetime.datetime.fromisoformat(re.sub(r'\.\d+Z$|Z$', '+00:00', x['changed']))).total_seconds() > 6 * 3600
    todo = sorted((x for x in L if x.get('kind') == 'video' and (x.get('state') in ('publish', 'edit') or x.get('state') == 'work' and old(x))), key=lambda x: (x['state'] != 'publish', x['changed']))
    if not todo: return out(what='nothing')
    x = todo[0]; os.makedirs(D, exist_ok=True); what = 'publish' if x['state'] == 'publish' else 'edit'
    save(D + '/job.json', {k: x.get(k) for k in ('id', 'title', 'by', 'parts', 'made', 'pick')})
    if what == 'edit': s.put('/submissions/' + x['id'], {'state': 'work'}, True); s.pull('/submissions/' + x['id'], x['parts'], D + '/raw')
    out(what=what)

# ---------- finding the best parts ----------
KEY = {4: 'repent|forgiv|sins?|hellfire|paradise|jannah|jahannam|grave|death|die|hereafter|judg(?:e)?ment|heart|sincer|tawb|patien|sabr|grateful|shukr|tawakkul', 2.5: 'allah|prophet|messenger|quran|qur.an|prayer|pray|salah|dua|supplicat|mercy|fear|hope|love|soul|faith|iman|tears|weep|worship|remember|dhikr|satan|shaytan|charity|sahab|companions', 1.2: 'life|world|dunya|time|test|trial|hardship|pain|lonely|brother|sister|advice|never|every|today|tomorrow|night'}
AWAY = r'\b(election|president|government|minister|democrat|republican|party|police|lawsuit|subscribe|donat\w*|sponsor|website|paypal|deviant|kafir\w*|taghut|kill\w*|jihad|bomb\w*|army)\b'
LEAN = set('and but so because then he she it they that this these those which or also therefore his her their its who him them such'.split())
def sentences(w):
    S, c = [], []
    for i, x in enumerate(w):
        c.append(x); gap = w[i + 1][0] - x[1] if i + 1 < len(w) else 9
        if re.search(r'[.?!]["”’]?$', x[2]) or gap > 1.1: S.append(c); c = []
    return S + ([c] if c else [])
def best(w, dur):
    S = sentences(w); C = []
    for i in range(len(S)):
        for j in range(i, len(S)):
            a, b = S[i][0][0], S[j][-1][1]
            if b - a > 80: break
            if b - a < 22 or not re.search(r'[.?!]["”’]?$', S[j][-1][2]): continue
            ws = [x for s in S[i:j + 1] for x in s]; t = ' '.join(x[2] for x in ws).lower(); n = len(ws)
            v = sum(k * min(3, len(re.findall(rf'\b(?:{r})\w{{0,3}}\b', t))) ** .6 * (1 if k > 3 else .8) for k, R in KEY.items() for r in R.split('|')) / (n / 100) ** .5
            f = re.sub(r'\W', '', ws[0][2].lower()); v -= 4 * (f in LEAN); v -= 7 * len(re.findall(AWAY, t)); v += 1.2 * (i == 0 or a - S[i - 1][-1][1] > .4) + 1.6 * (j + 1 == len(S) or S[j + 1][0][0] - b > .5)
            p = sum(x[3] for x in ws) / n; v -= 30 * max(0, .72 - p); r = n / (b - a); v -= 3 * (r < 1.2); v -= 4 * (len(set(t.split())) / n < .42); v -= abs(b - a - 48) / 30
            C.append((v, a, b, i, j))
    C.sort(reverse=True); P = []
    for c in C:
        if all(c[2] + 6 < q[1] or c[1] > q[2] + 6 for q in P): P.append(c)
        if len(P) >= max(3, min(12, round(dur / 130))): break
    return [([x for s in S[i:j + 1] for x in s], v) for v, a, b, i, j in sorted(P, key=lambda c: c[1])]
def lines(ws):
    """short subtitle lines: [start, end, text, start of every word, 0]"""
    L, c = [], []
    for i, x in enumerate(ws):
        c.append(x); t = ' '.join(y[2] for y in c); nx = ws[i + 1] if i + 1 < len(ws) else None
        if not nx or len(t) + len(nx[2]) > 31 or nx[0] - x[1] > .55 or re.search(r'[.?!,;:]["”’]?$', x[2]) and len(t) > 13: L.append(c); c = []
    if len(L) > 1 and len(L[-1]) == 1: L[-2] += L.pop()
    o = [[l[0][0], l[-1][1], ' '.join(x[2] for x in l), [x[0] for x in l], 0] for l in L]
    for p, q in zip(o, o[1:]): p[1] = q[0] if q[0] - p[1] < .7 else p[1] + .25
    return o
class Norsk:
    def __init__(s, d):
        import ctranslate2, tokenizers; s.m = ctranslate2.Translator(d, compute_type='int8'); s.k = tokenizers.Tokenizer.from_file(d + '/tokenizer.json')
    def __call__(s, L):
        """whole sentences are translated, then shared out over the lines by length"""
        G, c = [], []
        for i, l in enumerate(L):
            c.append(i)
            if re.search(r'[.?!]["”’]?$', l[2]) or i == len(L) - 1: G.append(c); c = []
        src = [['eng_Latn'] + s.k.encode(' '.join(L[i][2] for i in g), add_special_tokens=False).tokens + ['</s>'] for g in G]
        R = s.m.translate_batch(src, target_prefix=[['nob_Latn']] * len(src), beam_size=4, max_decoding_length=300, repetition_penalty=1.1); o = [''] * len(L)
        for g, r in zip(G, R):
            t = s.k.decode([s.k.token_to_id(x) for x in r.hypotheses[0][1:]]).split(); n = [len(L[i][2]) for i in g]; tot, a, p = sum(n), 0, 0
            for q, i in enumerate(g): a += n[q]; e = len(t) if q == len(g) - 1 else round(len(t) * a / tot); o[i] = ' '.join(t[p:e]); p = e
        return o

# ---------- cutting ----------
SAFE = ['-protocol_whitelist', 'file', '-format_whitelist', 'mov,matroska,webm,mp3,wav,ogg,flac,aac,avi,asf,mpegts,3gp']
LOOK = None
def sh(*a, data=False): r = subprocess.run([str(x) for x in a], capture_output=True, stdin=subprocess.DEVNULL); assert r.returncode == 0, f'{a[0]} could not do it: {r.stderr[-300:]}'; return r.stdout
def stamp(t): t = max(0, t); return f'{int(t // 3600)}:{int(t // 60 % 60):02}:{t % 60:05.2f}'
def ass(L, N, total, title, f):
    o = f'''[Script Info]\nScriptType: v4.00+\nPlayResX: {W}\nPlayResY: {H}\nWrapStyle: 0\nScaledBorderAndShadow: yes\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: E,Figtree,37,&H00FFFFFF,&H60FFFFFF,&H50000000,&H00000000,1,0,0,0,100,100,0,0,1,2.4,0,2,44,44,212,1\nStyle: N,Figtree,25,&H18FFFFFF,&H18FFFFFF,&H50000000,&H00000000,0,0,0,0,100,100,0,0,1,1.8,0,8,50,50,757,1\nStyle: T,Figtree,18,&H30FFFFFF,&H30FFFFFF,&H60000000,&H00000000,0,0,0,0,100,100,0,0,1,1.2,0,2,40,40,40,1
[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n'''
    cl = lambda t: re.sub(r'[{}\\\n\r]', '', t); D_ = lambda a, b, s, t: f'Dialogue: 0,{stamp(a)},{stamp(b)},{s},,0,0,0,,{t}\n'; o += D_(0, total, 'T', cl(title))
    for i, (a, b, t, T, _) in enumerate(L):
        w = cl(t).split(); x = ''
        for k, y in enumerate(w):
            e = T[k + 1] if k + 1 < len(T) else b; s0, s1 = round((T[k] - a) * 1000), round((e - a) * 1000)
            x += f'{{\\1c&H78D7FF&\\t({s1},{s1 + 90},\\1c&HFFFFFF&)}}' if k == 0 else f'{{\\1c&HFFFFFF&\\1a&H50&\\t({s0},{s0 + 60},\\1c&H78D7FF&\\1a&H00&)\\t({s1},{s1 + 90},\\1c&HFFFFFF&)}}'
            x += y + ' '
        o += D_(a, b, 'E', '{\\fad(90,90)}' + x.strip())
        if N: o += D_(a, b, 'N', '{\\fad(90,90)}' + cl(N[i]))
    open(f, 'w', encoding='utf-8').write(o)
def where(f, a, d, w, h):
    """the speaker is what moves: gives the middle of the movement, 0 to 1 from the left"""
    import numpy as np
    n = 160; m = 2 * round(n * h / w / 2); b = np.frombuffer(sh('ffmpeg', '-v', 'error', '-ss', a, '-t', min(d, 40), '-i', f, '-an', '-vf', f'fps=2,scale={n}:{m},format=gray', '-f', 'rawvideo', '-'), 'uint8').reshape(-1, m, n).astype('float32')
    if len(b) < 4: return .5
    v = np.abs(np.diff(b, axis=0)); v = v[v.mean((1, 2)) < 25]                       # jumps to another camera do not count
    if len(v) < 3: return .5
    v = v.mean(0); v = np.clip(v - np.median(v) * 1.5, 0, None).sum(0)
    if v.sum() < 1: return .5
    return float((v * np.arange(n)).sum() / v.sum() / (n - 1)) * .85 + .5 * .15
def make():
    from PIL import Image, ImageDraw
    job, o = J(D + '/job.json'), D + '/out'; os.makedirs(o, exist_ok=True)
    raw = D + '/raw'; p = json.loads(sh('ffprobe', '-v', 'error', *SAFE, '-print_format', 'json', '-show_streams', '-show_format', raw)); dur = float(p['format'].get('duration', 0))
    V = [x for x in p['streams'] if x['codec_type'] == 'video' and not x.get('disposition', {}).get('attached_pic')]; assert any(x['codec_type'] == 'audio' for x in p['streams']), 'There is no sound in this file.'; assert 15 < dur < 4 * 3600, 'The file must be between 15 seconds and 4 hours long.'
    work, wav = D + '/work.mkv', D + '/a.wav'; sh('ffmpeg', '-v', 'error', '-y', *SAFE, '-i', raw, '-vn', '-ac', 1, '-ar', 16000, wav)
    sh('ffmpeg', '-v', 'error', '-y', *SAFE, '-i', raw, *(['-map', '0:V:0', '-vf', "scale='trunc(iw*min(1,720/ih)*sar/2)*2':'trunc(min(720,ih)/2)*2',setsar=1,fps=25,format=yuv420p", '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', 17] if V else []), '-map', '0:a:0', '-c:a', 'pcm_s16le', '-ar', 44100, '-ac', 1, work)
    from faster_whisper import WhisperModel
    t0 = datetime.datetime.now(); m = WhisperModel(os.environ.get('WHISPER', D + '/models/whisper'), device='cpu', compute_type='int8'); import wave, numpy as np; pcm = np.frombuffer(wave.open(wav).readframes(-1), 'int16').astype('float32') / 32768; seg, info = m.transcribe(pcm, vad_filter=True, word_timestamps=True, condition_on_previous_text=False, beam_size=3 if dur < 2400 else 1, initial_prompt='An Islamic lecture. Allah, the Prophet Muhammad, peace be upon him, the Quran, tawbah, sabr, iman, salah, dua, Jannah.')
    w = [[round(x.start, 2), round(x.end, 2), x.word.strip(), x.probability] for s in seg for x in (s.words or []) if x.word.strip()]; assert len(w) > 40, 'I could not hear enough words in this file.'
    save(D + '/words.json', w); print('heard', len(w), 'words of', info.language, 'in', (datetime.datetime.now() - t0).seconds, 's', flush=True); nd = os.environ.get('NLLB', D + '/models/nllb'); no = None
    if info.language == 'en' and os.path.exists(nd + '/model.bin'):
        try: no = Norsk(nd)
        except Exception as e: print('no Norwegian:', type(e).__name__)
    fonts = D + '/fonts'; os.makedirs(fonts, exist_ok=True)
    from fontTools.ttLib import TTFont
    for f in glob.glob(HERE + '/fonts/figtree-latin*-normal.woff2'):
        t = TTFont(f); t.flavor = None; t.save(fonts + '/' + os.path.basename(f)[:-6] + '.ttf')
    look = open(HERE + '/tools/look.txt').read().strip(); bg = sorted(f for f in glob.glob(HERE + '/bg/*.webp') if not re.search(r'-[sb]\.webp$', f)); random.seed(job['id'] + (job['made'] or '')); random.shuffle(bg); C = []
    if V: q = json.loads(sh('ffprobe', '-v', 'error', '-select_streams', 'v', '-print_format', 'json', '-show_streams', work))['streams'][0]; vw, vh = q['width'], q['height']
    picks = best(w, dur); assert picks, 'I could not find a part that makes sense by itself.'
    for n, (ws, score) in enumerate(picks):
        after = min([x[0] for x in w if x[0] > ws[-1][1]] or [dur]); a = max(0, ws[0][0] - .12); b = min(ws[-1][1] + .45, after, dur); d = round(b - a, 2)
        L = lines([[round(x[0] - a, 2), round(x[1] - a, 2), x[2]] for x in ws]); N = no(L) if no else []
        ass(L, N, d, job['title'], f'{D}/{n}.ass'); Image.open(bg[n % len(bg)]).convert('RGB').resize((W, H), Image.LANCZOS).save(D + '/bg.png'); I = ['-loop', 1, '-framerate', 25, '-t', d, '-i', D + '/bg.png']
        fade = f'fade=t=in:d=0.35,fade=t=out:st={d - .4:.2f}:d=0.4'
        if not V: fc = f'[1:v]format=yuv420p,{fade}[v];'
        elif vw / vh <= .72: fc = f'[0:v]scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H},{look},vignette=PI/5,{fade}[v];'
        else:
            cw = min(vw, 2 * round(vh * .4)); x = min(max(0, int(where(work, a, d, vw, vh) * vw - cw / 2)), vw - cw); th = 2 * round(W * vh / cw / 2); top = round(H * .085) if th > 600 else round(H * .2)
            M = Image.new('L', (W, th)); e = lambda k, n, p, q: min(1, k / (n * p), (n - 1 - k) / (n * q)); row = [e(k, W, .13, .13) for k in range(W)]
            M.putdata([round(255 * max(0, min(1, r)) * max(0, min(1, e(y, th, .15, .34)))) for y in range(th) for r in row]); M.save(D + '/m.png'); I += ['-loop', 1, '-framerate', 25, '-t', d, '-i', D + '/m.png']
            fc = f'[0:v]crop={cw}:{vh}:{x}:0,scale={W}:{th}:flags=lanczos,{look}[s];[2:v]format=gray[m];[s][m]alphamerge[k];[1:v]format=yuv420p[p];[p][k]overlay=0:{top}:shortest=1:format=yuv420,{fade}[v];'
        fc += f"[v]split[v1][v2];[v2]ass='{D}/{n}.ass':fontsdir='{fonts}'[v3];[0:a]highpass=f=70,loudnorm=I=-16:TP=-1.5:LRA=9,afade=t=in:d=0.06,afade=t=out:st={d - .3:.2f}:d=0.3,aresample=44100,asplit[a1][a2]"
        enc = lambda v, s, f: ['-map', v, '-map', s, '-c:v', 'libx264', '-preset', 'medium', '-crf', 25, '-pix_fmt', 'yuv420p', '-g', 60, '-c:a', 'aac', '-b:a', '64k', '-t', d, '-movflags', '+faststart', '-map_metadata', -1, f]
        sh('ffmpeg', '-v', 'error', '-y', '-ss', a, '-t', d, '-i', work, *I, '-filter_complex', fc, *enc('[v1]', '[a1]', f'{o}/{n}-a.mp4'), *enc('[v3]', '[a2]', f'{o}/{n}-b.mp4'))
        sh('ffmpeg', '-v', 'error', '-y', '-ss', 1, '-i', f'{o}/{n}-a.mp4', '-frames:v', 1, '-vf', 'scale=405:720', '-q:v', 5, f'{o}/{n}.jpg')
        t = ' '.join(x[2] for x in ws); C.append(dict(n=n, d=d, L=L, N=N, text=t)); print('clip', n, round(score, 1), d)
    save(o + '/clips.json', C)
def send():
    s = Store(); x = J(D + '/job.json'); p = '/submissions/' + x['id']; f = D + '/out/clips.json'
    if not os.path.exists(f): return s.put(p, {'state': 'fail', 'note': (open(D + '/why.txt').read() if os.path.exists(D + '/why.txt') else 'The editor could not open this file.')[:200]}, True)
    for d in s.list(p + '/drafts'): s.clear({'id': x['id'], 'parts': 0}); break
    for c in J(f):
        n, q = c['n'], f'{p}/drafts/{c["n"]}'; a, b = s.push(q, f'{D}/out/{n}-a.mp4', 'a'), s.push(q, f'{D}/out/{n}-b.mp4', 'b')
        s.put(q, dict(a=a, b=b, d=round(c['d']), text=c['text'][:1500], jpg=open(f'{D}/out/{n}.jpg', 'rb').read(), subs=json.dumps([c['L'], c['N']], ensure_ascii=False)))
    s.put(p, {'state': 'ready'}, True)
def publish():
    s = Store(); x = J(D + '/job.json'); p = '/submissions/' + x['id']; S = HERE + '/sent'; f = S + '/cards.json'; os.makedirs(S, exist_ok=True); K = J(f); people = {**J(HERE + '/cards.json')['people'], **K['people']}
    norm = lambda t: re.sub(r'\W+|\b(shaykh|sheikh|imam|dr|ustadh)\b', '', t.lower()); h = hashlib.sha1((x['id'] + x['made']).encode()).hexdigest()
    who = next((k for k, v in people.items() if norm(v['n']) == norm(x['by'])), None)
    if not who: who = 'p' + hashlib.sha1(norm(x['by']).encode()).hexdigest()[:8]; r = int(h[:6], 16); K['people'][who] = dict(n=x['by'], h=r % 360, s=[[12, 5], [10, 3], [16, 7], [9, 4]][r % 4], g=['hood', 'boat', 'tree', 'dome'][r % 4], b=[])
    tags = dict(patience='patien', heart='heart', sins='sin', repentance='repent', prayer='pray|salah', death='death|die|grave', paradise='paradise|jannah', quran='qur.?an', tawheed='tawheed|tawhid', love='love', fear='fear')
    for d in s.list(p + '/drafts'):
        if int(d['id']) not in (x['pick'] or []): continue
        i = f's{h[:7]}-{int(d["id"]) + 1}'; q = f'{p}/drafts/{d["id"]}'; s.pull(q, d['a'], f'{S}/{i}.mp4', 'a'); s.pull(q, d['b'], f'{S}/{i}-en.mp4', 'b'); open(f'{S}/{i}.jpg', 'wb').write(d['jpg']); L, N = json.loads(d['subs']); t = d['text'].lower()
        c = dict(id=i, k=who, v=f'sent/{i}.mp4', i=f'sent/{i}.jpg', n=x['title'], d=d['d'], sent=1); g = [k for k, r in tags.items() if re.search(rf'\b(?:{r})', t)][:4]
        if g: c['h'] = g
        K['cards'] = [y for y in K['cards'] if y['id'] != i] + [c]; K['subs'][i] = L
        if N: K['no'][i] = N
    save(f, K)
def done():
    s = Store(); x = J(D + '/job.json'); s.clear(x); s.put('/submissions/' + x['id'], {'state': 'live', 'parts': 0, 'size': 0}, True)
if __name__ == '__main__':
    what = sys.argv[1]
    if what == 'make':
        try: make()
        except AssertionError as e: open(D + '/why.txt', 'w').write(str(e) if 'could not do it' not in str(e) else 'The editor could not open this file.'); print('stopped:', str(e)[:300])
    else: dict(fetch=fetch, send=send, publish=publish, done=done)[what]()
