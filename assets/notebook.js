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
  // Keep the offline export available from any week, including records
  // completed before R11. check_notebook.py compares these with #s-share.
  var groupPrompts = [
    ["Share the three lines from Step 2 with the GIF and one observation. For the class comparison, replace 12345 with your own nonnegative integer seed. This command selects the isotropic model and its reference of 0.04901, even after trying other beams.\npython telescope_transmission.py --model isotropic --seed 12345 --validate\nPost both output lines so classmates can reproduce your pull. With independent seeds, about two thirds of pulls should fall within ±1σ and about one in twenty outside ±2σ.",
     "分享第 2 步的三行输出、GIF 和一个观察结果。全班比较时，把 12345 换成自己选的非负整数种子。即使试过其他束流，这条命令也会指定各向同性模型及其参考值 0.04901。\npython telescope_transmission.py --model isotropic --seed 12345 --validate\n把两行输出发到课程群，让同学能复现你的标准化偏差。若种子相互独立，约三分之二的偏差应落在 ±1σ 以内，约二十分之一落在 ±2σ 之外。"],
    ["Post your μ⁻ count from step 7 with its σ and the GIF. In the course group, check that the class counts scatter around 205 with a spread of about 13.",
     "把第 7 步的 μ⁻ 计数连同 σ 和这张 GIF 发出来。在课程群里看看全班的计数是否围绕 205 分布、离散约为 13。"],
    ["Post your six-material table and the GIF. Compare your steps column with the table in step 4 in units of σ; differences from FTFP_BERT's extra scattering steps should be small but visible.",
     "把你的六种材料结果表和这张 GIF 发出来。以 σ 为单位，把你的步数一栏与第 4 步中的表比较；FTFP_BERT 额外的散射步造成的差异应当很小，但可以看出来。"],
    ["Post your bethe_scan.png with one sentence for each off-curve point. Explaining a disagreement is worth more than a perfect fit.",
     "把你的 bethe_scan.png 发出来，并为每个偏离曲线的点写一句解释。解释清楚一处不一致，比完美拟合更有价值。"],
    ["Post your run C numbers and the Δt histogram from your own ntuple (dt column). The muon peak at zero and the flat background beside it are the whole argument for a coincidence trigger.",
     "把你运行 C 的数字和你自己 ntuple 中的 Δt 直方图（dt 列）发出来。零点处的缪子峰和旁边平坦的本底，就是符合触发的全部理由。"],
    ["Post your cut table and the π⁻ census from run A next to run B. The line that matters is the one with nothing in it.",
     "把你的阈值表，以及运行 A 与运行 B 的 π⁻ 统计并排发出来。真正重要的，是那一行空着的。"],
    ["Post your σp/p table and the GIF, and say at which momentum your spectrometer turns from scattering-limited to resolution-limited.",
     "把你的 σp/p 表和这张 GIF 发出来，并说明你的谱仪在什么动量从散射主导转为分辨率主导。"],
    ["Hand your muons.root and read_muons.py to a classmate who has not seen your code. Post whether they reproduced your efficiency, and how long it took.",
     "把你的 muons.root 和 read_muons.py 交给一位没看过你代码的同学。发帖说明他们是否复现了你的效率，用了多长时间。"],
    ["Post your fitted lifetime with its error, and the first ten muDecayTime values of two jobs side by side, proving they are independent.",
     "发出你拟合得到的寿命及误差，以及两个作业的前十个 muDecayTime 值并排对照，证明它们相互独立。"],
    ["Post your f-against-B plot with the fitted slope next to 135.5388 MHz/T, and the flat asymmetry from your no-spin control beside it.",
     "发出你的 f–B 图，把拟合斜率与 135.5388 MHz/T 并列，再在旁边放上不加自旋的对照运行得到的平坦不对称度。"],
    ["Post your symptom table with one line per fault, and your ratio plot before and after you compared like with like.",
     "发出你的症状表（每个故障一行），以及比较同类量之前和之后的比值图。"],
    ["Post your one-sentence question, your headline number with its uncertainty and rung, and the tag that reproduces it.",
     "发出你那一句话的问题、带不确定度和阶梯层级的核心数字，以及能复现它的标签。"]
  ];
  function assignment(n, credit) {
    // Changing the selector previews a task. It must not re-label a credit.
    if (credit && credit !== 'solo' && credit !== 'group') {
      return local('Earlier completion. The original task was not recorded.', '早期完成记录未注明原任务。');
    }
    var mode = credit || read(n, 'study');
    return local.apply(null, (mode === 'group' ? groupPrompts : prompts)[n - 1]);
  }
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
  var credit = d.createElement('p');
  credit.className = 'note-credit';
  credit.setAttribute('role', 'status');
  heading.after(picker, credit, solo, group);
  function showCredit() {
    var record = done(week);
    credit.hidden = !record || record === route();
    credit.textContent = credit.hidden ? '' : statusOf(record) + ' · ' +
      local('The export keeps your completed task. To change it, clear completion below, then complete this task.',
        '导出时仍保留已完成的任务。如需更改，请在下方取消完成标记，再完成当前任务。');
  }
  function route() { return picker.querySelector(':checked').value; }
  function choose() {
    var choice = read(week, 'study') === 'group' || (!read(week, 'study') && done(week) === 'group') ? 'group' : 'solo';
    picker.querySelector('[value="' + choice + '"]').checked = true;
    group.hidden = choice !== 'group';
    solo.hidden = !group.hidden;
    showCredit();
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
      var id = 'note-' + f[0];
      return '<label for="' + id + '"><strong id="' + id + '-name">' + bi(f[1], f[2]) +
        '</strong><span id="' + id + '-hint">' + bi(f[3], f[4]) +
        '</span><small class="note-required" hidden id="' + id + '-error">' +
        bi('Complete this field to finish.', '请填写此栏后再完成。') + '</small>' +
        '<textarea id="' + id + '" aria-labelledby="' + id + '-name" aria-describedby="' + id + '-hint" rows="5" dir="auto" maxlength="12000"></textarea></label>';
    }).join('') + '</div><div class="note-tools"><button type="button" class="btn note-download">' +
    bi('Download all notes (.md)', '下载全部记录 (.md)') + '</button><a href="#s-share">' + bi('Weekly task', '本周任务') + '</a><a href="#s-task">' + bi('Back to lab', '返回实验') +
    '</a></div><details class="note-index"><summary></summary><ol></ol></details>';
  share.querySelector('.share').after(panel);
  var status = panel.querySelector('.note-status');
  var inputs = fields.map(function (f) { return d.getElementById('note-' + f[0]); });
  var download = panel.querySelector('.note-download');
  // Keep preview and download on one Markdown renderer. Only the text the
  // student saved enters the file. Raw drafts, unsaved edits and other browser
  // data never leave the tab. All dynamic strings are rendered as text.
  var preview = d.createElement('details'), omitted = new Set();
  preview.className = 'note-preview';
  preview.innerHTML = '<summary id="note-preview">' + bi('Preview download', '预览下载内容') + '</summary>' +
    '<fieldset hidden><legend>' + bi('Include saved evidence', '附上已保存的证据') +
    '</legend><div></div></fieldset><pre tabindex="0" dir="auto"></pre>';
  panel.querySelector('.note-tools').before(preview);
  var options = preview.querySelector('fieldset'), excerpt = preview.querySelector('pre');
  var attachments = [];
  function asText(v) { return typeof v === 'string' ? v : ''; }
  function caseText(c) {
    var checked = [], diagnosis = Number.isInteger(c.verdict) && c.verdict >= 0 && c.verdict <= 8;
    for (var i = 0; i <= 8; i++) {
      if (c.checked && c.checked[i] === 1) checked.push('L' + i);
    }
    return [
      local('Checks performed', '已检查') + ' · ' + (checked.join(', ') || '—'),
      local('Selected layer', '选择的层级') + ' · ' + (diagnosis ? 'L' + c.verdict : '—'),
      local('Evidence and diagnosis', '证据与诊断') + '\n' + (asText(c.notes) || '—'),
      local('Retest', '复测') + '\n' + (asText(c.retest) || '—'),
      asText(c.trace)
    ].filter(Boolean).join('\n\n');
  }
  function planText(plan) {
    var report = plan.r11Report;
    if (report && asText(report.en) && asText(report.zh)) {
      return G.lang === 'both' ? report.en + '\n\n' + report.zh : G.t(report.en, report.zh);
    }
    // Legacy checkpoints contain the original settings but no saved readout.
    var message = local('Earlier inputs only. Restore and save again in Week 12 to include estimates.',
      '旧版仅保存了输入值。请回到第 12 周恢复并重新保存计划，以附上估算结果。');
    var keys = Object.keys(plan).filter(function (k) { return /^w12m?-[a-z0-9-]+$/.test(k); });
    return [message].concat(keys.map(function (k) { return k + ' = ' + asText(plan[k]); })).join('\n');
  }
  function refreshEvidence() {
    attachments = [];
    for (var i = 1; i <= 6; i++) {
      var name = 'fault-' + i, c = G.load('w11.v1.' + name, null);
      if (c && typeof c === 'object') {
        attachments.push({ id: name, week: 11, label: local('Week 11', '第 11 周') + ' · ' + name, text: caseText(c) });
      }
    }
    var plan = G.load('w12.plan.v1', null);
    if (plan && typeof plan === 'object') {
      attachments.push({ id: 'plan', week: 12, label: local('Week 12 · Saved plan', '第 12 周 · 已保存的计划'), text: planText(plan) });
    }
    var box = options.querySelector('div');
    box.replaceChildren();
    options.hidden = !attachments.length;
    attachments.forEach(function (item) {
      var label = d.createElement('label'), input = d.createElement('input');
      input.type = 'checkbox';
      input.value = item.id;
      input.checked = !omitted.has(item.id);
      label.append(input, item.label);
      box.appendChild(label);
    });
    updateIndex();
  }
  function refreshPreview() {
    if (!preview.open) return;
    excerpt.textContent = inReview() ? local('Resolve the two versions above first.', '请先核对上面的两个版本。') :
      download.disabled ? local('No evidence selected yet.', '尚未选择任何记录。') : markdown();
  }
  options.addEventListener('change', function (e) {
    if (e.target.checked) omitted.delete(e.target.value);
    else omitted.add(e.target.value);
    updateIndex();
  });
  preview.addEventListener('toggle', refreshPreview);
  window.addEventListener('g4c:evidence', refreshEvidence);
  function showStatus(saved) {
    if (inReview()) {
      status.textContent = local('Two versions · review below before saving or exporting', '有两个版本，请先在下方核对再保存或导出');
      return;
    }
    var temporary = d.documentElement.classList.contains('temporary-progress');
    status.textContent = temporary ? local('Temporary · download before leaving', '临时保存 · 离开前请下载') :
      saved ? local('Saved here', '已保存到本机') : '';
  }
  function updateIndex() {
    showCredit();
    var count = 0, selected = false;
    var list = panel.querySelector('ol');
    list.replaceChildren();
    G.weeks.forEach(function (w) {
      var hasNote = entry(w.n).some(Boolean) || !!done(w.n);
      var extras = attachments.filter(function (a) { return a.week === w.n; });
      if (hasNote || extras.length) count++;
      if (hasNote || extras.some(function (a) { return !omitted.has(a.id); })) selected = true;
      var row = d.createElement('li'), link = d.createElement('a');
      link.href = w.file + '#notebook';
      link.textContent = local('Week ' + w.n, '第 ' + w.n + ' 周') + ' · ' + local(w.en, w.zh);
      if (w.n === week) link.setAttribute('aria-current', 'page');
      var marker = d.createElement('span');
      marker.textContent = hasNote ? statusOf(done(w.n)) : extras.length ? local('Saved evidence', '已保存证据') : local('No notes', '暂无记录');
      row.append(link, marker);
      list.append(row);
    });
    panel.querySelector('.note-index summary').textContent = local('Weekly records', '各周记录') + ' · ' + count + '/12';
    panel.dataset.hasEntry = entry(week).some(Boolean) ? '1' : '';
    download.disabled = !selected || inReview();
    refreshPreview();
  }
  // Treat the displayed text as the baseline of a field, independent of other
  // tabs and other fields. A queued storage event can arrive after an edit.
  var base = fields.map(function (f) { return read(week, f[0]); });
  var conflicts = [], recoveryKey = 'g4c.notebook.review.' + key;
  var reviews = d.createElement('div');
  reviews.className = 'note-reviews';
  panel.querySelector('.note-fields').after(reviews);
  var reviewRows = fields.map(function (f, i) {
    var row = d.createElement('div');
    row.hidden = true;
    row.className = 'note-review';
    row.setAttribute('role', 'group');
    row.setAttribute('aria-labelledby', 'review-' + f[0]);
    row.innerHTML = '<strong id="review-' + f[0] + '">' +
      bi(f[1] + ' changed in another tab', f[2] + '已在另一个标签页中更改') + '</strong>' +
      '<div class="note-copies"><div>' + bi('This tab', '本标签页') + '<pre tabindex="0"></pre></div><div>' +
      bi('Saved copy', '已保存的内容') + '<pre tabindex="0"></pre></div></div>' +
      '<div class="note-tools"><button class="btn" type="button" data-use="both">' + bi('Keep both', '保留两份') +
      '</button><button class="btn" type="button" data-use="mine">' + bi('Keep this tab', '保留本标签页') +
      '</button><button class="btn" type="button" data-use="saved">' + bi('Use saved copy', '使用已保存的内容') +
      '</button></div><small hidden>' + bi('Both copies exceed the field limit. Shorten this tab’s text or copy it elsewhere first.',
        '两份内容合并后超出字数限制，请先缩短本标签页的内容或另存副本。') + '</small>';
    row.querySelectorAll('button').forEach(function (button) {
      button.addEventListener('click', function () {
        var saved = read(week, f[0]);
        // A second writer may have revised the copy since it was shown.
        if (saved !== conflicts[i]) { restore(); return; }
        var el = inputs[i];
        if (button.dataset.use === 'saved') el.value = saved;
        if (button.dataset.use === 'both') el.value = merged(el.value, saved);
        base[i] = saved;
        conflicts[i] = undefined;
        row.hidden = true;
        save(i);
        rememberReview();
        el.focus();
      });
    });
    reviews.appendChild(row);
    return row;
  });
  function merged(mine, saved) {
    return [mine, saved].filter(Boolean).join('\n\n' + local('Other tab', '另一标签页') + '\n');
  }
  function inReview() { return conflicts.some(function (v) { return v !== undefined; }); }
  function rememberReview() {
    try {
      if (!inReview()) { sessionStorage.removeItem(recoveryKey); return; }
      sessionStorage.setItem(recoveryKey, JSON.stringify(inputs.map(function (el, i) {
        return conflicts[i] === undefined ? null : el.value;
      })));
    } catch (_) { /* The two copies remain visible even with tab storage disabled. */ }
  }
  function compare(i, saved) {
    var el = inputs[i], row = reviewRows[i];
    if (saved === el.value) {
      base[i] = saved;
      conflicts[i] = undefined;
      row.hidden = true;
      return;
    }
    conflicts[i] = saved;
    row.hidden = false;
    var copies = row.querySelectorAll('pre');
    copies[0].textContent = el.value || local('(empty)', '（空）');
    copies[1].textContent = saved || local('(empty)', '（空）');
    var long = merged(el.value, saved).length > el.maxLength;
    row.querySelector('[data-use="both"]').disabled = long;
    row.querySelector('small').hidden = !long;
  }
  function reconcile() {
    inputs.forEach(function (el, i) {
      var saved = read(week, fields[i][0]);
      if (conflicts[i] !== undefined || base[i] !== saved) compare(i, saved);
    });
    if (!inReview()) return true;
    rememberReview();
    updateIndex();
    showStatus(false);
    reviews.querySelector('.note-review:not([hidden]) pre').focus();
    return false;
  }
  function clearError(el) {
    if (!el.hasAttribute('aria-invalid')) return;
    el.removeAttribute('aria-invalid');
    el.setAttribute('aria-describedby', el.id + '-hint');
    d.getElementById(el.id + '-error').hidden = true;
  }
  function restore() {
    choose();
    inputs.forEach(function (el, i) {
      var saved = read(week, fields[i][0]);
      if (conflicts[i] !== undefined || (base[i] !== saved && (el === d.activeElement || el.value !== base[i]))) {
        compare(i, saved);
      } else if (saved !== el.value) {
        base[i] = el.value = saved;
      } else base[i] = saved;
      if (el.value.trim() || route() !== 'solo') clearError(el);
    });
    rememberReview();
    showStatus(entry(week).some(Boolean));
    updateIndex();
  }
  function save(i) {
    var el = inputs[i], id = fields[i][0], saved = read(week, id);
    if (el.value.trim()) clearError(el);
    if (conflicts[i] !== undefined || base[i] !== saved) {
      compare(i, saved);
      rememberReview();
      if (conflicts[i] !== undefined) {
        showStatus(false);
        updateIndex();
        return;
      }
    }
    G.save(fieldName(week, id), el.value);
    base[i] = el.value;
    showStatus(true);
    if (!el.value.trim() && done(week) === 'solo') {
      var manual = G.load('done.' + key, {});
      manual['s-share'] = false;
      G.save('done.' + key, manual);
      window.dispatchEvent(new CustomEvent('g4c:steps'));
    }
    if (!el.value.trim() || download.disabled || !panel.dataset.hasEntry || inReview()) updateIndex();
    else refreshPreview();
  }
  // A reload must not discard a pending decision. Drafts in different tabs
  // are intentionally kept separate until the student chooses a version.
  try {
    var held = JSON.parse(sessionStorage.getItem(recoveryKey));
    if (Array.isArray(held)) inputs.forEach(function (el, i) {
      if (typeof held[i] === 'string') {
        el.value = held[i];
        compare(i, base[i]);
      }
    });
  } catch (_) { /* Tab storage is optional. */ }
  inputs.forEach(function (el, i) { el.addEventListener('input', function () { save(i); }); });
  picker.addEventListener('change', function () {
    G.save(fieldName(week, 'study'), route());
    choose();
    inputs.forEach(clearError);
    refreshPreview();
    window.dispatchEvent(new CustomEvent('g4c:steps'));
  });
  G.notebook = {
    complete: function () {
      if (!reconcile()) return false;
      if (route() === 'solo') {
        var empty = inputs.find(function (el) { return !el.value.trim(); });
        if (empty) {
          d.getElementById(empty.id + '-error').hidden = false;
          empty.setAttribute('aria-invalid', 'true');
          empty.setAttribute('aria-describedby', empty.id + '-error ' + empty.id + '-hint');
          status.textContent = local('Fill in all three fields to finish.', '请填完三栏后再完成。');
          empty.focus({ preventScroll: true });
          d.getElementById(empty.id + '-error').scrollIntoView({ block: 'center', behavior: 'instant' });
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
  function markdown() {
    var lines = ['# From Track to Truth · ' + local('Lab notebook', '实验记录'), ''];
    G.weeks.forEach(function (w) {
      var values = w.n === week ? inputs.map(function (el) { return el.value.trim(); }) : entry(w.n);
      var record = done(w.n);
      var extras = attachments.filter(function (a) { return a.week === w.n && !omitted.has(a.id); });
      if (!values.some(Boolean) && !record && !extras.length) return;
      lines.push('## ' + local('Week ' + w.n, '第 ' + w.n + ' 周') + ' · ' + local(w.en, w.zh), '');
      if (record || values.some(Boolean)) lines.push(statusOf(record), '', assignment(w.n, record), '');
      if (!values.some(Boolean) && !extras.length) lines.push(local('No written notes yet.', '尚无书面记录。'), '');
      values.forEach(function (value, i) {
        if (!value) return;
        lines.push('### ' + local(fields[i][1], fields[i][2]), '', ...value.split(/\r?\n/).map(function (l) { return '    ' + l; }), '');
      });
      extras.forEach(function (a) {
        lines.push('### ' + a.label, '', ...a.text.split(/\r?\n/).map(function (l) { return '    ' + l; }), '');
      });
    });
    return lines.join('\n');
  }
  download.addEventListener('click', function () {
    if (!reconcile()) return;
    var previous = preview.open && excerpt.textContent;
    refreshEvidence();
    if (download.disabled) return;
    var content = markdown();
    if (previous && previous !== content) {
      status.textContent = local('The preview changed. Check it, then download again.', '预览内容已更改，请核对后重新下载。');
      excerpt.focus();
      return;
    }
    var url = URL.createObjectURL(new Blob([content], { type: 'text/markdown;charset=utf-8' }));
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
    a.addEventListener('click', function () {
      // Native fragment navigation moves focus after click handlers run.
      requestAnimationFrame(function () {
        if (location.hash === '#notebook') panel.querySelector('h3').focus({ preventScroll: true });
      });
    });
    return a;
  }
  function connect() {
    var reflection = d.querySelector('.lab-reflection a');
    if (reflection) reflection.href = '#note-result';
    d.querySelectorAll('[data-type="lab"] .ai-launches').forEach(function (bar) {
      bar.prepend(notebookLink());
    });
    var checkpoint = d.getElementById('w11-status') || d.getElementById('w12-status');
    if (checkpoint) {
      var openPreview = d.createElement('a');
      openPreview.href = '#note-preview';
      openPreview.className = 'lab-help';
      openPreview.innerHTML = bi('Preview saved evidence', '预览已保存的证据');
      openPreview.addEventListener('click', function () {
        preview.open = true;
        preview.querySelector('summary').focus({ preventScroll: true });
      });
      checkpoint.after(openPreview);
    }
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
        if (!reconcile()) { info.textContent = status.textContent; return; }
        // Record the same data the student can see, including the archive
        // or model label. Never copy a hidden result from the other renderer.
        function visible(selector) {
          return Array.from(section.querySelectorAll(selector)).filter(function (node) {
            var rendered = node.getClientRects().length || (getComputedStyle(node).display === 'contents' &&
              Array.from(node.children).some(function (child) { return child.getClientRects().length; }));
            return rendered && node.innerText.trim();
          }).map(function (node) {
            var text = node.innerText.trim();
            // innerText omits CSS-generated separators. Preserve line breaks
            // already inserted between stacked labels and keep hidden text out.
            if (G.lang === 'both') node.querySelectorAll('[lang="en"] + [lang="zh-Hans"]').forEach(function (zh) {
              var en = zh.previousElementSibling;
              if (!en.getClientRects().length || !zh.getClientRects().length) return;
              var a = en.innerText.trim(), b = zh.innerText.trim();
              if (a && b) text = text.split(a + b).join(a + ' / ' + b);
            });
            return text;
          }).join('\n');
        }
        var hud = visible('.evd-hud, .evd-result');
        if (!hud) {
          info.textContent = local('Wait for the event, then try again.', '请等待事例加载后重试。');
          return;
        }
        var source = visible('.evd-tag') || visible('.evd-cap b');
        var detail = visible('.evd-archive [role="status"], .evd-steps [role="status"], .evd-fit-data, .evd-residual');
        var display = window.EVD && EVD.displays.find(function (v) { return v.name === key && v.ready; });
        var meta = '';
        if (visible('.evd-result')) {
          meta = local('Recording', '录像') + ' · evd-' + key + '.mp4';
        } else if (display && display.E && display.E.evidence) meta = display.E.evidence();
        var text = [local('Event display', '事例显示') + ' · ' + key + ' · R11', source, meta, hud, detail].filter(Boolean).join('\n');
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
    if (!e.key || e.key.startsWith('g4c.w11.v1.') || e.key === 'g4c.w12.plan.v1') refreshEvidence();
    if (!e.key || e.key.startsWith('g4c.notebook.') || e.key.startsWith('g4c.done.w')) {
      restore();
      window.dispatchEvent(new CustomEvent('g4c:steps'));
    }
  });
  function reopen() { refreshEvidence(); restore(); }
  window.addEventListener('g4c:lang', reopen);
  window.addEventListener('pageshow', reopen);
  reopen();
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', connect);
  else connect();
})();
