/* 台词解析：SRT / VTT / 纯文本 / JSON → [{s, e, en, zh}] */
(function () {
  const CJK = /[\u3400-\u9fff\u3000-\u303f\uff00-\uffef]/;

  function tc2sec(tc) {
    const m = tc.trim().match(/^(\d{1,3}):(\d{1,2}):(\d{1,2})[.,](\d{1,3})$/) ||
              tc.trim().match(/^(\d{1,2}):(\d{1,2})[.,](\d{1,3})$/);
    if (!m) return null;
    if (m.length === 5) return (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4]) / Math.pow(10, m[4].length);
    return (+m[1]) * 60 + (+m[2]) + (+m[3]) / Math.pow(10, m[3].length);
  }

  const TIME_LINE = /(\d{1,3}:\d{1,2}:\d{1,2}[.,]\d{1,3}|\d{1,2}:\d{1,2}[.,]\d{1,3})\s*-->\s*(\d{1,3}:\d{1,2}:\d{1,2}[.,]\d{1,3}|\d{1,2}:\d{1,2}[.,]\d{1,3})/;
  const LEAD_TC = /^\[?(\d{1,3}:\d{1,2}:\d{1,2}(?:[.,]\d{1,3})?|\d{1,2}:\d{1,2}(?:[.,]\d{1,3})?)\]?\s+/;

  function cleanEn(s) {
    return s
      .replace(/^\s*\d+\s*[.)]\s+/, '')             // 1. / 1)
      .replace(/^\s*[A-Z][A-Z .'\-]{1,22}:\s+/, '')  // JESSE:
      .replace(/^\s*[-–—•*]\s+/, '')
      .replace(/<[^>]+>/g, '')                       // <i>..</i>
      .replace(/\{\\[^}]*\}/g, '')                   // {\an8}
      .replace(/\s+/g, ' ')
      .trim();
  }
  function cleanZh(s) {
    return s.replace(/^\s*[-–—•*]\s+/, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  }

  function splitBilingual(s) {
    const i = s.indexOf('||');
    if (i > 0) return { en: cleanEn(s.slice(0, i)), zh: cleanZh(s.slice(i + 2)) };
    // 无分隔符：前半英文、后半中文
    const m = s.match(/^([^]*?)\s+([\u3400-\u9fff\u3000-\u303f\uff00-\uffef][^]*)$/);
    if (m && m[1] && !CJK.test(m[1]) && CJK.test(m[2])) return { en: cleanEn(m[1]), zh: cleanZh(m[2]) };
    return null;
  }

  function parseSubtitles(raw, bilingual) {
    const lines = raw.replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    let cur = null;
    const flush = function () {
      if (!cur) return;
      const txt = cur.text.filter(Boolean);
      if (txt.length) {
        let en = '', zh = '';
        const cjkIdx = txt.map((t) => CJK.test(t));
        if (txt.length >= 2 && (bilingual || cjkIdx.some(Boolean))) {
          const zi = cjkIdx.lastIndexOf(true);
          if (zi > 0) { zh = cleanZh(txt[zi]); en = cleanEn(txt.slice(0, zi).join(' ')); }
          else { en = cleanEn(txt.join(' ')); }
        } else {
          en = cleanEn(txt.join(' '));
        }
        if (en) out.push({ s: cur.s, e: cur.e, en: en, zh: zh });
      }
      cur = null;
    };

    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      const tm = ln.match(TIME_LINE);
      if (tm) {
        flush();
        const s = tc2sec(tm[1]), e = tc2sec(tm[2]);
        const rest = ln.slice(tm.index + tm[0].length).trim();
        cur = { s: s, e: e, text: rest ? [rest] : [] };
        continue;
      }
      if (!ln.trim()) { flush(); continue; }
      if (/^(WEBVTT|NOTE|STYLE|REGION)\b/.test(ln.trim())) continue;
      if (cur) { cur.text.push(ln.trim()); continue; }
      if (/^\s*(#|\/\/)/.test(ln)) continue; // 注释行
      if (/^\d+$/.test(ln.trim())) continue;  // 序号

      // 纯文本行
      const lead = ln.match(LEAD_TC);
      let body = ln, s = null, e = null;
      if (lead) { s = tc2sec(lead[1].indexOf('.') < 0 ? lead[1] + '.0' : lead[1]); body = ln.slice(lead[0].length); }
      if (!body.trim()) continue;
      const bi = splitBilingual(body);
      if (bi) { if (bi.en) out.push({ s: s, e: e, en: bi.en, zh: bi.zh }); }
      else {
        const en = cleanEn(body);
        if (en && (CJK.test(en) || /[A-Za-z]/.test(en))) out.push({ s: s, e: e, en: en, zh: '' });
      }
    }
    flush();
    return out;
  }

  /* 纯文本、双语开关打开：按「英文行 + 中文行」两两成对 */
  function pairLines(raw) {
    const ls = raw.replace(/\r\n?/g, '\n').split('\n').map((s) => s.trim()).filter(Boolean);
    const out = [];
    for (let i = 0; i < ls.length; i++) {
      if (CJK.test(ls[i])) continue;
      const en = cleanEn(ls[i]);
      if (!en) continue;
      let zh = '';
      if (i + 1 < ls.length && CJK.test(ls[i + 1])) { zh = cleanZh(ls[i + 1]); i++; }
      out.push({ s: null, e: null, en: en, zh: zh });
    }
    return out;
  }

  function parseJSON(raw) {
    let data = JSON.parse(raw);
    if (data && !Array.isArray(data) && Array.isArray(data.lines)) data = data.lines;
    if (!Array.isArray(data)) return [];
    return data.map(function (d) {
      if (typeof d === 'string') { const b = splitBilingual(d) || { en: cleanEn(d), zh: '' }; return { s: null, e: null, en: b.en, zh: b.zh }; }
      return {
        s: typeof d.s === 'number' ? d.s : (typeof d.start === 'number' ? d.start : null),
        e: typeof d.e === 'number' ? d.e : (typeof d.end === 'number' ? d.end : null),
        en: cleanEn(d.en || d.text || ''),
        zh: cleanZh(d.zh || d.cn || ''),
      };
    }).filter(function (d) { return d.en; });
  }

  function parse(raw, opts) {
    opts = opts || {};
    const text = String(raw || '').replace(/^\uFEFF/, '').trim();
    if (!text) return [];
    if (text[0] === '[' || text[0] === '{') {
      try { const r = parseJSON(text); if (r.length) return r; } catch (e) { /* 当文本处理 */ }
    }
    const hasTime = TIME_LINE.test(text);
    if (hasTime) return parseSubtitles(text, opts.bilingual);
    if (opts.bilingual) {
      const p = pairLines(text);
      if (p.length) return p;
    }
    return parseSubtitles(text, false);
  }

  window.Parse = { parse: parse };
})();
