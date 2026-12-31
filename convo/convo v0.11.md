# Voice — Convo v0.11

**Round:** 11 (2026-12-25 to 2026-12-31).

## Jimmy (from the chat)

- "Is there an ability for you to manually build a persons speaking profile? Like setting weights by hand."
- "Maybe. Im still trying to see if there's a solution outside of kokoro"
- After hearing Pip in three engines: "Pocket by a long shot. Use agents to implement"
- "Can you create a framework for a voice to context. Where, in addition to transcribing just the words also capture the emotions deposits the hesitancy from the purpose of someone who is trying to gauge as a teacher, how others are learning the language."
- "I'm not looking to have the audio built live so wouldn't it make sense to at least have [the] software included as part of the repo and runnable when called upon to do so like part of the requirements.txt"

## Decisions

1. **Pocket TTS is the voice of the characters.** Kokoro stays for the stories, the Lab, and drafts.
2. **Character audio is made ahead of time** by a tool in the repo and published as files. The model is downloaded by the tool, never committed, and never sent to a visitor. This replaces the idea of Pocket running live in the page.
3. **Listen (voice to context)** is a new part. It works on the device, on what a learner just said. Feelings are given as signs with evidence, never as facts.

## Open questions

1. "Deposits": read as "the pauses". Right?
2. Which languages are the learners studying? Starting with English and 中文.
3. From round 10: keep the 34 MB of story recordings? (Decision 2 suggests yes.)
