{
'use strict';
/* ---------- Plätze. Ein Platz ist ein Datensatz: Bahnen je Schleife (Par, Schwierigkeit, Meter je Abschlag) und die Runden, die man spielen kann ---------- */
const N9 = [0,1,2,3,4,5,6,7,8], N18 = [...Array(18).keys()];
const COURSES = {
 hetzenhof:{id:'hetzenhof',name:'Hetzenhof',ort:'Lorch',img:'img/hetzenhof.jpg',sub:'27 Loch in drei Schleifen',lat:48.7807,lon:9.6905,tees:{w:'Weiß',g:'Gelb',b:'Blau',r:'Rot'},loops:{
 A:{name:'Hohenstaufen',par:[4,3,4,5,4,3,4,4,5],si:[11,15,13,5,1,9,3,17,7],len:{w:[324,157,368,567,390,138,400,335,553],g:[319,145,349,528,355,129,376,306,547],b:[287,134,302,467,333,116,326,306,492],r:[282,125,278,420,295,100,307,263,488]}},
 B:{name:'Rechberg',par:[4,4,3,5,4,3,4,3,5],si:[7,15,11,5,3,9,1,17,13],len:{w:[392,315,167,572,360,186,429,165,468],g:[366,305,142,497,317,172,375,147,458],b:[319,259,142,484,307,146,350,138,417],r:[313,250,109,413,280,136,294,113,387]}},
 C:{name:'Stuifen',par:[3,4,5,4,4,4,5,3,4],si:[9,15,7,5,1,11,13,17,3],len:{w:[158,278,482,424,419,336,479,130,376],g:[147,273,478,419,415,330,474,130,369],b:[127,251,437,377,370,292,436,114,324],r:[117,246,432,373,365,286,431,114,316]}}},
  rounds:[['AB','A + B'],['BC','B + C'],['CA','C + A'],['A','Nur A'],['B','Nur B'],['C','Nur C']].map(([id,t]) => ({id,t,parts:[...id].map(L => [L,N9])}))},
 /* Haghof: Par aus OpenStreetMap, Schwierigkeit aus einer Online-Scorekarte, Längen aus der Karte gemessen. Noch nicht mit der Scorekarte vom Club abgeglichen. */
 haghof:{id:'haghof',name:'Haghof',ort:'Alfdorf',img:'img/haghof.jpg',sub:'18 Loch Meisterschaftsplatz, Par 71',lat:48.8532,lon:9.6392,single:true,checked:false,tees:{g:'Gelb',b:'Blau',r:'Rot'},loops:{
  H:{name:'Meisterschaftsplatz',par:HAGHOF.par,si:[11,13,3,9,7,15,5,17,1,14,2,12,4,6,10,18,16,8],len:HAGHOF.len}},
  rounds:[{id:'H',t:'18 Loch',parts:[['H',N18]]},{id:'Hv',t:'Loch 1–9',parts:[['H',N9]]},{id:'Hh',t:'Loch 10–18',parts:[['H',N9.map(n => n+9)]]}]}};
const LC = {}; for (const c of Object.values(COURSES)) for (const L in c.loops) LC[L] = c;
const CS = k => LC[k[0]] || COURSES.hetzenhof, hn = k => +k.slice(1)-1, nm = k => CS(k).single ? k.slice(1) : k;
const roundOf = c => CS(c).rounds.find(r => r.id===c) || CS(c).rounds[0], rl = c => `${CS(c).name} ${roundOf(c).t.replace('Nur ','')}`;
let COURSE = COURSES.hetzenhof, TEES = COURSE.tees;
/* Eigene Schlägergrafiken: id -> Bilddatei, z. B. {i7:'eisen/7.png'} */
const CLUB_ART = {};
/* id, Name, Form, üblicher Loft, Kurzname, wählbarer Loftbereich. Reihenfolge = Loft, das 7er liegt in der Mitte */
const CLUBS = [['d','Driver','w',10.5,'D',8,14],['w3','Holz 3','w',15,'3W',13,17],['w5','Holz 5','w',18,'5W',17,21],['h4','Hybrid 4','h',22,'4H',20,24],['h5','Hybrid 5','h',25,'5H',24,28],['i4','Eisen 4','i',23,'4',19,25],['i5','Eisen 5','i',26,'5',21,28],['i6','Eisen 6','i',29,'6',24,32],['i7','Eisen 7','i',33,'7',27,36],['i8','Eisen 8','i',37,'8',31,40],['i9','Eisen 9','i',42,'9',36,44],['pw','Pitching Wedge','i',46,'PW',41,48],['gw','Gap Wedge','i',50,'GW',47,52],['aw','Approach Wedge','i',52,'AW',48,54],['sw','Sandwedge','i',56,'SW',53,58],['lw','Lobwedge','i',60,'LW',57,64]];
const SETS = {half:['w3','i5','i7','i9','sw'],full:['d','w3','w5','h4','i5','i6','i7','i8','i9','pw','gw','sw']};
/* Weite relativ zum eigenen 7er, nach Loft (grobe Durchschnittskurve) */
const CURVE = [[8,1.58],[10.5,1.54],[15,1.42],[18,1.32],[22,1.25],[26,1.15],[29,1.08],[33,1],[37,.92],[42,.85],[46,.75],[50,.68],[52,.64],[56,.54],[60,.43],[64,.35]];
const curve = l => { for (let k=1;k<CURVE.length;k++) if (l<=CURVE[k][0]) { const [a,b] = [CURVE[k-1],CURVE[k]]; return a[1]+(b[1]-a[1])*Math.max(0,(l-a[0])/(b[0]-a[0])); } return .35; };
/* Was öffentlich über einzelne Bahnen zu finden ist, in eigenen Worten */
const ABOUT = {H:'Hügeliger Parklandplatz im Welzheimer Wald mit viel Auf und Ab.',A:'Ähnlich im Charakter wie Rechberg, mit viel Auf und Ab.',B:'Laut Spielern anspruchsvoller als A: Grüns mit Tücken, im Hangteil eng und schräg.',C:'Die längste Schleife. Gefragt sind Länge und Präzision.'};
const GM = 'Golfmagazin 2017', RV = 'Spielerbewertungen', SLOPE = ['Der Hang lässt das Fairway kippen, und es ist stellenweise sehr schmal. Plane ein, dass der Ball zur Talseite rollt.',RV+' 2014'];
const P3 = ['Bunker schützen das Grün. Die Fahne genau anspielen, kurz ist meist besser als seitlich.',RV+' 2024'];
const NOTES = {A1:[['Start direkt neben dem Clubhaus und eher harmlos. Gut zum Reinkommen.',GM]],A2:[['Der Ball muss über einen See, der bis ans Grün reicht. Nimm lieber einen Schläger mehr als einen zu wenig.',GM]],A4:[['Vom Herrenabschlag hast du einen weiten Blick ins Beutental.',GM]],
 B3:[SLOPE],B4:[SLOPE],B5:[SLOPE,['Gilt als die extremste Bahn der Schleife.',RV+' 2022']],B6:[SLOPE,['Von Gelb brauchst du etwa 150 m Carry. Schaffst du das nicht sicher, ist ein kürzerer Abschlag die bessere Wahl.',RV+' 2022']],B7:[SLOPE],
 H1:[['Kurzes Par 4, hier zählt Genauigkeit mehr als Länge.',RV+' 2024']],H2:[['Nach der 1 geht es steil bergauf auf ein Plateau, dort oben sind die Bahnen eher flach.',RV+' 2024']],H6:[P3],H8:[P3],H12:[P3],H16:[P3],H17:[['Richtig steil, dafür spektakulär. Plane den Höhenunterschied ein.',RV+' 2024']],H18:[['Wie die 17 sehr steil, ein schöner Abschluss.',RV+' 2024']],
 C5:[['Das bekannteste Loch der Anlage: langes Par 4, der Abschlag muss zwischen Bäume und Hang passen.','German Golf Guide']],C8:[['Steil bergab. See und Bunker schützen das Grün, dahinter ist Aus. Zu lang ist hier teuer.',GM]]};
const SHARE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v13" /> <path d="m16 6-4-4-4 4" /> <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" /></svg>', PIC = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2" ry="2" /> <circle cx="9" cy="9" r="2" /> <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" /></svg>';
const GEAR = '<svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915" /> <circle cx="12" cy="12" r="3" /></svg>';
const DIRS = ['N','NO','O','SO','S','SW','W','NW'], DIRL = ['Norden','Nordost','Osten','Südost','Süden','Südwest','Westen','Nordwest'];

const VER = '2026-12-26.4'; window.VERS = VER; /* muss zu version.json passen */
const EMBED = window.self !== window.top || /claude/.test(location.hostname);
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rad = Math.PI/180, r0 = Math.round, clamp = (v,a,b) => Math.max(a,Math.min(b,v));
const num = v => parseFloat(String(v).replace(',','.'));

/* ---------- Zustand ---------- */
const KEY = 'hetzenhof-caddie-1';
let S = {combo:'AB',tee:'g',i:0,players:[{name:'Ich',hcp:28}],sc:[{}],putts:{},inBag:null,lofts:{},own:{},i7:130,notes:{},started:0,flagH:2.13,pos:{},layer:'plan',planV:0,mapMode:'solo',setup:0,gps:true,autoBall:true,compass:true,mapUp:'hole',tr:{},friends:[],wind:null,tour:false,cal:{live:1,cam:1},stepLen:0.8,shots:{},hist:[]};
try { const o = JSON.parse(localStorage.getItem(KEY)); if (o) S = {...S,...o}; } catch {}
if (!S.inBag) { const old = {d:200,w3:185,w5:172,h4:162,i5:150,i6:140,i7:130,i8:120,i9:110,pw:98,gw:84,sw:70,lw:55}; S.inBag = [...SETS.half];
  if (S.bag) { S.inBag = CLUBS.map(c => c[0]).filter(k => S.bag[k]>0); if (S.bag.i7>0) S.i7 = S.bag.i7; for (const k in old) if (S.bag[k]>0 && S.bag[k]!==old[k] && k!=='i7') S.own[k] = S.bag[k]; delete S.bag; } }
const has = c => S.inBag.includes(c[0]), loft = c => S.lofts[c[0]] ?? c[3], C7 = CLUBS.find(c => c[0]==='i7');
/* Gemessene Weiten aus den GPS-Schlägen dieser und früherer Runden: von Ball zu Ball, mit dem Schläger, mit dem der Ball dort ankam. Gesamtweite, also mit Ausrollen. */
let myD = null, myK = ''; const myDist = () => { const key = S.hist.length+'|'+Object.values(S.tr).reduce((s,T) => s+(T.b?.length||0),0); if (myD && key===myK) return myD; myK = key; const o = {};
  const add = tr => { for (const T of Object.values(tr||{})) for (let i = 1; i<(T.b||[]).length; i++) { const c = T.b[i].c, d = dist(T.b[i-1].p,T.b[i].p); if (!c || c==='pt' || d<25 || d>330) continue; (o[c] ||= []).push(d); } };
  add(S.tr); for (const x of S.hist) add(x.d?.tr);
  myD = Object.fromEntries(Object.entries(o).map(([k,v]) => { const s = [...v].sort((a,b) => a-b), q = f => s[Math.min(s.length-1,Math.floor(f*(s.length-1)))]; return [k,{n:s.length,med:Math.round(q(.5)),lo:Math.round(q(.2)),hi:Math.round(q(.8))}]; })); return myD; };
const measured = k => { if (S.useMy===false) return null; const m = myDist()[k]; return m && m.n>=5 ? m.med : null; };
const carry = c => S.own[c[0]] ?? measured(c[0]) ?? (c[0]==='i7' ? S.i7 : Math.round(S.i7*curve(loft(c))/curve(loft(C7)))), deg = v => String(v).replace('.',',')+'°';
if (!S.planV) { S.layer = 'plan'; S.planV = 1; delete S.osm; }
if (!S.natV) { if (S.layer==='plan') S.layer = 'nat'; S.natV = 1; }
S.tr ||= {}; S.friends ||= []; document.documentElement.classList.toggle('sun',!!S.sun);
const sync = () => { COURSE = CS(S.combo); TEES = COURSE.tees; if (!TEES[S.tee]) S.tee = 'g'; }; sync();
const save = () => { sync(); S.last = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
let gps = null, gpsOn = false, watch = null, plan = {}, target = null, meas = null, setMode = null, heading = null, pitch = null, view = 'map', photo = {};
const dlg = $('dlg'); let toastT; const toast = t => { $('toast').textContent = t; $('toast').style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => $('toast').style.display = 'none', 3200); };

/* ---------- Geometrie ---------- */
const dist = (a,b) => { const p=(b[1]-a[1])*rad, l=(b[0]-a[0])*rad, h=Math.sin(p/2)**2+Math.cos(a[1]*rad)*Math.cos(b[1]*rad)*Math.sin(l/2)**2; return 12742000*Math.asin(Math.sqrt(h)); };
const bear = (a,b) => { const l=(b[0]-a[0])*rad, y=Math.sin(l)*Math.cos(b[1]*rad), x=Math.cos(a[1]*rad)*Math.sin(b[1]*rad)-Math.sin(a[1]*rad)*Math.cos(b[1]*rad)*Math.cos(l); return (Math.atan2(y,x)/rad+360)%360; };
const dest = (a,m,br) => [a[0]+m*Math.sin(br*rad)/(111320*Math.cos(a[1]*rad)), a[1]+m*Math.cos(br*rad)/111320];
const mean = ps => [ps.reduce((s,p)=>s+p[0],0)/ps.length, ps.reduce((s,p)=>s+p[1],0)/ps.length];

/* Punkt auf der Linie, von dem aus noch m Meter bis zum Ende bleiben */
const along = (l,m) => { for (let i=l.length-1;i>0;i--) { const d = dist(l[i],l[i-1]); if (m<=d) { const f = m/d; return [l[i][0]+(l[i-1][0]-l[i][0])*f,l[i][1]+(l[i-1][1]-l[i][1])*f]; } m -= d; } return l[0]; };
/* ---------- Loch und Lage ---------- */
/* Schwierigkeit innerhalb der gespielten Runde: bei zwei Hetzenhof-Schleifen zählt die zweite eins höher, dann wird neu durchnummeriert */
const order = () => { const C = CS(S.combo), o = roundOf(S.combo).parts.flatMap(([L,ns],k) => ns.map(n => { const P = C.loops[L]; return {L,n,key:L+(n+1),par:P.par[n],b:P.si[n]+(C.single?0:k),len:(P.len[S.tee]||P.len.g)[n]}; })), s = o.map(x => x.b).sort((a,b) => a-b); for (const x of o) x.si = s.indexOf(x.b)+1; return o; };
const chunks = (o,c = S.combo) => { const R = roundOf(c), C = CS(c); return R.parts.length>1 ? R.parts.map(([L],k) => [`${L} ${C.loops[L].name}`,k*9]) : o.length>9 ? [['Loch 1–9',0],['Loch 10–18',9]] : [[C.single?R.t:`${R.parts[0][0]} ${C.loops[R.parts[0][0]].name}`,0]]; };
const nearC = () => { if (!G.raw || G.raw.a>500) return null; const b = Object.values(COURSES).map(c => [dist(G.raw.p,[c.lon,c.lat]),c]).sort((x,y) => x[0]-y[0])[0]; return b[0]<3000 ? b[1] : null; };
const hole = () => order()[S.i] || order()[0];
const spot = (h = hole()) => { const o = PL.holes[h.key], m = S.pos[h.key] || {}; return {g:m.g||o.g,t:m.t||o.t[S.tee],poly:m.g?null:o.poly,line:o.line}; };
const gpsLive = () => gpsOn && gps && gps.a <= 150 && dist(gps.p,[COURSE.lon,COURSE.lat]) < 3000;
const player = () => {
  if (gpsLive()) return gps.p;
  const h = hole(), s = spot(h); if (plan[h.key]) return plan[h.key];
  
  return s.t || (s.g ? dest(s.g,h.len,180) : null);
};
const dens = poly => poly.flatMap((p,k) => { const q = poly[(k+1)%poly.length]; return [0,.25,.5,.75].map(f => [p[0]+(q[0]-p[0])*f, p[1]+(q[1]-p[1])*f]); });
const ranges = () => { const p = player(), s = spot(); if (!p||!s.g) return null; const r = {mid:dist(p,s.g)}; if (s.poly) { const d = dens(s.poly).map(q => dist(p,q)); r.front = Math.min(...d); r.back = Math.max(...d); } return r; };

/* ---------- Geländehöhe (Terrarium-Kacheln) ---------- */
const DEMURL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', demT = {};
const elev = p => {
  if (EMBED || !p) return null;
  const z=14, n=2**z, X=(p[0]+180)/360*n, Y=(1-Math.asinh(Math.tan(p[1]*rad))/Math.PI)/2*n, x=Math.floor(X), y=Math.floor(Y), k=x+'/'+y;
  if (!(k in demT)) { demT[k]=null; const im = new Image(); im.crossOrigin='anonymous'; im.onload=()=>{ const c=document.createElement('canvas'); c.width=c.height=256; const g=c.getContext('2d'); g.drawImage(im,0,0); try { demT[k]=g.getImageData(0,0,256,256).data; draw(); } catch {} }; im.src=DEMURL.replace('{z}',z).replace('{x}',x).replace('{y}',y); }
  const d = demT[k]; if (!d) return null;
  const fx=clamp((X-x)*256-.5,0,254.99), fy=clamp((Y-y)*256-.5,0,254.99), ix=Math.floor(fx), iy=Math.floor(fy), v=(a,b)=>{const j=(b*256+a)*4; return d[j]*256+d[j+1]+d[j+2]/256-32768;}, u=fx-ix, w=fy-iy;
  return (v(ix,iy)*(1-u)+v(ix+1,iy)*u)*(1-w)+(v(ix,iy+1)*(1-u)+v(ix+1,iy+1)*u)*w;
};

/* ---------- Berechnung "spielt wie" ---------- */
const aim = () => {
  const p = player(), s = spot(), h = hole();
  if (meas && (meas.key !== h.key || Date.now()-meas.t > 9e5 || (p && meas.p && dist(p,meas.p) > 12))) meas = null;
  const to = target || s.g, br = p && to ? bear(p,to) : 0;
  let dh = null; if (p && to) { const a = elev(p), b = elev(to); if (a!=null && b!=null) dh = b-a; }
  if (target && p) return {d:dist(p,target),br,dh,src:'zum Ziel'};
  if (meas) return {d:meas.d,br,dh:meas.dh ?? dh,src:'per Foto',s:meas.s};
  if (!p || !s.g) return null;
  return {d:dist(p,s.g),br,dh,src:gpsLive() ? 'per GPS' : 'ab Marker'};
};
const calc = () => {
  const a = aim(); if (!a) return null;
  const w = S.wind, r = {...a,wind:0,temp:0,h:0,side:0};
  if (!S.tour) {
    if (w && w.s != null) { const k = (w.d-a.br)*rad, head = w.s*Math.cos(k)*.621, cross = w.s*Math.sin(k)*.621; r.head = w.s*Math.cos(k); r.wind = a.d*head*(head>0?.01:.005); r.side = a.d*cross*.0065; }
    if (w && w.t != null) r.temp = a.d*(20-w.t)*.0018;
    if (a.dh != null) r.h = a.dh;
  }
  r.eff = Math.max(1,a.d+r.wind+r.temp+r.h);
  const bag = CLUBS.filter(has).sort((x,y) => carry(y)-carry(x));
  if (!S.tour && bag.length) { r.club = bag.reduce((x,y) => Math.abs(carry(y)-r.eff) < Math.abs(carry(x)-r.eff) ? y : x); r.gap = carry(r.club)-r.eff; r.max = r.club===bag[0]; r.min = r.club===bag.at(-1); }
  return r;
};
const clubNote = r => { const g = r0(Math.abs(r.gap)); if (g < 3) return 'Voller Schlag, passt genau'; if (r.gap < 0) return r.max && g>9 ? `Es bleiben etwa ${g} m` : `${g} m zu kurz, etwas mehr Schwung`; return r.min && g>9 ? `Teilschwung, etwa ${r0(r.eff/carry(r.club)*100)} %` : `${g} m zu lang, kürzer greifen`; };

/* ---------- Schlägergrafik ---------- */
const clubSvg = c => {
  if (CLUB_ART[c[0]]) return `<img src="${CLUB_ART[c[0]]}" alt="">`;
  const id = 'g'+c[0]+Math.random().toString(36).slice(2,6), defs = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f8f6"/><stop offset=".55" stop-color="#b4c3bd"/><stop offset="1" stop-color="#7c8f87"/></linearGradient></defs>`;
  const shaft = `<path d="M76 66L95 0" stroke="#71837b" stroke-width="3.4"/><path d="M75 70L81 47" stroke="#93a59d" stroke-width="7.5"/>`;
  if (c[2]==='i') { const h = 22+(loft(c)-26)*.62, t = 84-h; let gr=''; for (let y=78; y>t+12; y-=4.6) gr += `<path d="M${30-(78-y)*.1} ${y}L${64} ${y}"/>`;
    return `<svg viewBox="0 0 100 100" aria-hidden="true">${defs}${shaft}<path d="M79 68Q80 84 70 88Q44 94 20 87Q9 82 10 ${t+9}Q12 ${t-3} 24 ${t}L66 ${Math.max(66,t+12)}Q74 69 79 68Z" fill="url(#${id})" stroke="#5c6f67"/><path d="M70 88Q44 94 20 87Q14 84 12 79Q40 87 74 84Z" fill="#5c6f67" opacity=".55"/><g stroke="#5c6f67" stroke-width="1.3">${gr}</g></svg>`; }
  const big = c[2]==='w' ? (c[0]==='d'?1:.82) : .7, x=78-68*big, y=90-44*big;
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${shaft}<path d="M80 69Q81 88 62 90H${x+14}Q${x} 88 ${x} ${y+24*big}Q${x+4} ${y} ${x+34*big} ${y}Q68 ${y+4} 80 69Z" fill="#386b59" stroke="#a9c8b8"/><path d="M${x+6} ${y+26*big}Q${x+10} ${y+9*big} ${x+32*big} ${y+7*big}" stroke="#86a99a" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M${x+14} 90H62Q74 89 78 81Q50 84 ${x+3} 79Q${x+5} 88 ${x+14} 90Z" fill="#ff4b26"/></svg>`;
};
const rose = (ref, br, big) => {
  const w = S.wind, t = big ? ['N','O','S','W'].map((d,k) => { const a=(k*90-ref)*rad; return `<text x="${50+39*Math.sin(a)}" y="${50-39*Math.cos(a)+4.5}" font-size="13">${d}</text>`; }).join('') : (() => { const a=-ref*rad; return `<text x="${50+39*Math.sin(a)}" y="${50-39*Math.cos(a)+5}" font-size="15">N</text>`; })();
  const arrow = w && w.s != null ? `<g transform="rotate(${w.d-ref} 50 50)"><path d="M50 ${big?20:14}L61 ${big?6:0}L50 5L39 ${big?6:0}Z" transform="translate(0 ${big?9:8})" fill="#ff4b26"/><path d="M50 78v8" stroke="#ff4b26" stroke-width="4"/></g>` : '';
  const flag = big && br != null ? `<g transform="rotate(${br-ref} 50 50)"><path d="M50 2v13" stroke="#f1d58a" stroke-width="4" stroke-linecap="round"/></g>` : '';
  return `<svg viewBox="0 0 100 100" font-family="BC,sans-serif" font-weight="700" text-anchor="middle" fill="#f2f7f1" aria-hidden="true">${big?'<circle cx="50" cy="50" r="50" fill="#0f3328"/>':''}<circle cx="50" cy="50" r="47" fill="none" stroke="#2f6351" stroke-width="2"/>${t}${flag}${arrow}<text x="50" y="${57}" font-size="30">${w && w.s!=null ? r0(w.s) : '–'}</text><text x="50" y="69" font-size="12" fill="#a9c8b8">km/h</text></svg>`;
};

/* Kleiner Kompass auf der Karte: alles liegt in Himmelsrichtungen fest, gedreht wird nur die Scheibe. So bleibt der Wind stehen, wenn du dich drehst. */
const north = () => heading ?? (mapReady ? map.getBearing() : 0); let wSig = '';
const windDraw = br => { const w = S.wind, sig = [w?.s==null?'':r0(w.s),w?.d,br==null?'':r0(br),S.mapUp,heading==null].join(); if (sig!==wSig) { wSig = sig;
  $('wind').innerHTML = `<svg viewBox="0 0 100 100" font-family="BC,sans-serif" font-weight="700" text-anchor="middle" fill="#f2f7f1" aria-hidden="true"><circle cx="50" cy="50" r="47" fill="none" stroke="${S.mapUp==='north'?'#ffe04a':'#2f6351'}" stroke-width="2.5"/><g id="wRose"><text id="wN" x="50" y="17" font-size="15">N</text>${br!=null?`<path d="M50 3v12" transform="rotate(${br} 50 50)" stroke="#ffe04a" stroke-width="4.5" stroke-linecap="round"/>`:''}${w&&w.s!=null?`<g transform="rotate(${w.d} 50 50)"><path d="M50 30L61 10L50 15L39 10Z" fill="#ff4b26"/></g>`:''}</g><text x="50" y="59" font-size="29">${w&&w.s!=null?r0(w.s):'–'}</text><text x="50" y="71" font-size="12" fill="#a9c8b8">km/h</text></svg>`; } turn(); };
const turn = () => { const g = $('wRose'); if (!g) return; const n = north(); g.setAttribute('transform',`rotate(${(-n).toFixed(1)} 50 50)`); $('wN').setAttribute('transform',`rotate(${n.toFixed(1)} 50 12)`); };

/* ---------- Karte ---------- */
let map, mapReady = false, mk = {}, d3 = false, tilesOk = false, lastFit = '';
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const LGL = 'https://owsproxy.lgl-bw.de/owsproxy/ows/WMS_LGL-BW_ATKIS_DOP_20_C?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=IMAGES_DOP_20_RGB&STYLES=&SRS=EPSG:3857&FORMAT=image/jpeg&WIDTH=512&HEIGHT=512&BBOX={bbox-epsg-3857}';
const mkEl = (cls,html='') => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; return e; };
/* Plan-Stil: Rough gepunktet, Fairway schraffiert, Grün und Abschlag frei, Bunker voll, Wasser liniert, Bäume als Kreise */
const CR = '#f3ecd6', INK = '#17392d', LAKE = '#0a241a', WAY = '#c9ab78', IDL = '#ffe04a', OUT = '#143127';
const pat = (n,f) => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); f(g,n); return g.getImageData(0,0,n,n); };
const PATS = {
  dots: pat(32,(g,n) => { g.fillStyle = CR+'80'; for (const [x,y] of [[8,8],[24,24]]) { g.beginPath(); g.arc(x,y,2.5,0,7); g.fill(); } }),
  /* Natur-Look: Mähstreifen auf dem Fairway, feine Körnung im Rough */
  mow: pat(48,(g,n) => { g.fillStyle = '#4d9a55'; g.fillRect(0,0,n,n); g.fillStyle = 'rgba(255,255,255,.075)'; for (const o of [-48,0,48]) { g.beginPath(); g.moveTo(o,n); g.lineTo(o+n/2,n); g.lineTo(o+n+n/2,0); g.lineTo(o+n,0); g.fill(); } }),
  grain: pat(64,(g,n) => { let s = 7; const rnd = () => (s = (s*16807)%2147483647)/2147483647; for (let k = 0; k<90; k++) { g.fillStyle = rnd()<.5 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.09)'; g.beginPath(); g.arc(rnd()*n,rnd()*n,.8+rnd()*1.4,0,7); g.fill(); } }),
  hatch: pat(32,(g,n) => { g.strokeStyle = CR+'a8'; g.lineWidth = 2.6; for (const o of [-16,0,16,32]) { g.beginPath(); g.moveTo(o-4,n+4); g.lineTo(o+n+4,-4); g.stroke(); } })};
const feat = (geo,p={}) => ({type:'Feature',properties:p,geometry:geo}), fc = f => ({type:'FeatureCollection',features:f}), shut = c => [...c,c[0]];
const planData = () => fc([...PL.cs.map(p => feat({type:'Polygon',coordinates:p.map(shut)},{k:'course'})), ...['fw','gr','te','bu','wa','wo','bl','ra'].flatMap(k => PL[k].map(c => feat({type:'Polygon',coordinates:[shut(c)]},{k}))), ...['rd','pa','st'].flatMap(k => PL[k].map(c => feat({type:'LineString',coordinates:c},{k}))), ...PL.tr.map(t => feat({type:'Point',coordinates:[t[0],t[1]]},{k:'tr',r:t[2]}))]);
let planIds = [], natIds = [];
/* Sonnenmodus: alle Linien der Karte gut halb so dick wieder dazu, damit man sie in praller Sonne noch sieht */
const lw0 = {}; const sunMap = () => { if (!map || !mapReady) return; const k = S.sun ? 1.7 : 1, sc = v => typeof v==='number' ? v*k : Array.isArray(v) && v[0]==='interpolate' ? v.map((x,i) => i>3 && i%2===0 && typeof x==='number' ? x*k : x) : v;
  for (const l of map.getStyle().layers) if (l.type==='line') { if (!(l.id in lw0)) lw0[l.id] = map.getPaintProperty(l.id,'line-width') ?? 1; map.setPaintProperty(l.id,'line-width',sc(lw0[l.id])); } };
const initMap = () => {
  if (!window.maplibregl) return;
  const K = k => ['==',['get','k'],k], mpp = 156543.03*Math.cos(COURSE.lat*rad)/2, /* MapLibre: 512er-Kacheln */ px = z => ['*',['get','r'],2**z/mpp], wd = (a,b) => ['interpolate',['exponential',2],['zoom'],14,a,19,b]; /* Sonnenmodus macht die Linien dicker, siehe sunMap */
  const src = {geo:{type:'geojson',data:fc([])},plan:{type:'geojson',data:planData(),maxzoom:18,tolerance:.1,attribution:'Platzdaten © OpenStreetMap'}}, lay = [{id:'bg',type:'background',paint:{'background-color':'#143127'}}], vis = k => ({visibility:S.layer===k?'visible':'none'});
  if (!EMBED) {
    src.esri = {type:'raster',tiles:[ESRI],tileSize:256,maxzoom:19,attribution:'Luftbild © Esri, Maxar'};
    src.lgl = {type:'raster',tiles:[LGL],tileSize:512,minzoom:12,maxzoom:20,attribution:'Luftbild © LGL, www.lgl-bw.de, dl-de/by-2-0'};
    src.dem = {type:'raster-dem',tiles:[DEMURL],tileSize:256,maxzoom:14,encoding:'terrarium',attribution:'Gelände: Mapzen/AWS'};
  }
  const F = (id,k,paint) => ({id,type:'fill',source:'plan',filter:K(k),paint}), LN = (id,k,paint) => ({id,type:'line',source:'plan',filter:K(k),layout:{'line-join':'round','line-cap':paint['line-dasharray']?'butt':'round'},paint});
  const plan = [F('p-course','course',{'fill-color':'#1f4b39'}),F('p-rough','course',{'fill-pattern':'dots'}),F('p-wood','wo',{'fill-color':'#1a4030'}),
   LN('p-stream','st',{'line-color':LAKE,'line-width':wd(1.4,9)}),LN('p-road0','rd',{'line-color':'#0d211a','line-width':wd(3.4,34)}),LN('p-road','rd',{'line-color':'#8d9a8c','line-width':wd(2.2,28)}),LN('p-path0','pa',{'line-color':'#0d211a','line-width':wd(2.6,17)}),LN('p-path','pa',{'line-color':WAY,'line-width':wd(1.3,12)}),
   LN('p-range','ra',{'line-color':CR,'line-width':1.4,'line-opacity':.7,'line-dasharray':[5,4]}),
   F('p-water','wa',{'fill-color':LAKE}),LN('p-waterl','wa',{'line-color':'#4f7f69','line-width':wd(.9,2.4)}),
   F('p-fw','fw',{'fill-color':'#2f6a4c'}),F('p-hatch','fw',{'fill-pattern':'hatch'}),LN('p-fwl','fw',{'line-color':CR,'line-width':wd(1,3)}),
   F('p-bu','bu',{'fill-color':CR}),F('p-gr','gr',{'fill-color':'#8fce86'}),LN('p-grl','gr',{'line-color':'#fff','line-width':wd(1.4,4)}),
   F('p-te','te',{'fill-color':'#2f6a4c'}),LN('p-tel','te',{'line-color':CR,'line-width':wd(1,2.6)}),F('p-bl','bl',{'fill-color':'#b9c7b4'}),
   {id:'p-tree',type:'circle',source:'plan',filter:K('tr'),paint:{'circle-radius':['interpolate',['exponential',2],['zoom'],13,px(13),20,px(20)],'circle-color':'#2b6647','circle-opacity':.92,'circle-stroke-color':CR,'circle-stroke-opacity':.8,'circle-stroke-width':wd(.4,1.6),'circle-pitch-alignment':'map'}},
   LN('p-edge','course',{'line-color':CR,'line-width':wd(1.4,3)})];
  const T = (id,paint) => ({id,type:'circle',source:'plan',filter:K('tr'),paint:{'circle-pitch-alignment':'map',...paint}}), tr = f => ['interpolate',['exponential',2],['zoom'],13,['*',f,px(13)],20,['*',f,px(20)]];
  const nat = [F('n-course','course',{'fill-color':'#2f6a44'}),F('n-grain','course',{'fill-pattern':'grain'}),F('n-wood','wo',{'fill-color':'#21502f'}),
   LN('n-stream','st',{'line-color':'#173f45','line-width':wd(1.4,9)}),LN('n-road0','rd',{'line-color':'#1d3a2b','line-width':wd(3.4,34)}),LN('n-road','rd',{'line-color':'#a9ad9c','line-width':wd(2.2,28)}),LN('n-path0','pa',{'line-color':'#1d3a2b','line-width':wd(2.6,17)}),LN('n-path','pa',{'line-color':'#d8c193','line-width':wd(1.3,12)}),
   LN('n-range','ra',{'line-color':CR,'line-width':1.4,'line-opacity':.6,'line-dasharray':[5,4]}),
   F('n-water','wa',{'fill-color':'#16404a'}),LN('n-waterg','wa',{'line-color':'#3f7f86','line-width':wd(2,10),'line-blur':wd(1.5,8),'line-opacity':.8}),LN('n-waterl','wa',{'line-color':'#9cc9c2','line-width':wd(.6,1.6),'line-opacity':.8}),
   LN('n-fws','fw',{'line-color':'#173a26','line-width':wd(2,10),'line-blur':wd(2,9),'line-opacity':.5}),F('n-fw','fw',{'fill-pattern':'mow'}),LN('n-fwl','fw',{'line-color':'#3c8546','line-width':wd(1,4),'line-blur':wd(.5,2)}),
   F('n-te','te',{'fill-color':'#5aa862'}),LN('n-tel','te',{'line-color':'#3c8546','line-width':wd(.8,2.4)}),
   LN('n-grc','gr',{'line-color':'#62b35e','line-width':wd(3,16)}),F('n-gr','gr',{'fill-color':'#8fd583'}),LN('n-grg','gr',{'line-color':'#b8ecaa','line-width':wd(1.5,9),'line-blur':wd(1.5,8),'line-opacity':.85}),LN('n-grl','gr',{'line-color':'#fff','line-width':wd(.6,2),'line-opacity':.6}),
   LN('n-bus','bu',{'line-color':'#173a26','line-width':wd(1.5,6),'line-blur':wd(1,4),'line-opacity':.55}),F('n-bu','bu',{'fill-color':'#f2e4bb'}),LN('n-bul','bu',{'line-color':'#cdb47c','line-width':wd(1,4),'line-blur':wd(.8,3)}),
   F('n-bl','bl',{'fill-color':'#d5dbd2'}),
   T('n-trs',{'circle-radius':tr(1.05),'circle-color':'#06170e','circle-opacity':.5,'circle-blur':.45,'circle-translate':[3,4],'circle-translate-anchor':'viewport'}),
   T('n-tr',{'circle-radius':tr(1),'circle-color':'#2c6436','circle-blur':.12}),
   T('n-trh',{'circle-radius':tr(.58),'circle-color':'#5c9a4f','circle-opacity':.75,'circle-blur':.6,'circle-translate':[-2,-2.5],'circle-translate-anchor':'viewport'}),
   LN('n-edge','course',{'line-color':'#173a26','line-width':wd(1,3),'line-opacity':.7})];
  natIds = nat.map(l => l.id); for (const l of nat) l.layout = {...l.layout,...vis('nat')};
  planIds = plan.map(l => l.id); src.mask = {type:'geojson',data:fc([])}; for (const l of plan) l.layout = {...l.layout,...vis('plan')};
  if (!EMBED) lay.push({id:'esri',type:'raster',source:'esri',layout:{visibility:S.layer==='plan'||S.layer==='nat'?'none':'visible'}},{id:'lgl',type:'raster',source:'lgl',layout:vis('lgl')},
    {...F('s-bu','bu',{'fill-color':'#f1d58a','fill-opacity':.45}),layout:{visibility:S.layer==='plan'||S.layer==='nat'?'none':'visible'}},{...LN('s-gr','gr',{'line-color':'#d9ffcf','line-width':2}),layout:{visibility:S.layer==='plan'||S.layer==='nat'?'none':'visible'}});
  lay.push(...plan,...nat,{id:'mask',type:'fill',source:'mask',filter:K('m'),paint:{'fill-color':OUT,'fill-opacity':1,'fill-antialias':false}},{id:'cor',type:'line',source:'mask',filter:K('c'),layout:{'line-join':'round'},paint:{'line-color':CR,'line-width':1.6,'line-opacity':.75}},{id:'rt',type:'line',source:'geo',filter:K('rt'),paint:{'line-color':IDL,'line-width':2.4,'line-dasharray':[2.5,2]}},{id:'ip',type:'circle',source:'geo',filter:K('ip'),paint:{'circle-radius':9,'circle-color':IDL,'circle-opacity':.25,'circle-stroke-color':IDL,'circle-stroke-width':2.4}},{id:'ri',type:'line',source:'geo',filter:K('ri'),paint:{'line-color':'#fff','line-width':1.6,'line-opacity':.8,'line-dasharray':[3,3]}},
   {id:'li0',type:'line',source:'geo',filter:K('li'),layout:{'line-cap':'round'},paint:{'line-color':INK,'line-width':7,'line-opacity':.75}},{id:'li',type:'line',source:'geo',filter:K('li'),layout:{'line-cap':'round'},paint:{'line-color':'#fff','line-width':3.2}},
   {id:'sh',type:'line',source:'geo',filter:K('sh'),layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#ff4b26','line-width':3.5}},{id:'sp',type:'circle',source:'geo',filter:K('sp'),paint:{'circle-radius':6,'circle-color':'#fff','circle-stroke-color':'#ff4b26','circle-stroke-width':3}});
  try { map = new maplibregl.Map({container:'map',style:{version:8,sources:src,layers:lay},center:[COURSE.lon,COURSE.lat],zoom:15,maxZoom:20.5,maxPitch:75,attributionControl:false}); }
  catch { $('map').textContent = ''; return; }
  /* Fläche kann sich nach dem Start noch ändern (Schrift, Leiste, Drehen) */
  let sz = ''; const mapRo = new ResizeObserver(() => { const c = $('map'), n = c.clientWidth+'x'+c.clientHeight; if (!c.clientWidth || n===sz) return; sz = n; map.resize(); if (mapReady) fit(true); }); mapRo.observe($('map')); setTimeout(() => { sz = ''; map.resize(); if (view==='map') fit(true); },900);
  mk.p = new maplibregl.Marker({element:mkEl('mk'),draggable:true}); mk.g = new maplibregl.Marker({element:mkEl('mk flag','<svg viewBox="0 0 30 44" width="30" height="44"><path d="M8 43V3" stroke="#fff" stroke-width="3"/><path d="M9 3l19 8-19 8z" fill="#ff4b26"/></svg>'),anchor:'bottom-left',offset:[-8,0]});
  mk.t = new maplibregl.Marker({element:mkEl('mk tgt'),draggable:true}); mk.l1 = new maplibregl.Marker({element:mkEl('lbl')}); mk.l2 = new maplibregl.Marker({element:mkEl('lbl')}); mk.ri = [0,1,2,3].map(() => new maplibregl.Marker({element:mkEl('lbl')}));
  map.on('rotate', () => { if (heading==null) turn(); }); for (const t of ['pointerdown','touchstart']) $('map').addEventListener(t, () => fingers = Date.now()+1e9,true); for (const t of ['pointerup','pointercancel','touchend','touchcancel']) addEventListener(t, () => { if (fingers>Date.now()) fingers = Date.now()+1200; },true);
  map.on('pitchend', e => { if (!e.originalEvent || EMBED) return; const p = map.getPitch(); if (p>=30 && !d3) { d3 = true; map.setTerrain({source:'dem',exaggeration:1.2}); map.once('idle',() => { if (d3) fit(true); }); } else if (p<12 && d3) flat(); });
  mk.p.on('drag', () => { if (!gpsLive()) { const l = mk.p.getLngLat(); plan[hole().key] = [l.lng,l.lat]; draw(); } });
  mk.t.on('drag', () => { const l = mk.t.getLngLat(); target = [l.lng,l.lat]; draw(); });
  map.on('style.load', () => { for (const k in PATS) if (!map.hasImage(k)) map.addImage(k,PATS[k],{pixelRatio:2}); mapReady = true; sunMap(); badges(); mask(); draw(); fit(true); });
  map.on('data', e => { if (!tilesOk && e.tile && (e.sourceId==='esri'||e.sourceId==='lgl')) { tilesOk = true; draw(); } });
  let errN = 0; map.on('error', e => { if (S.layer==='lgl' && e.sourceId==='lgl' && ++errN===6) { toast('LGL-Luftbild lädt nicht, ich nehme Esri'); setLayer('esri'); } });
  map.on('click', e => { const p = [e.lngLat.lng,e.lngLat.lat], h = hole();
    if (setMode) { S.pos[h.key] = {...S.pos[h.key],[setMode]:p}; toast(setMode==='g'?`Grün für ${nm(h.key)} gespeichert`:`Abschlag für ${nm(h.key)} gespeichert`); setMode = null; save(); draw(); fit(true); return; }
    if (over) return; target = target && map.project(target).dist(e.point) < 34 ? null : p; draw(); });
};
const flat = () => { if (d3) { d3 = false; map.stop(); map.setTerrain(null); } };
const setLayer = l => { S.layer = l; save(); if (!mapReady) return; const v = (id,on) => map.getLayer(id) && map.setLayoutProperty(id,'visibility',on?'visible':'none'); for (const id of planIds) v(id,l==='plan'); for (const id of natIds) v(id,l==='nat'); for (const id of ['esri','s-bu','s-gr']) v(id,l!=='plan'&&l!=='nat'); v('lgl',l==='lgl'); };
/* Ansicht: solo = nur diese Bahn, blur = Rest unscharf, all = ganzer Platz. Die Maske deckt alles außerhalb der Bahn ab. */
let blurEl = null; const mode = () => over ? 'all' : S.mapMode;
const mask = () => { if (!mapReady) return; const c = PL.holes[hole().key].c, m = mode(), far = [[9.3,48.5],[10.1,48.5],[10.1,49.05],[9.3,49.05],[9.3,48.5]];
  map.getSource('mask').setData(fc(m==='all' ? [] : [feat({type:'Polygon',coordinates:[far,shut(c)]},{k:'m'}),feat({type:'LineString',coordinates:shut(c)},{k:'c'})])); map.setPaintProperty('mask','fill-opacity',m==='solo'?1:.45);
  if (!blurEl) { blurEl = mkEl('blur'); map.getCanvasContainer().insertBefore(blurEl,map.getCanvas().nextSibling); map.on('move',clipBlur); map.on('resize',clipBlur); } blurEl.style.display = m==='blur'?'block':'none'; $('v-map').dataset.mode = m; clipBlur(); };
const clipBlur = () => { if (mode()!=='blur' || !blurEl) return; const p = PL.holes[hole().key].c.map(q => { const z = map.project(q); return z.x.toFixed(1)+' '+z.y.toFixed(1); }).join('L'), v = `path(evenodd,"M-9 -9H3000V4000H-9ZM${p}Z")`; blurEl.style.clipPath = v; blurEl.style.webkitClipPath = v; };
/* Lochnummern am Abschlag, antippen springt zum Loch */
let bad = {}; const badges = () => { const o = order(); for (const k in bad) bad[k].remove(); bad = {}; o.forEach((x,i) => { const e = mkEl('bdg',nm(x.key)); e.onclick = ev => { ev.stopPropagation(); over = false; go(i-S.i); fit(true); }; bad[x.key] = new maplibregl.Marker({element:e}).setLngLat(PL.holes[x.key].t[S.tee]).addTo(map); }); badKey = S.combo+S.tee; };
let over = false, badKey = '';
let fingers = 0;
/* Genordet: Bahn mittig und so groß, dass sie sich beim Drehen nicht aus dem Bild bewegt */
const TOPH = () => (document.querySelector('#v-map .top')?.getBoundingClientRect().bottom || 66);
const fitNorth = (p,g) => { const c = map.getContainer(), px = Math.min(c.clientWidth-56,c.clientHeight-250-TOPH()), D = Math.max(60,dist(p,g)*1.12); map.easeTo({center:[(p[0]+g[0])/2,(p[1]+g[1])/2],zoom:Math.min(19,Math.log2(px*78271.5*Math.cos(g[1]*rad)/D)),bearing:heading??0,pitch:d3?50:0,duration:500}); };
const fit = force => {
  if (!mapReady || view!=='map') return; if (over) { const P = order().flatMap(x => PL.holes[x.key].line), b = P.reduce((q,c) => q.extend(c),new maplibregl.LngLatBounds(P[0],P[0])), tall = map.getContainer().clientHeight > map.getContainer().clientWidth, w = (b.getEast()-b.getWest())*.66 > b.getNorth()-b.getSouth(); map.fitBounds(b,{bearing:tall&&w?90:0,pitch:0,padding:{top:TOPH()+20,bottom:24,left:26,right:26},duration:600}); lastFit = ''; return; }
  const p = player(), s = spot(), k = hole().key+S.tee+(gpsLive()?'g':'p'); if (!force && k===lastFit) return; lastFit = k;
  if (!s.g || !p || dist(p,s.g) > 1500) { map.easeTo({center:s.g||[COURSE.lon,COURSE.lat],zoom:s.g?17:15,bearing:0,pitch:d3?60:0,duration:500}); return; }
  if (S.mapUp==='north') return fitNorth(p,s.g);
  const b = new maplibregl.LngLatBounds(p,p).extend(s.g);
  map.fitBounds(b,{bearing:bear(p,s.g),pitch:d3?58:0,padding:{top:(d3?124:64)+TOPH(),bottom:150,left:64,right:20},maxZoom:19,duration:600});
};
/* Entfernung bis vor und über Bunker und Wasser auf der aktuellen Bahn, vom Spieler aus */
let hzM = [];
const hzDraw = () => { for (const m of hzM) m.remove(); hzM = []; if (!map || over || S.hzOff) return; const used = []; for (const z of hazards().filter(z => z.b>20).slice(0,6)) { const pt = map.project(z.c); if (used.some(u => Math.hypot(u.x-pt.x,u.y-pt.y)<34)) continue; used.push(pt); const e = mkEl('hzd '+z.k,`<i></i>${r0(z.f)}<small>${r0(z.b)}</small>`); e.title = `${z.t}: vorne ${r0(z.f)} m, hinten ${r0(z.b)} m`; hzM.push(new maplibregl.Marker({element:e}).setLngLat(z.c).addTo(map)); } };
const geoDraw = () => { hzDraw();
  if (!mapReady) return; const f = [], poly = (k,c) => f.push({type:'Feature',properties:{k},geometry:{type:'Polygon',coordinates:[[...c,c[0]]]}}), line = (k,c) => f.push({type:'Feature',properties:{k},geometry:{type:'LineString',coordinates:c}});
  const s = spot(), p = player(), put = (m,c,txt) => { if (!c) { m.remove(); return; } m.setLngLat(c).addTo(map); if (txt!=null) m.getElement().textContent = txt; };
  if (badKey !== S.combo+S.tee) badges(); for (const k in bad) bad[k].getElement().classList.toggle('cur',k===hole().key); $('v-map').classList.toggle('over',over); mask();
  { const T = S.tr[hole().key]; if (T && !over && T.b.length) { if (T.b.length>1) line('sh',T.b.map(x => x.p)); for (const x of T.b) f.push(feat({type:'Point',coordinates:x.p},{k:'sp'})); } }
  for (const x of over ? order() : [hole()]) if (!S.pos[x.key]) { const pts = ideal(x.key); line('rt',pts); if (!over) for (const c of pts.slice(1,-1)) f.push(feat({type:'Point',coordinates:c},{k:'ip'})); }
  let ringL = []; if (s.g && p && !over) { const D = dist(p,s.g), back = bear(s.g,p); for (const R of [50,100,150,200]) if (R < D-12 && !target) { line('ri',[...Array(17)].map((_,k) => dest(s.g,R,back-24+k*3))); ringL.push([dest(s.g,R,back-26),R]); } line('li',target ? [p,target,s.g] : [p,s.g]); }
  map.getSource('geo').setData({type:'FeatureCollection',features:f});
  mk.ri.forEach((m,k) => put(m,ringL[k]&&ringL[k][0],ringL[k]&&ringL[k][1]));
  put(mk.p,p); mk.p.setDraggable(!gpsLive()); put(mk.g,s.g); put(mk.t,target);
  if (target && p && s.g) { put(mk.l1,[(p[0]+target[0])/2,(p[1]+target[1])/2],r0(dist(p,target))+' m'); put(mk.l2,[(s.g[0]+target[0])/2,(s.g[1]+target[1])/2],r0(dist(s.g,target))+' m'); } else { put(mk.l1); put(mk.l2); }
};

/* ---------- Platzdaten (platz.js, aus OpenStreetMap) ---------- */
const dec = c => { let x=0,y=0; const o=[]; for (let i=0;i<c.length;i+=2) { x+=c[i]; y+=c[i+1]; o.push([9.66+x/1e6,48.76+y/1e6]); } return o; };
const PL = (() => { const o = {holes:{},tr:[]}; for (const k of ['fw','gr','te','bu','wa','wo','bl','ra','rd','pa','st']) o[k] = PLATZ[k].map(dec); o.cs = PLATZ.cs.map(p => p.map(dec)); for (let i=0;i<PLATZ.tr.length;i+=3) o.tr.push([9.66+PLATZ.tr[i]/1e6,48.76+PLATZ.tr[i+1]/1e6,PLATZ.tr[i+2]/10]);
  for (const k in PLATZ.ho) { const q = PLATZ.ho[k], line = dec(q.l), c = dec(q.c), fw = o.fw[q.f], poly = o.gr[q.g], g = mean(poly), t = {}; for (const c in CS(k).tees) t[c] = q.t[c] ? dec(q.t[c])[0] : along([...line.slice(0,-1),g],CS(k).loops[k[0]].len[c][hn(k)]); o.holes[k] = {t,g,poly,line,c,fw}; } return o; })();
const hazards = () => {
  const p = player(), s = spot(); if (!p||!s.g) return []; const br = bear(p,target||s.g), D = dist(p,s.g), out = [];
  for (const [k,t] of [['bu','Bunker'],['wa','Wasser']]) for (const c of PL[k]) { const a = dens(c).map(q => { const d = dist(p,q), w = (bear(p,q)-br)*rad; return [d*Math.cos(w),d*Math.sin(w),d]; }).filter(v => v[0]>5 && Math.abs(v[1])<32 && v[0]<D+30); if (a.length) { const x = mean(a.map(v=>[v[1],0]))[0]; out.push({t,k,f:Math.min(...a.map(v=>v[2])),b:Math.max(...a.map(v=>v[2])),s:x>7?'rechts':x<-7?'links':'in der Linie',c:[c.reduce((s,q) => s+q[0],0)/c.length,c.reduce((s,q) => s+q[1],0)/c.length]}); } }
  return out.sort((a,b) => a.f-b.f);
};

/* ---------- Ideallinie ---------- */
/* Landepunkte für Par-Golf: Par 4 bei 60 % des Wegs, Par 5 bei 44 % und 80 %, jeweils in die Fairwaymitte gerückt. Dazwischen fliegt der Ball gerade. */
const idC = {}, IDF = {3:[],4:[.6],5:[.44,.8]};
const prog = (pts,p) => { let L = 0, best = [1e9,0]; for (let i=1;i<pts.length;i++) { const a = pts[i-1], b = pts[i], d = dist(a,b), w = (bear(a,p)-bear(a,b))*rad, s = clamp(dist(a,p)*Math.cos(w),0,d), q = dest(a,s,bear(a,b)), e = dist(q,p); if (e<best[0]) best = [e,L+s]; L += d; } return best[1]; };
const total = pts => pts.slice(1).reduce((s,p,i) => s+dist(pts[i],p),0), at = (pts,m) => along(pts,Math.max(0,total(pts)-m));
const ideal = (key,tee = S.tee) => idC[key+tee] ||= (() => { const H = PL.holes[key], t = H.t[tee]||H.t.g, g = H.g, ln = [t,...H.line.slice(1,-1).filter(q => dist(q,g) < dist(t,g)-15),g], L = total(ln);
  const st = IDF[holeOf(key).par].map(f => { const q = at(ln,L*f), br = bear(at(ln,L*f-8),at(ln,L*f+8)), run = []; for (let x=-48;x<=48;x+=1.5) { if (inPoly(dest(q,x,br+90),H.fw)) { const z = run.at(-1); if (z && x-z[1]<2) z[1] = x; else run.push([x,x]); } } if (!run.length) return q; const z = run.reduce((a,b) => Math.abs(b[0]+b[1])<Math.abs(a[0]+a[1])?b:a); return dest(q,(z[0]+z[1])/2,br+90); }); return [t,...st,g]; })();
/* Abweichung eines Schlags: Winkel in Grad und Meter quer, + ist rechts. Ziel ist der angetippte Punkt, sonst die Ideallinie in Schlagweite. */
const dirOf = (key,tee,from,to,aimP) => { const pts = ideal(key,tee), d = dist(from,to), m = prog(pts,from)+d, aim = aimP || (m >= total(pts)-10 ? pts.at(-1) : at(pts,m)); if (dist(from,aim)<15 || d<15) return null; const ang = (bear(from,to)-bear(from,aim)+540)%360-180; return Math.abs(ang)>75 ? null : {ang,lat:d*Math.sin(ang*rad)}; };
const side = lat => Math.abs(lat)<3 ? 'genau auf der Linie' : `${r0(Math.abs(lat))} m ${lat>0?'rechts':'links'} der Linie`;

/* ---------- Anzeige ---------- */
const draw = () => {
  const h = hole(), R = ranges(), r = calc(), s = spot();
  $('holeBtn').innerHTML = `<b>${nm(h.key)}</b><span>Par ${h.par} · HCP ${h.si}<br>${h.len} m, ${TEES[S.tee]}</span>`;
  const far = R && R.mid > 1500;
  $('plate').innerHTML = meas ? `<small>Fahne per Foto</small><span class="n big">${r0(meas.d)}</span><small>± ${r0(meas.s)} m · GPS Mitte ${R&&!far?r0(R.mid):'–'}</small>` : `<small>Grünmitte</small><span class="n big">${!R?'–':far?(R.mid/1000).toFixed(R.mid>99500?0:1):r0(R.mid)}</span>${far?'<small>km bis zum Grün</small>':`<div class="fb n"><span><small>Anfang</small>${R&&R.front?r0(R.front):'–'}</span><span><small>Ende</small>${R&&R.back?r0(R.back):'–'}</span></div>`}<button class="gs ${gpsTxt()[0]}" data-a="gpsinfo">${gpsTxt()[1]}</button>`;
  windDraw(r ? r.br : null);
  const m = $('msg'); m.classList.toggle('on',!!setMode || (!s.g && !EMBED));
  m.innerHTML = setMode ? `Tippe auf die Karte: ${setMode==='g'?'Mitte vom Grün':'Abschlag'} ${nm(h.key)}.<div class="row"><button class="btn lt" data-a="cancel">Abbrechen</button></div>` : `Die Lage von Bahn ${nm(h.key)} fehlt noch. Markiere das Grün einmal, dann bleibt es gespeichert.<div class="row"><button class="btn" data-a="setg">Grün markieren</button><button class="btn lt" data-a="here">Ich stehe drauf</button></div>`;
  const rec = $('rec'); rec.style.display = m.classList.contains('on') ? 'none' : ''; ballDraw();
  if (!r || far) rec.innerHTML = `<span></span><span><b>${far?'Noch nicht am Platz':'Keine Entfernung'}</b><small>${far?'Planen geht ab dem Abschlag':'Grün markieren oder Fahne messen'}</small></span>`;
  else if (S.tour) rec.innerHTML = `<span class="club" style="height:70px">${clubSvg(C7)}</span><span><b>Turniermodus</b><small>Nur reine Entfernung, ${r.src}</small></span><span class="n">${r0(r.d)}<small>Meter</small></span>`;
  else rec.innerHTML = r.club ? `<span class="club" style="height:70px">${clubSvg(r.club)}</span><span><b>${r.club[1]}</b><small>${deg(loft(r.club))} · ${clubNote(r)}</small></span><span class="n">${r0(r.eff)}<small>spielt wie</small></span>` : `<span></span><span><b>Bag ist leer</b><small>Schläger auswählen</small></span>`;
  $('grBtn').hidden = S.tour || !hasGr(hole().key); if (!$('grBtn').hidden && $('grBtn').dataset.k!==hole().key+S.mapUp) { $('grBtn').dataset.k = hole().key+S.mapUp; requestAnimationFrame(() => drawGreen(hole().key,$('grMini'),true)); } geoDraw(); if (dlg.open && $('prof')) { const H = order().find(x => x.key===dlg.dataset.info); if (H) $('prof').innerHTML = profile(H); } if (view==='club') drawClub(r && !far ? r : null);
};
const sgn = v => (v>=0?'+':'−')+Math.abs(r0(v))+' m';
const drawClub = r => {
  $('hero').innerHTML = `<button class="gear hg" data-a="set" aria-label="Einstellungen">${GEAR}</button>`+(r && r.club ? `<div class="club">${clubSvg(r.club)}</div><h2>${r.club[1]}</h2><p class="sub">${clubNote(r)}${Math.abs(r.side)>=2?`. Ziel etwa ${r0(Math.abs(r.side))} m weiter ${r.side>0?'rechts':'links'}`:''}.</p>` : `<h2>${S.tour&&r?r0(r.d)+' m':'Schläger'}</h2><p class="sub">${S.tour?'Turniermodus: keine Empfehlung':'Miss die Fahne oder schalte GPS ein, dann kommt hier die Empfehlung.'}</p>`);
  const w = S.wind;
  $('calc').innerHTML = !r ? '<p class="mute">Noch keine Entfernung.</p>' : `<div><span>Entfernung ${r.src}</span><b>${r0(r.d)} m</b></div>` + (S.tour ? '' : `<div><span>${r.h>=0?'Bergauf':'Bergab'}${r.dh==null?' (Höhe unbekannt)':''}</span><b>${sgn(r.h)}</b></div><div><span>${r.head==null?'Wind (kein Wert)':r.head>1?'Gegenwind '+r0(r.head)+' km/h':r.head<-1?'Rückenwind '+r0(-r.head)+' km/h':'Wind von der Seite'}</span><b>${sgn(r.wind)}</b></div><div><span>Temperatur${w&&w.t!=null?' '+r0(w.t)+' °C':''}</span><b>${sgn(r.temp)}</b></div><div><span>Spielt wie</span><b>${r0(r.eff)} m</b></div>`);
  compDraw(r);
};
const compDraw = r => { $('comp').innerHTML = rose(heading ?? (r ? r.br : 0), r ? r.br : null, true);
  const w = S.wind; $('windTxt').innerHTML = (w && w.s!=null ? `<b>${r0(w.s)} km/h aus ${DIRL[r0(w.d/45)%8]}</b>${w.g?`, Böen bis ${r0(w.g)}`:''}.<br><span class="mute">${w.src==='demo'?'Beispielwert, hier ohne Wetterabruf':w.src==='hand'?'Von dir eingetragen':`Open-Meteo, Werte von ${w.from||'–'} Uhr, geprüft um ${new Date(w.at).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})}`}. ${heading==null?'Oben ist die Spielrichtung, bis der Kompass läuft.':'Oben ist deine Blickrichtung, der gelbe Strich zeigt zum Ziel.'}</span>` : 'Kein Windwert. Trag ihn unten ein oder lade das Wetter.'); };
const buildClub = () => {
  $('wD').innerHTML = DIRL.map((d,k) => `<option value="${k*45}">${d}</option>`).join('');
  $('bag').innerHTML = bagRows();
  if (S.wind && S.wind.s!=null) { $('wS').value = r0(S.wind.s); $('wD').value = (r0(S.wind.d/45)%8)*45; } 
};

/* ---------- Score ---------- */
const strokes = (h,si,n) => h>=0 ? Math.floor(h/n)+(si<=h%n?1:0) : (si>n+h?-1:0);
const stats = pi => { const o = order(), n = o.length, p = S.players[pi], t = {s:0,par:0,pts:0,n:0}; o.forEach(h => { const v = S.sc[pi]?.[h.key]; if (v) { t.s+=v; t.par+=h.par; t.n++; t.pts += Math.max(0,h.par+strokes(p.hcp,h.si,n)-v+2); } }); return t; };
const rel = v => v===0?'Par':(v>0?'+':'−')+Math.abs(v);
const drawScore = () => {
  const o = order(), h = hole(), N = o.length, hl = COURSE.single ? (N>9?['Out','In']:['Σ']) : [...S.combo].map(L => 'Σ '+L), ps = S.players, cls = d => d<=-2?'e':d===-1?'b':d===1?'o':d>1?'d':'';
  const row = (x,k) => `<tr class="${k===S.i?'cur':''}" data-i="${k}"><td><b>${nm(x.key)}</b></td><td>${x.par}</td><td>${x.si}</td><td>${x.len}</td>${ps.map((p,i) => { const v = S.sc[i]?.[x.key]; return `<td>${v?`<i class="${cls(v-x.par)}">${v}</i>`:'·'}</td>`; }).join('')}</tr>`;
  const sum = (l,a) => `<tr class="sum"><td>${l}</td><td>${a.reduce((s,x)=>s+x.par,0)}</td><td></td><td>${a.reduce((s,x)=>s+x.len,0)}</td>${ps.map((p,i) => `<td>${a.reduce((s,x)=>s+(S.sc[i]?.[x.key]||0),0)||'–'}</td>`).join('')}</tr>`;
  $('score').innerHTML = `<div class="row" style="justify-content:space-between;flex-wrap:nowrap"><button class="btn lt" data-a="prev" aria-label="Vorheriges Loch">‹</button><div style="text-align:center"><h2>Loch ${nm(h.key)}</h2><p class="mute">Par ${h.par} · HCP ${h.si} · ${h.len} m</p></div><button class="btn lt" data-a="next" aria-label="Nächstes Loch">›</button></div>
  <div style="margin:10px 0 18px"><div class="ph"><span class="mute">Spieler</span><span style="display:flex;gap:10px"><button class="gear" data-a="set" aria-label="Einstellungen">${GEAR}</button>${ps.length<4?'<button data-a="addp" aria-label="Spieler hinzufügen">+</button>':''}</span></div>${ps.map((p,i) => { const v = S.sc[i]?.[h.key], st = strokes(p.hcp,h.si,N); return `<div class="pl"><button class="pn" data-edit="${i}"><b>${esc(p.name)}</b><span class="mute">${st>0?`${st} Vorgabeschl${st>1?'äge':'ag'}`:'keine Vorgabe'}${v?` · ${rel(v-h.par)} · ${Math.max(0,h.par+st-v+2)} Pkt.`:''}</span></button><span class="step"><button data-s="${i},-1" aria-label="Weniger">−</button><b>${v||'–'}</b><button data-s="${i},1" aria-label="Mehr">+</button></span></div>`; }).join('')}
  <div class="pl"><span>Putts ${esc(ps[0].name)}</span><span class="step"><button data-s="p,-1" aria-label="Weniger Putts">−</button><b>${S.putts[h.key]??'–'}</b><button data-s="p,1" aria-label="Mehr Putts">+</button></span></div></div>
  <div class="tot">${ps.map((p,i) => { const t = stats(i); return `<div><small>${esc(p.name)} · ${t.n} gespielt</small><span class="n">${t.n?rel(t.s-t.par):'–'}</span><small>${t.s} Schläge · ${t.pts} Punkte netto</small></div>`; }).join('')}</div>
  <div class="row" style="margin-top:12px"><button class="btn" data-a="eval">Auswertung ansehen</button></div>
  <section style="border:0"><table class="sc"><thead><tr><th>Loch</th><th>Par</th><th>HCP</th><th>m</th>${ps.map(p => `<th>${esc(p.name)}</th>`).join('')}</tr></thead><tbody>${o.slice(0,9).map(row).join('')}${sum(hl[0],o.slice(0,9))}${N>9 ? o.slice(9).map((x,k)=>row(x,k+9)).join('')+sum(hl[1],o.slice(9))+sum('Total',o) : ''}</tbody></table></section>
  <section><div class="row"><button class="btn red" data-a="end">Runde abschließen</button><button class="btn lt" data-a="copy">Als Text kopieren</button></div></section>
  ${S.hist.length?`<section><h3>Frühere Runden</h3>${S.hist.map((r,k) => `<div class="hz"><span>${esc(r.date)} · ${esc(rl(r.combo))}<br><span class="mute">${esc(r.txt)}</span></span>${r.d?`<button class="btn lt" data-ev="${k}">${esc(r.s)} ansehen</button>`:`<b>${esc(r.s)}</b>`}<button class="mute" data-del="${k}" style="min-height:44px">Löschen</button></div>`).join('')}</section>`:''}`;
};
/* Spieler anlegen und ändern, von Score und Rundenstart aus */
const plRefresh = () => { save(); if ($('start').classList.contains('on')) stDraw(); if (view==='score') drawScore(); };
const playerDlg = i => { const p = S.players[i], fr = S.friends.filter(f => !S.players.some(q => q.name===f.name));
  dlg.innerHTML = `<h3>${p?'Spieler ändern':'Spieler hinzufügen'}</h3>${!p&&fr.length?`<div class="chips">${fr.map((f,k) => `<button data-fr="${k}">${esc(f.name)}</button>`).join('')}</div>`:''}<div class="row" style="flex-wrap:nowrap"><label class="f" style="flex:2">Name<input id="pName" maxlength="14" autocomplete="off" value="${p?esc(p.name):''}"></label><label class="f" style="flex:1">Spielvorgabe<input id="pHcp" type="number" inputmode="numeric" value="${p?p.hcp:36}"></label></div><p class="mute">Die Spielvorgabe hängt von Abschlag und Schleife ab. Du findest sie im Clubhaus oder in deiner Golf-App.</p><div class="row"><button class="btn red" id="pOk">${p?'Speichern':'Hinzufügen'}</button>${p&&i?'<button class="btn lt" id="pRm">Entfernen</button>':'<button class="btn lt" data-a="close">Abbrechen</button>'}</div>`;
  const put = q => { if (p) Object.assign(p,q); else { S.players.push(q); S.sc[S.players.length-1] = {}; } if (i!==0) S.friends = [q,...S.friends.filter(f => f.name!==q.name)].slice(0,12); dlg.close(); plRefresh(); };
  $('pOk').onclick = () => { const n = $('pName').value.trim(); if (!n) return toast('Bitte einen Namen eintragen'); put({name:n,hcp:clamp(parseInt($('pHcp').value)||0,-10,72)}); };
  for (const b of dlg.querySelectorAll('[data-fr]')) b.onclick = () => put({...fr[+b.dataset.fr]});
  if ($('pRm')) $('pRm').onclick = () => { S.players.splice(i,1); S.sc.splice(i,1); dlg.close(); plRefresh(); };
  delete dlg.dataset.info; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; };
const roundNow = () => ({combo:S.combo,tee:S.tee,players:S.players.map(p => ({...p})),sc:S.sc.map(x => ({...x})),putts:{...S.putts},tr:JSON.parse(JSON.stringify(S.tr))});
const archive = () => { const t = stats(0); if (t.n) { S.hist.unshift({date:new Date().toLocaleDateString('de-DE'),combo:S.combo,s:String(t.s),txt:S.players.map((p,i) => { const q = stats(i); return `${p.name}: ${q.s} (${rel(q.s-q.par)}), ${q.pts} Pkt.`; }).join(' · '),d:roundNow()}); S.hist = S.hist.slice(0,60); } S.sc = S.players.map(() => ({})); S.putts = {}; S.tr = {}; };
const go = d => { over = false; const n = order().length; S.i = (S.i+d+n)%n; target = null; meas = null; photo = {}; setMode = null; nope = null; if (S.probe && G.raw) { anchor(); gpsUse(); } if (map) flat(); save(); draw(); fit(); if (view==='score') drawScore(); };
$('score').addEventListener('click', e => { const b = e.target.closest('button,tr[data-i]'); if (!b) return; const d = b.dataset, h = hole();
  if (d.s) { const [i,v] = d.s.split(','), st = +v; if (i==='p') S.putts[h.key] = clamp((S.putts[h.key]??(st>0?1:3))+st,0,9); else { const m = S.sc[i] ||= {}; if (!m[h.key]) m[h.key] = h.par; else { m[h.key]+=st; if (m[h.key]<1) delete m[h.key]; } } }
  else if (d.i!=null) { go(+d.i-S.i); $('v-score').scrollTop = 0; return; } else if (d.a==='prev') return go(-1); else if (d.a==='next') return go(1);
  else if (d.a==='set') return openSet(); else if (d.a==='addp') return playerDlg(); else if (d.edit) return playerDlg(+d.edit);
  else if (d.a==='eval') return openEval(roundNow(),'Diese Runde'); else if (d.ev) return openEval(S.hist[+d.ev].d,S.hist[+d.ev].date);
  else if (d.del) { if (!d.sure) { d.sure = 1; b.textContent = 'Sicher?'; return; } S.hist.splice(+d.del,1); }
  else if (d.a==='copy') { const o = order(), t = `${rl(S.combo)}, ${new Date().toLocaleDateString('de-DE')}\n`+S.players.map((p,i) => { const t = stats(i); return `${p.name}: ${t.s} Schläge (${rel(t.s-t.par)}), ${t.pts} Punkte netto\n${o.map(x => x.key+':'+(S.sc[i]?.[x.key]||'-')).join(' ')}`; }).join('\n'); navigator.clipboard?.writeText(t).then(() => toast('Kopiert'),() => toast('Kopieren nicht möglich')); return; }
  else if (d.a==='end') { if (S.probe) return toast('Beende erst den Probelauf'); const t = stats(0); if (!t.n) return toast('Noch keine Schläge eingetragen'); if (!d.sure) { d.sure = 1; b.textContent = 'Wirklich? Nochmal tippen'; return; } const R = roundNow(); archive(); S.started = 0; save(); drawScore(); draw(); openEval(R,'Runde gespeichert'); return; }
  else return; save(); drawScore(); draw(); });

/* ---------- Ball-Erkennung ---------- */
/* S.tr[Loch] = {b:[{p,c,t}],pen,putts,done}; b[0] ist der Abschlag, c der Schläger, mit dem der Ball dorthin kam */
let nope = null, still = {p:null,t:0}, ballKey = '';
const inPoly = (p,c) => { let r = false; for (let i=0,j=c.length-1;i<c.length;j=i++) if ((c[i][1]>p[1])!==(c[j][1]>p[1]) && p[0]<(c[j][0]-c[i][0])*(p[1]-c[i][1])/(c[j][1]-c[i][1])+c[i][0]) r = !r; return r; };
const onGreen = (p,H) => H.poly ? inPoly(p,H.poly) || Math.min(...dens(H.poly).map(q => dist(p,q))) < 3 : dist(p,H.g) < 12;
const track = () => S.tr[hole().key] ||= {b:[],pen:0,putts:null,done:false};
const teeNear = p => Math.min(...Object.values(PL.holes[hole().key].t).map(t => dist(p,t))) < 28;
const guess = d => { const bag = CLUBS.filter(has); return bag.length ? bag.reduce((x,y) => Math.abs(carry(y)-d)<Math.abs(carry(x)-d)?y:x)[0] : ''; };
const ballTick = () => { if (!gpsLive() || !S.autoBall || over) return ballDraw(); const p = gps.p, T = S.tr[hole().key];
  if (!still.p || dist(still.p,p) > Math.max(5,gps.a*.6)) still = {p,t:Date.now()};
  if (!T || !T.b.length) { if (teeNear(p)) { track().b = [{p,t:Date.now()}]; save(); } }
  else if (T.b.length===1 && teeNear(p)) T.b[0].p = p;
  const L = S.tr[hole().key]?.b.at(-1); if (L && dist(L.p,p) < 12) { const c = calc()?.club; if (c) L.n = c[0]; if (target) L.aim = target; } ballDraw(); };
const ballAsk = () => { const T = S.tr[hole().key], H = spot(); if (!gpsLive() || !S.autoBall || over || T?.done || setMode || gps.a>25 || Date.now()-still.t<3000) return null; const p = gps.p, from = T?.b.at(-1)?.p || H.t; if (T?.putting) return null;
  const d = dist(from,p); if (d<12 || teeNear(p) || (nope && dist(nope,p)<15)) return null; if (Math.min(...dens([...H.line]).map(q => dist(p,q))) > 80) return null; return {p,d,g:onGreen(p,H)}; };
const ballAdd = (p,c) => { const T = track(); if (!T.b.length) T.b.push({p:spot().t,t:Date.now()}); const d = dist(T.b.at(-1).p,p); const B0 = T.b.at(-1), dv = dirOf(hole().key,S.tee,B0.p,p,B0.aim); T.b.push({p,c,t:Date.now()}); toast(`${r0(d)} m${dv&&d>=40?', '+side(dv.lat):''}`); if (onGreen(p,spot())) { T.putting = true; T.putts ??= 2; } else T.putting = false; T.done = false; const k = CLUBS.find(x => x[0]===c); if (k && d>=carry(k)*.6) { S.shots[c] = [...(S.shots[c]||[]),r0(d)].slice(-20); } target = null; nope = null; save(); draw(); };
const ballDraw = () => { const el = $('ball'), T = S.tr[hole().key], q = ballAsk(); let html = '', key = '';
  if (view!=='map' || over) key = 'x';
  else if (T?.putting && !T.done) { key = 'p'+hole().key+T.b.length+T.putts+T.pen; html = `<div class="bh"><b>Auf dem Grün</b><span>${T.b.length-1} ${T.b.length===2?'Schlag':'Schläge'} bis hier</span></div><div class="bp"><span>Putts</span><span class="step"><button data-b="putt,-1" aria-label="Weniger Putts">−</button><b>${T.putts}</b><button data-b="putt,1" aria-label="Mehr Putts">+</button></span></div><div class="bp"><span>Strafschläge</span><span class="step"><button data-b="pen,-1" aria-label="Weniger Strafschläge">−</button><b>${T.pen}</b><button data-b="pen,1" aria-label="Mehr Strafschläge">+</button></span></div><div class="row"><button class="btn red" data-b="done">${T.b.length-1+T.putts+T.pen} Schläge speichern</button><button class="btn lt" data-b="undo">Zurück</button></div>`; }
  else if (q) { const L = T?.b.at(-1), c = L?.n && Math.abs(carry(CLUBS.find(x => x[0]===L.n))-q.d) < 60 ? L.n : guess(q.d); key = 'a'+hole().key+(T?.b.length||0); if (ballKey===key) { const s = $('bD'); if (s) s.textContent = r0(q.d)+' m'; return; } html = `<div class="bh"><b>${q.g?'Ball auf dem Grün?':'Liegt hier dein Ball?'}</b><span class="n" id="bD">${r0(q.d)} m</span></div><label class="f">Gespielt mit<select id="bClub">${CLUBS.filter(has).map(k => `<option value="${k[0]}"${k[0]===c?' selected':''}>${k[1]}</option>`).join('')}</select></label><div class="row"><button class="btn red" data-b="ok">Ja, speichern</button><button class="btn lt" data-b="no">Nein</button></div>`; }
  if (key===ballKey) return; ballKey = key; el.innerHTML = html; el.classList.toggle('on',!!html); };
$('ball').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const [k,v] = b.dataset.b.split(','), T = S.tr[hole().key], h = hole();
  if (k==='ok') { const p = player(); ballAdd(p,$('bClub').value); } else if (k==='no') { nope = player(); ballDraw(); }
  else if (k==='putt') T.putts = clamp(T.putts+ +v,0,9); else if (k==='pen') T.pen = clamp(T.pen+ +v,0,9); else if (k==='undo') { T.b.pop(); T.putting = false; nope = player(); }
  else if (k==='done') { S.sc[0] ||= {}; S.sc[0][h.key] = Math.max(1,T.b.length-1+T.putts+T.pen); S.putts[h.key] = T.putts; T.done = true; T.putting = false; const all = order().every(x => S.sc[0][x.key]); save(); toast(`Loch ${nm(h.key)}: ${S.sc[0][h.key]} Schläge, ${rel(S.sc[0][h.key]-h.par)}`); if (all) { draw(); openEval(roundNow(),'Diese Runde'); } else go(1); return; }
  save(); draw(); });
setInterval(() => { if (!document.hidden) ballTick(); },1000);

/* ---------- Kleine Bahnbilder (Setup und Auswertung) ---------- */
let mid = 0; const mini = (key,{mode:m='solo',tr=null,w=150,hh=220,tee=S.tee}={}) => { const H = PL.holes[key], g = H.g, b = bear(H.t[tee]||H.t.g,g)*rad, cs = Math.cos(g[1]*rad), L = p => { const x = (p[0]-g[0])*111320*cs, y = (p[1]-g[1])*111320; return [x*Math.cos(b)-y*Math.sin(b),-(x*Math.sin(b)+y*Math.cos(b))]; };
  const C = H.c.map(L), xs = C.map(p => p[0]), ys = C.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), s = Math.min((w-12)/(x1-x0),(hh-12)/(y1-y0)), P = p => { const q = L(p); return [w/2+(q[0]-(x0+x1)/2)*s,hh/2+(q[1]-(y0+y1)/2)*s]; }, D = (c,z='Z') => 'M'+c.map(p => P(p).map(v => v.toFixed(1)).join(' ')).join('L')+z, see = c => c.some(p => { const q = P(p); return q[0]>-20&&q[0]<w+20&&q[1]>-20&&q[1]<hh+20; }), id = 'm'+(++mid), all = (k,a) => { const d = PL[k].filter(see).map(c => D(c)).join(''); return d ? `<path d="${d}" ${a}/>` : ''; };
  const CP = (PL.cs.find(p => inPoly(H.g,p[0])) || PL.cs[0])[0], lay = `<path d="${D(CP)}" fill="#1f4b39"/><path d="${D(CP)}" fill="url(#${id}d)"/>${PL.pa.filter(see).map(c => `<path d="${D(c,'')}" fill="none" stroke="${WAY}" stroke-width="1.6"/>`).join('')}${all('wa',`fill="${LAKE}" stroke="#4f7f69"`)}${all('fw','fill="#2f6a4c"')}${all('fw',`fill="url(#${id}h)" stroke="${CR}" stroke-width=".9"`)}${all('bu',`fill="${CR}"`)}${all('gr','fill="#8fce86" stroke="#fff"')}${all('te',`fill="#2f6a4c" stroke="${CR}" stroke-width=".8"`)}${PL.tr.filter(t => see([t])).map(t => { const q = P(t); return `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="${(t[2]*s).toFixed(1)}" fill="#2b6647" stroke="${CR}" stroke-width=".5"/>`; }).join('')}`;
  const shots = tr && tr.b.length ? `<path d="${D(ideal(key,tee),'')}" fill="none" stroke="${IDL}" stroke-width="1.5" stroke-dasharray="4 3"/><path d="${D(tr.b.map(x => x.p),'')}" fill="none" stroke="#ff4b26" stroke-width="2.4" stroke-linejoin="round"/>${tr.b.map(x => { const q = P(x.p); return `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="3.4" fill="#fff" stroke="#ff4b26" stroke-width="2"/>`; }).join('')}` : '';
  return `<svg viewBox="0 0 ${w} ${hh}" role="img" aria-label="Bahn ${key}"><defs><pattern id="${id}d" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".8" fill="${CR}" opacity=".5"/><circle cx="6.5" cy="6.5" r=".8" fill="${CR}" opacity=".5"/></pattern><pattern id="${id}h" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V5" stroke="${CR}" stroke-width="1.3" opacity=".7"/></pattern><clipPath id="${id}c"><path d="${D(H.c)}"/></clipPath><filter id="${id}b"><feGaussianBlur stdDeviation="3"/></filter></defs><rect width="${w}" height="${hh}" fill="${OUT}"/>${m==='all'?lay:(m==='blur'?`<g filter="url(#${id}b)" opacity=".6">${lay}</g>`:'')+`<g clip-path="url(#${id}c)">${lay}</g><path d="${D(H.c)}" fill="none" stroke="${CR}" stroke-width="1.2" opacity=".8"/>`}${shots}</svg>`; };

/* ---------- Auswertung ---------- */
const orderOf = R => { const c = S.combo, t = S.tee; S.combo = R.combo; S.tee = R.tee||t; const o = order(); S.combo = c; S.tee = t; return o; };
/* Rundenbild: ein Poster der Runde mit allen Bahnen, Wegen und Schlägen, zum Teilen oder Speichern */
let evR = null, evT = '';
const roundPic = async (R,title) => { if (!R) return; const o = orderOf(R), sc = R.sc[0]||{}, pl = o.filter(x => sc[x.key]), tot = pl.reduce((s,x) => s+sc[x.key],0), df = pl.reduce((s,x) => s+sc[x.key]-x.par,0);
  const W = 1080, H = 1350, cv = Object.assign(document.createElement('canvas'),{width:W,height:H}), g = cv.getContext('2d'), M = 60;
  await Promise.all(['700 30px BC','600 30px BC','400 30px B','600 30px B'].map(f => document.fonts.load(f).catch(() => {}))); if (title==='Diese Runde') title = new Date().toLocaleDateString('de-DE',{day:'numeric',month:'long',year:'numeric'}); g.fillStyle = '#0f3328'; g.fillRect(0,0,W,H); g.fillStyle = '#f2f7f1'; g.textBaseline = 'alphabetic';
  const T = (t,x,y,f,c = '#f2f7f1',al = 'left') => { g.font = f; g.fillStyle = c; g.textAlign = al; g.fillText(t,x,y); };
  T('SMART CADDIE',M,92,'700 30px BC','#a9c8b8'); T(title,W-M,92,'600 30px BC','#a9c8b8','right');
  T(rl(R.combo),M,178,'700 82px BC'); T(`${R.players[0].name} · ${R.tee && CS(R.combo).tees[R.tee] || ''}`,M,226,'400 32px B','#a9c8b8');
  T(String(tot),W-M,240,'700 150px BC','#f2f7f1','right'); T(!pl.length?'':df===0?'Par':(df>0?'+':'')+df,W-M,292,'700 44px BC',df<0?'#ff9a80':'#a9c8b8','right'); T(pl.length===o.length ? `${o.length} Löcher gespielt` : `${pl.length} von ${o.length} Löchern gespielt`,M,292,'600 32px B','#a9c8b8');
  const cols = o.length>9 ? 6 : 5, gap = 16, cw = (W-2*M-gap*(cols-1))/cols, ch = cw*220/150, rowH = ch+58, y0 = 340;
  const img = s => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ')); });
  const ims = await Promise.all(o.map(x => img(mini(x.key,{tr:R.tr?.[x.key],tee:R.tee&&PL.holes[x.key].t[R.tee]?R.tee:'g',w:150,hh:220}))));
  o.forEach((x,k) => { const cx = M+(k%cols)*(cw+gap), cy = y0+Math.floor(k/cols)*rowH; g.save(); g.beginPath(); g.roundRect(cx,cy,cw,ch,14); g.clip(); g.fillStyle = '#1a4a3a'; g.fillRect(cx,cy,cw,ch); if (ims[k]) g.drawImage(ims[k],cx,cy,cw,ch); g.restore();
    T(nm(x.key),cx+4,cy+ch+40,'700 34px BC'); T('Par '+x.par,cx+4+g.measureText(nm(x.key)).width+12,cy+ch+40,'400 22px B','#a9c8b8');
    const s = sc[x.key]; if (s) { const d = s-x.par, c = d<=-2?'#ffd24d':d===-1?'#ff4b26':d===0?'#f2f7f1':d===1?'#8fb3a3':'#5d8676'; g.beginPath(); g.arc(cx+cw-24,cy+ch+29,23,0,7); g.fillStyle = c; g.fill(); T(String(s),cx+cw-24,cy+ch+41,'700 32px BC',d<=0&&d>-2?'#0f3328':'#0f3328','center'); } });
  T('Platzdaten © OpenStreetMap-Mitwirkende',M,H-40,'400 22px B','#6f9886');
  const blob = await new Promise(ok => cv.toBlob(ok,'image/png')), file = new File([blob],`Runde ${rl(R.combo)}.png`.replace(/[^\wäöüÄÖÜß .-]/g,''),{type:'image/png'}), url = URL.createObjectURL(blob), share = navigator.canShare?.({files:[file]});
  delete dlg.dataset.info; dlg.innerHTML = `<h3 tabindex="-1" autofocus style="outline:0">Rundenbild</h3><div class="pic"><img src="${url}" alt="Rundenbild ${esc(rl(R.combo))}, ${tot} Schläge"></div><p class="mute">${share?'Teilen schickt das Bild zum Beispiel in WhatsApp oder speichert es in Fotos.':'Halte den Finger auf das Bild, um es zu sichern, oder lade es herunter.'}</p>
   <div class="row">${share?`<button class="btn red" id="picShare">${SHARE}Teilen</button>`:`<a class="btn red" download="${esc(file.name)}" href="${url}">Herunterladen</a>`}<button class="btn lt" data-a="close">Schließen</button></div>`; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0;
  if (share) $('picShare').onclick = () => navigator.share({files:[file],title:'Meine Runde'}).catch(() => {}); };
const openEval = (R,title) => { const o = orderOf(R), sc = R.sc[0]||{}, pl = o.filter(x => sc[x.key]), diff = pl.reduce((s,x) => s+sc[x.key]-x.par,0), n = pl.length, total = pl.reduce((s,x) => s+sc[x.key],0), cnt = f => pl.filter(x => f(sc[x.key]-x.par)).length, pu = pl.filter(x => R.putts[x.key]!=null), gir = pu.filter(x => sc[x.key]-R.putts[x.key] <= x.par-2).length;
  const tr = o.filter(x => R.tr?.[x.key]?.b.length>1), shots = tr.flatMap(x => R.tr[x.key].b.slice(1).map((b,k) => ({k:x.key,c:b.c,d:dist(R.tr[x.key].b[k].p,b.p),first:!k,par:x.par,p:b.p}))), drv = shots.filter(s => s.first && s.par>3), fh = drv.filter(s => inPoly(s.p,PL.holes[s.k].fw)||inPoly(s.p,PL.holes[s.k].poly)).length, long = shots.length ? shots.reduce((a,b) => b.d>a.d?b:a) : null, cn = c => CLUBS.find(k => k[0]===c)?.[1] || ''; evR = R; evT = title;
  const by = {}; for (const s of shots) if (s.c) (by[s.c] ||= []).push(s.d); const bars = [['Eagle oder besser',cnt(d => d<=-2)],['Birdie',cnt(d => d===-1)],['Par',cnt(d => d===0)],['Bogey',cnt(d => d===1)],['Doppelbogey und mehr',cnt(d => d>1)]], mx = Math.max(1,...bars.map(b => b[1])), avg = p => { const q = pl.filter(x => x.par===p); return q.length ? (q.reduce((s,x) => s+sc[x.key],0)/q.length).toFixed(1).replace('.',',') : null; };
  const line = (a,b) => `<div><span>${a}</span><b>${b}</b></div>`, cls = d => d<=-2?'e':d===-1?'b':d===1?'o':d>1?'d':'';
  delete dlg.dataset.info; dlg.innerHTML = `<p class="mute" tabindex="-1" autofocus style="outline:0">${esc(title)} · ${esc(rl(R.combo))} · ${esc(R.players[0].name)}</p>${!n ? '<h3>Noch nichts gespielt</h3><p class="mute">Trag Schläge im Score ein oder speichere deine Bälle auf der Karte, dann siehst du hier deine Auswertung.</p>' : `<h2>${diff===0?'Genau Par':`${Math.abs(diff)} ${diff<0?'unter':'über'} Par`}</h2><p class="mute">${total} Schläge auf ${n} ${n===1?'Loch':'Löchern'}</p>
  <div class="ev9">${o.map(x => `<span><small>${nm(x.key)}</small>${sc[x.key]?`<i class="${cls(sc[x.key]-x.par)}">${sc[x.key]}</i>`:'<i>·</i>'}</span>`).join('')}</div>
  <div>${bars.map(([t,v]) => `<div class="tl ev"><span>${t}</span><i style="width:${v/mx*100}%"></i><b>${v}</b></div>`).join('')}</div>
  <div class="calc">${[3,4,5].map(p => avg(p) ? line(`Schnitt auf Par ${p}`,avg(p)) : '').join('')}${pu.length?line('Putts pro Loch',(pu.reduce((s,x) => s+R.putts[x.key],0)/pu.length).toFixed(1).replace('.',','))+line('Grün in Regulation',`${gir} von ${pu.length}`):''}${drv.length?line('Fairway getroffen',`${fh} von ${drv.length}`):''}${long?line(`Weitester Schlag (${nm(long.k)}${cn(long.c)?', '+cn(long.c):''})`,r0(long.d)+' m'):''}</div>`}
  ${Object.keys(by).length?`<h3>Deine Schläger in dieser Runde</h3><div class="calc">${CLUBS.filter(c => by[c[0]]).map(c => line(`${c[1]}, ${by[c[0]].length}×`,'Ø '+r0(by[c[0]].reduce((a,b) => a+b,0)/by[c[0]].length)+' m')).join('')}</div>`:''}
  ${tr.length?`<h3>Deine Wege</h3><div class="ways">${tr.map(x => `<figure>${mini(x.key,{tr:R.tr[x.key],tee:R.tee})}<figcaption><b>${nm(x.key)}</b> ${sc[x.key]?sc[x.key]+' Schläge':''}</figcaption></figure>`).join('')}</div>`:(n?'<p class="mute">Speicherst du deine Bälle per GPS, siehst du hier auch Weiten, Fairways und deinen Weg auf jeder Bahn.</p>':'')}<div class="row">${n?`<button class="btn red" data-a="pic">${PIC}Rundenbild</button>`:''}<button class="btn" data-a="close">Schließen</button></div>`; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; };

/* ---------- Statistik ---------- */
const holeOf = k => ({key:k,par:CS(k).loops[k[0]].par[hn(k)]});
const shotsOf = R => Object.entries(R.tr||{}).flatMap(([k,T]) => T.b.slice(1).map((b,i) => { const A = T.b[i], par = holeOf(k).par; return {k,c:b.c,d:dist(A.p,b.p),first:!i,par,hit:inPoly(b.p,PL.holes[k].fw)||inPoly(b.p,PL.holes[k].poly),v:dirOf(k,R.tee||'g',A.p,b.p,A.aim)}; }));
const measure = R => { const sc = R.sc[0]||{}, ks = Object.keys(sc), n = ks.length, diff = ks.reduce((s,k) => s+sc[k]-holeOf(k).par,0), pk = ks.filter(k => R.putts[k]!=null), sh = shotsOf(R), dr = sh.filter(s => s.first && s.par>3); return {n,diff,p18:n?diff/n*18:null,sh,putts:pk.length?pk.reduce((s,k) => s+R.putts[k],0)/pk.length:null,gir:pk.length?pk.filter(k => sc[k]-R.putts[k]<=holeOf(k).par-2).length/pk.length*100:null,fw:dr.length?dr.filter(s => s.hit).length/dr.length*100:null}; };
const lerp = (T,x) => { for (let i=1;i<T.length;i++) if (x<=T[i][0]) { const [a,b] = [T[i-1],T[i]]; return a[1]+(b[1]-a[1])*Math.max(0,(x-a[0])/(b[0]-a[0])); } return T.at(-1)[1]; };
/* grobe Schätzung aus Loft und Gesamtweite, gemessen ist nur Start und Ziel */
const flight = (c,d) => { const l = loft(c), roll = lerp([[10,.12],[20,.09],[30,.06],[45,.03],[60,.01]],l), fly = d*(1-roll); return {fly,roll:d-fly,up:fly*lerp([[10,.12],[20,.15],[33,.2],[46,.25],[60,.32]],l)}; };
let sF = {r:'all',c:'',demo:false}; const de = (v,n=0) => v==null ? '–' : v.toFixed(n).replace('.',',');
const avgOf = l => { const q = l.filter(v => v!=null); return q.length ? q.reduce((a,b) => a+b,0)/q.length : null; };
const demoRounds = () => { let s = 7; const rnd = () => (s = s*16807%2147483647)/2147483647, N = () => (rnd()+rnd()+rnd()-1.5)*1.15; return [5,4,3,2,1,0].map(k => { const R = {date:['10.10.','3.10.','26.9.','19.9.','12.9.','5.9.'][k],combo:'AB',tee:'g',players:[S.players[0]],sc:[{}],putts:{},tr:{}}; for (const key of ['A1','A2','A3','A4','A5','A6','A7','A8','A9','B1','B2','B3']) { const par = holeOf(key).par, pts = ideal(key,'g'), T = {b:[{p:pts[0]}]}; let p = pts[0], n = 0; while (n<6 && dist(p,pts.at(-1))>14) { const left = dist(p,pts.at(-1)), c = CLUBS.filter(x => (x[0]!=='d'||!n)).reduce((a,b) => Math.abs(carry(b)-left)<Math.abs(carry(a)-left)?b:a), d = Math.min(left,carry(c))*(1+N()*.09), m = prog(pts,p)+d, aim = m>=total(pts)-10?pts.at(-1):at(pts,m); p = dest(p,d,bear(p,aim)+3.2+N()*(5.5+k*.7)); T.b.push({p,c:c[0]}); n++; } const pu = rnd()<.2+k*.06?3:rnd()<.25?1:2; R.tr[key] = T; R.putts[key] = pu; R.sc[0][key] = n+pu; } return R; }); };
const svgDir = sh => { const W = 340, H = 270, mx = Math.max(100,Math.ceil(Math.max(...sh.map(s => s.d))/50)*50), X = v => W/2+clamp(v,-50,50)/50*(W/2-16), Y = d => H-26-d/mx*(H-44);
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Streuung: Abweichung quer zur Ideallinie und Schlagweite"><rect x="${X(-15)}" y="10" width="${X(15)-X(-15)}" height="${H-36}" fill="var(--field)"/>${[...Array(mx/50)].map((_,i) => `<path d="M16 ${Y((i+1)*50)}H${W-16}" stroke="var(--line)"/><text x="0" y="${Y((i+1)*50)-5}">${(i+1)*50} m</text>`).join('')}<path d="M${W/2} 10V${H-26}" stroke="var(--mute)" stroke-width="2" stroke-dasharray="5 4"/>${[-40,-20,20,40].map(v => `<text x="${X(v)}" y="${H-8}" text-anchor="middle">${Math.abs(v)}</text>`).join('')}<text x="${W/2}" y="${H-8}" text-anchor="middle">Linie</text>${sh.map((s,i) => `<g data-sx="${i}"><circle cx="${X(s.v.lat).toFixed(1)}" cy="${Y(s.d).toFixed(1)}" r="13" fill="transparent"/><circle cx="${X(s.v.lat).toFixed(1)}" cy="${Y(s.d).toFixed(1)}" r="4.5" fill="var(--flag)" stroke="var(--bg)" stroke-width="1.5"/></g>`).join('')}</svg>`; };
const svgTrend = q => { const W = 340, H = 170, v = q.map(x => x.p18), lo = Math.floor(Math.min(0,...v)/10)*10, hi = Math.ceil(Math.max(10,...v)/10)*10, X = i => q.length>1 ? 34+i*(W-74)/(q.length-1) : W/2, Y = y => 14+(hi-y)/(hi-lo)*(H-44), st = (hi-lo)>40?20:10, g = []; for (let y=lo;y<=hi;y+=st) g.push(y);
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Schläge über Par je Runde, umgerechnet auf 18 Loch">${g.map(y => `<path d="M30 ${Y(y)}H${W-10}" stroke="${y?'var(--line)':'var(--mute)'}"/><text x="26" y="${Y(y)+4.5}" text-anchor="end">${y?(y>0?'+':'−')+Math.abs(y):'Par'}</text>`).join('')}<path d="M${v.map((y,i) => X(i).toFixed(1)+' '+Y(y).toFixed(1)).join('L')}" fill="none" stroke="var(--flag)" stroke-width="2"/>${v.map((y,i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(y).toFixed(1)}" r="4.5" fill="var(--flag)" stroke="var(--bg)" stroke-width="2"/>${i===v.length-1?`<text class="hv" x="${X(i)}" y="${Y(y)-11}" text-anchor="middle">${y>=0?'+':'−'}${r0(Math.abs(y))}</text>`:''}${i===0||i===v.length-1||q.length<6?`<text x="${X(i)}" y="${H-6}" text-anchor="middle">${esc(q[i].date)}</text>`:''}`).join('')}</svg>`; };
const swIss = () => (window.SWING ? SWING.issuesHtml() : '')+myHtml();
const myHtml = () => { const M = myDist(), L = CLUBS.filter(c => M[c[0]]); if (!L.length) return `<section><h3>Deine Schlägerweiten</h3><p class="mute">Speicherst du auf der Runde deine Bälle per GPS, misst die App hier, wie weit du mit jedem Schläger wirklich schlägst. Ab fünf Schlägen nimmt sie den Wert für die Empfehlung.</p></section>`;
  const mx = Math.max(...L.map(c => M[c[0]].hi))+10;
  return `<section><h3>Deine Schlägerweiten</h3><p class="mute">Gemessen aus deinen GPS-Schlägen, mit Ausrollen. Balken: die mittleren 60 % deiner Schläge. Ab fünf Schlägen nutzt die Empfehlung deinen Wert.</p><div class="myd">${L.map(c => { const m = M[c[0]]; return `<div><span>${c[1]}<small>${m.n}×</small></span><div class="myb"><i style="left:${m.lo/mx*100}%;width:${Math.max(2,(m.hi-m.lo)/mx*100)}%"></i><b style="left:${m.med/mx*100}%"></b></div><em>${m.med} m</em></div>`; }).join('')}</div>
  <label class="swfull" style="margin-top:10px"><input type="checkbox" id="useMy" ${S.useMy===false?'':'checked'}> Gemessene Weiten für die Empfehlung nutzen</label></section>`; };
document.addEventListener('change', e => { if (e.target.id==='useMy') { S.useMy = e.target.checked; save(); draw(); } });
const drawStats = () => { const real = [...S.hist.filter(x => x.d).map(x => ({...x.d,date:x.date.replace(/(\d+\.\d+\.)\d{4}$/,'$1')})).reverse()]; if (S.sc[0] && Object.keys(S.sc[0]).length || Object.values(S.tr).some(T => T.b.length>1)) real.push({...roundNow(),date:'jetzt'});
  const base = sF.demo ? demoRounds() : real, rs = sF.r==='last' ? base.slice(-1) : sF.r==='five' ? base.slice(-5) : base, ms = rs.map(R => ({...measure(R),date:R.date})), all = ms.flatMap(m => m.sh), dirA = all.filter(s => s.v && s.d>=40), used = CLUBS.filter(c => all.some(s => s.c===c[0])), dir = dirA.filter(s => !sF.c || s.c===sF.c), pts = dir.slice(-60);
  const head = `<div class="sh0"><h2>Mein Spiel</h2><button class="gear" data-a="set" aria-label="Einstellungen">${GEAR}</button></div>${sF.demo?'<p class="dm">Beispieldaten, nicht deine Runden <button data-sd="0">Ausblenden</button></p>':''}`;
  if (!base.length) { $('stats').innerHTML = head+swIss()+`<h3 style="margin-top:22px">Noch keine Daten</h3><p style="margin-top:8px">Spiel eine Runde und bestätige deine Bälle, wenn die App danach fragt. Dann siehst du hier, wie weit und in welche Richtung du schlägst und ob du besser wirst.</p><div class="row" style="margin-top:16px"><button class="btn red" data-sd="1">Beispiel ansehen</button></div>`; return; }
  const full = ms.filter(m => m.n>=6), last3 = full.slice(-3), old = full.slice(0,-3), tr = last3.length===3 && old.length ? avgOf(last3.map(m => m.p18))-avgOf(old.map(m => m.p18)) : null, Lf = dir.filter(s => s.v.ang<-4).length, Rt = dir.filter(s => s.v.ang>4).length, St = dir.length-Lf-Rt, ml = avgOf(dir.map(s => s.v.lat)), pc = v => dir.length?r0(v/dir.length*100):0;
  const verdict = dir.length<8 ? `Erst ${dir.length} ${dir.length===1?'Schlag':'Schläge'}. Ab etwa 8 wird ein Muster sichtbar.` : Math.abs(ml)<4 && Math.abs(Lf-Rt)<dir.length*.2 ? 'Keine klare Seite. Deine Schläge verteilen sich um die Linie.' : `Du landest im Schnitt ${r0(Math.abs(ml))} m zu weit ${ml>0?'rechts':'links'}. Ziel beim nächsten Mal etwas weiter ${ml>0?'links':'rechts'}.`;
  const tile = (t,v,s) => `<div><small>${t}</small><span class="n">${v}</span><small>${s||'&nbsp;'}</small></div>`, mxD = Math.max(1,...used.map(c => avgOf(all.filter(s => s.c===c[0]).map(s => s.d))));
  $('stats').innerHTML = head+swIss()+`<div class="chips" style="margin-top:12px">${[['all','Alles'],['five','Letzte 5'],['last','Letzte Runde']].map(([k,t]) => `<button data-sr="${k}" aria-pressed="${sF.r===k}">${t}</button>`).join('')}</div>
  <section style="border:0"><h3>${tr==null?'Dein Spiel':Math.abs(tr)<1?'Du spielst gleich gut':tr<0?`Du wirst besser: ${r0(-tr)} Schläge weniger`:`Zuletzt ${r0(tr)} Schläge mehr`}</h3><p class="mute">${tr==null?'Ab vier Runden mit mindestens 6 Löchern zeige ich dir, ob du besser wirst.':'Letzte drei Runden gegen die davor, umgerechnet auf 18 Loch.'}</p>${full.length>1?`<div class="ch">${svgTrend(full)}</div><p class="mute">Schläge über Par je Runde, umgerechnet auf 18 Loch. Niedriger ist besser.</p>`:''}
  <div class="tot">${tile('Über Par auf 18',avgOf(ms.map(m => m.p18))==null?'–':(avgOf(ms.map(m => m.p18))>=0?'+':'−')+r0(Math.abs(avgOf(ms.map(m => m.p18)))),`${ms.length} ${ms.length===1?'Runde':'Runden'}`)}${tile('Putts pro Loch',de(avgOf(ms.map(m => m.putts)),1))}${tile('Fairways',avgOf(ms.map(m => m.fw))==null?'–':r0(avgOf(ms.map(m => m.fw)))+' %','vom Abschlag, Par 4 und 5')}${tile('Grüns',avgOf(ms.map(m => m.gir))==null?'–':r0(avgOf(ms.map(m => m.gir)))+' %','in Regulation')}</div></section>
  <section><h3>Richtung</h3>${dirA.length?`<select id="sClub" aria-label="Schläger filtern"><option value="">Alle Schläger</option>${used.map(c => `<option value="${c[0]}"${c[0]===sF.c?' selected':''}>${c[1]}</option>`).join('')}</select><p><b>${verdict}</b></p>${dir.length?`<div>${[['Links',Lf],['Auf der Linie',St],['Rechts',Rt]].map(([t,v]) => `<div class="tl ev"><span>${t}</span><i style="width:${pc(v)}%"></i><b>${pc(v)}%</b></div>`).join('')}</div><div class="ch" id="sDir">${svgDir(pts)}</div><p class="mute" id="sTip">Jeder Punkt ist ein Schlag${dir.length>60?' (die letzten 60)':''}, unten in Metern links und rechts der Linie. Tippe einen an.</p>`:''}<p class="mute">Gemessen wird nur, wo der Ball liegt, nicht seine Kurve. Ziel ist der Punkt, den du auf der Karte antippst, sonst die gelbe Ideallinie.</p>`:'<p class="mute">Dafür brauche ich Bälle, die du per GPS speicherst.</p>'}</section>
  <section><h3>Weiten</h3>${used.length?`<div>${used.map(c => { const l = all.filter(s => s.c===c[0]), m = avgOf(l.map(s => s.d)), f = flight(c,m), v = avgOf(l.filter(s => s.v&&s.d>=40).map(s => s.v.lat)), W = 150, k = (W-8)/mxD, x1 = 4+f.fly*k, x2 = 4+m*k; return `<div class="fl"><span><b>${c[1]}</b><small>${l.length}×${v==null?'':', '+(Math.abs(v)<3?'gerade':r0(Math.abs(v))+' m '+(v>0?'rechts':'links'))}</small></span><svg viewBox="0 0 ${W} 44" aria-hidden="true"><path d="M0 40H${W}" stroke="var(--line)"/><path d="M4 40Q${4+f.fly*k*.56} ${(40-f.up*k*2).toFixed(1)} ${x1.toFixed(1)} 40" fill="none" stroke="var(--flag)" stroke-width="2"/><path d="M${x1.toFixed(1)} 40H${x2.toFixed(1)}" stroke="var(--flag)" stroke-width="2" stroke-dasharray="3 3"/><circle cx="${x2.toFixed(1)}" cy="40" r="3.5" fill="var(--flag)"/></svg><span class="r"><b class="n">${r0(m)} m</b><small>Flug ${r0(f.fly)}, ${r0(f.up)} hoch</small></span></div>`; }).join('')}</div><p class="mute">Die Gesamtweite ist per GPS gemessen. Flug, Höhe und Ausrollen sind grob aus dem Loft geschätzt.</p>`:'<p class="mute">Sobald du Bälle speicherst, stehen hier deine echten Weiten pro Schläger.</p>'}</section>`;
  $('stats').dataset.n = dir.length; drawStats.dir = pts; };
$('stats').addEventListener('click', e => { const b = e.target.closest('button'), s = e.target.closest('[data-sx]'); if (s) { const q = drawStats.dir[+s.dataset.sx]; $('sTip').textContent = `Loch ${nm(q.k)}, ${CLUBS.find(c => c[0]===q.c)?.[1]||'Schläger offen'}: ${r0(q.d)} m, ${side(q.v.lat)}`; for (const g of $('sDir').querySelectorAll('g')) g.classList.toggle('on',g===s); return; } if (!b) return; const d = b.dataset; if (d.sr) sF.r = d.sr; else if (d.sd) sF.demo = d.sd==='1'; else return; drawStats(); });
$('stats').addEventListener('change', e => { if (e.target.id==='sClub') { sF.c = e.target.value; const y = $('v-stats').scrollTop; drawStats(); $('v-stats').scrollTop = y; } });

/* ---------- Sensoren und Wetter ---------- */
const G = {st:'off',t:0,tr:0,raw:null,told:false}, home = () => [COURSE.lon,COURSE.lat];
const SNAP = ['tr','sc','putts','shots','i'], snapBack = () => { if (S.probe) { for (const k of SNAP) S[k] = S.probe.s[k]; delete S.probe; save(); } };
const anchor = () => { const t = PL.holes[hole().key].t[S.tee]; S.probe.d = [t[0]-G.raw.p[0],t[1]-G.raw.p[1]]; };
const gpsUse = () => { gps = {p:S.probe ? [G.raw.p[0]+S.probe.d[0],G.raw.p[1]+S.probe.d[1]] : G.raw.p,a:G.raw.a}; };
const gpsOk = q => { if (!gpsOn) return; const n = {p:[q.coords.longitude,q.coords.latitude],a:q.coords.accuracy}; if (G.raw && n.a > G.raw.a*3 && n.a > 40 && Date.now()-G.t < 15000) return; const was = gpsLive(); G.raw = n; G.t = Date.now(); G.st = 'ok'; gpsUse(); placeCheck(); ballTick(); draw(); if (gpsLive()!==was) fit(true);
  if (!G.told && n.a<3000) { G.told = true; const d = dist(n.p,home()); if (d>3000) toast(`GPS läuft. Du bist ${(d/1000).toFixed(d<2e4?1:0).replace('.',',')} km vom ${COURSE.name} weg, deshalb planst du ab dem Abschlag.`); else if (n.a<=150) toast(`GPS läuft, auf ${r0(n.a)} m genau`); } gpsBox(); };
/* Am anderen Platz angekommen: im Startbildschirm vorwählen, in einer leeren Runde direkt wechseln */
let placed = ''; const placeCheck = () => { const c = nearC(); if (!c || S.probe) return; if ($('start').classList.contains('on')) { if (stStep==='course' && placed!=='s'+c.id) { placed = 's'+c.id; stCombo = c.rounds[0].id; stDraw(); } if (stStep==='round' && stAuto && CS(stCombo)!==c) { stCombo = c.rounds[0].id; stI = 0; if (!c.tees[S.tee]) S.tee = 'g'; stDraw(); toast(`Du bist am ${c.name}`); } return; }
  if (c!==COURSE && placed!==c.id && !S.sc.some(x => x && Object.keys(x).length) && !Object.keys(S.tr).length) { placed = c.id; S.combo = c.rounds[0].id; S.i = 0; save(); lastFit = ''; go(0); toast(`Du bist am ${c.name}, Platz gewechselt`); } };
const gpsErr = e => { if (!gpsOn) return; if (e.code===1) { G.st = 'denied'; if (watch!=null) navigator.geolocation.clearWatch(watch); watch = null; gps = null; draw(); if (view==='map' && !dlg.open && !$('start').classList.contains('on')) gpsDlg(); } else if (Date.now()-Math.max(G.t,G.t0)>12000) { G.st = 'err'; draw(); } gpsBox(); };
const gpsWatch = () => { if (watch!=null) navigator.geolocation.clearWatch(watch); watch = navigator.geolocation.watchPosition(gpsOk,gpsErr,{enableHighAccuracy:true,maximumAge:0,timeout:15000}); };
const setGps = (on,quiet) => {
  if (!on) { gpsOn = false; gps = null; G.st = 'off'; G.raw = null; snapBack(); if (watch!=null) navigator.geolocation.clearWatch(watch); watch = null; draw(); fit(true); return; }
  if (EMBED || !navigator.geolocation) { G.st = EMBED ? 'embed' : 'none'; draw(); if (!quiet) gpsDlg(); return; }
  gpsOn = true; G.t0 = Date.now(); G.tr = Date.now(); if (!G.raw) G.st = 'wait';
  navigator.geolocation.getCurrentPosition(gpsOk,gpsErr,{enableHighAccuracy:false,maximumAge:30000,timeout:10000}); gpsWatch(); draw(); };
/* Safari liefert manchmal nichts mehr nach: dann selbst nachfragen und die Beobachtung neu starten */
setInterval(() => { if (!gpsOn || document.hidden || G.st==='denied') return; const q = Date.now()-Math.max(G.t,G.tr); if (q>9000) { G.tr = Date.now(); if (Date.now()-Math.max(G.t,G.t0)>14000) { if (G.st!=='err' && !G.t) G.st = 'err'; gpsWatch(); draw(); } navigator.geolocation.getCurrentPosition(gpsOk,gpsErr,{enableHighAccuracy:true,maximumAge:0,timeout:8000}); } gpsBox(); },3000);
const km = d => d<1000 ? r0(d)+' m' : (d/1000).toFixed(d<2e4?1:0).replace('.',',')+' km';
const gpsTxt = () => S.probe && gps ? ['ok','Probelauf'] : G.st==='ok' ? (Date.now()-G.t>45000 ? ['warn','GPS hängt'] : gps.a>150 ? ['warn','GPS ungenau'] : gpsLive() ? ['ok',`GPS ± ${r0(gps.a)} m`] : ['ok',`${km(dist(gps.p,home()))} entfernt`]) : ({off:['off','GPS aus'],wait:['warn','GPS sucht …'],denied:['bad','GPS gesperrt'],err:['bad','Kein Signal'],embed:['bad','Hier kein GPS'],none:['bad','Kein GPS']})[G.st];
const gpsBox = () => { const b = $('gpsBox'); if (!b || !dlg.open) return; const ok = G.st==='ok', row = (x,y) => `<div><span>${x}</span><b>${y}</b></div>`, way = '<ol><li>iPhone-Einstellungen öffnen, dann „Datenschutz &amp; Sicherheit“ und „Ortungsdienste“. Der Schalter muss an sein.</li><li>In der Liste „Safari-Websites“ antippen und „Beim Verwenden der App“ wählen.</li><li>Darunter „Genauer Standort“ einschalten.</li><li>Diese App schließen, neu öffnen und „Erlauben“ antippen.</li></ol>';
  const t = {off:'GPS ist ausgeschaltet.',wait:'Ich warte auf deinen Standort. Fragt das iPhone nach der Erlaubnis, tippe auf „Erlauben“.',denied:'Das iPhone gibt den Standort nicht frei. So schaltest du ihn ein:'+way,err:'Die Erlaubnis ist da, aber es kommt keine Position. Geh kurz ins Freie oder ans Fenster. Bleibt es so, prüf das hier:'+way,embed:'In Claude ist GPS gesperrt. Öffne die App über <a href="https://iancon02.github.io/Smart_caddie/">iancon02.github.io/Smart_caddie</a>.',none:'Dieser Browser kann keinen Standort abfragen.'}[G.st];
  b.innerHTML = `<div class="calc">${row('Status',gpsTxt()[1])}${ok?row('Genauigkeit',`± ${r0(G.raw.a)} m`)+row(`Zum ${COURSE.name}`,km(dist(G.raw.p,home())))+row('Letzte Messung',`vor ${r0((Date.now()-G.t)/1000)} s`):''}</div>${t?`<div class="gt">${t}</div>`:''}${ok&&G.raw.a>150?`<div class="gt">Das ist zu ungenau. Meist ist „Genauer Standort“ aus:${way}</div>`:''}${ok&&!S.probe&&dist(G.raw.p,home())>3000&&G.raw.a<=150?'<p class="mute">GPS funktioniert. Weil du nicht am Platz bist, planst du ab dem Abschlag. Mit dem Probelauf tut die App so, als stündest du am Abschlag. Geh draußen ein paar Schritte, dann siehst du, wie sie mitläuft und nach dem Ball fragt.</p>':''}${S.probe?'<p class="mute">Probelauf: Was du jetzt speicherst, wird beim Beenden wieder gelöscht.</p>':''}`;
  $('gpsPb').style.display = ok && (S.probe || dist(G.raw.p,home())>3000) ? '' : 'none'; $('gpsPb').textContent = S.probe ? 'Probelauf beenden' : 'Probelauf starten'; };
const gpsDlg = () => { delete dlg.dataset.info; dlg.innerHTML = `<h3 tabindex="-1" autofocus style="outline:0">Dein Standort</h3><div id="gpsBox"></div><div class="row"><button class="btn red" data-a="gpsretry">Neu versuchen</button><button class="btn lt" id="gpsPb" data-a="probe">Probelauf starten</button></div><button class="btn lt" data-a="close" style="width:100%">Schließen</button>`; if (!dlg.open) dlg.showModal(); gpsBox(); };
/* Das iPhone meldet magnetisch Nord. Am Hetzenhof liegt geografisch Nord rund 4 Grad daneben. */
let oriOn = false, oriNo = false, oriTick = 0; const DECL = 4; const ori = e => {
  if (e.beta==null) return; const b = e.beta*rad, g = e.gamma*rad; pitch = Math.asin(clamp(-Math.cos(b)*Math.cos(g),-1,1));
  let n = null; if (e.webkitCompassHeading!=null) { if (!(e.webkitCompassAccuracy<0)) n = (e.webkitCompassHeading+DECL)%360; } else if (e.absolute && e.alpha!=null) n = (360-e.alpha)%360;
  if (n!=null && S.compass) heading = heading==null ? n : (heading+((n-heading+540)%360-180)*.35+360)%360;
  const t = Date.now(); if (t-oriTick<66) return; oriTick = t;
  if (view==='map') { turn(); if (S.mapUp==='north' && heading!=null && mapReady && !over && t>fingers && !map.isEasing() && Math.abs((heading-map.getBearing()+540)%360-180)>1) map.setBearing(heading); }
  else if (view==='club') compDraw(calc()); if (live) $('tilt').textContent = (pitch>=0?'▲ ':'▼ ')+Math.abs(pitch/rad).toFixed(1).replace('.',',')+'°';
};
const startOri = async () => { if (oriOn) return true; try { if (window.DeviceOrientationEvent?.requestPermission && await DeviceOrientationEvent.requestPermission()!=='granted') { oriNo = true; return false; } } catch { return false; } if (oriOn) return true; addEventListener('deviceorientationabsolute',ori); addEventListener('deviceorientation', e => { if (e.webkitCompassHeading!=null || !('ondeviceorientationabsolute' in window)) ori(e); }); return oriOn = true; };
let wxBusy = false; const loadWx = async force => {
  if (EMBED) { if (!S.wind || force) S.wind = {s:14,d:270,g:22,t:17,src:'demo'}; return; }
  if (wxBusy || (!force && (document.hidden || (S.wind && S.wind.at && (S.wind.c||'hetzenhof')===COURSE.id && Date.now()-S.wind.at < (S.wind.src==='hand'?36e5:25e3))))) return; wxBusy = true;
  const ac = new AbortController(), to = setTimeout(() => ac.abort(),12000), was = JSON.stringify([S.wind?.s,S.wind?.d,S.wind?.t,S.wind?.src]);
  try { const q = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${COURSE.lat}&longitude=${COURSE.lon}&current=temperature_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m&wind_speed_unit=kmh&timezone=Europe%2FBerlin`,{signal:ac.signal,cache:'no-store'}); if (!q.ok) throw 0; const c = (await q.json()).current; S.wind = {s:c.wind_speed_10m,d:c.wind_direction_10m,g:c.wind_gusts_10m,t:c.temperature_2m,at:Date.now(),from:(c.time||'').slice(11,16),src:'auto',c:COURSE.id}; save(); if (force) toast('Wetter aktualisiert'); if (!['wS','wD'].includes(document.activeElement?.id)) buildWind(); }
  catch { if (S.wind && Date.now()-S.wind.at > 72e5) S.wind = null; if (force) toast('Wetter gerade nicht erreichbar'); }
  clearTimeout(to); wxBusy = false; if (force || was!==JSON.stringify([S.wind?.s,S.wind?.d,S.wind?.t,S.wind?.src])) draw(); else if (view==='club') compDraw(calc());
};
const buildWind = () => { if (S.wind?.s!=null) { $('wS').value = r0(S.wind.s); $('wD').value = (r0(S.wind.d/45)%8)*45; } };

/* ---------- Foto-Messung ---------- */
const cv = $('cv'), cx = cv.getContext('2d'), V = {img:null,s:1,x:0,y:0,h:[],tap:null}; let live = null, C = null;
const DIAG = 43.267;
const vSize = () => { const d = Math.min(devicePixelRatio||1,3); cv.width = cv.clientWidth*d; cv.height = cv.clientHeight*d; V.d = d; };
const vFit = () => { V.s = Math.min(cv.clientWidth/V.w,cv.clientHeight/V.h0); V.x = (cv.clientWidth-V.w*V.s)/2; V.y = Math.max(0,(cv.clientHeight-V.h0*V.s)/2-60); };
const vDraw = () => {
  if (!V.img) return; const d = V.d; cx.setTransform(1,0,0,1,0,0); cx.fillStyle = '#06150f'; cx.fillRect(0,0,cv.width,cv.height); cx.setTransform(d*V.s,0,0,d*V.s,d*V.x,d*V.y); cx.imageSmoothingEnabled = V.s<3; cx.drawImage(V.img,0,0,V.w,V.h0); cx.setTransform(d,0,0,d,0,0);
  const P = V.h.map(h => [h.x*V.s+V.x,h.y*V.s+V.y]), cross = (x,y,c) => { cx.lineWidth = 4; cx.strokeStyle = '#06150f'; for (let k=0;k<2;k++) { cx.beginPath(); cx.moveTo(x-30,y); cx.lineTo(x-5,y); cx.moveTo(x+5,y); cx.lineTo(x+30,y); cx.moveTo(x,y-18); cx.lineTo(x,y-5); cx.moveTo(x,y+5); cx.lineTo(x,y+18); cx.stroke(); cx.lineWidth = 2; cx.strokeStyle = c; } };
  if (C && C.mode==='one' && P.length===2) { cx.strokeStyle = '#f1d58a'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(P[0][0]-22,P[0][1]); cx.lineTo(P[1][0]-22,P[1][1]); cx.stroke(); }
  P.forEach((p,k) => { cross(p[0],p[1],V.h[k].c); cx.font = '600 15px B,sans-serif'; const w = cx.measureText(V.h[k].t).width; cx.fillStyle = '#06150fcc'; cx.fillRect(p[0]+34,p[1]-12,w+12,24); cx.fillStyle = '#fff'; cx.fillText(V.h[k].t,p[0]+40,p[1]+5); });
  if (V.drag!=null) { const h = V.h[V.drag], R = 62, z = Math.max(V.s*2.4,1.5), X = P[V.drag][0] < cv.clientWidth/2 ? cv.clientWidth-R-14 : R+14, Y = $('chud').offsetHeight+R+10; cx.save(); cx.beginPath(); cx.arc(X,Y,R,0,7); cx.clip(); cx.fillStyle='#06150f'; cx.fill(); cx.drawImage(V.img,X-h.x*z,Y-h.y*z,V.w*z,V.h0*z); cross(X,Y,h.c); cx.restore(); cx.lineWidth = 3; cx.strokeStyle = '#fff'; cx.beginPath(); cx.arc(X,Y,R,0,7); cx.stroke(); }
};
const ptr = new Map(); let mv = 0, pin = 0;
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); const r = cv.getBoundingClientRect(), p = [e.clientX-r.left,e.clientY-r.top]; ptr.set(e.pointerId,p); if (ptr.size===1) { mv = 0; let b=56; V.drag = null; V.h.forEach((h,k) => { const D = Math.hypot(h.x*V.s+V.x-p[0],h.y*V.s+V.y-p[1]); if (D<b) { b=D; V.drag=k; } }); vDraw(); } else { V.drag = null; mv = 99; } });
cv.addEventListener('pointermove', e => { const o = ptr.get(e.pointerId); if (!o) return; const r = cv.getBoundingClientRect(), p = [e.clientX-r.left,e.clientY-r.top], dx = p[0]-o[0], dy = p[1]-o[1];
  if (ptr.size===2) { const q = [...ptr].find(([k]) => k!==e.pointerId)[1], a = Math.hypot(o[0]-q[0],o[1]-q[1]), b = Math.hypot(p[0]-q[0],p[1]-q[1]); zoomAt((p[0]+q[0])/2,(p[1]+q[1])/2,b/Math.max(a,1)); V.x += dx/2; V.y += dy/2; }
  else { mv += Math.abs(dx)+Math.abs(dy); if (V.drag!=null) { if (mv>3) { V.h[V.drag].x += dx/V.s; V.h[V.drag].y += dy/V.s; calcPhoto(); } } else { V.x += dx; V.y += dy; } }
  ptr.set(e.pointerId,p); vDraw(); });
/* beide Griffe im freien Bereich zwischen Kopfzeile und Blatt halten */
const refit = () => { if (V.h.length<2) return; const t = $('chud').offsetHeight+34, b = cv.clientHeight-$('cbot').offsetHeight-34, Y = V.h.map(h => h.y*V.s+V.y), lo = Math.min(...Y), hi = Math.max(...Y); if (lo>=t && hi<=b && hi-lo>(b-t)*.3) return; const H = Math.max(6,Math.abs(V.h[0].y-V.h[1].y)); V.s = clamp((b-t)*.72/H,.05,12); V.x = cv.clientWidth/2-(V.h[0].x+V.h[1].x)/2*V.s; V.y = (t+b)/2-(V.h[0].y+V.h[1].y)/2*V.s; };
const up = e => { const wasH = V.drag!=null; const p = ptr.get(e.pointerId); ptr.delete(e.pointerId); if (p && mv<8 && e.type==='pointerup' && V.drag==null && V.tap) V.tap((p[0]-V.x)/V.s,(p[1]-V.y)/V.s); if (!ptr.size) { V.drag = null; if (C && C.mode==='one' && wasH) refit(); } vDraw(); };
cv.addEventListener('pointerup',up); cv.addEventListener('pointercancel',up);
cv.addEventListener('wheel', e => { e.preventDefault(); const r = cv.getBoundingClientRect(); zoomAt(e.clientX-r.left,e.clientY-r.top,Math.exp(-e.deltaY/400)); vDraw(); },{passive:false});
const zoomAt = (x,y,k) => { const n = clamp(V.s*k,.05,14); k = n/V.s; V.x = x-(x-V.x)*k; V.y = y-(y-V.y)*k; V.s = n; };
const focusOn = (x,y,s) => { V.s = s; V.x = cv.clientWidth/2-x*s; V.y = cv.clientHeight*.4-y*s; };

const exifF35 = async file => { try { const v = new DataView(await file.slice(0,262144).arrayBuffer()); if (v.getUint16(0)!==0xFFD8) return 0; let o = 2; while (o < v.byteLength-10) { const m = v.getUint16(o), l = v.getUint16(o+2); if (m===0xFFE1 && v.getUint32(o+4)===0x45786966) { const t = o+10, le = v.getUint16(t)===0x4949, u2 = a => v.getUint16(a,le), u4 = a => v.getUint32(a,le), find = (ifd,tag) => { const n = u2(ifd); for (let i=0;i<n;i++) { const e = ifd+2+i*12; if (u2(e)===tag) return e; } return 0; }, a = find(t+u4(t+4),0x8769); if (!a) return 0; const b = find(t+u4(a+8),0xA405); return b ? u2(b+8) : 0; } if ((m&0xFF00)!==0xFF00) return 0; o += 2+l; } } catch {} return 0; };
const loadFile = async file => { const f35 = await exifF35(file), im = new Image(), u = URL.createObjectURL(file); im.src = u; await im.decode(); return {img:im,w:im.naturalWidth,h:im.naturalHeight,f35:f35||26,exif:!!f35,src:'cam',pitch:null}; };
const fpx = p => p.fx || p.f35/DIAG*Math.hypot(p.w,p.h)*(S.cal[p.src]||1);
const camUi = o => { $('camHome').style.display = o.home?'block':'none'; $('video').style.display = o.live?'block':'none'; cv.style.display = o.photo?'block':'none'; $('chud').style.display = o.home?'none':'flex'; $('cbot').style.display = o.bot?'block':'none'; for (const k of ['shut','aim']) $(k).style.display = o.live?'block':'none'; $('tilt').style.display = o.live&&oriOn?'block':'none'; $('zoomBox').style.display = o.live?'block':'none'; };
const closeCam = () => { stopLive(); C = null; V.img = null; camUi({home:true}); };
const stopLive = () => { if (live) { live.getTracks().forEach(t => t.stop()); live = null; $('video').srcObject = null; } };
const hint = t => $('chint').textContent = t;
const begin = (mode,p) => { C = {mode,step:1,ph:[p],pts:[],base:C?.base||6,bg:C?.bg??5000,p0:player(),demo:p.src==='demo'}; showPhoto(p); };
const showPhoto = p => {
  stopLive(); V.img = p.img; V.w = p.w; V.h0 = p.h; V.h = []; camUi({photo:true,bot:C.mode==='one'}); vSize(); vFit(); C.d = null;
  if (C.mode==='one') { hint('Tippe auf die Fahne'); botOne(); V.tap = (x,y) => { if (V.h.length) return; const R = ranges(), est = R && R.mid<400 && !C.demo ? S.flagH*fpx(p)/R.mid : p.h*.035, H = clamp(est,14,p.h*.6); V.h = [{x,y:y-H/2,t:'Oben',c:'#ff4b26'},{x,y:y+H/2,t:'Unten am Loch',c:'#f1d58a'}]; focusOn(x,y,clamp(cv.clientHeight*.26/H,V.s,12)); hint('Striche genau auf Fahnenspitze und Stockfuß ziehen'); calcPhoto(); refit(); vDraw(); }; }
  else { const n = C.ph.length; hint(`Foto ${n}: Tippe auf den Fahnenstock`); V.tap = (x,y) => { if (V.h.length===0) { V.h.push({x,y,t:'Fahne',c:'#ff4b26'}); hint(`Foto ${n}: Tippe auf ${n===1?'einen markanten Punkt weit dahinter':'denselben Punkt weit dahinter'}`); } else if (V.h.length===1) { V.h.push({x,y,t:'Hintergrund',c:'#f1d58a'}); hint('Passt alles? Zum Korrigieren ziehen.'); botTwo(); camUi({photo:true,bot:true}); calcPhoto(); } }; }
  vDraw();
};
const zoomChips = p => p.src!=='cam' ? '' : `<div class="chips" aria-label="Zoomstufe">${[[13,'0,5×'],[26,'1×'],[52,'2×']].map(([f,t]) => `<button data-f="${f}" aria-pressed="${Math.abs(p.f35-f)<2}">${t}</button>`).join('')}</div><p class="mute">${p.exif?`Aus dem Foto gelesen: ${p.f35} mm`:'Zoomstufe wählen, mit der du fotografiert hast'}</p>`;
const resHtml = () => { if (!C.d) return `<p class="mute">${C.mode==='one'?'Zoomen mit zwei Fingern.':C.ph.length===2&&V.h.length===2?'Die beiden Fotos zeigen kaum Unterschied. Geh weiter zur Seite.':''}</p>`; const R = ranges(), off = R && !C.demo && R.mid<600 && Math.abs(R.mid-C.d)>Math.max(22,C.s*2.5); return `<div class="res"><span class="n">${C.d<100?C.d.toFixed(1).replace('.',','):r0(C.d)}</span><span class="pm">Meter ± ${Math.max(1,r0(C.s))}<br>${C.fused?'beide Methoden kombiniert':C.demo?'Übungsbild, echt sind 142 m':C.mode==='one'?'über die Fahnenhöhe':'über zwei Standorte'}</span></div>${off?`<p style="color:light-dark(#a62200,#ff9a80);font-size:15px">Laut Karte sind es bis zur Grünmitte ${r0(R.mid)} m. Prüf die Markierungen und die Zoomstufe.</p>`:''}`; };
const doneRow = () => `<div class="row"><button class="btn red" data-a="use" ${C.d?'':'disabled'}>Übernehmen</button><button class="btn lt" data-a="again">Neu messen</button></div>`;
const botOne = () => { const p = C.ph[0]; $('cbot').innerHTML = `<div id="resBox">${resHtml()}</div>${zoomChips(p)}${doneRow()}${C.demo?'':`<details><summary style="min-height:36px">Kamera eichen</summary><p class="mute">Kennst du die echte Entfernung, zum Beispiel an der 100-m-Marke der Range? Trag sie ein, dann misst die App künftig genauer.</p><div class="row" style="margin-top:8px"><input id="calD" type="number" inputmode="decimal" placeholder="Echte Meter" style="flex:1 1 120px;width:auto"><button class="btn lt" data-a="cal">Eichen</button></div></details>`}`; };
const botTwo = () => { const p = C.ph.at(-1);
  if (C.ph.length===1) $('cbot').innerHTML = `<h3>Jetzt zur Seite gehen</h3><p class="mute">Quer zur Fahne, je weiter desto genauer. Ideal sind 6 bis 10&nbsp;m.</p><div class="row" style="flex-wrap:nowrap"><label class="f" style="flex:1">Strecke (m)<input id="base" type="number" inputmode="decimal" step="0.1" value="${C.base}"></label><label class="f" style="flex:1">oder Schritte<input id="steps" type="number" inputmode="numeric" placeholder="à ${String(S.stepLen).replace('.',',')} m"></label></div><p class="mute">Wie weit ist der Punkt im Hintergrund weg?</p><div class="chips">${[[300,'Waldrand 300 m'],[800,'800 m'],[5000,'Berge, Horizont']].map(([d,t]) => `<button data-bg="${d}" aria-pressed="${C.bg===d}">${t}</button>`).join('')}</div>${zoomChips(p)}<label class="btn red" style="position:relative;width:100%">Zweites Foto${C.demo?' (Übung)':''}${C.demo?'<button data-a="demo2" style="position:absolute;inset:0" aria-label="Zweites Übungsfoto"></button>':'<input type="file" id="f2b" accept="image/*" '+(C.gal?'':'capture="environment"')+' style="position:absolute;inset:0;opacity:0;height:100%">'}</label>`;
  else $('cbot').innerHTML = `<div id="resBox">${resHtml()}</div>${zoomChips(p)}${doneRow()}`; };
const calcPhoto = () => {
  if (!C) return; C.d = null; C.fused = false;
  if (C.mode==='one') { if (V.h.length<2) return; const p = C.ph[0], f = fpx(p), px = Math.hypot(V.h[0].x-V.h[1].x,V.h[0].y-V.h[1].y); if (px<3) return; C.d = S.flagH*f/px; C.s = C.d*Math.hypot(1.2/px,.02,p.src==='live'&&S.cal.live===1?.06:.02); C.dh = null; if (p.pitch!=null) { const b = Math.max(V.h[0].y,V.h[1].y); C.dh = C.d*Math.tan(p.pitch-Math.atan((b-p.h/2)/f))+1.6; } }
  else { C.pts[C.ph.length-1] = V.h.map(h => h.x); if (C.ph.length<2 || V.h.length<2) return; const az = k => { const p = C.ph[k], f = fpx(p), [t,r] = C.pts[k]; return Math.atan((t-p.w/2)/f)-Math.atan((r-p.w/2)/f); }, dl = Math.abs(az(1)-az(0)), bg = Math.atan(C.base/C.bg); if (dl<.0015) { $('resBox').innerHTML = resHtml(); return; } C.d = C.base/Math.tan(dl+bg); C.s = C.d*Math.hypot(2/(fpx(C.ph[0])*dl),.04,C.bg<2000?bg/dl*.25:0); C.dh = null; }
  if (!C.demo) { const o = photo[C.mode==='one'?'two':'one']; if (o && o.key===hole().key && Date.now()-o.t<6e5 && Math.abs(o.d-C.d)<3*Math.hypot(o.s,C.s)) { C.raw = {d:C.d,s:C.s}; const a = 1/o.s**2, b = 1/C.s**2; C.d = (o.d*a+C.d*b)/(a+b); C.s = 1/Math.sqrt(a+b); C.fused = true; } else C.raw = {d:C.d,s:C.s}; }
  const rb = $('resBox'); if (rb) { rb.innerHTML = resHtml(); const u = $('cbot').querySelector('[data-a=use]'); if (u) u.disabled = false; }
};
$('cbot').addEventListener('click', e => { const b = e.target.closest('button'); if (!b||!C) return; const d = b.dataset, re = () => { C.mode==='one'?botOne():botTwo(); calcPhoto(); };
  if (d.f) { for (const p of C.ph) if (p===C.ph.at(-1)||C.ph.length===1) p.f35 = +d.f; re(); } else if (d.bg) { readBase(); C.bg = +d.bg; re(); } else if (d.a==='again') closeCam();
  else if (d.a==='demo2') { e.preventDefault(); readBase(); C.base = 6; C.ph.push(demoPic(2)); showPhoto(C.ph[1]); }
  else if (d.a==='cal') { const t = num($('calD').value); if (!(t>3)||!C.raw) return toast('Bitte erst markieren und eine Entfernung eintragen'); const k = t/C.raw.d; if (k<.6||k>1.6) return toast('Das passt nicht zusammen. Prüf Markierung und Zoomstufe.'); S.cal[C.ph[0].src] *= k; save(); photo = {}; re(); toast('Kamera geeicht'); }
  else if (d.a==='use' && C.d) { if (C.demo) { toast('Übung fertig, es wird nichts übernommen'); return closeCam(); } photo[C.mode] = {...C.raw,t:Date.now(),key:hole().key}; meas = {d:C.d,s:C.s,dh:C.dh,t:Date.now(),key:hole().key,p:player()}; target = null; navigator.vibrate?.(60); closeCam(); show('club'); } });
const readBase = () => { const s = num($('steps')?.value), b = num($('base')?.value); if (s>0) C.base = s*S.stepLen; else if (b>0) C.base = b; };
$('cbot').addEventListener('change', async e => { if (e.target.id==='f2b' && e.target.files[0]) { readBase(); const p = await loadFile(e.target.files[0]).catch(() => null); if (!p) return toast('Foto konnte nicht gelesen werden'); if (!p.exif) p.f35 = C.ph[0].f35; C.ph.push(p); showPhoto(p); } else if (e.target.id==='steps') { readBase(); $('base').value = C.base.toFixed(1); } else if (e.target.id==='base') $('steps').value = ''; });
for (const [id,m] of [['f1','one'],['f2','two'],['f3','ask']]) $(id).addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const p = await loadFile(f).catch(() => null); if (!p) return toast('Foto konnte nicht gelesen werden'); if (m==='ask') { $('dlg').innerHTML = '<h3>Wie willst du messen?</h3><div class="row"><button class="btn" id="m1">Ein Foto</button><button class="btn red" id="m2">Zwei Fotos</button></div>'; $('dlg').showModal(); $('m1').onclick = () => { $('dlg').close(); begin('one',p); }; $('m2').onclick = () => { $('dlg').close(); begin('two',p); C.gal = true; }; } else begin(m,p); });
/* Übungsbild: Fahne in 142 m, Sendemast in 5 km, f = 3000 px */
const demoPic = n => { const W=2000,H=1500,f=3000,c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'), sk=g.createLinearGradient(0,0,0,800); sk.addColorStop(0,'#5fa6d6'); sk.addColorStop(1,'#d8ecf3'); g.fillStyle=sk; g.fillRect(0,0,W,H);
  const off = n===2 ? 40 : 0, hill = (y,a,c2,s) => { g.fillStyle=c2; g.beginPath(); g.moveTo(0,H); for (let x=0;x<=W;x+=20) g.lineTo(x,y-a*Math.exp(-(((x-off-s)/330)**2))-18*Math.sin((x-off)/190)); g.lineTo(W,H); g.fill(); }; hill(760,190,'#8fb3b5',620); hill(780,120,'#6f9d92',1500);
  const mx = 1180+off; g.fillStyle='#4c5f60'; g.fillRect(mx-3,650,6,130); g.fillRect(mx-12,690,24,5); hill(840,22,'#2f6b48',1000); g.fillStyle='#4f9d5c'; g.fillRect(0,880,W,H); g.fillStyle='#63b46d'; g.beginPath(); g.ellipse(900,1010,620,56,0,0,7); g.fill(); g.fillStyle='#ecd596'; g.beginPath(); g.ellipse(1360,1050,150,26,0,0,7); g.fill();
  const az = Math.atan((mx-1000)/f), a1 = Math.atan((1180-1000)/f), t1 = Math.atan((930-1000)/f), tx = n===1 ? 930 : 1000+f*Math.tan(az+(t1-a1)-(Math.atan(6/142)-Math.atan(6/5000))), px = 2.13*f/142; g.fillStyle='#fff'; g.fillRect(tx-1.5,1000-px,3,px); g.fillStyle='#ff4b26'; g.beginPath(); g.moveTo(tx+1,1000-px); g.lineTo(tx+19,1000-px+6); g.lineTo(tx+1,1000-px+13); g.fill();
  return {img:c,w:W,h:H,fx:f,src:'demo',pitch:null}; };
$('try1').onclick = () => begin('one',demoPic(1)); $('try2').onclick = () => { begin('two',demoPic(1)); C.bg = 5000; };
$('cx').onclick = () => { closeCam(); show(camBack||'map'); };
/* Kamera wie beim iPhone: hinten misst, vorne trainiert. Gewechselt wird mit dem Dreh-Symbol. */
let camBack = 'map'; const camOpen = m => { if (view!=='cam') camBack = view; show('cam'); camMode(m); };
$('live').onclick = async () => {
  if (EMBED || !navigator.mediaDevices?.getUserMedia) return toast('Der Live-Sucher geht erst in der installierten Version. „Ein Foto“ funktioniert auch hier.');
  await startOri(); try { live = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:3840},height:{ideal:2160}},audio:false}); } catch { return toast('Kamera ist gesperrt oder belegt'); }
  const v = $('video'); v.srcObject = live; await v.play().catch(()=>{}); camUi({live:true}); hint('Fahne in den Rahmen und auslösen'); const t = live.getVideoTracks()[0], z = t.getCapabilities?.().zoom; V.zoom = 1;
  $('zoomBox').innerHTML = z && z.max>=2 ? [1,2,3].filter(k => k<=z.max).map(k => `<button data-z="${k}" aria-pressed="${k===1}">${k}×</button>`).join(' ') : ''; };
$('zoomBox').onclick = e => { const z = +e.target.dataset.z; if (!z||!live) return; live.getVideoTracks()[0].applyConstraints({advanced:[{zoom:z}]}).then(() => { V.zoom = z; for (const b of $('zoomBox').children) b.setAttribute('aria-pressed',+b.dataset.z===z); }).catch(()=>{}); };
$('shut').onclick = () => { const v = $('video'), c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v,0,0); const p = {img:c,w:c.width,h:c.height,src:'live',pitch}; p.fx0 = .751*Math.max(c.width,c.height)*(V.zoom||1); Object.defineProperty(p,'fx',{get(){ return this.fx0*S.cal.live; }}); begin('one',p); };
$('flagH').onchange = e => { S.flagH = clamp(num(e.target.value)||2.13,1,4); e.target.value = S.flagH; save(); };

/* ---------- Navigation und Dialoge ---------- */
const show = v => { if (view==='cam' && v!=='cam') closeCam(); view = v; for (const k of ['map','cam','club','score','stats']) { $('v-'+k).classList.toggle('on',k===v); const b = $('n-'+k); if (b) k===v ? b.setAttribute('aria-current','page') : b.removeAttribute('aria-current'); } if (v==='club') buildClub(); if (v==='score') drawScore(); if (v==='stats') drawStats(); if (v==='cam') closeCam(); if (v==='map' && map) map.resize(); draw(); if (v==='map') fit(); if (v!=='map'&&v!=='cam') $('v-'+v).scrollTop = 0; };
document.querySelector('nav').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.v==='home') openStart(1); else if (b.dataset.v==='cam') camOpen(S.camMode||'dist'); else show(b.dataset.v); };
$('prev').onclick = () => go(-1); $('next').onclick = () => go(1); $('rec').onclick = () => show('club'); $('wind').onclick = async () => { if (S.compass && !oriOn && !EMBED) await startOri(); setUp(S.mapUp==='north'?'hole':'north'); };
const setUp = u => { S.mapUp = u; save(); draw(); fit(true); toast(u==='north' ? (heading==null && !oriOn ? 'Karte genordet: Norden ist oben' : 'Karte genordet, sie dreht sich mit dir') : 'Spielrichtung ist oben, nur der Kompass dreht sich'); };
/* iOS erlaubt den Kompass nur nach einem Tippen: beim ersten Tipp auf der Karte einmal fragen */
document.addEventListener('click', () => { if (!EMBED && S.setup && S.compass && !oriOn && !oriNo && view==='map' && !$('start').classList.contains('on')) startOri(); });
$('back').onclick = () => { over = false; draw(); fit(true); };
$('iBtn').onclick = () => openInfo();
/* Wischen über Kopfleiste, Entfernungstafel oder Schlägerkarte wechselt das Loch */
{ let sx = null, sy = 0, swAt = 0; for (const el of [document.querySelector('#map-v .top') || $('holeBtn').parentNode,$('plate'),$('rec')]) { el.addEventListener('touchstart', e => { const t = e.touches[0]; sx = e.touches.length===1 ? t.clientX : null; sy = t.clientY; },{passive:true});
  el.addEventListener('touchend', e => { if (sx==null) return; const t = e.changedTouches[0], dx = t.clientX-sx, dy = t.clientY-sy; sx = null; if (Math.abs(dx)<60 || Math.abs(dx)<Math.abs(dy)*1.5 || over) return; const s = dx<0?1:-1, i = S.i+s; if (i<0 || i>=order().length) return; swAt = Date.now();
   for (const x of [$('plate'),$('rec')]) { x.classList.add(s>0?'swl':'swr'); setTimeout(() => x.classList.remove('swl','swr'),180); } go(s); },{passive:true}); }
  addEventListener('click', e => { if (Date.now()-swAt<400 && e.target.closest('.top,#plate,#rec')) { e.stopPropagation(); e.preventDefault(); } },true); }
$('grBtn').onclick = () => openGreen();
/* Kamera: hinten Entfernung messen, vorne Schwung filmen */
const camMode = m => { S.camMode = m; save(); for (const b of document.querySelectorAll('[data-cm]')) b.setAttribute('aria-pressed',b.dataset.cm===m); $('camDist').hidden = m!=='dist'; $('camSwing').hidden = m!=='swing'; $('swHand').innerHTML = [['R','Rechtshänder'],['L','Linkshänder']].map(([k,t]) => `<button data-hand="${k}" aria-pressed="${(S.hand||'R')===k}">${t}</button>`).join('');
  const cm = S.swMode==='clean'; $('swMode').innerHTML = [['norm','Normal'],['clean','Langsam & sauber']].map(([k,t]) => `<button data-swm="${k}" aria-pressed="${(S.swMode||'norm')===k}">${t}</button>`).join('');
  $('swClean').hidden = !cm; if (cm) $('swClubs').innerHTML = CLUBS.filter(c => S.inBag.includes(c[0])).map(c => `<button data-swc="${c[0]}" aria-pressed="${(S.swClub||'i7')===c[0]}">${c[4]}</button>`).join('');
  $('swViews').innerHTML = [['auto','Automatisch'],['face','Von vorne'],['dtl','Von hinten'],['tgt','Von der Zielseite']].map(([k,t]) => `<button data-swv="${k}" aria-pressed="${(S.swView||'auto')===k}">${t}</button>`).join(''); };
document.addEventListener('click', e => { const b = e.target.closest('[data-cm],[data-hand],[data-swv],[data-swm],[data-swc],#swGo,#swLive'); if (!b) return; if (b.dataset.cm) camMode(b.dataset.cm); else if (b.dataset.swm) { S.swMode = b.dataset.swm; save(); camMode('swing'); } else if (b.dataset.swc) { S.swClub = b.dataset.swc; save(); camMode('swing'); } else if (b.dataset.swv) { S.swView = b.dataset.swv; save(); camMode('swing'); } else if (b.dataset.hand) { S.hand = b.dataset.hand; save(); camMode('swing'); } else if (b.id==='swGo') { show('cam'); camMode('swing'); } else if (b.id==='swLive') SWING.swLive(); });
setTimeout(() => camMode(S.camMode||'dist'));
$('swFile').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) SWING.swFile(f); });
$('swSlowF').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) SWING.swSlow(f); });
$('gearBtn').innerHTML = GEAR; $('gearBtn').onclick = () => openSet();
$('plate').onclick = e => { if (e.target.closest('button')) return; over = false; if (map) flat(); if (meas) { meas = null; draw(); } fit(true); };
dlg.addEventListener('click', e => { if (e.target===dlg) dlg.close(); });
const LEGEND = (() => { const u = k => { const c = document.createElement('canvas'), d = PATS[k]; c.width = c.height = d.width; c.getContext('2d').putImageData(d,0,0); return `url(${c.toDataURL()}) 0 0/${d.width/2}px`; };
  return `<p class="mute">Legende</p><div class="leg">${[['Rough',`${u('dots')},#1f4b39`],['Fairway',`${u('hatch')},#2f6a4c`],['Grün','#8fce86'],['Abschlag','#2f6a4c;border-radius:2px'],['Bunker',CR],['Wasser',LAKE],['Wege',WAY],['Ideallinie',IDL],['Bäume','radial-gradient(circle,#2b6647 46%,'+CR+' 50%,#1f4b39 60%)']].map(([n,b]) => `<span><i style="background:${b}"></i>${n}</span>`).join('')}</div>`; })();
$('holeBtn').onclick = () => { const o = order(); dlg.innerHTML = chunks(o).map(([t,s]) => `<div><p class="mute" style="margin-bottom:6px">${t}</p><div class="grid9">${o.slice(s,s+9).map((h,n) => `<button data-i="${s+n}" aria-pressed="${s+n===S.i}">${COURSE.single?nm(h.key):n+1}</button>`).join('')}</div></div>`).join('')+
  `<p class="mute">Platz</p><div class="chips">${Object.values(COURSES).map(c => `<button data-course="${c.id}" aria-pressed="${c===COURSE}">${c.name}</button>`).join('')}</div><p class="mute">Runde</p><div class="chips">${COURSE.rounds.map(c => `<button data-combo="${c.id}" aria-pressed="${c.id===S.combo}">${c.t}</button>`).join('')}</div><p class="mute">Abschlag</p><div class="chips">${Object.entries(TEES).map(([k,v]) => `<button data-tee="${k}" aria-pressed="${k===S.tee}">${v}</button>`).join('')}</div>`+
  `<div class="row"><button class="btn red" data-a="new">Neue Runde</button><button class="btn lt" data-a="close">Schließen</button></div>`; delete dlg.dataset.info; dlg.showModal(); };
/* ---------- Einstellungen ---------- */
const MODES = [['solo','Nur die Bahn','Alles andere ist ausgeblendet'],['blur','Rest unscharf','Die Nachbarbahnen bleiben verschwommen sichtbar'],['all','Ganzer Platz','Alle Bahnen und Lochnummern']];
const LOGK = 'caddie-log', logs = () => { try { return JSON.parse(localStorage.getItem(LOGK)||'[]'); } catch { return []; } };
const logHtml = () => { const l = logs(); return `<p class="mute">Fehlerprotokoll</p>${l.length ? `<div class="log">${l.slice(-8).reverse().map(x => esc(`${x.t} ${x.m}`)).join('\n')}</div><div class="chips"><button data-a="logcopy">${l.length} ${l.length===1?'Eintrag':'Einträge'} kopieren</button><button data-a="logclear">Leeren</button></div>` : '<p>Bisher keine Fehler aufgetreten.</p>'}`; };
const tg = (id,t,s,on) => `<label class="tg"><input type="checkbox" id="${id}" ${on?'checked':''}><span>${t}<small class="mute">${s}</small></span></label>`;
const openSet = () => { const h = hole(), top = dlg.open && dlg.dataset.set ? dlg.scrollTop : 0; delete dlg.dataset.info; dlg.dataset.set = 1; dlg.innerHTML = `<h3 tabindex="-1" autofocus style="outline:0;font-size:30px">Einstellungen</h3>
  <div class="row"><button class="btn lt" data-a="editme">${esc(S.players[0].name)}, Vorgabe ${S.players[0].hcp}</button><button class="btn lt" data-a="editbag">${S.inBag.length+1} Schläger</button></div>
  <p class="mute">Karte zeigt</p><div class="chips">${MODES.map(([k,n]) => `<button data-mode="${k}" aria-pressed="${S.mapMode===k}">${n}</button>`).join('')}</div>
  <p class="mute">Karte ausrichten</p><div class="chips">${[['hole','Spielrichtung oben'],['north','Genordet, dreht mit']].map(([k,n]) => `<button data-up="${k}" aria-pressed="${S.mapUp===k}">${n}</button>`).join('')}</div>${EMBED?'':`<p class="mute">Kartenstil</p><div class="chips">${[['nat','Natur'],['plan','Plakat'],['lgl','Luftbild'],['esri','Luftbild Esri']].map(([k,n]) => `<button data-layer="${k}" aria-pressed="${S.layer===k}">${n}</button>`).join('')}</div>`}
  <div>${tg('sGps','GPS benutzen','Am Platz dein Standort, zu Hause planst du ab dem Abschlag',S.gps)}<button class="btn lt" data-a="gpsinfo" style="width:100%;margin-top:8px">Standort prüfen</button>${tg('sComp','Kompass','Dreht sich mit dir. Braucht die Erlaubnis für Bewegung und Ausrichtung',S.compass)}${tg('sBall','Ball automatisch erkennen','Fragt nach, wenn du nach einem Schlag stehen bleibst',S.autoBall)}${tg('sSun','Sonnenmodus','Mehr Kontrast und dickere Linien auf der Karte, für pralle Sonne',S.sun)}${tg('sTour','Turniermodus','Nur reine Entfernungen, ohne Höhe, Wind und Empfehlung. Ob das Handy erlaubt ist, entscheidet die Spielleitung',S.tour)}</div>
  ${LEGEND}<p class="mute">Bahn ${nm(h.key)} anpassen</p><div class="chips"><button data-a="setg">Grün versetzen</button><button data-a="sett">Abschlag versetzen</button><button data-a="reset">Zurücksetzen</button></div>
  <p class="mute">Sicherung</p><div class="chips"><button data-a="backup">Daten kopieren</button><button data-a="restore">Daten einfügen</button></div><textarea id="bk" rows="3" style="display:none" placeholder="Sicherung hier einfügen"></textarea>
  ${logHtml()}<p class="mute">Kartengrundlage: Platzdaten © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap-Mitwirkende</a> (ODbL). Luftbilder © LGL, www.lgl-bw.de, dl-de/by-2-0 und © Esri, Maxar. Höhen: Mapzen/AWS. Wetter: Open-Meteo.</p><p class="mute">Version ${VER}. Die App aktualisiert sich selbst, sobald du online bist.</p><button class="btn" data-a="close" style="width:100%">Fertig</button>`; if (!dlg.open) dlg.showModal(); dlg.scrollTop = top; };
dlg.addEventListener('close', () => { if (dlg.dataset.set) { if (view==='score') drawScore(); if (view==='stats') drawStats(); } delete dlg.dataset.set; });
dlg.addEventListener('change', e => { const i = e.target.id, v = e.target.checked; if (i==='sGps') { S.gps = v; setGps(v,true); } else if (i==='sComp') { S.compass = v; if (v) { oriNo = false; startOri(); } else heading = null; wSig = ''; } else if (i==='sBall') S.autoBall = v; else if (i==='sTour') S.tour = v; else if (i==='sSun') { S.sun = v; document.documentElement.classList.toggle('sun',v); sunMap(); } else if (e.target.dataset.shot) { S.tr[hole().key].b[+e.target.dataset.shot].c = e.target.value; } else return; save(); draw(); });
document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.closest('#score,#cbot,#start,#ball')) return; const d = b.dataset, h = hole();
  if (d.a==='close') dlg.close(); else if (d.a==='new') { dlg.close(); openStart(1); } else if (d.i!=null) { dlg.close(); go(+d.i-S.i); } else if (d.combo || d.course) { S.combo = d.combo || COURSES[d.course].rounds[0].id; S.i = 0; save(); lastFit = ''; go(0); dlg.close(); toast(rl(S.combo)); } else if (d.tee) { S.tee = d.tee; plan = {}; save(); dlg.close(); draw(); fit(); } else if (d.layer) { setLayer(d.layer); openSet(); } else if (d.up) { setUp(d.up); openSet(); } else if (d.mode) { S.mapMode = d.mode; save(); draw(); fit(true); openSet(); }
  else if (d.a==='set') openSet(); else if (d.a==='over') { dlg.close(); over = true; target = null; flat(); show('map'); fit(true); } else if (d.a==='editme') { dlg.close(); openStart('me',true); } else if (d.a==='editbag') { dlg.close(); openStart('bag',true); }
  else if (d.a==='ballhere') { const p = player(), T = S.tr[h.key], from = T?.b.at(-1)?.p || spot().t; if (dist(from,p) < 5) return toast(gpsLive()?'Du stehst noch am letzten Punkt':'Zieh erst den blauen Punkt zum Ball'); ballAdd(p,guess(dist(from,p))); openInfo(); }
  else if (d.rs) { const T = S.tr[h.key]; T.b.splice(+d.rs,1); T.putting = false; T.done = false; if (T.b.length<2) delete S.tr[h.key]; save(); draw(); openInfo(); }
  else if (d.a==='logcopy') { const t = logs().map(x => `${x.t} [${x.v}] ${x.m}`).join('\n')+`\n${navigator.userAgent}`; navigator.clipboard?.writeText(t).then(() => toast('Protokoll kopiert'),() => toast('Kopieren ging nicht')); }
  else if (d.a==='logclear') { localStorage.removeItem(LOGK); openSet(); } else if (d.a==='pic') roundPic(evR,evT);
  else if (d.a==='backup') { const t = JSON.stringify(S); navigator.clipboard?.writeText(t).then(() => toast('Sicherung kopiert. Füg sie zum Beispiel in Notizen ein.'),() => { $('bk').style.display = 'block'; $('bk').value = t; $('bk').select(); }); }
  else if (d.a==='restore') { const t = $('bk'); if (t.style.display==='none') { t.style.display = 'block'; t.value = ''; b.textContent = 'Übernehmen'; t.focus(); return; } try { const o = JSON.parse(t.value); if (!Array.isArray(o.players) || !Array.isArray(o.inBag)) throw 0; localStorage.setItem(KEY,JSON.stringify(o)); location.reload(); } catch { toast('Das ist keine gültige Sicherung'); } }
  else if (d.a==='setg'||d.a==='sett') { setMode = d.a==='setg'?'g':'t'; dlg.close(); draw(); } else if (d.a==='cancel') { setMode = null; draw(); } else if (d.a==='reset') { delete S.pos[h.key]; plan = {}; save(); dlg.close(); draw(); fit(true); }
  else if (d.a==='here') { if (gpsOn&&gps) { if (gps.a>12) return toast(`GPS noch zu ungenau (± ${r0(gps.a)} m)`); S.pos[h.key] = {...S.pos[h.key],g:gps.p}; save(); draw(); fit(true); toast('Grün gespeichert'); } else { setGps(true); toast('GPS startet. Tippe gleich nochmal.'); } }
  else if (d.a==='gps') setGps(true); else if (d.a==='gpsinfo') gpsDlg(); else if (d.a==='gpsretry') { S.gps = true; save(); G.raw = null; G.t = 0; G.told = false; gps = null; setGps(true,true); gpsBox(); }
  else if (d.a==='probe') { if (S.probe) { snapBack(); gpsUse(); toast('Probelauf beendet'); } else { S.probe = {s:JSON.parse(JSON.stringify(Object.fromEntries(SNAP.map(k => [k,S[k]])))),d:[0,0]}; delete S.tr[hole().key]; anchor(); gpsUse(); still = {p:null,t:0}; nope = null; toast('Los geht’s: Du stehst jetzt am Abschlag '+nm(hole().key)); } save(); dlg.close(); show('map'); fit(true); } });
for (const id of ['wS','wD']) $(id).addEventListener('change', () => { const s = num($('wS').value); if (s>=0) { S.wind = {s,d:+$('wD').value,t:S.wind?.t??null,at:Date.now(),src:'hand'}; save(); draw(); } });
$('wAuto').onclick = () => loadWx(true).then(() => { buildWind(); draw(); }); 
$('compBtn').onclick = async () => { if (EMBED) return toast('Der Kompass geht erst in der installierten Version.'); (await startOri()) ? toast('Halte das Handy flach') : toast('Bewegungssensor ist gesperrt'); };

/* ---------- Bag ---------- */
const bagRows = () => CLUBS.filter(has).map(c => { const a = S.shots[c[0]]||[], av = a.length ? r0(a.reduce((x,y)=>x+y,0)/a.length) : 0, o = []; for (let l=c[5]; l<=c[6]; l+=c[0]==='d'?.5:1) o.push(l); if (!o.includes(loft(c))) o.push(loft(c));
  return `<div class="br"><span class="club">${clubSvg(c)}</span><span><b>${c[1]}</b>${av?`<small class="mute">${a.length} gemessen, Ø ${av} m mit Roll</small>`:''}</span><select data-loft="${c[0]}" aria-label="Loft ${c[1]}">${o.map(l => `<option value="${l}"${l===loft(c)?' selected':''}>${deg(l)}</option>`).join('')}</select><input data-c="${c[0]}" type="number" inputmode="numeric" min="0" max="350" value="${carry(c)}" aria-label="${c[1]} Carry in Metern"></div>`; }).join('') + `<div class="br"><span class="club"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M70 70L80 0" stroke="#71837b" stroke-width="3.4"/><path d="M14 70h60q6 0 6 6v10q0 5-6 5H14q-5 0-5-5V75q0-5 5-5z" fill="#b4c3bd" stroke="#5c6f67"/><path d="M44 70v8" stroke="#ff4b26" stroke-width="4"/></svg></span><span><b>Putter</b><small class="mute">ist immer dabei</small></span></div>`;
const bagChange = e => { const d = e.target.dataset; if (d.loft) S.lofts[d.loft] = +e.target.value; else if (d.c) { const v = parseInt(e.target.value); if (d.c==='i7') S.i7 = clamp(v||130,40,230); else if (v>0) S.own[d.c] = clamp(v,10,350); else delete S.own[d.c]; } else return; save(); draw(); if (stStep==='bag' && $('start').classList.contains('on')) bagDraw(); else buildClub(); };
$('bag').addEventListener('change', bagChange);

/* ---------- Loch-Infos ---------- */
const rank = (h,N = order().length) => { const v = h.si; return v===1?'Schwerste Bahn der Runde':v===N?'Leichteste Bahn der Runde':v<=N/3?`Platz ${v} der schwersten Bahnen`:v>N*2/3?'Eine der leichteren Bahnen':'Mittlere Schwierigkeit'; };
const planOf = h => { const bag = CLUBS.filter(has).sort((x,y) => carry(y)-carry(x)), out = []; let rem = h.len; if (!bag.length) return out; const min = carry(bag.at(-1));
  for (let k=0;k<6 && rem>(k?25:12);k++) { const b = k ? bag.filter(c => c[0]!=='d') : bag; if (!b.length) break; const top = carry(b[0]); let c;
    if (rem<=top+6) c = b.reduce((x,y) => Math.abs(carry(y)-rem)<Math.abs(carry(x)-rem)?y:x); else { c = b[0]; const left = rem-top; if (h.par>3 && left>25 && left<min*.8) c = b.reduce((x,y) => Math.abs(rem-carry(y)-min*1.15)<Math.abs(rem-carry(x)-min*1.15)?y:x); }
    const part = carry(c)>rem*1.12; out.push({c,m:r0(Math.min(carry(c),rem)),part}); rem -= carry(c); } out.chip = rem>6 ? r0(rem) : 0; return out; };
const noteHtml = h => (NOTES[h.key]||[]).map(([t,q]) => `<p>${t} <span class="mute">(${q})</span></p>`).join('');
const profile = h => { const s = spot(h); if (EMBED || !s.g || !s.t) return ''; const ln = S.pos[h.key] ? [s.t,s.g] : [s.t,...s.line.slice(1,-1).filter(q => dist(q,s.g) < dist(s.t,s.g)-15),s.g], seg = []; let L = 0; for (let i=1;i<ln.length;i++) { const d = dist(ln[i-1],ln[i]); seg.push([L,d,ln[i-1],ln[i]]); L += d; }
  const P = [...Array(33)].map((_,k) => { const at = L*k/32, g = seg.find(q => at<=q[0]+q[1]+.01)||seg.at(-1), f = clamp((at-g[0])/g[1],0,1); return elev([g[2][0]+(g[3][0]-g[2][0])*f,g[2][1]+(g[3][1]-g[2][1])*f]); }); if (P.some(v => v==null)) return '<p class="mute">Höhenprofil lädt …</p>';
  const lo = Math.min(...P), hi = Math.max(...P,lo+12), X = k => 10+k*10, Y = v => 84-(v-lo)/(hi-lo)*52, dh = P[32]-P[0], pts = P.map((v,k) => X(k)+' '+Y(v).toFixed(1)).join('L');
  return `<svg viewBox="0 0 340 112" style="width:100%;display:block" role="img" aria-label="Höhenprofil vom Abschlag zum Grün"><path d="M${pts}L330 96L10 96Z" fill="#57a867"/><path d="M${pts}" fill="none" stroke="#1a4a3a" stroke-width="3"/><circle cx="10" cy="${Y(P[0])}" r="5" fill="#1d74ff"/><path d="M330 ${Y(P[32])}v-26l-15 6 15 6" fill="#ff4b26" stroke="#ff4b26" stroke-width="2"/><g font-family="BC,sans-serif" font-weight="600" font-size="14" fill="currentColor"><text x="10" y="110">Abschlag</text><text x="330" y="110" text-anchor="end">Grün</text></g></svg><p><b>${Math.abs(dh)<2?'Etwa eben':`${r0(Math.abs(dh))} m ${dh>0?'bergauf':'bergab'}`}</b> <span class="mute">vom Abschlag zum Grün, grob aus dem Geländemodell</span></p>`; };
const infoHtml = h => { const lp = CS(h.key).loops[h.L], pl = planOf(h), hz = hole().key===h.key ? hazards() : [], T = S.tr[h.key], mx = Math.max(...Object.values(lp.len).map(l => l[h.n])), unk = CS(h.key).checked===false ? '<p class="mute">Par, Schwierigkeit und Meter für diesen Platz sind noch nicht mit der Scorekarte vom Club abgeglichen.</p>' : '';
  return `<div class="ih" tabindex="-1" autofocus style="outline:0"><b>${nm(h.key)}</b><span><strong>Par ${h.par}, ${h.len} m</strong><br>${rank(h)} (HCP ${h.si})</span></div><div class="row"><button class="btn lt" data-a="over">Übersicht vom Platz</button></div>${noteHtml(h)||`<p class="mute">Zu dieser Bahn habe ich keine Beschreibung gefunden. ${lp.name}: ${ABOUT[h.L]}</p>`}<div id="prof">${profile(h)}</div>${S.tour?'':grHtml(h)}
  ${S.tour||!pl.length?'':`<h3>So könntest du sie spielen</h3><div class="plan">${pl.map((p,k) => `<div><span class="club">${clubSvg(p.c)}</span><b>${p.c[1]}</b><small>${p.part?'Teilschwung, ':''}${p.m} m</small></div>`).join('')}</div><p class="mute">${pl.length} ${pl.length===1?'Schlag':'Schläge'}${pl.chip?` und ein Chip über etwa ${pl.chip} m`:' bis zum Grün'}, gerechnet mit Scorekarten-Länge und deinen Weiten. Ohne Hang, Knick und Hindernisse.</p>`}
  <h3>Deine Schläge</h3>${T&&T.b.length>1?T.b.slice(1).map((b,k) => `<div class="br sh"><b class="n">${k+1}</b><select data-shot="${k+1}" aria-label="Schläger für Schlag ${k+1}">${CLUBS.filter(c => has(c)||c[0]===b.c).map(c => `<option value="${c[0]}"${c[0]===b.c?' selected':''}>${c[1]}</option>`).join('')}</select><b class="n">${r0(dist(T.b[k].p,b.p))} m</b><button class="mute" data-rs="${k+1}" aria-label="Schlag ${k+1} löschen">✕</button></div>`).join(''):`<p class="mute">Noch keine gespeichert. Mit GPS fragt die App, sobald du am Ball stehen bleibst.</p>`}<button class="btn lt" data-a="ballhere" style="width:100%">Ball hier speichern</button>
  <h3>Längen</h3>${unk}<div>${Object.entries(TEES).map(([t,n]) => `<div class="tl"><span>${n}</span><i style="width:${(lp.len[t]||lp.len.g)[h.n]/mx*100}%;${t===S.tee?'background:var(--flag)':''}"></i><b>${(lp.len[t]||lp.len.g)[h.n]} m</b></div>`).join('')}</div>
  ${hz.length?`<h3>Hindernisse ab deiner Position</h3>${hz.map(x => `<div class="hz"><span>${x.t}, ${x.s}</span><b>${r0(x.f)} m</b><span class="mute">drüber ab ${r0(x.b)} m</span></div>`).join('')}`:''}
  <label class="f">Deine Notiz zu ${nm(h.key)}<textarea id="note" data-key="${h.key}" rows="2" maxlength="300" placeholder="Zum Beispiel: links bleiben, Grün fällt nach rechts">${esc(S.notes[h.key]||'')}</textarea></label>`; };
/* ---------- Grün-Neigung aus dem Geländemodell (gruen.js) ----------
   Farben wie bei Grünkarten üblich: je ein Prozent Neigung eine Farbe, über 7 % pink. Pfeile zeigen, wohin der Ball rollt. */
const GCOL = ['#a3aea9','#2fa8ff','#1f6fd1','#22c45a','#2f7d1f','#e53935','#ff8a00','#e91e8c'];
const hasGr = k => typeof GH!=='undefined' && GH[k] && GR[GH[k][0]];
const grHtml = (h,big) => { if (!hasGr(h.key)) return ''; const [, fb, lr, med, steep] = GH[h.key], cm = v => `${Math.abs(v)} cm`;
  const t1 = Math.abs(fb)<8 ? 'Von vorne nach hinten fast eben' : fb>0 ? `Hinten ${cm(fb)} höher als vorne, Putts von hinten werden schnell` : `Vorne ${cm(fb)} höher als hinten, das Grün fällt von dir weg`;
  const t2 = Math.abs(lr)<8 ? 'quer kaum Neigung' : lr>0 ? `links ${cm(lr)} höher, Bälle laufen nach rechts` : `rechts ${cm(lr)} höher, Bälle laufen nach links`;
  return `${big?'':'<h3>Das Grün</h3>'}<div class="grv"><canvas id="grCv" aria-label="Neigungskarte des Grüns, Anspiel von unten"></canvas></div>
  <div class="grl">${GCOL.map((c,k) => `<span><i style="background:${c}"></i>${k<7?k:'7+'}</span>`).join('')}<small>% Neigung</small></div>
  <p><b>${t1}</b>, ${t2}. Im Schnitt ${String(med).replace('.',',')} % Neigung.</p>${steep>30?'<p class="mute">Am Rand teils steiler als 5 %. Da ist wohl Vorgrün oder eine Böschung mit drin.</p>':''}
  <p class="mute">Berechnet aus dem Geländemodell des Landes von 2023, Höhen auf etwa ±15 cm genau. Gut für die grobe Richtung, nicht für jeden Break.</p>`; };
const drawGreen = (key,cv = $('grCv'),mini = false) => { if (!cv || !hasGr(key)) return; const H = PL.holes[key], gi = GH[key][0], [lon0,lat0,w,h,b64] = GR[gi], B = Uint8Array.from(atob(b64),c => c.charCodeAt(0));
  const W = cv.clientWidth || 320, Hh = mini ? (cv.clientHeight||W) : Math.round(W*.92), dpr = Math.min(3,devicePixelRatio||1); cv.width = W*dpr; cv.height = Hh*dpr; if (!mini) cv.style.height = Hh+'px'; const g = cv.getContext('2d'); g.scale(dpr,dpr);
  const kx = 111320*Math.cos(lat0*rad), ky = 111320, L = H.line, th = bear(L[L.length-2],L[L.length-1])*rad, su = Math.sin(th), cu = Math.cos(th);
  const cx0 = lon0+(w-1)/2/kx, cy0 = lat0+(h-1)/2/ky, loc = p => { const x = (p[0]-cx0)*kx, y = (p[1]-cy0)*ky; return [x*cu-y*su, x*su+y*cu]; }; /* x nach rechts, y in Spielrichtung */
  const poly = (H.poly || []).map(loc), ext = Math.max(...poly.flatMap(p => [Math.abs(p[0]),Math.abs(p[1])]), w/2, h/2), sc = Math.min(W,Hh)/2/(ext+(mini?1:3)), X = p => W/2+p[0]*sc, Y = p => Hh/2-p[1]*sc;
  g.fillStyle = '#1f4b39'; g.fillRect(0,0,W,Hh);
  /* Zellen erst klein malen, dann gedreht und geglättet hochziehen */
  const o = document.createElement('canvas'); o.width = w; o.height = h; const og = o.getContext('2d'), id = og.createImageData(w,h);
  for (let r = 0; r<h; r++) for (let c = 0; c<w; c++) { const v = B[r*w+c], q = ((h-1-r)*w+c)*4; if (v===255) continue; const k = Math.min(7,Math.floor((v>>4)/2)), col = GCOL[k]; id.data[q] = parseInt(col.slice(1,3),16); id.data[q+1] = parseInt(col.slice(3,5),16); id.data[q+2] = parseInt(col.slice(5,7),16); id.data[q+3] = 255; }
  og.putImageData(id,0,0); g.save(); if (poly.length) { g.beginPath(); poly.forEach((p,k) => g[k?'lineTo':'moveTo'](X(p),Y(p))); g.closePath(); g.clip(); }
  g.translate(W/2,Hh/2); g.rotate(-th); g.scale(sc,sc); g.imageSmoothingEnabled = true; g.drawImage(o,-w/2,-h/2,w,h); g.restore();
  /* Pfeile alle 2 m */
  g.strokeStyle = 'rgba(255,255,255,.9)'; g.fillStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.4; const inP = (x,y) => !poly.length || inPoly([x,y],poly);
  if (!mini) for (let r = 1; r<h; r+=2) for (let c = 1; c<w; c+=2) { const v = B[r*w+c]; if (v===255 || (v>>4)<1) continue; const p = loc([lon0+c/kx, lat0+r/ky]); if (!inP(p[0],p[1])) continue;
    const a = (v&15)/16*2*Math.PI, dx = Math.cos(a), dy = Math.sin(a), rx = dx*cu-dy*su, ry = dx*su+dy*cu, l = Math.min(.9,.35+(v>>4)*.05), x = X(p), y = Y(p), ex = x+rx*sc*l, ey = y-ry*sc*l;
    g.beginPath(); g.moveTo(x-rx*sc*l*.6,y+ry*sc*l*.6); g.lineTo(ex,ey); g.stroke(); const an = Math.atan2(-(ry),rx); g.beginPath(); g.moveTo(ex,ey); g.lineTo(ex-5*Math.cos(an-.5),ey-5*Math.sin(an-.5)); g.lineTo(ex-5*Math.cos(an+.5),ey-5*Math.sin(an+.5)); g.fill(); }
  if (poly.length) { g.beginPath(); poly.forEach((p,k) => g[k?'lineTo':'moveTo'](X(p),Y(p))); g.closePath(); g.strokeStyle = '#f3ecd6'; g.lineWidth = mini ? 1.5 : 2.5; g.stroke(); } if (mini) return;
  const f = loc(spot(holeOf(key)).g || H.g), fx = X(f), fy = Y(f); g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(fx,fy); g.lineTo(fx,fy-26); g.stroke(); g.fillStyle = '#ff4b26'; g.beginPath(); g.moveTo(fx+1,fy-26); g.lineTo(fx+17,fy-21); g.lineTo(fx+1,fy-16); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(fx,fy,3,0,7); g.fill();
  g.fillStyle = 'rgba(243,236,214,.85)'; g.font = '600 13px B'; g.textAlign = 'center'; g.fillText('Anspiel',W/2,Hh-10); g.beginPath(); g.moveTo(W/2,Hh-40); g.lineTo(W/2-7,Hh-28); g.lineTo(W/2+7,Hh-28); g.fill(); };
const openGreen = () => { const h = hole(); delete dlg.dataset.info; dlg.innerHTML = `<h3 tabindex="-1" autofocus style="outline:0">Grün ${nm(h.key)}</h3>${grHtml(h,true)}<button class="btn" data-a="close" style="width:100%">Zur Karte</button>`; dlg.showModal(); dlg.scrollTop = 0; requestAnimationFrame(() => drawGreen(h.key)); };
const openInfo = () => { const h = hole(); dlg.innerHTML = infoHtml(h)+'<button class="btn" data-a="close" style="width:100%">Zur Karte</button>'; dlg.dataset.info = h.key; dlg.showModal(); dlg.scrollTop = 0; requestAnimationFrame(() => drawGreen(h.key)); };
document.addEventListener('change', e => { if (e.target.id==='note') { const k = e.target.dataset.key, v = e.target.value.trim(); if (v) S.notes[k] = v; else delete S.notes[k]; save(); } });

/* ---------- Setup (einmal) und Rundenstart ---------- */
let stStep = 'round', stEdit = false, stI = 0, stCombo = S.combo; const STEPS = [['me','Du'],['bag','Schläger'],['map','Karte']];
const openStart = (n,edit=false) => { if (n===1) n = S.setup ? 'course' : 'me'; stStep = n; stEdit = edit; stCombo = S.combo; stI = 0; stAuto = true; if (n==='round'||n==='course') { const c = nearC(); if (c && c!==CS(stCombo)) stCombo = c.rounds[0].id; if (S.gps && !gpsOn && S.setup) setGps(true,true); } $('start').classList.add('on'); stDraw(); $('stBody').scrollTop = 0; };
const stHoles = () => { const c = S.combo, t = S.tee; S.combo = stCombo; if (!CS(stCombo).tees[S.tee]) S.tee = 'g'; const o = order(); S.combo = c; S.tee = t; return o; };
let stAuto = true;
const stFoot = (next,back) => { $('stFoot').innerHTML = stEdit ? '<button class="btn red" data-st="done">Fertig</button>' : (back?`<button class="btn lt" data-st="${back}" style="flex:0 0 100px">Zurück</button>`:'')+next; };
const stDraw = () => { const b = $('stBody'), me = S.players[0], ix = STEPS.findIndex(s => s[0]===stStep); $('stTabs').innerHTML = stEdit || ix<0 ? '' : STEPS.map((s,k) => `<span class="${k<=ix?'on':''}">${s[1]}</span>`).join('');
  if (stStep==='me') { b.innerHTML = `<h2>Wer spielt?</h2><p class="mute">Das fragt die App nur einmal. Alles bleibt auf diesem Handy, du brauchst kein Konto.</p><label class="f" style="margin-top:16px">Dein Name<input id="meName" maxlength="14" autocomplete="given-name" value="${me.name==='Ich'?'':esc(me.name)}" placeholder="Name"></label><label class="f" style="margin-top:14px">Deine Spielvorgabe<input id="meHcp" type="number" inputmode="numeric" value="${me.hcp}"></label><p class="mute" style="margin-top:8px">Die steht im Clubhaus oder in deiner Golf-App. Weißt du sie nicht, nimm dein Handicap gerundet.</p><h3>Wo schlägst du meistens ab?</h3><div class="chips">${Object.entries(TEES).map(([k,v]) => `<button data-stt="${k}" aria-pressed="${k===S.tee}">${v}</button>`).join('')}</div>`; stFoot('<button class="btn red" data-st="bag">Weiter</button>'); }
  else if (stStep==='map') { b.innerHTML = `<h2>Was soll die Karte zeigen?</h2><p class="mute">Du kannst das später in den Einstellungen ändern.</p><div class="mps">${MODES.map(([k,n,t]) => `<button data-mm="${k}" aria-pressed="${S.mapMode===k}">${mini('C4',{mode:k,w:118,hh:250})}<b>${n}</b><span>${t}</span></button>`).join('')}</div>`; stFoot('<button class="btn red" data-st="course">Fertig</button>','bag'); }
  else if (stStep==='course') { const near = nearC(), played = S.sc.some(x => x && Object.keys(x).length), cs = Object.values(COURSES).sort((x,y) => (y===near)-(x===near)), hr = new Date().getHours();
    const tile = (k,t,d,ic) => `<button class="hubt" data-hub="${k}"><span class="hubi">${ic}</span><b>${t}</b><span>${d}</span></button>`;
    b.innerHTML = `<h2>${hr<11?'Guten Morgen':hr<18?'Hallo':'Guten Abend'}${me.name==='Ich'?'':', '+esc(me.name)}</h2>
    ${played?`<button class="hubr" data-st="resume"><span><b>Runde fortsetzen</b><span>${rl(S.combo)} · Loch ${nm(hole().key)}</span></span><em>›</em></button>`:''}
    <div class="hubc" aria-label="Plätze, zum Wechseln wischen">${cs.map(c => `<button class="hubk" data-stpick="${c.id}" aria-label="${c.name}: Runde starten"><img src="${c.img}" alt="" decoding="async">${near===c?'<i>Du bist hier</i>':''}<span class="cpt"><b>${c.name}</b><span class="hubo"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>${c.ort}</span><span>${c.sub}</span></span></button>`).join('')}</div>
    <div class="hubdots">${cs.map((c,k) => `<i class="${k?'':'on'}"></i>`).join('')}</div>
    <button class="hubgo" data-stpick="${cs[0].id}"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M6 3v18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M7 3.5l12 5-12 5z" fill="var(--flag)"/></svg>Runde starten<small>${cs[0].name}</small></button>
    <div class="hubg">${tile('swing','Schwung trainieren','Frontkamera, Score und Tipps',ICON_SWING)}${tile('dist','Entfernung messen','Fahne anpeilen mit der Kamera',ICON_FLAG)}${tile('stats','Mein Spiel','Statistik, Baustellen, Schlägerweiten',ICON_STATS)}${tile('sim','Platz-Simulator','Hetzenhof A in 3D, mit deinem Schwung','<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18c4-3 8-4 18-3"/><path d="M14 15V4l5 2.5-5 2.5"/><circle cx="7" cy="12" r="1.6" fill="currentColor"/><path d="M8.5 10.5c1.5-3 3-4.5 5-5"  stroke-dasharray="1.5 2"/></svg>')}</div>
    <p class="mute" style="margin-top:14px">Luftbilder © LGL, www.lgl-bw.de, dl-de/by-2-0</p>`; stFoot('');
    const hc = b.querySelector('.hubc'); hc.onscroll = () => { const k = Math.round(hc.scrollLeft/(hc.firstElementChild.offsetWidth+12)); b.querySelectorAll('.hubdots i').forEach((x,j) => x.classList.toggle('on',j===k)); const c = cs[Math.min(k,cs.length-1)], g = b.querySelector('.hubgo'); if (g.dataset.stpick!==c.id) { g.dataset.stpick = c.id; g.querySelector('small').textContent = c.name; } }; }
  else if (stStep==='round') { const SC = CS(stCombo), near = nearC(), o = stHoles(), h = o[stI]||o[0], played = S.sc.some(x => x && Object.keys(x).length);
    b.innerHTML = `${played?`<button class="btn lt" data-st="resume" style="width:100%;margin-bottom:18px">Runde fortsetzen bei ${nm(hole().key)}</button>`:''}<h2>Welche Löcher spielst du?</h2>
    <button class="cban" data-st="course" aria-label="Platz wechseln, gewählt ist ${SC.name}"><img src="${SC.img}" alt=""><span><b>${SC.name}</b><span>${near===SC?'Du bist hier':SC.ort}</span></span><em>Wechseln</em></button>
    <div class="loops">${SC.rounds.map(R => { const ps = R.parts.flatMap(([L,ns]) => ns.map(n => SC.loops[L].par[n])); return `<button data-stc="${R.id}" aria-pressed="${R.id===stCombo}"><b>${R.t}</b>${SC.single?'':`<span>${R.parts.map(([L]) => SC.loops[L].name).join(', ')}</span>`}<span>${ps.length} Loch, Par ${ps.reduce((p,q) => p+q,0)}</span></button>`; }).join('')}</div>
    <h3>Wo startest du?</h3>${chunks(o,stCombo).map(([t,s]) => `<p class="mute">${t}</p><div class="grid9">${o.slice(s,s+9).map((x,n) => `<button data-sti="${s+n}" aria-pressed="${s+n===stI}" aria-label="Loch ${nm(x.key)}, Par ${x.par}">${SC.single?nm(x.key):n+1}</button>`).join('')}</div>`).join('')}
    <div class="peek pk2"><div>${mini(h.key,{w:96,hh:150})}</div><div><div class="ih"><b>${nm(h.key)}</b><span><strong>Par ${h.par}, ${h.len} m</strong><br>${rank(h,o.length)}</span></div>${noteHtml(h)||`<p>${ABOUT[h.L]}</p>`}${S.notes[h.key]?`<p><b>Deine Notiz:</b> ${esc(S.notes[h.key])}</p>`:''}</div></div>
    <h3>Wer spielt mit?</h3><div class="chips">${S.players.map((p,i) => `<button data-stp="${i}">${esc(p.name)}</button>`).join('')}${S.players.length<4?'<button data-stp="new" aria-label="Spieler hinzufügen"><b>+</b></button>':''}</div>
    <h3>Abschlag</h3><div class="chips">${Object.entries(SC.tees).map(([k,v]) => `<button data-stt="${k}" aria-pressed="${k===S.tee}">${v}</button>`).join('')}</div>
    <div class="bagl"><span><b>${S.inBag.length+1} Schläger dabei</b><span class="mute">${CLUBS.filter(has).map(c => c[4]).join(', ')}, Putter</span></span><button class="btn lt" data-st="bagonce">Ändern</button></div>`; stFoot('<button class="btn red" data-st="go">Runde starten</button>'); }
  else { b.innerHTML = `<h2>Was hast du dabei?</h2><p class="mute">Zieh die beiden Griffe nach links und rechts oder tippe einzelne Schläger an.</p><div class="chips" id="sets"><button data-set="half">Halbsatz</button><button data-set="full">Ganzer Satz</button><button data-set="seven">Nur Eisen 7</button></div>
    <div id="bar"></div><p id="cnt" class="mute"></p><div id="tiles"></div>
    <section style="margin-top:20px"><h3>Wie weit fliegt dein Eisen 7?</h3><div class="row" style="flex-wrap:nowrap"><input id="r7" type="range" min="60" max="190" step="5" value="${S.i7}" aria-label="Carry Eisen 7"><b class="n" id="o7" style="font-size:38px;min-width:104px;text-align:right">${S.i7} m</b></div><p class="mute">Gemeint ist der Flug ohne Ausrollen. Daraus schätze ich alle anderen Weiten über den Loft.</p></section>
    <section><h3>Loft und Weiten anpassen</h3><p class="mute">Der Loft steht oft auf der Sohle. Hat dein Wedge nur eine Gradzahl, nimm den Namen mit dem nächsten Loft. Gap und Approach Wedge sind fast dasselbe, die meisten haben höchstens eins davon.</p><div class="bl" id="stBag"></div></section>`;
    stFoot('<button class="btn red" data-st="map">Weiter</button>','me'); bagDraw(); } };
const meSave = () => { if (stStep!=='me' || !$('meName')) return; S.players[0] = {name:$('meName').value.trim()||'Ich',hcp:clamp(parseInt($('meHcp').value)||0,-10,72)}; save(); };
const span = () => { const ix = CLUBS.map((c,k) => has(c)?k:-1).filter(k => k>=0); return ix.length ? [ix[0],ix.at(-1)] : [8,8]; };
const bagDraw = () => { const N = CLUBS.length, [lo,hi] = span(), mx = Math.max(...CLUBS.map(carry));
  $('bar').innerHTML = `<div class="cols">${CLUBS.map((c,k) => `<button data-t="${c[0]}" aria-pressed="${has(c)}" aria-label="${c[1]}, ${deg(loft(c))}" ${c[0]==='i7'?'class="mid"':''}><i style="height:${Math.max(8,r0(carry(c)/mx*134))}px"></i><span>${c[4]}</span></button>`).join('')}</div><div class="rail"><div class="fill" style="left:${lo/N*100}%;right:${(N-1-hi)/N*100}%"></div><button class="grip" data-g="0" aria-label="Längster Schläger" style="left:${lo/N*100}%"></button><button class="grip" data-g="1" aria-label="Kürzester Schläger" style="left:${(hi+1)/N*100}%"></button></div><div class="ends"><span>lang, wenig Loft</span><span>kurz, viel Loft</span></div>`;
  const n = S.inBag.length+1; $('cnt').innerHTML = n>14 ? `<b>${n} Schläger mit Putter.</b> Erlaubt sind höchstens 14.` : `${n} Schläger mit Putter`;
  $('tiles').innerHTML = CLUBS.map(c => `<button data-t="${c[0]}" aria-pressed="${has(c)}"><span class="club">${clubSvg(c)}</span><b>${c[1].replace('Pitching Wedge','Pitching W.').replace('Approach Wedge','Approach W.')}</b><small>${deg(loft(c))} · ${carry(c)} m</small></button>`).join(''); $('stBag').innerHTML = bagRows(); };
const toggle = id => { S.inBag = S.inBag.includes(id) ? S.inBag.filter(x => x!==id) : [...S.inBag,id]; save(); bagDraw(); };
let stRet = null, grip = null, gx = null; const st = $('start');
const gripTo = k => { let [lo,hi] = span(); k = clamp(k,0,CLUBS.length-1); const ids = new Set(S.inBag); if (grip===0) { k = Math.min(k,hi); CLUBS.forEach((c,i) => { if (i>=k && i<lo) ids.add(c[0]); if (i<k) ids.delete(c[0]); }); } else { k = Math.max(k,lo); CLUBS.forEach((c,i) => { if (i<=k && i>hi) ids.add(c[0]); if (i>k) ids.delete(c[0]); }); } ids.add(CLUBS[k][0]); const q = CLUBS.map(c => c[0]).filter(x => ids.has(x)); if (q.join()!==S.inBag.join()) { S.inBag = q; bagDraw(); } };
st.addEventListener('pointerdown', e => { const g = e.target.closest('.grip'); if (g) { grip = +g.dataset.g; gx = e.clientX; e.preventDefault(); } });
addEventListener('pointermove', e => { if (grip==null || stStep!=='bag') return; const r = $('bar').getBoundingClientRect(); /* liegen beide Griffe an einem Schläger, entscheidet die Zugrichtung */ if (gx!=null) { const d = e.clientX-gx, [lo,hi] = span(); if (Math.abs(d)<5) return; if (lo===hi) grip = d<0?0:1; gx = null; } const k = Math.round((e.clientX-r.left)/r.width*CLUBS.length); gripTo(grip ? k-1 : k); });
for (const t of ['pointerup','pointercancel']) addEventListener(t, () => { if (grip!=null) { grip = null; save(); } });
st.addEventListener('keydown', e => { const g = e.target.closest?.('.grip'), d = e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0; if (!g||!d) return; grip = +g.dataset.g; gripTo(span()[grip]+d); const id = grip; grip = null; save(); st.querySelector(`[data-g="${id}"]`).focus(); });
st.addEventListener('input', e => { if (e.target.id==='r7') { S.i7 = +e.target.value; $('o7').textContent = S.i7+' m'; } });
st.addEventListener('change', e => { if (e.target.id==='r7') { save(); bagDraw(); } else { bagChange(e); if (e.target.dataset.c==='i7') { $('r7').value = S.i7; $('o7').textContent = S.i7+' m'; } } });
st.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.stpick) { stAuto = false; const c = COURSES[d.stpick]; if (CS(stCombo)!==c) { stCombo = c.rounds[0].id; stI = 0; } if (!c.tees[S.tee]) S.tee = 'g'; stStep = 'round'; stDraw(); $('stBody').scrollTop = 0; } else if (d.stc) { stCombo = d.stc; stI = 0; stDraw(); } else if (d.stcourse) { stAuto = false; stCombo = COURSES[d.stcourse].rounds[0].id; stI = 0; if (!COURSES[d.stcourse].tees[S.tee]) S.tee = 'g'; stDraw(); } else if (d.sti!=null) { stI = +d.sti; stDraw(); } else if (d.stt) { meSave(); S.tee = d.stt; plan = {}; save(); stDraw(); } else if (d.mm) { S.mapMode = d.mm; save(); stDraw(); } else if (d.stp) playerDlg(d.stp==='new'?undefined:+d.stp);
  else if (d.t) toggle(d.t); else if (d.set) { S.inBag = d.set==='seven' ? ['i7'] : [...SETS[d.set]]; save(); bagDraw(); }
  else if (['me','bag','map','round','course'].includes(d.st)) { meSave(); if ((d.st==='round'||d.st==='course') && !S.inBag.length) return toast('Wähl mindestens einen Schläger'); if (d.st==='round'||d.st==='course') { S.setup = 1; save(); navigator.storage?.persist?.().catch(()=>{}); } const k = [stCombo,stI]; stStep = d.st; [stCombo,stI] = k; stDraw(); $('stBody').scrollTop = 0; } else if (d.st==='bagonce') { const k = [stCombo,stI]; stStep = 'bag'; stEdit = true; stRet = k; stDraw(); $('stBody').scrollTop = 0; }
  else if (d.st==='resume') { S.started = Date.now(); save(); if (S.gps) setGps(true,true); stClose(); show('map'); } else if (d.st==='done') { meSave(); save(); if (stRet) { [stCombo,stI] = stRet; stRet = null; stEdit = false; stStep = 'round'; stDraw(); return; } stClose(); if (view==='club') buildClub(); if (view==='score') drawScore(); }
  else if (d.st==='go') { if (!S.inBag.length) return toast('Wähl mindestens einen Schläger'); if (S.compass && !EMBED) startOri(); archive(); nope = null; S.combo = stCombo; S.i = stI; S.started = Date.now(); target = null; meas = null; photo = {}; plan = {}; lastFit = ''; save(); if (S.gps) setGps(true,true); stClose(); show('map'); fit(true); } });
const ICON_SWING = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="4.5" r="2"/><path d="M12 7v7l-3 7M12 14l3 7M12 9l-5 3M12 9l6-4"/></svg>', ICON_FLAG = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4M5 4l12 4-12 4"/><path d="M14 18h6M17 15v6"/></svg>', ICON_STATS = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>';
/* Hub-Kacheln: Schwung, Messen, Mein Spiel */
document.addEventListener('click', e => { const b = e.target.closest('[data-hub]'); if (!b) return; const k = b.dataset.hub; if (k==='sim') return simGo(); stClose(); if (k==='swing') camOpen('swing'); else if (k==='dist') camOpen('dist'); else show('stats'); });
const ld = src => new Promise((ok,no) => { const s = document.createElement('script'); s.src = src+'?v='+VER; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
const simGo = async () => { try { if (!window.SIM) await ld('sim.js'); } catch { return toast('Simulator lädt nicht. Bist du online?'); } SIM.open(); };
document.addEventListener('click', e => { if (e.target.closest('[data-simgo]')) simGo(); });
const stClose = () => { st.classList.remove('on'); draw(); if (view==='map' && map) { map.resize(); fit(true); } };
$('bagBtn').onclick = () => openStart('bag',true);

/* ---------- Neustart: weiterspielen oder löschen ---------- */
let asking = false; const resume = () => { if (!asking) return; asking = false; S.started = Date.now(); save(); if (dlg.open) dlg.close(); if (S.gps) setGps(true,true); show('map'); fit(true); };
const boot = () => { let u = null; try { u = JSON.parse(sessionStorage.getItem('upd')||'null'); } catch {} const t = stats(0), balls = Object.values(S.tr).reduce((s,T) => s+Math.max(0,T.b.length-1),0), any = S.started || S.sc.some(x => x && Object.keys(x).length) || balls;
  if (!S.setup || !any) return openStart(1); if (u && u.v===VER && !u.ok && !u.ask) { if (S.gps) setGps(true,true); return; }
  asking = true; const h = hole(), d = S.last||S.started ? new Date(S.last||S.started) : null, day = d && d.toDateString()===new Date().toDateString() ? 'heute' : d ? d.toLocaleDateString('de-DE',{day:'numeric',month:'numeric'}) : '';
  dlg.innerHTML = `<h3 tabindex="-1" autofocus style="outline:0;font-size:32px">Weiterspielen?</h3><p>Du hast noch eine Runde offen${d?`, zuletzt ${day} um ${d.toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})} Uhr`:''}.</p><div class="calc"><div><span>Runde</span><b>${rl(S.combo)}</b></div><div><span>Aktuelles Loch</span><b>${nm(h.key)}</b></div><div><span>Gespielt</span><b>${t.n} ${t.n===1?'Loch':'Löcher'}${t.n?', '+rel(t.s-t.par):''}</b></div></div><button class="btn red" id="rsGo" style="width:100%;min-height:58px;font-size:19px">Weiterspielen</button>${t.n?'<button class="btn lt" id="rsSave" style="width:100%">Speichern und neue Runde</button>':''}<button class="btn lt" id="rsDel" style="width:100%">Sitzung löschen</button>`; dlg.dataset.ask = 1; dlg.showModal();
  const neu = () => { asking = false; S.started = 0; save(); dlg.close(); draw(); openStart('course'); };
  $('rsGo').onclick = () => { if (S.compass && !EMBED) startOri(); resume(); }; if ($('rsSave')) $('rsSave').onclick = () => { archive(); S.i = 0; neu(); toast('Runde gespeichert'); };
  $('rsDel').onclick = e => { if ((t.n||balls) && !e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = 'Wirklich löschen? Nochmal tippen'; return; } S.sc = S.players.map(() => ({})); S.putts = {}; S.tr = {}; S.i = 0; neu(); toast('Sitzung gelöscht'); }; };
dlg.addEventListener('close', () => { delete dlg.dataset.ask; resume(); });

/* ---------- Updates ---------- */
/* Beim Öffnen, beim Zurückkommen und alle 5 Minuten: neue Version holen und in einem ruhigen Moment neu laden. Gespeicherte Daten bleiben. */
let newVer = null, lastTap = 0; addEventListener('pointerdown', () => lastTap = Date.now(),true);
const calm = () => !document.hidden && (!dlg.open || (asking && !lastTap)) && view!=='cam' && !meas && !setMode && !target && !$('ball').classList.contains('on') && (!$('start').classList.contains('on') || !lastTap) && Date.now()-lastTap > 8000;
const upApply = async () => { if (!newVer || !calm()) return; const v = newVer; newVer = null; try { const t = JSON.parse(sessionStorage.getItem('upd')||'null'); if (t && t.v===v && Date.now()-t.t<6e5) return; await Promise.all(['./','index.html','app.js','platz.js','sw.js'].map(f => fetch(f,{cache:'reload'}).then(x => { if (!x.ok) throw 0; }))); sessionStorage.setItem('upd',JSON.stringify({v,t:Date.now(),ask:asking})); save(); location.reload(); } catch {} };
const upCheck = async () => { if (EMBED || location.protocol==='file:') return; try { const x = await fetch('version.json?t='+Date.now(),{cache:'no-store'}); if (x.ok) { const v = (await x.json()).v; newVer = v && v!==VER ? v : null; upApply(); } } catch {} };
setInterval(upCheck,3e5); setInterval(upApply,3000);

/* ---------- Start ---------- */
$('flagH').value = S.flagH;
snapBack(); loadWx(); initMap(); draw(); boot(); setInterval(() => loadWx(),3e4);
addEventListener('resize', () => { if (V.img) { vSize(); vDraw(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) stopLive(), view==='cam' && !V.img && closeCam(); else { upCheck(); loadWx(); if (gpsOn) setGps(true,true); } });
upCheck(); try { const t = JSON.parse(sessionStorage.getItem('upd')||'null'); if (t && t.v===VER && !t.ok) { sessionStorage.setItem('upd',JSON.stringify({...t,ok:1})); toast('App aktualisiert'); } } catch {}
if (!EMBED && location.protocol==='https:') { const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; const a = document.createElement('link'); a.rel = 'apple-touch-icon'; a.href = 'icon.png'; document.head.append(l,a); navigator.serviceWorker?.register('sw.js').catch(()=>{}); }
window.__t = {COURSES,order:()=>order(),nm,ori:e=>ori(e),heading:()=>heading,G,gpsOk,gpsErr,ideal:(k,t)=>ideal(k,t),dirOf:(...x)=>dirOf(...x),drawStats:()=>drawStats(),setG:(p,ac=4)=>{gpsOn=true;G.st='ok';G.t=Date.now();G.raw={p,a:ac};gps={p,a:ac};ballTick();draw();},tick:()=>{still.t-=9000;ballTick();draw();},openEval,roundNow,mini,map:()=>map,PL,fit,hazards,state:()=>({S,meas,C,V}),ranges,calc,player,spot};
/* Für swing.js: was die Schwunganalyse aus der App braucht */
window.CAD = {get S() { return S; }, get view() { return view; }, PL, CLUBS, carry, holeOf, save, toast, $, clamp, rad, EMBED, show, drawStats, camOpen: m => camOpen(m)};
}
