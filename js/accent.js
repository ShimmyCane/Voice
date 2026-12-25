/* Voice — the accent builder's rules. No page code here, so it can be tested on its own.
   Text becomes speech sounds (IPA) in js/live_worker.js; an accent then swaps some of them before the model speaks.
   rules: { <sound id>: { to: 'IPA', where: 'any' | 'start' | 'end' | 'coda' } }   coda = not before a vowel
   words: [ [from, to] ]   respell whole words before they become sounds ("water" -> "wahta") */
(function (root) {
  'use strict';
  // Every symbol the voice model knows. It silently drops anything else, so the page must refuse the rest.
  var KNOWN = ';:,.!?—…"()“” \u0303ʣʥʦʨᵝꭧAIOQSTWYᵊabcdefhijklmnopqrstuvwxyzɑɐɒæβɔɕçɖðʤəɚɛɜɟɡɥɨɪʝɯɰŋɳɲɴøɸθœɹɾɻʁɽʂʃʈʧʊʋʌɣɤχʎʒʔˈˌːʰʲ↓→↗↘ᵻ';
  var C = 'consonant', W = 'vowel';
  // id, letters, example word, IPA it covers (US and UK), ideas for swapping: [IPA, what it sounds like]
  var SOUNDS = [
    ['r', 'r', 'red', ['ɹ'], [['ʁ', 'throaty r, as in French'], ['r', 'rolled r'], ['ɾ', 'one-tap r, as in Spanish'], ['ɻ', 'curled-back r'], ['w', 'w: "wed"'], ['l', 'l: "led"']], C],
    ['th', 'th', 'think', ['θ'], [['s', 's: "sink"'], ['t', 't: "tink"'], ['f', 'f: "fink"'], ['z', 'z: "zink"'], ['ʈ', 'curled-back t']], C],
    ['dh', 'th', 'this', ['ð'], [['z', 'z: "zis"'], ['d', 'd: "dis"'], ['v', 'v: "vis"'], ['ɖ', 'curled-back d']], C],
    ['w', 'w', 'water', ['w'], [['v', 'v: "vater"'], ['ʋ', 'between v and w']], C],
    ['v', 'v', 'very', ['v'], [['w', 'w: "wery"'], ['b', 'b: "berry"'], ['f', 'f: "ferry"'], ['ʋ', 'between v and w'], ['β', 'soft b, as in Spanish']], C],
    ['h', 'h', 'house', ['h'], [['x', 'raspy h, as in loch'], ['ɸ', 'blown h, as in Fuji']], C],
    ['t', 't', 'time', ['t'], [['ʈ', 'curled-back t'], ['ʔ', 'swallowed t'], ['d', 'd: "dime"'], ['ts', 'ts: "tsime"']], C],
    ['tt', 'tt', 'butter (American)', ['ɾ'], [['t', 'crisp t'], ['ʔ', 'swallowed t'], ['r', 'rolled r']], C],
    ['d', 'd', 'day', ['d'], [['ɖ', 'curled-back d'], ['t', 't: "tay"'], ['dz', 'dz: "dzay"']], C],
    ['s', 's', 'sun', ['s'], [['ʃ', 'sh: "shun"'], ['z', 'z: "zun"'], ['θ', 'th: "thun"'], ['ɛs', 'es: "esun"']], C],
    ['z', 'z', 'zoo', ['z'], [['s', 's: "soo"'], ['dʒ', 'j: "joo"']], C],
    ['sh', 'sh', 'ship', ['ʃ'], [['s', 's: "sip"'], ['tʃ', 'ch: "chip"'], ['ʂ', 'curled-back sh'], ['ɕ', 'bright sh, as in Japanese']], C],
    ['ch', 'ch', 'cheese', ['tʃ'], [['ʃ', 'sh: "sheese"'], ['ts', 'ts: "tseese"'], ['ʨ', 'bright ch, as in Japanese']], C],
    ['j', 'j', 'jump', ['dʒ'], [['ʒ', 'soft j, as in French'], ['j', 'y: "yump"'], ['tʃ', 'ch: "chump"']], C],
    ['zh', 's', 'measure', ['ʒ'], [['z', 'z'], ['ʃ', 'sh'], ['dʒ', 'j']], C],
    ['y', 'y', 'yes', ['j'], [['dʒ', 'j: "jes"'], ['ʝ', 'buzzy y']], C],
    ['k', 'k', 'cat', ['k'], [['ɡ', 'g: "gat"'], ['x', 'raspy, as in loch'], ['kʰ', 'puffy k']], C],
    ['g', 'g', 'good', ['ɡ'], [['k', 'k: "kood"'], ['ɣ', 'soft g, as in Spanish'], ['x', 'raspy, as in Dutch']], C],
    ['p', 'p', 'pig', ['p'], [['b', 'b: "big"'], ['f', 'f: "fig"'], ['pʰ', 'puffy p']], C],
    ['b', 'b', 'boy', ['b'], [['p', 'p: "poy"'], ['v', 'v: "voy"'], ['β', 'soft b, as in Spanish']], C],
    ['f', 'f', 'fish', ['f'], [['p', 'p: "pish"'], ['v', 'v: "vish"'], ['ɸ', 'blown f']], C],
    ['l', 'l', 'lion', ['l'], [['ɹ', 'r: "rion"'], ['w', 'w: "wion"'], ['ʎ', 'ly: "lyion"'], ['ɾ', 'one-tap r']], C],
    ['m', 'm', 'moon', ['m'], [['n', 'n: "noon"'], ['b', 'b: "boon"']], C],
    ['n', 'n', 'nose', ['n'], [['ɲ', 'ny: "nyose"'], ['ŋ', 'ng'], ['m', 'm: "mose"']], C],
    ['ng', 'ng', 'sing', ['ŋ'], [['n', 'n: "sin"'], ['ŋɡ', 'ng + g'], ['ŋk', 'nk: "sink"']], C],

    ['ee', 'ee', 'see', ['iː', 'i'], [['ɪ', 'short i: "sih"'], ['eɪ', 'ay: "say"'], ['əi', 'uh-ee']], W],
    ['i', 'i', 'sit', ['ɪ', 'ᵻ'], [['iː', 'ee: "seat"'], ['ɛ', 'e: "set"'], ['ə', 'uh: "sut"'], ['ɨ', 'dark i, as in Russian']], W],
    ['e', 'e', 'bed', ['ɛ'], [['ɪ', 'i: "bid"'], ['æ', 'a: "bad"'], ['eɪ', 'ay: "bade"'], ['e', 'pure e, as in Spanish']], W],
    ['a', 'a', 'cat', ['æ', 'a'], [['ɛ', 'e: "ket"'], ['ɑː', 'ah: "caht"'], ['a', 'pure a, as in Spanish'], ['æə', 'long a: "ca-uht"']], W],
    ['u', 'u', 'cup', ['ʌ'], [['ʊ', 'oo: "coop", short'], ['a', 'a: "cap"'], ['ɔ', 'o: "cop"'], ['ə', 'uh']], W],
    ['o', 'o', 'hot', ['ɑː', 'ɒ', 'ɑ'], [['ɔ', 'round o'], ['a', 'a: "hat"'], ['oʊ', 'oh: "hoat"'], ['æ', 'flat a']], W],
    ['aw', 'aw', 'law', ['ɔː', 'ɔ', 'oː'], [['ɑː', 'ah: "lah"'], ['oʊ', 'oh: "low"'], ['ʊə', 'oo-uh']], W],
    ['oo', 'oo', 'moon', ['uː', 'u'], [['y', 'French u, as in tu'], ['ʊ', 'short oo'], ['ɯ', 'flat oo, as in Japanese'], ['ɪu', 'ih-oo']], W],
    ['uu', 'oo', 'book', ['ʊ'], [['uː', 'long oo: "booook"'], ['ʌ', 'u: "buck"']], W],
    ['er', 'ir', 'bird', ['ɜː', 'ɜ'], [['ɛr', 'e + rolled r'], ['œ', 'French eu'], ['ɔɪ', 'oy: "boyd"'], ['ʌ', 'u: "bud"']], W],
    ['err', '-er', 'sister (American)', ['ɚ'], [['ə', 'no r: "sistuh"'], ['a', 'ah: "sista"'], ['ɛr', 'e + rolled r'], ['œʁ', 'French -eur']], W],
    ['uh', 'a', 'about', ['ə', 'ɐ'], [['a', 'ah: "ahbout"'], ['ɛ', 'e: "ebout"'], ['œ', 'French eu'], ['ʊ', 'oo']], W],
    ['ay', 'ay', 'day', ['eɪ'], [['aɪ', 'eye: "die"'], ['e', 'pure e, as in Spanish'], ['ɛ', 'e: "deh"'], ['iː', 'ee: "dee"']], W],
    ['ai', 'i', 'my', ['aɪ'], [['ɔɪ', 'oy: "moy"'], ['ɑː', 'ah: "mah"'], ['eɪ', 'ay: "may"'], ['ʌɪ', 'uh-ee']], W],
    ['oh', 'o', 'go', ['oʊ', 'əʊ'], [['o', 'pure o, as in Spanish'], ['aʊ', 'ow: "gow"'], ['əʊ', 'British oh'], ['uː', 'oo: "goo"']], W],
    ['ow', 'ou', 'house', ['aʊ'], [['uː', 'oo: "hoose"'], ['ʌʊ', 'uh-oo'], ['æʊ', 'flat ow'], ['ɑː', 'ah: "hahs"']], W],
    ['oy', 'oy', 'boy', ['ɔɪ'], [['aɪ', 'eye: "buy"'], ['ɔ', 'o: "baw"'], ['oi', 'oh-ee']], W]
  ].map(function (s) { return { id: s[0], label: s[1], ex: s[2], ipa: s[3], ideas: s[4], type: s[5] }; });

  var BY_IPA = {}, BY_ID = {};
  SOUNDS.forEach(function (s) { BY_ID[s.id] = s; s.ipa.forEach(function (p) { BY_IPA[p] = s; }); });
  var WHERE = [['any', 'Everywhere'], ['start', 'Start of words'], ['end', 'End of words'], ['coda', 'Not before a vowel']];
  // two-symbol sounds first, then a symbol with its length mark, then single symbols
  var SPLIT = /tʃ|dʒ|aɪ|eɪ|oʊ|əʊ|aʊ|ɔɪ|eə|[^\s]ː|[^\s]/gu;
  var LETTER = /[\p{L}ː]/u, STRESS = /[ˈˌ]/;
  var VOWEL = /^[aeiouyɑɐɒæɔəɚɛɜɨɪɯøœʊʌɤᵻ]/;

  function split(ph) { return ph.match(SPLIT) || []; }
  function isSound(p) { return LETTER.test(p) && !STRESS.test(p); }

  // "ðə ɹˈɛd" -> [ [ {ipa, id, to, changed} ... ] ... ], one list per spoken word
  function apply(ph, rules) {
    rules = rules || {};
    return ph.split(/\s+/).filter(Boolean).map(function (word) {
      var parts = split(word), idx = [];
      parts.forEach(function (p, i) { if (isSound(p)) idx.push(i); });
      return parts.map(function (p, i) {
        var s = isSound(p) ? BY_IPA[p] : null, r = s && Object.prototype.hasOwnProperty.call(rules, s.id) ? rules[s.id] : null, out = { ipa: p, id: s ? s.id : '', to: p, changed: false };
        if (!r) return out;
        var n = idx.indexOf(i), next = idx[n + 1];
        var ok = r.where === 'start' ? n === 0 : r.where === 'end' ? n === idx.length - 1
          : r.where === 'coda' ? next == null || !VOWEL.test(parts[next]) : true;
        if (ok) { out.to = r.to; out.changed = r.to !== p; }
        return out;
      });
    });
  }
  function join(words) { return words.map(function (w) { return w.map(function (x) { return x.to; }).join(''); }).filter(Boolean).join(' '); }

  function respell(text, words) {
    (words || []).forEach(function (w) {
      if (!w[0] || !w[1]) return;
      var esc = w[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      text = text.replace(new RegExp('(^|[^\\p{L}\\p{N}])' + esc + '(?![\\p{L}\\p{N}])', 'giu'), function (m, before) { return before + w[1]; });
    });
    return text;
  }
  // The symbols in a typed sound that the model does not know.
  function unknown(s) { return Array.from(s).filter(function (c) { return KNOWN.indexOf(c) < 0; }); }

  root.VoiceAccent = { SOUNDS: SOUNDS, BY_ID: BY_ID, WHERE: WHERE, apply: apply, join: join, respell: respell, unknown: unknown };
})(typeof window !== 'undefined' ? window : globalThis);
