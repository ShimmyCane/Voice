---
name: voice-clone
description: Clone a person's own voice with Chatterbox on CPU and narrate a Voice story with it, privately. Use when the user asks to clone a voice, make a voice sample, narrate a story in their own voice, or test Chatterbox. Covers consent and privacy rules, the reference clip, the Hugging Face hosts, setup pitfalls, and where outputs go.
---

# Voice clone (Chatterbox, private)

Zero-shot cloning: one short reference clip, no training. The output is only as good as the reference.

## Before anything else
- **Whose voice?** Only the user's own voice, or a family member's who has agreed. If it is anyone else's, stop and ask. Repo rule: family voice audio is never committed.
- **Private only.** Reference clips, cloned audio and logs go in `private/` (git-ignored). Do not commit them, do not paste them into PR bodies, and do not publish them.

## Steps
1. **Reference clip.** Find a continuous stretch of one speaker with no clipping, no background noise, and no mid-word cuts. Use `ffmpeg -af silencedetect=noise=-35dB:d=0.6` to find speech gaps, then cut 10 to 15 s from a long run of speech. Convert to mono 24 kHz WAV.
2. **Quality check.** Compare the reference against the output. Input noise or a compressed `.m4a` makes the output raspy. Re-record in a quiet room, close to the mic, if the output is rough.
3. **Setup (once).** `python3 -m venv ~/.venvs/chatterbox` then `pip install chatterbox-tts "setuptools<81"`. The `setuptools` pin is needed because the watermark module imports `pkg_resources`; without it, the model loads but `PerthImplicitWatermarker` is `None` and generation fails.
4. **Hosts.** The first run downloads the model from Hugging Face. The proxy blocks Hugging Face by default. Allow exactly these hosts in the environment, one approval each: `huggingface.co`, `cdn-lfs.huggingface.co`, `cdn-lfs.hf.co`, `cas-bridge.xethub.hf.co`, `cas-server.xethub.hf.co`, `us.aws.cdn.hf.co`. Setting `HF_HUB_DISABLE_XET=1` does not avoid the CDN hosts. Check each host with `curl -sI`, and read the `[agent-proxy]` lines when a download fails.
5. **Run.** `tools/clone_voice.py --ref <clip> --story <id> --lines N --out private/clone/<name>`. On CPU a line takes about 15 to 45 s, so 13 lines take about 6 minutes. Run it in the background with `nohup` and poll the log.
6. **Check levels.** `ffmpeg -af volumedetect` should show a mean around -20 to -27 dB. Join the lines with an ffmpeg concat list, not process substitution (that broke once).
7. **Hand over.** Send the joined MP3 to the user with SendUserFile and say what was not checked: the user has to listen, because the model cannot judge its own match.

## Limits to state
- Chatterbox gives no match score. "Sounds like me" is a listening judgment.
- Extra recordings do not train the model. Zero-shot cloning uses one reference clip. More clips help only if you pick the best one, or if you fine-tune, which is a separate project. Do not describe a percentage of training.
- To score similarity, compute cosine similarity between speaker embeddings of the reference and the output, with a speaker-verification model. That is not set up yet.
- Tested only on CPU, with one speaker, in English.

## Parsing story lines
Only spoken lines count. Use the entries that begin with `{"who": ...`, which are the `text` values in `stories/<id>.js`. Director's notes also have `"text"` fields. Taking all `"text"` matches made the first run narrate "jungle birds" and "a big roar".
