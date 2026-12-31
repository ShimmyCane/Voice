// Character profile. Shape: js/profile.js.
window.VOICE_PEOPLE = window.VOICE_PEOPLE || [];
window.VOICE_PEOPLE.push({
  "voiceProfile": 1,
  "id": "captain_bram",
  "name": "Captain Bram",
  "icon": "⚓",
  "about": "An old, wise, gentle grandfather who was a sea captain, proud and lonely.",
  "voice": {
    "icon": "🙂",
    "base": "af_heart",
    "english": "a",
    "made": {
      "high": -95,
      "bright": -35,
      "clear": -95,
      "quick": -95,
      "person": 12
    },
    "amount": 80,
    "speed": 1,
    "fx": {
      "pitch": 0,
      "size": 9,
      "melody": 90,
      "growl": 0,
      "shiver": 0,
      "whisper": 0,
      "robot": 0,
      "radio": 0,
      "echo": 0
    }
  },
  "moods": {
    "telling": {
      "when": "plain",
      "direct": "just talking",
      "speed": 1,
      "pitch": 0,
      "melody": 0,
      "loud": 0,
      "whisper": 0,
      "shiver": 0,
      "growl": 0,
      "pause": 0.35
    },
    "showing off": {
      "when": "exclaim",
      "direct": "bursting with pride",
      "speed": 1.12,
      "pitch": 1.5,
      "melody": 40,
      "loud": 2,
      "whisper": 0,
      "shiver": 0,
      "growl": 0,
      "pause": 0.3
    },
    "wondering": {
      "when": "question",
      "direct": "open and curious",
      "speed": 0.94,
      "pitch": 0.5,
      "melody": 15,
      "loud": -1,
      "whisper": 0,
      "shiver": 0,
      "growl": 0,
      "pause": 0.7
    },
    "low": {
      "when": "quiet",
      "direct": "heavy, slow to go on",
      "speed": 0.82,
      "pitch": -1,
      "melody": -35,
      "loud": -4,
      "whisper": 0,
      "shiver": 0,
      "growl": 0,
      "pause": 1
    }
  },
  "reading": [
    {
      "text": "Hello. I am so glad you came.",
      "mood": "telling"
    },
    {
      "text": "Watch this! Nobody else can do it like me!",
      "mood": "showing off"
    },
    {
      "text": "Have you ever seen anything like it?",
      "mood": "wondering"
    },
    {
      "text": "It was a long time ago...",
      "mood": "low"
    }
  ]
});
