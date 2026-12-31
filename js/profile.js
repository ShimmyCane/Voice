/* Voice — a character profile: a person, the voice they have, and how each mood changes it. No page code here.
   "voice" and the numbers in each mood are what you hear. "design" and each mood's "direct" say the same in plain words.
   { voiceProfile: 1, id, name, icon, about, design,
     who:     { wants, from, hides, habit },
     voice:   a recipe as in V.cleanVoice (js/core.js); voice.clip picks the recording in tools/voices/ that the finished
              audio starts from ('' = chosen by the traits),
     moods:   { <name>: { when, direct, speed, pitch, melody, loud, whisper, shiver, growl, pause } },   changes, not totals
     reading: [ { text, mood } ] } */
(function (root) {
  'use strict';
  //           lowest highest normal
  var MOOD = { speed: [0.6, 1.5, 1], pitch: [-6, 6, 0], melody: [-80, 80, 0], loud: [-12, 6, 0], whisper: [0, 80, 0], shiver: [0, 60, 0], growl: [0, 60, 0], pause: [0, 2.5, 0.35] };
  var WHEN = ['plain', 'exclaim', 'question', 'quiet'], MAX_LINES = 200;
  function str(v, n) { return typeof v === 'string' ? Array.from(v.trim()).slice(0, n).join('') : ''; }
  function num(v, s) { v = v == null || v === '' ? NaN : Number(v); return isFinite(v) ? Math.max(s[0], Math.min(s[1], v)) : s[2]; }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  function clean(p, cleanVoice) {
    p = p || {}; var moods = {}, w = p.who || {};
    Object.keys(p.moods || {}).slice(0, 8).forEach(function (k) {
      var m = p.moods[k] || {}, name = str(k, 20), o = { when: WHEN.indexOf(m.when) >= 0 ? m.when : '', direct: str(m.direct, 200) };
      if (!name || name === '__proto__') return;
      for (var x in MOOD) o[x] = num(m[x], MOOD[x]);
      moods[name] = o;
    });
    if (!Object.keys(moods).length) moods.plain = clean({ moods: { plain: { when: 'plain' } } }, cleanVoice).moods.plain;
    var first = Object.keys(moods)[0];
    return { voiceProfile: 1, id: str(p.id, 40), name: str(p.name, 30) || 'Someone', icon: str(p.icon, 5) || '🙂', about: str(p.about, 600), design: str(p.design, 600),
      who: { wants: str(w.wants, 200), from: str(w.from, 200), hides: str(w.hides, 200), habit: str(w.habit, 200) },
      voice: cleanVoice(p.voice), moods: moods,
      reading: (Array.isArray(p.reading) ? p.reading : []).slice(0, MAX_LINES).map(function (l) { return { text: str(l && l.text, 600), mood: l && typeof l.mood === 'string' && has(moods, l.mood) ? l.mood : first }; }).filter(function (l) { return l.text; }) };
  }

  // The recipe for one line: the person's own voice, moved by the mood.
  function voiceFor(p, mood, cleanVoice) {
    var m = has(p.moods, mood) ? p.moods[mood] : p.moods[Object.keys(p.moods)[0]], v = JSON.parse(JSON.stringify(p.voice)), f = v.fx;
    v.speed *= m.speed; f.pitch += m.pitch; f.melody += m.melody; f.whisper += m.whisper; f.shiver += m.shiver; f.growl += m.growl;
    return { voice: cleanVoice(v), gain: Math.pow(10, m.loud / 20), pause: m.pause };
  }

  // Plain text -> lines with a mood, by simple rules. An AI's own reading is better; this lets anything be read at once.
  function direct(text, p) {
    var names = Object.keys(p.moods);
    function pick(w) { return names.filter(function (n) { return p.moods[n].when === w; })[0]; }
    var plain = pick('plain') || names[0], out = [];
    String(text).split(/\n+/).forEach(function (par) {
      (par.match(/[^.!?…]+[.!?…]*["”’')]*\s*|[.!?…]+/g) || []).forEach(function (s) {
        s = s.trim(); if (!s) return;
        var last = out[out.length - 1];
        if (!/[\p{L}\p{N}]/u.test(s) || (last && /\b(Mr|Mrs|Ms|Dr|St)\.$/.test(last.text))) { if (last) last.text += (/[\p{L}\p{N}]/u.test(s) ? ' ' : '') + s; return; }
        var end = s.replace(/["”’')]+$/, ''), w = /!$/.test(end) ? 'exclaim' : /\?$/.test(end) ? 'question' : /(…|\.\.\.)$|^\(/.test(end) ? 'quiet' : 'plain';
        while (s.length > 600) { var at = s.lastIndexOf(' ', 600); at = at > 0 ? at : 600; out.push({ text: s.slice(0, at), mood: plain }); s = s.slice(at).trim(); }
        out.push({ text: s, mood: pick(w) || plain });
      });
    });
    return out.slice(0, MAX_LINES);
  }

  // Finds the profile inside an AI's whole answer (it may add words or a code fence around it).
  function parse(answer) {
    var a = answer.indexOf('{'), b = answer.lastIndexOf('}'), d;
    if (a < 0 || b < a) throw new Error('no profile in it');
    d = JSON.parse(answer.slice(a, b + 1));
    if (d.voiceProfile !== 1) throw new Error('not a character profile');
    return d;
  }

  // The request to give to any AI. speakers: "af_heart, ..."; sounds: lines describing the accent ids; example: a profile.
  function prompt(about, text, speakers, sounds, example) {
    return ['You are a voice director casting a voice actor. Turn the person below into a character profile and answer with one JSON object only.', '',
      'THE PERSON: ' + about.trim(), '',
      'First decide who they are: what they want, what they hide, and where the two pull against each other. The voice must show that, not a stereotype of a place or a group. Invent an original person; never imitate a real one.', '',
      'FIELDS',
      '- voiceProfile: 1. name, icon (one emoji), about (the description above).',
      '- who: { wants, from, hides, habit }. habit is one thing they do when they talk. One short sentence each.',
      '- design: 1 or 2 sentences: age, size of voice, texture, pitch, pace, energy, accent, attitude. Only what can be heard.',
      '- voice: made: an invented speaker { high, bright, clear (low = husky), quick, person }, each -100..100 with 0 average (a child is high 75 to 95, a grown man -50 to -80), person any whole number. english "a" American or "b" British, speed 0.5-1.6 (1 normal),',
      '  melody (borrow the rhythm of one of: ' + speakers + ', or "") and amount 0-100,',
      '  rules: accent, { <sound id>: { to: IPA, where: any | start | end | coda } }. Use few. Sound ids: ' + sounds,
      '  words: [[word, respelled]], fx: pitch -12..12, size -100 (tiny body) .. 100 (huge), melody 0-200 (100 normal, more = livelier), growl, shiver, whisper, robot, radio, echo 0-100.',
      '- moods: 4 to 6 named moods this person really has. Each has when (plain | exclaim | question | quiet, or ""), direct (an acting note in plain words), and changes from their normal voice:',
      '  speed 0.6-1.5 (multiplies), pitch -6..6, melody -80..80, loud -12..6 (dB), whisper 0-80, shiver 0-60, growl 0-60, pause 0-2.5 (seconds after the line). Keep changes small; exactly one mood is "plain".',
      text.trim() ? '- reading: the text below cut into lines, [{ text, mood }]. Keep every word. Change mood where the thought changes, not on every line.' : '- reading: 6 to 10 lines this person would say to introduce themselves, [{ text, mood }], in their own words.', '',
      'EXAMPLE of the shape:', JSON.stringify(example)].concat(text.trim() ? ['', 'TEXT TO READ:', text.trim()] : []).join('\n');
  }
  root.VoiceProfile = { MOOD: MOOD, clean: clean, voiceFor: voiceFor, direct: direct, parse: parse, prompt: prompt };
})(typeof window !== 'undefined' ? window : globalThis);
