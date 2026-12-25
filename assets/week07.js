/* Week 07 — toy tracker–magnet–tracker spectrometer (Week 7 lesson).
   TOY MODEL, not Geant4. Same layout as the week07 app: planes at z = -1.0, -0.8, -0.6 and
   +0.6, +0.8, +1.0 m, a dipole from z = -0.5 to +0.5 m (length L) with field B along y.
   In the field the track is an exact circle (sin(theta) grows linearly with z, slope 1/R,
   R = p / (0.2998 B)). Multiple scattering: a Gaussian angle kick at each silicon plane
   (Highland formula, PDG RPP 2024 Eq. 34.16 with beta = 1) plus one kick per air gap; energy loss ignored.
   Hits are smeared by the plane resolution. Reconstruction: two straight-line fits (default) or
   a single quadratic through all six hits (biased for this layout). */
(function () {
  'use strict';
  var G = window.G4C, SEED = 20261024, KC = 0.299792458;
  var ZP = [-1.0, -0.8, -0.6, 0.6, 0.8, 1.0], ZM0 = -0.5, ZM1 = 0.5, Z0 = -1.2;
  // x–z slice at y = 0. The field and the silicon share the same half-width.
  var HALF = 0.50, WORLD = 1.50;
  // Largest sin(exit angle) that puts the normal-incidence ray on plane 6.
  // In the field x = L tan(theta/2), then x increases by drift tan(theta).
  var maxSine = (function () {
    var lo = 0, hi = 1;
    for (var i = 0; i < 50; i++) {
      var mid = (lo + hi) / 2, cos = Math.sqrt(1 - mid * mid);
      var x = (ZM1 - ZM0) * mid / (1 + cos) + (ZP[5] - ZM1) * mid / cos;
      if (x <= HALF) lo = mid; else hi = mid;
    }
    return lo;
  })();
  var X0_SI = 0.0937, X0_AIR = 303.9;         /* radiation lengths [m] (PDG) */
  /* our Geant4 11.4 results (1,000 mu- each, sigma_x = 50 um, Si 300 um, B = 1.5 T) */
  var G4RES = [[1.101, 0.0040], [2.103, 0.0031], [5.105, 0.0042], [10.105, 0.0064], [20.105, 0.0113]];
  var el = function (id) { return document.getElementById(id); };
  var report = G.plotSummary({
    'w7-display': '谱仪俯视图，含径迹、击中和拟合直线',
    'w7-hist': '相对动量残差分布',
    'w7-curve': '动量分辨率随动量的变化，双对数坐标'
  });

  function highland(p, xX0) { if (xX0 <= 0) return 0; return 0.0136 / p * Math.sqrt(xX0) * (1 + 0.038 * Math.log(xX0)); }
  function params() {
    return { p: Math.pow(10, +el('w7-p').value), B: +el('w7-B').value, sig: +el('w7-sig').value * 1e-6, tsi: +el('w7-t').value * 1e-6, method: el('w7-method').value };
  }
  /* propagate one track; returns hits [{z,x}] and a polyline for drawing */
  function track(p, P, r, keepPath) {
    var R = P.B > 0 ? p / (KC * P.B) : Infinity;
    var z = Z0, x = 0, s = 0, path = keepPath ? [[z, x]] : null, hits = [];
    var stops = ZP.slice(0, 3).concat([ZM0, 0, ZM1]).concat(ZP.slice(3)).sort(function (a, b) { return a - b; });
    var zPrev = Z0, exit = null;
    for (var j = 0; j < stops.length; j++) {
      var zs = stops[j];
      /* move from z to zs, with curvature only inside [ZM0, ZM1] */
      var nsub = keepPath ? 12 : 1;
      for (var k = 1; k <= nsub; k++) {
        var zn = z + (zs - z) * (1 / (nsub - k + 1));
        var inField = !exit && z >= ZM0 - 1e-9 && zn <= ZM1 + 1e-9 && isFinite(R);
        if (inField) {
          var s1 = s + (zn - z) / R, cos = Math.sqrt(1 - s * s);
          // Solve for the side wall on the forward arc before testing the
          // longitudinal turning point. Truncating the field changes the slope.
          var cosEdge = cos - (HALF - x) / R;
          var sinEdge = cosEdge > 0 ? Math.sqrt(1 - cosEdge * cosEdge) : Infinity;
          if (s1 >= sinEdge) {
            z += R * (sinEdge - s);
            x = HALF; s = sinEdge;
            exit = [z, x, s];
            if (path) path.push([z, x]);
          } else if (s1 >= 1) {
            if (path) path.push([z + R * (1 - s), x + R * cos]);
            return { hits: hits, path: path, turned: true };
          } else {
            x += R * (cos - Math.sqrt(1 - s1 * s1));
            s = s1;
            z = zn;
          }
        }
        if (zn > z) {
          var slope = s / Math.sqrt(1 - s * s);
          if (Math.abs(x + (zn - z) * slope) >= WORLD) {
            var edge = Math.sign(slope) * WORLD;
            if (path) path.push([z + (edge - x) / slope, edge]);
            return { hits: hits, path: path, exit: exit };
          }
          x += (zn - z) * slope;
        }
        z = zn;
        if (path) path.push([z, x]);
      }
      /* scattering kicks */
      var th = Math.asin(s), air = highland(p, (zs - zPrev) / X0_AIR), isPlane = ZP.indexOf(zs) >= 0;
      var active = isPlane && Math.abs(x) <= HALF;
      var kick = Math.sqrt(air * air + (active ? Math.pow(highland(p, P.tsi / X0_SI), 2) : 0));
      th += kick * r.gauss(); s = Math.sin(th);
      // Reserve a noise draw at each plane so an edge miss does not
      // reshuffle all subsequent rays in the common-seed comparison.
      var smear = isPlane ? r.gauss() : 0;
      if (active) hits.push({ z: zs, x: x, xm: x + P.sig * smear });
      if (Math.cos(th) <= 0) break;
      zPrev = zs;
    }
    return { hits: hits, path: path, exit: exit };
  }
  function slope(h) { var zm = 0, xm = 0; h.forEach(function (q) { zm += q.z; xm += q.xm; }); zm /= h.length; xm /= h.length; var a = 0, b = 0; h.forEach(function (q) { a += (q.z - zm) * (q.xm - xm); b += (q.z - zm) * (q.z - zm); }); return { t: a / b, zm: zm, xm: xm }; }
  function recTwo(h, P) {
    var a = slope(h.slice(0, 3)), b = slope(h.slice(3));
    var d = b.t / Math.sqrt(1 + b.t * b.t) - a.t / Math.sqrt(1 + a.t * a.t);
    return { p: KC * P.B * (ZM1 - ZM0) / Math.abs(d), a: a, b: b };
  }
  function recQuad(h, P) {   /* least squares x = c2 z^2 + c1 z + c0 */
    var S = [0, 0, 0, 0, 0], T = [0, 0, 0];
    h.forEach(function (q) { var z = q.z, zz = 1; for (var i = 0; i < 5; i++) { S[i] += zz; zz *= z; } T[0] += q.xm; T[1] += q.xm * z; T[2] += q.xm * z * z; });
    var M = [[S[0], S[1], S[2]], [S[1], S[2], S[3]], [S[2], S[3], S[4]]];
    var det = function (m) { return m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]); };
    var D = det(M), M2 = M.map(function (row, i) { return [row[0], row[1], T[i]]; });
    var c2 = det(M2) / D;
    return { p: KC * P.B / Math.abs(2 * c2), c2: c2 };
  }
  function residuals(p, P, rng, n) {
    var values = [];
    for (var i = 0; i < n; i++) {
      var h = track(p, P, rng, false).hits;
      if (h.length !== ZP.length) continue;
      var fit = P.method === 'quad' ? recQuad(h, P) : recTwo(h, P);
      if (isFinite(fit.p)) values.push((fit.p - p) / p);
    }
    return values;
  }

  var st;
  function simulate() {
    var P = params(), N = 2000, res = residuals(P.p, P, G.rng(SEED), N);
    var r2 = G.rng(SEED + 1), show = [];
    for (var j = 0; j < 12; j++) show.push(track(P.p, P, r2, true));
    /* resolution vs p, toy points */
    var curve = [], omitted = [], r3 = G.rng(SEED + 2);
    [0.5, 1, 2, 5, 10, 20, 50, 100].forEach(function (pp) {
      var a = residuals(pp, P, r3, 600);
      if (a.length < 2) { omitted.push(pp); return; }
      a.sort(function (u, v) { return u - v; });
      var q16 = a[Math.floor(0.16 * a.length)], q84 = a[Math.floor(0.84 * a.length)];
      curve.push([pp, (q84 - q16) / 2]);
    });
    st = { P: P, res: res, N: N, show: show, curve: curve, omitted: omitted };
  }
  function stats(a) { var s = 0, s2 = 0; a.forEach(function (v) { s += v; s2 += v * v; }); var m = s / a.length; return { mean: m, sd: Math.sqrt(Math.max(0, s2 / a.length - m * m)) }; }
  function median(a) { var b = a.slice().sort(function (u, v) { return u - v; }); return b[Math.floor(b.length / 2)]; }

  var DFG = 'rgba(220,227,232,';
  var trackColor = G.css('--display-neg'), hitColor = G.css('--hit'), fitColor = G.css('--thread-amber');
  function drawDisplay() {
    var c = el('w7-display'), r = G.size(c), x = r[0], w = r[1], h = r[2];
    if (!w) return;
    x.fillStyle = G.css('--display-bg'); x.fillRect(0, 0, w, h);
    var maxX = 0.06; st.show.forEach(function (t) { t.path.forEach(function (q) { maxX = Math.max(maxX, Math.abs(q[1])); }); });
    var font = G.plotFonts.axisTick, fs = parseFloat(font);
    var top = Math.min(0.32 * h, fs * 3 + 13), bottom = h - fs - 10;
    var sx = (w - 40) / 2.4, sy = (bottom - top) / (2 * maxX * 1.08);
    var Zx = function (z) { return 20 + (z - Z0) * sx; }, Xy = function (v) { return (top + bottom) / 2 - v * sy; };
    var edgeTop = Math.max(top, Xy(HALF)), edgeBottom = Math.min(bottom, Xy(-HALF));
    x.fillStyle = 'rgba(115,147,255,0.17)'; x.fillRect(Zx(ZM0), edgeTop, (ZM1 - ZM0) * sx, edgeBottom - edgeTop);
    x.fillStyle = DFG + '0.88)'; x.font = font; x.textAlign = 'center';
    x.fillText('Bᵧ = ' + st.P.B.toFixed(2) + ' T ' + G.t('· out of page', '· 指出纸面'), w / 2, top - 6, w - 20);
    ZP.forEach(function (z) { x.strokeStyle = DFG + '0.72)'; x.beginPath(); x.moveTo(Zx(z), edgeTop); x.lineTo(Zx(z), edgeBottom); x.stroke(); });
    x.fillText(G.t('tracker 1', '径迹室 1'), Zx(-0.8), h - 6, w * 0.36);
    x.fillText(G.t('tracker 2', '径迹室 2'), Zx(0.8), h - 6, w * 0.36);
    x.save(); x.beginPath(); x.rect(0, top, w, bottom - top); x.clip();
    st.show.forEach(function (t, i) {
      var last = i === st.show.length - 1;
      x.globalAlpha = last ? 1 : 0.35; x.strokeStyle = trackColor; x.lineWidth = last ? 2 : 1;
      x.beginPath(); t.path.forEach(function (q, k) { if (k) x.lineTo(Zx(q[0]), Xy(q[1])); else x.moveTo(Zx(q[0]), Xy(q[1])); }); x.stroke();
      if (last) {
        x.fillStyle = hitColor; t.hits.forEach(function (q) { x.beginPath(); x.arc(Zx(q.z), Xy(q.xm), 3, 0, 2 * Math.PI); x.fill(); });
        if (t.hits.length === ZP.length && st.P.method === 'two') {
          var rc = recTwo(t.hits, st.P);
          x.strokeStyle = fitColor; x.setLineDash([5, 4]); x.lineWidth = 1.2;
          [[rc.a, -1.15, 0.1], [rc.b, -0.1, 1.15]].forEach(function (L) { x.beginPath(); x.moveTo(Zx(L[1]), Xy(L[0].xm + L[0].t * (L[1] - L[0].zm))); x.lineTo(Zx(L[2]), Xy(L[0].xm + L[0].t * (L[2] - L[0].zm))); x.stroke(); });
          x.setLineDash([]);
        }
      }
    });
    x.restore();
    x.fillText(G.t('z →  x ↑  ·  x scale ×', 'z →  x ↑  ·  横向比例 ×') + +(sy / sx).toPrecision(2), w / 2, fs + 4, w - 16);
  }
  function drawHist() {
    var P = st.P, dth = KC * P.B * (ZM1 - ZM0) / P.p;
    var count = st.res.length, last = st.show[st.show.length - 1];
    var status = el('w7-acceptance');
    status.textContent = G.t('Six-hit fits ', '六点拟合 ') + count + ' / ' + st.N +
      G.t(' · last displayed track ', ' · 最后一条显示径迹 ') + last.hits.length + ' / 6 ' + G.t('hits', '个击中点');
    if (last.exit) status.textContent += G.t(' · side exit at z = ', ' · 从磁铁侧面离开，z = ') + last.exit[0].toFixed(3) + ' m';
    if (last.turned) status.textContent += G.t(' · turned inside magnet', ' · 在磁铁内折返');
    if (count < st.N) status.textContent += G.t(
      '. Only hits within ±0.50 m count. Raise momentum or lower the field to reach all six sensors.',
      '。只记录 ±0.50 m 以内的击中。请提高动量或降低磁场，使径迹穿过全部六个传感器。');
    G.showPlot(el('w7-hist'), count >= 2);
    if (count < 2) {
      ['w7-defl', 'w7-meas', 'w7-ms', 'w7-tot', 'w7-bias', 'w7-sd'].forEach(function (id) { el(id).textContent = '—'; });
      report(status.textContent);
      return;
    }
    var s = stats(st.res), sd = s.sd, lo = s.mean - 5 * sd, hi = s.mean + 5 * sd, nb = 60, bins = new Array(nb).fill(0);
    st.res.forEach(function (v) { var b = Math.floor((v - lo) / (hi - lo) * nb); if (b >= 0 && b < nb) bins[b]++; });
    G.hist(el('w7-hist'), { bins: bins, lo: lo, hi: hi, name: 'dp_over_p', xlabel: '(p_rec − p_true) / p_true', ylabel: G.t('tracks / bin', '径迹数 / bin'),
      stats: [['Entries', String(st.res.length)], ['Mean', s.mean.toFixed(4)], ['Std Dev', sd.toFixed(4)]] });
    var sMeas = Math.SQRT2 * P.sig / Math.sqrt(0.08), meas = sMeas / dth;
    var ms = Math.sqrt(4 * Math.pow(highland(P.p, P.tsi / X0_SI), 2) + Math.pow(highland(P.p, 1.2 / X0_AIR), 2)) / dth;
    el('w7-defl').textContent = dth < 1 ? (Math.asin(dth) * 1000).toFixed(1) + ' mrad' : '—';
    el('w7-meas').textContent = (100 * meas).toFixed(2) + ' %';
    el('w7-ms').textContent = (100 * ms).toFixed(2) + ' %';
    el('w7-tot').textContent = (100 * Math.sqrt(meas * meas + ms * ms)).toFixed(2) + ' %';
    el('w7-bias').textContent = (100 * median(st.res)).toFixed(2) + ' %';
    el('w7-sd').textContent = (100 * sd).toFixed(2) + ' %';
    // Near an aperture cut only the accepted tail may remain.
    if (dth > maxSine) ['w7-defl', 'w7-meas', 'w7-ms', 'w7-tot'].forEach(function (id) { el(id).textContent = '—'; });
    report(status.textContent + '. ' + G.t('Deflection ', '偏转角 ') + el('w7-defl').textContent +
      G.t('. Predicted resolution ', '。预期分辨率 ') + el('w7-tot').textContent +
      G.t(', residual spread ', '，残差标准差 ') + el('w7-sd').textContent);
  }
  function drawCurve() {
    var P = st.P, pts = st.curve.slice();
    var std = P.B === 1.5 && Math.abs(P.sig - 50e-6) < 1e-9 && Math.abs(P.tsi - 300e-6) < 1e-9 && P.method === 'two';
    el('w7-omitted').textContent = st.omitted.length ?
      G.t('Fewer than two six-hit fits at ', '六点拟合不足两条的动量为 ') + st.omitted.join(', ') + ' GeV/c.' : '';
    var plot = G.loglog(el('w7-curve'), {
      lineLo: KC * P.B * (ZM1 - ZM0) / maxSine,
      xlo: 0.3, xhi: 200, ylo: 1e-4, yhi: 1, pts: pts,
      line: function (pp) { var d = KC * P.B / pp, m = Math.SQRT2 * P.sig / Math.sqrt(0.08) / d, s = Math.sqrt(4 * Math.pow(highland(pp, P.tsi / X0_SI), 2) + Math.pow(highland(pp, 1.2 / X0_AIR), 2)) / d; return Math.sqrt(m * m + s * s); },
      xlabel: 'p [GeV/c]', ylabel: 'σ_p / p', lineLabel: G.t('measurement ⊕ scattering', '测量 ⊕ 散射')
    });
    el('w7-g4note').hidden = !std;
    if (std && plot) {
      // Use the same transform as the points, including the measured axis margins.
      plot.x.fillStyle = G.css('--neu');
      G4RES.forEach(function (q) { plot.x.fillRect(plot.X(q[0]) - 4, plot.Y(q[1]) - 4, 8, 8); });
    }
  }
  function drawAll() { drawDisplay(); drawHist(); drawCurve(); }
  G.onRedraw(drawAll);
  function sync() {
    var P = params();
    el('w7-p-out').textContent = +P.p.toPrecision(3) + ' GeV/c';
    el('w7-B-out').textContent = P.B.toFixed(2) + ' T';
    el('w7-sig-out').textContent = Math.round(P.sig * 1e6) + ' µm';
    el('w7-t-out').textContent = Math.round(P.tsi * 1e6) + ' µm Si';
  }
  function run() { sync(); simulate(); drawAll(); }
  function preview() {
    sync();
    el('w7-acceptance').textContent = G.t('Release the slider to update the fit.', '松开滑块后更新拟合。');
  }
  ['w7-p', 'w7-B', 'w7-sig', 'w7-t'].forEach(function (id) { el(id).addEventListener('input', preview); el(id).addEventListener('change', run); });
  el('w7-method').addEventListener('change', run);
  function fillMethod() {
    var v = el('w7-method').value || 'two';
    el('w7-method').innerHTML = '<option value="two">' + G.t('two lines + deflection angle', '两条直线 + 偏转角') + '</option><option value="quad">' + G.t('one quadratic through all 6 hits (biased here)', '6 个点拟合一条抛物线（此处有偏）') + '</option>';
    el('w7-method').value = v;
  }
  fillMethod(); window.addEventListener('g4c:lang', fillMethod);
  run();

  G.quiz(el('quiz'), 'w07', [
    { prompt: { en: 'A 10 GeV/c muon crosses a 1 m, 1.5 T dipole. What is its deflection angle?', zh: '10 GeV/c 缪子穿过 1 m、1.5 T 的二极磁铁，偏转角是多少？' },
      opts: [{ en: '4.5 mrad', zh: '4.5 mrad' }, { en: '45 mrad', zh: '45 mrad' }, { en: '0.45 rad', zh: '0.45 rad' }, { en: '1.5 mrad', zh: '1.5 mrad' }],
      a: 1, why: { en: 'Δθ ≈ 0.2998 · B · L / p = 0.2998 × 1.5 × 1 / 10 = 0.045 rad. Plane 6 (copy 5) is 0.5 m past the magnet exit. The drift adds 0.5 m × 45 mrad ≈ 22.5 mm to the displacement in the magnet.', zh: 'Δθ ≈ 0.2998 · B · L / p = 0.2998 × 1.5 × 1 / 10 = 0.045 rad。第 6 个平面（副本编号 5）距磁铁出口 0.5 m。在磁铁内的偏移之外，这段漂移还增加 0.5 m × 45 mrad ≈ 22.5 mm 的横向偏移。' } },
    { prompt: { en: 'At high momentum, which term dominates σ<sub>p</sub>/p, and how does it scale?', zh: '高动量时，σ<sub>p</sub>/p 中哪一项占主导？如何标度？' },
      opts: [{ en: 'Multiple scattering, constant in p', zh: '多次散射，与 p 无关' }, { en: 'Position measurement, growing ∝ p', zh: '位置测量，∝ p 增长' }, { en: 'Energy loss, ∝ 1/p', zh: '能量损失，∝ 1/p' }, { en: 'Field integration, ∝ p²', zh: '场积分，∝ p²' }],
      a: 1, why: { en: 'The deflection falls as 1/p while the angle error from 50 µm hits stays fixed, so that term grows ∝ p. Scattering angles also fall as 1/p, so the scattering term is flat. Our Geant4 runs show 0.31% at 2 GeV rising to 1.13% at 20 GeV.', zh: '偏转角按 1/p 减小，而 50 µm 测点带来的角度误差不变，所以这一项 ∝ p 增长。散射角也按 1/p 减小，所以散射项与 p 无关。我们的 Geant4 结果：2 GeV 时 0.31%，20 GeV 时升至 1.13%。' } },
    { prompt: { en: 'Doubling the magnet length L (everything else fixed) changes the measurement term of σ<sub>p</sub>/p by…', zh: '磁铁长度 L 加倍（其他不变），σ<sub>p</sub>/p 的测量项变为……' },
      opts: [{ en: '×2 worse', zh: '差 2 倍' }, { en: '×1/2: twice the deflection, same angle errors', zh: '×1/2：偏转加倍，角度误差不变' }, { en: '×1/4', zh: '×1/4' }, { en: 'No change', zh: '不变' }],
      a: 1, why: { en: 'The deflection is ∝ B·L, so doubling L or doubling B halves the measurement term. (A longer magnet also adds a little scattering in air.) Do L and B act differently? For this layout, to first order they act the same through B·L.', zh: '偏转 ∝ B·L，所以 L 加倍或 B 加倍都使测量项减半（更长的磁铁也会在空气中多一点散射）。L 与 B 的作用是否不同？对这种布局，一阶近似下两者都通过 B·L 起作用。' } },
    { prompt: { en: 'Why does a single quadratic fit through all six hits overestimate p by ~50–60% here?', zh: '为什么用一条抛物线拟合全部六个点会在这里把 p 高估约 50–60%？' },
      opts: [{ en: 'Too few points', zh: '点太少' }, { en: 'The track is straight–arc–straight, but the model puts the whole path inside the field', zh: '径迹是“直线–圆弧–直线”，而模型假设整条路径都在磁场中' }, { en: 'The field is not uniform', zh: '磁场不均匀' }, { en: 'Rounding in polyfit', zh: 'polyfit 的舍入误差' }],
      a: 1, why: { en: 'A parabola spread over 2 m of planes has a smaller curvature than the 1 m arc that really bends the track, so p = 0.3B/|2a| comes out too high. That model is right only for hits inside the field (a tracker in a solenoid). Here, fit a line on each side and use the change of slope.', zh: '在 2 m 范围的平面上拟合的抛物线，其曲率小于真正使径迹弯曲的 1 m 圆弧，所以 p = 0.3B/|2a| 偏大。这种模型只适用于测点都在磁场内的情形（如螺线管中的径迹室）。这里应在两侧各拟合一条直线，用斜率变化求 p。' } },
    { prompt: { en: 'You reconstruct p from Geant4 hits without smearing them. What have you measured?', zh: '用未经弥散的 Geant4 击中点重建 p，你测到的是什么？' },
      opts: [{ en: 'The detector resolution', zh: '探测器分辨率' }, { en: 'Only the scattering and field effects; the 50 µm detector resolution is missing', zh: '只有散射与磁场效应；缺了 50 µm 的探测器分辨率' }, { en: 'The true momentum exactly', zh: '精确的真实动量' }, { en: 'Nothing useful', zh: '没有任何用处' }],
      a: 1, why: { en: 'The CSV holds truth positions. Truth → measurement needs the smearing step; skipping it gives an optimistic resolution. reconstruct.py smears by 50 µm before fitting, keeping truth, measurement and reconstruction separate.', zh: 'CSV 中是真实位置。从真相到测量必须经过弥散这一步；跳过它会得到过于乐观的分辨率。reconstruct.py 在拟合前先做 50 µm 弥散，把真相、测量和重建分开。' } }
  ]);
  G.progress('w07');
  G.pager(el('pager'), 7);
})();
