/* Klänge, im Browser erzeugt (WebAudio). Keine Aufnahmen: Treffer, Landungen und Umgebung entstehen aus Rauschen und Tönen.
   Ansagen über die Sprachausgabe des Geräts. */
{
let A = null, M = null, NB = null, amb = null;
const S = () => window.CAD?.S || {};
const on = () => S().snd!==false, talk = () => S().say!==false;
const ctx = () => { if (!A) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; A = new C(); M = A.createDynamicsCompressor(); M.threshold.value = -10; M.ratio.value = 4; const g = A.createGain(); g.gain.value = .9; M.connect(g).connect(A.destination);
    const n = A.sampleRate*2, b = A.createBuffer(1,n,A.sampleRate), d = b.getChannelData(0); for (let i=0;i<n;i++) d[i] = Math.random()*2-1; NB = b; }
  if (A.state==='suspended') A.resume(); return A; };
/* Auf dem iPhone soll der Ton auch bei Lautlos-Schalter kommen (Safari 17+) */
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
const unlock = () => { ctx(); if (A) { const o = A.createOscillator(), g = A.createGain(); g.gain.value = 0; o.connect(g).connect(M); o.start(); o.stop(A.currentTime+.01); } };
addEventListener('pointerdown',unlock,{once:false,passive:true});

const env = (g,t,a,peak,dec,sus = 0) => { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(peak,t+a); g.gain.exponentialRampToValueAtTime(Math.max(.0001,sus||.0001),t+a+dec); };
const noise = (t,dur,{type = 'bandpass',f = 1000,q = 1,peak = .5,a = .002,dec = dur,f2 = null,pan = 0} = {}) => { const s = A.createBufferSource(); s.buffer = NB; s.loop = true; const fl = A.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f,t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2,t+dur); fl.Q.value = q;
  const g = A.createGain(); env(g,t,a,peak,dec); let out = g; if (A.createStereoPanner && pan) { const p = A.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; } s.connect(fl).connect(g); out.connect(M); s.start(t,Math.random()*1.5); s.stop(t+dur+.05); };
const tone = (t,f,dur,{peak = .3,a = .001,type = 'sine',f2 = null,dec = dur} = {}) => { const o = A.createOscillator(); o.type = type; o.frequency.setValueAtTime(f,t); if (f2) o.frequency.exponentialRampToValueAtTime(f2,t+dur); const g = A.createGain(); env(g,t,a,peak,dec); o.connect(g).connect(M); o.start(t); o.stop(t+dur+.05); };

const P = {
  /* Treffer: Driver hell und metallisch mit Nachklang, Eisen kurz und satt mit Rasen, Wedge weicher, Putter ein leises Tock */
  hit(club = 'i7', q = 1) { const t = A.currentTime+.01, k = club[0];
    if (club==='pt') { tone(t,1150,.05,{peak:.35}); tone(t,620,.09,{peak:.25}); noise(t,.03,{f:3000,q:2,peak:.2}); return; }
    if (k==='d' || k==='w') { noise(t,.012,{type:'highpass',f:2500,peak:.9}); [2650,3900,5200].forEach((f,i) => tone(t,f,.22-i*.05,{peak:.16/(i+1),dec:.2-i*.04}));
      tone(t,160,.08,{peak:.45,f2:90}); noise(t,.18,{f:1800,q:.7,peak:.12,dec:.18}); noise(t+.02,.6,{type:'bandpass',f:900,q:.5,peak:.05,f2:300,a:.05}); return; }
    const wedge = k==='s' || k==='l' || k==='g' || club==='pw';
    noise(t,.008,{type:'highpass',f:wedge?1800:2200,peak:.9}); tone(t,wedge?1350:1700,.07,{peak:.22}); tone(t,wedge?520:640,.06,{peak:.25});
    tone(t,120,.07,{peak:.5,f2:70}); noise(t+.004,.12,{type:'lowpass',f:900,peak:.35*q,dec:.11}); noise(t+.01,.45,{f:700,q:.5,peak:.05,f2:250,a:.04}); },
  /* Ball auf den Rasen fallen lassen */
  plop() { const t = A.currentTime+.01; tone(t,140,.11,{peak:.6,f2:62}); noise(t,.06,{type:'lowpass',f:500,peak:.35}); tone(t+.16,120,.06,{peak:.12,f2:70}); },
  land(s = 'fairway', v = 10) { const t = A.currentTime+.01, k = Math.min(1,v/25);
    if (s==='wasser') { noise(t,.5,{f:1200,q:.8,peak:.55*k+.2,f2:400,dec:.5}); noise(t,.25,{type:'lowpass',f:400,peak:.4}); for (let i=0;i<6;i++) tone(t+.1+Math.random()*.4,500+Math.random()*700,.05,{peak:.06,f2:1400}); return; }
    if (s==='bunker') { noise(t,.35,{type:'lowpass',f:2200,peak:.45*k+.15,dec:.33}); noise(t,.08,{type:'lowpass',f:300,peak:.3}); return; }
    if (s==='wald' || s==='baum') { this.tree(); return; }
    tone(t,s==='gruen'?180:120,.07,{peak:.35*k+.1,f2:70}); noise(t,.06,{type:'lowpass',f:s==='gruen'?900:600,peak:.25*k+.05}); },
  tree() { const t = A.currentTime+.01; for (let i=0;i<5;i++) noise(t+i*.06+Math.random()*.03,.18,{f:3200,q:.6,peak:.18,dec:.16}); tone(t,320,.06,{peak:.2,f2:180}); },
  roll() { const t = A.currentTime+.01; noise(t,.5,{type:'lowpass',f:350,peak:.05,a:.05,dec:.45}); },
  cup() { const t = A.currentTime+.01; [0,.05,.09].forEach((d,i) => noise(t+d,.03,{f:2600-i*300,q:3,peak:.25})); tone(t+.14,420,.18,{peak:.4,f2:240}); tone(t+.15,880,.08,{peak:.1}); },
  cheer(big = 1) { const t = A.currentTime+.05, n = 120*big; for (let i=0;i<n;i++) noise(t+Math.random()*2.2*big,.02,{f:1500+Math.random()*2500,q:2,peak:.05+Math.random()*.05,pan:Math.random()*1.6-.8});
    noise(t,2.3*big,{f:700,q:.4,peak:.08,a:.3,dec:2.2*big}); },
  whoosh(len = 1) { const t = A.currentTime+.02; noise(t,.35*len,{f:500,q:1.2,peak:.12,f2:2200,a:.12,dec:.3*len}); },
  tick() { const t = A.currentTime+.01; tone(t,1500,.03,{peak:.08}); },
  ready() { const t = A.currentTime+.01; tone(t,660,.12,{peak:.12}); tone(t+.12,990,.16,{peak:.12}); },
  miss() { const t = A.currentTime+.01; tone(t,330,.16,{peak:.12}); tone(t+.14,247,.22,{peak:.12}); },
};
const play = (k,...a) => { if (!on() || !ctx() || !P[k]) return; try { P[k](...a); } catch (e) { console.warn(e); } };

/* Umgebung: Wind und ab und zu ein Vogel */
const ambience = run => { if (!run) { if (amb) { clearInterval(amb.iv); try { amb.src.stop(); } catch {} amb = null; } return; }
  if (amb || !on() || !ctx()) return; const s = A.createBufferSource(); s.buffer = NB; s.loop = true; const f = A.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380; const g = A.createGain(); g.gain.value = .035;
  const l = A.createOscillator(), lg = A.createGain(); l.frequency.value = .13; lg.gain.value = .02; l.connect(lg).connect(g.gain); l.start(); s.connect(f).connect(g).connect(M); s.start();
  const bird = () => { if (!on()) return; const t = A.currentTime+.05, b = 2400+Math.random()*1800, n = 2+Math.random()*4|0; for (let i=0;i<n;i++) tone(t+i*.12,b*(1+Math.random()*.15),.07,{peak:.025,f2:b*1.35}); };
  amb = {src:s,iv:setInterval(() => Math.random()<.45 && bird(),2600)}; };

/* Ansagen auf Deutsch */
let voice = null; const pickVoice = () => { const v = speechSynthesis.getVoices(); voice = v.find(x => /^de/i.test(x.lang) && /Anna|Helena|Petra|Markus|Yannick/i.test(x.name)) || v.find(x => /^de/i.test(x.lang)) || null; };
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
const say = (txt,force) => { if (!(force || talk()) || !('speechSynthesis' in window)) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(txt); u.lang = 'de-DE'; if (voice) u.voice = voice; u.rate = 1.02; speechSynthesis.speak(u); } catch {} };

/* Eigene Ansagen: Stimme „Thorsten“ (frei, CC0), vorab erzeugt und als eine Datei geladen. Teile werden hintereinander abgespielt. */
let VO = null, voLoad = null, voT = 0, voSrc = [];
const voGet = () => voLoad ||= (async () => { if (!ctx()) return null; const [j,b] = await Promise.all([fetch('snd/stimme.json').then(r => r.json()),fetch('snd/stimme.mp3').then(r => r.arrayBuffer())]);
  const buf = await new Promise((ok,no) => A.decodeAudioData(b,ok,no)); VO = {j,buf}; return VO; })().catch(() => (voLoad = null, null));
const numK = n => { n = Math.round(n); if (n<100) return ['n'+n]; const h = Math.min(5,Math.floor(n/100)), r = n%100; return r ? ['h'+h,'n'+r] : ['h'+h]; };
const parts = a => a.flatMap(x => typeof x==='number' ? numK(x) : x?.d!=null ? (x.d<30 ? (() => { const v = Math.round(x.d*10)/10, i = Math.floor(v), f = Math.round((v-i)*10); return f ? [...numK(i),'komma','n'+f] : numK(i); })() : numK(x.d)) : [x]).filter(Boolean);
const speak = async a => { if (!talk() || !on()) return; const V = VO || await voGet(); if (!V) return; for (const s of voSrc) try { s.stop(); } catch {} voSrc = [];
  let t = Math.max(A.currentTime+.05,0); const g = A.createGain(); g.gain.value = 1.15; g.connect(M);
  for (const k of parts(a)) { const seg = V.j[k]; if (!seg) continue; const src = A.createBufferSource(); src.buffer = V.buf; src.connect(g); src.start(t,seg[0],seg[1]); voSrc.push(src); t += seg[1]+(/^(n|h|komma)/.test(k) ? .02 : .09); } };
window.SND = {play, ambience, say, speak, voGet, unlock, ctx:() => ctx()};
}
