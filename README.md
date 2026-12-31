# Voice 🎙️

A voice workshop and a shelf of family stories for the kids on the iPad, using [Kokoro](https://github.com/hexgrad/kokoro), a free open voice model that runs in the browser.

- **🗣️ Voice Lab:** pick a speaker, build your own accent sound by sound, add a character (giant, mouse, ghost, robot), save it, and let it read a story. English only.
- **🎭 People:** describe a character in words, meet a newly invented speaker, and hear them read any English text. An AI can write a richer profile.
- **🎙️ Finished voices:** three characters speak with recordings made ahead of time by a tool in this repo.
- **👂 Listen:** record a language learner and see the words with the pauses, ums and repeats, for a teacher. The sound stays on the device. See `docs/listen.md`.
- **💥 Sound Lab:** make story sound effects with sliders.

- **Thirteen stories** from folk tales around the world (Aesop, Japan, Korea, India, the Netherlands, France, Italy, Denmark and more), each in **English, 中文 and a third language** from its part of the world, with a soft synthesized tune. See `story_list.md`.
- **Read along** with the spoken word highlighted, or **speed read** (one word at a time, red focus letter, drag the speed).
- **🎬 Director's notes** open from ⚙️: why each character speaks, how to act it, sounds, moves and thoughts. Sound effects play on cue.
- **Voices:** made ahead of time (works offline), **live in the browser** (English), or the iPad's own voice.

**Current version: 0.9.0.** To check which version a device is running, open ⚙️ and read the bottom line.

**Known issue:** the audio is expected to be problematic on some devices. See `CHANGELOG.md`.

## Run it

Serve the folder (for example `python3 -m http.server`) and open `index.html`. The Voice Lab needs http(s), not a file, and downloads the voice model once (92 MB). On GitHub Pages, use the repo's Pages link.

## Make character audio

On a computer with Python 3.12 or newer: `pip install -r requirements.txt`, then `python tools/make_audio.py pip`. Steps for Windows, Mac and Linux: `tools/README.md`. The voice model is downloaded once and is not in the repo.

## Where things are

`schematic.md` (design) · `convo/` (questions and answers) · `notes/` (current state and lessons) · `todo.md` · `story_list.md` (ten more stories planned) · `stories/` and `audio/` · `tools/make_audio.py` (character audio) · `tools/make_kokoro.py` (story audio) · `index_summary.html` (the page explained). Working notes for Claude are in `CLAUDE.md`.

Kokoro-82M and kokoro-js are Apache 2.0 (licence in `lib/`). Character voices are made with [Pocket TTS](https://huggingface.co/kyutai/pocket-tts) (CC BY 4.0) from openly licensed recordings; credits in `tools/README.md`. Listen uses Whisper base and ONNX Runtime (MIT, licence in `lib/`). Stories are retellings of public-domain tales.
