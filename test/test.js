const GT = require('../core.js');
const sr = 48000;
let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const win = (sig, t, n) => sig.slice(Math.floor(t * sr), Math.floor(t * sr) + n);

// mono: each string open + a few frets
for (const m of [40, 45, 50, 55, 59, 64, 52, 57, 69, 76, 83]) {
  const sig = GT.synth([{ t: 0, midis: [m], dur: 1 }], sr, 1);
  const r = GT.mpm(win(sig, 0.2, 4096), sr);
  ok(Math.abs(GT.freqToMidi(r.freq) - m) < 0.15, `mono ${GT.noteName(m)} -> ${r.freq.toFixed(1)}Hz clarity ${r.clarity.toFixed(2)}`);
  const p = GT.polyDetect(win(sig, 0.2, 8192), sr);
  ok(p.length === 1 && p[0].midi === m, `poly-single ${GT.noteName(m)} -> ${p.map(x => GT.noteName(x.midi))}`);
}
// chords
const chords = { C: [48, 52, 55, 60, 64], Am: [45, 52, 57, 60, 64], Em: [40, 47, 52, 55, 59, 64], G: [43, 47, 50, 55, 59, 67], D: [50, 57, 62, 66], F: [41, 48, 53, 57, 60, 65] };
for (const [k, ms] of Object.entries(chords)) {
  const sig = GT.synth([{ t: 0, midis: ms, dur: 1.5, strum: 0.012 }], sr, 1.6);
  const p = GT.polyDetect(win(sig, 0.2, 8192), sr).map(x => x.midi);
  const hit = ms.filter(m => p.includes(m)).length, extra = p.filter(m => !ms.includes(m));
  ok(hit >= ms.length - 1 && extra.length <= 1, `chord ${k}: want ${ms.map(GT.noteName)} got ${p.map(GT.noteName)}`);
}
// solver: Am arpeggio should land in open position
const T = GT.TUNINGS.standard.midi;
const seq = [45, 52, 57, 60, 64, 60, 57, 52].map((m, i) => ({ t: i * 0.3, notes: [m] }));
seq.forEach(e => e.cands = GT.candidates(e.notes, T, 0, 19)); GT.solve(seq, 99);
console.log(seq.map(e => `${e.chosen.assign[0].s}:${e.chosen.assign[0].fret}`).join(' '));
ok(seq.every(e => e.chosen.assign[0].fret <= 2), 'arpeggio stays in open position');
const c = [{ notes: [48, 52, 55, 60, 64] }]; c[0].cands = GT.candidates(c[0].notes, T, 0, 19); GT.solve(c);
console.log('C chord', JSON.stringify(c[0].chosen.assign.map(x => [x.s, x.fret])));
ok(c[0].chosen.assign.map(x => x.fret).join() === '3,2,0,1,0', 'C chord = x32010');
const hi = [{ notes: [72, 74, 76, 79] }].map(e => (e.cands = GT.candidates(e.notes, T, 0, 19), e)); GT.solve(hi);
console.log('C5 D5 E5 G5 chord positions', JSON.stringify(hi[0].chosen.assign.map(x => [x.s, x.fret])));
process.exit(fail ? 1 : 0);
