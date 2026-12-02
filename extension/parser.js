/*
 * DateHover — date / time parser (Turkish + English).
 * Finds the first date and the first time in the selected text.
 */
(function (root) {
  'use strict';

  // ---- Normalleştirme: küçük harf + Türkçe karakterleri ASCII'ye (uzunluk 1:1 korunur)
  const CHAR_MAP = {
    'İ': 'i', 'I': 'i', 'ı': 'i', 'Ş': 's', 'ş': 's', 'Ğ': 'g', 'ğ': 'g',
    'Ü': 'u', 'ü': 'u', 'Ö': 'o', 'ö': 'o', 'Ç': 'c', 'ç': 'c',
    'Â': 'a', 'â': 'a', 'Î': 'i', 'î': 'i', 'Û': 'u', 'û': 'u',
    '’': "'", '‘': "'", ' ': ' ', ' ': ' ', ' ': ' ',
    '–': '-', '—': '-'
  };

  function normalize(str) {
    let out = '';
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      let c = CHAR_MAP[ch];
      if (c === undefined) {
        const l = ch.toLowerCase();
        c = l.length === 1 ? l : ch;
      }
      out += c;
    }
    return out;
  }

  // ---- Ay adları
  const MONTH_TOKENS = Object.create(null); // token -> { m, lang, full }

  function addTok(tok, m, lang, full) {
    const ex = MONTH_TOKENS[tok];
    if (ex) {
      if (ex.lang !== lang) ex.lang = null; // "mar", "may" gibi iki dilde ortak
      ex.full = ex.full || full;
      return;
    }
    MONTH_TOKENS[tok] = { m, lang, full };
  }

  ['ocak', 'subat', 'mart', 'nisan', 'mayis', 'haziran', 'temmuz', 'agustos', 'eylul', 'ekim', 'kasim', 'aralik']
    .forEach((t, i) => addTok(t, i, 'tr', true));
  ['oca', 'sub', 'mar', 'nis', 'may', 'haz', 'tem', 'agu', 'eyl', 'eki', 'kas', 'ara']
    .forEach((t, i) => addTok(t, i, 'tr', false));
  ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
    .forEach((t, i) => addTok(t, i, 'en', true));
  ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
    .forEach((t, i) => addTok(t, i, 'en', false));
  addTok('sept', 8, 'en', false);

  const MONTH_ALT = Object.keys(MONTH_TOKENS).sort((a, b) => b.length - a.length).join('|');
  // grup: (ay)(ek)
  const M = `(?<![a-z])(${MONTH_ALT})([a-z]*)\\.?`;
  const ORD = '(?:st|nd|rd|th)?';

  // Türkçe tam ay adlarına ek gelebilir: "Aralık'ta", "Aralıkta", "Ocakta"
  function monthInfo(tok, suffix) {
    const t = MONTH_TOKENS[tok];
    if (!t) return null;
    if (suffix && !(t.full && t.lang === 'tr')) return null;
    return t;
  }

  function validDate(y, m, d) {
    if (!(m >= 0 && m <= 11 && d >= 1 && d <= 31 && y >= 1000 && y <= 9999)) return false;
    const dt = new Date(y, m, d);
    return dt.getFullYear() === y && dt.getMonth() === m && dt.getDate() === d;
  }

  function fixYear(ys) {
    let y = parseInt(ys, 10);
    if (ys.length === 2) y += 2000;
    return y;
  }

  function findDate(s, now, opts) {
    const Y = now.getFullYear();
    const cands = [];
    const push = (idx, len, y, m, d, lang, hasYear) => {
      if (validDate(y, m, d)) cands.push({ idx, len, y, m, d, lang, hasYear });
    };
    let re, mm;

    // 1) "11 Aralık", "11aralık", "11th Dec 2026", "11 Aralık'ta"
    re = new RegExp(`(?<!\\d)(\\d{1,2})${ORD}\\.?\\s*[-/]?\\s*${M}(?:\\s*[,/-]?\\s*(\\d{4})(?!\\d))?`, 'g');
    while ((mm = re.exec(s))) {
      const t = monthInfo(mm[2], mm[3]);
      if (t) push(mm.index, mm[0].length, mm[4] ? +mm[4] : Y, t.m, +mm[1], t.lang, !!mm[4]);
      re.lastIndex = mm.index + 1;
    }

    // 2) "Dec 11", "dec11", "December 11th, 2026", "Aralık 11"
    re = new RegExp(`${M}\\s*[-/,]?\\s*(\\d{1,2})${ORD}(?!\\d)(?![:.]\\d)(?:\\s*,?\\s*(\\d{4})(?!\\d))?`, 'g');
    while ((mm = re.exec(s))) {
      const t = monthInfo(mm[1], mm[2]);
      if (t) push(mm.index, mm[0].length, mm[4] ? +mm[4] : Y, t.m, +mm[3], t.lang, !!mm[4]);
      re.lastIndex = mm.index + 1;
    }

    // 3) ISO: 2026-12-11, 2026/12/11, 2026.12.11
    re = /(?<!\d)(\d{4})([-/.])(\d{1,2})\2(\d{1,2})(?!\d)/g;
    while ((mm = re.exec(s))) push(mm.index, mm[0].length, +mm[1], +mm[3] - 1, +mm[4], null, true);

    // 4) 11.12.2026, 11/12/26, 11-12-2026
    re = /(?<![\d./-])(\d{1,2})([./-])(\d{1,2})\2(\d{4}|\d{2})(?!\d)/g;
    while ((mm = re.exec(s))) {
      const [d, m] = dayMonth(+mm[1], +mm[3], mm[2], opts);
      push(mm.index, mm[0].length, fixYear(mm[4]), m - 1, d, null, true);
    }

    // 5) 11.12, 11/12 (yılsız) — "saat 12.30" hariç
    re = /(?<![\d.:/-])(?<!saat\s{0,3})(\d{1,2})([./])(\d{1,2})(?!\d)(?![./:-]\d)/g;
    while ((mm = re.exec(s))) {
      const [d, m] = dayMonth(+mm[1], +mm[3], mm[2], opts);
      push(mm.index, mm[0].length, Y, m - 1, d, null, false);
    }

    // 6) bugün / yarın / dün / today / tomorrow / yesterday
    re = /(?<![a-z])(bugun|yarin|dun|today|tomorrow|yesterday)([a-z']*)/g;
    const REL = { bugun: 0, yarin: 1, dun: -1, today: 0, tomorrow: 1, yesterday: -1 };
    while ((mm = re.exec(s))) {
      const w = mm[1], suf = mm[2];
      const isTr = w === 'bugun' || w === 'yarin' || w === 'dun';
      if (suf && !suf.startsWith("'")) {
        if (!isTr || w === 'dun') continue; // "dünya" vb. olmasın
      }
      const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + REL[w]);
      push(mm.index, mm[1].length, dt.getFullYear(), dt.getMonth(), dt.getDate(), isTr ? 'tr' : 'en', true);
    }

    if (!cands.length) return null;
    cands.sort((a, b) => a.idx - b.idx || b.len - a.len);
    return cands[0];
  }

  // Sayısal tarihte gün/ay sırası
  function dayMonth(a, b, sep, opts) {
    if (a > 12 && b <= 12) return [a, b];
    if (b > 12 && a <= 12) return [b, a];
    if (sep === '/' && opts.monthFirst) return [b, a];
    return [a, b];
  }

  const AMPM = '(a\\.?\\s?m\\.?|p\\.?\\s?m\\.?)(?![a-z])';

  function applyAmPm(h, ap) {
    if (!ap) return h <= 23 ? h : -1;
    if (h < 1 || h > 12) return -1;
    const pm = ap[0] === 'p';
    return (h % 12) + (pm ? 12 : 0);
  }

  function findTime(s, date, wholeText) {
    // Tarih olarak kullanılan kısmı maskele
    if (date) s = s.slice(0, date.idx) + ' '.repeat(date.len) + s.slice(date.idx + date.len);
    const cands = [];
    let re, mm;

    // 1) 14:30, 14:30:15, 2:30 pm, saat 14.30
    re = new RegExp(`(?<![\\d.:/])(\\d{1,2})([:.])(\\d{2})(?::(\\d{2}))?(?!\\d)(?:\\s*${AMPM})?`, 'g');
    while ((mm = re.exec(s))) {
      const ap = mm[5];
      if (mm[2] === '.') {
        // Noktalı saat yalnızca açık bağlamda: "saat 14.30", "2.30 pm",
        // tarihin hemen arkasında veya seçimin tamamı bu ise.
        const before = s.slice(0, mm.index);
        const ok = ap ||
          /saat\s{0,3}$/.test(before) ||
          (date && /^[\s,]*$/.test(s.slice(date.idx + date.len, mm.index))) ||
          wholeText.trim().replace(/'.*$/, '') === mm[0].trim();
        if (!ok) continue;
      }
      const h = applyAmPm(+mm[1], ap);
      const mi = +mm[3];
      const sec = mm[4] != null ? +mm[4] : null;
      if (h < 0 || mi > 59 || (sec != null && sec > 59)) continue;
      cands.push({ idx: mm.index, h, mi, s: sec, lang: ap ? 'en' : (/saat\s{0,3}$/.test(s.slice(0, mm.index)) ? 'tr' : null) });
    }

    // 2) 3pm, 11 PM
    re = new RegExp(`(?<![\\d.:/])(\\d{1,2})\\s*${AMPM}`, 'g');
    while ((mm = re.exec(s))) {
      const h = applyAmPm(+mm[1], mm[2]);
      if (h >= 0) cands.push({ idx: mm.index, h, mi: 0, s: null, lang: 'en' });
    }

    // 3) "saat 15", "saat 3'te"
    re = /(?<![a-z])saat\s*(\d{1,2})(?!\d)(?![:.]\d)/g;
    while ((mm = re.exec(s))) {
      const h = +mm[1];
      if (h <= 23) cands.push({ idx: mm.index, h, mi: 0, s: null, lang: 'tr' });
    }

    if (!cands.length) return null;
    cands.sort((a, b) => a.idx - b.idx);
    return cands[0];
  }

  /**
   * @param {string} text Seçili metin
   * @param {{now?: Date, monthFirst?: boolean}} opts
   * @returns {{date: ?{y,m,d,hasYear}, time: ?{h,mi,s}, lang: ?string} | null}
   */
  function parse(text, opts) {
    opts = opts || {};
    if (!text) return null;
    text = String(text).slice(0, 500);
    const now = opts.now || new Date();
    const s = normalize(text);
    const date = findDate(s, now, opts);
    const time = findTime(s, date, s);
    if (!date && !time) return null;
    let lang = (date && date.lang) || (time && time.lang) || null;
    if (!lang && /[çğıöşüÇĞİÖŞÜ]/.test(text)) lang = 'tr';
    return {
      date: date && { y: date.y, m: date.m, d: date.d, hasYear: date.hasYear },
      time: time && { h: time.h, mi: time.mi, s: time.s },
      lang
    };
  }

  const api = { parse, normalize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DateHoverParser = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
