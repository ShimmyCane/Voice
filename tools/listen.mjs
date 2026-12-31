#!/usr/bin/env node
/* Voice — 👂 Listen from the command line: a recording in, how it was said out. The same rules as the page (js/listen.js).
   Needs Node 20 or newer and nothing else: no npm install. WAV files work as they are; other sounds (mp3, m4a) need ffmpeg.
   The first run downloads the recogniser (93 MB, exact versions in js/listen_files.js) into .models/. Nothing is uploaded.

     node tools/listen.mjs recording.wav
     node tools/listen.mjs recording.wav --lang zh
     node tools/listen.mjs recording.wav --read "I went to the market."     what they were meant to read
     node tools/listen.mjs recording.wav --read-file text.txt               the same, from a text file
     node tools/listen.mjs recording.wav --story lion_mouse                 the same, from stories/
     node tools/listen.mjs recording.wav --json                             the context as JSON instead of text
     node tools/listen.mjs recording.wav --out lesson1                      writes lesson1.json and lesson1.txt
     node tools/listen.mjs recording.wav --before old.json                  compare with an earlier context of the same learner */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), MODELS = path.join(ROOT, '.models'), at = (...p) => path.join(ROOT, ...p);
const fail = (m) => { console.error(m); process.exit(1); };
const opt = { lang: '' }, take = ['lang', 'read', 'read-file', 'story', 'out', 'before'], args = process.argv.slice(2); let file = '';
for (let i = 0; i < args.length; i++) { const k = args[i].replace(/^--/, ''); if (args[i] === '--json') opt.json = true; else if (args[i].startsWith('--') && take.includes(k)) { if (args[i + 1] == null) fail('Missing value after ' + args[i]); opt[k] = args[++i]; } else if (args[i].startsWith('--')) fail('Unknown option ' + args[i]); else file = args[i]; }
if (!file) fail('Usage: node tools/listen.mjs recording.wav [--lang en] [--read "text"] [--story id] [--json] [--out name] [--before old.json]');
if (!fs.existsSync(file)) fail('No such file: ' + file);

// The page's scripts are plain scripts; run them as they are, in this process.
for (const f of ['fx.js', 'listen.js']) vm.runInThisContext(fs.readFileSync(at('js', f), 'utf8'), { filename: f });
const L = globalThis.VoiceListen, load = (f) => import(pathToFileURL(at(f)).href);
// They are ES modules in a repo without a package.json; Node 20 needs the .mjs name for that, so hand it the text instead.
const asModule = async (f) => import('data:text/javascript;base64,' + fs.readFileSync(at(f)).toString('base64'));

let target = opt.read || '';
if (opt['read-file']) target = fs.readFileSync(opt['read-file'], 'utf8');
if (opt.story) {
  const f = at('stories', path.basename(opt.story) + '.js'); if (!fs.existsSync(f)) fail('No such story: ' + opt.story);
  const box = { window: {} }; vm.runInNewContext(fs.readFileSync(f, 'utf8'), box); const s = box.window.VOICE_STORIES[0];
  target = s.script ? s.script.map((l) => l.text).join(' ') : s.paragraphs.join(' '); opt.lang = opt.lang || s.lang.slice(0, 2);
}
const lang = opt.lang || 'en'; if (!L.NAMES[lang]) fail('Languages: ' + Object.keys(L.NAMES).join(' '));

let sound = L.readWav(new Uint8Array(fs.readFileSync(file)));
if (!sound) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
  if (r.error || r.status) fail(r.error ? 'Only WAV files work without ffmpeg. Install ffmpeg, or save the recording as WAV.' : 'ffmpeg could not read it: ' + r.stderr);
  sound = { samples: new Float32Array(new Uint8Array(r.stdout).buffer), rate: 16000 };
}

const { createListenModel } = await asModule('js/listen_model.js'), F = await asModule('js/listen_files.js');
fs.mkdirSync(MODELS, { recursive: true });
const b = {}; let got = 0;
for (const name in F.FILES) {
  const p = path.join(MODELS, F.FILES[name][1][0].split('/').pop());
  if (fs.existsSync(p) && fs.statSync(p).size === F.FILES[name][0]) b[name] = new Uint8Array(fs.readFileSync(p));
  else {
    try { b[name] = await F.download(name, (n) => { got += n; if (process.stderr.isTTY) process.stderr.write(`\rGetting the recogniser (first time only): ${Math.round(got / 1e6)} MB `); }); } catch (e) { fail('\n' + e.message + '\nThe first run needs the internet.'); }
    fs.writeFileSync(p + '.part', b[name]); fs.renameSync(p + '.part', p);
  }
}
const ort = await load('lib/ort.wasm.min.mjs');
ort.env.wasm.numThreads = 1; ort.env.logLevel = 'error'; ort.env.wasm.wasmBinary = b.engine; ort.env.wasm.wasmPaths = { mjs: pathToFileURL(at('lib/ort-wasm-simd-threaded.mjs')).href };
const model = await createListenModel(ort, F.unpack(b)), before = opt.before ? JSON.parse(fs.readFileSync(opt.before, 'utf8')).measures : null;
const c = await L.listen(sound.samples, sound.rate, { lang, target, model, modelName: F.NAME, usual: before, onStep: (i, n) => { if (process.stderr.isTTY) process.stderr.write(`\rListening: part ${Math.min(i + 1, n)} of ${n}   ${i === n ? '\n' : ''}`); } });
if (before) c.since = L.compare(before, c.measures);
const json = JSON.stringify(c, null, 1), text = L.toText(c);
if (opt.out) { fs.writeFileSync(opt.out + '.json', json); fs.writeFileSync(opt.out + '.txt', text); console.error('Wrote ' + opt.out + '.json and ' + opt.out + '.txt'); }
else console.log(opt.json ? json : text);
process.exit(0);
