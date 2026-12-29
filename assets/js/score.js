/* 逐词对齐 + 打分 */
(function () {
  const CONTRACTIONS = {
    "i'm": ['i', 'am'], "it's": ['it', 'is'], "that's": ['that', 'is'], "there's": ['there', 'is'],
    "what's": ['what', 'is'], "here's": ['here', 'is'], "who's": ['who', 'is'], "he's": ['he', 'is'],
    "she's": ['she', 'is'], "let's": ['let', 'us'], "you're": ['you', 'are'], "we're": ['we', 'are'],
    "they're": ['they', 'are'], "i've": ['i', 'have'], "you've": ['you', 'have'], "we've": ['we', 'have'],
    "they've": ['they', 'have'], "i'll": ['i', 'will'], "you'll": ['you', 'will'], "we'll": ['we', 'will'],
    "he'll": ['he', 'will'], "she'll": ['she', 'will'], "it'll": ['it', 'will'], "i'd": ['i', 'would'],
    "you'd": ['you', 'would'], "we'd": ['we', 'would'], "he'd": ['he', 'would'], "she'd": ['she', 'would'],
    "don't": ['do', 'not'], "doesn't": ['does', 'not'], "didn't": ['did', 'not'], "can't": ['can', 'not'],
    "cannot": ['can', 'not'], "won't": ['will', 'not'], "isn't": ['is', 'not'], "aren't": ['are', 'not'],
    "wasn't": ['was', 'not'], "weren't": ['were', 'not'], "haven't": ['have', 'not'], "hasn't": ['has', 'not'],
    "hadn't": ['had', 'not'], "wouldn't": ['would', 'not'], "couldn't": ['could', 'not'],
    "shouldn't": ['should', 'not'], "mustn't": ['must', 'not'], "ain't": ['am', 'not'],
    "gonna": ['going', 'to'], "wanna": ['want', 'to'], "gotta": ['got', 'to'], "kinda": ['kind', 'of'],
    "outta": ['out', 'of'], "lemme": ['let', 'me'], "gimme": ['give', 'me'], "y'all": ['you', 'all'],
  };

  const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
    'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

  function numTokens(n) {
    n = parseInt(n, 10);
    if (isNaN(n)) return [];
    if (n < 20) return [NUM[n]];
    if (n < 100) { const t = TENS[Math.floor(n / 10)], u = n % 10; return u ? [t, NUM[u]] : [t]; }
    if (n < 1000) {
      const h = [NUM[Math.floor(n / 100)], 'hundred'], r = n % 100;
      return r ? h.concat(numTokens(r)) : h;
    }
    return [String(n)];
  }

  /* 一个「词」→ 归一化后的 token 数组（展开缩写、拆连字符、数字转词） */
  function normTokens(word) {
    let w = String(word).toLowerCase().replace(/[\u2019\u2018`]/g, "'");
    w = w.replace(/[^a-z0-9'\-]/g, '').replace(/^['\-]+|['\-]+$/g, '');
    if (!w) return [];
    if (/^\d+$/.test(w)) return numTokens(w);
    const out = [];
    w.split('-').forEach(function (part) {
      if (!part) return;
      if (CONTRACTIONS[part]) { out.push.apply(out, CONTRACTIONS[part]); return; }
      part = part.replace(/'s$/, '').replace(/'/g, '');
      if (part) out.push(part);
    });
    return out;
  }

  function lev(a, b) {
    if (a === b) return 0;
    const m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    let prev = new Array(n + 1), cur = new Array(n + 1);
    for (let j = 0; j <= n; j++) prev[j] = j;
    for (let i = 1; i <= m; i++) {
      cur[0] = i;
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      }
      const t = prev; prev = cur; cur = t;
    }
    return prev[n];
  }
  function sim(a, b) {
    if (!a || !b) return 0;
    const d = lev(a, b), L = Math.max(a.length, b.length);
    return L ? 1 - d / L : 0;
  }

  function tokenize(text) {
    const words = String(text).split(/\s+/).filter(Boolean);
    const toks = [];
    words.forEach(function (w, wi) {
      normTokens(w).forEach(function (t) { toks.push({ t: t, w: wi }); });
    });
    return { words: words, toks: toks };
  }

  function align(R, H) {
    const m = R.length, n = H.length;
    const S = new Array(m + 1), B = new Array(m + 1);
    for (let i = 0; i <= m; i++) { S[i] = new Float64Array(n + 1); B[i] = new Uint8Array(n + 1); }
    for (let i = 1; i <= m; i++) { S[i][0] = -i; B[i][0] = 1; }
    for (let j = 1; j <= n; j++) { S[0][j] = -j * 0.6; B[0][j] = 2; }
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const s = sim(R[i - 1].t, H[j - 1].t);
        const diag = S[i - 1][j - 1] + (R[i - 1].t === H[j - 1].t ? 3 : (s >= 0.72 ? 1.2 : -1));
        const up = S[i - 1][j] - 1;
        const left = S[i][j - 1] - 0.6;
        if (diag >= up && diag >= left) { S[i][j] = diag; B[i][j] = 0; }
        else if (up >= left) { S[i][j] = up; B[i][j] = 1; }
        else { S[i][j] = left; B[i][j] = 2; }
      }
    }
    const ops = [];
    let i = m, j = n;
    while (i > 0 || j > 0) {
      const b = (i === 0) ? 2 : (j === 0) ? 1 : B[i][j];
      if (b === 0) { ops.push({ op: R[i - 1].t === H[j - 1].t ? 'ok' : 'sub', r: R[i - 1], h: H[j - 1] }); i--; j--; }
      else if (b === 1) { ops.push({ op: 'del', r: R[i - 1] }); i--; }
      else { ops.push({ op: 'ins', h: H[j - 1] }); j--; }
    }
    return ops.reverse();
  }

  function grade(score) {
    if (score >= 95) return 'gPerfect';
    if (score >= 85) return 'gGreat';
    if (score >= 70) return 'gGood';
    if (score >= 50) return 'gAlmost';
    return 'gKeep';
  }

  function scoreLine(refText, hypText) {
    const ref = tokenize(refText), hyp = tokenize(hypText);
    const ops = align(ref.toks, hyp.toks);

    let credit = 0, ok = 0, ins = 0;
    const perWord = ref.words.map(function (w) { return { w: w, state: 'ok', heard: [], okN: 0, n: 0 }; });
    const extraSeen = {}, extra = [];

    ops.forEach(function (o) {
      if (o.op === 'ok') { credit += 1; ok++; const p = perWord[o.r.w]; p.n++; p.okN++; }
      else if (o.op === 'sub') {
        const s = sim(o.r.t, o.h.t);
        credit += s >= 0.6 ? s * 0.6 : 0;
        const p = perWord[o.r.w]; p.n++; p.state = 'sub'; p.heard.push(o.h.t);
      } else if (o.op === 'del') { const p = perWord[o.r.w]; p.n++; p.state = 'del'; }
      else { ins++; if (!extraSeen[o.h.w]) { extraSeen[o.h.w] = 1; extra.push({ w: hyp.words[o.h.w], state: 'ins' }); } }
    });

    perWord.forEach(function (p) {
      if (p.n === 0) p.state = 'del';
      else if (p.state === 'ok' && p.okN < p.n) p.state = 'sub';
    });

    /* 准确率与召回率各占一半（F1），多读、漏读都会掉分 */
    const refLen = Math.max(1, ref.toks.length);
    const hypLen = Math.max(1, hyp.toks.length);
    const recall = credit / refLen;
    const precision = credit / hypLen;
    let score = (recall + precision) > 0 ? Math.round(200 * recall * precision / (recall + precision)) : 0;
    score = Math.max(0, Math.min(100, score));

    return {
      score: score,
      grade: grade(score),
      ok: ok,
      total: ref.toks.length,
      miss: perWord.filter(function (p) { return p.state === 'del'; }).length,
      wrong: perWord.filter(function (p) { return p.state === 'sub'; }).length,
      extra: ins,
      words: perWord,
      extras: extra,
      heard: String(hypText || '').trim(),
    };
  }

  window.Score = { scoreLine: scoreLine, normTokens: normTokens, sim: sim };
})();
