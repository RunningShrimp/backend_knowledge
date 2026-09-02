/* quiz.js — 例题渲染与判题（页面级，读取 window.KB_QUIZ / window.KB_PAGE）
   - single/multi：选项卡单选/多选，提交后锁定并展开逐选项解析（正确绿/错选红），[重新作答] 重置
   - judge：对/错大按钮；sort：点击按序组卷 + 上下移微调；scenario：场景框 + 单选
   - code：委托 KBSandbox；design：委托 KBDesign；reading：查看注解后标记完成
   - per-question 进度 x/y；全部作答后出总结并调 srs.onPointCompleted + store.markLearned
   - 单题答错写 wrongbook、重做答对自动移除；顶部锚点 id="quiz" */
(function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  var TYPE_LABEL = {
    single: '单选', multi: '多选', judge: '判断', sort: '排序',
    scenario: '场景题', code: '编程题', design: '设计题', reading: '代码阅读',
  };

  var quiz = [];
  var pointId = '';
  var pointTitle = '';
  var pageHref = '';
  var results = [];       // i -> {judged, pass, myAnswer, correctText, restored?}
  var restorers = [];     // i -> 恢复函数（各渲染器返回）
  var allDoneFired = false;

  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  function cardOf(node) { return node.closest ? node.closest('.q-item') : null; }
  function setCardState(node, state) {
    var card = cardOf(node);
    if (card) card.classList.add(state);
  }

  /* ---------- 判分记录 ---------- */

  function judgeQuestion(i, pass, myAnswer, correctText, detail) {
    var r = results[i];
    r.judged = true;
    r.pass = !!pass;
    r.myAnswer = myAnswer;
    r.correctText = correctText;
    var qKey = pointId + '#' + i;
    window.KBStore.recordAnswer(qKey, pass, { pointId: pointId, restore: detail || null });
    if (pass) {
      window.KBStore.removeWrongbook(qKey);
    } else {
      window.KBStore.upsertWrongbook({
        qKey: qKey,
        pointId: pointId,
        pointTitle: pointTitle,
        href: pageHref,
        type: quiz[i].type,
        question: quiz[i].question || '',
        myAnswer: myAnswer || '（未作答）',
        correctText: correctText || '',
      });
    }
    updateProgress();
  }

  function unjudge(i) {
    results[i].judged = false;
    results[i].pass = null;
    allDoneFired = false;
    var old = document.getElementById('quiz-summary');
    if (old) old.remove();
    updateProgress();
  }

  function judgedCount() {
    var n = 0;
    for (var i = 0; i < results.length; i++) if (results[i].judged) n++;
    return n;
  }

  function updateProgress() {
    var p = document.getElementById('quiz-progress');
    if (p) p.textContent = '已作答 ' + judgedCount() + ' / ' + quiz.length;
    checkSummary();
  }

  function checkSummary() {
    if (allDoneFired || judgedCount() < quiz.length) return;
    allDoneFired = true;
    var correct = 0;
    for (var i = 0; i < results.length; i++) if (results[i].pass) correct++;
    var acc = Math.round((correct / quiz.length) * 100);
    var quality = window.KBSrs.accuracyToQuality(acc);
    window.KBSrs.onPointCompleted(pointId, quality);
    window.KBStore.markLearned(pointId);
    var box = el('div', 'quiz-summary');
    box.id = 'quiz-summary';
    box.innerHTML = '本篇例题完成：正确 <b>' + correct + ' / ' + quiz.length + '</b>（正确率 ' + acc + '%）<br>' +
      '已计入学习进度并标记「已学」，SM-2 已按质量分 ' + quality + ' 安排下次复习时间。';
    var root = document.getElementById('quiz-root');
    if (root) root.appendChild(box);
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  /* ---------- 选择类：single / multi / scenario ---------- */

  function renderChoice(root, q, i) {
    var multi = q.type === 'multi';
    var body = el('div', 'q-body');
    if (q.type === 'scenario' && q.scenario) {
      body.appendChild(el('div', 'scenario-box', esc(q.scenario)));
    }
    var opts = el('div', 'q-options');
    var inputs = [];
    (q.options || []).forEach(function (opt, oi) {
      var label = el('label', 'q-option');
      var input = document.createElement('input');
      input.type = multi ? 'checkbox' : 'radio';
      input.name = 'q' + i;
      input.value = String(oi);
      inputs.push(input);
      label.appendChild(input);
      label.appendChild(el('span', null, esc(opt)));
      opts.appendChild(label);
    });
    body.appendChild(opts);
    root.appendChild(body);

    var actions = el('div', 'q-actions');
    var submitBtn = el('button', 'btn btn-primary', '提交');
    var redoBtn = el('button', 'btn', '重新作答');
    redoBtn.style.display = 'none';
    actions.appendChild(submitBtn);
    actions.appendChild(redoBtn);
    root.appendChild(actions);

    var explainBox = el('div', 'q-explain');
    explainBox.style.display = 'none';

    function chosen() {
      var arr = [];
      inputs.forEach(function (inp, oi) { if (inp.checked) arr.push(oi); });
      return arr;
    }

    function correctSetOf() { return multi ? q.answer : [q.answer]; }

    /* 锁定并展开逐选项解析（提交与恢复共用） */
    function markLocked(pickedArr, pass) {
      var correctSet = correctSetOf();
      root.classList.add('q-locked');
      setCardState(root, 'q-locked');
      setCardState(root, pass ? 'q-correct' : 'q-wrong');
      inputs.forEach(function (inp, oi) {
        var label = inp.closest('.q-option');
        var isRight = correctSet.indexOf(oi) >= 0;
        var pickedThis = pickedArr.indexOf(oi) >= 0;
        var mark = '';
        if (isRight) { label.classList.add('opt-right'); mark = '<span class="opt-mark">✔ 正确答案</span>'; }
        if (pickedThis && !isRight) { label.classList.add('opt-wrong'); mark = '<span class="opt-mark">✘ 你的错选</span>'; }
        if (mark) label.insertAdjacentHTML('beforeend', mark);
        inp.disabled = true;
      });
      explainBox.style.display = '';
      explainBox.textContent = q.explain || '';
      root.insertBefore(explainBox, actions);
      submitBtn.style.display = 'none';
      redoBtn.style.display = '';
    }

    submitBtn.addEventListener('click', function () {
      var picked = chosen();
      if (!picked.length) return;
      var correctSet = correctSetOf();
      var pass = picked.length === correctSet.length && correctSet.every(function (x) { return picked.indexOf(x) >= 0; });

      markLocked(picked, pass);

      var myAnswer = picked.map(function (oi) { return q.options[oi]; }).join('；');
      var correctText = correctSet.map(function (oi) { return q.options[oi]; }).join('；');
      judgeQuestion(i, pass, myAnswer, correctText, { picked: picked });
    });

    /* 刷新后恢复已判题状态（不重复计数） */
    function restore(att) {
      var pickedArr = att && att.restore && Array.isArray(att.restore.picked)
        ? att.restore.picked.filter(function (oi) { return oi >= 0 && oi < inputs.length; })
        : [];
      pickedArr.forEach(function (oi) { inputs[oi].checked = true; });
      var correctSet = correctSetOf();
      var pass = pickedArr.length > 0
        ? (pickedArr.length === correctSet.length && correctSet.every(function (x) { return pickedArr.indexOf(x) >= 0; }))
        : !!att.correct;
      markLocked(pickedArr, pass);
    }

    redoBtn.addEventListener('click', function () {
      unjudge(i);
      root.classList.remove('q-locked');
      var card = cardOf(root);
      if (card) card.classList.remove('q-correct', 'q-wrong');
      inputs.forEach(function (inp) {
        inp.disabled = false;
        inp.checked = false;
        var label = inp.closest('.q-option');
        label.classList.remove('opt-right', 'opt-wrong');
        var mark = label.querySelector('.opt-mark');
        if (mark) mark.remove();
      });
      explainBox.style.display = 'none';
      redoBtn.style.display = 'none';
      submitBtn.style.display = '';
    });

    return restore;

  }

  /* ---------- 判断题 ---------- */

  function renderJudge(root, q, i) {
    var body = el('div', 'q-body');
    var btns = el('div', 'q-judge-btns');
    var trueBtn = el('button', 'btn btn-true', '对');
    var falseBtn = el('button', 'btn btn-false', '错');
    btns.appendChild(trueBtn);
    btns.appendChild(falseBtn);
    body.appendChild(btns);
    root.appendChild(body);

    var explainBox = el('div', 'q-explain');
    explainBox.style.display = 'none';
    var redoBtn = el('button', 'btn', '重新作答');
    redoBtn.style.display = 'none';
    var actions = el('div', 'q-actions');
    actions.appendChild(redoBtn);
    root.appendChild(actions);

    function applyState(val, pass) {
      var rightBtn = q.answer ? trueBtn : falseBtn;
      var myBtn = val ? trueBtn : falseBtn;
      myBtn.classList.add('sel');
      rightBtn.classList.add('opt-right');
      if (!pass) myBtn.classList.add('opt-wrong');
      trueBtn.disabled = true;
      falseBtn.disabled = true;
      setCardState(root, pass ? 'q-correct' : 'q-wrong');
      explainBox.style.display = '';
      explainBox.textContent = (q.explain || '') ;
      root.insertBefore(explainBox, actions);
      redoBtn.style.display = '';
    }

    function answer(val) {
      var pass = val === q.answer;
      applyState(val, pass);
      judgeQuestion(i, pass, val ? '对' : '错', q.answer ? '对' : '错', { val: val });
    }

    trueBtn.addEventListener('click', function () { answer(true); });
    falseBtn.addEventListener('click', function () { answer(false); });

    /* 刷新后恢复已判题状态（不重复计数） */
    function restore(att) {
      var val = att && att.restore && typeof att.restore.val === 'boolean' ? att.restore.val : null;
      if (val === null) {
        // 无恢复细节：仅锁定并展示结论
        (q.answer ? trueBtn : falseBtn).classList.add('opt-right');
        trueBtn.disabled = true;
        falseBtn.disabled = true;
        explainBox.style.display = '';
        explainBox.textContent = q.explain || '';
        root.insertBefore(explainBox, actions);
        redoBtn.style.display = '';
        setCardState(root, att.correct ? 'q-correct' : 'q-wrong');
        return;
      }
      applyState(val, val === q.answer);
    }

    redoBtn.addEventListener('click', function () {
      unjudge(i);
      [trueBtn, falseBtn].forEach(function (b) { b.disabled = false; b.classList.remove('sel', 'opt-right', 'opt-wrong'); });
      explainBox.style.display = 'none';
      redoBtn.style.display = 'none';
    });
    return restore;
  }

  /* ---------- 排序题 ---------- */

  function renderSort(root, q, i) {
    var answer = q.answer || [];
    var body = el('div', 'q-body');
    body.appendChild(el('div', 'sort-zone-title', '点击下方条目，按正确顺序加入答案序列：'));
    var pool = el('div', 'sort-pool');
    var zone = el('div', 'sort-answer');
    body.appendChild(pool);
    body.appendChild(el('div', 'sort-zone-title', '我的答案序列（↑↓ 微调，点条目移回）：'));
    body.appendChild(zone);
    root.appendChild(body);

    var picked = []; // 选项下标序列
    var submitBtn = el('button', 'btn btn-primary', '提交');
    var redoBtn = el('button', 'btn', '重新作答');
    redoBtn.style.display = 'none';
    var actions = el('div', 'q-actions');
    actions.appendChild(submitBtn);
    actions.appendChild(redoBtn);
    root.appendChild(actions);
    var explainBox = el('div', 'q-explain');
    explainBox.style.display = 'none';

    function draw() {
      pool.innerHTML = '';
      zone.innerHTML = '';
      (q.options || []).forEach(function (opt, oi) {
        if (picked.indexOf(oi) >= 0) return;
        var item = el('div', 'sort-item', esc(opt));
        item.addEventListener('click', function () { picked.push(oi); draw(); });
        pool.appendChild(item);
      });
      picked.forEach(function (oi, pos) {
        var item = el('div', 'sort-item');
        item.innerHTML = '<span class="sort-idx">' + (pos + 1) + '.</span><span>' + esc(q.options[oi]) + '</span>';
        var ops = el('span', 'sort-ops');
        var up = el('button', null, '↑');
        var down = el('button', null, '↓');
        var back = el('button', null, '✕');
        up.disabled = pos === 0;
        down.disabled = pos === picked.length - 1;
        up.addEventListener('click', function (e) {
          e.stopPropagation();
          var t = picked[pos - 1]; picked[pos - 1] = picked[pos]; picked[pos] = t; draw();
        });
        down.addEventListener('click', function (e) {
          e.stopPropagation();
          var t = picked[pos + 1]; picked[pos + 1] = picked[pos]; picked[pos] = t; draw();
        });
        back.addEventListener('click', function (e) {
          e.stopPropagation();
          picked.splice(pos, 1); draw();
        });
        ops.appendChild(up); ops.appendChild(down); ops.appendChild(back);
        item.appendChild(ops);
        zone.appendChild(item);
      });
      submitBtn.disabled = picked.length !== (q.options || []).length;
    }

    /* 锁定并逐位标注（提交与恢复共用） */
    function lockMarks(pass) {
      pool.style.pointerEvents = 'none';
      zone.style.pointerEvents = 'none';
      root.classList.add('q-locked');
      setCardState(root, pass ? 'q-correct' : 'q-wrong');
      // 在答案序列上标注正确位置
      picked.forEach(function (oi, pos) {
        var item = zone.children[pos];
        if (!item) return;
        var ok = answer[pos] === oi;
        item.classList.add(ok ? 'opt-right' : 'opt-wrong');
        if (!ok) {
          var right = el('span', 'opt-mark', '✔ 应为：' + esc(q.options[answer[pos]]));
          item.appendChild(right);
        }
      });
      explainBox.style.display = '';
      explainBox.textContent = q.explain || '';
      root.insertBefore(explainBox, actions);
      submitBtn.style.display = 'none';
      redoBtn.style.display = '';
    }

    submitBtn.addEventListener('click', function () {
      var pass = picked.length === answer.length && picked.every(function (v, idx2) { return v === answer[idx2]; });
      lockMarks(pass);
      judgeQuestion(i, pass,
        picked.map(function (oi) { return q.options[oi]; }).join(' → '),
        answer.map(function (oi) { return q.options[oi]; }).join(' → '),
        { picked: picked.slice() });
    });

    /* 刷新后恢复已判题状态（不重复计数） */
    function restore(att) {
      picked = att && att.restore && Array.isArray(att.restore.picked)
        ? att.restore.picked.filter(function (oi) { return oi >= 0 && oi < (q.options || []).length; })
        : [];
      draw();
      var pass = picked.length === answer.length
        ? picked.every(function (v, idx2) { return v === answer[idx2]; })
        : !!att.correct;
      lockMarks(pass);
    }

    redoBtn.addEventListener('click', function () {
      unjudge(i);
      picked = [];
      pool.style.pointerEvents = '';
      zone.style.pointerEvents = '';
      root.classList.remove('q-locked');
      var card = cardOf(root);
      if (card) card.classList.remove('q-correct', 'q-wrong');
      explainBox.style.display = 'none';
      redoBtn.style.display = 'none';
      submitBtn.style.display = '';
      draw();
    });

    draw();
    return restore;
  }

  /* ---------- 编程题 ---------- */

  function renderCode(root, q, i) {
    var holder = el('div', 'code-holder');
    root.appendChild(holder);
    window.KBSandbox.render(holder, q, {
      onJudge: function (pass, detail) {
        judgeQuestion(i, pass,
          detail && detail.error ? '运行出错' : '通过 ' + ((detail && detail.passCount) || 0) + ' / ' + ((detail && detail.total) || (q.tests || []).length) + ' 组测试',
          '全部 ' + (q.tests || []).length + ' 组测试通过',
          detail || {});
        var card = cardOf(root);
        if (card) card.classList.remove('q-correct', 'q-wrong');
        setCardState(root, pass ? 'q-correct' : 'q-wrong');
      },
    });

    /* 刷新后恢复上次判题状态（测试逐组 ✔/✘，可修改后重新运行） */
    function restore(att) {
      var d = att && att.restore ? att.restore : {};
      var pass = !!att.correct;
      var total = d.total || (q.tests || []).length;
      var passCount = d.passCount || 0;
      var statusEl = holder.querySelector('.code-status');
      var list = holder.querySelector('.test-list');
      if (list) {
        list.innerHTML = '';
        (q.tests || []).forEach(function (t, ti) {
          var p = d.results ? (d.results[ti] ? !!d.results[ti].pass : false) : ti < passCount;
          var li = el('li');
          li.innerHTML = (p ? '<span class="t-pass">✔ 通过</span>' : '<span class="t-fail">✘ 失败</span>') +
            '<span class="t-name">' + esc(t.name || ('测试 ' + (ti + 1))) + '</span>' +
            '<span class="t-detail">输入 ' + esc(JSON.stringify(t.input)) + '</span>';
          list.appendChild(li);
        });
      }
      if (statusEl) {
        statusEl.className = 'code-status ' + (pass ? 'ok' : 'bad');
        statusEl.textContent = d.error
          ? '上次判题：运行出错（' + d.error + '），可修改后重新运行'
          : (pass ? '上次判题：全部 ' + total + ' 组测试通过 🎉'
                  : '上次判题：通过 ' + passCount + ' / ' + total + ' 组测试，可修改后重新运行');
      }
      var card = cardOf(root);
      if (card) card.classList.add(pass ? 'q-correct' : 'q-wrong');
    }
    return restore;
  }

  /* ---------- 阅读题 ---------- */

  function renderReading(root, q, i) {
    var body = el('div', 'q-body');
    body.appendChild(el('pre', 'reading-code', '<code>' + esc(q.code || '') + '</code>'));
    var refBlock = el('details', 'ref-block');
    refBlock.innerHTML = '<summary>查看逐行注解</summary><div class="annotation-box">' + esc(q.annotation || '') + '</div>';
    body.appendChild(refBlock);
    root.appendChild(body);

    var doneBtn = el('button', 'btn btn-primary', '我已读懂，标记完成');
    var actions = el('div', 'q-actions');
    actions.appendChild(doneBtn);
    root.appendChild(actions);

    doneBtn.addEventListener('click', function () {
      doneBtn.disabled = true;
      doneBtn.textContent = '已完成 ✔';
      setCardState(root, 'q-correct');
      judgeQuestion(i, true, '已阅读注解', '—', {});
    });

    /* 刷新后恢复已完成状态 */
    return function restore(att) {
      doneBtn.disabled = true;
      doneBtn.textContent = '已完成 ✔';
      setCardState(root, att.correct ? 'q-correct' : 'q-wrong');
    };
  }

  /* ---------- 设计题 ---------- */

  function renderDesign(root, q, i) {
    var holder = el('div', 'design-holder');
    root.appendChild(holder);
    window.KBDesign.render(holder, q, {
      onJudge: function (pass, quality, detail) {
        judgeQuestion(i, pass, '自评 ' + quality + ' 分（满分 5）', '—', detail || {});
      },
    });

    /* 刷新后恢复已提交的自评状态 */
    return function restore(att) {
      var d = att && att.restore ? att.restore : {};
      var total = d.total || (q.rubric || []).length;
      var count = typeof d.count === 'number' ? d.count : (att.correct ? total : 0);
      var boxes = holder.querySelectorAll('.rubric-list input');
      boxes.forEach(function (input, k) {
        input.disabled = true;
        if (k < count) {
          input.checked = true;
          var label = input.closest('label');
          if (label) label.classList.add('checked');
        }
      });
      var progress = holder.querySelector('.code-status');
      if (progress) progress.textContent = '已自查 ' + Math.min(count, total) + ' / ' + total + ' 条';
      var score = holder.querySelector('.design-score');
      if (score) score.textContent = '上次自评得分：' + Math.min(count, total) + ' / ' + total;
      var submit = holder.querySelector('.q-actions .btn-primary');
      if (submit) submit.disabled = true;
      var ref = holder.querySelector('details.ref-block');
      if (ref) ref.open = true;
      setCardState(root, att.correct ? 'q-correct' : 'q-wrong');
    };
  }

  var RENDERERS = {
    single: renderChoice,
    multi: renderChoice,
    scenario: renderChoice,
    judge: renderJudge,
    sort: renderSort,
    code: renderCode,
    reading: renderReading,
    design: renderDesign,
  };

  /* ---------- 启动 ---------- */

  function init() {
    var root = document.getElementById('quiz-root');
    quiz = window.KB_QUIZ || [];
    var page = window.KB_PAGE || {};
    pointId = page.id || '';
    pointTitle = page.title || pointId;
    pageHref = (window.location.pathname.split('/').pop()) || (pointId + '.html');

    if (!root) return;
    if (!quiz.length || !pointId) {
      root.innerHTML = '<p class="muted">本篇暂无例题。</p>';
      var prog = document.getElementById('quiz-progress');
      if (prog) prog.textContent = '';
      return;
    }

    results = quiz.map(function () { return { judged: false, pass: null }; });
    restorers = [];
    allDoneFired = false;

    quiz.forEach(function (q, i) {
      var card = el('div', 'q-item');
      var head = el('div', 'q-head');
      head.appendChild(el('span', 'q-no', '第 ' + (i + 1) + ' 题'));
      head.appendChild(el('span', 'q-type', TYPE_LABEL[q.type] || q.type));
      card.appendChild(head);
      card.appendChild(el('div', 'q-question', esc(q.question || '')));
      var bodyRoot = el('div');
      card.appendChild(bodyRoot);
      var fn = (RENDERERS[q.type] || renderChoice)(bodyRoot, q, i);
      restorers.push(typeof fn === 'function' ? fn : null);
      root.appendChild(card);
    });

    // 恢复历史作答：读 store.attempts，将已答题目还原为已判题态（不重复计数、不重复写错题本）
    quiz.forEach(function (q, i) {
      var att = window.KBStore.getAttempt(pointId + '#' + i);
      if (!att) return;
      results[i] = { judged: true, pass: !!att.correct, myAnswer: '', correctText: '', restored: true };
      if (restorers[i]) restorers[i](att);
    });

    // 若整页历史作答已全部完成，视为总结已出过：刷新不再重复触发 SM-2 调度
    allDoneFired = judgedCount() === quiz.length;

    updateProgress();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
