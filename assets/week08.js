/* Week 08 — toy event stream through the simulation-to-data chain (Week 8 lesson).
   TOY MODEL, not Geant4. Events follow the week08 app: cos^2-crossing muons from a 30 x 30 cm
   plane 10 cm above the top counter; two 10 x 10 x 1 cm counters 20 cm apart. Energy deposit:
   Moyal approximation to the Landau distribution (MPV 1.78 MeV per cm and width 0.086 MeV, the
   Week 5 values from our Geant4 run; scaled by path length); digitization as in Week 5 (25 p.e./MeV, 4 ADC counts per p.e., pedestal 50,
   noise 3 counts). Events are dealt to worker threads at random. The output-file behaviour
   (per-thread files without SetNtupleMerging, an unreadable file without Write/CloseFile)
   is what we observed with Geant4 11.4; the toy only reproduces it. */
(function () {
  'use strict';
  var G = window.G4C, SEED = 20261025, N = 20000;
  var el = function (id) { return document.getElementById(id); };
  var report = G.plotSummary({
    'w8-display': '事例如何分配到工作线程并写入输出文件',
    'w8-hist': '触发事例的 ADC 能谱'
  });

  // Intersect the ray with all three slab intervals in cm. A tangent has
  // zero path length. A ray may enter the side and never cross the midplane.
  function slab(x, y, tx, ty, dz, c) {
    var lo = dz - 0.5, hi = dz + 0.5;
    function clip(v, slope) {
      if (!slope) return Math.abs(v) < 5;
      var a = (-5 - v) / slope, b = (5 - v) / slope;
      lo = Math.max(lo, Math.min(a, b));
      hi = Math.min(hi, Math.max(a, b));
      return hi > lo;
    }
    return clip(x, tx) && clip(y, ty) ? (hi - lo) / c : 0;
  }

  function response(lengths, c, r) {
    var edep = [0, 0], adc = [0, 0], t = [0, 0];
    lengths.forEach(function (length, k) {
      if (length <= 0) return;
      var z = r.gauss(), moy = -Math.log(z * z + 1e-12);
      edep[k] = length * Math.max(0.05, 1.78 + 0.086 * moy);
    });
    for (var k = 0; k < 2; k++) {
      var evis = edep[k] / (1 + 0.0126 * 1.9), mu = 25 * evis, pe = 0;
      if (mu > 30) pe = Math.max(0, Math.round(mu + Math.sqrt(mu) * r.gauss()));
      else { var L = Math.exp(-mu), p = 1; do { pe++; p *= r(); } while (p > L); pe--; }
      adc[k] = 50 + 4 * pe + 3 * r.gauss();
      t[k] = (k ? 20 / c / 29.98 : 0) + 0.5 * r.gauss();
    }
    var a0 = adc[0] > 70, a1 = adc[1] > 70, co = a0 && a1 && Math.abs(t[0] - t[1]) < 20;
    return { edep: edep, adc: adc, t: t, word: (a0 ? 1 : 0) | (a1 ? 2 : 0) | (co ? 4 : 0), trig: co };
  }

  function gen() {
    var r = G.rng(SEED), edge = G.rng(SEED + 1), ev = [];
    for (var i = 0; i < N; i++) {
      var c = Math.pow(r(), 0.25), s = Math.sqrt(1 - c * c), ph = 2 * Math.PI * r();
      var x = (r() * 2 - 1) * 15, y = (r() * 2 - 1) * 15, tx = s / c * Math.cos(ph), ty = s / c * Math.sin(ph);
      var mid = [10, 30].map(function (dz) {
        return Math.abs(x + tx * dz) < 5 && Math.abs(y + ty * dz) < 5 ? 1 / c : 0;
      });
      var paths = [slab(x, y, tx, ty, 10, c), slab(x, y, tx, ty, 30, c)];
      // Pair the finite-volume study with the original midplane exercise.
      // Its random sequence sets the rays and workers. Re-digitise changed
      // paths separately so extra Poisson draws cannot change the next ray.
      var control = response(mid, c, r);
      var changed = paths[0] !== mid[0] || paths[1] !== mid[1];
      var record = changed ? response(paths, c, edge) : control;
      record.id = i; record.thread = 0; record.u = r();
      record.mid = mid[0] > 0 && mid[1] > 0;
      record.cross = paths[0] > 0 && paths[1] > 0;
      ev.push(record);
    }
    return ev;
  }
  var EV = gen();

  function params() { return { threads: +el('w8-thr').value, merge: el('w8-merge').checked, close: el('w8-close').checked, truthInDaq: el('w8-truth').checked, readOne: el('w8-readone').checked }; }
  function compute() {
    var P = params(), nt = P.threads;
    EV.forEach(function (e) { e.thread = Math.min(nt - 1, Math.floor(e.u * nt)); });
    var files = [];
    if (P.merge || nt === 1) files.push({ name: 'muons.root', threads: null });
    else for (var i = 0; i < nt; i++) files.push({ name: 'muons_t' + i + '.root', threads: i });
    files.forEach(function (f) {
      var rows = EV.filter(function (e) { return f.threads === null || e.thread === f.threads; });
      f.truth = rows.length; f.daq = rows.filter(function (e) { return e.trig; }).length;
      f.readable = P.close;
      f.sizeKB = Math.round((f.truth * 0.022 + f.daq * 0.06) * 10) / 10;
    });
    /* what read_muons.py sees */
    var out = [], ok = true, trig = null, geometry = '';
    var main = files.filter(function (f) { return f.name === 'muons.root'; })[0];
    var target = main || (P.readOne ? files[0] : null);
    if (!target) { out.push(['bad', 'FileNotFoundError: muons.root (the run wrote ' + files.map(function (f) { return f.name; }).join(', ') + ')']); ok = false; }
    else if (!target.readable) { out.push(['bad', target.name + ' exists (' + target.sizeKB + ' kB) but holds no readable trees: uproot finds 0 keys']); ok = false; }
    else {
      var rows = EV.filter(function (e) { return target.threads === null || e.thread === target.threads; });
      trig = rows.filter(function (e) { return e.trig; });
      var mid = rows.filter(function (e) { return e.mid; }).length;
      var crossed = rows.filter(function (e) { return e.cross; }).length;
      geometry = G.t('Both midplanes ', '穿过两个中面 ') + mid +
        G.t(' · Both volumes ', ' · 穿过两块闪烁体 ') + crossed +
        G.t(' · Recorded ', ' · 记录 ') + trig.length;
      var eff = trig.length / rows.length, err = Math.sqrt(eff * (1 - eff) / rows.length);
      out.push([target.threads === null ? 'ok' : 'warn', 'events generated (truth rows)   ' + rows.length + (target.threads === null ? '' : '   ← thread ' + target.threads + ' only, of ' + N)]);
      out.push(['ok', 'events recorded  (daq rows)     ' + trig.length]);
      out.push(['ok', 'trigger efficiency              ' + eff.toFixed(4) + ' +/- ' + err.toFixed(4)]);
      var m0 = 0; trig.forEach(function (e) { m0 += e.adc[0]; }); m0 /= Math.max(1, trig.length);
      out.push(['ok', 'mean ADC top                    ' + m0.toFixed(1)]);
      if (P.truthInDaq) { out.push(['warn', 'daq tree also has Edep0_MeV: no hardware analogue. The lab decoder cannot fill it,']); out.push(['warn', 'so any cut on it makes simulation and data disagree by construction.']); ok = false; }
      if (target.threads !== null) ok = false;
    }
    var summary = nt + G.t(nt === 1 ? ' thread, ' : ' threads, ', ' 个线程，') +
      files.length + G.t(files.length === 1 ? ' output file. ' : ' output files. ', ' 个输出文件。');
    if (!target) summary += G.t('Reader cannot find muons.root.', '找不到 muons.root。');
    else if (!target.readable) summary += G.t('No readable trees. Close the file.', '没有可读的数据树，请先关闭文件。');
    else {
      summary += geometry + '. ' + target.name + G.t(' recorded ', ' 记录了 ') + trig.length + ' / ' + rows.length +
        G.t(' events. Mean ADC ', ' 个事例。平均 ADC ') + m0.toFixed(1);
      if (P.truthInDaq) summary += G.t('. The DAQ contains simulated truth.', '。DAQ 含有模拟真值。');
    }
    return { P: P, files: files, out: out, ok: ok, summary: summary, lang: G.lang,
      geometry: geometry, triggered: trig, filename: target && target.name };
  }

  var st;
  var COLS = [G.css('--display-pos'), G.css('--display-neu'), G.css('--thread-amber'), G.css('--display-neg'),
    G.css('--thread-violet'), G.css('--thread-cyan'), G.css('--thread-peach'), G.css('--display-fg')];
  function drawStream() {
    var c = el('w8-display'), r = G.size(c), x = r[0], w = r[1], h = r[2];
    if (!w) return;
    x.fillStyle = G.css('--display-bg'); x.fillRect(0, 0, w, h);
    // On narrow canvases the event sample and reader frame the worker → file
    // mapping vertically, leaving the full row width for filenames and counts.
    var compact = w < 660;
    var workerX = compact ? 10 : w * 0.24;
    var fileX = compact ? Math.max(106, Math.min(w * 0.46, w - 174)) : w * 0.5;
    var readerX = compact ? 10 : w - 120;
    var headerY = compact ? 78 : 18;
    var top = headerY + 12, bottom = h - (compact ? 40 : 14);
    var nt = st.P.threads;
    var lane = (bottom - top) / nt;
    var fileLane = (bottom - top) / st.files.length;
    x.font = G.plotFonts.label;
    x.textAlign = 'left';
    x.fillStyle = G.css('--display-det-hi');
    x.fillText(G.t('events', '事件'), 10, 18);
    x.fillText(G.t('worker threads', '工作线程'), workerX, headerY, fileX - workerX - 6);
    x.fillText(G.t('output files', '输出文件'), fileX, headerY);
    x.fillText('read_muons.py', readerX, compact ? h - 12 : 18);

    var columns = compact ? 30 : 10;
    var pitch = compact ? (w - 20) / columns : 9;
    var hit = G.css('--hit');
    for (var i = 0; i < 120; i++) {
      var e = EV[i], ex = 10 + (i % columns) * pitch, ey = 28 + Math.floor(i / columns) * 9;
      x.fillStyle = e.trig ? hit : COLS[e.thread];
      x.globalAlpha = e.trig ? 1 : 0.55;
      x.fillRect(ex, ey, 6, 6);
    }
    x.globalAlpha = 1;

    var counts = new Array(nt).fill(0);
    EV.forEach(function (event) { counts[event.thread]++; });
    var from = workerX + 78, to = fileX - 8, mid = (from + to) / 2;
    for (var t = 0; t < nt; t++) {
      var y = top + (t + 0.5) * lane;
      var fileY = top + (st.files.length === 1 ? 0.5 : t + 0.5) * fileLane;
      x.strokeStyle = COLS[t]; x.lineWidth = 1.5;
      x.beginPath(); x.moveTo(compact ? workerX : 105, y); x.lineTo(from, y);
      x.bezierCurveTo(mid, y, mid, fileY, to, fileY); x.stroke();
      x.fillStyle = COLS[t];
      x.fillText('G4WT' + t + '  ' + counts[t], workerX, y - 5, from - workerX);
    }
    var fileWidth = (compact ? w : readerX) - fileX - 8;
    st.files.forEach(function (f, k) {
      var y = top + (k + 0.5) * fileLane;
      x.fillStyle = G.css(f.readable ? '--display-fg' : '--display-neg');
      x.fillText(f.name, fileX, y - 5, fileWidth);
      x.fillStyle = G.css('--display-det-hi');
      x.fillText(f.readable ? 'daq ' + f.daq + ' · truth ' + f.truth : G.t('no keys', '无可读树'), fileX, y + 10, fileWidth);
    });
    x.fillStyle = G.css(st.ok ? '--display-neu' : '--display-neg');
    if (compact) x.textAlign = 'right';
    x.fillText(st.ok ? G.t('chain OK', '链路正常') : G.t('chain broken', '链路断开'),
      compact ? w - 10 : readerX, compact ? h - 12 : h / 2);
  }
  function drawOut() {
    report(st.summary);
    el('w8-crossings').textContent = st.geometry;
    el('w8-crossings').hidden = !st.geometry;
    el('w8-out').innerHTML = st.out.map(function (l) { return '<span class="' + (l[0] === 'bad' ? 'bad' : l[0] === 'warn' ? 'p' : '') + '">' + l[1] + '</span>'; }).join('\n');
    /* ADC histogram of the triggered events in what was read */
    var rows = st.triggered;
    G.showPlot(el('w8-hist'), !!(rows && rows.length));
    if (!rows || !rows.length) {
      el('w8-status').textContent = rows ? G.t('No triggered events.', '没有触发事例。') : st.summary;
      return;
    }
    el('w8-status').textContent = st.filename + G.t(' · triggered events', ' · 触发事例');
    var nb = 60, lo = 0, hi = 600, bins = new Array(nb).fill(0), s = 0, s2 = 0;
    rows.forEach(function (e) { var b = Math.floor((e.adc[0] - lo) / (hi - lo) * nb); if (b >= 0 && b < nb) bins[b]++; s += e.adc[0]; s2 += e.adc[0] * e.adc[0]; });
    var m = s / rows.length;
    G.hist(el('w8-hist'), { bins: bins, lo: lo, hi: hi, name: 'ch0_adc', xlabel: G.t('ch0_adc, triggered events [ADC counts]', 'ch0_adc，触发事例 [ADC 计数]'), ylabel: G.t('events / bin', '事例数 / bin'),
      stats: [['Entries', String(rows.length)], ['Mean', m.toFixed(1)], ['Std Dev', Math.sqrt(s2 / rows.length - m * m).toFixed(1)]] });
  }
  function run() { el('w8-thr-out').textContent = el('w8-thr').value; st = compute(); drawStream(); drawOut(); }
  G.onRedraw(function () {
    if (st.lang !== G.lang) st = compute();
    drawStream();
    drawOut();
  });
  ['w8-thr', 'w8-merge', 'w8-close', 'w8-truth', 'w8-readone'].forEach(function (id) { el(id).addEventListener(id === 'w8-thr' ? 'input' : 'change', run); });
  run();

  G.quiz(el('quiz'), 'w08', [
    { prompt: { en: 'A two-thread run without <code>SetNtupleMerging(true)</code> finishes. What is on disk?', zh: '一个未调用 <code>SetNtupleMerging(true)</code> 的双线程运行结束后，磁盘上有什么？' },
      opts: [{ en: 'muons.root with all events', zh: '包含全部事例的 muons.root' }, { en: 'muons_t0.root and muons_t1.root, and no muons.root', zh: 'muons_t0.root 和 muons_t1.root，没有 muons.root' }, { en: 'muons.root with half the events', zh: '只含一半事例的 muons.root' }, { en: 'Nothing', zh: '什么都没有' }],
      a: 1, why: { en: 'Each worker writes its own ntuple file. Our Geant4 11.4 run gave muons_t0.root (10,130 truth rows) and muons_t1.root (9,870). Histograms are merged automatically; ntuples need the explicit opt-in.', zh: '每个工作线程写自己的 ntuple 文件。我们的 Geant4 11.4 运行生成了 muons_t0.root（truth 10,130 行）和 muons_t1.root（9,870 行）。直方图自动合并，ntuple 需要显式开启。' } },
    { prompt: { en: 'You forget <code>CloseFile()</code>. What happens?', zh: '忘了调用 <code>CloseFile()</code>，会怎样？' },
      opts: [{ en: 'Geant4 prints an error', zh: 'Geant4 打印错误' }, { en: 'A file of normal size appears, but it holds no readable trees, and nothing warns you', zh: '出现一个大小正常的文件，但其中没有可读的树，而且没有任何警告' }, { en: 'The file is complete; closing is optional', zh: '文件完整，关闭是可选的' }, { en: 'The run crashes', zh: '运行崩溃' }],
      a: 1, why: { en: 'In our test the file was 404 kB and uproot found 0 keys. A file that "won\'t open" or a count that "doesn\'t add up": check Write/CloseFile and MT merging first.', zh: '在我们的测试中文件有 404 kB，uproot 却找不到任何键。文件“打不开”或计数“对不上”时，先检查 Write/CloseFile 和多线程合并。' } },
    { prompt: { en: 'Why keep <code>Edep0_MeV</code> out of the <code>daq</code> tree?', zh: '为什么不把 <code>Edep0_MeV</code> 放进 <code>daq</code> 树？' },
      opts: [{ en: 'To save disk space', zh: '为了节省磁盘空间' }, { en: 'The hardware cannot measure it, so the same analysis could not run on real data', zh: '硬件测不到它，同一个分析就无法在真实数据上运行' }, { en: 'ROOT cannot store doubles', zh: 'ROOT 不能存双精度数' }, { en: 'It is always zero', zh: '它总是零' }],
      a: 1, why: { en: 'DAQ parity: the detector-facing record has exactly the fields a real digitizer writes. Truth goes in a separate tree, for debugging and efficiency studies, never for selections the real analysis must also make.', zh: 'DAQ 一致性：面向探测器的记录只包含真实数字化器会写出的字段。真值放在单独的树里，用于调试和效率研究，绝不用于真实分析也必须做的选择。' } },
    { prompt: { en: 'read_muons.py gives the same efficiency as the RunAction printout. What does that prove?', zh: 'read_muons.py 给出的效率与 RunAction 打印值相同，这证明了什么？' },
      opts: [{ en: 'The physics model is correct', zh: '物理模型正确' }, { en: 'The Geant4 → ROOT → Python chain carried that observable without loss', zh: 'Geant4 → ROOT → Python 链路无损地传递了这个可观测量' }, { en: 'The detector is efficient', zh: '探测器效率高' }, { en: 'Nothing', zh: '什么都没证明' }],
      a: 1, why: { en: 'It is an end-to-end consistency check of serialisation, not a validation of physics or detector response. Validation against independent data comes in Week 11.', zh: '这是对序列化过程的端到端一致性检查，不是对物理或探测器响应的验证。与独立数据的验证在第 11 周进行。' } },
    { prompt: { en: 'In a two-thread run, a plain <code>G4int</code> counter in RunAction prints on the master…', zh: '双线程运行中，RunAction 里普通的 <code>G4int</code> 计数器在主线程上打印出……' },
      opts: [{ en: 'The total of both threads', zh: '两个线程的总和' }, { en: 'Zero, because the master processes no events', zh: '零，因为主线程不处理事例' }, { en: 'Thread 0\'s count', zh: '线程 0 的计数' }, { en: 'A random number', zh: '一个随机数' }],
      a: 1, why: { en: 'Each worker has its own RunAction; the master\'s copy never sees an event. G4Accumulable values are summed into the master by G4AccumulableManager::Merge(), which the week08 RunAction uses.', zh: '每个工作线程有自己的 RunAction，主线程的那一份从不处理事例。G4Accumulable 的值由 G4AccumulableManager::Merge() 汇总到主线程，week08 的 RunAction 就是这样做的。' } }
  ]);
  G.progress('w08');
  G.pager(el('pager'), 8);
})();
