# Making the audio

The site only plays finished recordings. You make them here, on a computer, and publish them with the page. Nothing is sent anywhere: the voice model runs on your own processor.

## Set up (once)

You need Python 3.12, 3.13 or 3.14 (64-bit), about 1 GB of free disk and 4 GB of memory. In the Voice folder:

| Windows | Mac or Linux |
|---|---|
| `py -m venv .venv` | `python3 -m venv .venv` |
| `.venv\Scripts\activate` | `. .venv/bin/activate` |
| `python -m pip install -r requirements.txt` | `python -m pip install -r requirements.txt` |

If PowerShell refuses `activate`, skip that line and write `.venv\Scripts\python` instead of `python` below. No other program is needed.

The first time you make something, the tool downloads the voice model (98 MB) and a listener that checks the words (161 MB) into `.models/`, and checks that they arrived whole. They are not published. Later runs need no internet.

## Make

```
python tools/make_audio.py                         what there is, and what is out of date
python tools/make_audio.py pip                     make Pip: only lines that are missing or changed
python tools/make_audio.py --all                   everything that is missing or changed
python tools/make_audio.py pip --line 3 --again    you don't like line 3: another take
python tools/make_audio.py pip --text poem.txt     Pip reads a text file
python tools/make_audio.py pip --story lion_mouse  Pip reads a story (English ones)
```

**A new character.** On the page, 🎭 People: describe them, tap *Meet them* (or paste an AI's answer), then *Make the finished voice* and *Get the file*. Move it to the Voice folder and run

```
python tools/make_audio.py someone_new.json --name "Captain Bram"
```

This adds the character to the site (`people/<id>.js` and a line in `index.html`) and makes the audio. Add `--draft` to only listen: the recording then goes to `drafts/` and the site does not change. An AI's answer saved as a file works too.

**What the report says.** Each line is said 4 to 20 times. The take with the right words, nearest to the person's own pitch and pace, is kept and nudged to that pitch. The finished sound is listened to once more. A line takes from 10 seconds to a minute or two. `278 Hz wanted, take 3 of 9 gave 291, now 282 | words: 0 wrong` is a good line. When words are wrong, the tool prints what it heard; often the listener misheard a name. Your ears decide.

## Listen

Open `index.html`, 🎭 People. *🎙️ Finished voice* means the recording plays. After you change words, a mood or a slider, those lines play in the *✏️ Draft voice* (Kokoro, made in the browser) until you run the tool again.

## Publish

Commit `audio/`, `people/`, `stories/` and `index.html`, and push. For a changed recording of a story, also raise the version (see `CLAUDE.md`), so iPads fetch the new sound. This repo is public: no real family names or details in a character, and no recording of a real person.

## Good to know

- Same text, same character, same computer: same recording. Another kind of processor may differ slightly. Finished lines are kept in `.models/lines/`, so a stopped run goes on where it was. On another computer, unchanged lines are copied out of the published MP3, which costs a little quality; `--force` makes them fresh.
- English only. Accent sounds (the 🌍 tab) do not carry over; respelled words do (`"words": [["going to", "gonna"]]`).
- `"clip"` in a character's `voice` picks the recording it starts from (names in `voices/voices.json`). Without it, the traits decide.
- `--jobs 1` for a computer with little memory. `--no-check` skips the listener and its download.
- If a download fails, the message gives the address and the folder, so you can fetch the file by hand. Delete `.models/` to start clean.

## Files here

| File | What |
|---|---|
| `make_audio.py`, `pocket_voice.py` | this tool: files and choices; the sound itself |
| `voices/` | the free recordings the characters start from. Sources and licences: `voices/voices.json` |
| `make_kokoro.py` | the older maker of the story recordings, with its own set-up in its header (`requirements-kokoro.txt`) |
| `make_people_space.py` | the draft voice's invented speakers |
| `clone_voice.py` | private voice clones, never published |

## Credits

Voice model: [Pocket TTS](https://huggingface.co/kyutai/pocket-tts) by Kyutai, CC BY 4.0, in the ONNX form packaged by [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) (Apache 2.0). Its terms forbid copying a real person's voice without their clear permission. Listener: Whisper base.en by OpenAI (MIT). Sound reshaping: WORLD, through pyworld (MIT and BSD).
Starting recordings, trimmed and cleaned, then changed: speakers p228, p254, p262, p303, p315, p339 and p360 of the [CSTR VCTK Corpus](https://doi.org/10.7488/ds/2645) (Junichi Yamagishi, Christophe Veaux, Kirsten MacDonald; University of Edinburgh), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); one donor of the [Unmute Voice Donation Project](https://huggingface.co/kyutai/tts-voices), CC0.
