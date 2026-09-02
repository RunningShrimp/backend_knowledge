/* review.js — 复习中心页逻辑（三 Tab）
   - 今日复习：SM-2 到期队列（去复习 → 内容页 #quiz），空态引导 + 未来 7 天预告
   - 错题本：题干 / 我的答案 vs 正确答案 / 去重做（重做答对由 quiz.js 自动移除）
   - 学习统计：总作答 / 正确率 / 各域正确率条形 / 近 30 天活跃格子 / 已学级别分布 */
(function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dateStr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

  var panels = {};

  /* ---------- Tab 1：今日复习 ---------- */

  function renderDue() {
    var data = window.KB_DATA;
    var box = panels.due;
    var allIds = Object.keys(data.flat);
    var dueIds = window.KBSrs.dueList(allIds);
    var html = [];

    if (!dueIds.length) {
      html.push('<div class="rv-empty"><h3>今天没有到期复习 🎉</h3>');
      html.push('<p>完成一篇知识点例题后，SM-2 会自动安排复习时间。</p>');
      html.push('<p><a class="btn btn-primary" href="path.html">去学习路径挑一篇</a></p></div>');
      html.push('<h3>未来 7 天预告</h3>');
      var up = window.KBSrs.upcoming(allIds, 7);
      var rows = [];
      up.forEach(function (u) {
        var total = allIds.length || 1;
        rows.push('<div class="upcoming-row"><span class="upcoming-date">' + u.date + '</span>' +
          '<span class="upcoming-bar"><i style="width:' + Math.min(100, Math.round((u.ids.length / Math.max(1, total / 10)) * 100)) + '%"></i></span>' +
          '<span>' + u.ids.length + ' 个待复习</span></div>');
      });
      html.push('<div class="card">' + rows.join('') + '</div>');
    } else {
      html.push('<h3>今日到期 ' + dueIds.length + ' 个</h3><div class="rv-list">');
      dueIds.forEach(function (id) {
        var p = data.flat[id];
        var st = window.KBStore.getPointState(id);
        var dueDate = st && st.srs && st.srs.due ? new Date(st.srs.due) : null;
        html.push('<div class="rv-item due-soon">' +
          '<div class="rv-main"><div class="rv-title">' + esc(p.title) + '</div>' +
          '<div class="rv-meta">' + esc(p.moduleName) + ' · ' + esc(p.level) + ' · 到期 ' + (dueDate ? dateStr(dueDate) : '—') + '</div></div>' +
          '<a class="btn btn-primary btn-sm" href="' + p.href + '#quiz">去复习</a></div>');
      });
      html.push('</div>');
    }
    box.innerHTML = html.join('');
  }

  /* ---------- Tab 2：错题本 ---------- */

  var TYPE_LABEL = { single: '单选', multi: '多选', judge: '判断', sort: '排序', scenario: '场景', code: '编程', design: '设计', reading: '阅读' };

  function renderWrong() {
    var data = window.KB_DATA;
    var box = panels.wrong;
    var list = window.KBStore.stats().wrongbook;
    if (!list.length) {
      box.innerHTML = '<div class="rv-empty"><h3>错题本是空的 🎉</h3><p>答错的例题会自动收进来，重做答对后自动移除。</p></div>';
      return;
    }
    var html = ['<h3>共 ' + list.length + ' 道错题</h3><div class="rv-list">'];
    list.forEach(function (w) {
      var p = data.flat[w.pointId];
      var href = (p && p.href) || (w.href || 'index.html');
      html.push('<div class="rv-item"><div class="rv-main">' +
        '<div class="rv-title">' + esc(w.pointTitle || (p && p.title) || w.pointId) + ' <span class="q-type">' + (TYPE_LABEL[w.type] || esc(w.type || '')) + '</span></div>' +
        '<div class="rv-question">' + esc(w.question) + '</div>' +
        '<div class="rv-answers">你的答案：<span class="my-wrong">' + esc(w.myAnswer) + '</span><br>正确答案：<span class="correct">' + esc(w.correctText) + '</span></div>' +
        '</div><a class="btn btn-primary btn-sm" href="' + href + '#quiz">去重做</a></div>');
    });
    html.push('</div>');
    box.innerHTML = html.join('');
  }

  /* ---------- Tab 3：学习统计 ---------- */

  function renderStats() {
    var data = window.KB_DATA;
    var box = panels.stats;
    var snap = window.KBStore.stats();
    var html = ['<div class="stats-grid">'];

    // 总作答与正确率
    html.push('<div class="stat-block"><h3>总作答</h3><div class="big-num">' + snap.attemptsTotal + '<small> 次</small></div>' +
      '<p class="muted">正确率 ' + snap.accuracy + '%（答对 ' + snap.attemptsCorrect + ' 次）</p></div>');

    // 已学级别分布
    var lvCount = { L1: 0, L2: 0, L3: 0 };
    var lvTotal = { L1: 0, L2: 0, L3: 0 };
    Object.keys(data.flat).forEach(function (id) {
      var p = data.flat[id];
      lvTotal[p.level] = (lvTotal[p.level] || 0) + 1;
      if (window.KBStore.isLearned(id)) lvCount[p.level]++;
    });
    html.push('<div class="stat-block"><h3>已学级别分布</h3>');
    ['L1', 'L2', 'L3'].forEach(function (lv) {
      html.push('<div class="level-dist-row"><span class="badge level-' + lv + '">' + lv + '</span>' +
        '<div class="acc-bar"><i style="width:' + (lvTotal[lv] ? Math.round((lvCount[lv] / lvTotal[lv]) * 100) : 0) + '%"></i></div>' +
        '<span class="acc-val">' + lvCount[lv] + '/' + lvTotal[lv] + '</span></div>');
    });
    html.push('</div>');

    // 各域正确率
    var modAgg = {};
    data.modules.forEach(function (m) { modAgg[m.id] = { name: m.name, color: m.color, total: 0, correct: 0 }; });
    Object.keys(snap.points).forEach(function (id) {
      var st = snap.points[id];
      var p = data.flat[id];
      if (!p || !modAgg[p.moduleId]) return;
      modAgg[p.moduleId].total += st.answered || 0;
      modAgg[p.moduleId].correct += st.correct || 0;
    });
    html.push('<div class="stat-block"><h3>各域正确率</h3>');
    data.modules.forEach(function (m) {
      var a = modAgg[m.id];
      var pct = a.total ? Math.round((a.correct / a.total) * 100) : 0;
      html.push('<div class="acc-row"><span class="acc-name">' + esc(a.name) + '</span>' +
        '<div class="acc-bar"><i style="width:' + pct + '%;background:' + a.color + '"></i></div>' +
        '<span class="acc-val">' + (a.total ? pct + '%' : '—') + '</span></div>');
    });
    html.push('</div></div>');

    // 近 30 天活跃
    var cells = [];
    var today = new Date();
    var counts = snap.activity;
    var max = 1;
    for (var i = 29; i >= 0; i--) {
      var d = new Date(today.getTime() - i * 86400000);
      var key = dateStr(d);
      var c = counts[key] || 0;
      if (c > max) max = c;
      cells.push({ key: key, c: c });
    }
    html.push('<div class="stat-block" style="margin-top:14px"><h3>近 30 天作答活跃</h3><div class="activity-grid">');
    cells.forEach(function (cell) {
      var lvl = cell.c === 0 ? '' : cell.c <= max / 4 ? 'l1' : cell.c <= max / 2 ? 'l2' : cell.c <= (max * 3) / 4 ? 'l3' : 'l4';
      html.push('<div class="activity-cell ' + lvl + '" title="' + cell.key + '：' + cell.c + ' 次作答"></div>');
    });
    html.push('</div><p class="muted">最近作答：' + (snap.attemptsTotal ? '共 ' + snap.attemptsTotal + ' 次作答' : '还没有作答记录') + '</p></div>');

    box.innerHTML = html.join('');
  }

  /* ---------- Tab 切换 ---------- */

  function showTab(name) {
    ['due', 'wrong', 'stats'].forEach(function (n) {
      panels[n].hidden = n !== name;
      var btn = document.getElementById('tab-btn-' + n);
      if (btn) {
        btn.classList.toggle('active', n === name);
        btn.setAttribute('aria-selected', n === name ? 'true' : 'false');
      }
    });
    if (name === 'due') renderDue();
    if (name === 'wrong') renderWrong();
    if (name === 'stats') renderStats();
  }

  function init() {
    if (!window.KB_DATA) return;
    panels = {
      due: document.getElementById('tab-due'),
      wrong: document.getElementById('tab-wrong'),
      stats: document.getElementById('tab-stats'),
    };
    ['due', 'wrong', 'stats'].forEach(function (n) {
      var btn = document.getElementById('tab-btn-' + n);
      if (btn) btn.addEventListener('click', function () { showTab(n); });
    });

    document.addEventListener('kb:change', function () {
      // 回到本页或答题后数据变化时刷新当前 Tab
      if (!panels.due.hidden) renderDue();
      if (!panels.wrong.hidden) renderWrong();
      if (!panels.stats.hidden) renderStats();
    });

    showTab('due');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
