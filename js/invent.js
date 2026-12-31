/* Voice — invents speakers who do not exist, and a whole character from a few words. No page code, no download, no AI.
   style(made): traits (-100..100) + a person number -> the 256 numbers of a new Kokoro voice. The number picks a random person
   among the 24 ways real voices differ; the traits are then solved for, so a new number is another person of the same kind. */
(function (root) {
  'use strict';
  var T = ['high', 'bright', 'clear', 'quick'], SPREAD = 0.6, space = null;
  function table() {
    if (space) return space;
    var s = root.VOICE_SPACE, b = atob(s.data), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    var d = new Float32Array(u.buffer), K = s.ways, a = 256, c = a + K * 256, e = c + 4 * K;
    return (space = { K: K, mean: d.subarray(0, a), ways: d.subarray(a, c), J: d.subarray(c, e), back: d.subarray(e) });
  }
  function clean(m) {
    if (!m || typeof m !== 'object') return null;
    var o = {}; T.forEach(function (k) { var v = Number(m[k]); o[k] = isFinite(v) ? Math.max(-100, Math.min(100, v)) : 0; });
    var p = Number(m.person); o.person = isFinite(p) ? Math.abs(Math.round(p)) % 100000 : 1; return o;
  }
  function style(m) {
    var s = table(), K = s.K, y = new Float32Array(K), seed = (m.person + 1) * 2654435761 >>> 0, i, j;
    function rnd() { seed = (seed + 0x6D2B79F5) >>> 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
    for (i = 0; i < K; i++) y[i] = SPREAD * Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
    var miss = T.map(function (k, t) { var now = 0; for (var q = 0; q < K; q++) now += s.J[t * K + q] * y[q]; return m[k] / 50 - now; });
    for (i = 0; i < K; i++) for (j = 0; j < 4; j++) y[i] += s.back[i * 4 + j] * miss[j];
    var out = new Float32Array(s.mean); for (i = 0; i < K; i++) for (j = 0; j < 256; j++) out[j] += y[i] * s.ways[i * 256 + j];
    return out;
  }

  /* ---- a character from plain words: each word nudges the voice, or adds a mood ----
     [words, high, bright, clear, quick, body size, ups and downs, mood] */
  var WORDS = [
    ['child kid boy girl young little', 75, 25, 15, 10, -45, 20], ['small tiny short', 40, 20, 0, 5, -40, 0], ['baby toddler', 95, 25, 10, -10, -75, 30], ['teen teenage teenager', 30, 10, 0, 15, -10, 0],
    ['woman lady mother mom grandma grandmother queen princess', 45, 10, 5, 0, -5, 5], ['man father dad grandpa grandfather king prince', -55, -10, 0, 0, 5, 0],
    ['old elderly ancient aged grandma grandpa grandmother grandfather', -10, -20, -60, -40, 0, 0], ['big large huge giant tall', -60, -20, 0, -20, 60, 0],
    ['ambitious driven eager determined hungry', 5, 20, 20, 20, 0, 15, 'determined'], ['proud boastful show off showing brag bragging confident cocky vain', 5, 25, 15, 15, 0, 25, 'showing off'],
    ['innocent naive pure sweet gentle kind', 15, 5, 5, -5, -5, 10, 'wondering'], ['shy timid nervous afraid scared worried insecure', 10, -10, -20, -10, 0, -15, 'unsure'],
    ['happy cheerful joyful excited playful bubbly', 10, 25, 10, 20, 0, 30, 'delighted'], ['sad lonely tired grieving weary', -10, -25, -20, -35, 0, -30, 'low'],
    ['angry fierce mean cruel grumpy bitter', -15, 15, -20, 10, 10, 5, 'angry'], ['wise calm patient serious', -15, -10, 10, -30, 0, -15], ['sly sneaky clever cunning secretive', 0, 10, -10, -10, 0, 10, 'secret'],
    ['farm farmland farmer country village rural', 0, -5, -5, -10, 0, 10], ['soldier captain pirate sailor', -25, 0, -45, 0, 15, 0], ['husky rough gravelly hoarse raspy', -10, 0, -70, 0, 0, 0], ['loud noisy', 0, 30, 10, 5, 5, 15], ['quiet soft', 0, -25, -10, -10, 0, -10]
  ];
  var MOODS = {
    determined: { direct: 'chin up, meaning every word', speed: 0.94, melody: -10, loud: 1, pause: 0.5 }, 'showing off': { when: 'exclaim', direct: 'bursting with pride', speed: 1.12, pitch: 1.5, melody: 40, loud: 2, pause: 0.3 },
    wondering: { when: 'question', direct: 'open and curious', speed: 0.94, pitch: 0.5, melody: 15, loud: -1, pause: 0.7 }, unsure: { when: 'quiet', direct: 'nearly to themselves', speed: 0.85, pitch: -0.5, melody: -30, loud: -5, whisper: 18, pause: 0.9 },
    delighted: { when: 'exclaim', direct: 'cannot keep it in', speed: 1.12, pitch: 1.5, melody: 45, loud: 1.5, pause: 0.3 }, low: { when: 'quiet', direct: 'heavy, slow to go on', speed: 0.82, pitch: -1, melody: -35, loud: -4, pause: 1 },
    angry: { when: 'exclaim', direct: 'through the teeth', speed: 1.08, pitch: -0.5, melody: 10, loud: 4, growl: 18, pause: 0.4 }, secret: { when: 'quiet', direct: 'just between us', speed: 0.92, melody: -10, loud: -4, whisper: 40, pause: 0.7 }
  };
  // -> { profile, understood: [words it knew] }. rand gives the person number, so each tap meets somebody else.
  function character(about, person) {
    var words = about.toLowerCase().match(/[a-z]+/g) || [], t = [0, 0, 0, 0], size = 0, melody = 100, known = [], moods = { telling: { when: 'plain', direct: 'just talking' } }, taken = {};
    WORDS.forEach(function (r) {
      var hit = r[0].split(' ').filter(function (w) { return words.indexOf(w) >= 0; }); if (!hit.length) return;
      hit.forEach(function (w) { if (known.indexOf(w) < 0) known.push(w); });
      for (var i = 0; i < 4; i++) t[i] += r[i + 1]; size += r[5]; melody += r[6];
      if (r[7]) moods[r[7]] = MOODS[r[7]];
    });
    if (!moods.wondering) moods.wondering = MOODS.wondering;
    if (!moods['showing off'] && !moods.delighted && !moods.angry) moods.delighted = MOODS.delighted;
    if (!moods.unsure && !moods.low && !moods.secret) moods.unsure = MOODS.unsure;
    Object.keys(moods).forEach(function (k) { var w = moods[k].when; if (w) { if (taken[w]) moods[k] = Object.assign({}, moods[k], { when: '' }); taken[w] = 1; } });
    function has(k) { return k in moods; }
    var say = [['Hello. I am so glad you came.', 'telling']];
    if (has('showing off')) say.push(['Watch this! Nobody else can do it like me!', 'showing off']);
    if (has('delighted')) say.push(['Oh, this is the best day!', 'delighted']);
    if (has('angry')) say.push(['No! I have heard enough!', 'angry']);
    say.push(['Have you ever seen anything like it?', 'wondering']);
    if (has('unsure')) say.push(['Well... maybe I still have a lot to learn.', 'unsure']);
    if (has('low')) say.push(['It was a long time ago...', 'low']);
    if (has('secret')) say.push(['Come closer. I have something to tell you...', 'secret']);
    if (has('determined')) say.push(['One day, everyone will know my name.', 'determined']);
    return { understood: known, profile: { voiceProfile: 1, name: 'Someone new', icon: '🙂', about: about, voice: { made: clean({ high: t[0], bright: t[1], clear: t[2], quick: t[3], person: person }), fx: { size: Math.max(-70, Math.min(70, size * 0.6)), melody: Math.max(50, Math.min(160, melody)) } },
      moods: moods, reading: say.map(function (l) { return { text: l[0], mood: l[1] }; }) } };
  }
  root.VoiceInvent = { TRAITS: T, clean: clean, style: style, character: character };
})(typeof window !== 'undefined' ? window : globalThis);
