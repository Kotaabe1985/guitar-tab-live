(() => {
'use strict';
const $ = (id) => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const el = (p, tag, attrs = {}, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; p.appendChild(e); return e; };
const S = { tuning: 'standard', capo: 0, bpm: 90, maxFret: 19, events: [], t0: null, nextId: 1, engine: null, running: false, live: null, lastHand: null };
const tuningMidi = () => GT.TUNINGS[S.tuning].midi;

/* ---------- UI setup ---------- */
Object.entries(GT.TUNINGS).forEach(([k, v]) => { const o = document.createElement('option'); o.value = k; o.textContent = v.name; $('tuning').appendChild(o); });
$('tuning').onchange = () => { S.tuning = $('tuning').value; recompute(); };
$('capo').onchange = () => { S.capo = +$('capo').value || 0; recompute(); };
$('bpm').onchange = () => { S.bpm = Math.max(40, Math.min(220, +$('bpm').value || 90)); renderAll(); };

/* ---------- fretboard ---------- */
const FRETS = 15, FX0 = 46, FW = 47, SY0 = 22, SG = 24;
const fx = (f) => f === 0 ? FX0 - 22 : FX0 + (f - 0.5) * FW;
const sy = (s) => SY0 + (5 - s) * SG;       // low E at bottom
function drawFretboard(positions, candsAlt) {
  const svg = $('fret'); svg.innerHTML = '';
  el(svg, 'rect', { x: FX0, y: SY0 - 10, width: FRETS * FW, height: SG * 5 + 20, fill: '#3b2a1c', rx: 4 });
  for (let f = 0; f <= FRETS; f++) el(svg, 'line', { x1: FX0 + f * FW, x2: FX0 + f * FW, y1: SY0 - 10, y2: SY0 + SG * 5 + 10, stroke: f === 0 ? '#e8dcc8' : '#8a7a68', 'stroke-width': f === 0 ? 5 : 1.5 });
  [3, 5, 7, 9, 12, 15].forEach((f) => { el(svg, 'text', { x: fx(f), y: SY0 + SG * 5 + 36, fill: '#9a8d7e', 'font-size': 12, 'text-anchor': 'middle' }, f); if (f === 12) { el(svg, 'circle', { cx: fx(f), cy: sy(3.5) , r: 4, fill: '#6b5a48' }); el(svg, 'circle', { cx: fx(f), cy: sy(1.5), r: 4, fill: '#6b5a48' }); } else el(svg, 'circle', { cx: fx(f), cy: sy(2.5), r: 4, fill: '#6b5a48' }); });
  const T = tuningMidi();
  for (let s = 0; s < 6; s++) {
    el(svg, 'line', { x1: FX0 - 4, x2: FX0 + FRETS * FW, y1: sy(s), y2: sy(s), stroke: '#c9bba5', 'stroke-width': 1 + (5 - s) * 0.35 });
    el(svg, 'text', { x: 14, y: sy(s) + 4, fill: '#9a8d7e', 'font-size': 12 }, GT.noteName(T[s] + S.capo).replace(/\d/, ''));
  }
  (candsAlt || []).forEach((p) => el(svg, 'circle', { cx: fx(p.fret), cy: sy(p.s), r: 8, fill: 'none', stroke: '#ff9f4388', 'stroke-width': 1.5, 'stroke-dasharray': '3 3' }));
  (positions || []).forEach((p) => {
    el(svg, 'circle', { cx: fx(p.fret), cy: sy(p.s), r: 11, fill: '#ff9f43', stroke: '#1a1209', 'stroke-width': 2 });
    el(svg, 'text', { x: fx(p.fret), y: sy(p.s) + 4, fill: '#1a1209', 'font-size': 12, 'font-weight': 700, 'text-anchor': 'middle' }, p.fret);
  });
}

/* ---------- notation SVG ---------- */
const LETTER = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6], ACC = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
function renderScore() {
  const svg = $('score'); svg.innerHTML = '';
  if (S.t0 == null) { svg.setAttribute('width', 360); el(svg, 'text', { x: 20, y: 130, fill: '#8a7a68', 'font-size': 14 }, '演奏するとここに楽譜とタブ譜が流れます'); return; }
  const measures = GT.buildScore(S.events, { bpm: S.bpm, t0: S.t0 });
  const slotW = 21, mPad = 12, left = 58, mW = 16 * slotW + mPad * 2;
  const top = 46, ls = 8, bot = top + 4 * ls, tabTop = bot + 70, tls = 12;
  const W = left + measures.length * mW + 30; svg.setAttribute('width', W); svg.setAttribute('height', tabTop + 5 * tls + 34);
  const ink = '#1c1712', n = tuningMidi().length;
  for (let i = 0; i < 5; i++) el(svg, 'line', { x1: 8, x2: W - 14, y1: top + i * ls, y2: top + i * ls, stroke: ink, 'stroke-width': 1 });
  for (let i = 0; i < n; i++) el(svg, 'line', { x1: 8, x2: W - 14, y1: tabTop + i * tls, y2: tabTop + i * tls, stroke: '#6b5d4d', 'stroke-width': 1 });
  el(svg, 'text', { x: 12, y: bot + 12, 'font-size': 50, fill: ink, 'font-family': 'Apple Symbols,Noto Music,Segoe UI Symbol,serif' }, '𝄞');
  el(svg, 'text', { x: 24, y: bot + 35, 'font-size': 11, fill: ink, 'font-weight': 700 }, '8');
  ['T', 'A', 'B'].forEach((c, i) => el(svg, 'text', { x: 18, y: tabTop + 18 + i * 17, 'font-size': 14, 'font-weight': 700, fill: ink, 'font-family': 'sans-serif' }, c));
  const bar = (x) => { el(svg, 'line', { x1: x, x2: x, y1: top, y2: bot, stroke: ink }); el(svg, 'line', { x1: x, x2: x, y1: tabTop, y2: tabTop + (n - 1) * tls, stroke: '#6b5d4d' }); };
  const lastId = S.playId != null ? S.playId : (S.events.length ? S.events[S.events.length - 1].id : -1);
  S.xById = {};
  const stIdx = (m) => { const w = m + 12; return (Math.floor(w / 12) - 1) * 7 + LETTER[w % 12]; };
  const yOf = (idx) => bot - (idx - 30) * ls / 2;
  measures.forEach((m, mi) => {
    const x0 = left + mi * mW;
    bar(x0 + (mi === 0 ? 4 : 0)); bar(x0 + mW);
    el(svg, 'text', { x: x0 + 4, y: top - 8, 'font-size': 10, fill: '#8a7a68', 'font-family': 'sans-serif' }, mi + 1);
    m.slice().sort((a, b) => a.start - b.start).forEach((it) => {
      const x = x0 + mPad + it.start * slotW + 12, cur = it.id === lastId;
      if (S.xById[it.id] == null) S.xById[it.id] = x;
      const col = cur ? '#d9650a' : ink;
      if (it.kind === 'rest') { drawRest(svg, x, top, ls, it.dur, ink); return; }
      const evx = S.events.find((v) => v.id === it.id), cn = it.notes.length > 1 ? ((evx && evx.label) || GT.nameChord(it.notes.map((q) => q.midi))) : null;
      if (cn) el(svg, 'text', { x: x - 6, y: top - 12, 'font-size': 17, 'font-weight': 700, fill: cur ? '#d9650a' : '#1c1712', 'font-family': '-apple-system,sans-serif' }, cn);
      const heads = it.notes.map((a) => ({ idx: stIdx(a.midi), acc: ACC[(a.midi + 12) % 12], a })).sort((p, q) => p.idx - q.idx);
      let prev = -9, disp = false;
      heads.forEach((h) => { h.dx = (h.idx - prev === 1 && !disp) ? 9 : 0; disp = h.dx > 0; prev = h.idx; });
      heads.forEach((h) => {
        const y = yOf(h.idx), hx = x + h.dx;
        for (let i = 28; i >= h.idx; i -= 2) el(svg, 'line', { x1: hx - 9, x2: hx + 9, y1: yOf(i), y2: yOf(i), stroke: ink });
        for (let i = 40; i <= h.idx; i += 2) el(svg, 'line', { x1: hx - 9, x2: hx + 9, y1: yOf(i), y2: yOf(i), stroke: ink });
        el(svg, 'ellipse', { cx: hx, cy: y, rx: 5.4, ry: 3.9, transform: `rotate(-20 ${hx} ${y})`, fill: it.dur >= 8 ? '#f6f0e6' : col, stroke: col, 'stroke-width': 1.4 });
        if (h.acc) el(svg, 'text', { x: hx - 16, y: y + 4, 'font-size': 14, fill: col }, '♯');
        if (it.tieStop) el(svg, 'path', { d: `M${hx - 22} ${y + 8} Q${hx - 10} ${y + 15} ${hx - 4} ${y + 6}`, fill: 'none', stroke: col });
      });
      if (it.dur < 16) {
        const lo = heads[0], hi = heads[heads.length - 1], up = (lo.idx + hi.idx) / 2 < 34;
        const sx = up ? x + 5 : x - 5, yA = yOf(up ? lo.idx : hi.idx), yB = up ? yOf(hi.idx) - 28 : yOf(lo.idx) + 28;
        el(svg, 'line', { x1: sx, x2: sx, y1: yA, y2: yB, stroke: col, 'stroke-width': 1.3 });
        const fl = it.dur <= 1 ? 2 : it.dur <= 3 ? 1 : 0;
        for (let k = 0; k < fl; k++) { const d = up ? 1 : -1, y0 = yB + (up ? 1 : -1) * -k * 6 * 1; el(svg, 'path', { d: `M${sx} ${yB + (up ? 1 : -1) * k * 6} q${9} ${up ? 6 : -6} ${5} ${up ? 16 : -16}`, fill: 'none', stroke: col, 'stroke-width': 1.6 }); }
      }
      if ([12, 6, 3].includes(it.dur)) el(svg, 'circle', { cx: x + 12, cy: yOf(heads[heads.length - 1].idx) + 0, r: 1.8, fill: col });
      // tab
      it.notes.forEach((a) => {
        const y = tabTop + (n - 1 - a.s) * tls, label = it.tieStop ? `(${a.fret})` : String(a.fret);
        const w = label.length * 7 + 4;
        el(svg, 'rect', { x: x - w / 2, y: y - 7, width: w, height: 14, fill: '#f6f0e6' });
        const t = el(svg, 'text', { x, y: y + 4, 'font-size': 12, 'font-weight': 700, fill: cur ? '#d9650a' : '#1c1712', 'text-anchor': 'middle', 'font-family': 'ui-monospace,Menlo,monospace', cursor: 'pointer' }, label);
        const hit = el(svg, 'rect', { x: x - 11, y: y - 8, width: 22, height: 16, fill: 'transparent', cursor: 'pointer' });
        hit.addEventListener('click', () => cycle(it.id));
      });
    });
  });
  const wrap = $('scoreWrap'); if (S.running) wrap.scrollLeft = wrap.scrollWidth; else if (S.playId != null && S.xById[S.playId] != null) wrap.scrollLeft = Math.max(0, S.xById[S.playId] - wrap.clientWidth * 0.4);
}
function drawRest(svg, x, top, ls, dur, ink) {
  if (dur >= 16) el(svg, 'rect', { x: x - 6, y: top + ls, width: 12, height: 4, fill: ink });
  else if (dur >= 8) el(svg, 'rect', { x: x - 6, y: top + 2 * ls - 4, width: 12, height: 4, fill: ink });
  else if (dur >= 4) el(svg, 'path', { d: `M${x - 3} ${top + 6} l7 8 l-6 7 l7 7`, fill: 'none', stroke: ink, 'stroke-width': 2.2 });
  else { el(svg, 'circle', { cx: x - 2, cy: top + 14, r: 2.4, fill: ink }); el(svg, 'path', { d: `M${x + 4} ${top + 12} l-6 20`, stroke: ink, 'stroke-width': 1.8 }); }
}
function cycle(id) {
  const e = S.events.find((v) => v.id === id); if (!e || !e.cands.length) return;
  const i = e.cands.indexOf(e.chosen); e.chosen = e.cands[(i + 1) % e.cands.length]; e.locked = true;
  GT.solve(S.events, 99); renderAll();
}

/* ---------- event handling ---------- */
function addEvent(ev) {
  if (S.t0 == null) S.t0 = ev.t;
  // a new note while the previous one is still ringing: treat them together as a chord
  const prevEv = S.events[S.events.length - 1];
  if (ev.merge && prevEv && !prevEv.preset && prevEv.offT == null && ev.notes.some((m) => !prevEv.notes.includes(m))) {
    const add = ev.notes.filter((m) => !prevEv.notes.includes(m));
    prevEv.notes = prevEv.notes.concat(add).sort((x, y) => x - y); prevEv.merged = true;
    prevEv.cands = GT.candidates(prevEv.notes, tuningMidi(), S.capo, S.maxFret);
    while (prevEv.notes.length > 1 && (!prevEv.cands.length || prevEv.cands[0].cost >= 50)) { prevEv.notes.splice(prevEv.notes.indexOf(add[add.length - 1]), 1); prevEv.cands = GT.candidates(prevEv.notes, tuningMidi(), S.capo, S.maxFret); if (prevEv.notes.length < 2) break; }
    prevEv.locked = false; prevEv.label = null;
    const info = prevEv.notes.length >= 3 ? GT.chordInfo(prevEv.notes) : null;
    if (info) {   // several notes sounding together: show a playable chord shape that contains them
      prevEv.label = info.name;
      const shape = GT.chordShape(info.tones, info.root, tuningMidi(), S.capo, 12, info.bass, info.optional, prevEv.notes);
      if (shape) { const fr = shape.assign.filter((x) => x.fret > 0).map((x) => x.fret); prevEv.preset = { assign: shape.assign, cost: 0, pos: fr.length ? (Math.min(...fr) + Math.max(...fr)) / 2 : null }; prevEv.cands = [prevEv.preset]; prevEv.chosen = prevEv.preset; prevEv.locked = true; prevEv.notes = shape.assign.map((x) => x.midi); renderAll(true); return; }
    }
    GT.solve(S.events, 24); renderAll(true); return;
  }
  ev.id = S.nextId++;
  if (ev.preset) { ev.cands = [ev.preset]; ev.chosen = ev.preset; ev.locked = true; S.events.push(ev); renderAll(true); return; }
  ev.cands = GT.candidates(ev.notes, tuningMidi(), S.capo, S.maxFret);
  // guitar physics: if the set of notes cannot be fretted (stretch > 4 frets etc.), drop the weakest partial (usually a harmonic)
  while (ev.notes.length > 1 && (!ev.cands.length || ev.cands[0].cost >= 50)) {
    const w = ev.scores ? ev.scores.indexOf(Math.min(...ev.scores)) : ev.notes.length - 1;
    ev.notes.splice(w, 1); if (ev.scores) ev.scores.splice(w, 1);
    ev.cands = GT.candidates(ev.notes, tuningMidi(), S.capo, S.maxFret);
  }
  S.events.push(ev);
  GT.solve(S.events, 24);
  renderAll(true);
}
function recompute() {
  S.events.filter((e) => !e.preset).forEach((e) => { e.cands = GT.candidates(e.notes, tuningMidi(), S.capo, S.maxFret); e.chosen = null; e.locked = false; });
  GT.solve(S.events, 9999); renderAll();
}
function renderAll(focusLast) {
  renderScore();
  const last = S.events.filter((e) => e.chosen).pop();
  if (last && !(S.live && S.live.active)) drawFretboard(last.chosen.assign);
  else if (!last && !(S.live && S.live.active)) drawFretboard([]);
  if (last) { S.lastHand = last.chosen.pos != null ? last.chosen.pos : S.lastHand; showPos(last.chosen.assign, last.notes, last.label); }
}
function showPos(assign, notes, label) {
  const names = notes.map(GT.noteName).join(' ');
  const ch = notes.length > 1 ? (label || GT.nameChord(notes)) : null;
  $('note').textContent = notes.length > 1 ? (ch || '♪×' + notes.length) : GT.noteName(notes[0]);
  $('note').style.fontSize = (ch && ch.length > 4) ? '58px' : '';
  $('pos').innerHTML = assign.map((a) => `<b>${6 - a.s + (tuningMidi().length - 6)}弦</b> ${a.fret}F`).join(' / ') + `<br><span style="color:var(--dim);font-size:12px">${names}</span>`;
}
function onLive(l) {
  const lvl = $('lvl'); lvl.style.width = Math.min(100, (l.level * 100)) + '%';
  if (l.midi == null) { if (S.live) S.live.active = false; return; }
  const m = Math.round(l.midi), cents = (l.midi - m) * 100;
  $('cents').firstChild.style.left = (50 + cents) + '%';
  S.live = { active: true, midi: m };
  const c = GT.candidates([m], tuningMidi(), S.capo, S.maxFret);
  if (!c.length) return;
  let best = c[0];
  if (S.lastHand != null) best = c.map((x) => ({ x, v: x.cost + (x.pos != null ? 0.45 * Math.abs(x.pos - S.lastHand) : 0) })).sort((a, b) => a.v - b.v)[0].x;
  drawFretboard(best.assign, c.map((x) => x.assign[0]));
  $('note').textContent = GT.noteName(m); $('note').style.fontSize = '';
  $('pos').innerHTML = `<b>${6 - best.assign[0].s}弦</b> ${best.assign[0].fret}F <span style="color:var(--dim);font-size:12px">${cents >= 0 ? '+' : ''}${cents.toFixed(0)}¢</span>`;
}

/* ---------- audio engine ---------- */
const WORKLET = `class P extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(1024);this.i=0}process(i){const c=i[0]&&i[0][0];if(c){for(let k=0;k<c.length;k++){this.b[this.i++]=c[k];if(this.i===1024){this.port.postMessage(this.b.slice(0));this.i=0}}}return true}}registerProcessor('cap',P)`;
class Engine {
  constructor() { this.agcN = 0; this.RING = 1 << 15; this.ring = new Float32Array(this.RING); this.total = 0; this.rmsHist = []; this.pending = null; this.lastOnset = -99; this.last = null; this.peak = 0; this.silent = 0; this.liveN = 0; }
  async init() {
    this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    await this.ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' })));
    this.node = new AudioWorkletNode(this.ctx, 'cap');
    this.node.port.onmessage = (e) => this.block(e.data);
    this.sr = this.ctx.sampleRate;
    const sink = this.ctx.createGain(); sink.gain.value = 0; this.node.connect(sink).connect(this.ctx.destination);
    if (this.ctx.state !== 'running') await this.ctx.resume();
  }
  async mic() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
    this.stream = stream; this.gain = this.ctx.createGain(); this.gain.gain.value = +$('gain').value / 2.5;
    const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 75; hp.Q.value = 0.8;
    const hp2 = this.ctx.createBiquadFilter(); hp2.type = 'highpass'; hp2.frequency.value = 75; hp2.Q.value = 0.8;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5500;
    this.ctx.createMediaStreamSource(stream).connect(hp).connect(hp2).connect(lp).connect(this.gain).connect(this.node);
  }
  demo() {
    const sr = this.sr, bpm = 100, sd = 60 / bpm, E = sd / 2, t = 0.6, L = [];
    const arp = [45, 52, 57, 60, 64, 60, 57, 52]; arp.forEach((m, i) => L.push({ t: t + i * E, midis: [m], dur: 0.8 }));
    const m2 = t + 4 * sd; L.push({ t: m2, midis: [45, 52, 57, 60, 64], strum: 0.012, dur: 1.8 }, { t: m2 + 2 * sd, midis: [48, 52, 55, 60, 64], strum: 0.012, dur: 1.8 });
    const m3 = t + 8 * sd; [64, 67, 69, 67, 64, 62, 60, 62].forEach((m, i) => L.push({ t: m3 + i * E, midis: [m], dur: 0.6 }));
    const m4 = t + 12 * sd; L.push({ t: m4, midis: [40, 47, 52, 55, 59, 64], strum: 0.012, dur: 3 });
    if (window.__demoKind === 'strum') {   // test hook: a strummed progression
      L.length = 0; const prog = [[48, 52, 55, 60, 64], [43, 47, 50, 55, 59, 67], [45, 52, 57, 60, 64], [41, 48, 53, 57, 60, 65], [40, 47, 52, 55, 59, 64], [50, 57, 62, 66], [45, 52, 57, 61, 64], [47, 54, 59, 62, 66]];
      prog.forEach((c, i) => L.push({ t: t + i * 2 * sd, midis: c, strum: 0.014, dur: 1.8 }));
    }
    const data = GT.synth(L, sr, t + 17 * sd);
    const nz = window.__demoNoise || 0;   // test hook: add white noise + 50Hz hum + rumble
    if (nz) for (let i = 0; i < data.length; i++) data[i] += nz * ((Math.random() * 2 - 1) * 1.7 + 0.8 * Math.sin(2 * Math.PI * 50 * i / sr) + 0.6 * Math.sin(2 * Math.PI * 7 * i / sr));
    const buf = this.ctx.createBuffer(1, data.length, sr); buf.copyToChannel(data, 0);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const dhp = this.ctx.createBiquadFilter(); dhp.type = 'highpass'; dhp.frequency.value = 75; dhp.Q.value = 0.8;
    const dhp2 = this.ctx.createBiquadFilter(); dhp2.type = 'highpass'; dhp2.frequency.value = 75; dhp2.Q.value = 0.8;
    src.connect(dhp).connect(dhp2).connect(this.node);
    const g = this.ctx.createGain(); g.gain.value = 0.8; src.connect(g).connect(this.ctx.destination);
    src.start(); this.src = src; return { bpm };
  }
  stop() { try { this.src && this.src.stop(); } catch (e) {} if (this.stream) this.stream.getTracks().forEach((t) => t.stop()); this.ctx.close(); }
  win(end, n) { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = this.ring[(end - n + i) & (this.RING - 1)]; return o; }
  block(b) {
    if (S.audio && S.audio.chunks.length < 14000) S.audio.chunks.push(b);      // keep the raw take (up to ~5 min) for playback
    for (let i = 0; i < b.length; i++) this.ring[(this.total + i) & (this.RING - 1)] = b[i];
    const start = this.total; this.total += b.length;
    let e = 0; for (let i = 0; i < b.length; i++) e += b[i] * b[i];
    const rms = Math.sqrt(e / b.length), sr = this.sr;
    this.noise = this.noise == null ? rms : Math.min(rms, this.noise * 1.004 + 1e-6);     // floor follows the quietest recent blocks
    const gate = Math.max(this.noise * 4, 0.003 * Math.pow(1.35, 5 - +$('sens').value));
    const prev = this.rmsHist.length ? this.rmsHist.reduce((a, c) => a + c, 0) / this.rmsHist.length : 0;
    this.rmsHist.push(rms); if (this.rmsHist.length > 3) this.rmsHist.shift();
    const bi = this.total / 1024;
    // remember what 'silence' looks like (two most recent quiet 8192-sample windows)
    if (rms < this.noise * 1.6 + 1e-4 && start - (this.lastNoiseAt || -99999) > 8192 && this.total > 9000) {
      this.lastNoiseAt = start; (this.quiet || (this.quiet = [])).push(this.win(this.total, 8192)); if (this.quiet.length > 2) this.quiet.shift();
    }
    // decay / note-off tracking
    this.peak = Math.max(rms, this.peak * 0.97);
    if (this.last && this.last.offT == null && rms < Math.max(gate * 0.7, this.last.peak * 0.04)) { this.last.offT = start / sr; renderThrottled(); }
    if (this.last && this.last.offT == null) this.last.peak = Math.max(this.last.peak, rms);
    // onset
    const sp = GT.magSpectrum(this.win(this.total, 2048)), lm = new Float32Array(sp.length);
    let flux = 0; const k0 = Math.floor(70 / (sr / 2048)), k1 = Math.floor(4000 / (sr / 2048));
    const nf = this.nspec || (this.nspec = Float64Array.from(sp));
    for (let k = 0; k < sp.length; k++) { nf[k] = Math.min(sp[k], nf[k] * 1.01 + 1e-7); lm[k] = Math.log(1 + Math.max(0, sp[k] - 3 * nf[k]) * 4); }
    if (this.prevLm) for (let k = k0; k < k1; k++) { const d = lm[k] - this.prevLm[k]; if (d > 0) flux += d; }
    this.prevLm = lm;
    const fh = this.fluxHist || (this.fluxHist = []); const fmean = fh.length ? fh.reduce((x, y) => x + y, 0) / fh.length : 0, fprev = fh.length ? fh[fh.length - 1] : 0;
    fh.push(flux); if (fh.length > 12) fh.shift();
    window.__flux && window.__flux.push([+(start / sr).toFixed(2), +flux.toFixed(1), +rms.toFixed(4)]);
    const fthr = Math.max(12, fmean * 2.5 + 6);
    const onset = false && rms > gate && flux > fthr && flux >= fprev && bi - this.lastOnset >= 4;
    if (this.pending && (onset || this.total >= this.pending.need)) this.analyze(onset ? start : Math.min(this.total, this.pending.need));
    if (onset) { this.lastOnset = bi; this.pending = { t: start / sr, s: start, need: start + Math.floor(($('mode').value === 'chord' ? 0.26 : 0.2) * sr), peak: rms }; }
    if ((this.diagN = (this.diagN || 0) + 1) % 10 === 0) $('diag').textContent = `入力 ${rms.toFixed(3)} ／ ノイズ ${this.noise.toFixed(4)} ／ しきい値 ${gate.toFixed(3)}` + (this.agcMul ? ` ／ 自動ゲイン×${this.agcMul.toFixed(1)}` : '') + (this.lastR ? ` ／ 音の確かさ ${this.lastR.clarity.toFixed(2)}` : '');
    // auto gain: if something is playing but weak, raise the input a little each second (and the other way round)
    this.agcPeak = Math.max(rms, (this.agcPeak || 0) * 0.995);
    if (this.gain && $('agc').value === '1' && ++this.agcN % 47 === 0) {
      const p = this.agcPeak, m = this.agcMul || 1;
      if (p < 0.04 && p > this.noise * 2.5 && m < 12) { this.agcMul = m * 1.35; this.noise *= 1.35; }
      else if (p > 0.4 && m > 0.3) { this.agcMul = m / 1.5; this.noise /= 1.5; }
      this.gain.gain.value = +$('gain').value / 2.5 * (this.agcMul || 1);
    }
    if ($('mode').value === 'chord' && this.total > 8192 && (this.chN = (this.chN || 0) + 1) % 4 === 0) this.trackChord(rms, gate, start);
    // live pitch (~every 2 blocks)
    if ((this.liveN++ & 1) === 0 && this.total > 4096) {
      if (rms > gate * 0.7) {
        this.silent = 0;
        const r = GT.mpm(this.win(this.total, 4096), sr);
        if ($('mode').value !== 'chord') this.track(r, rms, gate, start);
        this.lastR = r;
        if (r.clarity > 0.88 && r.freq > 70) onLive({ midi: GT.freqToMidi(r.freq), level: Math.min(1, rms * 4) });
        else onLive({ midi: null, level: Math.min(1, rms * 4) });
      } else if (++this.silent > 6) onLive({ midi: null, level: rms * 4 });
    }
  }
  shapeFor(res) {   // fingering that matches the pitches really heard, not just the chord name
    const T = tuningMidi(), win = this.win(this.total, 8192);
    const heard = GT.polyDetect(win, this.sr, { rel: 0.3, abs: 0.8, peakThr: 0.15, noise: this.quiet, noiseGain: 1.1, minMidi: Math.min(...T) + S.capo, maxMidi: Math.max(...T) + S.capo + 12 })
      .map((x) => x.midi).filter((m) => res.tones.includes(m % 12));
    const low = heard.length ? Math.min(...heard) % 12 : res.root;
    return GT.chordShape(res.tones, res.root, T, S.capo, 12, res.tones.includes(low) ? low : res.root, res.optional, heard);
  }
  trackChord(rms, gate, start) {
    const sr = this.sr, T = this.ck || (this.ck = { lab: null, n: 0, commit: null, minSince: 1, since: 0, quiet: 0, prev: 0, hold: 0, onsetT: 0 });
    const prev = T.prev; T.prev = rms;
    if (rms <= gate) {
      if (++T.quiet >= 3) { T.lab = null; T.n = 0; if (T.commit) { if (this.last && this.last.offT == null) this.last.offT = start / sr; T.commit = null; } this.chordLive && (this.chordLive = null); }
      return;
    }
    T.quiet = 0;
    if (rms > prev * 1.8 && rms > gate * 1.5) { T.hold = 4; T.onsetT = start / sr; T.n = 0; T.minSince = Math.min(T.minSince, prev); }   // fresh strum: wait until the window no longer contains the previous chord
    if (T.hold > 0) { T.hold--; return; }
    const res = GT.chordFromAudio(this.win(this.total, 8192), sr, { noise: this.quiet, noiseGain: 1.2 });
    T.since++; T.minSince = Math.min(T.minSince, rms);
    if (!res) { T.n = 0; $('diag').dataset.chord = '—'; return; }
    $('note').textContent = res.name; $('note').style.fontSize = res.name.length > 4 ? '58px' : '';
    if (res.name === T.lab) T.n++; else { T.lab = res.name; T.n = 1; }
    const replucked = T.commit && T.commit.name === res.name && T.since >= 6 && rms > T.minSince * 2.2;
    if (T.n >= 3 && (!T.commit || T.commit.name !== res.name || replucked)) {
      const shape = this.shapeFor(res); if (!shape) return;
      const fr = shape.assign.filter((x) => x.fret > 0).map((x) => x.fret);
      const preset = { assign: shape.assign, cost: 0, pos: fr.length ? (Math.min(...fr) + Math.max(...fr)) / 2 : null };
      const ev = { t: Math.max(0, T.onsetT || start / sr - 0.3), notes: shape.assign.map((x) => x.midi), label: res.name, preset, peak: rms, offT: null };
      if (T.commit && T.commit.name !== res.name && start / sr - T.commit.t < 0.8 && this.last && this.last.preset) {   // the first guess was mixed with the previous chord: correct it in place
        Object.assign(this.last, { notes: shape.assign.map((x) => x.midi), label: res.name, preset, chosen: preset, cands: [preset] });
        T.commit = { name: res.name, t: start / sr }; renderAll(); return;
      }
      T.commit = { name: res.name, t: start / sr }; T.since = 0; T.minSince = rms; this.last = ev; onEvent(ev);
    }
  }
  track(r, rms, gate, start) {
    const sr = this.sr, T = this.tk || (this.tk = { frames: [], cur: null, minSince: 1, sil: 0, since: 0, prev: 0 });
    const ok = rms > gate && r.clarity > 0.72 && r.freq > 70 && r.freq < 1400;
    const m = ok ? Math.round(GT.freqToMidi(r.freq)) : null;
    T.frames.push({ m, t: start / sr }); if (T.frames.length > 6) T.frames.shift(); T.since++;
    const prev = T.prev; T.prev = rms;
    if (m == null) { if (rms <= gate && ++T.sil >= 3 && T.cur) { if (this.last && this.last.offT == null) this.last.offT = start / sr; T.cur = null; } return; }
    T.sil = 0;
    const l3 = T.frames.slice(-3); if (l3.length < 3 || !l3.every((x) => x.m === m)) return;
    const emit = () => {
      const ringing = $('mode').value === 'auto' && this.last && this.last.offT == null && start / sr - this.last.t < 2 && rms > this.last.peak * 0.25;   // previous note still sounding → same chord
      const ev = { t: l3[0].t, notes: [m], scores: [1], peak: rms, offT: null, merge: !!ringing };
      if (ringing && !this.last.notes.includes(m)) this.last.peak = Math.max(this.last.peak, rms); else this.last = ev;
      T.minSince = rms; T.since = 0; onEvent(ev);
    };
    if (!T.cur || T.cur.midi !== m) {
      // while the previous note is fading, pitch estimates wobble (octave jumps): don't turn those into notes
      if (T.cur && rms < T.cur.peak * 0.5 && rms <= prev * 1.25) return;
      T.cur = { midi: m, peak: rms }; emit();
    } else {
      T.cur.peak = Math.max(T.cur.peak, rms); T.minSince = Math.min(T.minSince, rms);
      if (rms > T.minSince * 2.2 && rms > gate * 1.5 && T.since >= 5) { T.cur.peak = rms; emit(); }   // same note plucked again
    }
  }
  analyze(end) {
    const p = this.pending; this.pending = null;
    const L = end - p.s; if (L < 1800 || p.peak < this.noise * 4) return;
    let n = 2048; while (n * 2 <= Math.min(L, 8192)) n *= 2;
    const buf = this.win(end, n), sr = this.sr;
    if ($('mode').value === 'chord') {
      const preW = p.s - n >= 0 ? this.win(p.s, n) : null;
      const res = GT.chordFromAudio(buf, sr, { pre: preW, preGain: 0.7, noise: this.quiet && this.quiet.map((q) => q.subarray(8192 - n)), noiseGain: 1.2 });
      if (!res) return;
      const shape = GT.chordShape(res.tones, res.root, tuningMidi(), S.capo, 12, res.root, res.optional); if (!shape) return;
      const fr = shape.assign.filter((x) => x.fret > 0).map((x) => x.fret);
      const preset = { assign: shape.assign, cost: 0, pos: fr.length ? (Math.min(...fr) + Math.max(...fr)) / 2 : null };
      const ev = { t: p.t, notes: shape.assign.map((x) => x.midi), label: res.name, preset, peak: p.peak, offT: null };
      this.last = ev; onEvent(ev); return;
    }
    const pre = p.s - n >= 0 && this.total - (p.s - 0) < this.RING - n ? this.win(p.s, n) : null;   // what was ringing just before the attack
    const found = GT.polyDetect(buf, sr, { pre, preGain: 0.6, rel: 0.36, abs: 0.95, peakThr: 0.17, noise: this.quiet && this.quiet.map((q) => q.subarray(8192 - n)), noiseGain: 1.1, minMidi: Math.min(...tuningMidi()) + S.capo, maxMidi: Math.max(...tuningMidi()) + S.capo + S.maxFret });
    // a lone weak "octave/12th above" partner of a strong note is almost always its harmonic, not a second string
    if (found.length === 2) { const [lo, hi] = found, d = hi.midi - lo.midi; if ((d === 12 || d === 19 || d === 24) && hi.score < 0.6 * lo.score) found.pop(); }
    if ($('mode').value === 'mono' && found.length > 1) { found.sort((x, y) => y.score - x.score); found.length = 1; }
    if (!found.length) return;
    const ev = { t: p.t, notes: found.map((x) => x.midi), scores: found.map((x) => x.score), peak: p.peak, offT: null };
    this.last = ev; onEvent(ev);
  }
}
let rt = 0; function renderThrottled() { const now = performance.now(); if (now - rt > 250) { rt = now; renderScore(); } }
function onEvent(ev) { addEvent(ev); }

/* ---------- controls ---------- */
async function begin(kind) {
  if (S.running) { stop(); return; }
  stopPlay(); S.audio = { sr: 0, chunks: [] }; S.events = []; S.t0 = null; S.nextId = 1; S.lastHand = null; S.bpm = Math.max(40, Math.min(220, +$('bpm').value || 90));
  try {
    const eng = S.engine = new Engine(); await eng.init(); S.audio.sr = eng.sr;
    if (kind === 'mic') {
      await eng.mic();
      if ($('metro').value === '1') startMetronome(eng);
      $('status').textContent = '聴いています… ギターを弾いてください（イヤホン推奨）';
    } else {
      const d = eng.demo(); S.bpm = d.bpm; $('bpm').value = d.bpm; $('status').textContent = 'デモ再生中（合成ギター音を同じ解析パイプラインに通しています）';
      eng.src.onended = () => setTimeout(() => { if (S.running) stop(); }, 1500);
    }
    S.running = true; $('btnStart').textContent = '■ 停止'; $('btnStart').classList.add('rec'); renderScore();
  } catch (err) {
    $('status').textContent = 'エラー: ' + (err && err.message || err) + '（マイク許可と HTTPS/localhost を確認）';
  }
}
function startMetronome(eng) {
  const spb = 60 / S.bpm, ctx = eng.ctx, start = ctx.currentTime + 0.6; let k = 0;
  S.t0 = start - 0 + spb * 4 - (eng.t0ctx || 0);   // count-in of 4 beats; sample clock ≈ ctx clock
  S.t0 = S.t0; S.clickTimer = setInterval(() => {
    while (start + k * spb < ctx.currentTime + 0.3) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = k % 4 === 0 ? 1600 : 1100;
      g.gain.setValueAtTime(0.12, start + k * spb); g.gain.exponentialRampToValueAtTime(0.001, start + k * spb + 0.05);
      o.connect(g).connect(ctx.destination); o.start(start + k * spb); o.stop(start + k * spb + 0.06); k++;
    }
  }, 100);
}
function stop() {
  S.running = false; clearInterval(S.clickTimer);
  if (S.engine) { const e = S.engine; e.stop(); }
  $('btnStart').textContent = '● マイク開始'; $('btnStart').classList.remove('rec'); $('status').textContent = '停止しました。▶ 再生で聴き返せます';
  try { saveSession('自動保存（直前）'); } catch (e) {}
  renderScore();
}
$('gain').oninput = () => { if (S.engine && S.engine.gain) S.engine.gain.gain.value = +$('gain').value / 2.5 * (S.engine.agcMul || 1); };
$('btnStart').onclick = () => begin('mic');
$('btnDemo').onclick = () => begin('demo');
$('btnClear').onclick = () => { S.events = []; S.t0 = null; S.nextId = 1; renderScore(); drawFretboard([]); $('note').textContent = '–'; };
function measuresNow() { return S.t0 == null ? [] : GT.buildScore(S.events, { bpm: S.bpm, t0: S.t0 }); }
$('btnXml').onclick = () => {
  const xml = GT.musicXML(measuresNow(), tuningMidi(), S.capo, S.bpm, 'GuitarTab Live');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([xml], { type: 'application/vnd.recordare.musicxml+xml' })); a.download = 'guitar-tab.musicxml'; a.click();
};
$('btnTxt').onclick = async () => { const t = GT.asciiTab(measuresNow(), tuningMidi(), S.capo); try { await navigator.clipboard.writeText(t); $('status').textContent = 'コピーしました'; } catch (e) { prompt('コピーしてください', t); } };
/* ---------- playback & saved sessions ---------- */
const slotSec = () => 60 / S.bpm / 4;
function schedule() {   // [{id, t(seconds from start), dur}] from the quantised score
  const ms = measuresNow(), out = [];
  ms.forEach((m, mi) => m.forEach((it) => { if (it.kind === 'note' && !it.tieStop) out.push({ id: it.id, t: (mi * 16 + it.start) * slotSec(), dur: it.dur * slotSec(), notes: it.notes }); }));
  return out.sort((a, b) => a.t - b.t);
}
let P = null;
function stopPlay() {
  if (!P) return; cancelAnimationFrame(P.raf); try { P.src.stop(); P.ctx.close(); } catch (e) {} P = null;
  S.playId = null; $('btnPlay').textContent = '▶ 再生'; $('pstat').textContent = ''; renderScore();
}
async function startPlay() {
  if (S.running) stop();
  const speed = +$('pspd').value || 1, useAudio = $('psrc').value === 'audio' && S.audio && S.audio.chunks.length;
  if (!S.events.length) { $('pstat').textContent = '再生できる記録がありません'; return; }
  const ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') await ctx.resume();
  let buf, ev;   // ev: [{id, t, notes, chosen}] on the playback timeline (seconds)
  if (useAudio) {
    const n = S.audio.chunks.length * 1024, data = new Float32Array(n); S.audio.chunks.forEach((c, i) => data.set(c, i * 1024));
    let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(data[i])); const g = pk > 0 ? 0.8 / pk : 1; for (let i = 0; i < n; i++) data[i] *= g;
    buf = ctx.createBuffer(1, n, S.audio.sr || ctx.sampleRate); buf.copyToChannel(data, 0);
    ev = S.events.filter((e) => e.chosen).map((e) => ({ id: e.id, t: e.t }));
  } else {
    const sch = schedule(), sr = ctx.sampleRate, list = sch.map((s) => ({ t: 0.15 + s.t, midis: s.notes.map((x) => x.midi), dur: Math.max(0.5, s.dur * 1.3), strum: s.notes.length > 2 ? 0.014 : 0, amp: 0.45 }));
    const total = (sch.length ? sch[sch.length - 1].t + sch[sch.length - 1].dur : 1) + 1.5;
    const data = GT.synth(list, sr, total); buf = ctx.createBuffer(1, data.length, sr); buf.copyToChannel(data, 0);
    ev = sch.map((s) => ({ id: s.id, t: 0.15 + s.t }));
  }
  const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = speed; src.connect(ctx.destination);
  const t0 = ctx.currentTime + 0.05; src.start(t0);
  P = { ctx, src, raf: 0 }; $('btnPlay').textContent = '■ 停止';
  src.onended = () => { if (P && P.src === src) stopPlay(); };
  const tick = () => {
    if (!P) return;
    const pos = (ctx.currentTime - t0) * speed; let cur = null; for (const e of ev) if (e.t <= pos + (useAudio ? 0.05 : 0)) cur = e; else break;
    $('pstat').textContent = `再生中 ${Math.max(0, pos).toFixed(1)} / ${buf.duration.toFixed(1)} 秒`;
    if (cur && cur.id !== S.playId) {
      S.playId = cur.id; const e = S.events.find((v) => v.id === cur.id);
      if (e && e.chosen) { drawFretboard(e.chosen.assign); showPos(e.chosen.assign, e.notes, e.label); }
      renderScore();
    }
    P.raf = requestAnimationFrame(tick);
  };
  P.raf = requestAnimationFrame(tick);
}
$('btnPlay').onclick = () => (P ? stopPlay() : startPlay());
const LS = 'guitartab.sessions.v1';
const readLS = () => { try { return JSON.parse(localStorage.getItem(LS) || '[]'); } catch (e) { return []; } };
function saveSession(name) {
  if (!S.events.length) return;
  const rec = { name: name || new Date().toLocaleString('ja-JP'), at: Date.now(), bpm: S.bpm, t0: S.t0, tuning: S.tuning, capo: S.capo,
    events: S.events.filter((e) => e.chosen).map((e) => ({ id: e.id, t: e.t, notes: e.notes, label: e.label || null, offT: e.offT, assign: e.chosen.assign, pos: e.chosen.pos, preset: !!e.preset })) };
  const all = readLS().filter((r) => r.name !== rec.name); all.unshift(rec);
  try { localStorage.setItem(LS, JSON.stringify(all.slice(0, 20))); } catch (e) { $('pstat').textContent = '保存できませんでした（容量）'; return; }
  refreshSaved();
}
function refreshSaved() { const sel = $('saved'); sel.innerHTML = '<option value="">—</option>'; readLS().forEach((r, i) => { const o = document.createElement('option'); o.value = i; o.textContent = `${r.name}（${r.events.length}音）`; sel.appendChild(o); }); }
function loadSession(i) {
  const r = readLS()[i]; if (!r) return; stopPlay(); if (S.running) stop();
  S.tuning = r.tuning; S.capo = r.capo; S.bpm = r.bpm; S.t0 = r.t0; $('tuning').value = r.tuning; $('capo').value = r.capo; $('bpm').value = r.bpm;
  S.events = r.events.map((e) => { const ch = { assign: e.assign, cost: 0, pos: e.pos }; return { id: e.id, t: e.t, notes: e.notes, label: e.label, offT: e.offT, chosen: ch, cands: [ch], locked: true, preset: e.preset ? ch : null }; });
  S.nextId = Math.max(0, ...S.events.map((e) => e.id)) + 1; S.audio = { sr: 0, chunks: [] };
  renderAll(); $('pstat').textContent = `「${r.name}」を読み込みました（録音音声は保存されないため、譜面の合成音で再生します）`; $('psrc').value = 'synth';
}
$('btnSave').onclick = () => { const n = prompt('名前をつけて保存', new Date().toLocaleString('ja-JP')); if (n !== null) { saveSession(n); $('pstat').textContent = '保存しました'; } };
$('btnLoad').onclick = () => { if ($('saved').value !== '') loadSession(+$('saved').value); };
$('btnDel').onclick = () => { const i = $('saved').value; if (i === '') return; const all = readLS(); all.splice(+i, 1); localStorage.setItem(LS, JSON.stringify(all)); refreshSaved(); };
refreshSaved();
window.GTApp = S; window.GTApp.measures = measuresNow;
drawFretboard([]); renderScore();
if ('serviceWorker' in navigator && location.protocol === 'https:') { /* offline cache could be added here */ }
})();
