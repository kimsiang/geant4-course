/* On-demand viewer for the four planes exported by tools/blender/telescope.py. */
(function () {
  'use strict';
  const opener = document.querySelector('.open-model');
  if (!opener) return;

  const poster = 'media/brand/telescope.webp';
  const dialog = document.createElement('dialog');
  if (!dialog.showModal) {
    opener.addEventListener('click', () => location.assign(poster));
    return;
  }

  const bi = (en, zh) => G4C.bi({ en, zh });
  const icon = path => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"
    fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="${path}"/></svg>`;
  const turn = icon('M8 4 4 8l4 4M4 8h8c5.5 0 9.5 2.3 9.5 5s-4 5-9.5 5-9.5-2.3-9.5-5');
  const tilt = icon('M5 11l7-7 7 7M12 4v16');
  opener.setAttribute('aria-haspopup', 'dialog');
  dialog.className = 'model-inspector';
  dialog.setAttribute('aria-labelledby', 'model-title');
  dialog.innerHTML = `
    <div class="model-head">
      <div>
        <h2 id="model-title">${bi('Muon telescope', '缪子望远镜')}</h2>
        <div class="model-caption">${bi('Illustrative geometry', '几何示意')}</div>
      </div>
      <button class="model-close" type="button" autofocus>${icon('M6 6l12 12M18 6 6 18')}</button>
    </div>
    <div class="model-stage">
      <canvas tabindex="0" role="img"></canvas>
      <img alt="" hidden>
      <div class="model-gauge">
        <div>${bi('Side view', '侧视图')}</div>
        <svg viewBox="-52 -70 104 146" fill="none" aria-hidden="true">
          <path class="gauge-planes" stroke="#92c0dc" stroke-width="2"/>
          <path class="gauge-track" stroke="#ffc365" stroke-width="1.8"/>
          <path class="gauge-guides" stroke="#ffd791" stroke-dasharray="3 3"/>
          <path class="gauge-gap" stroke="#ffd791" stroke-width="1.6"/>
          <g class="gauge-reference" stroke="#86efdc" stroke-width="1.5">
            <circle r="6.5"/><circle r="6.5"/>
          </g>
          <g class="gauge-hits" fill="#ffd477" stroke="#172538">
            <circle r="4"/><circle r="4"/><circle r="4"/><circle r="4"/>
          </g>
        </svg>
        <strong>Δx <span>1.00×</span></strong>
      </div>
    </div>
    <div class="model-recovery">
      <div role="status"></div>
      <button class="model-retry" type="button" hidden>${bi('Retry 3D view', '重新加载三维模型')}</button>
    </div>
    <div class="model-tools">
      <div class="model-question" id="spacing-question">
        ${bi('At a fixed angle, double the plane spacing. How does the outer hit gap Δx change?',
          '角度不变，层间距加倍。最外侧两击中点的水平间距 Δx 如何变化？')}
      </div>
      <div class="model-choices" role="group" aria-labelledby="spacing-question">
        <button type="button" data-factor="0.5" aria-pressed="false">${bi('Halves', '减半')}</button>
        <button type="button" data-factor="1" aria-pressed="false">${bi('Same', '不变')}</button>
        <button type="button" data-factor="2" aria-pressed="false">${bi('Doubles', '加倍')}</button>
      </div>
      <div class="model-bar">
        <label for="plane-spacing">${bi('Plane spacing', '探测面间距')}</label>
        <output for="plane-spacing">1.00×</output>
        <input id="plane-spacing" type="range" min="100" max="200" step="5" value="100">
      </div>
      <div class="model-feedback">
        <div class="model-result" role="status" aria-atomic="true"></div>
        <div class="model-reference">${bi('Compare the gold dots with the starting rings.',
          '对比金色亮点与初始圆环。')}</div>
        <div aria-hidden="true" class="model-reserve"></div>
      </div>
      <div class="model-actions">
        <div>
          <button class="model-left" type="button">${turn}</button>
          <button class="model-right" type="button">${turn}</button>
        </div>
        <div>
          <button class="model-up" type="button">${tilt}</button>
          <button class="model-down" type="button">${tilt}</button>
        </div>
        <div>
          <button class="model-zoom-out" type="button">${icon('M5 12h14')}</button>
          <button class="model-zoom-in" type="button">${icon('M5 12h14M12 5v14')}</button>
        </div>
      </div>
      <div class="model-modes">
        <button class="model-drag" type="button" aria-pressed="true">
          ${bi('Drag to rotate', '拖动旋转')}<span class="model-drag-state" aria-hidden="true"></span>
        </button>
        <button class="model-reset" type="button">
          ${icon('M3 4v6h6M3.5 10A8.5 8.5 0 1 1 5 17')}${bi('Reset', '重置')}
        </button>
      </div>
      <a class="model-lab" href="week01.html#s-toy">${bi('Try two planes in Week 1', '第 1 周 · 试试双层探测器')}${icon('M4 12h16m-6-6 6 6-6 6')}</a>
    </div>`;
  document.body.appendChild(dialog);
  let canvas = dialog.querySelector('canvas');
  const image = dialog.querySelector('img');
  const status = dialog.querySelector('.model-recovery [role=status]');
  const retry = dialog.querySelector('.model-retry');
  const choices = Array.from(dialog.querySelectorAll('[data-factor]'));
  const result = dialog.querySelector('.model-result');
  const range = dialog.querySelector('input');
  const output = dialog.querySelector('output');
  const close = dialog.querySelector('.model-close');
  const left = dialog.querySelector('.model-left');
  const right = dialog.querySelector('.model-right');
  const up = dialog.querySelector('.model-up');
  const down = dialog.querySelector('.model-down');
  const zoomIn = dialog.querySelector('.model-zoom-in');
  const zoomOut = dialog.querySelector('.model-zoom-out');
  const drag = dialog.querySelector('.model-drag');
  const reset = dialog.querySelector('.model-reset');
  const reviewHits = bi('Check the dots.', '再看亮点。');
  const explanation = bi('The horizontal gap doubles.', '水平间距加倍。');
  // Reserve the longest answer in the current language so the canvas keeps its scale.
  dialog.querySelector('.model-reserve').innerHTML = reviewHits + ' ' + explanation;

  // At fixed track slope, every pair of hit offsets scales with the gap.
  // Let students try the slider before choosing a prediction as well.
  function compareHits() {
    const prediction = choices.find(button => button.getAttribute('aria-pressed') === 'true');
    const doubled = range.value === range.max;
    let answer = '';
    if (doubled) {
      if (prediction) answer = prediction.dataset.factor === '2'
        ? bi('Correct.', '预测正确。') : reviewHits;
      answer += ' ' + explanation;
    } else if (prediction || range.value !== range.defaultValue) {
      answer = bi('Move the slider to 2.00× to check.', '把滑块移至 2.00×，验证预测。');
    }
    if (result.innerHTML !== answer) result.innerHTML = answer;
  }
  choices.forEach(button => button.addEventListener('click', () => {
    choices.forEach(option => option.setAttribute('aria-pressed', String(option === button)));
    compareHits();
  }));
  range.addEventListener('input', compareHits);

  function labelControls() {
    close.title = G4C.t('Close', '关闭');
    left.title = G4C.t('Rotate left', '向左旋转');
    right.title = G4C.t('Rotate right', '向右旋转');
    up.title = G4C.t('Tilt up', '向上转动');
    down.title = G4C.t('Tilt down', '向下转动');
    zoomIn.title = G4C.t('Zoom in', '放大');
    zoomOut.title = G4C.t('Zoom out', '缩小');
    for (const button of [close, left, right, up, down, zoomIn, zoomOut]) {
      button.setAttribute('aria-label', button.title);
    }
    image.alt = G4C.t('A muon crosses four detector planes. Gold dots mark the hits.',
      '缪子穿过四个探测面，金色亮点表示击中位置。');
    canvas.setAttribute('aria-label', image.alt + G4C.t(' Use arrow keys to rotate and + or − to zoom.',
      '方向键旋转，加减键缩放。'));
  }

  async function loadTelescope() {
    const THREE = await EVD.loadGLTF();
    const [gltf] = await Promise.all([
      new THREE.GLTFLoader().loadAsync('media/brand/telescope.glb'),
      EVD.loadOrbit()
    ]);
    // r128 loads emissiveFactor but leaves Blender's strength extension unhandled.
    // The parser maps each shared material once, even across all four stations.
    const { associations, json } = gltf.parser;
    for (const [material, source] of associations) {
      if (source.type !== 'materials') continue;
      const strength = json.materials[source.index].extensions?.KHR_materials_emissive_strength?.emissiveStrength;
      if (Number.isFinite(strength)) material.emissiveIntensity = strength;

      // Blend the front faces of the strips once, keeping the exported tint and alpha.
      if (material.transparent) {
        material.side = THREE.FrontSide;
        material.depthWrite = false;
        material.envMapIntensity = 0.25;
      }
    }
    return gltf.scene;
  }

  // A small cubemap gives the metal rails softbox reflections without a live reflection pass.
  function studio() {
    const colors = ['#689bff', '#a3f6ff', '#effaff', '#4078c5', '#ffdfb8', '#85b8ff'];
    const faces = colors.map((color, i) => {
      const face = document.createElement('canvas');
      face.width = face.height = 128;
      const ctx = face.getContext('2d');
      ctx.fillStyle = '#081329';
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = ctx.shadowColor = color;
      ctx.shadowBlur = 16;
      if (i < 2) ctx.fillRect(38, 6, 32, 116);
      else ctx.fillRect(6, 25, 116, 38);
      return face;
    });
    const texture = new THREE.CubeTexture(faces);
    texture.encoding = THREE.sRGBEncoding;
    texture.needsUpdate = true;
    return texture;
  }

  // Project the same world-space hits onto x–y, independently of the orbit camera.
  function sideView(levels, direction) {
    const gauge = dialog.querySelector('.model-gauge');
    const markers = gauge.querySelectorAll('.gauge-hits circle');
    const reference = gauge.querySelectorAll('.gauge-reference circle');
    const planes = gauge.querySelector('.gauge-planes');
    const guides = gauge.querySelector('.gauge-guides');
    const gap = gauge.querySelector('.gauge-gap');
    const ratio = gauge.querySelector('strong span');
    const outer = [Math.min(...levels), Math.max(...levels)];
    const baseline = (outer[1] - outer[0]) * direction.x;
    const scale = 56 / (outer[1] * range.max / 100);
    gauge.querySelector('.gauge-track').setAttribute('d', `M${-65 * direction.x} 65 L${65 * direction.x} -65`);
    outer.forEach((y, i) => {
      reference[i].setAttribute('cx', y * direction.x * scale);
      reference[i].setAttribute('cy', -y * scale);
    });
    return function update(hits) {
      const points = hits.map(hit => hit.position).sort((a, b) => a.y - b.y);
      const first = points[0], last = points[points.length - 1];
      const left = first.x * scale, right = last.x * scale;
      planes.setAttribute('d', points.map(p => `M-43 ${-p.y * scale}h86`).join(' '));
      points.forEach((p, i) => {
        markers[i].setAttribute('cx', p.x * scale);
        markers[i].setAttribute('cy', -p.y * scale);
      });
      guides.setAttribute('d', `M${left} ${-first.y * scale}V66 M${right} ${-last.y * scale}V66`);
      gap.setAttribute('d', `M${left} 63v8m0 -4H${right}m0 -4v8`);
      ratio.textContent = ((last.x - first.x) / baseline).toFixed(2) + '×';
      range.setAttribute('aria-valuetext', output.value + G4C.t(', horizontal gap ', '，水平间距 ') + ratio.textContent);
    };
  }

  const trackSlope = 0.38;
  function addTrack(scene, levels) {
    const direction = new THREE.Vector3(trackSlope, 1, 0.07);
    const updateGauge = sideView(levels, direction);
    // Let the opaque rails occlude the beam. A dashed trace marks hidden segments.
    const ray = new THREE.Group();
    const beam = new THREE.CylinderGeometry(1, 1, 1, 12);
    for (const [radius, opacity] of [[0.07, 0.05], [0.035, 0.2], [0.014, 0.95]]) {
      const light = new THREE.Mesh(beam, new THREE.MeshBasicMaterial({
        color: 0xff850d, transparent: true, opacity, depthWrite: false
      }));
      light.scale.set(radius, 1, radius);
      light.renderOrder = 1;
      ray.add(light);
    }
    const axis = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, -0.5, 0), new THREE.Vector3(0, 0.5, 0)
    ]);
    const hidden = new THREE.Line(axis, new THREE.LineDashedMaterial({
      color: 0xffc677, transparent: true, opacity: 0.65,
      depthWrite: false, depthFunc: THREE.GreaterDepth, dashSize: 0.07, gapSize: 0.05
    }));
    hidden.computeLineDistances();
    hidden.renderOrder = 1;
    ray.add(hidden);
    ray.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
    scene.add(ray);

    const spot = document.createElement('canvas');
    spot.width = spot.height = 128;
    const ctx = spot.getContext('2d');
    const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    glow.addColorStop(0.12, '#fffad9');
    glow.addColorStop(0.18, '#ffbd39');
    glow.addColorStop(0.30, '#ff92086e');
    glow.addColorStop(1, '#ff820000');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 128, 128);
    const material = new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(spot), depthWrite: false
    });
    const hits = levels.map(() => {
      const hit = new THREE.Sprite(material);
      hit.scale.setScalar(0.7);
      hit.renderOrder = 2;
      scene.add(hit);
      return hit;
    });
    return function align(spacing) {
      ray.scale.y = 2 * (Math.max(...levels) * spacing + 2.05) * direction.length();
      hidden.material.scale = ray.scale.y;
      hits.forEach((hit, i) => hit.position.copy(direction).multiplyScalar(levels[i] * spacing));
      updateGauge(hits);
    };
  }

  function createView(model, canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const scene = new THREE.Scene();
    scene.environment = studio();
    const key = new THREE.DirectionalLight(0xfff4e3, 1.5);
    key.position.set(2, 6, 4);
    const rim = new THREE.DirectionalLight(0x8fcadf, 1.15);
    rim.position.set(-6, 2, -3);
    scene.add(model, key, rim, new THREE.HemisphereLight(0xd9eef1, 0x817768, 0.55));

    // Match the orthographic poster so that the apparent spacing is consistent at every layer.
    const camera = new THREE.OrthographicCamera(-4, 4, 4, -4, 0.1, 50);
    camera.position.set(7, 4.5, 10);
    const controls = new THREE.OrbitControls(camera, canvas);
    controls.enablePan = false;
    controls.minZoom = 0.55;
    controls.maxZoom = 3;
    controls.rotateSpeed = 0.65;
    function setDrag(enabled) {
      controls.enabled = enabled;
      canvas.style.touchAction = enabled ? 'none' : 'pan-y';
      canvas.classList.toggle('drag-off', !enabled);
      drag.setAttribute('aria-pressed', String(enabled));
      drag.querySelector('.model-drag-state').innerHTML = enabled ? bi('On', '开') : bi('Off', '关');
    }
    setDrag(drag.getAttribute('aria-pressed') === 'true');

    const planes = model.children;
    const levels = planes.map(plane => plane.position.y);
    const align = addTrack(scene, levels);
    let frame;
    function draw() {
      if (!dialog.open || frame) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        if (dialog.open && dialog.dataset.state === 'ready') renderer.render(scene, camera);
      });
    }
    function spacePlanes() {
      const spacing = range.valueAsNumber / 100;
      output.value = spacing.toFixed(2) + '×';
      planes.forEach((plane, i) => { plane.position.y = levels[i] * spacing; });
      align(spacing);
      draw();
    }
    function resize() {
      if (!dialog.open || !canvas.clientHeight) return;
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
      // Frame the widest spacing once. Moving the slider must never zoom the view.
      const aspect = canvas.clientWidth / canvas.clientHeight;
      const halfHeight = Math.max(3.36 / aspect, 4.85);
      camera.top = halfHeight;
      camera.bottom = -halfHeight;
      camera.right = halfHeight * aspect;
      camera.left = -camera.right;
      camera.updateProjectionMatrix();
      spacePlanes();
    }
    function rotate(azimuth, elevation = 0) {
      const position = new THREE.Spherical().setFromVector3(camera.position);
      position.theta += azimuth;
      position.phi = THREE.MathUtils.clamp(position.phi + elevation, 0.01, Math.PI - 0.01);
      camera.position.setFromSpherical(position);
      controls.update();
    }
    function restore() {
      controls.reset();
      range.value = range.defaultValue;
      choices.forEach(button => button.setAttribute('aria-pressed', 'false'));
      compareHits();
      spacePlanes();
    }
    function zoom(scale) {
      camera.zoom = THREE.MathUtils.clamp(camera.zoom * scale, controls.minZoom, controls.maxZoom);
      camera.updateProjectionMatrix();
      draw();
    }
    const step = Math.PI / 6;
    const events = new AbortController();
    const options = { signal: events.signal };
    range.addEventListener('input', spacePlanes, options);
    left.addEventListener('click', () => rotate(step), options);
    right.addEventListener('click', () => rotate(-step), options);
    up.addEventListener('click', () => rotate(0, -step / 2), options);
    down.addEventListener('click', () => rotate(0, step / 2), options);
    zoomIn.addEventListener('click', () => zoom(1.1), options);
    zoomOut.addEventListener('click', () => zoom(1 / 1.1), options);
    drag.addEventListener('click', () => setDrag(!controls.enabled), options);
    reset.addEventListener('click', restore, options);
    canvas.addEventListener('keydown', event => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      switch (event.key) {
        case 'ArrowLeft': rotate(step); break;
        case 'ArrowRight': rotate(-step); break;
        case 'ArrowUp': rotate(0, -step / 2); break;
        case 'ArrowDown': rotate(0, step / 2); break;
        case '+': case '=': zoom(1.1); break;
        case '-': zoom(1 / 1.1); break;
        case 'Home': restore(); break;
        default: return;
      }
      event.preventDefault();
    }, options);
    controls.addEventListener('change', draw);
    const observer = new ResizeObserver(resize);
    canvas.addEventListener('webglcontextlost', () => {
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
      events.abort();
      controls.dispose();
      scene.environment.dispose();
      renderer.dispose();
      view = null;
      telescope = null;
      if (dialog.open) fallback();
    }, { once: true });
    return observer;
  }

  let telescope;
  let view;
  let attempt = 0;
  // A static Cycles image stays at 1×. Reuse the calibrated side view even
  // when the GLB or WebGL cannot load (levels from tools/blender/telescope.py).
  const posterLevels = [-1.68, -0.72, 0.72, 1.68];
  const posterGauge = sideView(posterLevels, { x: trackSlope });
  function updatePoster() {
    if (dialog.dataset.state !== 'poster') return;
    const spacing = range.valueAsNumber / 100;
    output.value = spacing.toFixed(2) + '×';
    posterGauge(posterLevels.map(level => {
      const y = level * spacing;
      return { position: { x: y * trackSlope, y } };
    }));
  }
  range.addEventListener('input', updatePoster);
  reset.addEventListener('click', () => {
    if (dialog.dataset.state !== 'poster') return;
    range.value = range.defaultValue;
    choices.forEach(button => button.setAttribute('aria-pressed', 'false'));
    compareHits();
    updatePoster();
  });
  const recovery = dialog.querySelector('.model-recovery');
  const tools = dialog.querySelector('.model-tools');
  function fallback() {
    const moveFocus = document.activeElement === document.body ||
      document.activeElement.closest('.model-stage, .model-tools');
    dialog.dataset.state = 'poster';
    image.src = poster;
    image.hidden = false;
    retry.hidden = false;
    status.innerHTML = bi('The image shows 1×. Adjust the side view with the slider.',
      '图片显示原始间距。拖动滑块可调整侧视图。');
    tools.append(recovery);
    updatePoster();
    if (moveFocus) retry.focus();
  }
  async function showView() {
    const request = ++attempt;
    if (document.activeElement === retry) close.focus({ preventScroll: true });
    retry.hidden = true;
    tools.before(recovery);
    dialog.dataset.state = 'loading';
    status.innerHTML = bi('Loading model…', '正在加载模型…');
    try {
      if (!telescope) telescope = loadTelescope();
      const model = await telescope;
      if (request !== attempt || !dialog.open) return;
      if (!view) {
        // A lost WebGL context may never be restored. Use a fresh surface.
        const fresh = canvas.cloneNode(false);
        canvas.replaceWith(fresh);
        canvas = fresh;
        view = createView(model, canvas);
      }
      dialog.dataset.state = 'ready';
      image.hidden = true;
      status.textContent = '';
      view.observe(canvas);
    } catch {
      if (request !== attempt) return;
      telescope = null;
      if (dialog.open) fallback();
    }
  }
  retry.addEventListener('click', showView);
  opener.addEventListener('click', () => {
    labelControls();
    dialog.showModal();
    dialog.scrollTop = 0;
    window.dispatchEvent(new CustomEvent('g4c:model', { detail: true }));
    if (opener.dataset.view === 'poster' && !view) fallback();
    else showView();
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (view) view.disconnect();
    window.dispatchEvent(new CustomEvent('g4c:model', { detail: false }));
    opener.focus({ preventScroll: true });
  });
})();
