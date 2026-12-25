/* Living photos, the star avatars, the sparks and "save as picture".
   One WebGL canvas goes from post to post. It draws the photo again with exactly the crop of the CSS background
   below it and lets it move: water, clouds, branches, fog, lamps, rain ... Which part moves comes from a small mask
   picture (bg/<key>-m.webp: red = water, green = sky, blue = plants). How to set up a photo is written in TUNING.md. */
/* the photos: names, where the subject sits and which quiet sound belongs to it (photos.js) */
const PHOTO = {};
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

const FX = (() => {
  const cv = document.createElement('canvas'); cv.className = 'fx';
  /* every effect and its normal settings; a = how strong, v = how fast, 1 is the calm normal for both */
  const BASE = {
    water: { a: 1, v: 1, size: 1, glit: 1, dir: 90 }, clouds: { a: 1, v: 1, dir: 0, shade: 1 }, sway: { a: 1, v: 1 }, drops: { a: 1, v: 1, size: 1 },
    fog: { a: 1, v: 1, y: [.2, 1], col: '#8b979b' }, stars: { a: 1, v: 1, add: 0, y: .6 }, rays: { a: 1, v: 1, at: null, dir: 90, wide: 360, n: 1, reach: .6, col: '#ffe6bd' },
    flicker: { a: 1, v: 1 }, glow: { a: 1, v: 1, col: '#ffd9a0' },
    rain: { a: 1, v: 1, n: 90, slant: .12, col: '#dfe9f3' }, snow: { a: 1, v: 1, n: 80, wind: 1, col: '#eef4fa' }, dust: { a: 1, v: 1, n: 36, y: [0, 1], col: '#ffe2bd' },
    embers: { a: 1, v: 1, n: 34, at: [.5, .9, .3], col: '#ff9a4d' }, leaves: { a: 1, v: 1, n: 6, y: 1, col: ['#b5652a', '#d08a3c'] }
  };
  const FLY = ['rain', 'snow', 'dust', 'embers', 'leaves'], MASKED = ['water', 'clouds', 'sway', 'stars'];
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
  function settings(k) {
    const p = PHOTO[k], w = p.where || {}, own = Array.isArray(p.fx) ? Object.fromEntries(p.fx.map(n => [n, {}])) : p.fx || {}, f = {};
    for (const n in own) if (BASE[n]) f[n] = { ...BASE[n], ...own[n] };
    const l = w.light || [], lights = (Array.isArray(l[0]) ? l : l.length ? [l] : []).slice(0, 4);
    return { p, f, lights, horizon: w.horizon ?? .6, asp: p.w / p.h };
  }

  /* ---------- the photo: one shader, put together from the parts a photo needs ---------- */
  const PLAIN = 'attribute vec2 c;varying vec2 v;void main(){v=vec2(c.x,-c.y)*.5+.5;gl_Position=vec4(c,0.,1.);}';
  function photoShader({ f, lights }, masked) {
    const flow = f.water || f.clouds, light = lights.length && (f.glow || f.flicker), o = [];
    o.push(`precision highp float;varying vec2 v;uniform sampler2D A,M,N;uniform vec4 C;uniform float T,I,S,H;uniform vec2 P;
vec4 n(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return texture2D(N,(i+f+.5)/64.);}
vec3 ph(vec2 p){return texture2D(A,1.-abs(1.-abs(p))).rgb;}`);
    if (f.water) o.push('uniform vec4 W;uniform vec2 Wd;'); if (f.clouds) o.push('uniform vec3 K;uniform vec2 Kd;'); if (f.sway) o.push('uniform vec2 B;');
    if (f.fog) o.push('uniform vec4 G;uniform vec3 Gc;'); if (f.stars) o.push('uniform vec4 Z;'); if (f.rays) o.push('uniform vec4 R,Ra;uniform vec3 Rc;uniform vec2 Rw;'); if (f.drops) o.push('uniform vec3 D;');
    if (light) o.push(`uniform vec4 L[${lights.length}];uniform float Lg[${lights.length}];uniform vec3 Lc;`);
    if (f.drops) o.push(`
vec3 run(vec2 q,float z,float t){vec2 g=vec2(8.,2.1)*z;float c=floor(q.x*g.x);vec4 r=texture2D(N,vec2(c*.37+z*.11,z*.73));
 float y=q.y*g.y-t*(.07+.08*r.x)+r.y*9.,b=floor(y);vec4 s=texture2D(N,vec2(c*.21+b*.43,b*.17+z*.31));
 vec2 m=vec2(.5+(s.x-.5)*.5,.5+.3*sin(t*.42*(.5+s.y)+s.z*6.3)),e=(vec2(fract(q.x*g.x),fract(y))-m)/g;e.x+=.0016*sin(q.y*70.+s.w*9.);
 float R=(.007+.008*s.w)/z,h=smoothstep(1.,.75,length(e*vec2(1.,.78))/R),u=smoothstep(R*.55,R*.2,abs(e.x))*step(e.y,0.)*smoothstep(-.2/z,0.,e.y);
 vec2 w=vec2(e.x,fract(q.y*46.*z)/46./z-.5/46./z);float k=u*smoothstep(R*.42,R*.3,length(w))*.8;
 return vec3(-e*h*7.-w*k*5.,max(h,max(k,u*.22)));}
vec3 still(vec2 q,float z,float t){vec2 g=q*z,i=floor(g);vec4 r=texture2D(N,(i+.5)/64.);float l=fract(t*(.02+.03*r.z)+r.w*7.);vec2 e=(g-i-.2-.6*r.xy)/z;
 float h=step(.45,r.z)*smoothstep(1.,.7,length(e)*z/(.05+.15*r.w*r.w))*smoothstep(0.,.05,l)*smoothstep(1.,.6,l);return vec3(-e*h*6.,h);}`);
    o.push(`void main(){vec2 a=vec2(S,1.),p=C.xy+v*C.zw,q=p*a,d=P*mix(.3,1.,smoothstep(H-.15,1.,p.y));`);
    if (f.drops) o.push('vec3 r1=run(q,1.,T*D.y),r2=run(q+3.7,1.7,T*D.y),r3=still(q,27.,T*D.y)+still(q+.37,43.,T*D.y);vec3 dr=(r1+r2+r3)*I*D.x;d+=dr.xy;');
    o.push(masked ? 'vec3 m=texture2D(M,p).rgb;' : 'vec3 m=vec3(smoothstep(H,H+.04,p.y),smoothstep(H,H-.12,p.y),0.);');
    /* water: the waves get smaller toward the horizon and come closer */
    if (f.water) o.push(`float k=clamp((p.y-H)/(1.-H),0.,1.)+.05,tw=T*W.y;vec2 w=vec2((p.x-.5)*S/(1.-H)/k,log(k))*W.z;
vec4 wa=n(vec2(w.x*3.-tw*.06,w.y*8.-tw*.5)),wb=n(vec2(w.x*5.5+tw*.17,w.y*17.-tw*.85));
d+=m.r*W.x*I*k*vec2((wa.x+wb.x-1.)*.0085,(wa.y+wb.y-1.)*.0065);`);
    /* plants: gusts wander through the branches */
    if (f.sway) o.push(`float ts=T*B.y;vec4 gu=n(q*vec2(2.2,1.6)+vec2(ts*.22,-ts*.06));
d+=m.b*B.x*I*.0046*(.35+1.3*gu.x)*vec2(sin(ts*.95+q.x*5.+q.y*3.)+.45*sin(ts*2.1+q.x*13.-q.y*9.),.5*sin(ts*.8+q.x*4.+1.7));`);
    /* water and clouds travel: two pictures, each going a short way, fade into each other all the time */
    if (flow) {
      o.push('vec2 F=vec2(0.);float Y=16.;');
      if (f.clouds) o.push('F=m.g*K.x*Kd*.03*(.4+.6*clamp((H-p.y)/H,0.,1.));Y=16./K.y;d+=(n(q*3.3+T*K.y*.05).xy-.5)*.007*m.g*K.x*I;');
      if (f.water) o.push(`${f.clouds ? 'if(m.r>m.g)' : ''}{F=m.r*W.x*k*.014*Wd;Y=4.5/W.y;}`);
      o.push('float f=fract(T/Y+n(q*2.3).w*1.7),g=fract(f+.5);vec3 c=mix(ph(p+(d-I*F*(f-.5))/a),ph(p+(d-I*F*(g-.5))/a),abs(1.-2.*f));');
    } else o.push('vec3 c=ph(p+d/a);');
    o.push('float l=dot(c,vec3(.3,.59,.11));');
    if (f.water) o.push(`float gl=n(vec2(w.x*14.,w.y*38.-tw*.45)).x*n(vec2(w.x*10.-tw*.22,w.y*55.+tw*.6)).y;
c*=1.+m.r*I*W.x*(wa.z+wb.z-1.)*.2;c+=mix(c,vec3(l*1.1),.55)*m.r*I*W.w*(smoothstep(.2,.62,gl)*1.5-.2)*smoothstep(.14,.5,l);`);
    if (f.clouds) o.push('c*=1.+m.g*I*K.x*K.z*(n(q*vec2(1.5,2.6)-Kd*T*K.y*.02).z-.5)*.4;');
    if (f.stars) o.push(`float sk=${masked ? 'm.g' : '1.'}*(1.-smoothstep(Z.w-.1,Z.w+.05,p.y))*I;vec4 st=n(q*45.);vec2 sa=p+d/a,sb=vec2(.0034)/a,sc=sb*vec2(1.,-1.);
c+=max(c-(ph(sa+sb)+ph(sa-sb)+ph(sa+sc)+ph(sa-sc))*.25,0.)*sk*Z.x*.9*sin(T*Z.y*(.8+2.6*st.x)+st.y*25.);
if(Z.z>0.){vec2 g2=q*38.,i2=floor(g2);vec4 r=texture2D(N,(i2+.5)/64.);vec2 e=(g2-i2-.15-.7*r.xy)/38.;float b=step(1.-.4*Z.z,r.z);
c+=b*sk*(.25+.75*r.w*r.w)*(.6+.4*sin(T*Z.y*(1.+2.*r.x)+r.y*30.))*exp(-dot(e,e)*1.1e6)*(1.-smoothstep(.1,.25,l))*vec3(.85,.92,1.);}`);
    if (f.fog) o.push(`vec2 fw=vec2(T*G.y*.02,T*G.y*.003);float fo=n(q*vec2(1.5,3.)-fw*1.5).x*.5+n(q*vec2(3.3,6.6)-fw*3.6+3.).y*.32+n(q*vec2(7.,14.)-fw*8.5+9.).z*.18;
c=mix(c,Gc,I*G.x*.5*smoothstep(.3,.78,fo)*smoothstep(G.z-.12,G.z+.12,p.y)*(1.-smoothstep(G.w-.1,G.w+.1,p.y)));`);
    if (light) o.push(`for(int i=0;i<${lights.length};i++){float e=exp(-3.*length(q-L[i].xy)*L[i].z);c=c*(1.+e*I*L[i].w)+Lc*e*I*Lg[i];}`);
    if (f.rays) o.push(`vec2 rr=q-Ra.xy;float rl=length(rr);vec2 rd=rr/(rl+1e-4)*Ra.z;float ra=n(rd*3.+vec2(T*R.y*.05,-T*R.y*.04)).x*.6+n(rd*8.+vec2(-T*R.y*.06,T*R.y*.09)).y*.4;
c+=Rc*I*R.x*.16*smoothstep(.36,.82,ra)*exp(-rl*Ra.w)*smoothstep(0.,.16,rl)*smoothstep(Rw.x,Rw.y,dot(rr/(rl+1e-4),R.zw))*(.12+.88*smoothstep(.02,.3,l));`);
    if (f.drops) o.push('c*=1.+dr.z*.35-.5*length(dr.xy)*8.;');
    o.push('gl_FragColor=vec4(c+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*I/255.,1.);}');
    return o.join('\n');
  }

  /* ---------- what flies through the air: small squares, their way is worked out by the graphics chip ---------- */
  const FLYV = body => `precision highp float;attribute vec2 c;attribute vec4 s;uniform float T,I;uniform vec2 X,P;uniform vec4 U,E;uniform vec3 c1,c2;varying vec2 v;varying vec4 o;
void main(){vec2 p,z;float a=1.,r=0.;vec3 k=c1;${body}
p+=P*(.6+1.6*s.z);vec2 e=c*z;e=vec2(e.x*cos(r)-e.y*sin(r),e.x*sin(r)+e.y*cos(r));p+=e;v=c;o=vec4(k,a*U.x*I);gl_Position=vec4(p.x/X.x*2.-1.,1.-p.y/X.y*2.,0.,1.);}`;
  const FLYF = body => `precision highp float;varying vec2 v;varying vec4 o;void main(){float e=max(0.,1.-dot(v,v));${body}}`;
  const SOFT = 'e*=e;gl_FragColor=vec4(o.rgb*o.a*e,0.);';
  /* U = strength, speed, two own numbers; E = own place, in points of the box */
  const WAY = {
    dust: [`float y=mod(s.y*X.y-T*U.y*mix(4.,15.,s.z),X.y*1.04)-X.y*.02;p=vec2(s.x*X.x+sin(T*U.y*(.15+.3*s.w)+s.y*50.)*14.,y);z=vec2(mix(2.2,7.,s.w*s.w));
a=mix(.16,.62,s.z)*(.55+.45*sin(T*U.y*(.4+1.2*s.w)+s.x*60.));if(s.w>.93){z*=2.6;a*=.3;}a*=smoothstep(E.x-.04*X.y,E.x+.1*X.y,y)*(1.-smoothstep(E.y-.1*X.y,E.y+.04*X.y,y));`, SOFT],
    embers: [`float l=fract(T*U.y*(.045+.06*s.w)+s.x);p=E.xy+vec2((s.y-.5)*E.z+sin(l*7.+s.z*40.)*(6.+26.*l)+l*18.,-l*(.3+.45*s.z)*X.y);z=vec2(mix(2.,5.5,s.w*s.w)*(1.-.5*l));
a=smoothstep(0.,.08,l)*pow(1.-l,1.4)*(.75+.25*sin(T*7.*(.6+s.w)+s.y*50.));k=mix(c1+vec3(.12,.3,.25),c1*vec3(1.,.62,.5),l);`, SOFT],
    snow: [`float y=mod(s.y*X.y*1.06+T*U.y*mix(15.,42.,s.z),X.y*1.06)-X.y*.03;p=vec2(mod(s.x*X.x*1.1+T*U.y*U.z*mix(2.,9.,s.z)+sin(T*U.y*(.3+.5*s.w)+s.y*40.)*mix(5.,16.,s.z),X.x*1.1)-X.x*.05,y);
z=vec2(mix(1.6,4.6,s.z*s.z));a=mix(.2,.75,s.w);`, 'e=smoothstep(0.,.7,e);gl_FragColor=vec4(o.rgb*o.a*e,0.);'],
    rain: [`float l=mix(11.,27.,s.z),y=mod(s.y*X.y*1.2+T*U.y*mix(430.,780.,s.z),X.y*1.2)-X.y*.1;p=vec2(mod(s.x*X.x*1.2-y*U.z+T*3.,X.x*1.2)-X.x*.1,y);z=vec2(mix(.55,1.05,s.z),l);r=atan(U.z);a=mix(.05,.2,s.w);`,
      'gl_FragColor=vec4(o.rgb*o.a*(1.-v.x*v.x)*(.5-.5*v.y)*smoothstep(-1.,-.8,v.y),0.);'],
    leaves: [`float t=T*U.y,h=E.x*1.05,y=mod(s.y*h*1.3+t*mix(15.,31.,s.z),h*1.3)-X.y*.05;p=vec2(s.x*X.x*1.1+sin(t*(.5+.6*s.w)+s.y*20.)*24.+(y/X.y-.5)*30.,y);
float f=cos(t*(.8+.9*s.w)+s.x*30.),b=mix(4.6,9.5,s.z*s.z);z=vec2(b,b*(abs(f)*.85+.15));r=t*(.25+.5*s.w)*(s.y>.5?1.:-1.)+s.x*9.;k=mix(c1,c2,s.w)*(.62+.38*f);a=mix(.45,.85,s.w)*(1.-smoothstep(h-.09*X.y,h,y));`,
      'float w=.52*(1.-v.x*v.x)*(1.+.3*v.x),g=smoothstep(w,w-.2,abs(v.y))*o.a;gl_FragColor=vec4(o.rgb*(1.-.35*smoothstep(.12,.0,abs(v.y)))*g,g);']
  };

  /* ---------- the graphics chip ---------- */
  let gl = null, dead = false, buf, noise, black, progs = {}, got = new Map();
  function open() {
    if (gl || dead) return !!gl;
    const o = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' };
    gl = cv.getContext('webgl', o) || cv.getContext('experimental-webgl', o);
    if (gl) { const h = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT); if (!h || !h.precision) gl = null; }
    if (!gl) { dead = true; return false; }
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; halt(); });
    cv.addEventListener('webglcontextrestored', () => { lost = false; fill(); const s = scene; scene = null; cv.remove(); if (s && on) start(s.box, s.k); });
    fill(); return true;
  }
  let lost = false;
  function fill() {
    progs = {}; got = new Map(); let r = 7; const rnd = () => { r = Math.imul(r ^ r >>> 15, 2246822519) + 0x9E3779B9 | 0; let x = r; x = Math.imul(x ^ x >>> 13, 3266489917); return ((x ^ x >>> 16) >>> 0) / 4294967296; };
    const V = new Float32Array(160 * 36); let i = 0;
    for (let k = 0; k < 160; k++) { const s = [rnd(), rnd(), rnd(), rnd()]; for (const c of [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]]) { V.set(c, i); V.set(s, i + 2); i += 6; } }
    buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, V, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 8);
    const px = new Uint8Array(64 * 64 * 4); for (let k = 0; k < px.length; k++) px[k] = rnd() * 256;
    noise = tex(px, 64, true); black = tex(new Uint8Array(4), 1); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  function tex(src, size, repeat) {
    const t = gl.createTexture(), w = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.bindTexture(gl.TEXTURE_2D, t);
    if (size) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, src); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, w], [gl.TEXTURE_WRAP_T, w], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }
  function program(vs, fs) {
    const id = vs + fs; if (progs[id]) return progs[id];
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); p[t] = h; }
    gl.bindAttribLocation(p, 0, 'c'); gl.bindAttribLocation(p, 1, 's'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('fx: ' + (gl.getShaderInfoLog(p[gl.FRAGMENT_SHADER]) || gl.getShaderInfoLog(p[gl.VERTEX_SHADER]) || gl.getProgramInfoLog(p)));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i), name = a.name.replace('[0]', ''); u[name] = gl.getUniformLocation(p, a.name); }
    /* put({name: number or list}) hands the numbers over; anything the shader does not use is left out */
    p.put = o => { for (const k in o) { const l = u[k], x = [].concat(o[k]); if (!l) continue; const size = k === 'L' ? 4 : k === 'Lg' ? 1 : x.length; gl[`uniform${size}fv`](l, x); } };
    gl.useProgram(p); for (const [i, k] of ['A', 'M', 'N'].entries()) if (u[k]) gl.uniform1i(u[k], i);
    return progs[id] = p;
  }

  /* ---------- one photo at a time ---------- */
  const api = { dir: 'bg/', start, stop, toggle, peek };
  let on = true, turn = 0, raf = 0, last = 0, t = 0, scene = null, gone = null;
  let q = 1, slow = 0, seen = 0;                       /* resolution, learned from how fast the pictures come */
  let mx = 0, my = 0, tx = 0, ty = 0;                  /* the mouse, softly followed */
  const pic = async src => { const i = new Image(); i.src = src; await i.decode(); return i; };

  async function textures(k, s) {
    if (got.has(k)) { const g = got.get(k); got.delete(k); got.set(k, g); return g; }
    const need = MASKED.some(n => s.f[n]) && s.p.mask !== false;
    const [im, mk] = await Promise.all([pic(api.dir + k + '.webp'), need ? pic(api.dir + k + '-m.webp').catch(() => null) : null]);
    return { im, mk };
  }
  function keepTex(k, g) {
    if (got.has(k)) return got.get(k);
    const e = { photo: tex(g.im), mask: g.mk ? tex(g.mk) : null }; got.set(k, e);
    while (got.size > 3) { const [o, x] = got.entries().next().value; got.delete(o); gl.deleteTexture(x.photo); if (x.mask) gl.deleteTexture(x.mask); }
    return e;
  }

  /* the visible part of the photo, the same as background-size:cover with background-position x y */
  function size() {
    const s = scene, p = s.p, W = s.box.clientWidth, H = s.box.clientHeight; if (!W || !H) return false;
    const z = Math.max(W / p.w, H / p.h), D = Math.min(1.5, devicePixelRatio || 1, 1.15 / z) * q, fw = W / (p.w * z), fh = H / (p.h * z);
    const cw = Math.max(1, Math.round(W * D)), ch = Math.max(1, Math.round(H * D)); if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    s.W = W; s.H = H; s.crop = [(1 - fw) * p.x, (1 - fh) * p.y, fw, fh]; return true;
  }
  const at = (x, y) => { const c = scene.crop; return [(x - c[0]) / c[2] * scene.W, (y - c[1]) / c[3] * scene.H]; };

  /* numbers that stay the same while a photo is shown */
  function ready() {
    const s = scene, { f, lights } = s, way = d => [Math.cos(d * Math.PI / 180), Math.sin(d * Math.PI / 180)];
    const m = s.main = program(PLAIN, photoShader(s, !!s.tex.mask)), o = { C: s.crop, S: s.asp, H: s.horizon }; gl.useProgram(m);
    if (f.water) { o.W = [f.water.a, f.water.v, f.water.size, f.water.glit * f.water.a]; o.Wd = way(f.water.dir); }
    if (f.clouds) { o.K = [f.clouds.a, f.clouds.v, f.clouds.shade]; o.Kd = way(f.clouds.dir); }
    if (f.sway) o.B = [f.sway.a, f.sway.v]; if (f.drops) o.D = [f.drops.a, f.drops.v, f.drops.size];
    if (f.fog) { o.G = [f.fog.a, f.fog.v, ...f.fog.y]; o.Gc = rgb(f.fog.col); }
    if (f.stars) o.Z = [f.stars.a, f.stars.v, f.stars.add, f.stars.y];
    if (f.rays) { const a = f.rays.at || lights[0] || [.5, 0]; const h = f.rays.wide * Math.PI / 360; o.R = [f.rays.a, f.rays.v, ...way(f.rays.dir)]; o.Rw = f.rays.wide < 360 ? [Math.cos(h), Math.cos(h * .4)] : [-3, -1]; o.Ra = [a[0] * s.asp, a[1], f.rays.n, 1 / f.rays.reach]; o.Rc = rgb(f.rays.col); }
    if (f.glow) o.Lc = rgb(f.glow.col); m.put(o);
    s.fly = FLY.filter(n => f[n]).map(n => {
      const e = f[n], g = program(FLYV(WAY[n][0]), FLYF(WAY[n][1])), col = [].concat(e.col), u = { X: [s.W, s.H], U: [e.a, e.v, 0, 0], E: [0, 0, 0, 0], c1: rgb(col[0]), c2: rgb(col[1] || col[0]) }; gl.useProgram(g);
      if (n === 'rain') u.U[2] = e.slant; if (n === 'snow') u.U[2] = e.wind;
      if (n === 'dust') u.E = [at(0, e.y[0])[1], at(0, e.y[1])[1], 0, 0]; if (n === 'leaves') u.E = [at(0, e.y)[1], 0, 0, 0];
      if (n === 'embers') { const [x, y] = at(e.at[0], e.at[1]); u.E = [x, y, (e.at[2] || .2) * s.W, 0]; }
      g.put(u); return { g, n: Math.min(160, e.n) * 6 };
    });
  }
  const wob = (t, o) => Math.sin(t + o) * .5 + Math.sin(t * 2.31 + 1.7 + o * 3) * .3 + Math.sin(t * 4.73 + 4.1 + o * 5) * .2;
  function draw() {
    const s = scene, i = Math.min(1, t / 2.4), I = i * i * (3 - 2 * i), { f, lights } = s, P = [mx * .0055, my * .004];
    gl.viewport(0, 0, cv.width, cv.height); gl.disable(gl.BLEND); gl.useProgram(s.main);
    [s.tex.photo, s.tex.mask || black, noise].forEach((x, k) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, x); });
    const o = { T: t, I, P };
    if (lights.length && (f.glow || f.flicker)) {
      o.L = []; o.Lg = []; lights.forEach((l, k) => { o.L.push(l[0] * s.asp, l[1], 1 / (l[2] || .3), f.flicker ? f.flicker.a * (l[3] ?? 1) * .13 * wob(t * 2.1 * f.flicker.v, k * 2.4) : 0); o.Lg.push(f.glow ? f.glow.a * (l[3] ?? 1) * (.075 + .035 * Math.sin(t * .8 * f.glow.v + k * 1.9)) : 0); });
    }
    s.main.put(o); gl.drawArrays(gl.TRIANGLES, 0, 6);
    if (s.fly.length) { gl.enable(gl.BLEND); const w = [-mx * 5, -my * 4]; s.fly.forEach(({ g, n }) => { gl.useProgram(g); g.put({ T: t, I, P: w }); gl.drawArrays(gl.TRIANGLES, 0, n); }); }
  }

  function frame(now) {
    if (!cv.isConnected) return halt();
    raf = requestAnimationFrame(frame); const gap = now - last; if (gap < 30) return;      /* about 30 pictures a second is plenty */
    last = now; t += Math.min(.1, gap / 1000); mx += (tx - mx) * .06; my += (ty - my) * .06; pace(gap); if (scene) draw();
  }
  /* pictures come too slowly: draw with fewer pixels; if even that is too much for this device, keep the still photo */
  function pace(gap) {
    if (gap > 400) return; seen++; if (gap > 50) slow++;
    if (seen < 45) return; const bad = slow / seen > .5; seen = slow = 0; if (!bad) return;
    if (q > .45) { q *= .75; size(); ready(); } else { on = false; dead = true; stop(); }
  }
  function halt() { cancelAnimationFrame(raf); raf = 0; }
  function go() { halt(); last = performance.now(); raf = requestAnimationFrame(frame); }

  /* the canvas leaves a post softly, then it is free for the next one */
  function leave() {
    if (gone) return gone; if (!cv.isConnected || !raf) { halt(); cv.remove(); scene = null; return Promise.resolve(); }
    const a = cv.animate ? cv.animate({ opacity: [getComputedStyle(cv).opacity, 0] }, { duration: 170, fill: 'forwards' }) : null;
    return gone = new Promise(r => setTimeout(() => { halt(); cv.remove(); if (a) a.cancel(); scene = gone = null; r(); }, a ? 170 : 0));
  }
  function stop() { turn++; leave(); }
  async function start(box, k) {
    if (!on || CALM || !PHOTO[k] || !box) return stop();
    if (!open()) return Flat.start(box, k); if (lost) { scene = { box, k }; return; }
    if (scene && scene.box === box && scene.k === k && cv.parentNode === box && !gone) { if (size()) { ready(); draw(); } return; }
    const me = ++turn, s = settings(k); let g;
    try { [g] = await Promise.all([textures(k, s), leave()]); } catch { return; }
    if (me !== turn || !on || lost || !box.isConnected) return;
    scene = { ...s, box, k, tex: g.im ? keepTex(k, g) : g }; if (!size()) { scene = null; return; }
    try { ready(); } catch (e) { console.warn(e.message); scene = null; return; }
    t = 0; seen = slow = 0; draw(); box.append(cv); if (!document.hidden) go();
  }
  function toggle(v) { on = v; if (!v) stop(); }
  /* for trying a photo out: the picture at a given second, drawn at once */
  function peek(sec) { halt(); t = sec; draw(); return cv; }

  document.addEventListener('visibilitychange', () => { if (dead) return Flat.pause(document.hidden); if (document.hidden) halt(); else if (scene && cv.isConnected && !lost) go(); });
  if (!CALM && matchMedia('(hover:hover) and (pointer:fine)').matches) addEventListener('pointermove', e => { tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  const Flat = { start() {}, pause() {} };
  return api;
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
async function picture({ photo, font, who, text, open, close, title, line, extra, cover, deep }) {
  const W = 1080, H = 1920, c = document.createElement('canvas'), g = c.getContext('2d'), p = PHOTO[photo]; c.width = W; c.height = H;
  const im = new Image(); im.src = `bg/${photo}.webp`; await im.decode();
  const s = Math.max(W / p.w, H / p.h); g.drawImage(im, -(p.w * s - W) * p.x, -(p.h * s - H) * p.y, p.w * s, p.h * s);
  const sh = g.createLinearGradient(0, 0, 0, H); sh.addColorStop(0, '#07090dA0'); sh.addColorStop(.25, '#07090d40'); sh.addColorStop(.62, '#07090d30'); sh.addColorStop(1, '#07090dE6'); g.fillStyle = sh; g.fillRect(0, 0, W, H); if (deep) { g.fillStyle = '#04070c85'; g.fillRect(0, 0, W, H); }
  if (cover) {
    await Promise.all(['90px Strong', '600 40px Ui', '50px Pen'].map(f => document.fonts.load(f, 'aāḥ'))); const T = cover.toUpperCase().split(' '); let z = 172, L;
    for (;; z -= 4) { g.font = `${z}px Strong, Naskh, sans-serif`; L = ['']; for (const w of T) { const k = L.length - 1, n = L[k] ? L[k] + ' ' + w : w; if (L[k] && g.measureText(n).width > W - 150) L.push(w); else L[k] = n; } if (z < 60 || (L.length * z < H * .42 && L.every(l => g.measureText(l).width <= W - 150))) break; }
    let y = H * .40 - L.length * z / 2 + z / 2; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#000d'; g.shadowBlur = 30; g.fillStyle = '#eef4f7'; L.forEach(l => { g.fillText(l, W / 2, y); y += z; });
    g.strokeStyle = g.fillStyle = p.ac; g.lineWidth = 5; g.beginPath(); g.moveTo(W / 2 - 200, y); g.lineTo(W / 2 + 190, y); g.quadraticCurveTo(W / 2 + 212, y, W / 2 + 212, y + 20); g.stroke(); g.beginPath(); g.arc(W / 2 - 216, y, 9, 0, 7); g.fill(); y += 74;
    for (const [t, w, z0] of [[title, 600, 42], [line, 400, 34]]) { let k = z0; do { g.font = `${w} ${k}px Ui, Naskh, sans-serif`; } while (g.measureText(t).width > W - 120 && --k > 18); g.fillText(t, W / 2, y); y += 56; g.fillStyle = '#cfd8e0'; }
    g.font = '50px Pen, serif'; g.fillStyle = '#ffffffb8'; g.fillText('athari ilm', W / 2, H - 96); return new Promise(r => c.toBlob(r, 'image/png'));
  }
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
