/* Voice — shared by every screen: settings, errors, small helpers, the one audio context, and the voices and
   sounds made in the Lab (kept on this device). Loaded before the screens; everything hangs off window.Voice (V). */
(function () {
  'use strict';
  var V = window.Voice = {};
  V.$ = function (id) { return document.getElementById(id); };
  var $ = V.$;
  // el('button', { class: 'x', text: 'Hi', onclick: fn }, [children])
  V.el = function (tag, props, kids) {
    var e = document.createElement(tag);
    if (tag === 'button') e.type = 'button';
    Object.keys(props || {}).forEach(function (k) {
      var v = props[k];
      if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else if (v != null && v !== false) e.setAttribute(k, v === true ? '' : v);
    });
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  };
  V.each = function (list, fn) { [].forEach.call(list, fn); };
  V.fmt = function (s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); };
  V.uid = function (p) { return p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };

  /* ---------- settings ---------- */
  var KEY = 'voice.settings';
  var DEFAULTS = { size: 'm', highlight: '1', rate: '1', wpm: 200, notes: '0', sfx: '1', music: '1', liveEngine: 'wasm', langPick: {}, voiceEn: '', voiceZh: '', track: {}, best: {}, showErrors: false,
    labLine: '', labDraft: null, soundDraft: null, personDraft: null, labCast: {}, sfxSwap: {} };
  V.settings = JSON.parse(JSON.stringify(DEFAULTS));
  try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) for (var x in DEFAULTS) if (x in s) V.settings[x] = s[x]; } catch (e) { /* storage blocked */ }
  V.save = function () { try { localStorage.setItem(KEY, JSON.stringify(V.settings)); } catch (e) { /* storage blocked */ } };

  /* ---------- errors (opt-in, bottom) ---------- */
  var errors = [];
  V.logError = function (msg) { errors.push(new Date().toLocaleTimeString() + '  ' + msg); V.renderErrors(); };
  V.renderErrors = function () {
    var p = $('errorsPanel');
    p.hidden = !V.settings.showErrors;
    p.textContent = errors.length ? errors.join('\n') : 'No problems so far.';
  };
  window.addEventListener('error', function (e) { V.logError((e.message || 'Error') + (e.filename ? ' @ ' + e.filename.split('/').pop() + ':' + e.lineno : '')); });
  window.addEventListener('unhandledrejection', function (e) { V.logError('Promise: ' + (e.reason && e.reason.message || e.reason)); });

  /* ---------- playing ---------- */
  var ctx = null, now = null;
  V.audio = function () {      // first call must come from a tap (iPad rule)
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  V.buffer = function (samples, rate) { var b = (ctx || V.audio()).createBuffer(1, samples.length, rate); b.copyToChannel(samples, 0); return b; };
  V.stopClip = function () { if (now) { var n = now; now = null; n.src.onended = null; try { n.src.stop(); } catch (e) { /* not started */ } if (n.done) n.done(); } };
  V.playClip = function (samples, rate, done) {
    V.stopClip();
    var src = V.audio().createBufferSource(), me = now = { src: src, done: done };
    src.buffer = V.buffer(samples, rate); src.connect(ctx.destination);
    src.onended = function () { if (now === me) now = null; if (done) done(); };
    src.start();
  };
  V.wav = function (samples, rate) {      // 16-bit mono WAV file
    var n = samples.length, b = new DataView(new ArrayBuffer(44 + n * 2));
    function str(o, t) { for (var i = 0; i < t.length; i++) b.setUint8(o + i, t.charCodeAt(i)); }
    str(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
    b.setUint32(24, rate, true); b.setUint32(28, rate * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); str(36, 'data'); b.setUint32(40, n * 2, true);
    for (var i = 0; i < n; i++) b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 32767, true);
    return new Blob([b.buffer], { type: 'audio/wav' });
  };
  V.download = function (blob, name) {
    var a = V.el('a', { href: URL.createObjectURL(blob), download: name.replace(/[^\p{L}\p{N}]+/gu, '_') + '.wav' });
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  };

  /* ---------- a slider row: name, little faces at each end, the value ---------- */
  // o: { label, lo, hi, min, max, step, value, neutral, show(v), input(v), change(v) }
  V.slider = function (o) {
    var out = V.el('output', { class: 'sVal' }), r = V.el('input', { type: 'range', min: o.min, max: o.max, step: o.step || 1, 'aria-label': o.label });
    function paint(v) { out.textContent = o.show ? o.show(v) : v; row.classList.toggle('moved', o.neutral != null && v !== o.neutral); }
    var row = V.el('div', { class: 'sRow' }, [V.el('b', { text: o.label }), V.el('span', { class: 'end', text: o.lo }), r, V.el('span', { class: 'end', text: o.hi }), out]);
    r.value = o.value; paint(+r.value);
    r.addEventListener('input', function () { paint(+r.value); if (o.input) o.input(+r.value); });
    r.addEventListener('change', function () { if (o.change) o.change(+r.value); });
    row.set = function (v) { r.value = v; paint(+r.value); };
    return row;
  };

  // The controls for an invented speaker: four traits and "someone else". change() runs after each move.
  V.madeTool = function (box, voice, change) {
    [['high', 'How high', '🐘', '🐦'], ['bright', 'Bright', '🌑', '☀️'], ['clear', 'Clear', '🪨', '🔔'], ['quick', 'Quick', '🐢', '🐇']].forEach(function (k) {
      box.appendChild(V.slider({ label: k[1], lo: k[2], hi: k[3], min: -100, max: 100, value: voice.made[k[0]], neutral: 0, input: function (v) { voice.made[k[0]] = v; }, change: change }));
    });
    box.appendChild(V.el('div', { class: 'row' }, [V.el('button', { text: '🎲 Somebody else like this', onclick: function () { voice.made.person = Math.floor(Math.random() * 100000); change(); } })]));
  };

  /* ---------- things made in the Lab ---------- */
  var LKEY = 'voice.lab';
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function num(v, lo, hi, def) { v = v == null || v === '' ? NaN : Number(v); return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def; }
  function str(v, max, def) { return typeof v === 'string' && v.trim() ? Array.from(v.trim()).slice(0, max).join('') : def; }
  var PACK = /^[a-z]{2}_[a-z]+$/;
  // Everything saved or pasted passes through these two, so a damaged code can never break the page.
  V.cleanVoice = function (v) {
    v = v || {};
    var rules = {}, words = [], A = window.VoiceAccent;
    Object.keys(v.rules || {}).forEach(function (k) {
      var r = v.rules[k]; if (!has(A.BY_ID, k) || !r || typeof r.to !== 'string') return;
      rules[k] = { to: Array.from(r.to).filter(function (c) { return !A.unknown(c).length && !/\s/.test(c); }).slice(0, 6).join(''), where: A.WHERE.some(function (w) { return w[0] === r.where; }) ? r.where : 'any' };
    });
    (Array.isArray(v.words) ? v.words : []).slice(0, 60).forEach(function (w) { if (Array.isArray(w) && str(w[0], 40) && str(w[1], 60)) words.push([str(w[0], 40), str(w[1], 60)]); });
    return { id: str(v.id, 40, ''), name: str(v.name, 30, ''), icon: str(v.icon, 5, '🙂'), base: PACK.test(v.base) ? v.base : 'af_heart', english: v.english === 'b' ? 'b' : 'a',
      made: window.VoiceInvent.clean(v.made), clip: /^[a-z0-9_]{1,20}$/.test(v.clip) ? v.clip : '', melody: PACK.test(v.melody) ? v.melody : '', amount: num(v.amount, 0, 100, 80), speed: num(v.speed, 0.5, 1.6, 1), rules: rules, words: words, fx: window.VoiceFx.clean(v.fx) };
  };
  V.cleanEffect = function (e) {
    e = e || {};
    var L = window.VoiceSound.LAYER, layers = (Array.isArray(e.layers) ? e.layers : []).slice(0, 3).map(function (l) {
      var o = { src: window.VoiceSound.SOURCES.some(function (s) { return s[0] === (l && l.src); }) ? l.src : 'sine' };
      for (var k in L) o[k] = num(l && l[k], L[k][0], L[k][1], L[k][2]);
      return o;
    });
    return { id: str(e.id, 40, ''), name: str(e.name, 30, ''), icon: str(e.icon, 5, '💥'), echo: num(e.echo, 0, 100, 0), layers: layers.length ? layers : [V.cleanEffect({ layers: [{}] }).layers[0]] };
  };
  V.cleanPerson = function (p) { return window.VoiceProfile.clean(p, V.cleanVoice); };
  V.lab = { voices: [], effects: [], people: [] };
  function readLab(d) { return { voices: (Array.isArray(d && d.voices) ? d.voices : []).map(V.cleanVoice), effects: (Array.isArray(d && d.effects) ? d.effects : []).map(V.cleanEffect), people: (Array.isArray(d && d.people) ? d.people : []).map(V.cleanPerson) }; }
  V.loadLab = function () { try { V.lab = readLab(JSON.parse(localStorage.getItem(LKEY) || 'null')); } catch (e) { /* storage blocked or damaged */ } };
  V.saveLab = function () { try { localStorage.setItem(LKEY, JSON.stringify(V.lab)); return true; } catch (e) { V.logError('Could not save on this device.'); return false; } };
  V.find = function (kind, id) { return V.lab[kind].filter(function (x) { return x.id === id; })[0] || null; };
  // Add, or replace the one with the same id. Returns false when the device refused to store it.
  V.put = function (kind, item) {
    var list = V.lab[kind], at = list.map(function (x) { return x.id; }).indexOf(item.id);
    if (at < 0) list.push(item); else list[at] = item;
    return V.saveLab();
  };
  V.drop = function (kind, id) { V.lab[kind] = V.lab[kind].filter(function (x) { return x.id !== id; }); V.saveLab(); };
  V.exportLab = function () { return JSON.stringify({ voiceLab: 1, voices: V.lab.voices, effects: V.lab.effects, people: V.lab.people }); };
  V.importLab = function (text) {      // returns how many came in; throws on something that is not a Voice code
    var d = JSON.parse(text); if (!d || d.voiceLab !== 1) throw new Error('not a Voice code');
    var add = readLab(d);
    add.voices.forEach(function (v) { v.id = v.id || V.uid('v'); v.name = v.name || 'Voice'; V.put('voices', v); });
    add.effects.forEach(function (e) { e.id = e.id || V.uid('e'); e.name = e.name || 'Sound'; V.put('effects', e); });
    add.people.forEach(function (p) { p.id = p.id || V.uid('p'); V.put('people', p); });
    return add.voices.length + add.effects.length + add.people.length;
  };

  /* ---------- shared by both Labs: the row of saved things, and the face picker ---------- */
  V.okToLeave = function (kind, draft, dirty) { return !dirty || window.confirm('Leave without saving "' + (draft.name || ({ voices: 'this voice', effects: 'this sound', people: 'this character' }[kind])) + '"?'); };
  // pick(item) opens a saved one; pick(null) starts a new one
  V.shelf = function (box, kind, draft, dirty, pick) {
    box.innerHTML = '';
    function go(item) { if (V.okToLeave(kind, draft, dirty)) pick(item); }
    box.appendChild(V.el('button', { class: 'chip add', text: '＋ New', onclick: function () { go(null); } }));
    V.lab[kind].forEach(function (x) {
      var on = x.id === draft.id;
      box.appendChild(V.el('button', { class: 'chip' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', text: x.icon + ' ' + x.name + (on && dirty ? ' •' : ''), onclick: function () { go(x); } }));
    });
    if (V.find(kind, draft.id)) box.appendChild(V.el('button', { class: 'chip', text: '🗑️', 'aria-label': 'Delete ' + draft.name, onclick: function () { if (window.confirm('Delete "' + draft.name + '"?')) { V.drop(kind, draft.id); pick(null); } } }));
  };
  V.iconPicker = function (btn, box, icons, pick) {
    icons.split(' ').forEach(function (i) { box.appendChild(V.el('button', { text: i, onclick: function () { btn.textContent = i; box.hidden = true; btn.setAttribute('aria-expanded', 'false'); pick(i); } })); });
    btn.addEventListener('click', function () { box.hidden = !box.hidden; btn.setAttribute('aria-expanded', box.hidden ? 'false' : 'true'); });
  };

  /* ---------- text -> sounds -> accent -> model -> character ---------- */
  // Finished model audio is kept, so moving a character slider never waits for the model again.
  var raws = {}, order = [];
  V.soundsFor = function (voice, text) {
    var A = window.VoiceAccent;
    return VoiceLive.sounds(A.respell(text, voice.words), voice.english).then(function (ph) { return A.apply(ph, voice.rules); });
  };
  V.speak = function (voice, text, speed, status) {
    status = status || function () {};
    var spd = Math.max(0.5, Math.min(2, voice.speed * (speed || 1)));
    return V.soundsFor(voice, text).then(function (words) {
      var sounds = VoiceAccent.join(words), key = JSON.stringify([sounds, voice.made || voice.base, voice.amount ? voice.melody : '', voice.melody ? voice.amount : 0, spd, V.settings.liveEngine]);
      if (!raws[key]) {
        raws[key] = Promise.resolve().then(function () {
          if (!VoiceLive.ready()) status('Getting the voice maker ready…');
          return VoiceLive.load(V.settings.liveEngine, function (got, all) { status('Downloading the voice maker: ' + Math.round(got / 1e6) + ' of ' + Math.round(all / 1e6) + ' MB (once)'); });
        }).then(function () {
          status('Making the voice…');
          return VoiceLive.speak({ sounds: sounds, base: voice.base, style: voice.made ? VoiceInvent.style(voice.made) : null, melody: voice.melody, amount: voice.amount / 100, speed: spd });
        });
        order.push(key);
        raws[key].catch(function () { delete raws[key]; });
        if (order.length > 40) delete raws[order.shift()];
      }
      return raws[key];
    }).then(function (r) { var f = VoiceFx.apply(r.audio, r.rate, voice.fx); return { audio: f.audio, speech: f.speech, rate: r.rate }; });
  };
  V.loadLab();
})();
