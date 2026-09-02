/* design.js — design 题自评渲染
   rubric 复选清单 + 进度；提交自评 → 得分 n/N；
   ≥80% → quality 5，≥60% → 4，≥40% → 3，否则 2；展示 reference 与 svg（折叠）。
   对外 API：KBDesign.render(el, q, ctx) —— ctx.onJudge(pass, quality) */
(function () {
  'use strict';

  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function safeSvg(svg) {
    return String(svg || '').replace(/<script[\s\S]*?<\/script\s*>/gi, '');
  }

  function render(root, q, ctx) {
    root.innerHTML = '';
    var rubric = Array.isArray(q.rubric) ? q.rubric : [];
    var n = rubric.length || 1;

    if (q.background) {
      root.appendChild(el('div', 'scenario-box', esc(q.background)));
    }

    var progress = el('div', 'code-status', '已自查 0 / ' + rubric.length + ' 条');
    var list = el('ul', 'rubric-list');
    var boxes = [];
    rubric.forEach(function (r, i) {
      var li = el('li');
      var label = el('label');
      var input = document.createElement('input');
      input.type = 'checkbox';
      input.addEventListener('change', function () {
        label.className = input.checked ? 'checked' : '';
        var count = boxes.filter(function (b) { return b.checked; }).length;
        progress.textContent = '已自查 ' + count + ' / ' + rubric.length + ' 条';
      });
      boxes.push(input);
      var span = el('span', null, esc(r));
      label.appendChild(input);
      label.appendChild(span);
      li.appendChild(label);
      list.appendChild(li);
    });

    var submit = el('button', 'btn btn-primary', '提交自评');
    var scoreLine = el('div', 'design-score');

    var actions = el('div', 'q-actions');
    actions.appendChild(progress);
    actions.appendChild(submit);

    var refBlock = el('details', 'ref-block');
    var refInner = '<summary>查看参考方案</summary><pre class="ref-pre"><code>' + esc(q.reference || '') + '</code></pre>';
    if (q.svg) {
      refInner += '<div class="design-svg">' + safeSvg(q.svg) + '</div>';
    }
    refBlock.innerHTML = refInner;

    root.appendChild(list);
    root.appendChild(actions);
    root.appendChild(scoreLine);
    root.appendChild(refBlock);

    submit.addEventListener('click', function () {
      var count = boxes.filter(function (b) { return b.checked; }).length;
      var pct = Math.round((count / n) * 100);
      var quality;
      if (pct >= 80) quality = 5;
      else if (pct >= 60) quality = 4;
      else if (pct >= 40) quality = 3;
      else quality = 2;
      scoreLine.textContent = '自评得分：' + count + ' / ' + rubric.length + '（' + pct + '%，质量分 ' + quality + '）';
      refBlock.open = true;
      submit.disabled = true;
      if (ctx.onJudge) ctx.onJudge(pct >= 60, quality, { count: count, total: rubric.length });
    });
  }

  window.KBDesign = { render: render };
})();
