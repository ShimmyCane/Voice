/* Voice — recordings of characters made ahead of time by tools/make_audio.py (people/<id>.audio.js + audio/people.<id>.mp3).
   A line is played only if its words, the voice and the mood are still the ones that were recorded; otherwise find() says null
   and the page uses its draft voice. Nothing is downloaded except the small recording itself. */
(function () {
  'use strict';
  var V = window.Voice, A = window.VoiceAccent, player = new Audio(), timer = 0, wait = 0, now = null, blobs = {};
  var LIST = (window.VOICE_PEOPLE_AUDIO || []).map(function (r) {
    return { r: r, person: V.cleanPerson({ voice: r.recipe.voice, moods: r.recipe.moods }) };
  });
  // What is heard: accent rules and borrowed melodies are left out, because the recorded voice cannot follow them.
  function key(p, line) {
    var v = p.voice, m = p.moods[line.mood]; if (!m) return '';
    return JSON.stringify([v.made || v.base, v.english, v.clip, v.speed, v.fx, m.speed, m.pitch, m.melody, m.loud, m.whisper, m.shiver, m.growl, A.respell(line.text, v.words)]);
  }
  LIST.forEach(function (x) { x.keys = x.r.lines.map(function (l) { return key(x.person, l); }); });
  function url(r) { return blobs[r.src] || r.src + '?v=' + r.rev; }
  // -> { r: recording, start, end } or null
  function find(p, line) {
    var k = key(p, line);
    for (var i = 0; k && i < LIST.length; i++) { var at = LIST[i].keys.indexOf(k); if (at >= 0) return { r: LIST[i].r, at: at, start: LIST[i].r.lines[at].start, end: LIST[i].r.lines[at].end }; }
    return null;
  }
  function stop() { clearInterval(timer); clearTimeout(wait); now = null; player.pause(); }
  // Plays one line, then waits `pause` seconds. When `next` follows it in the same recording, the sound just runs on.
  function play(part, next, pause, done, failed) {
    var running = now && now.runsInto === part, me = { runsInto: next && next.r === part.r && next.at === part.at + 1 && Math.abs(next.start - part.end - pause) < 0.05 ? next : null };
    clearInterval(timer); clearTimeout(wait); now = me;
    function fail(e) { if (now === me) { stop(); failed(e); } }
    player.onerror = function () { fail(new Error('The recording could not load: ' + part.r.src)); };
    player.onended = function () { if (now === me) { clearInterval(timer); wait = setTimeout(done, 50); } };
    if (!running || player.paused) {
      var want = url(part.r); if (player.dataset.src !== part.r.src || player.error) { player.src = want; player.dataset.src = part.r.src; }
      player.currentTime = Math.max(0, part.start - 0.02);
      player.play().catch(function (e) { if (e.name !== 'AbortError') fail(e); });
    }
    timer = setInterval(function () {
      if (now !== me || player.seeking) return;
      if (me.runsInto) { if (player.currentTime >= me.runsInto.start - 0.03) { clearInterval(timer); done(); } }
      else if (player.currentTime >= part.end + 0.04) { clearInterval(timer); player.pause(); wait = setTimeout(done, pause * 1000); }
    }, 25);
  }
  // Brings the recording in while the card is being looked at, so it plays at once and without a network afterwards.
  function warm(p) {
    p.reading.concat().some(function (l) {
      var f = find(p, l); if (!f) return false;
      if (!(f.r.src in blobs) && location.protocol !== 'file:') {
        blobs[f.r.src] = ''; fetch(f.r.src + '?v=' + f.r.rev).then(function (x) { if (!x.ok) throw 0; return x.blob(); }).then(function (b) { blobs[f.r.src] = URL.createObjectURL(b); }).catch(function () { delete blobs[f.r.src]; });
      }
      return true;
    });
  }
  // Other texts this voice has recorded: [{ name, lines }]
  function readings(p) {
    return LIST.filter(function (x) { return x.r.reading && x.r.lines.length && key(p, x.r.lines[0]) === x.keys[0]; }).map(function (x) { return { name: x.r.reading.replace(/_/g, ' '), lines: x.r.lines.map(function (l) { return { text: l.text, mood: l.mood }; }) }; });
  }
  // The whole recording, if it is exactly this reading.
  function whole(p) {
    var f = p.reading.map(function (l) { return find(p, l); });
    return f.length && f.every(function (x, i) { return x && x.r === f[0].r && x.at === i; }) && f[0].r.lines.length === f.length ? f[0].r : null;
  }
  V.published = { find: find, play: play, stop: stop, warm: warm, readings: readings, whole: whole, url: url };
})();
