#!/usr/bin/env python3
"""Make js/people_space.js: the small table that lets the page invent new speakers.

A Kokoro voice is 256 numbers. This speaks one line with each of the 54 voices, measures it (pitch, brightness, clearness,
length), finds the 24 main ways the voices differ, and fits how those ways move the four measures. js/invent.js then solves
backwards: wanted traits -> a new voice.
Setup (outside the repo): pip install onnxruntime numpy; npm pack kokoro-js kokoro-q8-shards; config.json from kokoro-onnx
Run: python3 -I tools/make_people_space.py --model model_q8.onnx --voices <kokoro-js>/voices --config config.json   (about 1 minute)
"""
import argparse, base64, glob, json, os
from concurrent.futures import ThreadPoolExecutor
import numpy as np, onnxruntime as ort

LINE = "aɪ kæn kˈæɹi tˈuː bˈʌkɪts æt wˈʌns, ænd aɪ dˈoʊnt spˈɪl ɐ dɹˈɑːp."
WAYS, RIDGE, SR = 24, 6, 24000


def measure(x):
    pitch, clear = [], []
    for i in range(0, len(x) - 1440, 240):
        w = x[i:i + 1440]
        if (w ** 2).mean() < 2e-4: continue
        w = w - w.mean(); a = np.fft.irfft(np.abs(np.fft.rfft(w, 4096)) ** 2)[:500]; a = a / a[0] / (1 - np.arange(500) / 1440)
        lag = 50 + a[50:400].argmax()
        for k in range(51, lag):      # the shortest period nearly as good as the best one
            if a[k] > .88 * a[lag] and a[k] >= a[k - 1] and a[k] >= a[k + 1]: lag = k; break
        if a[lag] > .5: pitch.append(SR / lag); clear.append(a[lag])
    power, f = np.abs(np.fft.rfft(x)) ** 2, np.fft.rfftfreq(len(x), 1 / SR)
    band = lambda lo, hi: 10 * np.log10(power[(f >= lo) & (f < hi)].sum() + 1e-9)
    return [12 * np.log2(np.median(pitch) / 100), band(1500, 5000) - band(80, 1500), np.mean(clear), len(x) / SR]


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for k in ('model', 'voices', 'config'): a.add_argument('--' + k, required=True)
    a = a.parse_args()
    vocab = json.load(open(a.config))['vocab']; opt = ort.SessionOptions(); opt.intra_op_num_threads = 1
    model = ort.InferenceSession(a.model, opt); ids = np.array([[0, *[vocab[c] for c in LINE if c in vocab], 0]], np.int64)
    files = sorted(f for f in glob.glob(a.voices + '/*_*.bin'))
    # the ~500 rows of a voice are for different line lengths and are nearly the same; one average row keeps the voice
    X = np.array([np.fromfile(f, np.float32).reshape(-1, 256)[20:160].mean(0) for f in files])
    say = lambda v: model.run(None, {'input_ids': ids, 'style': v[None].astype(np.float32), 'speed': np.ones(1, np.float32)})[0].ravel()
    with ThreadPoolExecutor(os.cpu_count()) as pool: M = np.array(list(pool.map(lambda v: measure(say(v)), X)), float)
    mean = X.mean(0); _, s, V = np.linalg.svd(X - mean, full_matrices=False)
    sd = s[:WAYS] / np.sqrt(len(X)); Y = (X - mean) @ V[:WAYS].T / sd; Z = (M - M.mean(0)) / M.std(0)
    J = np.linalg.solve(Y.T @ Y + RIDGE * np.eye(WAYS), Y.T @ Z).T
    J[3] *= -1      # longer = slower; the page asks for "quick"
    back = np.linalg.pinv(J)
    data = np.concatenate([mean, (sd[:, None] * V[:WAYS]).ravel(), J.ravel(), back.ravel()]).astype('<f4')
    out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'js', 'people_space.js')
    open(out, 'w').write('/* Made by tools/make_people_space.py from the 54 Kokoro voices (Apache 2.0). Do not edit. Order: mean, ways, traits, back. */\n'
        'window.VOICE_SPACE = { ways: %d, traits: ["high", "bright", "clear", "quick"], data: "%s" };\n' % (WAYS, base64.b64encode(data.tobytes()).decode()))
    print(len(files), 'voices;', os.path.getsize(out) // 1024, 'KB; average pitch', round(100 * 2 ** (M[:, 0].mean() / 12)), 'Hz, one step =', round(M[:, 0].std(), 1), 'semitones')


if __name__ == '__main__':
    main()
