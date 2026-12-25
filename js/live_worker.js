/* Voice — the voice maker. Runs off the page's main thread so the page stays responsive.
   In:   {type:'sounds', id, text, english}                    text -> speech sounds (IPA). Needs no download.
         {type:'load', id, device}                             get the voice model (once)
         {type:'speak', id, sounds, base or style (256 numbers), melody, amount, speed}
   Out:  {type:'progress', loaded, total, file}  {type:'done', id, ...}  {type:'error', id, message}
   A Kokoro voice is 256 numbers: the first 128 set the tone of the voice, the last 128 its rhythm and melody.
   "Borrow a melody" mixes only the second half with another voice's, so the speaker stays the same person. */
import { KokoroTTS } from '../lib/kokoro.web.js';

const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';
const PACKS = ['https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/voices/', `https://huggingface.co/${MODEL}/resolve/main/voices/`];
const TONE = 128, STYLE = 256, MAX = 480;
let tts = null, device = '';

// kokoro-js keeps its text-to-sounds step private; a stand-in "tokenizer" hands us its result instead.
let heard = '';
const reader = new KokoroTTS(null, (sounds) => { heard = sounds; return { input_ids: null }; });
reader.generate_from_ids = async () => null;
async function toSounds(text, english) {
  heard = '';
  await reader.generate(text, { voice: english === 'b' ? 'bf_emma' : 'af_heart' });
  return heard;
}

const packs = new Map();
async function pack(name) {
  if (packs.has(name)) return packs.get(name);
  if (!/^[a-z]{2}_[a-z]+$/.test(name)) throw new Error('Unknown voice: ' + name);
  let store = null, buf = null, why = '';
  try { store = await caches.open('voice-packs'); } catch (e) { /* no storage */ }
  for (const root of PACKS) {
    const url = root + name + '.bin';
    try {
      let res = store && await store.match(url);
      if (!res) {
        res = await fetch(url);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        if (store) try { await store.put(url, res.clone()); } catch (e) { /* storage full */ }
      }
      buf = await res.arrayBuffer(); break;
    } catch (e) { why = e.message; }
  }
  if (!buf) throw new Error('Could not get the voice "' + name + '" (' + why + ')');
  const v = new Float32Array(buf); packs.set(name, v); return v;
}

// The model takes about 500 sounds at once: split longer text at a sentence end, else a comma, else a space.
function pieces(s) {
  const out = [];
  while (s.length > MAX) {
    const head = s.slice(0, MAX), at = [/^[\s\S]*[.!?…]["”)]*\s/, /^[\s\S]*[,;:—]["”)]*\s/, /^[\s\S]*\s/].map((r) => head.match(r)).find((m) => m && m[0].length > 60);
    const n = at ? at[0].length : MAX;
    out.push(s.slice(0, n).trim()); s = s.slice(n);
  }
  if (s.trim()) out.push(s.trim());
  return out;
}

async function speak(m) {
  if (!tts) throw new Error('The voice maker is not loaded yet.');
  const base = m.style || await pack(m.base), amount = m.melody ? Math.max(0, Math.min(1, m.amount || 0)) : 0, other = amount ? await pack(m.melody) : null;
  const parts = [];
  for (const s of pieces(m.sounds)) {
    const { input_ids } = tts.tokenizer(s, { truncation: true });
    const n = Math.max(input_ids.dims.at(-1) - 2, 0), row = (v) => STYLE * Math.min(n, v.length / STYLE - 1), at = row(base), style = base.slice(at, at + STYLE);
    if (other) for (let i = TONE; i < STYLE; i++) style[i] += (other[row(other) + i] - style[i]) * amount;
    const T = input_ids.constructor;
    const { waveform } = await tts.model({ input_ids, style: new T('float32', style, [1, STYLE]), speed: new T('float32', [m.speed || 1], [1]) });
    parts.push(waveform.data);
  }
  if (!parts.length) throw new Error('There is nothing to say.');
  const audio = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0; for (const p of parts) { audio.set(p, o); o += p.length; }
  return audio;
}

async function handle(m) {
  if (m.type === 'sounds') return { sounds: await toSounds(m.text, m.english) };
  if (m.type === 'load') {
    if (!tts || device !== m.device) {
      tts = null;
      tts = await KokoroTTS.from_pretrained(MODEL, {
        dtype: m.device === 'webgpu' ? 'fp32' : 'q8', device: m.device,
        progress_callback: (p) => { if (p.status === 'progress' && p.total) self.postMessage({ type: 'progress', file: p.file, loaded: p.loaded, total: p.total }); }
      });
      device = m.device;
    }
    return {};
  }
  return { audio: await speak(m), rate: 24000 };
}
// One job at a time: the reader above holds a single result, and the model cannot run twice at once.
let line = Promise.resolve();
self.onmessage = (e) => {
  const m = e.data;
  line = line.then(async () => {
    try { const r = await handle(m); self.postMessage({ type: 'done', id: m.id, ...r }, r.audio ? [r.audio.buffer] : []); }
    catch (err) { self.postMessage({ type: 'error', id: m.id, message: (err && err.message) || String(err) }); }
  });
};
