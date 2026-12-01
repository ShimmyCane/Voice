#!/usr/bin/env python3
"""Clone a voice with Chatterbox and narrate spoken lines from a story.

Private use only. Keep the reference clip and every output in private/ (git-ignored).
Never commit cloned audio of a real family member, and get their consent first.

Setup (outside the repo):
  python3 -m venv ~/.venvs/chatterbox
  ~/.venvs/chatterbox/bin/pip install chatterbox-tts "setuptools<81"

Usage:
  ~/.venvs/chatterbox/bin/python tools/clone_voice.py \
      --ref private/voice/ref_12s.wav --story lion_mouse --lines 13 \
      --out private/clone/out_full
"""
import argparse
import json
import re
import time
from pathlib import Path

import torch
import torchaudio
from chatterbox.tts import ChatterboxTTS

ROOT = Path(__file__).resolve().parent.parent


def script_lines(story_id, limit):
    """Return only the spoken script lines ("who" entries), never director's notes."""
    src = (ROOT / "stories" / f"{story_id}.js").read_text(encoding="utf-8")
    pattern = r'\{"who": "[^"]+"(?:, "speed": [0-9.]+)?, "text": "((?:[^"\\]|\\.)*)"'
    return [json.loads(f'"{t}"') for t in re.findall(pattern, src)][:limit]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ref", required=True, help="reference clip, 10 to 15 s, clean, one speaker")
    ap.add_argument("--story", help="story id under stories/ (script stories)")
    ap.add_argument("--lines", type=int, default=13)
    ap.add_argument("--text", help="one sentence to clone instead of a story")
    ap.add_argument("--out", required=True)
    ap.add_argument("--threads", type=int, default=4)
    args = ap.parse_args()

    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    torch.set_num_threads(args.threads)

    t0 = time.time()
    model = ChatterboxTTS.from_pretrained(device="cpu")
    print("loaded in", round(time.time() - t0, 1), "s", flush=True)

    if args.text:
        items = [args.text]
    else:
        items = script_lines(args.story, args.lines)

    for i, line in enumerate(items, 1):
        t0 = time.time()
        wav = model.generate(line, audio_prompt_path=args.ref)
        torchaudio.save(str(out / f"line_{i:02d}.wav"), wav, model.sr)
        print(i, round(time.time() - t0, 1), "s", line[:60], flush=True)
    print("done", flush=True)


if __name__ == "__main__":
    main()
