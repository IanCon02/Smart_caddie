/* Platz-Simulator Hetzenhof: Schleifen A, B und C in 3D.
   Gelände aus sim/hetzenhof.bin: Boden DGM1 (3-m-Raster), Grüns DGM025 (0,5 m), Bäume aus dem nDOM1, alles © LGL, www.lgl-bw.de, dl-de/by-2-0.
   Flächen (Fairway, Grün, Bunker, Wasser) aus der Platzkarte (OpenStreetMap). Ballflug mit Luftwiderstand, Auftrieb und Wind,
   am Boden Aufprall, Rollen, Hangabtrieb; Bunker bremsen hart, Wasser kostet einen Strafschlag, Aus heißt zurück.
   Spielen mit der Kamera (Daumen hoch startet, Hand öffnen lässt den Ball fallen) oder per Tippen. */
{
const C = window.CAD, $ = C.$, clamp = C.clamp, snd = (...a) => window.SND?.play(...a), say = t => window.SND?.say(t);
const SIM = {on:false, q:'hoch'};
const PT = ['pt','Putter','p',3,'P'];
let T3 = null, R = null, D = null;
const HOLES = () => [1,2,3,4,5,6,7,8,9].map(i => st().loop+i);

/* ---------- Daten laden ---------- */
let TZ, GL = [], TREES = [], FAR = null, CAN = null, W = 0, Hh = 0, LO = 0, LA = 0;
const load = async () => { if (D) return; const r = await fetch('sim/hetzenhof.bin?v='+(window.VERS||'')); if (!r.ok) throw new Error('Daten');
  let buf = await r.arrayBuffer(); if (new Uint8Array(buf,0,2)[0]===0x1f && new Uint8Array(buf,0,2)[1]===0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const u8 = new Uint8Array(buf), n = new DataView(buf).getUint32(4,true), m = JSON.parse(new TextDecoder().decode(u8.subarray(8,8+n))), o = 8+n;
  const i16 = (off,w,h) => { const a = new Int16Array(buf.slice(o+off,o+off+w*h*2)), out = new Float32Array(w*h); for (let j=0;j<h;j++) { let s = 0; for (let i=0;i<w;i++) { s += a[j*w+i]; out[j*w+i] = s/100; } } return out; };
  D = m; [LO,LA] = m.o; W = (m.nx-1)*m.s; Hh = (m.ny-1)*m.s; TZ = i16(m.t,m.nx,m.ny);
  GL = Object.entries(m.greens).map(([k,g]) => ({i:+k,x0:g[0],y0:g[1],w:g[2],h:g[3],m:g[4],z:i16(g[5],g[2],g[3])}));
  const t = new Uint16Array(buf.slice(o+m.tr[0],o+m.tr[0]+m.tr[1]*8)); TREES = []; for (let i=0;i<m.tr[1];i++) { const x = t[i*4]/8-1500, y = t[i*4+1]/8-1500; TREES.push({x,y,h:t[i*4+2]/10,r:(t[i*4+3]&32767)/10,con:t[i*4+3]>>15,inner:x>-40 && y>-40 && x<W+40 && y<Hh+40}); }
  const f = m.far; FAR = {x0:f[0],y0:f[1],s:f[2],nx:f[3],ny:f[4],z:i16(f[5],f[3],f[4])}; const c = m.can; CAN = {x0:c[0],y0:c[1],s:c[2],nx:c[3],ny:c[4],v:new Uint8Array(buf.slice(o+c[5],o+c[5]+c[3]*c[4]))}; };
const L = p => [(p[0]-LO)*D.kx,(p[1]-LA)*D.ky];
const tH = (x,y) => { const fx = clamp(x/D.s,0,D.nx-1.001), fy = clamp(y/D.s,0,D.ny-1.001), i = fx|0, j = fy|0, a = fx-i, b = fy-j, n = D.nx;
  return D.base+(TZ[j*n+i]*(1-a)+TZ[j*n+i+1]*a)*(1-b)+(TZ[(j+1)*n+i]*(1-a)+TZ[(j+1)*n+i+1]*a)*b; };
const gH = (g,x,y) => { const r = D.gr, fx = clamp((x-g.x0)/r,0,g.w-1.001), fy = clamp((y-g.y0)/r,0,g.h-1.001), i = fx|0, j = fy|0, a = fx-i, b = fy-j, n = g.w;
  return g.m+(g.z[j*n+i]*(1-a)+g.z[j*n+i+1]*a)*(1-b)+(g.z[(j+1)*n+i]*(1-a)+g.z[(j+1)*n+i+1]*a)*b; };
const hAt = (x,y) => { const t = tH(x,y); for (const g of GL) { const r = D.gr, u = (x-g.x0)/r, v = (y-g.y0)/r; if (u>=0 && v>=0 && u<g.w-1 && v<g.h-1) { const a = Math.min(1,Math.min(u,v,g.w-1-u,g.h-1-v)*r/3); return t*(1-a)+gH(g,x,y)*a; } } return t; };
const farH = (x,y) => { const F = FAR, fx = clamp((x-F.x0)/F.s,0,F.nx-1.001), fy = clamp((y-F.y0)/F.s,0,F.ny-1.001), i = fx|0, j = fy|0, a = fx-i, b = fy-j, n = F.nx;
  return D.base+(F.z[j*n+i]*(1-a)+F.z[j*n+i+1]*a)*(1-b)+(F.z[(j+1)*n+i]*(1-a)+F.z[(j+1)*n+i+1]*a)*b; };
const grad = (x,y) => [(hAt(x+.5,y)-hAt(x-.5,y)),(hAt(x,y+.5)-hAt(x,y-.5))];

/* ---------- Flächen ---------- */
const inP = (p,c) => { let r = false; for (let i=0,j=c.length-1;i<c.length;j=i++) if ((c[i][1]>p[1])!==(c[j][1]>p[1]) && p[0]<(c[j][0]-c[i][0])*(p[1]-c[i][1])/(c[j][1]-c[i][1])+c[i][0]) r = !r; return r; };
const box = c => { let a = 1e9, b = 1e9, e = -1e9, f = -1e9; for (const p of c) { a = Math.min(a,p[0]); b = Math.min(b,p[1]); e = Math.max(e,p[0]); f = Math.max(f,p[1]); } return [a,b,e,f]; };
const inside = c => c.some(p => p[0]>-60 && p[1]>-60 && p[0]<W+60 && p[1]<Hh+60);
let F = null;
const feats = () => { if (F) return F; const PL = C.PL; F = {};
  for (const k of ['gr','bu','wa','fw','te','wo','bl','rd','pa']) F[k] = (PL[k]||[]).map((c,i) => ({c:c.map(L),i})).filter(o => inside(o.c)).map(o => ({...o,b:box(o.c)}));
  F.cs = C.PL.cs.map(p => p[0].map(L)).filter(inside);
  F.tr = TREES.filter(t => t.inner); F.tg = new Map(); for (const t of F.tr) { const k = Math.floor(t.x/20)+','+Math.floor(t.y/20); (F.tg.get(k) || F.tg.set(k,[]).get(k)).push(t); }
  F.fwBear = {}; for (const k in C.PL.holes) { if (!/^[ABC]/.test(k)) continue; const l = C.PL.holes[k].line.map(L), a = l[0], b = l[l.length-1], fi = PLATZ.ho[k].f; if (fi!=null) F.fwBear[fi] = Math.atan2(b[1]-a[1],b[0]-a[0]); }
  return F; };
const hit = (k,p) => F[k].some(o => p[0]>=o.b[0] && p[0]<=o.b[2] && p[1]>=o.b[1] && p[1]<=o.b[3] && inP(p,o.c));
const surf = p => { if (!F.cs.some(c => inP(p,c))) return 'aus'; if (hit('wa',p)) return 'wasser'; if (hit('bu',p)) return 'bunker'; if (hit('gr',p)) return 'gruen'; if (hit('te',p)) return 'abschlag'; if (hit('fw',p)) return 'fairway'; if (hit('wo',p)) return 'wald'; return 'rough'; };
const LIE = {aus:'Aus',wasser:'Wasser',bunker:'Bunker',gruen:'Grün',abschlag:'Abschlag',fairway:'Fairway',wald:'Wald',rough:'Rough',loch:'Loch'};
const GROUND = {gruen:{mu:.065,e:.22,f:.35},fairway:{mu:.2,e:.32,f:.3},abschlag:{mu:.2,e:.3,f:.3},rough:{mu:.5,e:.15,f:.55},wald:{mu:.8,e:.1,f:.7},bunker:{mu:4,e:0,f:1},aus:{mu:.5,e:.15,f:.55},wasser:{mu:9,e:0,f:1}};

/* ---------- Wind ---------- */
const wind = () => { const w = SIM.wind; if (!w || C.S.simWind===false) return [0,0]; return w.v; };
const loadWind = async () => { if (SIM.wind && Date.now()-SIM.wind.at<18e5) return; const S = C.S;
  let s = null, d = null; if (S.wind && S.wind.s!=null && (S.wind.c||'hetzenhof')==='hetzenhof' && Date.now()-(S.wind.at||0)<72e5) { s = S.wind.s; d = S.wind.d; }
  else try { const q = await fetch('https://api.open-meteo.com/v1/forecast?latitude=48.787&longitude=9.704&current=wind_speed_10m,wind_direction_10m&wind_speed_unit=kmh',{cache:'no-store'}); const c = (await q.json()).current; s = c.wind_speed_10m; d = c.wind_direction_10m; } catch {}
  if (s==null) return; const ms = s/3.6, to = (d+180)*Math.PI/180; SIM.wind = {kmh:s,d,at:Date.now(),v:[Math.sin(to)*ms,Math.cos(to)*ms]}; if (SIM.on && SIM.mode==='aim') panel(); };

/* ---------- Ballflug ---------- */
const G = 9.81, KD = .0042;
const clubP = c => { const lo = c[0]==='pt' ? 3 : (C.S.lofts?.[c[0]] ?? c[3]); return {la:(4+lo*.52)*Math.PI/180, cl:.0019+lo*.000032, lo}; };
const flyFlat = (v,p) => { let x = 0, z = 0, vx = v*Math.cos(p.la), vz = v*Math.sin(p.la), cl = p.cl, t = 0; const dt = 1/120;
  while (t<15) { const s = Math.hypot(vx,vz); vx += (-KD*s*vx - cl*s*vz)*dt; vz += (-G - KD*s*vz + cl*s*vx)*dt; cl *= Math.exp(-dt/7); x += vx*dt; z += vz*dt; t += dt; if (z<0 && vz<0) return x; } return x; };
const vCache = {}; const vFor = (dist,p) => { const k = Math.round(dist)+'|'+p.lo; if (vCache[k]) return vCache[k]; let a = 5, b = 95; for (let i=0;i<26;i++) { const m = (a+b)/2; if (flyFlat(m,p)<dist) a = m; else b = m; } return vCache[k] = (a+b)/2; };
/* Krone: Laubbaum als Ellipsoid ab gut einem Drittel der Höhe, Nadelbaum als Kegel */
const inCrown = (t,x,y,hz) => { const d = Math.hypot(x-t.x,y-t.y); if (t.con) { const b = t.h*.15; if (hz<b || hz>t.h) return false; return d<t.r*(1-(hz-b)/(t.h-b))*.9; }
  const b = t.h*.35, c = (b+t.h)/2, ry = (t.h-b)/2; if (hz<b || hz>t.h) return false; return (d/(t.r*.9))**2+((hz-c)/ry)**2<1; };

/* Ganzer Schlag auf dem echten Gelände. Liefert Bahn [t,x,y,z], Ereignisse und Endlage. */
const simulate = sh => { feats(); const out = [], ev = [], {x0,y0} = sh, z0 = hAt(x0,y0)+.02, dir = sh.dir, ux = Math.cos(dir), uy = Math.sin(dir), wv = sh.wind||[0,0];
  let x = x0, y = y0, z = z0, vh = sh.v*Math.cos(sh.la), vx = vh*ux, vy = vh*uy, vz = sh.v*Math.sin(sh.la), cl = sh.cl, t = 0, air = sh.v*Math.sin(sh.la)>.3, land = null, hitT = new Set(), holed = false, bounces = 0, carry = 0, apex = 0, apexT = 0;
  const pin = sh.pin, dt = 1/240; let last = -1, stopT = 0, rolled = false;
  const end = (lie,ex = x,ey = y,ez = hAt(x,y)) => { out.push([t,ex,ey,ez]); return {path:out,ev,end:{x:ex,y:ey},lie,land:land||{x,y,s:lie},carry,holed,apex,apexT}; };
  while (t<40) {
    if (air) { const gz0 = hAt(x,y), wk = clamp((z-gz0+2)/14,.25,1.25), rx = vx-wv[0]*wk, ry = vy-wv[1]*wk, s = Math.hypot(rx,ry,vz), hs = Math.hypot(rx,ry)||1, sx = -ry/hs, sy = rx/hs;
      const lift = cl*s, ax = -KD*s*rx - lift*vz*rx/hs + sh.side*lift*s*sx*.9, ay = -KD*s*ry - lift*vz*ry/hs + sh.side*lift*s*sy*.9, az = -G - KD*s*vz + lift*hs;
      vx += ax*dt; vy += ay*dt; vz += az*dt; cl *= Math.exp(-dt/7); x += vx*dt; y += vy*dt; z += vz*dt;
      const gz = hAt(x,y); if (z-gz>apex) { apex = z-gz; apexT = t; }
      for (const tr of F.tg.get(Math.floor(x/20)+','+Math.floor(y/20))||[]) { if (hitT.has(tr) || !inCrown(tr,x,y,z-gz)) continue; hitT.add(tr); const a = Math.random()*Math.PI*2, k = .15+Math.random()*.2, s2 = Math.hypot(vx,vy,vz)*k;
        vx = Math.cos(a)*s2*.6+vx*k*.4; vy = Math.sin(a)*s2*.6+vy*k*.4; vz = -Math.abs(vz)*k; sh.tree = 1; ev.push({t,k:'baum',x,y,z}); }
      if (z<=gz) { z = gz; const sf = surf([x,y]), sp = Math.hypot(vx,vy,vz); if (!land) { land = {x,y,s:sf}; carry = Math.hypot(x-x0,y-y0); }
        ev.push({t,k:sf,x,y,z,v:sp,first:bounces===0});
        if (sf==='wasser' || sf==='aus') return end(sf,x,y,z);
        if (Math.hypot(x-pin[0],y-pin[1])<.12 && Math.hypot(vx,vy)<6) { holed = true; ev.push({t,k:'loch',x,y,z}); return end('loch',pin[0],pin[1],z-.08); }
        const g = grad(x,y), n = [-g[0],-g[1],1], nl = Math.hypot(...n); n[0] /= nl; n[1] /= nl; n[2] /= nl; const vn = vx*n[0]+vy*n[1]+vz*n[2], P = GROUND[sf];
        const tx = vx-vn*n[0], ty = vy-vn*n[1], tz = vz-vn*n[2], bite = sf==='gruen' ? clamp((sh.lo-20)/60,0,.6) : 0, f = clamp(P.f+bite,0,1);
        vx = tx*(1-f)-vn*n[0]*P.e; vy = ty*(1-f)-vn*n[1]*P.e; vz = tz*(1-f)-vn*n[2]*P.e; bounces++;
        if (Math.abs(vn)*P.e<1.2 || bounces>6) { air = false; z = gz; vz = 0; } }
    } else {
      const sf = surf([x,y]), P = GROUND[sf]; if (sf==='wasser' || sf==='aus') { ev.push({t,k:sf,x,y,z:hAt(x,y),v:1,first:true}); return end(sf); }
      if (!rolled) { rolled = true; ev.push({t,k:'roll',x,y,z,s:sf}); }
      const g = grad(x,y), sp = Math.hypot(vx,vy), dpin = Math.hypot(x-pin[0],y-pin[1]);
      if (dpin<.06 && sp<1.4 || dpin<.03 && sp<1.9) { holed = true; ev.push({t,k:'loch',x,y,z}); return end('loch',pin[0],pin[1],hAt(x,y)-.08); }
      const gn = Math.hypot(1,g[0],g[1]), sx = -G*g[0]/gn, sy = -G*g[1]/gn, sa = Math.hypot(sx,sy), fr = P.mu*G;
      if (sp<.05 && sa<fr*1.15) { stopT += dt; vx = vy = 0; if (stopT>.08) break; }
      else { stopT = 0; let nvx = vx+sx*dt, nvy = vy+sy*dt; const ns = Math.hypot(nvx,nvy); if (ns>1e-6) { const k = Math.max(0,ns-fr*dt)/ns; nvx *= k; nvy *= k; } vx = nvx; vy = nvy; }
      x += vx*dt; y += vy*dt; z = hAt(x,y); if (!land) land = {x,y,s:sf}; }
    t += dt; if (t-last>=1/60) { out.push([t,x,y,z]); last = t; } }
  return end(surf([x,y])); };

/* ---------- Spielstand ---------- */
const st = () => { let s = C.S.sim ||= {}; if (s.v!==2) { s = C.S.sim = {v:2,loop:(s.loop||'A')}; } s.loop ||= (s.k||'A1')[0]; s.k ||= s.loop+'1'; s.card ||= {}; s.hist ||= []; s.n ||= 0; return s; };
const par = k => C.holeOf(k).par;
const teeOf = k => { const H = C.PL.holes[k]; return L(H.t[C.S.tee] || Object.values(H.t)[0]); };
const ball = () => { const s = st(); if (s.b && (dist(s.b,pinOf(s.k))>dist(teeOf(s.k),pinOf(s.k))*1.5+60 || !(s.b[0]>-60 && s.b[1]>-60 && s.b[0]<W+60 && s.b[1]<Hh+60))) s.b = null; return s.b || teeOf(s.k); };
const dist = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
/* Fahne: jeden Tag eine andere Stelle auf dem Grün, mindestens 3 m vom Rand */
const PIN = {}; const pinOf = k => { const day = new Date().toISOString().slice(0,10), key = k+day+(C.S.simPin||''); if (PIN[key]) return PIN[key]; feats();
  const c = L(C.PL.holes[k].g), gi = PLATZ.ho[k].g, poly = F.gr.find(o => o.i===gi)?.c, t = teeOf(k), d = Math.atan2(c[1]-t[1],c[0]-t[0]);
  let seed = 0; for (const ch of key) seed = (seed*31+ch.charCodeAt(0))>>>0; const rnd = () => (seed = (seed*1664525+1013904223)>>>0)/4294967296;
  let best = c; if (poly && C.S.simPin!=='mitte') for (let i=0;i<14;i++) { const a = (rnd()-.5)*15, b = (rnd()-.5)*12, p = [c[0]+Math.cos(d)*a-Math.sin(d)*b,c[1]+Math.sin(d)*a+Math.cos(d)*b];
    if (inP(p,poly) && [0,1,2,3,4,5,6,7].every(j => inP([p[0]+Math.cos(j*.785)*3,p[1]+Math.sin(j*.785)*3],poly))) { best = p; break; } }
  return PIN[key] = best; };
const bag = () => C.CLUBS.filter(c => C.S.inBag.includes(c[0]));
const cr = c => c[0]==='pt' ? 0 : C.carry(c);
const pickClub = () => { const b = ball(), s = surf(b), rem = dist(b,pinOf(st().k)); if (s==='gruen' || rem<8 && s!=='bunker') return PT;
  let cs = bag(); if (st().n && s!=='abschlag') cs = cs.filter(c => c[0]!=='d'); if (s==='bunker' && rem<60) return cs.find(c => c[0]==='sw') || cs.at(-1);
  const ok = cs.filter(c => cr(c)*1.06>=rem); return ok.length ? ok.at(-1) : cs[0]; };
const aimAt = club => { const b = ball(), k = st().k, pin = pinOf(k), rem = dist(b,pin), d = club[0]==='pt' ? rem : cr(club)*1.05;
  if (d>=rem*.92) return pin; const line = [...C.PL.holes[k].line.map(L).slice(0,-1),pin]; let best = null, bd = 1e9;
  for (let i=1;i<line.length;i++) { const a = line[i-1], c = line[i], n = Math.max(2,Math.ceil(dist(a,c)/4)); for (let j=0;j<=n;j++) { const p = [a[0]+(c[0]-a[0])*j/n,a[1]+(c[1]-a[1])*j/n]; if (dist(p,pin)>rem) continue; const e = Math.abs(dist(p,b)-d); if (e<bd) { bd = e; best = p; } } }
  return best || pin; };

/* ---------- 3D ---------- */
const V = (x,y,h) => new T3.Vector3(x,h,-y);
const SUN = (() => { const az = 215*Math.PI/180, el = 38*Math.PI/180; return [Math.sin(az)*Math.cos(el),Math.cos(az)*Math.cos(el),Math.sin(el)]; })();   // Sonne aus Südwest
const noisePat = (g,col,dots,a) => { const n = document.createElement('canvas'); n.width = n.height = 128; const q = n.getContext('2d'); q.fillStyle = col; q.fillRect(0,0,128,128); for (let i=0;i<dots;i++) { q.fillStyle = `rgba(${Math.random()<.5?'0,25,0':'255,255,200'},${a*Math.random()})`; q.fillRect(Math.random()*128,Math.random()*128,1+Math.random()*2,1+Math.random()*2); } return g.createPattern(n,'repeat'); };
/* Schummerung aus dem Gelände: hebt Hügel und Senken hervor */
const shadeCanvas = (nx,ny,h,step) => { const c = document.createElement('canvas'); c.width = nx; c.height = ny; const g = c.getContext('2d'), im = g.createImageData(nx,ny);
  for (let j=0;j<ny;j++) for (let i=0;i<nx;i++) { const dzx = (h(Math.min(nx-1,i+1),j)-h(Math.max(0,i-1),j))/(2*step), dzy = (h(i,Math.min(ny-1,j+1))-h(i,Math.max(0,j-1)))/(2*step), nl = Math.hypot(dzx,dzy,1);
    const l = (-dzx*SUN[0]-dzy*SUN[1]+SUN[2])/nl, v = clamp(128+(l-SUN[2])*190,40,215), k = ((ny-1-j)*nx+i)*4; im.data[k] = im.data[k+1] = im.data[k+2] = v; im.data[k+3] = 255; }
  g.putImageData(im,0,0); return c; };
const paint = () => { const S = 4096, s = S/Math.max(W,Hh), cv = document.createElement('canvas'); cv.width = Math.ceil(W*s); cv.height = Math.ceil(Hh*s); const g = cv.getContext('2d');
  const P = c => { g.beginPath(); c.forEach((p,i) => g[i?'lineTo':'moveTo'](p[0]*s,(Hh-p[1])*s)); g.closePath(); };
  g.fillStyle = noisePat(g,'#3f7735',900,.2); g.fillRect(0,0,cv.width,cv.height);
  g.fillStyle = noisePat(g,'#2f5a2b',700,.25); for (const o of F.wo) { P(o.c); g.fill(); }
  const stripes = (o,col,col2,w) => { g.save(); P(o.c); g.clip(); g.fillStyle = col; g.fill(); const a = F.fwBear[o.i] ?? 0, [x0,y0,x1,y1] = o.b, cx = (x0+x1)/2*s, cy = (Hh-(y0+y1)/2)*s, Rr = Math.hypot(x1-x0,y1-y0)*s; g.translate(cx,cy); g.rotate(-a+Math.PI/2); g.fillStyle = col2; for (let k=-Rr;k<Rr;k+=w*2*s) g.fillRect(k,-Rr,w*s,2*Rr); g.restore(); };
  for (const o of F.fw) { g.lineWidth = 2.6*s; g.strokeStyle = '#4f8e40'; P(o.c); g.stroke(); stripes(o,'#5ea248','rgba(255,255,225,.08)',7); }
  for (const o of F.te) stripes(o,'#66ac4e','rgba(255,255,225,.09)',2);
  for (const o of F.gr) { g.lineWidth = 3.2*s; g.strokeStyle = '#5ba548'; P(o.c); g.stroke(); stripes(o,'#7cc65d','rgba(255,255,225,.07)',1.6); }
  for (const o of F.bu) { g.lineWidth = 1.6*s; g.strokeStyle = '#a28c58'; P(o.c); g.stroke(); g.fillStyle = noisePat(g,'#e9d9a8',600,.22); g.fill(); }
  for (const o of F.wa) { g.fillStyle = '#2a5f73'; P(o.c); g.fill(); }
  g.lineCap = 'round'; for (const [k,w,col] of [['rd',3.5,'#9c9a8c'],['pa',1.8,'#b9ae8a']]) for (const o of F[k]) { g.lineWidth = w*s; g.strokeStyle = col; g.beginPath(); o.c.forEach((p,i) => g[i?'lineTo':'moveTo'](p[0]*s,(Hh-p[1])*s)); g.stroke(); }
  for (const o of F.bl) { g.fillStyle = '#8b8172'; P(o.c); g.fill(); }
  g.save(); g.globalCompositeOperation = 'soft-light'; g.imageSmoothingEnabled = true; g.drawImage(shadeCanvas(D.nx,D.ny,(i,j) => TZ[j*D.nx+i],D.s),0,0,cv.width,cv.height); g.restore();
  g.save(); g.globalCompositeOperation = 'multiply'; const ox = -SUN[0]/SUN[2], oy = -SUN[1]/SUN[2];
  for (const t of F.tr) { const cx = (t.x+ox*t.h*.45)*s, cy = (Hh-(t.y+oy*t.h*.45))*s, rr = t.r*1.25*s, gr = g.createRadialGradient(cx,cy,0,cx,cy,rr); gr.addColorStop(0,'rgba(40,60,30,.55)'); gr.addColorStop(1,'rgba(40,60,30,0)'); g.fillStyle = gr; g.fillRect(cx-rr,cy-rr,rr*2,rr*2); }
  g.restore();
  const tx = new T3.CanvasTexture(cv); tx.colorSpace = T3.SRGBColorSpace; tx.anisotropy = R.r.capabilities.getMaxAnisotropy(); return tx; };
const paintFar = () => { const c = document.createElement('canvas'); c.width = CAN.nx; c.height = CAN.ny; const g = c.getContext('2d'), im = g.createImageData(CAN.nx,CAN.ny);
  for (let j=0;j<CAN.ny;j++) for (let i=0;i<CAN.nx;i++) { const v = CAN.v[j*CAN.nx+i], k = ((CAN.ny-1-j)*CAN.nx+i)*4, n = Math.sin(i*.07)*Math.cos(j*.05)*12+Math.sin(i*.31+j*.17)*6;
    const [r,gg,b] = v>3 ? [44,78,40] : v>1 ? [70,105,55] : [112+n,140+n*.6,74]; im.data[k] = r; im.data[k+1] = gg; im.data[k+2] = b; im.data[k+3] = 255; }
  g.putImageData(im,0,0); g.globalCompositeOperation = 'soft-light'; g.drawImage(shadeCanvas(FAR.nx,FAR.ny,(i,j) => FAR.z[j*FAR.nx+i],FAR.s),0,0,c.width,c.height);
  const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; return t; };
const terrainMesh = (nx,ny,s,x0,y0,hf,mat,dz = 0) => { const geo = new T3.PlaneGeometry((nx-1)*s,(ny-1)*s,nx-1,ny-1); geo.rotateX(-Math.PI/2); geo.translate(x0+(nx-1)*s/2,0,-(y0+(ny-1)*s/2)); const p = geo.attributes.position, uv = new Float32Array(p.count*2);
  for (let i=0;i<p.count;i++) { const x = p.getX(i), y = -p.getZ(i); p.setY(i,hf(x,y)+dz); uv[i*2] = (x-x0)/((nx-1)*s); uv[i*2+1] = (y-y0)/((ny-1)*s); } geo.setAttribute('uv',new T3.BufferAttribute(uv,2)); geo.computeVertexNormals(); return new T3.Mesh(geo,mat); };
const cloudTex = () => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  for (let i=0;i<22;i++) { const x = 40+Math.random()*176, y = 50+Math.random()*40, r = 18+Math.random()*30, gr = g.createRadialGradient(x,y,0,x,y,r); gr.addColorStop(0,'rgba(255,255,255,.9)'); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x-r,y-r,r*2,r*2); }
  const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; return t; };
const grassBlade = () => { const pos = [], col = []; for (let k=0;k<6;k++) { const a = Math.random()*Math.PI*2, r = Math.random()*.12, x = Math.cos(a)*r, z = Math.sin(a)*r, h = .09+Math.random()*.12, lean = (Math.random()-.5)*.06, w = .012;
    pos.push(x-w,0,z, x+w,0,z, x+lean,h,z+lean*.5); const c1 = [.13,.27,.09], c2 = [.27,.43,.16]; col.push(...c1,...c1,...c2); }
  const g = new T3.BufferGeometry(); g.setAttribute('position',new T3.Float32BufferAttribute(pos,3)); g.setAttribute('color',new T3.Float32BufferAttribute(col,3)); g.computeVertexNormals(); return g; };
const crownGeo = detail => { const g = new T3.IcosahedronGeometry(1,detail), p = g.attributes.position, col = new Float32Array(p.count*3);
  for (let i=0;i<p.count;i++) { const y = p.getY(i), k = .55+.45*(y+1)/2; col[i*3] = col[i*3+1] = col[i*3+2] = k; p.setXYZ(i,p.getX(i)*(1+(Math.random()-.5)*.16),y*(1+(Math.random()-.5)*.12),p.getZ(i)*(1+(Math.random()-.5)*.16)); }
  g.setAttribute('color',new T3.BufferAttribute(col,3)); g.computeVertexNormals(); return g; };
const coneGeo = () => { const g = new T3.ConeGeometry(1,1,8,1); g.translate(0,.5,0); const p = g.attributes.position, col = new Float32Array(p.count*3);
  for (let i=0;i<p.count;i++) { const k = .6+.4*p.getY(i); col[i*3] = col[i*3+1] = col[i*3+2] = k; } g.setAttribute('color',new T3.BufferAttribute(col,3)); g.computeVertexNormals(); return g; };
const trees = sc => { const near = TREES.filter(t => t.inner), far = TREES.filter(t => !t.inner), m = new T3.Matrix4(), q = new T3.Quaternion(), col = new T3.Color(), up = new T3.Vector3(0,1,0);
  const lam = () => new T3.MeshLambertMaterial({vertexColors:true}), dec = near.filter(t => !t.con), con = near.filter(t => t.con), hi = SIM.q==='hoch';
  const trunk = new T3.InstancedMesh(new T3.CylinderGeometry(.16,.3,1,6).translate(0,.5,0),new T3.MeshLambertMaterial({color:0x5b4632}),near.length);
  const cA = new T3.InstancedMesh(crownGeo(1),lam(),dec.length), cB = new T3.InstancedMesh(crownGeo(0),lam(),dec.length*2), cC = new T3.InstancedMesh(coneGeo(),lam(),con.length*3);
  near.forEach((t,i) => { const h0 = hAt(t.x,t.y)-.2, th = t.con ? t.h*.25 : t.h*.42; m.compose(V(t.x,t.y,h0),q,new T3.Vector3(1+t.r*.05,th,1+t.r*.05)); trunk.setMatrixAt(i,m); });
  dec.forEach((t,i) => { const h0 = hAt(t.x,t.y), b = t.h*.35, H = t.h-b, k = ((t.x*7.13+t.y*3.7)%1+1)%1, a = k*6.28, r = t.r, rot = new T3.Quaternion().setFromAxisAngle(up,a);
    m.compose(V(t.x,t.y,h0+b+H*.46),rot,new T3.Vector3(r,H*.48,r)); cA.setMatrixAt(i,m); col.setHSL(.24+k*.08,.38+k*.12,.2+k*.07); cA.setColorAt(i,col);
    m.compose(V(t.x+Math.cos(a)*r*.32,t.y+Math.sin(a)*r*.32,h0+b+H*.72),rot,new T3.Vector3(r*.68,H*.3,r*.68)); cB.setMatrixAt(i*2,m); col.offsetHSL(.01,0,.04); cB.setColorAt(i*2,col);
    m.compose(V(t.x-Math.cos(a+.8)*r*.42,t.y-Math.sin(a+.8)*r*.42,h0+b+H*.36),rot,new T3.Vector3(r*.62,H*.3,r*.62)); cB.setMatrixAt(i*2+1,m); col.offsetHSL(-.02,0,-.06); cB.setColorAt(i*2+1,col); });
  con.forEach((t,i) => { const h0 = hAt(t.x,t.y), k = ((t.x*5.31+t.y*2.9)%1+1)%1; col.setHSL(.36+k*.05,.32,.15+k*.06);
    [[.12,.5,1],[.36,.42,.74],[.6,.4,.46]].forEach(([b,hh,rr],j) => { m.compose(V(t.x,t.y,h0+t.h*b),q,new T3.Vector3(t.r*rr,t.h*hh,t.r*rr)); cC.setMatrixAt(i*3+j,m); cC.setColorAt(i*3+j,col); }); });
  const fA = new T3.InstancedMesh(crownGeo(0),lam(),Math.max(1,far.length));
  far.forEach((t,i) => { const h0 = farH(t.x,t.y), k = ((t.x*3.1+t.y*1.7)%1+1)%1; m.compose(V(t.x,t.y,h0+t.h*.6),q,new T3.Vector3(t.r*1.1,t.h*.45,t.r*1.1)); fA.setMatrixAt(i,m); col.setHSL(.26+k*.08,.35,.2+k*.06); fA.setColorAt(i,col); });
  for (const o of [trunk,cA,cB,cC]) { o.castShadow = hi; sc.add(o); } sc.add(fA); R.treeMeshes = [trunk,cA,cB,cC]; };
const build = () => { feats(); const r = new T3.WebGLRenderer({antialias:true,powerPreference:'high-performance'}); r.setPixelRatio(Math.min(1.75,devicePixelRatio)); r.outputColorSpace = T3.SRGBColorSpace;
  r.toneMapping = T3.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = SIM.q==='hoch'; r.shadowMap.type = T3.PCFSoftShadowMap;
  const sc = new T3.Scene(), cam = new T3.PerspectiveCamera(50,1,.25,5000); R = {r,sc,cam,parts:[]};
  /* Himmel: Verlauf, Sonne, Wolken */
  const skyM = new T3.ShaderMaterial({side:T3.BackSide,depthWrite:false,fog:false,uniforms:{sun:{value:new T3.Vector3(SUN[0],SUN[2],-SUN[1]).normalize()}},
    vertexShader:'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:'uniform vec3 sun; varying vec3 vP; void main(){ float h = max(vP.y,0.); vec3 c = mix(vec3(.80,.88,.90),vec3(.30,.55,.86),pow(h,.55)); float s = max(dot(vP,sun),0.); c += vec3(1.,.9,.7)*(pow(s,600.)*2.5+pow(s,8.)*.18); gl_FragColor = vec4(c,1.); }'});
  skyM.depthTest = false; R.sky = new T3.Mesh(new T3.SphereGeometry(1000,32,16),skyM); R.sky.renderOrder = -10; R.sky.frustumCulled = false; sc.add(R.sky); sc.background = new T3.Color(0xccdfe3); sc.fog = new T3.Fog(0xccdfe3,320,2600);
  const ct = cloudTex(); for (let i=0;i<16;i++) { const sp = new T3.Sprite(new T3.SpriteMaterial({map:ct,transparent:true,opacity:.85,depthWrite:false,fog:false})), a = Math.random()*Math.PI*2, d = 900+Math.random()*1600;
    sp.position.set(W/2+Math.cos(a)*d,380+Math.random()*320,-Hh/2+Math.sin(a)*d); sp.scale.set(520+Math.random()*420,200+Math.random()*120,1); sc.add(sp); }
  sc.add(new T3.HemisphereLight(0xdcefff,0x4c6a34,1.05)); const sun = new T3.DirectionalLight(0xfff0d6,2.5); sun.castShadow = SIM.q==='hoch';
  Object.assign(sun.shadow.camera,{left:-110,right:110,top:110,bottom:-110,near:10,far:900}); sun.shadow.mapSize.set(2048,2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .6; sc.add(sun,sun.target); R.sun = sun;
  /* Boden: Rand bis zum Horizont, Platz, Grüns fein */
  sc.add(terrainMesh(FAR.nx,FAR.ny,FAR.s,FAR.x0,FAR.y0,farH,new T3.MeshLambertMaterial({map:paintFar()}),-.8));
  const tex = paint(), mat = new T3.MeshLambertMaterial({map:tex}), dc = document.createElement('canvas'); dc.width = dc.height = 256; const dg = dc.getContext('2d'); dg.fillStyle = '#888'; dg.fillRect(0,0,256,256);
  for (let i=0;i<6000;i++) { const v = 90+Math.random()*120|0; dg.strokeStyle = `rgb(${v},${v},${v})`; dg.lineWidth = 1; const x = Math.random()*256, y = Math.random()*256; dg.beginPath(); dg.moveTo(x,y); dg.lineTo(x+(Math.random()-.5)*3,y-2-Math.random()*4); dg.stroke(); }
  const dtx = new T3.CanvasTexture(dc); dtx.wrapS = dtx.wrapT = T3.RepeatWrapping; dtx.anisotropy = 4;
  mat.onBeforeCompile = sh => { sh.uniforms.dTex = {value:dtx}; sh.uniforms.dRep = {value:new T3.Vector2(W/2.2,Hh/2.2)}; sh.fragmentShader = 'uniform sampler2D dTex; uniform vec2 dRep;\n'+sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb *= .8+.4*texture2D(dTex,vMapUv*dRep).r;'); };
  const ground = terrainMesh(D.nx,D.ny,D.s,0,0,hAt,mat); ground.receiveShadow = true; sc.add(ground);
  for (const g of GL) { const gm = terrainMesh(g.w,g.h,D.gr,g.x0,g.y0,(x,y) => hAt(x,y)+.03,mat), uv = gm.geometry.attributes.uv, p = gm.geometry.attributes.position; for (let i=0;i<p.count;i++) uv.setXY(i,p.getX(i)/W,-p.getZ(i)/Hh); gm.receiveShadow = true; sc.add(gm); }
  for (const o of F.wa) { const sh = new T3.Shape(o.c.map(p => new T3.Vector2(p[0],p[1]))), wg = new T3.ShapeGeometry(sh); wg.rotateX(-Math.PI/2); const lv = Math.min(...o.c.map(p => hAt(...p)))+.2; wg.translate(0,lv,0);
    sc.add(new T3.Mesh(wg,new T3.MeshPhongMaterial({color:0x2f7090,shininess:120,specular:0xbfe6f0,transparent:true,opacity:.9}))); }
  for (const o of F.bl) { const sh = new T3.Shape(o.c.map(p => new T3.Vector2(p[0],p[1]))), eg = new T3.ExtrudeGeometry(sh,{depth:6.5,bevelEnabled:false}); eg.rotateX(-Math.PI/2); eg.translate(0,Math.min(...o.c.map(p => hAt(...p))),0); const bm = new T3.Mesh(eg,new T3.MeshLambertMaterial({color:0xe2d6c0})); bm.castShadow = true; sc.add(bm); }
  trees(sc);
  R.grass = new T3.InstancedMesh(grassBlade(),new T3.MeshLambertMaterial({vertexColors:true,side:T3.DoubleSide}),2600); R.grass.count = 0; R.grass.frustumCulled = false; sc.add(R.grass);
  R.ball = new T3.Mesh(new T3.SphereGeometry(.0214*3,20,14),new T3.MeshStandardMaterial({color:0xffffff,roughness:.35,emissive:0x444444})); R.ball.castShadow = true; sc.add(R.ball);
  R.shad = new T3.Mesh(new T3.CircleGeometry(.07,16),new T3.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.35,depthWrite:false})); R.shad.rotation.x = -Math.PI/2; sc.add(R.shad);
  R.trail = new T3.Mesh(new T3.BufferGeometry(),new T3.MeshBasicMaterial({color:0xffe066,transparent:true,opacity:.92,depthWrite:false,blending:T3.AdditiveBlending})); R.trail.frustumCulled = false; sc.add(R.trail);
  R.aim = new T3.Mesh(new T3.RingGeometry(1.6,2.2,40),new T3.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.85,depthTest:false})); R.aim.rotation.x = -Math.PI/2; R.aim.renderOrder = 5; sc.add(R.aim);
  R.aimL = new T3.Line(new T3.BufferGeometry(),new T3.LineDashedMaterial({color:0xffffff,dashSize:1.2,gapSize:.9,transparent:true,opacity:.8,depthTest:false})); R.aimL.renderOrder = 5; sc.add(R.aimL);
  R.flag = new T3.Group(); const pole = new T3.Mesh(new T3.CylinderGeometry(.013,.013,2.2,6),new T3.MeshLambertMaterial({color:0xf4f4f4})); pole.position.y = 1.1; pole.castShadow = true;
  const fg = new T3.PlaneGeometry(.6,.4,10,4); fg.translate(.3,0,0); const fl = new T3.Mesh(fg,new T3.MeshLambertMaterial({color:0xff4b26,emissive:0x5a1405,side:T3.DoubleSide})); fl.position.set(0,1.98,0); fl.castShadow = true; R.fl = fl; R.flBase = Float32Array.from(fg.attributes.position.array);
  const cup = new T3.Mesh(new T3.CircleGeometry(.054,24),new T3.MeshBasicMaterial({color:0x0d0d0d})); cup.rotation.x = -Math.PI/2; cup.position.y = .035; R.flag.add(pole,fl,cup); sc.add(R.flag);
  const N = 600, pg = new T3.BufferGeometry(); pg.setAttribute('position',new T3.BufferAttribute(new Float32Array(N*3),3)); pg.setAttribute('color',new T3.BufferAttribute(new Float32Array(N*3),3));
  R.pts = new T3.Points(pg,new T3.PointsMaterial({size:.09,vertexColors:true,transparent:true,opacity:.95,depthWrite:false})); R.pts.frustumCulled = false; sc.add(R.pts);
  R.ring = new T3.Mesh(new T3.RingGeometry(.3,.45,32),new T3.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false})); R.ring.rotation.x = -Math.PI/2; sc.add(R.ring);
  const el = r.domElement; el.id = 'simCv'; $('simStage').appendChild(el); size(); addEventListener('resize',size);
  let px = null; el.addEventListener('pointerdown',e => { if (SIM.mode==='aim') px = e.clientX; }); addEventListener('pointerup',() => px = null);
  el.addEventListener('pointermove',e => { if (px==null || SIM.mode!=='aim') return; const d = (e.clientX-px)/innerWidth; px = e.clientX; SIM.off -= d*(SIM.club[0]==='pt' ? .35 : .5); aimDraw(); });
  el.addEventListener('click',() => { if (SIM.mode==='play') SIM.fast = 4; }); };
const size = () => { if (!R) return; const w = innerWidth, h = innerHeight; R.r.setSize(w,h); R.cam.aspect = w/h; R.cam.fov = w>h ? 42 : 52; R.cam.updateProjectionMatrix(); };
const setQuality = q => { SIM.q = q; C.S.simQ = q; C.save(); if (!R) return; const hi = q==='hoch'; R.r.shadowMap.enabled = hi; R.sun.castShadow = hi; for (const o of R.treeMeshes) o.castShadow = hi; R.sc.traverse(o => { if (o.material) o.material.needsUpdate = true; }); };

/* Gras rund um den Ball ins Rough streuen */
const grassAt = b => { const m = new T3.Matrix4(), q = new T3.Quaternion(), up = new T3.Vector3(0,1,0); let n = 0;
  for (let i=0;i<5200 && n<2600;i++) { const a = Math.random()*Math.PI*2, r = Math.sqrt(Math.random())*22, p = [b[0]+Math.cos(a)*r,b[1]+Math.sin(a)*r]; if (!['rough','wald'].includes(surf(p))) continue;
    q.setFromAxisAngle(up,Math.random()*6.28); const s = .8+Math.random()*.9; m.compose(V(p[0],p[1],hAt(...p)-.01),q,new T3.Vector3(s,s*(.8+Math.random()*.6),s)); R.grass.setMatrixAt(n++,m); }
  R.grass.count = n; R.grass.instanceMatrix.needsUpdate = true; };

/* Effekte: Sand, Wasser, Gras, Blätter */
const burst = (x,y,z,kind,v = 10) => { const k = Math.min(1,v/20), S = {bunker:[70,[.88,.8,.6],2.6,.9],wasser:[90,[.92,.97,1],4.5,.5],fairway:[18,[.35,.55,.25],1.6,.6],rough:[22,[.32,.48,.22],1.6,.6],abschlag:[30,[.4,.6,.28],2.2,.8],
    baum:[26,[.25,.45,.18],1.2,.2],gruen:[8,[.45,.7,.35],1,.4],wald:[16,[.3,.45,.2],1.2,.5]}[kind]; if (!S) return; const [n,c,sp,up] = S;
  for (let i=0;i<n*(.5+k);i++) { const a = Math.random()*6.28, s = sp*(.3+Math.random()); R.parts.push({p:[x,y,z+.05],v:[Math.cos(a)*s,Math.sin(a)*s,(up+Math.random())*sp*(kind==='wasser'?1.3:1)],c,l:1.2+Math.random()*.6,g:kind==='baum'?2:9.8}); }
  if (kind==='wasser') { R.ring.position.copy(V(x,y,z+.25)); R.ring.scale.setScalar(1); R.ring.material.opacity = .8; R.ringT = 0; }
  if (R.parts.length>600) R.parts.splice(0,R.parts.length-600); };
const partsStep = dt => { const P = R.parts, pos = R.pts.geometry.attributes.position, col = R.pts.geometry.attributes.color; let n = 0;
  for (let i=P.length-1;i>=0;i--) { const q = P[i]; q.l -= dt; q.v[2] -= q.g*dt; q.p[0] += q.v[0]*dt; q.p[1] += q.v[1]*dt; q.p[2] += q.v[2]*dt; const gz = hAt(q.p[0],q.p[1]); if (q.p[2]<gz) { q.p[2] = gz; q.v = [0,0,0]; } if (q.l<=0) P.splice(i,1); }
  for (const q of P) { const v = V(q.p[0],q.p[1],q.p[2]); pos.setXYZ(n,v.x,v.y,v.z); col.setXYZ(n,...q.c); n++; } R.pts.geometry.setDrawRange(0,n); pos.needsUpdate = col.needsUpdate = true;
  if (R.ring.material.opacity>0) { R.ringT += dt; R.ring.scale.setScalar(1+R.ringT*6); R.ring.material.opacity = Math.max(0,.8-R.ringT*.8); } };
const trailSet = pts => { if (pts.length<2) { R.trail.visible = false; return; } R.trail.visible = true; const cv = new T3.CatmullRomCurve3(pts), d = R.cam.position.distanceTo(pts.at(-1)); R.trail.geometry.dispose(); R.trail.geometry = new T3.TubeGeometry(cv,Math.min(140,pts.length*2),clamp(d/700,.035,.14),5,false); };

/* ---------- Ablauf ---------- */
const aimDir = () => { const b = ball(), a = SIM.tgt; return Math.atan2(a[1]-b[1],a[0]-b[0])+SIM.off; };
const setClub = c => { SIM.club = c; SIM.tgt = aimAt(c); SIM.off = 0; aimDraw(); panel(); };
const aimDraw = () => { const b = ball(), d = aimDir(), isP = SIM.club[0]==='pt', L0 = isP ? dist(b,pinOf(st().k)) : Math.min(cr(SIM.club),dist(b,pinOf(st().k))), p = [b[0]+Math.cos(d)*L0,b[1]+Math.sin(d)*L0], z = hAt(...p);
  R.aim.position.copy(V(p[0],p[1],z+.15)); R.aim.scale.setScalar(isP ? .18 : clamp(L0/70,.6,2.4)); R.aim.visible = SIM.mode==='aim';
  const pts = []; for (let k=0;k<=30;k++) { const q = [b[0]+(p[0]-b[0])*k/30,b[1]+(p[1]-b[1])*k/30]; pts.push(V(q[0],q[1],hAt(...q)+(isP?.04:.3+Math.sin(k/30*Math.PI)*L0*.12))); }
  R.aimL.geometry.setFromPoints(pts); R.aimL.computeLineDistances(); R.aimL.visible = SIM.mode==='aim'; };
const sunAt = b => { const z = hAt(...b); R.sun.position.copy(V(b[0]+SUN[0]*400,b[1]+SUN[1]*400,z+SUN[2]*400)); R.sun.target.position.copy(V(b[0],b[1],z)); };
const place = () => { const b = ball(), z = hAt(...b); R.ball.position.copy(V(b[0],b[1],z+.03)); R.ball.scale.setScalar(1); R.shad.position.copy(V(b[0],b[1],z+.04)); const pin = pinOf(st().k); R.flag.position.copy(V(pin[0],pin[1],hAt(...pin))); grassAt(b); sunAt(b); trailSet([]); R.parts.length = 0; };
const camAim = (k = 1) => { const b = ball(), d = aimDir(), rem = dist(b,pinOf(st().k)), isP = SIM.club[0]==='pt', near = rem<45, back = isP ? 3.4 : near ? 6 : 11, up = isP ? 1.7 : near ? 3 : 5.5, z = hAt(...b);
  const cq = [b[0]-Math.cos(d)*back,b[1]-Math.sin(d)*back], cp = V(cq[0],cq[1],Math.max(z,hAt(...cq))+up);
  const la = isP ? V(b[0]+Math.cos(d)*6,b[1]+Math.sin(d)*6,z) : (() => { const L0 = Math.min(cr(SIM.club)*.8,rem), q = [b[0]+Math.cos(d)*L0,b[1]+Math.sin(d)*L0]; return V(q[0],q[1],hAt(...q)); })();
  R.cam.position.lerp(cp,k); R.look = R.look ? R.look.lerp(la,k) : la; R.cam.lookAt(R.look); };
let raf = 0;
const loop = () => { raf = requestAnimationFrame(loop); const now = performance.now(), dt = Math.min(.05,(now-(SIM.lt||now))/1000); SIM.lt = now; const E = r => 1-Math.exp(-dt*r);
  /* Bildrate messen: zu langsam heißt Schatten aus */
  SIM.fr = (SIM.fr||0)+1; if (!SIM.ft) SIM.ft = now; if (now-SIM.ft>4000) { const fps = SIM.fr*1000/(now-SIM.ft); SIM.fr = 0; SIM.ft = now; SIM.fps = fps; if (fps<26 && SIM.q==='hoch' && !C.S.simQ && !SIM.qSet) { SIM.qSet = 1; setQuality('mittel'); C.S.simQ = null; C.toast('Schatten aus, damit es flüssig läuft'); } }
  const p = R.flBase, fa = R.fl.geometry.attributes.position, wv = wind(), ws = Math.hypot(...wv);
  for (let i=0;i<fa.count;i++) { const x = p[i*3]; fa.setZ(i,Math.sin(x*9-now/(200-Math.min(120,ws*12)))*x*(.08+ws*.012)); } fa.needsUpdate = true; R.flag.rotation.y = ws>.3 ? Math.atan2(wv[1],wv[0]) : .4;
  R.sky.position.copy(R.cam.position); partsStep(dt);
  if (SIM.mode==='aim') camAim(E(4));
  else if (SIM.mode==='play') { const sh = SIM.shot, P = sh.res.path, tEnd = P.at(-1)[0], slow = sh.res.holed && sh.t>tEnd-1.1 ? .35 : 1; sh.t += dt*(SIM.fast||1)*slow; while (sh.i<P.length-1 && P[sh.i+1][0]<=sh.t) sh.i++;
    while (sh.e<sh.res.ev.length && sh.res.ev[sh.e].t<=sh.t) fx(sh.res.ev[sh.e++],sh);
    const q = P[sh.i], b = V(q[1],q[2],q[3]+.03); R.ball.position.copy(b); const gz = hAt(q[1],q[2]); R.shad.position.copy(V(q[1],q[2],gz+.04));
    R.ball.scale.setScalar(clamp(R.cam.position.distanceTo(b)/30,1,12));
    if (sh.i%4===0 || sh.i===P.length-1) trailSet(P.slice(0,sh.i+1).filter((_,k) => k%4===0 || k===sh.i).map(p => V(p[1],p[2],p[3]+.05)));
    const air = q[3]-gz>.3, long = sh.res.carry>70, lt = sh.res.land, isP = sh.c[0]==='pt';
    if (isP || !long) { const bk = isP ? 3.5 : 9, cq = [q[1]-Math.cos(sh.dir)*bk,q[2]-Math.sin(sh.dir)*bk], cp = V(cq[0],cq[1],Math.max(gz,hAt(...cq))+(isP?1.6:4)); R.cam.position.lerp(cp,E(3)); R.look = R.look.lerp(b,E(8)); }
    else if (sh.t<sh.res.apexT*.9) { const cq = [q[1]-Math.cos(sh.dir)*16,q[2]-Math.sin(sh.dir)*16], back = V(cq[0],cq[1],Math.max(q[3]+4,hAt(...cq)+2.5)); R.cam.position.lerp(back,E(sh.t<.5?1.5:5)); R.look = R.look.lerp(b,E(14)); }
    else { /* Fernsehkamera am Landepunkt: der Ball kommt auf uns zu */
      sh.tv ||= (() => { const a = sh.dir+1.25, p0 = [lt.x+Math.cos(a)*22+Math.cos(sh.dir)*16,lt.y+Math.sin(a)*22+Math.sin(sh.dir)*16]; return V(p0[0],p0[1],Math.max(hAt(...p0),hAt(lt.x,lt.y))+6); })();
      R.cam.position.lerp(sh.tv,E(air?2.2:1.2)); R.look = R.look.lerp(b,E(9)); }
    R.cam.lookAt(R.look); if (sh.i>=P.length-1) done(); }
  else if (SIM.mode==='over') { R.cam.position.lerp(SIM.ov.p,E(SIM.ov.fast?5:2.5)); R.look = R.look.lerp(SIM.ov.l,E(SIM.ov.fast?6:3)); R.cam.lookAt(R.look); }
  { const c = R.cam.position, gz = hAt(c.x,-c.z)+.9; if (c.y<gz) c.y = gz; } R.r.render(R.sc,R.cam); };
/* Ereignisse während des Flugs: Ton und Effekt */
const fx = (e,sh) => { if (e.k==='baum') { snd('tree'); burst(e.x,e.y,e.z,'baum'); return; } if (e.k==='loch') { snd('cup'); return; } if (e.k==='roll') { if (e.s==='gruen' && sh.c[0]!=='pt') snd('roll'); return; }
  if (e.first || ['wasser','bunker'].includes(e.k)) { snd('land',e.k,e.v); burst(e.x,e.y,e.z,e.k,e.v); } else if (e.v>4) snd('land',e.k,e.v*.5); };

/* Schlag ausführen. m: {power: Anteil der eigenen Weite, start: Startrichtung in Grad, side: Kurve, putt: m/s} */
const strike = m => { const b = ball(), c = SIM.club, p = clubP(c), dir = aimDir()+(m.start||0)*Math.PI/180, pin = pinOf(st().k), wv = wind();
  let sh; if (c[0]==='pt') sh = {x0:b[0],y0:b[1],v:m.putt,la:0,cl:0,side:0,lo:3,dir,pin};
  else { const lie = surf(b), lf = lie==='rough' ? .88 : lie==='wald' ? .6 : lie==='bunker' ? (dist(b,pin)<60 ? .9 : .55) : 1, d = Math.max(4,cr(c)*m.power*lf); sh = {x0:b[0],y0:b[1],v:vFor(d,p),la:p.la,cl:p.cl,side:m.side||0,lo:p.lo,dir,pin,wind:wv}; }
  const res = simulate(sh); SIM.mode = 'play'; SIM.fast = 1; SIM.shot = {res,t:0,i:0,e:0,dir,from:b,m,c}; R.aim.visible = R.aimL.visible = false; trailSet([]); R.look = R.look || R.ball.position.clone();
  snd('hit',c[0],m.q??1); if (c[0]!=='pt' && res.carry>60) setTimeout(() => snd('whoosh',Math.min(2,res.carry/120)),120);
  const lie = surf(b); if (c[0]!=='pt' && lie!=='gruen') burst(b[0],b[1],hAt(...b),lie==='bunker'?'bunker':'abschlag',8);
  $('simPan').classList.add('hide'); $('simMsg').innerHTML = ''; hud(''); };
const fmt = d => d<30 ? `${d.toFixed(1).replace('.',',')} m` : `${Math.round(d)} m`;
const done = () => { const sh = SIM.shot, r = sh.res, s = st(); SIM.mode = 'over'; R.ball.scale.setScalar(1);
  if (SIM.ctp) return ctpDone(sh,r);
  s.n++; let pen = 0, msg = '', end = [r.end.x,r.end.y];
  if (r.lie==='wasser') { pen = 1; let q = [...sh.from]; const P = r.path; for (let i=P.length-1;i>=0;i--) { const p = [P[i][1],P[i][2]]; if (!['wasser','aus'].includes(surf(p)) && P[i][3]-hAt(...p)<.5) { q = p; break; } } end = q; msg = 'Wasser. Ein Strafschlag, du droppst am Ufer.'; }
  else if (r.lie==='aus') { pen = 1; end = sh.from; msg = 'Aus. Ein Strafschlag, nochmal von derselben Stelle.'; }
  s.n += pen; s.b = end; const d = dist(sh.from,[r.end.x,r.end.y]), rem = dist(end,pinOf(s.k));
  s.hist.push({k:s.k,c:sh.c[0],d:Math.round(d),lie:r.lie,m:sh.m.src||'tipp'}); s.hist = s.hist.slice(-200); C.save();
  const P = r.path, mid = P[P.length>>1], top = Math.max(...P.map(q => q[3]));
  SIM.ov = {p:V((sh.from[0]+r.end.x)/2-Math.cos(sh.dir+1.2)*Math.max(18,d*.45),(sh.from[1]+r.end.y)/2-Math.sin(sh.dir+1.2)*Math.max(18,d*.45),top+Math.max(12,d*.35)),l:V(mid[1],mid[2],mid[3])};
  if (r.holed) return holeOut();
  if (pen) snd('miss'); const lie = LIE[surf(end)] || '';
  $('simMsg').innerHTML = `<div class="simres"><b>${sh.c[0]==='pt' ? fmt(d) : `${Math.round(d)} m`}</b><span>${msg || `${lie}${sh.c[0]==='pt'?'':`, davon ${Math.round(r.carry)} m in der Luft`}`}</span><em>Noch ${fmt(rem)} zur Fahne</em></div>`;
  say(msg ? msg : `${sh.c[0]==='pt' ? '' : Math.round(d)+' Meter, '}${lie}. Noch ${rem<30 ? String(Math.round(rem*10)/10).replace('.',',') : Math.round(rem)} Meter.`);
  setTimeout(() => { if (SIM.mode!=='over') return; place(); SIM.mode = 'aim'; setClub(pickClub()); R.look = null; camAim(1); $('simMsg').innerHTML = ''; if (SIM.cam) next(); }, msg ? 4600 : 3600); };
/* Spiel: Nächster zur Fahne. Immer vom Abschlag eines Par 3, es zählt der Abstand zur Fahne. */
const ctpDone = (sh,r) => { const c = SIM.ctp, s = st(), pin = pinOf(s.k), wet = ['wasser','aus'].includes(r.lie), d = r.holed ? 0 : dist([r.end.x,r.end.y],pin), ok = !wet && ['gruen','loch'].includes(r.lie);
  c.n++; if (!wet && (c.best==null || d<c.best)) { c.best = d; c.bk = s.k; } C.S.simCtp ||= {}; const rec = C.S.simCtp[s.k]; if (!wet && (rec==null || d<rec)) { C.S.simCtp[s.k] = Math.round(d*10)/10; C.save(); }
  const P = r.path, mid = P[P.length>>1], top = Math.max(...P.map(q => q[3]));
  SIM.ov = r.holed ? {p:V(pin[0]-Math.cos(sh.dir)*3.5,pin[1]-Math.sin(sh.dir)*3.5,hAt(...pin)+1.6),l:V(pin[0],pin[1],hAt(...pin)+.2),fast:1} : {p:V(r.end.x-Math.cos(sh.dir)*14,r.end.y-Math.sin(sh.dir)*14,Math.max(hAt(r.end.x,r.end.y),hAt(r.end.x-Math.cos(sh.dir)*14,r.end.y-Math.sin(sh.dir)*14))+9),l:V(pin[0],pin[1],hAt(...pin))};
  if (r.holed) setTimeout(() => snd('cheer',1.6),300); else if (d<3) setTimeout(() => snd('cheer',.6),300); else if (wet) snd('miss');
  const best = c.best==null ? '–' : fmt(c.best), all = C.S.simCtp[s.k];
  $('simMsg').innerHTML = `<div class="simin">${r.holed ? `<div class="conf">${Array.from({length:70},(_,i) => `<i style="--x:${Math.random()*100}%;--d:${(Math.random()*.6).toFixed(2)}s;--c:${['#ffe66b','#ff4b26','#9ff0b0','#fff'][i%4]}"></i>`).join('')}</div>` : ''}
    <span>Nächster zur Fahne · ${s.k} · Versuch ${c.n}</span><b>${r.holed ? 'Hole in One' : wet ? LIE[r.lie] : fmt(d)}</b><em>${r.holed ? 'Unglaublich!' : wet ? 'Zählt nicht' : ok ? 'auf dem Grün' : `im ${LIE[r.lie]}`}</em>
    <p>Bester heute: ${best}${all!=null ? ` · Rekord auf ${s.k}: ${fmt(all)}` : ''}</p><div class="row"><button class="btn red" data-sim="ctpgo">Nochmal</button><button class="btn simtap" data-sim="ctpnext">Anderes Par 3</button></div><button class="btn simtap" data-sim="ctpend" style="width:100%;margin-top:8px">Spiel beenden</button></div>`;
  say(r.holed ? 'Hole in One!' : wet ? LIE[r.lie] : `${String(Math.round(d*10)/10).replace('.',',')} Meter zur Fahne.`);
  if (SIM.cam) { clearTimeout(SIM.autoT); SIM.autoT = setTimeout(() => SIM.on && SIM.ctp && ctpAgain(),5000); } };
const ctpAgain = () => { clearTimeout(SIM.autoT); const s = st(); s.b = null; s.n = 0; $('simMsg').innerHTML = ''; place(); SIM.mode = 'aim'; setClub(pickClub()); R.look = null; camAim(1); if (SIM.cam) next(); };
const ctpStart = () => { const s = st(), ps = [...'ABC'].flatMap(l => [1,2,3,4,5,6,7,8,9].map(i => l+i)).filter(h => par(h)===3); SIM.ctp = {prev:{k:s.k,b:s.b,n:s.n,loop:s.loop},holes:ps,i:Math.max(0,ps.findIndex(h => h[0]===s.loop)),n:0,best:null};
  s.k = ps[SIM.ctp.i]; s.loop = s.k[0]; s.b = null; s.n = 0; document.body.classList.remove('simMenu'); startHole(); };
const ctpEnd = () => { const p = SIM.ctp?.prev, s = st(); SIM.ctp = null; clearTimeout(SIM.autoT); if (p) Object.assign(s,p); C.save(); startHole(); };
const NAMES = {'-3':'Albatros','-2':'Eagle','-1':'Birdie','0':'Par','1':'Bogey','2':'Doppel-Bogey'};
const holeOut = () => { const s = st(), k = s.k, n = s.n, d = n-par(k), nm = n===1 ? 'Hole in One' : NAMES[d] || `${n} Schläge`; s.card[k] = n;
  { const p = pinOf(k), dd = SIM.shot.dir, q = [p[0]-Math.cos(dd)*3.5+Math.cos(dd+1.57)*1.2,p[1]-Math.sin(dd)*3.5+Math.sin(dd+1.57)*1.2]; SIM.ov = {p:V(q[0],q[1],hAt(...q)+1.6),l:V(p[0],p[1],hAt(...p)+.2),fast:1}; } C.save();
  const H = HOLES(), ix = H.indexOf(k), last = ix===H.length-1, tot = H.reduce((a,h) => a+(s.card[h]||0),0), tp = H.filter(h => s.card[h]).reduce((a,h) => a+par(h),0);
  setTimeout(() => snd('cheer',d<=-1 ? 1.4 : d===0 ? .8 : .45),350); say(`${nm}!`);
  $('simMsg').innerHTML = `<div class="simin"><div class="conf">${Array.from({length:d<=-1?70:40},(_,i) => `<i style="--x:${Math.random()*100}%;--d:${(Math.random()*.6).toFixed(2)}s;--c:${['#ffe66b','#ff4b26','#9ff0b0','#fff'][i%4]}"></i>`).join('')}</div><span>Eingelocht</span><b>${nm}</b><em>${n} ${n===1?'Schlag':'Schläge'} auf ${k}, Par ${par(k)}</em>
    <p>Bisher ${tot} Schläge${tp ? `, ${tot-tp>0?'+':''}${tot-tp} zum Par` : ''}</p><button class="btn red" data-sim="${last?'end':'nxt'}">${last ? 'Runde beenden' : `Weiter zu ${H[ix+1]}`}</button>${SIM.cam && !last ? '<small>Geht gleich von selbst weiter</small>' : ''}</div>`;
  if (SIM.cam && !last) { clearTimeout(SIM.autoT); SIM.autoT = setTimeout(() => { if (SIM.on && $('simMsg').querySelector('.simin')) nextHole(); },7000); } };
const nextHole = () => { const s = st(), H = HOLES(), ix = H.indexOf(s.k); clearTimeout(SIM.autoT); s.k = H[(ix+1)%9]; s.b = null; s.n = 0; if (ix===8) s.card = {}; C.save(); startHole(); };
const startHole = () => { feats(); place(); SIM.mode = 'aim'; setClub(pickClub()); R.look = null; camAim(1); $('simMsg').innerHTML = ''; panel(); const k = st().k;
  if (!st().n) say(`Loch ${k}, Par ${par(k)}, ${Math.round(dist(teeOf(k),pinOf(k)))} Meter.`); if (SIM.cam) next(); };

/* ---------- Bedienung ---------- */
const windTxt = d => { const w = wind(); if (!SIM.wind || C.S.simWind===false || Math.hypot(...w)<.5) return ''; const a = Math.atan2(w[1],w[0])-d;
  return `<span class="simw" title="Wind, Pfeil zeigt die Richtung relativ zum Ziel"><svg viewBox="0 0 24 24" width="22" height="22" style="transform:rotate(${-a*180/Math.PI+90}deg)"><path d="M12 3l6 9h-4v9h-4v-9H6z" fill="currentColor"/></svg>${Math.round(SIM.wind.kmh)}</span>`; };
const panel = () => { if (!SIM.club) return; const s = st(), k = s.k, b = ball(), rem = dist(b,pinOf(k)), lie = surf(b), c = SIM.club, isP = c[0]==='pt';
  $('simTop').innerHTML = `<button data-sim="x" aria-label="Simulator schließen">✕</button><span><b>${k}</b> Par ${par(k)}</span>${windTxt(aimDir())}<span>${SIM.ctp ? `Zur Fahne` : `Schlag ${s.n+1}`}</span><button data-sim="card">Menü</button>`;
  const clubs = [...bag(),PT].filter(x => isP ? x[0]==='pt' || cr(x)<90 : x[0]!=='pt');
  let hint = ''; if (isP) { const g = grad(...b), d = aimDir(), side = -g[0]*Math.sin(d)+g[1]*Math.cos(d), dz = hAt(...pinOf(k))-hAt(...b);
    hint = `${Math.abs(dz)<.05 ? 'fast eben' : dz>0 ? `${Math.round(dz*100)} cm bergauf` : `${Math.round(-dz*100)} cm bergab`}${Math.abs(side)>.006 ? `, läuft nach ${side>0?'rechts':'links'}` : ''}`; }
  $('simPan').innerHTML = `<div class="simd"><b>${fmt(rem)}</b><span>zur Fahne · ${LIE[lie]}${hint?` · ${hint}`:''}</span></div>
    <div class="simclubs">${clubs.map(x => `<button data-simc="${x[0]}" aria-pressed="${x[0]===c[0]}">${x[4]}${x[0]==='pt'?'':`<small>${cr(x)}</small>`}</button>`).join('')}</div>
    <p class="simtip">${SIM.cam ? 'Daumen hoch zum Schlagen · Faust, dann Hand öffnen lässt den Ball fallen' : 'Zum Zielen links oder rechts wischen'}</p>
    <div class="row">${SIM.cam ? `<button class="btn red" data-sim="go">Jetzt schlagen</button><button class="btn simtap" data-sim="camoff">Kamera aus</button>` : `<button class="btn red" data-sim="cam">Mit Kamera spielen</button><button class="btn simtap" data-sim="tap">Ohne Kamera</button>`}</div>`;
  $('simPan').classList.toggle('hide',SIM.mode!=='aim'); $('simPan').classList.toggle('far',!!SIM.cam); const sel = $('simPan').querySelector('[aria-pressed="true"]'); sel?.scrollIntoView({inline:'center',block:'nearest'}); };
/* Große Anzeige für den Abstand: Status der Kamera und Countdown */
const hud = t => { const h = $('simHud'); if (!h) return; h.textContent = t||''; h.classList.toggle('on',!!t); };
const cnt = n => { const c = $('simCnt'); if (!c) return; c.textContent = n||''; c.classList.toggle('on',!!n); };

/* Schwungwerte in einen Schlag übersetzen */
const fromSwing = m => { const S = C.S, c = SIM.club, Rh = S.hand!=='L';
  if (c[0]==='pt') { const v = clamp(m.speed*1.1,.4,9), sd = 1.6-clamp((m.score??6)/10,0,1); return {putt:v,start:(Math.random()-.5)*2*sd,src:'kamera'}; }
  S.simSp ||= []; if (m.kind==='full') { S.simSp.push(m.speed); S.simSp = S.simSp.slice(-15); }
  const ref = S.simSp.length ? [...S.simSp].sort((a,b) => a-b)[S.simSp.length>>1] : m.speed, sc = m.score ?? (m.kind==='full' ? 6 : 7), q = clamp(sc/10,0,1);
  let power = clamp(m.speed/ref,.12,1.12)*(.9+.1*q); if (m.kind==='half') power = Math.min(power,.8); if (m.kind==='putt') power = Math.min(power,.35);
  const sl = ['sway','rise','ext','spine','turn'].filter(k => m.faults.includes(k)).length, hk = ['shift','head','hips'].filter(k => m.faults.includes(k)).length;
  const spread = 1+(1-q)*7, side = clamp(((sl-hk)*.06+(Math.random()-.5)*(1-q)*.4)*(Rh?1:-1),-.35,.35), start = (Math.random()-.5)*spread;
  return {power,side:-side,start:-start*.5,src:'kamera',kind:m.kind,score:sc,q}; };
const next = () => { if (SIM.mode!=='aim') return; const c = SIM.club, isP = c[0]==='pt', rem = dist(ball(),pinOf(st().k));
  SIM.cam = true; panel(); const banner = `<b>${isP ? 'Putter' : c[1]}</b><span>${fmt(rem)} zur Fahne${isP?'':` · volle Weite ${cr(c)} m`}</span>`;
  say(`${isP ? 'Putter' : c[1]}. ${rem<30 ? String(Math.round(rem*10)/10).replace('.',',') : Math.round(rem)} Meter. Daumen hoch zum ${isP?'Putten':'Schlagen'}.`);
  SWING.simLive({putt:isP,banner,hud,cnt,onDrop:drop,cb:m => { const sh = fromSwing(m); SIM.lastM = m; strike(sh); }, onClose:() => { SIM.cam = false; hud(''); cnt(0); if (SIM.mode==='aim') panel(); }}); };
/* Hand öffnen: Ball fällt auf den Boden */
const drop = () => { if (!R || SIM.mode!=='aim') return; const b = ball(), z = hAt(...b), t0 = performance.now(); const f = () => { const t = (performance.now()-t0)/1000, y = Math.max(0,1-4.9*t*t), bounce = t>.45 ? Math.abs(Math.sin((t-.45)*14))*.06*Math.exp(-(t-.45)*8) : 0;
  R.ball.position.copy(V(b[0],b[1],z+.03+(t<.45?y:bounce))); if (t<1.2) requestAnimationFrame(f); }; f(); };

/* Ohne Kamera: zweimal tippen, erst Stärke, dann Richtung */
const tap = () => { const isP = SIM.club[0]==='pt', rem = dist(ball(),pinOf(st().k)); SIM.meter = {ph:0,t0:performance.now()}; $('simPan').classList.add('hide');
  const full = isP ? Math.max(rem*1.6,6) : cr(SIM.club), mark = clamp(isP ? rem/full : Math.min(1,rem/full),0,1);
  $('simMsg').innerHTML = `<div class="simmet"><span id="simMt">Tippen für die Stärke</span><div class="bar"><i id="simMf"></i><u style="left:${mark*100/1.1}%"></u></div><div class="acc"><i id="simMa"></i></div><button class="btn red" data-sim="hit">Tippen</button></div>`;
  const run = () => { const M = SIM.meter; if (!M || M.ph>1) return; requestAnimationFrame(run); const t = (performance.now()-M.t0)/1000;
    if (M.ph===0) { M.p = 1.1*(1-Math.abs(((t/1.5)%2)-1)); $('simMf').style.width = M.p/1.1*100+'%'; } else { M.a = Math.sin(t*4.2); $('simMa').style.left = 50+M.a*46+'%'; } }; run(); };
const tapHit = () => { const M = SIM.meter; if (!M) return; if (M.ph===0) { M.ph = 1; M.t0 = performance.now(); $('simMt').textContent = 'Tippen, wenn die Marke in der Mitte ist'; return; }
  M.ph = 2; SIM.meter = null; const isP = SIM.club[0]==='pt', rem = dist(ball(),pinOf(st().k)), a = M.a;
  if (isP) { const full = Math.max(rem*1.6,6), d = M.p*full, v = Math.sqrt(2*GROUND.gruen.mu*G*Math.max(.2,d)); strike({putt:v,start:a*2.5,src:'tipp'}); }
  else strike({power:M.p,start:a*5,side:-a*.25,src:'tipp',q:1-Math.abs(a)}); };

/* Sprachbefehle (Test): Safari kann Spracherkennung, als App vom Home-Bildschirm nicht immer */
const voice = on => { const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!on) { SIM.vOn = false; try { SIM.rec?.stop(); } catch {} return; } if (!SR) return C.toast('Sprachbefehle gehen in diesem Browser nicht');
  SIM.vOn = true; const r = SIM.rec = new SR(); r.lang = 'de-DE'; r.continuous = true; r.interimResults = false;
  r.onresult = e => { const t = e.results[e.results.length-1][0].transcript.toLowerCase().trim(); hud(`„${t}“`); setTimeout(() => hud(''),1500); cmd(t); };
  r.onend = () => { if (SIM.vOn && SIM.on) try { r.start(); } catch {} }; r.onerror = e => { if (e.error==='not-allowed') { SIM.vOn = false; C.S.simVoice = false; C.toast('Mikrofon nicht erlaubt'); } };
  try { r.start(); } catch {} };
const cmd = t => { const num = {zwei:2,drei:3,vier:4,'fünf':5,sechs:6,sieben:7,acht:8,neun:9}, cs = [...bag(),PT];
  if (/(abschlag|schlag|los|bereit|putten)/.test(t)) { if (SIM.cam) SWING.simGo?.(); return; }
  if (/(weiter|nächstes loch)/.test(t) && $('simMsg').querySelector('.simin')) return nextHole();
  if (/links/.test(t)) { SIM.off += SIM.club[0]==='pt' ? .01 : .035; aimDraw(); return; } if (/rechts/.test(t)) { SIM.off -= SIM.club[0]==='pt' ? .01 : .035; aimDraw(); return; }
  let c = null; if (/driver/.test(t)) c = cs.find(x => x[0]==='d'); else if (/putter/.test(t)) c = PT; else if (/sand/.test(t)) c = cs.find(x => x[0]==='sw'); else if (/pitch/.test(t)) c = cs.find(x => x[0]==='pw');
  else { const m = t.match(/(eisen|holz|hybrid)\s*(\d|zwei|drei|vier|fünf|sechs|sieben|acht|neun)/); if (m) { const n = num[m[2]] || +m[2], pre = {eisen:'i',holz:'w',hybrid:'h'}[m[1]]; c = cs.find(x => x[0]===pre+n); } }
  if (c) { setClub(c); say(c[1]); if (SIM.cam) SWING.simNext?.({banner:`<b>${c[1]}</b><span>${fmt(dist(ball(),pinOf(st().k)))} zur Fahne</span>`,putt:c[0]==='pt'}); } };

const card = () => { document.body.classList.add('simMenu'); const s = st(), H = HOLES(), tot = H.reduce((a,h) => a+(s.card[h]||0),0), S = C.S, tg = (k,lab,v) => `<button class="simtg" data-simt="${k}" aria-pressed="${v}">${lab}</button>`;
  $('simPan').classList.add('hide');
  $('simMsg').innerHTML = `<div class="simcard"><h3>Schleife ${s.loop}</h3><div class="simloops">${'ABC'.split('').map(l => `<button data-simloop="${l}" aria-pressed="${l===s.loop}">Schleife ${l}</button>`).join('')}</div>
    <table><tr><th>Loch</th>${H.map(h => `<th>${h.slice(1)}</th>`).join('')}<th>Σ</th></tr><tr><td>Par</td>${H.map(h => `<td>${par(h)}</td>`).join('')}<td>${H.reduce((a,h) => a+par(h),0)}</td></tr><tr><td>Du</td>${H.map(h => `<td>${s.card[h]??(h===s.k&&s.n?`(${s.n})`:'')}</td>`).join('')}<td>${tot||''}</td></tr></table>
    <div class="simtgs">${tg('snd','Ton',S.snd!==false)}${tg('say','Ansagen',S.say!==false)}${tg('wind','Wind',S.simWind!==false)}${tg('pin','Fahne wechselt täglich',S.simPin!=='mitte')}${tg('q','Schatten',SIM.q==='hoch')}${tg('voice','Sprachbefehle (Test)',!!S.simVoice)}</div>
    <div class="simtest"><span>Klänge testen</span>${['d','i7','sw','pt'].map(k => `<button data-simsnd="${k}">${{d:'Driver',i7:'Eisen',sw:'Wedge',pt:'Putter'}[k]}</button>`).join('')}<button data-simsnd="plop">Plop</button><button data-simsnd="cup">Loch</button></div>
    <div class="row"><button class="btn red" data-sim="close">Weiterspielen</button><button class="btn simtap" data-sim="new">Neue Runde</button></div>
    <button class="btn simtap" data-sim="${SIM.ctp ? 'ctpend' : 'ctp'}" style="width:100%;margin-top:8px">${SIM.ctp ? 'Nächster zur Fahne beenden' : 'Spiel: Nächster zur Fahne (Par 3)'}</button><p class="simsrc">Gelände: DGM1, DGM025 und nDOM1 © LGL, www.lgl-bw.de, dl-de/by-2-0. Flächen © OpenStreetMap-Mitwirkende.</p></div>`; };

const open = async () => { if (SIM.on) return; const el = $('sim'); el.classList.add('on'); document.body.classList.add('simOn'); SIM.on = true; SIM.q = C.S.simQ || 'hoch'; window.SND?.unlock();
  $('simMsg').innerHTML = '<div class="simload">Lade den Platz …</div>';
  try { T3 ||= await import('./lib/three.module.min.js'); await load(); if (!R) build(); } catch (e) { console.error(e); $('simMsg').innerHTML = '<div class="simload">3D geht auf diesem Gerät nicht.</div>'; return; }
  size(); startHole(); cancelAnimationFrame(raf); SIM.lt = 0; loop(); loadWind(); window.SND?.ambience(true); if (C.S.simVoice) voice(true); };
const close = () => { SIM.on = false; SIM.meter = null; clearTimeout(SIM.autoT); cancelAnimationFrame(raf); if (SIM.cam) SWING.simStop(); SIM.cam = false; voice(false); window.SND?.ambience(false); hud(''); cnt(0); $('sim').classList.remove('on'); document.body.classList.remove('simOn','simMenu'); };

document.addEventListener('click', e => { const b = e.target.closest('[data-sim],[data-simc],[data-simloop],[data-simt],[data-simsnd]'); if (!b || !SIM.on) return; const a = b.dataset.sim, S = C.S;
  if (b.dataset.simc) { const c = [...bag(),PT].find(x => x[0]===b.dataset.simc); if (c) setClub(c); return; }
  if (b.dataset.simsnd) { const k = b.dataset.simsnd; k==='plop' || k==='cup' ? window.SND?.play(k) : window.SND?.play('hit',k); return; }
  if (b.dataset.simloop) { const s = st(); document.body.classList.remove('simMenu'); SIM.ctp = null; if (s.loop!==b.dataset.simloop) { s.loop = b.dataset.simloop; s.k = s.loop+'1'; s.b = null; s.n = 0; s.card = {}; C.save(); startHole(); } else { $('simMsg').innerHTML = ''; panel(); } return; }
  if (b.dataset.simt) { const k = b.dataset.simt, v = b.getAttribute('aria-pressed')!=='true'; b.setAttribute('aria-pressed',v);
    if (k==='snd') { S.snd = v; window.SND?.ambience(v); } else if (k==='say') S.say = v; else if (k==='wind') S.simWind = v; else if (k==='pin') { S.simPin = v ? 'tag' : 'mitte'; place(); setClub(SIM.club); }
    else if (k==='voice') { S.simVoice = v; voice(v); } else if (k==='q') setQuality(v ? 'hoch' : 'mittel'); C.save(); return; }
  if (a==='x') close(); else if (a==='cam') next(); else if (a==='go') SWING.simGo?.(); else if (a==='camoff') { SWING.simStop(); SIM.cam = false; panel(); } else if (a==='tap') tap(); else if (a==='hit') tapHit();
  else if (a==='nxt') nextHole(); else if (a==='end') { nextHole(); card(); } else if (a==='card') card(); else if (a==='close') { document.body.classList.remove('simMenu'); $('simMsg').innerHTML = ''; panel(); }
  else if (a==='ctp') ctpStart(); else if (a==='ctpgo') ctpAgain(); else if (a==='ctpend') { document.body.classList.remove('simMenu'); ctpEnd(); }
  else if (a==='ctpnext') { const c = SIM.ctp, s = st(); c.i = (c.i+1)%c.holes.length; s.k = c.holes[c.i]; s.loop = s.k[0]; s.b = null; s.n = 0; c.n = 0; c.best = null; startHole(); }
  else if (a==='new') { document.body.classList.remove('simMenu'); const s = st(); s.k = s.loop+'1'; s.b = null; s.n = 0; s.card = {}; C.save(); startHole(); } });

window.SIM = {_ctp:() => SIM.ctp, open, close, _sim:simulate, _st:st, _strike:strike, _hAt:hAt, _surf:surf, _feats:feats, _vFor:vFor, _clubP:clubP, _ball:ball, _pin:() => pinOf(st().k), _mode:() => SIM.mode, _fromSwing:fromSwing, _drop:drop, _cmd:cmd, _S:SIM, _R:() => R};
}
