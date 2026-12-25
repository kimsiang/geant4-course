/* Project a slow-motion muon onto the exact orthographic Cycles view.
   The GLB and OrbitControls only load when a student opens the inspector. */
(function () {
  'use strict';
  const figure = document.querySelector('.telescope');
  if (!figure) return;
  const canvas = figure.querySelector('canvas');
  const toggle = figure.querySelector('.beam-toggle');
  const inspect = figure.querySelector('.open-model');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const saveData = navigator.connection && navigator.connection.saveData;
  let paused = reduce.matches || saveData;
  let visible = false;
  let inspecting = false;
  let frame = 0;
  let elapsed = 0;
  let last = 0;
  let render;

  function label() {
    const name = paused ? G4C.t('Play muon animation', '播放缪子动画') :
      G4C.t('Pause muon animation', '暂停缪子动画');
    toggle.setAttribute('aria-label', name);
    toggle.title = name;
    toggle.classList.toggle('paused', !!paused);
  }

  function animate(now) {
    frame = requestAnimationFrame(animate);
    if (now - last < 1000 / 30 - 1) return;
    elapsed += Math.min(now - last, 100);
    last = now;
    render(elapsed);
  }

  function sync() {
    cancelAnimationFrame(frame);
    label();
    if (!render || paused || !visible || inspecting || document.hidden) return;
    last = performance.now();
    frame = requestAnimationFrame(animate);
  }

  function fallback() {
    cancelAnimationFrame(frame);
    render = null;
    toggle.hidden = true;
    inspect.hidden = true;
    canvas.hidden = true;
  }

  function build(THREE, context) {
    const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true });
    const scene = new THREE.Scene();
    // A 6:5 field with a positive y axis pointing up. One unit = image height.
    const camera = new THREE.OrthographicCamera(-.6, .6, .5, -.5, .1, 5);
    camera.position.z = 2;
    const spot = document.createElement('canvas');
    spot.width = spot.height = 128;
    const brush = spot.getContext('2d');
    const light = brush.createRadialGradient(64, 64, 0, 64, 64, 64);
    light.addColorStop(0, 'white');
    light.addColorStop(.09, 'rgba(255,255,255,.96)');
    light.addColorStop(.22, 'rgba(255,255,255,.45)');
    light.addColorStop(.5, 'rgba(255,255,255,.12)');
    light.addColorStop(1, 'rgba(255,255,255,0)');
    brush.fillStyle = light;
    brush.fillRect(0, 0, 128, 128);
    const texture = new THREE.CanvasTexture(spot);

    function glow(color, width, height) {
      const material = new THREE.SpriteMaterial({
        map: texture, color, depthWrite: false, blending: THREE.AdditiveBlending
      });
      const sprite = new THREE.Sprite(material);
      sprite.scale.set(width, height, 1);
      scene.add(sprite);
      return sprite;
    }

    // World-to-camera output from tools/blender/telescope.py, ordered top to bottom.
    const slope = .4417;
    // Each row gives the hit height and the two ends of the struck strip,
    // projected in image-height units relative to the centre of the poster.
    const strips = [
      [.28652, .25076, .27135, -.04004, .16381],
      [.40851, .28346, .00490, -.27079, .20237],
      [.59149, .10024, -.03948, -.19055, -.14702],
      [.71349, .26235, -.34055, -.29190, -.14308]
    ];
    const hits = strips.map(([v, x1, y1, x2, y2]) => {
      const flash = glow(0xff993b, .25, .25);
      const strip = glow(0x57fff9, 1, .037);
      strip.material.rotation = Math.atan2(y1 - y2, x1 - x2);
      strip.position.set((x1 + x2) / 2, (y1 + y2) / 2, 0);
      flash.position.set((.5 - v) * slope, .5 - v, 0);
      return { v, flash, strip, length: Math.hypot(x1 - x2, y1 - y2) };
    });
    const head = glow(0xfff8dc, .073, .073);
    const halo = glow(0xff8822, .20, .20);
    const trail = glow(0xffaa32, .018, .33);
    trail.material.rotation = -Math.atan(slope);

    // Two depths of faint, drifting points outside the active area of the detector.
    const random = EVD.rng(31415);
    function field(count, size, color) {
      const positions = [];
      for (let i = 0; i < count; i++) {
        const x = (random() - .5) * 1.2;
        const y = random() - .5;
        if (Math.abs(x) + Math.abs(y) * .9 < .55) continue;
        positions.push(x, y, -random());
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      const material = new THREE.PointsMaterial({
        map: texture, color, size, sizeAttenuation: false, depthWrite: false,
        transparent: true, blending: THREE.AdditiveBlending
      });
      const dust = new THREE.Points(geometry, material);
      scene.add(dust);
      return dust;
    }
    const far = field(620, 3.2, 0x439acf);
    const near = field(128, 5, 0x79dffe);
    const period = 4200;
    function draw(ms) {
      const phase = ms % period / period;
      const angle = 2 * Math.PI * phase;
      const v = phase * 1.6 - .08;
      head.position.set((.5 - v) * slope, .5 - v, 0);
      halo.position.copy(head.position);
      trail.position.set((.58 - v) * slope, .58 - v, 0);
      for (const hit of hits) {
        const age = v - hit.v;
        const intensity = Math.exp(age < 0 ? age * 78 : -age * 12);
        hit.flash.material.opacity = intensity;
        hit.strip.scale.x = hit.length * THREE.MathUtils.clamp(age * 30, .02, 1.3);
        hit.strip.material.opacity = intensity * 1.4;
      }
      near.position.set(.016 * Math.cos(angle), .022 * Math.sin(angle), 0);
      far.position.y = .009 * Math.sin(angle);
      near.material.opacity = .65 + .16 * Math.sin(angle);
      far.material.opacity = .6;
      renderer.render(scene, camera);
    }
    function resize() {
      const ratio = Math.min(1.5, window.devicePixelRatio || 1);
      renderer.setPixelRatio(ratio);
      const scale = Math.min(1, canvas.clientWidth / 600);
      far.material.size = 3.2 * scale;
      near.material.size = 5 * scale;
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
      draw(elapsed);
    }
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
    else window.addEventListener('resize', resize);
    resize();
    return draw;
  }

  let started = false;
  async function start() {
    if (started) return;
    started = true;
    try {
      const options = { alpha: true, powerPreference: 'low-power' };
      const context = canvas.getContext('webgl2', options) || canvas.getContext('webgl', options);
      if (!context) return fallback();
      canvas.addEventListener('webglcontextlost', fallback);
      inspect.hidden = false;
      toggle.hidden = false;
      label();
      if (paused) {
        // A reduced-motion visit can inspect the poster without downloading Three.js.
        await new Promise(resolve => toggle.addEventListener('click', resolve, { once: true }));
      }
      const THREE = await EVD.loadThree();
      if (context.isContextLost()) return;
      render = build(THREE, context);
      sync();
    } catch (error) {
      fallback();
    }
  }

  toggle.addEventListener('click', () => {
    paused = !paused;
    sync();
  });
  if (reduce.addEventListener) reduce.addEventListener('change', () => {
    if (reduce.matches) {
      paused = true;
      sync();
    }
  });
  window.addEventListener('g4c:lang', label);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('g4c:model', event => {
    inspecting = event.detail;
    sync();
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      if (visible) start();
      sync();
    }).observe(figure);
  } else {
    visible = true;
    start();
  }
})();
