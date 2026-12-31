#!/usr/bin/env python3
"""Make the audio that is published with the page: characters (and stories read by a character) with Pocket TTS.

  python tools/make_audio.py                          what there is, and what is missing or out of date
  python tools/make_audio.py pip                      make Pip's audio (only the lines that changed)
  python tools/make_audio.py --all                    everything missing or out of date
  python tools/make_audio.py pip --line 3 --again     another take of line 3
  python tools/make_audio.py pip --text poem.txt      Pip reads a text file
  python tools/make_audio.py pip --story lion_mouse   Pip reads a story from the shelf
  python tools/make_audio.py someone.json             a character from the page or from an AI: adds it to the site
  python tools/make_audio.py someone.json --draft     only listen: goes to drafts/, the site does not change

Set-up and publishing: tools/README.md. The sound itself: tools/pocket_voice.py.
The first run downloads the voice model (98 MB) and a listener that checks the words (161 MB) into .models/.
"""
import argparse, datetime, hashlib, json, os, re, shutil, sys, tarfile, threading, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MODELS = ROOT / '.models'
WHISPER = 'https://huggingface.co/csukuangfj/sherpa-onnx-whisper-base.en/resolve/59eea950fc76df2453efb57e6c0fd334548e8ffe/'
# name: (address, sha256, bytes)
POCKET = 'sherpa-onnx-pocket-tts-int8-2026-01-26'
FILES = {
    POCKET + '.tar.bz2': ('https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/' + POCKET + '.tar.bz2', 'f4da7c7bd465f7b91e89191487fe90504396a51d6f0bcf94d0787633e2657293', 98337865),
    'base.en-encoder.int8.onnx': (WHISPER + 'base.en-encoder.int8.onnx', 'ef6b936f4c9b1d90a3b68634b60c4ed8576b26172b33c2535ec0e933c9edb823', 29120534),
    'base.en-decoder.int8.onnx': (WHISPER + 'base.en-decoder.int8.onnx', 'f7162ad6db2dbef16cfaeaa7f945b9d7dd9c1b8d472f6aca82f2273d185e4d41', 130669978),
    'base.en-tokens.txt': (WHISPER + 'base.en-tokens.txt', '306cd27f03c1a714eca7108e03d66b7dc042abe8c258b44c199a7ed9838dd930', 835554)}
HEAD = '// Made by tools/make_audio.py. Do not edit by hand.\n'
FEW, MOST = 4, 20       # takes of each line: at least, and at most when none is good yet


class Stop(Exception):
    """Something the person at the keyboard can fix. Printed without a trace."""


# ---- getting the models ------------------------------------------------------------------------------------------
def fetch(name):
    url, want, size = FILES[name]; path = MODELS / name
    if path.exists() and path.stat().st_size == size: return path
    MODELS.mkdir(exist_ok=True); part = path.with_name(path.name + '.part')
    print(f'Getting {name} ({size / 1e6:.0f} MB, once)')
    for go in range(3):
        try:
            h = hashlib.sha256(); got = 0; shown = -1
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'voice-make-audio'}), timeout=60) as r, open(part, 'wb') as f:
                while b := r.read(1 << 20):
                    f.write(b); h.update(b); got += len(b); p = got * 10 // size
                    if p != shown and sys.stdout.isatty(): print(f'  {got / 1e6:.0f} MB', end='\r', flush=True)
                    shown = p
            break
        except OSError as e:
            why = e
            if go < 2: print(f'  Did not work ({e}). Trying again.'); time.sleep(5 * (go + 1) if getattr(e, 'code', 0) != 429 else 90)
    else:
        part.unlink(missing_ok=True)
        raise Stop(f'Could not download {name}: {why}\n  Check the internet connection, or download it yourself from\n  {url}\n  and put it in {MODELS}')
    if h.hexdigest() != want:
        part.unlink(missing_ok=True); raise Stop(f'{name} arrived damaged, or it is not the file this tool was made for (checksum differs). Nothing was kept. Run the same command again.')
    part.replace(path); return path


def pocket_folder():
    out = MODELS / POCKET; need = 'lm_flow.int8.onnx lm_main.int8.onnx encoder.onnx decoder.int8.onnx text_conditioner.onnx vocab.json token_scores.json LICENSE README.md'.split()
    if (out / 'ready').exists() and all((out / n).exists() for n in need): return out
    pack = fetch(POCKET + '.tar.bz2'); print('Unpacking'); out.mkdir(exist_ok=True)
    with tarfile.open(pack) as t:
        for m in t:
            n = m.name.rsplit('/', 1)[-1]
            if m.isfile() and n in need and m.name.count('/') == 1:
                with open(out / n, 'wb') as f: shutil.copyfileobj(t.extractfile(m), f)
    (out / 'ready').write_text('ok'); pack.unlink(); return out


def listener_folder():
    for n in FILES:
        if n.startswith('base.en'): fetch(n)
    return MODELS


# ---- reading the site's files ------------------------------------------------------------------------------------
def read_js(text):
    """The object inside a plain  push({...})  file: JavaScript's looser spelling turned into JSON, so Node is not needed."""
    text = text[text.index('push(') + 5:]; out = []; end = 0
    for m in re.finditer(r'''("(?:[^"\\]|\\.)*")|'((?:[^'\\]|\\.)*)'|//[^\n]*|/\*.*?\*/|([A-Za-z_$][\w$]*)(?=\s*:)|,(?=(?:\s|//[^\n]*\n|/\*.*?\*/)*[}\]])|\)\s*;?\s*$''', text, re.S):
        out.append(text[end:m.start()]); end = m.end()
        if m[1]: out.append(m[1])
        elif m[2] is not None: out.append('"' + re.sub(r'(?<!\\)"', r'\\"', m[2].replace("\\'", "'")) + '"')
        elif m[3]: out.append('"' + m[3] + '"')
    return json.loads(''.join(out) + ('' if end else text))


def read_index(path):
    if not path.exists(): return None
    s = path.read_text(encoding='utf-8')
    try: return json.loads(s[s.index('/*{*/') + 5:s.rindex('/*}*/')])
    except ValueError: return None


def characters():
    out = {}
    for f in sorted((ROOT / 'people').glob('*.js')):
        if not f.name.endswith('.audio.js'): p = read_js(f.read_text(encoding='utf-8')); out[p.get('id') or f.stem] = p
    return out


def tidy(v):
    """Without the empty fields a page export carries."""
    if isinstance(v, dict): v = {k: tidy(x) for k, x in v.items()}; return {k: x for k, x in v.items() if x not in ('', {}, [])}
    return v


def slug(s): return re.sub(r'[^a-z0-9]+', '_', s.lower()).strip('_')[:30]


def from_file(path, called=None):
    """Profiles in a file: one saved by the page, an AI's whole answer, or a Voice code with several."""
    s = path.read_text(encoding='utf-8-sig')
    try: d = json.loads(s[s.index('{'):s.rindex('}') + 1])
    except ValueError: raise Stop(f'{path} has no character profile in it.')
    found = d.get('people') if d.get('voiceLab') == 1 else [d] if d.get('voiceProfile') == 1 else []
    if not found: raise Stop(f'{path} has no character profile in it (it should contain "voiceProfile": 1).')
    keep = 'name icon about design who voice moods reading'.split(); taken = characters(); out = []
    for p in found:
        name = str(called or p.get('name') or 'Someone')[:30]; base = id = slug(name) or 'someone'; n = 2; q = tidy({**{k: p[k] for k in keep if k in p}, 'name': name})
        while id in taken and {k: taken[id].get(k) for k in keep if k in taken[id]} != q and taken[id].get('name') != name: id = f'{base}_{n}'; n += 1
        q = {'voiceProfile': 1, 'id': id, 'name': name, **{k: v for k, v in q.items() if k != 'name'}}
        if not isinstance(q.get('moods'), dict) or not q['moods']: q['moods'] = {'plain': {'when': 'plain'}}
        taken[id] = q; out.append(q)
    return out


def write(path, text):
    path.parent.mkdir(exist_ok=True); path.write_text(text, encoding='utf-8', newline='\n')


def add_tag(src, after):
    """Every script needs its line in index.html. Uses the version number already there."""
    page = ROOT / 'index.html'; s = page.read_bytes().decode('utf-8')
    if f'src="{src}?' in s: return
    m = re.search(r'[^\n]*<script src="' + re.escape(after) + r'\?([^"]*)"></script>(\r?\n)', s) or re.search(r'(?=<script src="js/published\.js\?([^"]*)"></script>(\r?\n))', s)
    page.write_bytes((s[:m.end()] + f'<script src="{src}?{m[1]}"></script>{m[2]}' + s[m.end():]).encode('utf-8')); print(f'  added {src} to index.html')


def add_character(p):
    write(ROOT / 'people' / f'{p["id"]}.js', '// Character profile. Shape: js/profile.js.\nwindow.VOICE_PEOPLE = window.VOICE_PEOPLE || [];\nwindow.VOICE_PEOPLE.push(' + json.dumps(p, ensure_ascii=False, indent=2) + ');\n'); add_tag(f'people/{p["id"]}.js', '-')


# ---- what to say -------------------------------------------------------------------------------------------------
def direct(text, p):
    """Plain text -> lines with a mood, by the same simple rules as js/profile.js."""
    names = list(p['moods']); by = {}
    for n in names: by.setdefault((p['moods'][n] or {}).get('when'), n)
    out = []
    for par in re.split(r'\n+', text):
        for s in re.findall(r'[^.!?…]+[.!?…]*["”’\')]*\s*|[.!?…]+', par):
            s = s.strip()
            if not s: continue
            if out and (not re.search(r'\w', s) or re.search(r'\b(Mr|Mrs|Ms|Dr|St)\.$', out[-1]['text'])): out[-1]['text'] += (' ' if re.search(r'\w', s) else '') + s; continue
            out.append({'text': s, 'mood': mood_of(s, by, names)})
    return out


def mood_of(s, by, names):
    e = s.rstrip('"”’\') '); w = 'exclaim' if e.endswith('!') else 'question' if e.endswith('?') else 'quiet' if e.endswith(('…', '...')) or s.startswith('(') else 'plain'
    return by.get(w) or by.get('plain') or names[0]


class Job:
    """One published recording: a character and the lines it reads."""
    def __init__(self, person, name='', story=None, lines=None):
        self.p, self.name, self.story = person, name, story; id = person['id']; moods = list(person['moods'])
        self.mp3 = f'audio/{story["id"]}.{id}.mp3' if story else f'audio/people.{id}{"." + name if name else ""}.mp3'
        self.js = ROOT / (f'stories/{story["id"]}.{id}.audio.js' if story else f'people/{id}{"." + name if name else ""}.audio.js')
        self.old = read_index(self.js); self.title = f'{person.get("name") or id}' + (f' reads {story["id"]}' if story else f' reads {name}' if name else '')
        if story:
            by = {}; [by.setdefault((person['moods'][n] or {}).get('when'), n) for n in moods]
            lines = [{'text': t, 'mood': mood_of(t, by, moods)} for t in self.paragraphs()]
        lines = lines or (self.old['lines'] if name and self.old else person.get('reading') or [])
        self.lines = [{'text': str(l['text']).strip()[:600], 'mood': l.get('mood') if l.get('mood') in person['moods'] else moods[0]} for l in lines if str(l.get('text') or '').strip()]
        for l in self.lines:
            l['rec'] = voice.recipe(person, l['mood']); l['say'] = voice.respell(l['text'], (person.get('voice') or {}).get('words')); l['id'] = voice.fingerprint(l['rec'], l['say'])
            l['pause'] = max(.45, voice.limit((person['moods'][l['mood']] or {}).get('pause'), voice.MOOD['pause'])) if story else voice.limit((person['moods'][l['mood']] or {}).get('pause'), voice.MOOD['pause'])
        self.had = {}
        if self.old and (ROOT / self.mp3).exists():
            for l in self.old['lines']: self.had.setdefault((l['id'], l['text']), l)
        for l in self.lines: l['old'] = self.had.get((l['id'], l['text'])); l['take'] = (l['old'] or {}).get('take', 0)

    def paragraphs(self): s = self.story; return [l['text'] for l in s['script']] if s.get('script') else s['paragraphs']

    def state(self):
        n = sum(not l['old'] for l in self.lines)
        if not self.lines: return 'nothing to read'
        if not self.had: return 'not made yet'
        if n: return f'{n} of {len(self.lines)} lines changed'
        same = lambda l: [l['text'], l['mood'], round(l['pause'], 3)]
        if [same(l) for l in self.lines] != [same(l) for l in self.old['lines']]: return 'order or pauses changed'
        return 'ready' if self.story or self.old.get('recipe') == self.recipe() else 'same sound, new details'

    def recipe(self): return {'voice': self.p.get('voice') or {}, 'moods': self.p['moods']}


def find_story(id):
    f = ROOT / 'stories' / f'{id}.js'
    if not f.exists() or '.' in id: raise Stop(f'There is no story "{id}". Stories: ' + ', '.join(sorted(x.stem for x in (ROOT / 'stories').glob('*.js') if '.' not in x.stem)))
    s = read_js(f.read_text(encoding='utf-8'))
    if s.get('lang') != 'en': raise Stop(f'"{id}" is not in English. This voice model speaks English only.')
    return s


def published(p):
    """This character's own reading, and every other recording made earlier."""
    out = [Job(p)]
    for f in sorted((ROOT / 'people').glob(f'{p["id"]}.*.audio.js')): out.append(Job(p, name=f.name[len(p['id']) + 1:-9]))
    for f in sorted((ROOT / 'stories').glob(f'*.{p["id"]}.audio.js')): out.append(Job(p, story=find_story(f.name.split('.')[0])))
    return out


# ---- making ------------------------------------------------------------------------------------------------------
class Maker:
    def __init__(self, a):
        folder, ears = pocket_folder(), None if a.no_check else listener_folder()
        keep = os.dup(2); log = open(MODELS / 'log.txt', 'w'); os.dup2(log.fileno(), 2); sys.stderr = os.fdopen(keep, 'w', encoding='utf-8', errors='replace')      # the models chatter; it goes to .models/log.txt
        self.a = a; self.local = threading.local(); self.folder = folder; self.ears = ears; self.clips = {}; self.lock = threading.Lock()

    def tools(self):
        if not hasattr(self.local, 't'): self.local.t = (voice.Speaker(self.folder), voice.Listener(self.ears) if self.ears else None)
        return self.local.t

    def clip(self, rec, plain):
        with self.lock:
            for r in (rec, plain):
                k = json.dumps(r, sort_keys=True)
                if k not in self.clips: c = voice.clip_for(r); self.clips[k] = (c, voice.tone(voice.look(c)))
            return self.clips[json.dumps(rec, sort_keys=True)][0], self.clips[json.dumps(plain, sort_keys=True)][1]

    def line(self, pool, l, plain):
        rec, (clip, home) = l['rec'], self.clip(l['rec'], plain); out = []; best = []
        for n, piece in enumerate(voice.pieces(l['say']) or [l['say']]):
            seeds = [l['take'] * 1000 + n * 100 + i + 1 for i in range(MOST)]; tries = []
            for part in (seeds[:FEW], seeds[FEW:9], seeds[9:14], seeds[14:]):       # stop as soon as a take is good
                tries += pool.map(lambda s: voice.take(*self.tools(), piece, rec, clip, home, s), part)
                b = min(tries, key=lambda t: (round(t['mark'], 6), t['seed']))
                if b['mark'] < 3: break
            if out: out.append(np.zeros(int(.22 * voice.SR)))
            done = []
            for i, b in enumerate(sorted(tries, key=lambda t: (round(t['mark'], 6), t['seed']))[:3]):       # the finished sound is checked too; the next best take steps in
                y = voice.finish(b['audio'], b['parts'], {**rec, 'spoken': voice.syllables(piece)}, b['seed'])
                heard = pool.submit(lambda: self.tools()[1].hear(y)).result() if self.ears else ''; done.append((voice.wrong_words(piece, heard) if self.ears else 0, i, heard, y, b))
                if not done[-1][0]: break
            wrong, _, heard, y, b = min(done, key=lambda d: d[:2]); b = {**b, 'wrong': wrong, 'heard': heard}; out.append(y); best.append(({k: b[k] for k in ('seed', 'hz', 'wrong', 'heard')}, len(tries)))
        x = np.concatenate(out); hz = voice.middle(voice.look(x)[0])
        l['note'] = {'hz': round(hz), 'wrong': sum(b['wrong'] for b, _ in best) if self.ears else None}
        ears = 'not checked' if not self.ears else f'{l["note"]["wrong"]} wrong'
        print(f'  {l["n"]:>2} {l["mood"]:<12.12} {rec["hz"]:>4.0f} Hz wanted, take {"+".join(str(b["seed"]) for b, _ in best)} of {sum(n for _, n in best)} gave {best[0][0]["hz"]:.0f}, now {hz:.0f} | {len(x) / voice.SR:.1f} s, {voice.loudness(x):.0f} dB | words: {ears} | {l["text"][:44]}' + (f'\n     heard: {" ".join(b["heard"] for b, _ in best)}' if l['note']['wrong'] else ''), flush=True)
        return x

    @staticmethod
    def pack(d, lines): j = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':')); return j(d)[:-1] + ',"lines":[\n' + ',\n'.join(map(j, lines)) + '\n]}'

    def run(self, job, pool, draft=False):
        store = MODELS / 'lines'; store.mkdir(parents=True, exist_ok=True); kept = None; sound = []; plain = voice.recipe(job.p, next((n for n, m in job.p['moods'].items() if (m or {}).get('when') == 'plain'), next(iter(job.p['moods'])))); made = 0
        for n, l in enumerate(job.lines):
            l['n'] = n + 1; f = store / f'{l["id"]}-{l["take"]}{"" if self.ears else "-unchecked"}.wav'; info = f.with_suffix('.json')
            if f.exists() and info.exists() and not self.a.force: x = voice.sf.read(f)[0]; l['note'] = json.loads(info.read_text())
            elif l['old'] and not l.get('again') and not self.a.force:      # another computer made it: take the line out of the published recording
                if kept is None: kept = voice.sf.read(ROOT / job.mp3)[0]
                x = kept[int(l['old']['start'] * voice.SR):int(l['old']['end'] * voice.SR)]; l['note'] = {k: l['old'].get(k) for k in ('hz', 'wrong')}
            else: x = self.line(pool, l, plain); voice.sf.write(f, x, voice.SR, subtype='PCM_16'); x = voice.sf.read(f)[0]; info.write_text(json.dumps(l['note'])); made += 1
            sound.append(x)
        if not draft and job.state() == 'same sound, new details' and not made:
            s = job.js.read_text(encoding='utf-8'); d = {**job.old, 'recipe': job.recipe()}; rows = d.pop('lines'); a, z = s.index('/*{*/') + 5, s.rindex('/*}*/')
            write(job.js, s[:a] + self.pack(d, rows) + s[z:]); print('  sound kept, details updated'); return 0
        lines, all, at = [], [], .05; all.append(np.zeros(int(at * voice.SR)))
        for l, x in zip(job.lines, sound):
            end = at + len(x) / voice.SR; gap = max(.12, l['pause'])
            lines.append({'text': l['text'], 'mood': l['mood'], 'start': round(at, 3), 'end': round(end, 3), 'pause': l['pause'], 'id': l['id'], 'take': l['take'], **l['note'], 'words': voice.word_times(x, l['text'], at)}); all += [x, np.zeros(round(gap * voice.SR))]; at = end + round(gap * voice.SR) / voice.SR
        mp3 = ROOT / 'drafts' / f'{Path(job.mp3).name}' if draft else ROOT / job.mp3; mp3.parent.mkdir(exist_ok=True); all = np.concatenate(all)
        voice.sf.write(mp3, all, voice.SR, format='MP3', bitrate_mode='CONSTANT', compression_level=.5); print(f'  {len(all) / voice.SR:.1f} s, {mp3.stat().st_size / 1000:.0f} KB -> {mp3.relative_to(ROOT).as_posix()}')
        if draft: return made
        base = {'src': job.mp3, 'duration': round(len(all) / voice.SR, 2), 'rev': hashlib.sha256(json.dumps([[l['id'], l['take'], l['pause']] for l in job.lines]).encode()).hexdigest()[:8], 'made': datetime.date.today().isoformat(), 'service': 'Pocket TTS', 'voice': job.p.get('name') or job.p['id'], 'clips': sorted({l['rec']['clip'] for l in job.lines})}
        if job.story:
            d = {**base, 'timing': 'estimated in each line', 'source': job.paragraphs(), 'words': [l['words'] for l in lines]}
            for l in lines: l.pop('words')
            s = json.dumps(job.story['id'])
            text = HEAD + f'window.VOICE_AUDIO = window.VOICE_AUDIO || {{}};\nwindow.VOICE_AUDIO[{s}] = window.VOICE_AUDIO[{s}] || {{}};\nwindow.VOICE_AUDIO[{s}]["pocket:{job.p["id"]}"] = /*{{*/'
            tail = '/*}*/;\n'
        else:
            d = {'person': job.p['id'], 'reading': job.name, **base, 'recipe': job.recipe()}; text = HEAD + 'window.VOICE_PEOPLE_AUDIO = window.VOICE_PEOPLE_AUDIO || [];\nwindow.VOICE_PEOPLE_AUDIO.push(/*{*/'; tail = '/*}*/);\n'
        write(job.js, text + self.pack(d, lines) + tail)
        rel = job.js.relative_to(ROOT).as_posix(); add_tag(rel, next((f for f in ([f'stories/{job.story["id"]}.audio.js', f'stories/{job.story["id"]}.js'] if job.story else [f'people/{job.p["id"]}.js']) if f'src="{f}?' in (ROOT / 'index.html').read_text(encoding='utf-8')), '-'))
        return made


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('who', nargs='*', help='characters by name or id, or profile files (.json)')
    ap.add_argument('--all', action='store_true', help='every character, only what is missing or out of date'); ap.add_argument('--list', action='store_true', help='show what there is and stop')
    ap.add_argument('--line', type=int, metavar='N', help='only this line, counted from 1'); ap.add_argument('--again', action='store_true', help='another take (of --line, or of every line)')
    ap.add_argument('--text', metavar='FILE', help='read this text file'); ap.add_argument('--story', metavar='ID', help='read this story')
    ap.add_argument('--name', help='call a character from a file by this name'); ap.add_argument('--draft', action='store_true', help='write to drafts/ only'); ap.add_argument('--no-check', action='store_true', help='skip the listener: no 161 MB download, but nobody checks the words')
    ap.add_argument('--force', action='store_true', help='make the lines again even if they are ready'); ap.add_argument('--jobs', type=int, default=max(1, min(4, (os.cpu_count() or 2) // 2)), help='how many takes at once (about 1 GB of memory each)')
    a = ap.parse_args(); people = characters(); chosen, new = [], []
    for w in a.who:
        hit = [p for p in people.values() if w.lower() in (p['id'].lower(), str(p.get('name')).lower())]
        if hit: chosen += hit
        elif Path(w).is_file(): new += from_file(Path(w), a.name)
        else: raise Stop(f'I do not know "{w}". Characters: ' + ', '.join(f'{p.get("name")} ({i})' for i, p in people.items()) + '. Or give a profile file.')
    if a.all: chosen = list(people.values())
    if a.text and a.story: raise Stop('Use --text or --story, not both.')
    if (a.text or a.story or a.line or a.again) and not chosen + new: raise Stop('Say who, for example:  python tools/make_audio.py pip --text poem.txt')
    if not chosen + new or a.list:
        for p in chosen + new or people.values():
            for j in published(p): print(f'{j.title:<34} {j.state()}')
        print('\nMake one:  python tools/make_audio.py <name>      Everything missing or changed:  --all'); return
    if a.text: f = Path(a.text); body = f.read_text(encoding='utf-8-sig') if f.is_file() else None
    if a.text and body is None: raise Stop(f'There is no file {a.text}')
    story = find_story(a.story) if a.story else None; jobs = []
    for p in new:
        if not a.draft: add_character(p); print(f'Added {p.get("name")} as people/{p["id"]}.js. This repo is public: look at that file before you publish it.')
    for p in chosen + new:
        if a.text: jobs.append(Job(p, name=slug(Path(a.text).stem) or 'text', lines=direct(body, p)))
        elif a.story: jobs.append(Job(p, story=story))
        elif p in new or a.line or a.again or a.draft: jobs.append(Job(p))
        else: jobs += published(p)
    maker = pool = None; t0 = time.time()
    for j in jobs:
        if a.line and not 1 <= a.line <= len(j.lines): raise Stop(f'{j.title} has {len(j.lines)} lines.')
        if a.again:
            for n, l in enumerate(j.lines):
                if not a.line or n + 1 == a.line: l['take'] += 1; l['again'] = True
        elif a.line:
            if a.draft: j.lines = [j.lines[a.line - 1]]
            elif a.force: MODELS.joinpath('lines', f'{j.lines[a.line - 1]["id"]}-{j.lines[a.line - 1]["take"]}.wav').unlink(missing_ok=True); a.force = False; j.lines[a.line - 1].update(old=None)
        s = j.state()
        if s == 'nothing to read': print(f'{j.title}: no lines to read.'); continue
        if s == 'ready' and not (a.force or a.again or a.draft): print(f'{j.title}: ready, nothing to do.'); continue
        print(f'{j.title}: {s}')
        if not maker: maker = Maker(a); pool = ThreadPoolExecutor(max(1, a.jobs))
        maker.run(j, pool, a.draft)
    if maker: pool.shutdown(); print(f'Done in {time.time() - t0:.0f} s. ' + ('Listen: drafts/' if a.draft else 'Listen: open index.html. Publish: commit audio/, people/, stories/ and index.html.'))


if __name__ == '__main__':
    try:
        for s in (sys.stdout, sys.stderr): s.reconfigure(encoding='utf-8', errors='replace')      # a Windows window may use an older alphabet
        try: import numpy as np; import pocket_voice as voice; import pyworld, sherpa_onnx  # noqa: F401
        except ImportError as e: raise Stop(f'A part is missing ({e.name}). Run this once:  python -m pip install -r requirements.txt')
        main()
    except Stop as e: sys.exit(f'\n{e}')
    except KeyboardInterrupt: sys.exit('\nStopped. Finished lines are kept; run the same command to go on.')
