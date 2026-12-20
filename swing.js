/* ---------- Schwunganalyse ----------
   Die Bilderkennung (MediaPipe Pose, läuft komplett auf dem Handy) findet in jedem Videobild 33 Körperpunkte.
   Daraus werden die vier Phasen des Schwungs bestimmt (Ansprechen, oben, Treffmoment, Finish) und einige Punkte geprüft,
   die man aus einer Kamera-Ansicht verlässlich sehen kann. Schläger, Griff und Ballflug sieht die Erkennung nicht.
   Grenzwerte sind typische Lehrbuchwerte, keine Messung auf den Spieler zugeschnitten. */
{
'use strict';
const {save,toast,$,clamp,rad,EMBED,show,drawStats} = window.CAD;
const SW = {lm:null, loading:null, frames:[], st:'off', stream:null, rec:null, chunks:[], t0:0, res:null, url:null, mirror:false, raf:0};
const MPB = './lib/mp/';
/* Körperpunkte von MediaPipe */
const J = {nose:0, ls:11, rs:12, le:13, re:14, lw:15, rw:16, lh:23, rh:24, lk:25, rk:26, la:27, ra:28, lf:31, rf:32};
const BONES = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,31],[28,32]];

const swLoad = () => SW.loading ||= (async () => {
  const {PoseLandmarker, FilesetResolver} = await import(MPB+'vision_bundle.mjs');
  const fs = await FilesetResolver.forVisionTasks(MPB+'wasm');
  let err; for (const d of ['GPU','CPU']) { try { SW.lm = await PoseLandmarker.createFromOptions(fs,{baseOptions:{modelAssetPath:MPB+'pose_landmarker_full.task',delegate:d},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.5,minPosePresenceConfidence:.5,minTrackingConfidence:.5}); SW.dev = d; return SW.lm; } catch (e) { err = e; } }
  SW.loading = null; throw err; })();

/* ---------- kleine Geometrie ---------- */
const P2 = (f,i) => f.p[i], mid = (a,b) => [(a[0]+b[0])/2,(a[1]+b[1])/2], dst = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
const ang3 = (a,b,c) => { const u = [a[0]-b[0],a[1]-b[1]], v = [c[0]-b[0],c[1]-b[1]], d = Math.hypot(...u)*Math.hypot(...v); return d ? Math.acos(clamp((u[0]*v[0]+u[1]*v[1])/d,-1,1))/rad : 180; };
const hands = f => mid(f.p[J.lw],f.p[J.rw]), hipM = f => mid(f.p[J.lh],f.p[J.rh]), shM = f => mid(f.p[J.ls],f.p[J.rs]);
const torso = f => dst(hipM(f),shM(f));
/* Drehung um die senkrechte Achse aus den 3D-Weltpunkten (grob, eine Kamera schätzt die Tiefe nur) */
const yaw = (f,a,b) => Math.atan2(f.w[a][2]-f.w[b][2], f.w[a][0]-f.w[b][0])/rad;
const dYaw = (a,b) => { let d = Math.abs(a-b)%360; return d>180 ? 360-d : d; };
/* Bild-Koordinaten sind 0..1 und unterschiedlich skaliert; alles in Bildhöhen umrechnen */
const norm = (frames,ar) => frames.map(f => ({...f, p:f.p.map(q => [q[0]*ar,q[1],q[2]])}));
/* Zitterer glätten: gleitender Mittelwert über drei Bilder */
const smooth = fr => fr.map((f,i) => { if (!i || i===fr.length-1) return f; const a = fr[i-1], c = fr[i+1]; return {...f, p:f.p.map((q,k) => [(a.p[k][0]+q[0]+c.p[k][0])/3,(a.p[k][1]+q[1]+c.p[k][1])/3,q[2]]), w:f.w.map((q,k) => q.map((v,j) => (a.w[k][j]+v+c.w[k][j])/3))}; });

/* ---------- Phasen finden ---------- */
const phases = fr => {
  const n = fr.length, H = fr.map(hands), T = median(fr.map(torso));
  const sp = H.map((h,i) => i ? dst(h,H[i-1])/Math.max(1e-3,(fr[i].t-fr[i-1].t)/1000) : 0);
  /* schnellster Moment ist im Abschwung kurz vor dem Treffen */
  let pk = 1; for (let i = 1; i<n; i++) if (sp[i]>sp[pk]) pk = i;
  /* rückwärts bis die Hände ruhig sind: das ist der Start, davor das Ansprechen */
  let st = pk; while (st>1 && !(sp[st]<.35*T && dst(H[st],H[Math.max(0,st-6)])<.08*T)) st--;
  const a0 = Math.max(0,st-8), addr = {i:st, h:[median(H.slice(a0,st+1).map(h => h[0])),median(H.slice(a0,st+1).map(h => h[1]))]};
  /* Start genauer: erstes Bild, in dem die Hände deutlich vom Ansprechen weg sind */
  let s = st; while (s<pk && dst(H[s],addr.h)<.06*T) s++;
  let top = s; for (let i = s; i<=pk; i++) if (H[i][1]<H[top][1]) top = i;
  let imp = top+1; for (let i = top+1; i<Math.min(n,top+Math.round(n/2)); i++) if (dst(H[i],addr.h)<dst(H[imp<n?imp:n-1],addr.h) && fr[i].t-fr[top].t<1200) imp = i;
  imp = Math.min(imp,n-1);
  let fin = imp; while (fin<n-1 && fr[fin].t-fr[imp].t<1300) fin++;
  return {addr:st, start:s, top, imp, fin, T, pk};
};
function median(a) { const b = [...a].sort((x,y) => x-y); return b.length ? b[b.length>>1] : 0; }

/* ---------- Prüfungen ---------- */
/* Jede Prüfung: Kennung, Titel, gut?, Messwert als Text, Tipp, Piktogramm, Phase zum Anzeigen */
const CHK = {
  stance:{t:'Standbreite', tip:'Füße etwa schulterbreit, mit dem Driver etwas breiter. Zu schmal kostet Halt, zu breit blockiert die Drehung.', fig:'stance', ph:'addr'},
  sway:{t:'Becken bleibt beim Ausholen', tip:'Dreh das Becken um die eigene Achse, statt es vom Ziel weg zu schieben. Stell dir vor, du stehst in einem Fass.', fig:'sway', ph:'top'},
  head:{t:'Kopf bleibt ruhig', tip:'Der Kopf darf leicht mitgehen, aber nicht weit vom Ziel weg. Den Blick auf die Rückseite des Balls halten.', fig:'head', ph:'top'},
  turn:{t:'Schulterdrehung', tip:'Dreh die Schultern so weit, dass der Rücken oben zum Ziel zeigt. Die linke Schulter kommt unters Kinn.', fig:'turn', ph:'top'},
  hips:{t:'Beckendrehung', tip:'Das Becken darf etwa halb so weit drehen wie die Schultern. Lass das rechte Knie leicht gebeugt.', fig:'hips', ph:'top'},
  arm:{t:'Linker Arm oben gestreckt', tip:'Der linke Arm bleibt oben lang, ohne steif zu werden. Lieber etwas kürzer ausholen als den Arm knicken.', fig:'arm', ph:'top'},
  rise:{t:'Höhe halten im Treffmoment', tip:'Bleib im Treffmoment so tief wie beim Ansprechen. Die Brust bleibt über dem Ball, bis er weg ist.', fig:'rise', ph:'imp'},
  shift:{t:'Gewicht nach vorne', tip:'Im Finish steht fast das ganze Gewicht auf dem linken Fuß, die rechte Ferse ist hoch, das Becken zeigt zum Ziel.', fig:'shift', ph:'fin'},
  bal:{t:'Ruhiges Finish', tip:'Halte das Finish zwei Sekunden. Wackelst du, war der Schwung zu schnell oder aus dem Gleichgewicht.', fig:'bal', ph:'fin'},
  tempo:{t:'Rhythmus', tip:'Rückschwung etwa dreimal so lang wie der Abschwung. Zähl beim Ausholen „eins, zwei“ und schlag auf „drei“.', fig:'tempo', ph:'top'},
  spine:{t:'Vorneigung beim Ansprechen', tip:'Aus der Hüfte nach vorne kippen, Rücken gerade, bis die Arme locker unter den Schultern hängen.', fig:'spine', ph:'addr'},
  knee:{t:'Kniebeugung', tip:'Knie leicht gebeugt, als würdest du dich auf einen hohen Barhocker setzen.', fig:'knee', ph:'addr'},
  ext:{t:'Becken bleibt hinten', tip:'Das Becken kommt im Abschwung zum Ball, dadurch richtest du dich auf. Stell dir eine Wand hinter dem Po vor und bleib mit dem Po daran.', fig:'ext', ph:'imp'},
  keep:{t:'Vorneigung halten', tip:'Der Oberkörper behält bis zum Treffmoment die Neigung vom Ansprechen. Erst danach darf er hochkommen.', fig:'keep', ph:'imp'}};

const analyze = (raw,ar) => {
  if (raw.length<15) return {err:'Zu kurz. Fang die Aufnahme beim Ansprechen an und hör nach dem Finish auf.'};
  const fr = smooth(norm(raw,ar)), P = phases(fr), T = P.T, A = fr[P.addr], Tp = fr[P.top], I = fr[P.imp], F = fr[P.fin];
  if (!(P.top>P.start && P.imp>P.top)) return {err:'Ich finde keinen vollständigen Schwung. Steh ganz im Bild, auch Füße und Hände.'};
  const shW = dst(A.p[J.ls],A.p[J.rs]);
  /* Ansicht: von vorne sieht man beide Schultern breit, von hinten liegen sie fast übereinander */
  const view = shW/T>.42 ? 'face' : 'dtl';
  const R = CAD.S.hand!=='L', lead = R ? {s:J.ls,e:J.le,w:J.lw,h:J.lh,a:J.la} : {s:J.rs,e:J.re,w:J.rw,h:J.rh,a:J.ra}, trail = R ? {h:J.rh,a:J.ra} : {h:J.lh,a:J.la};
  const tgt = Math.sign(A.p[lead.h][0]-A.p[trail.h][0]) || 1;   /* Richtung zum Ziel im Bild */
  const out = [], add = (k,ok,v,extra={}) => out.push({k,ok,v,...CHK[k],...extra});
  const tb = (fr[P.top].t-fr[P.addr].t), td = (fr[P.imp].t-fr[P.top].t), tr = td>0 ? tb/td : 0;
  if (view==='face') {
    const sw = Math.abs(A.p[J.la][0]-A.p[J.ra][0])/shW;
    add('stance', sw>=.85 && sw<=1.7, `${sw.toFixed(1).replace('.',',')} × Schulterbreite`, {dir:sw<.85?'schmal':sw>1.7?'breit':''});
    const hs = (A.p[J.nose][0]-Tp.p[J.nose][0])*tgt/T; add('head', hs<.3, hs>.05 ? `${Math.round(hs*100)} % Rumpflänge vom Ziel weg` : 'bleibt');
    const ps = (hipM(A)[0]-hipM(Tp)[0])*tgt/T; add('sway', ps<.2, ps>.05 ? `${Math.round(ps*100)} % Rumpflänge seitlich` : 'bleibt');
    const wR = dst(Tp.p[J.ls],Tp.p[J.rs])/shW, tS = Math.round((dYaw(yaw(Tp,J.ls,J.rs),yaw(A,J.ls,J.rs))+Math.acos(clamp(wR,0,1))/rad)/2);
    const hW = dst(Tp.p[J.lh],Tp.p[J.rh])/dst(A.p[J.lh],A.p[J.rh]), tH = Math.round((dYaw(yaw(Tp,J.lh,J.rh),yaw(A,J.lh,J.rh))+Math.acos(clamp(hW,0,1))/rad)/2);
    add('turn', tS>=70, `etwa ${tS}°`, {approx:true}); add('hips', tH>=25, `etwa ${tH}°`, {approx:true});
    const la = ang3(Tp.p[lead.s],Tp.p[lead.e],Tp.p[lead.w]); add('arm', la>=145, `${Math.round(la)}° im Ellbogen`);
    const ri = (A.p[J.nose][1]-I.p[J.nose][1])/T; add('rise', ri<.1, ri>0 ? `${Math.round(ri*100)} % Rumpflänge höher` : 'gehalten');
    const ta = A.p[trail.a][0], la2 = A.p[lead.a][0], wp = (hipM(F)[0]-ta)/((la2-ta)||1e-3); add('shift', wp>=.7, `${Math.round(clamp(wp,0,1.3)*100)} % zum vorderen Fuß`);
  } else {
    const ball = Math.sign(A.p[J.nose][0]-hipM(A)[0]) || 1;
    const tilt = f => Math.atan2(Math.abs(shM(f)[0]-hipM(f)[0]), hipM(f)[1]-shM(f)[1])/rad;
    const ta = tilt(A); add('spine', ta>=25 && ta<=50, `${Math.round(ta)}° nach vorne`, {dir:ta<25?'aufrecht':ta>50?'gebückt':''});
    const kn = (ang3(A.p[J.lh],A.p[J.lk],A.p[J.la])+ang3(A.p[J.rh],A.p[J.rk],A.p[J.ra]))/2; add('knee', kn>=138 && kn<=172, `${Math.round(kn)}° im Knie`, {dir:kn>172?'gestreckt':kn<138?'tief':''});
    const ex = (hipM(I)[0]-hipM(A)[0])*ball/T; add('ext', ex<.1, ex>0 ? `${Math.round(ex*100)} % Rumpflänge zum Ball` : 'bleibt hinten');
    const lo = ta-tilt(I); add('keep', lo<10, lo>0 ? `${Math.round(lo)}° aufgerichtet` : 'gehalten');
    const hh = (A.p[J.nose][1]-I.p[J.nose][1])/T; add('rise', Math.abs(hh)<.12, `${Math.round(Math.abs(hh)*100)} % Rumpflänge ${hh>0?'höher':'tiefer'}`);
  }
  add('tempo', tr>=2 && tr<=4.2, tr ? `${tr.toFixed(1).replace('.',',')} : 1` : '–', {dir:tr<2?'hastig':tr>4.2?'zögerlich':''});
  const end = fr.filter(f => f.t>=F.t-500 && f.t<=F.t+200); const wob = end.length>3 ? Math.max(...end.map(f => dst(hipM(f),hipM(end[0]))))/T : 0;
  add('bal', wob<.12, wob<.12 ? 'steht' : 'wackelt');
  return {view, P, fr, checks:out, ar, when:Date.now(), dur:{b:Math.round(tb),d:Math.round(td)}};
};

/* ---------- Piktogramme: einfache Strichfiguren, Rot zeigt, worauf es ankommt ---------- */
const FIG = (() => {
  const ln = (a,b,c = 'currentColor',w = 4) => `<path d="M${a}L${b}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;
  const R = '#ff4b26', arrow = (d) => `<path d="${d}" stroke="${R}" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round" marker-end="url(#ah)"/>`;
  /* Grundhaltungen, Blick von vorne (f) und von hinten (d) */
  const face = (o={}) => `<circle cx="${o.hx||50}" cy="${o.hy||16}" r="7" fill="${o.hc||'currentColor'}"/>`+ln(`${o.sx||40} 28`,`${o.sx2||60} 28`,o.sc)+ln(`50 28`,`50 ${o.hip||56}`,o.spc)+ln(`${o.px||42} ${o.hip||56}`,`${(o.px||42)+16} ${o.hip||56}`,o.pc)
    +ln(`${o.px||42} ${o.hip||56}`,`${o.fl||36} 90`,o.lc)+ln(`${(o.px||42)+16} ${o.hip||56}`,`${o.fr||64} 90`,o.lc)+(o.arms||(ln('40 28','47 58')+ln('60 28','53 58')));
  const dtl = (o={}) => { const a = o.tilt??38, hip = [o.hipx||40,58], sh = [hip[0]+30*Math.sin(a*rad),hip[1]-30*Math.cos(a*rad)], kn = [o.knx||46,74];
    return `<circle cx="${sh[0]+7}" cy="${sh[1]-6}" r="7" fill="currentColor"/>`+ln(`${hip[0]} ${hip[1]}`,`${sh[0]} ${sh[1]}`,o.sc)+ln(`${sh[0]} ${sh[1]}`,`${sh[0]+6} ${sh[1]+26}`)+ln(`${hip[0]} ${hip[1]}`,`${kn[0]} ${kn[1]}`,o.kc)+ln(`${kn[0]} ${kn[1]}`,`${kn[0]-4} 92`,o.kc)+(o.x||''); };
  const svg = s => `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><marker id="ah" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10z" fill="${R}"/></marker></defs>${s}</svg>`;
  return {
    stance: svg(face({lc:R,fl:30,fr:70})+arrow('M20 96h16')+arrow('M80 96H64')),
    sway: svg(face({pc:R,px:36})+`<path d="M30 46v20M74 46v20" stroke="${R}" stroke-width="2" stroke-dasharray="3 3"/>`+arrow('M30 70h10')),
    head: svg(face({hc:R,hx:42})+`<rect x="40" y="6" width="20" height="20" rx="3" fill="none" stroke="${R}" stroke-width="2" stroke-dasharray="3 3"/>`+arrow('M30 16h10')),
    turn: svg(face({sc:R,sx:44,sx2:56,arms:ln('44 28','30 12')+ln('56 28','34 14')})+arrow('M68 22c8 6 8 16 0 20')),
    hips: svg(face({pc:R,arms:ln('44 28','30 12')+ln('56 28','34 14')})+arrow('M70 50c8 6 8 14 0 18')),
    arm: svg(face({arms:ln('60 28','46 20',R)+ln('46 20','30 10',R)+ln('40 28','32 12')})+arrow('M58 8c-8-4-18-4-24 2')),
    rise: svg(face()+`<path d="M24 16h52" stroke="${R}" stroke-width="2" stroke-dasharray="3 3"/>`+arrow('M82 6v12')),
    shift: svg(face({px:52,fl:58,fr:66,pc:R,spc:R,arms:ln('40 28','62 12')+ln('60 28','64 14')})+arrow('M28 70h22')),
    bal: svg(face({px:52,fl:58,fr:66,arms:ln('40 28','62 12')+ln('60 28','64 14')})+`<path d="M44 94h30" stroke="${R}" stroke-width="3"/>`+`<path d="M58 4v8M50 6l4 6M66 6l-4 6" stroke="${R}" stroke-width="2.5" stroke-linecap="round"/>`),
    tempo: svg(`<path d="M10 70h80" stroke="currentColor" stroke-width="3"/><rect x="10" y="44" width="54" height="18" rx="4" fill="currentColor" opacity=".35"/><rect x="66" y="44" width="18" height="18" rx="4" fill="${R}"/><text x="37" y="38" font-size="15" text-anchor="middle" fill="currentColor" font-weight="700">3</text><text x="75" y="38" font-size="15" text-anchor="middle" fill="${R}" font-weight="700">1</text>`),
    spine: svg(dtl({sc:R})+`<path d="M40 58l22-28" stroke="${R}" stroke-width="2" stroke-dasharray="3 3"/>`),
    knee: svg(dtl({kc:R,knx:50})),
    ext: svg(dtl({x:`<path d="M30 30v64" stroke="${R}" stroke-width="2" stroke-dasharray="3 3"/>`+arrow('M44 66h-10')})),
    keep: svg(dtl({sc:R,x:`<path d="M40 58l22-28" stroke="${R}" stroke-width="2" stroke-dasharray="3 3"/>`+arrow('M76 22l-8 10')})) };
})();

/* ---------- Baustellen: was immer wieder auftaucht, bis es fünfmal hintereinander passt ---------- */
const swKeep = res => { CAD.S.swings ||= []; CAD.S.swings.push({t:res.when, v:res.view, c:Object.fromEntries(res.checks.map(c => [c.k,c.ok?1:0]))}); CAD.S.swings = CAD.S.swings.slice(-80); save(); };
const swIssues = () => { const L = CAD.S.swings||[], o = [];
  for (const k in CHK) { const h = L.filter(s => k in s.c).map(s => ({ok:s.c[k],t:s.t})); if (!h.length) continue;
    const last5 = h.slice(-5), bad = h.filter(x => !x.ok).length, open = last5.filter(x => !x.ok).length>=2 || (h.length<5 && !h[h.length-1].ok && bad>=1);
    const fixed = !open && bad>=2 && last5.length===5 && last5.every(x => x.ok);
    if (open || fixed) o.push({k,...CHK[k],h:h.slice(-10),open,fixed}); }
  return o.sort((a,b) => b.open-a.open); };
const issuesHtml = () => { const L = CAD.S.swings||[]; if (!L.length) return `<section><h3>Schwung-Baustellen</h3><p class="mute">Film dich auf der Range mit der Innenkamera. Was immer wieder auffällt, landet hier. Klappt es fünfmal hintereinander, ist die Baustelle erledigt.</p><button class="btn lt" id="swGo" style="width:100%">Schwung aufnehmen</button></section>`;
  const I = swIssues(), op = I.filter(x => x.open), fx = I.filter(x => x.fixed);
  const card = x => `<div class="swi${x.open?'':' done'}"><div class="swf">${FIG[x.fig]}</div><div><b>${x.t}</b><p>${x.open?x.tip:'Erledigt, die letzten fünf Schwünge passten.'}</p><div class="swd">${x.h.map(h => `<i class="${h.ok?'ok':'no'}"></i>`).join('')}</div></div></div>`;
  return `<section><h3>Schwung-Baustellen</h3><p class="mute">${L.length} ${L.length===1?'Schwung':'Schwünge'} ausgewertet. Punkte: deine letzten Versuche, grün passt, rot nicht.</p>${op.length?op.map(card).join(''):'<p>Gerade keine offene Baustelle. Weiter so.</p>'}${fx.length?`<p class="mute" style="margin-top:14px">Erledigt</p>${fx.map(card).join('')}`:''}<button class="btn lt" id="swGo" style="width:100%;margin-top:10px">Schwung aufnehmen</button></section>`; };

/* ---------- Bildschirm ---------- */
const swEl = (() => { const d = document.createElement('div'); d.id = 'sw'; d.innerHTML = `<video id="swV" playsinline muted></video><canvas id="swC"></canvas>
  <div class="swTop"><button id="swX" aria-label="Schließen">✕</button><span id="swS">Lade Bilderkennung …</span></div><div id="swGuide"></div><div id="swBody"></div>`; document.body.appendChild(d); return d; })();
const swStat = t => { $('swS').textContent = t; };
const beep = (f = 880,d = .12) => { try { const a = SW.ac ||= new (window.AudioContext||window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; g.gain.value = .15; o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime+d); } catch {} };
const swClose = () => { cancelAnimationFrame(SW.raf); SW.st = 'off'; try { SW.rec?.state==='recording' && SW.rec.stop(); } catch {} SW.stream?.getTracks().forEach(t => t.stop()); SW.stream = null; const v = $('swV'); v.pause(); v.removeAttribute('src'); v.srcObject = null; swEl.classList.remove('on','res'); document.body.classList.remove('swOn'); };
$('swX').onclick = swClose;
const drawSk = (g,f,W,H,col = '#fff',lw = 4,alpha = 1) => { if (!f) return; g.save(); g.globalAlpha = alpha; g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round';
  for (const [a,b] of BONES) { const p = f.p[a], q = f.p[b]; g.beginPath(); g.moveTo(p[0]*W,p[1]*H); g.lineTo(q[0]*W,q[1]*H); g.stroke(); }
  g.fillStyle = col; for (const i of [0,11,12,13,14,15,16,23,24,25,26,27,28]) { const p = f.p[i]; g.beginPath(); g.arc(p[0]*W,p[1]*H,lw*.9,0,7); g.fill(); } g.restore(); };
const toF = (r,t) => ({t, p:r.landmarks[0].map(q => [q.x,q.y,q.visibility??1]), w:r.worldLandmarks[0].map(q => [q.x,q.y,q.z])});
const fitC = () => { const v = $('swV'), c = $('swC'), r = v.getBoundingClientRect(), vw = v.videoWidth||16, vh = v.videoHeight||9, s = Math.min(r.width/vw, r.height/vh), w = vw*s, h = vh*s, dpr = devicePixelRatio||1;
  c.style.width = w+'px'; c.style.height = h+'px'; const res = swEl.classList.contains('res'), o = res ? swEl.getBoundingClientRect() : {left:0,top:0}, sy = res ? swEl.scrollTop : 0; c.style.left = (r.left-o.left+(r.width-w)/2)+'px'; c.style.top = (r.top-o.top+sy+(r.height-h)/2)+'px'; if (c.width!==Math.round(w*dpr)) { c.width = Math.round(w*dpr); c.height = Math.round(h*dpr); } return {W:c.width,H:c.height,g:c.getContext('2d')}; };
const visible = f => [0,15,16,27,28].every(i => f.p[i][2]>.5 && f.p[i][0]>.01 && f.p[i][0]<.99 && f.p[i][1]>.01 && f.p[i][1]<.99);

/* Live: Frontkamera, startet von selbst, wenn du ruhig in Ansprechposition stehst */
const swLive = async () => {
  if (EMBED || !navigator.mediaDevices?.getUserMedia) return toast('Die Kamera geht erst in der installierten Version. „Video aus Fotos“ geht auch hier.');
  swOpen(); try { SW.stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'user'},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:60}},audio:false}); } catch { swClose(); return toast('Kamera ist gesperrt oder belegt'); }
  const v = $('swV'); v.srcObject = SW.stream; SW.mirror = true; swEl.classList.add('mir'); await v.play().catch(() => {});
  swStat('Lade Bilderkennung …'); try { await swLoad(); } catch { swClose(); return toast('Bilderkennung lädt nicht'); }
  SW.st = 'wait'; SW.frames = []; SW.buf = []; swStat('Stell dich ganz ins Bild, Füße und Hände sichtbar');
  $('swGuide').innerHTML = `<svg viewBox="0 0 100 160"><path d="M50 18a9 9 0 1 1 0 .1M34 40h32l-4 50h-24zM38 90l-6 62M62 90l6 62" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="2" stroke-dasharray="5 5"/></svg>`;
  let lastT = -1; const loop = () => { if (SW.st==='off' || SW.st==='done') return; SW.raf = requestAnimationFrame(loop); if (v.readyState<2 || v.currentTime===lastT) return; lastT = v.currentTime;
    const now = performance.now(), r = SW.lm.detectForVideo(v,now), {W,H,g} = fitC(); g.clearRect(0,0,W,H); if (!r.landmarks.length) { if (SW.st!=='rec') swStat('Ich sehe dich noch nicht'); return; }
    const f = toF(r,now); drawSk(g,f,W,H,SW.st==='rec'?'#ff4b26':'#fff',3,.85); SW.buf.push(f); SW.buf = SW.buf.filter(x => now-x.t<1500);
    if (SW.st==='wait' || SW.st==='ready') { const ok = visible(f), T = torso(f), b = SW.buf.filter(x => now-x.t<900), still = b.length>8 && b.every(x => dst(hands(x),hands(f))<.05*T*1.4), low = hands(f)[1]>hipM(f)[1]-.25*T;
      if (!ok) { SW.st = 'wait'; swStat('Ganz ins Bild, auch Füße und Hände'); }
      else if (still && low) { if (SW.st!=='ready') { SW.st = 'ready'; beep(); swStat('Bereit. Schwing, wenn du so weit bist'); $('swGuide').innerHTML = ''; swRecStart(); } SW.addr = f; }
      else if (SW.st==='ready' && dst(hands(f),hands(SW.addr))>.15*T) { SW.st = 'rec'; SW.go = now; swStat('Aufnahme …'); SW.frames = SW.buf.filter(x => x.t>=SW.addr.t-700); }
      else if (SW.st!=='ready') swStat('Stell dich ruhig an den Ball'); }
    else if (SW.st==='rec') { SW.frames.push(f); const T = torso(f), b = SW.frames.filter(x => now-x.t<550), still = b.length>5 && b.every(x => dst(hands(x),hands(f))<.06*T*1.4), high = hands(f)[1]<shM(f)[1]+.1*T;
      if ((still && (high || now-SW.go>1500)) || now-SW.go>4500) { SW.st = 'done'; beep(1200,.08); swStat('Werte aus …'); setTimeout(swFinish,350); } } };
  loop(); };
const swRecStart = () => { try { const mt = ['video/mp4','video/webm;codecs=vp9','video/webm'].find(t => window.MediaRecorder?.isTypeSupported?.(t)); SW.chunks = []; SW.rec = new MediaRecorder(SW.stream, mt ? {mimeType:mt} : undefined); SW.rec.ondataavailable = e => e.data.size && SW.chunks.push(e.data); SW.rec.start(); SW.t0 = performance.now(); } catch { SW.rec = null; } };
const swFinish = async () => { const v = $('swV'), ar = (v.videoWidth||16)/(v.videoHeight||9), fr = SW.frames.map(f => ({...f, vt:(f.t-SW.t0)/1000}));
  if (SW.rec && SW.rec.state==='recording') { await new Promise(ok => { SW.rec.onstop = ok; SW.rec.stop(); }); }
  SW.stream?.getTracks().forEach(t => t.stop()); SW.stream = null; v.srcObject = null;
  if (SW.chunks.length) { SW.url && URL.revokeObjectURL(SW.url); SW.url = URL.createObjectURL(new Blob(SW.chunks,{type:SW.rec.mimeType||'video/mp4'})); v.src = SW.url; }
  swShow(analyze(fr,ar)); };

/* Video aus den Fotos: Bild für Bild durchgehen */
const swFile = async file => { swOpen(); SW.mirror = false; swEl.classList.remove('mir'); const v = $('swV'); SW.url && URL.revokeObjectURL(SW.url); SW.url = URL.createObjectURL(file); v.src = SW.url; v.srcObject = null;
  await new Promise((ok,no) => { v.onloadedmetadata = ok; v.onerror = no; }).catch(() => null); if (!v.duration) { swClose(); return toast('Video konnte nicht gelesen werden'); }
  swStat('Lade Bilderkennung …'); try { await swLoad(); } catch { swClose(); return toast('Bilderkennung lädt nicht'); }
  const dur = Math.min(v.duration,20), step = v.duration>8 ? 1/20 : 1/30, fr = []; SW.st = 'file';
  for (let t = 0; t<dur && SW.st==='file'; t += step) { v.currentTime = t; await new Promise(ok => { const d = () => { v.removeEventListener('seeked',d); ok(); }; v.addEventListener('seeked',d); setTimeout(d,800); });
    const r = SW.lm.detectForVideo(v,Math.round(t*1000)+1+fr.length); if (r.landmarks.length) { const f = toF(r,t*1000); f.vt = t; fr.push(f); const {W,H,g} = fitC(); g.clearRect(0,0,W,H); drawSk(g,f,W,H,'#fff',3,.85); }
    swStat(`Werte aus … ${Math.round(t/dur*100)} %`); }
  if (SW.st!=='file') return; swShow(analyze(fr,(v.videoWidth||16)/(v.videoHeight||9))); };

const swOpen = () => { swEl.classList.add('on'); swEl.classList.remove('res'); document.body.classList.add('swOn'); $('swBody').innerHTML = ''; $('swGuide').innerHTML = ''; const c = $('swC'); c.getContext('2d').clearRect(0,0,c.width,c.height); };

/* Ergebnis: Video mit Skelett und Hilfslinien, die vier Phasen, darunter die Punkte */
const PH = [['addr','Ansprechen'],['top','Oben'],['imp','Treffmoment'],['fin','Finish']];
const swShow = res => { SW.res = res; SW.st = 'res'; swEl.classList.add('res'); const v = $('swV');
  if (res.err) { swStat('Nicht erkannt'); $('swBody').innerHTML = `<p>${res.err}</p><div class="row"><button class="btn red" data-sw="again">Nochmal</button><button class="btn lt" data-sw="close">Schließen</button></div>`; return; }
  swKeep(res); const bad = res.checks.filter(c => !c.ok), good = res.checks.filter(c => c.ok);
  swStat(res.view==='face' ? 'Von vorne gefilmt' : 'Von hinten gefilmt');
  const card = c => `<div class="swi${c.ok?' done':''}"><div class="swf">${FIG[c.fig]}</div><div><b>${c.t}</b><span class="swv">${c.ok?'Passt':'Verbessern'} · ${c.v}${c.approx?' (grob)':''}</span>${c.ok?'':`<p>${c.tip}</p>`}<button class="swph" data-ph="${c.ph}">Im Video zeigen</button></div></div>`;
  $('swBody').innerHTML = `<div class="swphs">${PH.map(([k,n]) => `<button data-ph="${k}">${n}</button>`).join('')}</div><input type="range" id="swR" min="0" max="1000" value="0" aria-label="Im Video spulen">
    <h3>${bad.length ? `${bad.length} ${bad.length===1?'Punkt':'Punkte'} zum Verbessern` : 'Alles im grünen Bereich'}</h3>${bad.map(card).join('')}${good.length?`<p class="mute" style="margin-top:12px">Passt schon</p>${good.map(card).join('')}`:''}
    <p class="mute" style="margin-top:12px">Gemessen nur am Körper, den Schläger erkennt die App nicht. Drehungen sind aus einer Kamera nur grob zu schätzen. ${res.view==='face'?'Von hinten gefilmt prüft die App zusätzlich Haltung und Aufrichten.':'Von vorne gefilmt prüft die App zusätzlich Drehung, Gewicht und Kopf.'}</p>
    <div class="row"><button class="btn red" data-sw="again">Nächster Schwung</button><button class="btn lt" data-sw="close">Fertig</button></div>`;
  const fr = res.fr, t0 = fr[0].vt??0, t1 = fr[fr.length-1].vt??1;
  const at = vt => { let b = 0; for (let i = 0; i<fr.length; i++) if (Math.abs((fr[i].vt??0)-vt)<Math.abs((fr[b].vt??0)-vt)) b = i; return b; };
  const paint = i => { const {W,H,g} = fitC(), f = fr[i], A = fr[res.P.addr], sx = 1/res.ar; g.clearRect(0,0,W,H); const un = q => ({p:q.p.map(p => [p[0]*sx,p[1],p[2]])}), fa = un(A), ff = un(f);
    /* Hilfslinien vom Ansprechen */
    g.save(); g.setLineDash([8,8]); g.lineWidth = 2.5; g.strokeStyle = 'rgba(255,210,63,.95)';
    if (res.view==='face') { const hx = fa.p[0][0]*W, px = mid(fa.p[23],fa.p[24])[0]*W; for (const x of [hx]) { g.beginPath(); g.moveTo(x,0); g.lineTo(x,H); g.stroke(); } const hy = fa.p[0][1]*H; g.strokeStyle = 'rgba(120,200,255,.9)'; g.beginPath(); g.moveTo(0,hy); g.lineTo(W,hy); g.stroke(); g.strokeStyle = 'rgba(255,210,63,.6)'; g.beginPath(); g.moveTo(px,fa.p[0][1]*H); g.lineTo(px,H); g.stroke(); }
    else { const h = mid(fa.p[23],fa.p[24]), s = mid(fa.p[11],fa.p[12]), k = 3; g.beginPath(); g.moveTo(h[0]*W,h[1]*H); g.lineTo((h[0]+(s[0]-h[0])*k)*W,(h[1]+(s[1]-h[1])*k)*H); g.stroke(); const back = (Math.sign(fa.p[0][0]-h[0])||1)<0 ? Math.max(fa.p[23][0],fa.p[24][0]) : Math.min(fa.p[23][0],fa.p[24][0]); g.strokeStyle = 'rgba(120,200,255,.9)'; g.beginPath(); g.moveTo(back*W,h[1]*H-.2*H); g.lineTo(back*W,H); g.stroke(); }
    g.restore();
    /* Idealform im Treffmoment: fast die Haltung vom Ansprechen */
    if (Math.abs(i-res.P.imp)<=2) drawSk(g,fa,W,H,'#ffd23f',5,.45);
    drawSk(g,ff,W,H,'#fff',3.5,.95); };
  const go = i => { i = clamp(i,0,fr.length-1); SW.cur = i; if (v.src) { v.pause(); v.currentTime = fr[i].vt??0; } paint(i); $('swR').value = Math.round(((fr[i].vt??0)-t0)/((t1-t0)||1)*1000); };
  $('swR').oninput = e => go(at(t0+(t1-t0)*e.target.value/1000));
  swEl.onclick = e => { const b = e.target.closest('[data-ph],[data-sw]'); if (!b) return; if (b.dataset.ph) { go(res.P[b.dataset.ph]); swEl.scrollTo?.({top:0,behavior:'smooth'}); for (const x of swEl.querySelectorAll('.swphs button')) x.setAttribute('aria-pressed',x.dataset.ph===b.dataset.ph); }
    else if (b.dataset.sw==='again') { const fromFile = !SW.mirror; swClose(); fromFile ? $('swFile').click() : swLive(); } else if (b.dataset.sw==='close') { swClose(); if (CAD.view==='stats') drawStats?.(); } };
  addEventListener('resize', () => SW.st==='res' && paint(SW.cur||0));
  v.onseeked = () => SW.st==='res' && paint(SW.cur||0);
  setTimeout(() => go(res.P.top), 60); };
window.SWING = {swLive, swFile, issuesHtml, analyze, FIG, CHK, _show:r => { swOpen(); swShow(r); }};
}
