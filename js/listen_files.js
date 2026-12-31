/* Voice — what 👂 Listen downloads, once: the recogniser (Whisper base, Apache 2.0, 77 MB) and its engine (ONNX Runtime, MIT, 15 MB).
   Used by the page's worker (js/listen_worker.js, keeps them in Cache Storage) and by tools/listen.mjs (keeps them in .models/). */
const REPO = 'onnx-community/whisper-base_timestamped', REV = '608c49e61301901684bc36cac8f74b95ff6b5a8e', ORT = '1.31.1';
const hf = (f) => [`https://huggingface.co/${REPO}/resolve/${REV}/${f}`];
const WASM = 'ort-wasm-simd-threaded.wasm';
export const NAME = 'whisper-base (q8)';
export const FILES = {      // name: [bytes, where from]
  engine: [14848852, [`https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT}/dist/${WASM}`, `https://unpkg.com/onnxruntime-web@${ORT}/dist/${WASM}`]],
  encoder: [23159167, hf('onnx/encoder_model_quantized.onnx')], decoder: [53712708, hf('onnx/decoder_model_merged_quantized.onnx')],
  vocab: [1036584, hf('vocab.json')], added: [34604, hf('added_tokens.json')], config: [2243, hf('config.json')], generation: [3832, hf('generation_config.json')]
};
export const TOTAL = Object.values(FILES).reduce((n, f) => n + f[0], 0);
// Turn the bytes into what createListenModel() wants.
export function unpack(b) {
  const json = (x) => JSON.parse(new TextDecoder().decode(x));
  return { encoder: b.encoder, decoder: b.decoder, vocab: json(b.vocab), added: json(b.added), config: Object.assign(json(b.config), json(b.generation)) };
}
// Get one file: try each address, report progress, and refuse a file that is not the size we expect.
export async function download(name, onBytes) {
  const [size, from] = FILES[name]; let why = '';
  for (const url of from) {
    let got = 0;
    try {
      const res = await fetch(url); if (!res.ok) throw new Error('HTTP ' + res.status);
      const out = new Uint8Array(size), r = res.body.getReader();
      for (;;) { const { done, value } = await r.read(); if (done) break; if (got + value.length > size) throw new Error('unexpected size'); out.set(value, got); got += value.length; if (onBytes) onBytes(value.length); }
      if (got !== size) throw new Error('the download stopped early');
      return out;
    } catch (e) { why = (e && e.message) || String(e); if (onBytes) onBytes(-got); }
  }
  throw new Error('Could not get "' + name + '" (' + why + ')');
}
