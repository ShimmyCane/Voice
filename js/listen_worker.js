/* Voice — 👂 Listen, off the page's main thread. The sound comes in, the context goes out; nothing is sent anywhere.
   In:   {type:'have', id}                                              are the files already on this device?
         {type:'listen', id, samples, rate, lang, target, usual}
   Out:  {type:'step', id, stage:'download', got, all} or {stage:'read', part, parts}
         {type:'done', id, have} or {type:'done', id, context, noWords}  {type:'error', id, message} */
const tag = self.location.search, lib = (f) => import(new URL(f + tag, self.location.href).href), STORE = 'voice-listen-1';
let ready = null, model = null;
const parts = () => ready = ready || Promise.all([lib('./listen_model.js'), lib('./listen_files.js'), lib('./fx.js'), lib('./listen.js')]);

async function store() { try { return await caches.open(STORE); } catch (e) { return null; } }
const key = (F, name) => F.FILES[name][1][0];
async function load(F, M, say) {
  const box = await store(), b = {}; let got = 0;
  for (const name in F.FILES) {
    const hit = box && await box.match(key(F, name));
    if (hit) { b[name] = new Uint8Array(await hit.arrayBuffer()); if (b[name].length === F.FILES[name][0]) { got += b[name].length; continue; } }
    b[name] = await F.download(name, (n) => { got += n; say({ stage: 'download', got, all: F.TOTAL }); });
    if (box) try { await box.put(key(F, name), new Response(b[name])); } catch (e) { /* storage full: it still works now */ }
  }
  say({ stage: 'start' });
  const ort = await import(new URL('../lib/ort.wasm.min.mjs' + tag, self.location.href).href);
  ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false; ort.env.logLevel = 'error'; ort.env.wasm.wasmBinary = b.engine;
  ort.env.wasm.wasmPaths = { mjs: new URL('../lib/ort-wasm-simd-threaded.mjs' + tag, self.location.href).href };
  return M.createListenModel(ort, F.unpack(b));
}
async function handle(m) {
  const [M, F] = await parts(), L = self.VoiceListen, say = (x) => self.postMessage({ type: 'step', id: m.id, ...x });
  if (m.type === 'have') { const box = await store(); let n = 0; for (const f in F.FILES) if (box && await box.match(key(F, f))) n++; return { have: n === Object.keys(F.FILES).length, bytes: F.TOTAL }; }
  let noWords = '';
  if (!model) try { model = await load(F, M, say); } catch (e) { noWords = (e && e.message) || String(e); }
  const context = await L.listen(m.samples, m.rate, { lang: m.lang, target: m.target, usual: m.usual, model, modelName: F.NAME, onStep: (part, of) => say({ stage: 'read', part, parts: of }) });
  return { context, noWords };
}
let line = Promise.resolve();      // one at a time
self.onmessage = (e) => { const m = e.data; line = line.then(async () => { try { self.postMessage({ type: 'done', id: m.id, ...await handle(m) }); } catch (err) { self.postMessage({ type: 'error', id: m.id, message: (err && err.message) || String(err) }); } }); };
