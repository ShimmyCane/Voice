#!/usr/bin/env python3
"""Perform a character profile with VoxCPM2 (Apache 2.0): design the voice from words, then act every line.

1. "design" becomes a few candidate voices. You listen and choose (the makers say results vary from run to run).
2. The chosen clip is the person from then on. Each line is spoken in that voice, steered by its mood's "direct" note.

Setup (once, outside the repo): pip install voxcpm soundfile     (Python 3.10-3.12; about 8 GB of GPU memory, or slowly on CPU)
The first run downloads the model from huggingface.co (openbmb/VoxCPM2).
Run:
  python3 -I tools/perform.py people/farm_kid.js --out private/people            # candidates
  python3 -I tools/perform.py people/farm_kid.js --out private/people --pick 2   # the reading, in candidate 2
  ... --dry-run shows what the model would be asked, without loading it
A profile is people/<id>.js, or a .json file. Shape: js/profile.js.
"""
import argparse, json, os, re, sys

SAMPLE = "Hello! It is very nice to meet you. I have come a long way today, and I have so much to tell you."


def load(path):
    s = open(path, encoding='utf-8').read()
    if path.endswith('.js'):
        m = re.search(r'VOICE_PEOPLE\.push\((.*)\);\s*$', s, re.S)
        if not m: sys.exit('No profile found in ' + path)
        s = m.group(1)
    p = json.loads(s)
    if p.get('voiceProfile') != 1 or not p.get('design'): sys.exit('Not a character profile with a "design": ' + path)
    return p


def note(text):
    """The model reads its instruction from the first ( ) of the text, so the note itself must not contain any."""
    return '(' + re.sub(r'[()（）\n]+', ' ', text).strip() + ')'


def plan(p):
    lines = []
    for l in p.get('reading', []):
        m = p['moods'].get(l.get('mood'), {})
        lines.append({'say': note(m['direct']) + l['text'] if m.get('direct') else l['text'], 'pause': float(m.get('pause', 0.35)), 'gain': 10 ** (float(m.get('loud', 0)) / 20)})
    return lines


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('profile'); a.add_argument('--out', required=True); a.add_argument('--pick', type=int)
    a.add_argument('--candidates', type=int, default=3); a.add_argument('--device', default='auto'); a.add_argument('--dry-run', action='store_true')
    a = a.parse_args()
    p, name = load(a.profile), re.sub(r'\W+', '_', os.path.splitext(os.path.basename(a.profile))[0])
    ref = lambda i: os.path.join(a.out, f'{name}.voice{i}.wav')
    lines = plan(p)
    if a.dry_run:
        print(note(p['design']) + SAMPLE); [print(f"{l['say']}   [pause {l['pause']}s, gain {l['gain']:.2f}]") for l in lines]; return
    if a.pick and not os.path.exists(ref(a.pick)): sys.exit('No such candidate yet: ' + ref(a.pick))
    import numpy as np, soundfile as sf
    from voxcpm import VoxCPM
    model = VoxCPM.from_pretrained('openbmb/VoxCPM2', load_denoiser=False, optimize=False, device=a.device)
    sr = model.tts_model.sample_rate
    os.makedirs(a.out, exist_ok=True)
    if not a.pick:
        for i in range(1, a.candidates + 1):
            sf.write(ref(i), model.generate(text=note(p['design']) + SAMPLE), sr); print('made', ref(i), flush=True)
        print('Listen, then run again with --pick N'); return
    parts = []
    for i, l in enumerate(lines, 1):
        wav = np.asarray(model.generate(text=l['say'], reference_wav_path=ref(a.pick)), dtype=np.float32).ravel()
        parts += [np.clip(wav * l['gain'], -1, 1), np.zeros(int(l['pause'] * sr), dtype=np.float32)]; print(f'line {i} of {len(lines)}', flush=True)
    if not parts: sys.exit('The profile has no reading.')
    out = os.path.join(a.out, f'{name}.reading.wav'); sf.write(out, np.concatenate(parts), sr); print('made', out)


if __name__ == '__main__':
    main()
