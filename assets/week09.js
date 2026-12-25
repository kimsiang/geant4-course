/* Week 09 — toy musrSim macro parser and geometry builder (Week 9 lesson).
   TOY, not musrSim. It reads "/musr/command construct" lines with the grammar documented in the
   musrsim-sms tutorial and source (box: half-x half-y half-z; tubs: rmin rmax half-z phi0 dphi;
   positions local to the mother; mother named log_<name>; sensitivity musr/ScintSD or dead;
   integer volume ID), draws x–z and y–z views and checks the rules the lesson teaches. It does not
   run Geant4, place rotations, or know fork-specific solids (e.g. GPDcollimator), which it skips. */
(function () {
  'use strict';
  var G = window.G4C;
  var el = function (id) { return document.getElementById(id); };
  var report = G.plotSummary({ 'w9-display': '宏文件定义的几何结构侧视图' });
  var PRESETS = {
    first: '# first_sim.mac (the same file as in the lab)\n# ---- GEOMETRY (half-lengths in mm) ----\n/musr/command construct box World 500 500 500 G4_AIR 0 0 0 no_logical_volume norot dead -1\n/musr/command construct box Slab 50 50 5 G4_PLASTIC_SC_VINYLTOLUENE 0 0 0 log_World norot musr/ScintSD 1\n# ---- OUTPUT ----\n/musr/command SetOutputFileName DEFAULT\n/musr/command storeOnlyEventsWithHits true\n# ---- BEAM ----\n/gun/primaryparticle mu+\n/gun/vertex 0 0 -100 mm\n/gun/vertexsigma 5 5 0 mm\n/gun/momentum 29.8 MeV\n/gun/muonPolarizVector 0 0 -1\n/gun/muonPolarizFraction 1\n/gun/decaytimelimits -1 -1 2197.03 ns\n# ---- GO (no /run/initialize: musrSim initialises in C++) ----\n/run/beamOn 2000',
    tf: '# tf_musr.mac geometry (Week 10)\n/musr/command construct box World 400 400 400 G4_AIR 0 0 0 no_logical_volume norot dead -1\n/musr/command construct box Target 15 15 3 G4_Cu 0 0 0 log_World norot dead 5\n/musr/command construct box CounterU 40 3 40 G4_PLASTIC_SC_VINYLTOLUENE 0 45 0 log_World norot musr/ScintSD 11\n/musr/command construct box CounterD 40 3 40 G4_PLASTIC_SC_VINYLTOLUENE 0 -45 0 log_World norot musr/ScintSD 1\n/musr/command globalfield TF 400 400 400 uniform 0 0 0 log_World 0.01 0 0 0 0 0\n/run/beamOn 200000',
    order: '# broken: a daughter before its mother, and a stray /run/initialize\n/musr/command construct box World 500 500 500 G4_AIR 0 0 0 no_logical_volume norot dead -1\n/musr/command construct box Wrapping 1 52 52 G4_MYLAR 0 0 0 log_Slab norot dead 2\n/musr/command construct box Slab 50 50 5 G4_PLASTIC_SC_VINYLTOLUENE 0 0 0 log_World norot musr/ScintSD 1\n/run/initialize\n/run/beamOn 2000',
    full: '# broken: full lengths typed as half-lengths (a 100 x 100 x 10 mm slab wanted)\n/musr/command construct box World 100 100 100 G4_AIR 0 0 0 no_logical_volume norot dead -1\n/musr/command construct box Slab 100 100 10 G4_PLASTIC_SC_VINYLTOLUENE 0 0 0 log_World norot musr/ScintSD 1\n/musr/command construct box Slab2 100 100 10 G4_PLASTIC_SC_VINYLTOLUENE 0 0 40 log_World norot musr/ScintSD 1'
  };

  // Match numeric macro tokens, rejecting e.g. hexadecimal and incomplete exponents.
  function number(s) {
    return /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(s) ? Number(s) : NaN;
  }
  function parse(text) {
    var vols = Object.create(null), order = [], msgs = [], ids = Object.create(null);
    text.split('\n').forEach(function (raw, ln) {
      var line = raw.split('#')[0].trim();
      if (!line) return;
      var t = line.split(/\s+/);
      function message(level, en, zh) {
        msgs.push([level, G.t('Line ' + (ln + 1) + ' · ' + en, '第 ' + (ln + 1) + ' 行 · ' + zh)]);
      }
      if (t[0] === '/run/initialize') {
        message('warn', 'Remove /run/initialize. musrSim initialises in C++.', '请删去 /run/initialize。musrSim 在 C++ 中完成初始化。');
        return;
      }
      if (t[0] !== '/musr/command' || t[1] !== 'construct') return;
      var solid = t[2], name = t[3], nd = solid === 'box' ? 3 : solid === 'tubs' ? 5 : -1;
      if (nd < 0) {
        message('warn', 'Skipped unsupported solid ' + (solid || '?') + '.', '跳过无法解析的形体 ' + (solid || '?') + '。');
        return;
      }
      var need = 4 + nd + 1 + 3 + 4;
      if (t.length < need) {
        message('bad', solid + ' needs ' + need + ' fields. Found ' + t.length + '.', solid + ' 需要 ' + need + ' 个字段，读到 ' + t.length + ' 个。');
        return;
      }
      var k = 4 + nd, d = t.slice(4, k).map(number);
      var v = { name: name, solid: solid, dims: d, mat: t[k], pos: t.slice(k + 1, k + 4).map(number),
        mother: t[k + 4], rot: t[k + 5], sens: t[k + 6], id: number(t[k + 7]) };
      var invalid = false;
      function requireField(valid, field, en, zh) {
        if (valid) return;
        invalid = true;
        var key = name + ' · ' + field + ' ';
        message('bad', key + en, key + zh);
      }
      var fields = solid === 'box' ? ['half-x', 'half-y', 'half-z'] : ['rmin', 'rmax', 'half-z', 'phi0', 'dphi'];
      fields.forEach(function (field, i) {
        var val = d[i];
        if (!Number.isFinite(val)) requireField(false, field, 'must be finite.', '必须是有限数。');
        else if (field === 'rmin') requireField(val >= 0, field, 'must be ≥ 0 mm.', '必须 ≥ 0 mm。');
        else if (field === 'rmax') requireField(val > d[0], field, 'must exceed rmin.', '必须大于 rmin。');
        else if (field === 'dphi') requireField(val > 0 && val <= 360, field, 'must be in (0°, 360°].', '必须在 (0°, 360°] 内。');
        else if (field !== 'phi0') requireField(val > 0, field, 'must be > 0 mm.', '必须 > 0 mm。');
      });
      v.pos.forEach(function (val, i) {
        requireField(Number.isFinite(val), 'xyz'[i], 'must be finite.', '必须是有限数。');
      });
      requireField(Number.isSafeInteger(v.id), 'ID', 'must be an integer.', '必须是整数。');
      requireField(!vols[name], 'name', 'is already in use.', '已使用。');
      if (invalid) return;
      if (v.rot !== 'norot') {
        message('warn', 'Skipped ' + name + '. Rotations are unsupported.', '暂不支持旋转，跳过 ' + name + '。');
        return;
      }
      v.half = { x: solid === 'box' ? d[0] : d[1], y: d[1], z: d[2] };
      if (name === 'World') {
        if (v.mother !== 'no_logical_volume') {
          message('bad', 'World must use no_logical_volume.', 'World 的母体字段必须写 no_logical_volume。');
          return;
        }
        v.abs = v.pos.slice();
      } else {
        var m = vols[v.mother.slice(4)];
        if (!/^log_/.test(v.mother) || !m) {
          message('bad', name + ' needs an earlier mother named log_<name>. Check ' + v.mother + '.',
            name + ' 的母体须先定义并写成 log_<名称>。请检查 ' + v.mother + '。');
          return;
        }
        v.abs = m.abs.map(function (origin, i) { return origin + v.pos[i]; });
        if (m.solid !== 'box') {
          message('warn', 'Containment in a tube requires a full geometry check.', '管内包含关系需在完整几何中检查。');
        } else {
          var out = ['x', 'y', 'z'].filter(function (a, i) { return Math.abs(v.pos[i]) + v.half[a] > m.half[a] + 1e-9; });
          if (out.length) {
            message('bad', name + ' exceeds ' + m.name + ' on ' + out.join(', ') + '. Check half-lengths.',
              name + ' 沿 ' + out.join(', ') + ' 方向超出 ' + m.name + '。请检查半长。');
          }
        }
      }
      if (v.id > 0) {
        if (ids[v.id]) message('warn', name + ' and ' + ids[v.id] + ' share det_ID ' + v.id + '.',
          name + ' 和 ' + ids[v.id] + ' 共用 det_ID ' + v.id + '。');
        else ids[v.id] = name;
      }
      vols[name] = v;
      order.push(v);
    });
    if (!vols.World) msgs.push(['bad', G.t('Construct World first with no_logical_volume.', '请先定义 World，母体写 no_logical_volume。')]);
    if (!msgs.length) msgs.push(['ok', order.length + G.t(' volumes. Dimensions and bounding boxes pass.', ' 个体积。尺寸和包围盒检查通过。')]);
    return { vols: order, msgs: msgs };
  }

  var st;
  function axis() { return el('w9-view').value; }
  function draw() {
    var c = el('w9-display'), r = G.size(c), x = r[0], w = r[1], h = r[2];
    if (!w) return;
    x.fillStyle = G.css('--display-bg'); x.fillRect(0, 0, w, h);
    var a = axis(), col = a === 'y' ? 1 : 0, world = st.vols[0];
    el('w9-axes').textContent = a + ' ↑    z →    mm';
    if (!world) return;
    var items = st.vols.slice(1);
    var overview = el('w9-world').checked || !items.length;
    // Preserve the same physical scale on the two axes, including for a zoomed-in detector.
    var extent = function (i, key) {
      if (overview) return world.half[key];
      return items.reduce(function (v, obj) { return Math.max(v, Math.abs(obj.abs[i] - world.abs[i]) + obj.half[key]); }, 0);
    };
    var labels = items.map(function (v) {
      return v.name + (v.id > 0 ? ' · ID ' + v.id : '');
    });
    x.font = G.plotFonts.axisTick;
    var row = 1.6 * parseFloat(x.font);
    var maxW = labels.reduce(function (v, text) { return Math.max(v, x.measureText(text).width); }, 0);
    // On narrow screens the numbered key in the table carries the full names.
    if (maxW > w * 0.4) {
      labels = items.map(function (v, i) {
        var tag = { CounterU: 'U', CounterD: 'D', Target: 'T' }[v.name];
        var short = tag + ' · ' + v.id;
        return typeof tag === 'string' && x.measureText(short).width < w * .4 ? short : String(i + 1);
      });
      maxW = labels.reduce(function (v, text) { return Math.max(v, x.measureText(text).width); }, 0);
    }
    var width = w - maxW - 48;
    var s = Math.min(width / extent(2, 'z'), (h - 44) / extent(col, a)) * 0.46;
    if (!Number.isFinite(s) || s <= 0) return;
    var cx = 12 + width / 2, cy = h / 2;
    x.strokeStyle = G.css('--display-rule');
    x.beginPath(); x.moveTo(12, cy); x.lineTo(width + 12, cy);
    x.moveTo(cx, 14); x.lineTo(cx, h - 14); x.stroke();
    var keys = [];
    st.vols.forEach(function (v, i) {
      if (!i && !overview) return;
      var x0 = cx + (v.abs[2] - world.abs[2] - v.half.z) * s;
      var y = cy - (v.abs[col] - world.abs[col]) * s;
      var ww = Math.max(1, 2 * v.half.z * s), hh = Math.max(1, 2 * v.half[a] * s);
      var sensitive = /ScintSD/.test(v.sens);
      var colour = G.css(sensitive ? '--display-pos' : '--display-fg');
      x.fillStyle = x.strokeStyle = colour;
      x.globalAlpha = !i ? .03 : sensitive ? .35 : .18;
      x.fillRect(x0, y - hh / 2, ww, hh);
      x.globalAlpha = i ? 1 : .5;
      x.strokeRect(x0, y - hh / 2, ww, hh);
      x.globalAlpha = 1;
      if (i) keys.push({ x: x0 + ww, y: y, text: labels[i - 1], colour: colour });
    });
    // Separate labels even if x–z hides the y offset or the World view shrinks it.
    keys.sort(function (u, v) { return u.y - v.y; });
    var last = 0;
    x.textBaseline = 'middle';
    keys.slice(0, Math.floor(h / row) - 1).forEach(function (key, i, visible) {
      var y = Math.min(Math.max(last + row, key.y), h - row * (visible.length - i));
      last = y;
      x.strokeStyle = x.fillStyle = key.colour;
      x.beginPath(); x.moveTo(key.x, key.y); x.lineTo(width + 14, key.y);
      x.lineTo(width + 26, y); x.stroke();
      x.fillText(key.text, width + 32, y);
    });
  }
  function separation() {
    var u = st.vols.find(function (v) { return v.name === 'CounterU'; });
    var d = st.vols.find(function (v) { return v.name === 'CounterD'; });
    if (!u || !d) return '';
    var gap = Math.abs(u.abs[1] - d.abs[1]);
    return 'Δy = ' + gap + ' mm · ' + (axis() === 'x'
      ? G.t('The x–z projection hides this gap. Switch to y–z.', 'x–z 投影隐藏了这段间距。切换到 y–z 查看。')
      : 'U (ID ' + u.id + ') y = ' + u.abs[1] + ' mm · D (ID ' + d.id + ') y = ' + d.abs[1] + ' mm');
  }
  // Macro fields are plain text, including when a learner pastes unsupported input.
  function escapeText(value) {
    var span = document.createElement('span');
    span.textContent = value;
    return span.innerHTML;
  }
  function table() {
    var rows = st.vols.map(function (v, i) {
      var full = v.solid === 'box' ? (2 * v.dims[0]) + ' × ' + (2 * v.dims[1]) + ' × ' + (2 * v.dims[2]) : 'Ø' + (2 * v.dims[1]) + ' × ' + (2 * v.dims[2]);
      return '<tr><td class="n">' + (i ? i + ' · ' : '') + escapeText(v.name) + '</td><td>' + v.abs.join(', ') + '</td><td>' + v.solid + ' ' + v.dims.join(' ') + '</td><td>' + full + ' mm</td><td class="m">' + escapeText(v.mother) + '</td><td class="m">' + escapeText(v.sens) + '</td><td>' + v.id + '</td></tr>';
    }).join('');
    el('w9-table').innerHTML = '<thead><tr><th>' + G.t('volume', '体积') + '</th><th>x, y, z (mm)</th><th>' + G.t('as typed (half)', '输入值（半长）') + '</th><th>' + G.t('full size', '全尺寸') + '</th><th>' + G.t('mother', '母体') + '</th><th>' + G.t('sensitivity', '灵敏性') + '</th><th>ID</th></tr></thead><tbody>' + rows + '</tbody>';
    el('w9-msgs').innerHTML = st.msgs.map(function (m) { return '<span class="' + (m[0] === 'bad' ? 'bad' : m[0] === 'ok' ? 'ok' : m[0] === 'warn' ? 'p' : 'c') + '">' + escapeText(m[1]) + '</span>'; }).join('\n');
    var errors = st.msgs.filter(function (m) { return m[0] === 'bad'; }).length;
    var warnings = st.msgs.filter(function (m) { return m[0] === 'warn'; }).length;
    var detail = separation();
    el('w9-gap').textContent = detail;
    el('w9-gap').hidden = !detail;
    el('w9-link').hidden = !detail;
    el('w9-macro').setAttribute('aria-invalid', String(errors > 0));
    report(axis() + '–z. ' + detail + ' ' + st.vols.length + G.t(' volumes. Errors ', ' 个体积。错误数 ') + errors +
      G.t(', warnings ', '，警告数 ') + warnings + '. ' + st.vols.map(function (v) { return v.name; }).join(', '));
  }
  function run() { st = parse(el('w9-macro').value); draw(); table(); }
  G.onRedraw(run);
  // A tab-local draft per example keeps a second edit from erasing the first.
  var current = 'first', drafts = {}, draftKey = 'g4c.w09.macros.v1', tabStorage = true;
  try {
    var saved = JSON.parse(sessionStorage.getItem(draftKey) || '{}');
    Object.keys(PRESETS).forEach(function (id) {
      if (saved[id] && typeof saved[id].text === 'string') drafts[id] = saved[id];
    });
  } catch (e) { tabStorage = false; }
  function backup() {
    var editor = el('w9-macro');
    if (editor.value === PRESETS[current]) return;
    drafts[current] = { text: editor.value, axis: axis(), world: el('w9-world').checked };
    try { sessionStorage.setItem(draftKey, JSON.stringify(drafts)); tabStorage = true; }
    catch (e) { tabStorage = false; }
  }
  function showDrafts() {
    var list = el('w9-drafts');
    list.textContent = '';
    Object.keys(drafts).forEach(function (id) {
      var d = drafts[id];
      if (id === current && el('w9-macro').value === d.text) return;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.restore = id;
      btn.innerHTML = G.bi({en:'Restore my edits', zh:'恢复我的修改'}) + ' · ' +
        document.querySelector('[data-w9preset="' + id + '"]').innerHTML;
      btn.addEventListener('click', function () {
        backup();
        current = id;
        el('w9-macro').value = d.text;
        el('w9-view').value = d.axis === 'y' ? 'y' : 'x';
        el('w9-world').checked = !!d.world;
        run();
        showDrafts();
        el('w9-macro').focus();
      });
      list.appendChild(btn);
    });
    var exists = Object.keys(drafts).length > 0;
    el('w9-backup').hidden = !exists;
    var msg = tabStorage ? {en:'Edits kept in this tab, one draft per example.',zh:'本标签页为每个示例保留一份草稿。'} :
      {en:'Storage unavailable. Copy your edits before reloading.',zh:'无法存储。刷新前请复制修改的内容。'};
    if (exists && el('w9-status').dataset.state !== String(tabStorage)) {
      el('w9-status').innerHTML = G.bi(msg);
      el('w9-status').dataset.state = String(tabStorage);
    }
  }
  el('w9-macro').addEventListener('input', function () {
    backup();
    showDrafts();
    clearTimeout(run.t);
    run.t = setTimeout(run, 250);
  });
  el('w9-view').addEventListener('change', run);
  el('w9-world').addEventListener('change', run);
  document.querySelectorAll('[data-w9preset]').forEach(function (b) {
    b.addEventListener('click', function () {
      backup();
      var preset = b.dataset.w9preset;
      current = preset;
      el('w9-macro').value = PRESETS[preset];
      el('w9-view').value = preset === 'tf' ? 'y' : 'x';
      el('w9-world').checked = false;
      run();
      showDrafts();
    });
  });
  el('w9-macro').value = PRESETS.first;
  showDrafts();
  run();

  /* jagged-array demo: mask first, then flatten */
  var EVJ = [{ id: [1, 11], e: [4.12, 1.74] }, { id: [11], e: [1.62] }, { id: [], e: [] }, { id: [201, 1, 11], e: [3.98, 1.81, 2.05] }, { id: [1], e: [1.55] }];
  function jag() {
    var want = +el('w9-det').value;
    var rows = EVJ.map(function (ev, i) { return '<tr><td class="wk">' + i + '</td><td>' + ev.id.length + '</td><td>[' + ev.id.join(', ') + ']</td><td>[' + ev.e.map(function (v) { return v.toFixed(2); }).join(', ') + ']</td><td>[' + ev.id.map(function (d) { return d === want; }).join(', ') + ']</td></tr>'; }).join('');
    el('w9-jag').innerHTML = '<thead><tr><th>event</th><th>det_n</th><th>det_ID</th><th>det_edep [MeV]</th><th>det_ID == ' + want + '</th></tr></thead><tbody>' + rows + '</tbody>';
    var right = []; EVJ.forEach(function (ev) { ev.id.forEach(function (d, k) { if (d === want) right.push(ev.e[k].toFixed(2)); }); });
    el('w9-right').textContent = 'ak.flatten(d.det_edep[mask])  →  [' + right.join(', ') + ']';
    var flatN = EVJ.reduce(function (a, ev) { return a + ev.id.length; }, 0);
    el('w9-wrong').textContent = 'ak.flatten(d.det_edep)[mask]  →  IndexError: a jagged mask (5 events) cannot index a flat array of ' + flatN + ' hits';
  }
  el('w9-det').addEventListener('change', jag); jag();

  G.quiz(el('quiz'), 'w09', [
    { prompt: { en: '<code>/musr/command construct box Slab 50 50 5 …</code> builds a slab of what size?', zh: '<code>/musr/command construct box Slab 50 50 5 …</code> 构建的板有多大？' },
      opts: [{ en: '50 × 50 × 5 mm', zh: '50 × 50 × 5 mm' }, { en: '100 × 100 × 10 mm', zh: '100 × 100 × 10 mm' }, { en: '50 × 50 × 5 cm', zh: '50 × 50 × 5 cm' }, { en: 'It depends on the material', zh: '取决于材料' }],
      a: 1, why: { en: 'Box dimensions are half-lengths in mm, exactly as for G4Box. So World 500 500 500 is a 1 m cube.', zh: '盒子的尺寸是以 mm 为单位的半长，与 G4Box 完全一样。所以 World 500 500 500 是一个 1 m 的立方体。' } },
    { prompt: { en: 'You run 50 jobs with <code>../musrSim 201.mac job$i $i</code> and the original 201.mac. What do you get?', zh: '用原始 201.mac 运行 50 个作业：<code>../musrSim 201.mac job$i $i</code>。会得到什么？' },
      opts: [{ en: '50 independent samples', zh: '50 个独立样本' }, { en: '50 identical samples: the seed offset is ignored unless the macro says /musr/run/randomOption 1', zh: '50 个完全相同的样本：除非宏中写了 /musr/run/randomOption 1，否则种子偏移被忽略' }, { en: 'A crash', zh: '程序崩溃' }, { en: 'Only job 1 runs', zh: '只运行作业 1' }],
      a: 1, why: { en: 'In musrsim-sms the offset enters only the randomOption 1 branch (seeds from system time + 100 × offset). 201.mac uses randomOption 2, which seeds every event with its event number, the same in every job. Merging them multiplies the file size, not the statistics.', zh: '在 musrsim-sms 中，偏移只在 randomOption 1 分支起作用（种子 = 系统时间 + 100 × 偏移）。201.mac 使用 randomOption 2，用事例号为每个事例设种子，每个作业都一样。合并它们只会增加文件大小，不会增加统计量。' } },
    { prompt: { en: 'Which line selects the energy deposits of detector 11 correctly?', zh: '哪一行能正确选出探测器 11 的能量沉积？' },
      opts: [{ en: '<code>ak.flatten(d.det_edep)[d.det_ID == 11]</code>', zh: '<code>ak.flatten(d.det_edep)[d.det_ID == 11]</code>' }, { en: '<code>ak.flatten(d.det_edep[d.det_ID == 11])</code>', zh: '<code>ak.flatten(d.det_edep[d.det_ID == 11])</code>' }, { en: '<code>d.det_edep[11]</code>', zh: '<code>d.det_edep[11]</code>' }, { en: '<code>np.asarray(d.det_edep)[11]</code>', zh: '<code>np.asarray(d.det_edep)[11]</code>' }],
      a: 1, why: { en: 'The mask has the same jagged shape as det_edep, so apply it first and flatten second. Flattening first destroys the event structure; awkward then raises an IndexError, as our run shows. d.det_edep[11] is event number 11, not detector 11.', zh: '掩码与 det_edep 具有相同的锯齿结构，所以先掩码、再展平。先展平会破坏事例结构，awkward 随即抛出 IndexError（见我们的运行）。d.det_edep[11] 是第 11 个事例，不是探测器 11。' } },
    { prompt: { en: 'What is muDecayTime = −1000?', zh: 'muDecayTime = −1000 表示什么？' },
      opts: [{ en: 'A muon that decayed before it was produced', zh: '一个在产生前就衰变的缪子' }, { en: 'A sentinel: not defined for this event', zh: '哨兵值：该事例中未定义' }, { en: 'A time in nanoseconds', zh: '以纳秒为单位的时间' }, { en: 'A decay in volume −1000', zh: '在体积 −1000 中衰变' }],
      a: 1, why: { en: 'musrSim initialises event-level branches to −1000 each event. Remove sentinels before any statistic: in our synthetic test the mean decay time came out −57.96 µs with them and 2.184 µs without.', zh: 'musrSim 每个事例都把事例级分支初始化为 −1000。做任何统计之前先去掉哨兵值：在我们的合成测试中，保留它们时平均衰变时间为 −57.96 µs，去掉后为 2.184 µs。' } },
    { prompt: { en: 'Your macro is <code>run/201.mac</code> and you start <code>../musrSim run/201.mac</code>. Which output file appears?', zh: '宏文件是 <code>run/201.mac</code>，你执行 <code>../musrSim run/201.mac</code>。会生成哪个输出文件？' },
      opts: [{ en: 'data/musrSim_201.root', zh: 'data/musrSim_201.root' }, { en: 'data/musrSim_0.root, because the run number is atoi() of the whole argument', zh: 'data/musrSim_0.root，因为运行号是整个参数的 atoi()' }, { en: 'run/musrSim_201.root', zh: 'run/musrSim_201.root' }, { en: 'No file', zh: '没有文件' }],
      a: 1, why: { en: 'musrSim.cc takes the run number as atoi(argv[1]); atoi("run/201.mac") is 0. Run from the directory that holds 201.mac, and create data/ first, or ROOT cannot open the file.', zh: 'musrSim.cc 用 atoi(argv[1]) 作为运行号，而 atoi("run/201.mac") 为 0。请在 201.mac 所在目录运行，并先建立 data/ 目录，否则 ROOT 无法创建文件。' } }
  ]);
  G.progress('w09');
  G.pager(el('pager'), 9);
})();
