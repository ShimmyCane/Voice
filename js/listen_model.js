/* Voice — the recogniser behind 👂 Listen: Whisper (OpenAI, Apache 2.0) run by hand on ONNX Runtime, so that we can
   see what a ready-made pipeline hides: how sure it was of every word, where in the sound each word came from, and
   what it writes when it is asked about one small stretch only. No page code; runs in a worker or in Node.
   const m = await createListenModel(ort, { encoder, decoder, vocab, added, config });   // bytes and parsed JSON
   const w = await m.open(samples16k);              one look at up to 30 s of sound (the slow part)
   await w.read({ lang, from, to, prompt })  -> { tokens: [{ text, p, start, end }], lang }   seconds inside the window
   await w.weigh({ lang, from, to, prompt }, texts)  -> how well each text fits that stretch */
const RATE = 16000, HOP = 160, FFT = 400, MELS = 80, FRAMES = 3000, STATES = 1500, STEP = 0.02;

/* ---------- sound -> the 80-band picture Whisper reads ---------- */
const BINS = FFT / 2 + 1;
let COS, SIN, HANN, BANDS;
function tables() {
  COS = new Float32Array(FFT); SIN = new Float32Array(FFT); HANN = new Float32Array(FFT);
  for (let i = 0; i < FFT; i++) { COS[i] = Math.cos(2 * Math.PI * i / FFT); SIN[i] = Math.sin(2 * Math.PI * i / FFT); HANN[i] = 0.5 - 0.5 * COS[i]; }
  const mel = (f) => f < 1000 ? f * 3 / 200 : 15 + Math.log(f / 1000) * 27 / Math.log(6.4), hz = (m) => m < 15 ? m * 200 / 3 : 1000 * Math.exp((m - 15) * Math.log(6.4) / 27);
  const top = mel(8000), at = []; for (let i = 0; i < MELS + 2; i++) at.push(hz(top * i / (MELS + 1)));
  BANDS = [];
  for (let b = 0; b < MELS; b++) {
    const w = [], k = 2 / (at[b + 2] - at[b]); let first = -1;
    for (let i = 0; i < BINS; i++) { const f = i * RATE / FFT, v = Math.max(0, Math.min((f - at[b]) / (at[b + 1] - at[b]), (at[b + 2] - f) / (at[b + 2] - at[b + 1]))) * k; if (v > 0) { if (first < 0) first = i; w.push(v); } }
    BANDS.push([Math.max(0, first), w]);
  }
}
// 400 = 16 x 25: two small steps instead of one big one.
const re1 = new Float32Array(FFT), im1 = new Float32Array(FFT);
function power(x, out) {
  const A = 16, B = 25;
  for (let b = 0; b < B; b++) for (let k = 0; k < A; k++) {
    let r = 0, i = 0; for (let a = 0; a < A; a++) { const v = x[a * B + b], t = (a * k * B) % FFT; r += v * COS[t]; i -= v * SIN[t]; }
    re1[b * A + k] = r; im1[b * A + k] = i;
  }
  for (let k = 0; k < BINS; k++) {
    let r = 0, i = 0; const q = k % A;
    for (let b = 0; b < B; b++) { const t = (b * k) % FFT, c = COS[t], s = SIN[t], p = re1[b * A + q], z = im1[b * A + q]; r += p * c + z * s; i += z * c - p * s; }
    out[k] = r * r + i * i;
  }
}
export function melPicture(x) {
  if (!COS) tables();
  const out = new Float32Array(MELS * FRAMES).fill(-10), buf = new Float32Array(FFT), pw = new Float32Array(BINS), n = Math.min(x.length, RATE * 30);
  let max = -10;
  for (let f = 0; f < FRAMES && f * HOP - FFT / 2 < n; f++) {
    for (let i = 0; i < FFT; i++) { const j = Math.abs(f * HOP - FFT / 2 + i); buf[i] = j < n ? x[j] * HANN[i] : 0; }
    power(buf, pw);
    for (let b = 0; b < MELS; b++) { const [first, w] = BANDS[b]; let s = 0; for (let i = 0; i < w.length; i++) s += w[i] * pw[first + i]; const v = Math.log10(Math.max(s, 1e-10)); out[b * FRAMES + f] = v; if (v > max) max = v; }
  }
  for (let i = 0; i < out.length; i++) out[i] = (Math.max(out[i], max - 8) + 4) / 4;
  return out;
}

/* ---------- tokens ---------- */
function bytesOf() {      // GPT-2's byte alphabet: each printable character in the word list stands for one byte
  const m = new Map(), used = []; let n = 0;
  for (let b = 33; b < 127; b++) used.push(b); for (let b = 161; b < 173; b++) used.push(b); for (let b = 174; b < 256; b++) used.push(b);
  for (const b of used) m.set(String.fromCharCode(b), b);
  for (let b = 0; b < 256; b++) if (!used.includes(b)) m.set(String.fromCharCode(256 + n++), b);
  return m;
}

export async function createListenModel(ort, files, options) {
  const opt = Object.assign({ executionProviders: ['wasm'], graphOptimizationLevel: 'all' }, options || {});
  const enc = await ort.InferenceSession.create(files.encoder, opt), dec = await ort.InferenceSession.create(files.decoder, opt);
  const cfg = files.config, words = [], alphabet = bytesOf(), sp = files.added;
  for (const k in files.vocab) words[files.vocab[k]] = k;
  const EOT = cfg.eos_token_id, SOT = sp['<|startoftranscript|>'], PREV = sp['<|startofprev|>'], TASK = sp['<|transcribe|>'], NOTIME = sp['<|notimestamps|>'];
  const layers = 1 + Math.max(...dec.inputNames.map((n) => +(n.match(/past_key_values\.(\d+)/) || [0, 0])[1]));
  const never = new Uint8Array(sp['<|30.00|>'] || 51865); cfg.suppress_tokens.forEach((t) => { never[t] = 1; }); for (let t = EOT + 1; t < never.length; t++) never[t] = 1;
  const T = ort.Tensor, i64 = (a, d) => new T('int64', BigInt64Array.from(a, BigInt), d);
  let heads = 0, dim = 0;

  function text(ids) { const b = []; for (const id of ids) if (id < EOT) for (const c of words[id]) b.push(alphabet.get(c)); return new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(b)); }

  function encode(s) {      // longest known piece first: good enough for the short hints we write ourselves
    const back = new Map([...alphabet].map(([c, b]) => [b, c])), c = Array.from(new TextEncoder().encode(s), (b) => back.get(b)).join(''), ids = [];
    for (let i = 0; i < c.length;) { let n = Math.min(20, c.length - i); while (n > 1 && !(c.substr(i, n) in files.vocab)) n--; ids.push(files.vocab[c.substr(i, n)]); i += n; }
    return ids;
  }

  async function open(samples) {
    const { last_hidden_state: h } = await enc.run({ input_features: new T('float32', melPicture(samples), [1, MELS, FRAMES]) });
    dim = h.dims[2]; heads = dim / 64;
    const secs = Math.min(30, samples.length / RATE);

    // Run the decoder over some tokens; `past` is what it remembers. Returns logits and where it looked (frames).
    function runner(from, to) {
      const tail = to - from < STATES ? 50 : 0, n = to - from + tail, part = new Float32Array(n * dim);      // a second of silence after a cut-out piece, or it never says "the end"
      part.set(h.data.subarray(from * dim, to * dim)); if (tail) part.set(h.data.subarray((STATES - tail) * dim), (to - from) * dim);
      const view = new T('float32', part, [1, n, dim]);
      let past = null; const kept = {};
      return async (ids) => {
        const feed = { input_ids: i64(ids, [1, ids.length]), encoder_hidden_states: view, use_cache_branch: new T('bool', [!!past], [1]) };
        for (let l = 0; l < layers; l++) for (const side of ['decoder', 'encoder']) for (const kv of ['key', 'value']) { const k = `${l}.${side}.${kv}`; feed['past_key_values.' + k] = past ? (side === 'encoder' ? kept[k] : past[k]) : new T('float32', new Float32Array(0), [1, heads, 0, 64]); }
        const r = await dec.run(feed), first = !past; past = {};
        for (let l = 0; l < layers; l++) for (const kv of ['key', 'value']) { past[`${l}.decoder.${kv}`] = r[`present.${l}.decoder.${kv}`]; if (first) kept[`${l}.encoder.${kv}`] = r[`present.${l}.encoder.${kv}`]; }
        const look = ids.map((_, q) => { const row = new Float32Array(n); for (const [l, hd] of cfg.alignment_heads) { const a = r['cross_attentions.' + l], o = (hd * ids.length + q) * n; for (let i = 0; i < n; i++) row[i] += a.data[o + i]; } return row; });
        return { logits: r.logits.data, size: r.logits.dims[2], look };
      };
    }
    function soft(logits, o, size) { let m = -1e9, s = 0; for (let i = 0; i < size; i++) if (logits[o + i] > m) m = logits[o + i]; const p = new Float32Array(size); for (let i = 0; i < size; i++) { p[i] = Math.exp(logits[o + i] - m); s += p[i]; } for (let i = 0; i < size; i++) p[i] /= s; return p; }

    async function language(among) {
      const run = runner(0, STATES), r = await run([SOT]), p = soft(r.logits, 0, r.size), out = {}; let s = 0;
      (among || Object.keys(cfg.lang_to_id).map((k) => k.slice(2, -2))).forEach((l) => { const id = cfg.lang_to_id[`<|${l}|>`]; if (id) { out[l] = p[id]; s += p[id]; } });
      for (const l in out) out[l] /= s; return out;
    }

    async function read(o) {
      const from = Math.max(0, Math.floor((o.from || 0) / STEP)), to = Math.min(STATES, Math.ceil((o.to || secs) / STEP));
      const lang = cfg.lang_to_id[`<|${o.lang}|>`], head = [...(o.prompt && o.prompt.length ? [PREV, ...o.prompt] : []), SOT, lang, TASK, NOTIME];
      let stuck = false; const run = runner(from, to), ids = [], ps = [], looks = [], max = o.max || Math.min(200, 12 + Math.ceil((to - from) * STEP * 9));
      let r = await run(head), at = (head.length - 1) * r.size; looks.push(r.look[head.length - 1]);
      while (ids.length < max) {
        const p = soft(r.logits, at, r.size); let best = -1;
        for (let i = 0; i < r.size; i++) if (!never[i] && !(ids.length === 0 && (i === 220 || i === EOT)) && (best < 0 || p[i] > p[best])) best = i;
        if (best === EOT) break;
        ids.push(best); ps.push(p[best]);
        const round = loops(ids); if (round) { stuck = true; ids.length -= round[0] * (round[1] - 1); ps.length = looks.length = ids.length; break; }      // keep one round
        r = await run([best]); at = 0; looks.push(r.look[0]);
      }
      return { tokens: glue(ids, ps, times(looks, ids.length, from, to)), from: from * STEP, to: to * STEP, lang: o.lang, cut: stuck || ids.length >= max };
    }
    // How well does each of these texts fit this stretch of sound? Log-probabilities: 0 is certain, lower is worse.
    async function weigh(o, texts) {
      const from = Math.max(0, Math.floor((o.from || 0) / STEP)), to = Math.min(STATES, Math.ceil((o.to || secs) / STEP)), out = [];
      const head = [...(o.prompt && o.prompt.length ? [PREV, ...o.prompt] : []), SOT, cfg.lang_to_id[`<|${o.lang}|>`], TASK, NOTIME];
      for (const t of texts) {
        const ids = encode(t), r = await runner(from, to)([...head, ...ids]); let fit = 0;
        ids.forEach((id, i) => { fit += Math.log(soft(r.logits, (head.length - 1 + i) * r.size, r.size)[id] + 1e-9); });
        out.push(fit);
      }
      return out;
    }
    return { read, weigh, language, seconds: secs };
  }

  // The recogniser sometimes gets stuck saying one thing for ever.
  function loops(ids) { for (let n = 1; n <= 6; n++) { const need = n < 3 ? 8 : 4; if (ids.length < n * need) continue; let same = true; for (let i = 1; same && i < n * need; i++) if (i >= n && ids[ids.length - 1 - i] !== ids[ids.length - 1 - (i % n)]) same = false; if (same) return [n, need]; } return null; }

  // Where each token came from: the cheapest path through the attention picture, in order (dynamic time warping).
  function times(looks, n, from, to) {
    const m = looks[0].length; if (!n) return [];
    const cost = looks.slice(0, n + 1).map((row) => { const s = new Float32Array(m), w = []; for (let i = 0; i < m; i++) { w.length = 0; for (let j = Math.max(0, i - 3); j <= Math.min(m - 1, i + 3); j++) w.push(row[j]); w.sort((a, b) => a - b); s[i] = w[w.length >> 1]; } return s; });
    for (const c of cost) { let a = 0, b = 0; for (let i = 0; i < m; i++) a += c[i]; a /= m; for (let i = 0; i < m; i++) b += (c[i] - a) ** 2; b = Math.sqrt(b / m) || 1; for (let i = 0; i < m; i++) c[i] = -(c[i] - a) / b; }
    const N = cost.length, D = new Float64Array(N * m), B = new Uint8Array(N * m);
    for (let q = 0; q < N; q++) for (let i = 0; i < m; i++) {
      let b = q || i ? 1e18 : 0, k = 0;
      if (q && i && D[(q - 1) * m + i - 1] < b) { b = D[(q - 1) * m + i - 1]; k = 0; }
      if (q && D[(q - 1) * m + i] < b) { b = D[(q - 1) * m + i]; k = 1; }
      if (i && D[q * m + i - 1] < b) { b = D[q * m + i - 1]; k = 2; }
      D[q * m + i] = b + cost[q][i]; B[q * m + i] = k;
    }
    const start = new Int32Array(n + 1).fill(m); let q = N - 1, i = m - 1;
    while (q > 0 || i > 0) { start[q] = i; const k = B[q * m + i]; if (k !== 2) q--; if (k !== 1) i--; if (q < 0) q = 0; if (i < 0) i = 0; }
    start[0] = 0;
    // Row q looks at the sound of the token that comes after it, so token t runs from start[t] to start[t + 1].
    return Array.from({ length: n }, (_, t) => [Math.min(to, from + start[t]) * STEP, Math.min(to, from + start[t + 1]) * STEP]);
  }
  function glue(ids, ps, at) {      // a Chinese character can be split over two or three tokens
    const out = []; let hold = [];
    ids.forEach((id, i) => { hold.push(i); const s = text(hold.map((j) => ids[j])); if (s.includes('\ufffd') && i < ids.length - 1) return; const g = hold.map((j) => ps[j]); out.push({ text: s.replace(/\ufffd/g, ''), p: Math.exp(g.reduce((a, b) => a + Math.log(b + 1e-9), 0) / g.length), start: at[hold[0]][0], end: at[i][1] }); hold = []; });
    return out;
  }
  return { open, text, encode };
}
