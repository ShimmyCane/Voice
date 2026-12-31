// Character profile, written from Jimmy's description. Shape: js/profile.js.
window.VOICE_PEOPLE = window.VOICE_PEOPLE || [];
window.VOICE_PEOPLE.push({
  "voiceProfile": 1, "id": "farm_kid", "name": "Pip", "icon": "🌾",
  "about": "Small, ambitious and innocent. Came from the farmland and wants to show off his or her abilities.",
  "who": {
    "wants": "To be told, by someone who matters, that they are good at something.",
    "from": "A farm a long way out, where the only audience was the animals.",
    "hides": "The worry that what was amazing at home is ordinary here.",
    "habit": "Rushes into the boast, then checks your face."
  },
  "design": "A small child of about nine with a light, bright, slightly breathy voice and a gentle country lilt. Eager and quick, with pitch that climbs when boasting and drops to a shy hush when unsure. Sincere and open, never smug.",
  "voice": {
    "made": { "high": 90, "bright": 45, "clear": 20, "quick": 15, "person": 1 }, "clip": "p339", "english": "a", "speed": 1, "melody": "", "amount": 0,
    "rules": { "ng": { "to": "n", "where": "end" } },
    "words": [["going to", "gonna"]],
    "fx": { "size": -30, "melody": 125 }
  },
  "moods": {
    "telling": { "when": "plain", "direct": "open and friendly, glad to be asked", "pause": 0.35 },
    "showing off": { "when": "exclaim", "direct": "bursting with pride, quick, climbing at the end", "speed": 1.12, "pitch": 1.5, "melody": 40, "loud": 2, "pause": 0.3 },
    "checking": { "when": "question", "direct": "hopeful, a little small, watching for your reaction", "speed": 0.94, "pitch": 0.5, "melody": 15, "loud": -2, "pause": 0.8 },
    "unsure": { "when": "quiet", "direct": "nearly to themselves, the confidence slipping", "speed": 0.84, "pitch": -1, "melody": -30, "loud": -5, "whisper": 18, "pause": 0.9 },
    "determined": { "when": "", "direct": "chin up, steady, meaning every word", "speed": 0.93, "pitch": -0.5, "melody": -10, "loud": 1, "pause": 0.6 }
  },
  "reading": [
    { "text": "Hello! I'm Pip. I came all the way from the farm.", "mood": "telling" },
    { "text": "I can carry two buckets at once, and I don't spill a drop!", "mood": "showing off" },
    { "text": "And I can whistle so loud that the cows come home by themselves!", "mood": "showing off" },
    { "text": "Do you want to see?", "mood": "checking" },
    { "text": "Back home, everybody said it was really something.", "mood": "telling" },
    { "text": "Well, my grandma did. And the cows.", "mood": "unsure" },
    { "text": "But I'm going to be the best there ever was.", "mood": "determined" },
    { "text": "Just watch me!", "mood": "showing off" }
  ]
});
