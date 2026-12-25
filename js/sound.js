/* Voice — sound effects and background tunes, all made with the Web Audio API (no sound files).
   VoiceSound.sfx(name)            play one effect: knock door wind birds axe steps growl splash waves howl bell gulp magic
                                   whistle cheer snore bubbles drip clink trumpet chirp roar crunch fiddle
   VoiceSound.music(style)         start a soft looping tune: japan korea china india france spain italy netherlands brazil australia
   VoiceSound.stopMusic()          stop the tune
   VoiceSound.setLevels(sfx, mus)  0..1 volumes
   VoiceSound.playMade(effect)     play an effect made in the Lab (up to three layers); render(effect) gives its samples
   VoiceSound.swap                 set by the page: name -> a made effect to play in its place, or null
   The context is created on the first call, which must come from a tap (iPad rule). */
(function () {
  'use strict';
  var ctx = null, sfxBus = null, musBus = null, noiseBuf = null, levels = { sfx: 0.5, mus: 0.18 };
  function ac() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      sfxBus = ctx.createGain(); sfxBus.gain.value = levels.sfx; sfxBus.connect(ctx.destination);
      musBus = ctx.createGain(); musBus.gain.value = levels.mus; musBus.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  function osc(type, f, t, dur, peak, out, a) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    env(g, t, a || 0.005, peak, dur); o.connect(g); g.connect(out || sfxBus);
    o.start(t); o.stop(t + (a || 0.005) + dur + 0.05);
    return o;
  }
  function noise(t, dur, peak, type, freq, q, out, a) {
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = type || 'lowpass'; f.frequency.setValueAtTime(freq || 1000, t); f.Q.value = q || 0.7;
    env(g, t, a || 0.005, peak, dur); s.connect(f); f.connect(g); g.connect(out || sfxBus);
    s.start(t, Math.random()); s.stop(t + (a || 0.005) + dur + 0.05);
    return f;
  }

  var SFX = {
    knock: function (t) { [0, 0.22, 0.44].forEach(function (d) { noise(t + d, 0.09, 0.9, 'lowpass', 420, 2); osc('sine', 110, t + d, 0.08, 0.6); }); },
    door: function (t) { var o = osc('sawtooth', 190, t, 1.0, 0.12, null, 0.05); o.frequency.linearRampToValueAtTime(260, t + 0.4); o.frequency.linearRampToValueAtTime(170, t + 0.8); noise(t + 0.9, 0.12, 0.5, 'lowpass', 300); },
    wind: function (t) { var f = noise(t, 2.2, 0.35, 'bandpass', 300, 3, null, 0.6); f.frequency.linearRampToValueAtTime(900, t + 1.2); f.frequency.linearRampToValueAtTime(400, t + 2.6); },
    birds: function (t) { [0, 0.18, 0.5, 0.65, 1.1].forEach(function (d, i) { var o = osc('sine', 2600 + i * 150, t + d, 0.08, 0.18); o.frequency.exponentialRampToValueAtTime(4200 - i * 100, t + d + 0.07); }); },
    axe: function (t) { [0, 0.6].forEach(function (d) { noise(t + d, 0.12, 0.5, 'highpass', 1500); osc('sine', 180, t + d, 0.15, 0.4); }); },
    steps: function (t) { for (var i = 0; i < 4; i++) noise(t + i * 0.32, 0.07, 0.5, 'lowpass', 600 - i * 40, 1); },
    growl: function (t) { var o = osc('sawtooth', 72, t, 1.1, 0.35, null, 0.1), lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 23; lg.gain.value = 18; lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + 1.3); o.frequency.linearRampToValueAtTime(55, t + 1.1); },
    splash: function (t) { var f = noise(t, 0.7, 0.6, 'lowpass', 3500, 0.8); f.frequency.exponentialRampToValueAtTime(250, t + 0.7); },
    waves: function (t) { var f = noise(t, 2.4, 0.3, 'lowpass', 350, 0.5, null, 1.0); f.frequency.linearRampToValueAtTime(900, t + 1.2); f.frequency.linearRampToValueAtTime(300, t + 3.2); },
    howl: function (t) { var o = osc('sine', 320, t, 1.8, 0.25, null, 0.3); o.frequency.linearRampToValueAtTime(620, t + 0.6); o.frequency.linearRampToValueAtTime(480, t + 1.9); },
    bell: function (t) { [0, 0.45].forEach(function (d) { osc('sine', 1180, t + d, 1.0, 0.2); osc('sine', 2950, t + d, 0.5, 0.06); }); },
    gulp: function (t) { var o = osc('sine', 320, t, 0.18, 0.5); o.frequency.exponentialRampToValueAtTime(110, t + 0.16); },
    whistle: function (t) { var o = osc('sine', 1900, t, 0.5, 0.25, null, 0.02); o.frequency.linearRampToValueAtTime(2500, t + 0.25); o.frequency.linearRampToValueAtTime(2100, t + 0.5); },
    cheer: function (t) { for (var i = 0; i < 7; i++) noise(t + i * 0.09, 0.7, 0.18, 'bandpass', 900 + (i % 3) * 350, 1.5, null, 0.15); },
    snore: function (t) { [0, 1.1].forEach(function (d) { var f = noise(t + d, 0.9, 0.35, 'lowpass', 350, 3, null, 0.35); f.frequency.linearRampToValueAtTime(160, t + d + 0.9); osc('sawtooth', 70, t + d + 0.45, 0.4, 0.08, null, 0.2); }); },
    bubbles: function (t) { for (var i = 0; i < 9; i++) { var o = osc('sine', 420 + Math.random() * 500, t + i * 0.11, 0.09, 0.2); o.frequency.exponentialRampToValueAtTime(1300 + Math.random() * 600, t + i * 0.11 + 0.08); } },
    drip: function (t) { var o = osc('sine', 1500, t, 0.18, 0.4, null, 0.002); o.frequency.exponentialRampToValueAtTime(600, t + 0.15); osc('sine', 900, t + 0.55, 0.15, 0.2, null, 0.002).frequency.exponentialRampToValueAtTime(420, t + 0.7); },
    clink: function (t) { [0, 0.16, 0.34].forEach(function (d, i) { osc('sine', 2300 + i * 380, t + d, 0.25, 0.15); osc('sine', 3700 + i * 200, t + d, 0.12, 0.06); }); },
    trumpet: function (t) { [[0, 392], [0.16, 392], [0.32, 392], [0.5, 523], [0.95, 659]].forEach(function (n) { var o = osc('sawtooth', n[1], t + n[0], n[0] > 0.9 ? 0.7 : 0.28, 0.14, null, 0.02); }); },
    chirp: function (t) { [0, 0.2, 0.4, 0.9, 1.1, 1.3].forEach(function (d) { osc('sine', 4200, t + d, 0.05, 0.12, null, 0.003); }); },
    roar: function (t) { var o = osc('sawtooth', 95, t, 1.5, 0.35, null, 0.08); o.frequency.linearRampToValueAtTime(60, t + 1.4); noise(t, 1.4, 0.35, 'lowpass', 700, 1, null, 0.08); },
    crunch: function (t) { for (var i = 0; i < 6; i++) noise(t + i * 0.28 + Math.random() * 0.06, 0.07, 0.45, 'highpass', 1800, 1); },
    fiddle: function (t) { [[0, 659], [0.2, 784], [0.4, 880], [0.6, 784], [0.8, 659], [1.1, 587]].forEach(function (n) { var o = osc('sawtooth', n[1], t + n[0], 0.3, 0.06, null, 0.03), l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 6; lg.gain.value = 5; l.connect(lg); lg.connect(o.frequency); l.start(t + n[0]); l.stop(t + n[0] + 0.4); }); },
    magic: function (t) { [0, 4, 7, 12, 16, 19, 24].forEach(function (s, i) { osc('triangle', 784 * Math.pow(2, s / 12), t + i * 0.07, 0.4, 0.12); }); }
  };

  /* ---- tunes: [beat, semitones from root, length in beats] patterns, one bar loop each ---- */
  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function pluck(m, t, dur, type, peak, cut) {
    var o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = type || 'triangle'; o.frequency.value = mtof(m);
    f.type = 'lowpass'; f.frequency.setValueAtTime(cut || 3000, t); f.frequency.exponentialRampToValueAtTime(400, t + dur);
    env(g, t, 0.004, peak || 0.5, dur); o.connect(f); f.connect(g); g.connect(musBus); o.start(t); o.stop(t + dur + 0.1);
  }
  function pad(m, t, dur, type, peak, trem) {
    [0, 0.08].forEach(function (det) {
      var o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = type || 'sawtooth'; o.frequency.value = mtof(m) * (1 + det / 100);
      f.type = 'lowpass'; f.frequency.value = 1400;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak || 0.12, t + 0.05); g.gain.setValueAtTime(peak || 0.12, t + dur - 0.06); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      if (trem) { var l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = trem; lg.gain.value = (peak || 0.12) * 0.4; l.connect(lg); lg.connect(g.gain); l.start(t); l.stop(t + dur); }
      o.connect(f); f.connect(g); g.connect(musBus); o.start(t); o.stop(t + dur + 0.05);
    });
  }
  function organ(m, t, dur, peak) { [1, 2, 4].forEach(function (h, i) { var o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = mtof(m) * h; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime((peak || 0.1) / (i + 1), t + 0.02); g.gain.linearRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(musBus); o.start(t); o.stop(t + dur + 0.05); }); }

  var STYLES = {
    // Japanese in-scale (miyako-bushi) on a koto-like pluck, slow
    japan: { bpm: 66, beats: 8, root: 62, play: function (b, t, sec) {
      var mel = [[0, 12], [1, 8], [2, 7], [3, 5], [4, 7], [5, 3], [6, 1], [7, 0]], scale = [0, 1, 5, 7, 8, 12];
      mel.forEach(function (n) { if (n[0] === b) pluck(62 + n[1], t, sec * 1.8, 'triangle', 0.45, 2500); });
      if (b % 4 === 0) pluck(50, t, sec * 3, 'triangle', 0.3, 900); void scale; } },
    // Korean pentatonic, gayageum-like pluck with a bend
    korea: { bpm: 72, beats: 6, root: 60, play: function (b, t, sec) {
      var mel = [9, 7, 5, 7, 2, 0]; pluck(60 + mel[b], t, sec * 1.6, 'triangle', 0.45, 2200); if (b === 0 || b === 3) pluck(48, t, sec * 2.5, 'triangle', 0.3, 800); } },
    // Chinese major pentatonic, guzheng-like run
    china: { bpm: 76, beats: 8, root: 62, play: function (b, t, sec) {
      var mel = [0, 2, 4, 7, 9, 7, 4, 2]; pluck(62 + mel[b], t, sec * 1.4, 'triangle', 0.4, 2800); if (b % 4 === 0) pluck(50, t, sec * 3, 'triangle', 0.3, 900); } },
    // French musette waltz on an accordion-like reed with tremolo
    france: { bpm: 150, beats: 6, root: 60, play: function (b, t, sec) {
      var bass = [48, null, null, 43, null, null], chord = [[64, 67], [64, 67], [64, 67], [62, 65], [62, 65], [62, 65]], mel = [76, 74, 72, 71, 72, 74];
      if (bass[b]) pad(bass[b], t, sec * 0.9, 'sawtooth', 0.09);
      if (b % 3) chord[b].forEach(function (m) { pad(m, t, sec * 0.5, 'sawtooth', 0.04, 6); });
      pad(mel[b], t, sec * 0.95, 'square', 0.035, 6); } },
    // Spanish Phrygian guitar arpeggio
    spain: { bpm: 112, beats: 8, root: 52, play: function (b, t, sec) {
      var arp = [52, 59, 64, 65, 64, 59, 53, 57]; pluck(arp[b], t, sec * 2, 'sawtooth', 0.22, 1800); if (b === 0 || b === 6) pluck(40, t, sec * 3, 'sawtooth', 0.2, 600); } },
    // Italian mandolin tremolo
    italy: { bpm: 84, beats: 4, root: 67, play: function (b, t, sec) {
      var mel = [79, 76, 77, 74]; for (var i = 0; i < 6; i++) pluck(mel[b], t + i * sec / 6, sec / 5, 'triangle', 0.25, 3500); if (b % 2 === 0) pluck(55, t, sec * 1.8, 'triangle', 0.3, 900); } },
    // Dutch barrel organ march
    netherlands: { bpm: 104, beats: 8, root: 60, play: function (b, t, sec) {
      var mel = [72, 76, 79, 76, 77, 74, 71, 74], bass = [48, 55, 48, 55, 50, 55, 43, 55]; organ(mel[b], t, sec * 0.8, 0.08); organ(bass[b], t, sec * 0.5, 0.06); } },
    // Indian raga-flavoured sitar-like pluck over a drone (Bhairav scale)
    india: { bpm: 68, beats: 8, root: 62, play: function (b, t, sec) {
      var mel = [0, 1, 4, 5, 7, 5, 4, 1]; pluck(62 + mel[b], t, sec * 1.8, 'sawtooth', 0.22, 2200);
      if (b === 0) pad(50, t, sec * 8, 'sawtooth', 0.05); if (b === 0 || b === 4) pluck(50, t, sec * 3, 'sawtooth', 0.2, 700); } },
    // Brazilian samba-style: bouncy guitar chords with a shaker
    brazil: { bpm: 112, beats: 8, root: 57, play: function (b, t, sec) {
      var bass = [45, null, 52, null, 47, null, 52, null], chord = [[57, 61, 64], [57, 61, 64], [59, 62, 66], [59, 62, 66]];
      if (bass[b]) pluck(bass[b], t, sec * 1.6, 'triangle', 0.4, 700);
      if (b % 2 === 1 || b === 2) chord[Math.floor(b / 2)].forEach(function (m) { pluck(m + 12, t, sec * 0.6, 'triangle', 0.11, 2600); });
      noise(t, 0.06, 0.18, 'highpass', 6000, 1, musBus); noise(t + sec / 2, 0.05, 0.1, 'highpass', 6000, 1, musBus); } },
    // Australian didgeridoo-like drone with clapsticks
    australia: { bpm: 96, beats: 8, root: 38, play: function (b, t, sec) {
      if (b === 0) { var o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain(), d = sec * 8;
        o.type = 'sawtooth'; o.frequency.value = mtof(38); f.type = 'lowpass'; f.frequency.value = 500; f.Q.value = 8;
        l.frequency.value = 1.5; lg.gain.value = 300; l.connect(lg); lg.connect(f.frequency);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.12, t + 0.2); g.gain.setValueAtTime(0.12, t + d - 0.2); g.gain.linearRampToValueAtTime(0.0001, t + d);
        o.connect(f); f.connect(g); g.connect(musBus); o.start(t); o.stop(t + d + 0.05); l.start(t); l.stop(t + d); }
      if (b % 2 === 0 || b === 5) noise(t, 0.05, 0.4, 'bandpass', 2500, 5, musBus); } }
  };
  /* ---- effects made in the Lab: plain numbers in, sound out ---- */
  var SOURCES = [['sine', 'Smooth'], ['triangle', 'Soft'], ['sawtooth', 'Buzzy'], ['square', 'Hollow'], ['noise', 'Windy']];
  //            lowest, highest, starting value
  var LAYER = { from: [30, 6000, 440], to: [30, 6000, 440], len: [0.03, 3, 0.5], fade: [0, 100, 5], wobRate: [0.5, 40, 6], wobDepth: [0, 100, 0], bright: [150, 12000, 12000],
    repeats: [1, 12, 1], gap: [0.03, 1.5, 0.25], delay: [0, 2, 0], vol: [0, 100, 70] };
  function made(c, e, t0, noiseB, out) {
    var end = t0, bus = c.createGain(); bus.connect(out);
    if (e.echo) { var dl = c.createDelay(1), fb = c.createGain(), wet = c.createGain(); dl.delayTime.value = 0.19; fb.gain.value = 0.2 + e.echo / 200; wet.gain.value = e.echo / 130; bus.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(out); }
    e.layers.forEach(function (l) {
      for (var i = 0; i < Math.round(l.repeats); i++) {
        var t = t0 + l.delay + i * l.gap, stop = t + l.len, g = c.createGain(), lp = c.createBiquadFilter(), src, pitch, a = Math.max(0.004, l.len * l.fade / 110), peak = Math.max(0.0002, l.vol / 100 * (l.src === 'sawtooth' || l.src === 'square' ? 0.7 : l.src === 'noise' ? 2.6 : 1.1));
        if (l.src === 'noise') {
          src = c.createBufferSource(); src.buffer = noiseB; src.loop = true;
          var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2; pitch = bp.frequency; src.connect(bp); bp.connect(lp);
        } else { src = c.createOscillator(); src.type = l.src; pitch = src.frequency; src.connect(lp); }
        pitch.setValueAtTime(l.from, t); pitch.exponentialRampToValueAtTime(l.to, stop);
        if (l.wobDepth) { var o = c.createOscillator(), og = c.createGain(); o.frequency.value = l.wobRate; og.gain.value = Math.min(l.from, l.to) * l.wobDepth / 220; o.connect(og); og.connect(pitch); o.start(t); o.stop(stop); }
        lp.type = 'lowpass'; lp.frequency.value = l.bright; lp.connect(g); g.connect(bus);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, Math.max(stop, t + a + 0.01));
        src.start(t); src.stop(stop + 0.03); if (stop > end) end = stop;
      }
    });
    return end + (e.echo ? 0.4 + e.echo / 70 : 0.05);
  }
  var playingMade = null;
  function stopMade() { if (playingMade) { playingMade.disconnect(); playingMade = null; } }
  function playMade(e) { ac(); stopMade(); playingMade = ctx.createGain(); playingMade.connect(sfxBus); var t = ctx.currentTime + 0.02; return made(ctx, e, t, noiseBuf, playingMade) - t; }
  function render(e) {      // -> Promise of { audio, rate }
    var rate = 44100, OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, last = 0;
    e.layers.forEach(function (l) { last = Math.max(last, l.delay + (Math.round(l.repeats) - 1) * l.gap + l.len); });
    var c = new OC(1, Math.ceil(rate * (last + (e.echo ? 0.4 + e.echo / 70 : 0.05))), rate), nb = c.createBuffer(1, rate * 2, rate), d = nb.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    var g = c.createGain(); g.gain.value = 0.5; g.connect(c.destination); made(c, e, 0, nb, g);
    return new Promise(function (ok, no) { c.oncomplete = function (ev) { ok({ audio: ev.renderedBuffer.getChannelData(0), rate: rate }); }; var p = c.startRendering(); if (p && p.catch) p.catch(no); });
  }

  var tune = null;
  function music(style) {
    var st = STYLES[style]; if (!st) return;
    ac();
    if (tune && tune.style === style) return;
    stopMusic();
    var sec = 60 / st.bpm, next = ctx.currentTime + 0.1, beat = 0;
    tune = { style: style, timer: setInterval(function () {
      while (next < ctx.currentTime + 0.5) { st.play(beat, next, sec); next += sec; beat = (beat + 1) % st.beats; }
    }, 120) };
  }
  function stopMusic() { if (tune) { clearInterval(tune.timer); tune = null; } }

  window.VoiceSound = {
    unlock: function () { try { ac(); } catch (e) { /* no Web Audio */ } },
    SOURCES: SOURCES, LAYER: LAYER, playMade: playMade, stopMade: stopMade, render: render, swap: null,
    sfx: function (name) { if (!SFX[name]) return; var mine = window.VoiceSound.swap && window.VoiceSound.swap(name); if (mine) { playMade(mine); return; } ac(); SFX[name](ctx.currentTime + 0.02); },
    music: music,
    stopMusic: stopMusic,
    playing: function () { return tune ? tune.style : ''; },
    styles: Object.keys(STYLES),
    effects: Object.keys(SFX),
    setLevels: function (s, m) { levels.sfx = s; levels.mus = m; if (ctx) { sfxBus.gain.value = s; musBus.gain.value = m; } }
  };
})();
