/* Voice — the Sound Lab: make a sound effect from up to three layers, save it, and use it in the stories
   in place of a built-in one. The sound itself is made in js/sound.js (playMade). */
(function () {
  'use strict';
  var V = window.Voice, $ = V.$, el = V.el, S = window.VoiceSound;
  var STARTERS = [
    ['🐻', 'Growl', { layers: [{ src: 'sawtooth', from: 85, to: 55, len: 1.2, fade: 12, wobRate: 23, wobDepth: 55, bright: 900 }, { src: 'noise', from: 300, to: 200, len: 1.1, fade: 15, vol: 45 }] }],
    ['🔔', 'Bell', { echo: 40, layers: [{ from: 1180, to: 1175, len: 1.6, fade: 0 }, { from: 2950, to: 2940, len: 0.7, fade: 0, vol: 25 }] }],
    ['✨', 'Magic', { echo: 50, layers: [{ src: 'triangle', from: 700, to: 2600, len: 0.12, repeats: 8, gap: 0.08, vol: 50 }, { from: 2000, to: 4200, len: 0.8, delay: 0.5, fade: 30, vol: 25 }] }],
    ['🌬️', 'Wind', { layers: [{ src: 'noise', from: 300, to: 800, len: 2.6, fade: 50, wobRate: 0.8, wobDepth: 60 }] }],
    ['🦘', 'Boing', { layers: [{ src: 'triangle', from: 160, to: 520, len: 0.7, fade: 2, wobRate: 14, wobDepth: 60 }] }],
    ['🚀', 'Zap', { echo: 25, layers: [{ src: 'square', from: 2400, to: 120, len: 0.35, fade: 0, bright: 5000 }] }],
    ['🐎', 'Clip-clop', { layers: [{ from: 900, to: 500, len: 0.06, fade: 0, repeats: 8, gap: 0.24 }, { src: 'noise', from: 1500, to: 900, len: 0.05, fade: 0, repeats: 8, gap: 0.24, vol: 50 }] }],
    ['👻', 'Spooky', { echo: 80, layers: [{ from: 300, to: 620, len: 2, fade: 45, wobRate: 5, wobDepth: 20, vol: 45 }, { src: 'noise', from: 500, to: 1200, len: 2.2, fade: 60, vol: 35 }] }]
  ];
  function hz(v) { return v < 1000 ? Math.round(v) + ' Hz' : (v / 1000).toFixed(1) + ' kHz'; }
  function sec(v) { return v.toFixed(2) + ' s'; }
  function pct(v) { return Math.round(v); }
  //        key         name             low   high  curved  show   only when
  var KNOBS = [
    ['from', 'Starts at', '🐘', '🐦', 1, hz], ['to', 'Ends at', '🐘', '🐦', 1, hz], ['len', 'How long', '⚡', '🐌', 1, sec], ['fade', 'Fade in', '💥', '🌅', 0, pct],
    ['wobDepth', 'Wobble', '➖', '〰️', 0, pct], ['wobRate', 'Wobble speed', '🐢', '🐇', 1, function (v) { return v.toFixed(1); }, function (l) { return l.wobDepth > 0; }],
    ['bright', 'Brightness', '🌑', '☀️', 1, hz], ['repeats', 'How many times', '1', '12', 0, function (v) { return Math.round(v) + '×'; }], ['gap', 'Time between', '🐇', '🐢', 1, sec, function (l) { return l.repeats > 1; }],
    ['delay', 'Wait first', '0', '2', 0, sec], ['vol', 'Loudness', '🔈', '🔊', 0, pct]
  ];
  var draft = V.cleanEffect(V.settings.soundDraft || STARTERS[0][2]), at = 0, timer = 0;
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function dirty() {
    var s = V.find('effects', draft.id);
    return s ? !same(s, V.cleanEffect(draft)) : !STARTERS.some(function (x) { return same(V.cleanEffect(x[2]).layers, draft.layers); });
  }
  function touched() { V.settings.soundDraft = draft; V.save(); renderShelf(); }

  function play() {
    try {
      var secs = S.playMade(draft); clearTimeout(timer); $('sndPlay').textContent = '⏹'; $('sndPlay').setAttribute('aria-label', 'Stop'); timer = setTimeout(stop, secs * 1000);
    } catch (e) { V.logError('Sound: ' + e.message); }
  }
  function stop() { clearTimeout(timer); timer = 0; S.stopMade(); $('sndPlay').textContent = '▶'; $('sndPlay').setAttribute('aria-label', 'Play'); }
  $('sndPlay').addEventListener('click', function () { if (timer) stop(); else play(); });
  $('sndWav').addEventListener('click', function () { S.render(draft).then(function (r) { V.download(V.wav(r.audio, r.rate), draft.name || 'sound'); }).catch(function (e) { V.logError('Sound file: ' + e.message); }); });

  function load(e, silent) { stop(); draft = V.cleanEffect(e || { layers: [{}] }); at = 0; render(); touched(); if (!silent) play(); }
  function renderShelf() { V.shelf($('sndShelf'), 'effects', draft, dirty(), function (e) { load(e, !e); }); $('sndSave').textContent = dirty() || !draft.id ? '💾 Save' : '✓ Saved'; }
  function status(m) { $('sndStatus').textContent = m; }
  $('sndSave').addEventListener('click', function () {
    if (!draft.name) { draft.name = 'Sound ' + (V.lab.effects.length + 1); $('sndName').value = draft.name; }
    if (!draft.id) draft.id = V.uid('e');
    if (V.put('effects', V.cleanEffect(draft))) status('Saved.');
    touched(); renderUse();
  });
  $('sndName').addEventListener('input', function () { draft.name = $('sndName').value.trim(); touched(); });
  V.iconPicker($('sndIcon'), $('sndIcons'), '💥 🔔 ✨ 🌬️ 🐻 🐺 🐎 🐸 🐦 🐝 🦘 👻 🚀 ⚡ 🌊 🔥 🚪 🥁 🎺 🪄 💧 👣 🤖 🎉', function (i) { draft.icon = i; touched(); });

  STARTERS.forEach(function (s) { $('sndStart').appendChild(el('button', { class: 'tile', text: s[0] + ' ' + s[1], onclick: function () { if (!V.okToLeave('effects', draft, dirty())) return; load({ icon: s[0], name: s[1], echo: s[2].echo, layers: s[2].layers }); } })); });
  $('sndStart').appendChild(el('button', { class: 'tile', text: '🎲 Surprise me', onclick: function () {
    if (!V.okToLeave('effects', draft, dirty())) return;
    function layer() {
      var l = { src: S.SOURCES[Math.floor(Math.random() * S.SOURCES.length)][0] }, L = S.LAYER, r = Math.random;
      ['from', 'to'].forEach(function (k) { l[k] = 80 * Math.pow(40, r()); });
      l.len = 0.08 * Math.pow(15, r()); l.fade = r() < 0.6 ? 3 : r() * 70; l.wobDepth = r() < 0.5 ? 0 : r() * 80; l.wobRate = 2 * Math.pow(12, r()); l.bright = 600 * Math.pow(L.bright[1] / 600, r());
      l.repeats = r() < 0.6 ? 1 : 2 + Math.floor(r() * 6); l.gap = 0.06 + r() * 0.3; l.vol = 45 + r() * 35; return l;
    }
    load({ icon: '🎲', echo: Math.random() < 0.5 ? 0 : Math.random() * 70, layers: Math.random() < 0.5 ? [layer()] : [layer(), layer()] });
  } }));

  function render() {
    $('sndName').value = draft.name; $('sndIcon').textContent = draft.icon;
    var tabs = $('sndLayers'), box = $('sndTool'), l = draft.layers[at] || draft.layers[at = 0]; tabs.innerHTML = ''; box.innerHTML = '';
    draft.layers.forEach(function (x, i) { tabs.appendChild(el('button', { class: i === at ? 'on' : '', text: 'Layer ' + (i + 1), onclick: function () { at = i; render(); } })); });
    if (draft.layers.length < 3) tabs.appendChild(el('button', { text: '＋', 'aria-label': 'Add a layer', onclick: function () { draft.layers.push(V.cleanEffect({ layers: [{}] }).layers[0]); at = draft.layers.length - 1; touched(); render(); } }));
    box.appendChild(el('div', { class: 'chips' }, S.SOURCES.map(function (s) { return el('button', { class: 'chip' + (l.src === s[0] ? ' on' : ''), text: s[1], onclick: function () { l.src = s[0]; touched(); render(); play(); } }); })));
    KNOBS.forEach(function (k) {
      var L = S.LAYER[k[0]], lo = L[0], hi = L[1], curved = k[4];
      if (k[6] && !k[6](l)) return;
      function value(p) { return curved ? lo * Math.pow(hi / lo, p / 1000) : k[0] === 'repeats' ? Math.round(lo + (hi - lo) * p / 1000) : lo + (hi - lo) * p / 1000; }
      box.appendChild(V.slider({ label: k[1], lo: k[2], hi: k[3], min: 0, max: 1000, value: Math.round(1000 * (curved ? Math.log(l[k[0]] / lo) / Math.log(hi / lo) : (l[k[0]] - lo) / (hi - lo))), show: function (p) { return k[5](value(p)); },
        input: function (p) { l[k[0]] = value(p); }, change: function () { touched(); if (k[0] === 'wobDepth' || k[0] === 'repeats') render(); play(); } }));
    });
    box.appendChild(V.slider({ label: 'Echo (all layers)', lo: '🏠', hi: '🏔️', min: 0, max: 100, value: draft.echo, neutral: 0, input: function (v) { draft.echo = v; }, change: function () { touched(); play(); } }));
    if (draft.layers.length > 1) box.appendChild(el('div', { class: 'row' }, [el('button', { text: '🗑️ Remove layer ' + (at + 1), onclick: function () { draft.layers.splice(at, 1); at = 0; touched(); render(); } })]));
    renderShelf(); renderUse();
  }
  // Which story sounds play this effect instead of the built-in one.
  function renderUse() {
    var box = $('sndUse'), saved = V.find('effects', draft.id), swap = V.settings.sfxSwap; box.innerHTML = '';
    if (!saved) { box.appendChild(el('p', { class: 'hint', text: 'Save it first, then choose which story sounds it replaces.' })); return; }
    box.appendChild(el('div', { class: 'chips' }, S.effects.map(function (n) {
      return el('button', { class: 'chip' + (swap[n] === saved.id ? ' on' : ''), 'aria-pressed': swap[n] === saved.id ? 'true' : 'false', text: n, onclick: function () { if (swap[n] === saved.id) delete swap[n]; else swap[n] = saved.id; V.save(); renderUse(); } });
    })));
  }
  render();
  V.soundScreen = { refresh: render, stop: stop };
})();
