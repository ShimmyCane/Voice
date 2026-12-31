// Character profile. Shape: js/profile.js.
window.VOICE_PEOPLE = window.VOICE_PEOPLE || [];
window.VOICE_PEOPLE.push({
  "voiceProfile": 1,
  "id": "queen_isolde",
  "name": "Queen Isolde",
  "icon": "🦊",
  "about": "A sly, clever queen, secretive and fierce, with a husky voice.",
  "voice": {
    "icon": "🙂",
    "base": "af_heart",
    "english": "a",
    "made": {
      "high": 20,
      "bright": 35,
      "clear": -95,
      "quick": 0,
      "person": 4
    },
    "amount": 80,
    "speed": 1,
    "fx": {
      "pitch": 0,
      "size": 3,
      "melody": 120,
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
    "angry": {
      "when": "exclaim",
      "direct": "through the teeth",
      "speed": 1.08,
      "pitch": -0.5,
      "melody": 10,
      "loud": 4,
      "whisper": 0,
      "shiver": 0,
      "growl": 18,
      "pause": 0.4
    },
    "secret": {
      "when": "quiet",
      "direct": "just between us",
      "speed": 0.92,
      "pitch": 0,
      "melody": -10,
      "loud": -4,
      "whisper": 40,
      "shiver": 0,
      "growl": 0,
      "pause": 0.7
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
    }
  },
  "reading": [
    {
      "text": "Hello. I am so glad you came.",
      "mood": "telling"
    },
    {
      "text": "No! I have heard enough!",
      "mood": "angry"
    },
    {
      "text": "Have you ever seen anything like it?",
      "mood": "wondering"
    },
    {
      "text": "Come closer. I have something to tell you...",
      "mood": "secret"
    }
  ]
});
