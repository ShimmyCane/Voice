---
name: cast-voice
description: Turn a description of a person ("small, ambitious, innocent, from the farmland, wants to show off") into a Voice character profile and a reading in that voice. Use when the user describes a character and wants a voice, a voice profile, or something read aloud as that person.
---

# Cast a voice

1. **Find the person before the voice.** What do they want, what do they hide, and where do those pull against each other? That gap is what the listener hears. Do not lean on a stereotype of a place or group. Original people only; never imitate a real person.
2. **Write `people/<id>.js`** in the shape of `people/farm_kid.js` (strict JSON inside `push( )`; fields and ranges in `js/profile.js`). `design` says only what can be heard. Give 4 to 6 moods, exactly one with `when: "plain"`; keep changes small, and write each `direct` as a note to an actor.
3. **Write or cut the reading.** For a given text, keep every word. Change mood where the thought changes.
4. **Add its script tag** to `index.html` beside `farm_kid.js`, and bump the version (see `CLAUDE.md`). The first `people/` file is also the example given to other AIs.
5. **Sketch:** open the page at `#people` and download the reading (Kokoro, a rough sketch).
6. **Perform:** `tools/perform.py` (VoxCPM2). Send the candidates, let the user pick, then make the reading. Needs huggingface.co and a GPU, or patience.
7. **Say what was not heard.** You cannot listen. Only the user can judge the voice.

Profiles are public. Nothing about real family members goes in one; such a profile stays in `private/`.
