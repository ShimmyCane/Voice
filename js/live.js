/* Voice — the page's side of the voice maker (js/live_worker.js). Nothing big loads until someone asks to hear a voice.
   The first time it downloads the open Kokoro model (about 92 MB small, 326 MB fast) from huggingface.co; the browser keeps it.
   Library: lib/kokoro.web.js (kokoro-js 1.2.1, Apache 2.0). English only (its text-to-sounds step is English). */
(function () {
  'use strict';
  var worker = null, seq = 0, waiting = {}, ready = false, engine = '', loading = null, onProgress = null, files = {};
  var tag = (document.currentScript && document.currentScript.src.split('?')[1]) || '';     // same ?v= as this file, so page and worker always match

  function start() {
    if (worker) return worker;
    worker = new Worker(new URL('js/live_worker.js' + (tag ? '?' + tag : ''), document.baseURI).href, { type: 'module' });
    worker.onmessage = function (e) {
      var m = e.data;
      if (m.type === 'progress') {
        files[m.file] = [m.loaded, m.total];
        var got = 0, all = 0;
        for (var f in files) { got += files[f][0]; all += files[f][1]; }
        if (onProgress) onProgress(got, all);
        return;
      }
      var w = waiting[m.id]; if (!w) return;
      delete waiting[m.id];
      if (m.type === 'error') w.reject(new Error(m.message)); else w.resolve(m);
    };
    worker.onerror = function (e) {
      var msg = (e && e.message) || 'The voice maker stopped.';
      Object.keys(waiting).forEach(function (k) { waiting[k].reject(new Error(msg)); delete waiting[k]; });
      worker = null; ready = false; loading = null;
    };
    return worker;
  }
  function ask(msg) {
    return new Promise(function (resolve, reject) {
      msg.id = ++seq; waiting[msg.id] = { resolve: resolve, reject: reject };
      start().postMessage(msg);
    });
  }

  function load(device, progress) {
    onProgress = progress;
    if (ready && engine === device) return Promise.resolve();
    if (loading && engine === device) return loading;
    engine = device; ready = false; files = {};
    var mine = loading = ask({ type: 'load', device: device }).then(function () { if (engine === device) ready = true; }, function (err) { if (loading === mine) loading = null; throw err; });
    return loading;
  }

  window.VoiceLive = {
    load: load,
    sounds: function (text, english) { return ask({ type: 'sounds', text: text, english: english }).then(function (m) { return m.sounds; }); },
    // o: { sounds, base or style, melody, amount 0..1, speed } -> { audio: Float32Array, rate }
    speak: function (o) { return ask({ type: 'speak', sounds: o.sounds, base: o.base, style: o.style, melody: o.melody, amount: o.amount, speed: o.speed }).then(function (m) { return { audio: m.audio, rate: m.rate }; }); },
    ready: function () { return ready; }
  };
})();
