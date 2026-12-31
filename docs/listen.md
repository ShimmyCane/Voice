# 👂 Listen: from a voice to a context

A learner speaks. The teacher gets the words **and how they were said**: where it stopped, what was said twice, where the voice went up. The same result is a page, a text to paste into any AI, and a JSON file. No key, no upload, no grade.

## Use it

- **Page:** 👂 Listen. Record or open a file, choose the language, add the text they were meant to read if there is one (or pick a story). Tap a mark to hear it. 📋 Copy gives the text for an AI.
- **Command line** (Node 20 or newer, no `npm install`):

```
node tools/listen.mjs recording.wav --lang en --read "I went to the market with my mother."
```

`--read-file text.txt` or `--story lion_mouse` instead of `--read`; `--json`; `--out lesson1` writes `lesson1.json` and `lesson1.txt`; `--before old.json` compares with an earlier recording of the same learner. WAV works as it is, other sounds need ffmpeg. The first run downloads the recogniser into `.models/` (git-ignored). It uses no shell features, so it should work on Windows, but it was only run on Linux.

Nothing to install means there is no requirements file: the engine's script is in `lib/`, and exact versions, addresses and sizes of every download are in `js/listen_files.js`.

## Privacy

The sound stays in memory on the device. It is not saved and not sent. The only requests are the one-time downloads of the recogniser. "Keep the numbers" stores the measures (numbers, no words, no sound, no name) under an animal in this browser.

## How it works

One core, `js/listen.js`, runs in the page's worker and in Node. For the same WAV both give the same JSON (checked).

1. **Sound** (every 10 ms): loudness, pitch (`js/fx.js`), voicing, how still the spectrum is. Speech is what rises above this recording's own background.
2. **Words**: Whisper base, 8-bit, on ONNX Runtime (WebAssembly, one thread), run by `js/listen_model.js`. Two changes, because Whisper normally tidies speech: a **hint** in front of it, a sentence full of ums and repeats, and a **second look** at stretches where a word lasts much too long or a sound has no word.
3. **Times** come from the recogniser and are then moved to the edges of the measured sound.
4. **Reading aloud**: words are lined up with the text. Before a word is called different, the recogniser is asked whether the word in the text fits the sound nearly as well. If hardly anything matches, nothing is compared.
5. **Marks, summary, signs, text**: plain rules, below.

| Part | Licence | Size |
|---|---|---|
| `onnx-community/whisper-base_timestamped` (from `openai/whisper-base`, whose card says Apache 2.0; the converted copy lists no licence of its own) | Apache 2.0 | 77 MB + 1 MB of word lists |
| ONNX Runtime Web 1.31.1 | MIT (`lib/onnxruntime-web.LICENSE.txt`) | 15 MB |

93 MB once, then it works offline.

## What is measured

All limits are in `T` at the top of `js/listen.js`.

| Mark | Rule | Why this number |
|---|---|---|
| Pause | 0.25 s or more without speech | 0.25 s is the usual lower limit in second-language research, as used in [1]; [2] found 0.20 s best for monologue and 0.35 s for dialogue. On our tuning part 0.20, 0.25 and 0.35 did about equally well |
| Inside a phrase, or between | the last word has no comma or full stop, or is a small word ("the", "to") | stops inside a clause are read as trouble finding words more than stops between clauses (as reported in [1]) |
| Filler | the recogniser wrote um, uh, 嗯, 呃...; or a short held sound alone between two pauses ("from the sound, not certain") | a filled pause is not always a problem [5] |
| Said again, started again | the same 1 to 5 words twice, or a broken-off start. "very very" and 看看 do not count | our rule |
| Took long | over 2.2 times this speaker's usual length per syllable, and 0.3 s more | tuned by us |
| Unclear | the recogniser gave the word under 25% | tuned by us. It says "I could not make this out", not "badly said" |
| Voice goes up | 2.5 semitones up at the end of a statement. Not for tone languages | tuned by us |
| Gets quiet | the end is 10 dB under the phrase | tuned by us |
| Pace, silence, stops, run length | per second or per minute of this recording | speed and pause frequency follow listeners' judgement of fluency best (r about .6), pause length less, repairs least [3] |

Pitch, loudness and pace of a phrase are always **against this speaker's own usual** in this recording.

**Feeling** is never stated as a fact. A sign ("Sounds unsure in places") needs several kinds of evidence, lists each with its time, says "low" or "some" certainty (there is no "high"), and always gives another explanation. Under 4 s or 6 words it says there is too little speech. "Nothing points clearly to a feeling" is a normal answer.

## The JSON

```
{ voiceContext: 1, made, language, seconds, recogniser: {name, sure}, target,
  timeline: [ {id, kind: word | pause | filler, start, end, text, sure, seconds, where: inside | clause | sentence,
               by: "sound", marks: [repeat, restart, drawn, unsure, changed, added, rising, fading], target: {status, meant}} ],
  phrases:  [ {start, end, pitch, range, loud, rate, end_move, ends} ],         semitones and dB against their usual
  measures: { flat numbers only },                                              compare these between recordings
  reading:  { said, words, changed, skipped, added, stoppedAfter, note } | null,
  signs:    [ {feeling, say, certainty, evidence: [{start, end, why}], or} ], feeling_note,
  summary:  { easy, stuck, practise, ask }, notes, since }
```

Times are seconds from the start. `VoiceListen.compare(before, now)` names only clear changes. Raise `VERSION` when a field changes its meaning.

The text version writes the delivery into the sentence, `[pause 1.3 s, mid-phrase]`, **and** gives the totals: in [1], a language model judged fluency better from totals than from marks in the text alone.

## How well it works

Tuned on one part, reported on another that was not used for tuning, unless said otherwise.

**Real learners** (speechocean762 [4]: Chinese speakers reading English aloud, five experts; 300 recordings, 125 speakers, about half children). Correlation with the experts' fluency score:

| Measure | All (300) | Up to 12 years (127) | Older (173) |
|---|---|---|---|
| Syllables a second | .57 | .40 | .71 |
| Share of silence | -.52 | -.43 | -.63 |
| Pauses a second | -.51 | -.34 | -.64 |
| Fillers, repeats, restarts | -.24 | -.09 | -.40 |
| Took long | -.15 | -.10 | -.18 |
| All together (weights from 100 other recordings; a check only, never shown) | .70 | .54 | .83 |

Clips of a few seconds. The weights were made on the training part, whose own correlations were lower (.54 together), so do not read too much into the second decimal.

**Reading against the text**, same 300: words the experts called good were marked "different" 3% of the time (and "unclear" 4%). Words they scored 0 to 6 of 10 were marked different about 19% and unclear 15% of the time. So a mark means "listen here", and no mark does not mean "said well".

**Real stumbles in English**, against human transcripts:

| | Plain Whisper | Listen | False |
|---|---|---|---|
| Meetings, many non-native speakers (AMI, 110 clips): um, uh | 2 of 71 | 46 of 71 | 8 |
| Same: repeats | 3 of 27 | 19 of 27 | 14 |
| Acted disfluent speech (DisfluencySpeech, 50 clips): um, uh | 0 of 34 | 23 of 34 | 1 |
| Same: repeats | 4 of 26 | 17 of 26 | 4 |

Repeats are counted per clip, not by place. In the meetings the false ones are many: check a "said again" by tapping it. Word errors: 26% in the meetings, 9% in the acted speech.

**Known answers** (synthetic speech with stumbles put in at known times):

| | English, 48 clips, new voices and sentences | Chinese, 96 clips (half used while building) |
|---|---|---|
| Pauses | 30 of 30, 0 false, length within 0.03 s | 59 of 59, 0 false, 0.03 s |
| Fillers | 5 of 8, 1 false | 6 of 16, 0 false |
| Said again | 7 of 8, 0 false | 9 of 16, 0 false |
| Started again | 7 of 8, 0 false | 8 of 16, 0 false |
| Voice goes up | 4 of 4, 2 false | not reported by design |

Whisper drops Chinese repeats stubbornly. The pauses still show the place.

**Speed**, headless Chromium, one thread, a busy 4-core machine: 15 s of speech in about 7 s with loading, 2 minutes in 42 s. An iPad will differ.

## Limits

- **The feeling part is not validated at all.** No recordings with trustworthy labels of learners' feelings were used.
- It does not judge pronunciation. "Different word" can be the recogniser's mistake, more often for children and strong accents.
- Chinese stumbles are often missed (see above), and Chinese was tested on synthetic speech only. The other languages in the list were not tested.
- Two people talking, singing, music and loud rooms were not tested.
- Not tried on a real iPad, in Safari, or with a real microphone.
- Each 30 s part takes a full pass, so a short clip costs nearly as much as a long one.

## Sources

Opened and read: [1] Uehara 2026, arXiv 2608.26137 (full text). [4] speechocean762, arXiv 2104.01378 (free for commercial use; the Hugging Face copy says Apache 2.0). Abstract or record only: [2] Gao, Sun, Li 2025, *Language Testing*, ERIC EJ1474158. [3] Suzuki, Kormos, Uchihara 2021, meta-analysis, ERIC EJ1303681. [5] O'Connell and Kowal 2004, ERIC EJ851499.

Also used to test, never committed: DisfluencySpeech (Apache 2.0), AMI meeting corpus (CC BY 4.0).
