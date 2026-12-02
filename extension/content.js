/*
 * DateHover — shows a mini calendar / clock for the selected date or time while Ctrl is held.
 * Ctrl bırakılınca kapanır.
 */
(() => {
  'use strict';
  if (window.__dateHover) return;
  window.__dateHover = true;

  const Parser = globalThis.DateHoverParser;
  if (!Parser) return;

  // ---------------------------------------------------------------- metinler
  const STR = {
    tr: {
      months: ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'],
      wd: ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'],
      wdShort: ['Pz', 'Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct'],
      weekStart: 1,
      today: 'Bugün', tomorrow: 'Yarın', yesterday: 'Dün', now: 'Şimdi',
      daysAfter: n => `${n} gün sonra`,
      daysBefore: n => `${n} gün önce`,
      u: { d: n => `${n} gün`, h: n => `${n} sa`, m: n => `${n} dk` },
      after: x => `${x} sonra`,
      before: x => `${x} önce`
    },
    en: {
      months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
      wd: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      wdShort: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
      weekStart: 0,
      today: 'Today', tomorrow: 'Tomorrow', yesterday: 'Yesterday', now: 'Now',
      daysAfter: n => `in ${n} day${n === 1 ? '' : 's'}`,
      daysBefore: n => `${n} day${n === 1 ? '' : 's'} ago`,
      u: { d: n => `${n}d`, h: n => `${n}h`, m: n => `${n}m` },
      after: x => `in ${x}`,
      before: x => `${x} ago`
    }
  };

  // ---------------------------------------------------------------- stil
  const CSS = `
    :host { all: initial; }
    .card {
      --bg: #ffffff; --fg: #1f2328; --muted: #6b7280; --line: #e5e7eb;
      --accent: #2563eb; --accent-fg: #ffffff; --soft: #e8f0fe; --we: #b0435a;
      font: 12px/1.35 system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
      color: var(--fg); background: var(--bg);
      border: 1px solid var(--line); border-radius: 12px;
      box-shadow: 0 12px 32px rgba(0,0,0,.18), 0 2px 6px rgba(0,0,0,.08);
      padding: 10px 10px 8px; box-sizing: border-box;
      animation: pop .11s ease-out;
      -webkit-font-smoothing: antialiased;
    }
    @media (prefers-color-scheme: dark) {
      .card {
        --bg: #202124; --fg: #e8eaed; --muted: #9aa0a6; --line: #3c4043;
        --accent: #6b9bff; --accent-fg: #0b1220; --soft: #24324d; --we: #f28b9b;
      }
    }
    @keyframes pop { from { opacity: 0; transform: translateY(3px) scale(.98); } to { opacity: 1; transform: none; } }
    .date-card { width: 240px; }
    .time-card { min-width: 210px; }
    .head {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
      gap: 6px 8px; margin-bottom: 9px;
    }
    .title { font-weight: 650; font-size: 13.5px; white-space: nowrap; }
    .badge {
      font-size: 13px; font-weight: 700; padding: 3px 10px; border-radius: 999px;
      background: var(--soft); color: var(--accent); white-space: nowrap; letter-spacing: -.1px;
    }
    .badge.past { background: var(--line); color: var(--muted); }
    .badge.now { background: var(--accent); color: var(--accent-fg); }
    .grid { display: grid; grid-template-columns: repeat(7, 1fr); row-gap: 2px; text-align: center; }
    .wd { font-size: 10px; color: var(--muted); font-weight: 600; padding: 0 0 3px; }
    .day {
      width: 26px; height: 26px; margin: 0 auto; box-sizing: border-box;
      display: flex; align-items: center; justify-content: center;
      border-radius: 50%; font-size: 11.5px; font-variant-numeric: tabular-nums;
      border: 1.5px solid transparent;
    }
    .day.we { color: var(--we); }
    .day.out { opacity: .35; }
    .day.today { border-color: var(--accent); font-weight: 650; }
    .day.sel { background: var(--accent); color: var(--accent-fg); font-weight: 700; opacity: 1; }
    .day.sel.today { border-color: var(--bg); box-shadow: 0 0 0 1.5px var(--accent); }
    .foot { margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--line); }
    .seg { display: flex; justify-content: center; align-items: center; padding: 2px 0; }
    .seg svg { display: block; overflow: visible; }
    .seg .on { fill: var(--accent); }
    .seg .off { fill: var(--accent); opacity: .1; }
  `;

  // ---------------------------------------------------------------- yardımcılar
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  const pad = n => String(n).padStart(2, '0');
  const fmtTime = (h, m, s) => `${pad(h)}:${pad(m)}` + (s != null ? `:${pad(s)}` : '');

  function pageLang() {
    return (document.documentElement.getAttribute('lang') || navigator.language || '').toLowerCase();
  }

  // Panel dili: kullanıcı ayarı (auto | en | tr). "auto" = tarayıcı arayüz dili.
  // Ayrıştırma her zaman iki dili de tanır; bu yalnızca panelin yazılarını belirler.
  const ext = typeof chrome !== 'undefined' ? chrome : null;
  let langPref = 'auto';
  try {
    ext.storage.sync.get({ lang: 'auto' }, v => { if (v && v.lang) langPref = v.lang; });
    ext.storage.onChanged.addListener(changes => {
      if (changes.lang) langPref = changes.lang.newValue || 'auto';
    });
  } catch (_) { /* eklenti bağlamı dışında (ör. test sayfası) */ }

  function systemLang() {
    let l = '';
    try { l = ext.i18n.getUILanguage(); } catch (_) { /* yok */ }
    return (l || navigator.language || 'en').toLowerCase().startsWith('tr') ? 'tr' : 'en';
  }

  function panelLang() {
    return langPref === 'en' || langPref === 'tr' ? langPref : systemLang();
  }

  function fmtDays(L, n) {
    if (n === 0) return L.today;
    if (n === 1) return L.tomorrow;
    if (n === -1) return L.yesterday;
    return n > 0 ? L.daysAfter(n) : L.daysBefore(-n);
  }

  function fmtDuration(L, ms) {
    let mins = Math.round(Math.abs(ms) / 60000);
    if (mins === 0) return L.now;
    const d = Math.floor(mins / 1440); mins -= d * 1440;
    const h = Math.floor(mins / 60);
    const m = mins - h * 60;
    const parts = [];
    if (d) parts.push(L.u.d(d));
    if (h) parts.push(L.u.h(h));
    if (m && !d) parts.push(L.u.m(m));
    if (!parts.length) parts.push(L.u.d(d));
    const x = parts.join(' ');
    return ms < 0 ? L.before(x) : L.after(x);
  }

  function setBadge(badge, text, kind) {
    badge.textContent = text;
    if (kind) badge.classList.add(kind);
  }

  // 7 segmentli dijital saat göstergesi
  const SEGMENTS = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];
  function sevenSeg(text, height) {
    const NS = 'http://www.w3.org/2000/svg';
    const W = 20, H = 36, T = 4.2, G = 0.9, STEP = W + 6, COLON = 9;
    const hSeg = (x1, x2, y) =>
      `${x1},${y} ${x1 + T / 2},${y - T / 2} ${x2 - T / 2},${y - T / 2} ${x2},${y} ${x2 - T / 2},${y + T / 2} ${x1 + T / 2},${y + T / 2}`;
    const vSeg = (x, y1, y2) =>
      `${x},${y1} ${x + T / 2},${y1 + T / 2} ${x + T / 2},${y2 - T / 2} ${x},${y2} ${x - T / 2},${y2 - T / 2} ${x - T / 2},${y1 + T / 2}`;
    const L = T / 2, R = W - T / 2, M = H / 2;
    const geo = {
      a: hSeg(L + G, R - G, T / 2), g: hSeg(L + G, R - G, M), d: hSeg(L + G, R - G, H - T / 2),
      f: vSeg(L, T / 2 + G, M - G), b: vSeg(R, T / 2 + G, M - G),
      e: vSeg(L, M + G, H - T / 2 - G), c: vSeg(R, M + G, H - T / 2 - G)
    };
    const svg = document.createElementNS(NS, 'svg');
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('transform', 'skewX(-6)');
    svg.appendChild(g);
    const add = (tag, attrs, cls) => {
      const n = document.createElementNS(NS, tag);
      for (const k in attrs) n.setAttribute(k, attrs[k]);
      n.setAttribute('class', cls);
      g.appendChild(n);
    };
    let x = 0;
    for (const ch of text) {
      if (ch === ':') {
        add('rect', { x: x + 1.5, y: H * 0.3 - 2.2, width: 4.4, height: 4.4, rx: 1 }, 'on');
        add('rect', { x: x + 1.5, y: H * 0.7 - 2.2, width: 4.4, height: 4.4, rx: 1 }, 'on');
        x += COLON;
        continue;
      }
      const on = SEGMENTS[+ch] || '';
      for (const k of 'abcdefg') {
        add('polygon', { points: geo[k], transform: `translate(${x},0)` }, on.includes(k) ? 'on' : 'off');
      }
      x += STEP;
    }
    const w = x - 6 + 4; // son rakamdan sonraki boşluk yok, eğim payı
    svg.setAttribute('viewBox', `-2 0 ${w} ${H}`);
    svg.setAttribute('height', height);
    svg.setAttribute('width', (height * w / H).toFixed(1));
    const box = el('div', 'seg');
    box.appendChild(svg);
    return box;
  }

  // Ay takvimi
  function calendarGrid(L, y, m, d, now) {
    const grid = el('div', 'grid');
    for (let i = 0; i < 7; i++) grid.appendChild(el('span', 'wd', L.wdShort[(L.weekStart + i) % 7]));
    const lead = (new Date(y, m, 1).getDay() - L.weekStart + 7) % 7;
    const dim = new Date(y, m + 1, 0).getDate();
    const cells = Math.ceil((lead + dim) / 7) * 7;
    const ty = now.getFullYear(), tm = now.getMonth(), td = now.getDate();
    for (let i = 0; i < cells; i++) {
      const dt = new Date(y, m, 1 - lead + i);
      const c = el('span', 'day', dt.getDate());
      const dow = dt.getDay();
      if (dow === 0 || dow === 6) c.classList.add('we');
      if (dt.getMonth() !== m) c.classList.add('out');
      if (dt.getFullYear() === ty && dt.getMonth() === tm && dt.getDate() === td) c.classList.add('today');
      if (dt.getMonth() === m && dt.getDate() === d) c.classList.add('sel');
      grid.appendChild(c);
    }
    return grid;
  }

  function buildCard(res) {
    const L = STR[panelLang()];
    const now = new Date();
    const card = el('div', 'card');
    const head = el('div', 'head');
    const badge = el('span', 'badge');
    card.appendChild(head);

    if (res.date) {
      const { y, m, d } = res.date;
      card.classList.add('date-card');
      head.append(el('span', 'title', `${L.months[m]} ${y}`), badge);
      card.appendChild(calendarGrid(L, y, m, d, now));

      if (res.time) {
        const { h, mi, s } = res.time;
        const foot = el('div', 'foot');
        foot.appendChild(sevenSeg(fmtTime(h, mi, s), 26));
        card.appendChild(foot);
        const diff = new Date(y, m, d, h, mi, s || 0) - now;
        setBadge(badge, fmtDuration(L, diff), Math.abs(diff) < 60000 ? 'now' : diff < 0 ? 'past' : null);
      } else {
        const n = Math.round((Date.UTC(y, m, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
        setBadge(badge, fmtDays(L, n), n === 0 ? 'now' : n < 0 ? 'past' : null);
      }
    } else {
      const { h, mi, s } = res.time;
      card.classList.add('time-card');
      head.append(el('span', 'title', L.today), badge);
      card.appendChild(sevenSeg(fmtTime(h, mi, s), 40));
      const diff = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, mi, s || 0) - now;
      setBadge(badge, fmtDuration(L, diff), Math.abs(diff) < 60000 ? 'now' : diff < 0 ? 'past' : null);
    }
    return card;
  }

  // ---------------------------------------------------------------- seçim
  const TEXT_INPUT = /^(text|search|url|tel|email|)$/i;

  function readSelection() {
    const ae = document.activeElement;
    if (ae && (ae.tagName === 'TEXTAREA' || (ae.tagName === 'INPUT' && TEXT_INPUT.test(ae.type || '')))) {
      try {
        const a = ae.selectionStart, b = ae.selectionEnd;
        if (a != null && b > a) return { text: ae.value.slice(a, b), rect: ae.getBoundingClientRect() };
      } catch (_) { /* bazı input türleri selectionStart desteklemez */ }
    }
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    const text = sel.toString();
    if (!text.trim()) return null;
    const range = sel.getRangeAt(0);
    let rect = range.getBoundingClientRect();
    if (!rect.width && !rect.height) {
      const rs = range.getClientRects();
      if (!rs.length) return null;
      rect = rs[0];
    }
    return { text, rect };
  }

  // ---------------------------------------------------------------- popup
  let host = null, shadow = null, visible = false;

  function ensureHost() {
    if (host && host.isConnected) return;
    host = document.createElement('datehover-popup');
    host.setAttribute('style', [
      'all: initial !important', 'position: fixed !important', 'left: 0 !important', 'top: 0 !important',
      'z-index: 2147483647 !important', 'pointer-events: none !important', 'display: none !important'
    ].join(';'));
    shadow = host.attachShadow({ mode: 'closed' });
    (document.documentElement || document.body).appendChild(host);
  }

  function show(res, rect) {
    ensureHost();
    shadow.textContent = '';
    const style = document.createElement('style');
    style.textContent = CSS;
    const card = buildCard(res);
    card.style.visibility = 'hidden';
    shadow.append(style, card);
    host.style.setProperty('display', 'block', 'important');

    const vw = document.documentElement.clientWidth || innerWidth;
    const vh = document.documentElement.clientHeight || innerHeight;
    const cw = card.offsetWidth, ch = card.offsetHeight, gap = 8, edge = 8;

    let left = rect.left + rect.width / 2 - cw / 2;
    left = Math.max(edge, Math.min(left, vw - cw - edge));
    let top = rect.bottom + gap;
    if (top + ch > vh - edge) {
      const above = rect.top - ch - gap;
      top = above >= edge ? above : Math.max(edge, vh - ch - edge);
    }
    host.style.setProperty('left', `${Math.round(left)}px`, 'important');
    host.style.setProperty('top', `${Math.round(top)}px`, 'important');
    card.style.visibility = '';
    visible = true;
  }

  function hide() {
    if (!visible) return;
    visible = false;
    if (host) {
      host.style.setProperty('display', 'none', 'important');
      shadow.textContent = '';
    }
  }

  function tryShow() {
    const sel = readSelection();
    if (!sel) return;
    const lang = pageLang();
    const res = Parser.parse(sel.text, { monthFirst: lang === 'en-us' || lang === 'en' && navigator.language === 'en-US' });
    if (res) show(res, sel.rect);
  }

  // ---------------------------------------------------------------- olaylar
  window.addEventListener('keydown', e => {
    if (e.key === 'Control') {
      if (e.repeat || e.altKey || e.shiftKey || e.metaKey) return; // AltGr vb. hariç
      tryShow();
    } else if (visible) {
      hide(); // Ctrl+C gibi kısayollarda pencere kapansın
    }
  }, true);

  window.addEventListener('keyup', e => { if (e.key === 'Control') hide(); }, true);
  window.addEventListener('blur', hide);
  window.addEventListener('mousedown', hide, true);
  window.addEventListener('wheel', hide, { capture: true, passive: true });
  window.addEventListener('resize', hide);
  window.addEventListener('scroll', hide, { capture: true, passive: true });
  document.addEventListener('visibilitychange', hide);
})();
