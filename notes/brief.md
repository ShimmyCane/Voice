# Voice — AI Brief

**Updated:** 2026-12-31. **Version:** 0.9.0, not tested on a real iPad.
**Track:** A. Family play.
**How to read this:** the first three sections are the current state. Everything under "History" is how it got here; where the two differ, the current state wins.

## Current state
- **Voice Lab** (home), **Characters**, **Sound Lab**, **Stories** (13, each in three languages), **Listen**. Kokoro runs live in the page, English only; story recordings are made ahead of time.
- **Character audio** (0.9): `tools/make_audio.py`, Pocket TTS, published MP3s for Pip, Captain Bram and Queen Isolde, and one story. Design: `schematic.md` 6g.
- **Listen** (0.9): design, results and limits in `docs/listen.md`.
- **Limits Jimmy set:** light repo, no model weights committed, no GPU, no heavy engine; the page needs no key.
- **Known issue:** stutter on a Windows PC, not on the iPad (`CHANGELOG.md`).

## Engine findings outside Kokoro (2026-12-25, offline, CPU)
- **Pocket TTS** (Kyutai, about 100M parameters, weights CC-BY-4.0). Copies a speaker from a short clip and follows the clip's mood, so one shaped clip per mood makes a character act. Pip's 8 lines: 3 of 70 words not recognised, best of 3 takes. Pitch wandered 236 to 338 Hz between lines; pace did not follow the clip. Jimmy: best "by a long shot".
- **Supertonic 3:** 10 fixed voices, clean words, fast. Not chosen. Licence not settled (MIT in the package, another source said Open RAIL-M).
- **Kokoro by hand:** length and pitch of single sounds can be set by rerouting two points in the model file (no change = identical output). Works in Python; not tried in the browser; not needed now.
- **Licence rule:** no voice made from a clip is published until its licence is recorded. The clip behind the Pip Jimmy liked (`bria.wav`) has no confirmed licence, so it was not used; the published Pip starts from VCTK p339 (CC BY 4.0) and is similar, not the same.

## 0.9 checks (2026-12-31)
- **Verified** (headless Chromium, combined code): all five screens and 39 story files at 390, 768 and 1180 px, no errors, no sideways scroll; the three characters play their recordings with the network off; the captain's story plays with the highlight; a Chinese story plays; Listen finds the stops, the "um" and the repeat in a synthetic test clip.
- **Measured by the tool:** words not recognised: Pip 0 of 70, Bram 0 of 29, Isolde 0 of 27, story 3 of 152. Pip 255 to 311 Hz; her mood changes are smaller than in the liked sample.
- **Unverified:** nobody has listened; Windows and Mac; real iPad and microphone; real Chinese learners; the feeling part of Listen; the page's live download of the listener's engine (jsDelivr is blocked here).

## Next steps
1. Jimmy listens to Pip and decides on the 0.9 pull request.
2. Jimmy tries the site on the iPad (open questions: `convo/convo v0.8.md` to `v0.12.md`).
3. Turn on GitHub Pages. Listen to the 26 narrations nobody has heard.
4. Give the fisherman a cast. Family database (0.10).

# History

## Goal
A story shelf for the kids on the iPad. Stories play in natural Kokoro voices, either made ahead of time or made live in the browser. Read along with word highlight, speed read (RSVP), and script stories with a cast and hidden stage notes.

## Architecture
- Plain HTML/CSS/JS, no build. File map in `CLAUDE.md`.
- Story = `stories/<id>.js`. Plain stories use `paragraphs`; script stories use `script` (lines: who, text, tone, speed, notes) and `cast` (name, icon, Kokoro voice). Audio = `stories/<id>.audio.js` + `audio/<id>.<voice>.mp3`; the track key `kokoro:cast` means one voice per speaker.
- Baker `tools/make_kokoro.py` (kokoro-onnx, npm weights). It owns the tokens and stores `source` so stale audio is detected.
- Live: a module worker imports the vendored kokoro-js and loads the model from huggingface.co (q8 on WASM, fp32 on WebGPU). The page asks for one line at a time, makes three lines ahead, plays with Web Audio, and estimates the highlight per line. English only.
- Planned then: a Family database. Superseded: "make and save audio from the browser" (audio is now made by tools in the repo, 2026-12-31).

## 0.8 Invented speakers (2026-12-25)
- Design: `schematic.md` 6f. Measured in the page for one person: high 80 gives 277 Hz, low -80 gives 102 Hz, average 178 Hz; the same line takes 2.45 s quick and 3.35 s slow. Three widths, no errors.
- Speech recogniser check (offline, 4 kinds of person, 4 each): about 57% word errors on invented voices against 45% on real Kokoro voices. The recogniser is poor, so this only says they are not nonsense.
- Unverified: listening. Some person numbers may sound odd.

## 0.7 Characters (2026-12-25)
- Design: `schematic.md` 6f. Verified in headless Chromium: request text, a pasted answer, three bad answers refused, out-of-range values clamped, save, move by code, open in Lab, reading with line marker, WAV; three widths with no errors. Pip's moods measured at 236 to 261 Hz and 2.17 to 2.65 s for one line.
- Unverified: listening; an answer from an outside AI (the test used a hand-written one). The VoxCPM2 script was removed in 0.8.

## 0.6 Voice Lab (2026-12-25)
- Asked for: rewrite around tweaking voices, new accents and sounds. Jimmy's answers are in `convo/convo v0.8.md`. Design: `schematic.md` 6e. File map: `CLAUDE.md`.
- Verified (headless Chromium, real model weights and voices from npm): 390, 768 and 1180 px, no horizontal scroll, zero errors; accent edits reach the speech; borrowed melody; save, reload, delete, move by code, damaged codes; a saved voice reads its part in a story and pause holds; offline message; WAV; effect swap; all 39 story files open, one recording plays with highlight.
- Measured on two voices: body size moves the voice's resonances by 0.6 octave each way with pitch unchanged, and pitch leaves them alone. One line took 12.5 s the first time (3 s of speech, slow cloud machine); a character change after that took 75 ms.
- Unverified: **nobody has listened to any of it**; real iPad (speed, memory, Safari); WebGPU; the real huggingface.co and jsDelivr hosts (blocked here, served from npm copies with a rebuilt tokenizer file).

## 0.4 additions
- Story groups (`group`), translations line by line with `notesFrom`, `paraNotes` for prose stories. Languages: en, zh, ja, fr, es now; the baker also knows it, pt, hi (espeak via kokoro-onnx) and ja (misaki[ja] + fugashi; particles, endings and closing quotes join the word before).
- Director's notes kinds: motivation, acting, sound (+sfx), blocking, gesture, thought; tone shows as Voice. Pop-open via grid-template-rows 0fr→1fr and staggered keyframes.
- `js/sound.js`: 13 synthesized effects, 8 culture tunes (lookahead scheduler, 120 ms tick). The music follows the play state through setPlayIcon; the effect plays when the highlight enters a new line.
- `story_list.md`: 3 on the shelf, 10 planned, with third language, tune and voice support.

## 0.5 additions
- Ten new script stories (`story_list.md`), each as `<id>.js` (EN), `<id>_zh.js`, `<id>_<code>.js`; generated from two data tables (not kept in the repo) so the notes, cast and line order match across languages. 26 new Kokoro narrations. Korean, Dutch, Danish and Aussie English versions have no audio file and use the iPad voice.
- `js/sound.js`: 24 effects and 10 tunes (added india, brazil).
- `js/app.js`: Danish, grapheme-aware focus letter (Hindi, French), danda sentence end, valid language tags (`en-AU` for Aussie).

## Known audio issue (2026-11-10)
- Jimmy hears stutter and drawn-out syllables at random places on Windows (Edge, VLC), in every test file (MP3, raw WAV, converted WAV, 48 kHz), and not on the iPad. Same files, same bytes each play, so not a fault in the files; checks found no dropouts or jumps. Likely the Windows audio output; not proven. Decision: leave the recordings alone. Full note in `CHANGELOG.md`.
- Unmerged: branch `claude/smoother-voice` (audio maker v2, whole lines per request, fades, headroom, snapped highlight times; fisherman and ant_grasshopper re-made). Jimmy found the new pauses slightly better.

## Verified vs. unverified
- Verified (headless Chromium, 2026-11-10): the shelf shows 13 cards at 390, 768 and 1180 px with no horizontal scroll and zero errors; all 39 story files load, show every line, speaker label and director's note; all 35 recorded versions match their text (none stale), play, and move the highlight; the speed-read focus letter is a whole letter in every language including Hindi; Kokoro live (0.3) was tested earlier with local copies of the HuggingFace files.
- Unverified: **nobody has listened to any of the 26 new narrations** (no listening possible here); the 11 new sound effects and 2 new tunes (synthesized, only checked for errors); the iPad voice for Korean, Dutch, Danish and Aussie English (headless has no voices); real iPad Safari; the 4 iPad-voice versions have no recorded audio at all.
- Known weak spots: Italian (two voices) and French (one voice) share voices between characters; Hindi and Portuguese untried by a native ear; the new stories are short (12 to 14 lines).

## Private voice clone (2026-12-01)
- Chatterbox (CPU, private, `tools/clone_voice.py`, skill `.claude/skills/voice-clone/`): one clone of the owner's voice narrated *The Lion and the Mouse* (13 lines, about 95 s). Owner says it sounds like them, a little raspy. Audio lives in `private/`, not committed.
- Unverified: no similarity score, no iPad check, no side-by-side with the Kokoro narration.
- Zero-shot: more recordings do not add up to a training percentage (see `notes/progress_2026-12-01.md`).
