/* Voice — Characters: describe a person, get a profile from any AI by copy and paste (no key in this page),
   then hear them read. Profiles: js/profile.js. Ones that come with the page: people/<id>.js. Saved ones: V.lab.people. */
(function () {
  'use strict';
  var V = window.Voice, $ = V.$, el = V.el, P = window.VoiceProfile, A = window.VoiceAccent, FIRST = (window.VOICE_PEOPLE || [])[0];
  function clean(p) { return P.clean(p, V.cleanVoice); }
  var BUNDLED = (window.VOICE_PEOPLE || []).map(clean);
  var draft = clean(V.settings.personDraft || FIRST), job = 0, playing = false;
  function touched() { V.settings.personDraft = draft; V.save(); renderShelf(); }
  function same(a, b) { return !!a && JSON.stringify(a) === JSON.stringify(b); }
  function dirty() { var me = clean(draft); return !same(V.find('people', draft.id), me) && !BUNDLED.some(function (b) { return same(b, me); }); }
  function status(m) { $('pplStatus').textContent = m; }

  /* ---------- describe -> AI -> profile ---------- */
  $('pplCopy').addEventListener('click', function () {
    var about = $('pplAbout').value.trim(); if (!about) { $('pplMsg').textContent = 'Describe the person first.'; return; }
    var sounds = A.SOUNDS.map(function (s) { return s.id + ' (' + s.ipa[0] + ' in ' + s.ex + ')'; }).join(', ');
    var text = P.prompt(about, $('pplText').value, V.speakers.join(' '), sounds, FIRST);
    function manual() { $('pplAnswer').value = text; $('pplAnswer').select(); $('pplMsg').textContent = 'Copy the text in the box below, and give it to an AI.'; }
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { $('pplMsg').textContent = 'Copied. Paste it into Claude or another AI, then paste the answer below.'; }, manual); else manual();
  });
  $('pplUse').addEventListener('click', function () {
    var p; try { p = P.parse($('pplAnswer').value); } catch (e) { $('pplMsg').textContent = 'No profile found there. Paste the AI\'s whole answer.'; return; }
    if (!V.okToLeave('people', draft, dirty())) return;
    p.id = ''; if (!p.about) p.about = $('pplAbout').value;
    load(p); $('pplAnswer').value = ''; $('pplMsg').textContent = 'Here is ' + draft.name + '. Tap ▶.';
  });
  $('pplMeet').addEventListener('click', function () {
    var about = $('pplAbout').value.trim(); if (!about) { $('pplMsg').textContent = 'Describe the person first.'; return; }
    if (!V.okToLeave('people', draft, dirty())) return;
    var r = VoiceInvent.character(about, Math.floor(Math.random() * 100000));
    if ($('pplText').value.trim()) r.profile.reading = P.direct($('pplText').value, clean(r.profile));
    load(r.profile); $('pplMsg').textContent = r.understood.length ? 'I heard: ' + r.understood.join(', ') + '.' : 'I did not know those words, so here is somebody ordinary. An AI understands more.';
    perform(draft.reading, 0);
  });
  $('pplRead').addEventListener('click', function () {
    var lines = P.direct($('pplText').value, draft); if (!lines.length) { $('pplMsg').textContent = 'Type something to read first.'; return; }
    stop(); draft.reading = lines; touched(); renderLines(); $('pplMsg').textContent = draft.name + ' will read it. Tap ▶.';
  });

  /* ---------- perform ---------- */
  function make(line, say) {
    var d = P.voiceFor(draft, line.mood, V.cleanVoice);
    return V.speak(d.voice, line.text, 1, say).then(function (r) {
      var gap = Math.round(d.pause * r.rate), n = Math.max(r.audio.length, Math.round(r.speech * r.rate) + gap), a = new Float32Array(n);
      for (var i = 0; i < r.audio.length; i++) a[i] = Math.max(-1, Math.min(1, r.audio[i] * d.gain));
      return { audio: a, rate: r.rate };
    });
  }
  function setPlaying(on) { playing = on; $('pplPlay').textContent = on ? '⏹' : '▶'; $('pplPlay').setAttribute('aria-label', on ? 'Stop' : 'Read it'); }
  function mark(i) { V.each($('pplLines').children, function (r, k) { r.classList.toggle('now', k === i); if (k === i) r.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }); }
  function stop() { job++; V.stopClip(); setPlaying(false); status(''); mark(-1); $('pplWav').disabled = false; }
  function failed(e, me) { V.logError('Character: ' + (e && e.message || e)); if (me === job) { stop(); status('The voice could not be made. The first time needs the internet.'); } }
  function perform(lines, from, one) {
    stop(); if (!lines.length) return; try { V.audio(); } catch (e) { V.logError('Web Audio: ' + e.message); return; }
    var me = job, say = function (m) { if (me === job) status(m); }; setPlaying(true);
    var next = make(lines[from], say);
    (function go(i) {
      next.then(function (r) {
        if (me !== job) return;
        status(''); if (!one) mark(i);
        next = i + 1 < lines.length ? make(lines[i + 1], function () {}) : null; if (next) next.catch(function () { /* reported when its turn comes */ });
        V.playClip(r.audio, r.rate, function () { if (me !== job) return; if (next) { status('Making the next line…'); go(i + 1); } else stop(); });
      }).catch(function (e) { failed(e, me); });
    })(from);
  }
  $('pplPlay').addEventListener('click', function () { if (playing) stop(); else perform(draft.reading, 0); });
  $('pplWav').addEventListener('click', function () {
    stop(); var me = job, parts = [], rate = 24000, lines = draft.reading.slice(), name = draft.name; $('pplWav').disabled = true;
    lines.reduce(function (p, l, i) { return p.then(function () { if (me !== job) throw 0; status('Line ' + (i + 1) + ' of ' + lines.length + '…'); return make(l, function () {}); }).then(function (r) { parts.push(r.audio); rate = r.rate; }); }, Promise.resolve()).then(function () {
      if (me !== job) return;
      var all = new Float32Array(parts.reduce(function (n, x) { return n + x.length; }, 0)), o = 0; parts.forEach(function (x) { all.set(x, o); o += x.length; });
      stop(); if (all.length) V.download(V.wav(all, rate), name);
    }).catch(function (e) { if (e !== 0) failed(e, me); });
  });

  /* ---------- the card ---------- */
  function load(p) { stop(); draft = clean(p); render(); touched(); }
  function renderShelf() {
    var box = $('pplShelf');
    V.shelf(box, 'people', draft, dirty(), function (p) { if (p) load(p); else { load(FIRST); $('pplAbout').value = ''; $('pplAbout').focus(); } });
    BUNDLED.forEach(function (b) { if (!V.find('people', b.id)) box.insertBefore(el('button', { class: 'chip' + (b.id === draft.id ? ' on' : ''), text: b.icon + ' ' + b.name, onclick: function () { if (V.okToLeave('people', draft, dirty())) load(b); } }), box.children[1] || null); });
    $('pplSave').textContent = V.find('people', draft.id) && !dirty() ? '✓ Saved' : '💾 Save';
  }
  $('pplSave').addEventListener('click', function () { if (!draft.id) draft.id = V.uid('p'); if (V.put('people', clean(draft))) status('Saved.'); touched(); });
  function render() {
    var box = $('pplCard'), w = draft.who; box.innerHTML = '';
    box.appendChild(el('h2', { text: draft.icon + ' ' + draft.name }));
    box.appendChild(el('dl', { class: 'whoList' }, [['Wants', w.wants], ['From', w.from], ['Hides', w.hides], ['Habit', w.habit], ['Sounds', draft.design]].reduce(function (a, x) { return x[1] ? a.concat([el('dt', { text: x[0] }), el('dd', { text: x[1] })]) : a; }, [])));
    box.appendChild(el('h3', { text: 'Moods: tap to hear one' }));
    box.appendChild(el('div', { class: 'tiles small' }, Object.keys(draft.moods).map(function (m) {
      return el('button', { class: 'tile mood', onclick: function () { var l = draft.reading.filter(function (x) { return x.mood === m; })[0] || draft.reading[0]; perform([{ text: l ? l.text : 'Hello, this is me.', mood: m }], 0, true); } }, [el('b', { text: m }), el('small', { text: draft.moods[m].direct })]);
    })));
    var f = draft.voice.fx;
    if (draft.voice.made) V.madeTool(box, draft.voice, function () { touched(); var l = draft.reading[0]; if (l && VoiceLive.ready()) perform([l], 0, true); });
    (draft.voice.made ? [] : [['Pitch', '🐘', '🐦', f, 'pitch', -12, 12, 0.5]]).concat([['Body size', '🐭', '🦣', f, 'size', -100, 100, 1], ['Ups and downs', '😐', '🎢', f, 'melody', 0, 200, 1], ['Talking speed', '🐢', '🐇', draft.voice, 'speed', 0.5, 1.6, 0.01]]).forEach(function (k) {
      box.appendChild(V.slider({ label: k[0], lo: k[1], hi: k[2], min: k[5], max: k[6], step: k[7], value: k[3][k[4]], input: function (v) { k[3][k[4]] = v; }, change: touched }));
    });
    box.appendChild(el('div', { class: 'row' }, [el('button', { text: '🎛️ Use this voice in the Lab', onclick: function () { V.labScreen.open(draft); } })]));
    renderLines(); renderShelf();
  }
  function renderLines() {
    var box = $('pplLines'); box.innerHTML = '';
    draft.reading.forEach(function (l, i) {
      var sel = el('select', { 'aria-label': 'Mood of line ' + (i + 1) }, Object.keys(draft.moods).map(function (m) { return el('option', { value: m, text: m }); })); sel.value = l.mood;
      sel.addEventListener('change', function () { l.mood = sel.value; touched(); });
      box.appendChild(el('div', { class: 'perf' }, [el('button', { class: 'mini', text: '▶', 'aria-label': 'Read from line ' + (i + 1), onclick: function () { perform(draft.reading, i); } }), el('p', { text: l.text }), sel]));
    });
  }
  render();
  V.peopleScreen = { refresh: render, stop: stop };
})();
