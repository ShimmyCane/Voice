/* Voice — character effects on a finished voice recording. Plain arithmetic on samples, no page code.
   VoiceFx.apply(samples, rate, fx) -> { audio, speech }   speech = seconds before any echo tail
   Pitch, voice size, melody, growl and shiver come from one method (PSOLA): cut the voice into single vocal-cord
   pulses and lay them out again. Closer together = higher pitch; each pulse squeezed or stretched = smaller or bigger body. */
(function (root) {
  'use strict';
  //          key       min  max  neutral
  var SPEC = { pitch: [-12, 12, 0], size: [-100, 100, 0], melody: [0, 200, 100], growl: [0, 100, 0], shiver: [0, 100, 0],
    whisper: [0, 100, 0], robot: [0, 100, 0], radio: [0, 100, 0], echo: [0, 100, 0] };
  function neutral() { var o = {}; for (var k in SPEC) o[k] = SPEC[k][2]; return o; }
  function clean(fx) {
    var o = neutral();
    for (var k in SPEC) { var v = Number(fx && fx[k]); if (fx && fx[k] != null && isFinite(v)) o[k] = Math.max(SPEC[k][0], Math.min(SPEC[k][1], v)); }
    return o;
  }
  function isNeutral(fx) { for (var k in SPEC) if (fx[k] !== SPEC[k][2]) return false; return true; }
  function rng(seed) { return function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }  // same input, same sound
  function rms(x) { var s = 0; for (var i = 0; i < x.length; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, x.length)); }

  /* ---- pitch tracking: one value every 5 ms, 0 where there is no pitch ---- */
  var seen = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  function track(x, sr) {
    if (seen && seen.has(x)) return seen.get(x);
    var D = Math.max(1, Math.round(sr / 8000)), r = sr / D, n = Math.floor(x.length / D), y = new Float32Array(n);
    for (var i = 0; i < n; i++) { var s = 0; for (var j = 0; j < D; j++) s += x[i * D + j]; y[i] = s / D; }
    var hop = r * 0.005, win = Math.round(r * 0.03), lo = Math.floor(r / 420), hi = Math.ceil(r / 65), frames = Math.floor(x.length / (sr * 0.005)) + 1;
    var f0 = new Float32Array(frames), voiced = [], c = new Float32Array(hi + 2);
    for (var f = 0; f < frames; f++) {
      var a = Math.round(f * hop - win / 2 - hi / 2), e0 = 0, k;
      if (a < 0 || a + win + hi + 1 >= n) continue;
      for (k = 0; k < win; k++) e0 += y[a + k] * y[a + k];
      if (e0 / win < 2e-5) continue;
      var e1 = 0, best = 0;
      for (k = 0; k < win; k++) e1 += y[a + lo + k] * y[a + lo + k];
      for (var lag = lo; lag <= hi; lag++) {
        var d = 0; for (k = 0; k < win; k++) d += y[a + k] * y[a + lag + k];
        c[lag] = d / Math.sqrt(e0 * e1 + 1e-12); if (c[lag] > best) best = c[lag];
        e1 += y[a + lag + win] * y[a + lag + win] - y[a + lag] * y[a + lag];
      }
      if (best < 0.55) continue;
      // the shortest period that is nearly as good as the best one (avoids falling an octave)
      for (lag = lo + 1; lag < hi; lag++) if (c[lag] >= best * 0.9 && c[lag] >= c[lag - 1] && c[lag] >= c[lag + 1]) break;
      var den = c[lag - 1] - 2 * c[lag] + c[lag + 1], off = lag < hi && den < 0 ? 0.5 * (c[lag - 1] - c[lag + 1]) / den : 0;
      f0[f] = r / (lag + off); voiced.push(f0[f]);
    }
    voiced.sort(function (p, q) { return p - q; });
    var med = voiced.length ? voiced[voiced.length >> 1] : 0;
    for (f = 1; f < frames - 1; f++) if (f0[f] && !f0[f - 1] && !f0[f + 1]) f0[f] = 0;      // lone frames are mistakes
    var out = { f0: f0, median: med, marks: marks(x, sr, f0) };
    if (seen) seen.set(x, out);
    return out;
  }
  // One mark per vocal-cord pulse in the voiced parts.
  function marks(x, sr, f0) {
    var out = [], hop = sr * 0.005, t = 0, n = x.length, pos = 0, neg = 0, i;
    for (i = 0; i < n; i++) { if (x[i] > pos) pos = x[i]; if (-x[i] > neg) neg = -x[i]; }
    var sign = pos >= neg ? 1 : -1, last = false;
    while (t < n) {
      var f = f0[Math.min(f0.length - 1, Math.round(t / hop))];
      if (!f) { t += hop; last = false; continue; }
      var P = sr / f, from = Math.round(last ? t - P * 0.2 : t), to = Math.round(last ? t + P * 0.2 : t + P), bi = from, bv = -9;
      for (i = Math.max(0, from); i <= to && i < n; i++) if (x[i] * sign > bv) { bv = x[i] * sign; bi = i; }
      out.push([bi, P]); t = bi + P; last = true;
    }
    return out;
  }

  function reshape(x, sr, fx) {
    var tr = track(x, sr), m = tr.marks, n = x.length, out = new Float32Array(n), hop = sr * 0.005, rand = rng(7);
    var ratio = Math.pow(2, fx.pitch / 12), s = Math.pow(2, -fx.size / 100 * 0.6), range = fx.melody / 100 * (1 - fx.robot / 100), g = fx.growl / 100, sh = fx.shiver / 100;
    var t = 0, mi = 0, odd = 0;
    function lay(center, src, half, gain) {      // add one windowed piece, read at speed s
      var h = Math.floor(half), a = Math.round(center);
      for (var k = -h; k <= h; k++) {
        var o = a + k; if (o < 0 || o >= n) continue;
        var p = src + k * s, i0 = Math.floor(p); if (i0 < 0 || i0 + 1 >= n) continue;
        out[o] += gain * (0.5 + 0.5 * Math.cos(Math.PI * k / half)) * (x[i0] + (x[i0 + 1] - x[i0]) * (p - i0));
      }
    }
    while (t < n) {
      var f = tr.f0[Math.min(tr.f0.length - 1, Math.round(t / hop))];
      if (!f || !m.length) { lay(t, t, hop, 1); t += hop; continue; }
      while (mi + 1 < m.length && Math.abs(m[mi + 1][0] - t) <= Math.abs(m[mi][0] - t)) mi++;
      var want = tr.median * Math.pow(f / tr.median, range) * ratio * Math.pow(2, sh * 1.6 * Math.sin(2 * Math.PI * 6 * t / sr) / 12);
      var step = sr / Math.max(35, Math.min(900, want)) * (1 + g * 0.16 * (rand() - 0.5));
      var half = Math.min(m[mi][1] / s, sr / 45);
      lay(t, m[mi][0], half, Math.min(1.6, Math.sqrt(step / half)) * (odd ? 1 - 0.65 * g : 1));
      odd ^= 1; t += step;
    }
    return out;
  }

  /* ---- whisper: keep the mouth's shape (linear prediction), replace the vocal cords with breath ---- */
  function whisper(x, sr) {
    var N = Math.round(sr * 0.03), H = N >> 1, L = 24, out = new Float32Array(x.length), rand = rng(11), w = new Float32Array(N), i, k;
    for (i = 0; i < N; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
    var fr = new Float32Array(N), r = new Float64Array(L + 1), y = new Float64Array(N);
    for (var a = 0; a + N <= x.length; a += H) {
      for (i = 0; i < N; i++) fr[i] = (x[a + i] - 0.9 * (a + i ? x[a + i - 1] : 0)) * w[i];
      for (k = 0; k <= L; k++) { r[k] = 0; for (i = k; i < N; i++) r[k] += fr[i] * fr[i - k]; }
      if (r[0] < 1e-6) continue;
      var E = r[0] * 1.0001, c = new Float64Array(L + 1); c[0] = 1;
      for (k = 1; k <= L; k++) {
        var q = r[k]; for (i = 1; i < k; i++) q += c[i] * r[k - i];
        q = -q / E; var c2 = c.slice(); for (i = 1; i < k; i++) c2[i] = c[i] + q * c[k - i]; c2[k] = q; c = c2; E *= 1 - q * q;
      }
      var gain = Math.sqrt(Math.max(0, E) / N * 3) * 1.6;
      for (i = 0; i < N; i++) { var v = gain * (rand() * 2 - 1); for (k = 1; k <= L && k <= i; k++) v -= c[k] * y[i - k]; y[i] = v; out[a + i] += v * w[i]; }
    }
    return out;
  }

  function biquad(x, sr, type, f, Q) {
    var w = 2 * Math.PI * f / sr, cs = Math.cos(w), al = Math.sin(w) / (2 * Q), b0, b1, a0 = 1 + al, a1 = -2 * cs, a2 = 1 - al;
    if (type === 'low') { b1 = 1 - cs; b0 = b1 / 2; } else { b1 = -(1 + cs); b0 = -b1 / 2; }
    var out = new Float32Array(x.length), x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (var i = 0; i < x.length; i++) { var y = (b0 * x[i] + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = y; out[i] = y; }
    return out;
  }
  function mix(a, b, amt) { var o = new Float32Array(a.length); for (var i = 0; i < o.length; i++) o[i] = a[i] * (1 - amt) + b[i] * amt; return o; }
  function level(x, want) { var r = rms(x); if (r > 1e-6) { var g = want / r; for (var i = 0; i < x.length; i++) x[i] *= g; } return x; }

  function apply(x, sr, fx) {
    fx = clean(fx);
    var speech = x.length / sr;
    if (isNeutral(fx)) return { audio: x, speech: speech };
    var loud = rms(x), y = x, i, a, d;
    if (fx.pitch || fx.size || fx.melody !== 100 || fx.growl || fx.shiver || fx.robot) y = level(reshape(x, sr, fx), loud);
    if (fx.growl) { a = fx.growl / 100; d = new Float32Array(y.length); for (i = 0; i < d.length; i++) d[i] = Math.tanh(y[i] * (1 + 5 * a)) * (1 - 0.35 * a * (0.5 + 0.5 * Math.sin(2 * Math.PI * 31 * i / sr))); y = level(d, loud); }
    if (fx.whisper) y = level(mix(y, level(whisper(y, sr), loud), fx.whisper / 100), loud * (1 - 0.3 * fx.whisper / 100));
    if (fx.robot) {
      a = fx.robot / 100; d = new Float32Array(y.length); var cd = Math.round(sr * 0.008);
      for (i = 0; i < d.length; i++) d[i] = y[i] * (1 - 0.6 * a + 0.6 * a * Math.sin(2 * Math.PI * 70 * i / sr) * 1.4) + (i >= cd ? 0.55 * a * d[i - cd] : 0);
      y = level(d, loud);
    }
    if (fx.radio) {
      a = fx.radio / 100; var rand = rng(5);
      d = biquad(biquad(biquad(y, sr, 'high', 450, 0.8), sr, 'high', 450, 0.8), sr, 'low', 2600, 0.9);
      for (i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * 9) * 0.3 + (rand() - 0.5) * 0.012 + (rand() < 0.0004 ? (rand() - 0.5) * 0.4 : 0);
      y = mix(y, level(d, loud), a);
    }
    if (fx.echo) {
      a = fx.echo / 100; var tail = Math.round(sr * (0.5 + 1.3 * a)), n = y.length + tail, wet = new Float32Array(n);
      [0.0297, 0.0371, 0.0411, 0.0437].forEach(function (sec) {      // a small cave: four rooms' worth of bounces
        var D = Math.round(sec * sr), b = new Float32Array(n), fb = 0.62 + 0.24 * a, lp = 0;
        for (var j = 0; j < n; j++) { lp = j >= D ? lp * 0.35 + b[j - D] * 0.65 : 0; b[j] = (j < y.length ? y[j] : 0) + lp * fb; wet[j] += b[j] * 0.25; }
      });
      var R = Math.round(sr * 0.21); for (i = n - 1; i >= R; i--) wet[i] += wet[i - R] * 0.5;
      d = new Float32Array(n);
      for (i = 0; i < n; i++) d[i] = ((i < y.length ? y[i] : 0) + wet[i] * 0.55 * a) * (i > n - tail / 2 ? (n - i) / (tail / 2) : 1);
      y = d;
    }
    var peak = 0; for (i = 0; i < y.length; i++) { if (y[i] !== y[i]) y[i] = 0; if (Math.abs(y[i]) > peak) peak = Math.abs(y[i]); }
    if (peak > 0.97) { if (y === x) y = x.slice(); for (i = 0; i < y.length; i++) y[i] *= 0.97 / peak; }
    return { audio: y, speech: speech };
  }

  root.VoiceFx = { SPEC: SPEC, neutral: neutral, clean: clean, apply: apply, track: track };
})(typeof window !== 'undefined' ? window : globalThis);
