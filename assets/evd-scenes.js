/* From Track to Truth — scenes for the 3D event displays (engine: assets/evdisplay.js).
   Colours follow the Geant4 visualisation convention: red = negative, blue = positive,
   green = neutral; detector hits in yellow. Every scene is tagged DATA (real Geant4 11.4 output
   from this course, assets/evd-data.js) or TOY (simple model; approximations in the page caption). */
(function () {
  'use strict';
  var EVD = window.EVD, C = EVD.C, bi = EVD.bi;
  var DATA = '<span class="data">' + bi({ en: 'GEANT4 11.4 DATA', zh: 'GEANT4 11.4 数据' }) + '</span>';
  var TOY = '<span class="toy">' + bi({ en: 'TOY MODEL', zh: '玩具模型' }) + '</span>';
  function qcol(q) { return q < 0 ? C.neg : q > 0 ? C.pos : C.neu; }
  function fmt(x, d) { return (+x).toFixed(d); }

  // Freeze the running total at every resolved track. Seeking and replaying a
  // frame can then never count the same track twice or reveal a future result.
  function timedHud(outcomes, record) {
    var frames = [{ t: 0, html: record() }];
    outcomes.sort(function (a, b) { return a.t - b.t; });
    outcomes.forEach(function (result) {
      frames.push({ t: result.t, html: record(result) });
    });
    return function (t) {
      var i = frames.length - 1;
      while (i > 0 && t < frames[i].t) i--;
      return frames[i].html;
    };
  }

  // Exact one-sided binomial limit when all trials agree. Solve
  // (1 - epsilon)^N = 0.05 for no successes, or epsilon^N = 0.05 for all.
  EVD.transmissionLimit = function (k, n) {
    var tail = Math.log(0.05) / n;
    var limit = k === 0 ? -Math.expm1(tail) : Math.exp(tail);
    var digits = Math.max(4, Math.floor(Math.log10(n)) + 1);
    return 'ε ' + (k === 0 ? '≤ ' : '≥ ') + limit.toFixed(digits);
  };

  /* PDG 2024 standard rock (rho = 2.65 g/cm3): muon kinetic energy [GeV] -> CSDA range [g/cm2] */
  var RT = [[1, 553.4], [2, 1088], [3, 1599], [5, 2581], [10, 4920], [20, 9360], [50, 21800], [100, 40840], [200, 74590], [500, 153800], [1000, 245300], [10000, 688100]];
  function rangeRock(E) {
    if (E <= RT[0][0]) return RT[0][1] * E / RT[0][0];
    for (var i = 1; i < RT.length; i++) if (E <= RT[i][0]) {
      var a = RT[i - 1], b = RT[i], f = Math.log(E / a[0]) / Math.log(b[0] / a[0]);
      return Math.exp(Math.log(a[1]) + f * Math.log(b[1] / a[1]));
    }
    return RT[RT.length - 1][1];
  }

  /* ================================================================ index: muography of a hill */
  (function () {
    var H0 = 32, SIG = 45, TEL = [0, -1.2, 0], VOID = { c: [16, 14, 0], r: 7 }, RHO = 2.65;
    function surf(x) { return H0 * Math.exp(-x * x / (2 * SIG * SIG)); }
    var tunnelRadius = 3, halfLength = 45;
    // Distances are measured from the telescope toward the sky along a
    // unit ray. Its origin is inside the tunnel. The muon travels in reverse.
    function rockPath(p, d, range, withVoid) {
      var radial = d[0] * d[0] + d[1] * d[1];
      var dot = p[0] * d[0] + p[1] * d[1];
      var gap = tunnelRadius * tunnelRadius - p[0] * p[0] - p[1] * p[1];
      var wall = (Math.sqrt(dot * dot + radial * gap) - dot) / radial;

      // Locate the Gaussian surface and clip at the end of the drawn hill.
      var lo = 0, hi = (H0 - p[1]) / d[1];
      if (d[2]) hi = Math.min(hi, (Math.sign(d[2]) * halfLength - p[2]) / d[2]);
      for (var i = 0; i < 32; i++) {
        var mid = (lo + hi) / 2;
        if (p[1] + mid * d[1] > surf(p[0] + mid * d[0])) hi = mid;
        else lo = mid;
      }

      // Intersect the ray with the spherical void. Collapse the air chord
      // once, then invert that same rock coordinate for the stopping point.
      var x = VOID.c[0] - p[0], y = VOID.c[1] - p[1], z = VOID.c[2] - p[2];
      var centre = x * d[0] + y * d[1] + z * d[2];
      var halfChord = Math.sqrt(Math.max(0, VOID.r * VOID.r - x * x - y * y - z * z + centre * centre));
      var far = Math.min(hi, centre + halfChord);
      var air = withVoid ? Math.max(0, far - Math.max(wall, centre - halfChord)) : 0;
      var stop = hi - range;
      var solid = stop <= wall;
      if (stop < far) stop -= air;
      return { surface: hi, stop: stop, through: stop <= wall, solid: solid, crossesVoid: air > 0 };
    }

    // The comparison and animation start from the same rays. Keep their
    // random streams separate so opening the table never advances playback.
    function incident(random, withVoid) {
      var th = Math.acos(Math.pow(random(), 1 / 3)) * 0.95, ph = 2 * Math.PI * random();
      var up = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph) * 0.35];
      var norm = Math.hypot(up[0], up[1], up[2]);
      up = up.map(function (v) { return v / norm; });
      var p = [TEL[0] + (random() - 0.5) * 3, TEL[1] + 0.6, TEL[2] + (random() - 0.5) * 3];
      var energy = Math.pow(1 - random(), -1 / 1.7);
      var path = rockPath(p, up, rangeRock(energy) / (RHO * 100), withVoid);
      return { p: p, up: up, energy: energy, path: path, charge: random() < 0.56 ? 1 : -1, delay: random() * 0.1 };
    }

    function compareHill(count, withVoid) {
      var random = EVD.rng(7), edges = [-90, 0, 25, 45, 65, 90];
      var bins = edges.slice(1).map(function (hi, i) {
        return { lo: edges[i], hi: hi, rays: 0, solid: 0, arrived: 0 };
      });
      for (var i = 0; i < count; i++) {
        var ray = incident(random, withVoid);
        var angle = Math.atan2(ray.up[0], ray.up[1]) * 180 / Math.PI;
        var bin = bins.find(function (b) { return angle < b.hi; });
        bin.rays++;
        if (ray.path.solid) bin.solid++;
        if (ray.path.through) bin.arrived++;
      }
      // Removing rock can only turn a stop into an arrival. The paired
      // difference is Bernoulli. Use its Wilson interval even for zero gains.
      bins.forEach(function (bin) {
        var n = bin.rays;
        if (!n) return;
        var z = 1.96, gain = (bin.arrived - bin.solid) / n;
        var centre = n * gain + z * z / 2;
        var radius = z * Math.sqrt(n * gain * (1 - gain) + z * z / 4);
        bin.gain = gain;
        bin.low = Math.max(0, (centre - radius) / (n + z * z));
        bin.high = Math.min(1, (centre + radius) / (n + z * z));
      });
      return bins;
    }

    // The paired experiment also works alongside the recorded WebGL fallback.
    document.addEventListener('DOMContentLoaded', function () {
      var study = document.querySelector('.hill-study');
      if (!study) return;
      var fill = study.querySelector('input');
      var results = study.querySelector('.hill-results');
      function compare() {
        var bins = compareHill(20000, !fill.checked);
        var extra = bins.reduce(function (sum, bin) { return sum + bin.arrived - bin.solid; }, 0);
        study.querySelector('[role="status"]').innerHTML = bi({
          en: extra + ' extra arrivals in 20,000 pairs',
          zh: '20,000 对中多到达 ' + extra + ' 个缪子'
        });
        var comparison = fill.checked ? bi({ en: 'solid → filled', zh: '实心 → 填充' }) : bi({ en: 'solid → void', zh: '实心 → 空洞' });
        var rows = bins.map(function (bin) {
          var interval = fmt(100 * bin.low, 2) + '–' + fmt(100 * bin.high, 2) + '%';
          return '<tr><th scope="row">' + bin.lo + '° – ' + bin.hi + '°<small>' + bin.rays + '</small></th>' +
            '<td>' + bin.solid + ' → ' + bin.arrived + '</td><td><strong>' + fmt(100 * bin.gain, 2) +
            '%</strong><small>' + (fill.checked ? bi({ en: 'exact', zh: '精确值' }) : interval) + '</small></td></tr>';
        });
        results.innerHTML = '<table><thead><tr><th scope="col">' + bi({ en: 'Angle', zh: '角度' }) +
          '<small>' + bi({ en: 'Pairs', zh: '配对数' }) + '</small></th>' +
          '<th scope="col">' + bi({ en: 'Arrivals', zh: '到达数' }) +
          '<small>' + comparison + '</small></th>' +
          '<th scope="col">' + bi({ en: 'Gain', zh: '增益' }) +
          '<small>' + bi({ en: '95% interval', zh: '95% 区间' }) + '</small></th></tr></thead><tbody>' +
          rows.join('') + '</tbody></table>';
      }
      study.addEventListener('toggle', function () {
        if (study.open && !results.firstChild) compare();
      });
      fill.addEventListener('change', compare);
    });

    EVD.scene('muography', {
      compare: compareHill,
      tag: TOY, camera: { pos: [150, 70, 190], target: [0, 8, 0], fov: 34, fitWidth: 230 }, autoRotate: 0.35,
      bloom: { strength: 0.95, radius: 0.5, threshold: 0.1 },
      build: function (A, S) {
        A.surface(function (x) { return surf(x); }, -110, 110, -halfLength, halfLength, 44, 12, { color: C.det, opacity: 0.32 });
        A.surface(function () { return -14; }, -110, 110, -halfLength, halfLength, 11, 6, { color: C.det, opacity: 0.08 });
        A.cylinder([0, 0, 0], tunnelRadius, 2 * halfLength, 'z', { color: C.detHi, opacity: 0.45, fillOpacity: 0.05, seg: 24 });
        A.sphere(VOID.c, VOID.r, { color: C.neu, opacity: 0.45, seg: 16 });
        S.tel = A.box(TEL, [4, 1.2, 4], { color: C.hit, opacity: 0.9, fillOpacity: 0.25 });
        A.label([0, 0, 47], { en: 'tunnel', zh: '隧道' });
        A.label([VOID.c[0] + 9, VOID.c[1] + 8, 0], { en: 'hidden void', zh: '隐藏空洞' }, 'neu');
        A.label([TEL[0] + 9, TEL[1] - 3, 0], { en: 'muon telescope', zh: '缪子望远镜' }, 'hi');
        A.label([-70, surf(-70) + 10, 0], { en: 'rock, 2.65 g/cm³', zh: '岩石 2.65 g/cm³' });
        S.random = EVD.rng(7);
        S.n = 0; S.hit = 0; S.solid = 0; S.voidHits = 0; S.Esum = 0;
      },
      event: function (i, A, S) {
        var tracks = [], hits = [], outcomes = [], N = 26;
        for (var k = 0; k < N; k++) {
          var ray = incident(S.random, true), up = ray.up, p0 = ray.p, path = ray.path;
          var top = path.surface + 30;
          var start = [p0[0] + up[0] * top, p0[1] + up[1] * top, p0[2] + up[2] * top];
          var q = ray.charge, t0 = k * 0.22 + ray.delay;
          if (path.through) {
            tracks.push({ pts: [start, p0], t0: t0, t1: t0 + 0.9, color: qcol(q), headSize: 5, opacity: 0.95, fadeAfter: t0 + 1.4, fadeTo: 0.45 });
            hits.push({ pos: TEL, box: [4.2, 1.4, 4.2], t: t0 + 0.9, color: C.hit, steady: 0, decay: 2.2, fillMax: 0.8 });
          } else {
            var sStop = path.stop;
            var stop = [p0[0] + up[0] * sStop, p0[1] + up[1] * sStop, p0[2] + up[2] * sStop];
            var f = (top - sStop) / top;
            tracks.push({ pts: [start, stop], t0: t0, t1: t0 + 0.9 * f, color: qcol(q), headSize: 4, opacity: 0.55, fadeAfter: t0 + 1.2, fadeTo: 0.12 });
            hits.push({ pos: stop, t: t0 + 0.9 * f, color: '#A9B7C2', size: 3.5, steady: 0.15, decay: 3 });
          }
          outcomes.push({ t: hits[k].t, through: path.through, solid: path.solid, energy: ray.energy, viaVoid: path.crossesVoid });
        }
        return {
          dur: N * 0.22 + 1.2, tracks: tracks, hits: hits, timed: true,
          hud: timedHud(outcomes, function (result) {
            if (result) {
              S.n++;
              if (result.solid) S.solid++;
              if (result.through) {
                S.hit++;
                S.Esum += result.energy;
                if (result.viaVoid) S.voidHits++;
              }
            }
            return bi({ en: 'completed pairs', zh: '已完成配对' }) + ' ' + S.n + ' · ' +
              bi({ en: 'arrivals via void', zh: '穿过空洞并到达' }) + ' ' + S.voidHits + '<br>' +
              bi({ en: 'arrivals with void', zh: '有空洞到达数' }) + ' <b>' + S.hit + '</b> · ' +
              bi({ en: 'solid rock', zh: '实心山体' }) + ' ' + S.solid + ' · ' +
              bi({ en: 'extra', zh: '增加' }) + ' +' + (S.hit - S.solid) + '<br>' +
              '<span class="m">' + bi({ en: 'mean starting energy of survivors', zh: '到达缪子的平均初始动能' }) + '</span> ' +
              (S.hit ? fmt(S.Esum / S.hit, 1) + ' GeV' : '–');
          })
        };
      }
    });
  })();

  /* ================================================================ primer: air shower */
  (function () {
    var R = EVD.rng(11), LAT = 0.35;   // lateral positions drawn about 10x wider than real
    EVD.scene('shower', {
      tag: TOY, camera: { pos: [22, 12, 30], target: [0, 10, 0], fov: 38, fitWidth: 24 }, autoRotate: 0.4,
      bloom: { strength: 1.0, radius: 0.5, threshold: 0.1 },
      build: function (A) {
        A.surface(function () { return 0; }, -8, 8, -8, 8, 16, 16, { color: C.det, opacity: 0.3 });
        [[15, { en: '≈ 15 km · first interaction', zh: '≈ 15 km · 首次相互作用' }], [10, { en: '10 km · airliners', zh: '10 km · 民航高度' }], [0, { en: 'sea level', zh: '海平面' }]].forEach(function (h) {
          var pts = []; for (var k = 0; k <= 48; k++) { var a = 2 * Math.PI * k / 48; pts.push([7 * Math.cos(a), h[0], 7 * Math.sin(a)]); }
          A.line(pts, { color: C.det, opacity: h[0] ? 0.25 : 0.4 });
          A.label([7.4, h[0], 0], h[1]);
        });
        A.line([[0, 0, 0], [0, 22, 0]], { color: C.det, opacity: 0.15, dashed: true, dash: 0.3, gap: 0.3 });
      },
      event: function (i, A, S) {
        var tracks = [], hits = [], top = [(R() - 0.5) * 2, 22, (R() - 0.5) * 2], vtx = [top[0] * 0.3, 15 - R() * 2, top[2] * 0.3];
        tracks.push({ pts: [top, vtx], t0: 0, t1: 0.9, color: C.pos, headSize: 0.7 });
        hits.push({ pos: vtx, t: 0.9, color: '#ffffff', size: 2.4, steady: 0, decay: 2 });
        var nPi = 5 + Math.floor(R() * 4), nMu = 0;
        for (var k = 0; k < nPi; k++) {
          var ang = 2 * Math.PI * R(), sp = LAT * (0.4 + R()), dir = [Math.cos(ang) * sp, -1, Math.sin(ang) * sp];
          var r = R(), q = r < 0.33 ? 1 : r < 0.66 ? -1 : 0;
          if (q === 0) {   // pi0 -> 2 gamma -> short electromagnetic cascade
            [-1, 1].forEach(function (s) {
              var d2 = [dir[0] + s * 0.08, -1, dir[2] - s * 0.08], len = 4 + R() * 3, end = [vtx[0] + d2[0] * len, vtx[1] - len, vtx[2] + d2[2] * len];
              tracks.push({ pts: [vtx, end], t0: 0.95, t1: 1.6, color: C.neu, opacity: 0.6, headSize: 0.35, dashed: true, dash: 0.2, gap: 0.15, fadeAfter: 2.2, fadeTo: 0.1 });
              for (var e = 0; e < 3; e++) {
                var e2 = [end[0] + (R() - 0.5) * 1.2, end[1] - 1 - R() * 2, end[2] + (R() - 0.5) * 1.2];
                tracks.push({ pts: [end, e2], t0: 1.6, t1: 2.0, color: R() < 0.5 ? C.neg : C.pos, opacity: 0.5, headSize: 0.25, fadeAfter: 2.4, fadeTo: 0.06 });
              }
            });
            continue;
          }
          var lpi = 1.5 + R() * 4, dec = [vtx[0] + dir[0] * lpi, vtx[1] - lpi, vtx[2] + dir[2] * lpi];
          tracks.push({ pts: [vtx, dec], t0: 0.95, t1: 0.95 + lpi * 0.12, color: qcol(q), headSize: 0.45, opacity: 0.85, fadeAfter: 3, fadeTo: 0.3 });
          var tm = 0.95 + lpi * 0.12, mdir = [dir[0] + (R() - 0.5) * 0.06, -1, dir[2] + (R() - 0.5) * 0.06], h = dec[1];
          var g = [dec[0] + mdir[0] * h, 0, dec[2] + mdir[2] * h];
          tracks.push({ pts: [dec, g], t0: tm, t1: tm + h * 0.11, color: qcol(q), headSize: 0.5, opacity: 0.95 });
          tracks.push({ pts: [dec, [dec[0] - mdir[0] * 0.2 + (R() - 0.5) * 0.4, 0, dec[2] + (R() - 0.5) * 0.4]], t0: tm, t1: tm + h * 0.11, color: C.neu, opacity: 0.25, dashed: true, dash: 0.15, gap: 0.25, head: false });
          hits.push({ pos: dec, t: tm, color: '#ffffff', size: 0.9, steady: 0, decay: 4 });
          hits.push({ pos: g, t: tm + h * 0.11, color: C.hit, size: 1.1, steady: 0.4, decay: 2 });
          nMu++;
        }
        return {
          dur: 3.4, tracks: tracks, hits: hits,
          hud: function (t) {
            return bi({ en: 'cosmic proton → pions → muons', zh: '宇宙线质子 → π 介子 → 缪子' }) + '<br>' +
              '<span class="pos">p</span> · <span class="pos">π⁺ μ⁺</span> · <span class="neg">π⁻ μ⁻</span> · <span class="neu">π⁰→γγ, ν</span><br>' +
              '<span class="m">' + bi({ en: 'muons reaching the ground', zh: '到达地面的缪子' }) + '</span> <b>' + (t > 2.2 ? nMu : '…') + '</b>';
          }
        };
      }
    });
  })();

  /* ================================================================ week 1: two-layer telescope */
  (function () {
    var L = 0.3, D = 0.5;
    function ray(tracks, hits, x0, z0, dx, dz, q, t0) {
      var x1 = x0 + D * dx, z1 = z0 + D * dz;
      var ok = Math.abs(x1) < L / 2 && Math.abs(z1) < L / 2;
      var norm = Math.hypot(dx, 1, dz);
      var direction = [dx / norm, -1 / norm, dz / norm];
      var entry = [x0, D, z0];
      function point(distance) {
        return entry.map(function (x, axis) { return x + direction[axis] * distance; });
      }
      var lower = D * norm, tail = ok ? lower + 0.25 : Math.min(lower + 0.25, 0.9);
      var duration = 0.8, speed = (0.45 + tail) / duration;
      tracks.push({ pts: [point(-0.45), entry, point(tail)], t0: t0, t1: t0 + duration, color: qcol(q), headSize: 0.05, opacity: ok ? 0.95 : 0.4, fadeAfter: t0 + 1.4, fadeTo: ok ? 0.35 : 0.08 });
      hits.push({ pos: entry, t: t0 + 0.45 / speed, color: C.hit, size: 0.07, steady: 0.25 });
      var resolved = t0 + (0.45 + Math.min(lower, tail)) / speed;
      if (ok) hits.push({ pos: [x1, 0, z1], t: resolved, color: C.hit, size: 0.09, steady: 0.35 });
      return { t: resolved, ok: ok };
    }

    EVD.scene('w01', {
      tag: TOY, camera: { pos: [1.15, 0.75, 1.35], target: [0, 0.2, 0], fov: 34, fitWidth: 1.4 }, autoRotate: 0.5,
      build: function (A, S) {
        A.box([0, D, 0], [L, 0.012, L], { color: C.detHi, opacity: 0.8, fillOpacity: 0.08 });
        A.box([0, 0, 0], [L, 0.012, L], { color: C.detHi, opacity: 0.8, fillOpacity: 0.08 });
        A.label([L / 2 + 0.13, D, 0], { en: 'upper layer 30 × 30 cm', zh: '上层 30 × 30 cm' });
        A.label([L / 2 + 0.13, 0, 0], { en: 'lower layer', zh: '下层' });
        A.line([[-L / 2 - 0.05, 0, L / 2 + 0.05], [-L / 2 - 0.05, D, L / 2 + 0.05]], { color: C.mute, opacity: 0.6 });
        A.label([-L / 2 - 0.12, D / 2, L / 2 + 0.05], 'd = 50 cm');
        S.random = EVD.rng(21);
        S.N = 0; S.k = 0;
      },
      example: function () {
        var tracks = [], hits = [];
        ray(tracks, hits, -0.06, 0.04, 0.24, -0.16, 1, 0);
        hits.forEach(function (hit) { hit.steady = 0.95; hit.size = 0.1; });
        return {
          dur: 1.5, tracks: tracks, hits: hits,
          hud: function () {
            return bi({ en: 'Example only · excluded from N and k', zh: '示例径迹，不计入 N 和 k' }) +
              '<br>' + bi({ en: 'The two yellow dots mark the crossings.', zh: '两个黄色亮点标出穿过两层的位置。' });
          }
        };
      },
      event: function (i, A, S) {
        var R = S.random, tracks = [], hits = [], outcomes = [], N = 8;
        for (var r = 0; r < N; r++) {
          var th = Math.acos(R()), ph = 2 * Math.PI * R();   // uniform cos(theta)
          var x0 = (R() - 0.5) * L, z0 = (R() - 0.5) * L;
          var dx = Math.tan(th) * Math.cos(ph), dz = Math.tan(th) * Math.sin(ph);
          outcomes.push(ray(tracks, hits, x0, z0, dx, dz, R() < 0.56 ? 1 : -1, r * 0.42));
        }
        return {
          dur: N * 0.42 + 0.9, tracks: tracks, hits: hits, timed: true,
          hud: timedHud(outcomes, function (result) {
            if (result) {
              S.N++;
              if (result.ok) S.k++;
            }
            var estimate = 'ε = …';
            if (S.N && (S.k === 0 || S.k === S.N)) {
              estimate = EVD.transmissionLimit(S.k, S.N) + ' ' + bi({ en: '(95% limit)', zh: '（95% 置信界限）' });
            } else if (S.N) {
              var e = S.k / S.N, sigma = Math.sqrt(e * (1 - e) / S.N);
              estimate = 'ε = ' + fmt(e, 4) + ' ± ' + fmt(sigma, 4);
            }
            return bi({ en: 'completed rays', zh: '已完成径迹' }) + ' N = ' + S.N +
              ' · ' + bi({ en: 'crossed both', zh: '穿过两层' }) + ' k = <b>' + S.k + '</b><br>' + estimate +
              '<br><span class="m">' + bi({ en: 'Short tracks continue beyond the view.', zh: '截短的径迹在视野外继续延伸。' }) + '</span>';
          })
        };
      }
    });
  })();

  /* ================================================================ week 2: real Geant4 pion events */
  (function () {
    var NAMES = { 'pi-': ['π⁻', -1], 'mu-': ['μ⁻', -1], 'mu+': ['μ⁺', 1], 'anti_nu_mu': ['ν̄μ', 0], 'nu_mu': ['νμ', 0], 'e-': ['e⁻', -1], 'gamma': ['γ', 0] };
    // Fit the cube's bounding sphere with 7% clearance at any orbit angle.
    var side = 3, radius = Math.sqrt(3) * side / 2, fov = 34;
    var distance = 1.07 * radius / Math.sin(fov * Math.PI / 360);
    var direction = [3.4, 1.7, 2.2];
    var eyeScale = distance / Math.hypot.apply(null, direction);
    var eye = direction.map(function (v) { return v * eyeScale; });
    EVD.scene('w02', {
      tag: DATA, camera: { pos: eye, fov: fov, fitWidth: 2 * distance * Math.tan(fov * Math.PI / 360) }, autoRotate: 0.4,
      build: function (A) {
        A.box([0, 0, 0], [side, side, side], { color: C.det, opacity: 0.52, fill: false });
        A.label([0, 2.12, 0], { en: 'world: 3 m cube, empty', zh: 'world：3 m 立方体，空' });
        A.sprite([0, 0, -1], 0.08, C.mute);
        A.label([0, -0.49, -1.35], { en: 'gun, z = −1 m', zh: '粒子枪 z = −1 m' });
        A.arrow([0, 0, -1.4], [0, 0, 1], 0.35, { color: C.mute });
      },
      event: function (i, A) {
        var ev = window.EVD_DATA.w02[i % window.EVD_DATA.w02.length], tracks = [], hits = [], lines = [];
        var tEnd = {};
        ev.forEach(function (t) {
          var nm = NAMES[t.p] || [t.p, 0], pts = t.xyz.map(function (p) { return [p[0] / 1000, p[1] / 1000, p[2] / 1000]; });
          var len = 0; for (var k = 1; k < pts.length; k++) len += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1], pts[k][2] - pts[k - 1][2]);
          var t0 = t.par ? (tEnd[t.par] || 0) : 0, t1 = t0 + len * 0.7;
          tEnd[t.id] = t1;
          tracks.push({ pts: pts, t0: t0, t1: t1, color: qcol(nm[1]), dashed: nm[1] === 0, dash: 0.05, gap: 0.04, opacity: nm[1] === 0 ? 0.55 : 0.95, headSize: nm[1] === 0 ? 0.04 : 0.09, headColor: nm[1] === 0 ? C.neu : '#ffffff' });
          if (t.end === 'Decay') hits.push({ pos: pts[pts.length - 1], t: t1, color: '#ffffff', size: 0.12, steady: 0.3, decay: 3 });
          lines.push('<span class="' + (nm[1] < 0 ? 'neg' : nm[1] > 0 ? 'pos' : 'neu') + '">' + nm[0] + '</span> <span class="m">' + bi({ en: 'ends by', zh: '终止于' }) + '</span> ' + t.end + (t.end === 'Decay' ? ' <span class="m">z =</span> ' + fmt(t.xyz[t.xyz.length - 1][2] / 1000, 2) + ' m' : ''));
        });
        var dur = 0; Object.keys(tEnd).forEach(function (k) { dur = Math.max(dur, tEnd[k]); });
        return { dur: dur + 0.2, tracks: tracks, hits: hits,
          hud: function () { return bi({ en: 'event', zh: '事例' }) + ' <b>' + (i % window.EVD_DATA.w02.length + 1) + '</b> · π⁻ 100 MeV<br>' + lines.join('<br>'); } };
      }
    });
  })();

  /* ================================================================ week 3: real steps in lead */
  (function () {
    var colours = { muIoni: C.pos, muBrems: C.neu, Transportation: C.ink, CoupledTransportation: C.ink };

    function stepsFor(track) {
      if (track.steps) return track.steps;
      // The archived x–z rows omit the volume. In these forward crossings
      // the primary enters at −5 cm and leaves at +5 cm. Attribute each
      // boundary step to the volume it started in, then switch volumes.
      var inside = false;
      return track.map(function (row) {
        var step = { xyz_cm: [row[0], 0, row[1]], process: row[2], pre_volume: inside ? 'Block' : 'World' };
        if (row[2] === 'Transportation') inside = row[1] === -5;
        return step;
      });
    }

    function inView(step) {
      return Math.abs(step.xyz_cm[2]) <= 14;
    }

    EVD.scene('w03', {
      tag: DATA, camera: { pos: [-8, 36, -2], target: [0, 0, 0], fov: 34, fitWidth: 30 }, autoRotate: 0,
      bloom: { strength: 0.35, radius: 0.3, threshold: 0.4 },
      build: function (A) {
        A.box([0, 0, 0], [10, 10, 10], { color: C.detHi, opacity: 0.5, fillOpacity: 0.035 });
        A.label([7, 0, 0], { en: 'G4_Pb · 10 cm', zh: 'G4_Pb 铅块 · 10 cm' });
        A.label([-2, 0, -10], 'μ⁻ 1 GeV →', 'neg');
      },
      event: function (i) {
        var events = window.EVD_DATA.w03, ev = events[i % events.length];
        var projected = Array.isArray(ev['1']);
        var primary = stepsFor(ev['1']).filter(inView);
        var hits = [], tracks = [], counts = {}, species = {}, secondaries = 0;
        var points = primary.map(function (step) { return step.xyz_cm; });
        var lengths = EVD.pathLengths(points);
        var total = lengths[lengths.length - 1] || 1;
        if (points.length > 1) {
          tracks.push({ pts: points, lengths: lengths, t0: 0.1, t1: 2.1, color: C.neg, headSize: 0.65, samples: 300 });
        }
        primary.forEach(function (step, j) {
          var t = 0.1 + 2 * lengths[j] / total;
          hits.push({ pos: points[j], t: t, color: colours[step.process] || C.hit, size: 0.64, steady: 0.95 });
          if (step.pre_volume === 'Block') counts[step.process] = (counts[step.process] || 0) + 1;
        });

        // Show the secondary endpoints together after the primary. The
        // archive lacks birth vertices and times, so never join them to it.
        Object.keys(ev).forEach(function (id) {
          if (id === '1') return;
          var steps = stepsFor(ev[id]).filter(inView);
          if (!steps.length) return;
          secondaries++;
          if (!projected) species[ev[id].particle] = (species[ev[id].particle] || 0) + 1;
          steps.forEach(function (step) {
            hits.push({ pos: step.xyz_cm, t: 2.4, color: C.hit, size: 0.38, steady: 0.8 });
          });
        });
        var summary = Object.keys(counts).map(function (proc) {
          return '<span style="color:' + (colours[proc] || C.ink) + '">●</span> ' + proc + ' ' + counts[proc];
        }).join(' · ');
        var identity = projected ? bi({ en: 'species unknown', zh: '粒子种类未知' }) :
          Object.keys(species).map(function (p) { return p + ' ' + species[p]; }).join(' · ');
        return { dur: 3.4, tracks: tracks, hits: hits,
          hud: function () {
            return bi({ en: 'event', zh: '事例' }) + ' <b>' + (i % events.length + 1) + '</b> · ' +
              (projected ? bi({ en: 'x–z projection', zh: 'x–z 投影' }) : '3D') + '<br>' +
              bi({ en: 'primary steps in lead', zh: '铅内初级粒子步数' }) + ' · ' + summary + '<br>' +
              bi({ en: 'secondary tracks in view', zh: '视野内次级径迹' }) + ' <b>' + secondaries + '</b> · ' + identity;
          } };
      }
    });
  })();

  /* ================================================================ week 5: scintillator, light, trigger */
  (function () {
    var threshold = 0.25, gate = 20; // ns
    var exampleSeed = 55;

    // A replay always starts at the first ray. The selected sequence can
    // neither consume random draws from the sample nor add to its totals.
    function resetRun(state, sample, seed) {
      state.sample = sample;
      state.seed = seed;
      state.random = EVD.rng(sample ? seed : exampleSeed);
      state.N = 0;
      state.trig = 0;
    }

    function runControls(display) {
      var state = display.state;
      var sharedSeed = new URLSearchParams(location.search).get('sampleSeed');
      if (/^\d{1,10}$/.test(sharedSeed) && Number(sharedSeed) <= 4294967295) {
        resetRun(state, true, Number(sharedSeed));
      }
      var row = document.createElement('div');
      row.className = 'evd-sampling';
      row.innerHTML =
        '<button type="button" class="evd-selected">' + bi({ en: 'Selected examples', zh: '精选示例' }) + '</button>' +
        '<button type="button" class="evd-random">' + bi({ en: 'Random sample', zh: '随机抽样' }) + '</button>' +
        '<form>' +
          '<label>' + bi({ en: 'Seed', zh: '种子' }) +
            '<input type="number" required min="0" max="4294967295" step="1" inputmode="numeric">' +
          '</label>' +
          '<button type="submit">' + bi({ en: 'Replay', zh: '重新回放' }) + '</button>' +
          '<button type="button" class="evd-copy-seed">' + bi({ en: 'Copy replay link', zh: '复制回放链接' }) + '</button>' +
          '<input hidden readonly aria-label="Replay link / 回放链接">' +
        '</form>';
      var examples = row.querySelector('.evd-selected');
      var random = row.querySelector('.evd-random');
      var form = row.querySelector('form');
      var seed = form.querySelector('[type=number]');
      var copy = form.querySelector('.evd-copy-seed');
      var link = form.querySelector('[readonly]');
      var copyLabel = copy.innerHTML;
      function syncRun() {
        examples.setAttribute('aria-pressed', String(!state.sample));
        random.setAttribute('aria-pressed', String(state.sample));
        form.hidden = !state.sample;
        seed.value = state.seed;
        link.value = '';
        link.hidden = true;
        copy.disabled = false;
        copy.innerHTML = copyLabel;
      }
      function restart(sample, value) {
        resetRun(state, sample, value);
        syncRun();
        display.evIndex = -1;
        display.nextEvent();
        if (display.userPaused) display.showStill();
        display.status.innerHTML = display.hudEl.innerHTML;
      }
      examples.onclick = function () { if (state.sample) restart(false, state.seed); };
      random.onclick = function () { if (!state.sample) restart(true, state.seed); };
      form.onsubmit = function (e) {
        e.preventDefault();
        restart(true, seed.valueAsNumber);
      };
      seed.oninput = function () {
        link.value = '';
        copy.disabled = seed.valueAsNumber !== state.seed;
        copy.innerHTML = copyLabel;
        link.hidden = true;
      };
      copy.onclick = async function () {
        var url = new URL(location.href);
        url.search = '?sampleSeed=' + state.seed;
        url.hash = 's-evd';
        link.value = url.href;
        try {
          await navigator.clipboard.writeText(url.href);
          if (!state.sample || copy.disabled || link.value !== url.href) return;
          copy.innerHTML = bi({ en: 'Link copied', zh: '链接已复制' });
          display.status.innerHTML = copy.innerHTML;
        } catch (error) {
          if (!state.sample || copy.disabled || link.value !== url.href) return;
          link.hidden = false;
          link.focus();
          link.select();
        }
      };
      syncRun();
      return row;
    }

    // The discriminator and scope see the same sampled signal. A pulse's
    // scale multiplies its rise/decay shape and can exceed the actual peak.
    function pulse(scale, onset) {
      var samples = [], crossing = null, dt = 100 / 60;
      for (var i = 0; i <= 60; i++) {
        var t = i * dt, age = t - onset;
        var value = age <= 0 ? 0 : scale * Math.exp(-age / 9) * (1 - Math.exp(-age / 1.5));
        if (crossing === null && value > threshold) {
          var prior = samples[i - 1];
          crossing = t - dt * (value - threshold) / (value - prior);
        }
        samples.push(value);
      }
      return { samples: samples, crossing: crossing };
    }

    function pulseSvg(a, b, coin) {
      var peak = Math.max.apply(null, a.samples.concat(b.samples));
      var scale = Math.min(22, 27 / peak);
      function trace(signal, base, color) {
        var y = base - threshold * scale;
        var path = signal.samples.map(function (sample, i) {
          return (i ? 'L' : 'M') + (3 * i) + ' ' + (base - sample * scale).toFixed(5);
        }).join(' ');
        return '<line x1="0" x2="180" y1="' + y + '" y2="' + y + '" stroke="#8FA0AC" stroke-dasharray="3 3" stroke-width="0.8"/>' +
          '<path d="' + path + '" fill="none" stroke="' + color + '" stroke-width="1.4"/>';
      }
      return '<svg width="190" height="70" viewBox="0 0 190 70" aria-hidden="true" style="display:block;margin-top:4px">' +
        (coin ? '<rect x="' + (Math.min(a.crossing, b.crossing) * 1.8) + '" y="2" width="' + gate * 1.8 + '" height="66" fill="#4FC98A" opacity="0.15"/>' : '') +
        trace(a, 30, '#F2D06B') + trace(b, 64, '#F2D06B') +
        '<text x="182" y="28" fill="#8FA0AC" font-size="9">A</text><text x="182" y="62" fill="#8FA0AC" font-size="9">B</text></svg>';
    }
    EVD.scene('w05', {
      tag: TOY, camera: { pos: [46, 18, 50], target: [0, 4, 0], fov: 34, fitWidth: 60 }, autoRotate: 0.45,
      controls: runControls,
      resetRun: resetRun,
      build: function (A, S) {
        [10, -10].forEach(function (y, k) {
          A.box([0, y, 0], [10, 1, 10], { color: C.detHi, opacity: 0.7, fillOpacity: 0.08 });
          A.box([5.6, y, 0], [1.2, 1.2, 1.2], { color: C.mute, opacity: 0.8, fillOpacity: 0.2 });
          A.label([-9, y, 0], k ? { en: 'counter B', zh: '计数器 B' } : { en: 'counter A', zh: '计数器 A' });
        });
        A.label([8.2, 11.6, 0], 'SiPM');
        A.box([0, 20, 0], [30, 0.05, 30], { color: C.det, opacity: 0.25, fill: false });
        A.label([16, 20, 0], { en: 'source plane 30 × 30 cm', zh: '源平面 30 × 30 cm' });
        resetRun(S, false, exampleSeed);
      },
      event: function (i, A, S) {
        var R = S.random, tracks = [], hits = [];
        var c, th, ph, x0, z0, dx, dz, hitA, attempts = 0;
        var targetA = !S.sample && R() < 0.8;
        do {
          c = Math.pow(R(), 0.25);
          th = Math.acos(c);
          ph = 2 * Math.PI * R();
          x0 = (R() - 0.5) * 30;
          z0 = (R() - 0.5) * 30;
          dx = Math.tan(th) * Math.cos(ph);
          dz = Math.tan(th) * Math.sin(ph);
          hitA = Math.abs(x0 + 10 * dx) < 5 && Math.abs(z0 + 10 * dz) < 5;
          attempts++;
        } while (targetA && !hitA && attempts < 400);
        var hitB = Math.abs(x0 + 30 * dx) < 5 && Math.abs(z0 + 30 * dz) < 5;
        var end = [x0 + 45 * dx, 20 - 45, z0 + 45 * dz], q = R() < 0.56 ? 1 : -1;
        tracks.push({ pts: [[x0, 20, z0], end], t0: 0, t1: 1.3, color: qcol(q), headSize: 1.6 });
        var tA = 1.3 * 10 / 45, tB = 1.3 * 30 / 45, ampA = 0, ampB = 0;
        function light(p, t, y) {
          hits.push({ pos: [0, y, 0], box: [10.2, 1.2, 10.2], t: t, color: C.hit, steady: 0.05, decay: 2.5, fillMax: 0.35 });
          for (var n = 0; n < 7; n++) {
            var tgt = [5.4, y + (R() - 0.5) * 0.8, (R() - 0.5) * 1];
            var mid = [p[0] + (R() - 0.5) * 6, y + (R() - 0.5) * 0.8, p[2] + (R() - 0.5) * 6];
            mid[0] = Math.max(-5, Math.min(5, mid[0])); mid[2] = Math.max(-5, Math.min(5, mid[2]));
            tracks.push({ pts: [p, mid, tgt], t0: t, t1: t + 0.35 + R() * 0.2, color: C.neu, opacity: 0.6, headSize: 0.5, headColor: C.neu, fadeAfter: t + 0.9, fadeTo: 0 });
          }
          hits.push({ pos: [5.6, y, 0], box: [1.4, 1.4, 1.4], t: t + 0.45, color: C.hit, steady: 0.2, decay: 2 });
        }
        if (hitA) { light([x0 + 10 * dx, 10, z0 + 10 * dz], tA, 10); ampA = (0.7 + 0.5 * R()) / c; }
        if (hitB) { light([x0 + 30 * dx, -10, z0 + 30 * dz], tB, -10); ampB = (0.7 + 0.5 * R()) / c; }
        if (!hitA && R() < 0.3) ampA = 0.3 + 0.2 * R();   // a random noise pulse
        var a = pulse(ampA, hitA ? 20 : 20 + R() * 60);
        var b = pulse(ampB, hitB ? 21 : 25 + R() * 60);
        var fa = a.crossing !== null, fb = b.crossing !== null;
        var trig = fa && fb && Math.abs(a.crossing - b.crossing) < gate;
        var scope = pulseSvg(a, b, trig);
        S.N++;
        if (trig) S.trig++;
        var total = S.N, triggers = S.trig;
        var source = S.sample
          ? bi({ en: 'Random seed', zh: '随机种子' }) + ' ' + S.seed
          : bi({ en: 'Selected example', zh: '精选示例' }) + ' ' + total;
        var examplesOnly = bi({ en: 'Favours hits on A · excluded from sample', zh: '优先展示 A 击中 · 不计入抽样' });
        var randomSample = S.sample;
        return { dur: 2.1, tracks: tracks, hits: hits,
          hud: function (t) {
            var show = t > 1.4;
            var count = show ? total : total - 1;
            var passed = !show && trig ? triggers - 1 : triggers;
            var result = randomSample
              ? bi({ en: 'triggers / trials', zh: '触发 / 抽样' }) + ' <b class="evd-fraction">' + passed + ' / ' + count + '</b>'
              : examplesOnly;
            return source + '<br>' +
              '<span class="m">A</span> ' + (show ? (fa ? '<b>' + bi({ en: 'fired', zh: '响应' }) + '</b>' : '–') : '…') + ' · <span class="m">B</span> ' + (show ? (fb ? '<b>' + bi({ en: 'fired', zh: '响应' }) + '</b>' : '–') : '…') +
              ' · <span class="m">' + bi({ en: 'coincidence', zh: '符合' }) + '</span> ' + (show ? (trig ? '<span class="neu">' + bi({ en: 'YES', zh: '是' }) + '</span>' : bi({ en: 'no', zh: '否' })) : '…') +
              (show ? scope : '<br>') + result;
          } };
      }
    });
  })();

  /* ================================================================ week 7: real spectrometer hits */
  (function () {
    var KEYS = ['01', '02', '05', '10', '20'], ZM = 0.5, B = 1.5;
    function fitLine(z, x) { var n = z.length, sz = 0, sx = 0, szz = 0, szx = 0; for (var k = 0; k < n; k++) { sz += z[k]; sx += x[k]; szz += z[k] * z[k]; szx += z[k] * x[k]; } var b = (n * szx - sz * sx) / (n * szz - sz * sz); return { b: b, a: (sx - b * sz) / n }; }
    EVD.scene('w07', {
      tag: DATA, camera: { pos: [2.8, 1.5, 1.6], target: [0, 0, 0], fov: 36, fitWidth: 3.0 }, autoRotate: 0.35,
      build: function (A) {
        [-1, -0.8, -0.6, 0.6, 0.8, 1].forEach(function (z) { A.box([0, 0, z], [1, 1, 0.006], { color: C.detHi, opacity: 0.55, fillOpacity: 0.05 }); });
        A.box([0, 0, 0], [1, 1, 1], { color: C.pos, opacity: 0.35, fillOpacity: 0.04 });
        for (var x = -0.3; x <= 0.31; x += 0.3) for (var z = -0.3; z <= 0.31; z += 0.3) A.arrow([x, -0.35, z], [0, 1, 0], 0.5, { color: C.pos, opacity: 0.35 });
        A.label([0, 0.62, 0], { en: 'magnet 1 m, B = 1.5 T ↑', zh: '磁铁 1 m，B = 1.5 T ↑' }, 'pos');
        A.label([0, 0.6, -0.8], { en: 'tracker 1', zh: '径迹室 1' });
        A.label([0, 0.6, 0.8], { en: 'tracker 2', zh: '径迹室 2' });
      },
      event: function (i, A) {
        var key = KEYS[i % KEYS.length], rows = window.EVD_DATA.w07[key], r = rows[Math.floor(i / KEYS.length) % rows.length];
        var p = r[0], xs = r.slice(1, 7).map(function (v) { return v / 1000; }), zs = r.slice(7, 13).map(function (v) { return v / 1000; });
        var L1 = fitLine(zs.slice(0, 3), xs.slice(0, 3)), L2 = fitLine(zs.slice(3), xs.slice(3));
        var pin = [L1.a + L1.b * -ZM, -ZM], pout = [L2.a + L2.b * ZM, ZM];
        var pts = [[L1.a + L1.b * -1.2, 0, -1.2]];
        var crossings = xs.map(function (x, i) { return [x, 0, zs[i]]; });
        pts.push.apply(pts, crossings.slice(0, 3));
        for (var k = 0; k <= 30; k++) {   // path inside the magnet: cubic Hermite between the two measured lines
          var s = k / 30, h00 = 2 * s * s * s - 3 * s * s + 1, h10 = s * s * s - 2 * s * s + s, h01 = -2 * s * s * s + 3 * s * s, h11 = s * s * s - s * s;
          pts.push([h00 * pin[0] + h10 * L1.b * 1 + h01 * pout[0] + h11 * L2.b * 1, 0, -ZM + s]);
        }
        pts.push.apply(pts, crossings.slice(3));
        pts.push([L2.a + L2.b * 1.25, 0, 1.25]);
        var s1 = L1.b / Math.hypot(1, L1.b), s2 = L2.b / Math.hypot(1, L2.b), prec = 0.299792458 * B * 2 * ZM / Math.abs(s2 - s1);
        var lengths = EVD.pathLengths(pts);
        var track = { pts: pts, lengths: lengths, t0: 0, t1: 1.8, color: C.neg, headSize: 0.08, samples: 220 };
        var hits = crossings.map(function (point) {
          var fraction = lengths[pts.indexOf(point)] / lengths[lengths.length - 1];
          return { pos: point, t: track.t1 * fraction, color: C.hit, size: 0.09, steady: 0.6 };
        });
        return { dur: 2.3, hold: 1.4, tracks: [track], hits: hits,
          hud: function (t) {
            return 'μ⁻ · ' + bi({ en: 'gun', zh: '粒子枪' }) + ' T = <b>' + Number(key) + ' GeV</b> · ' +
              bi({ en: 'true', zh: '真实' }) + ' p = <b>' + fmt(p, 2) + ' GeV/c</b><br>' +
              bi({ en: '6 crossings · 300 µm Si (thickness ×20)', zh: '6 个穿越点 · 300 µm 硅（厚度放大 20 倍）' }) + '<br>' +
              (t > 1.8 ? bi({ en: 'two-line reconstruction', zh: '两直线重建' }) + ': p = <b>' + fmt(prec, 2) + '</b> GeV/c <span class="m">(' + (prec / p - 1 >= 0 ? '+' : '') + fmt(100 * (prec / p - 1), 1) + '%)</span>' : '…');
          } };
      }
    });
  })();

  /* ================================================================ week 10: TF-muSR */
  (function () {
    var R = EVD.rng(101), TAU = 2.197, F = 1.3554, US = 1.1;   // animation seconds per microsecond
    function inBox(p, c, h) { return Math.abs(p[0] - c[0]) < h[0] && Math.abs(p[1] - c[1]) < h[1] && Math.abs(p[2] - c[2]) < h[2]; }
    EVD.scene('w10', {
      tag: TOY, camera: { pos: [150, 70, 120], target: [0, 0, -10], fov: 36, fitWidth: 210 }, autoRotate: 0.3,
      build: function (A, S) {
        A.box([0, 0, 0], [30, 30, 6], { color: C.detHi, opacity: 0.7, fillOpacity: 0.1 });
        A.box([0, 45, 0], [80, 6, 80], { color: C.pos, opacity: 0.55, fillOpacity: 0.05 });
        A.box([0, -45, 0], [80, 6, 80], { color: C.neg, opacity: 0.55, fillOpacity: 0.05 });
        A.label([0, 56, 0], { en: 'counter U · ID 11', zh: '计数器 U · ID 11' }, 'pos');
        A.label([0, -56, 0], { en: 'counter D · ID 1', zh: '计数器 D · ID 1' }, 'neg');
        A.label([22, 12, 0], { en: 'Cu target', zh: '铜靶' });
        [-30, 30].forEach(function (y) { A.arrow([-60, y * 0.5, 30], [1, 0, 0], 30, { color: C.mute, opacity: 0.45 }); });
        A.label([-36, 22, 30], 'B = 10 mT → x');
        S.U = 0; S.D = 0; S.hU = new Array(16).fill(0); S.hD = new Array(16).fill(0);
        S.spin = A.arrow([0, 0, -2.8], [0, 0, -1], 22, { color: '#ffffff', opacity: 0.95, head: 6, headW: 4 });
        S.spin.visible = false;
      },
      event: function (i, A, S) {
        var td = -TAU * Math.log(1 - R() * 0.93), stopZ = -2.9;
        var tStop = 0.9, tDec = tStop + td * US, w = 2 * Math.PI * F;
        var sy = -Math.sin(w * td), sz = -Math.cos(w * td), n;
        do { var cz = 2 * R() - 1, s = Math.sqrt(1 - cz * cz), ph = 2 * Math.PI * R(); n = [s * Math.cos(ph), s * Math.sin(ph), cz]; }
        while (R() * (4 / 3) > 1 + (1 / 3) * (sy * n[1] + sz * n[2]));
        var o = [(R() - 0.5) * 6, (R() - 0.5) * 6, stopZ], end = [o[0] + 130 * n[0], o[1] + 130 * n[1], o[2] + 130 * n[2]];
        var hitU = null, hitD = null;
        for (var k = 1; k <= 260; k++) { var p = [o[0] + n[0] * k * 0.5, o[1] + n[1] * k * 0.5, o[2] + n[2] * k * 0.5]; if (!hitU && inBox(p, [0, 45, 0], [40, 3, 40])) hitU = { p: p, f: k / 260 }; if (!hitD && inBox(p, [0, -45, 0], [40, 3, 40])) hitD = { p: p, f: k / 260 }; }
        var tracks = [{ pts: [[o[0], o[1], -90], o], t0: 0, t1: tStop, color: C.pos, headSize: 4 },
          { pts: [o, end], t0: tDec, t1: tDec + 0.5, color: C.pos, headSize: 3.5, opacity: 0.9 }];
        var hits = [{ pos: o, t: tDec, color: '#ffffff', size: 5, steady: 0, decay: 3 }];
        if (hitU) hits.push({ pos: [0, 45, 0], box: [80.5, 6.5, 80.5], t: tDec + 0.5 * hitU.f, color: C.pos, steady: 0.05, decay: 2, fillMax: 0.35 });
        if (hitD) hits.push({ pos: [0, -45, 0], box: [80.5, 6.5, 80.5], t: tDec + 0.5 * hitD.f, color: C.neg, steady: 0.05, decay: 2, fillMax: 0.35 });
        var counted = false, bin = Math.min(15, Math.floor(td / 0.4));
        return { dur: tDec + 0.7, hold: 0.9, tracks: tracks, hits: hits,
          update: function (t) {
            var sp = S.spin; sp.visible = t >= tStop && t < tDec; sp.position.set(o[0], o[1], o[2]);
            var tu = Math.max(0, Math.min(td, (t - tStop) / US));
            if (sp.visible) sp.setDirection(new A.THREE.Vector3(0, -Math.sin(w * tu), -Math.cos(w * tu)));
            if (!counted && t > tDec + 0.5) { counted = true; if (hitU) { S.U++; S.hU[bin]++; } if (hitD) { S.D++; S.hD[bin]++; } }
          },
          hud: function (t) {
            var tu = Math.max(0, Math.min(td, (t - tStop) / US)), bars = '';
            for (var b = 0; b < 16; b++) { var tot = S.hU[b] + S.hD[b], a = tot ? (S.hD[b] - S.hU[b]) / tot : 0, h = Math.round(Math.abs(a) * 22); bars += '<rect x="' + (b * 11) + '" y="' + (a > 0 ? 26 - h : 26) + '" width="8" height="' + Math.max(1, h) + '" fill="' + (a > 0 ? '#FF6369' : '#7393FF') + '" opacity="' + (tot ? 0.85 : 0.2) + '"/>'; }
            var curve = 'M0 26'; for (var x = 0; x <= 176; x += 2) { var tt = x / 11 * 0.4; curve += ' L' + x + ' ' + (26 - 22 * 0.26 * Math.sin(w * tt)).toFixed(1); }
            return bi({ en: 'μ⁺ stops, spin precesses, e⁺ remembers', zh: 'μ⁺ 停下，自旋进动，e⁺ 记住方向' }) + '<br>' +
              '<span class="m">t</span> ' + (t < tStop ? '–' : '<b>' + fmt(t < tDec ? tu : td, 2) + ' µs</b>') + ' · <span class="m">' + bi({ en: 'spin turned', zh: '自旋转过' }) + '</span> ' + (t < tStop ? '–' : fmt((w * tu * 180 / Math.PI) % 360, 0) + '°') + '<br>' +
              '<span class="pos">U ' + S.U + '</span> · <span class="neg">D ' + S.D + '</span> <span class="m">· A(t) = (D−U)/(D+U)</span>' +
              '<svg width="180" height="54" viewBox="0 0 180 54" style="display:block;margin-top:4px"><line x1="0" x2="176" y1="26" y2="26" stroke="#5B7690" stroke-width="0.6"/>' + bars + '<path d="' + curve + '" fill="none" stroke="#4FC98A" stroke-width="0.9" stroke-dasharray="2 2"/><text x="0" y="52" fill="#8FA0AC" font-size="8">0</text><text x="150" y="52" fill="#8FA0AC" font-size="8">6.4 µs</text></svg>';
          } };
      }
    });
  })();
})();
