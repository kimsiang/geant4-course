/* From Track to Truth — shared 3D event display.
   three.js r128 + OrbitControls, loaded locally only when a capable display
   scrolls near the viewport. A scene (assets/evd-scenes.js) builds a static detector and returns
   one event at a time: tracks revealed along a timeline with a glowing head, detector elements
   that flash when a particle reaches them, and a HUD. Events loop.
   Behaviour: pauses off-screen and in background tabs; reduced motion shows a still, complete
   event; touch devices do not capture scrolling unless "rotate" is switched on; if WebGL or the
   libraries are unavailable, a still frame links to an on-demand recording. */
(function () {
  'use strict';
  var EVD = window.EVD = window.EVD || {};
  var scenes = {};
  EVD.scene = function (name, def) { scenes[name] = def; };
  // The event stage is always dark. Use the same charge palette as its legend.
  EVD.C = {
    neg: G4C.css('--display-neg'), neu: G4C.css('--display-neu'), pos: G4C.css('--display-pos'),
    hit: G4C.css('--hit'), det: G4C.css('--display-det'), detHi: G4C.css('--display-det-hi'),
    ink: G4C.css('--display-fg'), mute: G4C.css('--display-muted'), white: '#FFFFFF'
  };

  /* three.js r128 and its example add-ons, self-hosted under assets/vendor/three/ (MIT licence)
     so the displays work where public CDNs are slow or blocked */
  var VENDOR = 'assets/vendor/three/';
  // Update the renderer and both classic add-ons together (Three.js r128).
  var integrity = {
    'three.min.js': 'sha384-CI3ELBVUz9XQO+97x6nwMDPosPR5XvsxW2ua7N1Xeygeh1IxtgqtCkGfQY9WWdHu',
    'OrbitControls.js': 'sha384-OCg3xQmFT7qP/dJKpqqKX9ZAqs3OL0fsXm/k8D0lKdWHMB6V9uX1z9bTrbUli5cX',
    'GLTFLoader.js': 'sha384-fljlqkjWlmSFjkESkQvm77heIZpoWmXEOzlCA7kOpGUH+95Zk0yGfQieWM2q136E'
  };
  // Share successful files across all three viewers. A failed add-on can
  // be requested again without re-running Three.js or the earlier add-ons.
  var scripts = new Map();
  function importScript(file) {
    if (scripts.has(file)) return scripts.get(file);
    var script = document.createElement('script');
    var symbol = file === 'three.min.js' ? 'WebGLRenderer' : file.replace(/\.js$/, '');
    var request = new Promise(function (resolve, reject) {
      script.src = VENDOR + file;
      script.integrity = integrity[file];
      script.async = false;
      script.crossOrigin = 'anonymous';
      script.onerror = function () { reject(new Error('Could not load ' + file)); };
      script.onload = function () {
        if (window.THREE && window.THREE[symbol]) resolve(window.THREE);
        else reject(new Error('Missing THREE.' + symbol));
      };
      document.head.appendChild(script);
    }).catch(function (error) {
      scripts.delete(file);
      script.remove();
      throw error;
    });
    scripts.set(file, request);
    return request;
  }

  EVD.loadThree = function () { return importScript('three.min.js'); };
  EVD.loadGLTF = function () {
    return EVD.loadThree().then(function () { return importScript('GLTFLoader.js'); });
  };
  EVD.loadOrbit = function () {
    return EVD.loadThree().then(function () { return importScript('OrbitControls.js'); });
  };
  var motion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
  var reduce = motion && motion.matches;
  var coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  function bi(o) { return '<span lang="en">' + o.en + '</span><span lang="zh-Hans">' + o.zh + '</span>'; }
  EVD.bi = bi;

  function icon(path) {
    return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg>';
  }

  /* seeded RNG (mulberry32) */
  function rng(seed) {
    var a = seed >>> 0;
    var f = function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    f.checkpoint = function () { return a >>> 0; };
    f.gauss = function () { var u = 1 - f(), v = f(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    return f;
  }
  EVD.rng = rng;

  function glowTex() {
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.22, 'rgba(255,255,255,1)');
    g.addColorStop(0.28, 'rgba(255,255,255,0.47)'); g.addColorStop(0.53, 'rgba(255,255,255,0.14)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  function Display(el) {
    this.el = el; this.name = el.getAttribute('data-scene'); this.def = scenes[this.name];
    this.running = false; this.visible = false; this.userPaused = false; this.ready = false;
    this.frame = null;
    this.tick = this.loop.bind(this);
    this.build();
  }

  Display.prototype.build = function () {
    var el = this.el, self = this;
    var next = {
      muography: { en: 'Next 26 muons', zh: '下一组 26 个缪子' },
      w01: { en: 'Next 8 rays', zh: '下一组 8 条射线' }
    };
    el.classList.add('evd');
    el.innerHTML =
      '<div class="evd-stage">' +
        '<canvas aria-hidden="true"></canvas><div class="evd-labels"></div>' +
        '<div class="evd-loading">' + bi({ en: 'Loading 3D display…', zh: '正在加载三维显示…' }) + '</div>' +
      '</div>' +
      '<div class="evd-ctl">' +
        '<div class="evd-actions">' +
          '<button type="button" disabled class="evd-play"></button>' +
          '<button type="button" disabled class="evd-next">' + bi(next[this.name] || { en: 'Next event', zh: '下一事例' }) + '</button>' +
          '<button type="button" disabled class="evd-view" aria-expanded="false">' +
            icon('M12 2l8 4.5v8L12 19l-8-4.5v-8L12 2M4 6.5l8 4.5 8-4.5M12 11v8M2 17c1 3 5 5 10 5s9-2 10-5m-4 1 4-1 .2 4') +
            '<span>' + bi({ en: 'View', zh: '视角' }) + '</span></button>' +
        '</div>' +
        '<div class="evd-tray">' +
          '<button type="button" disabled class="evd-rot" aria-pressed="false"></button>' +
          '<div class="evd-camera" role="group"></div>' +
        '</div>' +
      '</div>' +
      '<div class="evd-info"><div class="evd-tag"></div><div class="evd-hud"></div></div>' +
      '<span class="sr" role="status" aria-atomic="true"></span>';
    this.stage = el.querySelector('.evd-stage');
    this.loading = this.stage.querySelector('.evd-loading');
    this.toolbar = el.querySelector('.evd-ctl');
    // A short landscape viewport can show one row alongside the instrument.
    this.strip = document.createElement('div');
    this.strip.className = 'evd-strip';
    this.strip.innerHTML = '<span></span><button type="button" disabled>' + bi({ en: 'Replay', zh: '回放' }) + '</button>';
    this.strip.lastChild.onclick = function () {
      self.stage.scrollIntoView({ block: 'start', behavior: 'instant' });
      self.replayEvent();
    };
    this.stage.after(this.strip);
    this.info = el.querySelector('.evd-info');
    this.status = el.querySelector('[role="status"]');
    this.canvas = el.querySelector('canvas');
    this.labelsEl = el.querySelector('.evd-labels');
    this.hudEl = el.querySelector('.evd-hud');
    this.btnPlay = el.querySelector('.evd-play');
    this.btnNext = el.querySelector('.evd-next');
    this.btnRot = el.querySelector('.evd-rot');
    var viewButton = el.querySelector('.evd-view');
    var tray = el.querySelector('.evd-tray');
    tray.id = 'camera-' + this.name;
    viewButton.setAttribute('aria-controls', tray.id);
    viewButton.addEventListener('click', function () {
      var expanded = viewButton.getAttribute('aria-expanded') === 'true';
      viewButton.setAttribute('aria-expanded', String(!expanded));
    });
    this.toolbar.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && viewButton.offsetWidth && viewButton.getAttribute('aria-expanded') === 'true') {
        viewButton.click();
        viewButton.focus();
      }
    });
    if (this.def && this.def.archiveLength) {
      var previous = document.createElement('button');
      previous.type = 'button';
      previous.disabled = true;
      previous.className = 'evd-previous';
      previous.innerHTML = icon('m15 5-7 7 7 7') + bi({ en: 'Previous event', zh: '上一事例' });
      this.btnNext.insertAdjacentHTML('beforeend', icon('m9 5 7 7-7 7'));
      previous.addEventListener('click', function () {
        var n = self.def.archiveLength();
        self.nextEvent((self.evIndex + n - 1) % n);
        self.inspectResult();
      });
      this.btnNext.before(previous);
      var reveal = document.createElement('button');
      reveal.type = 'button';
      reveal.disabled = true;
      reveal.className = 'evd-reveal';
      reveal.innerHTML = bi({ en: 'Show result', zh: '显示结果' });
      reveal.addEventListener('click', function () { self.inspectResult(); });
      this.btnNext.after(reveal);
    }
    if (this.def && this.def.example) {
      this.btnExample = document.createElement('button');
      this.btnExample.type = 'button';
      this.btnExample.className = 'evd-demo';
      this.btnExample.disabled = true;
      this.btnExample.innerHTML = bi(this.def.exampleTitle || { en: 'Show a hit', zh: '查看击中示例' });
      this.btnExample.addEventListener('click', function () {
        self.toggleExample();
        if (self.savedSample) self.stage.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        self.status.innerHTML = self.hudEl.innerHTML;
      });
      viewButton.before(this.btnExample);
    }
    if (this.def && this.def.sampleControls) this.def.sampleControls(this, viewButton);
    var cameraTools = el.querySelector('.evd-camera');
    var turn = 'M8 4 4 8l4 4M4 8h8c5.5 0 9.5 2.3 9.5 5s-4 5-9.5 5-9.5-2.3-9.5-5';
    var tilt = 'M12 20V4m-7 7 7-7 7 7';
    var views = [
      { name: 'turn', key: 'ArrowLeft', en: 'Rotate left 30°', zh: '向左旋转 30°', icon: turn, azimuth: 30 },
      { name: 'reverse', key: 'ArrowRight', en: 'Rotate right 30°', zh: '向右旋转 30°', icon: turn, azimuth: -30 },
      { name: 'up', key: 'ArrowUp', en: 'Tilt up 15°', zh: '向上倾斜 15°', icon: tilt, elevation: 15 },
      { name: 'down', key: 'ArrowDown', en: 'Tilt down 15°', zh: '向下倾斜 15°', icon: tilt, elevation: -15 },
      { name: 'reset', key: 'Home', en: 'Reset view', zh: '重置视角', icon: 'M3 4v6h6M3.5 10A8.5 8.5 0 1 1 5 17' }
    ];
    if (this.def && this.def.camera && this.def.camera.maxZoom) {
      views.splice(4, 0,
        { name: 'closer', key: '+', en: 'Zoom in', zh: '放大', zoom: 1, icon: 'M4 12h16M12 4v16' },
        { name: 'farther', key: '-', en: 'Zoom out', zh: '缩小', zoom: -1, icon: 'M4 12h16' });
    }
    // Keep each opposing pair together when the camera tray wraps.
    var pair;
    views.forEach(function (view, index) {
      if (index % 2 === 0 && view.name !== 'reset') {
        pair = document.createElement('div');
        pair.className = 'evd-camera-pair';
        cameraTools.append(pair);
      }
      var button = view.button = document.createElement('button');
      button.type = 'button';
      button.disabled = true;
      button.className = 'evd-' + view.name;
      button.setAttribute('aria-keyshortcuts', view.key);
      button.innerHTML = icon(view.icon);
      button.addEventListener('click', function () {
        if (view.name === 'reset') {
          self.controls.reset();
          if (self.def.camera.maxZoom) self.zoomTo(1);
        } else if (view.zoom) self.zoomTo(self.camera.zoom + view.zoom * 0.15);
        else self.rotate(view.azimuth || 0, view.elevation || 0);
      });
      (view.name === 'reset' ? cameraTools : pair).append(button);
    });
    cameraTools.addEventListener('keydown', function (event) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      // US keyboards use Shift+= for '+'. Keep browser zoom shortcuts intact.
      var key = event.key === '=' ? '+' : event.key;
      if (event.shiftKey && key !== '+') return;
      var view = views.find(function (item) { return item.key === key; });
      if (!view) return;
      event.preventDefault();
      view.button.click();
    });
    el.querySelector('.evd-tag').innerHTML = this.def ? this.def.tag : '';
    if (this.def && this.def.glossary) {
      var terms = document.createElement('div');
      terms.className = 'evd-glossary';
      terms.innerHTML = this.def.glossary;
      this.info.append(terms);
    }
    el.setAttribute('role', 'group');
    function localize() {
      var entry = G4C.eventRecordings[self.name];
      self.setPlayLabel();
      el.setAttribute('aria-label', entry ? G4C.t(entry.title.en, entry.title.zh) : el.getAttribute('data-label'));
      cameraTools.setAttribute('aria-label', G4C.t('Camera view', '相机视角'));
      viewButton.title = G4C.t('Camera controls', '视角控制');
      if (self.def && self.def.archiveLength) {
        self.btnNext.title = G4C.t('Next event', '下一事例');
        previous.title = G4C.t('Previous event', '上一事例');
      }
      self.btnRot.setAttribute('aria-label', G4C.t('Drag to rotate', '拖动旋转'));
      views.forEach(function (view) {
        view.button.title = G4C.t(view.en, view.zh);
        view.button.setAttribute('aria-label', view.button.title);
      });
      if (self.ready) {
        self.updateHud(true);
        self.measureLabels();
      }
    }
    localize();
    // These observers belong to the display, not to a WebGL attempt.
    window.addEventListener('g4c:lang', localize);
    if (window.ResizeObserver) new ResizeObserver(function () { self.resize(); }).observe(this.stage);
    else window.addEventListener('resize', function () { self.resize(); });
    if (document.fonts) document.fonts.addEventListener('loadingdone', function () { self.measureLabels(); });
    this.rotOn = !coarse;
    this.setRotLabel();
    this.btnPlay.addEventListener('click', function () {
      // Resume a partial track, but play a completed archive event from
      // its first crossing rather than waiting for the next event.
      if (self.userPaused && (self.def.archiveLength || self.savedSample) && self.t >= self.E.dur) self.t = 0;
      self.userPaused = !self.userPaused;
      self.setPlayLabel();
      self.sync();
    });
    this.btnNext.addEventListener('click', function () {
      // After a deliberate restart, the first step completes batch one.
      if (!(self.def.restart && self.userPaused && self.t === 0 && self.evIndex === 0)) self.nextEvent();
      if (self.userPaused) self.showStill();
      // Announce only deliberate steps, never each frame of the animation.
      self.status.innerHTML = self.hudEl.innerHTML;
    });
    this.btnRot.addEventListener('click', function () { self.rotOn = !self.rotOn; self.setRotLabel(); if (self.controls) self.controls.enabled = self.rotOn; });
  };
  Display.prototype.zoomTo = function (value) {
    var camera = this.camera;
    camera.zoom = Math.max(1, Math.min(this.def.camera.maxZoom, value));
    camera.updateProjectionMatrix();
    this.cameraMoved = true;
    this.status.textContent = G4C.t('Magnification ', '放大倍数 ') + camera.zoom.toFixed(2) + '×';
    this.render();
  };

  Display.prototype.rotate = function (azimuth, elevation) {
    var target = this.controls.target;
    var offset = this.camera.position.clone().sub(target);
    var orbit = new THREE.Spherical().setFromVector3(offset);
    orbit.theta += THREE.MathUtils.degToRad(azimuth);
    orbit.phi -= THREE.MathUtils.degToRad(elevation);
    this.camera.position.setFromSpherical(orbit.makeSafe()).add(target);
    this.controls.update();
  };
  Display.prototype.setPlayLabel = function () {
    var paused = this.userPaused;
    this.btnPlay.title = paused ? G4C.t('Play', '播放') : G4C.t('Pause', '暂停');
    this.btnPlay.innerHTML = icon(paused ? 'M7 4 20 12 7 20Z' : 'M6 5h4v14H6z M14 5h4v14h-4z') +
      bi(paused ? { en: 'Play', zh: '播放' } : { en: 'Pause', zh: '暂停' });
  };
  Display.prototype.setRotLabel = function () {
    this.btnRot.setAttribute('aria-pressed', this.rotOn ? 'true' : 'false');
    this.btnRot.innerHTML = bi(this.rotOn
      ? { en: 'Drag to rotate · On', zh: '拖动旋转 · 开' }
      : { en: 'Drag to rotate · Off', zh: '拖动旋转 · 关' });
    this.canvas.style.touchAction = this.rotOn ? 'none' : 'pan-y';
  };

  Display.prototype.start = async function () {
    this.started = true;
    this.stage.setAttribute('aria-busy', 'true');
    this.loading.hidden = false;
    this.status.innerHTML = this.loading.innerHTML;
    var canvas = this.canvas;
    var options = { antialias: true, alpha: true, preserveDrawingBuffer: true };
    try {
      var context = canvas.getContext('webgl2', options) || canvas.getContext('webgl', options);
      if (!context || !this.def) throw new Error('3D unavailable');
      await EVD.loadOrbit();
      if (context.isContextLost()) throw new Error('WebGL context lost');
      var restoreFocus = this.retry && this.recording.contains(document.activeElement);
      if (this.recording) {
        var video = this.recording.querySelector('video');
        if (video) video.pause();
        this.el.classList.remove('evd-fallback');
        this.el.replaceChildren(this.stage, this.strip, this.toolbar, this.info, this.status);
      }
      this.init(context);
      canvas.addEventListener('webglcontextlost', this.fail.bind(this), { once: true });
      this.loading.hidden = true;
      this.stage.removeAttribute('aria-busy');
      this.status.innerHTML = this.restored
        ? bi({ en: '3D ready. Sample restored and paused.', zh: '三维显示就绪。已恢复抽样并暂停。' })
        : bi({ en: '3D ready.', zh: '三维显示就绪。' });
      if (restoreFocus) this.btnPlay.focus();
    } catch (error) {
      this.fail();
    }
  };

  Display.prototype.makeRecording = function () {
    var self = this, gif = this.el.getAttribute('data-poster');
    var entry = G4C.eventRecordings[this.name];
    var panel = document.createElement('div');
    panel.innerHTML =
      '<div class="evd-stage"><img class="evd-poster"></div>' +
      '<p class="evd-msg" role="status"></p>' +
      '<div class="recording-controls">' +
        '<button type="button" class="btn evd-retry">' + bi({ en: 'Retry 3D', zh: '重试三维显示' }) + '</button>' +
        '<a download>' + bi({ en: 'Download GIF', zh: '下载 GIF' }) + '</a>' +
      '</div>';
    var poster = panel.querySelector('img');
    poster.src = gif.replace('media/', 'media/stills/').replace(/\.gif$/, '.webp');
    if (entry) {
      var result = document.createElement('div');
      result.className = 'evd-result';
      result.innerHTML = '<strong>' + bi({ en: 'Recorded result', zh: '录像结果' }) + '</strong>' + bi(entry.result);
      panel.append(result);
      if (this.def && this.def.recordedData) this.def.recordedData(panel, entry.events[0]);
    }
    if (this.def && this.def.comparisonLink) panel.append(this.def.comparisonLink(true));
    var download = panel.querySelector('a');
    download.href = gif;
    this.el.append(panel);
    G4C.recording(poster, download, 'btn evd-play', entry && entry.title);
    this.recording = panel;
    this.message = panel.querySelector('.evd-msg');
    this.retry = panel.querySelector('.evd-retry');
    this.retry.addEventListener('click', function () {
      if (self.retry.hasAttribute('aria-disabled')) return;
      self.retry.setAttribute('aria-disabled', 'true');
      self.message.innerHTML = bi({ en: 'Loading 3D…', zh: '正在加载三维显示…' });
      self.start();
    });
  };

  Display.prototype.fail = function () {
    var restoreFocus = this.el.contains(document.activeElement);
    if (this.ready && this.def.checkpoint) this.recovery = this.def.checkpoint(this);
    this.ready = false;
    this.sync();
    if (this.controls) this.controls.dispose();
    if (this.scene) this.scene.traverse(disposeObject);
    if (this.glow) this.glow.dispose();
    if (this.renderer) this.renderer.dispose();
    this.renderer = this.scene = this.camera = this.controls = null;
    this.E = this.A = this.evGroup = this.glow = this.savedSample = this.state = null;
    this.labels = [];
    if (this.componentKey) this.componentKey.remove();
    this.labelsEl.replaceChildren();
    this.labelsEl.style.visibility = '';
    if (this.sceneControls) this.sceneControls.remove();
    if (this.hitMarker) this.hitMarker.remove();
    // Restore the hardware controls on retry after a lost projection view.
    this.toolbar.querySelector('.evd-tray').style.display = '';
    this.toolbar.querySelector('.evd-view').style.display = '';
    if (this.btnExample) this.btnExample.innerHTML = bi(this.def.exampleTitle || { en: 'Show a hit', zh: '查看击中示例' });
    // A lost context belongs to its canvas. Keep an unused one for the retry.
    var fresh = this.canvas.cloneNode(false);
    this.canvas.replaceWith(fresh);
    this.canvas = fresh;
    if (!this.recording) this.makeRecording();
    this.el.classList.add('evd-fallback');
    this.el.replaceChildren(this.recording);
    this.retry.removeAttribute('aria-disabled');
    this.message.innerHTML = this.recovery
      ? bi({ en: '3D paused. Retry to restore your sample. The recording is a separate run.',
        zh: '三维显示已暂停。重试可恢复当前抽样。录像为另一次运行。' })
      : bi({ en: '3D unavailable. Play the recording or retry 3D from the beginning. Retry resets the event and counts.',
        zh: '三维显示暂时不可用。可播放录像或重新加载三维显示。重试将重置事例和计数。' });
    if (restoreFocus) this.retry.focus();
  };

  Display.prototype.init = function (context) {
    var self = this, def = this.def;
    var renderer = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, context: context, alpha: true });
    var scene = new THREE.Scene();
    var cam = def.camera || {};
    var camera = new THREE.PerspectiveCamera(cam.fov || 36, 1.6, cam.near || 0.01, cam.far || 5000);
    camera.position.set.apply(camera.position, cam.pos || [3, 2, 4]);
    var controls = this.controls = new THREE.OrbitControls(camera, this.canvas);
    controls.target.set.apply(controls.target, cam.target || [0, 0, 0]);
    // Keep the student's view fixed across playback, steps and pauses.
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.enabled = this.rotOn;
    this.setRotLabel();
    controls.update();
    controls.saveState();
    controls.addEventListener('change', function () {
      self.cameraMoved = true;
      if (!self.running && self.ready) self.render(true);
    });
    Object.assign(this, { scene: scene, camera: camera, labels: [], glow: glowTex(), evGroup: null });
    this.A = this.api(scene);
    this.state = {};
    if (def.build) def.build(this.A, this.state);
    if (def.componentKey) this.buildKey();
    if (def.controls) {
      this.sceneControls = def.controls(this);
      this.toolbar.append(this.sceneControls);
    }
    this.resize();
    this.evIndex = -1;
    this.ready = true;
    this.strip.lastChild.disabled = false;
    this.el.querySelectorAll('.evd-ctl button').forEach(function (button) { button.disabled = false; });
    this.restored = !!(def.restore && this.recovery);
    if (this.restored) {
      def.restore(this, this.recovery);
      this.recovery = null;
    } else {
      this.nextEvent();
      if (this.userPaused) this.showStill();
    }
    this.sync();
  };

  Display.prototype.resize = function () {
    if (!this.renderer) return;
    var w = this.stage.clientWidth, h = this.stage.clientHeight;
    if (!w || !h) return;
    this.stageWidth = w;
    this.stageHeight = h;
    var ratio = Math.min(window.devicePixelRatio || 1, coarse || w < 520 ? 1.25 : 1.75);
    if (ratio !== this.renderer.getPixelRatio()) this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    if (this.def.camera && this.def.camera.fitWidth) {   // keep a given horizontal extent on narrow screens
      var need = this.def.camera.fitWidth, d = this.camera.position.distanceTo(this.controls.target);
      var vfov = 2 * Math.atan(need / 2 / d / this.camera.aspect) * 180 / Math.PI;
      this.camera.fov = Math.max(this.def.camera.fov || 36, Math.min(80, vfov));
    }
    this.camera.updateProjectionMatrix();
    this.measureLabels();
  };

  // Keep full names and units at the user's text size. On small stages
  // only the keyed markers move with the camera, leaving the beam visible.
  Display.prototype.buildKey = function () {
    var self = this, key = document.createElement('div');
    key.className = 'evd-components';
    this.labels.forEach(function (label, index) {
      var button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-pressed', 'false');
      button.innerHTML = '<b>' + (index + 1) + '</b><span>' + label.el.innerHTML + '</span>';
      label.el.innerHTML = '<span class="evd-full-name">' + label.el.innerHTML + '</span>' +
        '<span class="evd-marker" aria-hidden="true">' + (index + 1) + '</span>';
      button.onclick = function () {
        var active = button.getAttribute('aria-pressed') !== 'true';
        self.labels.forEach(function (other, i) {
          var selected = active && label === other;
          key.children[i].setAttribute('aria-pressed', String(selected));
          other.el.classList.toggle('evd-pointed', selected);
          other.leader.classList.toggle('evd-pointed', selected);
        });
        self.stage.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      };
      key.append(button);
    });
    this.componentKey = key;
    this.strip.after(key);
  };

  Display.prototype.measureLabels = function () {
    this.labelsChanged = true;
    this.pendingDraw = true;
    if (this.ready && !this.running) this.render();
  };

  /* ---------------------------------------------------------------- helper API for scenes */
  Display.prototype.api = function (root) {
    var self = this;
    function V(p) { return new THREE.Vector3(p[0], p[1], p[2]); }
    function mat(o, line) {
      var m = line ? new THREE.LineBasicMaterial({ color: o.color || EVD.C.det, transparent: true, opacity: o.opacity != null ? o.opacity : 0.5, depthWrite: false })
        : new THREE.MeshBasicMaterial({ color: o.color || EVD.C.det, transparent: true, opacity: o.opacity != null ? o.opacity : 0.15, depthWrite: false, side: THREE.DoubleSide });
      if (o.additive) m.blending = THREE.AdditiveBlending;
      return m;
    }
    var A = {
      THREE: THREE, V: V, C: EVD.C,
      group: function (parent) { var g = new THREE.Group(); (parent || root).add(g); return g; },
      add: function (obj, parent) { (parent || root).add(obj); return obj; },
      box: function (c, s, o) {
        o = o || {}; var g = new THREE.Group(); g.position.set(c[0], c[1], c[2]);
        var geo = new THREE.BoxGeometry(s[0], s[1], s[2]);
        if (o.fill !== false) {
          // A fixed key light gives the transparent faces depth in a single draw call.
          var normals = geo.getAttribute('normal'), colors = [];
          for (var i = 0; i < normals.count; i++) {
            var light = 0.73 - 0.16 * normals.getX(i) + 0.27 * normals.getY(i) + 0.09 * normals.getZ(i);
            colors.push(light, light, light);
          }
          geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
          var surface = mat({ color: o.fillColor || o.color, opacity: o.fillOpacity != null ? o.fillOpacity : 0.08, additive: o.additive });
          surface.vertexColors = true;
          var mesh = new THREE.Mesh(geo, surface);
          g.add(mesh);
          g.userData.fill = mesh;
        }
        if (o.edges !== false) { var e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), mat({ color: o.color, opacity: o.opacity != null ? o.opacity : 0.55 }, true)); g.add(e); g.userData.edges = e; }
        (o.parent || root).add(g); return g;
      },
      line: function (pts, o) {
        o = o || {};
        var geo = new THREE.BufferGeometry().setFromPoints(pts.map(V));
        var m = o.dashed ? new THREE.LineDashedMaterial({ color: o.color || EVD.C.det, dashSize: o.dash || 0.05, gapSize: o.gap || 0.04, transparent: true, opacity: o.opacity != null ? o.opacity : 0.6, depthWrite: false })
          : mat(o, true);
        var l = new THREE.Line(geo, m); if (o.dashed) l.computeLineDistances();
        (o.parent || root).add(l); return l;
      },
      segments: function (flat, o) {
        o = o || {}; var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(flat, 3));
        var l = new THREE.LineSegments(geo, mat(o, true)); (o.parent || root).add(l); return l;
      },
      sphere: function (c, r, o) {
        o = o || {}; var geo = new THREE.SphereGeometry(r, o.seg || 20, o.seg ? o.seg / 2 : 12);
        var m = new THREE.LineSegments(new THREE.WireframeGeometry(geo), mat({ color: o.color, opacity: o.opacity != null ? o.opacity : 0.35 }, true));
        m.position.set(c[0], c[1], c[2]); (o.parent || root).add(m); return m;
      },
      cylinder: function (c, r, len, axis, o) {
        o = o || {}; var geo = new THREE.CylinderGeometry(r, r, len, o.seg || 32, 1, true);
        var g = new THREE.Group(); g.position.set(c[0], c[1], c[2]);
        var w = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 1), mat({ color: o.color, opacity: o.opacity != null ? o.opacity : 0.4 }, true));
        var f = new THREE.Mesh(geo, mat({ color: o.color, opacity: o.fillOpacity != null ? o.fillOpacity : 0.05 }));
        g.add(w); g.add(f);
        if (axis === 'x') g.rotation.z = Math.PI / 2; else if (axis === 'z') g.rotation.x = Math.PI / 2;
        (o.parent || root).add(g); return g;
      },
      surface: function (fn, x0, x1, z0, z1, nx, nz, o) {   // wireframe height field y = fn(x, z)
        o = o || {}; var flat = [];
        for (var i = 0; i <= nx; i++) for (var j = 0; j <= nz; j++) {
          var x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz;
          if (i < nx) { var xa = x0 + (x1 - x0) * (i + 1) / nx; flat.push(x, fn(x, z), z, xa, fn(xa, z), z); }
          if (j < nz) { var za = z0 + (z1 - z0) * (j + 1) / nz; flat.push(x, fn(x, z), z, x, fn(x, za), za); }
        }
        return A.segments(flat, o);
      },
      arrow: function (from, dir, len, o) {
        o = o || {}; var a = new THREE.ArrowHelper(V(dir).normalize(), V(from), len, new THREE.Color(o.color || EVD.C.mute).getHex(), o.head || len * 0.25, o.headW || len * 0.12);
        a.line.material.transparent = true; a.line.material.opacity = o.opacity != null ? o.opacity : 0.7;
        a.cone.material.transparent = true; a.cone.material.opacity = o.opacity != null ? o.opacity : 0.7;
        (o.parent || root).add(a); return a;
      },
      sprite: function (p, size, color, o) {
        o = o || {};
        var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: self.glow, color: new THREE.Color(color || '#fff'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: o.opacity != null ? o.opacity : 1 }));
        s.position.set(p[0], p[1], p[2]); s.scale.set(size, size, 1); (o.parent || root).add(s); return s;
      },
      label: function (p, text, cls, anchor) {
        var d = document.createElement('div'); d.className = 'lbl' + (cls ? ' ' + cls : '');
        d.innerHTML = typeof text === 'string' ? text : bi(text);
        self.labelsEl.appendChild(d); var L = { el: d, p: V(p), owner: self.evBuilding ? 'event' : 'static' };
        if (anchor) {
          L.anchor = V(anchor);
          L.leader = document.createElement('span');
          L.leader.className = 'evd-leader' + (cls ? ' ' + cls : '');
          self.labelsEl.prepend(L.leader);
        }
        self.labels.push(L);
        self.labelsChanged = true;
        return L;
      }
    };
    return A;
  };

  /* ---------------------------------------------------------------- events and timeline */
  function disposeObject(o) {
    if (o.geometry) o.geometry.dispose();
    if (o.material) o.material.dispose();
  }
  Display.prototype.discardGroup = function () {
    this.scene.remove(this.evGroup);
    this.evGroup.traverse(disposeObject);
  };

  // Suspend the actual sample so a demonstration cannot advance its random
  // generator or counters. Returning restores the same frame, even on pause.
  Display.prototype.toggleExample = function () {
    this.singleEvent = false;
    // Make both flashes visible even when bilingual labels fill the stage.
    this.labelsEl.style.visibility = this.savedSample || this.name === 'muography' ? '' : 'hidden';
    this.btnNext.disabled = !this.savedSample;
    if (this.savedSample) {
      this.discardGroup();
      this.evGroup = this.savedSample.group;
      this.evGroup.visible = true;
      this.E = this.savedSample.event;
      this.t = this.savedSample.time;
      this.userPaused = this.savedSample.paused;
      this.setPlayLabel();
      this.sync();
      this.savedSample = null;
      this.btnExample.innerHTML = bi(this.def.exampleTitle || { en: 'Show a hit', zh: '查看击中示例' });
      this.updateHud(true);
      this.render();
    } else {
      this.savedSample = { group: this.evGroup, event: this.E, time: this.t, paused: this.userPaused };
      this.evGroup.visible = false;
      this.evGroup = new THREE.Group();
      this.scene.add(this.evGroup);
      this.btnExample.innerHTML = bi({ en: 'Back to sample', zh: '返回抽样' });
      this.prepareEvent(this.def.example());
      if (this.userPaused) this.showStill();
    }
  };

  // Play the same archived event once. The measured coordinates, fit and
  // user's camera are preserved, including an open fit table.
  Display.prototype.replayEvent = function () {
    this.singleEvent = true;
    this.t = 0;
    this.applyTime(0);
    this.updateHud(true);
    this.render();
    this.userPaused = false;
    this.setPlayLabel();
    this.sync();
  };

  Display.prototype.inspectResult = function () {
    this.singleEvent = false;
    this.userPaused = true;
    this.setPlayLabel();
    this.sync();
    this.showStill();
    this.status.innerHTML = this.hudEl.innerHTML;
  };

  Display.prototype.nextEvent = function (index) {
    this.singleEvent = false;
    // Loop the demonstration until the learner explicitly returns to the sample.
    if (this.savedSample) {
      this.t = 0;
      return;
    }
    var self = this;
    if (this.evGroup) this.discardGroup();
    this.labels = this.labels.filter(function (L) { if (L.owner === 'event') { L.el.remove(); if (L.leader) L.leader.remove(); return false; } return true; });
    this.evIndex = index == null ? this.evIndex + 1 : index;
    this.evGroup = new THREE.Group(); this.scene.add(this.evGroup);
    var Ae = Object.assign({}, this.A), g = this.evGroup;
    ['box', 'line', 'segments', 'sphere', 'cylinder', 'arrow', 'sprite'].forEach(function (k) {
      var f = self.A[k];
      Ae[k] = function () { var a = Array.prototype.slice.call(arguments); var last = a[a.length - 1];
        if (last && typeof last === 'object' && !Array.isArray(last)) { last.parent = last.parent || g; } else { a.push({ parent: g }); }
        return f.apply(null, a); };
    });
    Ae.add = function (o) { g.add(o); return o; };
    this.evBuilding = true;
    var E = this.def.event(this.evIndex, Ae, this.state);
    this.evBuilding = false;
    this.prepareEvent(E);
  };

  Display.prototype.prepareEvent = function (E) {
    var self = this, g = this.evGroup;
    E.tracks = (E.tracks || []).map(function (T) { return self.makeTrack(T, g); });
    E.hits = (E.hits || []).map(function (H) { return self.makeHit(H, g); });
    E.hold = E.hold != null ? E.hold : 1.6;
    this.E = E; this.t = 0; this.hudT = -1;
    this.applyTime(0);
    this.updateHud(true);
  };

  // The moving head and the detector flashes use the same distance coordinate.
  EVD.pathLengths = function (points) {
    var lengths = [0];
    for (var i = 1; i < points.length; i++) {
      var a = points[i - 1], b = points[i];
      lengths.push(lengths[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
    }
    return lengths;
  };

  Display.prototype.makeTrack = function (T, g) {
    var pts = T.pts.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); });
    var cum = T.lengths || EVD.pathLengths(T.pts);
    var L = cum[cum.length - 1] || 1;
    var N = Math.max(2, Math.min(400, T.samples || 160));
    var dense = [], k = 0;
    for (var j = 0; j < N; j++) {
      var s = L * j / (N - 1);
      while (k < cum.length - 2 && cum[k + 1] < s) k++;
      var seg = cum[k + 1] - cum[k], f = seg > 0 ? (s - cum[k]) / seg : 0;
      dense.push(pts[k].clone().lerp(pts[Math.min(k + 1, pts.length - 1)], Math.max(0, Math.min(1, f))));
    }
    var geo = new THREE.BufferGeometry().setFromPoints(dense);
    var m = T.dashed ? new THREE.LineDashedMaterial({ color: T.color, dashSize: T.dash || L / 40, gapSize: T.gap || L / 60, transparent: true, opacity: T.opacity != null ? T.opacity : 0.9, depthWrite: false })
      : new THREE.LineBasicMaterial({ color: T.color, transparent: true, opacity: T.opacity != null ? T.opacity : 0.95, depthWrite: false });
    // A sectional view must show paths on both sides of the exposed rock.
    if (this.def.xray) m.depthTest = false;
    var line = new THREE.Line(geo, m); if (T.dashed) line.computeLineDistances();
    g.add(line);
    var head = null;
    if (T.head !== false) {
      head = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: new THREE.Color(T.headColor || '#ffffff'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      if (this.def.xray) head.material.depthTest = false;
      var hs = T.headSize || L / 30; head.scale.set(hs, hs, 1); g.add(head);
    }
    return { T: T, line: line, head: head, dense: dense, N: N };
  };

  Display.prototype.makeHit = function (H, g) {
    var o;
    if (H.box) {
      o = new THREE.Group(); o.position.set(H.pos[0], H.pos[1], H.pos[2]);
      var geo = new THREE.BoxGeometry(H.box[0], H.box[1], H.box[2]);
      var fill = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: H.color || EVD.C.hit, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      var edge = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: H.color || EVD.C.hit, transparent: true, opacity: 0, depthWrite: false }));
      o.add(fill); o.add(edge); g.add(o);
      return { H: H, fill: fill, edge: edge };
    }
    var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: new THREE.Color(H.color || EVD.C.hit), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
    // Only the crossing carries light. Keep it above translucent detector faces.
    if (this.def.xray) s.material.depthTest = false;
    s.renderOrder = 2;
    s.position.set(H.pos[0], H.pos[1], H.pos[2]); g.add(s);
    return { H: H, sprite: s };
  };

  Display.prototype.applyTime = function (t) {
    var E = this.E;
    E.tracks.forEach(function (R) {
      var T = R.T, t0 = T.t0 || 0, t1 = T.t1 != null ? T.t1 : t0 + 1;
      var f = t <= t0 ? 0 : t >= t1 ? 1 : (t - t0) / (t1 - t0);
      var n = Math.round(f * (R.N - 1));
      R.line.geometry.setDrawRange(0, f > 0 ? n + 1 : 0);
      if (R.head) { R.head.visible = f > 0 && f < 1; R.head.position.copy(R.dense[Math.min(n, R.N - 1)]); }
      if (T.fadeAfter != null && t <= T.fadeAfter) R.line.material.opacity = T.opacity != null ? T.opacity : 0.95;
      if (T.fadeAfter != null && t > T.fadeAfter) R.line.material.opacity = Math.max(T.fadeTo != null ? T.fadeTo : 0.25, (T.opacity != null ? T.opacity : 0.95) - (t - T.fadeAfter) * 0.8);
    });
    E.hits.forEach(function (R) {
      var H = R.H, age = t - H.t, a = 0;
      if (age >= 0) a = (H.steady != null ? H.steady : 0.35) + (1 - (H.steady != null ? H.steady : 0.35)) * Math.exp(-age * (H.decay || 3));
      if (R.fill) { R.fill.material.opacity = a * (H.fillMax || 0.6); R.edge.material.opacity = a; }
      else { R.sprite.material.opacity = a; var sz = (H.size || 0.05) * (age >= 0 ? 1 + 1.5 * Math.exp(-age * 5) : 0); R.sprite.scale.set(sz + 1e-6, sz + 1e-6, 1); }
    });
    if (E.update) E.update(t);
  };

  Display.prototype.updateHud = function (force) {
    if (!this.E || !this.E.hud) return;
    // Timed counters already cache their output per crossing. Select it on
    // the exact frame of the hit, even if playback pauses on that frame.
    var bucket = this.E.timed ? this.t : Math.floor(this.t * 10);
    if (!force && bucket === this.hudT) return;
    this.hudT = bucket;
    var html = this.E.hud(this.t, this.state);
    if (html !== this.lastHud) {
      this.lastHud = html;
      this.hudEl.innerHTML = html;
      if (this.def.onReadout) this.def.onReadout(this);
    }
    if (this.E.short) {
      var number = this.def.archiveLength ? this.evIndex % this.def.archiveLength() + 1 : this.evIndex + 1;
      var prefix = this.savedSample ? bi({ en: 'Demo', zh: '示例' }) : '#' + number;
      var summary = prefix + ' · ' + this.E.short(this.t);
      if (summary !== this.lastShort) this.strip.firstChild.innerHTML = this.lastShort = summary;
    }
  };

  Display.prototype.showStill = function () {
    this.t = this.E.dur;
    this.applyTime(this.t); this.updateHud(true); this.render();
  };

  Display.prototype.render = function (cameraChanged) {
    if (!this.canDraw()) {
      this.pendingDraw = true;
      return;
    }
    this.pendingDraw = false;
    if (!cameraChanged) this.controls.update();
    if (this.state.orient) this.state.orient(this.camera);
    var cam = this.state.projection || this.camera;
    this.renderer.render(this.scene, cam);
    if (this.state.markSelection) this.state.markSelection(cam);
    var w = this.stageWidth, h = this.stageHeight;
    if (!w || !h || !(this.cameraMoved || this.labelsChanged)) return;
    this.cameraMoved = false;
    // Batch the layout reads only when the stage or label content changes.
    if (this.labelsChanged) {
      this.labels.forEach(function (label) {
        label.width = label.el.offsetWidth;
        label.height = label.el.offsetHeight;
      });
      this.labelsChanged = false;
    }
    // Projected labels can stack up as the detector turns. Keep text on the
    // stage and separate neighbours vertically without moving the geometry.
    // Reserve the actual features first. A displaced label may otherwise
    // cover a different feature when the camera swings around the hill.
    var placed = [];
    this.labels.forEach(function (label) {
      if (!label.anchor) return;
      var a = label.anchor.clone().project(cam);
      var x = (1 + a.x) * w / 2, y = (1 - a.y) * h / 2;
      placed.push({ left: x - 7, right: x + 7, top: y - 7, bottom: y + 7 });
    });
    this.labels.forEach(function (L) {
      var v = L.p.clone().project(cam);
      var vis = v.z < 1 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1;
      var anchor = L.anchor && L.anchor.clone().project(cam);
      if (anchor) {
        vis = anchor.z < 1 && Math.abs(anchor.x) <= 1 && Math.abs(anchor.y) <= 1;
        L.leader.hidden = !vis;
      }
      L.el.style.visibility = vis ? '' : 'hidden';
      if (!vis) return;
      var width = L.width, height = L.height;
      var left = Math.max(4, Math.min(w - width - 4, (v.x + 1) * w / 2 - width / 2));
      // On a phone a two-line label can cover the detector it describes.
      // Position it on the outer side of its anchor, away from the beam.
      var y = (1 - v.y) * h / 2 - height / 2;
      if (w < 520 && !L.el.classList.contains('evd-altitude')) y += (v.y > 0 ? -1 : 1) * (height / 2 + 6);
      var top = Math.max(4, Math.min(h - height - 4, y));
      var preferredLeft = left, row = top, distance = Infinity;
      function tryColumn(x) {
        if (x < 4 || x + width > w - 4) return;
        var neighbours = placed.filter(function (r) {
          return x < r.right + 2 && x + width + 2 > r.left;
        });
        function consider(candidate) {
          var shift = Math.abs(candidate - top) + Math.abs(x - preferredLeft);
          if (w < 520 && (candidate - top) * v.y > 0) shift += height;
          if (shift >= distance || candidate < 4 || candidate + height > h - 4) return;
          if (neighbours.some(function (r) {
            return candidate < r.bottom + 2 && candidate + height + 2 > r.top;
          })) return;
          left = x;
          row = candidate;
          distance = shift;
        }
        consider(top);
        neighbours.forEach(function (r) {
          consider(r.bottom + 3);
          consider(r.top - height - 3);
        });
      }
      tryColumn(preferredLeft);
      // An edge-on view can stack all four bilingual labels over one point.
      if (distance === Infinity) {
        tryColumn(4);
        tryColumn(w - width - 4);
        placed.forEach(function (r) {
          tryColumn(r.left - width - 3);
          tryColumn(r.right + 3);
        });
      }
      if (anchor) {
        var ax = (1 + anchor.x) * w / 2, ay = (1 - anchor.y) * h / 2;
        var dx = Math.max(left, Math.min(left + width, ax)) - ax;
        var dy = Math.max(row, Math.min(row + height, ay)) - ay;
        L.leader.style.width = Math.hypot(dx, dy).toFixed(1) + 'px';
        L.leader.style.transform = 'translate(' + ax + 'px,' + ay + 'px) rotate(' + Math.atan2(dy, dx) + 'rad)';
      }
      placed.push({ left: left, right: left + width, top: row, bottom: row + height });
      L.el.style.transform = 'translate(' + left.toFixed(1) + 'px,' + row.toFixed(1) + 'px)';
    });
  };

  Display.prototype.canDraw = function () {
    return this.ready && this.visible && !document.hidden && !G4C.modelOpen;
  };

  Display.prototype.sync = function () {
    var want = this.canDraw() && !this.userPaused;
    if (this.userPaused && this.pendingDraw && this.canDraw()) this.render();
    if (want === this.running) return;
    this.running = want;
    if (want) {
      this.last = performance.now();
      this.frame = requestAnimationFrame(this.tick);
    } else {
      cancelAnimationFrame(this.frame);
      this.frame = null;
    }
  };

  Display.prototype.loop = function (now) {
    this.frame = null;
    if (!this.running) return;
    this.frame = requestAnimationFrame(this.tick);
    // Leave time for the course UI on high-refresh screens. Count elapsed
    // time, not frames, so hit times are independent of the refresh rate.
    if (now - this.last < 1000 / 30 - 1) return;
    var dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.t += dt * (this.def.speed || 1);
    if (this.singleEvent && this.t >= this.E.dur) { this.inspectResult(); return; }
    if (this.t > this.E.dur + this.E.hold) this.nextEvent();
    this.applyTime(this.t);
    this.updateHud(false);
    this.render();
  };

  function boot() {
    var els = Array.prototype.slice.call(document.querySelectorAll('[data-scene]'));
    if (!els.length) return;
    var displays = els.map(function (el) { return new Display(el); });
    if (reduce) displays.forEach(function (d) { d.userPaused = true; d.setPlayLabel(); });   // still frame until the reader presses play
    function syncAll() { displays.forEach(function (d) { d.sync(); }); }
    if ('IntersectionObserver' in window) {
      var stages = new Map(displays.map(function (d) { return [d.stage, d]; }));
      var preload = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          preload.unobserve(en.target);
          var d = stages.get(en.target);
          if (!d.started) d.start();
        });
      }, { rootMargin: '200px 0px' });
      // The controls and captions can remain visible long after the canvas
      // has scrolled away. Only the stage earns a playback frame.
      var viewport = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          var d = stages.get(en.target);
          d.visible = en.isIntersecting && en.intersectionRatio > 0;
          d.sync();
        });
      }, { threshold: [0, 0.00001] });
      displays.forEach(function (d) { preload.observe(d.stage); viewport.observe(d.stage); });
    } else {
      var checkStages = function () {
        displays.forEach(function (d) {
          var r = d.stage.getBoundingClientRect();
          d.visible = r.bottom > 0 && r.top < innerHeight && r.left < innerWidth && r.right > 0;
          if (!d.started && r.bottom > -200 && r.top < innerHeight + 200) d.start();
          d.sync();
        });
      };
      window.addEventListener('scroll', checkStages, { passive: true });
      window.addEventListener('resize', checkStages);
      checkStages();
    }
    document.addEventListener('visibilitychange', syncAll);
    window.addEventListener('g4c:model', syncAll);
    if (motion && motion.addEventListener) motion.addEventListener('change', function () {
      reduce = motion.matches;
      if (!reduce) return;
      displays.forEach(function (d) {
        d.userPaused = true;
        d.setPlayLabel();
        d.sync();
      });
    });
    EVD.displays = displays;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
