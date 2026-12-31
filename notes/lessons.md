# Voice — Lessons

1. **Open voice models are reachable through npm when HuggingFace is blocked.** Kokoro weights (`kokoro-q8-shards`) and voices (`kokoro-js`) are on npm; `kokoro-onnx` from PyPI runs them. Check npm before saying a model can't be downloaded.
2. **Let the baker own the tokens.** Python and the browser split Chinese differently; store the token list with the timings and render from it.
3. **Keep the source text with the audio** so the page can tell when audio is stale (the bake-cache fingerprint idea, with the text itself as the fingerprint).
4. **Class name clash:** the header used `.top`, and the speed-read tick also used `.top`, which made the tick 32 px wide and moved it off the focus letter. Measure alignment in the smoke test, not by eye.
5. **Grid centring:** `1fr auto 1fr` is not symmetric when the side columns' contents differ; use `minmax(0, 1fr)`.
6. **Run in-browser models in a worker.** kokoro-js on the main thread froze the page for more than 30 s while it loaded and spoke. A module worker kept the page responsive; send the Float32Array back as a transferable.
7. **Playwright `route.fulfill` can't carry a 92 MB body** (the DevTools pipe has a 100 MB limit, and the browser closed). Answer with a 302 to a local CORS server instead. `route.continue` can't change http to https.
8. **Test a hosted model without its host:** redirect its URLs to local copies. Mark any file you had to rebuild (here the tokenizer) as unverified.
9. **Script stories:** one line = one paragraph keeps the tokens, timings, highlight and speed read unchanged; speaker labels and notes are extra elements outside the token spans.
10. **Write notes once, show them in every language.** Translations keep the English line order and point at it with `notesFrom`; one set of director's notes serves all versions.
11. **Japanese needs word joining for reading.** Raw fugashi tokens split verb endings (い・まし・た); join particles, auxiliaries, suffixes and closing brackets to the word before, and prefixes and opening brackets to the next.
12. **Accented letters:** use `\p{L}` with the `u` flag for the focus letter and the weights, not `[A-Za-z]` (French and Spanish broke the speed-read split).
13. **Python stdout to a file is block-buffered:** a background bake showed no progress lines until the end. Use `python3 -u` or check the output files.
14. **A list is not the thing.** "A list of ten stories" was delivered as a list, and the shelf stayed at three; the user expected ten. When a request could mean a plan or the real thing, say which one is being delivered, in the same reply, and offer the other.
15. **Generate parallel language files from one table.** Ten stories x three languages (one cast, one set of notes, same line order) came from two small Python data files and one generator. Mismatched line counts between languages are caught by a check that compares them.
16. **Bake ~2 minutes per track on 4 CPUs;** 26 tracks took about 45 minutes. Run in the background with `python3 -u` and write the docs and tests meanwhile.
17. **Test the playing device before changing the recordings.** A stutter heard "at random places" in every file, including a raw WAV and in VLC, but not on the iPad, pointed at the Windows audio output. Playing the same files on a second device, and sending the raw and converted versions, found that in minutes. Do that first.
18. **Check the detector before trusting it.** A "held sound" detector reported nothing, but it also reported nothing on speech slowed to half speed. Always run a positive control, and say when a check could not be trusted.
19. **Splitting speech at commas makes it halting** (each piece gets its own falling tone and slow ending, and the result runs 40 to 60% longer). Speak whole lines in one request. This was a real improvement for the rhythm even though it was not the cause of the stutter.
20. **Zero-shot cloning does not learn from more clips.** Chatterbox uses one reference clip, so "how many recordings" does not give a training percentage. More clips only help if you pick the best one, or if you fine-tune. Say so before the user plans around it.
21. **Input quality shows in the clone.** A compressed `.m4a` with background noise gave a raspy clone. Re-record quiet and close to the mic before judging the model.
22. **Chatterbox needs `setuptools<81`.** Without `pkg_resources`, the watermark module falls back to `None` and generation fails late, with an unhelpful `TypeError`.
23. **Hugging Face downloads need several proxy hosts.** `huggingface.co`, both `cdn-lfs` hosts, `cas-bridge` and `cas-server` (`xethub.hf.co`), and `us.aws.cdn.hf.co` each had to be allowed one at a time. `HF_HUB_DISABLE_XET=1` did not avoid the CDN.
24. **Filter script lines, not text fields.** A regex on every `"text"` matched director's notes too, so the first run narrated "jungle birds". Match only the `{"who": ...` entries.
25. **kokoro-js hides its text-to-sounds step.** Build a second `KokoroTTS(null, fakeTokenizer)`; the fake tokenizer receives the IPA. It works before the model is downloaded, so the accent editor is instant.
26. **Kokoro voices split in two.** Numbers 0 to 127 are tone, 128 to 255 rhythm and pitch. Mixing only the second half borrows a melody and keeps the speaker.
27. **Kokoro drops unknown symbols without an error** (ʀ, ʑ, ɦ, ʉ and others). Check typed sounds against the model's list.
28. **Average brightness is a poor test of voice size.** It gave the wrong direction for one voice. Line up the smoothed spectrum on a log-frequency scale instead, and check the method on tape-speed copies first.
29. **A hash that equals an element id makes the browser scroll to it.** Screen ids are `labPage` and `soundPage`, not `lab` and `sounds`.
30. **Give a worker the same `?v=` as the page.** Otherwise an iPad can pair a new page with an old cached worker.
31. **Look for the light route before proposing a big model.** Jimmy turned down a GPU engine; the needed variety was already inside Kokoro's 54 voices.
32. **Fitted controls need a held-out test.** Pitch, brightness, clearness and pace passed (0.78 to 0.97); liveliness scored 0.6 and went the wrong way in use, so it is not offered as a trait.
33. **Ask where the sound will be made before building an engine.** "Implement Pocket" was read as "run it live in the page"; Jimmy wanted a tool that makes the files, published with the site. Made ahead of time also allows several takes and picking the best. *(reusable)*
34. **Let the owner compare by ear, on the same lines.** One set of lines in three engines settled in one reply what measurements could not. *(reusable)*
35. **A cloning voice acts if its clip acts.** Pocket copies the mood of the reference clip, so make one clip per mood. It does not copy the pace, and its pitch drifts from line to line.
36. **Check the licence of the sample clip, not only the model.** Example clips that come with a voice model can carry other terms, some of them non-commercial. *(reusable)*
37. **Blocked host? Look for the same files elsewhere first.** The models were on GitHub releases while huggingface.co was closed. *(reusable)*
38. **Pocket swallows a short opening** such as "Hello." or "Well,". Quote marks around it fix that; quote marks at the end of a line make it run on.
39. **Check the finished sound, not the raw take.** Correcting the pitch made some words unclear. *(reusable)*
40. **`soundfile` writes MP3 itself.** Constant bitrate at compression 0.5 keeps line times exact; 0.7 shifted them by 46 ms.
41. **Whisper tidies speech.** It drops almost every "um" and repeat. A made-up stumbling sentence placed in front of it brings most back, in English much better than in Chinese. *(reusable)*
42. **Before marking a word wrong, ask the recogniser if the expected word fits nearly as well.** False marks on good words fell from about 16 to 21% to 5%. *(reusable)*
43. **Once you have looked at a test set, make a new one** before quoting numbers. *(reusable)*
