/* From Track to Truth course pages — shared script.
   Language toggle, course manifest + navigation, ROOT-style canvas plots, quiz engine,
   copy buttons and per-viewer progress (localStorage, convenience only). */
(function () {
  'use strict';
  var G = window.G4C = window.G4C || {};

  /* ---------------- storage (may throw or be empty: always optional) ---------------- */
  // Preserve in-page feedback when a browser blocks persistent storage.
  var memory = Object.create(null);
  G.load = function (k, fallback) {
    if (k in memory) return memory[k];
    try {
      var raw = localStorage.getItem('g4c.' + k);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (err) { return fallback; }
  };
  G.save = function (k, value) {
    try {
      localStorage.setItem('g4c.' + k, JSON.stringify(value));
      delete memory[k];
    } catch (err) { memory[k] = value; }
    // One successful write doesn't mean a failed quiz or checklist was saved.
    document.documentElement.classList.toggle('temporary-progress', Object.keys(memory).length > 0);
  };

  /* ---------------- course manifest ---------------- */
  G.stages = [
    { id: 1, en: 'See it', zh: '观测' },
    { id: 2, en: 'Measure it', zh: '度量' },
    { id: 3, en: 'Understand it', zh: '理解' },
    { id: 4, en: 'Build it', zh: '建造' },
    { id: 5, en: 'Trust it', zh: '信任' }
  ];
  G.weeks = [
    { n: 1,  stage: 1, file: 'week01.html', live: true,  en: 'A Monte Carlo primer', zh: '蒙特卡罗入门' },
    { n: 2,  stage: 1, file: 'week02.html', live: true,  en: 'Run, Event, Track, Step', zh: '运行、事件、径迹、步' },
    { n: 3,  stage: 1, file: 'week03.html', live: true,  en: 'Geometry, materials and steps', zh: '几何、材料与步' },
    { n: 4,  stage: 2, file: 'week04.html', live: true,  en: 'Energy loss and Bethe–Bloch', zh: '能量损失与 Bethe–Bloch 公式' },
    { n: 5,  stage: 2, file: 'week05.html', live: true,  en: 'From energy deposit to a hit', zh: '从能量沉积到击中' },
    { n: 6,  stage: 3, file: 'week06.html', live: true,  en: 'Physics lists and production cuts', zh: '物理列表与产生阈' },
    { n: 7,  stage: 3, file: 'week07.html', live: true,  en: 'Momentum from a magnetic field', zh: '用磁场测量动量' },
    { n: 8,  stage: 4, file: 'week08.html', live: true,  en: 'The full analysis chain', zh: '完整分析链' },
    { n: 9,  stage: 4, file: 'week09.html', live: true , en: 'musrSim and the t1 tree', zh: 'musrSim 与 t1 树' },
    { n: 10, stage: 4, file: 'week10.html', live: true , en: 'Transverse-field μSR capstone', zh: '横场 μSR 综合实验' },
    { n: 11, stage: 5, file: 'week11.html', live: true , en: 'Debug and validate', zh: '调试与验证' },
    { n: 12, stage: 5, file: 'week12.html', live: true , en: 'Proposal and defence', zh: '选题与答辩' }
  ];
  /* course support channels: fill these in for a cohort; the course home's FAQ shows them */
  G.support = G.support || { forum: '', officeHours: '', email: '' };
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  G.pad = pad;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  /* bilingual inline markup; strings are authored by us, so HTML inside them is allowed */
  G.bi = function (o) { return '<span lang="en">' + o.en + '</span><span lang="zh-Hans">' + o.zh + '</span>'; };

  /* ---------------- language ---------------- */
  var LANGS = ['en', 'zh', 'both'];
  function initialLang() {
    var s = G.load('lang', null);
    if (LANGS.indexOf(s) >= 0) return s;
    var n = (navigator.language || 'en').toLowerCase();
    return n.indexOf('zh') === 0 ? 'zh' : 'en';
  }
  // Capture authored English names once so switching back also works after a reload in Chinese.
  var localNames = Array.from(document.querySelectorAll('[data-label-zh]'), function (element) {
    return { element: element, en: element.getAttribute('aria-label'), zh: element.dataset.labelZh };
  });
  G.setLang = function (l) {
    if (LANGS.indexOf(l) < 0) l = 'en';
    if (G.lang !== l) window.dispatchEvent(new CustomEvent('g4c:beforelang'));
    document.documentElement.setAttribute('data-lang', l);
    document.documentElement.setAttribute('lang', l === 'zh' ? 'zh-Hans' : 'en');
    document.querySelectorAll('[data-setlang]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-setlang') === l)); });
    localNames.forEach(function (name) {
      name.element.setAttribute('aria-label', l === 'zh' ? name.zh : name.en);
    });
    G.save('lang', l);
    G.lang = l;
    window.dispatchEvent(new CustomEvent('g4c:lang', { detail: l }));
  };
  /* text for canvas labels, which cannot show both languages: English unless zh-only */
  G.t = function (en, zh) { return G.lang === 'zh' ? zh : en; };
  G.setLang(initialLang());

  var menu = document.querySelector('.lab-menu');
  if (menu) {
    menu.hidden = false;
    function closeMenu() { menu.setAttribute('aria-expanded', 'false'); }
    var compact = window.matchMedia('(max-width: 760px)');
    if (compact.addEventListener) compact.addEventListener('change', closeMenu);
    menu.addEventListener('click', function () {
      menu.setAttribute('aria-expanded', String(menu.getAttribute('aria-expanded') !== 'true'));
    });
    document.addEventListener('click', function (event) {
      if (!menu.contains(event.target)) closeMenu();
    });
    document.addEventListener('focusin', function (event) {
      if (!event.target.closest('.lab-menu, .lab-nav')) closeMenu();
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
        closeMenu();
        menu.focus();
      }
    });
  }
  // At larger text sizes the sticky navigation may wrap onto a second line.
  var topbar = document.querySelector('.tb-in');
  if (topbar) {
    var warning = document.createElement('div');
    warning.className = 'storage-notice';
    warning.setAttribute('role', 'status');
    warning.innerHTML = G.bi({
      en: 'New progress is lost on exit.',
      zh: '离开本页后，新进度将丢失。'
    });
    if (document.querySelector('.player')) {
      warning.innerHTML += '<a href="#main" class="checkpoint-link">' +
        G.bi({ en: 'Link to this spot', zh: '当前位置链接' }) + '</a>';
    }
    topbar.appendChild(warning);
  }
  if (topbar && 'ResizeObserver' in window) {
    new ResizeObserver(function () {
      document.documentElement.style.setProperty('--tb-h', topbar.offsetHeight + 'px');
    }).observe(topbar);
  }

  /* ---------------- canvas helpers ---------------- */
  G.css = function (name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); };
  G.size = function (c) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight;
    c.width = Math.max(1, Math.round(w * dpr)); c.height = Math.max(1, Math.round(h * dpr));
    var x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); return [x, w, h];
  };
  /* redraw hooks: theme, language and resize */
  var hooks = [];
  G.onRedraw = function (fn) { hooks.push(fn); };
  function redraw() { hooks.forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); }
  var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(redraw, 80); });
  window.addEventListener('g4c:lang', redraw);
  if (window.matchMedia) { var mq = window.matchMedia('(prefers-color-scheme: dark)'); if (mq.addEventListener) mq.addEventListener('change', redraw); }
  // Text zoom can change rem-sized plots without a window resize. Ignore
  // updates to unrelated root variables such as the sticky header height.
  function rootSize() { return parseFloat(getComputedStyle(document.documentElement).fontSize); }
  var lastRem = rootSize();
  new MutationObserver(function (records) {
    var rem = rootSize();
    if (rem !== lastRem || records.some(function (r) { return r.attributeName === 'data-theme'; })) {
      lastRem = rem;
      redraw();
    }
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'style', 'class'] });

  /* Share one localized readout between related plots. Announce settled results once,
     ignoring identical redraws from resizing, animation and theme changes. */
  G.plotSummary = function (labels) {
    var status = document.createElement('span');
    status.className = 'sr';
    status.id = Object.keys(labels)[0] + '-summary';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-atomic', 'true');
    document.getElementById('s-toy').appendChild(status);
    Object.keys(labels).forEach(function (id) {
      var plot = document.getElementById(id);
      var english = plot.getAttribute('aria-label');
      function name() { plot.setAttribute('aria-label', G.t(english, labels[id])); }
      plot.setAttribute('role', 'img');
      plot.setAttribute('aria-describedby', status.id);
      name();
      window.addEventListener('g4c:lang', name);
    });
    var timer;
    return function (message) {
      clearTimeout(timer);
      if (status.textContent === message) return;
      if (!status.textContent || !document.activeElement || document.activeElement.type !== 'range') {
        status.textContent = message;
        return;
      }
      timer = setTimeout(function () { status.textContent = message; }, 180);
    };
  };

  /* seeded RNG (mulberry32) so a page always reproduces the same "run" after Reset */
  G.rng = function (seed) {
    var a = seed >>> 0;
    var f = function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    f.gauss = function () { var u = 1 - f(), v = f(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    return f;
  };

  /* Count independent trials before deciding whether a symmetric error is useful.
     Use exact one-sided limits at the boundaries and invert binomial tails for
     sparse interior observations. Reflect around 1/2 to sum the smaller tail. */
  G.binomial = function (k, n) {
    var f = k / n, count = k.toLocaleString('en') + ' / ' + n.toLocaleString('en');
    var digits = Math.max(4, Math.floor(Math.log10(n)) + 3);
    var result = { count: count, fraction: f, sigma: null };
    if (k === 0 || k === n) {
      var tail = Math.log(0.05) / n;
      result.label = k ? G.t('95% lower limit', '95% 下限') : G.t('95% upper limit', '95% 上限');
      result.value = k ? '≥ ' + Math.exp(tail).toFixed(digits) : '≤ ' + (-Math.expm1(tail)).toFixed(digits);
    } else if (Math.min(k, n - k) < 10) {
      // Clopper–Pearson interval: Pr(X ≤ j) decreases as the success probability rises.
      function inverseCDF(j, probability) {
        var lo = 0, hi = 1;
        for (var i = 0; i < 54; i++) {
          var p = (lo + hi) / 2, term = Math.exp(n * Math.log1p(-p)), cdf = term;
          for (var m = 1; m <= j; m++) {
            term *= (n - m + 1) / m * p / (1 - p);
            cdf += term;
          }
          if (cdf > probability) lo = p;
          else hi = p;
        }
        return (lo + hi) / 2;
      }
      var small = Math.min(k, n - k);
      var lower = inverseCDF(small - 1, 0.975), upper = inverseCDF(small, 0.025);
      result.label = G.t('95% interval', '95% 置信区间');
      result.value = '[' + (k === small ? lower : 1 - upper).toFixed(digits) +
        ', ' + (k === small ? upper : 1 - lower).toFixed(digits) + ']';
    } else {
      result.sigma = Math.sqrt(f * (1 - f) / n);
      result.label = 'σ';
      result.value = result.sigma.toFixed(Math.max(4, -Math.floor(Math.log10(result.sigma)) + 1));
    }
    return result;
  };

  /* Canvas font strings follow the CSS stacks used by the surrounding lesson. */
  G.plotFonts = {
    readout: '10px ' + G.css('--mono'),
    tick: '11px ' + G.css('--mono'),
    get axisTick() {
      return Math.max(12, rootSize() * .75) + 'px ' + G.css('--mono');
    },
    label: '12px ' + G.css('--sans')
  };
  if (document.fonts) document.fonts.addEventListener('loadingdone', redraw);
  function niceStep(range, target) {
    var raw = range / target, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
    return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
  }
  G.niceStep = niceStep;
  function decimals(step) { return Math.max(0, -Math.floor(Math.log10(step) + 1e-9)); }

  // Keep the data rectangle clear of text. Axis titles and statistical
  // summaries reflow in HTML; only the measured tick labels stay on canvas.
  function plotText(canvas, yTitle, xTitle, keys, stats, name) {
    function sibling(side, cls) {
      var node = side === 'before' ? canvas.previousElementSibling : canvas.nextElementSibling;
      if (!node || !node.classList.contains(cls)) {
        node = document.createElement('div');
        node.className = cls;
        canvas[side](node);
      }
      return node;
    }
    var title = sibling('before', 'plot-y'), notes = sibling('after', 'plot-notes');
    if (title.textContent !== yTitle) title.textContent = yTitle;
    var signature = JSON.stringify([xTitle, keys, stats, name]);
    if (notes.plotSignature === signature) return;
    notes.plotSignature = signature;
    notes.replaceChildren();
    function add(text, cls) {
      var item = document.createElement('span');
      item.className = cls;
      item.textContent = text;
      notes.appendChild(item);
    }
    add(xTitle, 'plot-x');
    (keys || []).forEach(function (key) { add(key[0], 'plot-key ' + key[1]); });
    if (stats) {
      add(name, 'plot-name');
      stats.forEach(function (row) { add(row.join(' '), 'plot-value'); });
    }
  }
  // Hide both pixels and HTML statistics on failure. A future G.hist call
  // rebuilds the labels, so a stale spectrum cannot survive a failed read.
  G.showPlot = function (canvas, visible) {
    canvas.style.display = visible ? '' : 'none';
    if (visible) return;
    var title = canvas.previousElementSibling, notes = canvas.nextElementSibling;
    if (title && title.classList.contains('plot-y')) title.remove();
    if (notes && notes.classList.contains('plot-notes')) notes.remove();
    canvas.width = canvas.width;
  };

  // Domain and ticks are both expressed in decades for logarithmic axes.
  G.chart = function (c, o) {
    plotText(c, o.ylabel, o.xlabel, o.keys, o.stats, o.name);
    var r = G.size(c), x = r[0], w = r[1], h = r[2];
    if (!w) return null;
    x.font = G.plotFonts.axisTick;
    var size = parseFloat(x.font);
    function ticks(lo, hi, log, target, format) {
      var step = log ? 1 : niceStep(hi - lo, target);
      var result = [];
      for (var i = Math.ceil(lo / step - 1e-9); i <= Math.floor(hi / step + 1e-9); i++) {
        var v = i * step, label = format ? format(v) : log ? '10' + sup(i) : v.toFixed(decimals(step));
        result.push({ value: v, label: label, width: x.measureText(label).width });
      }
      return result;
    }
    var yt = ticks(o.ylo, o.yhi, o.logY, 5, o.yFormat);
    var L = Math.ceil(Math.max.apply(null, yt.map(function (t) { return t.width; }))) + 9;
    var R = w - 6, T = Math.ceil(size * .75) + 2, B = h - Math.ceil(size * 1.8) - 2;
    var xt = ticks(o.xlo, o.xhi, o.logX, Math.max(3, Math.floor((R - L) / (4 * size))));
    // Reserve room at the high end for the label of the final tick.
    var last = xt[xt.length - 1];
    if (last && last.value >= o.xhi - 1e-9) R = Math.min(R, w - Math.ceil(last.width / 2) - 2);
    function X(v) { return L + (v - o.xlo) / (o.xhi - o.xlo) * (R - L); }
    function Y(v) { return B - (v - o.ylo) / (o.yhi - o.ylo) * (B - T); }
    x.fillStyle = G.css('--panel'); x.fillRect(0, 0, w, h);
    function axes() {
      x.save();
      x.strokeStyle = G.css('--frame'); x.lineWidth = 1;
      x.strokeRect(L + .5, T + .5, R - L - 1, B - T);
      x.fillStyle = G.css('--muted'); x.font = G.plotFonts.axisTick;
      x.textBaseline = 'middle'; x.textAlign = 'right';
      // Preserve the familiar minor ticks when there is room for a decade.
      function minor(lo, hi, project, vertical) {
        if (Math.abs(project(lo + 1) - project(lo)) < 50) return;
        x.beginPath();
        for (var k = Math.floor(lo); k < hi; k++) {
          for (var m = 2; m < 10; m++) {
            var v = k + Math.log10(m), pos = project(v);
            if (v <= lo || v >= hi) continue;
            if (vertical) { x.moveTo(L, pos); x.lineTo(L + 3, pos); }
            else { x.moveTo(pos, B); x.lineTo(pos, B - 3); }
          }
        }
        x.stroke();
      }
      if (o.logX) minor(o.xlo, o.xhi, X, false);
      if (o.logY) minor(o.ylo, o.yhi, Y, true);
      var lastY = Infinity, right = -Infinity;
      yt.forEach(function (t) {
        var y = Y(t.value);
        x.beginPath(); x.moveTo(L, y); x.lineTo(L + 6, y); x.stroke();
        if (lastY - y < size * 1.4) return;
        x.fillText(t.label, L - 6, y); lastY = y;
      });
      x.textAlign = 'center';
      var end = last ? Math.min(w - last.width / 2 - 2, X(last.value)) - last.width / 2 : w;
      xt.forEach(function (t) {
        var tx = X(t.value), half = t.width / 2;
        x.beginPath(); x.moveTo(tx, B); x.lineTo(tx, B - 7); x.stroke();
        var centre = Math.min(w - half - 2, Math.max(half + 2, tx));
        if (centre - half < right + 6) return;
        if (t !== last && t !== xt[0] && centre + half + 6 > end) return;
        x.fillText(t.label, centre, B + size * 1.12); right = centre + half;
      });
      x.restore();
    }
    return {x: x, X: X, Y: Y, L: L, R: R, T: T, B: B, axes: axes};
  };

  /* ROOT-style 1D histogram (step line, inward ticks, statistics below).
     o: {bins:[], lo, hi, xlabel, ylabel, name, stats:[[k,v]...], curve: fn(xc)->expected count, curveLabel} */
  G.hist = function (c, o) {
    var nb = o.bins.length, col = G.css('--hist'), neu = G.css('--neu');
    var max = Math.max(1, Math.max.apply(null, o.bins));
    if (o.curve) for (var q = 0; q < nb; q++) max = Math.max(max, o.curve(o.lo + (q + 0.5) * (o.hi - o.lo) / nb));
    max *= 1.18;
    var f = G.chart(c, {xlo: o.lo, xhi: o.hi, ylo: 0, yhi: max,
      xlabel: o.xlabel, ylabel: o.ylabel, name: o.name, stats: o.stats,
      keys: o.curve && o.curveLabel ? [[o.curveLabel, 'model']] : []});
    if (!f) return;
    var x = f.x, L = f.L, R = f.R, B = f.B, T = f.T;
    var bw = (R - L) / nb;
    x.lineWidth = 1.4; x.strokeStyle = col; x.fillStyle = col + '22';
    x.beginPath(); x.moveTo(L, B);
    for (var i = 0; i < nb; i++) { var y = B - o.bins[i] / max * (B - T); x.lineTo(L + i * bw, y); x.lineTo(L + (i + 1) * bw, y); }
    x.lineTo(R, B); x.closePath(); x.fill(); x.stroke();
    if (o.curve) {
      x.save(); x.strokeStyle = neu; x.setLineDash([5, 4]); x.lineWidth = 1.4; x.beginPath();
      for (var p = 0; p <= 120; p++) { var xv = o.lo + p / 120 * (o.hi - o.lo), yv = B - o.curve(xv) / max * (B - T); if (p) x.lineTo(L + p / 120 * (R - L), yv); else x.moveTo(L, yv); }
      x.stroke(); x.restore();
    }
    f.axes();
  };

  /* ROOT TGraph-style log–log plot: points + optional theory line.
     o: {xlo, xhi, ylo, yhi, pts:[[x,y]], line: fn(x)->y, xlabel, ylabel, lineLabel} */
  G.loglog = function (c, o) {
    var col = G.css('--neg'), neu = G.css('--neu'), fg = G.css('--fg');
    var f = G.chart(c, {xlo: Math.log10(o.xlo), xhi: Math.log10(o.xhi), logX: true,
      ylo: Math.log10(o.ylo), yhi: Math.log10(o.yhi), logY: true,
      xlabel: o.xlabel, ylabel: o.ylabel, keys: o.lineLabel ? [[o.lineLabel, 'model']] : []});
    if (!f) return;
    var x = f.x, L = f.L, R = f.R, B = f.B, T = f.T;
    function X(v) { return f.X(Math.log10(v)); }
    function Y(v) { return f.Y(Math.log10(v)); }
    x.save(); x.beginPath(); x.rect(L, T, R - L, B - T); x.clip();
    if (o.line) {
      x.strokeStyle = neu; x.setLineDash([5, 4]); x.lineWidth = 1.4; x.beginPath();
      var start = Math.max(o.xlo, o.lineLo || o.xlo);
      for (var p = 0; p <= 60; p++) { var xv = start * Math.pow(o.xhi / start, p / 60), yv = o.line(xv); if (p) x.lineTo(X(xv), Y(yv)); else x.moveTo(X(xv), Y(yv)); }
      x.stroke(); x.setLineDash([]);
    }
    o.pts.forEach(function (pt, i) {
      var px = X(pt[0]), py = Y(pt[1]);
      if (pt[2]) { x.strokeStyle = col; x.lineWidth = 1; x.beginPath(); x.moveTo(px, Y(Math.max(o.ylo, pt[1] - pt[2]))); x.lineTo(px, Y(pt[1] + pt[2])); x.stroke(); }
      x.fillStyle = i === o.pts.length - 1 ? col : fg; x.beginPath(); x.arc(px, py, i === o.pts.length - 1 ? 4 : 3, 0, 2 * Math.PI); x.fill();
    });
    x.restore();
    f.axes();
    return {x: x, X: X, Y: Y};
  };
  function sup(e) { var m = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' }; return String(e).split('').map(function (ch) { return m[ch]; }).join(''); }

  /* ---------------- quiz engine ----------------
     qs: [{prompt:{en,zh}, opts:[{en,zh}], a: index, why:{en,zh}}] */
  G.quiz = function (root, key, qs) {
    // Separate question keys keep simultaneous answers from overwriting one another.
    // A single write starts a fresh attempt, including the starting answers for Undo.
    // The original R8 map is a starting point until the first reset.
    var name = 'quiz.' + key, saved = {}, attempt, controls = [];
    function questionKey(id, i) { return name + '.' + id + '.' + i; }
    function refresh() {
      var start = G.load(name + '.attempt', null);
      var id = start ? start.id : 'initial';
      var base = (start ? start.answers : G.load(name, {})) || {};
      var answers = {}, changed = id !== attempt;
      qs.forEach(function (q, i) {
        // Null explicitly clears an answer on retry, even if the starting map had one.
        var pick = G.load(questionKey(id, i), base[i]);
        if (Number.isInteger(pick) && pick >= 0 && pick < q.opts.length) answers[i] = pick;
        if (saved[i] !== answers[i]) changed = true;
      });
      if (!changed) return;
      var undo = root.querySelector('.q-undo');
      if (undo) undo.remove();
      var previous = saved;
      saved = answers;
      attempt = id;
      controls.forEach(function (control, i) {
        if (previous[i] === saved[i]) return; // Keep the other questions and focus intact.
        clear(control.ops, control.fb);
        if (saved[i] !== undefined) show(i, control.ops, control.fb);
      });
      tally();
    }
    function choose(i, value) {
      var id = attempt, before = saved[i];
      refresh(); // A background tab may still have storage events queued.
      if (id !== attempt || before !== saved[i]) return false;
      G.save(questionKey(id, i), value);
      refresh();
      return true;
    }
    function restart(answers) {
      var old = attempt;
      G.save(name + '.attempt', { id: Date.now() + '-' + Math.random(), answers: answers });
      refresh();
      if (name + '.attempt' in memory) return; // Preserve persisted answers after a quota error.
      qs.forEach(function (_, i) {
        var k = questionKey(old, i);
        delete memory[k];
        try { localStorage.removeItem('g4c.' + k); } catch (err) { /* storage disabled */ }
      });
    }
    /* options are shown in a fixed shuffled order per question (seeded by page and question),
       so the right answer is not always in the same place; answers are stored by original index */
    var h = 2166136261; key.split('').forEach(function (c) { h = Math.imul(h ^ c.charCodeAt(0), 16777619); });
    var r = G.rng(h >>> 0);
    function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    /* spread the correct answers evenly over the letters, then shuffle the distractors around them */
    var off = (h >>> 0) % 4, slots = shuffle(qs.map(function (_, i) { return (i + off) % 4; }));
    qs.forEach(function (q, qi) {
      var n = q.opts.length, target = slots[qi] % n;
      var rest = shuffle(q.opts.map(function (_, i) { return i; }).filter(function (i) { return i !== q.a; }));
      rest.splice(target, 0, q.a);
      q.order = rest;
    });
    var scoreEl = document.createElement('div'); scoreEl.className = 'score';
    function resumeQuestion(ops) {
      ops.firstElementChild.focus();
      ops.closest('.q').scrollIntoView({ block: 'nearest' });
    }
    function render() {
      root.innerHTML = '';
      var box = document.createElement('div'); box.className = 'quiz';
      qs.forEach(function (q, qi) {
        var d = document.createElement('div'); d.className = 'q';
        d.innerHTML = '<p class="q-head">Q' + (qi + 1) + ' / ' + qs.length + '</p><p class="q-prompt">' + G.bi(q.prompt) + '</p>';
        var ops = document.createElement('div'); ops.className = 'q-opts'; ops.setAttribute('role', 'group');
        var prompt = d.querySelector('.q-prompt');
        prompt.id = 'prompt-' + key + '-' + qi;
        ops.setAttribute('aria-labelledby', prompt.id);
        var fb = document.createElement('div');
        fb.className = 'q-fb';
        fb.tabIndex = -1;
        q.order.forEach(function (oi, pos) {
          var op = q.opts[oi];
          var b = document.createElement('button'); b.type = 'button'; b.id = 'q-' + key + '-' + qi + '-' + oi;
          var answer = op.en === op.zh ? '<span>' + op.en + '</span>' : G.bi(op);
          b.innerHTML = '<span class="o">' + 'abcdef'[pos] + '</span>' + answer;
          b.addEventListener('click', function () {
            if (choose(qi, oi)) fb.focus();
          });
          ops.appendChild(b);
        });
        d.appendChild(ops); d.appendChild(fb); box.appendChild(d);
        controls.push({ ops: ops, fb: fb });
      });
      root.appendChild(box); root.appendChild(scoreEl); refresh();
    }
    function clear(ops, fb) {
      Array.prototype.forEach.call(ops.children, function (option) {
        option.disabled = false;
        option.classList.remove('right', 'wrong');
        option.removeAttribute('aria-pressed');
        var result = option.querySelector('.q-result');
        if (result) result.remove();
      });
      fb.replaceChildren();
      var retry = fb.parentNode.querySelector('.q-retry');
      if (retry) retry.remove();
    }
    function show(qi, ops, fb) {
      var q = qs[qi], pick = saved[qi], ok = pick === q.a;
      Array.prototype.forEach.call(ops.children, function (b, pos) {
        var oi = q.order[pos];
        b.disabled = true; b.classList.toggle('right', oi === q.a); b.classList.toggle('wrong', oi === pick && !ok);
        b.setAttribute('aria-pressed', String(oi === pick));
        if (oi === q.a || oi === pick) {
          var label = oi === q.a ? { en: 'Correct answer', zh: '正确答案' } : { en: 'Your answer', zh: '你的答案' };
          b.insertAdjacentHTML('beforeend', '<span class="q-result">' + G.bi(label) + '</span>');
        }
      });
      fb.innerHTML = '<b class="' + (ok ? 'right' : 'wrong') + '">' + (ok ? G.bi({ en: 'Correct.', zh: '正确。' }) : G.bi({ en: 'Not quite. The answer is (' + 'abcdef'[q.order.indexOf(q.a)] + ').', zh: '不对。正确答案是 (' + 'abcdef'[q.order.indexOf(q.a)] + ')。' })) + '</b>' +
        '<p lang="en">' + q.why.en + '</p><p lang="zh-Hans">' + q.why.zh + '</p>';
      var retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'btn q-retry';
      retry.innerHTML = G.bi({ en: 'Retry question ' + (qi + 1), zh: '重新作答第 ' + (qi + 1) + ' 题' });
      retry.addEventListener('click', function () {
        if (choose(qi, null)) resumeQuestion(ops);
      });
      fb.after(retry);
    }
    function tally() {
      var n = 0, right = 0;
      qs.forEach(function (q, i) { if (saved[i] !== undefined) { n++; if (saved[i] === q.a) right++; } });
      // Keep existing progress readers and older course versions compatible.
      G.save(name, saved);
      G.save('quizsum.' + key, [right, n, qs.length]);
      window.dispatchEvent(new CustomEvent('g4c:quiz', { detail: { key: key, right: right, n: n, total: qs.length } }));
      scoreEl.innerHTML = '<span>' + G.bi({ en: 'Answered <b>' + n + '/' + qs.length + '</b> · correct <b>' + right + '</b>', zh: '已答 <b>' + n + '/' + qs.length + '</b> · 答对 <b>' + right + '</b>' }) + '</span>';
      var rb = document.createElement('button'); rb.type = 'button'; rb.className = 'btn'; rb.id = 'quiz-reset-' + key;
      rb.innerHTML = G.bi({ en: 'Try again (all questions)', zh: '重新作答全部题目' });
      rb.disabled = !n;
      rb.addEventListener('click', function () {
        refresh();
        if (!rb.isConnected) return; // The reset control referred to an older score.
        var previous = saved;
        restart({});
        var undo = document.createElement('button');
        undo.type = 'button';
        undo.className = 'btn q-undo';
        undo.innerHTML = G.bi({ en: 'Undo reset · Restore ' + n + '/' + qs.length, zh: '撤销重置 · 恢复 ' + n + '/' + qs.length });
        undo.addEventListener('click', function () {
          refresh();
          if (!undo.isConnected) return;
          restart(previous);
          scoreEl.querySelector('button').focus();
        });
        root.prepend(undo);
        undo.focus();
        undo.scrollIntoView({ block: 'start' });
      });
      scoreEl.appendChild(rb);
    }
    render();
    window.addEventListener('storage', function (event) {
      if (event.key === null || event.key.indexOf('g4c.' + name + '.') === 0) refresh();
    });
    window.addEventListener('pageshow', refresh);
  };

  /* Give repeated copy controls a file or step name, including in Chinese. */
  function nameCopyButtons() {
    document.querySelectorAll('.copy').forEach(function (button) {
      var box = button.closest('.file, .code, details');
      var title = box && box.querySelector('summary b, .code-head b');
      var step = button.closest('li'), lang = G.t('en', 'zh-Hans');
      var label = title && (title.querySelector('[lang="' + lang + '"]') || title);
      var name = label ? label.textContent.trim() : G.t('code', '代码');
      if (name === 'terminal' || name === 'Terminal' || name === '终端') name = G.t('terminal commands', '终端命令');
      var heading = step && step.querySelector('.step-head h3 [lang="' + lang + '"]');
      button.textContent = G.t('Copy', '复制');
      button.setAttribute('aria-label', G.t('Copy ', '复制') + name + (heading ? ' · ' + heading.textContent : ''));
    });
  }
  nameCopyButtons();
  window.addEventListener('g4c:lang', nameCopyButtons);

  var copyAttempt = 0;
  var copyStatus = document.createElement('span');
  copyStatus.className = 'sr';
  copyStatus.setAttribute('role', 'status');
  document.body.appendChild(copyStatus);
  document.addEventListener('click', function (e) {
    var button = e.target.closest('.copy');
    if (!button) return;
    e.preventDefault();
    var pre = document.getElementById(button.dataset.copy);
    if (!pre) return;
    var attempt = ++copyAttempt;
    var text = pre.textContent;
    var oldHint = document.querySelector('.copy-hint');
    if (oldHint) oldHint.remove();
    copyStatus.textContent = '';
    clearTimeout(button.copyTimer);
    button.textContent = G.t('Copy', '复制');
    function copied() {
      if (attempt !== copyAttempt) return;
      button.textContent = G.t('Copied', '已复制');
      copyStatus.textContent = button.textContent;
      button.copyTimer = setTimeout(function () { button.textContent = G.t('Copy', '复制'); }, 1800);
    }
    function selectCode() {
      if (attempt !== copyAttempt) return;
      var details = pre.closest('details');
      if (details) details.open = true;
      var selection = window.getSelection();
      if (selection) {
        var range = document.createRange();
        range.selectNodeContents(pre);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      var hint = document.createElement('p');
      hint.className = 'copy-hint';
      if (text.trim()) {
        var shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘C' : 'Ctrl+C';
        var onTouch = window.matchMedia('(pointer: coarse)').matches;
        var selected = selection && selection.toString() === text;
        var instruction = selected && !onTouch
          ? { en: 'Press ' + shortcut + ' to copy the selection.', zh: '按 ' + shortcut + ' 复制选中的代码。' }
          : { en: 'Select the code and choose Copy.', zh: '选中代码后选择“复制”。' };
        hint.innerHTML = G.bi(instruction);
        var save = document.createElement('a');
        save.download = pre.dataset.src ? pre.dataset.src.split('/').pop() : pre.id + '.txt';
        save.href = 'data:text/plain;charset=utf-8,' + encodeURIComponent(text);
        save.innerHTML = G.bi({ en: 'Save file', zh: '保存文件' });
        hint.appendChild(save);
      } else {
        hint.innerHTML = G.bi({ en: 'This code block is empty.', zh: '此代码块为空。' });
      }
      pre.before(hint);
      copyStatus.textContent = hint.innerText;
    }
    try {
      if (!text.trim() || !navigator.clipboard) return selectCode();
      navigator.clipboard.writeText(text).then(copied, selectCode);
    } catch (error) {
      selectCode();
    }
  });
  /* language buttons */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-setlang]'); if (b) G.setLang(b.getAttribute('data-setlang'));
  });
  document.querySelectorAll('[data-setlang]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-setlang') === G.lang)); });

  // The player and syllabus use the same definitions for tracks, checks and completion.
  var routes = ['s-conda', 's-container', 's-wsl'];
  G.track = function () { return G.load('track', 'physics') === 'muography' ? 'muography' : 'physics'; };
  G.optionalWeek = function (week) {
    return G.track() === 'muography' && (week === 9 || week === 10);
  };
  G.preferredRoute = function () {
    var saved = G.load('route', '');
    if (routes.includes(saved)) return saved;
    var old = G.load('progress.setup', {});
    var route = old['w00-c1'] || old['w00-c2'] ? 's-wsl' : 's-conda';
    G.save('route', route);
    return route;
  };
  // The setup page owns its displayed route. A second tab can change the
  // default for future visits without relabelling tests already in progress.
  var displayedRoute = document.getElementById('route-status') && G.preferredRoute();
  G.route = function () { return displayedRoute || G.preferredRoute(); };
  G.chooseRoute = function (value) {
    if (!routes.includes(value)) return;
    displayedRoute = value;
    G.save('route', value);
  };
  G.required = function (key, id) {
    if (key === 'setup') return id === G.route() || id === 's-check';
    if (key === 'w12' && id === 's-mustart') return G.load('starter', false);
    return true;
  };
  G.plan = function (key, items) {
    var required = items.filter(function (item) { return G.required(key, item.id); });
    var minutes = required.reduce(function (sum, item) { return sum + item.min; }, 0);
    return { items: required, minutes: minutes };
  };

  // Shared verification commands must be checked in each installed environment.
  function checkKey(id) {
    return id === 'w00-k1' || id === 'w00-k2' ? G.route() + '.' + id : id;
  }
  function steps(key) {
    var state = G.load('progress.' + key, {});
    if (key === 'setup') {
      ['w00-k1', 'w00-k2'].forEach(function (id) {
        if (id in state) {
          if (!(checkKey(id) in state)) state[checkKey(id)] = state[id];
          delete state[id];
          G.save('progress.setup', state);
        }
        // Per-check keys prevent simultaneous read/modify/write cycles in
        // different tabs from overwriting each other's verified checks.
        routes.forEach(function (route) {
          var name = route + '.' + id;
          var value = G.load('verified.' + name, null);
          if (typeof value === 'boolean') state[name] = value;
        });
      });
    }
    return state;
  }
  G.activityState = function (key, items) {
    // Older versions also stored automatic completions in done.*. For an
    // interactive item the saved checks or answers always take precedence.
    var manual = G.load('done.' + key, {});
    var answers = G.load('quizsum.' + key, [0, 0, 0]);
    var saved = steps(key);
    var result = {};
    items.forEach(function (item) {
      if (item.type === 'quiz') {
        result[item.id] = { n: answers[1], total: answers[2], done: answers[2] > 0 && answers[1] === answers[2] };
      } else if (item.checks && item.checks.length) {
        var n = item.checks.filter(function (id) { return saved[checkKey(id)]; }).length;
        result[item.id] = { n: n, total: item.checks.length, done: n === item.checks.length };
      } else {
        result[item.id] = { manual: true, done: !!manual[item.id] };
      }
    });
    return result;
  };
  // Home and lesson pages must agree on the first unfinished required step.
  // Keep optional steps in the displayed numbering even when skipped.
  G.nextStep = function (key, items, states) {
    var saved = steps(key);
    for (var item of items) {
      var status = states[item.id];
      if (key !== 'setup' && item.type !== 'lab') continue;
      if (!status.n || status.done || !G.required(key, item.id)) continue;
      var ordered = item.steps || item.checks;
      var i = ordered.findIndex(function (id) {
        return item.checks.includes(id) && !saved[checkKey(id)];
      });
      if (i !== -1) return { id: ordered[i], number: i + 1, item: item.id };
    }
  };
  G.progress = function (key) {
    var boxes = document.querySelectorAll('input[data-progress], #s-review input[type=checkbox]');
    function restore() {
      var saved = steps(key);
      boxes.forEach(function (box) {
        box.checked = !!saved[checkKey(box.id)];
        var row = box.closest('li');
        if (row) row.classList.toggle('is-done', box.checked);
      });
    }
    boxes.forEach(function (box) {
      box.addEventListener('change', function () {
        var state = steps(key);
        var name = checkKey(box.id);
        if (name !== box.id) G.save('verified.' + name, box.checked);
        state[name] = box.checked;
        G.save('progress.' + key, state);
        restore();
        window.dispatchEvent(new CustomEvent('g4c:steps', { detail: box.id }));
      });
    });
    restore();
    window.addEventListener('g4c:plan', restore);
    if (key === 'setup') window.addEventListener('storage', function (event) {
      if (event.key && event.key !== 'g4c.progress.setup' && !event.key.startsWith('g4c.verified.')) return;
      restore();
      window.dispatchEvent(new CustomEvent('g4c:steps'));
    });
    window.addEventListener('pageshow', restore);
  };

  /* ---------------- pager + course index ---------------- */
  function stageOf(w) { return G.stages[w.stage - 1]; }
  G.pager = function (el, n) {
    var i = n - 1, prev = G.weeks[i - 1], next = G.weeks[i + 1];
    if (G.optionalWeek(9)) {
      if (n === 11) prev = G.weeks[7];
      if (n === 8 || n === 9) next = G.weeks[10];
    }
    function cell(w, cls, fallback) {
      if (!w) return '<a class="' + cls + '" href="' + fallback.href + '"><small>' + G.bi(fallback.small) + '</small><strong>' + G.bi(fallback.title) + '</strong></a>';
      var small = { en: (cls === 'prev' ? '← ' : '') + 'Week ' + pad(w.n) + (cls === 'next' ? ' →' : ''), zh: (cls === 'prev' ? '← ' : '') + '第 ' + pad(w.n) + ' 周' + (cls === 'next' ? ' →' : '') };
      if (!w.live) { small = { en: small.en + ' · in preparation', zh: small.zh + ' · 准备中' }; return '<span class="' + cls + ' off" aria-disabled="true"><small>' + G.bi(small) + '</small><strong>' + G.bi(w) + '</strong></span>'; }
      return '<a class="' + cls + '" href="' + w.file + '"><small>' + G.bi(small) + '</small><strong>' + G.bi(w) + '</strong></a>';
    }
    var idx = { href: 'index.html', small: { en: '← Course index', zh: '← 课程目录' }, title: { en: 'All 12 weeks', zh: '全部 12 周' } };
    el.innerHTML = cell(prev, 'prev', idx) + cell(next, 'next', idx);
  };
  G.weekList = function (el) {
    var html = '', last = 0;
    G.weeks.forEach(function (w) {
      if (w.stage !== last) { var s = stageOf(w); html += '<div class="wk-stage"><b>' + s.id + ' · ' + s.en + '</b> ' + s.zh + '</div>'; last = w.stage; }
      var prog = G.load('progress.w' + pad(w.n) + '.count', null);
      var st = w.live ? (prog && prog[0] ? G.bi({ en: prog[0] + '/' + prog[1] + ' steps', zh: prog[0] + '/' + prog[1] + ' 步' }) : G.bi({ en: 'open', zh: '已开放' })) : G.bi({ en: 'in preparation', zh: '准备中' });
      var inner = '<span class="num">W' + pad(w.n) + '</span><span class="t">' + G.bi(w) + '</span><span class="st' + (w.live ? ' live' : '') + '">' + st + '</span>';
      html += w.live ? '<a class="wk-row" href="' + w.file + '">' + inner + '</a>' : '<div class="wk-row">' + inner + '</div>';
    });
    el.innerHTML = html;
  };
})();

/* ======================================================================
   Learning player: item navigator, scroll spy, phone drawer, "mark as
   complete", next-item links, week progress and the completion card.
   Progress lives in this browser only (localStorage, all access guarded).
   ====================================================================== */
(function () {
  'use strict';
  var G = window.G4C; if (!G) return;
  var d = document;
  function q(s, r) { return (r || d).querySelector(s); }
  function qa(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }
  function icon(n) { return '<svg class="ic" aria-hidden="true" focusable="false"><use href="#i-' + n + '"/></svg>'; }
  G.icon = icon;
  /* Restrict the active overlay to its own controls, even when a form switches views. */
  G.containFocus = function (panel, backdrop) {
    var outside = [];
    for (var current = panel; current !== d.body; current = current.parentElement) {
      Array.from(current.parentElement.children).forEach(function (sibling) {
        if (sibling !== current && sibling !== backdrop && !sibling.inert) {
          sibling.inert = true;
          outside.push(sibling);
        }
      });
    }
    function cycle(e) {
      if (e.key !== 'Tab') return;
      var controls = qa('a[href],button,input,textarea,select,summary,[tabindex]', panel).filter(function (control) {
        if (control.tabIndex < 0 || control.disabled || control.closest('details:not([open]) > :not(summary)')) return false;
        return control.checkVisibility ? control.checkVisibility({ visibilityProperty: true }) : control.getClientRects().length;
      });
      var first = controls[0], last = controls[controls.length - 1];
      if (!panel.contains(d.activeElement) || d.activeElement === (e.shiftKey ? first : last)) {
        e.preventDefault();
        if (first) (e.shiftKey ? last : first).focus();
      }
    }
    d.addEventListener('keydown', cycle);
    return function () {
      d.removeEventListener('keydown', cycle);
      outside.forEach(function (sibling) { sibling.inert = false; });
    };
  };

  function fmtMin(m) { if (m >= 60) m = 5 * Math.round(m / 5); if (m < 60) return { en: m + ' min', zh: m + ' 分钟' }; var h = Math.floor(m / 60), r = m % 60; return { en: h + ' h' + (r ? ' ' + r + ' min' : ''), zh: h + ' 小时' + (r ? ' ' + r + ' 分钟' : '') }; }
  G.fmtMin = fmtMin;
  G.ring = function (pct, big, small) {
    var r = 46, c = 2 * Math.PI * r;
    return '<div class="ring" role="img" aria-label="' + pct + '%"><svg viewBox="0 0 112 112" aria-hidden="true"><circle class="bg" cx="56" cy="56" r="' + r + '"/>' +
      '<circle class="fg" cx="56" cy="56" r="' + r + '" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + (c * (1 - pct / 100)).toFixed(1) + '"/></svg>' +
      '<b>' + big + (small ? '<small>' + small + '</small>' : '') + '</b></div>';
  };

  function syncChoices() {
    qa('[name="route"]').forEach(function (input) { input.checked = input.value === G.route(); });
    qa('[data-track]').forEach(function (button) {
      var active = button.dataset.track === G.track();
      button.hidden = false;
      button.setAttribute('aria-pressed', String(active));
      var physics = button.dataset.track === 'physics';
      button.innerHTML = G.bi({
        en: (active ? 'Selected · ' : 'Select ') + (physics ? 'physics' : 'muography'),
        zh: (active ? '已选 · ' : '选择') + (physics ? '物理方向' : '缪子成像方向')
      });
    });
    qa('[name="track"]').forEach(function (input) { input.checked = input.value === G.track(); });
    qa('[data-starter]').forEach(function (input) { input.checked = G.load('starter', false); });
  }
  function changePlan(name, value) {
    if (name === 'route') G.chooseRoute(value);
    else G.save(name, value);
    syncChoices();
    window.dispatchEvent(new CustomEvent('g4c:plan'));
    if (q('#weeks') && G.home) G.home();
  }
  syncChoices();
  window.addEventListener('pageshow', syncChoices);
  qa('[data-track]').forEach(function (button) {
    button.addEventListener('click', function () { changePlan('track', button.dataset.track); });
  });
  window.addEventListener('storage', function (event) {
    if (event.key === 'g4c.track' || event.key === 'g4c.starter') {
      syncChoices();
      window.dispatchEvent(new CustomEvent('g4c:plan'));
      if (q('#weeks') && G.home) G.home();
    }
  });
  qa('.plan-choice input').forEach(function (input) {
    input.addEventListener('change', function () { changePlan(input.name, input.value); });
  });
  qa('[data-starter]').forEach(function (input) {
    input.addEventListener('change', function () { changePlan('starter', input.checked); });
  });
  qa('#s-route table a').forEach(function (link) {
    link.addEventListener('click', function () { changePlan('route', link.hash.slice(1)); });
  });

  function initPlayer() {
    var player = q('.player'); if (!player) return;
    var probe = q('[data-prog]'); var key = probe ? probe.getAttribute('data-prog') : 'page';
    var card = q('#s-complete'); var wk = card ? +card.getAttribute('data-week') : 0;
    var items = qa('main section.item');
    if (!items.length) return;
    var links = {}; qa('.nav-items a').forEach(function (a) { links[a.getAttribute('data-item')] = a; });
    var stepLinks = {};
    var announcement = d.createElement('div');
    announcement.className = 'sr';
    announcement.setAttribute('role', 'status');
    announcement.setAttribute('aria-atomic', 'true');
    player.appendChild(announcement);
    // Preserve the authored order and the original link nodes. The interactive
    // activity and the quiz are the same two boundaries in all twelve weeks.
    if (wk) {
      var list = q('.nav-items');
      var phases = [
        { en: 'Prepare', zh: '准备' },
        { en: 'Experiment', zh: '实验' },
        { en: 'Review', zh: '复习' }
      ].map(function (label) {
        var group = d.createElement('details');
        group.className = 'nav-phase';
        group.name = 'weekly-contents';
        group.innerHTML = '<summary>' + G.bi(label) + '</summary><ol class="nav-items"></ol>';
        list.before(group);
        return group;
      });
      var phase = 0;
      items.forEach(function (section) {
        if (section.dataset.type === 'interactive') phase = 1;
        if (section.dataset.type === 'quiz') phase = 2;
        q('ol', phases[phase]).appendChild(links[section.id].parentElement);
      });
      phases[0].open = true;
      list.remove();
    }
    var activities = items.map(function (section) {
      var boxes = qa(section.id === 's-review' ? 'input[type=checkbox]' : 'input[data-progress]', section);
      return {
        id: section.id, type: section.dataset.type, min: Number(section.dataset.min),
        steps: qa('.step-head input[data-progress]', section).map(function (box) { return box.id; }),
        checks: boxes.filter(function (box) { return !box.hasAttribute('data-optional'); })
          .map(function (box) { return box.id; })
      };
    });
    function titleOf(s) { var a = links[s.id]; if (!a) return { en: '', zh: '' }; var t = a.querySelector('.t'); return { en: (t.querySelector('[lang="en"]') || {}).textContent || '', zh: (t.querySelector('[lang="zh-Hans"]') || {}).textContent || '' }; }

    function esc(x) { return String(x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    items.forEach(function (section) {
      var end = d.createElement('div');
      end.className = 'item-end';
      end.innerHTML = '<button type="button" class="mark" data-mark="' + section.id + '"></button><a class="next-item"></a>';
      section.appendChild(end);
      q('.mark', end).addEventListener('click', function () {
        var manual = G.load('done.' + key, {});
        var notebook = section.id === 's-share' && G.notebook;
        var completing = !manual[section.id];
        var value = completing && notebook ? notebook.complete() : completing;
        if (completing && !value) return;
        manual[section.id] = value;
        G.save('done.' + key, manual);
        if (notebook) notebook.updateIndex();
        render();
      });
    });
    function updatePlan() {
      var plan = G.plan(key, activities);
      var duration = fmtMin(plan.minutes);
      var summary = q('.hero-sum');
      if (key === 'setup') {
        var routeNames = {
          's-conda': 'A · conda',
          's-container': 'B · ' + G.bi({ en: 'Container', zh: '容器' }),
          's-wsl': 'C · WSL2'
        };
        var chosen = routeNames[G.route()];
        q('#route-status').setAttribute('role', 'status');
        q('#route-status').innerHTML = G.bi({ en: 'Verifying', zh: '正在验证' }) + ' ' + chosen +
          ' · <a href="#s-route">' + G.bi({ en: 'Switch route', zh: '切换路线' }) + '</a>';
        if (G.route() !== G.preferredRoute()) {
          q('#route-status').insertAdjacentHTML('beforeend', '<br>' + G.bi({
            en: 'Another tab changed the default. Checks here still count for',
            zh: '另一标签页已更改默认路线。本页检查仍计入'
          }) + ' ' + chosen + '.');
        }
        qa('#s-conda, #s-container, #s-wsl').forEach(function (section) {
          var choice = q('.choose-route', section);
          if (!choice) {
            choice = d.createElement('button');
            choice.type = 'button';
            choice.className = 'btn choose-route';
            choice.addEventListener('click', function () { changePlan('route', section.id); });
            q('h2', section).after(choice);
          }
          var active = section.id === G.route();
          choice.setAttribute('aria-pressed', String(active));
          choice.innerHTML = G.bi(active ? { en: 'Selected route', zh: '已选路线' } : { en: 'Use this route', zh: '选用此路线' });
        });
      }
      if (wk && q('#pager')) G.pager(q('#pager'), wk);
      if (summary) summary.innerHTML = icon('clock') + G.bi({
        en: plan.items.length + ' activities · ' + duration.en,
        zh: plan.items.length + ' 项 · ' + duration.zh
      });
      var navTime = q('.nav-total');
      if (navTime) navTime.innerHTML = icon('clock') + G.bi(duration);
      if (key === 'w12' || key === 'setup') {
        var time = q(key === 'w12' ? '.hero .meta li:last-child b' : '.hero .meta li b');
        if (time) time.textContent = '≈ ' + (Math.round(plan.minutes / 30) / 2) + ' h';
      }
      items.forEach(function (section, index) {
        var next = items.slice(index + 1).find(function (item) { return G.required(key, item.id); });
        var a = q('.next-item', section);
        var title = next ? titleOf(next) : { en: 'See your progress', zh: '查看进度' };
        a.href = next ? '#' + next.id : '#s-complete';
        a.innerHTML = '<span><small>' + G.bi(next ? { en: 'Next', zh: '下一项' } : { en: 'Finish', zh: '完成' }) +
          '</small><b>' + G.bi({ en: esc(title.en), zh: esc(title.zh) }) + '</b></span>' + icon('arrow-r');
        var link = links[section.id];
        if (link) {
          var optional = q('.plan-note', link);
          if (optional) optional.remove();
          if (!G.required(key, section.id)) q('.t', link).insertAdjacentHTML('beforeend',
            '<small class="plan-note">' + G.bi({ en: 'Optional', zh: '选读' }) + '</small>');
        }
      });
      render();
    }
    function describeLink(link, completed, remaining) {
      if (!link) return;
      link.classList.toggle('is-done', completed);
      var status = q('.link-state', link);
      if (!status) {
        status = d.createElement('span');
        status.className = 'link-state sr';
        link.appendChild(status);
      }
      status.textContent = completed ? G.t('Completed', '已完成') : remaining || '';
    }
    function stepsLeft(count) {
      return G.t(count + (count === 1 ? ' step left' : ' steps left'), '还剩 ' + count + ' 步');
    }
    function render(event) {
      var states = G.activityState(key, activities);
      var plan = G.plan(key, activities);
      var resumeStep = G.nextStep(key, activities, states);
      // G.progress restores each checkbox for the selected setup route,
      // including optional steps excluded from the lab's required total.
      Object.keys(stepLinks).forEach(function (id) {
        describeLink(stepLinks[id], d.getElementById(id).checked);
      });
      var n = 0, total = plan.items.length, left = 0, firstOpen = null;
      var labCount = 0, labTotal = 0;
      items.forEach(function (section, i) {
        var id = section.id, status = states[id], ok = status.done;
        if (G.required(key, id)) {
          if (ok) n++;
          else {
            left += activities[i].min;
            if (!firstOpen) firstOpen = section;
          }
          if (activities[i].checks.length && id !== 's-review') {
            labCount += status.n;
            labTotal += status.total;
          }
        }
        var activity = activities[i];
        var remaining = activity.checks.length ? stepsLeft(status.total - status.n) : '';
        describeLink(links[id], ok, remaining);
        if (event && event.type === 'g4c:steps' && activity.checks.includes(event.detail)) {
          var heading = titleOf(section);
          announcement.textContent = G.t(heading.en, heading.zh) + ' · ' +
            (ok ? G.t('Completed', '已完成') : remaining);
        }
        var mark = q('.mark', section);
        mark.disabled = !status.manual;
        mark.setAttribute('aria-pressed', String(ok));
        var label = status.manual ? { en: 'Mark as complete', zh: '标记为完成' } :
          { en: status.n + ' of ' + status.total + ' done', zh: '已完成 ' + status.n + ' / ' + status.total };
        if (ok) label = { en: 'Completed', zh: '已完成' };
        if (id === 's-share' && G.notebook) label = G.notebook.label(G.load('done.' + key, {})[id]);
        mark.innerHTML = '<span class="tick" aria-hidden="true">' + icon('check') + '</span>' + G.bi(label);
        var out = q('[data-progress-out]', section);
        if (out) out.innerHTML = G.bi({
          en: '<b>' + status.n + ' of ' + status.total + '</b> steps done',
          zh: '已完成 <b>' + status.n + ' / ' + status.total + '</b> 步'
        });
      });
      var pct = Math.round(100 * n / total);
      qa('[data-prog]').forEach(function (el) {
        var i = q('.pbar i', el); if (i) i.style.width = pct + '%';
        var pn = q('.pn', el); if (pn) pn.innerHTML = el.classList.contains('nav-prog') ? G.bi({ en: n + ' of ' + total + ' done', zh: '已完成 ' + n + ' / ' + total }) : n + '/' + total;
      });
      G.save('count.' + key, [n, total]);
      /* hero call to action */
      var cta = q('[data-resume]');
      if (cta) {
        var lbl;
        if (resumeStep) {
          var lab = resumeStep.item === 's-scatter' ? '7.3' : wk;
          var name = { en: 'Lab ' + lab, zh: '实验 ' + lab };
          if (key === 'setup') {
            var route = resumeStep.item === 's-wsl' ? 'WSL2' : 'conda';
            name = resumeStep.item === 's-check'
              ? { en: 'verification', zh: '验证' } : { en: route, zh: route };
          }
          if (wk === 12) name = resumeStep.item === 's-mustart'
            ? { en: 'starter', zh: '起点项目' } : { en: 'proposal', zh: '提案' };
          lbl = { en: 'Continue ' + name.en + ', Step ' + resumeStep.number,
            zh: '继续' + name.zh + ' · 第 ' + resumeStep.number + ' 步' };
          cta.href = '#step-' + resumeStep.id;
        }
        else if (n === 0 && key === 'setup') { lbl = { en: 'Choose a route', zh: '选择路线' }; cta.href = '#s-route'; }
        else if (n === 0) { lbl = { en: wk ? 'Start week ' + wk : 'Start reading', zh: wk ? '开始第 ' + wk + ' 周' : '开始阅读' }; cta.href = '#' + items[0].id; }
        else if (n === total) { lbl = { en: 'Review from the start', zh: '从头复习' }; cta.href = '#' + items[0].id; }
        else { var t = titleOf(firstOpen); lbl = { en: 'Continue: ' + esc(t.en), zh: '继续：' + esc(t.zh) }; cta.href = '#' + firstOpen.id; }
        cta.innerHTML = G.bi(lbl) + icon('arrow-r');
      }
      /* completion card */
      if (card) {
        var body = q('.wk-done-body', card), h = q('#h-complete', card);
        card.classList.toggle('all', n === total);
        if (h) h.innerHTML = n === total ? G.bi(wk ? { en: 'You have completed Week ' + wk + '.', zh: '你已完成第 ' + wk + ' 周。' } : key === 'setup' ? { en: 'Your computer is set up.', zh: '你的电脑已配置完成。' } : { en: 'You have read the whole primer.', zh: '你已读完入门背景。' }) : G.bi({ en: 'Your progress on this page', zh: '本页学习进度' });
        var stats = '<li>' + icon('check') + G.bi({ en: '<b>' + n + ' of ' + total + '</b> items complete', zh: '已完成 <b>' + n + ' / ' + total + '</b> 项' }) + '</li>';
        var qs = G.load('quizsum.' + key, null);
        if (qs && qs[1] > 0) stats += '<li>' + icon('quiz') + G.bi({ en: 'Quiz: <b>' + qs[0] + ' of ' + qs[2] + '</b> correct' + (qs[1] < qs[2] ? ' (' + qs[1] + ' answered)' : ''), zh: '测验：答对 <b>' + qs[0] + ' / ' + qs[2] + '</b>' + (qs[1] < qs[2] ? '（已答 ' + qs[1] + '）' : '') }) + '</li>';
        else if (qs) stats += '<li>' + icon('quiz') + G.bi({ en: 'Quiz: <b>' + qs[2] + ' questions</b>, not started', zh: '测验：<b>' + qs[2] + ' 题</b>，尚未开始' }) + '</li>';
        var st = [labCount, labTotal];
        G.save('progress.' + key + '.count', st);
        if (key !== 'w12' && st[1]) stats += '<li>' + icon('lab') + G.bi({ en: 'Lab: <b>' + st[0] + ' of ' + st[1] + '</b> steps ticked', zh: '实验：已勾选 <b>' + st[0] + ' / ' + st[1] + '</b> 步' }) + '</li>';
        if (key === 'w12') {
          var proposal = states['s-task'], starter = states['s-mustart'];
          var includeStarter = G.required(key, 's-mustart');
          stats += '<li>' + icon('lab') + G.bi({
            en: 'Proposal ' + proposal.n + '/' + proposal.total + ' · Muography starter ' + starter.n + '/' + starter.total + (includeStarter ? '' : ' (optional)'),
            zh: '提案 ' + proposal.n + '/' + proposal.total + ' · 缪子成像起点项目 ' + starter.n + '/' + starter.total + (includeStarter ? '' : '（选做）')
          }) + '</li>';
        }
        if (left) { var f = fmtMin(left); stats += '<li>' + icon('clock') + G.bi({ en: 'About <b>' + f.en + '</b> left', zh: '还剩约 <b>' + f.zh + '</b>' }) + '</li>'; }
        var nextW = wk ? G.weeks[wk] : key === 'setup' ? G.weeks[1] : G.weeks[0], ctas = '';
        if ((wk === 8 || wk === 9) && G.optionalWeek(9)) nextW = G.weeks[10];
        var from = key === 'setup' && new URLSearchParams(location.search).get('from');
        if (from === 'w01-s1' || from === 'w01-s7') {
          var back = from === 'w01-s1'
            ? { en: 'Return to Week 1 · Step 1', zh: '返回第 1 周 · 第 1 步' }
            : { en: 'Return to Week 1 · Geant4 setup', zh: '返回第 1 周 · Geant4 配置' };
          ctas += '<a class="btn-p" href="week01.html#step-' + from + '">' +
            G.bi(back) + icon('arrow-r') + '</a>';
        } else if (nextW) {
          ctas += '<a class="btn-p" href="' + nextW.file + '">' + G.bi({
            en: (wk || key === 'setup' ? 'Continue to Week ' : 'Start Week ') + nextW.n,
            zh: (wk || key === 'setup' ? '继续第 ' : '开始第 ') + nextW.n + ' 周'
          }) + icon('arrow-r') + '</a>';
        }
        ctas += '<a class="btn-s" href="index.html">' + icon('home') + G.bi({ en: 'Course home', zh: '课程主页' }) + '</a>';
        ctas += '<p class="save-confirm">' + G.bi({ en: 'Saved in this browser only.', zh: '仅保存在本浏览器中。' }) + '</p>';
        body.innerHTML = G.ring(pct, pct + '%', G.t('done', '完成')) + '<ul class="done-stats">' + stats + '</ul><div class="done-cta">' + ctas + '</div>';
      }
    }
    /* scroll spy + remember the last item for "Resume" on the course home */
    var current = null, file = (location.pathname.split('/').pop() || 'index.html');
    var lastStep;
    function setCurrent(id, step) {
      if (id === current && step === lastStep) return;
      current = id;
      lastStep = step;
      Object.keys(links).forEach(function (k) { if (k === id) links[k].setAttribute('aria-current', 'true'); else links[k].removeAttribute('aria-current'); });
      var group = links[id] && links[id].closest('.nav-phase');
      if (group) group.open = true;
      Object.keys(stepLinks).forEach(function (k) {
        if (k === step) stepLinks[k].setAttribute('aria-current', 'step');
        else stepLinks[k].removeAttribute('aria-current');
      });
      G.save('last', { key: key, file: file, item: id, step: step, wk: wk });
      var checkpoint = q('.checkpoint-link');
      if (checkpoint) checkpoint.href = '#' + (step ? 'step-' + step : id);
      var a = links[id], nav = q('.nav');
      if (a && nav && !mq.matches) { var ar = a.getBoundingClientRect(), nr = nav.getBoundingClientRect(); if (ar.top < nr.top + 60 || ar.bottom > nr.bottom - 20) nav.scrollTop += ar.top - nr.top - nr.height / 3; }
    }
    var mq = window.matchMedia ? window.matchMedia('(max-width: 1099px)') : { matches: false };
    // A lab can span dozens of screens. Anchor each step to its durable checkbox ID.
    var checkpoints = {};
    items.forEach(function (item) {
      checkpoints[item.id] = qa('.step-head', item).filter(function (heading) {
        var box = q('input[data-progress]', heading);
        if (!box) return false;
        heading.id = 'step-' + box.id;
        heading.dataset.checkpoint = box.id;
        return true;
      });
      // Week 2 preparation keeps its old deep link outside the numbered Python steps.
      var steps = checkpoints[item.id].slice();
      var prep = q('.week-prep', item);
      if (prep) {
        prep.dataset.checkpoint = q('input[data-progress]', prep).id;
        checkpoints[item.id].push(prep);
      }
      if (!links[item.id] || steps.length < 2) return;
      var menu = d.createElement('details');
      menu.className = 'step-links';
      menu.innerHTML = '<summary>' + G.bi({ en: 'Lab steps', zh: '实验步骤' }) + '</summary><ol></ol>';
      var list = q('ol', menu);
      steps.forEach(function (heading) {
        var row = d.createElement('li');
        var link = d.createElement('a');
        link.href = '#' + heading.id;
        stepLinks[heading.dataset.checkpoint] = link;
        link.innerHTML = icon('check');
        qa('h3 > [lang]', heading).forEach(function (title) {
          var label = d.createElement('span');
          label.lang = title.lang;
          label.textContent = title.textContent;
          link.appendChild(label);
        });
        row.appendChild(link);
        list.appendChild(row);
      });
      links[item.id].after(menu);
    });
    updatePlan();
    window.addEventListener('g4c:quiz', render);
    window.addEventListener('g4c:steps', render);
    window.addEventListener('g4c:plan', updatePlan);
    window.addEventListener('pageshow', updatePlan);
    if (key === 'setup') {
      window.addEventListener('storage', function (e) {
        if (!e.key || e.key === 'g4c.route') updatePlan();
      });
      window.addEventListener('focus', updatePlan);
    }
    window.addEventListener('g4c:lang', render);
    var pending = false, readingWidth = innerWidth;
    function rememberPosition() {
      pending = false;
      var toolbar = q('.topbar');
      var toolbarHeight = toolbar ? toolbar.getBoundingClientRect().height : 0;
      // The old scroll offset can point to a different lab after rotation.
      if (readingWidth !== innerWidth) {
        readingWidth = innerWidth;
        var activeHeading = lastStep && d.getElementById('step-' + lastStep);
        if (activeHeading) {
          var offset = activeHeading.getBoundingClientRect().top - toolbarHeight - 16;
          window.scrollBy({ top: offset, behavior: 'instant' });
        }
      }
      var line = toolbarHeight + Math.min(120, innerHeight / 5);
      var section = items.find(function (item) {
        var bounds = item.getBoundingClientRect();
        return bounds.top <= line && bounds.bottom > line;
      });
      if (!section) return;
      var step;
      checkpoints[section.id].forEach(function (heading) {
        if (heading.getBoundingClientRect().top <= line) step = heading.dataset.checkpoint;
      });
      setCurrent(section.id, step);
    }
    function schedulePosition() {
      if (pending) return;
      pending = true;
      requestAnimationFrame(rememberPosition);
    }
    // A bilingual page can be thousands of pixels longer. Keep the same
    // checkpoint in view while translations reflow and the new fonts load.
    var languageAnchor = null;
    window.addEventListener('g4c:beforelang', function () {
      rememberPosition();
      var anchor = d.getElementById(lastStep ? 'step-' + lastStep : current);
      if (!anchor) return;
      var top = anchor.getBoundingClientRect().top;
      if (top > innerHeight || d.getElementById(current).getBoundingClientRect().bottom <= 0) return;
      languageAnchor = { element: anchor, top: top };
    });
    window.addEventListener('g4c:lang', function () {
      var anchor = languageAnchor;
      if (!anchor) return;
      function align() {
        if (languageAnchor !== anchor) return;
        var delta = anchor.element.getBoundingClientRect().top - anchor.top;
        if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: 'instant' });
        rememberPosition();
      }
      align();
      d.fonts.ready.then(function () {
        if (languageAnchor !== anchor) return;
        align();
        languageAnchor = null;
      });
    });
    window.addEventListener('scroll', schedulePosition, { passive: true });
    window.addEventListener('resize', schedulePosition);
    window.addEventListener('pagehide', rememberPosition);
    window.addEventListener('pageshow', schedulePosition);
    if (location.hash.indexOf('#step-') === 0) {
      var target = d.getElementById(location.hash.slice(1));
      if (target) window.addEventListener('load', function () {
        target.scrollIntoView({ block: 'start', behavior: 'instant' });
      }, { once: true });
    }

    /* phone / tablet drawer */
    var tog = q('.nav-toggle'), nav = q('.nav'), scrim = q('.nav-scrim');
    if (!nav || !tog) return;
    var progressText = q('.nav-prog .pn', nav);
    if (progressText) {
      progressText.id = 'contents-progress';
      tog.setAttribute('aria-describedby', progressText.id);
    }
    var drawer = q('.nav-in', nav), releaseFocus;
    var close = d.createElement('button');
    close.type = 'button';
    close.className = 'nav-close';
    close.innerHTML = icon('close');
    close.setAttribute('aria-label', 'Close contents / 关闭目录');
    var tools = d.createElement('div');
    tools.className = 'nav-tools';
    tools.append(q('.nav-home', drawer), close);
    drawer.prepend(tools);

    function openNav() {
      if (releaseFocus || !mq.matches) return;
      d.documentElement.classList.add('nav-open');
      tog.setAttribute('aria-expanded', 'true');
      if (scrim) scrim.hidden = false;
      drawer.setAttribute('role', 'dialog');
      drawer.setAttribute('aria-modal', 'true');
      drawer.setAttribute('aria-label', G.t('Contents', '目录'));
      releaseFocus = G.containFocus(nav, scrim);
      var currentLink = stepLinks[lastStep] || links[current] || q('.nav-items a', nav);
      if (currentLink) {
        var group = currentLink.closest('.nav-phase');
        if (group) group.open = true;
        var menu = currentLink.closest('.step-links');
        if (menu) menu.open = true;
      }
      (currentLink || close).focus();
    }
    function closeNav() {
      if (!releaseFocus) return;
      releaseFocus();
      releaseFocus = null;
      d.documentElement.classList.remove('nav-open');
      tog.setAttribute('aria-expanded', 'false');
      if (scrim) scrim.hidden = true;
      drawer.removeAttribute('role');
      drawer.removeAttribute('aria-modal');
      drawer.removeAttribute('aria-label');
      if (mq.matches) tog.focus({ preventScroll: true });
    }
    tog.addEventListener('click', openNav);
    close.addEventListener('click', closeNav);
    if (scrim) scrim.addEventListener('click', closeNav);
    if (mq.addEventListener) mq.addEventListener('change', closeNav);
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeNav(); });
    nav.addEventListener('click', function (e) {
      var link = e.target.closest('a');
      if (!releaseFocus || !link || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      closeNav();
      if (link.getAttribute('href').charAt(0) !== '#') return;
      var target = d.getElementById(link.hash.slice(1));
      if (!target) return;
      var heading = q('h2, h3', target) || target;
      heading.tabIndex = -1;
      requestAnimationFrame(function () { heading.focus({ preventScroll: true }); });
    });
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', initPlayer); else initPlayer();

  /* a button inside <summary> is a nested control: move each copy button beside its <summary> */
  qa('details > summary .copy').forEach(function (btn) {
    var det = btn.closest('details'), wrap = d.createElement('div'); wrap.className = 'file';
    det.parentNode.insertBefore(wrap, det); wrap.appendChild(btn); wrap.appendChild(det);
  });

  // Use the full diagram as a zoomable alternative to its portrait layout.
  qa('.fig-svg').forEach(function (fig) {
    var wrap = q('.fig-scroll', fig);
    if (!wrap) return;
    var zoom = d.createElement('button');
    zoom.type = 'button';
    zoom.className = 'fig-zoom';
    zoom.setAttribute('aria-controls', wrap.id);
    zoom.setAttribute('aria-expanded', 'false');
    zoom.innerHTML = G.bi({ en: 'Enlarge diagram', zh: '放大图示' });
    zoom.addEventListener('click', function () {
      var expanded = fig.classList.toggle('is-enlarged');
      zoom.setAttribute('aria-expanded', String(expanded));
      zoom.innerHTML = G.bi(expanded ? { en: 'Fit diagram', zh: '适应屏幕' } : { en: 'Enlarge diagram', zh: '放大图示' });
      wrap.scrollLeft = 0;
      focusScrollers();
      updateHint();
    });
    fig.insertBefore(zoom, wrap);
    var hint = d.createElement('p');
    hint.className = 'scroll-hint';
    hint.innerHTML = G.bi({ en: 'Scroll sideways to see the full diagram.', zh: '左右滑动查看完整图示。' });
    fig.insertBefore(hint, wrap);
    function updateHint() {
      fig.classList.toggle('is-scrollable', wrap.scrollWidth > wrap.clientWidth + 1);
    }
    window.addEventListener('resize', updateHint);
    updateHint();

    // The diagram uses one language at a time. Keep translations beside it in dual mode.
    var terms = d.createElement('dl');
    var seen = new Set();
    qa('text[lang="en"]', wrap).forEach(function (label) {
      var translation = label.nextElementSibling;
      if (!translation || translation.getAttribute('lang') !== 'zh-Hans') return;
      if (seen.has(label.textContent) || translation.textContent === label.textContent) return;
      seen.add(label.textContent);
      var term = d.createElement('dt');
      term.lang = 'en';
      term.textContent = label.textContent;
      var meaning = d.createElement('dd');
      meaning.lang = 'zh-Hans';
      meaning.textContent = translation.textContent;
      terms.append(term, meaning);
    });
    if (terms.children.length) {
      var key = d.createElement('details');
      key.className = 'fig-key';
      var summary = d.createElement('summary');
      summary.innerHTML = G.bi({ en: 'Diagram terms', zh: '图中术语' });
      key.append(summary, terms);
      fig.insertBefore(key, q('figcaption', fig));
    }
  });

  // tools/record_events.py reads this JSON too. Events are zero-based, and
  // results describe the last frame, including counts from preceding events.
  G.eventRecordings = {
    "muography": {
      "page": "index.html", "events": [2],
      "title": {"en": "Muon transmission through rock", "zh": "缪子穿过山体"},
      "result": {
        "en": "Of 78 pairs, 2 muons arrive in each model. The void adds 0 arrivals. Survivors started at 68.3 GeV on average.",
        "zh": "78 对缪子中，实心山体和含空洞山体各有 2 个缪子到达，增加 0 个。到达者的平均初始动能为 68.3 GeV。"
      }
    },
    "shower": {
      "page": "primer.html", "events": [0],
      "title": {"en": "Cosmic ray shower", "zh": "宇宙线簇射"},
      "result": {
        "en": "The first shower sends 5 muons to sea level.",
        "zh": "第一次簇射中有 5 个缪子到达海平面。"
      }
    },
    "w01": {
      "page": "week01.html", "events": [19],
      "title": {"en": "Two-plane telescope", "zh": "双层缪子望远镜"},
      "result": {
        "en": "2 of 160 rays cross both planes. The transmission probability is 0.0125 ± 0.0088.",
        "zh": "160 条径迹中有 2 条穿过两层探测面。透射概率为 0.0125 ± 0.0088。"
      }
    },
    "w02": {
      "page": "week02.html", "events": [0],
      "title": {"en": "Pion decay", "zh": "π 介子衰变"},
      "result": {
        "en": "In event 1 the 100 MeV π⁻ decays at z = −0.96 m. The muon and antineutrino leave the world.",
        "zh": "事例 1 中，100 MeV 的 π⁻ 在 z = −0.96 m 处衰变，缪子和反中微子离开世界体。"
      }
    },
    "w03": {
      "page": "week03.html", "events": [0],
      "title": {"en": "Muon steps in lead", "zh": "缪子在铅中的步"},
      "result": {
        "en": "Event 1 has 8 primary steps in lead. Six end by ionisation, one by bremsstrahlung and one at the exit. The projection shows 11 secondary tracks of unknown species.",
        "zh": "事例 1 中初级缪子在铅内走了 8 步，其中 6 步由电离结束，1 步由轫致辐射结束，1 步止于出射面。投影中有 11 条种类未知的次级径迹。"
      }
    },
    "w05": {
      "page": "week05.html", "events": [5, 6],
      "title": {"en": "Coincidence trigger", "zh": "双层符合触发"},
      "result": {
        "en": "Only A fires in example 6. Both A and B fire in example 7, giving a coincidence. Both examples are excluded from the random sample.",
        "zh": "示例 6 仅 A 响应。示例 7 中 A、B 均响应并形成符合触发。两个示例都不计入随机抽样。"
      }
    },
    "w07": {
      "page": "week07.html", "events": [0],
      "title": {"en": "Magnetic spectrometer", "zh": "磁谱仪"},
      "result": {
        "en": "At 1 GeV kinetic energy, six crossings give a reconstructed momentum of 1.104 GeV/c, 0.3% above the true value of 1.101 GeV/c.",
        "zh": "缪子初始动能为 1 GeV。由 6 个穿越点重建的动量为 1.104 GeV/c，比真实动量 1.101 GeV/c 高 0.3%。"
      }
    },
    "w10": {
      "page": "week10.html", "events": [0],
      "title": {"en": "Muon spin precession", "zh": "缪子自旋进动"},
      "result": {
        "en": "The spin turns 145° in 0.30 µs before decay. Neither counter records the positron.",
        "zh": "缪子衰变前的 0.30 µs 内，自旋转过 145°。上、下计数器都没有探测到正电子。"
      }
    }
  };

  // A WebGL display or recording can finish loading behind the model dialog.
  G.modelOpen = false;
  window.addEventListener('g4c:model', function (event) { G.modelOpen = event.detail; });

  /* Keep the original GIF available to download. Only request the pausable clip on Play. */
  G.recording = function (poster, download, buttonClass, title) {
    var controls = download.parentElement;
    var button = d.createElement('button');
    button.type = 'button';
    button.className = buttonClass;
    controls.insertBefore(button, download);

    var video = d.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'none';
    var stage = poster.closest('.evd-stage');
    var description = poster.alt;
    function localize() {
      var name = title || { en: 'Course animation', zh: '课程动画' };
      poster.alt = G.t(description || name.en + ' preview', name.zh + '预览图');
      video.setAttribute('aria-label', G.t(name.en + ' recording', name.zh + '录像'));
      if (stage) stage.setAttribute('aria-label', video.getAttribute('aria-label'));
    }
    localize();
    window.addEventListener('g4c:lang', localize);

    // Pan the same stage so switching between a still and a clip keeps the chosen view.
    if (stage) {
      stage.id = 'recording-' + stage.closest('[data-scene]').dataset.scene;
      stage.setAttribute('role', 'region');
      var hint = d.createElement('p');
      hint.id = stage.id + '-hint';
      hint.className = 'evd-zoom-hint';
      hint.hidden = true;
      hint.innerHTML = G.bi({
        en: 'Scroll to inspect the recording. Esc restores the original size.',
        zh: '滑动查看录像，按 Esc 恢复原始大小。'
      });
      stage.after(hint);
      var zoom = d.createElement('button');
      zoom.type = 'button';
      zoom.className = 'btn evd-zoom';
      zoom.setAttribute('aria-controls', stage.id);
      zoom.setAttribute('aria-expanded', 'false');
      zoom.innerHTML = G.bi({ en: 'Enlarge', zh: '放大' });
      controls.insertBefore(zoom, download);
      zoom.addEventListener('click', function () {
        var enlarged = stage.classList.toggle('is-enlarged');
        zoom.setAttribute('aria-expanded', String(enlarged));
        zoom.innerHTML = G.bi(enlarged ? { en: 'Fit to screen', zh: '适应屏幕' } : { en: 'Enlarge', zh: '放大' });
        hint.hidden = !enlarged;
        if (enlarged) {
          stage.tabIndex = 0;
          stage.setAttribute('aria-describedby', hint.id);
          stage.focus({ preventScroll: true });
          stage.scrollIntoView({ block: 'start', behavior: 'instant' });
        } else {
          stage.removeAttribute('tabindex');
          stage.removeAttribute('aria-describedby');
          zoom.focus();
        }
      });
      stage.parentElement.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && !hint.hidden) zoom.click();
      });
    }

    function update() {
      var action = video.ended ? { en: 'Replay', zh: '重播' } :
        video.paused ? { en: 'Play', zh: '播放' } : { en: 'Pause', zh: '暂停' };
      button.innerHTML = G.bi(action);
    }
    ['play', 'pause', 'ended'].forEach(function (event) {
      video.addEventListener(event, update);
    });
    update();

    var status = d.createElement('span');
    status.setAttribute('role', 'status');
    controls.appendChild(status);
    function showError() {
      if (!video.hasAttribute('src')) return;
      video.replaceWith(poster);
      video.removeAttribute('src');
      video.load();
      status.innerHTML = G.bi({ en: 'Playback failed. Retry or download the GIF.', zh: '播放失败，请重试或下载 GIF。' });
      update();
    }
    video.addEventListener('error', showError);
    button.addEventListener('click', function () {
      if (!video.paused) { video.pause(); return; }
      if (d.hidden || G.modelOpen) return;
      status.textContent = '';
      if (!video.hasAttribute('src')) {
        video.poster = poster.src;
        video.src = download.getAttribute('href').replace('media/', 'media/clips/').replace(/\.gif$/, '.mp4');
        poster.replaceWith(video);
      }
      video.play().catch(function (error) {
        if (error.name !== 'AbortError') showError();
      });
    });
    function pause() { video.pause(); }
    function pauseIfCovered() { if (d.hidden || G.modelOpen) pause(); }
    d.addEventListener('visibilitychange', pauseIfCovered);
    window.addEventListener('g4c:model', pauseIfCovered);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        var entry = entries[entries.length - 1];
        if (!entry.isIntersecting || !entry.intersectionRatio) pause();
      }, { threshold: [0, 0.00001] }).observe(video);
    }
    if (window.matchMedia) {
      var motion = matchMedia('(prefers-reduced-motion: reduce)');
      if (motion.addEventListener) motion.addEventListener('change', function () { if (motion.matches) pause(); });
    }
  };

  qa('.share .recording-controls a[download]').forEach(function (download) {
    var lesson = G.weeks.find(function (week) { return location.pathname.endsWith('/' + week.file); });
    G.recording(download.closest('figure').querySelector('img'), download, 'btn gif-play', lesson);
  });

  // Keep source text intact for copying, browser search and printing.
  function codeControls(pre, index) {
    var header = q('.code-head', pre.parentElement);
    var title = q('.code-head b, summary b', pre.parentElement);
    if (!title) return;
    if (title.textContent === 'terminal') title.innerHTML = G.bi({ en: 'Terminal', zh: '终端' });
    if (!title.id) title.id = 'listing-title-' + index;
    if (!pre.id) pre.id = 'listing-' + index;
    pre.setAttribute('role', 'group');
    pre.setAttribute('aria-labelledby', title.id);
    var tools = d.createElement('div');
    tools.className = 'code-tools';
    tools.hidden = true;
    tools.setAttribute('role', 'group');
    tools.setAttribute('aria-labelledby', title.id);
    function control(className) {
      var button = d.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-controls', pre.id);
      button.addEventListener('click', function () {
        pre.classList.toggle(className);
        refresh();
      });
      tools.appendChild(button);
      return button;
    }
    var expand = control('full-code');
    var wrap = control('wrap-code');
    var copy = header && q('.copy', header);
    if (copy) tools.appendChild(copy);
    if (header) header.appendChild(tools);
    else pre.before(tools);
    function refresh() {
      if (!pre.clientWidth) return;
      var wide = pre.scrollWidth > pre.clientWidth;
      var tall = pre.scrollHeight > pre.clientHeight;
      var full = pre.classList.contains('full-code');
      var wrapped = pre.classList.contains('wrap-code');
      expand.hidden = !tall && !full;
      expand.setAttribute('aria-expanded', String(full));
      expand.textContent = full ? G.t('Shrink', '收起') : G.t('Expand', '展开');
      wrap.hidden = !wide && !wrapped;
      wrap.textContent = wrapped ? G.t('Unwrap', '取消换行') : G.t('Wrap', '换行');
      tools.hidden = !copy && expand.hidden && wrap.hidden;
      if (wide || tall) pre.tabIndex = 0;
      else pre.removeAttribute('tabindex');
    }
    window.addEventListener('g4c:lang', refresh);
    // A font swap can change the scroll extent without resizing the code box.
    if (d.fonts) d.fonts.addEventListener('loadingdone', refresh);
    window.addEventListener('load', refresh);
    if (window.ResizeObserver) {
      new ResizeObserver(refresh).observe(pre);
    } else {
      window.addEventListener('resize', refresh);
      var details = pre.closest('details');
      if (details) details.addEventListener('toggle', refresh);
      refresh();
    }
  }
  qa('.code > pre, .files details > pre').forEach(codeControls);

  /* Scrollable code and figures must be reachable by keyboard. */
  function focusScrollers() {
    qa('pre:not([role="group"]), .flow, .scroll, .g4ex, .fig-scroll, .verbose').forEach(function (e) {
      if (e.scrollWidth > e.clientWidth + 1) { if (!e.hasAttribute('tabindex')) e.setAttribute('tabindex', '0'); }
      else if (e.getAttribute('tabindex') === '0' && !e.matches('a, button')) e.removeAttribute('tabindex');
    });
  }
  window.addEventListener('load', focusScrollers);
  window.addEventListener('g4c:lang', focusScrollers);
  if (d.fonts) d.fonts.addEventListener('loadingdone', focusScrollers);
  var fst; window.addEventListener('resize', function () { clearTimeout(fst); fst = setTimeout(focusScrollers, 150); });
  d.addEventListener('toggle', function () { setTimeout(focusScrollers, 0); }, true);
})();

/* ======================================================================
   Course home: syllabus accordion, course progress and "Resume".
   Reads window.G4C_SYLLABUS (generated by tools/shell.py).
   ====================================================================== */
(function () {
  'use strict';
  var G = window.G4C; if (!G) return;
  var d = document;
  function icon(n) { return '<svg class="ic" aria-hidden="true" focusable="false"><use href="#i-' + n + '"/></svg>'; }
  var TYPE = { overview: ['overview', 'Overview', '概览'], reading: ['reading', 'Reading', '阅读'], display: ['display', 'Event display', '事例显示'], interactive: ['interactive', 'Interactive', '交互'],
    lab: ['lab', 'Hands-on lab', '动手实验'], quiz: ['quiz', 'Practice quiz', '练习测验'], errors: ['errors', 'Reading', '阅读'], review: ['review', 'Checklist', '清单'], share: ['share', 'Share', '分享'] };
  function esc(x) { return String(x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // Only the validated lesson URL travels. Checkmarks and answers stay local.
  function positionLink(resume, isStep) {
    var panel = d.querySelector('.resume-handoff');
    if (!panel) return;
    panel.hidden = !resume;
    if (!resume) return;
    var copy = d.getElementById('copy-position');
    var status = d.getElementById('position-status');
    var field = d.getElementById('position-url');
    var note = G.bi({ en: 'Progress stays in this browser.', zh: '进度仅保存在本浏览器中。' });
    status.innerHTML = note;
    field.hidden = true;
    copy.querySelector('span').innerHTML = G.bi(isStep
      ? { en: 'Copy step link', zh: '复制步骤链接' }
      : { en: 'Copy section link', zh: '复制小节链接' });
    copy.onclick = async function copyPosition() {
      var link = resume.href;
      field.hidden = true;
      status.textContent = '';
      try {
        await navigator.clipboard.writeText(link);
        if (copy.onclick !== copyPosition) return;
        status.innerHTML = G.bi({ en: 'Link copied. Progress stays here.', zh: '链接已复制，进度仍保存在本浏览器中。' });
      } catch (error) {
        if (copy.onclick !== copyPosition) return;
        status.innerHTML = G.bi({ en: 'Select the link and choose Copy.', zh: '选中下方链接，选择“复制”。' });
        field.value = link;
        field.hidden = false;
        field.focus();
        field.select();
      }
    };
  }

  G.home = function () {
    var el = d.getElementById('weeks'), SY = window.G4C_SYLLABUS;
    if (!SY) {
      if (el) {
        var fallback = [{ file: 'primer.html', en: 'Background primer', zh: '入门背景' },
          { file: 'setup.html', en: 'Set up your computer', zh: '配置你的电脑' }].concat(G.weeks);
        el.innerHTML = '<ul class="stage-fallback">' + fallback.map(function (page) {
          return '<li><a href="' + page.file + '">' + G.bi(page) + '</a></li>';
        }).join('') + '</ul>';
      }
      return;
    }
    var weekCount = G.weeks.filter(function (week) { return !G.optionalWeek(week.n); }).length;
    var allItems = 0, allDone = 0, allMin = 0, weekMin = 0, pagesDone = 0;
    function state(k) {
      var p = SY[k], plan = G.plan(k, p.items), states = G.activityState(k, p.items);
      var completed = plan.items.filter(function (item) { return states[item.id].done; });
      return { p: p, states: states, n: completed.length, total: plan.items.length, minutes: plan.minutes };
    }
    var activeTab = el && el.querySelector('[role="tab"][aria-selected="true"]');
    var url = new URL(location.href);
    var requestedStage = url.searchParams.get('stage');
    var lastV = G.load('last', null);
    var lastPage = lastV && Object.hasOwn(SY, lastV.key) && SY[lastV.key];
    var selected = activeTab ? Number(activeTab.dataset.stage) :
      lastPage ? (lastPage.week ? G.weeks[lastPage.week - 1].stage : 0) : 1;
    var opened = el ? Array.from(el.querySelectorAll('.unit-items[open]'), function (v) { return v.id; }) : [];
    if (!activeTab && /^[0-5]$/.test(requestedStage)) {
      selected = Number(requestedStage);
      opened = url.searchParams.getAll('open').map(function (k) { return 'items-' + k; });
    }

    function weekRow(k, title, label) {
      var st = state(k), p = st.p;
      var optionalWeek = G.optionalWeek(p.week);
      if (!optionalWeek) {
        allItems += st.total;
        allDone += st.n;
        allMin += st.minutes;
        if (p.week) weekMin += st.minutes;
        if (st.n === st.total) pagesDone++;
      }
      if (optionalWeek) {
        label.en += p.week === 9 ? ' · Skim' : ' · Optional';
        label.zh += p.week === 9 ? ' · 略读' : ' · 选读';
      }
      if (p.week === 12) {
        label.en += ' · Project over 3–4 weeks';
        label.zh += ' · 结课项目，分 3–4 周完成';
      }
      var lis = p.items.map(function (it) {
        var t = TYPE[it.type] || TYPE.reading;
        var doneText = st.states[it.id].done ? '<span class="unit-check">' + icon('check') + '<span class="sr">' +
          G.bi({ en: 'Completed', zh: '已完成' }) + '</span></span>' : '';
        return '<li><a href="' + p.file + '#' + it.id + '">' + icon(t[0]) +
          '<span class="unit-item-name">' + G.bi({ en: esc(it.en), zh: esc(it.zh) }) + doneText + '</span>' +
          '<small>' + G.bi(G.required(k, it.id) ? G.fmtMin(it.min) : { en: 'Optional · ' + G.fmtMin(it.min).en, zh: '选读 · ' + G.fmtMin(it.min).zh }) + '</small></a></li>';
      }).join('');
      var status = st.n ? '<span class="unit-status">' + icon('check') + G.bi(st.n === st.total ?
        { en: 'Completed', zh: '已完成' } : { en: st.n + ' of ' + st.total + ' complete', zh: '已完成 ' + st.n + ' / ' + st.total + ' 项' }) + '</span>' : '';
      return '<article class="stage-unit"><a class="unit-link" href="' + p.file + '">' +
        '<img class="unit-img" src="media/brand/' + k + '-th.webp" width="112" height="74" loading="lazy" alt="">' +
        '<div class="unit-info"><small>' + G.bi(label) + '</small><h4>' + G.bi(title) + '</h4>' +
        '<div class="unit-meta"><span>' + icon('clock') + G.bi(G.fmtMin(st.minutes)) + '</span>' + status + '</div></div>' +
        '<span class="unit-arrow">' + icon('arrow-r') + '</span></a>' +
        '<details class="unit-items" id="items-' + k + '"' + (opened.includes('items-' + k) ? ' open' : '') + '><summary>' +
        icon('layers') + G.bi({ en: st.total + ' activities' + (st.total < p.items.length ? ' + optional material' : ''),
          zh: st.total + ' 项学习内容' + (st.total < p.items.length ? '及选读内容' : '') }) +
        '<span class="sr">' + G.bi(title) + '</span>' + icon('chev') + '</summary><ol>' + lis + '</ol></details></article>';
    }

    var groups = [{ id: 0, en: 'Preparation', zh: '课前准备' }].concat(G.stages);
    var titles = [
      { en: 'Before you begin', zh: '学习前的准备' },
      { en: 'Follow a particle through matter', zh: '追踪粒子穿过物质的过程' },
      { en: 'Turn energy deposits into hits', zh: '从能量沉积到击中信号' },
      { en: 'Choose the physics and reconstruct momentum', zh: '选择物理过程并重建动量' },
      { en: 'Build and analyse a virtual experiment', zh: '搭建并分析虚拟实验' },
      { en: 'Validate and defend your results', zh: '验证结果并完成答辩' }
    ];
    var tabs = '', panels = '';
    groups.forEach(function (g) {
      var weeks = G.weeks.filter(function (w) { return w.stage === g.id; });
      var range = g.id ? { en: 'Weeks ' + weeks[0].n + '–' + weeks[weeks.length - 1].n,
        zh: '第 ' + weeks[0].n + '–' + weeks[weeks.length - 1].n + ' 周' } : { en: 'Primer and setup', zh: '基础知识与安装' };
      var active = g.id === selected;
      tabs += '<button type="button" role="tab" id="tab-stage-' + g.id + '" data-stage="' + g.id +
        '" aria-controls="panel-stage-' + g.id + '" aria-selected="' + active + '" tabindex="' + (active ? '0' : '-1') + '">' +
        '<span class="stage-tab-title">' + G.bi(g) + '</span><small>' + G.bi(range) + '</small></button>';
      var rows = g.id ? weeks.map(function (w) {
        return weekRow('w' + G.pad(w.n), w, { en: 'Week ' + G.pad(w.n), zh: '第 ' + w.n + ' 周' });
      }).join('') : weekRow('primer', SY.primer, { en: 'Background', zh: '背景知识' }) +
        (SY.setup ? weekRow('setup', { en: 'Set up your computer', zh: '配置你的电脑' }, { en: 'Week 00', zh: '第 0 周' }) : '');
      panels += '<div role="tabpanel" class="stage-panel" id="panel-stage-' + g.id + '" aria-labelledby="tab-stage-' +
        g.id + '"' + (active ? '' : ' hidden') + '><header class="stage-heading"><p>' + G.bi(range) +
        '</p><h3>' + G.bi(titles[g.id]) + '</h3></header>' + rows + '</div>';
    });
    if (el) {
      el.innerHTML = '<div class="stage-tabs" role="tablist" aria-label="' + G.t('Course stages', '课程阶段') +
        '">' + tabs + '</div><div class="stage-content">' + panels + '</div>';
      var tablist = el.querySelector('.stage-tabs');
      var buttons = Array.from(tablist.querySelectorAll('[role="tab"]'));
      function saveSyllabus() {
        var link = new URL(location.href);
        link.searchParams.set('stage', String(selected));
        link.searchParams.delete('open');
        el.querySelectorAll('.stage-panel:not([hidden]) .unit-items[open]').forEach(function (unit) {
          link.searchParams.append('open', unit.id.slice('items-'.length));
        });
        link.hash = 'syllabus';
        history.replaceState(history.state, '', link);
      }
      el.querySelectorAll('.unit-items').forEach(function (unit) {
        var initial = unit.open;
        unit.addEventListener('toggle', function () {
          if (unit.open === initial) return;
          initial = unit.open;
          saveSyllabus();
        });
      });
      function select(tab) {
        selected = Number(tab.dataset.stage);
        buttons.forEach(function (button) {
          var active = button === tab;
          button.setAttribute('aria-selected', String(active));
          button.tabIndex = active ? 0 : -1;
          d.getElementById(button.getAttribute('aria-controls')).hidden = !active;
        });
        saveSyllabus();
      }
      tablist.addEventListener('click', function (event) {
        var tab = event.target.closest('[role="tab"]');
        if (tab) select(tab);
      });
      tablist.addEventListener('keydown', function (event) {
        var i = buttons.indexOf(event.target);
        if (i < 0) return;
        switch (event.key) {
          case 'Home': i = 0; break;
          case 'End': i = buttons.length - 1; break;
          case 'ArrowRight': case 'ArrowDown': i = (i + 1) % buttons.length; break;
          case 'ArrowLeft': case 'ArrowUp': i = (i + buttons.length - 1) % buttons.length; break;
          default: return;
        }
        event.preventDefault();
        select(buttons[i]);
        buttons[i].focus();
      });
    }

    var hrs = Math.round(allMin / 60), wh = Math.round(weekMin / 60);
    var planSummary = d.getElementById('plan-summary');
    if (planSummary) planSummary.innerHTML = G.bi({ en: 'Change track', zh: '更改学习方向' }) +
      ' · ' + G.bi(G.track() === 'muography' ?
      { en: 'Muography track', zh: '缪子成像方向' } : { en: 'Physics track', zh: '物理方向' });
    var trackStatus = d.getElementById('track-status');
    if (trackStatus) trackStatus.innerHTML = G.bi(G.track() === 'muography' ?
      { en: 'Weeks 1–8 and 11–12 count towards your progress. Skim Week 9 if useful. Week 10 is optional.',
        zh: '第 1–8、11–12 周计入进度。第 9 周可略读，第 10 周选读。' } :
      { en: 'All twelve weeks count towards your progress, including musrSim and muon spin.',
        zh: '全部 12 周计入进度，包括 musrSim 和缪子自旋。' });
    var sum = d.getElementById('syl-sum');
    if (sum) sum.innerHTML = G.bi({ en: weekCount + ' weeks · ' + allItems + ' activities · about ' + hrs + ' hours including preparation',
      zh: weekCount + ' 周 · ' + allItems + ' 项学习内容 · 含课前准备共约 ' + hrs + ' 小时' });
    d.querySelectorAll('[data-total-en]').forEach(function (e) { e.textContent = 'about ' + hrs + ' hours'; });
    d.querySelectorAll('[data-total-zh]').forEach(function (e) { e.textContent = '共约 ' + hrs + ' 小时'; });
    var sup = d.querySelector('[data-support]'), S = G.support || {};
    if (sup && (S.forum || S.officeHours || S.email)) {
      var li = [];
      if (S.forum) li.push(G.bi({ en: 'Discussion: ', zh: '讨论区：' }) + (/^https?:/.test(S.forum) ? '<a href="' + esc(S.forum) + '">' + esc(S.forum) + '</a>' : esc(S.forum)));
      if (S.officeHours) li.push(G.bi({ en: 'Office hour: ', zh: '答疑时间：' }) + esc(S.officeHours));
      if (S.email) li.push(G.bi({ en: 'Email: ', zh: '邮箱：' }) + '<a href="mailto:' + esc(S.email) + '">' + esc(S.email) + '</a>');
      sup.innerHTML = '<p>' + li.join('<br>') + '</p>';
    }
    var eff = d.querySelector('[data-effort]'); if (eff) eff.innerHTML = G.bi({ en: weekCount + ' weeks · ~' + wh + ' h', zh: weekCount + ' 周 · 约 ' + wh + ' 小时' });

    /* course progress + resume */
    var pct = allItems ? Math.round(100 * allDone / allItems) : 0;
    var cp = d.getElementById('course-prog');
    var res = d.getElementById('resume');
    var resumeTxt = '';
    if (lastV && Object.hasOwn(SY, lastV.key)) {
      var p = SY[lastV.key], it = p.items.filter(function (x) { return x.id === lastV.item; })[0];
      var ordered = it && (it.steps || it.checks);
      var stepIndex = ordered ? ordered.indexOf(lastV.step) : -1;
      var previous = stepIndex >= 0 ? 'step-' + lastV.step : it && it.id;
      var next = G.nextStep(lastV.key, p.items, G.activityState(lastV.key, p.items));
      var target = next ? 'step-' + next.id : previous;
      // Switching setup environments must not send the primary action to an
      // installation procedure that has since become optional.
      if (!next && lastV.key === 'setup' && it && !G.required('setup', it.id)) {
        target = G.route();
        stepIndex = -1;
      }
      var label = p.week ? { en: 'Week ' + p.week, zh: '第 ' + p.week + ' 周' } :
        lastV.key === 'primer' ? { en: 'Primer', zh: '入门背景' } : { en: 'Setup', zh: '环境配置' };
      if (next) {
        var name = next.item === 's-scatter' ? ['Lab 7.3', '实验 7.3'] :
          next.item === 's-check' ? ['Verification', '验证'] :
          next.item === 's-mustart' ? ['Starter', '起点项目'] :
          lastV.key === 'setup' ? [next.item === 's-wsl' ? 'WSL2' : 'conda', next.item === 's-wsl' ? 'WSL2' : 'conda'] :
          [label.en, label.zh];
        label = { en: name[0] + ' · Next step ' + next.number, zh: name[1] + ' · 继续第 ' + next.number + ' 步' };
      } else if (stepIndex >= 0 && lastV.step === 'w01-s7') {
        label = { en: 'Resume Geant4 setup for Week 2', zh: '继续为第 2 周配置 Geant4' };
      } else {
        label.en = 'Resume ' + label.en + (stepIndex >= 0 ? ' · Step ' + (stepIndex + 1) : '');
        label.zh = '继续' + label.zh + (stepIndex >= 0 ? ' · 第 ' + (stepIndex + 1) + ' 步' : '');
      }
      if (res) {
        res.href = p.file + (target ? '#' + target : '');
        res.innerHTML = G.bi(label) + icon('arrow-r');
      }
      if (it) {
        var n = ordered ? ordered.indexOf(lastV.step) : -1;
        var last = G.bi({ en: 'Last viewed · ' + esc(it.en) + (n < 0 ? '' : ' · Step ' + (n + 1)),
          zh: '上次浏览 · ' + esc(it.zh) + (n < 0 ? '' : ' · 第 ' + (n + 1) + ' 步') });
        resumeTxt = '<a class="last-viewed" href="' + p.file + '#' + previous + '">' + last + '</a>';
      }
    }
    positionLink(target ? res : null, !!target && target.startsWith('step-'));
    if (cp) cp.innerHTML = G.ring(pct, pct + '%', G.t('complete', '完成')) + '<div><b>' + G.bi({ en: 'Your progress', zh: '你的进度' }) + '</b><span>' +
      G.bi({ en: allDone + ' of ' + allItems + ' items · ' + pagesDone + ' of ' + (weekCount + 2) + ' pages', zh: '已完成 ' + allDone + ' / ' + allItems + ' 项 · ' + pagesDone + ' / ' + (weekCount + 2) + ' 页' }) + '</span>' + (resumeTxt ? '<span>' + resumeTxt + '</span>' : '') + '</div>';
  };
  window.addEventListener('pageshow', function (e) { if (e.persisted && d.getElementById('weeks')) G.home(); });
  window.addEventListener('g4c:lang', function () { if (d.getElementById('weeks') && window.G4C_SYLLABUS && d.documentElement.classList.contains('is-home')) G.home(); });
})();
