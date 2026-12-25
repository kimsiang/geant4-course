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
  G4C: { css(name) { return name; } }
});
function load(script) {
  const source = fs.readFileSync(path.join(__dirname, '../assets', script), 'utf8');
  vm.runInContext(source, browser, { filename: script });
}
load('evdisplay.js');
const evd = browser.window.EVD;
const scenes = {};
evd.scene = (name, scene) => { scenes[name] = scene; };
load('evd-scenes.js');

const geometry = { surface() {}, cylinder() {}, sphere() {}, box() {}, label() {}, line() {} };
function prepare(scene) {
  const state = {};
  scene.build(geometry, state);
  return state;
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
  let arrivals = 0, stops = 0;
  for (let batch = 0; batch < 20; batch++) {
    const event = scene.event(batch, geometry, state);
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
  assert.ok(arrivals > 0 && stops > 0);
  console.log('Hill · %d arrivals in sync, %d endpoints in rock', arrivals, stops);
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
  }
  assert.ok(triggers > 0 && triggers < 200);
  console.log('Week 5 · 400 plotted pulses agree with 200 decisions, %d coincidences', triggers);
}

checkTransmission();
checkHill();
checkTrigger();
