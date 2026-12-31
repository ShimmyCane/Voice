"""Voice — a character's voice with Pocket TTS. Used by make_audio.py; nothing here reads or writes the page's files.

How it works: Pocket TTS copies the voice AND the mood of a short sound clip. So each mood gets its own clip, made from one
free recording (tools/voices/) by changing pitch, body size, ups and downs, pace and loudness. Every line is then said
several times and the best take is kept: right words first, then the person's own pitch, pace and tone.
The profile fields are described in js/profile.js; the limits below are the same as in js/fx.js and js/profile.js.
"""
import hashlib, json, math, re
from pathlib import Path
import numpy as np
import soundfile as sf

SR = 24000
VOICES = Path(__file__).resolve().parent / 'voices'
ENGINE = 'pocket-2026-01-26/3'      # change the last number when this file changes how a voice sounds: all audio is then stale
FX = {'pitch': (-12, 12, 0), 'size': (-100, 100, 0), 'melody': (0, 200, 100), 'growl': (0, 100, 0), 'shiver': (0, 100, 0), 'whisper': (0, 100, 0), 'robot': (0, 100, 0), 'radio': (0, 100, 0), 'echo': (0, 100, 0)}
MOOD = {'speed': (.6, 1.5, 1), 'pitch': (-6, 6, 0), 'melody': (-80, 80, 0), 'loud': (-12, 6, 0), 'whisper': (0, 80, 0), 'shiver': (0, 60, 0), 'growl': (0, 60, 0), 'pause': (0, 2.5, .35)}
LIVELY = 4.4        # semitones a voice normally moves around its average
SYLLABLES = 5.0     # a second, at normal speed, pauses not counted


def limit(v, s):
    try:
        v = float(v)
    except (TypeError, ValueError):
        return s[2]
    return max(s[0], min(s[1], v)) if math.isfinite(v) else s[2]


def catalogue():
    return json.loads((VOICES / 'voices.json').read_text(encoding='utf-8'))


def recipe(profile, mood):
    """Every number that shapes how this person sounds in this mood. Its text is part of the fingerprint of a line."""
    v = profile.get('voice') or {}; f = v.get('fx') or {}; m = (profile.get('moods') or {}).get(mood) or {}
    fx = {k: limit(f.get(k), s) for k, s in FX.items()}; md = {k: limit(m.get(k), s) for k, s in MOOD.items()}
    made = v.get('made') if isinstance(v.get('made'), dict) else None
    if made:
        high, bright, clear, quick = (limit(made.get(k), (-100, 100, 0)) for k in ('high', 'bright', 'clear', 'quick'))
        person = int(abs(limit(made.get('person'), (-1e9, 1e9, 1)))) % 100000; hz = 165 * 2 ** (high / 120)
    else:                      # a named Kokoro voice: af_heart = American woman, bm_george = British man
        base = v.get('base') if re.fullmatch(r'[a-z]{2}_[a-z]+', str(v.get('base'))) else 'af_heart'
        person = int(hashlib.sha256(base.encode()).hexdigest()[:6], 16); bright = clear = quick = 0
        hz = (200 if base[1] == 'f' else 112) * 2 ** ((person % 41 - 20) / 120)
    cat = catalogue(); clip = v.get('clip')
    if clip not in cat:        # the nearest recordings in pitch, then this person's own pick among them
        def far(k):
            c = cat[k]
            return abs(12 * math.log2(hz / c['hz'])) + 3 * (c['english'] != ('b' if v.get('english') == 'b' else 'a')) + 4 * (c['kind'] == ('m' if hz > 175 else 'f' if hz < 125 else ''))
        near = sorted(cat, key=lambda k: (far(k), k)); near = [k for k in near if far(k) <= far(near[0]) + 3.5]; clip = near[person % len(near)]
    speed = max(.5, min(2, limit(v.get('speed'), (.5, 1.6, 1)) * md['speed']))
    add = lambda k: round(max(FX[k][0], min(FX[k][1], fx[k] + md[k])), 3)
    return {'clip': clip, 'hz': round(hz * 2 ** ((fx['pitch'] + md['pitch']) / 12), 1), 'size': fx['size'], 'melody': add('melody'), 'bright': bright, 'clear': clear,
            'speed': round(speed * 2 ** (quick / 400), 3), 'loud': md['loud'], 'whisper': add('whisper'), 'shiver': add('shiver'), 'growl': add('growl'), 'robot': fx['robot'], 'radio': fx['radio'], 'echo': fx['echo']}


def respell(text, words):
    for w in words if isinstance(words, list) else []:
        if isinstance(w, list) and len(w) > 1 and w[0] and w[1]:
            text = re.sub(r'(?<!\w)' + re.escape(str(w[0])) + r'(?!\w)', lambda _: str(w[1]), text, flags=re.I)
    return text


def fingerprint(rec, spoken):
    return hashlib.sha256(json.dumps([ENGINE, rec, spoken], sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:12]


# ---- sound -------------------------------------------------------------------------------------------------------
def look(x):
    import pyworld as pw
    f, t = pw.harvest(x, SR, f0_floor=60, f0_ceil=620); return f, t, pw.cheaptrick(x, f, t, SR), pw.d4c(x, f, t, SR)


def middle(f):
    f = f[f > 0]; return float(np.median(f)) if len(f) else 0.


def semis(a, b):
    return 12 * math.log2(a / b) if a > 0 and b > 0 else 0.


def rebuild(parts, hz=None, melody=1., size=1., pace=1., bright=0, breath=0., shiver=0., robot=0., growl=0., seed=1):
    """Put a voice together again from its pitch, mouth shape and breath, with changes."""
    import pyworld as pw
    f, t, sp, ap = parts; v = f > 0; mid = middle(f); n = sp.shape[1]; time = np.arange(len(f)) * .005 / pace
    if mid:
        g = (hz or mid) * (np.maximum(f, 1) / mid) ** (melody * (1 - robot)) * 2 ** (shiver * 1.6 * np.sin(2 * np.pi * 6 * time) / 12)
        if growl: g = g * (1 + growl * .1 * (np.random.default_rng(seed).random(len(f)) - .5))
        f = np.where(v, np.clip(g, 45, 900), 0.)
    if size != 1:
        i = np.clip(np.arange(n) * size, 0, n - 1); k = i.astype(int); w = i - k; k1 = np.minimum(k + 1, n - 1)
        sp = np.ascontiguousarray(sp[:, k] * (1 - w) + sp[:, k1] * w); ap = np.ascontiguousarray(ap[:, k] * (1 - w) + ap[:, k1] * w)
    if bright: sp = np.ascontiguousarray(sp * 10 ** (np.clip(np.log2(np.maximum(np.arange(n) * SR / 2 / (n - 1), 1) / 1000), 0, 2) * bright / 100 * 3 / 10))
    if breath: ap = np.ascontiguousarray(np.clip(ap + (1 - ap) * breath, 0, 1))
    y = pw.synthesize(f, sp, ap, SR, 5. / pace)
    return y


def loudness(x):
    e = x[:len(x) // 480 * 480].reshape(-1, 480); p = (e ** 2).mean(1) if len(e) else np.array([1e-12]); p = p[p > p.max() * 1e-3]; return 10 * math.log10(p.mean() + 1e-12)


def trim(x, before=.03, after=.09):
    i = np.where(np.abs(x) > .02 * np.abs(x).max())[0]; return x[max(0, i[0] - int(before * SR)):i[-1] + int(after * SR)] if len(i) else x


def tone(parts):
    """The colour of a voice in 24 numbers, without its pitch and loudness: tells one mouth from another."""
    f, _, sp, _ = parts; s = np.log(sp[f > 0] + 1e-12)
    if not len(s): return np.zeros(24)
    edge = np.geomspace(4, sp.shape[1] - 1, 25).astype(int); b = np.stack([s[:, a:max(a + 1, z)].mean(1) for a, z in zip(edge, edge[1:])], 1); b -= b.mean(1, keepdims=True); return b.mean(0)


def clip_for(rec):
    """The mood clip Pocket TTS copies."""
    c = catalogue()[rec['clip']]; x, r = sf.read(VOICES / (rec['clip'] + '.ogg'), dtype='float64'); assert r == SR
    p = look(x); mid = middle(p[0]); f = p[0][p[0] > 0]; moves = float(np.std(12 * np.log2(f / mid))); up = semis(rec['hz'], mid)
    y = rebuild(p, hz=rec['hz'] * 2 ** (-1 / 12), melody=min(2.2, rec['melody'] / 100 * LIVELY / moves), size=2 ** (rec['size'] / 100 * .6 - .03 * up), pace=max(.7, min(1.35, rec['speed'])),
                bright=rec['bright'], breath=min(.6, max(0, -rec['clear']) / 300 + rec['whisper'] / 250))
    return y / np.abs(y).max() * .7 * 10 ** (min(0, rec['loud']) / 20 * 1.6)


def finish(x, parts, rec, seed):
    """Pull the best take to the person's own pitch and pace, add effects and set the loudness of the mood."""
    off = semis(rec['hz'], middle(parts[0])); pace = 1.
    if rec['spoken']:
        got = rec['spoken'] / max(.3, voiced_time(x)); want = SYLLABLES * rec['speed']; pace = max(.85, min(1.2, math.sqrt(want / got)))
        if .93 < pace < 1.08: pace = 1.
    if abs(off) > .5 or pace != 1 or any(rec[k] for k in ('whisper', 'shiver', 'growl', 'robot')):
        shift = off - math.copysign(.4, off) if abs(off) > .5 else 0
        x = rebuild(parts, hz=middle(parts[0]) * 2 ** (shift / 12), pace=pace, breath=min(.9, rec['whisper'] / 100), shiver=rec['shiver'] / 100, robot=rec['robot'] / 100, growl=rec['growl'] / 100, seed=seed)
    n = len(x); t = np.arange(n) / SR
    if rec['growl']: a = rec['growl'] / 100; x = np.tanh(x / np.abs(x).max() * (1 + 4 * a)) * (1 - .35 * a * (.5 + .5 * np.sin(2 * np.pi * 31 * t)))
    if rec['robot']: a = rec['robot'] / 100; d = int(.008 * SR); y = x * (1 - .6 * a + .84 * a * np.sin(2 * np.pi * 70 * t)); y[d:] += .55 * a * y[:-d].copy(); x = y
    if rec['radio']:
        a = rec['radio'] / 100; q = np.fft.rfft(x); h = np.fft.rfftfreq(n, 1 / SR); y = np.fft.irfft(q * (1 / (1 + (450 / np.maximum(h, 1)) ** 6)) * (1 / (1 + (h / 2600) ** 4)), n); s = lambda z: z / (np.sqrt((z ** 2).mean()) + 1e-9)
        x = (1 - a) * s(x) + a * s(np.tanh(s(y) * 1.5) + np.random.default_rng(seed).normal(0, .03, n))
    if rec['echo']:
        a = rec['echo'] / 100; k = int(SR * (.5 + 1.3 * a)); ir = np.random.default_rng(5).normal(0, 1, k) * np.exp(-6 * np.arange(k) / k); ir[:int(.02 * SR)] = 0; ir *= .8 * a / np.sqrt((ir ** 2).sum()); ir[0] = 1
        m = n + k; x = np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(ir, m), m)
    x = x * 10 ** ((-21 + rec['loud'] - loudness(x)) / 20)
    return x * min(1, .95 / np.abs(x).max())


def voiced_time(x):
    e = np.convolve(np.abs(x), np.ones(480) / 480, 'same'); return float((e > .04 * e.max()).sum()) / SR


# ---- words -------------------------------------------------------------------------------------------------------
NUMBERS = dict(zip('0 1 2 3 4 5 6 7 8 9 10 12 100'.split(), 'zero one two three four five six seven eight nine ten twelve hundred'.split()))
SAME = {'gonna': 'going to', 'wanna': 'want to', 'mr': 'mister', 'mrs': 'missus', 'dr': 'doctor', 'ok': 'okay', "goin'": 'going', "nothin'": 'nothing'}


def plain(s):
    w = re.sub(r"[^a-z0-9' ]", ' ', s.lower().replace('’', "'").replace("'s ", 's ')).split(); return ' '.join(SAME.get(x, NUMBERS.get(x, x.strip("'"))) for x in w).split()


def wrong_words(said, heard):
    a, b = plain(said), plain(heard); d = list(range(len(b) + 1))
    for x in a:
        o = d[:]; d[0] += 1
        for j, y in enumerate(b): d[j + 1] = min(o[j + 1] + 1, d[j] + 1, o[j] + (x != y))
    return d[-1]


def syllables(s):
    return sum(max(1, len(re.findall(r'[aeiouy]+', re.sub(r'(?<=[a-z]{2})e\b', '', w)))) for w in plain(s))


def pieces(text, most=170):
    """Long lines are said in parts: whole sentences together, up to about ten seconds."""
    out = []
    for s in re.findall(r'[^.!?…]+[.!?…]*["”’\')]*\s*|[.!?…]+', text):
        while len(s) > most:
            cut = max(s.rfind(', ', 40, most), s.rfind('; ', 40, most)); cut = cut + 1 if cut > 0 else s.rfind(' ', 1, most)
            if cut < 1: cut = most
            out.append(s[:cut]); s = s[cut:]
        if out and len(out[-1]) + len(s) <= most: out[-1] += s
        else: out.append(s)
    return [s.strip() for s in out if re.search(r'\w', s)]


def opening(s):
    """The model swallows a short opening ("Hello. I am...", "Well, my..."). In quote marks it says it. Never at the very end: then it does not stop."""
    m = re.match(r'(\w[^,.!?…"“”]*([,.!?…]+))(\s+\w.*)', s, re.S); return f'"{m[1]}"{m[3]}' if m and len(m[1].split()) < (3 if m[2] == ',' else 4) else s


def word_times(x, text, start):
    """Estimated: a line's words share its sounding time by length, so pauses fall between words, not in them."""
    e = np.convolve(np.abs(x), np.ones(960) / 960, 'same'); on = np.cumsum(e > .04 * e.max()).astype(float); on /= on[-1]; w = text.split(); n = np.array([len(re.sub(r'\W', '', a)) + 1. for a in w]); c = np.concatenate([[0], np.cumsum(n) / n.sum()])
    at = np.searchsorted(on, c * .9999) / SR; return [[a, round(start + float(p), 3), round(start + float(q), 3)] for a, p, q in zip(w, at, at[1:])]


# ---- the models --------------------------------------------------------------------------------------------------
class Speaker:
    def __init__(self, folder):
        import sherpa_onnx as so
        d = lambda n: str(Path(folder) / n); c = so.OfflineTtsConfig(); c.model.num_threads = 1; self.so = so
        c.model.pocket = so.OfflineTtsPocketModelConfig(lm_flow=d('lm_flow.int8.onnx'), lm_main=d('lm_main.int8.onnx'), encoder=d('encoder.onnx'), decoder=d('decoder.int8.onnx'), text_conditioner=d('text_conditioner.onnx'), vocab_json=d('vocab.json'), token_scores_json=d('token_scores.json'))
        self.tts = so.OfflineTts(c)

    def say(self, text, clip, seed):
        g = self.so.GenerationConfig(); g.reference_audio = clip.astype(np.float32); g.reference_sample_rate = SR; g.num_steps = 4; g.extra = {'seed': str(seed)}
        return trim(np.array(self.tts.generate(text, g).samples, np.float64))


class Listener:
    def __init__(self, folder):
        import sherpa_onnx as so
        d = lambda n: str(Path(folder) / n); self.rec = so.OfflineRecognizer.from_whisper(encoder=d('base.en-encoder.int8.onnx'), decoder=d('base.en-decoder.int8.onnx'), tokens=d('base.en-tokens.txt'), num_threads=1)

    def hear(self, x):
        n = int(len(x) * 16000 / SR); q = np.fft.rfft(np.concatenate([x, np.zeros(SR // 2)])); m = int((len(x) + SR // 2) * 16000 / SR); y = np.fft.irfft(q[:m // 2 + 1], m) * m / (len(x) + SR // 2)
        s = self.rec.create_stream(); s.set_option('max_tokens_per_second', '20'); s.accept_waveform(16000, y.astype(np.float32)); self.rec.decode_stream(s); return s.result.text.strip()


def take(speaker, listener, text, rec, clip, home, seed):
    """One try at a piece of text, with its marks. Lower is better."""
    x = speaker.say(opening(text), clip, seed); p = look(x); hz = middle(p[0]); said = syllables(text) / max(.3, voiced_time(x))
    heard = listener.hear(x) if listener else ''; bad = wrong_words(text, heard) if listener else 0; off = semis(hz, rec['hz']); rate = 12 * math.log2(max(.1, said / (SYLLABLES * rec['speed']))); colour = float(np.sqrt(((tone(p) - home) ** 2).mean()))
    return {'seed': seed, 'audio': x, 'parts': p, 'hz': hz, 'off': off, 'wrong': bad, 'heard': heard, 'colour': colour, 'mark': 4 * bad + .8 * abs(off) + .25 * abs(rate) + 2 * colour + (8 if len(x) < .25 * SR or abs(rate) > 9 else 0)}
