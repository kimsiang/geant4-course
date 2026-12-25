/* Private lab notebook. Only this week's fields and the selected route are
   editable here. Neither the optional assistant nor the URL sees a note. */
(function () {
  'use strict';
  var G = window.G4C, d = document;
  var week = Number(d.querySelector('#s-complete').dataset.week);
  var key = 'w' + G.pad(week), share = d.getElementById('s-share');
  var prompts = [
    ['Keep the seed and geometry fixed. Does one batch of 10,000 give the same hit count as ten of 1,000? Record k/N and an interval.',
     '固定随机种子和几何。一次抽样一万条与分十次各抽一千条的击中数相同吗？记下 k/N 和置信区间。'],
    ['Follow one pion to its decay vertex. Record the parent, daughters and end processes. Compare the decay count in a larger sample with its expectation.',
     '跟踪一个 π 介子到衰变顶点。记录母粒子、子粒子和终止过程。用较大样本比较衰变数与预期。'],
    ['Record the process and position of a primary step in lead. In your own run, compare the sum of all step deposits with the event total.',
     '记录铅中初级粒子一步的位置和过程。在自己的模拟中，比较各步能量沉积之和与事例总量。'],
    ['Save a spectrum. Compare peak and mean, then find a slab thick enough to invalidate the constant stopping-power estimate.',
     '保存一幅能谱。比较峰值与均值，再找出使恒定阻止本领估算失效的材料厚度。'],
    ['Record both pulse times and the gate width. Defend a coincidence decision and explain the uncertainty on efficiency.',
     '记录两个脉冲时刻与符合窗宽。说明符合判据和效率的不确定度。'],
    ['Compare two production cuts. Mark interpolated values. What must you score in addition to deposited energy to measure escape?',
     '比较两种产生阈，标出插值。除了能量沉积外，还要记录什么才能测出逃逸能量？'],
    ['Use one archive row. Quote six (x, z) pairs and a fit residual. Which plane would you recheck first?',
     '选取一行存档，记录六组 (x, z) 和一个拟合残差。你会先复查哪个探测面？'],
    ['Copy muons.root and read_muons.py to a clean directory. Run the reader there. Check the filename, thread, row count and spectrum against the first run.',
     '将 muons.root 和 read_muons.py 复制到空目录并运行读取程序。核对文件名、线程、行数和能谱是否与首次运行一致。'],
    ['Use the y–z view to separate U and D. Report the spacing, both detector IDs and the rejected line for one invalid half-length.',
     '用 y–z 投影分开上下探测器。记录间距、两个编号和一次无效半长输入的报错行。'],
    ['Follow a positron to a counter or a miss. Match one 100 ns display bin to two 50 ns analysis bins. Repeat with spin off.',
     '跟踪一个正电子，记录击中或未击中。把一个 100 ns 显示区间对应到两个 50 ns 分析区间，再关闭自旋重做。'],
    ['For each fault record the first failing layer, evidence and diagnosis. Retest after the repair. Explain any case that needs more events instead.',
     '逐例记录首个出错层、证据和诊断。修复后复测。若只需增加事例数，请说明原因。'],
    ['State the question and committed tag. Reproduce the result in a clean checkout. Record statistical and systematic uncertainties, one validation decision and a limitation.',
     '写出研究问题和版本标签。在新检出的目录复现结果。记录统计与系统不确定度、一项验证结论和一条局限。']
  ];
  var fields = [
    ['prediction', 'Prediction', '预测', 'What should change, and why?', '什么量会变化？为什么？'],
    ['result', 'Observation', '观测', 'Include the run, units and uncertainty.', '写明运行编号、单位和不确定度。'],
    ['check', 'Independent check', '独立核验', 'Which comparison supports your conclusion?', '哪项比较支持你的结论？']
  ];
  function bi(en, zh) { return G.bi({ en: en, zh: zh }); }
  function fieldName(n, id) { return 'notebook.w' + G.pad(n) + '.' + id; }
  function read(n, id) {
    var value = G.load(fieldName(n, id), '');
    return typeof value === 'string' ? value : '';
  }
  function local(en, zh) { return G.lang === 'both' ? en + ' / ' + zh : G.t(en, zh); }
  function done(n) { return (G.load('done.w' + G.pad(n), {}) || {})['s-share']; }
  function entry(n) { return fields.map(function (f) { return read(n, f[0]).trim(); }); }
  function statusOf(value) {
    return value === 'solo' ? local('Independent study', '独立学习') :
      value === 'group' ? local('Group activity', '小组活动') :
      value ? local('Completed', '已完成') : local('Draft', '草稿');
  }

  var heading = d.getElementById('h-share');
  var group = d.createElement('div');
  while (heading.nextSibling) group.appendChild(heading.nextSibling);
  var picker = d.createElement('fieldset');
  picker.className = 'note-mode';
  picker.innerHTML = '<legend>' + bi('How will you finish?', '如何完成本周任务？') + '</legend>' +
    '<label><input type="radio" name="study" value="solo">' + bi('On my own', '独立完成') + '</label>' +
    '<label><input type="radio" name="study" value="group">' + bi('With others', '与同伴合作') + '</label>';
  var solo = d.createElement('p');
  solo.innerHTML = bi.apply(null, prompts[week - 1]);
  heading.after(picker, solo, group);
  function route() { return picker.querySelector(':checked').value; }
  function choose() {
    var choice = read(week, 'study') === 'group' || (!read(week, 'study') && done(week) === 'group') ? 'group' : 'solo';
    picker.querySelector('[value="' + choice + '"]').checked = true;
    group.hidden = choice !== 'group';
    solo.hidden = !group.hidden;
  }
  choose();

  var panel = d.createElement('div');
  panel.id = 'notebook';
  panel.dataset.ai = 'exclude';
  panel.innerHTML = '<div class="note-head"><h3 class="bi" tabindex="-1">' +
    bi('Lab notebook · Week ' + week, '实验记录 · 第 ' + week + ' 周') +
    '</h3><span class="note-status" role="status"></span></div>' +
    '<p class="note-hint">' + bi('Notes stay in this browser. Download a copy for your defence.',
      '记录保存在本浏览器中。可下载备份用于答辩。') + '</p>' +
    '<div class="note-fields">' + fields.map(function (f) {
      return '<label for="note-' + f[0] + '"><strong>' + bi(f[1], f[2]) + '</strong><span>' + bi(f[3], f[4]) +
        '</span><textarea id="note-' + f[0] + '" rows="5" dir="auto" maxlength="12000"></textarea></label>';
    }).join('') + '</div><div class="note-tools"><button type="button" class="btn note-download">' +
    bi('Download all notes (.md)', '下载全部记录 (.md)') + '</button><a href="#s-share">' + bi('Weekly task', '本周任务') + '</a><a href="#s-task">' + bi('Back to lab', '返回实验') +
    '</a></div><details class="note-index"><summary></summary><ol></ol></details>';
  share.querySelector('.share').after(panel);
  var status = panel.querySelector('.note-status');
  var inputs = fields.map(function (f) { return d.getElementById('note-' + f[0]); });
  var download = panel.querySelector('.note-download');
  function showStatus(saved) {
    var temporary = d.documentElement.classList.contains('temporary-progress');
    status.textContent = temporary ? local('Temporary · download before leaving', '临时保存 · 离开前请下载') :
      saved ? local('Saved here', '已保存到本机') : '';
  }
  function updateIndex() {
    var count = 0;
    var list = panel.querySelector('ol');
    list.replaceChildren();
    G.weeks.forEach(function (w) {
      var hasNote = entry(w.n).some(Boolean);
      if (hasNote) count++;
      var row = d.createElement('li'), link = d.createElement('a');
      link.href = w.file + '#notebook';
      link.textContent = local('Week ' + w.n, '第 ' + w.n + ' 周') + ' · ' + local(w.en, w.zh);
      if (w.n === week) link.setAttribute('aria-current', 'page');
      var marker = d.createElement('span');
      marker.textContent = hasNote ? statusOf(done(w.n)) : local('No notes', '暂无记录');
      row.append(link, marker);
      list.append(row);
    });
    panel.querySelector('summary').textContent = local('Weekly notes', '各周记录') + ' · ' + count + '/12';
    panel.dataset.hasEntry = entry(week).some(Boolean) ? '1' : '';
    download.disabled = !count;
  }
  function restore() {
    choose();
    inputs.forEach(function (el, i) {
      if (el !== d.activeElement) el.value = read(week, fields[i][0]);
    });
    showStatus(entry(week).some(Boolean));
    updateIndex();
  }
  function save(i) {
    var el = inputs[i];
    el.removeAttribute('aria-invalid');
    G.save(fieldName(week, fields[i][0]), el.value);
    showStatus(true);
    if (!el.value.trim() && done(week) === 'solo') {
      var manual = G.load('done.' + key, {});
      manual['s-share'] = false;
      G.save('done.' + key, manual);
      window.dispatchEvent(new CustomEvent('g4c:steps'));
    }
    if (!el.value.trim() || download.disabled || !panel.dataset.hasEntry) {
      updateIndex();
    }
  }
  inputs.forEach(function (el, i) { el.addEventListener('input', function () { save(i); }); });
  picker.addEventListener('change', function () {
    G.save(fieldName(week, 'study'), route());
    choose();
    window.dispatchEvent(new CustomEvent('g4c:steps'));
  });
  G.notebook = {
    complete: function () {
      if (route() === 'solo') {
        var empty = inputs.find(function (el) { return !el.value.trim(); });
        if (empty) {
          empty.setAttribute('aria-invalid', 'true');
          status.textContent = local('Fill in all three fields to finish.', '请填完三栏后再完成。');
          empty.focus();
          return false;
        }
      }
      return route();
    },
    label: function (record) {
      if (record === 'solo') return { en: 'Independent check completed', zh: '已独立核验' };
      if (record === 'group') return { en: 'Group activity completed', zh: '已完成小组活动' };
      if (record) return { en: 'Completed', zh: '已完成' };
      return route() === 'solo' ? { en: 'Complete independent check', zh: '完成独立核验' } :
        { en: 'Mark group activity complete', zh: '确认完成小组活动' };
    },
    updateIndex: updateIndex
  };
  download.addEventListener('click', function () {
    var lines = ['# From Track to Truth · ' + local('Lab notebook', '实验记录'), ''];
    G.weeks.forEach(function (w) {
      var values = entry(w.n);
      if (!values.some(Boolean)) return;
      lines.push('## ' + local('Week ' + w.n, '第 ' + w.n + ' 周') + ' · ' + local(w.en, w.zh), '',
        statusOf(done(w.n)), '', local.apply(null, prompts[w.n - 1]), '');
      values.forEach(function (value, i) {
        if (!value) return;
        lines.push('### ' + local(fields[i][1], fields[i][2]), '', ...value.split(/\r?\n/).map(function (l) { return '    ' + l; }), '');
      });
    });
    var url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' }));
    var a = d.createElement('a');
    a.href = url;
    a.download = 'Geant4-Lab-Notebook.md';
    d.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
  });
  function notebookLink() {
    var a = d.createElement('a');
    a.href = '#notebook';
    a.className = 'lab-help';
    a.innerHTML = bi('Lab notebook', '实验记录');
    a.addEventListener('click', function () { panel.querySelector('h3').focus({ preventScroll: true }); });
    return a;
  }
  function connect() {
    d.querySelectorAll('[data-type="lab"] .ai-launches').forEach(function (bar) {
      bar.prepend(notebookLink());
    });
    var section = d.getElementById('s-evd');
    if (section) {
      var tools = d.createElement('div');
      tools.className = 'note-tools';
      tools.dataset.ai = 'exclude';
      var record = d.createElement('button'), info = d.createElement('span');
      info.setAttribute('role', 'status');
      record.type = 'button';
      record.className = 'btn';
      record.innerHTML = bi('Save event readout', '记录事例读数');
      record.addEventListener('click', function () {
        // Record the same data the student can see, including the archive
        // or model label. Never copy a hidden result from the other renderer.
        function visible(selector) {
          return Array.from(section.querySelectorAll(selector)).filter(function (node) {
            var rendered = node.getClientRects().length || (getComputedStyle(node).display === 'contents' &&
              Array.from(node.children).some(function (child) { return child.getClientRects().length; }));
            return rendered && node.innerText.trim();
          }).map(function (node) { return node.innerText.trim(); }).join('\n');
        }
        var hud = visible('.evd-hud, .evd-result');
        if (!hud) {
          info.textContent = local('Wait for the event, then try again.', '请等待事例加载后重试。');
          return;
        }
        var source = visible('.evd-tag') || visible('.evd-cap b');
        var detail = visible('.evd-archive [role="status"], .evd-steps [role="status"], .evd-fit-data, .evd-residual');
        var text = [local('Event display', '事例显示'), source, hud, detail].filter(Boolean).join('\n');
        var el = inputs[1], value = el.value ? el.value + '\n\n' + text : text;
        if (value.length > el.maxLength) {
          info.textContent = local('Observation full. Download your notes first.', '记录已满，请先下载。');
          return;
        }
        el.value = value;
        save(1);
        info.textContent = status.textContent;
      });
      tools.append(record, notebookLink(), info);
      section.querySelector('.evd-fig').after(tools);
    }
  }
  window.addEventListener('storage', function (e) {
    if (!e.key || e.key.startsWith('g4c.notebook.') || e.key.startsWith('g4c.done.w')) {
      restore();
      window.dispatchEvent(new CustomEvent('g4c:steps'));
    }
  });
  window.addEventListener('g4c:lang', restore);
  window.addEventListener('pageshow', restore);
  restore();
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', connect);
  else connect();
})();
