// Run with node tools/check_events.js. Only the renderer is stubbed. Evaluate
// the checked-in random generators and the HTML that the displays actually use.
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const browser = vm.createContext({
  window: {},
  document: { readyState: 'loading', addEventListener() {} },
  G4C: {
    css(name) { return name; },
    t(en, zh) { return this.lang === 'zh' ? zh : en; }
  }
});
function load(script) {
  const source = fs.readFileSync(path.join(__dirname, '../assets', script), 'utf8');
  vm.runInContext(source, browser, { filename: script });
}
load('evdisplay.js');
const evd = browser.window.EVD;
const scenes = {};
evd.scene = (name, scene) => { scenes[name] = scene; };
load('evd-data.js');
load('evd-scenes.js');

const geometry = { surface() {}, cylinder() {}, sphere() {}, box() {}, label() {}, line() {} };
function prepare(scene) {
  const state = {};
  scene.build(geometry, state);
  return state;
}

function checkShower() {
  const scene = scenes.shower;
  const state = prepare(scene);
  const event = scene.event(0, geometry, state);
  const raw = JSON.stringify([event.tracks, event.hits]);
  const ground = event.hits.filter(hit => hit.pos[1] === 0).sort((a, b) => a.t - b.t);
  assert.equal(ground.length, 5);
  ground.forEach((hit, i) => {
    assert.ok(event.hud(hit.t - 1e-6).includes('<b>' + i + '</b>'));
    assert.ok(event.hud(hit.t).includes('<b>' + (i + 1) + '</b>'));
  });

  // Mirror the engine's wrapping of model coordinates in rendered objects.
  function vector() {
    return { set(x, y, z) { this.xyz = [x, y, z]; } };
  }
  event.tracks = event.tracks.map(T => ({ T, line: { scale: vector() } }));
  event.hits = event.hits.map(H => ({ H, sprite: { position: vector() } }));
  for (const factor of [0.1, 1]) {
    state.trueScale = factor === 0.1;
    event.update();
    for (const { line } of event.tracks) assert.deepEqual(line.scale.xyz, [factor, 1, factor]);
    for (const { H, sprite } of event.hits) {
      const [x, y, z] = H.pos;
      assert.deepEqual(sprite.position.xyz, [x * factor, y, z * factor]);
    }
  }
  assert.equal(JSON.stringify([event.tracks.map(t => t.T), event.hits.map(h => h.H)]), raw);
  const reset = scene.event(0, geometry, prepare(scene));
  assert.equal(JSON.stringify([reset.tracks, reset.hits]), raw);
  console.log('Shower · two scales, unchanged paths and five synchronised ground arrivals');
}

// Independently test each face of the solid, including very short edge paths.
// Only an inward crossing can switch on a counter. Check its entry time too.
function checkFaces(event, track, y, halfSide, halfHeight) {
  const [start, end] = track.pts;
  const half = [halfSide, halfHeight, halfSide];
  const centre = [0, y, 0];
  const delta = end.map((x, k) => x - start[k]);
  const hit = event.hits.find(h => h.box && h.pos[1] === y);
  for (let j = 0; j < 3; j++) {
    if (!delta[j]) continue;
    const face = centre[j] - Math.sign(delta[j]) * half[j];
    const f = (face - start[j]) / delta[j];
    if (f < 0 || f >= 1) continue;
    if (half.some((limit, k) => k !== j && Math.abs(start[k] + f * delta[k] - centre[k]) >= limit)) continue;
    assert.ok(hit, 'a crossing was skipped');
    assert.ok(Math.abs(hit.t - (track.t0 + f * (track.t1 - track.t0))) < 1e-10);
    return 1;
  }
  assert.ok(!hit, 'counter fired without a geometric crossing');
  return 0;
}

function checkSolids() {
  const scene = scenes.w05, state = prepare(scene);
  for (const [seed, size, expected] of [[null, 200, 177], [0, 2000, 268]]) {
    scene.resetRun(state, seed !== null, seed);
    let flashes = 0;
    for (let i = 0; i < size; i++) {
      const e = scene.event(i, geometry, state);
      for (const y of [10, -10]) flashes += checkFaces(e, e.tracks[0], y, 5, 0.5);
      if (seed === null && i === 44) assert.match(e.hud(e.dur), /A 6\.44 /);
    }
    assert.equal(flashes, expected);
    console.log('Week 5 · all %d physical crossings seen in %d rays', flashes, size);
  }
}

function checkSpin() {
  const scene = scenes.w10;
  const api = {
    ...geometry,
    THREE: { Vector3: class { constructor(x, y, z) { this.xyz = [x, y, z]; } } },
    arrow() {
      return {
        line: { material: {} }, cone: { material: {} }, position: { set() {} },
        setDirection(v) { this.direction = v.xyz; }
      };
    }
  };
  const state = {};
  scene.build(api, state);
  const first = scene.event(0, api, state);
  assert.match(first.hud(first.beforeDecay), /0\.30 µs.*145°/);
  assert.match(first.readout(first.beforeDecay), /Before decay/);
  assert.match(first.readout(first.dur), /Missed both/);
  const emptyChart = first.hud(first.dur);
  assert.match(emptyChart, />\+1<.*>0<.*>−1<.*Dashes · square-counter prediction per 0\.1 µs bin.*No counter hits yet/);
  assert.match(emptyChart, /role="img" aria-label="Asymmetry.*Undefined for empty bins/);
  browser.G4C.lang = 'zh';
  assert.match(first.hud(first.dur), /无计数时不对称度未定义/);
  browser.G4C.lang = 'en';
  assert.doesNotMatch(emptyChart, /<rect/);
  assert.equal(state.hU.length, 60);
  assert.equal(state.hD.length, 60);
  // Independent 48-point quadrature over the stop patch and the square
  // face gives <n_y>/3 = 0.2797563446516483, <n_z>/3 = 0.008990258482762045.
  assert.ok(Math.abs(scene.binMean(0.1, 0.2) - 0.2601906713882274) < 1e-12);
  // Compare every plotted dash with direct midpoint integration, independent
  // of the analytic primitive. A reference at the bin centre would fail.
  const dashes = [...emptyChart.matchAll(/M([\d.]+) ([\d.]+)h2\.6/g)];
  assert.equal(dashes.length, 60);
  for (const [bin, dash] of dashes.entries()) {
    let weight = 0, sum = 0;
    for (let j = 0; j < 1000; j++) {
      const t = 0.1 * (bin + (j + 0.5) / 1000), w = Math.exp(-t / 2.197);
      const phase = 2 * Math.PI * 1.3554 * t;
      weight += w * (1 - 0.008990258482762045 * Math.cos(phase));
      sum += w * 0.2797563446516483 * Math.sin(phase);
    }
    assert.ok(Math.abs(+dash[1] - (24.2 + bin * 3)) < 1e-9);
    assert.ok(Math.abs((44 - +dash[2]) / 32 - sum / weight) < 2e-6);
  }
  // Force a hit arbitrarily close to the upper edge. No clipping into a
  // shorter sampling window and no indexing beyond the final bin.
  const draws = [1 - 2 ** -32, 0.5, 0.25, 0, 0.5, 0.5];
  state.random = () => draws.shift();
  const last = scene.event(1, api, state);
  assert.ok(Math.abs((last.tracks[1].t0 - last.stopTime) / 1.1 - 6) < 1e-7);
  last.update(last.dur);
  assert.equal(state.hU[59], 1);
  assert.match(last.readout(last.dur), /5900–5950 .+<b>5950–6000<\/b> ns/);
  assert.match(last.evidence(), /seed 101 · #2/);
  assert.match(last.hud(last.dur), /5\.9–6\.0 µs, U 1, D 0, A -1\.000/);
  assert.equal(state.hU.length, 60);
  console.log('Week 10 · 60 integrated model bins, last 5.9–6.0 µs bin populated');
  scene.build(api, state);
  let hits = 0;
  for (let i = 0; i < 40; i++) {
    const event = scene.event(i, api, state);
    if (!i) assert.deepEqual(event.tracks, first.tracks);
    assert.ok(event.beforeDecay < event.tracks[1].t0);
    event.update(event.beforeDecay);
    assert.ok(state.spin.visible);
    const direction = state.spin.direction;
    const opacity = state.spin.line.material.opacity;
    if (event.hits[1]) {
      const crossing = event.hits[1].t;
      event.update(crossing - 1e-6);
      assert.equal(state.U + state.D, hits);
      event.update(crossing);
      assert.equal(state.U + state.D, ++hits);
    }
    event.update(event.dur);
    const result = event.hits[1] ? (event.hits[1].pos[1] > 0 ? 'U hit' : 'D hit') : 'Missed both';
    assert.ok(event.readout(event.dur).includes(result));
    assert.ok(!event.readout(event.beforeDecay).includes(result));
    assert.ok(state.spin.visible && state.spin.line.material.opacity < opacity);
    direction.forEach((value, axis) => assert.ok(Math.abs(value - state.spin.direction[axis]) < 1e-5));
    const counts = JSON.stringify([state.U, state.D, state.hU, state.hD]);
    const chart = event.hud(event.dur);
    if (hits) assert.match(chart, /<rect.*Bars · observed A\(t\)/);
    for (let bin = 0; bin < 60; bin++) {
      const u = state.hU[bin], d = state.hD[bin];
      if (!u && !d) continue;
      const interval = (bin * 0.1).toFixed(1) + '–' + ((bin + 1) * 0.1).toFixed(1);
      const a = ((d - u) / (d + u)).toFixed(3);
      assert.ok(chart.includes(`${interval} µs, U ${u}, D ${d}, A ${a}`));
    }
    event.update(event.stopTime);
    event.update(event.beforeDecay);
    event.update(event.dur);
    assert.equal(JSON.stringify([state.U, state.D, state.hU, state.hD]), counts);
    assert.equal(event.hud(event.dur), chart);
  }
  assert.ok(state.U && state.D);
  console.log('Week 10 · 40 decays replayed, %d counter hits counted once', hits);
  scene.build(api, state);
  let flashes = 0;
  for (let i = 0; i < 20000; i++) {
    const e = scene.event(i, api, state);
    for (const y of [45, -45]) flashes += checkFaces(e, e.tracks[1], y, 40, 3);
    if (i === 198) assert.match(e.readout(e.dur), /U hit.*Bin/);
  }
  assert.equal(flashes, 6198);
  console.log('Week 10 · all %d physical crossings seen in 20,000 decays', flashes);
}

function checkTransmission() {
  const scene = scenes.w01;
  const state = prepare(scene);
  assert.equal(evd.transmissionLimit(152, 152), 'ε ≥ 0.9805');
  assert.equal(evd.transmissionLimit(0, 152), 'ε ≤ 0.0195');
  assert.equal(evd.transmissionLimit(0, 1), 'ε ≤ 0.9500');
  for (let i = 0; i < 19; i++) {
    const event = scene.event(i, geometry, state);
    assert.match(event.hud(event.dur), /95% limit/);
    assert.doesNotMatch(event.hud(event.dur), /±/);
    const demo = scene.example();
    assert.equal(demo.hits.length, 2);
    assert.match(demo.hud(), /excluded/);
  }
  assert.equal(state.N, 152);
  assert.equal(state.k, 0);
  const event = scene.event(19, geometry, state);
  const hit = event.hits.find(h => h.pos[1] === 0);
  assert.match(event.hud(0), /ε ≤ 0.0195/);
  assert.match(event.hud(hit.t), /N = 157 .*<b>1<\/b>.*±/);
  assert.match(event.hud(hit.t - 1e-6), /<b>0<\/b>/);
  assert.equal(state.N, 160);
  console.log('Week 1 · both bounds, first hit on ray 157, 19 demos outside sample');
}

function checkHill() {
  const scene = scenes.muography;
  const state = prepare(scene);
  let arrivals = 0, stops = 0, previousHud;
  for (let batch = 0; batch < 20; batch++) {
    const event = scene.event(batch, geometry, state);
    if (previousHud) assert.equal(event.hud(0), previousHud);
    previousHud = event.hud(event.dur);
    const count = t => Number(event.hud(t).match(/<b>(\d+)<\/b>/)[1]);
    assert.equal(count(0), arrivals);
    for (const hit of event.hits) {
      const [x, y, z] = hit.pos;
      if (hit.box) {
        assert.ok(Math.hypot(x, y) < 3);
        assert.equal(count(hit.t - 1e-6), arrivals);
        arrivals++;
        assert.equal(count(hit.t), arrivals);
      } else {
        assert.ok(Math.hypot(x - 16, y - 14, z) >= 7, 'stop inside cavity');
        assert.ok(Math.hypot(x, y) >= 3, 'stop in tunnel air');
        assert.ok(y <= 32 * Math.exp(-x * x / (2 * 45 * 45)), 'stop above hill');
        stops++;
      }
    }
    assert.equal(count(event.dur), arrivals);
  }
  assert.equal(arrivals + stops, 520);
  assert.equal(arrivals, 9);
  const total = (bins, field) => bins.reduce((sum, bin) => sum + bin[field], 0);
  const start = scene.compare(520, true);
  assert.equal(total(start, 'arrived'), state.hit);
  assert.equal(total(start, 'solid'), state.solid);
  const study = scene.compare(20000, true);
  const control = scene.compare(20000, false);
  assert.equal(total(study, 'rays'), 20000);
  assert.equal(total(study, 'solid'), 155);
  assert.equal(total(study, 'arrived'), 174);
  study.forEach((bin, i) => {
    const filled = control[i];
    assert.equal(filled.rays, bin.rays);
    assert.equal(filled.solid, bin.solid);
    assert.equal(filled.arrived, filled.solid);
    assert.equal(filled.gain, 0);
    assert.equal(bin.gain, (bin.arrived - bin.solid) / bin.rays);
    assert.ok(0 <= bin.low && bin.low <= bin.gain && bin.gain <= bin.high && bin.high <= 1);
    if (bin.hi <= 0) assert.equal(bin.gain, 0);
  });
  assert.equal(study[2].low.toFixed(6), '0.002838');
  assert.equal(study[2].high.toFixed(6), '0.007975');
  // A comparison must never advance the animation's random stream.
  const demo = scene.example();
  const stop = demo.pair.stop;
  assert.equal(demo.pair.draw, 1740);
  assert.equal(demo.pair.energy.toFixed(2), '16.13');
  assert.equal(demo.pair.angle.toFixed(2), '30.42');
  assert.ok(Math.hypot(stop[0], stop[1]) > 3);
  assert.ok(Math.hypot(...demo.pair.arrival) < 3);
  assert.equal(demo.hits.length, 1);
  assert.match(demo.hud(), /Solid · stops.*Void · arrives/);
  assert.equal(scene.compare(demo.pair.draw - 1, true).every(b => b.arrived === b.solid), true);
  assert.equal(scene.compare(demo.pair.draw, true).some(b => b.arrived > b.solid), true);
  assert.equal(state.n, 520);
  const next = scene.event(20, geometry, state);
  assert.equal(next.hud(0), previousHud);
  const continued = scene.compare(546, true);
  assert.equal(total(continued, 'arrived'), state.hit);
  assert.equal(total(continued, 'solid'), state.solid);
  console.log('Hill · %d arrivals in sync, %d endpoints in rock', arrivals, stops);
  console.log('Hill · 20,000 matched rays, 19 extra arrivals with the void and zero in the control');
}

// Read back the chart vertices and interpolate the crossing independently.
// In the SVG, smaller y coordinates correspond to larger pulse amplitudes.
function crossing(vertices, threshold) {
  const points = [...vertices.matchAll(/[ML]([\d.]+) ([\d.]+)/g)]
    .map(match => ({ x: +match[1], y: +match[2] }));
  assert.equal(points.length, 61);
  const i = points.findIndex(p => p.y < threshold);
  if (i < 0) return null;
  const a = points[i - 1], b = points[i];
  return (a.x + (b.x - a.x) * (a.y - threshold) / (a.y - b.y)) / 1.8;
}

function checkTrigger() {
  const scene = scenes.w05;
  const state = prepare(scene);
  let triggers = 0;
  for (let i = 1; i <= 200; i++) {
    const event = scene.event(i - 1, geometry, state);
    const chart = event.hud(event.dur);
    const pulses = [...chart.matchAll(/<line [^>]*y1="([\d.]+)"[^>]*\/><path d="([^"]+)"/g)];
    assert.equal(pulses.length, 2);
    const [a, b] = pulses.map(match => crossing(match[2], +match[1]));
    const fired = channel => chart.includes('>' + channel + '</span> <b>');
    assert.equal(fired('A'), a !== null);
    assert.equal(fired('B'), b !== null);
    if (i === 24) assert.equal(a, null);
    const coincidence = a !== null && b !== null && Math.abs(a - b) < 20;
    assert.equal(chart.includes('>YES<'), coincidence);
    if (coincidence) triggers++;
    assert.equal(state.trig, triggers);
    const first = Math.min(a ?? Infinity, b ?? Infinity);
    if (isFinite(first)) {
      assert.ok(Math.abs(first - event.first.ns) < 1e-4);
      assert.ok(Math.abs(event.first.frame - (1.4 + 0.007 * first)) < 1e-6);
    } else assert.equal(event.first, null);
    const baseline = JSON.stringify(event.tracks);
    for (const gate of [0, 0.5, 1, 20, 40]) {
      assert.equal(event.testGate(gate), a !== null && b !== null && Math.abs(a - b) < gate);
      if (event.first) assert.match(event.evidence(), /first crossing/);
    }
    event.testGate(null);
    assert.equal(event.hud(event.dur), chart);
    assert.equal(JSON.stringify(event.tracks), baseline);
    assert.equal(state.trig, triggers);
    assert.equal(state.N, i);
  }
  assert.ok(triggers > 0 && triggers < 200);
  console.log('Week 5 · 400 pulses, 200 decisions, 1,000 independent gate checks, %d coincidences', triggers);
}

function checkTriggerSample() {
  const scene = scenes.w05;
  const state = prepare(scene);
  const example = scene.event(0, geometry, state);
  assert.match(example.hud(example.dur), /excluded from sample/);
  assert.doesNotMatch(example.hud(example.dur), /triggers \/ trials/);
  function sample(seed) {
    scene.resetRun(state, true, seed);
    assert.equal(state.N, 0);
    assert.equal(state.trig, 0);
    const run = [];
    for (let i = 0; i < 200; i++) {
      const event = scene.event(i, geometry, state);
      if (!i) assert.match(event.hud(0), />0 \/ 0<\/b>/);
      const hud = event.hud(event.dur);
      assert.ok(hud.includes('>' + state.trig + ' / ' + (i + 1) + '</b>'));
      run.push([event.tracks[0].pts, hud]);
    }
    return run;
  }
  const run = sample(0);
  // Random mode must keep the first sampled ray even when it misses A.
  const draw = evd.rng(0);
  draw(); draw(); // cos(theta), phi
  const [start, end] = run[0][0];
  assert.equal(start[0], (draw() - 0.5) * 30);
  assert.equal(start[2], (draw() - 0.5) * 30);
  const missedA = axis => Math.abs(start[axis] + (end[axis] - start[axis]) * 10 / 45) >= 5;
  assert.ok(missedA(0) || missedA(2));
  scene.resetRun(state, false, 0);
  assert.equal(state.trig, 0);
  assert.equal(scene.event(0, geometry, state).hud(example.dur), example.hud(example.dur));
  assert.deepEqual(sample(0), run);
  assert.notDeepEqual(sample(4294967295)[0][0], run[0][0]);
  console.log('Week 5 · 200 unselected rays and readouts replay identically after a mode switch');
}

function checkPionFrame() {
  // Fit every rotation of the cube, even when the viewport is square.
  const camera = scenes.w02.camera;
  const radius = Math.hypot(...camera.pos) * Math.sin(camera.fov * Math.PI / 360);
  assert.ok(radius > 1.5 * Math.sqrt(3), 'one or more world corners may be clipped');
  const rows = browser.window.EVD_DATA.w02;
  assert.equal(scenes.w02.archiveLength(), rows.length);
  for (const [i, row] of rows.entries()) {
    const event = scenes.w02.event(i);
    for (const [j, track] of row.entries()) {
      for (const point of track.xyz) assert.ok(Math.hypot(...point) / 1000 <= radius);
      const time = event.tracks[j].t1;
      const resolved = t => event.hud(t).split('ends by').length - 1;
      assert.equal(resolved(time - 1e-8), event.tracks.filter(item => item.t1 < time).length);
      assert.equal(resolved(time), event.tracks.filter(item => item.t1 <= time).length);
    }
  }
  console.log('Week 2 · entire 3 m cube and recorded pion events inside the camera frustum');
}

function checkLeadReplay() {
  const records = browser.window.EVD_DATA.w03;
  assert.equal(scenes.w03.archiveLength(), records.length);
  records.forEach((row, i) => {
    const event = scenes.w03.event(i);
    assert.doesNotMatch(event.hud(0), /muIoni|muBrems|Transportation|species unknown/);
    assert.doesNotMatch(event.hud(event.tracks[0].t1), /species unknown/);
    const hud = event.hud(event.dur);
    const visible = point => Math.abs(point[1]) <= 14;
    const primary = row[1].filter(visible);
    assert.equal(event.tracks.length, 1);
    assert.equal(event.tracks[0].pts.length, primary.length);
    assert.equal(event.hits.length, Object.values(row).flat().filter(visible).length);
    assert.match(hud, /species unknown/);
    assert.match(hud, /Transportation 1\b/);
    for (const step of primary.filter(point => point[1] > -5 && point[1] <= 5)) {
      const process = step[2];
      const count = primary.filter(p => p[1] > -5 && p[1] <= 5 && p[2] === process).length;
      assert.ok(hud.includes(process + ' ' + count));
    }
  });
  console.log('Week 3 · %d projected events checked against archived endpoints', records.length);
}

function checkSpectrometer() {
  const commands = fs.readFileSync(path.join(__dirname, '../code/week07/spectrometer.mac'), 'utf8');
  const energies = [...commands.matchAll(/gun\/energy (\d+) GeV/g)].map(match => +match[1]);
  const rows = Object.values(browser.window.EVD_DATA.w07).flat();
  assert.equal(scenes.w07.archiveLength(), rows.length);
  for (let i = 0; i < rows.length; i++) {
    const event = scenes.w07.event(i);
    const energy = energies[i % energies.length];
    const momentum = Math.sqrt(energy * (energy + 2 * 0.1056583755));
    const hud = event.hud(event.dur);
    assert.equal(event.hits.length, 6);
    const track = event.tracks[0];
    const distances = [0];
    track.pts.slice(1).forEach(([x, y, z], j) => {
      const a = track.pts[j];
      distances.push(distances[j] + Math.hypot(x - a[0], y - a[1], z - a[2]));
    });
    const length = distances[distances.length - 1];
    for (const hit of event.hits) {
      const crossing = track.pts.findIndex(point => point[2] === hit.pos[2]);
      assert.deepEqual(track.pts[crossing], hit.pos);
      const travelled = (hit.t - track.t0) * length / (track.t1 - track.t0);
      assert.ok(Math.abs(travelled - distances[crossing]) < 1e-9);
    }
    // The refit uses a two-point slope on the affected side. On the other
    // side all three tracker planes are equally spaced, so the fitted slope
    // is again the slope through its two outer crossings.
    const hits = event.hits.map(h => h.pos);
    function sine(a, b) {
      const dx = b[0] - a[0], dz = b[2] - a[2];
      return dx / Math.hypot(dx, dz);
    }
    event.fit.diagnostics.forEach(({ residual, refit }, j) => {
      const left = hits.slice(0, 3).filter((p, k) => k !== j);
      const right = hits.slice(3).filter((p, k) => k + 3 !== j);
      const delta = sine(right[0], right.at(-1)) - sine(left[0], left.at(-1));
      assert.ok(Math.abs(0.299792458 * 1.5 / Math.abs(delta) - refit) < 1e-8);
      const [a, b, c] = hits.slice(j < 3 ? 0 : 3);
      const curvature = a[0] + c[0] - 2 * b[0];
      const expected = 1000 * curvature * (j % 3 === 1 ? -2 : 1) / 6;
      assert.ok(Math.abs(residual - expected) < 1e-9);
    });
    assert.ok(hud.includes('T = <b>' + energy + ' GeV'));
    assert.ok(hud.includes('p = <b>' + momentum.toFixed(3) + ' GeV/c'));
    if (!i) assert.match(hud, /1\.104<\/b> GeV\/c.*\+0\.3%/);
    assert.ok(hud.includes('×20') && hud.includes('20 倍'));
  }
  console.log('Week 7 · %d kinetic energies and %d momenta with all six flashes synchronised', energies.length, rows.length);
}

checkShower();
checkPionFrame();
checkLeadReplay();
checkSpectrometer();
checkTransmission();
checkHill();
checkTrigger();
checkTriggerSample();
checkSolids();
checkSpin();
