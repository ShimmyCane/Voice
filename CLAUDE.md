# Voice — Claude Code guide

A Voice Lab (home screen: make voices, accents and sound effects) and a shelf of family stories for the kids on the iPad, both on Kokoro, a free open voice model. Story and character audio is made ahead of time by tools in the repo; Kokoro live in the browser (English only) is for the Lab and for drafts. 👂 Listen turns a learner's speech into words plus delivery, for a teacher. Thirteen stories, each in English, 中文 and a third language from its part of the world, with a synthesized tune. Read along with the spoken word highlighted, speed read (red focus letter, drag speed slider), and 🎬 director's notes with sound effects.

This project grew up in the Index nursery (`ShimmyCane/Index`, `03 Projects/Voice/`) and moved here on 2026-11-10. **This repo is public:** treat every commit as published.

## Where things are

- Design and increments: `schematic.md`
- Questions and answers with Jimmy: `convo/convo v0.X.md`. Never compact or rewrite an old one; start a new version.
- Claude's notes: `notes/brief.md` (current state, verified vs. unverified) and `notes/lessons.md`. Update both after meaningful work.
- Backlog: `todo.md`. Planned stories: `story_list.md`. Version log and the known audio issue: `CHANGELOG.md`.
- Page: `index.html`, `css/style.css`. Scripts load in this order and share `window.Voice` (V): `js/accent.js` (sound swaps, no page code), `js/fx.js` (character effects, no page code), `js/sound.js` (effects and tunes), `js/live.js` + `js/live_worker.js` (Kokoro in a worker), `js/core.js` (settings, saved voices, `V.speak`), `js/profile.js` (character profiles, no page code), `js/lab.js`, `js/soundlab.js`, `people/*.js`, `js/published.js` (finds and plays finished recordings), `js/people.js`, `js/reader.js` (stories), `js/app.js` (screens, ⚙️, notes).
- Listen: `js/listen.js` (core, no page code; limits in `T`), `js/listen_model.js`, `js/listen_files.js` (pinned downloads), `js/listen_worker.js`, `js/listen_page.js`, `css/listen.css`, `tools/listen.mjs` (command line). Design and results: `docs/listen.md`.
- `index_summary.html`: the page explained, with line numbers. Refresh it when `index.html` changes.
- Library: `lib/kokoro.web.js` (vendored kokoro-js 1.2.1, Apache 2.0, licence in `lib/`).
- Characters: `people/<id>.js` (skill `.claude/skills/cast-voice`), recordings `people/<id>.audio.js` + `audio/people.<id>.mp3`. Invented speakers: `js/invent.js` (also the word list behind "Meet them") + `js/people_space.js`, made by `tools/make_people_space.py`.
- **Keep the repo light** (Jimmy): no model weights, no heavy engines, no GPU. The voice model downloads to the device.
- Saved voices and effects pass through `V.cleanVoice` / `V.cleanEffect` / `V.cleanPerson` on load and paste; add any new field there or it is dropped.
- Stories: `stories/<id>.js` (text, edited by hand) and `stories/<id>.audio.js` (made by the script). Audio: `audio/<id>.<voice>.mp3`.
- Audio makers: `tools/make_audio.py` (characters, Pocket TTS; `requirements.txt`, `tools/README.md`; models in git-ignored `.models/`) and `tools/make_kokoro.py` (stories; setup in its header). Starting clips need a recorded open licence in `tools/voices/voices.json`.

## Conventions

- Track A, family play: pastel, bold 3px borders, offset shadows, big touch targets, few words, everything secondary in the ⚙️ drawer (lower right), errors only at the bottom behind "Show errors". Plain HTML/CSS/JS, no build step.
- One story = a `group` of files: `<id>.js`, `<id>_zh.js`, `<id>_<third>.js`. Translations set `notesFrom` to the English id and keep the same lines (script stories) or paragraphs (`paraNotes`).
- Script stories: `script` + `cast` (see the header of `stories/red_hood.js`). Director's note kinds: motivation, acting, sound (+ `sfx`), blocking, gesture, thought.
- After changing a story's text, remake its audio: `python3 -I tools/make_kokoro.py --model <dir with model_q8.onnx and voices.npz> <ids>`. The page marks stale audio and falls back to the iPad voice.
- After changing a character's words or voice: `python tools/make_audio.py <id>`. Until then the page plays the draft voice.
- Adding a story: add its script tags to `index.html`.
- **Bump the version when the page changes:** `VERSION` in `js/app.js`, the info line and every `?v=` tag in `index.html`, so iPads don't keep old cached scripts.
- Before saying it works: a headless Chromium check at 390, 768 and 1180 px wide (zero JS errors, no horizontal scroll, play, language switch, notes, speed read).

## Privacy (public repo)

- Never commit family data, real names beyond a first name, school or location details, health details, credentials or private documents.
- No AI or voice-service key anywhere in the repo or the browser code. A future server step (an Edge Function) would hold a key as a secret.
- Audio of a real family member's voice is never committed.
- Database (planned, 0.5): Family Supabase project, tables prefixed `voice_`, publishable key only, SQL pasted by hand.
- If unsure whether something is private, ask Jimmy before committing.

## Jimmy's preferences that matter here

- Ask before building when unclear; he wants to see a result, then decide. Merge when he asks.
- Show the limits with the result: say what was not tested (real iPad, listening).
- Offline-first is valued: bundled stories and audio work with no network.
- Historical sources only for stories and art (public-domain tales).
