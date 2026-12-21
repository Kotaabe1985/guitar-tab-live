/* GuitarTab core: pitch detection, guitar-aware fretting solver, notation, export */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.GT = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const TUNINGS = {
    standard: { name: 'スタンダード (EADGBE)', midi: [40, 45, 50, 55, 59, 64] },
    dropD: { name: 'ドロップD (DADGBE)', midi: [38, 45, 50, 55, 59, 64] },
    halfDown: { name: '半音下げ', midi: [39, 44, 49, 54, 58, 63] },
    fullDown: { name: '全音下げ', midi: [38, 43, 48, 53, 57, 62] },
    dadgad: { name: 'DADGAD', midi: [38, 45, 50, 55, 57, 62] },
    openG: { name: 'オープンG (DGDGBD)', midi: [38, 43, 50, 55, 59, 62] },
    openD: { name: 'オープンD (DADF#AD)', midi: [38, 45, 50, 54, 57, 62] },
  };
  const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const freqToMidi = (f) => 69 + 12 * Math.log2(f / 440);
  const noteName = (m) => SHARP[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);

  /* ---------- FFT ---------- */
  const fftCache = {}, hannCache = {};
  function getFFT(n) {
    if (fftCache[n]) return fftCache[n];
    const bits = Math.log2(n) | 0, rev = new Uint32Array(n);
    for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b); rev[i] = r; }
    const cs = new Float64Array(n / 2), sn = new Float64Array(n / 2);
    for (let i = 0; i < n / 2; i++) { cs[i] = Math.cos(2 * Math.PI * i / n); sn[i] = -Math.sin(2 * Math.PI * i / n); }
    return (fftCache[n] = function (re, im) {
      for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
      for (let size = 2; size <= n; size <<= 1) {
        const half = size >> 1, step = n / size;
        for (let i = 0; i < n; i += size) for (let j = i, k = 0; j < i + half; j++, k += step) {
          const l = j + half, tr = re[l] * cs[k] - im[l] * sn[k], ti = re[l] * sn[k] + im[l] * cs[k];
          re[l] = re[j] - tr; im[l] = im[j] - ti; re[j] += tr; im[j] += ti;
        }
      }
    });
  }
  function magSpectrum(buf) {
    const n = buf.length;
    let w = hannCache[n];
    if (!w) { w = hannCache[n] = new Float64Array(n); for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1)); }
    const re = new Float64Array(n), im = new Float64Array(n);
    for (let i = 0; i < n; i++) re[i] = buf[i] * w[i];
    getFFT(n)(re, im);
    const mag = new Float64Array(n / 2);
    for (let i = 0; i < n / 2; i++) mag[i] = Math.hypot(re[i], im[i]);
    return mag;
  }
  function findPeaks(mag, sr, n, fmin, fmax) {
    const bin = sr / n, peaks = [];
    const k0 = Math.max(2, Math.floor(fmin / bin)), k1 = Math.min(mag.length - 2, Math.ceil(fmax / bin));
    for (let k = k0; k <= k1; k++) {
      if (mag[k] > mag[k - 1] && mag[k] >= mag[k + 1] && mag[k] > 0) {
        const a = Math.log(mag[k - 1] + 1e-12), b = Math.log(mag[k] + 1e-12), c = Math.log(mag[k + 1] + 1e-12);
        const d = a - 2 * b + c, p = d === 0 ? 0 : 0.5 * (a - c) / d;
        peaks.push({ f: (k + p) * bin, a: Math.exp(b - 0.25 * (a - c) * p) });
      }
    }
    return peaks;
  }

  /* ---------- monophonic: McLeod Pitch Method ---------- */
  function mpm(buf, sr, minF = 70, maxF = 1400) {
    const n = buf.length, W = n >> 1;
    const maxTau = Math.min(W - 1, Math.floor(sr / minF) + 1), minTau = Math.max(2, Math.floor(sr / maxF));
    const nsdf = new Float32Array(maxTau + 2);
    for (let tau = 0; tau <= maxTau + 1 && tau < W; tau++) {
      let acf = 0, m = 0;
      for (let i = 0; i < W; i++) { const a = buf[i], b = buf[i + tau]; acf += a * b; m += a * a + b * b; }
      nsdf[tau] = m > 0 ? 2 * acf / m : 0;
    }
    const maxima = [];
    let pos = 0;
    while (pos < maxTau && nsdf[pos] > 0) pos++;           // skip first lobe
    while (pos < maxTau && nsdf[pos] <= 0) pos++;
    let best = -1;
    while (pos < maxTau) {
      let idx = pos, v = nsdf[pos];
      while (pos < maxTau && nsdf[pos] > 0) { if (nsdf[pos] > v) { v = nsdf[pos]; idx = pos; } pos++; }
      if (idx >= minTau && idx > 0 && idx < maxTau && nsdf[idx] > nsdf[idx - 1] && nsdf[idx] >= nsdf[idx + 1]) {
        maxima.push(idx); if (best < 0 || nsdf[idx] > nsdf[best]) best = idx;
      }
      while (pos < maxTau && nsdf[pos] <= 0) pos++;
    }
    if (best < 0) return { freq: 0, clarity: 0 };
    let pick = maxima.find((i) => nsdf[i] >= 0.9 * nsdf[best]);
    const a = nsdf[pick - 1], b = nsdf[pick], c = nsdf[pick + 1], d = a - 2 * b + c;
    const sh = d === 0 ? 0 : 0.5 * (a - c) / d;
    return { freq: sr / (pick + sh), clarity: Math.min(1, b - 0.25 * (a - c) * sh) };
  }

  /* ---------- polyphonic: harmonic-sum salience with peeling ---------- */
  const GT_N = (m) => SHARP[m % 12] + (Math.floor(m / 12) - 1);
  const HW = [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3];
  const HSUB = [1, 0.5, 0.35, 0.25, 0.18, 0.13, 0.1, 0.08];
  function polyDetect(buf, sr, o = {}) {
    const minM = o.minMidi || 36, maxM = o.maxMidi || 88, maxNotes = o.maxNotes || 6;
    const n = buf.length, mag = magSpectrum(buf), binHz = sr / n;
    if (o.pre && o.pre.length === n) { const pm = magSpectrum(o.pre), k = o.preGain == null ? 1 : o.preGain; for (let i = 0; i < mag.length; i++) mag[i] = Math.max(0, mag[i] - k * pm[i]); }
    if (o.noise && o.noise.length) {
      const acc = new Float64Array(mag.length); o.noise.forEach((nb) => { const m = magSpectrum(nb); for (let i = 0; i < acc.length; i++) acc[i] += m[i] / o.noise.length; });
      const g = o.noiseGain || 1.5; for (let i = 0; i < mag.length; i++) mag[i] = Math.max(0, mag[i] - g * acc[i]);
    }
    let peaks = findPeaks(mag, sr, n, 60, 5000);
    if (!peaks.length) return [];
    const mx = Math.max(...peaks.map((p) => p.a));
    peaks = peaks.map((p) => ({ f: p.f, a: Math.sqrt(p.a / mx) })).filter((p) => p.a > (o.peakThr || 0.1));
    const notes = []; let first = 0;
    for (let it = 0; it < maxNotes; it++) {
      let best = null;
      for (let m = minM; m <= maxM; m++) {
        if (notes.some((q) => q.midi === m)) continue;
        const f0 = midiToFreq(m); let score = 0, h1 = false, hits = 0;
        const hit = [];
        for (let h = 1; h <= 8; h++) {
          const fh = f0 * h; if (fh > sr * 0.45) break;
          const tol = Math.max(fh * (Math.pow(2, 40 / 1200) - 1), binHz * 0.6);
          let bp = null;
          for (const p of peaks) if (Math.abs(p.f - fh) < tol && (!bp || p.a > bp.a)) bp = p;
          if (bp) { score += bp.a * HW[h - 1]; hit.push({ p: bp, h }); hits++; if (h === 1) h1 = true; }
          else if (h <= 4) score -= 0.35 * HW[h - 1];
        }
        if (!h1) score *= 0.5;
        if (hits < 3 && !(h1 && hits >= 2)) score *= 0.4;
        if (!best || score > best.score) best = { midi: m, score, hit };
      }
      if (!best || best.score <= 0) break;
      if (it === 0) first = best.score;
      else if (best.score < (o.rel||0.4) * first || best.score < (o.abs||0.9)) { if(o.debug) console.log("stop",GT_N(best.midi),best.score.toFixed(2),first.toFixed(2)); break; }
      notes.push({ midi: best.midi, score: best.score });
      const fund = best.hit.length && best.hit[0].h === 1 ? best.hit[0].p.a : Math.max(...best.hit.map((x) => x.p.a));
      for (const x of best.hit) x.p.a = Math.max(0, x.p.a - fund * HSUB[x.h - 1]);
    }
    return notes.sort((a, b) => a.midi - b.midi);
  }

  /* ---------- guitar-aware fretting solver ---------- */
  function scoreAssign(a, nStr) {
    const fr = a.filter((x) => x.fret > 0).map((x) => x.fret);
    let cost = 0, pos = null;
    if (fr.length) {
      const mn = Math.min(...fr), mx = Math.max(...fr), span = mx - mn;
      cost += span > 4 ? 100 : span >= 4 ? 3 : span >= 3 ? 2 : 0;
      pos = (mn + mx) / 2;
      cost += 0.06 * mn;
      const fingers = 1 + fr.filter((f) => f > mn).length;
      if (fingers > 4) cost += (fingers - 4) * 5;
    }
    cost -= 0.25 * a.filter((x) => x.fret === 0).length;
    const ss = a.map((x) => x.s);
    const gaps = Math.max(...ss) - Math.min(...ss) + 1 - a.length;
    cost += gaps * (a.length >= 3 ? 0.7 : 0.15);
    return { assign: a.slice().sort((x, y) => x.s - y.s), cost, pos };
  }
  function candidates(notes, tuning, capo, maxFret, limit = 40) {
    const ns = [...new Set(notes)].sort((a, b) => b - a);
    let opts = [];
    for (const m of ns) {
      const o = [];
      for (let s = 0; s < tuning.length; s++) { const f = m - (tuning[s] + capo); if (f >= 0 && f <= maxFret) o.push({ midi: m, s, fret: f }); }
      if (o.length) opts.push(o);
    }
    while (opts.length) {
      const res = [], cur = [], used = new Array(tuning.length).fill(false);
      (function rec(i) {
        if (i === opts.length) { res.push(scoreAssign(cur.slice(), tuning.length)); return; }
        for (const c of opts[i]) { if (used[c.s]) continue; used[c.s] = true; cur.push(c); rec(i + 1); cur.pop(); used[c.s] = false; }
      })(0);
      if (res.length) { res.sort((a, b) => a.cost - b.cost); return res.slice(0, limit); }
      opts.pop();
    }
    return [];
  }
  function trans(A, B) {
    let c = 0;
    if (A.pos != null && B.pos != null) { const d = Math.abs(A.pos - B.pos); c += 0.45 * d + (d > 4 ? 0.4 * (d - 4) : 0); }
    else if ((A.pos == null) !== (B.pos == null)) c += 0.15;
    if (A.assign.length === 1 && B.assign.length === 1) c += 0.12 * Math.abs(A.assign[0].s - B.assign[0].s);
    return c;
  }
  /* Viterbi over the last `win` events; older ones stay fixed so the score does not jump around. */
  function solve(events, win = 24) {
    const live = events.filter((e) => e.cands && e.cands.length);
    const n = live.length; if (!n) return;
    const start = Math.max(0, n - win);
    const layers = live.slice(start).map((e) => (e.locked && e.chosen ? [e.chosen] : e.cands));
    const fixed = start > 0 ? live[start - 1].chosen : null;
    let cost = layers[0].map((c) => c.cost + (fixed ? trans(fixed, c) : 0));
    const back = [];
    for (let l = 1; l < layers.length; l++) {
      const nc = [], bp = [];
      layers[l].forEach((c) => {
        let b = Infinity, bi = 0;
        layers[l - 1].forEach((p, pi) => { const v = cost[pi] + trans(p, c); if (v < b) { b = v; bi = pi; } });
        nc.push(b + c.cost); bp.push(bi);
      });
      cost = nc; back.push(bp);
    }
    let idx = cost.indexOf(Math.min(...cost));
    for (let l = layers.length - 1; l >= 0; l--) {
      live[start + l].chosen = layers[l][idx];
      if (l > 0) idx = back[l - 1][idx];
    }
  }

  /* ---------- chord naming ---------- */
  // [suffix, intervals, extension tones that must be clearly audible (otherwise they are probably just harmonics)]
  const CH = [['', [0, 4, 7], []], ['m', [0, 3, 7], []], ['7', [0, 4, 7, 10], [10]], ['maj7', [0, 4, 7, 11], [11]], ['m7', [0, 3, 7, 10], [10]],
    ['sus4', [0, 5, 7], []], ['sus2', [0, 2, 7], []], ['dim', [0, 3, 6], []], ['aug', [0, 4, 8], []], ['6', [0, 4, 7, 9], [9]], ['m6', [0, 3, 7, 9], [9]],
    ['add9', [0, 2, 4, 7], [2]], ['madd9', [0, 2, 3, 7], [2]], ['dim7', [0, 3, 6, 9], [9]], ['m7b5', [0, 3, 6, 10], [10]], ['7sus4', [0, 5, 7, 10], [10]],
    ['m(maj7)', [0, 3, 7, 11], [11]], ['9', [0, 4, 7, 10, 2], [10, 2]], ['maj9', [0, 4, 7, 11, 2], [11, 2]], ['m9', [0, 3, 7, 10, 2], [10, 2]],
    ['6/9', [0, 4, 7, 9, 2], [9, 2]], ['7b9', [0, 4, 7, 10, 1], [10, 1]], ['7#9', [0, 4, 7, 10, 3], [10, 3]], ['7#5', [0, 4, 8, 10], [10, 8]],
    ['7b5', [0, 4, 6, 10], [10, 6]], ['13', [0, 4, 7, 10, 9], [10, 9]], ['5', [0, 7], []]];
  function nameChord(midis) { const i = chordInfo(midis); return i && i.name; }
  function chordInfo(midis) {
    const ms = [...new Set(midis)].sort((a, b) => a - b); if (ms.length < 2) return null;
    const pcs = new Set(ms.map((m) => m % 12)), bass = ms[0] % 12; let best = null;
    for (const r of pcs) for (const [q, iv] of CH) {
      if (q === '5' && ms.length > 3) continue;
      const set = new Set(iv.map((i) => (r + i) % 12)); let hit = 0; set.forEach((p) => { if (pcs.has(p)) hit++; });
      const extra = [...pcs].filter((p) => !set.has(p)).length, miss = set.size - hit;
      const fifthOmit = iv.length >= 5 && iv.includes(7) && !pcs.has((r + 7) % 12);
      if (hit < Math.min(2, set.size) || (iv.length > 2 && miss - (fifthOmit ? 1 : 0) > 1)) continue;
      const score = hit * 2 - (miss - (fifthOmit ? 1 : 0)) * 3 - (fifthOmit ? 0.5 : 0) - extra * 2.5 + (r === bass ? 1.5 : 0) - (q === '5' ? 1 : 0) - iv.length * 0.05;
      if (!best || score > best.score) best = { score, r, q };
    }
    if (!best) return null;
    const iv = CH.find((x) => x[0] === best.q)[1];
    return { name: SHARP[best.r] + best.q + (best.r !== bass ? '/' + SHARP[bass] : ''), root: best.r, bass, tones: iv.map((i) => (best.r + i) % 12), optional: iv.length >= 4 && iv.includes(7) ? [(best.r + 7) % 12] : [] };
  }

  /* ---------- chord recognition from chroma + playable shape search ---------- */
  function chordFromAudio(buf, sr, o = {}) {
    const n = buf.length, mag = magSpectrum(buf);
    if (o.noise && o.noise.length) {
      const acc = new Float64Array(mag.length); o.noise.forEach((nb) => { const m = magSpectrum(nb); for (let i = 0; i < acc.length; i++) acc[i] += m[i] / o.noise.length; });
      for (let i = 0; i < mag.length; i++) mag[i] = Math.max(0, mag[i] - (o.noiseGain || 1.2) * acc[i]);
    }
    if (o.pre && o.pre.length === n) { const pm = magSpectrum(o.pre); for (let i = 0; i < mag.length; i++) mag[i] = Math.max(0, mag[i] - (o.preGain || 0.7) * pm[i]); }   // drop what was already ringing
    const peaks = findPeaks(mag, sr, n, 75, 1800); if (!peaks.length) return null;
    const mx = Math.max(...peaks.map((p) => p.a)), chroma = new Array(12).fill(0);
    peaks.forEach((p) => {
      const a = Math.sqrt(p.a / mx); if (a < 0.12) return;
      const m = freqToMidi(p.f), r = Math.round(m), dev = Math.abs(m - r);
      if (dev < 0.38) chroma[((r % 12) + 12) % 12] += a * (1 - dev * 1.4) * (p.f < 250 ? 1.3 : p.f > 600 ? 0.45 : 1);   // low strings carry the root
    });
    const cm = Math.max(...chroma); if (cm <= 0) return null;
    const c = chroma.map((x) => x / cm);
    let best = null;
    for (let r = 0; r < 12; r++) for (const [q, iv, ext] of CH) {
      if (q === '5') continue;
      const tones = iv.map((i) => (r + i) % 12), set = new Set(tones), fifth = (r + 7) % 12, canOmit5 = iv.length >= 4 && iv.includes(7);
      let present = 0, miss = 0, extra = 0;
      tones.forEach((t) => {
        present += Math.min(c[t], 1);
        if (c[t] < 0.22) miss += (t === fifth && canOmit5) ? 0.3 : 1;        // the 5th is often left out of 7th/9th chords
        if (ext.some((e) => t === (r + e) % 12) && c[t] < 0.42) miss += 2;
      });   // 7ths/9ths are usually just harmonics unless clearly present
      for (let p = 0; p < 12; p++) if (!set.has(p)) extra += c[p];
      const score = present - 0.9 * extra - 1.6 * miss + 0.35 * c[r] - (iv.length > 3 ? 0.35 : 0) - (iv.length > 4 ? 0.4 : 0);
      if (!best || score > best.score) best = { score, root: r, quality: q, tones, name: SHARP[r] + q };
    }
    if (!best || best.score <= 0.8) return null;
    const bi = CH.find((x) => x[0] === best.quality)[1];
    best.optional = bi.length >= 4 && bi.includes(7) ? [(best.root + 7) % 12] : [];
    return Object.assign(best, { chroma: c });
  }
  /* the most natural way to finger a chord: real guitar shapes (x32010, 022000, barre shapes...) */
  function chordShape(tones, root, tuning, capo = 0, maxFret = 12, bassPc = root, optional = [], heard = []) {
    const hs = new Set(heard), useHeard = heard.length >= 2;
    const n = tuning.length, tset = new Set(tones), opts = [];
    for (let s = 0; s < n; s++) { const o = [-1]; for (let f = 0; f <= maxFret; f++) if (tset.has((tuning[s] + capo + f) % 12)) o.push(f); opts.push(o); }
    let best = null; const cur = new Array(n).fill(-1);
    (function rec(s) {
      if (s === n) {
        const played = []; for (let i = 0; i < n; i++) if (cur[i] >= 0) played.push({ s: i, fret: cur[i], midi: tuning[i] + capo + cur[i] });
        if (played.length < Math.min(4, n - 1)) return;
        const lo = played[0].s, hi = played[played.length - 1].s;
        if (played.length !== hi - lo + 1) return;                                   // no muted strings in the middle
        const have = new Set(played.map((x) => x.midi % 12)); if (!tones.every((t) => have.has(t) || optional.includes(t))) return;
        const sc = scoreAssign(played, n); if (sc.cost >= 50) return;
        const mnf = Math.min(...played.filter((x) => x.fret > 0).map((x) => x.fret).concat([99])); let cost = sc.cost - 0.35 * played.length + 0.3 * lo + (mnf < 99 ? 0.3 * mnf : 0);                        // prefer fuller voicings; muted bass strings cost a little
        if (played[0].midi % 12 !== bassPc) cost += 2.5;                             // bass should be the root (or the detected bass)
        cost += 0.02 * Math.abs((sc.pos == null ? 0 : sc.pos) - 3);
        if (useHeard) {                                                              // follow what is actually sounding (pitch and octave)
          const seen = new Set(); let m = 0, dup = 0;
          played.forEach((x) => { if (!hs.has(x.midi)) return; if (seen.has(x.midi)) dup++; else { seen.add(x.midi); m++; } });
          cost -= 0.7 * m; cost += 0.35 * (played.length - m - dup) + 0.3 * dup;
          cost += 0.25 * heard.filter((h) => !played.some((x) => x.midi === h)).length;
        }
        if (!best || cost < best.cost) best = { cost, assign: sc.assign };
        return;
      }
      for (const f of opts[s]) { cur[s] = f; rec(s + 1); }
      cur[s] = -1;
    })(0);
    return best;
  }

  /* ---------- quantise to measures ---------- */
  const ALLOWED = [16, 12, 8, 6, 4, 3, 2, 1];
  function buildScore(events, { bpm, t0, spm = 16 }) {
    const sd = 60 / bpm / 4, evs = events.filter((e) => e.chosen), measures = [];
    const M = (k) => { while (measures.length <= k) measures.push([]); return measures[k]; };
    let last = -1;
    for (const e of evs) { let s = Math.max(0, Math.round((e.t - t0) / sd)); if (s <= last) s = last + 1; e.slot = last = s; }
    function emit(kind, startSlot, dur, notes, id) {
      let s = startSlot, rem = dur, first = true;
      while (rem > 0) {
        const mi = Math.floor(s / spm), inM = s - mi * spm, room = spm - inM;
        const d = ALLOWED.find((x) => x <= Math.min(rem, room));
        const it = { kind, start: inM, dur: d, notes, id, tieStop: kind === 'note' && !first, tieStart: kind === 'note' && rem - d > 0 };
        M(mi).push(it); s += d; rem -= d; first = false;
      }
    }
    let cursor = 0;
    evs.forEach((e, i) => {
      if (e.slot > cursor) emit('rest', cursor, e.slot - cursor);
      const next = evs[i + 1];
      let end = next ? next.slot : e.slot + 2;
      if (e.offT != null) { const off = Math.max(e.slot + 1, Math.round((e.offT - t0) / sd)); if (off < end - 1) end = off; }
      emit('note', e.slot, end - e.slot, e.chosen.assign, e.id);
      cursor = end;
    });
    if (cursor % spm) emit('rest', cursor, spm - (cursor % spm));
    if (!measures.length) M(0);
    return measures;
  }

  /* ---------- exports ---------- */
  function asciiTab(measures, tuning, capo = 0, spm = 16) {
    const names = tuning.map((m) => SHARP[m % 12]).reverse(); // high string first
    const lines = names.map((n) => n.padEnd(2) + '|');
    measures.forEach((m) => {
      const cols = Array.from({ length: spm }, () => Array(tuning.length).fill('-'));
      m.forEach((it) => { if (it.kind === 'note') it.notes.forEach((x) => { cols[it.start][tuning.length - 1 - x.s] = String(x.fret); }); });
      for (let r = 0; r < tuning.length; r++) lines[r] += cols.map((c) => c[r].padEnd(3, '-')).join('') + '|';
    });
    return lines.join('\n') + (capo ? `\n(Capo ${capo})` : '');
  }
  function musicXML(measures, tuning, capo, bpm, title) {
    const TYPE = { 16: ['whole', 0], 12: ['half', 1], 8: ['half', 0], 6: ['quarter', 1], 4: ['quarter', 0], 3: ['eighth', 1], 2: ['eighth', 0], 1: ['16th', 0] };
    const STEP = ['C', 'C', 'D', 'D', 'E', 'F', 'F', 'G', 'G', 'A', 'A', 'B'], ALT = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
    const n = tuning.length;
    const noteXml = (it, x, chord, staff) => {
      const [type, dot] = TYPE[it.dur];
      let s = '<note>' + (chord ? '<chord/>' : '');
      if (!x) s += '<rest/>';
      else {
        const m = x.midi;
        s += `<pitch><step>${STEP[m % 12]}</step>${ALT[m % 12] ? '<alter>1</alter>' : ''}<octave>${Math.floor(m / 12) - 1}</octave></pitch>`;
      }
      s += `<duration>${it.dur}</duration>`;
      if (x && it.tieStop) s += '<tie type="stop"/>';
      if (x && it.tieStart) s += '<tie type="start"/>';
      s += `<voice>${staff}</voice><type>${type}</type>${dot ? '<dot/>' : ''}<staff>${staff}</staff>`;
      if (x) {
        s += '<notations>' + (it.tieStop ? '<tied type="stop"/>' : '') + (it.tieStart ? '<tied type="start"/>' : '');
        s += `<technical><string>${n - x.s}</string><fret>${x.fret}</fret></technical></notations>`;
      }
      return s + '</note>';
    };
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">\n<score-partwise version="3.1">';
    xml += `<work><work-title>${(title || 'Guitar Tab').replace(/[<&]/g, '')}</work-title></work><part-list><score-part id="P1"><part-name>Guitar</part-name></score-part></part-list><part id="P1">`;
    measures.forEach((m, i) => {
      xml += `<measure number="${i + 1}">`;
      if (i === 0) {
        xml += '<attributes><divisions>4</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves>';
        xml += '<clef number="1"><sign>G</sign><line>2</line><clef-octave-change>-1</clef-octave-change></clef><clef number="2"><sign>TAB</sign><line>5</line></clef>';
        xml += `<staff-details number="2"><staff-lines>${n}</staff-lines>`;
        tuning.forEach((t, k) => { xml += `<staff-tuning line="${k + 1}"><tuning-step>${STEP[t % 12]}</tuning-step>${ALT[t % 12] ? '<tuning-alter>1</tuning-alter>' : ''}<tuning-octave>${Math.floor(t / 12) - 1}</tuning-octave></staff-tuning>`; });
        if (capo) xml += `<capo>${capo}</capo>`;
        xml += '</staff-details></attributes>';
        xml += `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${bpm}</per-minute></metronome></direction-type><sound tempo="${bpm}"/></direction>`;
      }
      const sorted = m.slice().sort((a, b) => a.start - b.start);
      for (const staff of [1, 2]) {
        if (staff === 2) xml += '<backup><duration>16</duration></backup>';
        sorted.forEach((it) => {
          if (it.kind === 'rest') xml += noteXml(it, null, false, staff);
          else it.notes.slice().sort((a, b) => a.midi - b.midi).forEach((x, k) => { xml += noteXml(it, x, k > 0, staff); });
        });
      }
      xml += '</measure>';
    });
    return xml + '</part></score-partwise>';
  }

  /* ---------- additive "guitar-ish" synth for demo and tests ---------- */
  function synth(list, sr, total) {
    const out = new Float32Array(Math.ceil(total * sr));
    list.forEach((ev) => {
      ev.midis.forEach((m, k) => {
        const f0 = midiToFreq(m), t0 = ev.t + k * (ev.strum || 0), amp = (ev.amp || 0.3) / Math.sqrt(ev.midis.length);
        const dur = ev.dur || 1.2, i0 = Math.floor(t0 * sr), len = Math.min(out.length - i0, Math.floor(dur * sr));
        for (let h = 1; h <= 10; h++) {
          const fh = f0 * h * Math.sqrt(1 + 0.00008 * h * h); if (fh > sr * 0.45) break;
          const a = amp / Math.pow(h, 0.95), dec = (1.6 + 0.5 * h) * (m < 50 ? 0.7 : 1), w = 2 * Math.PI * fh / sr;
          const fade = Math.floor(0.06 * sr);
          for (let i = 0; i < len; i++) out[i0 + i] += a * Math.exp(-i / sr * dec) * Math.sin(w * i) * (len - i < fade ? (len - i) / fade : 1);
        }
      });
    });
    return out;
  }

  return { chordInfo, chordFromAudio, chordShape, nameChord, TUNINGS, noteName, midiToFreq, freqToMidi, mpm, polyDetect, candidates, solve, trans, buildScore, asciiTab, musicXML, synth, magSpectrum };
});
