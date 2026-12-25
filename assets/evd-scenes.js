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

    // Sparse stands of trees give the 32 m ridge a scale reference. Batch
    // the crowns and their ground shadows so orbiting costs two draws.
    function addWoodland(T, slab, span) {
      var random = EVD.rng(3851), vertices = [], shades = [], shadow = [];
      var greens = [0x27483f, 0x365543, 0x47705a, 0x526943, 0x728050];
      for (var patch = 0; patch < 36; patch++) {
        var cx = (random() - .5) * 2 * (span - 7), cz = 5 + random() * (halfLength - 11);
        var tint = new T.Color(greens[Math.floor(random() * greens.length)]);
        for (var tree = 0; tree < 7; tree++) {
          var x = cx + 12 * random() - 6, z = cz + 8 * random() - 4;
          var h = 1.3 + random() * 3.6, width = h * (.13 + random() * .12);
          var ground = surf(x), shade = .65 + random() * .6;
          for (var level = 0; level < 4; level++) {
            var base = ground + h * (.04 + level * .182);
            var r = width * (1 - level * .18);
            var apex = base + h * .43;
            for (var branch = 0; branch < 8; branch++) {
              var a = Math.PI * branch / 4 + level, b = a + Math.PI / 4;
              var sun = shade * (.72 + .12 * level - .28 * Math.cos(a));
              vertices.push(x, apex, z, x + r * Math.cos(a), base, z + r * Math.sin(a),
                x + r * Math.cos(b), base - random() * h * .1, z + r * Math.sin(b));
              for (var j = 0; j < 3; j++) shades.push(tint.r * sun, tint.g * sun, tint.b * sun);
            }
          }
          shadow.push(x - width, surf(x - width) + .06, z, x, ground + .06, z + width,
            x + .72 * h, surf(x + .72 * h) + .06, z - width);
        }
      }
      var trees = new T.BufferGeometry();
      trees.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
      trees.setAttribute('color', new T.Float32BufferAttribute(shades, 3));
      slab.add(new T.Mesh(trees, new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true })));
      var floor = new T.BufferGeometry();
      floor.setAttribute('position', new T.Float32BufferAttribute(shadow, 3));
      slab.add(new T.Mesh(floor, new T.MeshBasicMaterial({
        color: 0x0f1b18, side: T.DoubleSide, transparent: true, opacity: .38, depthWrite: false
      })));
    }


    // Look into the hill at z = 0. The exposed half follows the viewer when
    // orbiting. The transport calculation always uses the complete hill.
    function buildCutaway(A, S) {
      var T = A.THREE, slab = A.group(), span = 94;
      var profile = new T.Shape();
      profile.moveTo(-span, -12);
      for (var x = -span; x <= span; x++) profile.lineTo(x, surf(x));
      profile.lineTo(span, -12);
      profile.closePath();
      var bore = new T.Path();
      bore.absarc(0, 0, tunnelRadius, 0, 2 * Math.PI, false);
      profile.holes.push(bore);
      var rock = new T.ExtrudeGeometry(profile, { depth: halfLength, bevelEnabled: false, curveSegments: 28 });
      // Local coordinates keep the grain glued to the rock. Lighter seams
      // describe the cut stone, not different material densities.
      var stone = new T.ShaderMaterial({
        uniforms: {
          cavity: { value: new T.Vector3(VOID.c[0], VOID.c[1], VOID.r) },
          ridge: { value: new T.Vector2(H0, SIG) }
        },
        vertexShader: `
          varying vec3 point;
          varying vec3 face;
          void main() {
            point = position;
            face = normal;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          }`,
        fragmentShader: `
          uniform vec3 cavity;
          uniform vec2 ridge;
          varying vec3 point;
          varying vec3 face;
          float grain(vec2 p) {
            vec3 a = fract(vec3(p.xyx) * .1031);
            a += dot(a, a.yzx + 33.33);
            return fract((a.x + a.y) * a.z);
          }
          float noise2d(vec2 p) {
            vec2 q = floor(p), f = fract(p);
            f = f * f * (3. - 2. * f);
            return mix(mix(grain(q), grain(q + vec2(1., 0.)), f.x),
                       mix(grain(q + vec2(0., 1.)), grain(q + 1.), f.x), f.y);
          }
          void main() {
            float edge = length(point.xy - cavity.xy) - cavity.z;
            if (face.z < -.9 && edge < 0.) discard;
            float surface = ridge.x * exp(-.5 * pow(abs(point.x) / ridge.y, 2.));
            float depth = surface - point.y;
            vec2 p = abs(face.x) > .9 ? point.zy : point.xy;
            float grainValue = grain(floor(p * 5.));
            vec3 shade;
            if (face.y > .5 && depth < .1) {
              // Low scrub along the crest. Keep the mathematical surface smooth.
              vec2 uv = point.xz;
              float patches = .55 * noise2d(uv * .11) + .25 * noise2d(uv * .45) + .2 * noise2d(uv * 1.9);
              shade = mix(vec3(.16,.29,.255), vec3(.70,.73,.49), smoothstep(.21,.85,patches));
              shade *= 1.06 - face.x * .66 - point.z * .004;
              shade += (grain(floor(uv * 3.)) - .5) * .075;
              shade += .12 * (1. - smoothstep(0., .8, point.z));
            } else {
              float relief = .6 * noise2d(p * .12) + .26 * noise2d(p * .46) + .14 * noise2d(p * 1.9);
              float bed = p.y - .38 * surface + 2. * sin(p.x * .087) + 2.2 * relief;
              bed += 1.5 * sin(p.x * .115 + p.y * .16);
              float seam = noise2d(vec2(p.x * .04, bed * .57));
              vec3 shale = mix(vec3(.145,.215,.26), vec3(.46,.50,.52), relief);
              vec3 sandstone = mix(vec3(.33,.266,.22), vec3(.72,.602,.46), relief);
              float layer = smoothstep(.22, .9, .76 * noise2d(vec2(p.x * .017, bed * .134)) + .34 * seam);
              shade = mix(shale, sandstone, .8 * layer);
              shade += .115 * smoothstep(.66, .95, seam) + (grainValue - .5) * .065;
              float quartz = smoothstep(.84, .985, noise2d(vec2(p.x * .055, bed * 1.65)));
              shade += vec3(.19,.16,.11) * quartz;
              shade *= .55 + .43 * smoothstep(-12., 18., point.y);
              shade = mix(vec3(.34,.38,.25), shade, smoothstep(.5, 2.3, depth));
              shade += .25 * (1. - smoothstep(.02,.55,depth));
              if (face.z < -.9) {
                shade *= .72 + .28 * smoothstep(3., 6., length(point.xy));
                shade = mix(vec3(.61,.89,.79), shade, smoothstep(.05,.64,edge));
              } else {
                shade *= .65;
              }
            }
            gl_FragColor = vec4(shade, 1.);
          }`
      });
      slab.add(new T.Mesh(rock, stone));
      addWoodland(T, slab, span);

      // A concave hemisphere cut into the rock, lit from the open side.
      var shell = new T.SphereGeometry(VOID.r, 48, 28, 0, Math.PI);
      var normals = shell.getAttribute('normal'), shades = [];
      for (var i = 0; i < normals.count; i++) {
        var light = Math.max(0, normals.getX(i) * .3 - normals.getY(i) * .65 + normals.getZ(i) * .6);
        shades.push(.025 + .12 * light, .07 + .46 * light, .09 + .41 * light);
      }
      shell.setAttribute('color', new T.Float32BufferAttribute(shades, 3));
      var hollow = new T.Mesh(shell, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide }));
      hollow.position.fromArray(VOID.c);
      slab.add(hollow);

      // The front part of the tunnel is open along its crown. Show the
      // lining and running rails without masking the detector at the centre.
      var lining = new T.CylinderGeometry(tunnelRadius, tunnelRadius, halfLength, 44, 1, true, -2.13, 4.26);
      var radial = lining.getAttribute('normal'), metal = [];
      for (var j = 0; j < radial.count; j++) {
        var k = .33 + .2 * radial.getX(j) + .12 * radial.getZ(j);
        metal.push(k * .81, k * .98, k * 1.1);
      }
      lining.setAttribute('color', new T.Float32BufferAttribute(metal, 3));
      var invert = new T.Mesh(lining, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
      invert.rotation.x = Math.PI / 2;
      invert.position.z = -halfLength / 2;
      slab.add(invert);
      var hoops = [];
      for (var z = 0; z <= halfLength; z += 5) {
        for (var n = 0; n < 48; n++) {
          if (z > 0 && z < halfLength && n > 3 && n < 20) continue;
          for (var side = 0; side <= 1; side++) {
            var theta = (n + side) * Math.PI / 24;
            hoops.push(tunnelRadius * Math.cos(theta), tunnelRadius * Math.sin(theta), -z);
          }
        }
      }
      A.segments(hoops, { parent: slab, color: '#b7c9cf', opacity: .78 });
      var mouth = new T.Mesh(new T.RingGeometry(2.55, 3.25, 48),
        new T.MeshBasicMaterial({ side: T.DoubleSide, color: '#adbab9' }));
      mouth.position.z = -halfLength;
      slab.add(mouth);
      [-1, 1].forEach(function (rail) {
        A.line([[rail, -2.5, 0], [rail, -2.5, -halfLength]], { parent: slab, color: '#e9d6ad', opacity: .9 });
      });
      A.box(TEL, [4, 1.2, 4], { color: '#ffe6aa', fillColor: '#efa638', opacity: 1, fillOpacity: .96 });
      A.sprite(TEL, 7, C.hit);
      S.orient = function (camera) {
        // Keep the exposed section facing the viewer on either side of the hill.
        var side = camera.position.z >= 0 ? 1 : -1;
        slab.scale.z = -side;
        S.tunnel.anchor.z = side * halfLength;
        S.tunnel.p.z = side * 24;
      };
    }


    EVD.scene('muography', {
      compare: compareHill, xray: true,
      tag: TOY, camera: { pos: [113, 107, 263], target: [9, 17, 0], fov: 22, fitWidth: 218 },
      build: function (A, S) {
        if (A.THREE) buildCutaway(A, S);
        S.tunnel = A.label([-54, -29, 24], { en: 'tunnel', zh: '隧道' }, '', [0, 0, halfLength]);
        A.label([75, 49, 0], { en: 'hidden void', zh: '隐藏空洞' }, 'neu', VOID.c);
        A.label([36, -25, 0], { en: 'muon telescope', zh: '缪子望远镜' }, 'hi', TEL);
        A.label([-68, 45, 0], { en: 'rock, 2.65 g/cm³', zh: '岩石 2.65 g/cm³' }, '', [-52, surf(-52) - 5, 0]);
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
            tracks.push({ pts: [start, stop], t0: t0, t1: t0 + 0.9 * f, color: qcol(q), headSize: 4, opacity: 0.92, fadeAfter: t0 + 1.2, fadeTo: 0.66 });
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
            return '<div class="hill-readout">' +
              '<span>' + bi({ en: 'Completed pairs', zh: '已完成配对' }) + ' ' + S.n + '</span>' +
              '<dl><div><dt>' + bi({ en: 'With void', zh: '有空洞' }) + '</dt><dd><b>' + S.hit + '</b></dd></div>' +
              '<div><dt>' + bi({ en: 'Solid rock', zh: '实心山体' }) + '</dt><dd>' + S.solid + '</dd></div>' +
              '<div><dt>' + bi({ en: 'Extra arrivals', zh: '增加到达数' }) + '</dt><dd>+' + (S.hit - S.solid) + '</dd></div></dl>' +
              '<span>' + bi({ en: 'Arrivals via void', zh: '穿过空洞并到达' }) + ' ' + S.voidHits + '</span>' +
              '<span>' + bi({ en: 'Mean starting energy of survivors', zh: '到达缪子的平均初始动能' }) + ' ' +
              (S.hit ? fmt(S.Esum / S.hit, 1) + ' GeV' : '–') + '</span></div>';
          })
        };
      }
    });
  })();

  // The opaque edges are presentation geometry, drawn outside the sensitive
  // volumes. Batch them in a single lit mesh, even on the six-plane tracker.
  var alloy = 0xb5c6cf, steel = 0x425969, gasket = 0x162b38, brass = 0xd5a56e;
  function instrument(A, draw) {
    if (!A.add) return;
    var T = A.THREE, vertices = [], colors = [];
    var unit = new T.BoxGeometry(1, 1, 1), pos = unit.getAttribute('position');
    function part(x, y, z, w, h, d, finish) {
      var tint = new T.Color(finish);
      for (var i = 0; i < unit.index.count; i++) {
        var j = unit.index.getX(i);
        vertices.push(x + w * pos.getX(j), y + h * pos.getY(j), z + d * pos.getZ(j));
        colors.push(tint.r, tint.g, tint.b);
      }
    }
    draw(part);
    unit.dispose();
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    var finish = new T.MeshPhongMaterial({ vertexColors: true, specular: 0x475869, shininess: 24 });
    var hardware = A.add(new T.Mesh(geo, finish));
    A.add(new T.HemisphereLight(0xe6f6ff, 0x61768c, 0.58));
    A.add(new T.DirectionalLight(0xfff6e9, 0.76)).position.set(-3, 5, 3);
    A.add(new T.DirectionalLight(0xb9ecff, 0.64)).position.set(4, 2, -4);
    return hardware;
  }

  // A broad reflection across a translucent face keeps the far edge distinct
  // from the near edge. Translucent materials leave the particle paths visible.
  function slab(A, center, size, tint, opacity) {
    var body = A.box(center, size, { color: tint, opacity: 0.82, fillOpacity: opacity });
    if (!body) return;
    var geo = body.userData.fill.geometry;
    var pos = geo.getAttribute('position'), colors = geo.getAttribute('color');
    for (var i = 0; i < pos.count; i++) {
      var shade = colors.getX(i) * (1 - 0.53 * pos.getX(i) / size[0] - 0.4 * pos.getZ(i) / size[2]);
      colors.setXYZ(i, shade, shade, shade);
    }
  }

  function counter(A, part, y, side, thickness, tint) {
    var r = side / 2, lip = side * 0.018;
    slab(A, [0, y, 0], [side, thickness, side], tint, 0.37);
    [-1, 1].forEach(function (sign) {
      var edge = sign * (r + lip / 2);
      part(0, y, edge, side, thickness, lip, steel);
      part(edge, y, 0, lip, thickness, side + 2 * lip, gasket);
      [-1, 1].forEach(function (face) {
        var seam = y + face * thickness * 0.45;
        part(0, seam, edge, side, thickness * 0.18, lip * 1.2, alloy);
        part(edge, seam, 0, lip * 1.2, thickness * 0.18, side + 2 * lip, alloy);
        var corner = sign * (r - lip * 2);
        part(corner, y, face * (r + lip), lip * 2, thickness * 0.55, lip * 0.4, brass);
      });
    });
  }

  /* ================================================================ primer: air shower */
  (function () {
    var LAT = 0.35;   // lateral positions drawn about 10x wider than real
    function scaleLabel(trueScale) {
      var spread = trueScale ? ' ×1' : ' ≈10×';
      return '<span class="evd-scale-long">' +
        bi({ en: 'Height (km) ×1<br>Spread' + spread, zh: '高度 (km) ×1<br>横向' + spread }) +
        '</span><span class="evd-scale-short" aria-hidden="true">↕ km ×1<br>↔' + spread + '</span>';
    }

    function scaleControl(display) {
      var state = display.state;
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'evd-scale';
      button.setAttribute('aria-pressed', 'false');
      button.innerHTML = bi({ en: 'True scale', zh: '真实比例' });
      button.onclick = function () {
        state.trueScale = !state.trueScale;
        button.setAttribute('aria-pressed', String(state.trueScale));
        state.key.el.innerHTML = scaleLabel(state.trueScale);
        display.status.innerHTML = state.key.el.innerHTML;
        display.applyTime(display.t);
        display.measureLabels();
      };
      return button;
    }

    // Change only the rendering. Keep heights, random draws, times and marker sizes fixed.
    function showScale(event, trueScale) {
      if (!trueScale && !event.compressed) return;
      var factor = trueScale ? 0.1 : 1;
      event.tracks.forEach(function (track) {
        track.line.scale.set(factor, 1, factor);
        if (track.head && track.head.visible) {
          // The engine restores each moving head from its sampled path every frame.
          track.head.position.x *= factor;
          track.head.position.z *= factor;
        }
      });
      event.hits.forEach(function (hit) {
        var p = hit.H.pos;
        hit.sprite.position.set(p[0] * factor, p[1], p[2] * factor);
      });
      event.compressed = trueScale;
    }
    EVD.scene('shower', {
      tag: TOY, camera: { pos: [22, 14, 30], target: [0, 10.2, 0], fov: 41, fitWidth: 24 },
      controls: scaleControl,
      build: function (A, S) {
        S.random = EVD.rng(11);
        S.trueScale = false;
        S.key = A.label([-11, 19, 0], scaleLabel(false), 'hi evd-scale-key');
        // A sea-level disc and a 1 km staff give the cascade depth
        // without suggesting calibrated transverse distances in stretched mode.
        if (A.add) {
          var T = A.THREE;
          var sea = A.add(new T.Mesh(new T.CircleGeometry(7, 96), new T.MeshBasicMaterial({
            color: 0x386680, side: T.DoubleSide, transparent: true, opacity: 0.46, depthWrite: false
          })));
          sea.rotation.x = -Math.PI / 2;
          // Fade the atmosphere towards the top, preserving the dashed
          // neutrino lines and the true-scale comparison against the axis.
          var air = new T.CylinderGeometry(7, 7, 20, 96, 1, true);
          var pos = air.getAttribute('position'), colors = [];
          for (var j = 0; j < pos.count; j++) {
            var density = (10 - pos.getY(j)) / 20;
            colors.push(0.16, 0.38, 0.55, density * 0.3);
          }
          air.setAttribute('color', new T.Float32BufferAttribute(colors, 4));
          A.add(new T.Mesh(air, new T.MeshBasicMaterial({
            vertexColors: true, transparent: true, side: T.BackSide, depthWrite: false
          }))).position.y = 10;
          var ticks = [5.6, 0, -4.2, 5.6, 22, -4.2];
          for (var km = 0; km <= 22; km++) {
            var len = km % 5 === 0 ? 0.58 : 0.2;
            ticks.push(5.6, km, -4.2, 5.6 + len, km, -4.2 - len * 0.75);
          }
          A.segments(ticks, { color: C.detHi, opacity: 0.76 });
        }
        [[15, '15 km'], [10, '10 km'], [0, { en: 'Sea level', zh: '海平面' }]].forEach(function (h) {
          var pts = [];
          for (var k = 0; k <= 96; k++) {
            var a = 2 * Math.PI * k / 96;
            pts.push([7 * Math.cos(a), h[0], 7 * Math.sin(a)]);
          }
          A.line(pts, { color: C.detHi, opacity: h[0] ? 0.32 : 0.75 });
          A.label([8.45, h[0], -6.34], h[1], 'evd-altitude');
        });
        A.line([[0, 0, 0], [0, 22, 0]], { color: C.det, opacity: 0.15, dashed: true, dash: 0.3, gap: 0.3 });
      },
      event: function (i, A, S) {
        var R = S.random;
        var tracks = [], hits = [], top = [(R() - 0.5) * 2, 22, (R() - 0.5) * 2], vtx = [top[0] * 0.3, 15 - R() * 2, top[2] * 0.3];
        tracks.push({ pts: [top, vtx], t0: 0, t1: 0.9, color: C.pos, headSize: 0.7 });
        hits.push({ pos: vtx, t: 0.9, color: '#ffffff', size: 2.4, steady: 0, decay: 2 });
        var nPi = 5 + Math.floor(R() * 4), arrivals = [];
        for (var k = 0; k < nPi; k++) {
          var ang = 2 * Math.PI * R(), sp = LAT * (0.4 + R()), dir = [Math.cos(ang) * sp, -1, Math.sin(ang) * sp];
          var r = R(), q = r < 0.33 ? 1 : r < 0.66 ? -1 : 0;
          if (q === 0) {   // pi0 -> 2 gamma -> short electromagnetic cascade
            [-1, 1].forEach(function (s) {
              var d2 = [dir[0] + s * 0.08, -1, dir[2] - s * 0.08], len = 4 + R() * 3, end = [vtx[0] + d2[0] * len, vtx[1] - len, vtx[2] + d2[2] * len];
              tracks.push({ pts: [vtx, end], t0: 0.95, t1: 1.6, color: C.neu, opacity: 0.7, headSize: 0.35, dashed: true, dash: 0.2, gap: 0.15, fadeAfter: 2.2, fadeTo: 0.42 });
              for (var e = 0; e < 3; e++) {
                var e2 = [end[0] + (R() - 0.5) * 1.2, end[1] - 1 - R() * 2, end[2] + (R() - 0.5) * 1.2];
                tracks.push({ pts: [end, e2], t0: 1.6, t1: 2.0, color: R() < 0.5 ? C.neg : C.pos, opacity: 0.64, headSize: 0.25, fadeAfter: 2.4, fadeTo: 0.38 });
              }
            });
            continue;
          }
          var lpi = 1.5 + R() * 4, dec = [vtx[0] + dir[0] * lpi, vtx[1] - lpi, vtx[2] + dir[2] * lpi];
          tracks.push({ pts: [vtx, dec], t0: 0.95, t1: 0.95 + lpi * 0.12, color: qcol(q), headSize: 0.45, opacity: 0.85, fadeAfter: 3, fadeTo: 0.58 });
          var tm = 0.95 + lpi * 0.12, mdir = [dir[0] + (R() - 0.5) * 0.06, -1, dir[2] + (R() - 0.5) * 0.06], h = dec[1];
          var g = [dec[0] + mdir[0] * h, 0, dec[2] + mdir[2] * h];
          tracks.push({ pts: [dec, g], t0: tm, t1: tm + h * 0.11, color: qcol(q), headSize: 0.5, opacity: 0.95 });
          tracks.push({ pts: [dec, [dec[0] - mdir[0] * 0.2 + (R() - 0.5) * 0.4, 0, dec[2] + (R() - 0.5) * 0.4]], t0: tm, t1: tm + h * 0.11, color: C.neu, opacity: 0.25, dashed: true, dash: 0.15, gap: 0.25, head: false });
          hits.push({ pos: dec, t: tm, color: '#ffffff', size: 0.9, steady: 0.28, decay: 4 });
          hits.push({ pos: g, t: tm + h * 0.11, color: C.hit, size: 1.1, steady: 0.4, decay: 2 });
          arrivals.push(tm + h * 0.11);
        }
        return {
          dur: 3.4, tracks: tracks, hits: hits, timed: true,
          update: function () { showScale(this, S.trueScale); },
          hud: function (t) {
            var nMu = arrivals.filter(function (time) { return time <= t; }).length;
            return bi({ en: 'cosmic proton → pions → muons', zh: '宇宙线质子 → π 介子 → 缪子' }) + '<br>' +
              '<span class="pos">p</span> · <span class="pos">π⁺ μ⁺</span> · <span class="neg">π⁻ μ⁻</span> · <span class="neu">π⁰→γγ, ν</span><br>' +
              '<span class="m">' + bi({ en: 'muons reaching the ground', zh: '到达地面的缪子' }) + '</span> <b>' + nMu + '</b>';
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
      tracks.push({ pts: [point(-0.45), entry, point(tail)], t0: t0, t1: t0 + duration, color: qcol(q), headSize: 0.05, opacity: ok ? 1 : 0.9, fadeAfter: t0 + 1.4, fadeTo: ok ? 0.98 : 0.81 });
      hits.push({ pos: entry, t: t0 + 0.45 / speed, color: C.hit, size: 0.07, steady: 0.72 });
      var resolved = t0 + (0.45 + Math.min(lower, tail)) / speed;
      if (ok) hits.push({ pos: [x1, 0, z1], t: resolved, color: C.hit, size: 0.09, steady: 0.88 });
      return { t: resolved, ok: ok };
    }

    EVD.scene('w01', {
      tag: TOY, camera: { pos: [1.15, 1.02, 1.35], target: [0, 0.23, 0], fov: 30, fitWidth: 1.08 },
      build: function (A, S) {
        instrument(A, function (part) {
          counter(A, part, D, L, 0.012, 0x75d8cd);
          counter(A, part, 0, L, 0.012, 0x75d8cd);
          var ticks = [];
          for (var cm = 0; cm <= 50; cm += 2) {
            var mark = cm % 10 ? 0.006 : 0.022;
            ticks.push(-0.2, cm / 100, 0.2, -0.2 + mark, cm / 100, 0.2 - mark);
          }
          A.segments(ticks, { color: C.detHi, opacity: 0.78 });
        });
        A.label([0.35, D + 0.11, -0.16], { en: 'upper layer 30 × 30 cm', zh: '上层 30 × 30 cm' }, '', [L / 2, D, -L / 2]);
        A.label([0.35, -0.07, -0.15], { en: 'lower layer', zh: '下层' }, '', [L / 2, 0, -L / 2]);
        A.line([[-0.2, 0, 0.2], [-0.2, D, 0.2]], { color: C.detHi, opacity: 0.8 });
        A.label([-0.33, D / 2, 0.25], 'd = 50 cm');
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
      tag: DATA, camera: { pos: eye, fov: fov, fitWidth: 2 * distance * Math.tan(fov * Math.PI / 360) },
      archiveLength: function () { return window.EVD_DATA.w02.length; },
      glossary: 'Decay · ' + bi({ en: 'particle decays', zh: '粒子衰变' }) +
        '<br>Transportation · ' + bi({ en: 'leaves the world here', zh: '在此离开世界体' }),
      build: function (A) {
        A.box([0, 0, 0], [side, side, side], { color: C.detHi, opacity: 0.52, fillColor: 0x7099ae, fillOpacity: 0.064 });
        // Registration marks define the empty volume. The four lower scales
        // are in decimetres, with longer marks at each metre.
        var corners = [], ticks = [], r = side / 2;
        [-r, r].forEach(function (x) {
          [-r, r].forEach(function (z) {
            [-r, r].forEach(function (y) {
              corners.push(x, y, z, x * 0.85, y, z, x, y, z, x, y * 0.85, z, x, y, z, x, y, z * 0.85);
            });
          });
          for (var i = 1; i < 30; i++) {
            var p = i / 10 - r, end = x * (i % 10 === 0 ? 0.89 : 0.96);
            ticks.push(p, -r, x, p, -r, end, x, -r, p, end, -r, p);
          }
        });
        A.segments(corners, { color: 0xb2ede6, opacity: 1 });
        A.segments(ticks, { color: C.detHi, opacity: 0.66 });
        A.label([0, 2.12, 0], { en: 'world: 3 m cube, empty', zh: 'world：3 m 立方体，空' });
        A.sprite([0, 0, -1], 0.12, C.hit);
        A.label([0, -0.63, -1.9], { en: 'gun, z = −1 m', zh: '粒子枪 z = −1 m' }, '', [0, 0, -1]);
        A.arrow([0, 0, -1.4], [0, 0, 1], 0.35, { color: C.hit });
      },
      event: function (i, A) {
        var ev = window.EVD_DATA.w02[i % window.EVD_DATA.w02.length], tracks = [], hits = [], lines = [];
        var tEnd = {};
        ev.forEach(function (t) {
          var nm = NAMES[t.p] || [t.p, 0], pts = t.xyz.map(function (p) { return [p[0] / 1000, p[1] / 1000, p[2] / 1000]; });
          var len = 0; for (var k = 1; k < pts.length; k++) len += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1], pts[k][2] - pts[k - 1][2]);
          var t0 = t.par ? (tEnd[t.par] || 0) : 0, t1 = t0 + len * 0.7;
          tEnd[t.id] = t1;
          tracks.push({ pts: pts, t0: t0, t1: t1, color: qcol(nm[1]), dashed: nm[1] === 0, dash: 0.05, gap: 0.04, opacity: nm[1] === 0 ? 0.82 : 1, headSize: nm[1] === 0 ? 0.04 : 0.09, headColor: nm[1] === 0 ? C.neu : '#ffffff' });
          if (t.end === 'Decay') hits.push({ pos: pts[pts.length - 1], t: t1, color: '#ffffff', size: 0.16, steady: 0.6, decay: 3 });
          lines.push('<span class="' + (nm[1] < 0 ? 'neg' : nm[1] > 0 ? 'pos' : 'neu') + '">' + nm[0] + '</span> <span class="m">' + bi({ en: 'ends by', zh: '终止于' }) + '</span> ' + t.end + (t.end === 'Decay' ? ' <span class="m">z =</span> ' + fmt(t.xyz[t.xyz.length - 1][2] / 1000, 2) + ' m' : ''));
        });
        var dur = 0; Object.keys(tEnd).forEach(function (k) { dur = Math.max(dur, tEnd[k]); });
        var endings = tracks.map(function (track, j) { return { t: track.t1, text: lines[j] }; });
        var title = bi({ en: 'event', zh: '事例' }) + ' <b>' + (i % window.EVD_DATA.w02.length + 1) + '</b> · π⁻ 100 MeV';
        var resolved = [];
        return { dur: dur + 0.2, tracks: tracks, hits: hits, timed: true,
          hud: timedHud(endings, function (ending) {
            if (ending) resolved.push(ending.text);
            return title + '<br>' + (resolved.join('<br>') || '…');
          }) };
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
      tag: DATA, camera: { pos: [-12, 34, -4], target: [0, 0, 0], fov: 34, fitWidth: 27 },
      archiveLength: function () { return window.EVD_DATA.w03.length; },
      glossary: 'muIoni · ' + bi({ en: 'muon ionisation', zh: '缪子电离' }) +
        '<br>muBrems · ' + bi({ en: 'muon bremsstrahlung', zh: '缪子轫致辐射' }) +
        '<br>Transportation · ' + bi({ en: 'leaves the lead here', zh: '在此离开铅块' }),
      build: function (A) {
        slab(A, [0, 0, 0], [10, 10, 10], 0xa6b7c6, 0.23);
        var scale = [];
        for (var mm = 1; mm < 100; mm++) {
          var z = mm / 10 - 5;
          scale.push(-5, 5, z, -5 + (mm % 10 === 0 ? 0.55 : 0.15), 5, z);
        }
        A.segments(scale, { color: 0xdae8ef, opacity: 0.78 });
        A.label([10, 3, 0], { en: 'G4_Pb · 10 cm', zh: 'G4_Pb 铅块 · 10 cm' }, '', [5, 5, 0]);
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
        return { dur: 3.4, tracks: tracks, hits: hits, timed: true,
          hud: function (t) {
            return bi({ en: 'event', zh: '事例' }) + ' <b>' + (i % events.length + 1) + '</b> · ' +
              (projected ? bi({ en: 'x–z projection', zh: 'x–z 投影' }) : '3D') + '<br>' +
              bi({ en: 'primary steps in lead', zh: '铅内初级粒子步数' }) + ' · ' + (t < 2.1 ? '…' : summary) + '<br>' +
              bi({ en: 'secondary tracks in view', zh: '视野内次级径迹' }) + (t < 2.4 ? ' …' : ' <b>' + secondaries + '</b> · ' + identity);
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
        '<span class="evd-mode-note">' + bi({ en: 'Switching resets counts.', zh: '切换清零。' }) + '</span>' +
        '<details class="evd-seed"><summary>' + bi({ en: 'Replay or share', zh: '回放或分享' }) + '</summary><form>' +
          '<label>' + bi({ en: 'Seed', zh: '种子' }) +
            '<input type="number" required min="0" max="4294967295" step="1" inputmode="numeric">' +
          '</label>' +
          '<button type="submit">' + bi({ en: 'Replay', zh: '重新回放' }) + '</button>' +
          '<button type="button" class="evd-copy-seed">' + bi({ en: 'Copy replay link', zh: '复制回放链接' }) + '</button>' +
          '<input hidden readonly aria-label="Replay link / 回放链接">' +
        '</form></details>';
      var options = row.querySelector('.evd-seed');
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
        options.hidden = !state.sample;
        if (!state.sample) options.open = false;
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
      function trace(signal, base) {
        var y = base - threshold * scale;
        var path = signal.samples.map(function (sample, i) {
          return (i ? 'L' : 'M') + (3 * i) + ' ' + (base - sample * scale).toFixed(5);
        }).join(' ');
        return '<line x1="0" x2="180" y1="' + y + '" y2="' + y + '" stroke="var(--display-det-hi)" stroke-dasharray="3 3"/>' +
          '<path d="' + path + '" fill="none" stroke="var(--hit)" stroke-width="1.4"/>';
      }
      function time(value) { return value === null ? '–' : fmt(value, 2); }
      var delta = a.crossing !== null && b.crossing !== null ? Math.abs(a.crossing - b.crossing) : null;
      return '<svg viewBox="0 0 198 86" aria-hidden="true">' +
        (coin ? '<rect x="' + (Math.min(a.crossing, b.crossing) * 1.8) + '" y="2" width="' + gate * 1.8 + '" height="66" fill="var(--display-neu)" opacity="0.15"/>' : '') +
        trace(a, 30) + trace(b, 64) +
        '<g fill="currentColor" font-size="12"><text x="187" y="28">A</text><text x="187" y="62">B</text>' +
        '<text y="82">0</text><text x="90" y="82" text-anchor="middle">50</text>' +
        '<text x="180" y="82" text-anchor="end">100 ns</text></g></svg>' +
        '<div class="evd-times"><span>t<sub>A</sub><br>' + time(a.crossing) + ' ns</span>' +
        '<span>t<sub>B</sub><br>' + time(b.crossing) + ' ns</span>' +
        '<span>|Δt|<br>' + time(delta) + ' ns</span></div>';
    }
    EVD.scene('w05', {
      tag: TOY, camera: { pos: [46, 31, 50], target: [0, 5.4, 0], fov: 34, fitWidth: 49 },
      controls: runControls,
      resetRun: resetRun,
      build: function (A, S) {
        instrument(A, function (part) {
          [10, -10].forEach(function (y, k) {
            counter(A, part, y, 10, 1, 0x76d4cb);
            part(5.6, y, 0, 1.2, 1.2, 1.2, brass);
            part(5.6, y, 0, 0.86, 1.24, 1.24, gasket);
            A.label([-15, y, 8], k ? { en: 'counter B', zh: '计数器 B' } : { en: 'counter A', zh: '计数器 A' }, '', [-5, y, 5]);
          });
        });
        A.label([12, 11, -6], 'SiPM', 'hi', [5.6, 10, 0]);
        A.box([0, 20, 0], [30, 0.05, 30], { color: C.detHi, opacity: 0.45, fillOpacity: 0.06 });
        A.label([3, 24, 0], { en: 'source plane 30 × 30 cm', zh: '源平面 30 × 30 cm' });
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
            return '<div class="evd-observation">' + source + '<br>' + result + '<br>' +
              '<span class="m">A</span> ' + (show ? (fa ? '<b>' + bi({ en: 'fired', zh: '响应' }) + '</b>' : '–') : '…') + ' · <span class="m">B</span> ' + (show ? (fb ? '<b>' + bi({ en: 'fired', zh: '响应' }) + '</b>' : '–') : '…') +
              '<br><span class="m">' + bi({ en: 'coincidence', zh: '符合' }) + '</span> ' + (show ? (trig ? '<span class="neu">' + bi({ en: 'YES', zh: '是' }) + '</span>' : bi({ en: 'no', zh: '否' })) : '…') +
              '</div><div class="evd-scope' + (show ? '' : ' awaiting') + '">' + scope + '</div>';
          } };
      }
    });
  })();

  /* ================================================================ week 7: real spectrometer hits */
  (function () {
    var KEYS = ['01', '02', '05', '10', '20'], ZM = 0.5, B = 1.5;
    function fitDetails(display) {
      var row = document.createElement('div');
      row.className = 'evd-spin';
      row.innerHTML =
        '<button type="button" class="evd-projection">' + bi({ en: 'x–z projection', zh: 'x–z 投影' }) + '</button>' +
        '<button type="button" class="evd-replay-event">' + bi({ en: 'Replay this event', zh: '回放本次事例' }) + '</button>';
      var view = row.querySelector('.evd-projection');
      var state = display.state;
      // Keep the 3D camera and OrbitControls intact while looking down +y
      // toward the origin. This gives the usual x-up, z-right bending plane.
      var plan = new display.A.THREE.OrthographicCamera(-1.35, 1.35, 1, -1, 0.01, 10);
      plan.position.set(0, 3, 0);
      plan.up.set(1, 0, 0);
      plan.lookAt(0, 0, 0);
      state.orient = function (camera) {
        if (!state.projection || plan.top === 1.35 / camera.aspect) return;
        plan.top = 1.35 / camera.aspect;
        plan.bottom = -plan.top;
        plan.updateProjectionMatrix();
      };
      var key = document.createElement('span');
      key.className = 'lbl';
      key.innerHTML = 'x ↑ &nbsp; B<sub>y</sub> = +1.5 T &nbsp; z →';
      key.style.cssText = 'top:6px;left:50%;transform:translateX(-50%);visibility:visible;white-space:nowrap';
      view.onclick = function () {
        var flat = !state.projection;
        state.projection = flat ? plan : null;
        display.controls.enabled = !flat && display.rotOn;
        display.canvas.style.touchAction = flat ? 'pan-y' : display.rotOn ? 'none' : 'pan-y';
        display.toolbar.querySelector('.evd-tray').style.display = flat ? 'none' : '';
        display.toolbar.querySelector('.evd-view').style.display = flat ? 'none' : '';
        display.labelsEl.style.visibility = flat ? 'hidden' : '';
        if (flat) display.labelsEl.append(key);
        else key.remove();
        // All supports and pole windings share one batched mesh. Each layer
        // remains visible but must not write to the depth buffer in plan view.
        var m = state.hardware.material;
        m.transparent = flat;
        m.opacity = flat ? 0.015 : 1;
        m.depthWrite = !flat;
        state.arrows.forEach(function (arrow) { arrow.visible = !flat; });
        view.innerHTML = bi(flat ? { en: 'Back to 3D', zh: '返回三维视图' } : { en: 'x–z projection', zh: 'x–z 投影' });
        display.cameraMoved = true;
        display.render();
        // The expanded camera tray can push the bend behind a phone's sticky header.
        display.stage.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      };
      row.querySelector('.evd-replay-event').onclick = function () {
        display.stage.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        display.replayEvent();
      };
      var details = document.createElement('details');
      details.className = 'evd-fit';
      details.innerHTML = '<summary>' + bi({ en: 'Inspect the six crossings and fit', zh: '查看六个穿越点与拟合结果' }) + '</summary>' +
        '<div class="evd-fit-data"></div>';
      details.addEventListener('toggle', function () {
        if (details.open && !display.userPaused) display.btnPlay.click();
      });
      display.state.fitPanel = details.lastElementChild;
      row.append(details);
      return row;
    }

    function showFit(panel, key, index, row, incoming, outgoing, s1, s2, momentum) {
      var crossings = row.slice(1, 7).map(function (x, i) {
        return '<tr><th scope="row">' + (i + 1) + '</th><td>' + x + '</td><td>' + row[7 + i] + '</td></tr>';
      });
      function tracker(planes, slope, sine) {
        return '<dt>' + bi({ en: 'Planes', zh: '探测面' }) + ' ' + planes + '</dt>' +
          '<dd>m = ' + fmt(slope, 8) + '<br>sin θ = ' + fmt(sine, 8) + '</dd>';
      }
      panel.innerHTML = '<table><caption>T = ' + Number(key) + ' GeV · ' +
        bi({ en: 'Archive row', zh: '存档行号' }) + ' ' + (index + 1) + '</caption>' +
        '<thead><tr><th scope="col">' + bi({ en: 'Plane', zh: '探测面' }) + '</th>' +
        '<th scope="col">x (mm)</th><th scope="col">z (mm)</th></tr></thead><tbody>' +
        crossings.join('') + '</tbody></table>' +
        '<div><strong>sin θ = m / √(1 + m²)</strong><dl>' +
        tracker('1–3', incoming, s1) + tracker('4–6', outgoing, s2) + '</dl>' +
        '|Δsin θ| = ' + fmt(Math.abs(s2 - s1), 8) + '<br>' +
        'p = 0.299792458 × 1.5 × 1 / |Δsin θ|<br>' +
        '<strong>' + bi({ en: 'Fit', zh: '重建' }) + ' p = ' + fmt(momentum, 5) + ' GeV/c</strong><br>' +
        bi({ en: 'True', zh: '真实' }) + ' p = ' + row[0] + ' GeV/c</div>';
    }
    function fitLine(z, x) { var n = z.length, sz = 0, sx = 0, szz = 0, szx = 0; for (var k = 0; k < n; k++) { sz += z[k]; sx += x[k]; szz += z[k] * z[k]; szx += z[k] * x[k]; } var b = (n * szx - sz * sx) / (n * szz - sz * sz); return { b: b, a: (sx - b * sz) / n }; }
    EVD.scene('w07', {
      tag: DATA, camera: { pos: [3.225, 1.5, -0.014], target: [0, 0, 0], fov: 36, fitWidth: 2.9 },
      archiveLength: function () { return KEYS.length * window.EVD_DATA.w07[KEYS[0]].length; },
      controls: fitDetails,
      build: function (A, S) {
        S.hardware = instrument(A, function (part) {
          [-1, -0.8, -0.6, 0.6, 0.8, 1].forEach(function (z) {
            A.box([0, 0, z], [1, 1, 0.006], { color: 0x95dbd5, opacity: 0.72, fillOpacity: 0.18 });
            [-1, 1].forEach(function (s) {
              part(0, s * 0.52, z, 1.02, 0.04, 0.036, alloy);
              part(0, s * 0.55, z, 1.02, 0.02, 0.042, steel);
              for (var i = 0; i < 8; i++) {
                part((i - 3.5) * 0.12, s * 0.562, z, 0.086, 0.007, 0.028, brass);
              }
            });
          });
          // The pole faces frame the 1 m field region in the default view.
          // The x–z projection makes a tilted view's occluded bend readable.
          [-1, 1].forEach(function (s) {
            part(0, s * 0.518, 0, 1, 0.036, 1, steel);
            part(0, s * 0.58, 0, 0.94, 0.09, 0.94, gasket);
            for (var i = 0; i < 3; i++) {
              part(0, s * (0.551 + i * 0.03), 0, 0.96, 0.021, 0.96, 0xbb784d);
            }
            part(0, s * 0.65, 0, 1, 0.05, 1, steel);
            part(0, s * 0.677, 0, 0.92, 0.005, 0.92, gasket);
          });
        });
        A.box([0, 0, 0], [1, 1, 1], { color: C.pos, opacity: 0.24, fillOpacity: 0.045 });
        S.arrows = [-0.3, 0, 0.3].map(function (z) {
          return A.arrow([0, -0.35, z], [0, 1, 0], 0.65, { color: C.pos, opacity: 0.64 });
        });
        A.label([0, 1.02, 0], { en: 'magnet 1 m, B = 1.5 T ↑', zh: '磁铁 1 m，B = 1.5 T ↑' }, 'pos');
        A.label([0, 0.82, -0.88], { en: 'tracker 1', zh: '径迹室 1' }, '', [0, 0.55, -0.8]);
        A.label([0, 0.82, 0.88], { en: 'tracker 2', zh: '径迹室 2' }, '', [0, 0.55, 0.8]);
      },
      event: function (i, A, S) {
        var key = KEYS[i % KEYS.length], rows = window.EVD_DATA.w07[key];
        var index = Math.floor(i / KEYS.length) % rows.length, r = rows[index];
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
        if (S && S.fitPanel) showFit(S.fitPanel, key, index, r, L1.b, L2.b, s1, s2, prec);
        var lengths = EVD.pathLengths(pts);
        var track = { pts: pts, lengths: lengths, t0: 0, t1: 1.8, color: C.neg, dashed: true, dash: 0.064, gap: 0.022, headSize: 0.08, samples: 220 };
        var hits = crossings.map(function (point) {
          var fraction = lengths[pts.indexOf(point)] / lengths[lengths.length - 1];
          return { pos: point, t: track.t1 * fraction, color: C.hit, size: 0.125, steady: 0.94 };
        });
        return { dur: 2.3, hold: 1.4, tracks: [track], hits: hits,
          hud: function (t) {
            return 'μ⁻ · ' + bi({ en: 'gun', zh: '粒子枪' }) + ' T = <b>' + Number(key) + ' GeV</b> · ' +
              bi({ en: 'true', zh: '真实' }) + ' p = <b>' + fmt(p, 3) + ' GeV/c</b><br>' +
              bi({ en: '6 crossings · 300 µm Si (thickness ×20)', zh: '6 个穿越点 · 300 µm 硅（厚度放大 20 倍）' }) + '<br>' +
              (t > 1.8 ? bi({ en: 'two-line reconstruction', zh: '两直线重建' }) + ': p = <b>' + fmt(prec, 3) + '</b> GeV/c <span class="m">(' + (prec / p - 1 >= 0 ? '+' : '') + fmt(100 * (prec / p - 1), 1) + '%)</span>' : '…');
          } };
      }
    });
  })();

  /* ================================================================ week 10: TF-muSR */
  (function () {
    var TAU = 2.197, F = 1.3554, US = 1.1;   // animation seconds per microsecond
    function inBox(p, c, h) { return Math.abs(p[0] - c[0]) < h[0] && Math.abs(p[1] - c[1]) < h[1] && Math.abs(p[2] - c[2]) < h[2]; }
    var WIDTH = 0.1, BINS = 60, WINDOW = WIDTH * BINS;
    var CDF = -Math.expm1(-WINDOW / TAU);
    // Mean of 0.26 sin(ωt) in [a, b), weighted by the decay-time density.
    // An independent illustrative reference, not a fit to the counter hits.
    function binMean(a, b) {
      var k = 1 / TAU, w = 2 * Math.PI * F;
      function primitive(t) {
        return -Math.exp(-k * t) * (k * Math.sin(w * t) + w * Math.cos(w * t)) / (k * k + w * w);
      }
      return 0.26 * (primitive(b) - primitive(a)) / (TAU * (Math.exp(-k * a) - Math.exp(-k * b)));
    }
    var reference = '', pitch = 180 / BINS;
    for (var j = 0; j < BINS; j++) {
      var y = 44 - 32 * binMean(j * WIDTH, (j + 1) * WIDTH);
      reference += 'M' + (24 + j * pitch + 0.2) + ' ' + y.toFixed(4) + 'h' + (pitch - 0.4);
    }
    function asymmetry(S) {
      var bars = '', values = [];
      for (var bin = 0; bin < BINS; bin++) {
        var total = S.hU[bin] + S.hD[bin];
        if (!total) continue;
        var value = (S.hD[bin] - S.hU[bin]) / total;
        values.push(fmt(bin * WIDTH, 1) + '–' + fmt((bin + 1) * WIDTH, 1) + ' µs, U ' + S.hU[bin] +
          ', D ' + S.hD[bin] + ', A ' + fmt(value, 3));
        var height = value ? Math.abs(value) * 32 : 1.5;
        var top = value ? 44 - Math.max(value, 0) * 32 : 44 - height / 2;
        var fill = value > 0 ? 'var(--display-neg)' : value < 0 ? 'var(--display-pos)' : 'currentColor';
        bars += '<rect x="' + (24.2 + bin * pitch) + '" y="' + top + '" width="' + (pitch - 0.4) +
          '" height="' + height + '" fill="' + fill + '" opacity="0.85"/>';
      }
      var description = G4C.t('Asymmetry in 0.1 µs bins from 0 to 6 µs. Undefined for empty bins.',
        '不对称度，0 到 6 µs，每 0.1 µs 一个区间。无计数时不对称度未定义。');
      if (values.length) description += ' ' + values.join('. ');
      var observed = bars ? { en: 'Bars · observed A(t)', zh: '柱形 · 观测 A(t)' }
        : { en: 'No counter hits yet', zh: '计数器尚未记录到信号' };
      return '<svg class="evd-asymmetry" viewBox="0 0 208 100" role="img" aria-label="' + description + '">' +
        '<path d="M24 12H204 M24 76H204" fill="none" stroke="var(--display-det)" stroke-width="0.8"/>' +
        '<path d="M24 12V76 M24 44H204" fill="none" stroke="var(--display-muted)" stroke-width="1"/>' +
        bars + '<path d="' + reference + '" fill="none" stroke="var(--display-neu)" stroke-width="1.8"/>' +
        '<g fill="currentColor" font-size="12" text-anchor="end">' +
        '<text x="19" y="16">+1</text><text x="19" y="48">0</text><text x="19" y="80">−1</text>' +
        '<text x="24" y="96" text-anchor="middle">0</text><text x="114" y="96" text-anchor="middle">3</text>' +
        '<text x="204" y="96">6 µs</text></g></svg>' +
        '<span class="evd-reference">' + bi({ en: 'Dashes · model per 0.1 µs bin', zh: '短线 · 每 0.1 µs 的模型均值' }) +
        '</span><br>' + bi(observed);
    }

    function spinControls(display) {
      var row = document.createElement('div');
      row.className = 'evd-spin';
      row.innerHTML =
        '<button type="button" class="evd-before-decay">' + bi({ en: 'Step to just before decay', zh: '跳至衰变前一刻' }) + '</button>' +
        '<button type="button" class="evd-replay-decay">' + bi({ en: 'Replay this decay', zh: '回放本次衰变' }) + '</button>';
      function setPlayback(playing) {
        display.userPaused = !playing;
        display.setPlayLabel();
        display.sync();
      }
      function seek(replay) {
        var event = display.E;
        event.replaying = replay;
        display.t = replay ? event.stopTime : event.beforeDecay;
        display.applyTime(display.t);
        display.updateHud(true);
        display.render();
        display.status.innerHTML = event.readout(display.t);
        setPlayback(replay);
      }
      display.state.endReplay = function () {
        setPlayback(false);
        display.status.innerHTML = display.E.readout(display.t);
      };
      row.querySelector('.evd-before-decay').onclick = function () { seek(false); };
      row.querySelector('.evd-replay-decay').onclick = function () { seek(true); };
      return row;
    }
    EVD.scene('w10', {
      tag: TOY, camera: { pos: [150, 70, 120], target: [0, -6, -7], fov: 42, fitWidth: 190 },
      controls: spinControls,
      build: function (A, S) {
        S.random = EVD.rng(101);
        slab(A, [0, 0, 0], [30, 30, 6], 0xe59f6b, 0.43);
        instrument(A, function (part) {
          counter(A, part, 45, 80, 6, C.pos);
          counter(A, part, -45, 80, 6, C.neg);
        });
        A.label([-52, 52, 30], 'U · ID 11', 'pos', [-40, 45, 40]);
        A.label([-60, -63, 49], 'D · ID 1', 'neg', [-40, -45, 40]);
        A.label([33, 25, -25], 'Cu', '', [15, 15, 0]);
        [-30, 30].forEach(function (y) { A.arrow([-60, y * 0.5, 30], [1, 0, 0], 30, { color: C.mute, opacity: 0.45 }); });
        A.label([-36, 22, 30], 'B = 10 mT');
        S.U = 0; S.D = 0; S.hU = new Array(BINS).fill(0); S.hD = new Array(BINS).fill(0);
        S.spin = A.arrow([0, 0, -2.8], [0, 0, -1], 22, { color: '#ffffff', opacity: 0.95, head: 6, headW: 4 });
        S.spin.visible = false;
      },
      event: function (i, A, S) {
        var R = S.random;
        // Invert the exponential CDF over exactly the window plotted below.
        var td = -TAU * Math.log1p(-R() * CDF), stopZ = -2.9;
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
        var counted = false, bin = Math.floor(td / WIDTH);
        function outcome(t) {
          if (t < tStop) return { en: 'μ⁺ approaching copper', zh: 'μ⁺ 射向铜靶' };
          if (t < tDec) return { en: 'Before decay', zh: '衰变前' };
          if (hits[1] && t >= hits[1].t) {
            return hitU ? { en: 'U hit', zh: '击中上计数器' } : { en: 'D hit', zh: '击中下计数器' };
          }
          if (t < tDec + 0.5) return { en: 'e⁺ in flight', zh: '正电子飞行中' };
          return { en: 'Missed both', zh: '均未击中' };
        }
        function readout(t) {
          var tu = Math.max(0, Math.min(td, (t - tStop) / US));
          var angle = fmt((w * tu * 180 / Math.PI) % 360, 0);
          return '#' + (i + 1) + ' · <b>' + bi(outcome(t)) + '</b><br>' +
            't = ' + (t < tStop ? '–' : fmt(tu, 2) + ' µs') + ' · ' +
            bi({ en: 'Spin', zh: '自旋' }) + ' ' + (t < tStop ? '–' : angle + '°');
        }
        return { dur: tDec + 0.7, hold: 0.9, tracks: tracks, hits: hits,
          stopTime: tStop, beforeDecay: Math.max(tStop, tDec - 1e-7), readout: readout,
          update: function (t) {
            var sp = S.spin;
            sp.visible = t >= tStop;
            sp.position.set(o[0], o[1], o[2]);
            sp.line.material.opacity = sp.cone.material.opacity = t < tDec ? 0.95 : 0.45;
            var tu = Math.max(0, Math.min(td, (t - tStop) / US));
            if (sp.visible) sp.setDirection(new A.THREE.Vector3(0, -Math.sin(w * tu), -Math.cos(w * tu)));
            if (!counted && hits[1] && t >= hits[1].t) {
              counted = true;
              if (hitU) { S.U++; S.hU[bin]++; }
              if (hitD) { S.D++; S.hD[bin]++; }
            }
            if (this.replaying && t >= this.dur) {
              this.replaying = false;
              S.endReplay();
            }
          },
          hud: function (t) {
            return '<div class="evd-spin-reading">' + readout(t) + '</div>' +
              '<div class="evd-totals"><span class="m">' + bi({ en: 'Faint arrow · final spin', zh: '淡色箭头 · 衰变时的自旋' }) + '</span><br>' +
              bi({ en: 'Totals', zh: '累计' }) + ' · <span class="pos">U ' + S.U + '</span> · <span class="neg">D ' + S.D +
              '</span><br>A(t) = (D−U)/(D+U)' + asymmetry(S) + '</div>';
          } };
      }
    });
  })();
})();
