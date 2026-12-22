/* Platz-Simulator: Schleife A in 3D. Schlag mit der Kamera (Schwungerkennung) oder ohne Kamera per Tippen.
   Gelände aus simA.js, Flächen und Bäume aus der Platzkarte (OpenStreetMap). Ballflug mit Luftwiderstand und Auftrieb,
   auf dem Boden Aufprall, Rollen, Hangabtrieb; Bunker bremsen hart, Wasser kostet einen Strafschlag, Aus heißt zurück. */
{
const C = window.CAD, $ = C.$, clamp = C.clamp;
const SIM = {on:false};
const HOLES = ['A1','A2','A3','A4','A5','A6','A7','A8','A9'];
const PT = ['pt','Putter','p',3,'P'];
let T3 = null, R = null;   // three.js-Modul, Szene

/* ---------- Gelände und Flächen ---------- */
const D = SIMA, [LO,LA] = D.o, b64 = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i=0;i<b.length;i++) a[i] = b.charCodeAt(i); return new Uint16Array(a.buffer); };
const TZ = b64(D.t), GZ = Object.fromEntries(Object.entries(D.g).map(([k,g]) => [k,{x0:g[0],y0:g[1],w:g[2],h:g[3],m:g[4],z:b64(g[5])}]));
const W = (D.nx-1)*D.s, Hh = (D.ny-1)*D.s;
const L = p => [(p[0]-LO)*D.kx,(p[1]-LA)*D.ky];
const tH = (x,y) => { const fx = clamp(x/D.s,0,D.nx-1.001), fy = clamp(y/D.s,0,D.ny-1.001), i = fx|0, j = fy|0, a = fx-i, b = fy-j, n = D.nx;
  return D.base+((TZ[j*n+i]*(1-a)+TZ[j*n+i+1]*a)*(1-b)+(TZ[(j+1)*n+i]*(1-a)+TZ[(j+1)*n+i+1]*a)*b)/100; };
const gH = (g,x,y) => { const fx = clamp(x-g.x0,0,g.w-1.001), fy = clamp(y-g.y0,0,g.h-1.001), i = fx|0, j = fy|0, a = fx-i, b = fy-j, n = g.w;
  return g.m+((g.z[j*n+i]*(1-a)+g.z[j*n+i+1]*a)*(1-b)+(g.z[(j+1)*n+i]*(1-a)+g.z[(j+1)*n+i+1]*a)*b)/100; };
const GL = Object.values(GZ);
const hAt = (x,y) => { const t = tH(x,y); for (const g of GL) { const u = x-g.x0, v = y-g.y0; if (u>=0 && v>=0 && u<g.w-1 && v<g.h-1) { const a = Math.min(1,Math.min(u,v,g.w-1-u,g.h-1-v)/6); return t*(1-a)+gH(g,x,y)*a; } } return t; };
const grad = (x,y) => [(hAt(x+.5,y)-hAt(x-.5,y)),(hAt(x,y+.5)-hAt(x,y-.5))];

const inP = (p,c) => { let r = false; for (let i=0,j=c.length-1;i<c.length;j=i++) if ((c[i][1]>p[1])!==(c[j][1]>p[1]) && p[0]<(c[j][0]-c[i][0])*(p[1]-c[i][1])/(c[j][1]-c[i][1])+c[i][0]) r = !r; return r; };
const box = c => { let a = 1e9, b = 1e9, e = -1e9, f = -1e9; for (const p of c) { a = Math.min(a,p[0]); b = Math.min(b,p[1]); e = Math.max(e,p[0]); f = Math.max(f,p[1]); } return [a,b,e,f]; };
const inside = c => c.some(p => p[0]>-50 && p[1]>-50 && p[0]<W+50 && p[1]<Hh+50);
let F = null;   // Flächen in lokalen Metern
const feats = () => { if (F) return F; const PL = C.PL; F = {};
  for (const k of ['gr','bu','wa','fw','te','wo','bl','rd','pa','ra']) F[k] = (PL[k]||[]).map((c,i) => ({c:c.map(L),i})).filter(o => inside(o.c)).map(o => ({...o,b:box(o.c)}));
  F.cs = C.PL.cs.map(p => p[0].map(L));
  F.tr = C.PL.tr.map(t => { const [x,y] = L(t); return {x,y,r:Math.max(1.6,t[2]),h:Math.min(24,7+t[2]*1.9)}; }).filter(t => t.x>-30 && t.y>-30 && t.x<W+30 && t.y<Hh+30);
  F.tg = new Map(); for (const t of F.tr) { const k = Math.floor(t.x/20)+','+Math.floor(t.y/20); (F.tg.get(k) || F.tg.set(k,[]).get(k)).push(t); }
  F.fwBear = {}; for (const k in C.PL.holes) { const H = C.PL.holes[k], l = H.line.map(L), a = l[0], b = l[l.length-1]; const fi = PLATZ.ho[k].f; if (fi!=null) F.fwBear[fi] = Math.atan2(b[1]-a[1],b[0]-a[0]); }
  return F; };
const hit = (k,p) => F[k].some(o => p[0]>=o.b[0] && p[0]<=o.b[2] && p[1]>=o.b[1] && p[1]<=o.b[3] && inP(p,o.c));
const surf = p => { if (!F.cs.some(c => inP(p,c))) return 'aus'; if (hit('wa',p)) return 'wasser'; if (hit('bu',p)) return 'bunker'; if (hit('gr',p)) return 'gruen'; if (hit('te',p)) return 'abschlag'; if (hit('fw',p)) return 'fairway'; if (hit('wo',p)) return 'wald'; return 'rough'; };
const LIE = {aus:'Aus',wasser:'Wasser',bunker:'Bunker',gruen:'Grün',abschlag:'Abschlag',fairway:'Fairway',wald:'Wald',rough:'Rough'};
/* Rollreibung (Anteil von g), Aufprall: Rückprall und Bremsung */
const GROUND = {gruen:{mu:.065,e:.22,f:.35},fairway:{mu:.2,e:.32,f:.3},abschlag:{mu:.2,e:.3,f:.3},rough:{mu:.5,e:.15,f:.55},wald:{mu:.8,e:.1,f:.7},bunker:{mu:4,e:0,f:1},aus:{mu:.5,e:.15,f:.55},wasser:{mu:9,e:0,f:1}};

/* ---------- Ballflug ---------- */
const G = 9.81, KD = .0042;
const clubP = c => { const lo = c[0]==='pt' ? 3 : (C.S.lofts?.[c[0]] ?? c[3]); return {la:(4+lo*.52)*Math.PI/180, cl:.0019+lo*.000032, lo}; };
const flyFlat = (v,p,side = 0) => { let x = 0, z = 0, vx = v*Math.cos(p.la), vz = v*Math.sin(p.la), cl = p.cl, t = 0; const dt = 1/120;
  while (t<15) { const s = Math.hypot(vx,vz); vx += (-KD*s*vx - cl*s*vz)*dt; vz += (-G - KD*s*vz + cl*s*vx)*dt; cl *= Math.exp(-dt/7); x += vx*dt; z += vz*dt; t += dt; if (z<0 && vz<0) return x; } return x; };
const vFor = (dist,p) => { let a = 5, b = 95; for (let k=0;k<26;k++) { const m = (a+b)/2; if (flyFlat(m,p)<dist) a = m; else b = m; } return (a+b)/2; };

/* Ganzer Schlag auf dem echten Gelände. Liefert Bahn [t,x,y,z] und Endlage. */
const simulate = sh => { feats(); const out = [], {x0,y0} = sh, z0 = hAt(x0,y0)+.02; const dir = sh.dir, ux = Math.cos(dir), uy = Math.sin(dir);
  let x = x0, y = y0, z = z0, vh = sh.v*Math.cos(sh.la), vx = vh*ux, vy = vh*uy, vz = sh.v*Math.sin(sh.la), cl = sh.cl, t = 0, air = sh.v*Math.sin(sh.la)>.3, land = null, hitT = new Set(), holed = false, bounces = 0, carry = 0;
  const pin = sh.pin, dt = 1/240; let last = -1, stopT = 0;
  while (t<40) {
    if (air) { const s = Math.hypot(vx,vy,vz), sx = -vy/(Math.hypot(vx,vy)||1), sy = vx/(Math.hypot(vx,vy)||1), hs = Math.hypot(vx,vy);
      const lift = cl*s, ax = -KD*s*vx - lift*vz*vx/(hs||1) + sh.side*lift*s*sx*.9, ay = -KD*s*vy - lift*vz*vy/(hs||1) + sh.side*lift*s*sy*.9, az = -G - KD*s*vz + lift*hs;
      vx += ax*dt; vy += ay*dt; vz += az*dt; cl *= Math.exp(-dt/7); x += vx*dt; y += vy*dt; z += vz*dt;
      /* Bäume: durch die Krone fliegen bremst und lenkt ab */
      const gz = hAt(x,y), key = Math.floor(x/20)+','+Math.floor(y/20);
      for (const tr of F.tg.get(key)||[]) { if (hitT.has(tr)) continue; const d = Math.hypot(x-tr.x,y-tr.y), hz = z-gz; if (d<tr.r*.85 && hz>1 && hz<tr.h) { hitT.add(tr); const a = Math.random()*Math.PI*2, k = .15+Math.random()*.2, s2 = Math.hypot(vx,vy,vz)*k; vx = Math.cos(a)*s2*.6+vx*k*.4; vy = Math.sin(a)*s2*.6+vy*k*.4; vz = -Math.abs(vz)*k; sh.tree = 1; } }
      if (z<=gz) { z = gz; const sf = surf([x,y]); if (!land) { land = {x,y,s:sf}; carry = Math.hypot(x-x0,y-y0); }
        if (sf==='wasser' || sf==='aus') { out.push([t,x,y,z]); return {path:out,end:{x,y},lie:sf,land,carry,holed}; }
        if (Math.hypot(x-pin[0],y-pin[1])<.12 && Math.hypot(vx,vy)<6) { holed = true; out.push([t,pin[0],pin[1],z-.08]); return {path:out,end:{x:pin[0],y:pin[1]},lie:'loch',land,carry,holed}; }
        const g = grad(x,y), n = [-g[0],-g[1],1], nl = Math.hypot(...n); n[0] /= nl; n[1] /= nl; n[2] /= nl; const vn = vx*n[0]+vy*n[1]+vz*n[2], P = GROUND[sf];
        const tx = vx-vn*n[0], ty = vy-vn*n[1], tz = vz-vn*n[2], spinBite = sf==='gruen' ? clamp((sh.lo-20)/60,0,.6) : 0, f = clamp(P.f+spinBite,0,1);
        vx = tx*(1-f)-vn*n[0]*P.e; vy = ty*(1-f)-vn*n[1]*P.e; vz = tz*(1-f)-vn*n[2]*P.e; bounces++;
        if (Math.abs(vn)*P.e<1.2 || bounces>6) { air = false; z = gz; vz = 0; } }
    } else {
      const sf = surf([x,y]), P = GROUND[sf]; if (sf==='wasser' || sf==='aus') { out.push([t,x,y,hAt(x,y)]); return {path:out,end:{x,y},lie:sf,land:land||{x,y,s:sf},carry,holed}; }
      const g = grad(x,y), sp = Math.hypot(vx,vy), dpin = Math.hypot(x-pin[0],y-pin[1]);
      if (dpin<.06 && sp<1.4 || dpin<.03 && sp<1.9) { holed = true; out.push([t,pin[0],pin[1],hAt(x,y)-.08]); return {path:out,end:{x:pin[0],y:pin[1]},lie:'loch',land:land||{x,y,s:sf},carry,holed}; }
      const gn = Math.hypot(1,g[0],g[1]), sx = -G*g[0]/gn, sy = -G*g[1]/gn, sa = Math.hypot(sx,sy), fr = P.mu*G;
      if (sp<.05 && sa<fr*1.15) { stopT += dt; vx = vy = 0; if (stopT>.08) break; }
      else { stopT = 0; let nvx = vx+sx*dt, nvy = vy+sy*dt; const ns = Math.hypot(nvx,nvy); if (ns>1e-6) { const k = Math.max(0,ns-fr*dt)/ns; nvx *= k; nvy *= k; } vx = nvx; vy = nvy; }
      x += vx*dt; y += vy*dt; z = hAt(x,y); if (!land) land = {x,y,s:sf}; }
    t += dt; if (t-last>=1/60) { out.push([t,x,y,z]); last = t; } }
  out.push([t,x,y,hAt(x,y)]); return {path:out,end:{x,y},lie:surf([x,y]),land:land||{x,y},carry,holed}; };

/* ---------- Spielstand ---------- */
const st = () => C.S.sim ||= {k:'A1',b:null,n:0,card:{},hist:[]};
const hole = () => C.PL.holes[st().k], par = k => C.holeOf(k).par;
const pinOf = k => L(C.PL.holes[k].g), teeOf = k => { const H = C.PL.holes[k]; return L(H.t[C.S.tee] || Object.values(H.t)[0]); };
const ball = () => st().b || teeOf(st().k);
const dist = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
const bag = () => C.CLUBS.filter(c => C.S.inBag.includes(c[0]));
const cr = c => c[0]==='pt' ? 0 : C.carry(c);
const pickClub = () => { const b = ball(), s = surf(b), rem = dist(b,pinOf(st().k)); if (s==='gruen' || rem<8 && s!=='bunker') return PT;
  let cs = bag(); if (!st().n || s==='abschlag') {} else cs = cs.filter(c => c[0]!=='d'); if (s==='bunker' && rem<60) { const w = cs.find(c => c[0]==='sw') || cs.at(-1); return w; }
  const ok = cs.filter(c => cr(c)*1.06>=rem); return ok.length ? ok.at(-1) : cs[0]; };
/* Zielpunkt: entlang der Bahn so weit, wie der Schläger trägt, oder gleich die Fahne */
const aimAt = club => { const b = ball(), k = st().k, pin = pinOf(k), rem = dist(b,pin), d = club[0]==='pt' ? rem : cr(club)*1.05;
  if (d>=rem*.92) return pin; const line = [...C.PL.holes[k].line.map(L).slice(0,-1),pin]; let best = null, bd = 1e9;
  for (let i=1;i<line.length;i++) { const a = line[i-1], c = line[i], n = Math.max(2,Math.ceil(dist(a,c)/4)); for (let j=0;j<=n;j++) { const p = [a[0]+(c[0]-a[0])*j/n,a[1]+(c[1]-a[1])*j/n]; if (dist(p,pin)>rem) continue; const e = Math.abs(dist(p,b)-d); if (e<bd) { bd = e; best = p; } } }
  return best || pin; };

/* ---------- 3D ---------- */
const V = (x,y,h) => new T3.Vector3(x,h,-y);
const paint = () => { const S = 4096, s = S/Math.max(W,Hh), cv = document.createElement('canvas'); cv.width = Math.ceil(W*s); cv.height = Math.ceil(Hh*s); const g = cv.getContext('2d');
  const P = (c) => { g.beginPath(); c.forEach((p,i) => g[i?'lineTo':'moveTo'](p[0]*s,(Hh-p[1])*s)); g.closePath(); };
  const noise = (col,dots,a) => { const n = document.createElement('canvas'); n.width = n.height = 128; const q = n.getContext('2d'); q.fillStyle = col; q.fillRect(0,0,128,128); for (let i=0;i<dots;i++) { q.fillStyle = `rgba(${Math.random()<.5?'0,20,0':'255,255,200'},${a*Math.random()})`; q.fillRect(Math.random()*128,Math.random()*128,1+Math.random()*2,1+Math.random()*2); } return g.createPattern(n,'repeat'); };
  g.fillStyle = noise('#3d7634',900,.18); g.fillRect(0,0,cv.width,cv.height);
  g.fillStyle = noise('#2c5a2a',700,.25); for (const o of F.wo) { P(o.c); g.fill(); }
  const stripes = (o,col,col2,w) => { g.save(); P(o.c); g.clip(); g.fillStyle = col; g.fill(); const a = F.fwBear[o.i] ?? 0, [x0,y0,x1,y1] = o.b, cx = (x0+x1)/2*s, cy = (Hh-(y0+y1)/2)*s, R = Math.hypot(x1-x0,y1-y0)*s; g.translate(cx,cy); g.rotate(-a+Math.PI/2); g.fillStyle = col2; for (let k=-R;k<R;k+=w*2*s) g.fillRect(k,-R,w*s,2*R); g.restore(); };
  for (const o of F.fw) { g.lineWidth = 2.2*s; g.strokeStyle = '#4b8a3e'; P(o.c); g.stroke(); stripes(o,'#5c9e47','rgba(255,255,230,.07)',7); }
  for (const o of F.te) stripes(o,'#62a84c','rgba(255,255,230,.08)',2);
  for (const o of F.gr) { g.lineWidth = 3*s; g.strokeStyle = '#5aa047'; P(o.c); g.stroke(); stripes(o,'#79c25c','rgba(255,255,230,.06)',1.6); }
  for (const o of F.bu) { g.lineWidth = 1.4*s; g.strokeStyle = '#a99360'; P(o.c); g.stroke(); g.fillStyle = noise('#e7d7a6',500,.2); g.fill(); }
  for (const o of F.wa) { g.fillStyle = '#2b6378'; P(o.c); g.fill(); }
  g.lineCap = 'round'; for (const [k,w,col] of [['rd',3.5,'#9c9a8c'],['pa',1.8,'#b7ad8a']]) for (const o of F[k]) { g.lineWidth = w*s; g.strokeStyle = col; g.beginPath(); o.c.forEach((p,i) => g[i?'lineTo':'moveTo'](p[0]*s,(Hh-p[1])*s)); g.stroke(); }
  for (const o of F.bl) { g.fillStyle = '#8b8172'; P(o.c); g.fill(); }
  const tx = new T3.CanvasTexture(cv); tx.colorSpace = T3.SRGBColorSpace; tx.anisotropy = R.r.capabilities.getMaxAnisotropy(); return tx; };
const uvOf = geo => { const p = geo.attributes.position, uv = new Float32Array(p.count*2); for (let i=0;i<p.count;i++) { uv[i*2] = p.getX(i)/W; uv[i*2+1] = -p.getZ(i)/Hh; } geo.setAttribute('uv',new T3.BufferAttribute(uv,2)); };
const build = () => { feats(); const r = new T3.WebGLRenderer({antialias:true,powerPreference:'high-performance'}); r.setPixelRatio(Math.min(2,devicePixelRatio)); r.outputColorSpace = T3.SRGBColorSpace;
  const sc = new T3.Scene(), cam = new T3.PerspectiveCamera(52,1,.05,3000); R = {r,sc,cam};
  const sky = document.createElement('canvas'); sky.width = 2; sky.height = 256; const sg = sky.getContext('2d'), gr = sg.createLinearGradient(0,0,0,256); gr.addColorStop(0,'#5d9fd6'); gr.addColorStop(.62,'#bfe0f2'); gr.addColorStop(1,'#e8f1e4'); sg.fillStyle = gr; sg.fillRect(0,0,2,256);
  sc.background = new T3.CanvasTexture(sky); sc.background.colorSpace = T3.SRGBColorSpace; sc.fog = new T3.Fog(0xcfe3e6,220,1500);
  sc.add(new T3.HemisphereLight(0xdff0ff,0x4a6a33,1.25)); const sun = new T3.DirectionalLight(0xfff1d6,2.1); sun.position.set(-300,500,200); sc.add(sun);
  /* Boden */
  const geo = new T3.PlaneGeometry(W,Hh,D.nx-1,D.ny-1); geo.rotateX(-Math.PI/2); geo.translate(W/2,0,-Hh/2); const p = geo.attributes.position;
  for (let i=0;i<p.count;i++) p.setY(i,hAt(p.getX(i),-p.getZ(i))); geo.computeVertexNormals(); uvOf(geo);
  const tex = paint(), mat = new T3.MeshLambertMaterial({map:tex}), dc = document.createElement('canvas'); dc.width = dc.height = 256; const dg = dc.getContext('2d'); dg.fillStyle = '#888'; dg.fillRect(0,0,256,256);
  for (let i=0;i<5000;i++) { const v = 90+Math.random()*120|0; dg.strokeStyle = `rgb(${v},${v},${v})`; dg.lineWidth = 1; const x = Math.random()*256, y = Math.random()*256; dg.beginPath(); dg.moveTo(x,y); dg.lineTo(x+(Math.random()-.5)*3,y-2-Math.random()*4); dg.stroke(); }
  const dt = new T3.CanvasTexture(dc); dt.wrapS = dt.wrapT = T3.RepeatWrapping; dt.anisotropy = 4;
  mat.onBeforeCompile = sh => { sh.uniforms.dTex = {value:dt}; sh.uniforms.dRep = {value:new T3.Vector2(W/2.2,Hh/2.2)}; sh.fragmentShader = 'uniform sampler2D dTex; uniform vec2 dRep;\n'+sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb *= .8+.4*texture2D(dTex,vMapUv*dRep).r;'); }; sc.add(new T3.Mesh(geo,mat));
  /* Grüns fein (1 m) */
  for (const g of GL) { const gg = new T3.PlaneGeometry(g.w-1,g.h-1,g.w-1,g.h-1); gg.rotateX(-Math.PI/2); gg.translate(g.x0+(g.w-1)/2,0,-(g.y0+(g.h-1)/2)); const q = gg.attributes.position;
    for (let i=0;i<q.count;i++) q.setY(i,hAt(q.getX(i),-q.getZ(i))+.03); gg.computeVertexNormals(); uvOf(gg); sc.add(new T3.Mesh(gg,mat)); }
  /* Wasser als Fläche */
  for (const o of F.wa) { const sh = new T3.Shape(o.c.map(p => new T3.Vector2(p[0],p[1]))), wg = new T3.ShapeGeometry(sh); wg.rotateX(-Math.PI/2); const lv = Math.min(...o.c.map(p => hAt(...p)))+.15; wg.translate(0,lv,0);
    sc.add(new T3.Mesh(wg,new T3.MeshPhongMaterial({color:0x3d7f98,shininess:90,specular:0x9fd0e0,transparent:true,opacity:.92}))); }
  /* Gebäude */
  for (const o of F.bl) { const sh = new T3.Shape(o.c.map(p => new T3.Vector2(p[0],p[1]))), eg = new T3.ExtrudeGeometry(sh,{depth:6,bevelEnabled:false}); eg.rotateX(-Math.PI/2); eg.translate(0,Math.min(...o.c.map(p => hAt(...p))),0); sc.add(new T3.Mesh(eg,new T3.MeshLambertMaterial({color:0xd8cdb8}))); }
  /* Bäume: Stamm und zwei Kronenteile, als Instanzen */
  const n = F.tr.length, trunk = new T3.InstancedMesh(new T3.CylinderGeometry(.18,.28,1,5),new T3.MeshLambertMaterial({color:0x5a4330}),n);
  const crown = new T3.InstancedMesh(new T3.IcosahedronGeometry(1,1),new T3.MeshLambertMaterial({color:0xffffff,flatShading:true}),n*2); const m = new T3.Matrix4(), col = new T3.Color(), qn = new T3.Quaternion();
  F.tr.forEach((t,i) => { const h0 = hAt(t.x,t.y), tw = t.h*.35; m.compose(V(t.x,t.y,h0+tw/2),qn,new T3.Vector3(1+t.r*.06,tw,1+t.r*.06)); trunk.setMatrixAt(i,m);
    const cr = t.r, k = (i*7919%100)/100; m.compose(V(t.x,t.y,h0+tw+cr*.75),qn,new T3.Vector3(cr,cr*1.05,cr)); crown.setMatrixAt(i*2,m); col.setHSL(.27+k*.07,.42,.2+k*.1); crown.setColorAt(i*2,col);
    m.compose(V(t.x+cr*.25,t.y-cr*.2,h0+tw+cr*1.45),qn,new T3.Vector3(cr*.7,cr*.8,cr*.7)); crown.setMatrixAt(i*2+1,m); col.setHSL(.25+k*.07,.4,.25+k*.1); crown.setColorAt(i*2+1,col); });
  sc.add(trunk,crown);
  /* Ball, Schatten, Flugspur, Ziel, Fahne */
  R.ball = new T3.Mesh(new T3.SphereGeometry(.0214*3,16,12),new T3.MeshLambertMaterial({color:0xffffff,emissive:0x333333})); sc.add(R.ball);
  R.shad = new T3.Mesh(new T3.CircleGeometry(.07,16),new T3.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.35,depthWrite:false})); R.shad.rotation.x = -Math.PI/2; sc.add(R.shad);
  R.trail = new T3.Line(new T3.BufferGeometry(),new T3.LineBasicMaterial({color:0xffe66b})); sc.add(R.trail);
  R.aim = new T3.Mesh(new T3.RingGeometry(1.6,2.2,40),new T3.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.85,depthTest:false})); R.aim.rotation.x = -Math.PI/2; R.aim.renderOrder = 5; sc.add(R.aim);
  R.aimL = new T3.Line(new T3.BufferGeometry(),new T3.LineDashedMaterial({color:0xffffff,dashSize:1.2,gapSize:.9,transparent:true,opacity:.8,depthTest:false})); R.aimL.renderOrder = 5; sc.add(R.aimL);
  R.flag = new T3.Group(); const pole = new T3.Mesh(new T3.CylinderGeometry(.015,.015,2.2,6),new T3.MeshLambertMaterial({color:0xffffff})); pole.position.y = 1.1;
  const fl = new T3.Mesh(new T3.PlaneGeometry(.55,.38),new T3.MeshLambertMaterial({color:0xff4b26,side:T3.DoubleSide})); fl.position.set(.28,1.98,0); R.fl = fl;
  const cup = new T3.Mesh(new T3.CircleGeometry(.054,20),new T3.MeshBasicMaterial({color:0x111111})); cup.rotation.x = -Math.PI/2; cup.position.y = .035; R.flag.add(pole,fl,cup); sc.add(R.flag);
  const el = r.domElement; el.id = 'simCv'; $('simStage').appendChild(el); size(); addEventListener('resize',size);
  /* Ziel verschieben: wischen links/rechts */
  let px = null; el.addEventListener('pointerdown',e => { if (SIM.mode==='aim') px = e.clientX; }); addEventListener('pointerup',() => px = null);
  el.addEventListener('pointermove',e => { if (px==null || SIM.mode!=='aim') return; const d = (e.clientX-px)/innerWidth; px = e.clientX; SIM.off -= d*(SIM.club[0]==='pt' ? .35 : .5); aimDraw(); });
  el.addEventListener('click',() => { if (SIM.mode==='play') SIM.fast = 4; }); };
const size = () => { if (!R) return; const w = innerWidth, h = innerHeight; R.r.setSize(w,h); R.cam.aspect = w/h; R.cam.updateProjectionMatrix(); };

/* ---------- Ablauf ---------- */
const aimDir = () => { const b = ball(), a = SIM.tgt; return Math.atan2(a[1]-b[1],a[0]-b[0])+SIM.off; };
const setClub = c => { SIM.club = c; SIM.tgt = aimAt(c); SIM.off = 0; aimDraw(); panel(); };
const aimDraw = () => { const b = ball(), d = aimDir(), isP = SIM.club[0]==='pt', L0 = isP ? dist(b,pinOf(st().k)) : Math.min(cr(SIM.club),dist(b,pinOf(st().k))), p = [b[0]+Math.cos(d)*L0,b[1]+Math.sin(d)*L0], z = hAt(...p);
  R.aim.position.copy(V(p[0],p[1],z+.15)); R.aim.scale.setScalar(isP ? .18 : clamp(L0/70,.6,2.4)); R.aim.visible = SIM.mode==='aim';
  const pts = []; for (let k=0;k<=30;k++) { const q = [b[0]+(p[0]-b[0])*k/30,b[1]+(p[1]-b[1])*k/30]; pts.push(V(q[0],q[1],hAt(...q)+(isP?.04:.3+Math.sin(k/30*Math.PI)*L0*.12))); }
  R.aimL.geometry.setFromPoints(pts); R.aimL.computeLineDistances(); R.aimL.visible = SIM.mode==='aim'; };
const place = () => { const b = ball(), z = hAt(...b); R.ball.position.copy(V(b[0],b[1],z+.03)); R.shad.position.copy(V(b[0],b[1],z+.04)); const pin = pinOf(st().k); R.flag.position.copy(V(pin[0],pin[1],hAt(...pin))); };
const camAim = (k = 1) => { const b = ball(), d = aimDir(), rem = dist(b,pinOf(st().k)), isP = SIM.club[0]==='pt', near = rem<45, back = isP ? 3.4 : near ? 6 : 11, up = isP ? 1.7 : near ? 3 : 5.5, z = hAt(...b);
  const cp = V(b[0]-Math.cos(d)*back,b[1]-Math.sin(d)*back,Math.max(z,hAt(b[0]-Math.cos(d)*back,b[1]-Math.sin(d)*back))+up), la = isP ? V(b[0]+Math.cos(d)*6,b[1]+Math.sin(d)*6,z) : (() => { const L0 = Math.min(cr(SIM.club)*.8,dist(b,pinOf(st().k))), q = [b[0]+Math.cos(d)*L0,b[1]+Math.sin(d)*L0]; return V(q[0],q[1],hAt(...q)); })();
  R.cam.position.lerp(cp,k); R.look = R.look ? R.look.lerp(la,k) : la; R.cam.lookAt(R.look); };
let raf = 0;
const loop = () => { raf = requestAnimationFrame(loop); const now = performance.now(), dt = Math.min(.05,(now-(SIM.lt||now))/1000); SIM.lt = now;
  R.fl.rotation.y = Math.sin(now/400)*.25;
  const E = r => 1-Math.exp(-dt*r);
  if (SIM.mode==='aim') { camAim(E(4)); }
  else if (SIM.mode==='play') { const sh = SIM.shot; sh.t += dt*(SIM.fast||1); const P = sh.res.path; while (sh.i<P.length-1 && P[sh.i+1][0]<=sh.t) sh.i++;
    const q = P[sh.i], b = V(q[1],q[2],q[3]+.03); R.ball.position.copy(b); const gz = hAt(q[1],q[2]); R.shad.position.copy(V(q[1],q[2],gz+.04));
    const dc = R.cam.position.distanceTo(b); R.ball.scale.setScalar(clamp(dc/30,1,12));
    if (sh.i%3===0 || sh.i===P.length-1) R.trail.geometry.setFromPoints(P.slice(0,sh.i+1).filter((_,k) => k%3===0).map(p => V(p[1],p[2],p[3]+.05)));
    const air = q[3]-gz>.3, nx = P[Math.min(P.length-1,sh.i+8)], hd = Math.atan2(nx[2]-q[2],nx[1]-q[1]) || sh.dir;
    if (air || sh.i<20) { const cp = V(q[1]-Math.cos(sh.dir)*14,q[2]-Math.sin(sh.dir)*14,Math.max(q[3]+3.5,hAt(q[1]-Math.cos(sh.dir)*14,q[2]-Math.sin(sh.dir)*14)+2)); R.cam.position.lerp(cp,E(5)); R.look = R.look.lerp(b,E(14)); }
    else { const cp = V(q[1]-Math.cos(hd)*10+Math.cos(hd+1.4)*6,q[2]-Math.sin(hd)*10+Math.sin(hd+1.4)*6,gz+4.5); R.cam.position.lerp(cp,E(2)); R.look = R.look.lerp(b,E(7)); }
    R.cam.lookAt(R.look); if (sh.i>=P.length-1) done(); }
  else if (SIM.mode==='over') { R.cam.position.lerp(SIM.ov.p,E(SIM.ov.fast?5:2.5)); R.look = R.look.lerp(SIM.ov.l,E(SIM.ov.fast?6:3)); R.cam.lookAt(R.look); }
  R.r.render(R.sc,R.cam); };

/* Schlag ausführen. m kommt aus der Schwungerkennung oder aus dem Tipp-Modus:
   {power: 0..1.15 Anteil der eigenen Weite, start: Startrichtung in Grad, side: Kurve −0.35..0.35, putt: m/s} */
const strike = m => { const b = ball(), c = SIM.club, p = clubP(c), dir = aimDir()+(m.start||0)*Math.PI/180, pin = pinOf(st().k);
  let sh; if (c[0]==='pt') sh = {x0:b[0],y0:b[1],v:m.putt,la:0,cl:0,side:0,lo:3,dir,pin};
  else { const lie = surf(b), lf = lie==='rough' ? .88 : lie==='wald' ? .6 : lie==='bunker' ? (dist(b,pin)<60 ? .9 : .55) : 1, d = Math.max(4,cr(c)*m.power*lf); sh = {x0:b[0],y0:b[1],v:vFor(d,p),la:p.la,cl:p.cl,side:m.side||0,lo:p.lo,dir,pin}; }
  const res = simulate(sh); SIM.mode = 'play'; SIM.fast = 1; SIM.shot = {res,t:0,i:0,dir,from:b,m,c}; R.aim.visible = R.aimL.visible = false; R.trail.geometry.setFromPoints([]); R.look = R.look || R.ball.position.clone();
  $('simPan').classList.add('hide'); $('simMsg').innerHTML = ''; };
const done = () => { const sh = SIM.shot, r = sh.res, s = st(); SIM.mode = 'over'; R.ball.scale.setScalar(1);
  s.n++; let pen = 0, msg = '', end = [r.end.x,r.end.y];
  if (r.lie==='wasser') { pen = 1; let q = [...sh.from]; const P = r.path; for (let i=P.length-1;i>=0;i--) { const p = [P[i][1],P[i][2]]; if (!['wasser','aus'].includes(surf(p)) && P[i][3]-hAt(...p)<.5) { q = p; break; } } end = q; msg = 'Wasser. Ein Strafschlag, du droppst am Ufer.'; }
  else if (r.lie==='aus') { pen = 1; end = sh.from; msg = 'Aus. Ein Strafschlag, nochmal von derselben Stelle.'; }
  s.n += pen; s.b = end; const d = dist(sh.from,[r.end.x,r.end.y]), rem = dist(end,pinOf(s.k));
  s.hist.push({k:s.k,c:sh.c[0],d:Math.round(d),lie:r.lie,m:sh.m.src||'tipp'}); s.hist = s.hist.slice(-200); C.save();
  const P = r.path, mid = P[P.length>>1], top = Math.max(...P.map(q => q[3]));
  SIM.ov = {p:V((sh.from[0]+r.end.x)/2-Math.cos(sh.dir+1.2)*Math.max(18,d*.45),(sh.from[1]+r.end.y)/2-Math.sin(sh.dir+1.2)*Math.max(18,d*.45),top+Math.max(12,d*.35)),l:V(mid[1],mid[2],mid[3])};
  if (r.holed) return holeOut();
  const lie = LIE[surf(end)] || '', unit = rem<30 ? `${rem.toFixed(1).replace('.',',')} m` : `${Math.round(rem)} m`;
  $('simMsg').innerHTML = `<div class="simres"><b>${sh.c[0]==='pt' ? `${d.toFixed(1).replace('.',',')} m` : `${Math.round(d)} m`}</b><span>${msg || `${lie}${sh.c[0]==='pt'?'':`, davon ${Math.round(r.carry)} m in der Luft`}`}</span><em>Noch ${unit} zur Fahne</em></div>`;
  setTimeout(() => { if (SIM.mode!=='over') return; place(); SIM.mode = 'aim'; setClub(pickClub()); R.look = null; camAim(1); $('simMsg').innerHTML = ''; if (SIM.cam) next(); }, msg ? 4200 : 3200); };
const NAMES = {'-3':'Albatros','-2':'Eagle','-1':'Birdie','0':'Par','1':'Bogey','2':'Doppel-Bogey'};
const holeOut = () => { const s = st(), k = s.k, n = s.n, d = n-par(k), nm = n===1 ? 'Hole in One' : NAMES[d] || `${n} Schläge`; s.card[k] = n;
  { const p = pinOf(k), d = SIM.shot.dir, q = [p[0]-Math.cos(d)*3.5+Math.cos(d+1.57)*1.2,p[1]-Math.sin(d)*3.5+Math.sin(d+1.57)*1.2]; SIM.ov = {p:V(q[0],q[1],hAt(...q)+1.6),l:V(p[0],p[1],hAt(...p)+.2),fast:1}; } C.save();
  const ix = HOLES.indexOf(k), last = ix===HOLES.length-1, tot = HOLES.reduce((a,h) => a+(s.card[h]||0),0), tp = HOLES.filter(h => s.card[h]).reduce((a,h) => a+par(h),0);
  $('simMsg').innerHTML = `<div class="simin"><div class="conf">${Array.from({length:40},(_,i) => `<i style="--x:${Math.random()*100}%;--d:${(Math.random()*.6).toFixed(2)}s;--c:${['#ffe66b','#ff4b26','#9ff0b0','#fff'][i%4]}"></i>`).join('')}</div><span>Eingelocht</span><b>${nm}</b><em>${n} ${n===1?'Schlag':'Schläge'} auf ${k}, Par ${par(k)}</em>
    <p>Bisher ${tot} Schläge${tp ? `, ${tot-tp>0?'+':''}${tot-tp} zum Par` : ''}</p><button class="btn red" data-sim="${last?'end':'nxt'}">${last ? 'Runde beenden' : `Weiter zu ${HOLES[ix+1]}`}</button></div>`;
  if (SIM.cam) SWING.simStop(); SIM.cam = false; };
const nextHole = () => { const s = st(), ix = HOLES.indexOf(s.k); s.k = HOLES[(ix+1)%9]; s.b = null; s.n = 0; if (ix===8) s.card = {}; C.save(); startHole(); };
const startHole = () => { place(); SIM.mode = 'aim'; setClub(pickClub()); R.look = null; camAim(1); $('simMsg').innerHTML = ''; panel(); };

/* ---------- Bedienung ---------- */
const panel = () => { const s = st(), k = s.k, b = ball(), rem = dist(b,pinOf(k)), lie = surf(b), c = SIM.club, isP = c[0]==='pt';
  $('simTop').innerHTML = `<button data-sim="x" aria-label="Simulator schließen">✕</button><span><b>${k}</b> Par ${par(k)}</span><span>Schlag ${s.n+1}</span><button data-sim="card">Karte</button>`;
  const clubs = [...bag(),PT].filter(x => isP ? x[0]==='pt' || cr(x)<90 : x[0]!=='pt');
  let hint = ''; if (isP) { const g = grad(...b), d = aimDir(), along = g[0]*Math.cos(d)+g[1]*Math.sin(d), side = -g[0]*Math.sin(d)+g[1]*Math.cos(d), dz = hAt(...pinOf(k))-hAt(...b);
    hint = `${Math.abs(dz)<.05 ? 'fast eben' : dz>0 ? `${Math.round(dz*100)} cm bergauf` : `${Math.round(-dz*100)} cm bergab`}${Math.abs(side)>.006 ? `, läuft nach ${side>0?'rechts':'links'}` : ''}`; void along; }
  $('simPan').innerHTML = `<div class="simd"><b>${rem<30 ? rem.toFixed(1).replace('.',',') : Math.round(rem)} m</b><span>zur Fahne · ${LIE[lie]}${hint?` · ${hint}`:''}</span></div>
    <div class="simclubs">${clubs.map(x => `<button data-simc="${x[0]}" aria-pressed="${x[0]===c[0]}">${x[4]}${x[0]==='pt'?'':`<small>${cr(x)}</small>`}</button>`).join('')}</div>
    <p class="simtip">Zum Zielen links oder rechts wischen</p>
    <div class="row"><button class="btn red" data-sim="cam">${isP ? 'Putten' : 'Abschlagen'} mit Kamera</button><button class="btn simtap" data-sim="tap">Ohne Kamera</button></div>`;
  $('simPan').classList.remove('hide'); const sel = $('simPan').querySelector('[aria-pressed="true"]'); sel?.scrollIntoView({inline:'center',block:'nearest'}); };

/* Schwungwerte in einen Schlag übersetzen */
const fromSwing = m => { const S = C.S, c = SIM.club, Rh = S.hand!=='L';
  if (c[0]==='pt') { const v = clamp(m.speed*1.1,.4,9), sd = 1.6-clamp((m.score??6)/10,0,1); return {putt:v,start:(Math.random()-.5)*2*sd,src:'kamera'}; }
  S.simSp ||= []; if (m.kind==='full') { S.simSp.push(m.speed); S.simSp = S.simSp.slice(-15); }
  const ref = S.simSp.length ? [...S.simSp].sort((a,b) => a-b)[S.simSp.length>>1] : m.speed;
  const sc = m.score ?? (m.kind==='full' ? 6 : 7), q = clamp(sc/10,0,1);
  let power = clamp(m.speed/ref,.12,1.12)*(.9+.1*q); if (m.kind==='half') power = Math.min(power,.8); if (m.kind==='putt') power = Math.min(power,.35);
  const sl = ['sway','rise','ext','spine','turn'].filter(k => m.faults.includes(k)).length, hk = ['shift','head','hips'].filter(k => m.faults.includes(k)).length;
  const spread = 1+(1-q)*7, side = clamp(((sl-hk)*.06+(Math.random()-.5)*(1-q)*.4)*(Rh?1:-1),-.35,.35), start = (Math.random()-.5)*spread;
  return {power,side:-side,start:-start*.5,src:'kamera',kind:m.kind,score:sc}; };
const next = () => { const c = SIM.club, isP = c[0]==='pt', rem = dist(ball(),pinOf(st().k));
  SIM.cam = true; const banner = `<b>${isP ? 'Putter' : c[1]}</b><span>${rem<30?rem.toFixed(1).replace('.',','):Math.round(rem)} m zur Fahne${isP?'':` · volle Weite ${cr(c)} m`}</span>`;
  SWING.simLive({putt:isP,banner,cb:(m) => { const sh = fromSwing(m); SIM.lastM = m; strike(sh); }, onClose:() => { SIM.cam = false; if (SIM.mode==='aim') panel(); }}); };

/* Ohne Kamera: zweimal tippen. Erst Stärke, dann Richtung. */
const tap = () => { const isP = SIM.club[0]==='pt', rem = dist(ball(),pinOf(st().k)); SIM.meter = {ph:0,t0:performance.now()}; $('simPan').classList.add('hide');
  const full = isP ? Math.max(rem*1.6,6) : cr(SIM.club), mark = clamp(isP ? rem/full : Math.min(1,rem/full),0,1);
  $('simMsg').innerHTML = `<div class="simmet"><span id="simMt">Tippen für die Stärke</span><div class="bar"><i id="simMf"></i><u style="left:${mark*100/1.1}%"></u></div><div class="acc"><i id="simMa"></i></div><button class="btn red" data-sim="hit">Tippen</button></div>`;
  const run = () => { const M = SIM.meter; if (!M || M.ph>1) return; requestAnimationFrame(run); const t = (performance.now()-M.t0)/1000;
    if (M.ph===0) { M.p = 1.1*(1-Math.abs(((t/1.5)%2)-1)); $('simMf').style.width = M.p/1.1*100+'%'; } else { M.a = Math.sin(t*4.2); $('simMa').style.left = 50+M.a*46+'%'; } }; run(); };
const tapHit = () => { const M = SIM.meter; if (!M) return; if (M.ph===0) { M.ph = 1; M.t0 = performance.now(); $('simMt').textContent = 'Tippen, wenn die Marke in der Mitte ist'; return; }
  M.ph = 2; SIM.meter = null; const isP = SIM.club[0]==='pt', rem = dist(ball(),pinOf(st().k)), a = M.a;
  if (isP) { const full = Math.max(rem*1.6,6), d = M.p*full, v = Math.sqrt(2*GROUND.gruen.mu*G*Math.max(.2,d)); strike({putt:v,start:a*2.5,src:'tipp'}); }
  else strike({power:M.p,start:a*5,side:-a*.25,src:'tipp'}); };

const card = () => { const s = st(), tot = HOLES.reduce((a,h) => a+(s.card[h]||0),0);
  $('simMsg').innerHTML = `<div class="simcard"><h3>Scorekarte Schleife A</h3><table><tr><th>Loch</th>${HOLES.map(h => `<th>${h.slice(1)}</th>`).join('')}<th>Σ</th></tr><tr><td>Par</td>${HOLES.map(h => `<td>${par(h)}</td>`).join('')}<td>${HOLES.reduce((a,h) => a+par(h),0)}</td></tr><tr><td>Du</td>${HOLES.map(h => `<td>${s.card[h]??(h===s.k&&s.n?`(${s.n})`:'')}</td>`).join('')}<td>${tot||''}</td></tr></table>
    <div class="row"><button class="btn lt" data-sim="close">Zurück</button><button class="btn lt" data-sim="new">Neue Runde</button></div></div>`; };

const open = async () => { if (SIM.on) return; const el = $('sim'); el.classList.add('on'); document.body.classList.add('simOn'); SIM.on = true;
  $('simMsg').innerHTML = '<div class="simload">Lade den Platz …</div>';
  try { T3 ||= await import('./lib/three.module.min.js'); if (!R) build(); } catch (e) { console.error(e); $('simMsg').innerHTML = '<div class="simload">3D geht auf diesem Gerät nicht.</div>'; return; }
  size(); startHole(); cancelAnimationFrame(raf); SIM.lt = 0; loop(); };
const close = () => { SIM.on = false; SIM.meter = null; cancelAnimationFrame(raf); if (SIM.cam) SWING.simStop(); SIM.cam = false; $('sim').classList.remove('on'); document.body.classList.remove('simOn'); };

document.addEventListener('click', e => { const b = e.target.closest('[data-sim],[data-simc]'); if (!b || !SIM.on) return; const a = b.dataset.sim;
  if (b.dataset.simc) { const c = [...bag(),PT].find(x => x[0]===b.dataset.simc); if (c) setClub(c); return; }
  if (a==='x') close(); else if (a==='cam') { $('simPan').classList.add('hide'); next(); } else if (a==='tap') tap(); else if (a==='hit') tapHit();
  else if (a==='nxt') nextHole(); else if (a==='end') { nextHole(); card(); } else if (a==='card') card(); else if (a==='close') { $('simMsg').innerHTML = ''; panel(); }
  else if (a==='new') { const s = st(); s.k = 'A1'; s.b = null; s.n = 0; s.card = {}; C.save(); startHole(); } });

window.SIM = {open, close, _sim:simulate, _st:st, _strike:strike, _hAt:hAt, _surf:surf, _feats:feats, _vFor:vFor, _clubP:clubP, _ball:ball, _pin:() => pinOf(st().k), _mode:() => SIM.mode, _fromSwing:fromSwing};
}
