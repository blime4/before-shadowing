/* BEFORE · 电影台词跟读 —— 主逻辑 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var t = function (k, v) { return I18N.t(k, v); };

  /* ---------------- 存储 ---------------- */
  var KEY = 'before-shadow:v1:';
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(KEY + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch (e) { /* 隐私模式等 */ } },
    del: function (k) { try { localStorage.removeItem(KEY + k); } catch (e) { /* noop */ } },
  };

  /* ---------------- 状态 ---------------- */
  var S = {
    film: store.get('film', 'sunset'),
    lang: store.get('lang', 'zh-Hans'),
    data: {},
    scores: store.get('scores', {}),
    i: 0,
    set: Object.assign({
      voiceURI: '', rate: 1, repTimes: 3, repGap: 900, countdown: 0,
      demoFirst: false, autoNext: false, accent: 'en-US', tts: true,
    }, store.get('settings', {})),
    audioURL: null, audioName: '',
    mineURL: null,
    playing: false, repeating: false, recording: false,
    hasResult: false,
    srText: '', sr: null, mr: null, stream: null,
    waveRaf: 0, anNode: null, anSrc: null, ac: null,
  };
  var runId = 0;
  var TOUCH = !!(window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches);
  var srcAudio = $('srcAudio'), mineAudio = $('mineAudio');

  /* ---------------- 小工具 ---------------- */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function hash(str) {
    var h = 5381, i = str.length;
    while (i) h = (h * 33) ^ str.charCodeAt(--i);
    return (h >>> 0).toString(36);
  }
  function cur() { var L = lines(); return L[S.i] || null; }
  function lines() { return (S.data[S.film] && S.data[S.film].lines) || []; }
  function saveSettings() { store.set('settings', S.set); }

  var toastTimer = 0;
  function toast(key, vars) {
    var el = $('toast');
    el.textContent = t(key, vars);
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('on'); }, 2600);
  }
  function setHint(key, vars, warn) {
    var el = $('hint');
    el.textContent = key ? t(key, vars) : '';
    el.classList.toggle('warn', !!warn);
  }
  function sleep(ms, my) {
    return new Promise(function (res) {
      var t0 = Date.now();
      var iv = setInterval(function () {
        if (my !== runId || Date.now() - t0 >= ms) { clearInterval(iv); res(); }
      }, 40);
    });
  }

  /* ---------------- 数据 ---------------- */
  function sampleLines(film) {
    return FILMS[film].lines.map(function (l) {
      return { en: l.en, zh: l.zh || '', zhHant: l.zhHant || l.zh || '', s: null, e: null, id: hash(l.en) };
    });
  }
  function loadData() {
    FILM_ORDER.forEach(function (f) {
      var saved = store.get('lines:' + f, null);
      if (saved && Array.isArray(saved.lines) && saved.lines.length) {
        S.data[f] = { lines: saved.lines, sample: !!saved.sample };
      } else {
        S.data[f] = { lines: sampleLines(f), sample: true };
      }
    });
  }
  function saveData(f) { store.set('lines:' + f, { lines: S.data[f].lines, sample: S.data[f].sample }); }
  function bestOf(line) {
    var m = S.scores[S.film] || {};
    return line && m[line.id] != null ? m[line.id] : null;
  }

  /* ---------------- 渲染：顶栏 / 片头 ---------------- */
  function filmButton(f, withYear) {
    var b = document.createElement('button');
    b.dataset.f = f;
    b.innerHTML = FILMS[f].name.replace('Before ', '') + (withYear ? '<span class="yr">' + FILMS[f].year + '</span>' : '');
    return b;
  }
  function renderFilms() {
    var box = $('films');
    box.innerHTML = '';
    FILM_ORDER.forEach(function (f) {
      var b = filmButton(f, true);
      if (f === S.film) b.classList.add('on');
      b.addEventListener('click', function () { selectFilm(f); });
      box.appendChild(b);
    });
    var trio = $('titleTrio');
    trio.innerHTML = '';
    FILM_ORDER.forEach(function (f) {
      var b = filmButton(f, true);
      b.addEventListener('click', function (e) { e.stopPropagation(); selectFilm(f); dismissTitle(); });
      trio.appendChild(b);
    });
  }
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', S.film);
    var meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
  }

  function selectFilm(f) {
    stopAll();
    S.film = f;
    store.set('film', f);
    S.i = Math.min(store.get('pos:' + f, 0), Math.max(0, lines().length - 1));
    applyTheme();
    renderFilms();
    renderLine();
    if ($('drawer').classList.contains('on')) renderList();
  }

  /* ---------------- 渲染：当前句 ---------------- */
  function renderLine() {
    var L = lines(), line = cur();
    $('idxNow').textContent = pad2(L.length ? S.i + 1 : 0);
    $('idxAll').textContent = pad2(L.length);
    $('idxBar').style.transform = 'scaleX(' + (L.length ? (S.i + 1) / L.length : 0) + ')';
    var F = FILMS[S.film];
    $('filmName').innerHTML = F.name + (S.data[S.film].sample ? '<span class="demo-tag">' + t('tSample') + '</span>' : '');
    $('filmPlace').textContent = F.place + ' · ' + F.year;

    var en = $('lineEn'), zh = $('lineZh');
    en.innerHTML = ''; zh.textContent = '';
    $('diff').classList.remove('show');
    $('diff').innerHTML = '';
    $('score').classList.remove('show');
    $('btnMine').hidden = true;
    S.hasResult = false;

    if (!line) { setHint('hEmpty', null, true); updateProgress(); renderMark(); renderRange(); return; }

    var words = line.en.split(/\s+/);
    words.forEach(function (w, k) {
      var s = document.createElement('span');
      s.className = 'w';
      s.textContent = w + (k < words.length - 1 ? ' ' : '');
      s.style.animationDelay = Math.min(k * 38, 700) + 'ms';
      en.appendChild(s);
    });
    zh.textContent = (S.lang === 'zh-Hant' ? (line.zhHant || line.zh) : line.zh) || '';
    idleHint();

    $('btnPrev').disabled = S.i <= 0;
    $('btnNext').disabled = S.i >= L.length - 1;
    updateProgress();
    renderMark();
    renderRange();
  }

  function updateProgress() {
    var L = lines(), n = L.length;
    var p = n ? (S.i + 1) / n : 0;
    $('trackFill').style.width = (p * 100) + '%';
    $('trackKnob').style.left = (p * 100) + '%';
    var m = S.scores[S.film] || {}, sum = 0, cnt = 0;
    L.forEach(function (l) { if (m[l.id] != null) { sum += m[l.id]; cnt++; } });
    $('statAvg').textContent = cnt ? Math.round(sum / cnt) : '—';
    $('statDone').textContent = cnt + '/' + n;
  }

  /* ---------------- 原声：本地文件 / 直链 / 记忆 ---------------- */
  function fmt(sec) {
    if (sec == null || isNaN(sec)) return '--:--';
    sec = Math.max(0, Math.floor(sec));
    var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    return (h ? h + ':' : '') + pad2(m) + ':' + pad2(s);
  }

  /* IndexedDB：记住上次挂的原声文件句柄 */
  var IDB = {
    open: function () {
      return new Promise(function (res, rej) {
        if (!window.indexedDB) { rej(new Error('no idb')); return; }
        var r = indexedDB.open('before-shadow', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { rej(r.error); };
      });
    },
    get: function (k) {
      return IDB.open().then(function (db) {
        return new Promise(function (res) {
          try {
            var q = db.transaction('kv', 'readonly').objectStore('kv').get(k);
            q.onsuccess = function () { res(q.result || null); };
            q.onerror = function () { res(null); };
          } catch (e) { res(null); }
        });
      }).catch(function () { return null; });
    },
    set: function (k, v) {
      return IDB.open().then(function (db) {
        return new Promise(function (res) {
          try {
            var tx = db.transaction('kv', 'readwrite');
            tx.objectStore('kv').put(v, k);
            tx.oncomplete = function () { res(true); };
            tx.onerror = function () { res(false); };
          } catch (e) { res(false); }
        });
      }).catch(function () { return false; });
    },
    del: function (k) {
      return IDB.open().then(function (db) {
        return new Promise(function (res) {
          try {
            var tx = db.transaction('kv', 'readwrite');
            tx.objectStore('kv').delete(k);
            tx.oncomplete = function () { res(true); };
            tx.onerror = function () { res(false); };
          } catch (e) { res(false); }
        });
      }).catch(function () { return false; });
    },
  };

  function setAudioFromFile(file) {
    if (S.audioURL && S.audioURL.indexOf('blob:') === 0) URL.revokeObjectURL(S.audioURL);
    S.audioURL = URL.createObjectURL(file);
    S.audioName = file.name;
    srcAudio.src = S.audioURL;
    store.del('audioUrl');
    store.set('audioName', file.name);
    $('btnResume').hidden = true;
    onAudioChanged(true);
  }

  function setAudioFromUrl(url, silent) {
    if (S.audioURL && S.audioURL.indexOf('blob:') === 0) URL.revokeObjectURL(S.audioURL);
    S.audioURL = url;
    S.audioName = (url.split('/').pop() || '').split('?')[0] || url.slice(0, 24);
    srcAudio.src = url;
    store.set('audioUrl', url);
    IDB.del('audioHandle');
    $('btnResume').hidden = true;
    onAudioChanged(!silent);
  }

  function detachAudio() {
    stopAll();
    if (S.audioURL && S.audioURL.indexOf('blob:') === 0) URL.revokeObjectURL(S.audioURL);
    S.audioURL = null; S.audioName = ''; S.audioHandle = null;
    srcAudio.removeAttribute('src');
    try { srcAudio.load(); } catch (e) { /* noop */ }
    store.del('audioUrl'); store.del('audioName');
    IDB.del('audioHandle');
    $('btnResume').hidden = true;
    onAudioChanged(true);
  }

  function attachAudio() {
    if (window.showOpenFilePicker) {
      window.showOpenFilePicker({
        multiple: false,
        types: [{ description: 'Audio / Video', accept: {
          'audio/*': ['.mp3', '.m4a', '.wav', '.flac', '.ogg', '.aac', '.opus', '.wma'],
          'video/*': ['.mp4', '.mkv', '.webm', '.mov', '.avi', '.m4v'],
        } }],
      }).then(function (hs) {
        var h = hs[0];
        return IDB.set('audioHandle', h).then(function () { S.audioHandle = h; return h.getFile(); });
      }).then(setAudioFromFile).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        $('setAudio').click();
      });
    } else {
      $('setAudio').click();
    }
  }

  function restoreAudio() {
    var url = store.get('audioUrl', '');
    if (url) { setAudioFromUrl(url, true); return Promise.resolve(); }
    return IDB.get('audioHandle').then(function (h) {
      if (!h || !h.queryPermission) return;
      S.audioHandle = h;
      return h.queryPermission({ mode: 'read' }).then(function (st) {
        if (st === 'granted') return h.getFile().then(setAudioFromFile);
        $('resumeLabel').textContent = t('resume', { n: (h.name || '').slice(0, 24) });
        $('btnResume').hidden = false;
      });
    }).catch(function () { /* 句柄失效：忽略 */ });
  }

  function resumeAudio() {
    var h = S.audioHandle;
    if (!h || !h.requestPermission) return;
    h.requestPermission({ mode: 'read' }).then(function (st) {
      if (st !== 'granted') return;
      return h.getFile().then(function (f) { setAudioFromFile(f); toast('tAudioResume', { n: f.name }); });
    }).catch(function () { /* noop */ });
  }

  function onAudioChanged(announce) {
    var has = !!S.audioURL;
    $('btnAudio').classList.toggle('active', has);
    $('audioLabel').textContent = has ? (S.audioName.length > 16 ? S.audioName.slice(0, 14) + '…' : S.audioName) : t('toolAudio');
    $('audioState').textContent = has ? S.audioName : t('setAudioNone');
    $('btnAudioRemove').disabled = !has;
    $('setAudioUrl').value = store.get('audioUrl', '') || '';
    renderMark();
    renderRange();
    if (!announce) return;
    if (!has) { toast('tAudioRemoved'); return; }
    var hasTc = lines().some(function (l) { return l.s != null; });
    toast(hasTc ? 'tAudio' : 'tAudioShort', { n: S.audioName });
  }

  function renderRange() {
    var line = cur();
    $('filmRange').textContent = line && line.s != null
      ? fmt(line.s) + ' → ' + (line.e != null ? fmt(line.e) : '…') : '';
  }

  function renderMark() {
    var bar = $('mark'), line = cur();
    var show = !!S.audioURL && !!line;
    bar.hidden = !show;
    if (!show) return;
    $('markNow').textContent = fmt(srcAudio.currentTime || 0);
    $('markPlayLabel').textContent = srcAudio.paused ? t('markPlay') : t('markPause');
    $('markRange').textContent = line.s != null
      ? fmt(line.s) + ' → ' + (line.e != null ? fmt(line.e) : '…')
      : t('markNone');
  }

  function flashMark() {
    var bar = $('mark');
    if (bar.hidden) return;
    bar.classList.add('flash');
    setTimeout(function () { bar.classList.remove('flash'); }, 1400);
  }

  function markSet(which) {
    var line = cur();
    if (!line || !S.audioURL) return;
    var now = srcAudio.currentTime || 0;
    if (which === 'a') {
      line.s = Math.max(0, now);
      if (line.e != null && line.e <= line.s) line.e = null;
    } else if (which === 'b') {
      line.e = now;
      if (line.s == null || line.s >= now) line.s = Math.max(0, now - 3);
    } else {
      line.s = null; line.e = null;
    }
    saveData(S.film);
    renderMark();
    renderRange();
  }

  /* 连续打点：听到每句开头按一次 M，上一句的终点自动收在这一句的起点上 */
  function markNext() {
    var L = lines(), line = cur();
    if (!line || !S.audioURL) return;
    var now = Math.max(0, srcAudio.currentTime || 0);
    var prev = L[S.i - 1];
    if (prev && prev.s != null && (prev.e == null || prev.e > now)) prev.e = now;
    line.s = now;
    if (line.e != null && line.e <= line.s) line.e = null;
    saveData(S.film);
    if (S.i < L.length - 1) {
      S.i++;
      store.set('pos:' + S.film, S.i);
      renderLine();
    } else {
      renderMark();
      renderRange();
    }
    setHint('hMarked', { n: S.i + 1 });
  }

  function toggleFreePlay() {
    if (!S.audioURL) return;
    var was = !srcAudio.paused;
    stopAll();
    if (was) { renderMark(); return; }
    var p = srcAudio.play();
    if (p && p.catch) p.catch(function () { /* noop */ });
  }

  function applyOffset() {
    var d = parseFloat($('setOffset').value);
    if (isNaN(d) || !d) return;
    var n = 0;
    lines().forEach(function (l) {
      if (l.s == null) return;
      l.s = Math.max(0, l.s + d);
      if (l.e != null) l.e = Math.max(0, l.e + d);
      n++;
    });
    saveData(S.film);
    renderLine();
    toast('tOffset', { d: d, n: n });
  }

  function importFile(file) {
    var r = new FileReader();
    r.onload = function () {
      var parsed = Parse.parse(String(r.result || ''), { bilingual: true });
      if (!parsed.length) { toast('tNothing'); return; }
      var f = S.film;
      S.data[f].lines = parsed.map(function (l) {
        return { en: l.en, zh: l.zh || '', zhHant: l.zh || '', s: l.s, e: l.e, id: hash(l.en) };
      });
      S.data[f].sample = false;
      saveData(f);
      store.set('pos:' + f, 0);
      stopAll();
      S.i = 0;
      renderLine();
      if ($('drawer').classList.contains('on')) renderList();
      toast('tFileImported', { n: parsed.length });
    };
    r.readAsText(file, 'utf-8');
  }

  function handleDropped(files) {
    for (var i = 0; i < files.length; i++) {
      var f = files[i];
      if (/\.(srt|vtt|txt|json|md)$/i.test(f.name)) importFile(f);
      else if (/^(audio|video)\//i.test(f.type) ||
               /\.(mp3|m4a|wav|flac|ogg|aac|opus|wma|mp4|mkv|webm|mov|avi|m4v)$/i.test(f.name)) setAudioFromFile(f);
    }
  }

  /* ---------------- 示范：朗读 / 原声 ---------------- */
  function pickVoice() {
    if (!('speechSynthesis' in window)) return null;
    var vs = speechSynthesis.getVoices() || [];
    if (S.set.voiceURI) {
      var hit = vs.filter(function (v) { return v.voiceURI === S.set.voiceURI; })[0];
      if (hit) return hit;
    }
    var pref = S.set.accent === 'en-GB' ? 'en-GB' : 'en-US';
    return vs.filter(function (v) { return v.lang && v.lang.replace('_', '-') === pref; })[0] ||
           vs.filter(function (v) { return /^en/i.test(v.lang || ''); })[0] || null;
  }

  function speak(text, my) {
    return new Promise(function (res) {
      if (!('speechSynthesis' in window)) { res(); return; }
      var u = new SpeechSynthesisUtterance(text);
      var v = pickVoice();
      if (v) u.voice = v;
      u.lang = S.set.accent;
      u.rate = S.set.rate || 1;
      var done = false, timer = 0;
      var fin = function () { if (done) return; done = true; clearTimeout(timer); res(); };
      u.onend = fin; u.onerror = fin;
      try { speechSynthesis.cancel(); } catch (e) { /* noop */ }
      try { speechSynthesis.speak(u); } catch (e) { fin(); return; }
      timer = setTimeout(fin, 3000 + (text.length * 95) / (S.set.rate || 1));
    });
  }

  function playSegment(s, e, my) {
    return new Promise(function (res) {
      var a = srcAudio, raf = 0, fin = false;
      var end = (e != null && e > s) ? e + 0.12 : s + 6;
      var done = function () {
        if (fin) return; fin = true;
        cancelAnimationFrame(raf);
        try { a.pause(); } catch (er) { /* noop */ }
        res();
      };
      var tick = function () {
        if (my !== runId || a.paused || a.ended || a.currentTime >= end) { done(); return; }
        raf = requestAnimationFrame(tick);
      };
      try { a.currentTime = Math.max(0, s - 0.04); } catch (er) { done(); return; }
      var p = a.play();
      if (p && p.catch) p.catch(done);
      raf = requestAnimationFrame(tick);
    });
  }

  function playDemo(my) {
    var line = cur();
    if (!line) return Promise.resolve();
    S.playing = true;
    S.demoWarn = false;
    var p;
    if (S.audioURL) {
      if (line.s != null) {
        p = playSegment(line.s, line.e, my);
      } else {
        /* 有原声但这句没标时间码：不拿合成音凑数，提示去打点 */
        S.demoWarn = true;
        setHint('hNeedMark', null, true);
        flashMark();
        p = Promise.resolve();
      }
    } else if (S.set.tts) {
      p = speak(line.en, my);
    } else {
      S.demoWarn = true;
      setHint('hAudioOff', null, true);
      p = Promise.resolve();
    }
    return p.then(function () { if (my === runId) S.playing = false; });
  }

  function idleHint() { setHint(S.hasResult ? (TOUCH ? 'hDoneTouch' : 'hDone') : (TOUCH ? 'hIdleTouch' : 'hIdle')); }

  function listen() {
    if (S.playing && !S.repeating) { stopAll(); idleHint(); return; }
    stopAll();
    var my = runId;
    setHint(S.audioURL ? 'hListen' : (S.set.tts ? 'hSynth' : 'hAudioOff'), null, !S.audioURL && !S.set.tts);
    playDemo(my).then(function () { if (my === runId && !S.demoWarn) idleHint(); });
  }

  /* ---------------- 复读 ---------------- */
  function updateRepeatUI() {
    $('btnRepeat').classList.toggle('active', S.repeating);
    if (!S.repeating) $('repeatBadge').textContent = '';
  }
  function toggleRepeat() {
    if (S.repeating) { stopAll(); idleHint(); return; }
    stopAll();
    var my = runId;
    S.repeating = true;
    updateRepeatUI();
    var n = S.set.repTimes;
    var k = 0;
    var step = function () {
      if (my !== runId) return;
      var ln = cur();
      if (S.audioURL && ln && ln.s == null) {
        S.repeating = false; updateRepeatUI();
        setHint('hNeedMark', null, true); flashMark();
        return;
      }
      if (n !== 0 && k >= n) { S.repeating = false; updateRepeatUI(); idleHint(); return; }
      $('repeatBadge').textContent = n === 0 ? '∞' : String(n - k);
      setHint('hRepeating', n === 0 ? null : { n: n - k });
      k++;
      playDemo(my).then(function () {
        if (my !== runId) return;
        return sleep(S.set.repGap, my);
      }).then(step);
    };
    step();
  }

  /* ---------------- 跟读：录音 + 识别 ---------------- */
  function toggleRec() {
    if (S.recording) { stopRec(false); return; }
    stopAll();
    var my = runId;
    var pre = S.set.demoFirst
      ? (setHint('hListen'), playDemo(my))
      : Promise.resolve();
    pre.then(function () {
      if (my !== runId) return;
      if (!S.set.countdown) return null;
      var c = S.set.countdown;
      setHint('hCount');
      var chain = Promise.resolve();
      for (var k = c; k > 0; k--) {
        (function (num) {
          chain = chain.then(function () {
            if (my !== runId) return;
            tickCount(num);
            return sleep(820, my);
          });
        })(k);
      }
      return chain;
    }).then(function () {
      if (my !== runId) return;
      return startRec(my);
    });
  }

  function tickCount(n) {
    var el = $('count');
    el.textContent = n;
    el.classList.remove('tick');
    void el.offsetWidth;
    el.classList.add('tick');
  }

  function startRec(my) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      setHint('hNoMic', null, true);
      return Promise.resolve();
    }
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      .then(function (stream) {
        if (my !== runId) { stream.getTracks().forEach(function (x) { x.stop(); }); return; }
        S.stream = stream;
        S.recording = true;
        S.srText = '';
        var chunks = [];
        var mr = new MediaRecorder(stream);
        S.mr = mr;
        mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        mr.onstop = function () { finalizeRec(chunks, S.recAbort); };
        mr.start();

        var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SR) {
          try {
            var sr = new SR();
            sr.lang = S.set.accent;
            sr.continuous = true;
            sr.interimResults = true;
            sr.maxAlternatives = 1;
            sr.onresult = function (ev) {
              var out = '';
              for (var i = 0; i < ev.results.length; i++) out += ev.results[i][0].transcript + ' ';
              S.srText = out.trim();
            };
            sr.onerror = function () { /* no-speech / aborted：忽略 */ };
            sr.onend = function () {
              if (S.recording && S.sr === sr) { try { sr.start(); } catch (e) { /* noop */ } }
            };
            sr.start();
            S.sr = sr;
          } catch (e) { S.sr = null; }
        } else if (!S.warnedNoSR) {
          S.warnedNoSR = true;
          toast('tNeedSR');
        }

        $('btnRec').classList.add('live');
        $('stage').classList.add('busy');
        startWave(stream);
        setHint('hRec');
      })
      .catch(function () { setHint('hMicDenied', null, true); });
  }

  function stopRec(abort) {
    if (!S.recording) return;
    S.recording = false;
    S.recAbort = !!abort;
    $('btnRec').classList.remove('live');
    $('stage').classList.remove('busy');
    stopWave();
    if (S.sr) { var sr = S.sr; S.sr = null; sr.onend = null; try { sr.stop(); } catch (e) { /* noop */ } }
    try { S.mr.stop(); } catch (e) { finalizeRec([], S.recAbort); }
  }

  function finalizeRec(chunks, abort) {
    if (S.stream) { S.stream.getTracks().forEach(function (x) { x.stop(); }); S.stream = null; }
    var line = cur();
    if (abort || !line) { idleHint(); return; }
    var blob = new Blob(chunks, { type: (S.mr && S.mr.mimeType) || 'audio/webm' });
    if (blob.size > 0) {
      if (S.mineURL) URL.revokeObjectURL(S.mineURL);
      S.mineURL = URL.createObjectURL(blob);
      mineAudio.src = S.mineURL;
      $('btnMine').hidden = false;
    }
    var res = Score.scoreLine(line.en, S.srText);
    if (!res.heard) { setHint((window.SpeechRecognition || window.webkitSpeechRecognition) ? 'dNone' : 'hNoSR', null, true); return; }
    showResult(res, line);
  }

  function showResult(res, line) {
    var diff = $('diff');
    diff.innerHTML = '';
    var add = function (cls, text, tip, delay) {
      var s = document.createElement('span');
      s.className = 'd ' + cls;
      s.textContent = text;
      s.style.animationDelay = delay + 'ms';
      if (tip) {
        var tp = document.createElement('span');
        tp.className = 'tip';
        tp.textContent = tip;
        s.appendChild(tp);
      }
      diff.appendChild(s);
    };
    var k = 0;
    res.words.forEach(function (w) {
      if (w.state === 'ok') add('ok', w.w, null, k++ * 28);
      else if (w.state === 'sub') add('sub', w.w, t('dHeard') + '：' + w.heard.join(' '), k++ * 28);
      else add('del', w.w, null, k++ * 28);
    });
    res.extras.forEach(function (x) { add('ins', x.w, null, k++ * 28); });
    diff.classList.add('show');

    var box = $('score');
    box.classList.remove('show');
    void box.offsetWidth;
    $('scoreGrade').textContent = t(res.grade);
    var parts = [t('dMatch', { m: res.ok, n: res.total })];
    if (res.wrong) parts.push(t('dWrong', { n: res.wrong }));
    if (res.miss) parts.push(t('dMiss', { n: res.miss }));
    if (res.extra) parts.push(t('dExtra', { n: res.extra }));
    $('scoreDetail').textContent = parts.join(' · ');
    $('scoreMeter').style.setProperty('--p', (res.score / 100).toFixed(3));
    box.classList.add('show');
    animateNum($('scoreNum'), res.score);

    var m = S.scores[S.film] || (S.scores[S.film] = {});
    if (m[line.id] == null || res.score > m[line.id]) m[line.id] = res.score;
    store.set('scores', S.scores);
    S.hasResult = true;
    setHint('hDone');
    updateProgress();
    if ($('drawer').classList.contains('on')) renderList();

    if (S.set.autoNext && S.i < lines().length - 1) {
      var my = runId;
      setTimeout(function () { if (my === runId && !S.recording && !S.repeating) go(1); }, 1900);
    }
  }

  function animateNum(el, to) {
    var t0 = performance.now(), dur = 900;
    var step = function (now) {
      var p = Math.min(1, (now - t0) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(to * e);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ---------------- 声波 ---------------- */
  function startWave(stream) {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      S.ac = S.ac || new AC();
      if (S.ac.state === 'suspended') S.ac.resume();
      S.anSrc = S.ac.createMediaStreamSource(stream);
      S.anNode = S.ac.createAnalyser();
      S.anNode.fftSize = 1024;
      S.anNode.smoothingTimeConstant = 0.8;
      S.anSrc.connect(S.anNode);
    } catch (e) { return; }
    var cvs = $('waveCanvas'), ctx = cvs.getContext('2d');
    var W = cvs.width, H = cvs.height;
    var data = new Uint8Array(S.anNode.frequencyBinCount);
    var accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#fff';
    $('wave').classList.add('on');
    var N = 76, gap = W / N, bw = Math.max(2, gap * 0.36);
    var draw = function () {
      S.waveRaf = requestAnimationFrame(draw);
      S.anNode.getByteFrequencyData(data);
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = accent;
      for (var i = 0; i < N; i++) {
        var idx = Math.floor(3 + i * 2.1);
        var v = (data[idx] || 0) / 255;
        var h = Math.max(5, Math.pow(v, 0.85) * H * 0.92);
        var mid = (N - 1) / 2;
        var edge = 1 - Math.abs(i - mid) / mid;
        ctx.globalAlpha = 0.14 + 0.86 * Math.pow(edge, 0.8);
        var x = i * gap + (gap - bw) / 2, y = (H - h) / 2;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, bw, h, bw / 2);
        else ctx.rect(x, y, bw, h);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };
    draw();
  }
  function stopWave() {
    cancelAnimationFrame(S.waveRaf);
    $('wave').classList.remove('on');
    try { if (S.anSrc) S.anSrc.disconnect(); } catch (e) { /* noop */ }
    S.anSrc = null; S.anNode = null;
  }

  /* ---------------- 停止一切 ---------------- */
  function stopAll() {
    runId++;
    try { speechSynthesis.cancel(); } catch (e) { /* noop */ }
    try { srcAudio.pause(); } catch (e) { /* noop */ }
    try { mineAudio.pause(); } catch (e) { /* noop */ }
    S.playing = false;
    if (S.repeating) { S.repeating = false; updateRepeatUI(); }
    if (S.recording) stopRec(true);
  }

  /* ---------------- 导航 ---------------- */
  function go(d) {
    var L = lines(), ni = S.i + d;
    if (!L.length) return;
    if (ni < 0) { toast('tFirst'); return; }
    if (ni >= L.length) { toast('tEnd'); return; }
    stopAll();
    S.i = ni;
    store.set('pos:' + S.film, S.i);
    renderLine();
    if ($('drawer').classList.contains('on')) renderList();
  }

  /* ---------------- 台词表 ---------------- */
  function renderList() {
    var box = $('list'), q = ($('search').value || '').trim().toLowerCase();
    var L = lines(), m = S.scores[S.film] || {};
    box.innerHTML = '';
    $('drawerFilm').textContent = FILMS[S.film].name;
    $('drawerCount').textContent = L.length + ' lines';
    var frag = document.createDocumentFragment();
    var hit = 0;
    L.forEach(function (l, idx) {
      if (q && l.en.toLowerCase().indexOf(q) < 0 && (l.zh || '').indexOf(q) < 0) return;
      hit++;
      var b = document.createElement('button');
      b.className = 'item' + (idx === S.i ? ' on' : '');
      var sc = m[l.id];
      b.innerHTML = '<span class="n">' + pad2(idx + 1) + '</span><span class="t"></span><span class="s' + (sc != null && sc < 70 ? ' low' : '') + '">' + (sc != null ? sc : '') + '</span>';
      b.querySelector('.t').textContent = l.en;
      b.addEventListener('click', function () {
        stopAll();
        S.i = idx;
        store.set('pos:' + S.film, idx);
        renderLine();
        renderList();
        toggleDrawer(false);
      });
      frag.appendChild(b);
    });
    if (!hit) {
      var e = document.createElement('div');
      e.className = 'empty';
      e.textContent = t('listEmpty');
      frag.appendChild(e);
    }
    box.appendChild(frag);
    var on = box.querySelector('.item.on');
    if (on && !q) on.scrollIntoView({ block: 'center' });
  }
  function toggleDrawer(open) {
    var d = $('drawer'), sc = $('scrim');
    var want = open == null ? !d.classList.contains('on') : open;
    d.classList.toggle('on', want);
    sc.classList.toggle('on', want);
    d.setAttribute('aria-hidden', want ? 'false' : 'true');
    if (want) { renderList(); setTimeout(function () { $('search').focus(); }, 350); }
  }

  /* ---------------- 弹窗 ---------------- */
  function openModal(id) { stopAll(); $(id).classList.add('on'); }
  function closeModal(id) { $(id).classList.remove('on'); }
  function anyModal() { return $('mImport').classList.contains('on') || $('mSettings').classList.contains('on'); }

  function bindSeg(el, get, set) {
    var paint = function () {
      Array.prototype.forEach.call(el.querySelectorAll('button'), function (b) {
        b.classList.toggle('on', String(get()) === b.dataset.v);
      });
    };
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      set(b.dataset.v);
      paint();
    });
    paint();
    return paint;
  }
  function bindSwitch(el, get, set) {
    var paint = function () { el.classList.toggle('on', !!get()); };
    el.addEventListener('click', function () { set(!get()); paint(); });
    paint();
  }

  /* 导入 */
  var impState = { film: S.film, mode: 'append', bilingual: false };
  function buildImport() {
    var seg = $('impFilm');
    seg.innerHTML = '';
    FILM_ORDER.forEach(function (f) {
      var b = document.createElement('button');
      b.dataset.v = f;
      b.textContent = FILMS[f].name.replace('Before ', '');
      seg.appendChild(b);
    });
    bindSeg(seg, function () { return impState.film; }, function (v) { impState.film = v; });
    bindSeg($('impMode'), function () { return impState.mode; }, function (v) { impState.mode = v; });
    bindSwitch($('impBilingual'), function () { return impState.bilingual; }, function (v) { impState.bilingual = v; });
  }
  function doImport() {
    var raw = $('impText').value;
    var parsed = Parse.parse(raw, { bilingual: impState.bilingual });
    var msg = $('impMsg');
    if (!parsed.length) { msg.className = 'msg err'; msg.textContent = t('tNothing'); return; }
    var f = impState.film;
    parsed = parsed.map(function (l) { return { en: l.en, zh: l.zh || '', zhHant: l.zh || '', s: l.s, e: l.e, id: hash(l.en) }; });
    if (impState.mode === 'replace') {
      S.data[f].lines = parsed;
      S.data[f].sample = false;
      if (f === S.film) S.i = 0;
    } else {
      var seen = {};
      S.data[f].lines.forEach(function (l) { seen[l.en] = 1; });
      var add = parsed.filter(function (l) { return !seen[l.en]; });
      if (!add.length) { msg.className = 'msg err'; msg.textContent = t('tNothing'); return; }
      S.data[f].lines = S.data[f].lines.concat(add);
      S.data[f].sample = false;
    }
    saveData(f);
    store.set('pos:' + f, 0);
    msg.className = 'msg';
    msg.textContent = t('tImported', { n: parsed.length });
    if (f !== S.film) selectFilm(f); else { stopAll(); renderLine(); }
    toast('tImported', { n: parsed.length });
    setTimeout(function () { closeModal('mImport'); $('impText').value = ''; msg.textContent = ''; }, 500);
  }
  function resetSample() {
    var f = impState.film;
    store.del('lines:' + f);
    S.data[f] = { lines: sampleLines(f), sample: true };
    store.set('pos:' + f, 0);
    if (f === S.film) { S.i = 0; renderLine(); }
    toast('tReset');
    closeModal('mImport');
  }

  /* 设置 */
  function buildSettings() {
    var sel = $('setVoice');
    var fill = function () {
      var vs = [];
      try { vs = speechSynthesis.getVoices() || []; } catch (e) { vs = []; }
      var en = vs.filter(function (v) { return /^en/i.test(v.lang || ''); });
      sel.innerHTML = '';
      var o0 = document.createElement('option');
      o0.value = '';
      o0.textContent = 'Auto';
      sel.appendChild(o0);
      en.forEach(function (v) {
        var o = document.createElement('option');
        o.value = v.voiceURI;
        o.textContent = v.name + ' · ' + v.lang;
        sel.appendChild(o);
      });
      sel.value = S.set.voiceURI || '';
    };
    fill();
    if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = fill;
    sel.addEventListener('change', function () { S.set.voiceURI = sel.value; saveSettings(); });

    bindSeg($('setRate'), function () { return S.set.rate; }, function (v) { S.set.rate = parseFloat(v); saveSettings(); });
    bindSeg($('setRepTimes'), function () { return S.set.repTimes; }, function (v) { S.set.repTimes = parseInt(v, 10); saveSettings(); });
    bindSeg($('setRepGap'), function () { return S.set.repGap; }, function (v) { S.set.repGap = parseInt(v, 10); saveSettings(); });
    bindSeg($('setCountdown'), function () { return S.set.countdown; }, function (v) { S.set.countdown = parseInt(v, 10); saveSettings(); });
    bindSeg($('setAccent'), function () { return S.set.accent; }, function (v) { S.set.accent = v; saveSettings(); });
    bindSwitch($('setDemoFirst'), function () { return S.set.demoFirst; }, function (v) { S.set.demoFirst = v; saveSettings(); });
    bindSwitch($('setAutoNext'), function () { return S.set.autoNext; }, function (v) { S.set.autoNext = v; saveSettings(); });

    bindSwitch($('setTts'), function () { return S.set.tts; }, function (v) { S.set.tts = v; saveSettings(); });
    $('btnOffset').addEventListener('click', applyOffset);
    $('setAudioUrl').value = store.get('audioUrl', '') || '';

    var armed = false;
    $('btnClear').addEventListener('click', function () {
      var b = $('btnClear');
      if (!armed) {
        armed = true;
        b.textContent = t('setClearBtn') + ' ×2';
        setTimeout(function () { armed = false; b.textContent = t('setClearBtn'); }, 3000);
        return;
      }
      armed = false;
      b.textContent = t('setClearBtn');
      S.scores = {};
      store.set('scores', {});
      updateProgress();
      toast('tCleared');
    });
  }

  /* ---------------- 片头 ---------------- */
  function dismissTitle() {
    var el = $('title');
    if (!el || el.classList.contains('done')) return;
    el.classList.add('done');
  }

  /* ---------------- 语言 ---------------- */
  function applyLang() {
    I18N.lang = S.lang;
    I18N.apply();
    $('btnLang').textContent = S.lang === 'zh-Hans' ? '繁' : '简';
    renderFilms();
    renderLine();
    onAudioChanged(false);
    if ($('drawer').classList.contains('on')) renderList();
  }

  /* ---------------- 事件 ---------------- */
  function bind() {
    $('btnPrev').addEventListener('click', function () { go(-1); });
    $('btnNext').addEventListener('click', function () { go(1); });
    $('btnListen').addEventListener('click', listen);
    $('btnRepeat').addEventListener('click', toggleRepeat);
    $('btnRec').addEventListener('click', toggleRec);
    $('btnMine').addEventListener('click', function () {
      if (!S.mineURL) return;
      if (!mineAudio.paused) { mineAudio.pause(); idleHint(); return; }
      stopAll();
      setHint('hMine');
      mineAudio.currentTime = 0;
      var p = mineAudio.play();
      if (p && p.catch) p.catch(function () { idleHint(); });
      mineAudio.onended = function () { idleHint(); };
    });

    $('btnAudio').addEventListener('click', attachAudio);
    $('btnAudioPick').addEventListener('click', attachAudio);
    $('btnAudioRemove').addEventListener('click', detachAudio);
    $('btnAudioUrl').addEventListener('click', function () {
      var u = ($('setAudioUrl').value || '').trim();
      if (u) setAudioFromUrl(u);
    });
    $('setAudio').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (f) setAudioFromFile(f);
      e.target.value = '';
    });
    $('btnResume').addEventListener('click', resumeAudio);

    $('markPlay').addEventListener('click', toggleFreePlay);
    $('markM').addEventListener('click', markNext);
    $('markA').addEventListener('click', function () { markSet('a'); });
    $('markB').addEventListener('click', function () { markSet('b'); });
    $('markClear').addEventListener('click', function () { markSet('clear'); });
    srcAudio.addEventListener('timeupdate', function () {
      if (S.audioURL && !$('mark').hidden) $('markNow').textContent = fmt(srcAudio.currentTime);
    });
    ['play', 'pause', 'ended'].forEach(function (ev) {
      srcAudio.addEventListener(ev, function () { if (S.audioURL) renderMark(); });
    });

    var dragDepth = 0;
    window.addEventListener('dragenter', function (e) {
      if (!e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') < 0) return;
      e.preventDefault();
      dragDepth++;
      $('drop').classList.add('on');
    });
    window.addEventListener('dragover', function (e) { if (e.dataTransfer) e.preventDefault(); });
    window.addEventListener('dragleave', function () {
      dragDepth = Math.max(0, dragDepth - 1);
      if (!dragDepth) $('drop').classList.remove('on');
    });
    window.addEventListener('drop', function (e) {
      e.preventDefault();
      dragDepth = 0;
      $('drop').classList.remove('on');
      var fs = e.dataTransfer && e.dataTransfer.files;
      if (fs && fs.length) handleDropped(fs);
    });

    $('btnImport').addEventListener('click', function () { impState.film = S.film; buildImport(); openModal('mImport'); });
    $('btnList').addEventListener('click', function () { toggleDrawer(); });
    $('btnSettings').addEventListener('click', function () { openModal('mSettings'); });
    $('btnDrawerClose').addEventListener('click', function () { toggleDrawer(false); });
    $('scrim').addEventListener('click', function () { toggleDrawer(false); });
    $('search').addEventListener('input', renderList);

    $('btnLang').addEventListener('click', function () {
      S.lang = S.lang === 'zh-Hans' ? 'zh-Hant' : 'zh-Hans';
      store.set('lang', S.lang);
      applyLang();
    });

    $('btnImpCancel').addEventListener('click', function () { closeModal('mImport'); });
    $('btnImpGo').addEventListener('click', doImport);
    $('btnResetSample').addEventListener('click', resetSample);
    $('impFile').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var r = new FileReader();
      r.onload = function () { $('impText').value = String(r.result || ''); $('impMsg').textContent = ''; };
      r.readAsText(f, 'utf-8');
    });
    $('btnSetDone').addEventListener('click', function () { closeModal('mSettings'); });

    ['mImport', 'mSettings'].forEach(function (id) {
      $(id).addEventListener('click', function (e) { if (e.target === $(id)) closeModal(id); });
    });

    $('track').addEventListener('click', function (e) {
      var L = lines();
      if (!L.length) return;
      var r = $('track').getBoundingClientRect();
      var p = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      var idx = Math.min(L.length - 1, Math.floor(p * L.length));
      stopAll();
      S.i = idx;
      store.set('pos:' + S.film, idx);
      renderLine();
    });

    $('title').addEventListener('click', dismissTitle);

    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button');
      if (b && b.blur) b.blur();
    });

    document.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        if (e.key === 'Escape') { e.target.blur(); closeModal('mImport'); closeModal('mSettings'); toggleDrawer(false); }
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (!$('title').classList.contains('done')) { dismissTitle(); return; }
      if (anyModal()) {
        if (e.key === 'Escape') { closeModal('mImport'); closeModal('mSettings'); }
        return;
      }
      if ($('drawer').classList.contains('on')) {
        if (e.key === 'Escape' || e.key === 'l' || e.key === 'L') { toggleDrawer(false); e.preventDefault(); }
        return;
      }
      switch (e.key) {
        case ' ': case 'Spacebar': e.preventDefault(); toggleRec(); break;
        case 's': case 'S': listen(); break;
        case 'm': case 'M': markNext(); break;
        case 'a': case 'A': markSet('a'); break;
        case 'b': case 'B': markSet('b'); break;
        case 'r': case 'R': toggleRepeat(); break;
        case 'ArrowRight': case 'j': go(1); break;
        case 'ArrowLeft': case 'k': go(-1); break;
        case 'l': case 'L': toggleDrawer(true); break;
        default: break;
      }
    });
    document.addEventListener('keyup', function (e) { if (e.key === ' ') e.preventDefault(); });

    window.addEventListener('beforeunload', function () { stopAll(); });
  }

  /* ---------------- 启动 ---------------- */
  function boot() {
    if (FILM_ORDER.indexOf(S.film) < 0) S.film = 'sunset';
    I18N.lang = S.lang;
    loadData();
    applyTheme();
    I18N.apply();
    $('btnLang').textContent = S.lang === 'zh-Hans' ? '繁' : '简';
    S.i = Math.min(store.get('pos:' + S.film, 0), Math.max(0, lines().length - 1));
    renderFilms();
    renderLine();
    buildImport();
    buildSettings();
    bind();
    onAudioChanged(false);
    restoreAudio();
    if ('speechSynthesis' in window) { try { speechSynthesis.getVoices(); } catch (e) { /* noop */ } }

    /* 深链：?film=sunrise 直接进某一部 */
    var q = (location.search || '').match(/[?&]film=(sunrise|sunset|midnight)/);
    if (q) { selectFilm(q[1]); dismissTitle(); }

    /* 调试钩子：?debug 时暴露少量内部方法，便于自测 */
    if (/[?&]debug\b/.test(location.search) || window.__BEFORE_DEBUG) {
      window.__before = {
        S: S, cur: cur,
        fake: function (hyp) { var l = cur(); if (l) showResult(Score.scoreLine(l.en, hyp || l.en), l); },
      };
    }
  }

  boot();
})();
