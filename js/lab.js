/* Voice — the Voice Lab (home screen). A voice = a speaker + an accent you build + a character.
   The draft being worked on is kept on the device too, so a reload loses nothing. Making the sound: V.speak in js/core.js. */
(function () {
  'use strict';
  var V = window.Voice, $ = V.$, el = V.el, A = window.VoiceAccent;
  // Kokoro's voices, by where they come from. The first letter of the id is the language, the second f or m.
  var SPEAKERS = [
    ['American', 'af_heart af_bella af_nicole af_aoede af_kore af_sarah af_nova af_sky af_alloy af_jessica af_river am_michael am_fenrir am_puck am_echo am_eric am_liam am_onyx am_adam am_santa'],
    ['British', 'bf_emma bf_isabella bf_alice bf_lily bm_george bm_fable bm_lewis bm_daniel'],
    ['French', 'ff_siwis'], ['Spanish', 'ef_dora em_alex em_santa'], ['Italian', 'if_sara im_nicola'], ['Portuguese', 'pf_dora pm_alex pm_santa'],
    ['Hindi', 'hf_alpha hf_beta hm_omega hm_psi'], ['Japanese', 'jf_alpha jf_gongitsune jf_nezumi jf_tebukuro jm_kumo'],
    ['Chinese', 'zf_xiaobei zf_xiaoni zf_xiaoxiao zf_xiaoyi zm_yunjian zm_yunxi zm_yunxia zm_yunyang']
  ].map(function (g) { return { name: g[0], ids: g[1].split(' ') }; });
  var INVENT = '✨ Invent';
  function nice(id) { var n = id.slice(3); return (id.charAt(1) === 'f' ? '👩 ' : '👨 ') + n.charAt(0).toUpperCase() + n.slice(1); }
  function where(v) { return v.made ? INVENT : groupOf(v.base).name; }
  function groupOf(id) { return SPEAKERS.filter(function (g) { return g.ids.indexOf(id) >= 0; })[0] || SPEAKERS[0]; }

  var LINES = ['I think the red car is over there, brother!', 'Would you like a little water with your cheese?', 'Who is that knocking at my door this very morning?'];
  var CHARACTERS = [
    ['🐻', 'Giant', { pitch: -6, size: 85, growl: 15, echo: 15 }], ['🐭', 'Mouse', { pitch: 7, size: -80 }], ['🤖', 'Robot', { robot: 85, melody: 20 }],
    ['👻', 'Ghost', { whisper: 65, shiver: 45, echo: 70 }], ['👹', 'Monster', { pitch: -8, size: 70, growl: 80 }], ['📻', 'Old radio', { radio: 100 }],
    ['👵', 'Old and shaky', { pitch: 2, size: -10, shiver: 55, whisper: 15, melody: 120 }], ['🧚', 'Fairy', { pitch: 5, size: -45, melody: 160, echo: 35 }]
  ];
  var KNOBS = [
    ['pitch', 'Pitch', '🐘', '🐦', function (v) { return v > 0 ? '+' + v : v; }], ['size', 'Body size', '🐭', '🦣'], ['melody', 'Ups and downs', '😐', '🎢', function (v) { return v + '%'; }],
    ['growl', 'Growl', '🙂', '🐯'], ['shiver', 'Shiver', '🙂', '🥶'], ['whisper', 'Whisper', '🗣️', '🤫'], ['robot', 'Robot', '🙂', '🤖'], ['radio', 'Old radio', '🙂', '📻'], ['echo', 'Echo', '🏠', '🏔️']
  ];

  var draft = V.cleanVoice(V.settings.labDraft || {}), tab = 'speaker', group = where(draft), openSound = '', job = 0, playing = false, lastMade = null;
  function dirty() { var s = V.find('voices', draft.id); return s ? JSON.stringify(s) !== JSON.stringify(V.cleanVoice(draft)) : JSON.stringify(V.cleanVoice(draft)) !== JSON.stringify(V.cleanVoice({})); }
  function touched() { V.settings.labDraft = draft; V.save(); renderShelf(); }

  /* ---------- say it ---------- */
  function status(m) { $('labStatus').textContent = m; }
  function setPlaying(on) { playing = on; $('labPlay').textContent = on ? '⏹' : '▶'; $('labPlay').setAttribute('aria-label', on ? 'Stop' : 'Say it'); }
  function stop() { job++; V.stopClip(); setPlaying(false); status(''); }
  function say(voice, text) {
    text = (text || '').trim(); if (!text) { status('Type something to say first.'); return; }
    stop(); try { V.audio(); } catch (e) { V.logError('Web Audio: ' + e.message); return; }
    var me = job; setPlaying(true);
    V.speak(voice, text, 1, function (m) { if (me === job) status(m); }).then(function (r) {
      if (me !== job) return;
      lastMade = { r: r, name: voice.name || 'voice' }; $('labWav').disabled = false;
      status(''); V.playClip(r.audio, r.rate, function () { if (me === job) setPlaying(false); });
    }).catch(function (e) {
      V.logError('Voice maker: ' + (e && e.message || e)); if (me !== job) return;
      setPlaying(false); status('The voice could not be made. The first time needs the internet.');
    });
  }
  function sayDraft() { say(V.cleanVoice(draft), $('labText').value); }
  function sayAgain() { if (VoiceLive.ready()) sayDraft(); }      // after a change, only once the voice maker is there
  $('labPlay').addEventListener('click', function () { if (playing) stop(); else sayDraft(); });
  $('labPlain').addEventListener('click', function () { say(V.cleanVoice({ base: draft.base, made: draft.made, english: !draft.made && draft.base.charAt(0) === 'b' ? 'b' : 'a' }), $('labText').value); });
  $('labWav').addEventListener('click', function () { if (lastMade) V.download(V.wav(lastMade.r.audio, lastMade.r.rate), lastMade.name); });

  /* ---------- my voices, name, face ---------- */
  function load(v) { stop(); draft = V.cleanVoice(v); group = where(draft); openSound = ''; render(); touched(); }
  function renderShelf() {
    V.shelf($('labShelf'), 'voices', draft, dirty(), function (v) { load(v || {}); });
    $('labSave').textContent = dirty() || !draft.id ? '💾 Save' : '✓ Saved';
  }
  $('labSave').addEventListener('click', function () {
    if (!draft.name) { draft.name = 'Voice ' + (V.lab.voices.length + 1); $('labName').value = draft.name; }
    if (!draft.id) draft.id = V.uid('v');
    if (V.put('voices', V.cleanVoice(draft))) status('Saved. You can use it in the English stories.');
    touched();
  });
  $('labName').addEventListener('input', function () { draft.name = $('labName').value.trim(); touched(); });
  V.iconPicker($('labIcon'), $('labIcons'), '🙂 🧔 👵 👸 🤴 🧙 🧛 🧜 🤠 🏴‍☠️ 👽 🤖 👻 👹 🐻 🐺 🦊 🐭 🐸 🐯 🦁 🐲 🦉 🐟', function (i) { draft.icon = i; touched(); });
  $('labText').value = V.settings.labLine || LINES[0];
  var typing = 0;
  $('labText').addEventListener('input', function () { V.settings.labLine = $('labText').value; V.save(); clearTimeout(typing); typing = setTimeout(renderSounds, 350); });
  LINES.forEach(function (l, i) { $('labLines').appendChild(el('button', { class: 'chip', text: 'Line ' + (i + 1), onclick: function () { $('labText').value = l; V.settings.labLine = l; V.save(); renderSounds(); } })); });

  /* ---------- the three tools ---------- */
  V.each($('labTabs').children, function (b) { b.addEventListener('click', function () { tab = b.dataset.tab; render(); }); });
  function render() {
    $('labName').value = draft.name; $('labIcon').textContent = draft.icon;
    V.each($('labTabs').children, function (b) { b.classList.toggle('on', b.dataset.tab === tab); b.setAttribute('aria-pressed', b.dataset.tab === tab ? 'true' : 'false'); });
    var box = $('labTool'); box.innerHTML = '';
    ({ speaker: speakerTool, accent: accentTool, character: characterTool })[tab](box);
    renderShelf();
  }

  function speakerTool(box) {
    box.appendChild(el('div', { class: 'chips' }, [{ name: INVENT }].concat(SPEAKERS).map(function (g) { return el('button', { class: 'chip' + (g.name === group ? ' on' : ''), text: g.name, onclick: function () { group = g.name; if (group === INVENT && !draft.made) { draft.made = VoiceInvent.clean({ person: Math.floor(Math.random() * 100000) }); touched(); } render(); } }); })));
    if (group === INVENT) { box.appendChild(el('p', { class: 'hint', text: 'A new person who does not exist.' })); V.madeTool(box, draft, function () { touched(); sayAgain(); }); } else {
    var ids = SPEAKERS.filter(function (g) { return g.name === group; })[0].ids;
    box.appendChild(el('div', { class: 'tiles' }, ids.map(function (id) {
      return el('button', { class: 'tile' + (id === draft.base && !draft.made ? ' on' : ''), 'data-base': id, text: nice(id), onclick: function () { draft.base = id; draft.made = null; draft.english = id.charAt(0) === 'b' ? 'b' : 'a'; touched(); render(); sayAgain(); } });
    })));
    if (group !== 'American' && group !== 'British') box.appendChild(el('p', { class: 'hint', text: 'This speaker learned to talk in ' + group + ', and will read your English.' }));
    }
    box.appendChild(V.slider({ label: 'Talking speed', lo: '🐢', hi: '🐇', min: 0.5, max: 1.6, step: 0.05, value: draft.speed, neutral: 1, show: function (v) { return v.toFixed(2) + '×'; }, input: function (v) { draft.speed = v; }, change: function () { touched(); sayAgain(); } }));
  }

  /* accent */
  function soundName(s) { return s.label + ' as in ' + s.ex; }
  function accentTool(box) {
    box.appendChild(el('div', { class: 'field' }, [el('b', { text: 'Start from' }), el('div', { class: 'seg small' }, [['a', 'American'], ['b', 'British']].map(function (e) {
      return el('button', { class: draft.english === e[0] ? 'on' : '', text: e[1], onclick: function () { draft.english = e[0]; touched(); render(); sayAgain(); } });
    }))]));

    var sel = el('select', { id: 'accMelody', 'aria-label': 'Borrow the melody of' }, [el('option', { value: '', text: 'Nobody: keep the speaker\'s own' })].concat(SPEAKERS.map(function (g) {
      return el('optgroup', { label: g.name }, g.ids.map(function (id) { return el('option', { value: id, text: g.name + ' · ' + nice(id) }); }));
    })));
    sel.value = draft.melody;
    sel.addEventListener('change', function () { draft.melody = sel.value; touched(); render(); sayAgain(); });
    box.appendChild(el('label', { class: 'field' }, [el('b', { text: '🎵 Borrow the melody of' }), sel]));
    if (draft.melody) box.appendChild(V.slider({ label: 'How much', lo: '🤏', hi: '💯', min: 0, max: 100, step: 5, value: draft.amount, show: function (v) { return v + '%'; }, input: function (v) { draft.amount = v; }, change: function () { touched(); sayAgain(); } }));

    box.appendChild(el('h3', { text: 'Tap a sound to change it' }));
    box.appendChild(el('div', { class: 'heard', id: 'accHeard', 'aria-live': 'polite' }));
    ['consonant', 'vowel'].forEach(function (type) {
      box.appendChild(el('div', { id: 'accEdit-' + type }));      // the editor opens just above the group it belongs to
      box.appendChild(el('div', { class: 'sounds' }, A.SOUNDS.filter(function (s) { return s.type === type; }).map(function (s) {
        return el('button', { class: 'snd ' + type, 'data-snd': s.id, 'aria-label': soundName(s), onclick: function () { edit(s.id, true); } });
      })));
    });

    box.appendChild(el('h3', { text: 'My words' }));
    var list = el('div', { id: 'accWords' }), from = el('input', { type: 'text', placeholder: 'water', 'aria-label': 'Word', maxlength: 40 }), to = el('input', { type: 'text', placeholder: 'wahta', 'aria-label': 'Say it like', maxlength: 60 });
    draft.words.forEach(function (w, i) { list.appendChild(el('div', { class: 'wordRow' }, [el('span', { text: w[0] + ' → ' + w[1] }), el('button', { class: 'mini', text: '✖', 'aria-label': 'Remove ' + w[0], onclick: function () { draft.words.splice(i, 1); touched(); render(); } })])); });
    box.appendChild(list);
    box.appendChild(el('form', { class: 'wordRow', onsubmit: function (e) { e.preventDefault(); if (!from.value.trim() || !to.value.trim()) return; draft.words.push([from.value.trim(), to.value.trim()]); touched(); render(); } }, [from, el('span', { text: '→' }), to, el('button', { class: 'btn', text: 'Add', onclick: function () { this.form.requestSubmit(); } })]));

    box.appendChild(el('div', { class: 'row' }, [
      el('button', { text: '🎲 Surprise me', onclick: function () { surprise(); touched(); render(); sayAgain(); } }),
      el('button', { text: '🧽 Clear accent', onclick: function () { draft.rules = {}; draft.words = []; draft.melody = ''; openSound = ''; touched(); render(); } })
    ]));
    paintSounds(); renderSounds(); if (openSound) edit(openSound);
  }
  function paintSounds() {
    V.each(document.querySelectorAll('.snd'), function (b) {
      var s = A.BY_ID[b.dataset.snd], r = draft.rules[s.id]; b.innerHTML = '';
      b.classList.toggle('changed', !!r); b.classList.toggle('open', s.id === openSound);
      b.appendChild(el('b', { text: s.label + (r ? ' → ' + (r.to || '🚫') : '') })); b.appendChild(el('small', { text: s.ex }));
    });
  }
  // The typed line as the speaker will say it. Changed sounds are coloured; tap one to edit it.
  var soundsJob = 0;
  function renderSounds() {
    var box = $('accHeard'); if (!box) return;
    var me = ++soundsJob;
    V.soundsFor(draft, $('labText').value.slice(0, 300)).then(function (words) {
      if (me !== soundsJob || !$('accHeard')) return; box = $('accHeard'); box.innerHTML = '';
      words.forEach(function (w) {
        box.appendChild(el('span', { class: 'hw' }, w.map(function (x) {
          return x.id ? el('button', { class: 'hs' + (x.changed ? ' changed' : ''), text: x.to || '·', 'aria-label': soundName(A.BY_ID[x.id]), onclick: function () { edit(x.id, true); } }) : el('span', { class: 'hx', text: x.to });
        })));
      });
    }).catch(function (e) { V.logError('Sounds: ' + e.message); });
  }
  function edit(id, scroll) {
    openSound = id; paintSounds();
    var s = A.BY_ID[id], r = draft.rules[id], box = $('accEdit-' + s.type); $('accEdit-consonant').innerHTML = $('accEdit-vowel').innerHTML = '';
    function set(to) {
      if (to == null) delete draft.rules[id]; else draft.rules[id] = { to: to, where: (draft.rules[id] || {}).where || 'any' };
      touched(); edit(id); renderSounds();
      if (VoiceLive.ready()) say(V.cleanVoice(draft), s.ex.replace(/\s*\(.*\)/, '') + '.');
    }
    function opt(to, text) { return el('button', { class: 'chip' + ((r ? r.to : null) === to ? ' on' : ''), text: text, onclick: function () { set(to); } }); }
    var own = el('input', { type: 'text', maxlength: 6, placeholder: 'ʁ', 'aria-label': 'Type your own sound symbol', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' }), msg = el('span', { class: 'hint' });
    if (r && r.to && !s.ideas.some(function (i) { return i[0] === r.to; })) own.value = r.to;
    box.appendChild(el('div', { class: 'editor' }, [
      el('div', { class: 'editHead' }, [el('b', { text: '“' + s.label + '” as in ' + s.ex }), el('button', { class: 'mini', text: '✖', 'aria-label': 'Close', onclick: function () { openSound = ''; box.innerHTML = ''; paintSounds(); } })]),
      el('div', { class: 'chips' }, [opt(null, 'Normal')].concat(s.ideas.map(function (i) { return opt(i[0], i[1]); }), [opt('', '🚫 leave it out')])),
      el('form', { class: 'wordRow', onsubmit: function (e) {
        e.preventDefault(); var t = own.value.trim(), bad = A.unknown(t); if (!t) return;
        if (bad.length) { msg.textContent = 'The voice does not know ' + bad.join(' ') + '.'; return; }
        set(t);
      } }, [el('span', { text: 'My own' }), own, el('button', { class: 'btn', text: 'Use', onclick: function () { this.form.requestSubmit(); } }), msg]),
      r ? el('div', { class: 'chips' }, A.WHERE.map(function (w) { return el('button', { class: 'chip' + (r.where === w[0] ? ' on' : ''), text: w[1], onclick: function () { r.where = w[0]; touched(); edit(id); renderSounds(); sayAgain(); } }); })) : null
    ]));
    if (scroll) box.firstChild.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function surprise() {
    draft.rules = {}; openSound = '';
    // common sounds, so the change is easy to hear
    'r th dh w v h t s l i a oh ay ai er'.split(' ').sort(function () { return Math.random() - 0.5; }).slice(0, 5).forEach(function (id) { draft.rules[id] = { to: pick(A.BY_ID[id].ideas)[0], where: 'any' }; });
    draft.melody = pick(pick(SPEAKERS.slice(1)).ids); draft.amount = 60 + 5 * Math.floor(Math.random() * 9);
  }

  /* character */
  function characterTool(box) {
    var rows = {};
    function put(fx) { draft.fx = VoiceFx.clean(fx); KNOBS.forEach(function (k) { rows[k[0]].set(draft.fx[k[0]]); }); touched(); sayAgain(); }
    box.appendChild(el('div', { class: 'tiles small' }, CHARACTERS.map(function (c) { return el('button', { class: 'tile', text: c[0] + ' ' + c[1], onclick: function () { put(c[2]); } }); })));
    KNOBS.forEach(function (k) {
      var sp = VoiceFx.SPEC[k[0]];
      box.appendChild(rows[k[0]] = V.slider({ label: k[1], lo: k[2], hi: k[3], min: sp[0], max: sp[1], value: draft.fx[k[0]], neutral: sp[2], show: k[4], input: function (v) { draft.fx[k[0]] = v; }, change: function () { touched(); sayAgain(); } }));
    });
    box.appendChild(el('div', { class: 'row' }, [el('button', { text: '🧽 Clear character', onclick: function () { put({}); } })]));
  }

  render();
  V.speakers = SPEAKERS.reduce(function (a, g) { return a.concat(g.ids); }, []);
  V.labScreen = { refresh: render, stop: stop,
    open: function (person) {      // a character's voice, opened here as a new voice
      if (!V.okToLeave('voices', draft, dirty())) return;
      var v = V.cleanVoice(person.voice); v.id = ''; v.name = person.name; v.icon = person.icon; load(v); location.hash = 'lab';
    } };
})();
