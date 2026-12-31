/* Voice — the page itself: which screen is showing, the ⚙️ drawer, notes for improvement. Version in VERSION below and
   in index.html (?v= tags). Plain scripts, no build. Order: accent, fx, sound, live, core, lab, soundlab, people, reader, app. */
(function () {
  'use strict';
  var VERSION = '0.8.0';
  var V = window.Voice, $ = V.$, settings = V.settings, save = V.save, logError = V.logError;
  V.version = VERSION;

  /* ---------- screens: #lab (home), #people, #sounds, #stories, #story=<id>&mode=read|speed ---------- */
  var TITLES = { lab: '🎙️ Voice Lab', sounds: '💥 Sound Lab', people: '🎭 Characters', stories: '📚 Stories', listen: '👂 Listen' }, screen = 'lab';
  function route() {
    V.reader.stop(); V.labScreen.stop(); V.soundScreen.stop(); V.peopleScreen.stop(); V.listenScreen.stop();
    var q = {};
    location.hash.replace(/^#/, '').split('&').forEach(function (kv) { var a = kv.split('='); try { if (a[0]) q[a[0]] = decodeURIComponent(a[1] || ''); } catch (e) { /* a broken link: go home */ } });
    var isStory = !!q.story && V.reader.open(q.story, q.mode);
    screen = isStory ? 'story' : q.story != null || q.stories != null ? 'stories' : q.sounds != null ? 'sounds' : q.people != null ? 'people' : q.listen != null ? 'listen' : 'lab';
    if (!isStory) V.reader.close();
    $('labPage').hidden = screen !== 'lab'; $('soundPage').hidden = screen !== 'sounds'; $('peoplePage').hidden = screen !== 'people'; $('shelf').hidden = screen !== 'stories';
    $('listenPage').hidden = screen !== 'listen'; if (screen === 'listen') V.listenScreen.show();
    $('back').hidden = $('modeSeg').hidden = $('storyBar').hidden = !isStory; $('nav').hidden = isStory;
    $('title').textContent = isStory ? V.reader.story().cover + ' ' + V.reader.story().title : TITLES[screen];
    V.each($('nav').children, function (a) { if (a.dataset.go === screen) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (screen === 'stories') V.reader.renderShelf();
    window.scrollTo(0, 0); updateNoteWhere();
  }
  $('back').addEventListener('click', function () { location.hash = 'stories'; });
  window.addEventListener('hashchange', route);
  VoiceSound.swap = function (name) { return V.find('effects', settings.sfxSwap[name]); };

  /* ---------- ⚙️ drawer ---------- */
  function openDrawer(open) { $('drawer').hidden = !open; $('gear').setAttribute('aria-expanded', open ? 'true' : 'false'); if (open) { updateNoteWhere(); renderNotes(); } }
  $('gear').addEventListener('click', function () { openDrawer($('drawer').hidden); });
  $('closeDrawer').addEventListener('click', function () { openDrawer(false); });
  function renderSettings(key) {
    V.each(document.querySelectorAll('.drawer .seg[data-key]'), function (seg) {
      V.each(seg.children, function (b) { b.classList.toggle('on', String(settings[seg.dataset.key]) === b.dataset.v); });
    });
    document.body.className = 'size-' + settings.size + (settings.highlight === '1' ? '' : ' nohl');
    $('showErrors').checked = !!settings.showErrors;
    renderNotesToggle(); V.reader.settingsChanged(key);
  }
  V.each(document.querySelectorAll('.drawer .seg[data-key]'), function (seg) {
    seg.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      settings[seg.dataset.key] = b.dataset.v; save(); renderSettings(seg.dataset.key);
    });
  });
  $('showErrors').addEventListener('change', function () { settings.showErrors = $('showErrors').checked; save(); V.renderErrors(); });

  /* move voices and sounds to another device */
  $('codeCopy').addEventListener('click', function () {
    var code = V.exportLab(), n = V.lab.voices.length + V.lab.effects.length + V.lab.people.length;
    $('codeText').value = code; $('codeText').select();
    if (navigator.clipboard) navigator.clipboard.writeText(code).then(function () { $('codeMsg').textContent = 'Copied ' + n + '. Paste it in Voice on the other device.'; }, function () { $('codeMsg').textContent = 'Copy the text in the box.'; });
    else $('codeMsg').textContent = 'Copy the text in the box.';
  });
  $('codeAdd').addEventListener('click', function () {
    try { var n = V.importLab($('codeText').value); $('codeMsg').textContent = 'Added ' + n + '.'; $('codeText').value = ''; V.labScreen.refresh(); V.soundScreen.refresh(); V.peopleScreen.refresh(); }
    catch (e) { $('codeMsg').textContent = 'That is not a Voice code. Paste the whole text.'; }
  });

  /* hidden notes (script stories): off by default */
  function renderNotesToggle() {
    var on = settings.notes === '1';
    $('text').classList.toggle('showNotes', on);
    $('notesToggle').setAttribute('aria-pressed', on ? 'true' : 'false');
    $('notesToggle').querySelector('span').textContent = on ? 'Hide director\'s notes' : 'Director\'s notes';
  }
  $('notesToggle').addEventListener('click', function () { settings.notes = settings.notes === '1' ? '0' : '1'; save(); renderSettings(); });
  renderNotesToggle();

  /* collapsible panels */
  [].forEach.call(document.querySelectorAll('.panelHead'), function (h) {
    h.addEventListener('click', function () {
      var body = $(h.getAttribute('aria-controls')), open = body.hidden;
      body.hidden = !open; h.setAttribute('aria-expanded', open ? 'true' : 'false');
      h.querySelector('.panelMark').textContent = open ? '▾' : '▸';
    });
  });

  /* ---------- notes for improvement ---------- */
  var NKEY = 'voice.notes', noteFilter = 'open';
  function notes() { try { return JSON.parse(localStorage.getItem(NKEY) || '[]'); } catch (e) { return []; } }
  function saveNotes(n) { try { localStorage.setItem(NKEY, JSON.stringify(n)); return true; } catch (e) { logError('Notes could not be saved on this device.'); return false; } }
  function where() { return screen === 'story' ? V.reader.where() : screen === 'stories' ? { page: 'index.html', item: 'shelf', label: 'Story shelf' } : screen === 'sounds' ? { page: 'index.html', item: 'sounds', label: 'Sound Lab' } : screen === 'people' ? { page: 'index.html', item: 'people', label: 'Characters' } : screen === 'listen' ? { page: 'index.html', item: 'listen', label: 'Listen' } : { page: 'index.html', item: 'lab', label: 'Voice Lab' }; }
  function updateNoteWhere() { $('noteWhere').textContent = 'About: ' + where().label; }
  function renderNotes() {
    var list = $('noteList'), all = notes();
    [].forEach.call($('noteFilter').children, function (b) { b.classList.toggle('on', b.dataset.f === noteFilter); });
    list.innerHTML = '';
    all.filter(function (n) { return noteFilter === 'all' || n.status === noteFilter; })
      .sort(function (a, b) { return (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1) || (a.at < b.at ? 1 : -1); })
      .forEach(function (n) {
        var li = document.createElement('li');
        li.innerHTML = '<span></span><small></small>';
        li.querySelector('span').textContent = n.text;
        li.querySelector('small').textContent = n.where.label + ' · ' + new Date(n.at).toLocaleString();
        if (n.status === 'open') {
          var b = document.createElement('button'); b.type = 'button'; b.textContent = '✓ Done';
          b.addEventListener('click', function () { var a = notes(); a.forEach(function (x) { if (x.id === n.id) { x.status = 'done'; x.text = 'Done- ' + x.text; } }); saveNotes(a); renderNotes(); });
          li.appendChild(b);
        }
        list.appendChild(li);
      });
    if (!list.children.length) { var e = document.createElement('li'); e.textContent = 'No notes here yet.'; list.appendChild(e); }
  }
  $('noteSave').addEventListener('click', function () {
    var t = $('noteText').value.trim(); if (!t) return;
    var a = notes();
    a.push({ id: 'n-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6), at: new Date().toISOString(), status: 'open', text: t, where: where(), version: VERSION });
    if (saveNotes(a)) { $('noteText').value = ''; renderNotes(); }
  });
  $('noteCopy').addEventListener('click', function () {
    var s = JSON.stringify(notes(), null, 2);
    if (navigator.clipboard) navigator.clipboard.writeText(s).catch(function () { logError('Copy was blocked.'); });
  });
  $('noteFilter').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { noteFilter = b.dataset.f; renderNotes(); } });

  /* ---------- start ---------- */
  renderSettings(); V.renderErrors(); route();
  window.VoiceApp = { version: VERSION, logError: logError };
})();
