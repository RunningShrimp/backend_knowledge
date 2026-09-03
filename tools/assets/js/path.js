/* path.js — 学习路径页逻辑
   勾选切换知识点「已学」状态；顶部总时长与完成进度实时刷新；
   各模块计数与状态圆点随 kb:change 刷新；
   「只看 2026 热点」筛选仅控制显隐，不影响进度/勾选统计 */
(function () {
  'use strict';

  /* 热点筛选：body.hot-only 由 CSS 隐藏非热点条目；
     空 path-group / path-mod 由这里收起，避免留下空标题 */
  function applyHotFilter() {
    var cb = document.getElementById('path-hot-only');
    if (!cb) return;
    var on = cb.checked;
    document.body.classList.toggle('hot-only', on);
    document.querySelectorAll('.path-group').forEach(function (g) {
      g.hidden = on && !g.querySelector('.path-item[data-hot="1"]');
    });
    document.querySelectorAll('.path-mod').forEach(function (m) {
      m.hidden = on && !m.querySelector('.path-item[data-hot="1"]');
    });
  }

  function refresh() {
    var data = window.KB_DATA;
    if (!data) return;

    // 恢复勾选态 + 圆点
    document.querySelectorAll('[data-learn-toggle]').forEach(function (input) {
      var id = input.getAttribute('data-learn-toggle');
      input.checked = window.KBStore.isLearned(id);
    });
    document.querySelectorAll('.lv-dot[data-point]').forEach(function (d) {
      var id = d.getAttribute('data-point');
      var st = window.KBStore.getPointState(id);
      var due = st && st.learned && window.KBSrs.isDue(id);
      d.className = 'lv-dot' + (st && st.learned ? (due ? ' is-due' : ' is-learned') : '');
    });

    // 模块计数
    var modLearned = {}, modTotal = {};
    data.modules.forEach(function (m) { modLearned[m.id] = 0; modTotal[m.id] = 0; });
    Object.keys(data.flat).forEach(function (id) {
      var p = data.flat[id];
      if (!(p.moduleId in modTotal)) { modTotal[p.moduleId] = 0; modLearned[p.moduleId] = 0; }
      modTotal[p.moduleId]++;
      if (window.KBStore.isLearned(id)) modLearned[p.moduleId]++;
    });
    document.querySelectorAll('[data-mod-count]').forEach(function (c) {
      var mid = c.getAttribute('data-mod-count');
      c.textContent = (modLearned[mid] || 0) + '/' + (modTotal[mid] || 0);
    });

    // 顶部进度（统计全部模块）
    var totalMin = 0, doneMin = 0, done = 0, total = 0;
    document.querySelectorAll('.path-item').forEach(function (li) {
      var id = li.getAttribute('data-point');
      var min = parseInt(li.getAttribute('data-minutes') || '0', 10);
      totalMin += min;
      total++;
      if (window.KBStore.isLearned(id)) { done++; doneMin += min; }
    });
    var doneEl = document.getElementById('path-done');
    if (doneEl) doneEl.textContent = done;
    var doneMinEl = document.getElementById('path-done-min');
    if (doneMinEl) doneMinEl.textContent = doneMin;
    var totalEl = document.getElementById('path-total-min');
    if (totalEl) totalEl.textContent = totalMin;
    var bar = document.getElementById('path-bar');
    var label = document.getElementById('path-bar-label');
    var pct = total ? Math.round((done / total) * 100) : 0;
    if (bar) bar.style.width = pct + '%';
    if (label) label.textContent = pct + '%（' + done + '/' + total + ' 点）';
  }

  function bind() {
    document.querySelectorAll('[data-learn-toggle]').forEach(function (input) {
      input.addEventListener('change', function () {
        window.KBStore.setLearned(input.getAttribute('data-learn-toggle'), input.checked);
      });
    });
    var hotOnly = document.getElementById('path-hot-only');
    if (hotOnly) hotOnly.addEventListener('change', applyHotFilter);
    document.addEventListener('kb:change', function () {
      applyHotFilter();
      refresh();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { bind(); applyHotFilter(); refresh(); });
  } else {
    bind(); applyHotFilter(); refresh();
  }
})();
