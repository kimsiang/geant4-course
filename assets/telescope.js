/* Project a slow-motion muon onto the exact orthographic Cycles view.
   The GLB and OrbitControls only load when a student opens the inspector. */
(function () {
  'use strict';
  const figure = document.querySelector('.telescope');
  if (!figure) return;
  let canvas = figure.querySelector('canvas');
  const toggle = figure.querySelector('.beam-toggle');
  const inspect = figure.querySelector('.open-model');
  const retry = document.createElement('span');
  retry.setAttribute('aria-live', 'polite');
  toggle.append(retry);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const saveData = navigator.connection && navigator.connection.saveData;
  let paused = reduce.matches || saveData;
  let visible = false;
  let inspecting = false;
  let frame = 0;
  let elapsed = 0;
  let last = 0;
  let context;
  let animation;
  let failed = false;
  let loading = false;

  function label() {
    let name = paused ? G4C.t('Play muon animation', '播放缪子动画') :
      G4C.t('Pause muon animation', '暂停缪子动画');
    toggle.classList.toggle('retry', failed);
    toggle.setAttribute('aria-busy', String(loading));
    retry.hidden = !failed;
    if (failed) {
      const action = loading ? { en: 'Loading animation…', zh: '正在加载动画…' } :
        { en: 'Retry animation', zh: '重试动画' };
      const markup = G4C.bi(action);
      if (retry.innerHTML !== markup) retry.innerHTML = markup;
      name = G4C.t(action.en, action.zh);
    }
    toggle.setAttribute('aria-label', name);
    toggle.title = name;
    toggle.classList.toggle('paused', !!paused);
  }

  function animate(now) {
    frame = requestAnimationFrame(animate);
    if (now - last < 1000 / 30 - 1) return;
    elapsed += Math.min(now - last, 100);
    last = now;
    animation.draw(elapsed);
  }

  function sync() {
    cancelAnimationFrame(frame);
    label();
    if (!animation || paused || !visible || inspecting || document.hidden) return;
    last = performance.now();
    frame = requestAnimationFrame(animate);
  }

  function fallback() {
    cancelAnimationFrame(frame);
    if (animation) animation.dispose();
    animation = null;
    context = null;
    loading = false;
    failed = true;
    canvas.hidden = true;
    // A lost context may never be restored. Retry with a fresh overlay and
    // keep both the rendered poster and the focused button in place.
    const replacement = canvas.cloneNode(false);
    canvas.replaceWith(replacement);
    canvas = replacement;
    label();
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
    const observer = 'ResizeObserver' in window && new ResizeObserver(resize);
    if (observer) observer.observe(canvas);
    else window.addEventListener('resize', resize);
    resize();
    return {
      draw,
      dispose() {
        if (observer) observer.disconnect();
        else window.removeEventListener('resize', resize);
        renderer.dispose();
      }
    };
  }

  async function start() {
    if (animation || loading) return;
    const overlay = canvas;
    try {
      if (!context) {
        const options = { alpha: true, powerPreference: 'low-power' };
        context = canvas.getContext('webgl2', options) || canvas.getContext('webgl', options);
        inspect.hidden = false;
        if (!context) {
          inspect.querySelector('span').innerHTML = G4C.bi({ en: 'Explore spacing', zh: '探究层间距' });
          inspect.dataset.view = 'poster';
          return;
        }
        delete inspect.dataset.view;
        canvas.addEventListener('webglcontextlost', () => {
          if (canvas === overlay) fallback();
        }, { once: true });
        toggle.hidden = false;
      }
      // Defer the download until Play when reduced motion or data saving is on.
      if (paused && !failed) return;
      loading = true;
      label();
      const THREE = await EVD.loadThree();
      if (canvas !== overlay) return;
      if (context.isContextLost()) return fallback();
      canvas.hidden = false;
      animation = build(THREE, context);
      loading = false;
      failed = false;
      sync();
    } catch (error) {
      if (canvas === overlay) fallback();
    }
  }

  toggle.addEventListener('click', () => {
    if (failed) return start();
    paused = !paused;
    if (!paused) start();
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
      if (visible && !failed) start();
      sync();
    }).observe(figure);
  } else {
    visible = true;
    start();
    sync();
  }
})();
