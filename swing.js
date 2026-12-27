/* ---------- Schwunganalyse ----------
   Die Bilderkennung (MediaPipe Pose, läuft komplett auf dem Handy) findet in jedem Videobild 33 Körperpunkte.
   Daraus werden die Phasen des Schwungs bestimmt und Punkte geprüft, die man aus einer Kamera-Ansicht verlässlich sehen kann.
   Schläger, Griff und Ballflug sieht die Erkennung nicht. Grenzwerte sind typische Lehrbuchwerte. */
{
'use strict';
const {save,toast,$,clamp,rad,EMBED,show} = window.CAD;
const SW = {lm:null, loading:null, frames:[], st:'off', stream:null, rec:null, chunks:[], t0:0, res:null, url:null, mirror:false, raf:0, full:false, slow:true};
const MPB = './lib/mp/', MODEL = MPB+'pose_landmarker_full.task';
const J = {nose:0, ls:11, rs:12, le:13, re:14, lw:15, rw:16, lh:23, rh:24, lk:25, rk:26, la:27, ra:28, lf:31, rf:32};
const BONES = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,31],[28,32]];

const swLoad = () => SW.loading ||= (async () => {
  const {PoseLandmarker, FilesetResolver} = await import(MPB+'vision_bundle.mjs');
  const fs = await FilesetResolver.forVisionTasks(MPB+'wasm');
  let err; for (const d of ['GPU','CPU']) { try { SW.lm = await PoseLandmarker.createFromOptions(fs,{baseOptions:{modelAssetPath:MODEL,delegate:d},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.5,minPosePresenceConfidence:.5,minTrackingConfidence:.5}); return SW.lm; } catch (e) { err = e; } }
  SW.loading = null; throw err; })();

/* ---------- Geometrie ---------- */
const mid = (a,b) => [(a[0]+b[0])/2,(a[1]+b[1])/2], dst = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
const ang3 = (a,b,c) => { const u = [a[0]-b[0],a[1]-b[1]], v = [c[0]-b[0],c[1]-b[1]], d = Math.hypot(...u)*Math.hypot(...v); return d ? Math.acos(clamp((u[0]*v[0]+u[1]*v[1])/d,-1,1))/rad : 180; };
const hands = f => mid(f.p[J.lw],f.p[J.rw]), hipM = f => mid(f.p[J.lh],f.p[J.rh]), shM = f => mid(f.p[J.ls],f.p[J.rs]), torso = f => dst(hipM(f),shM(f));
const yaw = (f,a,b) => Math.atan2(f.w[a][2]-f.w[b][2], f.w[a][0]-f.w[b][0])/rad, dYaw = (a,b) => { let d = Math.abs(a-b)%360; return d>180 ? 360-d : d; };
const norm = (frames,ar) => frames.map(f => ({...f, p:f.p.map(q => [q[0]*ar,q[1],q[2]])}));
const smooth = fr => fr.map((f,i) => { if (!i || i===fr.length-1) return f; const a = fr[i-1], c = fr[i+1]; return {...f, p:f.p.map((q,k) => [(a.p[k][0]+q[0]+c.p[k][0])/3,(a.p[k][1]+q[1]+c.p[k][1])/3,q[2]]), w:f.w.map((q,k) => q.map((v,j) => (a.w[k][j]+v+c.w[k][j])/3))}; });
const tiltOf = f => Math.atan2(Math.abs(shM(f)[0]-hipM(f)[0]), hipM(f)[1]-shM(f)[1])/rad;
function median(a) { const b = [...a].sort((x,y) => x-y); return b.length ? b[b.length>>1] : 0; }

/* ---------- Phasen ---------- */
const phases = (fr,k = 1) => {
  const n = fr.length, H = fr.map(hands), T = median(fr.map(torso));
  const sp = H.map((h,i) => i ? dst(h,H[i-1])/Math.max(1e-3,(fr[i].t-fr[i-1].t)/1000) : 0);
  let pk = 1; for (let i = 1; i<n; i++) if (sp[i]>sp[pk]) pk = i;
  let st = pk; while (st>1 && !(sp[st]<.35*T && dst(H[st],H[Math.max(0,st-6)])<.08*T)) st--;
  const a0 = Math.max(0,st-8), ah = [median(H.slice(a0,st+1).map(h => h[0])),median(H.slice(a0,st+1).map(h => h[1]))];
  let s = st; while (s<pk && dst(H[s],ah)<.06*T) s++;
  let top = s; for (let i = s; i<=pk; i++) if (H[i][1]<H[top][1]) top = i;
  let imp = Math.min(top+1,n-1); for (let i = top+1; i<n && fr[i].t-fr[top].t<1200*k; i++) if (dst(H[i],ah)<dst(H[imp],ah)) imp = i;
  let fin = imp; while (fin<n-1 && fr[fin].t-fr[imp].t<1300*k) fin++;
  const take = Math.round((st+top)/2);
  return {addr:st, start:s, take, top, imp, fin, T, pk};
};

/* ---------- Prüfungen ----------
   pose: welche Golfer-Haltung als Bild, hi: was daran rot, body: Körperkarte, w: Gewicht im Score, bones: Skelett-Teile im Video */
const ARM_L = [[11,13],[13,15]], ARM_R = [[12,14],[14,16]], LEGS = [[23,25],[25,27],[24,26],[26,28]], HIPS = [[23,24]];
/* Langsam & sauber: Schlägerlänge (m) und Sollwerte je Schläger. Ballposition: 0 = hinterer Fuß, 1 = vorderer Fuß.
   tief: tiefster Punkt in cm vor dem Ball (minus = davor), Winkel: Eintreffwinkel in Grad (minus = abwärts), Neigung: Schaft nach vorn in Grad, Stand: × Schulterbreite */
const CLUBL = {d:1.15,w3:1.09,w5:1.07,h4:1.02,h5:1.0,i4:.98,i5:.97,i6:.96,i7:.94,i8:.93,i9:.91,pw:.9,gw:.9,aw:.9,sw:.89,lw:.88};
const IDEAL = k => k==='d' ? {pos:[.85,1],low:[-10,-1],att:[1,5],lean:[-6,4],wid:[1.1,1.6]} : k[0]==='w' ? {pos:[.7,.88],low:[-3,5],att:[-3,1],lean:[-2,6],wid:[1,1.4]} : k[0]==='h' ? {pos:[.6,.78],low:[0,7],att:[-4,0],lean:[0,8],wid:[.95,1.3]}
  : ['i4','i5'].includes(k) ? {pos:[.55,.7],low:[2,9],att:[-5,-1],lean:[3,12],wid:[.9,1.25]} : ['i6','i7'].includes(k) ? {pos:[.47,.62],low:[3,10],att:[-6,-2],lean:[4,14],wid:[.85,1.2]}
  : ['i8','i9','pw'].includes(k) ? {pos:[.42,.57],low:[3,10],att:[-7,-3],lean:[5,15],wid:[.8,1.1]} : {pos:[.38,.55],low:[2,8],att:[-8,-3],lean:[4,14],wid:[.7,1.05]};
const TORSO_M = .52;   // Rumpflänge (Schulter- bis Hüftmitte) in Metern, für die Umrechnung in cm
const CHK = {
  stance:{t:'Standbreite', area:'Haltung', ph:'addr', w:.7, pose:['face','addr'], hi:['legs'], body:['thighs','calves'], bones:LEGS, good:'Stand ist gut breit',
    tip:'Füße etwa schulterbreit, mit dem Driver etwas breiter. Zu schmal kostet Halt, zu breit blockiert die Drehung.'},
  head:{t:'Kopf bleibt ruhig', area:'Kopf', ph:'top', w:1, pose:['face','top'], hi:['head'], body:['head'], bones:[], head:1, good:'Kopf bleibt beim Ausholen ruhig',
    tip:'Der Kopf darf leicht mitgehen, aber nicht weit vom Ziel weg. Den Blick auf die Rückseite des Balls halten.'},
  sway:{t:'Becken bleibt beim Ausholen', area:'Drehung', ph:'top', w:1.2, pose:['face','top'], hi:['hips'], body:['glutes','core'], bones:HIPS, good:'Becken dreht statt zu schieben',
    tip:'Dreh das Becken um die eigene Achse, statt es vom Ziel weg zu schieben. Stell dir vor, du stehst in einem Fass.'},
  turn:{t:'Schulterdrehung', area:'Drehung', ph:'top', w:1.5, pose:['face','top'], hi:['shoulders','torso'], body:['shoulders','back'], bones:[[11,12]], approx:1, good:'Volle Schulterdrehung',
    tip:'Dreh die Schultern so weit, dass der Rücken oben zum Ziel zeigt. Die linke Schulter kommt unters Kinn.'},
  hips:{t:'Beckendrehung', area:'Drehung', ph:'top', w:1, pose:['face','top'], hi:['hips'], body:['core','glutes'], bones:HIPS, approx:1, good:'Becken dreht gut mit',
    tip:'Das Becken darf etwa halb so weit drehen wie die Schultern. Lass das rechte Knie leicht gebeugt.'},
  arm:{t:'Linker Arm oben gestreckt', area:'Arme', ph:'top', w:.8, pose:['face','top'], hi:['lead'], body:['arms'], bones:'lead', good:'Linker Arm bleibt lang',
    tip:'Der linke Arm bleibt oben lang, ohne steif zu werden. Lieber etwas kürzer ausholen als den Arm knicken.'},
  low:{t:'Aufkommpunkt', area:'Schläger', ph:'imp', w:1.6, hi:['lead'], body:['arms','core'], bones:'lead', good:'Tiefster Punkt liegt richtig', tip:'Der tiefste Punkt des Schwungs soll bei Eisen kurz nach dem Ball liegen. Gewicht im Abschwung früh aufs vordere Bein, Hände vor dem Ball halten, dann trifft der Schläger erst den Ball und dann den Boden.'},
  attack:{t:'Eintreffwinkel', area:'Schläger', ph:'imp', w:1.1, hi:['lead'], body:['arms'], bones:'lead', approx:1, good:'Schläger kommt im passenden Winkel', tip:'Bei Eisen leicht abwärts treffen, beim Driver leicht aufwärts. Abwärts: Gewicht vorne und Hände vor dem Ball. Aufwärts mit dem Driver: Ball weiter vorne, Kopf hinter dem Ball lassen.'},
  lean:{t:'Hände vor dem Ball', area:'Schläger', ph:'imp', w:1, hi:['lead'], body:['arms'], bones:'lead', approx:1, good:'Hände führen den Schläger', tip:'Im Treffmoment sollen die Hände bei Eisen ein Stück vor dem Schlägerkopf sein. Nicht mit den Handgelenken schaufeln, sondern den Körper vorne drehen lassen.'},
  ballpos:{t:'Ballposition', area:'Stand', ph:'addr', w:1.3, hi:['legs'], body:['calves'], bones:LEGS, good:'Ball liegt an der richtigen Stelle', tip:'Je länger der Schläger, desto weiter vorne liegt der Ball: Eisen 7 etwa in der Mitte, Driver an der vorderen Ferse.'},
  width:{t:'Standbreite für den Schläger', area:'Stand', ph:'addr', w:.7, hi:['legs'], body:['thighs','calves'], bones:LEGS, good:'Standbreite passt zum Schläger', tip:'Driver etwas breiter als die Schultern, mittlere Eisen etwa schulterbreit, Wedges etwas schmaler.'},
  smooth:{t:'Gleichmäßige Bewegung', area:'Sauberkeit', ph:'top', w:1.2, hi:['lead'], body:['arms','shoulders'], bones:'lead', good:'Schwingt ruhig und gleichmäßig', tip:'Langsam und ohne Ruckeln durchschwingen, auch oben nicht abrupt umkehren. Lieber noch langsamer, dafür ohne Stocken.'},
  slow:{t:'Langsam genug', area:'Sauberkeit', ph:'top', w:.6, hi:[], body:[], bones:[], good:'Schön langsam', tip:'Im Sauber-Modus bewusst langsam schwingen, etwa drei Sekunden bis oben. So sieht die Kamera jede Phase genau.'},
  path:{t:'Schwungbahn', area:'Richtung', ph:'imp', w:1.4, hi:['shoulders'], body:['shoulders','core'], bones:[[11,12]], approx:1, good:'Bahn kommt von innen', tip:'Im Abschwung die Hände tiefer und näher am Körper herunterbringen als beim Ausholen. Erst die Hüfte drehen, dann die Schultern, nicht mit den Schultern nach vorne werfen.'},
  reach:{t:'Abstand zum Ball', area:'Stand', ph:'addr', w:.9, hi:['torso'], body:['back','arms'], bones:'lead', good:'Arme hängen locker unter den Schultern', tip:'Die Arme sollen beim Ansprechen locker unter den Schultern hängen. Stehst du zu weit weg, greifst du nach dem Ball, zu nah wird es eng.'},
  rise:{t:'Höhe halten im Treffmoment', area:'Kopf', ph:'imp', w:1.2, pose:['face','imp'], hi:['head','torso'], body:['core','back'], bones:[], spine:1, head:1, good:'Bleibt im Treffmoment unten',
    tip:'Bleib im Treffmoment so tief wie beim Ansprechen. Die Brust bleibt über dem Ball, bis er weg ist.'},
  shift:{t:'Gewicht nach vorne', area:'Gewicht', ph:'fin', w:1.2, pose:['face','fin'], hi:['hips','legs'], body:['thighs','glutes'], bones:[...LEGS,...HIPS], good:'Gewicht kommt aufs vordere Bein',
    tip:'Im Finish steht fast das ganze Gewicht auf dem linken Fuß, die rechte Ferse ist hoch, das Becken zeigt zum Ziel.'},
  bal:{t:'Ruhiges Finish', area:'Gewicht', ph:'fin', w:.8, pose:['face','fin'], hi:['legs'], body:['calves','thighs'], bones:LEGS, good:'Finish steht sicher',
    tip:'Halte das Finish zwei Sekunden. Wackelst du, war der Schwung zu schnell oder aus dem Gleichgewicht.'},
  tempo:{t:'Rhythmus', area:'Rhythmus', ph:'top', w:1, pose:null, body:[], bones:[], good:'Guter Rhythmus',
    tip:'Rückschwung etwa dreimal so lang wie der Abschwung. Zähl beim Ausholen „eins, zwei“ und schlag auf „drei“.'},
  spine:{t:'Vorneigung beim Ansprechen', area:'Haltung', ph:'addr', w:1, pose:['dtl','addr'], hi:['torso'], body:['back','core'], bones:[], spine:1, good:'Gute Vorneigung',
    tip:'Aus der Hüfte nach vorne kippen, Rücken gerade, bis die Arme locker unter den Schultern hängen.'},
  knee:{t:'Kniebeugung', area:'Haltung', ph:'addr', w:.7, pose:['dtl','addr'], hi:['legs'], body:['thighs'], bones:LEGS, good:'Knie leicht gebeugt',
    tip:'Knie leicht gebeugt, als würdest du dich auf einen hohen Barhocker setzen.'},
  ext:{t:'Becken bleibt hinten', area:'Gewicht', ph:'imp', w:1.5, pose:['dtl','addr'], hi:['hips'], body:['glutes','core'], bones:HIPS, wall:1, good:'Becken bleibt an der Wand',
    tip:'Das Becken kommt im Abschwung zum Ball, dadurch richtest du dich auf. Stell dir eine Wand hinter dem Po vor und bleib mit dem Po daran.'},
  keep:{t:'Vorneigung halten', area:'Haltung', ph:'imp', w:1.2, pose:['dtl','addr'], hi:['torso'], body:['back','core'], bones:[], spine:1, good:'Neigung bis zum Treffmoment gehalten',
    tip:'Der Oberkörper behält bis zum Treffmoment die Neigung vom Ansprechen. Erst danach darf er hochkommen.'}};
/* 0 = passt, bis 1 = weit daneben */
const sev = (v,lo,hi,sc) => v<lo ? clamp((lo-v)/sc,.25,1) : v>hi ? clamp((v-hi)/sc,.25,1) : 0;

const analyze = (raw,ar,opt = {}) => {
  if (raw.length<15) return {err:'Zu kurz. Fang beim Ansprechen an und hör nach dem Finish auf.'};
  const fr = smooth(norm(raw,ar)), P = phases(fr,opt.slow?6:opt.clean?4:1), T = P.T, A = fr[P.addr], Tp = fr[P.top], I = fr[P.imp], F = fr[P.fin];
  if (!(P.top>P.start && P.imp>P.top)) return {err:'Ich finde keinen vollständigen Schwung. Steh ganz im Bild, auch Füße und Hände.'};
  const shW = dst(A.p[J.ls],A.p[J.rs]), Rh = window.CAD.S.hand!=='L', fc = shW/T, side = Math.sign(A.p[J.nose][0]-hipM(A)[0]) || 1;
  const auto = fc>.42 ? 'face' : (Rh ? side>0 : side<0) ? 'dtl' : 'tgt', view = opt.view || auto, sure = opt.view ? 1 : fc>.5 || fc<.34 ? 1 : 0;
  const lead = Rh ? {s:J.ls,e:J.le,w:J.lw,h:J.lh,a:J.la} : {s:J.rs,e:J.re,w:J.rw,h:J.rh,a:J.ra}, trail = Rh ? {h:J.rh,a:J.ra} : {h:J.lh,a:J.la};
  const tgt = Math.sign(A.p[lead.h][0]-A.p[trail.h][0]) || 1;
  const out = [], add = (k,s,v,x = {}) => out.push({k,s,ok:s===0,v,...CHK[k],...x});
  const tb = fr[P.top].t-fr[P.addr].t, td = fr[P.imp].t-fr[P.top].t, tr = td>0 ? tb/td : 0, pc = x => `${Math.round(x*100)} %`;
  if (view==='face') {
    const sw = Math.abs(A.p[J.la][0]-A.p[J.ra][0])/shW; add('stance', sev(sw,.85,1.7,.5), `${sw.toFixed(1).replace('.',',')} × Schulterbreite`, {bad:sw<.85?'Stand ist recht schmal':'Stand ist sehr breit'});
    const hs = (A.p[J.nose][0]-Tp.p[J.nose][0])*tgt/T; add('head', sev(hs,-1,.3,.3), hs>.05 ? `${pc(hs)} der Rumpflänge weg vom Ziel` : 'bleibt', {bad:'Kopf wandert beim Ausholen vom Ziel weg'});
    const ps = (hipM(A)[0]-hipM(Tp)[0])*tgt/T; add('sway', sev(ps,-1,.2,.25), ps>.05 ? `${pc(ps)} der Rumpflänge zur Seite` : 'bleibt', {bad:'Becken schiebt beim Ausholen zur Seite'});
    const wR = dst(Tp.p[J.ls],Tp.p[J.rs])/shW, tS = Math.round((dYaw(yaw(Tp,J.ls,J.rs),yaw(A,J.ls,J.rs))+Math.acos(clamp(wR,0,1))/rad)/2);
    const hW = dst(Tp.p[J.lh],Tp.p[J.rh])/dst(A.p[J.lh],A.p[J.rh]), tH = Math.round((dYaw(yaw(Tp,J.lh,J.rh),yaw(A,J.lh,J.rh))+Math.acos(clamp(hW,0,1))/rad)/2);
    add('turn', sev(tS,70,200,30), `etwa ${tS}°`, {bad:'Schultern drehen zu wenig'}); add('hips', sev(tH,25,200,20), `etwa ${tH}°`, {bad:'Becken dreht kaum mit'});
    const la = ang3(Tp.p[lead.s],Tp.p[lead.e],Tp.p[lead.w]); add('arm', sev(la,145,181,35), `${Math.round(la)}° im Ellbogen`, {bad:'Linker Arm knickt oben ein'});
    const ri = (A.p[J.nose][1]-I.p[J.nose][1])/T; add('rise', sev(ri,-1,.1,.2), ri>.03 ? `${pc(ri)} der Rumpflänge höher` : 'gehalten', {bad:'Kommt im Treffmoment hoch'});
    const ta = A.p[trail.a][0], la2 = A.p[lead.a][0], wp = (hipM(F)[0]-ta)/((la2-ta)||1e-3); add('shift', sev(wp,.7,9,.5), `${pc(clamp(wp,0,1.3))} zum vorderen Fuß`, {bad:'Gewicht bleibt hinten'});
  } else {
    const ball = Math.sign(A.p[J.nose][0]-hipM(A)[0]) || 1, ta = tiltOf(A);
    add('spine', sev(ta,25,50,15), `${Math.round(ta)}° nach vorne`, {bad:ta<25?'Steht sehr aufrecht am Ball':'Steht sehr gebückt am Ball'});
    const kn = (ang3(A.p[J.lh],A.p[J.lk],A.p[J.la])+ang3(A.p[J.rh],A.p[J.rk],A.p[J.ra]))/2; add('knee', sev(kn,138,172,20), `${Math.round(kn)}° im Knie`, {bad:kn>172?'Knie fast durchgestreckt':'Sehr tief in den Knien'});
    const ex = (hipM(I)[0]-hipM(A)[0])*ball/T; add('ext', sev(ex,-1,.1,.2), ex>.03 ? `${pc(ex)} der Rumpflänge zum Ball` : 'bleibt hinten', {bad:'Becken kommt zum Ball'});
    const lo = ta-tiltOf(I); add('keep', sev(lo,-90,10,15), lo>2 ? `${Math.round(lo)}° aufgerichtet` : 'gehalten', {bad:'Oberkörper richtet sich zu früh auf'});
    const hh = (A.p[J.nose][1]-I.p[J.nose][1])/T; add('rise', sev(Math.abs(hh),-1,.12,.2), `${pc(Math.abs(hh))} der Rumpflänge ${hh>0?'höher':'tiefer'}`, {bad:hh>0?'Kopf kommt im Treffmoment hoch':'Kopf taucht im Treffmoment ab'});
  }
  const cl = opt.clean ? cleanCheck({fr,P,T,A,I,Tp,shW,lead,trail,tgt,view,add,Rh,club:opt.clean}) : null;
  if (!opt.slow && !opt.clean) add('tempo', sev(tr,2,4.2,1.5), tr ? `${tr.toFixed(1).replace('.',',')} zu 1` : '–', {bad:tr<2?'Ausholen ist hastig':'Abschwung ist zögerlich'});
  const end = fr.filter(f => f.t>=F.t-500 && f.t<=F.t+200), wob = end.length>3 ? Math.max(...end.map(f => dst(hipM(f),hipM(end[0]))))/T : 0;
  add('bal', sev(wob,-1,.12,.2), wob<.12 ? 'steht' : 'wackelt', {bad:'Finish wackelt'});
  /* Score: 10 minus gewichtete Abweichung, auf halbe Punkte gerundet */
  const sc = list => { const W = list.reduce((s,c) => s+c.w,0); return W ? Math.round(clamp(10-14*list.reduce((s,c) => s+c.w*c.s,0)/W,0,10)*2)/2 : null; };
  const score = sc(out), byPh = Object.fromEntries(['addr','top','imp','fin'].map(k => [k,sc(out.filter(c => c.ph===k))]));
  return {view, auto, sure, raw, opt, clean:cl, P, fr, checks:out, ar, when:Date.now(), score, byPh, tilt:fr.map(tiltOf), tempo:tr, dur:{b:Math.round(tb),d:Math.round(td)}};
};
/* Langsam & sauber. Den Schläger sieht die Kamera nicht: Der Schlägerkopf wird als Verlängerung der Linie
   vordere Schulter → Hände um die Schlägerlänge geschätzt. Das stimmt von vorne gefilmt im unteren Teil des Schwungs gut. */
const cleanCheck = ({fr,P,T,A,I,Tp,shW,lead,trail,tgt,view,add,Rh,club}) => { const id = IDEAL(club), cm = v => v/T*TORSO_M*100, o = {club,id,view};
  /* Eichung beim Ansprechen: dort liegt der Schläger auf dem Boden. Die Linie Schulter → Hände wird bis zum Boden verlängert,
     das ist die Ballposition und die sichtbare Länge des Schlägers in diesem Bild. */
  const gY = Math.max(A.p[J.lf][1],A.p[J.rf][1],A.p[J.la][1]+.05*T), hA = hands(A), sA = A.p[lead.s], dA = [hA[0]-sA[0],hA[1]-sA[1]];
  const tA = dA[1]>1e-3 ? (gY-hA[1])/dA[1] : 1, ball0 = [hA[0]+dA[0]*tA,gY], Lp = Math.max(.3*T,dst(ball0,hA));
  const ch = f => { const h = hands(f), s = f.p[lead.s], d = dst(h,s)||1e-3; return [h[0]+(h[0]-s[0])/d*Lp,h[1]+(h[1]-s[1])/d*Lp]; };
  const C = fr.map(ch), sp = fr.map((f,i) => i ? dst(hands(f),hands(fr[i-1]))/T/Math.max(.004,(f.t-fr[i-1].t)/1000) : 0);
  /* gleichmäßig: Einbrüche im Handtempo zählen, außer am Umkehrpunkt oben */
  const av = sp.map((_,i) => { const a = sp.slice(Math.max(0,i-2),i+3); return a.reduce((x,y) => x+y,0)/a.length; }), tb = fr[P.top].t-fr[P.start].t; let bumps = 0;
  for (let i = P.start+3; i<P.imp-2; i++) { if (Math.abs(fr[i].t-fr[P.top].t)<Math.max(250,tb*.18)) continue; const pre = Math.max(...av.slice(Math.max(P.start,i-8),i)), post = Math.max(...av.slice(i+1,i+9)); if (av[i]<av[i-1] && av[i]<=av[i+1] && av[i]<.72*Math.min(pre,post) && Math.min(pre,post)>.4) { bumps++; i += 5; } }
  add('smooth', bumps===0 ? 0 : bumps===1 ? .35 : clamp(.35+bumps*.2,0,1), bumps ? `${bumps}× gestockt` : 'kein Stocken', {bad:'Bewegung stockt unterwegs'}); o.bumps = bumps;
  add('slow', tb<1200 ? clamp((1200-tb)/800,.25,1) : 0, `${(tb/1000).toFixed(1).replace('.',',')} s bis oben`, {bad:'Ausholen ist für den Sauber-Modus zu schnell'}); o.tb = tb;
  if (view==='face') {
    const ball = ball0, ta = A.p[trail.a][0], la = A.p[lead.a][0], pos = (ball[0]-ta)/((la-ta)||1e-3), wid = Math.abs(la-ta)/shW, stW = Math.abs(cm(la-ta));
    const pm = (id.pos[0]+id.pos[1])/2, shift = (pm-pos)*stW; o.pos = pos; o.shift = shift; o.wid = wid; o.ball = ball; o.ground = gY;
    add('ballpos', sev(pos,id.pos[0],id.pos[1],.25), `${Math.round(clamp(pos,0,1.2)*100)} % zum vorderen Fuß`, {bad:pos<id.pos[0] ? `Ball liegt etwa ${Math.round(Math.abs(shift))} cm zu weit hinten` : `Ball liegt etwa ${Math.round(Math.abs(shift))} cm zu weit vorne`});
    add('width', sev(wid,id.wid[0],id.wid[1],.35), `${wid.toFixed(1).replace('.',',')} × Schulterbreite`, {bad:wid<id.wid[0]?'Stand ist für diesen Schläger schmal':'Stand ist für diesen Schläger breit'});
    /* tiefster Punkt: nur Bilder, in denen die Hände unten sind */
    const hy0 = hands(A)[1]; let lo = -1; for (let i = P.top; i<=P.fin; i++) if (hands(fr[i])[1]>hy0-.3*T && (lo<0 || C[i][1]>C[lo][1])) lo = i;
    if (lo>=0) { const low = cm((C[lo][0]-ball[0])*tgt); o.low = low; o.lo = lo;
      add('low', sev(low,id.low[0],id.low[1],8), low>=0 ? `${Math.round(low)} cm nach dem Ball` : `${Math.round(-low)} cm vor dem Ball`, {bad:low<id.low[0] ? 'Tiefster Punkt liegt zu weit hinten, der Schläger kommt vor dem Ball auf' : 'Tiefster Punkt liegt sehr weit vorne'});
      let j = -1; for (let i = P.top+1; i<=lo+3 && i<fr.length-1; i++) if ((C[i][0]-ball[0])*tgt>=0 && (C[i-1][0]-ball[0])*tgt<0) { j = i; break; } if (j<0) j = Math.max(P.top+1,Math.min(lo,P.imp));
      /* Eintreffwinkel aus Kreisbogen: tiefster Punkt d hinter dem Ball, Radius Schulter bis Schlägerkopf */
      const Rr = cm(dst(sA,ball0)), att = -Math.asin(clamp(low/(Rr||150),-.5,.5))/rad; o.att = att; o.j = j;
      add('attack', sev(att,id.att[0],id.att[1],4), `etwa ${att>0?'+':''}${Math.round(att)}°`, {bad:att<id.att[0] ? 'Kommt sehr steil von oben' : club==='d' ? 'Driver trifft nicht aufwärts' : 'Kommt flach oder aufwärts, eher ein dünner Treffer'});
      const h = hands(fr[j]), ln = Math.atan2((h[0]-C[j][0])*tgt,C[j][1]-h[1])/rad; o.lean = ln; add('lean', sev(ln,id.lean[0],id.lean[1],6), `${Math.round(ln)}° Schaftneigung`, {bad:ln<id.lean[0] ? 'Hände sind im Treffmoment hinter dem Schlägerkopf' : 'Schaft lehnt sehr stark nach vorne'}); }
  } else {
    /* von hinten oder von der Zielseite: Weg der Hände im Abschwung gegen den beim Ausholen, auf gleicher Höhe */
    const bs = Math.sign(A.p[J.nose][0]-hipM(A)[0]) || 1, y0 = shM(A)[1], y1 = hipM(A)[1], X = (i0,i1,y) => { for (let i = i0+1; i<=i1; i++) { const a = hands(fr[i-1]), b = hands(fr[i]); if ((a[1]-y)*(b[1]-y)<=0 && a[1]!==b[1]) return a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]); } return null; };
    const ds = []; for (let k = 1; k<=5; k++) { const y = y0+(y1-y0)*k/6, xb = X(P.start,P.top,y), xd = X(P.top,P.imp+2,y); if (xb!=null && xd!=null) ds.push((xd-xb)*bs/T); }
    if (ds.length>=2) { const d = ds.reduce((x,y) => x+y,0)/ds.length, path = clamp(-d*45,-15,15); o.path = path; o.dd = d;
      add('path', sev(path,-2,6,5), path<-2 ? `etwa ${Math.round(-path)}° von außen` : path>6 ? `etwa ${Math.round(path)}° von innen` : 'neutral bis leicht von innen', {bad:path<-2 ? 'Abschwung kommt von außen über die Ebene' : 'Kommt sehr stark von innen'}); }
    const hd = (hands(A)[0]-shM(A)[0])*bs/T; o.reach = hd; add('reach', sev(hd,-.03,.3,.15), hd>.3 ? 'Hände weit vor den Schultern' : hd<-.03 ? 'Hände hinter den Schultern' : 'Arme hängen gut', {bad:hd>.3 ? 'Steht zu weit weg vom Ball' : 'Steht zu nah am Ball'});
  }
  o.C = C; return o; };
/* Richtung des Balls aus der Bahn, wenn die Schlagfläche gerade steht (die sieht die Kamera nicht) */
const flight = (path,Rh) => { if (path==null) return null; const L = Rh ? 'links' : 'rechts', Rr = Rh ? 'rechts' : 'links';
  return path<-2 ? {k:'out',t:`Startet eher ${L} und dreht nach ${Rr}`,n:'Typisch: Slice oder gezogener Ball'} : path>6 ? {k:'in',t:`Startet eher ${Rr} und dreht nach ${L}`,n:'Typisch: Hook oder geschobener Ball'} : path>1.5 ? {k:'draw',t:`Fliegt gerade bis leicht nach ${L} gedreht`,n:'Gute Bahn für einen Draw'} : {k:'str',t:'Fliegt gerade',n:'Neutrale Bahn'}; };
const VIEWN = {face:'von vorne',dtl:'von hinten',tgt:'von der Zielseite'};
const aOpt = (o = {}) => { const S = window.CAD.S; return {...o, clean:S.swMode==='clean' ? (S.swClub||'i7') : null, view:S.swView && S.swView!=='auto' ? S.swView : null}; };
const label = s => s>=8.5 ? ['Stark','good'] : s>=7 ? ['Solide','good'] : s>=5 ? ['Ausbaufähig','mid'] : ['Da geht noch viel','bad'];

/* ---------- Bild zu jedem Punkt: Körperkarte von vorne und hinten, rot ist, was gefordert ist ---------- */
const BODY = (() => { const st = '#2b3035', base = '#fff', mus = '#e7e9ea';
  const sil = x => `<g transform="translate(${x} 0)"><ellipse cx="25" cy="10" rx="6.2" ry="7.4" fill="${base}" stroke="${st}"/><path d="M22 17h6v4h-6z" fill="${base}" stroke="${st}"/><path d="M12 22q13-4 26 0l3 10-2 22-4 6H15l-4-6-2-22z" fill="${base}" stroke="${st}"/>
    <path d="M10 24l-5 20-2 18 3 1 4-18 4-12zM40 24l5 20 2 18-3 1-4-18-4-12z" fill="${base}" stroke="${st}"/><path d="M15 59l-2 26 2 30h6l2-30 2-22zM35 59l2 26-2 30h-6l-2-30-2-22z" fill="${base}" stroke="${st}"/></g>`;
  const R = {head:[[25,10,'e',6,7.4,0]], shoulders:[[13,26,'e',4,4.2,0],[37,26,'e',4,4.2,0],[73,26,'e',4,4.2,1],[97,26,'e',4,4.2,1]],
    chest:[[25,29,'p','M14 26q11-3 22 0l-1 8q-10 3-20 0z',0,0]], core:[[25,44,'p','M17 36h16l-1 18h-14z',0,0]],
    back:[[85,34,'p','M73 25q12-4 24 0l-3 22h-18z',0,1]], glutes:[[85,58,'p','M74 53h22l-1 9h-20z',0,1]],
    arms:[[7,38,'p','M9 27l-4 15 4 1 4-14z',0,0],[43,38,'p','M41 27l4 15-4 1-4-14z',0,0],[7,52,'p','M5 44l-2 16 3 1 3-15z',0,0],[43,52,'p','M45 44l2 16-3 1-3-15z',0,0]],
    thighs:[[19,72,'p','M15 60l-1 22h7l2-21z',0,0],[31,72,'p','M35 60l1 22h-7l-2-21z',0,0],[79,72,'p','M75 60l-1 22h7l2-21z',0,1],[91,72,'p','M95 60l1 22h-7l-2-21z',0,1]],
    calves:[[79,98,'p','M75 88l1 20h5l1-20z',0,1],[91,98,'p','M95 88l-1 20h-5l-1-20z',0,1],[19,98,'p','M15 88l1 20h5l1-20z',0,0],[31,98,'p','M35 88l-1 20h-5l-1-20z',0,0]]};
  return (hi = []) => { let s = sil(0)+sil(60); for (const [k,list] of Object.entries(R)) for (const r of list) { const on = hi.includes(k), f = on ? '#ff4b26' : mus, op = on ? 1 : .9;
      if (r[2]==='e') s += `<ellipse cx="${r[0]}" cy="${r[1]}" rx="${r[3]}" ry="${r[4]}" fill="${f}" opacity="${op}"/>`; else { const shift = r[5] ? 60 : 0; s += `<path d="${r[3]}" transform="translate(${shift&&!r[3].startsWith('M7')&&!r[3].startsWith('M9')?0:0} 0)" fill="${f}" opacity="${op}"/>`; } }
    return `<svg viewBox="0 0 110 120" aria-hidden="true">${s}<text x="25" y="119.5" font-size="6" text-anchor="middle" fill="#7b8580">vorne</text><text x="85" y="119.5" font-size="6" text-anchor="middle" fill="#7b8580">hinten</text></svg>`; }; })();


const pict = c => c.body?.length ? BODY(c.body) : `<svg viewBox="0 0 110 120" aria-hidden="true"><rect x="12" y="52" width="58" height="18" rx="6" fill="currentColor" opacity=".3"/><rect x="74" y="52" width="22" height="18" rx="6" fill="#ff4b26"/><text x="41" y="42" font-size="18" text-anchor="middle" fill="currentColor" font-weight="700">3</text><text x="85" y="42" font-size="18" text-anchor="middle" fill="#ff4b26" font-weight="700">1</text><text x="55" y="92" font-size="10" text-anchor="middle" fill="currentColor" opacity=".7">ausholen · abschlagen</text></svg>`;

/* ---------- Baustellen in der Statistik ---------- */
const swKeep = res => { const S = window.CAD.S; S.swings ||= []; res.entry = {t:res.when, v:res.view, s:res.score, c:Object.fromEntries(res.checks.map(c => [c.k,c.ok?1:0]))}; S.swings.push(res.entry); S.swings = S.swings.slice(-120); save(); };
const swIssues = () => { const L = window.CAD.S.swings||[], o = [];
  for (const k in CHK) { const h = L.filter(s => k in s.c).map(s => ({ok:s.c[k],t:s.t})); if (!h.length) continue;
    const last5 = h.slice(-5), bad = h.filter(x => !x.ok).length, open = last5.filter(x => !x.ok).length>=2 || (h.length<5 && !h[h.length-1].ok);
    const fixed = !open && bad>=2 && last5.length===5 && last5.every(x => x.ok);
    if (open || fixed) o.push({k,...CHK[k],h:h.slice(-10),open,fixed}); }
  return o.sort((a,b) => b.open-a.open || b.w-a.w); };
const spark = L => { const v = L.filter(x => x.s!=null).slice(-14).map(x => x.s); if (v.length<2) return ''; const W = 280, H = 56, X = i => 6+i*(W-12)/(v.length-1), Y = s => H-6-(s/10)*(H-12);
  return `<svg viewBox="0 0 ${W} ${H}" class="swsp" role="img" aria-label="Score der letzten ${v.length} Schwünge, zuletzt ${String(v[v.length-1]).replace('.',',')}"><path d="M6 ${Y(5)}H${W-6}" stroke="currentColor" opacity=".15" stroke-dasharray="3 4"/><path d="${v.map((s,i) => `${i?'L':'M'}${X(i)} ${Y(s)}`).join('')}" stroke="var(--flag)" stroke-width="2.5" fill="none" stroke-linejoin="round"/>${v.map((s,i) => `<circle cx="${X(i)}" cy="${Y(s)}" r="${i===v.length-1?4.5:2.5}" fill="var(--flag)"/>`).join('')}</svg>`; };
/* Welche Fehler führen bei dir zu welchem Ballflug? Erst ab 8 Schwüngen mit Ballflug, sonst ist es Zufall. */
const links = L => { const T = L.filter(x => x.o); if (T.length<8) return T.length ? `<p class="mute">Ballflug bei ${T.length} von 8 nötigen Schwüngen eingetragen. Danach zeigt die App, welcher Fehler bei dir zu welchem Ballflug führt.</p>` : '';
  const nm = {slice:'Slice',hook:'Hook',top:'getoppt',fett:'fett'}, out = [];
  for (const k in CHK) { const bad = T.filter(x => x.c[k]===0), ok = T.filter(x => x.c[k]===1); if (bad.length<3 || ok.length<3) continue;
    const miss = a => a.filter(x => x.o!=='gerade').length/a.length, d = miss(bad)-miss(ok); if (d<.25) continue;
    const kinds = {}; for (const x of bad) if (x.o!=='gerade') kinds[x.o] = (kinds[x.o]||0)+1; const main = Object.entries(kinds).sort((a,b) => b[1]-a[1])[0];
    out.push({k,d,txt:`${CHK[k].t}: wenn das nicht passt, ging der Ball ${bad.filter(x => x.o!=='gerade').length} von ${bad.length} Mal daneben${main?`, meist ${nm[main[0]]}`:''}. Sonst nur ${ok.filter(x => x.o!=='gerade').length} von ${ok.length}.`}); }
  out.sort((a,b) => b.d-a.d); return `<h3 style="margin-top:16px">Was deinen Ballflug kostet</h3>${out.length ? `<div class="swas">${out.slice(0,3).map(o => `<div class="swa"><span><i class="no"></i>${CHK[o.k].area}</span><p>${o.txt}</p></div>`).join('')}</div>` : `<p class="mute">Bei ${T.length} Schwüngen mit Ballflug ist noch kein klarer Zusammenhang zu sehen.</p>`}`; };
const issuesHtml = () => { const L = window.CAD.S.swings||[];
  if (!L.length) return `<section><h3>Schwung-Baustellen</h3><p class="mute">Film dich auf der Range mit der Frontkamera. Was immer wieder auffällt, landet hier. Klappt es fünfmal hintereinander, ist die Baustelle erledigt.</p><button class="btn lt" id="swGo" style="width:100%">Schwung aufnehmen</button></section>`;
  const I = swIssues(), op = I.filter(x => x.open), fx = I.filter(x => x.fixed), last = L[L.length-1], avg = L.slice(-5).filter(x => x.s!=null);
  const card = x => `<div class="swi${x.open?'':' done'}"><div class="swf">${pict(x)}</div><div><b>${x.t}</b><p>${x.open?x.tip:'Erledigt, die letzten fünf Schwünge passten.'}</p><div class="swd">${x.h.map(h => `<i class="${h.ok?'ok':'no'}"></i>`).join('')}</div></div></div>`;
  return `<section><h3>Schwung-Baustellen</h3>${last.s!=null?`<div class="swsc"><div><span>Letzter Schwung</span><b>${String(last.s).replace('.',',')}<small>/10</small></b></div>${avg.length>1?`<div><span>Schnitt der letzten ${avg.length}</span><b>${(avg.reduce((s,x) => s+x.s,0)/avg.length).toFixed(1).replace('.',',')}<small>/10</small></b></div>`:''}</div>${spark(L)}`:''}
    ${links(L)}<p class="mute">${L.length} ${L.length===1?'Schwung':'Schwünge'} ausgewertet. Punkte: deine letzten Versuche, grün passt, rot nicht.</p>${op.length?op.map(card).join(''):'<p>Gerade keine offene Baustelle. Weiter so.</p>'}${fx.length?`<p class="mute" style="margin-top:14px">Erledigt</p>${fx.map(card).join('')}`:''}<button class="btn lt" id="swGo" style="width:100%;margin-top:10px">Schwung aufnehmen</button></section>`; };

/* ---------- Bildschirm ---------- */
const swEl = (() => { const d = document.createElement('div'); d.id = 'sw'; d.innerHTML = `<div id="swStage"><video id="swV" playsinline muted></video><canvas id="swC"></canvas><div id="swGhost"></div><div id="swBub" hidden></div></div>
  <div class="swTop"><button id="swX" aria-label="Schließen">✕</button><span id="swS" aria-live="polite">Lade Bilderkennung …</span></div><div id="swSimB" hidden></div><div id="swCount" aria-hidden="true"></div><div id="swQuick" aria-live="polite"></div><div id="swFocP"></div><button id="swFoc"></button><div class="swBar"><button id="swGal" aria-label="Video aus deinen Fotos"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg></button><button id="swHandB" class="swHand" aria-label="Schlaghand wechseln"></button><button id="swFlip" aria-label="Zur Rückkamera: Entfernung messen"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 7h-3l-2-3H9L7 7H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1z"/><path d="M9 13a3 3 0 0 1 5.2-2M15 13a3 3 0 0 1-5.2 2M14.5 9v2h-2M9.5 17v-2h2"/></svg><span>Messen</span></button></div><div id="swBody"></div>`; document.body.appendChild(d); return d; })();
const swStat = t => { $('swS').textContent = t; SW.sim?.hud?.(t); };
const count = n => { const c = $('swCount'); c.innerHTML = n ? `<b>${n}</b>` : ''; c.classList.toggle('on',!!n); SW.sim?.cnt?.(n); };
const ghost = on => { const g = $('swGhost'); if (!on) { g.classList.remove('on'); return; } g.innerHTML = `<div class="gbox"></div><p>Ganz in den Rahmen stellen</p>`; g.classList.add('on'); };
const swClose = () => { swEl.classList.remove('pip'); if (SW.sim) { const o = SW.sim; SW.sim = null; $('swSimB').hidden = true; o.onClose?.(); } count(0); ghost(0); quick(0); clearTimeout(SW.qT); $('swFocP').classList.remove('on'); swEl.classList.remove('sum'); cancelAnimationFrame(SW.raf); SW.st = 'off'; try { SW.rec?.state==='recording' && SW.rec.stop(); } catch {} SW.stream?.getTracks().forEach(t => t.stop()); SW.stream = null;
  const v = $('swV'); v.pause(); v.removeAttribute('src'); v.srcObject = null; swEl.classList.remove('on','res','mir'); document.body.classList.remove('swOn'); $('swBub').hidden = true; };
$('swX').onclick = swClose;
const handTxt = () => { $('swHandB').textContent = window.CAD.S.hand==='L' ? 'Linkshänder' : 'Rechtshänder'; };
$('swGal').onclick = () => { swClose(); $('swFile').click(); };
$('swFlip').onclick = () => { swClose(); window.CAD.camOpen('dist'); };
$('swHandB').onclick = () => { const S = window.CAD.S; S.hand = S.hand==='L' ? 'R' : 'L'; save(); handTxt(); toast(S.hand==='L' ? 'Linkshänder' : 'Rechtshänder'); };
const toF = (r,t) => ({t, p:r.landmarks[0].map(q => [q.x,q.y,q.visibility??1]), w:r.worldLandmarks[0].map(q => [q.x,q.y,q.z])});
const fitC = () => { const v = $('swV'), c = $('swC'), r = v.getBoundingClientRect(), o = $('swStage').getBoundingClientRect(), vw = v.videoWidth||16, vh = v.videoHeight||9, s = Math.min(r.width/vw, r.height/vh), w = vw*s, h = vh*s, dpr = devicePixelRatio||1;
  const L = r.left-o.left+(r.width-w)/2, T = r.top-o.top+(r.height-h)/2; c.style.width = w+'px'; c.style.height = h+'px'; c.style.left = L+'px'; c.style.top = T+'px';
  if (c.width!==Math.round(w*dpr)) { c.width = Math.round(w*dpr); c.height = Math.round(h*dpr); } SW.box = {L,T,w,h}; const gh = $('swGhost'); if (gh.classList.contains('on')) Object.assign(gh.style,{left:L+'px',top:(T+h*.06)+'px',width:w+'px',height:(h*.9)+'px'}); return {W:c.width,H:c.height,g:c.getContext('2d')}; };
const visible = f => [0,15,16,27,28].every(i => f.p[i][2]>.5 && f.p[i][0]>.01 && f.p[i][0]<.99 && f.p[i][1]>.01 && f.p[i][1]<.99);

/* Skelett mit dunklem Rand. col(a,b) färbt einzelne Knochen, col('head') den Kopf */
const drawSk = (g,f,W,H,col = () => '#fff',lw = 4,alpha = 1) => { if (!f) return; g.save(); g.globalAlpha = alpha; g.lineCap = 'round'; const s = Math.max(1,W/700), X = p => p[0]*W, Y = p => p[1]*H;
  for (const pass of [0,1]) for (const [a,b] of BONES) { const p = f.p[a], q = f.p[b]; g.strokeStyle = pass ? col(a,b) : 'rgba(0,0,0,.45)'; g.lineWidth = (lw+(pass?0:3))*s; g.beginPath(); g.moveTo(X(p),Y(p)); g.lineTo(X(q),Y(q)); g.stroke(); }
  const n = f.p[0], ns = mid(f.p[11],f.p[12]), hr = Math.hypot((n[0]-ns[0])*W,(n[1]-ns[1])*H)*.4; g.lineWidth = lw*s; g.strokeStyle = col('head'); g.beginPath(); g.arc(X(n),Y(n),hr,0,7); g.stroke();
  for (const i of [11,12,13,14,15,16,23,24,25,26,27,28]) { const p = f.p[i]; g.fillStyle = '#fff'; g.beginPath(); g.arc(X(p),Y(p),lw*s*.8,0,7); g.fill(); } g.restore(); };

/* ---------- Aufnahme mit der Frontkamera ----------
   1. Die Figur zeigt, wie du dich hinstellst. 2. Stehst du ganz im Bild ruhig am Ball, verschwindet sie und es zählt 3, 2, 1.
   3. Gestoppt wird erst, wenn ein ganzer Schwung zu sehen war und du danach ruhig stehst. Kein Ton. */
/* ---------- Aufnahme als Serie mit der Frontkamera ----------
   Rahmen zeigt, wo du stehst. Stehst du ruhig am Ball, zählt es 3, 2, 1. Gestoppt wird nach einem ganzen Schwung und kurzem Stillstehen.
   Danach kommt die Kurzauswertung groß ins Bild, und nach ein paar Sekunden ist die App bereit für den nächsten Schwung. Kein Ton. */
const OUT = [['gerade','Gerade'],['slice','Slice'],['hook','Hook'],['top','Getoppt'],['fett','Fett']];
const swLive = async sim => { if (sim!==true) SW.sim = null;
  if (EMBED || !navigator.mediaDevices?.getUserMedia) return toast('Die Kamera geht erst in der installierten Version. „Video aus Fotos“ geht auch hier.');
  if (!SW.session || Date.now()-(SW.sessT||0)>30*60e3) SW.session = []; SW.sessT = Date.now();
  swOpen(); try { SW.stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'user'},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:60}},audio:false}); } catch { swClose(); return toast('Kamera ist gesperrt oder belegt'); }
  const v = $('swV'); v.removeAttribute('src'); v.srcObject = SW.stream; SW.mirror = true; swEl.classList.add('mir'); await v.play().catch(() => {});
  ghost(1); focusBtn(); swStat('Lade Bilderkennung …'); grGet(); try { await swLoad(); } catch { swClose(); return toast('Bilderkennung lädt nicht'); }
  if (SW.sim) { const b = $('swSimB'); b.innerHTML = SW.sim.banner||''; b.hidden = !SW.sim.banner; swEl.classList.add('pip'); grGet(); return simPause(); } swArm(SW.sim ? (SW.sim.putt ? 'Stell dich zum Putten hin' : 'Stell dich an den Ball') : 'Stell dich in den Rahmen'); };
const swArm = msg => { SW.st = 'wait'; SW.buf = []; ghost(1); count(0); quick(0); swStat(msg); cancelAnimationFrame(SW.raf); swLoop(); };
const swLoop = () => { const v = $('swV'); let lastT = -1; const loop = () => { if (!['wait','count','rec','pause'].includes(SW.st)) return; SW.raf = requestAnimationFrame(loop); if (v.readyState<2 || v.currentTime===lastT) return; lastT = v.currentTime;
    const now = performance.now(), r = SW.lm.detectForVideo(v,now), {W,H,g} = fitC(); g.clearRect(0,0,W,H);
    if (!r.landmarks.length) { if (SW.st==='pause') return; if (SW.st==='wait') swStat('Ich sehe dich noch nicht'); else if (SW.st==='count') swReset('Ganz ins Bild, auch Füße und Hände'); else if (SW.st==='rec' && now-SW.go>15000) swReset('Kein Schwung erkannt. Nochmal an den Ball'); return; }
    const f = toF(r,now), T = torso(f); const pv = SW.buf.at(-1);
    if (pv) for (const k of [J.lw,J.rw,J.le,J.re]) if (f.p[k][2]<.35 && pv.p[k][2]>=.35) f.p[k] = [...pv.p[k].slice(0,2),.35];
    /* Pause in der Serie: Arm über den Kopf heben und kurz halten heißt „weiter“ */
    if (SW.st==='pause') { drawSk(g,f,W,H,() => '#fff',3,.5); const up = Math.min(f.p[J.lw][1],f.p[J.rw][1]) < f.p[J.nose][1]-.15*T;
      if (up && !SW.sim) { SW.upT ||= now; if (now-SW.upT>700) { SW.upT = 0; return swArm('Bereit für den nächsten Schwung'); } } else SW.upT = 0;
      /* In der Schläger-Auswahl: Arm waagerecht zur Seite. Rechter Arm zur eigenen Rechten = nächster Schläger. */
      if (SW.sim?.isClub?.()) { const P = f.p, ext = (w,s) => Math.abs(P[w][0]-P[s][0])>.7*T && Math.abs(P[w][1]-P[s][1])<.4*T && P[w][2]>.4, rr = ext(J.rw,J.rs), ll = ext(J.lw,J.ls), dir = rr && !ll ? 1 : ll && !rr ? -1 : 0;
        if (dir && dir!==SW.armDir) { SW.armT ||= now; if (now-SW.armT>280) { SW.armDir = dir; SW.armT = 0; SW.sim.onClubStep?.(dir); } } else if (!dir) { SW.armDir = 0; SW.armT = 0; } }
      /* Arme zum X gekreuzt: Handgelenke vertauscht, Ellbogen nicht, beide Hände über der Hüfte */
      if (SW.sim) { const P = f.p, sx = Math.sign(P[J.ls][0]-P[J.rs][0]), cross = (P[J.lw][0]-P[J.rw][0])*sx<-.02 && (P[J.le][0]-P[J.re][0])*sx>.04 && P[J.lw][1]<hipM(f)[1]-.1*T && P[J.rw][1]<hipM(f)[1]-.1*T && P[J.lw][2]>.4 && P[J.rw][2]>.4;
        if (cross) { SW.xT ||= now; if (now-SW.xT>650 && now-(SW.xDone||0)>2500) { SW.xDone = now; SW.xT = 0; window.SND?.play('miss'); SW.sim.onUndo?.(); } } else SW.xT = 0; }
      if (now-(SW.gT||0)>200) { SW.gT = now; gestOf(v,f).then(x => { if (SW.st!=='pause') return; const k = x?.k;
        SW.th = k==='Thumb_Up' ? (SW.th||0)+1 : 0; if (SW.th>=2 && SW.sim?.isClub?.()) { SW.th = 0; SW.sim.onClub(false); SW.thLock = now; return; } if (SW.th>=2 && now-(SW.thLock||0)<1800) SW.th = 0; if (SW.th>=2) { SW.th = 0; window.SND?.play('ready'); return swArm(SW.sim ? (SW.sim.putt ? 'Stell dich zum Putten hin' : 'Stell dich an den Ball') : 'Bereit für den nächsten Schwung'); }
        if (k==='Open_Palm' && x.high && SW.sim && now-(SW.palm||0)>2500) { SW.palmN = (SW.palmN||0)+1; if (SW.palmN>=2) { SW.palm = now; SW.palmN = 0; SW.sim.onPalm?.(); } } else if (k!=='Open_Palm') SW.palmN = 0;
        if (k==='Closed_Fist' && x.high && SW.sim && !SW.sim.isClub?.()) { SW.fistH = (SW.fistH||0)+1; if (SW.fistH>=2) { SW.fistH = 0; SW.sim.onClub?.(true); } } else if (k!=='Closed_Fist') SW.fistH = 0;
        if (k==='Closed_Fist' && x.low) SW.fist = now; else if (k==='Open_Palm' && x.low && now-(SW.fist||0)<2500 && now-(SW.drop||0)>2000) { SW.drop = now; SW.fist = 0; window.SND?.play('plop'); SW.sim?.onDrop?.(); swStat(SW.sim ? 'Ball liegt. Daumen hoch zum Schlagen' : 'Ball liegt'); } }); } return; }
    drawSk(g,f,W,H,() => SW.st==='rec' ? '#ff4b26' : '#fff',3.5,.85); SW.buf.push(f); SW.buf = SW.buf.filter(x => now-x.t<(SW.st==='rec'?27000:2500)); if (SW.st==='wait' && !SW.sim && window.CAD.S.swMode==='clean') liveGuide(g,f,W,H);
    const calm = ms => { const b = SW.buf.filter(x => now-x.t<ms); return b.length>6 && b.every(x => dst(hands(x),hands(f))<.07*T); };
    if (SW.st==='wait') { const kn = (f.p[J.lk][1]+f.p[J.rk][1])/2, hy = hands(f)[1], low = hy>hipM(f)[1]-.3*T && hy<kn+.02*T;
      const hint = setup(v,f); if (!visible(f)) swStat('Ganz in den Rahmen, auch Füße und Hände'); else if (hint) swStat(hint); else if (!(calm(800) && low)) swStat(SW.sim?.putt ? 'Stell dich ruhig zum Putten hin' : 'Stell dich ruhig an den Ball');
      else { SW.st = 'count'; SW.cs = now; SW.cn = 4; ghost(0); if (!SW.sim) swRecStart(); swStat('Bleib so stehen'); } }
    if (SW.st==='count') { if (!visible(f)) return swReset('Ganz in den Rahmen, auch Füße und Hände');
      const k = 3-Math.floor((now-SW.cs)/1000); if (k!==SW.cn) { SW.cn = k; if (k>0) count(k); else { count('Los'); SW.st = 'rec'; SW.go = now; SW.swung = 0; SW.hA = hands(f); SW.mx = 0; swStat(SW.sim ? (SW.sim.putt ? 'Putte jetzt' : 'Schlag ab') : window.CAD.S.swMode==='clean' ? 'Langsam und sauber schwingen' : 'Aufnahme läuft, schlag ab'); setTimeout(() => SW.st==='rec' && count(0),800); } } }
    else if (SW.st==='rec') { const hy = hands(f)[1], sy = shM(f)[1];
      if (!SW.swung && hy<sy) { SW.swung = 1; SW.upAt = now; } else if (SW.swung===1 && hy>hipM(f)[1]-.3*T) SW.swung = 2; else if (SW.swung===2 && hy<sy) SW.swung = 3;
      const cleanM = !SW.sim && window.CAD.S.swMode==='clean', lim = cleanM ? 25000 : 15000;
      if (SW.sim) SW.mx = Math.max(SW.mx,dst(hy0(f),SW.hA)/T);
      if (SW.sim && !SW.swung && SW.mx>(SW.sim.putt ? .07 : .16) && calm(700) && now-SW.go>900) { SW.st = 'done'; count(0); swStat('Werte aus …'); setTimeout(swFinish,50); }
      else if (SW.swung && (!cleanM || SW.swung===3) && calm(900) && now-SW.upAt>900 && now-SW.go>1200) { SW.st = 'done'; count(0); swStat('Werte aus …'); setTimeout(swFinish,200); }
      else if (now-SW.go>lim) SW.swung ? (SW.st = 'done', swStat('Werte aus …'), setTimeout(swFinish,200)) : swReset('Kein Schwung erkannt. Nochmal an den Ball'); } };
  loop(); };
const hy0 = f => hands(f);
const liveGuide = (g,f,W,H) => { const S = window.CAD.S, k = S.swClub||'i7', id = IDEAL(k), T = torso(f), shW = dst(f.p[J.ls],f.p[J.rs]); if (shW/T<.42 && S.swView!=='face' || S.swView==='dtl' || S.swView==='tgt') return;
  const Rh = S.hand!=='L', lead = Rh ? {s:J.ls,a:J.la} : {s:J.rs,a:J.ra}, ta = f.p[Rh?J.ra:J.la][0], la = f.p[lead.a][0], gy = Math.max(f.p[J.lf][1],f.p[J.rf][1],f.p[J.la][1]+.05*T)*H, x = p => p*W;
  const z0 = ta+(la-ta)*id.pos[0], z1 = ta+(la-ta)*id.pos[1]; g.fillStyle = 'rgba(94,224,122,.35)'; g.fillRect(Math.min(x(z0),x(z1)),gy-8,Math.abs(x(z1)-x(z0)),16); g.strokeStyle = '#5ee07a'; g.lineWidth = 2; g.strokeRect(Math.min(x(z0),x(z1)),gy-8,Math.abs(x(z1)-x(z0)),16);
  /* geschätzter Schlägerkopf, hier nur in Bildkoordinaten */
  const h = hands(f), s0 = f.p[lead.s], gyn = Math.max(f.p[J.lf][1],f.p[J.rf][1],f.p[J.la][1]+.05*T), dy = h[1]-s0[1], cx = dy>1e-3 ? h[0]+(h[0]-s0[0])*(gyn-h[1])/dy : h[0]; g.strokeStyle = 'rgba(255,255,255,.8)'; g.setLineDash([6,5]); g.beginPath(); g.moveTo(x(h[0]),h[1]*H); g.lineTo(x(cx),gy); g.stroke(); g.setLineDash([]);
  const pos = (cx-ta)/((la-ta)||1e-3), ok = pos>=id.pos[0] && pos<=id.pos[1]; g.fillStyle = ok ? '#5ee07a' : '#ffd23f'; g.beginPath(); g.arc(x(cx),gy,7,0,7); g.fill();
  const now = performance.now(); if (now-(SW.gdT||0)>700) { SW.gdT = now; const cmv = ((id.pos[0]+id.pos[1])/2-pos)*Math.abs(la-ta)/T*TORSO_M*100;
    if (!ok) swStat(`Ball etwa ${Math.round(Math.abs(cmv))} cm weiter ${cmv>0 ? 'zum vorderen' : 'zum hinteren'} Fuß`); else if ($('swS').textContent.startsWith('Ball etwa')) swStat('Ballposition passt. Ruhig stehen'); } };
/* Hinweise vor dem Schlag: Licht und Abstand */
const setup = (v,f) => { const now = performance.now(); if (now-(SW.lumT||0)>1000) { SW.lumT = now; const c = SW.lc ||= Object.assign(document.createElement('canvas'),{width:32,height:18}), g = c.getContext('2d',{willReadFrequently:true});
    try { g.drawImage(v,0,0,32,18); const d = g.getImageData(0,0,32,18).data; let s = 0; for (let i=0;i<d.length;i+=4) s += d[i]*.3+d[i+1]*.59+d[i+2]*.11; SW.lum = s/(d.length/4); } catch {} }
  const top = Math.min(f.p[J.nose][1],f.p[J.lw][1],f.p[J.rw][1]), bot = Math.max(f.p[J.la][1],f.p[J.ra][1]), h = bot-top;
  if (SW.lum!=null && SW.lum<45) return 'Zu dunkel. Mehr Licht oder zum Fenster drehen';
  if (h<.33) return 'Komm etwas näher an die Kamera'; if (h>.94) return 'Geh etwas weiter weg'; return ''; };
const swReset = msg => { try { SW.rec?.state==='recording' && SW.rec.stop(); } catch {} SW.rec = null; if (SW.sim) { count(0); swStat(msg); clearTimeout(SW.rsT); SW.rsT = setTimeout(() => SW.sim && simPause(),1600); return; } swArm(msg); };
const swRecStart = () => { SW.t0 = performance.now(); try { const mt = ['video/mp4','video/webm;codecs=vp9','video/webm'].find(t => window.MediaRecorder?.isTypeSupported?.(t)); SW.chunks = []; SW.rec = new MediaRecorder(SW.stream, mt ? {mimeType:mt} : undefined); SW.rec.ondataavailable = e => e.data.size && SW.chunks.push(e.data); SW.rec.start(); } catch { SW.rec = null; } };
const swFinish = async () => { const v = $('swV'), ar = (v.videoWidth||16)/(v.videoHeight||9);
  if (SW.sim) { const fr = SW.buf.filter(f => f.t>=SW.go-1500), res = analyze(fr,ar,{view:aOpt().view}), m = shotOf(fr,ar,res,SW.sim.putt ? .05 : .12); if (!res.err && m?.kind==='full') swKeep(res);
    if (!m) { window.SND?.play('miss'); swStat('Nicht erkannt'); return setTimeout(simPause,1200); } SW.st = 'simwait'; cancelAnimationFrame(SW.raf); count(0); swStat('Ball fliegt …'); SW.sim.cb(m,res); return; }
  if (!SW.t0) SW.t0 = SW.go; const fr = SW.buf.filter(f => f.t>=SW.t0-200).map(f => ({...f, vt:Math.max(0,(f.t-SW.t0)/1000)}));
  if (SW.rec && SW.rec.state==='recording') await new Promise(ok => { SW.rec.onstop = ok; SW.rec.stop(); setTimeout(ok,1200); });
  const url = SW.chunks.length ? URL.createObjectURL(new Blob(SW.chunks,{type:SW.rec?.mimeType||'video/mp4'})) : null;
  let res = null; if (url) { const off = await offline(url,fr,Math.max(0,(SW.go-SW.t0)/1000-1.2)); if (off.length>=20) { const r2 = analyze(off,ar,aOpt()); if (!r2.err) res = r2; } }
  if (!res) res = analyze(fr,ar,aOpt()); res.mirror = true; res.url = url;
  if (res.err) { quick(null,res.err); return; }
  swKeep(res); SW.session.push(res); quick(res); };
/* Werte für den Simulator: Art des Schlags, Handtempo (Rumpflängen pro Sekunde), Ausholweite, Qualität */
const shotOf = (raw,ar,res,minB = .12) => { const fr = smooth(norm(raw,ar)); if (fr.length<6) return null; const T = median(fr.map(torso)), H = fr.map(hands);
  const A = [median(H.slice(0,5).map(h => h[0])),median(H.slice(0,5).map(h => h[1]))]; let top = 0, bi = 0; H.forEach((h,i) => { if (h[1]<H[top][1]) top = i; if (dst(h,A)>dst(H[bi],A)) bi = i; });
  const sp = []; for (let i = Math.max(1,Math.min(top,bi)); i<fr.length; i++) { const dt = (fr[i].t-fr[i-1].t)/1000; if (dt>.004) sp.push(dst(H[i],H[i-1])/T/dt); }
  const speed = sp.length ? [...sp].sort((a,b) => b-a).slice(0,3).reduce((a,b,_,x) => a+b/x.length,0) : 0, amp = (A[1]-H[top][1])/T, back = dst(H[bi],A)/T;
  if (back<minB) return null; const kind = H[top][1]<shM(fr[top])[1] ? 'full' : amp>.55 || back>1 ? 'half' : 'putt';
  return {kind, speed, amp, back, score:res && !res.err ? res.score : null, faults:res && !res.err ? res.checks.filter(c => !c.ok).map(c => c.k) : []}; };
/* Zweiter Durchgang: Das aufgenommene Video wird Bild für Bild (40 pro Sekunde) durch die Erkennung geschickt.
   Live schafft das Handy oft nur 15 bis 25 Bilder pro Sekunde, und gerade der schnelle Abschwung fällt dann durchs Raster. */
const offline = async (url,live,from) => { const v = SW.ov ||= Object.assign(document.createElement('video'),{muted:true,playsInline:true,preload:'auto'}); v.src = url;
  const ok = await new Promise(res => { v.onloadeddata = () => res(true); v.onerror = () => res(false); setTimeout(() => res(false),4000); }); if (!ok) return [];
  let dur = v.duration; if (!isFinite(dur)) { v.currentTime = 1e6; await new Promise(res => { v.onseeked = res; setTimeout(res,1500); }); dur = v.duration; } if (!isFinite(dur) || !dur) return [];
  /* nur das Fenster um den Schwung: vom ruhigen Stehen bis kurz nach dem Finish */
  const t0 = from ?? (live.length ? Math.max(0,live[0].vt-.1) : 0), t1 = Math.min(dur, live.length ? live[live.length-1].vt+.3 : dur), out = [], step = 1/40;
  for (let t = t0; t<=t1; t += step) { v.currentTime = t; await new Promise(res => { const d = () => { v.removeEventListener('seeked',d); res(); }; v.addEventListener('seeked',d); setTimeout(d,500); });
    const r = SW.lm.detectForVideo(v,performance.now()); if (r.landmarks.length) { const f = toF(r,t*1000); f.vt = t; out.push(f); }
    swStat(`Werte aus … ${Math.round((t-t0)/((t1-t0)||1)*100)} %`); }
  return out; };
/* Kurzauswertung groß im Bild, aus ein paar Metern lesbar. Nach 6 Sekunden geht es von selbst weiter. */
const quick = (res,err) => { const q = $('swQuick'); clearTimeout(SW.qT); if (res===0) { q.classList.remove('on'); return; }
  const S = window.CAD.S, foc = S.swFocus && res?.checks.find(c => c.k===S.swFocus), top = res?.checks.filter(c => !c.ok).sort((a,b) => b.s*b.w-a.s*a.w)[0];
  q.innerHTML = err ? `<b class="qe">Nicht erkannt</b><p>${err}</p>` : `<b class="${label(res.score)[1]}">${fmt(res.score)}</b><em>${label(res.score)[0]}</em><p>${foc ? `${foc.ok?'✓':'✗'} ${foc.t}: ${foc.v}` : top ? `${top.bad}` : 'Alles im grünen Bereich'}</p>`
    +`<p class="qh">👍 Daumen hoch für den nächsten Schwung</p><div class="qb">${err?'':'<button data-q="view">Schwung analysieren</button>'}<button data-q="sum">Serie (${SW.session.length})</button><button data-q="next">Weiter</button></div>`;
  q.classList.add('on'); swStat(err ? 'Nicht erkannt' : `Schwung ${SW.session.length}`); SW.st = 'pause'; SW.upT = 0; cancelAnimationFrame(SW.raf); swLoop(); };
/* Daumen hoch erkennen. Aus 3 bis 4 m ist die Hand im Bild winzig, deshalb schneiden wir den Bereich um das Handgelenk aus,
   vergrößern ihn und geben nur diesen Ausschnitt an die Handgesten-Erkennung (MediaPipe Gesture Recognizer). */
let GR = null, grLoad = null; const grGet = () => grLoad ||= (async () => { const {GestureRecognizer, FilesetResolver} = await import(MPB+'vision_bundle.mjs'); const fs = await FilesetResolver.forVisionTasks(MPB+'wasm');
  for (const d of ['GPU','CPU']) { try { GR = await GestureRecognizer.createFromOptions(fs,{baseOptions:{modelAssetPath:MPB+'gesture_recognizer.task',delegate:d},runningMode:'IMAGE',numHands:1,minHandDetectionConfidence:.4}); return GR; } catch {} } })().catch(() => null);
const gestOf = async (v,f) => { if (!GR) { grGet(); return null; } const vw = v.videoWidth, vh = v.videoHeight, T = torso(f)*vh, c = SW.gc ||= Object.assign(document.createElement('canvas'),{width:224,height:224}), g = c.getContext('2d',{willReadFrequently:true});
  for (const [w,e] of [[J.rw,J.re],[J.lw,J.le]]) { const W = f.p[w], E = f.p[e]; if (W[2]<.3) continue; const cx = (W[0]+(W[0]-E[0])*.35)*vw, cy = (W[1]+(W[1]-E[1])*.35)*vh, sz = Math.max(48,T*.75);
    g.drawImage(v,cx-sz/2,cy-sz/2,sz,sz,0,0,224,224); try { const r = GR.recognize(c), top = r.gestures?.[0]?.[0]; if (top && top.score>.55 && top.categoryName!=='None') return {k:top.categoryName,w,low:W[1]>hipM(f)[1],high:W[1]<shM(f)[1]}; } catch {} }
  return null; };
/* Fokus: nur auf einen Punkt achten */
const focusBtn = () => { const S = window.CAD.S, c = CHK[S.swFocus]; $('swFoc').textContent = c ? `Fokus: ${c.t}` : 'Fokus: alles'; };
const focusPick = () => { const S = window.CAD.S, p = $('swFocP'); clearTimeout(SW.qT); p.innerHTML = `<b>Worauf willst du achten?</b><button data-foc="" aria-pressed="${!S.swFocus}">Alles</button>${Object.entries(CHK).map(([k,c]) => `<button data-foc="${k}" aria-pressed="${S.swFocus===k}">${c.t}</button>`).join('')}`; p.classList.add('on'); };

/* Video aus den Fotos: Bild für Bild durchgehen */
/* Video aus den Fotos. Zuerst grob durchsehen, wo der Schwung ist, dann nur dort Bild für Bild.
   Zeitlupen-Videos vom iPhone (120 oder 240 Bilder pro Sekunde) laufen langsamer ab. Dichtes Abtasten im langsamen Teil
   heißt dann viele echte Bilder pro Sekunde Schwung, also deutlich schärfere Phasen. Den Rhythmus kann man so aber nicht messen. */
const scanAt = async (v,t) => { v.currentTime = t; await new Promise(ok => { const d = () => { v.removeEventListener('seeked',d); ok(); }; v.addEventListener('seeked',d); setTimeout(d,800); });
  const r = SW.lm.detectForVideo(v,performance.now()); return r.landmarks.length ? Object.assign(toF(r,t*1000),{vt:t}) : null; };
const swFile = async (file,slow = false) => { swOpen(); SW.mirror = false; const v = $('swV'); SW.url && URL.revokeObjectURL(SW.url); SW.url = URL.createObjectURL(file); v.src = SW.url; v.srcObject = null;
  await new Promise((ok,no) => { v.onloadedmetadata = ok; v.onerror = no; }).catch(() => null); if (!v.duration) { swClose(); return toast('Video konnte nicht gelesen werden'); }
  swStat('Lade Bilderkennung …'); try { await swLoad(); } catch { swClose(); return toast('Bilderkennung lädt nicht'); }
  SW.st = 'file'; const dur = Math.min(v.duration,90), cs = Math.max(.12,dur/160), coarse = [];
  /* 1. grob: wo bewegen sich die Hände am meisten? */
  for (let t = 0; t<dur && SW.st==='file'; t += cs) { const f = await scanAt(v,t); if (f) { coarse.push(f); const {W,H,g} = fitC(); g.clearRect(0,0,W,H); drawSk(g,f,W,H,() => '#fff',3,.85); } swStat(`Suche den Schwung … ${Math.round(t/dur*100)} %`); }
  if (SW.st!=='file') return; let t0 = 0, t1 = Math.min(dur,20);
  if (coarse.length>6) { const T = median(coarse.map(torso)), mv = coarse.map((f,i) => i ? dst(hands(f),hands(coarse[i-1])) : 0), top = coarse.reduce((b,f,i) => hands(f)[1]<hands(coarse[b])[1] ? i : b,0);
    let a = top; while (a>0 && !(mv[a]<.04*T && (a<2 || mv[a-1]<.04*T))) a--; let e = top; while (e<coarse.length-1 && !(mv[e]<.04*T && (e>coarse.length-3 || mv[e+1]<.04*T)) || e<top+2) { if (e>=coarse.length-1) break; e++; }
    t0 = Math.max(0,coarse[a].vt-(slow?1.5:1)); t1 = Math.min(dur,coarse[Math.min(coarse.length-1,e+1)].vt+(slow?1.5:1)); }
  /* 2. fein: 40 Bilder je Sekunde Video, höchstens 700 */
  const step = Math.max(1/40,(t1-t0)/700), fr = [];
  for (let t = t0; t<=t1 && SW.st==='file'; t += step) { const f = await scanAt(v,t); if (f) { fr.push(f); if (fr.length%3===0) { const {W,H,g} = fitC(); g.clearRect(0,0,W,H); drawSk(g,f,W,H,() => '#fff',3,.85); } } swStat(`Werte aus … ${Math.round((t-t0)/((t1-t0)||1)*100)} %`); }
  if (SW.st!=='file') return; const res = analyze(fr,(v.videoWidth||16)/(v.videoHeight||9),aOpt({slow})); res.url = SW.url; res.mirror = false; if (!res.err) swKeep(res); swShow(res); };
const swOpen = () => { handTxt(); swEl.classList.add('on'); swEl.classList.remove('res','mir'); document.body.classList.add('swOn'); $('swBody').innerHTML = ''; $('swBub').hidden = true; ghost(0); count(0); const c = $('swC'); c.getContext('2d').clearRect(0,0,c.width,c.height); };

/* ---------- Auswertung ---------- */
const PH = [['addr','Ansprechen'],['take','Ausholen'],['top','Oben'],['imp','Treffmoment'],['fin','Finish']];
const fmt = n => String(n).replace('.',',');
const reView = (res,v) => { const n = analyze(res.raw,res.ar,{...res.opt,view:v}); if (n.err) return toast('So lässt sich der Schwung nicht auswerten'); Object.assign(n,{url:res.url,mirror:res.mirror,entry:res.entry});
  if (res.entry) { res.entry.v = n.view; res.entry.s = n.score; res.entry.c = Object.fromEntries(n.checks.map(c => [c.k,c.ok?1:0])); save(); } const i = (SW.session||[]).indexOf(res); if (i>=0) SW.session[i] = n; swShow(n); };
const swShow = res => { if (res.err && res.mirror==null) res.mirror = SW.mirror; quick(0); clearTimeout(SW.qT); cancelAnimationFrame(SW.raf); SW.stream?.getTracks().forEach(t => t.stop()); SW.stream = null; const vv = $('swV'); vv.srcObject = null; if (res.url && vv.src!==res.url) vv.src = res.url;
  SW.mirror = !!res.mirror; SW.res = res; SW.st = 'res'; swEl.classList.add('res'); swEl.classList.remove('sum'); swEl.classList.toggle('mir',SW.mirror); swEl.scrollTop = 0;
  if (res.err) { swStat('Nicht erkannt'); SW.mirror = !!res.mirror; $('swBody').innerHTML = `<p>${res.err}</p><div class="row"><button class="btn red" data-sw="again">Nochmal</button><button class="btn lt" data-sw="close">Schließen</button></div>`; bind(res); return; }
  const ch = res.checks, bad = ch.filter(c => !c.ok).sort((a,b) => b.s*b.w-a.s*a.w), good = ch.filter(c => c.ok), [lb,lc] = label(res.score), top = bad[0];
  swStat(`${res.clean ? 'Langsam & sauber · ' : ''}${VIEWN[res.view][0].toUpperCase()+VIEWN[res.view].slice(1)} gefilmt`);
  const areas = ['Kopf','Haltung','Drehung','Arme','Gewicht','Rhythmus'].map(a => { const l = ch.filter(c => c.area===a); if (!l.length) return ''; const w = l.filter(c => !c.ok).sort((x,y) => y.s-x.s)[0];
    return `<div class="swa"><span><i class="${w?'no':'ok'}"></i>${a}</span><p>${w ? `${w.bad}, ${w.v}.` : l.map(c => c.good).join('. ')+'.'}</p></div>`; }).join('');
  const card = c => `<div class="swi${c.ok?' done':''}"><div class="swf">${pict(c)}</div><div><b>${c.t}</b><span class="swv">${c.ok?'Passt':'Verbessern'} · ${c.v}${c.approx?' (grob)':''}</span>${c.ok?'':`<p>${c.tip}</p>`}<button class="swph" data-ph="${c.ph}">Im Video zeigen</button></div></div>`;
  $('swBody').innerHTML = `<div class="swctl"><button id="swPlay" aria-label="Abspielen">▶</button><div class="swtl"><input type="range" id="swR" min="0" max="1000" value="0" aria-label="Im Video spulen"><div id="swMk"></div></div><button id="swSlow" aria-pressed="${SW.slow}" aria-label="Zeitlupe">½×</button></div>
    <label class="swfull"><input type="checkbox" id="swFull" ${SW.full?'checked':''}> Ganzer Weg der Hände</label>
    <div class="swvw"><span>${res.sure ? 'Gefilmt' : 'Nicht ganz sicher, von wo gefilmt. Bitte prüfen:'}</span><div class="chips">${Object.entries(VIEWN).map(([k,t]) => `<button data-rv="${k}" aria-pressed="${res.view===k}">${t}</button>`).join('')}</div></div>
    ${outHtml(res)}<div class="swscore ${lc}"><div><span>Score</span><b>${fmt(res.score)}<small>/10</small></b></div><em>${lb}</em></div>
    ${cleanHtml(res)}
    <h3>Bildfolge</h3><div class="swseq">${PH.map(([k,n]) => `<button data-ph="${k}"><canvas data-th="${k}" width="168" height="252"></canvas>${res.byPh[k]!=null?`<b class="${label(res.byPh[k])[1]}">${fmt(res.byPh[k])}</b>`:''}<span>${n}</span></button>`).join('')}</div>
    ${top?`<h3>Wichtigster Punkt</h3><div class="swprio"><div class="swf">${pict(top)}</div><div><b>${top.t}</b><p>${top.bad}, ${top.v}. ${top.tip}</p></div></div>`:`<h3>Starker Schwung</h3><p>Alle Punkte, die die App sehen kann, passen.</p>`}
    <h3>Körper</h3><div class="swas">${areas}</div>
    ${bad.length>1?`<h3>Alle Punkte zum Verbessern</h3>${bad.map(card).join('')}`:''}${good.length?`<p class="mute" style="margin-top:14px">Passt schon</p>${good.map(card).join('')}`:''}
    <p class="mute" style="margin-top:12px">Gemessen nur am Körper. Den Schläger erkennt die App nicht, die farbige Linie ist der Weg deiner Hände. Drehungen sind aus einer Kamera nur grob zu schätzen. ${res.view==='face'?'Von hinten gefilmt prüft die App zusätzlich Haltung, Abstand zum Ball und die Schwungbahn.':'Von vorne gefilmt prüft die App zusätzlich Drehung, Gewicht, Kopf, Ballposition und Aufkommpunkt.'}${res.clean ? ' Der Schläger ist aus der Linie Schulter–Hände geschätzt, Zentimeter und Winkel sind deshalb Richtwerte.' : ''}</p>
    <div class="row">${res.mirror?`<button class="btn red" data-sw="again">Weiter schwingen</button><button class="btn lt" data-sw="sum">Serie (${SW.session.length})</button>`:`<button class="btn red" data-sw="again">Nächstes Video</button><button class="btn lt" data-sw="close">Fertig</button>`}</div>`;
  bind(res); thumbs(res); };

const cleanPaint = (g,W,H,res,i) => { const c = res.clean, sx = 1/res.ar, X = p => p*sx*W, Y = p => p*H, f = res.fr[i], Rh = window.CAD.S.hand!=='L', h = hands(f), C = c.C[i], gy = Y(c.ground);
  g.save(); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2.5; g.setLineDash([7,5]); g.beginPath(); g.moveTo(X(h[0]),Y(h[1])); g.lineTo(X(C[0]),Math.min(Y(C[1]),gy+6)); g.stroke(); g.setLineDash([]);
  if (c.ball) { g.fillStyle = '#fff'; g.beginPath(); g.arc(X(c.ball[0]),gy,6,0,7); g.fill(); }
  if (c.lo!=null && i>=c.lo) { const lx = X(c.C[c.lo][0]); g.strokeStyle = '#4fd1ff'; g.lineWidth = 3; g.beginPath(); g.moveTo(lx,gy-14); g.lineTo(lx,gy+14); g.stroke(); }
  /* Spur des Schlägerkopfs unten */ g.strokeStyle = 'rgba(79,209,255,.8)'; g.lineWidth = 2; g.beginPath(); let on = 0; for (let k = res.P.top; k<=Math.min(i,res.P.fin); k++) { const q = c.C[k], y = Math.min(Y(q[1]),gy+6); if (y<gy-H*.22) { on = 0; continue; } on ? g.lineTo(X(q[0]),y) : g.moveTo(X(q[0]),y); on = 1; } g.stroke(); g.restore(); };
/* Grafiken für Langsam & sauber */
const cleanHtml = res => { const c = res.clean; if (!c) return ''; const Rh = window.CAD.S.hand!=='L', club = (window.CAD.CLUBS.find(x => x[0]===c.club)||[,'Eisen 7'])[1], id = c.id; let h = `<h3>Langsam & sauber · ${club}</h3>`;
  if (res.view==='face') {
    if (c.low!=null) { const sc = 4, bx = 150, lx = bx+clamp(c.low,-30,30)*sc, z0 = bx+id.low[0]*sc, z1 = bx+id.low[1]*sc, att = c.att||0, k = Math.tan(att*rad);
      const pts = []; for (let d = -32; d<=32; d += 4) { const x = lx+d*sc*1.3, y = 97-((d*sc*1.3)**2)/260; pts.push(`${x},${Math.max(8,y)}`); }
      h += `<div class="cln"><svg viewBox="0 0 300 130" role="img" aria-label="Aufkommpunkt"><rect x="0" y="98" width="300" height="32" fill="#5b9446"/><rect x="${Math.min(z0,z1)}" y="92" width="${Math.abs(z1-z0)}" height="12" rx="3" fill="#5ee07a" opacity=".45"/>
        <polyline points="${pts.join(' ')}" fill="none" stroke="#4fd1ff" stroke-width="3" stroke-dasharray="6 4"/><circle cx="${bx}" cy="93" r="5" fill="#fff" stroke="#333"/><path d="M${lx} 84v26" stroke="#4fd1ff" stroke-width="3"/>
        <text x="${bx}" y="80" font-size="11" text-anchor="middle" fill="currentColor">Ball</text><text x="${lx}" y="124" font-size="11" text-anchor="middle" fill="#fff">tiefster Punkt</text><text x="${(z0+z1)/2}" y="20" font-size="11" text-anchor="middle" fill="#5ee07a">gut</text><path d="M${(z0+z1)/2} 24v64" stroke="#5ee07a" stroke-dasharray="2 3"/>
        <text x="${Rh?290:10}" y="${Rh?60:60}" font-size="11" text-anchor="${Rh?'end':'start'}" fill="currentColor">Ziel ${Rh?'→':'←'}</text></svg>
        <p><b>${c.low>=0 ? `${Math.round(c.low)} cm nach dem Ball` : `${Math.round(-c.low)} cm vor dem Ball`}</b> · gut wären ${id.low[0]} bis ${id.low[1]} cm${c.att!=null ? ` · Eintreffwinkel etwa ${c.att>0?'+':''}${Math.round(c.att)}° (gut: ${id.att[0]} bis ${id.att[1]}°)` : ''}</p></div>`; }
    if (c.pos!=null) { const W2 = 240, fx = p => 30+p*W2, a = fx(id.pos[0]), b = fx(id.pos[1]), bp = fx(clamp(c.pos,-.15,1.2)), tf = Rh ? 30 : 270, lf = Rh ? 270 : 30, mir = Rh ? 1 : -1, X = x => Rh ? x : 300-x;
      h += `<div class="cln"><svg viewBox="0 0 300 120" role="img" aria-label="Stand von oben"><rect x="${Math.min(X(a),X(b))}" y="54" width="${Math.abs(X(b)-X(a))}" height="22" rx="6" fill="#5ee07a" opacity=".4"/>
        <rect x="${X(30)-9}" y="22" width="18" height="40" rx="9" fill="currentColor" opacity=".55"/><rect x="${X(270)-9}" y="22" width="18" height="40" rx="9" fill="currentColor" opacity=".55"/>
        <circle cx="${X(bp)}" cy="65" r="7" fill="#fff" stroke="#333"/><text x="${X(30)}" y="14" font-size="10" text-anchor="middle" fill="currentColor">hinterer Fuß</text><text x="${X(270)}" y="14" font-size="10" text-anchor="middle" fill="currentColor">vorderer Fuß</text>
        <path d="M150 96H${Rh?260:40}" stroke="currentColor" stroke-width="1.5" marker-end="url(#ar)"/><defs><marker id="ar" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="currentColor"/></marker></defs><text x="150" y="112" font-size="10" text-anchor="middle" fill="currentColor">zum Ziel</text></svg>
        <p><b>Ballposition:</b> ${c.pos>=id.pos[0] && c.pos<=id.pos[1] ? 'passt zum Schläger' : `Ball etwa ${Math.round(Math.abs(c.shift))} cm weiter ${c.shift>0 ? 'zum vorderen' : 'zum hinteren'} Fuß legen, oder dich so weit ${c.shift>0 ? 'zurück' : 'nach vorne'} stellen`}. Der grüne Bereich ist richtig für ${club}. Standbreite ${c.wid.toFixed(1).replace('.',',')} × Schulterbreite (gut: ${id.wid[0].toString().replace('.',',')} bis ${id.wid[1].toString().replace('.',',')}).</p></div>`; }
    h += `<p class="mute">Für Bahn und Ballrichtung von hinten filmen.</p>`;
  } else {
    const fl = flight(c.path,Rh), p = c.path ?? 0, m = Rh ? 1 : -1, an = clamp(p*2,-35,35)*m*rad, ex = clamp(-p*m*6,-85,85), sx = clamp(p*m*1.2,-20,20);
    if (fl) h += `<div class="cln"><svg viewBox="0 0 300 160" role="img" aria-label="Schwungbahn und Ballflug von oben"><path d="M150 152V8" stroke="currentColor" stroke-width="1.5" stroke-dasharray="4 4" opacity=".55"/><text x="156" y="16" font-size="10" fill="currentColor">Ziellinie</text>
      <defs><marker id="ar2" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L8 4L0 8z" fill="#4fd1ff"/></marker></defs>
      <path d="M${150-Math.sin(an)*46} ${112+Math.cos(an)*46}L${150+Math.sin(an)*30} ${112-Math.cos(an)*30}" stroke="#4fd1ff" stroke-width="4" marker-end="url(#ar2)"/>
      <path d="M150 112Q${150+sx} 62 ${150+sx*1.6+ex} 14" fill="none" stroke="#ffd23f" stroke-width="3"/><circle cx="150" cy="112" r="5" fill="#fff" stroke="#333"/>
      <text x="8" y="150" font-size="10" fill="#4fd1ff">Schwungbahn</text><text x="8" y="136" font-size="10" fill="#ffd23f">Ballflug, wenn die Fläche gerade steht</text></svg>
      <p><b>${fl.t}.</b> ${fl.n}. Bahn ${c.path<-2 ? `etwa ${Math.round(-c.path)}° von außen nach innen` : c.path>1.5 ? `etwa ${Math.round(c.path)}° von innen nach außen` : 'fast gerade'}. Die Schlagfläche sieht die Kamera nicht. Steht sie offen, fliegt der Ball weiter ${Rh?'rechts':'links'}, geschlossen weiter ${Rh?'links':'rechts'}.</p></div>`;
    else h += `<p>Die Bahn ließ sich nicht sicher auswerten. Steh ganz im Bild und schwing ganz durch.</p>`;
    h += `<p class="mute">Für Aufkommpunkt und Ballposition von vorne filmen.</p>`; }
  return h; };
/* Wie flog der Ball? Wird beim Schwung gespeichert und in Mein Spiel ausgewertet */
const outHtml = res => `<div class="swout"><span>Wie flog der Ball?</span><div class="chips">${OUT.map(([k,t]) => `<button data-out="${k}" aria-pressed="${res.entry?.o===k}">${t}</button>`).join('')}</div></div>`;
/* Übersicht der Serie */
const swSum = () => { quick(0); clearTimeout(SW.qT); cancelAnimationFrame(SW.raf); SW.stream?.getTracks().forEach(t => t.stop()); SW.stream = null; const v = $('swV'); v.pause(); v.srcObject = null;
  SW.st = 'sum'; swEl.classList.add('res','sum'); swEl.scrollTop = 0; swStat('Deine Serie'); const L = SW.session, sc = L.map(r => r.score), av = sc.reduce((a,b) => a+b,0)/(sc.length||1), sd = Math.sqrt(sc.reduce((a,b) => a+(b-av)**2,0)/(sc.length||1));
  const cnt = {}; for (const r of L) for (const c of r.checks) if (!c.ok) cnt[c.k] = (cnt[c.k]||0)+1; const most = Object.entries(cnt).sort((a,b) => b[1]-a[1])[0];
  $('swBody').innerHTML = `<h2>Deine Serie</h2>${L.length?`<div class="swsc"><div><span>Schnitt aus ${L.length}</span><b>${av.toFixed(1).replace('.',',')}<small>/10</small></b></div><div><span>Bester</span><b>${fmt(Math.max(...sc))}<small>/10</small></b></div></div>
    <p>${sd<.8?'Sehr gleichmäßig geschwungen.':sd<1.6?'Recht gleichmäßig.':'Die Schwünge schwanken noch stark.'}${most?` Am häufigsten: ${CHK[most[0]].t} (${most[1]} von ${L.length}).`:''}</p>
    <div class="swrows">${L.map((r,k) => { const top = r.checks.filter(c => !c.ok).sort((a,b) => b.s*b.w-a.s*a.w)[0]; return `<div class="swrow"><button data-view="${k}"><b class="${label(r.score)[1]}">${fmt(r.score)}</b><span>Schwung ${k+1}<small>${top?top.bad:'Alles im grünen Bereich'}</small></span><em>›</em></button><div class="chips">${OUT.map(([o,t]) => `<button data-out="${o}" data-k="${k}" aria-pressed="${r.entry?.o===o}">${t}</button>`).join('')}</div></div>`; }).join('')}</div>`
    :'<p>Noch kein Schwung in dieser Serie.</p>'}<div class="row" style="margin-top:16px"><button class="btn red" data-sw="again">Weiter schwingen</button><button class="btn lt" data-sw="close">Fertig</button></div>`;
  bind({err:1,sum:1}); };
swEl.addEventListener('click', e => { const S = window.CAD.S, b = e.target.closest('[data-q],[data-foc],#swFoc,[data-out],[data-view]'); if (!b) return; e.stopPropagation();
  if (b.id==='swFoc') return focusPick();
  if (b.dataset.foc!=null) { S.swFocus = b.dataset.foc || null; save(); $('swFocP').classList.remove('on'); focusBtn(); return; }
  if (b.dataset.out) { const res = b.dataset.k!=null ? SW.session[+b.dataset.k] : SW.res; if (!res?.entry) return; res.entry.o = res.entry.o===b.dataset.out ? null : b.dataset.out; save(); for (const x of b.parentNode.children) x.setAttribute('aria-pressed',x.dataset.out===res.entry.o); return; }
  if (b.dataset.view!=null) return swShow(SW.session[+b.dataset.view]);
  const q = b.dataset.q; if (q==='view') swShow(SW.session[SW.session.length-1]); else if (q==='sum') swSum(); else if (q==='next') swArm('Bereit für den nächsten Schwung'); }, true);
/* Zeichnen über dem Video: Skelett grün oder rot, Hilfslinien, Weg der Hände, Winkel */
const paintAt = (g,W,H,res,i,o = {}) => { if (res.clean?.C && res.view==='face' && !o.thumb) cleanPaint(g,W,H,res,i); const fr = res.fr, f = fr[i], A = fr[res.P.addr], sx = 1/res.ar, un = q => ({p:q.p.map(p => [p[0]*sx,p[1],p[2]])}), fa = un(A), ff = un(f), P = res.P, ch = res.checks;
  const badB = new Set(), badHead = ch.some(c => !c.ok && c.head), badSpine = ch.some(c => !c.ok && c.spine), hand = window.CAD.S.hand!=='L';
  for (const c of ch) if (!c.ok) { const B = c.bones==='lead' ? (hand?ARM_L:ARM_R) : c.bones; for (const [a,b] of B||[]) badB.add(a+'-'+b); }
  const G = '#5ee07a', Rd = '#ff4b26', Yl = '#ffd23f', s = Math.max(1,W/700);
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  /* Weg der Hände: gelb beim Ausholen, rot im Abschwung, grün im Durchschwung */
  const end = o.full ? fr.length-1 : i; if (!o.thumb && end>P.addr) { const seg = (a,b,col) => { if (b<=a) return; const path = () => { g.beginPath(); for (let k = a; k<=b; k++) { const h = hands(un(fr[k])); k===a ? g.moveTo(h[0]*W,h[1]*H) : g.lineTo(h[0]*W,h[1]*H); } };
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 7*s; path(); g.stroke(); g.strokeStyle = col; g.lineWidth = 4*s; path(); g.stroke(); };
    seg(P.addr,Math.min(end,P.top),Yl); seg(P.top,Math.min(end,P.imp),Rd); seg(P.imp,Math.min(end,fr.length-1),G); }
  g.setLineDash([8*s,7*s]); g.lineWidth = 2.5*s;
  if (o.thumb) {} else if (res.view==='face') { const n = fa.p[0], ns = shM(fa), hw = Math.abs(n[1]-ns[1])*H*.75; g.strokeStyle = badHead ? Rd : G; g.strokeRect(n[0]*W-hw,n[1]*H-hw*1.1,hw*2,hw*2.1); g.strokeStyle = 'rgba(120,200,255,.85)'; g.beginPath(); g.moveTo(0,n[1]*H); g.lineTo(W,n[1]*H); g.stroke(); }
  else { const h = hipM(fa), sh = shM(fa), k = 2.6; g.strokeStyle = badSpine ? Rd : G; g.beginPath(); g.moveTo(h[0]*W,h[1]*H); g.lineTo((h[0]+(sh[0]-h[0])*k)*W,(h[1]+(sh[1]-h[1])*k)*H); g.stroke();
    const ball = Math.sign(fa.p[0][0]-h[0])||1, back = ball>0 ? Math.min(fa.p[23][0],fa.p[24][0]) : Math.max(fa.p[23][0],fa.p[24][0]); g.strokeStyle = ch.some(c => !c.ok && c.wall) ? Rd : 'rgba(120,200,255,.9)'; g.beginPath(); g.moveTo(back*W-ball*10*s,h[1]*H-.22*H); g.lineTo(back*W-ball*10*s,H); g.stroke(); }
  g.setLineDash([]);
  if (Math.abs(i-P.imp)<=2) drawSk(g,fa,W,H,() => Yl,5,.4);
  drawSk(g,ff,W,H,(a,b) => a==='head' ? (badHead?Rd:G) : badB.has(a+'-'+b) ? Rd : G,4,.95);
  /* Wirbelsäule mit Winkel */
  const h = hipM(ff), sh = shM(ff); g.strokeStyle = badSpine ? Rd : G; g.lineWidth = 5*s; g.beginPath(); g.moveTo(h[0]*W,h[1]*H); g.lineTo(sh[0]*W,sh[1]*H); g.stroke();
  if (res.view!=='face' && !o.thumb) { const ang = Math.round(res.tilt[i]), x = h[0]*W, y = h[1]*H, r = 34*s, a0 = -Math.PI/2, a1 = Math.atan2(sh[1]*H-y,sh[0]*W-x);
    g.fillStyle = badSpine ? 'rgba(255,75,38,.35)' : 'rgba(94,224,122,.35)'; g.beginPath(); g.moveTo(x,y); g.arc(x,y,r,Math.min(a0,a1),Math.max(a0,a1)); g.closePath(); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 2*s; g.beginPath(); g.moveTo(x,y); g.lineTo(x,y-r*1.6); g.stroke();
    const tx = x+(sh[0]*W-x)*.55, ty = y+(sh[1]*H-y)*.55-18*s, t = `${ang}°`; g.font = `700 ${20*s}px BC, sans-serif`; const tw = g.measureText(t).width+18*s;
    g.fillStyle = 'rgba(6,21,15,.82)'; g.strokeStyle = badSpine ? Rd : G; g.lineWidth = 2*s; g.beginPath(); g.roundRect(tx-tw/2,ty-15*s,tw,30*s,15*s); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (SW.mirror) { g.save(); g.translate(tx,ty); g.scale(-1,1); g.fillText(t,0,s); g.restore(); } else g.fillText(t,tx,ty+s); }
  g.restore(); };

/* Vorschaubilder der Phasen: Ausschnitt um den Körper, Hochformat */
const thumbs = async res => { const v = $('swV'); for (const [k] of PH) { const c = swEl.querySelector(`[data-th="${k}"]`); if (!c) continue; const i = res.P[k], f = res.fr[i], g = c.getContext('2d'), W = c.width, H = c.height;
    g.fillStyle = '#0d2a22'; g.fillRect(0,0,W,H);
    const xs = f.p.map(p => p[0]/res.ar), ys = f.p.map(p => p[1]), hgt = Math.min(1,(Math.max(...ys)-Math.min(...ys))*1.45), cy = (Math.min(...ys)+Math.max(...ys))/2, cx = (Math.min(...xs)+Math.max(...xs))/2, wdt = Math.min(1,hgt*(W/H)/res.ar);
    const sx0 = clamp(cx-wdt/2,0,1-wdt), sy0 = clamp(cy-hgt/2,0,1-hgt);
    if (v.src && v.videoWidth) { v.pause(); v.currentTime = f.vt??0; await new Promise(ok => { const d = () => { v.removeEventListener('seeked',d); ok(); }; v.addEventListener('seeked',d); setTimeout(d,700); }); g.save(); if (SW.mirror) { g.translate(W,0); g.scale(-1,1); } g.drawImage(v,sx0*v.videoWidth,sy0*v.videoHeight,wdt*v.videoWidth,hgt*v.videoHeight,0,0,W,H); g.restore(); }
    g.save(); if (SW.mirror) { g.translate(W,0); g.scale(-1,1); } g.scale(1/wdt,1/hgt); g.translate(-sx0*W,-sy0*H); paintAt(g,W,H,res,i,{thumb:1}); g.restore(); }
  if (SW.st==='res') SW.go?.(res.P.top); };

const bind = res => { const v = $('swV');
  swEl.onclick = e => { const b = e.target.closest('[data-ph],[data-sw],[data-rv],#swPlay,#swSlow'); if (!b) return;
    if (b.dataset.rv) { if (b.dataset.rv!==res.view) reView(res,b.dataset.rv); return; }
    if (b.dataset.ph) { SW.go(res.P[b.dataset.ph]); swEl.scrollTo({top:0,behavior:'smooth'}); }
    else if (b.id==='swPlay') { if (v.paused && v.src) { if (v.currentTime>=v.duration-.05) v.currentTime = 0; v.playbackRate = SW.slow ? .5 : 1; v.play(); b.textContent = '❚❚'; tick(); } else { v.pause(); b.textContent = '▶'; } }
    else if (b.id==='swSlow') { SW.slow = !SW.slow; b.setAttribute('aria-pressed',SW.slow); v.playbackRate = SW.slow ? .5 : 1; }
    else if (b.dataset.sw==='again') { const fromFile = !SW.mirror; if (fromFile) { swClose(); $('swFile').click(); } else swLive(); } else if (b.dataset.sw==='sum') swSum(); else if (b.dataset.sw==='close') { swClose(); if (window.CAD.view==='stats') window.CAD.drawStats(); } };
  if (res.err) return; const fr = res.fr, _v = v, t0 = fr[0].vt??0, t1 = fr[fr.length-1].vt??1;
  const at = vt => { let b = 0; for (let i = 0; i<fr.length; i++) if (Math.abs((fr[i].vt??0)-vt)<Math.abs((fr[b].vt??0)-vt)) b = i; return b; };
  const bubble = i => { const ph = Object.entries({addr:res.P.addr,top:res.P.top,imp:res.P.imp,fin:res.P.fin}).sort((a,b) => Math.abs(a[1]-i)-Math.abs(b[1]-i))[0][0], l = res.checks.filter(c => c.ph===ph && c.k!=='tempo'), w = l.filter(c => !c.ok).sort((a,b) => b.s-a.s)[0], el = $('swBub');
    if (!l.length) { el.hidden = true; return; } el.hidden = false; el.className = w ? 'no' : 'ok'; el.innerHTML = w ? `<i>!</i>${w.bad}` : `<i>✓</i>${l[0].good}`; if (SW.box) { el.style.left = (SW.box.L+10)+'px'; el.style.top = (SW.box.T+SW.box.h-58)+'px'; } };
  const paint = i => { const {W,H,g} = fitC(); g.clearRect(0,0,W,H); paintAt(g,W,H,res,i,{full:SW.full}); bubble(i); };
  $('swMk').innerHTML = PH.filter(([k]) => k!=='take').map(([k,n]) => `<i style="left:${((fr[res.P[k]].vt??0)-t0)/((t1-t0)||1)*100}%" title="${n}"></i>`).join('');
  SW.go = i => { i = clamp(i,0,fr.length-1); SW.cur = i; if (v.src) { v.pause(); $('swPlay').textContent = '▶'; v.currentTime = fr[i].vt??0; } paint(i); $('swR').value = Math.round(((fr[i].vt??0)-t0)/((t1-t0)||1)*1000); };
  const tick = () => { if (v.paused) return; const i = at(v.currentTime); SW.cur = i; paint(i); $('swR').value = Math.round((v.currentTime-t0)/((t1-t0)||1)*1000); (v.requestVideoFrameCallback ? v.requestVideoFrameCallback(tick) : requestAnimationFrame(tick)); };
  v.onended = v.onpause = () => { $('swPlay') && ($('swPlay').textContent = '▶'); };
  $('swR').oninput = e => SW.go(at(t0+(t1-t0)*e.target.value/1000));
  $('swFull').onchange = e => { SW.full = e.target.checked; paint(SW.cur||0); };
  v.onseeked = () => SW.st==='res' && v.paused && paint(SW.cur||0);
  addEventListener('resize', () => SW.st==='res' && paint(SW.cur||0));
  SW.go(res.P.top); };

const simLive = async o => { SW.sim = o; if (SW.stream && ['simwait','pause','wait','count'].includes(SW.st)) return simNext(o); await swLive(true); };
const simGo = () => { if (SW.sim && SW.st==='pause') { window.SND?.play('ready'); swArm(SW.sim.putt ? 'Stell dich zum Putten hin' : 'Stell dich an den Ball'); } };
const simPause = () => { SW.st = 'pause'; SW.upT = 0; SW.th = 0; ghost(0); count(0); quick(0); swStat(SW.sim?.putt ? 'Daumen hoch zum Putten' : 'Daumen hoch zum Abschlagen'); cancelAnimationFrame(SW.raf); swLoop(); };
const simNext = o => { Object.assign(SW.sim ||= {},o); const b = $('swSimB'); b.innerHTML = o.banner||''; b.hidden = !o.banner; swEl.classList.add('on','pip'); document.body.classList.add('swOn'); simPause(); };
const simStop = () => { SW.sim = null; if (SW.st!=='off') swClose(); };
window.SWING = {simLive, simNext, simStop, simGo, shotOf, swLive, swFile, swSlow:f => swFile(f,true), issuesHtml, analyze, CHK, pict, _show:r => { swOpen(); swShow(r); }, get _last() { return SW.res; }, _quick:r => { swOpen(); SW.session ||= []; swKeep(r); SW.session.push(r); quick(r); }, _sum:() => swSum(), _off:async (url) => { await swLoad(); return offline(url,[]); }, _gr:async () => { await grGet(); return !!GR; }};
}
