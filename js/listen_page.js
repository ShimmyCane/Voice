/* Voice — the 👂 Listen screen: record or open a sound, then see and hear how it was said. The listening itself: js/listen.js,
   run by js/listen_worker.js. The recording lives in this page's memory only. It is never stored or sent. What can be kept
   (only on a tap) are the numbers of one recording, per animal, in localStorage 'voice.listen'. */
(function () {
  'use strict';
  var V = window.Voice, $ = V.$, el = V.el, L = window.VoiceListen, tag = (document.currentScript && document.currentScript.src.split('?')[1]) || '';
  var KEY = 'voice.listen', MAX = 300, LEARNERS = ['🦊', '🐼', '🦁', '🐰', '🐸', '🦉'];
  var saved = { lang: 'en', who: '🦊', kept: [] }; try { var x = JSON.parse(localStorage.getItem(KEY) || 'null'); if (x) { if (L.NAMES[x.lang]) saved.lang = x.lang; if (LEARNERS.indexOf(x.who) >= 0) saved.who = x.who; if (Array.isArray(x.kept)) saved.kept = x.kept.filter(function (k) { return k && k.measures && typeof k.measures === 'object'; }).slice(-60); } } catch (e) { /* storage blocked */ }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(saved)); return true; } catch (e) { return false; } }
  var clip = null, ctx = null, worker = null, seq = 0, wait = {}, job = 0, mic = null, playing = 0, asked = false;
  function status(m) { $('lisStatus').textContent = m; }

  /* ---------- the worker ---------- */
  function ask(m, onStep) {
    if (!worker) {
      worker = new Worker(new URL('js/listen_worker.js' + (tag ? '?' + tag : ''), document.baseURI).href, { type: 'module' });
      worker.onmessage = function (e) { var r = e.data, w = wait[r.id]; if (!w) return; if (r.type === 'step') { if (w.step) w.step(r); return; } delete wait[r.id]; if (r.type === 'error') w.no(new Error(r.message)); else w.yes(r); };
      worker.onerror = function (e) { var w = wait; wait = {}; worker = null; Object.keys(w).forEach(function (k) { w[k].no(new Error((e && e.message) || 'The listener stopped.')); }); };
    }
    return new Promise(function (yes, no) { m.id = ++seq; wait[m.id] = { yes: yes, no: no, step: onStep }; worker.postMessage(m); });
  }

  /* ---------- getting a sound ---------- */
  $('lisRec').addEventListener('click', function () { if (mic) finish(); else record(); });
  function record() {
    stopPlay(); job++;
    if (!navigator.mediaDevices || !window.MediaRecorder) { status('This browser cannot record. Open a sound file instead.'); return; }
    try { V.audio(); } catch (e) { /* the level meter needs it, recording does not */ }
    var me = job; status('Allow the microphone…');
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (stream) {
      if (me !== job) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
      var rec = new MediaRecorder(stream), parts = [], a = V.audio(), meter = a.createAnalyser(), src = a.createMediaStreamSource(stream), buf = new Float32Array(1024), t0 = performance.now();
      src.connect(meter); meter.fftSize = 1024; mic = { rec: rec, drop: false };
      rec.ondataavailable = function (e) { if (e.data && e.data.size) parts.push(e.data); };
      rec.onstop = function () {
        var dropped = mic && mic.drop; stream.getTracks().forEach(function (t) { t.stop(); }); src.disconnect(); mic = null; paintRec();
        if (dropped) return; new Blob(parts, { type: rec.mimeType }).arrayBuffer().then(function (b) { return open(b, 'recording'); });
      };
      rec.start(); paintRec();
      (function tick() {
        if (!mic || mic.rec !== rec) return; var s = (performance.now() - t0) / 1000; meter.getFloatTimeDomainData(buf); var v = 0; for (var i = 0; i < buf.length; i++) v = Math.max(v, Math.abs(buf[i]));
        $('lisLevel').style.width = Math.min(100, Math.round(Math.sqrt(v) * 110)) + '%'; status('Listening… ' + V.fmt(s)); if (s >= MAX) { finish(); return; } setTimeout(tick, 100);
      })();
    }).catch(function (e) {
      if (me !== job) return; mic = null; paintRec(); V.logError('Microphone: ' + (e && e.message || e));
      status(e && e.name === 'NotAllowedError' ? 'The microphone is not allowed. Allow it for this page, or open a sound file.' : 'No microphone was found. You can open a sound file.');
    });
  }
  function finish() { if (mic && mic.rec.state !== 'inactive') mic.rec.stop(); }
  function paintRec() { $('lisRec').textContent = mic ? '⏹' : '🎤'; $('lisRec').setAttribute('aria-label', mic ? 'Stop recording' : 'Record'); $('lisRec').classList.toggle('on', !!mic); $('lisMeter').hidden = !mic; $('lisLevel').style.width = '0'; }
  $('lisOpen').addEventListener('click', function () { $('lisFile').click(); });
  $('lisFile').addEventListener('change', function () { var f = $('lisFile').files[0]; $('lisFile').value = ''; if (!f) return; if (mic) { mic.drop = true; finish(); } stopPlay(); job++; f.arrayBuffer().then(function (b) { return open(b, f.name); }); });
  function decode(b) {
    var w = null; try { w = L.readWav(new Uint8Array(b)); } catch (e) { /* not a plain WAV: let the browser try */ } if (w) return Promise.resolve(w);
    var c; try { c = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, L.RATE); } catch (e) { c = V.audio(); }
    return new Promise(function (yes, no) { var p = c.decodeAudioData(b, yes, no); if (p && p.then) p.then(yes, no); }).then(function (d) {
      var n = d.length, y = new Float32Array(n); for (var k = 0; k < d.numberOfChannels; k++) { var s = d.getChannelData(k); for (var i = 0; i < n; i++) y[i] += s[i] / d.numberOfChannels; } return { samples: y, rate: d.sampleRate };
    });
  }
  function open(b) {
    var me = ++job; status('Opening…');
    return decode(b).then(function (d) {
      if (me !== job) return; var long = d.samples.length > MAX * d.rate; clip = { samples: long ? d.samples.slice(0, MAX * d.rate) : d.samples, rate: d.rate }; clip.cut = long;
      if (!clip.samples.length) throw new Error('empty'); return run();
    }).catch(function (e) { if (me !== job) return; V.logError('Opening the sound: ' + (e && e.message || e)); status('That sound could not be opened. Try a WAV, MP3 or M4A file.'); });
  }

  /* ---------- listening ---------- */
  function last() { return saved.kept.filter(function (k) { return k.who === saved.who && k.lang === saved.lang; }).pop(); }
  function run() {
    if (!clip) return; stopPlay(); var me = ++job, prev = last(); ctx = null; paint(); $('lisBusy').hidden = false; $('lisBar').style.width = '0'; status('Listening to it…');
    var copy = clip.samples.slice();
    return ask({ type: 'listen', samples: copy, rate: clip.rate, lang: saved.lang, target: $('lisTarget').value, usual: prev && prev.measures }, function (s) {
      if (me !== job) return;
      if (s.stage === 'download') { var mb = function (n) { return Math.round(n / 1e6); }; status('First time only: ' + mb(s.got) + ' of ' + mb(s.all) + ' MB'); $('lisBar').style.width = 100 * s.got / s.all + '%'; }
      else if (s.stage === 'start') status('Getting ready…'); else { status(s.part < s.parts ? 'Listening to part ' + (s.part + 1) + ' of ' + s.parts + '…' : 'Almost there…'); $('lisBar').style.width = 100 * (s.part + 0.3) / s.parts + '%'; }
    }).then(function (r) {
      if (me !== job) return; $('lisBusy').hidden = true; ctx = r.context; if (r.noWords) V.logError('Listen: ' + r.noWords);
      if (prev) ctx.since = L.compare(prev.measures, ctx.measures); paint(r.noWords);
      status(r.noWords ? 'The words need the internet the first time. Here are the pauses and the melody.' : clip.cut ? 'Only the first 5 minutes.' : '');
      if (!r.noWords) $('lisSize').textContent = 'The listener is on this device already.';
      if (window.matchMedia('(max-width: 899px)').matches) $('lisOut').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }).catch(function (e) { if (me !== job) return; $('lisBusy').hidden = true; V.logError('Listen: ' + (e && e.message || e)); status('Something went wrong while listening. Try again.'); });
  }
  $('lisAgain').addEventListener('click', run);

  /* ---------- hearing it ---------- */
  function stopPlay() { playing++; V.stopClip(); $('lisPlay').textContent = '▶'; $('lisPlay').setAttribute('aria-label', 'Hear it'); V.each(document.querySelectorAll('#lisWords .now'), function (e) { e.classList.remove('now'); }); }
  function play(a, b) {
    stopPlay(); if (!clip) return; if (b - a < 0.7) { a -= (0.7 - b + a) / 2; b = a + 0.7; } a = Math.max(0, a); b = Math.min(clip.samples.length / clip.rate, b);
    var me = playing; V.playClip(clip.samples.slice(Math.floor(a * clip.rate), Math.ceil(b * clip.rate)), clip.rate, function () { if (me === playing) stopPlay(); });
    $('lisPlay').textContent = '⏹'; $('lisPlay').setAttribute('aria-label', 'Stop'); var t0 = performance.now(), marks = document.querySelectorAll('#lisWords [data-a]');
    (function step() { if (me !== playing) return; var t = a + (performance.now() - t0) / 1000; V.each(marks, function (m) { m.classList.toggle('now', t >= +m.dataset.a && t < +m.dataset.b); }); requestAnimationFrame(step); })();
  }
  $('lisPlay').addEventListener('click', function () { if ($('lisPlay').textContent === '⏹') stopPlay(); else if (clip) play(0, clip.samples.length / clip.rate); });
  function hear(t, a, b, props) { return el('button', Object.assign({ class: 'lisHear', onclick: function () { play(a - 0.1, b + 0.2); } }, props || {}), [el('span', { class: 'go', text: '▶', 'aria-hidden': 'true' }), el('span', { text: t })]); }

  /* ---------- the picture ---------- */
  var SAY = { repeat: 'said again', restart: 'started again', drawn: 'took long', unsure: 'unclear', changed: 'different from the text', added: 'not in the text', rising: 'voice goes up', fading: 'fades away' };
  function piece(x) {
    var m = x.marks || [], a = 'button', d = { 'data-a': x.start, 'data-b': x.end, onclick: function () { play(x.start - 0.15, x.end + 0.25); } };
    if (x.kind === 'pause') { d.class = 'lp lp-' + (x.where === 'inside' ? 'in' : 'end'); d.style = 'width:' + Math.round(34 + Math.min(3, x.seconds) * 34) + 'px'; d['aria-label'] = 'Pause, ' + x.seconds + ' seconds' + (x.where === 'inside' ? ', inside a phrase' : ''); d.text = x.seconds.toFixed(1); return el(a, d); }
    if (x.kind === 'filler') { d.class = 'lf'; d.text = x.unclear ? '…?' : x.text.replace(/[,，.。]+$/, ''); d['aria-label'] = x.unclear ? 'A sound without words' : 'Filler: ' + x.text; return el(a, d); }
    d.class = 'lw' + m.map(function (k) { return ' m-' + k; }).join(''); d['aria-label'] = x.text + (m.length ? ' (' + m.map(function (k) { return SAY[k] || k; }).join(', ') + ')' : '');
    return el(a, d, [m.indexOf('changed') >= 0 ? el('small', { text: x.target.meant }) : null, x.text, m.indexOf('rising') >= 0 ? el('i', { text: '↗' }) : m.indexOf('fading') >= 0 ? el('i', { text: '↘' }) : null]);
  }
  function paint(noWords) {
    var box = $('lisOut'), c = ctx; $('lisCopy').disabled = $('lisPlay').disabled = !c; $('lisAgain').hidden = !clip; $('lisEmpty').hidden = !!c; box.innerHTML = ''; if (!c) return;
    var words = el('div', { class: 'lisWords', id: 'lisWords', lang: c.language }), gone = c.reading ? c.reading.skipped.slice() : [], used = {}, m = c.measures;
    c.timeline.forEach(function (x) {
      while (gone.length && gone[0].end <= x.start + 0.01) skip(gone.shift());
      words.appendChild(piece(x)); if (x.kind === 'filler') used.filler = 1; if (x.kind === 'pause') used[x.where === 'inside' ? 'in' : 'end'] = 1; (x.marks || []).forEach(function (k) { used[k] = 1; });
    });
    gone.forEach(skip); function skip(g) { used.skipped = 1; words.appendChild(el('button', { class: 'lw m-skipped', text: g.word, 'aria-label': 'Left out: ' + g.word, onclick: function () { play(g.start - 0.4, g.end + 0.4); } })); }
    if (c.timeline.length) {
      box.appendChild(el('h3', { class: 'first', text: 'What was said, and how' })); box.appendChild(words);
      var K = [['in', 'lp lp-in', '0.8', 'stop inside a phrase (seconds)'], ['end', 'lp lp-end', '0.5', 'stop between phrases'], ['filler', 'lf', 'um', 'filler, thinking sound'], ['repeat', 'lw m-repeat', 'the', 'said again'], ['restart', 'lw m-restart', 'mar', 'started again'], ['drawn', 'lw m-drawn', 'so', 'took long'], ['unsure', 'lw m-unsure', 'word', 'hard to make out'], ['rising', 'lw m-rising', 'cat↗', 'voice goes up'], ['fading', 'lw m-fading', 'cat↘', 'fades away'], ['changed', 'lw m-changed', 'word', 'not as in the text'], ['added', 'lw m-added', 'word', 'extra word'], ['skipped', 'lw m-skipped', 'word', 'left out']].filter(function (k) { return used[k[0]]; });
      box.appendChild(el('div', { class: 'lisKey', 'aria-label': 'What the marks mean' }, [el('span', { text: '👆 Tap to hear.' })].concat(K.map(function (k) { return el('span', {}, [el('b', { class: k[1], text: k[2] }), ' ' + k[3]]); }))));
    } else box.appendChild(el('p', { class: 'lisNone', text: noWords || m.speech_seconds ? 'No words yet, only the sound.' : '🤫 I did not hear anybody speaking.' }));
    if (c.heard_language) box.insertBefore(el('p', { class: 'lisSafe', text: '🌍 This sounds more like ' + (L.NAMES[c.heard_language] || c.heard_language) + '. Change the language and tap 🔄.' }), box.firstChild);
    var s = c.summary;
    function part(title, list, make) { if (!list.length) return; box.appendChild(el('h3', { text: title })); box.appendChild(el('div', { class: 'lisList' }, list.map(make))); }
    if (c.reading && c.reading.note) box.appendChild(el('p', { class: 'hint', text: c.reading.note }));
    part('🌟 Came easily', s.easy, function (x) { return hear(x.text, x.start, x.end); });
    part('🧗 Got stuck', s.stuck, function (x) { return hear((x.word ? 'near “' + x.word + '”: ' : '') + x.why.join(', '), x.start, x.end); });
    part('🔁 Practise', s.practise, function (x) { return hear(x.word + ' · ' + x.why.join(', '), x.start, x.end); });
    part('💬 Ask', s.ask, function (x) { return hear(x.say, x.start, x.end); });
    if (c.timeline.length) {
      box.appendChild(el('h3', { text: '🌦️ How it may have felt' }));
      c.signs.forEach(function (g) { box.appendChild(el('div', { class: 'lisSign' }, [el('b', { text: g.say }), el('span', { class: 'sure', text: g.certainty === 'some' ? 'some signs' : 'a weak hint' }), el('div', { class: 'lisList' }, g.evidence.slice(0, 4).map(function (e) { return hear(L.at(e.start) + ' ' + e.why, e.start, e.end); })), el('p', { class: 'hint', text: 'But: ' + g.or })])); });
      box.appendChild(el('p', { class: 'hint', text: c.feeling_note }));
    }
    if (m.speech_seconds) {
      var rows = [['Syllables a second', m.words && m.syllables_per_second], ['… while talking', m.words && m.syllables_per_second_talking], ['Syllables between stops', m.words && m.syllables_between_stops], ['Quiet time', Math.round(m.silent_share * 100) + '%'], ['Stops inside phrases', m.words && m.pauses_inside + ' of ' + m.pauses], ['Longest stop', m.pause_longest.toFixed(1) + ' s'], ['Ups and downs', m.pitch_range_semitones + ' semitones']];
      var d = el('details', { class: 'lisNumbers' }, [el('summary', { text: '🔢 Numbers' }), el('dl', { class: 'whoList' }, rows.reduce(function (a, r) { return r[1] === 0 || r[1] ? a.concat([el('dt', { text: r[0] }), el('dd', { text: String(r[1]) })]) : a; }, [])), el('p', { class: 'hint', text: 'No grade here. Compare only with the same learner.' })]);
      box.appendChild(d);
      if (m.words) {
        box.appendChild(el('h3', { text: '📈 Next time' })); if (c.since) box.appendChild(el('p', { class: 'hint', text: c.since.length ? 'Since last time (' + saved.who + '): ' + c.since.map(function (x) { return x.say.toLowerCase(); }).join(', ') + '.' : 'About the same as last time (' + saved.who + ').' }));
        box.appendChild(el('div', { class: 'chips' }, LEARNERS.map(function (w) { return el('button', { class: 'chip' + (w === saved.who ? ' on' : ''), text: w, 'aria-label': 'Learner ' + w, onclick: function () { saved.who = w; save(); var p = last(); if (p) ctx.since = L.compare(p.measures, ctx.measures); else delete ctx.since; paint(noWords); } }); })));
        box.appendChild(el('div', { class: 'row' }, [el('button', { text: '📌 Keep the numbers', onclick: function (e) { saved.kept.push({ who: saved.who, lang: saved.lang, made: c.made, measures: c.measures }); saved.kept = saved.kept.slice(-60); e.target.disabled = true; e.target.textContent = save() ? '✓ Kept for ' + saved.who : 'Could not be kept'; } }), saved.kept.length ? el('button', { class: 'plain', text: '🗑️ Forget all', onclick: function () { if (confirm('Forget all kept numbers?')) { saved.kept = []; save(); delete ctx.since; paint(noWords); } } }) : null]));
        box.appendChild(el('p', { class: 'hint', text: 'Pick an animal for each learner. Only numbers are kept, on this device. No sound, no words, no name.' }));
      }
    }
    box.appendChild(el('details', { class: 'lisNumbers' }, [el('summary', { text: '⚠️ Limits' })].concat(c.notes.map(function (n) { return el('p', { class: 'hint', text: n }); }))));
  }
  $('lisCopy').addEventListener('click', function () {
    if (!ctx) return; var t = L.toText(ctx), box = $('lisText'); function manual() { box.hidden = false; box.value = t; box.focus(); box.select(); status('Copy the text in the box.'); }
    if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { status('Copied. Paste it to a teacher or an AI.'); }, manual); else manual();
  });

  /* ---------- language, and what they were meant to read ---------- */
  Object.keys(L.NAMES).forEach(function (k) { $('lisLang').appendChild(el('option', { value: k, text: ({ en: 'English', zh: '中文', es: 'Español', fr: 'Français', de: 'Deutsch', it: 'Italiano', pt: 'Português', ja: '日本語', ko: '한국어', nl: 'Nederlands', da: 'Dansk', hi: 'हिन्दी' })[k] })); });
  $('lisLang').value = saved.lang;
  $('lisLang').addEventListener('change', function () { saved.lang = $('lisLang').value; save(); fillStories(); if (clip) status('Tap 🔄 to listen again in this language.'); });
  function lines(s) { return s.script ? s.script.map(function (l) { return l.text; }) : s.paragraphs; }
  function fillStories() { var b = $('lisStory'); b.innerHTML = ''; b.appendChild(el('option', { value: '', text: '📚 From a story…' })); (window.VOICE_STORIES || []).forEach(function (s) { if (s.lang.slice(0, 2) === saved.lang) b.appendChild(el('option', { value: s.id, text: s.cover + ' ' + s.title })); }); b.disabled = b.children.length < 2; fillLines(); }
  function fillLines() { var s = (window.VOICE_STORIES || []).filter(function (x) { return x.id === $('lisStory').value; })[0], b = $('lisLine'); b.innerHTML = ''; b.hidden = !s; if (!s) return; b.appendChild(el('option', { value: '', text: 'All of it' })); lines(s).forEach(function (l, i) { b.appendChild(el('option', { value: i, text: (i + 1) + '. ' + l.slice(0, 60) })); }); $('lisTarget').value = lines(s).join(' '); }
  $('lisStory').addEventListener('change', fillLines);
  $('lisLine').addEventListener('change', function () { var s = window.VOICE_STORIES.filter(function (x) { return x.id === $('lisStory').value; })[0], i = $('lisLine').value; $('lisTarget').value = i === '' ? lines(s).join(' ') : lines(s)[+i]; });

  fillStories(); paint(); paintRec();
  V.listenScreen = {
    show: function () { if (asked) return; asked = true; ask({ type: 'have' }).then(function (r) { $('lisSize').textContent = r.have ? 'The listener is on this device already.' : 'The first time it downloads the listener (' + Math.round(r.bytes / 1e6) + ' MB). After that it works offline.'; }, function () { /* said when it is needed */ }); },
    stop: function () { if (mic) { mic.drop = true; finish(); } else if (/microphone/.test($('lisStatus').textContent)) { job++; status(''); } stopPlay(); }
  };
})();
