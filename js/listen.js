/* Voice — 👂 Listen: from a recording of a learner to a "context": the words AND how they were said. No page code.
   Works in a page, a worker or Node, next to js/fx.js (pitch). Design, thresholds, sources and limits: docs/listen.md.

   VoiceListen.listen(samples, rate, { lang, target, model, usual, onStep }) -> Promise<context>
     model   from js/listen_model.js. Without it you still get the pauses, melody and loudness, but no words.
     target  what they were meant to read (optional).   usual  an earlier context.measures of the same learner (optional).
   VoiceListen.toText(context) -> the same as plain text for a teacher or any AI.
   VoiceListen.compare(measuresBefore, measuresNow) -> what moved, in plain words.

   Rule for everything here: say what was heard and where, never a grade, never a diagnosis, never an emotion as a fact. */
(function (root) {
  'use strict';
  var VERSION = 1, RATE = 16000, HOP = 0.01;
  var T = {
    pause: 0.25,        // s. Shorter silences are ordinary speech
    longPause: 1,       // s. Worth a teacher's ear
    gap: 0.12,          // s. Closed lips inside a word ("pa-per") are not a pause
    hold: 0.24, stillness: 2.6, level: 2.5, hum: 4,      // s, dB per 80 ms, semitones: a held sound
    near: 9,            // log-probability: the word in the text fits the sound nearly as well as the one heard
    unsure: 0.25,       // the recogniser gave this word less than one chance in four
    sameText: 0.4,      // share of words that must match before a recording is compared with the text
    look: 1.8, lookBy: 0.25,        // times and s longer than expected: have a second look at this word
    drawn: 2.2,         // times this speaker's own usual length per syllable
    drawnBy: 0.3,       // s longer than usual, at least
    rise: 2.5,          // semitones up at the end of a statement
    fade: 10,           // dB quieter at the end than in the phrase
    enoughSpeech: 4, enoughWords: 6, enoughPhrases: 3
  };
  var FILLERS = {
    en: /^(u+h*m+|u+h+|e+r+m*|h+m+|m+h*m+|a+h+|e+h+)$/i, zh: /^(嗯+|呃+|额+|唔+|哦+|噢+|啊+)$/, ja: /^(えっ?と|えー+と?|あの[ー う]*|うーん|ええと|んー+)$/, ko: /^(음+|어+|그+)$/,
    es: /^(e+h+|e+m+|m+)$/i, fr: /^(e+u+h+|h?e+u+|b[ae]n?h)$/i, de: /^(ä+h*m*|h+m+)$/i, it: /^(e+h+m*|m+)$/i, pt: /^(é+|h?[ãa]+|h+u*m+|eh+)$/i
  };
  // Shown to the recogniser before it starts: speech written down with every stumble. Otherwise it tidies them away.
  var HINTS = {
    en: ' Um, I, uh, I went to the, the, um, market.', zh: '嗯，我，我今天，呃，那个，去了，去了学校。', es: ' Eh, yo, yo fui a la, a la, eh, tienda.', fr: ' Euh, je, je suis allé à la, à la, euh, maison.',
    de: ' Ähm, ich, ich bin in die, die, äh, Schule gegangen.', it: ' Ehm, io, io sono andato alla, alla, eh, scuola.', pt: ' Hum, eu, eu fui à, à, é, escola.', ja: 'えっと、私は、私は、あの、学校に、行きました。', ko: ' 음, 저는, 저는 어, 학교에 갔어요.'
  };
  // The recogniser mixes traditional and simplified characters in one sentence; the stories here are simplified.
  var OLD = '們個這來時會說國學過還對裡裏後問見車長門開關東樂書話語讀寫聽買賣錢飯館魚鳥馬龍貓豬雞鴨鵝蘋葉樹種綠紅藍黃顏雲風電腦機場點鐘間誰誒嗎麼為從現歲幾兩張條隻雙塊頭髮臉腳體醫員師爺媽孫兒親愛歡興難聲響輕靜讓給請謝應該當實覺認識記憶習練試題錯號數萬億歷業務廠產報紙線網絡視頻臺灣島陽陰晝涼熱濕乾淨髒舊壞強遠進運動飛輪橋樓層廳廚廁潔燈牆畫圖結繩終經縣約級純細織組紀續總緊罵駕驚險驗騎騙鬆鬥戲戰擔護擁擠據擺攝節藝術蓋藥薩獨獵獅獸獎戶勞勝勢區協單衛參嚴嘗團園圍圓堅塵壓壯夢夠奮奪婦嬰寧寶審導將屬嶺幫幹庫廣異彎彈彙慶懷戀掃掛採換損搶搖撲擊攔敗敵斷無晉暫曉曬殺殼毀氣決況沖沒溫滅滿漁漢潛澤濟濃淺災爐爛爭牽猶獲瑪環畢療瘋發盜盡監盤眾睜礦禮禍離穀穩窮窩競筆築簡糧紋納紛紗統絲絕維緣縮縱聖聞聰聯職肅腫腸膚膽臨舉艦蔥蔣蝦螞蟲蠟衝補裝複規覽觀觸訂計訊討訓許訴詞詩詳誠誤誇調談論諾謀謂講證譯議譽財貝負貢貧貨販貪責貴貸費賀資賊賓賞賠賴賽贈贏趕趙趨跡踐躍軍軟載輔輛輝輩輸轉辦辭農連週遊違遙適遷選遺郵鄉鄰醜釋針鈴鉛銀銅鋼錄鍋鍵鎖鎮鏡鐵鑰閃閉閱闊隊階陣陳陸際隨隱雖雜靈韓頁頂順須預領頗頸顆額願顛類顧顯飄飲飽餅養餓餘駐魯鮮麗麥麵齊齒齡嘆嚇寬壽幣拋檢樣櫃歐殘滾漲灑燒獻畝確稱筍簽籃籠罰義聳艷蘇處蠶訪諒賬輯遞邊鄧醬鈔鋪錶闖顱飼駱騰驢鬍鹽鹹黨鼴嗚嘩噴嚨夥姊孃嶼巖帳帶廢徹態慣憂憐懶',
    NEW = '们个这来时会说国学过还对里里后问见车长门开关东乐书话语读写听买卖钱饭馆鱼鸟马龙猫猪鸡鸭鹅苹叶树种绿红蓝黄颜云风电脑机场点钟间谁诶吗么为从现岁几两张条只双块头发脸脚体医员师爷妈孙儿亲爱欢兴难声响轻静让给请谢应该当实觉认识记忆习练试题错号数万亿历业务厂产报纸线网络视频台湾岛阳阴昼凉热湿干净脏旧坏强远进运动飞轮桥楼层厅厨厕洁灯墙画图结绳终经县约级纯细织组纪续总紧骂驾惊险验骑骗松斗戏战担护拥挤据摆摄节艺术盖药萨独猎狮兽奖户劳胜势区协单卫参严尝团园围圆坚尘压壮梦够奋夺妇婴宁宝审导将属岭帮干库广异弯弹汇庆怀恋扫挂采换损抢摇扑击拦败敌断无晋暂晓晒杀壳毁气决况冲没温灭满渔汉潜泽济浓浅灾炉烂争牵犹获玛环毕疗疯发盗尽监盘众睁矿礼祸离谷稳穷窝竞笔筑简粮纹纳纷纱统丝绝维缘缩纵圣闻聪联职肃肿肠肤胆临举舰葱蒋虾蚂虫蜡冲补装复规览观触订计讯讨训许诉词诗详诚误夸调谈论诺谋谓讲证译议誉财贝负贡贫货贩贪责贵贷费贺资贼宾赏赔赖赛赠赢赶赵趋迹践跃军软载辅辆辉辈输转办辞农连周游违遥适迁选遗邮乡邻丑释针铃铅银铜钢录锅键锁镇镜铁钥闪闭阅阔队阶阵陈陆际随隐虽杂灵韩页顶顺须预领颇颈颗额愿颠类顾显飘饮饱饼养饿余驻鲁鲜丽麦面齐齿龄叹吓宽寿币抛检样柜欧残滚涨洒烧献亩确称笋签篮笼罚义耸艳苏处蚕访谅账辑递边邓酱钞铺表闯颅饲骆腾驴胡盐咸党鼹呜哗喷咙伙姐娘屿岩帐带废彻态惯忧怜懒';
  function simple(t) { return t.replace(/[\u4e00-\u9fff]/g, function (c) { var i = OLD.indexOf(c); return i < 0 ? c : NEW[i]; }).replace(/那哥/g, '那个'); }
  var CJK = /[\u3040-\u30ff\u3400-\u9fff]/, TONE = { zh: 1, yue: 1, vi: 1, th: 1 }, END = /[.!?…。！？।]["'”’」』)）]*$/, MID = /[,;:，；：、—]["'”’」』)）]*$/;
  var LINK = /^(and|but|or|so|because|if|when|while|although|though|that|which|who|where|then|than|after|before|until|和|但是|可是|因为|所以|如果|然后|而且|或者|就)$/i;
  var DOUBLES = /^(very|really|no|yes|yeah|bye|ha|that|had|so|please|many|long|far|again|more|knock|choo|there|now|哈|谢谢|是|对|好|不|很|非常|看看|慢慢|常常)$/i;

  function med(a) { if (!a.length) return 0; var b = a.slice().sort(function (x, y) { return x - y; }), h = b.length >> 1; return b.length % 2 ? b[h] : (b[h - 1] + b[h]) / 2; }
  function pct(a, p) { if (!a.length) return 0; var b = Float64Array.from(a).sort(); return b[Math.min(b.length - 1, Math.floor(p * b.length))]; }
  function sum(a, f) { return a.reduce(function (s, x) { return s + (f ? f(x) : x); }, 0); }
  function r2(x) { return Math.round(x * 100) / 100; }
  function r1(x) { return Math.round(x * 10) / 10; }
  function semi(f, base) { return 12 * Math.log(f / base) / Math.LN2; }
  function bare(w) { return w.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}\p{M}']/gu, '').replace(/^'+|'+$/g, ''); }
  function syllables(w, lang) {
    w = bare(w); if (!w) return 0;
    if (CJK.test(w)) return (w.match(/[\u3400-\u9fff\u3041-\u3096\u30a1-\u30fa]/g) || []).filter(function (c) { return !/[ゃゅょャュョぁぃぅぇぉっッ]/.test(c); }).length || 1;
    if (/[\uac00-\ud7af]/.test(w)) return (w.match(/[\uac00-\ud7af]/g) || []).length;
    var g = w.normalize('NFD').replace(/\p{M}/gu, '').match(/[aeiouy]+/g), n = g ? g.length : 1;
    if (lang === 'en' && n > 1 && /[^aeiouyl]e$|[^aeiouy]es$|[^aeiouytd]ed$/.test(w)) n--;
    return Math.max(1, n);
  }

  function resample(x, rate) {
    if (rate === RATE) return x;
    var k = rate / RATE, n = Math.floor(x.length / k), y = new Float32Array(n), half = Math.max(1, k);
    for (var i = 0; i < n; i++) { var c = i * k, s = 0, w = 0; for (var j = Math.max(0, Math.ceil(c - half)); j <= Math.min(x.length - 1, c + half); j++) { var v = 1 - Math.abs(j - c) / (half + 1e-9); s += x[j] * v; w += v; } y[i] = w ? s / w : 0; }
    return y;
  }

  // A WAV file -> samples between -1 and 1, one channel. The page and the command line both use this, so they hear the same thing.
  function readWav(bytes) {
    var d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), at = 12, f = null;
    function id(o) { return String.fromCharCode(d.getUint8(o), d.getUint8(o + 1), d.getUint8(o + 2), d.getUint8(o + 3)); }
    if (bytes.length < 44 || id(0) !== 'RIFF' || id(8) !== 'WAVE') return null;
    while (at + 8 <= bytes.length) {
      var k = id(at), n = d.getUint32(at + 4, true), o = at + 8;
      if (k === 'fmt ') { f = { type: d.getUint16(o, true), ch: d.getUint16(o + 2, true), rate: d.getUint32(o + 4, true), bits: d.getUint16(o + 14, true) }; if (f.type === 65534 && n >= 26) f.type = d.getUint16(o + 24, true); }
      if (k === 'data' && f) {
        var size = f.bits / 8; if (!(f.type === 1 && (size === 1 || size === 2 || size === 3 || size === 4) || f.type === 3 && size === 4) || !f.ch) return null;
        var count = Math.floor(Math.min(n, bytes.length - o) / size / f.ch), x = new Float32Array(count);
        for (var i = 0; i < count; i++) { var v = 0; for (var c = 0; c < f.ch; c++) { var q = o + (i * f.ch + c) * size; v += f.type === 3 ? d.getFloat32(q, true) : size === 1 ? (d.getUint8(q) - 128) / 128 : size === 2 ? d.getInt16(q, true) / 32768 : size === 3 ? (d.getUint16(q, true) + d.getInt8(q + 2) * 65536) / 8388608 : d.getInt32(q, true) / 2147483648; } x[i] = v / f.ch; }
        return { samples: x, rate: f.rate };
      }
      at = o + n + (n & 1);
    }
    return null;
  }

  /* ---------- the sound itself, every 10 ms ---------- */
  function sound(x) {
    var n = Math.floor(x.length / (RATE * HOP)), db = new Float32Array(n), h = RATE * HOP, i, j;
    for (i = 0; i < n; i++) { var s = 0, a = Math.max(0, i * h - 120), b = Math.min(x.length, i * h + 280); for (j = a; j < b; j++) s += x[j] * x[j]; db[i] = 10 * Math.log10(s / (b - a) + 1e-10); }
    var floor = pct(db, 0.08), top = pct(db, 0.95), f = root.VoiceFx.track(x, RATE).f0, f0 = new Float32Array(n);
    for (i = 0; i < n; i++) f0[i] = f[i * 2] || 0;
    // Loud enough to be speech: above the room noise, and not more than 35 dB below this speaker's loud parts.
    var line = Math.max(floor + Math.max(5, 0.3 * (top - floor)), top - 35), on = new Uint8Array(n);
    for (i = 0; i < n; i++) on[i] = db[i] > line ? 1 : 0;
    var runs = [];
    for (i = 0; i < n; i++) if (on[i]) { var e = i; while (e < n && on[e]) e++; var last = runs[runs.length - 1]; if (last && (i - last[1]) * HOP < T.gap) last[1] = e; else runs.push([i, e]); i = e; }
    runs = runs.filter(function (r) { var v = 0; for (var k = r[0]; k < r[1]; k++) if (f0[k]) v++; return (r[1] - r[0]) * HOP >= 0.08 && (v >= 4 || (r[1] - r[0]) * HOP >= 0.25 && v >= 1); });      // a click or a knock has no voice in it
    var voiced = []; for (i = 0; i < n; i++) if (f0[i] && on[i]) voiced.push(f0[i]);
    var speech = top > -55 && top - floor > 8 && voiced.length * HOP > 0.2;
    return { n: n, db: db, f0: f0, line: line, floor: floor, top: top, runs: speech ? runs.map(function (r) { return [r[0] * HOP, r[1] * HOP]; }) : [], usualPitch: med(voiced), voiced: voiced, still: speech ? still(x, f0, on, n) : null };
  }
  // How much the sound's colour changes from one moment to the next. In "um", "uh" and stretched vowels the mouth holds still.
  function still(x, f0, on, n) {
    var N = 512, B = 20, env = [], i, k, b, re = new Float32Array(N), im = new Float32Array(N), edge = [], out = new Float32Array(n);
    for (b = 0; b <= B + 1; b++) edge.push(700 * (Math.pow(10, (150 + (2700 - 150) * b / (B + 1)) / 2595) - 1) * N / RATE);
    for (i = 0; i < n; i++) {
      if (!on[i] || !f0[i]) { env.push(null); continue; }
      var a = Math.round(i * HOP * RATE) - N / 2 + 80; for (k = 0; k < N; k++) { re[k] = (x[a + k] || 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * k / N)); im[k] = 0; }
      fft(re, im); var v = new Float32Array(B), m = 0;
      for (b = 0; b < B; b++) { var s = 1e-9; for (k = Math.max(1, Math.floor(edge[b])); k <= edge[b + 2]; k++) s += (re[k] * re[k] + im[k] * im[k]) * Math.max(0, 1 - Math.abs(k - edge[b + 1]) / (edge[b + 1] - edge[b] + 1)); v[b] = 10 * Math.log10(s); m += v[b] / B; }
      for (b = 0; b < B; b++) v[b] -= m; env.push(v);
    }
    for (i = 0; i < n; i++) { var p = env[i - 4], q = env[i + 4]; if (!p || !q || !env[i]) { out[i] = 99; continue; } var d = 0; for (b = 0; b < B; b++) d += Math.abs(p[b] - q[b]) / B; out[i] = d; }
    return out;
  }
  function fft(re, im) {
    var n = re.length, i, j, k, len;
    for (i = 1, j = 0; i < n; i++) { for (k = n >> 1; j & k; k >>= 1) j ^= k; j ^= k; if (i < j) { var t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (len = 2; len <= n; len <<= 1) { var w = -2 * Math.PI / len, h = len >> 1; for (k = 0; k < h; k++) { var c = Math.cos(w * k), s = Math.sin(w * k); for (i = k; i < n; i += len) { var a = re[i + h] * c - im[i + h] * s, b = re[i + h] * s + im[i + h] * c; re[i + h] = re[i] - a; im[i + h] = im[i] - b; re[i] += a; im[i] += b; } } }
  }

  /* ---------- places where the voice holds still: "ummm", "uhh", a stretched vowel ---------- */
  function holds(s) {
    var out = [], i, a = -1, bad = 0;
    function close(e) {
      if (a < 0) return; while (e > a && !(s.still[e - 1] < T.stillness)) e--;
      if ((e - a) * HOP >= T.hold) { var f = []; for (var k = a; k < e; k++) if (s.f0[k]) f.push(semi(s.f0[k], s.usualPitch)); if (pct(f, 0.9) - pct(f, 0.1) < T.level) out.push([a * HOP, e * HOP]); }
      a = -1; bad = 0;
    }
    if (!s.still) return out;
    for (i = 0; i < s.n; i++) { if (s.still[i] < T.stillness) { if (a < 0) a = i; bad = 0; } else if (a >= 0 && ++bad > 3) close(i); }
    close(s.n); return out;
  }
  function overlap(a, b, c, d) { return Math.max(0, Math.min(b, d) - Math.max(a, c)); }

  /* ---------- the recogniser's pieces -> words ---------- */
  function toWords(tokens, lang) {
    var out = [];
    tokens.forEach(function (t) {
      var txt = t.text; if (!txt) return; var last = out[out.length - 1], core = txt.trim();
      if (!core) return;
      if (last && !bare(core) && !/^[-–—]$/.test(core)) { last.text += core; return; }
      var fresh = !last || /^\s/.test(txt) || CJK.test(core[0]) || CJK.test(last.text.slice(-1)) || /^[-–—]$/.test(core);
      if (fresh) out.push({ text: core, start: t.start, end: t.end, ps: [t.p] }); else { last.text += txt; last.end = t.end; last.ps.push(t.p); }
    });
    // Chinese and Japanese come character by character: join them into words.
    if (out.some(function (w) { return CJK.test(w.text); }) && root.Intl && Intl.Segmenter) {
      var seg = new Intl.Segmenter(lang === 'ja' ? 'ja' : 'zh', { granularity: 'word' }), res = [], i = 0;
      while (i < out.length) {
        if (!CJK.test(out[i].text)) { res.push(out[i++]); continue; }
        var j = i, str = ''; while (j < out.length && CJK.test(out[j].text)) { str += out[j].text; j++; if (/[^\p{L}\p{N}]$/u.test(out[j - 1].text)) break; }
        if (lang === 'zh') str = simple(str);
        var pieces = Array.from(seg.segment(str), function (p) { return p.segment; }), c = 0, k = i, part = null, used = 0;
        pieces.forEach(function (p) {      // walk the characters and the timed pieces side by side
          if (!bare(p) && part) { part.text += p; c += p.length; return; }
          var from = c, to = c + p.length; part = null; used = 0;
          for (var q = i, o = 0; q < j; q++) { var b = o + out[q].text.length; if (b > from && o < to) { if (!part) part = { text: p, start: out[q].start, end: out[q].end, ps: out[q].ps.slice() }; else { part.end = out[q].end; part.ps = part.ps.concat(out[q].ps); } } o = b; }
          if (part) res.push(part); c = to;
        });
        i = j;
      }
      out = res;
    }
    return out.map(function (w) { var p = Math.exp(sum(w.ps, function (q) { return Math.log(q + 1e-6); }) / w.ps.length); return { text: w.text, start: w.start, end: w.end, sure: r2(p) }; });
  }
  // The recogniser's times are blurry around silence: move every word onto the sound it belongs to.
  function snap(words, runs, pace, hums) {
    var out = [];
    words.forEach(function (w) {
      // A word laid over a silence belongs to the side whose length suits it best; what is left over is a sound of its own.
      var best = null, most = 0, need = Math.max(0.12, pace * syllables(w.text));
      var parts = runs.filter(function (r) { return overlap(w.start, w.end, r[0], r[1]) >= 0.04; }), real = parts.filter(function (r) { return hums.indexOf(r) < 0; }); if (real.length) parts = real;
      parts.forEach(function (r) { var o = overlap(w.start, w.end, r[0], r[1]), fit = Math.min(o, need) / Math.max(o, need) ; if (fit > most) { most = fit; best = r; } });
      if (!best) { var c = (w.start + w.end) / 2; runs.forEach(function (r) { var d = Math.max(r[0] - c, c - r[1]); if (d < 0.25 && (!best || d < most)) { best = r; most = d; } }); if (!best) return; w.start = Math.max(best[0], Math.min(best[1] - 0.06, w.start)); w.end = Math.min(best[1], w.start + 0.08); }
      else { w.start = Math.max(w.start, best[0]); w.end = Math.min(w.end, best[1]); }
      if (w.end - w.start < 0.04) w.end = w.start + 0.04;
      out.push(w);
    });
    for (var i = 1; i < out.length; i++) if (out[i].start < out[i - 1].end) out[i].start = Math.min(out[i].end - 0.02, out[i - 1].end);
    // the last word before a silence lasts until the voice stops
    out.forEach(function (w, i) { runs.forEach(function (r) { if (w.end > r[0] && w.end < r[1] && r[1] - w.end < 0.4 && (!out[i + 1] || out[i + 1].start >= r[1] - 0.02)) w.end = r[1]; }); });
    return out;
  }

  /* ---------- reading aloud: what was said against what was meant ---------- */
  function targetWords(text, lang) {
    if (lang === 'zh') text = simple(text);
    var parts = CJK.test(text) && root.Intl && Intl.Segmenter ? Array.from(new Intl.Segmenter(lang === 'ja' ? 'ja' : 'zh', { granularity: 'word' }).segment(text), function (p) { return p.segment; }) : text.split(/\s+/), out = [];
    parts.forEach(function (p) { p = p.trim(); if (!p) return; if (!bare(p)) { if (out.length) out[out.length - 1].text += p; } else out.push({ text: p }); });
    return out;
  }
  function letters(a, b) {      // 0 same .. 1 nothing in common
    var n = a.length, m = b.length, d = [], i, j; for (i = 0; i <= n; i++) { d[i] = [i]; for (j = 1; j <= m; j++) d[i][j] = i ? Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) : j; }
    return d[n][m] / Math.max(1, n, m);
  }
  // Compare in small units (characters for Chinese) so that different word cutting does not count as a mistake.
  function align(said, meant) {
    function split(list) { var o = []; list.forEach(function (w, i) { var b = bare(w.text); (CJK.test(b) ? Array.from(b) : [b]).forEach(function (c) { o.push([c, i]); }); }); return o; }
    var a = split(said), b = split(meant), n = a.length, m = b.length, D = [], i, j;
    for (i = 0; i <= n; i++) { D[i] = new Float32Array(m + 1); for (j = 0; j <= m; j++) D[i][j] = !i ? j : !j ? i * 0.9 : Math.min(D[i - 1][j] + 0.9, D[i][j - 1] + 1, D[i - 1][j - 1] + (a[i - 1][0] === b[j - 1][0] ? 0 : 0.7 + letters(a[i - 1][0], b[j - 1][0]))); }
    var hit = meant.map(function () { return { ok: 0, all: 0, by: [] }; }), used = said.map(function () { return 0; }); meant.forEach(function (w, k) { var x = bare(w.text); hit[k].all = CJK.test(x) ? Array.from(x).length : 1; });
    i = n; j = m;
    while (i || j) {
      if (i && j) { var same = a[i - 1][0] === b[j - 1][0], c = same ? 0 : 0.7 + letters(a[i - 1][0], b[j - 1][0]); if (Math.abs(D[i][j] - D[i - 1][j - 1] - c) < 1e-4) { var h = hit[b[j - 1][1]]; if (same) h.ok++; if (h.by.indexOf(a[i - 1][1]) < 0) h.by.unshift(a[i - 1][1]); used[a[i - 1][1]] = 1; i--; j--; continue; } }
      if (i && Math.abs(D[i][j] - D[i - 1][j] - 0.9) < 1e-4) i--; else j--;
    }
    return { hit: hit, used: used };
  }

  /* ---------- everything together ---------- */
  function analyse(s, words, o) {
    var lang = o.lang, runs = s.runs, items = [], id = 0, filler = FILLERS[lang] || FILLERS.en, i, j, k;
    var from = runs.length ? runs[0][0] : 0, to = runs.length ? runs[runs.length - 1][1] : 0, total = s.n * HOP;
    // a short sound on its own, between two silences, with the mouth held still: most likely "um"
    var hums = runs.filter(function (r, i) { var n = r[1] - r[0], h = 0; for (var q = Math.floor(r[0] / HOP); q < r[1] / HOP; q++) if (s.still[q] < T.hum) h++; return n < 0.8 && h / (n / HOP) > 0.4 && i > 0 && r[0] - runs[i - 1][1] >= T.pause && (i === runs.length - 1 || runs[i + 1][0] - r[1] >= T.pause); });
    words = snap(words, runs, usualPace(words, runs), hums);
    words.forEach(function (w) { w.kind = 'word'; w.marks = []; var b = bare(w.text); w.syl = syllables(w.text, lang); if (filler.test(b)) w.kind = 'filler'; });

    // silences
    var pauses = [];
    for (i = 1; i < runs.length; i++) if (runs[i][0] - runs[i - 1][1] >= T.pause - 1e-6) pauses.push({ kind: 'pause', start: runs[i - 1][1], end: runs[i][0] });

    // 那个 / 这个 only counts as a filler when it stands alone; so does a lone 那 or 呢, which is how 嗯 is often misheard
    if (lang === 'zh') words.forEach(function (w, i) { if (/^(那个|这个|那個|這個|就是)$/.test(bare(w.text)) && (MID.test(w.text) || gapAfter(w)) || /^(那|呢|那呢|恩|唉|哼)$/.test(bare(w.text)) && gapAfter(w) && pauses.some(function (p) { return Math.abs(p.end - w.start) < 0.15; })) { w.kind = 'filler'; w.maybe = true; } });
    function gapAfter(w) { return pauses.some(function (p) { return p.start >= w.end - 0.12 && p.start <= w.end + 0.12; }); }
    function gapBetween(a, b) { var g = 0; pauses.forEach(function (p) { if (p.start >= a.end - 0.12 && p.end <= b.start + 0.12) g = Math.max(g, p.end - p.start); }); return g; }

    // reading aloud
    var meant = o.target ? targetWords(o.target, lang) : null, reading = null;
    if (meant && meant.length) {
      var real = words.filter(function (w) { return w.kind === 'word'; }), al = align(real, meant);
      reading = { said: 0, changed: [], skipped: [], added: [], words: meant.length };
      var firstBy = {}, lastSeen = -1; meant.forEach(function (w, k) { var h = al.hit[k]; h.by.forEach(function (q) { firstBy[q] = k; }); });
      // reading only part of a long text is not skipping: count what lies before the last word they reached
      var reach = -1; al.hit.forEach(function (h, k) { if (h.ok) reach = k; });
      meant.forEach(function (w, k) {
        var h = al.hit[k];
        var near = h.by.length && real[h.by[0]].fits ? real[h.by[0]].fits[bare(w.text)] : null;
        if (h.ok >= h.all || near != null && near > -T.near) { reading.said++; h.by.forEach(function (q) { real[q].target = { status: 'said', meant: w.text }; }); }
        else if (h.by.length) { h.by.forEach(function (q) { if (!real[q].target) { real[q].target = { status: 'changed', meant: w.text }; real[q].marks.push('changed'); } }); var x = real[h.by[0]]; reading.changed.push({ meant: strip(w.text), heard: h.by.map(function (q) { return strip(real[q].text); }).join(' '), start: x.start, end: real[h.by[h.by.length - 1]].end }); }
        else if (k <= reach) { var prev = null, next = null; for (j = k; j >= 0 && !prev; j--) if (al.hit[j].by.length) prev = real[al.hit[j].by[al.hit[j].by.length - 1]]; for (j = k; j < meant.length && !next; j++) if (al.hit[j].by.length) next = real[al.hit[j].by[0]]; reading.skipped.push({ word: strip(w.text), start: prev ? prev.end : from, end: next ? next.start : to }); }
      });
      reading.stoppedAfter = reach < meant.length - 1 && reach >= 0 ? strip(meant[reach].text) : '';
      real.forEach(function (w, q) { if (!al.used[q]) { w.target = { status: 'added' }; w.marks.push('added'); } });
      if (reading.said < T.sameText * Math.max(Math.min(real.length, meant.length), (reach + 1) / 2)) {      // they said something else: marking every word as wrong would be unfair
        words.forEach(function (w) { delete w.target; w.marks = w.marks.filter(function (k) { return k !== 'changed' && k !== 'added'; }); }); meant = null;
        reading = { said: reading.said, words: reading.words, changed: [], skipped: [], added: [], stoppedAfter: '', note: 'This does not sound like the text they were given, so it is not compared. Check the text and the language.' };
      }
    }

    // tries: said again, or started again
    var main = words.filter(function (w) { return w.kind === 'word'; }), inTarget = meant ? ' ' + meant.map(function (w) { return bare(w.text); }).join(' ') + ' ' : '';
    function key(a, b) { return main.slice(a, b).map(function (w) { return bare(w.text); }).join(' '); }
    var tries = [], skip = 0;
    for (i = 0; i < main.length; i++) {
      for (k = Math.min(5, Math.floor((main.length - i) / 2)); k > 0; k--) {
        if (key(i, i + k) !== key(i + k, i + 2 * k)) continue;
        var g = gapBetween(main[i + k - 1], main[i + k]) || MID.test(main[i + k - 1].text) || words.indexOf(main[i + k]) - words.indexOf(main[i + k - 1]) > 1;
        if (k === 1 && !g && (DOUBLES.test(bare(main[i].text)) || CJK.test(main[i].text) && main[i].text.length < 2)) continue;
        if (inTarget.indexOf(' ' + key(i, i + 2 * k) + ' ') >= 0 || END.test(main[i + k - 1].text) && k === 1) continue;
        break;
      }
      for (skip = 0; !k && skip < 2;) { skip++; for (var q = 5; q > 1 && !k; q--) if (i + 2 * q + skip <= main.length && ASIDE.test(key(i + q, i + q + skip)) && key(i, i + q) === key(i + q + skip, i + 2 * q + skip) && inTarget.indexOf(' ' + key(i, i + 2 * q + skip) + ' ') < 0 && !END.test(main[i + q - 1].text)) k = q; }      // "it is, you know, it is"
      if (k > 0) { tries.push({ type: 'repeat', words: main.slice(i, i + k), next: main[i + k + skip], goal: main[i + 2 * k + skip] }); i += k - 1 + skip; continue; }
      var w = main[i], n1 = main[i + 1], b = bare(w.text), cut = /[-–—]$/.test(w.text);
      if (n1 && (cut || b.length >= 3 && !END.test(w.text) && !CJK.test(b) && bare(n1.text).length > b.length + 1 && bare(n1.text).indexOf(b) === 0) && inTarget.indexOf(' ' + key(i, i + 2) + ' ') < 0) { tries.push({ type: 'restart', words: [w], next: n1 }); continue; }
      // "I go, um, I went": the same first word again soon, after a stop
      for (k = 2; k <= 4 && i + k < main.length; k++) {
        if (bare(main[i + k].text) !== b || END.test(main[i + k - 1].text) || inTarget.indexOf(' ' + key(i, i + k + 1) + ' ') >= 0) continue;
        var stop = gapBetween(main[i + k - 1], main[i + k]) >= T.pause || words.indexOf(main[i + k]) - words.indexOf(main[i + k - 1]) > 1;
        if (stop) { tries.push({ type: 'restart', words: main.slice(i, i + k), next: main[i + k] }); i += k - 1; break; }
      }
    }
    tries.forEach(function (t) { t.words.forEach(function (w) { w.marks.push(t.type); w.again = true; }); t.words[t.words.length - 1].tryEnd = true; });
    words.forEach(function (w) { if (w.again) w.marks = w.marks.filter(function (k) { return k !== 'added'; }); else if (w.marks.indexOf('added') >= 0) reading.added.push({ word: strip(w.text), start: r2(w.start), end: r2(w.end) }); });      // a second try is not an extra word

    // sounds that nobody wrote down, and stretched words
    var H = holds(s), pace = med(main.filter(function (w) { return w.syl && w.end - w.start > 0.06; }).map(function (w) { return (w.end - w.start) / w.syl; })) || 0.2, extra = [];
    function tooLong(w, times, by) { var len = w.end - w.start, room = pace * w.syl * (END.test(w.text) || gapAfter(w) ? 1.5 : 1); return len > times * room && len > room + by; }
    main.forEach(function (w) { if (!w.again && tooLong(w, T.drawn + 0.3, T.drawnBy + 0.1)) w.marks.push('drawn'); });
    H.forEach(function (h) {
      if (words.some(function (w) { return w.kind === 'filler' && overlap(w.start - 0.1, w.end + 0.1, h[0], h[1]) > 0; })) return;
      var in_ = null, most = 0; words.forEach(function (w) { var v = overlap(w.start, w.end, h[0], h[1]); if (v > most) { most = v; in_ = w; } });
      if (in_ && most > 0.5 * (h[1] - h[0])) {
        if (in_.kind === 'word' && in_.marks.indexOf('drawn') < 0 && tooLong(in_, T.drawn, T.drawnBy)) in_.marks.push('drawn');
      } else extra.push({ kind: 'filler', text: lang === 'zh' ? '嗯?' : 'um?', start: h[0], end: h[1], by: 'sound', sure: 0.5 });
    });
    // a piece of voice with no words at all on it
    runs.forEach(function (r) {
      var cover = sum(words, function (w) { return overlap(w.start - 0.05, w.end + 0.05, r[0], r[1]); });
      if (words.length && cover < 0.25 * (r[1] - r[0]) && !extra.some(function (e) { return overlap(e.start, e.end, r[0], r[1]) > 0; })) {
        extra.push(hums.indexOf(r) >= 0 ? { kind: 'filler', text: lang === 'zh' ? '嗯?' : 'um?', start: r[0], end: r[1], by: 'sound', sure: 0.5 } : { kind: 'filler', text: '?', start: r[0], end: r[1], by: 'sound', sure: 0.3, unclear: true });
      }
    });

    words.forEach(function (w) { if (w.kind === 'filler') w.by = 'word'; else if (w.sure < T.unsure) w.marks.push('unsure'); });
    var line = words.concat(extra).sort(function (a, b) { return a.start - b.start; });

    // where each silence falls
    pauses.forEach(function (p) {
      var before = null, after = null; line.forEach(function (w) { if (w.kind !== 'word') return; if ((w.start + w.end) / 2 < p.start + 0.02) before = w; else if (!after) after = w; });
      var t = before && (before.target && before.target.meant || before.text), said = before ? before.text : '';
      p.where = !before || !after ? 'edge' : before.again ? 'inside' : END.test(t) || !meant && END.test(said) ? 'sentence' : LINK.test(bare(after.text)) || !LITTLE.test(bare(said)) && MID.test(t) && (meant || p.end - p.start < 0.6) ? 'clause' : 'inside';
      p.before = after; p.seconds = r2(p.end - p.start);
    });
    line = line.concat(pauses).sort(function (a, b) { return a.start - b.start; });
    line.forEach(function (w) { w.id = ++id; });

    var phrases = findPhrases(s, line, lang), m = measure(s, line, tries, phrases, from, to, main, pace);
    var ctx = {
      voiceContext: VERSION, made: new Date().toISOString(), language: lang, seconds: r1(total),
      recogniser: o.model ? { name: o.model, sure: r2(med(main.map(function (w) { return w.sure; }))) } : null, target: o.target || null,
      timeline: line.map(function (w) {
        var x = { id: w.id, kind: w.kind, start: r2(w.start), end: r2(w.end) };
        if (w.kind === 'pause') { x.seconds = w.seconds; x.where = w.where; return x; }
        x.text = w.text; x.sure = w.sure; if (w.by) x.by = w.by; if (w.maybe) x.maybe = true; if (w.unclear) x.unclear = true; if (w.marks && w.marks.length) x.marks = w.marks.filter(function (a, i) { return w.marks.indexOf(a) === i; }); if (w.target) x.target = w.target; if (w.tryEnd) x.try_end = true; return x;
      }),
      phrases: phrases.map(function (p) { return p.out; }), measures: m, reading: reading, signs: [], summary: null, notes: []
    };
    if (reading) ['changed', 'skipped'].forEach(function (k) { reading[k].forEach(function (x) { x.start = r2(x.start); x.end = r2(x.end); }); });
    signs(ctx, s, phrases, line, tries, o.usual); ctx.summary = summary(ctx, line, tries, phrases);
    notes(ctx, s, o);
    return ctx;
  }
  function strip(t) { return t.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') || t; }

  /* ---------- melody and loudness, phrase by phrase, against this speaker's own usual ---------- */
  function findPhrases(s, line, lang) {
    var out = [], cur = null;
    function done() { if (cur && cur.words.length) out.push(cur); cur = null; }
    line.forEach(function (w) {
      if (w.kind === 'pause') { if (cur) cur.pauseAfter = w.seconds; done(); return; }
      if (!cur) cur = { words: [], start: w.start }; cur.words.push(w); cur.end = w.end; if (END.test(w.text)) { cur.closed = true; done(); }
    });
    done(); if (out.length) out[out.length - 1].last = true;
    var loud = []; s.runs.forEach(function (r) { for (var i = Math.floor(r[0] / HOP); i < r[1] / HOP; i++) if (s.f0[i]) loud.push(s.db[i]); });
    var usual = med(loud);
    out.forEach(function (p) {
      var f = [], d = [], a = Math.floor(p.start / HOP), b = Math.min(s.n, Math.ceil(p.end / HOP)), i, v;
      for (i = a; i < b; i++) if (s.f0[i]) { v = semi(s.f0[i], s.usualPitch); if (Math.abs(v) < 14) { f.push(v); d.push(s.db[i]); } }
      p.voiced = f.length * HOP; p.pitch = med(f); p.range = pct(f, 0.9) - pct(f, 0.1); p.loud = med(d) - usual;
      // the last 80 ms with a voice, against the stretch just before
      var end = med(f.slice(-10, -2)), mid = f.slice(-45, -18); p.move = f.length > 28 ? end - med(mid) : null;
      p.fade = d.length > 60 ? med(d.slice(0, -30)) - med(d.slice(-25)) : null;
      p.syl = sum(p.words, function (w) { return w.kind === 'word' ? w.syl : 0; }); p.rate = p.syl / Math.max(0.2, p.end - p.start);
      var t = p.words[p.words.length - 1].text; var ask = /[?？]["'”’」』]*$/, tw = p.words[p.words.length - 1].target; p.question = tw && tw.meant ? ask.test(tw.meant) : ask.test(t) && !(lang === 'en' && !ASKS.test(p.words.map(function (w) { return bare(w.text); }).join(' ')));      // (it writes "?" for any voice that goes up)
      p.final = p.last || END.test(t) || p.pauseAfter >= 0.6;
      p.rising = !TONE[lang] && p.final && !p.question && p.move != null && p.move >= T.rise && end > 0;
      p.fading = p.final && p.fade != null && p.fade >= T.fade;
      var w = p.words[p.words.length - 1]; if (w.marks) { if (p.rising) w.marks.push('rising'); if (p.fading) w.marks.push('fading'); }
      p.out = { start: r2(p.start), end: r2(p.end), pitch: r1(p.pitch), range: r1(p.range), loud: r1(p.loud), rate: r1(p.rate), end_move: p.move == null ? null : r1(p.move), ends: p.question ? 'question' : p.rising ? 'rising' : p.fading ? 'fading' : 'plain' };
    });
    return out;
  }

  /* ---------- numbers ---------- */
  function measure(s, line, tries, phrases, from, to, main, pace) {
    var P = line.filter(function (w) { return w.kind === 'pause'; }), F = line.filter(function (w) { return w.kind === 'filler'; }), syl = sum(main, function (w) { return w.syl; }), span = to - from, quiet = sum(P, function (p) { return p.end - p.start; }), talk = span - quiet;
    var inside = P.filter(function (p) { return p.where === 'inside'; }), chains = [], run = 0;
    line.forEach(function (w) { if (w.kind === 'word') run += w.syl; else if (run) { chains.push(run); run = 0; } }); if (run) chains.push(run);
    var v = s.voiced.map(function (f) { return semi(f, s.usualPitch); });
    function per(n) { return talk > 1 ? r1(n / span * 60) : 0; }
    return { speech_seconds: r1(talk), words: main.length, syllables: syl,
      syllables_per_second: span ? r2(syl / span) : 0, syllables_per_second_talking: talk > 0 ? r2(syl / talk) : 0, syllables_between_stops: chains.length ? r1(syl / chains.length) : 0,
      silent_share: span ? r2(quiet / span) : 0, pauses: P.length, pauses_inside: inside.length, pauses_inside_per_minute: per(inside.length), pause_usual: r2(med(P.map(function (p) { return p.end - p.start; }))), pause_longest: r2(Math.max.apply(null, [0].concat(P.map(function (p) { return p.end - p.start; })))),
      fillers: F.filter(function (f) { return !f.unclear; }).length, fillers_per_minute: per(F.filter(function (f) { return !f.unclear; }).length), repeats: tries.filter(function (t) { return t.type === 'repeat'; }).length, restarts: tries.filter(function (t) { return t.type === 'restart'; }).length,
      drawn_out: main.filter(function (w) { return w.marks.indexOf('drawn') >= 0; }).length, unsure_words: main.filter(function (w) { return w.marks.indexOf('unsure') >= 0; }).length, seconds_per_syllable: r2(pace),
      pitch_usual_hz: Math.round(s.usualPitch), pitch_range_semitones: r1(pct(v, 0.95) - pct(v, 0.05)), rising_ends: phrases.filter(function (p) { return p.rising; }).length, fading_ends: phrases.filter(function (p) { return p.fading; }).length, phrases: phrases.length };
  }

  /* ---------- "sounds like": weak evidence, always with its reasons and with another explanation ---------- */
  function signs(ctx, s, phrases, line, tries, usual) {
    var m = ctx.measures, out = ctx.signs;
    ctx.feeling_note = 'Guesses from the sound only. People, families and languages differ. Ask the learner.';
    if (m.speech_seconds < T.enoughSpeech || m.words < T.enoughWords) { ctx.feeling_note = 'Too little speech to say anything about how they felt.'; return; }
    function ev(x, why) { return { start: r2(x.start), end: r2(x.end), why: why }; }
    var e = [], kinds = {};
    function add(k, x, why) { e.push(ev(x, why)); kinds[k] = 1; }
    phrases.forEach(function (p) { var w = p.words[p.words.length - 1]; if (p.rising) add('rise', w, 'voice goes up at the end, though it is not a question'); if (p.fading) add('fade', w, 'gets quiet at the end'); });
    line.forEach(function (p) { if (p.kind === 'pause' && p.where === 'inside' && p.seconds >= 0.5) add('pause', p, 'stops ' + p.seconds.toFixed(1) + ' s in the middle of a phrase'); if (p.kind === 'filler' && !p.unclear) add('filler', p, '"' + p.text + '"'); });
    tries.forEach(function (t) { add('try', { start: t.words[0].start, end: t.next.end }, t.type === 'repeat' ? 'says it again' : 'starts again'); });
    var per = e.length / m.speech_seconds * 10;
    if (Object.keys(kinds).length >= 2 && e.length >= 3 && per >= 1.5) out.push({ feeling: 'unsure', say: 'Sounds unsure in places', certainty: Object.keys(kinds).length >= 3 && e.length >= 5 ? 'some' : 'low', evidence: e.slice(0, 8), or: 'They may simply be thinking, or choosing words with care.' });
    // many tries at one place
    var hot = tries.filter(function (t, i) { return tries.some(function (u, j) { return j !== i && Math.abs(u.words[0].start - t.words[0].start) < 5; }); });
    if (hot.length >= 2) { var louder = phrases.some(function (p) { return p.loud > 4 && hot.some(function (t) { return overlap(p.start, p.end, t.words[0].start, t.next.end) > 0; }); }); out.push({ feeling: 'frustrated', say: 'Several tries at one spot' + (louder ? ', and louder there' : '') + ': it may have been annoying', certainty: 'low', evidence: hot.slice(0, 6).map(function (t) { return ev({ start: t.words[0].start, end: t.next.end }, 'tries again'); }), or: 'Trying again is also how people learn. It can be a good sign.' }); }
    var steady = phrases.filter(function (p) { return p.syl >= 5 && !p.rising && !p.fading && !p.words.some(function (w) { return w.kind !== 'word' || w.again || w.marks.indexOf('unsure') >= 0; }); }), share = sum(steady, function (p) { return p.syl; }) / Math.max(1, m.syllables);
    if (share >= 0.6 && per < 1.5) out.push({ feeling: 'confident', say: 'Sounds settled', certainty: share >= 0.8 && m.syllables >= 25 ? 'some' : 'low', evidence: steady.slice(0, 5).map(function (p) { return ev(p, 'one smooth run of ' + p.syl + ' syllables'); }), or: 'Fluent reading can also be reading without understanding.' });
    if (phrases.length >= T.enoughPhrases) {
      var rates = phrases.filter(function (p) { return p.syl >= 3; }).map(function (p) { return p.rate; }), rm = med(rates), rg = med(phrases.map(function (p) { return p.range; }));
      var up = phrases.filter(function (p) { return p.syl >= 3 && (p.pitch > 2) + (p.loud > 3) + (p.rate > 1.2 * rm) + (p.range > rg + 3) >= 3; });
      var down = phrases.filter(function (p) { return p.syl >= 3 && (p.pitch < -1.5) + (p.loud < -4) + (p.rate < 0.8 * rm) + (p.range < rg - 2.5) >= 3; });
      if (up.length) out.push({ feeling: 'excited', say: 'Livelier than their own usual here', certainty: 'low', evidence: up.slice(0, 5).map(function (p) { return ev(p, 'higher, louder or faster than the rest'); }), or: 'It can also be acting, a noisy room, or moving closer to the microphone.' });
      if (down.length) out.push({ feeling: 'tired', say: 'Lower, softer or slower than their own usual here', certainty: 'low', evidence: down.slice(0, 5).map(function (p) { return ev(p, 'lower, softer or slower than the rest'); }), or: 'It can be tired, bored, sad, or simply calm.' });
    }
    if (usual && usual.pitch_range_semitones && m.pitch_range_semitones < usual.pitch_range_semitones - 3) out.push({ feeling: 'flatter', say: 'Flatter melody than last time', certainty: 'low', evidence: [ev({ start: 0, end: ctx.seconds }, m.pitch_range_semitones + ' semitones of ups and downs, last time ' + usual.pitch_range_semitones)], or: 'Another text or another microphone can do this too.' });
    if (!out.length) ctx.feeling_note = 'Nothing in the sound points clearly to a feeling. That is the usual case.';
  }

  /* ---------- for the teacher ---------- */
  function summary(ctx, line, tries, phrases) {
    var spots = [], out = { easy: [], stuck: [], practise: [], ask: [] };
    function put(a, b, weight, why, own) { spots.push({ start: a, end: b, weight: weight, why: [why], own: own }); }
    line.forEach(function (w) {
      if (w.kind === 'pause' && w.where === 'inside' && w.seconds >= 0.4) put(w.start, w.end, w.seconds >= T.longPause ? 2 : 1, 'stopped ' + w.seconds.toFixed(1) + ' s');
      if (w.kind === 'filler' && !w.unclear) put(w.start, w.end, 1, '"' + strip(w.text) + '"');
      if (w.marks && w.marks.indexOf('drawn') >= 0) put(w.start, w.end, 1, 'took long over "' + strip(w.text) + '"');
      if (w.marks && w.marks.indexOf('unsure') >= 0 && !w.again) put(w.start, w.end, 0.7, 'unclear "' + strip(w.text) + '"', w);
      if (w.marks && w.marks.indexOf('changed') >= 0) put(w.start, w.end, 1, 'said "' + strip(w.text) + '" for "' + strip(w.target.meant) + '"', w);
    });
    tries.forEach(function (t) { put(t.words[0].start, t.next.start, 1.5, t.type === 'repeat' ? 'said again: "' + t.words.map(function (w) { return strip(w.text); }).join(' ') + '"' : 'started again'); });
    spots.sort(function (a, b) { return a.start - b.start; });
    var joined = []; spots.forEach(function (p) { var l = joined[joined.length - 1], word = l && line.some(function (w) { return w.kind === 'word' && !w.again && w.start >= l.end - 0.12 && w.end <= p.start + 0.05; });      // a good word in between: two spots
      if (l && !word && p.start - l.end < 0.45) { l.end = Math.max(l.end, p.end); l.weight += p.weight; l.why = l.why.concat(p.why); l.own = l.own || p.own; } else joined.push(p); });
    var W = line.filter(function (w) { return w.kind === 'word'; });
    joined.forEach(function (p) { p.next = W.filter(function (w) { return !w.again && w.start >= p.end - 0.12; })[0]; p.now = W.filter(function (w) { return overlap(w.start, w.end, p.start, p.end) > 0; })[0]; });
    tries.forEach(function (t) { if (t.goal) joined.forEach(function (p) { if (p.start <= t.words[0].start + 0.02 && p.end >= t.next.start - 0.02) p.next = t.goal; }); });      // "with my, with my mother": the hard word is "mother"
    joined.forEach(function (p) { if (p.own) p.next = p.own; });
    joined.filter(function (p) { return p.weight >= 1; }).sort(function (a, b) { return b.weight - a.weight; }).slice(0, 4).sort(function (a, b) { return a.start - b.start; }).forEach(function (p) {
      var n = p.next || p.now; out.stuck.push({ start: r2(Math.max(0, p.start - 0.6)), end: r2(Math.min(ctx.seconds, n ? Math.max(n.end, p.end) + 0.1 : p.end + 0.3)), word: n ? strip(n.text) : '', why: p.why.filter(function (y, i) { return p.why.indexOf(y) === i; }).slice(0, 4), weight: r1(p.weight) });
    });
    // smooth stretches
    var runs = [], cur = []; line.concat([{ kind: 'end' }]).forEach(function (w) {
      if (w.kind === 'word' && !w.again && w.marks.indexOf('unsure') < 0 && w.marks.indexOf('changed') < 0) { cur.push(w); return; }
      if (w.kind === 'pause' && (w.where === 'sentence' || w.where === 'clause') && w.seconds < T.longPause) return;
      if (cur.length) runs.push(cur); cur = [];
    });
    runs.forEach(function (r) { if (joined.some(function (p) { return p.next === r[0]; }) && r.length > 1) r.shift(); });      // the word after a stop did not come easily
    runs.map(function (r) { return { r: r, n: sum(r, function (w) { return w.syl; }) }; }).filter(function (x) { return x.n >= 5; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 2).forEach(function (x) { var r = x.r; out.easy.push({ start: r2(r[0].start), end: r2(r[r.length - 1].end), text: join(r, ctx.language), syllables: x.n }); });
    // words to practise: the ones after a stop, unclear, changed or left out
    var seen = {}; function word(t, a, b, why, weight) { var k = bare(t); if (!k || t.length < 2 && !CJK.test(t) || LITTLE.test(k)) return; if (seen[k]) { if (seen[k].why.indexOf(why) < 0) seen[k].why.push(why); seen[k].weight += weight; } else seen[k] = { word: strip(t), start: r2(a), end: r2(b), why: [why], weight: weight }; }
    if (ctx.reading) { ctx.reading.changed.forEach(function (x) { word(x.meant, x.start, x.end, 'heard "' + x.heard + '"', 2); }); ctx.reading.skipped.forEach(function (x) { word(x.word, Math.max(0, x.start - 0.4), x.end + 0.4, 'left out', 1.5); }); }
    joined.forEach(function (p) { if (p.weight >= 1.5 && p.next && !p.own) word(p.next.text, p.next.start, p.next.end, /^(said again|started again)/.test(p.why.join()) ? 'needed a second try' : 'came after a stop', p.weight); });
    line.forEach(function (w) { if (w.marks && !w.again && (!w.target || w.target.status !== 'changed')) { if (w.marks.indexOf('unsure') >= 0) word(w.text, w.start, w.end, 'hard to make out', 1); if (w.marks.indexOf('drawn') >= 0) word(w.text, w.start, w.end, 'took long', 1); } });
    out.practise = Object.keys(seen).map(function (k) { return seen[k]; }).sort(function (a, b) { return b.weight - a.weight; }).slice(0, 5); out.practise.forEach(function (x) { delete x.weight; });
    // questions, not verdicts
    var top = out.stuck.slice().sort(function (a, b) { return b.weight - a.weight; })[0], up = phrases.filter(function (p) { return p.rising; })[0];
    if (top && top.word) out.ask.push({ say: 'You took a moment around "' + top.word + '". What were you looking for?', start: top.start, end: top.end });
    if (up) { var t = join(up.words.filter(function (w) { return w.kind === 'word'; }).slice(-4), ctx.language).replace(/[.。]$/, ''); out.ask.push({ say: 'At "' + t + '" your voice went up. Were you checking something with me?', start: r2(up.start), end: r2(up.end) }); }
    if (!out.ask.length && W.length) out.ask.push({ say: out.easy.length ? 'That came easily. Which part was the most fun to say?' : 'Which part would you like to say again?', start: out.easy.length ? out.easy[0].start : 0, end: out.easy.length ? out.easy[0].end : ctx.seconds });
    out.stuck.forEach(function (x) { delete x.weight; });
    return out;
  }
  var ASIDE = /^(you know|i mean|like|well|so|or|no|sorry|就是|不是|不对|这个|那个)$/;
  var ASKS = /^((and|but|so|oh|well|hey|um|uh|please) )*(who|whose|what|when|where|why|which|how|do|does|did|is|are|am|was|were|can|could|will|would|shall|should|may|might|have|has|had|don't|doesn't|didn't|isn't|aren't|can't|won't)\b|\b(right|ok|okay|yes|no|isn't it|don't you|you know)$/;
  var LITTLE = /^(a|an|the|to|of|in|on|at|is|am|are|was|were|and|or|but|i|it|he|she|we|they|you|my|his|her|our|their|its|with|for|from|by|as|be|that|this|的|了|在|是|我|你|他|她|它|们|我们|他们|和|就|也|都|很|不|这|那|一|个)$/i;
  function join(words, lang) { return words.map(function (w) { return w.text; }).reduce(function (s, t) { return s + (s && !(CJK.test(s.slice(-1)) || /[，。！？、；：]$/.test(s)) && !CJK.test(t[0]) ? ' ' : s && /[a-z]$/i.test(s) && CJK.test(t[0]) ? ' ' : '') + t; }, ''); }

  function notes(ctx, s, o) {
    var n = ctx.notes, m = ctx.measures;
    if (!s.runs.length) n.push('No speech was heard in this recording.');
    else if (!ctx.recogniser) n.push('The words were not written down. Only silences, melody and loudness were measured.');
    else if (m.words < T.enoughWords) n.push('Very short. Treat everything here as a first hint.');
    if (ctx.recogniser && m.words && ctx.recogniser.sure < 0.6) n.push('The recogniser was often unsure, so some words are probably wrong. Listen before you decide.');
    if (s.runs.length && s.top - s.floor < 18) n.push('The recording is noisy or very quiet, so short silences may be missed.');
    if (TONE[ctx.language]) n.push('Voices going up at the end are not reported for this language, because its tones move the pitch too.');
    if (o.heardLanguage && o.heardLanguage !== ctx.language) { ctx.heard_language = o.heardLanguage; n.push('This sounds more like ' + (NAMES[o.heardLanguage] || o.heardLanguage) + ' than ' + NAMES[ctx.language] + '.'); }
    if (o.cut) n.push('The recogniser got stuck in one place and some words may be missing.');
    n.push('A stop can be thinking, not a problem. Pronunciation is not judged here. The recogniser can tidy up or invent words, more often for children and strong accents.');
  }

  /* ---------- listening ---------- */
  function windows(runs, total) {      // pieces of at most 28 s, cut in the longest silence available
    var out = [], a = 0, end = runs.length ? Math.min(total, runs[runs.length - 1][1] + 0.3) : 0;
    while (end - a > 28) { var best = 0, at = a + 28; for (var i = 1; i < runs.length; i++) { var p = runs[i - 1][1], q = runs[i][0], c = (p + q) / 2; if (c > a + 12 && c < a + 28 && q - p > best) { best = q - p; at = c; } } out.push([a, at]); a = at; }
    if (end > a) out.push([a, end]); return out;
  }
  // Write the words down: once for everything, then a second look at every word that took suspiciously long. The recogniser
  // likes to tidy: "yesterday we, um, yesterday we played" becomes "yesterday we played", with "played" two seconds long.
  // Asked about those two seconds alone, it says what is really there.
  function write(s, x, o) {
    var M = o.model, lang = o.lang, wins = windows(s.runs, x.length / RATE), words = [], hint = HINTS[lang] ? M.encode(HINTS[lang]) : [], extra = { looks: 0, found: 0 }, kept = [];
    return wins.reduce(function (p, w, i) {
      var win, mine;
      return p.then(function () { o.onStep(i, wins.length); return M.open(x.subarray(Math.floor(w[0] * RATE), Math.floor(w[1] * RATE))); }).then(function (r) {
        win = r; if (i) return;
        return win.language(['en', 'zh', 'es', 'fr', 'de', 'it', 'pt', 'ja', 'ko', 'nl', 'da', 'hi']).then(function (g) { var top = Object.keys(g).sort(function (a, b) { return g[b] - g[a]; })[0]; if (top !== lang && g[top] > 0.8 && (g[lang] || 0) < 0.1) extra.heardLanguage = top; });
      }).then(function () { return win.read({ lang: lang, prompt: hint }); }).then(function (r) {
        if (r.cut) extra.cut = true; r.tokens.forEach(function (t) { t.start += w[0]; t.end += w[0]; }); mine = toWords(r.tokens, lang);
        var odd = longOnes(mine, s.runs, lang).slice(0, 12);
        return odd.reduce(function (q, k) { return q.then(function () { extra.looks++; return win.read({ lang: lang, prompt: hint, from: Math.max(0, k.start - w[0] - 0.08), to: k.end - w[0] + 0.08 }); }).then(function (r2) {
          r2.tokens.forEach(function (t) { t.start += w[0]; t.end += w[0]; }); var round = r2.cut; if (round) r2.tokens = r2.tokens.filter(function (t) { return t.end - t.start > 0.05; });
          var got = missing(toWords(r2.tokens, lang), mine, k.word, lang, round); if (!got) return; extra.found += got.add.length + got.after.length;
          var at = mine.indexOf(k.word); if (got.after.length) { k.word.end = Math.max(k.word.start + 0.05, got.end); mine.splice.apply(mine, [at + 1, 0].concat(got.after)); } k.word.start = Math.min(k.word.end - 0.05, Math.max(k.word.start, got.start)); mine.splice.apply(mine, [at, 0].concat(got.add));
        }); }, Promise.resolve());
      }).then(function () {      // voice that no word covers: ask about that too, and take fillers and anything it is sure of
        var bare_ = holes(mine, s.runs.filter(function (r) { return r[1] > w[0] && r[0] < w[1]; })).slice(0, 8);
        return bare_.reduce(function (q, h) { return q.then(function () { extra.looks++; return win.read({ lang: lang, prompt: hint, from: Math.max(0, h[0] - w[0] - 0.05), to: h[1] - w[0] + 0.05 }); }).then(function (r3) {
          if (r3.cut) r3.tokens = r3.tokens.filter(function (t) { return t.end - t.start > 0.05; });
          r3.tokens.forEach(function (t) { t.start += w[0]; t.end += w[0]; });
          var add = toWords(r3.tokens, lang).filter(function (g) { return g.end > h[0] && g.sure >= ((FILLERS[lang] || FILLERS.en).test(bare(g.text)) ? 0.35 : 0.65); }), at = mine.filter(function (m) { return m.start < h[0]; }).length;
          if (add.length > 1 + (h[1] - h[0]) * 5) return;      // more words than anybody can say in that time
          if (at && add.length && bare(add[0].text) === bare(mine[at - 1].text)) add.shift();
          add.forEach(function (g) { g.second = true; }); extra.found += add.length; mine.splice.apply(mine, [at, 0].concat(add));
        }); }, Promise.resolve());
      }).then(function () { words = words.concat(mine); kept.push({ from: w[0], to: w[1], win: win }); });
    }, Promise.resolve()).then(function () { return o.target ? settle(words, kept, o.target, lang, hint) : null; }).then(function () { o.onStep(wins.length, wins.length); extra.words = words; return extra; });
  }
  // Reading aloud: before saying "that was another word", ask whether the word in the text fits the sound nearly as well as
  // the word that was written down. Often it was said well enough, and the recogniser just guessed.
  function settle(words, kept, target, lang, hint) {
    var filler = FILLERS[lang] || FILLERS.en, real = words.filter(function (w) { return !filler.test(bare(w.text)); }), meant = targetWords(target, lang), al = align(real, meant), gap = CJK.test(target) ? '' : ' ';
    var ask = []; al.hit.forEach(function (h, k) { if (h.ok < h.all && h.by.length) ask.push([h.by, k]); });
    return ask.slice(0, 40).reduce(function (p, a) {
      return p.then(function () {
        var q0 = a[0][0], q1 = a[0][a[0].length - 1], w = real[q0], v = real[q1], K = kept.filter(function (k) { return w.start >= k.from - 0.01 && w.start < k.to; })[0]; if (!K) return;
        var pre = real[q0 - 1] && real[q0 - 1].start >= K.from ? strip(real[q0 - 1].text) : '', post = real[q1 + 1] && real[q1 + 1].end <= K.to + 0.1 ? strip(real[q1 + 1].text) : '';
        function say(mid) { return gap + [pre, mid, post].filter(Boolean).join(gap); }
        var from = (pre ? real[q0 - 1].start : w.start - 0.1) - K.from - 0.05, to = (post ? real[q1 + 1].end : v.end + 0.1) - K.from + 0.05;
        return K.win.weigh({ lang: lang, prompt: hint, from: Math.max(0, from), to: to }, [say(real.slice(q0, q1 + 1).map(function (x) { return strip(x.text); }).join(gap)), say(strip(meant[a[1]].text))]).then(function (f) { w.fits = w.fits || {}; w.fits[bare(meant[a[1]].text)] = r1(f[1] - f[0]); });
      });
    }, Promise.resolve());
  }
  function usualPace(words, runs) { return med(words.map(function (w) { return sum(runs, function (r) { return overlap(w.start, w.end, r[0], r[1]); }) / Math.max(1, syllables(w.text)); }).filter(function (v) { return v > 0.04; })) || 0.2; }
  function holes(words, runs) {
    var out = []; runs.forEach(function (r) {
      var t = r[0]; words.concat([{ start: r[1], end: r[1] }]).forEach(function (w) { if (w.start > r[1] || w.end < r[0] || w.start < t) { t = Math.max(t, w.start > r[1] ? t : w.end); return; } var e = Math.min(w.start, r[1]); if (e - t >= 0.4 || e - t >= 0.18 && t === r[0] && e === r[1]) out.push([t, e]); t = Math.max(t, w.end); });
    }); return out;
  }
  function longOnes(words, runs, lang) {
    function talk(w) { return sum(runs, function (r) { return overlap(w.start, w.end, r[0], r[1]); }); }
    var pace = usualPace(words, runs);
    return words.filter(function (w) { return !(FILLERS[lang] || FILLERS.en).test(bare(w.text)); }).map(function (w) { var room = Math.max(0.12, pace * syllables(w.text, lang)); return { word: w, start: w.start, end: w.end, over: talk(w) - room, times: talk(w) / room }; }).filter(function (k) { return k.over > T.lookBy && k.times > T.look; });
  }
  // Believe the second look only where it makes sense: a filler, or words that were just said.
  function missing(got, words, w, lang, round) {
    var at = words.indexOf(w), filler = FILLERS[lang] || FILLERS.en, me = bare(w.text), k = -1, i;
    for (i = got.length - 1; i >= 0 && k < 0; i--) if (bare(got[i].text) === me || letters(bare(got[i].text), me) < 0.4) k = i;
    while (k > 0 && bare(got[k - 1].text) === bare(got[k].text) && got[k].start - got[k - 1].start < 0.12) k--;
    var before = k < 0 ? got : got.slice(0, k), add = [], prev = words.slice(Math.max(0, at - 5), at).filter(function (p) { return !filler.test(bare(p.text)); }).map(function (p) { return bare(p.text); });
    var plain = before.filter(function (g) { return !filler.test(bare(g.text)); }).map(function (g) { return bare(g.text); }), n = plain.length, same = n > 0 && (prev.join(' ').slice(-plain.join(' ').length) === plain.join(' ') || CJK.test(plain[0]) && prev.join('').slice(-plain.join('').length) === plain.join('') || !round && n <= 3 && plain.every(function (g) { return g === me || prev.indexOf(g) >= 0; }));      // going round in circles: trust it less
    if (n === 1 && same && before.length && before[0].start - w.start < 0.05 && before[0].end - w.start < 0.15) same = false;      // only the tail of the word before
    before.forEach(function (g) { if (filler.test(bare(g.text)) ? g.sure >= 0.35 : same) { g.second = true; add.push(g); } });
    var after = []; for (i = k + 1; k >= 0 && i < got.length && filler.test(bare(got[i].text)) && got[i].sure >= 0.35 && after.length < 2; i++) { got[i].second = true; after.push(got[i]); }
    return add.length || after.length ? { add: add, after: after, start: add.length ? add[add.length - 1].end : w.start, end: after.length ? after[0].start : w.end } : null;
  }
  function listen(samples, rate, o) {
    o = o || {}; var x = resample(samples, rate), s = sound(x), M = o.model, extra = { lang: o.lang || 'en', target: (o.target || '').trim(), usual: o.usual, model: M ? o.modelName || 'whisper' : '' };
    if (!M || !s.runs.length) return Promise.resolve(analyse(s, [], extra));
    return write(s, x, { model: M, lang: extra.lang, target: extra.target, onStep: o.onStep || function () {} }).then(function (r) { extra.cut = r.cut; extra.heardLanguage = r.heardLanguage; return analyse(s, r.words, extra); });
  }

  /* ---------- plain text for a teacher or any AI ---------- */
  function mark(x) {
    var n = [], m = x.marks || [];
    if (x.kind === 'pause') return '[pause ' + x.seconds.toFixed(1) + ' s' + (x.where === 'inside' ? ', mid-phrase' : x.where === 'sentence' ? ', sentence end' : '') + ']';
    if (x.kind === 'filler') return x.unclear ? '[unclear sound ' + (x.end - x.start).toFixed(1) + ' s]' : strip(x.text).replace('?', '') + ' [filler' + (x.by === 'sound' ? ', from the sound, not certain' : x.maybe ? ', probably' : '') + ']';
    [['repeat', 'said again'], ['restart', 'broken off'], ['drawn', 'took long'], ['unsure', 'unclear'], ['changed', 'text says "' + (x.target ? strip(x.target.meant || '') : '') + '"'], ['added', 'not in the text'], ['rising', 'voice rising'], ['fading', 'fading']].forEach(function (k) { if (m.indexOf(k[0]) >= 0 && (k[0] !== 'repeat' && k[0] !== 'restart' || x.try_end)) n.push(k[1]); });
    return x.text + (n.length ? ' [' + n.join(', ') + ']' : '');
  }
  function at(t) { return Math.floor(t / 60) + ':' + ('0' + (t % 60).toFixed(1)).slice(-4); }
  var NAMES = { en: 'English', zh: 'Chinese', es: 'Spanish', fr: 'French', de: 'German', it: 'Italian', pt: 'Portuguese', ja: 'Japanese', ko: 'Korean', nl: 'Dutch', da: 'Danish', hi: 'Hindi' };
  function toText(c) {
    var m = c.measures, L = [], line = '', S = c.summary, first = true;
    L.push('HOW A LEARNER SPOKE (' + (NAMES[c.language] || c.language) + ', ' + Math.round(c.seconds) + ' s). Made from the sound by a program. No recording is attached.', '');
    if (c.target) L.push('THEY WERE READING: ' + c.target.slice(0, 1500), '');
    L.push('WHAT THEY SAID, WITH THE DELIVERY IN [BRACKETS]');
    c.timeline.forEach(function (x) { if (first || line.length > 90 && (x.kind === 'pause')) { if (line) L.push(line); line = '(' + at(x.start) + ')'; first = false; } line += ' ' + mark(x); }); L.push(line || '(no words)', '');
    L.push('NUMBERS (compare only with this same learner)');
    if (m.words) L.push('- Pace: ' + m.syllables_per_second + ' syllables a second, ' + m.syllables_per_second_talking + ' while actually talking; ' + m.syllables_between_stops + ' syllables between stops.');
    L.push('- Silence: ' + Math.round(m.silent_share * 100) + '% of the time. ' + m.pauses + ' pauses over ' + T.pause + ' s, ' + m.pauses_inside + ' of them in the middle of a phrase. Longest ' + m.pause_longest.toFixed(1) + ' s.');
    if (m.words) L.push('- Fillers ' + m.fillers + ', said again ' + m.repeats + ', started again ' + m.restarts + ', words that took long ' + m.drawn_out + ', unclear words ' + m.unsure_words + ' of ' + m.words + '.');
    L.push('- Melody: about ' + m.pitch_range_semitones + ' semitones of ups and downs. Statements ending upwards ' + m.rising_ends + ', ends fading away ' + m.fading_ends + ' of ' + m.phrases + '.');
    if (c.reading && c.reading.note) L.push('- Against the text: ' + c.reading.note);
    else if (c.reading) { var r = c.reading; L.push('- Against the text: ' + r.said + ' of ' + r.words + ' words as written.' + (r.changed.length ? ' Different: ' + r.changed.slice(0, 12).map(function (x) { return x.meant + ' -> ' + x.heard; }).join('; ') + '.' : '') + (r.skipped.length ? ' Left out: ' + r.skipped.slice(0, 12).map(function (x) { return x.word; }).join(', ') + '.' : '') + (r.added.length ? ' Extra: ' + r.added.slice(0, 12).map(function (x) { return x.word; }).join(', ') + '.' : '') + (r.stoppedAfter ? ' Stopped after "' + r.stoppedAfter + '".' : '')); }
    L.push('', 'HOW IT MAY HAVE FELT (guesses, not facts)');
    c.signs.forEach(function (g) { L.push('- ' + g.say + ' (certainty: ' + g.certainty + '). Because: ' + g.evidence.slice(0, 5).map(function (e) { return at(e.start) + ' ' + e.why; }).join('; ') + '. But: ' + g.or); }); L.push('- ' + c.feeling_note, '');
    if (S && (S.easy.length || S.stuck.length)) {
      L.push('FOR THE TEACHER');
      S.easy.forEach(function (x) { L.push('- Came easily (' + at(x.start) + '): ' + x.text); }); S.stuck.forEach(function (x) { L.push('- Got stuck (' + at(x.start) + ')' + (x.word ? ' near "' + x.word + '"' : '') + ': ' + x.why.join(', ')); });
      if (S.practise.length) L.push('- Practise: ' + S.practise.map(function (x) { return x.word + ' (' + x.why.join(', ') + ')'; }).join('; ')); S.ask.forEach(function (x) { L.push('- Ask: ' + x.say); }); L.push('');
    }
    L.push('LIMITS'); c.notes.forEach(function (n) { L.push('- ' + n); });
    if (c.since) L.push('', 'SINCE AN EARLIER RECORDING', '- ' + (c.since.length ? c.since.map(function (x) { return x.say; }).join('; ') + '.' : 'About the same.'));
    L.push('', 'IF YOU ARE AN AI HELPING THE TEACHER: use both the words and the delivery, and point to the times. Suggest what to praise, one or two things to practise, and a kind question to ask. Do not give a grade or a level, do not state a feeling as a fact, and do not suggest any medical or speech condition. Where the evidence is thin, say so.');
    return L.join('\n');
  }

  /* ---------- the same learner, another day ---------- */
  function compare(a, b) {
    var out = []; if (!a || !b || a.speech_seconds < T.enoughSpeech || b.speech_seconds < T.enoughSpeech) return out;
    [['syllables_per_second', 0.15, 'Quicker', 'Slower'], ['syllables_between_stops', 0.2, 'Longer runs without a stop', 'Shorter runs between stops'], ['pauses_inside_per_minute', 0.25, 'More stops inside phrases', 'Fewer stops inside phrases', 2], ['fillers_per_minute', 0.3, 'More fillers', 'Fewer fillers', 2]].forEach(function (k) {
      var x = a[k[0]], y = b[k[0]], d = y - x; if (Math.abs(d) < k[1] * Math.max(x, y) || Math.abs(d) < (k[4] || 0)) return; out.push({ measure: k[0], before: x, now: y, say: d > 0 ? k[2] : k[3] });
    });
    return out;
  }

  root.VoiceListen = { VERSION: VERSION, RATE: RATE, T: T, NAMES: NAMES, listen: listen, readWav: readWav, analyse: analyse, toText: toText, compare: compare, at: at,
    _: { write: write, longOnes: longOnes, sound: sound, holds: holds, toWords: toWords, resample: resample, syllables: syllables, bare: bare, HINTS: HINTS, FILLERS: FILLERS, med: med, pct: pct } };
})(typeof window !== 'undefined' ? window : globalThis);
