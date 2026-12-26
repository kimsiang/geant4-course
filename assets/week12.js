/* Week 12 — toy feasibility planner and defence-weight calculator.
   TOY MODEL. Statistical precision: for an efficiency, sigma/eps = sqrt((1-eps)/(eps N));
   for a mean, sigma/mean = r / sqrt(K), with K accepted events and r the per-event relative RMS.
   Total relative uncertainty = sqrt(stat^2 + sys^2): beyond the systematic floor, more events do
   not help. Cost: constant CPU time per generated event (default 0.34 ms, measured in our Week 10
   Geant4 run: 200 000 muons in 67 CPU-seconds), perfect scaling over cores, no queueing, no
   failed jobs, no analysis time. Grades: the Definition 12.2 weights.
   Muography exposure estimate: N = Iv cos^2(theta) Aperp dOmega T transmission, Iv = 70 m^-2 s^-1 sr^-1
   (PDG, vertical, E > 1 GeV); significance = (dN/N) / sqrt(1/N + sys^2). An estimate, not a simulation. */
(function () {
  'use strict';
  var G = window.G4C;
  var el = function (id) { return document.getElementById(id); };
  var report = G.plotSummary({ 'w12-plot': '每个配置的相对不确定度随事例数的变化，含目标精度和系统误差下限' });

  function P() {
    return { kind: el('w12-kind').value, prec: +el('w12-prec').value / 100, sys: +el('w12-sys').value / 100,
      eps: +el('w12-eps').value / 100, r: +el('w12-r').value, ms: +el('w12-ms').value, cores: +el('w12-cores').value,
      pts: +el('w12-pts').value, vars: +el('w12-vars').value, days: +el('w12-days').value };
  }
  // For independent trials with fixed acceptance, the multiplicative Chernoff
  // bound gives Pr[K < mu - sqrt(2 mu ln 20)] <= 0.05. Use a conservative
  // accepted count per setting. With eps = 1 the count is deterministic.
  var LOG20 = Math.log(20), MIN_MEAN = 10;
  function countBound(p, n) {
    var mu = n * p.eps;
    return p.eps === 1 ? n : Math.max(0, mu - Math.sqrt(2 * mu * LOG20));
  }
  function statRel(p, n) {
    return p.kind === 'eff' ? Math.sqrt((1 - p.eps) / (p.eps * n)) : p.r / Math.sqrt(countBound(p, n));
  }
  function enoughCounts(p, n) {
    if (p.kind === 'mean') return countBound(p, n) >= MIN_MEAN;
    var eps = Math.round(1000 * p.eps);
    return n * Math.min(eps, 1000 - eps) >= 10000;
  }
  function planCounts(p) {
    if (p.sys >= p.prec) return { n: Infinity };
    // Inputs are exact multiples of 0.001. Avoid an extra trial at integer boundaries.
    var eps = Math.round(1000 * p.eps), r = Math.round(1000 * p.r);
    var target = Math.round(1000 * p.prec), sys = Math.round(1000 * p.sys);
    var variance = target * target - sys * sys;
    if (p.kind === 'eff') {
      var n = Math.ceil((1000 - eps) * 1e6 / (eps * variance));
      return { n: enoughCounts(p, n) ? n : null };
    }
    var nominal = Math.ceil(r * r * 1000 / (eps * variance));
    var required = Math.max(MIN_MEAN, Math.ceil(r * r / variance));
    var mu = required + LOG20 + Math.sqrt(LOG20 * LOG20 + 2 * required * LOG20);
    var safe = eps === 1000 ? required : Math.ceil(mu * 1000 / eps);
    // Preserve the failed nominal estimate as a cost-only example. Do not
    // silently replace a near-empty sample with a passing recommendation.
    var sparse = nominal * eps < MIN_MEAN * 1000;
    return { n: sparse ? nominal : safe, sparse: sparse, required: required, safe: safe };
  }
  function emptyProbability(p, n) {
    var pct = p.eps === 1 ? 0 : 100 * Math.exp(n * Math.log1p(-p.eps));
    if (p.eps < 1 && pct < 0.005) return '≤0.005%';
    return pct.toFixed(2) + '%';
  }
  function fmtT(h) {
    if (!isFinite(h)) return '∞';
    if (h * 3600 < 1) return '≤1 s';
    if (h * 3600 < 60) return (h * 3600).toFixed(1) + ' s';
    return h < 1 ? (h * 60).toFixed(1) + ' min' : h < 48 ? h.toFixed(1) + ' h' : (h / 24).toFixed(1) + ' d';
  }

  function showReadout(id, rows, verdict, tone) {
    function column(language) {
      var values = rows.map(function (row) { return row[language]; }).join('\n');
      return values + '<span class="verdict ' + tone + '">' + verdict[language] + '</span>';
    }
    el(id).innerHTML = G.bi({ en: column('en'), zh: column('zh') });
  }

  /* muography exposure estimate: N = Iv cos^2(theta) Aperp dOmega T trans; significance with a floor */
  function runMu() {
    var th = +el('w12m-th').value, tr = Math.pow(10, +el('w12m-tr').value), A = +el('w12m-a').value,
      dw = +el('w12m-dw').value, d = +el('w12m-d').value, x = +el('w12m-x').value / 100, sy = +el('w12m-s').value / 100;
    el('w12m-th-out').textContent = th + '°';
    el('w12m-tr-out').textContent = tr >= 0.01 ? (tr * 100).toFixed(1) + '%' : tr.toExponential(1);
    el('w12m-a-out').textContent = A.toFixed(1) + ' m²';
    el('w12m-dw-out').textContent = dw.toFixed(3) + ' sr';
    el('w12m-d-out').textContent = d + ' d';
    el('w12m-x-out').textContent = (x * 100).toFixed(0) + '%';
    el('w12m-s-out').textContent = (sy * 100).toFixed(1) + '%';
    var c = Math.cos(th * Math.PI / 180), I = 70 * c * c;               /* m^-2 s^-1 sr^-1 */
    var N = I * A * dw * d * 86400 * tr, stat = 1 / Math.sqrt(Math.max(N, 1e-9));
    var sig = x / Math.sqrt(stat * stat + sy * sy), sigInf = sy > 0 ? x / sy : Infinity;
    var nFloor = sy > 0 ? 1 / (sy * sy) : Infinity;
    var intensity = I.toFixed(1) + ' m⁻² s⁻¹ sr⁻¹';
    var count = N < 1 ? N.toPrecision(2) : Math.round(N).toLocaleString('en-US');
    var uncertainty = (stat * 100).toFixed(1) + '%';
    var limit = isFinite(sigInf) ? sigInf.toFixed(1) + ' σ' : '∞';
    var threshold = isFinite(nFloor) ? nFloor.toFixed(0) : '∞';
    el('w12-count-summary').textContent = 'N ≈ ' + count + ' · ' + sig.toFixed(1) + ' σ';
    var verdict = N > nFloor ? {
      en: 'The systematic dominates: more exposure barely helps. Reduce it (ratio to an open-sky run, better density model) before buying time.',
      zh: '系统误差占主导，延长曝光几乎无济于事。先降低它（与开阔天空测量取比值、改进密度模型），再考虑增加曝光时间。'
    } : {
      en: 'Statistics dominate: significance grows as √time until N ≈ 1/sys² = ' + threshold + '.',
      zh: '统计误差占主导，显著性按 √时间 增长，直到 N ≈ 1/系统误差² = ' + threshold + '。'
    };
    showReadout('w12m-out', [
      { en: 'Open-sky intensity I(θ)   ' + intensity, zh: '开阔天空强度 I(θ)   ' + intensity },
      { en: 'Muons in this bin   N = ' + count + ' (stat ' + uncertainty + ')', zh: '该 bin 内的缪子数   N = ' + count + '（统计 ' + uncertainty + '）' },
      { en: 'Significance of the void   ' + sig.toFixed(1) + ' σ', zh: '空洞的显著性   ' + sig.toFixed(1) + ' σ' },
      { en: 'Limit with infinite time   ' + limit, zh: '时间无限长时的上限   ' + limit }
    ], verdict, sig >= 5 ? 'ok' : sig >= 3 ? '' : 'bad');
  }
  ['w12m-th', 'w12m-tr', 'w12m-a', 'w12m-dw', 'w12m-d', 'w12m-x', 'w12m-s'].forEach(function (id) { var e = el(id); if (e) e.addEventListener('input', runMu); });
  window.addEventListener('g4c:lang', function () { if (el('w12m-out')) runMu(); });
  if (el('w12m-out')) runMu();

  // Keep one detailed live region. Nearby visual summaries also link to its calculation.
  function updateBudget(p, n, runs, time, ok, meanSparse) {
    function link(key, en, zh, warning) {
      var node = el('w12-' + key);
      node.innerHTML = G.bi({ en: en, zh: zh });
      node.toggleAttribute('data-warning', !!warning);
    }
    var sparse = n === null, impossible = !sparse && !Number.isFinite(n);
    var count = Number.isFinite(n) ? n.toLocaleString('en-US') : '';
    var decision = ok ? { en: 'Feasible', zh: '可行' } : { en: 'Over budget', zh: '超出预算' };
    if (sparse) decision = { en: 'Too few misses · use an exact interval', zh: '未通过事例太少，请用精确区间' };
    if (meanSparse) {
      var risk = emptyProbability(p, n);
      decision = { en: 'Too few accepted · ' + risk + ' chance of zero', zh: '有效事例不足 · 零事例概率 ' + risk };
    }
    if (impossible) decision = { en: 'Systematic floor blocks target', zh: '系统误差下限使目标无法达到' };
    el('w12-cost-summary').innerHTML = G.bi(decision) + (Number.isFinite(n) ? ' · ' + fmtT(time) : '');
    link('quick', decision.en, decision.zh, !ok || meanSparse);
    if (meanSparse) link('limit', 'Precision withheld · check the sample', '暂不报告精度，请核对样本量', true);
    else link('limit', count ? count + ' events per setting' : 'Revise the precision plan',
      count ? '每个配置 ' + count + ' 个事例' : '请调整精度计划', !count);
    link('configs', runs + ' configurations', runs + ' 个配置');
    link('time', Number.isFinite(n) ? fmtT(time) + ' on ' + p.cores + ' cores' : 'Cost unavailable',
      Number.isFinite(n) ? p.cores + ' 核耗时 ' + fmtT(time) : '暂无耗时估计', !ok);
  }

  var st;
  function run() {
    var p = P();
    el('w12-prec-out').textContent = (p.prec * 100).toFixed(1) + '%';
    el('w12-sys-out').textContent = (p.sys * 100).toFixed(1) + '%';
    el('w12-eps-out').textContent = (p.eps * 100).toFixed(1) + '%';
    el('w12-r-out').textContent = p.r.toFixed(2);
    el('w12-ms-out').textContent = p.ms.toFixed(2) + ' ms';
    el('w12-cores-out').textContent = String(p.cores);
    el('w12-pts-out').textContent = String(p.pts);
    el('w12-vars-out').textContent = String(p.vars);
    el('w12-days-out').textContent = p.days + ' d';
    el('w12-r-row').style.display = p.kind === 'eff' ? 'none' : '';
    var plan = planCounts(p), N = plan.n, runs = p.pts * (1 + p.vars);
    st = { p: p, N: N, sparse: plan.sparse };
    draw();
    var verdict;
    if (N === null) {
      updateBudget(p, N, runs, null, false);
      verdict = {
        en: 'Too few expected misses for a symmetric uncertainty. Plan with an exact binomial interval before estimating cost.',
        zh: '预计未通过的事例太少，无法可靠使用对称误差。请先用精确二项置信区间规划事例数，再估算耗时。'
      };
      var alternative = {
        en: 'Separate example with no systematics. For 299 successes in 299 independent trials, the one-sided 95% lower limit is 0.05^(1/299) ≈ 99.003%. This does not establish the requested relative precision.',
        zh: '另举一个忽略系统误差的例子。299 次独立试验全部通过，效率的 95% 单侧置信下限为 0.05^(1/299) ≈ 99.003%。这个下限不能证明已达到要求的相对精度。'
      };
      showReadout('w12-out', [verdict], alternative, '');
      report(G.t(verdict.en, verdict.zh) + ' ' + G.t(alternative.en, alternative.zh));
      return;
    }
    var cpuH = N * runs * p.ms / 3.6e6, wallH = cpuH / p.cores;
    var ok = isFinite(wallH) && wallH <= p.days * 24 * 0.5;
    updateBudget(p, N, runs, wallH, ok, plan.sparse);
    if (!isFinite(N)) {
      verdict = {
        en: 'Impossible: the systematic floor meets or exceeds the target. Reduce the systematic or loosen the target.',
        zh: '无法达到：系统误差下限已达到或超过目标。请降低系统误差或放宽目标。'
      };
    } else if (plan.sparse) {
      var recommended = plan.safe.toLocaleString('en-US');
      var safeHours = plan.safe * runs * p.ms / (3.6e6 * p.cores), cost = fmtT(safeHours);
      var fits = safeHours <= p.days * 12;
      verdict = {
        en: 'Precision withheld. The nominal sample is too small. For the 95% count rule, generate ' + recommended + ' per setting (' + cost + ' total, ' + (fits ? 'within budget' : 'over budget') + '). Validate the RMS in a pilot.',
        zh: '暂不报告精度。名义样本过小。按 95% 计数准则，每个配置可产生 ' + recommended + ' 个事例（总用时 ' + cost + '，' + (fits ? '在预算内' : '超出预算') + '），并用试跑验证 RMS。'
      };
    } else if (ok) {
      verdict = {
        en: 'Feasible: production uses at most half the time budget, leaving the rest for validation and the defence.',
        zh: '可行：生产最多占用一半时间预算，其余留给验证和答辩。'
      };
    } else {
      verdict = {
        en: 'Not feasible as stated: narrow the question, accept a looser target, or cut configurations.',
        zh: '按现在的设定不可行：收窄问题、放宽目标，或减少配置。'
      };
    }
    var settings = p.pts + ' × (1 + ' + p.vars + ') = ' + runs;
    var rows = [
      { en: 'Events per configuration   ' + N.toLocaleString('en-US'), zh: '每个配置的事例数   ' + N.toLocaleString('en-US') },
      { en: 'Configurations   ' + settings, zh: '配置数   ' + settings },
      { en: 'CPU time   ' + fmtT(cpuH), zh: 'CPU 时间   ' + fmtT(cpuH) },
      { en: 'Wall time on ' + p.cores + ' cores   ' + fmtT(wallH), zh: '墙钟时间（' + p.cores + ' 核）   ' + fmtT(wallH) }
    ];
    if (p.kind === 'mean' && Number.isFinite(N)) {
      var accepted = (N * p.eps).toLocaleString('en-US', { maximumFractionDigits: 3 });
      var needed = plan.required.toLocaleString('en-US'), empty = emptyProbability(p, N);
      if (plan.sparse) rows[0] = { en: 'Nominal events per setting   ' + N.toLocaleString('en-US'),
        zh: '每个配置的名义事例数   ' + N.toLocaleString('en-US') };
      rows.splice(1, 0,
        { en: 'Expected accepted per setting   ' + accepted, zh: '每个配置的预计有效事例数   ' + accepted },
        { en: 'Chance of zero accepted   ' + empty, zh: '零有效事例的概率   ' + empty },
        { en: 'Require ≥ ' + needed + ' accepted with ≥95% probability per setting',
          zh: '每个配置须有 ≥95% 的概率获得至少 ' + needed + ' 个有效事例' });
      rows.push(ok ? { en: 'Computing · Within time budget', zh: '计算 · 在时间预算内' } :
        { en: 'Computing · Over budget', zh: '计算 · 超出时间预算' });
      rows.push(plan.sparse ? { en: 'Statistics · Too few accepted', zh: '统计 · 有效事例不足' } :
        { en: 'Statistics · Count rule met', zh: '统计 · 满足计数准则' });
    }
    showReadout('w12-out', rows, verdict, ok && !plan.sparse ? 'ok' : 'bad');
    var summary = rows.concat([verdict]);
    report(summary.map(function (row) { return G.t(row.en, row.zh); }).join('. '));
  }

  function draw() {
    var p = st.p, lx0 = 2, lx1 = 9;
    if (Number.isFinite(st.N)) {
      lx0 = Math.min(lx0, Math.floor(Math.log10(st.N)));
      lx1 = Math.max(lx1, Math.ceil(Math.log10(st.N)));
    }
    var frame = G.chart(el('w12-plot'), {
      xlo: lx0, xhi: lx1, logX: true, ylo: -4, yhi: 0, logY: true,
      yFormat: function (e) { return Math.pow(10, e + 2) + '%'; },
      xlabel: G.t('Events per configuration', '每个配置的事例数'),
      ylabel: G.t('Relative uncertainty', '相对不确定度')
    });
    if (!frame) return;
    var x = frame.x, L = frame.L, R = frame.R, B = frame.B, T = frame.T;
    function X(n) { return frame.X(Math.log10(n)); }
    function Y(v) { return frame.Y(Math.log10(v)); }
    x.save(); x.beginPath(); x.rect(L, T, R - L, B - T); x.clip();
    /* target band */
    x.fillStyle = G.css('--neu') + '22'; x.fillRect(L, Y(p.prec), R - L, B - Y(p.prec));
    x.strokeStyle = G.css('--neu'); x.setLineDash([5, 4]); x.beginPath(); x.moveTo(L, Y(p.prec)); x.lineTo(R, Y(p.prec)); x.stroke();
    /* systematic floor */
    if (p.sys > 0) { x.setLineDash([2, 3]); x.strokeStyle = G.css('--neg'); x.beginPath(); x.moveTo(L, Y(p.sys)); x.lineTo(R, Y(p.sys)); x.stroke(); }
    x.setLineDash([]);
    /* statistical and total curves */
    [[function (n) { return statRel(p, n); }, G.css('--muted'), 1.2], [function (n) { var s = statRel(p, n); return Math.sqrt(s * s + p.sys * p.sys); }, G.css('--hist'), 2]].forEach(function (k) {
      x.strokeStyle = k[1]; x.lineWidth = k[2]; x.beginPath();
      for (var i = 0; i <= 140; i++) {
        var n = Math.pow(10, lx0 + i / 140 * (lx1 - lx0));
        if (enoughCounts(p, n)) x.lineTo(X(n), Y(k[0](n)));
      }
      x.stroke();
    });
    if (Number.isFinite(st.N) && !st.sparse) { x.fillStyle = G.css('--neg'); x.beginPath(); x.arc(X(st.N), Y(p.prec), 5, 0, 2 * Math.PI); x.fill(); }
    x.restore();
    frame.axes();
  }

  /* defence weights, Definition 12.2 */
  var W = [['w12-g1', 20], ['w12-g2', 20], ['w12-g3', 25], ['w12-g4', 15], ['w12-g5', 10], ['w12-g6', 10]];
  function grade() {
    var tot = 0;
    W.forEach(function (k) { var v = +el(k[0]).value; el(k[0] + '-out').textContent = v; tot += v * k[1] / 100; });
    el('w12-score-summary').textContent = tot.toFixed(1) + ' / 100';
    el('w12-grade').innerHTML = G.bi({ en: 'Weighted grade', zh: '加权总分' }) + '   <b>' + tot.toFixed(1) + '</b> / 100';
  }

  function labelObservables() {
    var options = el('w12-kind').options;
    var both = G.lang === 'both';
    var room = el('w12-kind').clientWidth / parseFloat(getComputedStyle(el('w12-kind')).fontSize);
    if (room < 15) {
      options[0].textContent = both ? 'ε · 效率' : G.t('Efficiency', '效率');
      options[1].textContent = both ? 'Mean · 均值' : G.t('Mean', '均值');
      return;
    }
    options[0].textContent = (both ? 'Efficiency · 效率' : G.t('Efficiency', '效率')) + ' ε = k/N';
    options[1].textContent = both ? 'Mean · 事例均值' : G.t('Mean per event', '事例均值');
  }
  G.onRedraw(labelObservables);
  labelObservables();
  G.onRedraw(function () { if (st) { run(); } });
  ['w12-prec', 'w12-sys', 'w12-eps', 'w12-r', 'w12-ms', 'w12-cores', 'w12-pts', 'w12-vars', 'w12-days'].forEach(function (id) { el(id).addEventListener('input', run); });
  el('w12-kind').addEventListener('change', run);
  W.forEach(function (k) { el(k[0]).addEventListener('input', grade); });
  el('w12-ex-a').addEventListener('click', function () { [['w12-g1', 80], ['w12-g2', 95], ['w12-g3', 20], ['w12-g4', 70], ['w12-g5', 80], ['w12-g6', 100]].forEach(function (k) { el(k[0]).value = k[1]; }); grade(); });
  el('w12-ex-b').addEventListener('click', function () { [['w12-g1', 85], ['w12-g2', 60], ['w12-g3', 90], ['w12-g4', 80], ['w12-g5', 75], ['w12-g6', 55]].forEach(function (k) { el(k[0]).value = k[1]; }); grade(); });
  run(); grade();

  // A draft belongs to this tab. Saving deliberately replaces the browser's shared checkpoint.
  var fields = Array.from(document.querySelectorAll('#s-toy .controls :is(input[type=range],select)'));
  var savedKey = 'w12.plan.v1', draftKey = 'g4c.w12.draft.v1';
  function values() {
    var record = {};
    fields.forEach(function (input) { record[input.id] = input.value; });
    return record;
  }
  var defaults = values();
  function valid(record) {
    if (!record || typeof record !== 'object') return false;
    return fields.every(function (input) {
      var value = record[input.id];
      if (typeof value !== 'string') return false;
      if (input.tagName === 'SELECT') return value === 'eff' || value === 'mean';
      var probe = input.cloneNode(false);
      probe.value = value;
      return value === probe.value;
    });
  }
  function apply(record) {
    fields.forEach(function (input) { input.value = record[input.id]; });
    run(); runMu(); grade();
  }
  var messages = {
    start: { en: 'Save all three tools in this browser. Export the current inputs and assumptions for your proposal.',
      zh: '可在本浏览器保存三项工具的设置，也可将当前输入和假设导出用于提案。' },
    changed: { en: 'Draft kept in this tab. Save the plan to reopen it in a new tab.',
      zh: '草稿暂存于此标签页。保存后可在新标签页恢复。' },
    saved: { en: 'Plan saved in this browser.', zh: '计划已保存在本浏览器。' },
    draft: { en: 'Draft restored for this tab.', zh: '已恢复本标签页的草稿。' },
    restored: { en: 'Saved plan restored.', zh: '已恢复保存的计划。' },
    reset: { en: 'Inputs reset. Any saved plan is still available.', zh: '已恢复默认值，之前保存的计划仍可使用。' },
    blocked: { en: 'Browser storage unavailable. Export a copy before leaving.',
      zh: '浏览器无法存储，请在离开前导出副本。' },
    other: { en: 'The saved plan changed in another tab. Restore it or keep editing these inputs.',
      zh: '另一个标签页已更改保存的计划。可恢复新计划或继续编辑当前输入。' },
    invalid: { en: 'The saved inputs are incomplete or out of range. Check your settings and save again.',
      zh: '保存的输入不完整或超出范围。请检查设置并重新保存。' }
  };
  function status(key) {
    var node = el('w12-status');
    if (node.dataset.message !== key) {
      node.dataset.message = key;
      node.innerHTML = G.bi(messages[key]);
    }
  }
  function draft(key) {
    try {
      sessionStorage.setItem(draftKey, JSON.stringify(values()));
      status(key || 'changed');
    } catch (_) { status('blocked'); }
  }
  function checkpoint() {
    var record = G.load(savedKey, null);
    el('w12-restore').disabled = !valid(record);
    return record;
  }
  function resume() {
    var record = checkpoint(), current = null;
    try { current = JSON.parse(sessionStorage.getItem(draftKey)); }
    catch (_) {
      if (valid(record)) apply(record);
      status('blocked');
      return;
    }
    if (valid(current)) {
      apply(current);
      status(valid(record) && fields.every(function (f) { return current[f.id] === record[f.id]; }) ? 'restored' : 'draft');
    } else if (valid(record)) {
      apply(record);
      status('restored');
    } else status(record || current ? 'invalid' : 'start');
  }
  el('w12-save').addEventListener('click', function () {
    var record = values();
    try {
      record.r11Report = { en: planText('en'), zh: planText('zh') };
      localStorage.setItem('g4c.' + savedKey, JSON.stringify(record));
      window.dispatchEvent(new CustomEvent('g4c:evidence'));
      checkpoint();
      draft('saved');
    } catch (_) { status('blocked'); }
  });
  el('w12-restore').addEventListener('click', function () {
    var record = checkpoint();
    if (!valid(record)) { status('invalid'); return; }
    apply(record);
    draft('restored');
  });
  el('w12-reset').addEventListener('click', function () {
    apply(defaults);
    draft('reset');
  });
  window.addEventListener('storage', function (event) {
    if (event.key !== null && event.key !== 'g4c.' + savedKey) return;
    checkpoint();
    status('other');
  });
  fields.forEach(function (field) {
    field.addEventListener(field.tagName === 'SELECT' ? 'change' : 'input', function () { draft(); });
  });
  ['w12-ex-a', 'w12-ex-b'].forEach(function (id) {
    el(id).addEventListener('click', function () { draft(); });
  });
  resume();

  // Build each language from its own text nodes, including hidden translations.
  // The notebook can then export an unchanged checkpoint on any course page.
  function planText(language) {
    var en = language === 'en', selector = '[lang="' + (en ? 'en' : 'zh-Hans') + '"]';
    function translated(node) {
      return Array.from(node.querySelectorAll(selector)).map(function (n) {
        var copy = n.cloneNode(true), note = copy.querySelector('.verdict');
        if (note) note.before(document.createTextNode('  \n'));
        return copy.textContent.trim().replace(/([^ ])\n/g, '$1  \n');
      }).join('\n');
    }
    var lines = [];
    var groups = [['w12-budget', 'w12-out', 'w12-model'], ['w12-exposure', 'w12m-out', 'w12-flux'], ['w12-defence', 'w12-grade', null]];
    groups.forEach(function (group, i) {
      lines.push('', '### ' + translated(el(group[0])), '');
      fields.forEach(function (input) {
        var section = input.id.startsWith('w12m-') ? 1 : input.id.startsWith('w12-g') ? 2 : 0;
        if (section !== i || (input.id === 'w12-r' && el('w12-kind').value === 'eff')) return;
        var label = input.closest('label').querySelector('.ctl-row > span' + selector).textContent;
        var value;
        if (input.id === 'w12-kind') {
          value = input.value === 'eff' ? (en ? 'Efficiency ε = k/N' : '效率 ε = k/N') : (en ? 'Mean per event' : '事例均值');
        } else value = el(input.id + '-out').textContent;
        if (input.id === 'w12m-tr') value += ' (10^' + input.value + ')';
        lines.push('- ' + label + ' — ' + value);
      });
      lines.push('', translated(el(group[1])) + (i === 2 ? ' ' + el('w12-score-summary').textContent : ''));
      if (i === 1) lines.push('', 'N = Iᵥ cos²θ × A⊥ × ΔΩ × T × ' + (en ? 'transmission' : '透射率'), '',
        'Z ≈ (ΔN/N) / √(1/N + sys²)');
      if (group[2]) lines.push('', translated(el(group[2])));
    });
    return lines.join('\n').trim();
  }
  function exportPlan() {
    var title = G.lang === 'both' ? 'Week 12 · 提案计划' : G.t('Week 12 · Proposal plan', '第 12 周 · 提案计划');
    var lines = ['# ' + title, '', new Date().toISOString()];
    if (G.lang !== 'zh') lines.push('', planText('en'));
    if (G.lang !== 'en') lines.push('', planText('zh'));
    var file = new Blob([lines.join('\n') + '\n'], { type: 'text/markdown;charset=utf-8' });
    var anchor = document.createElement('a');
    anchor.href = URL.createObjectURL(file);
    anchor.download = 'Geant4-Week12-Plan.md';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(function () { URL.revokeObjectURL(anchor.href); }, 30000);
  }
  el('w12-export').addEventListener('click', exportPlan);

  G.quiz(el('quiz'), 'w12', [
    { prompt: { en: 'Which is a workable research question for a one-week project?', zh: '下面哪个是适合一周项目的研究问题？' },
      opts: [{ en: 'Study every aspect of muon detectors', zh: '研究缪子探测器的方方面面' }, { en: 'How does the two-layer trigger efficiency change when the layer gap grows from 10 to 40 cm, to 1% precision?', zh: '两层触发效率随层间距从 10 cm 增到 40 cm 如何变化，精度 1%？' }, { en: 'Make Geant4 faster', zh: '让 Geant4 更快' }, { en: 'Simulate the SHINE facility', zh: '模拟 SHINE 装置' }],
      a: 1, why: { en: 'It is answerable by simulation, has one observable, a stated precision and a boundary. "If you could use only one sentence to describe your result, what would it be?"', zh: '它能用模拟回答，有一个可观测量、一个明确精度和边界。“如果只能用一句话描述你的结果，你会怎么说？”' } },
    { prompt: { en: 'Your systematic uncertainty is 1.5% and your target is 1%. What do more events buy you?', zh: '系统不确定度为 1.5%，目标是 1%。更多事例能带来什么？' },
      opts: [{ en: 'The target, eventually', zh: '最终能达到目标' }, { en: 'Nothing that reaches the target: the total cannot fall below the systematic floor', zh: '达不到目标：总不确定度不可能低于系统误差下限' }, { en: 'A smaller systematic', zh: '更小的系统误差' }, { en: 'A faster run', zh: '更快的运行' }],
      a: 1, why: { en: 'Total = √(stat² + sys²) ≥ sys. Reduce the systematic (a better model, a calibration, a narrower question) or change the target. The planner above shows the floor.', zh: '总不确定度 = √(stat² + sys²) ≥ sys。要么降低系统误差（更好的模型、刻度、更窄的问题），要么改变目标。上面的规划器显示了这一下限。' } },
    { prompt: { en: 'Two defences: A has elegant code but no comparison with any reference; B has rough code and an honest validation. Under Definition 12.2, which scores higher?', zh: '两场答辩：A 代码优雅但没有与任何参照比较；B 代码粗糙但验证诚实。按定义 12.2，哪个得分更高？' },
      opts: [{ en: 'A, code quality matters most', zh: 'A，代码质量最重要' }, { en: 'B: validation is 25%, code quality and reproducibility 10%', zh: 'B：验证占 25%，代码质量与可复现性占 10%' }, { en: 'They tie', zh: '平分' }, { en: 'Neither passes', zh: '都不及格' }],
      a: 1, why: { en: 'Try the two presets in the weight calculator. A simulation never compared with anything has less scientific value, however clean the code.', zh: '在权重计算器里试试两个预设。一个从未与任何东西比较过的模拟，代码再干净，科学价值也更低。' } },
    { prompt: { en: 'What must every defence\'s boundary statement contain?', zh: '每场答辩的边界声明必须包含什么？' },
      opts: [{ en: 'A list of Geant4 classes used', zh: '所用 Geant4 类的列表' }, { en: 'At least one physically important effect the simulation ignores, and its consequence', zh: '至少一个被模拟忽略的重要物理效应及其后果' }, { en: 'The CPU model', zh: 'CPU 型号' }, { en: 'Nothing; boundaries weaken a talk', zh: '不需要；边界会削弱报告' }],
      a: 1, why: { en: 'And with musrSim, one application-specific behaviour verified against the installed source. Course-W10-a (no spin in the decay) is exactly such a behaviour.', zh: '如果用了 musrSim，还要有一个对照已安装源码核实过的应用特有行为。Course-W10-a（衰变中没有自旋）正是这样的行为。' } },
    { prompt: { en: 'An evaluator clones your repository. What must reproduce the headline number without asking you anything?', zh: '评审克隆了你的仓库。不问你任何问题，要复现核心数字需要什么？' },
      opts: [{ en: 'The slides', zh: '幻灯片' }, { en: 'Source and macros at a tagged commit, the Geant4/ROOT versions, the seed strategy and the analysis script', zh: '某个标签提交下的源码与宏、Geant4/ROOT 版本、种子策略以及分析脚本' }, { en: 'The ROOT files only', zh: '只要 ROOT 文件' }, { en: 'A screenshot of the plot', zh: '图的截图' }],
      a: 1, why: { en: 'This is the 10% for code quality and reproducibility, checked by actually rebuilding. repro_check.sh on this page is the minimal version.', zh: '这就是代码质量与可复现性的 10%，通过实际重新编译来检查。本页的 repro_check.sh 是最简版本。' } }
  ]);
  G.progress('w12');
  G.pager(el('pager'), 12);
})();
