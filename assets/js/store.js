/* store.js — localStorage 学习状态封装（key: kb.v1）
   数据：attempts{qKey:{correct,best,ts}} / points{id:{answered,correct,learned,srs}} /
         wrongbook[]（上限 200） / activity{date:count}
   对外 API：recordAnswer / markLearned / setLearned / updateSrs / upsertWrongbook /
             removeWrongbook / getPointState / isLearned / learnedCount / stats
   每次写入后派发自定义事件 kb:change（document 级） */
(function () {
  'use strict';
  var KEY = 'kb.v1';
  var WRONG_CAP = 200;

  function blank() {
    return { attempts: {}, points: {}, wrongbook: [], activity: {} };
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var s = JSON.parse(raw);
        var base = blank();
        return {
          attempts: s.attempts || base.attempts,
          points: s.points || base.points,
          wrongbook: Array.isArray(s.wrongbook) ? s.wrongbook : base.wrongbook,
          activity: s.activity || base.activity,
        };
      }
    } catch (e) { /* 损坏数据视为空 */ }
    return blank();
  }

  var state = load();

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* 隐私模式等写失败忽略 */ }
    document.dispatchEvent(new CustomEvent('kb:change', { detail: { source: 'store' } }));
    updateBadge();
  }

  function todayStr(d) {
    d = d || new Date();
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function ensurePoint(id) {
    if (!state.points[id]) state.points[id] = { answered: 0, correct: 0, learned: 0, srs: null };
    return state.points[id];
  }

  function recordAnswer(qKey, correct, meta) {
    var prev = state.attempts[qKey];
    state.attempts[qKey] = {
      correct: correct ? 1 : 0,
      best: prev ? (prev.best || (correct ? 1 : 0)) : (correct ? 1 : 0),
      ts: Date.now(),
    };
    // restore：判题现场的恢复数据（选项下标/排序序列/测试结果等），供刷新后还原已判题状态
    if (meta && meta.restore) state.attempts[qKey].restore = meta.restore;
    var t = todayStr();
    state.activity[t] = (state.activity[t] || 0) + 1;
    if (meta && meta.pointId) {
      var p = ensurePoint(meta.pointId);
      p.answered = (p.answered || 0) + 1;
      if (correct) p.correct = (p.correct || 0) + 1;
    }
    save();
  }

  function markLearned(id) { setLearned(id, true); }

  function setLearned(id, on) {
    var p = ensurePoint(id);
    p.learned = on ? 1 : 0;
    save();
  }

  function updateSrs(id, srs) {
    var p = ensurePoint(id);
    p.srs = srs;
    save();
  }

  function upsertWrongbook(entry) {
    if (!entry || !entry.qKey) return;
    var i = -1;
    for (var k = 0; k < state.wrongbook.length; k++) {
      if (state.wrongbook[k].qKey === entry.qKey) { i = k; break; }
    }
    if (i >= 0) {
      var old = state.wrongbook[i];
      var merged = {};
      for (var kk in old) merged[kk] = old[kk];
      for (var k2 in entry) merged[k2] = entry[k2];
      merged.ts = Date.now();
      state.wrongbook[i] = merged;
    } else {
      entry.ts = Date.now();
      state.wrongbook.unshift(entry);
      if (state.wrongbook.length > WRONG_CAP) state.wrongbook.length = WRONG_CAP;
    }
    save();
  }

  function removeWrongbook(qKey) {
    var before = state.wrongbook.length;
    state.wrongbook = state.wrongbook.filter(function (w) { return w.qKey !== qKey; });
    if (state.wrongbook.length !== before) save();
  }

  function getPointState(id) { return state.points[id] || null; }
  function isLearned(id) { var p = state.points[id]; return !!(p && p.learned); }
  function getAttempt(qKey) { return state.attempts[qKey] || null; }

  function learnedCount() {
    var n = 0;
    for (var id in state.points) if (state.points[id].learned) n++;
    return n;
  }

  /* 统计快照：供复习中心/路径页使用 */
  function stats() {
    var attemptsTotal = 0, attemptsCorrect = 0;
    for (var k in state.attempts) {
      attemptsTotal++;
      if (state.attempts[k].correct) attemptsCorrect++;
    }
    var learnedIds = [];
    for (var id in state.points) if (state.points[id].learned) learnedIds.push(id);
    return {
      attemptsTotal: attemptsTotal,
      attemptsCorrect: attemptsCorrect,
      accuracy: attemptsTotal ? Math.round((attemptsCorrect / attemptsTotal) * 100) : 0,
      learnedIds: learnedIds,
      learnedCount: learnedIds.length,
      wrongbook: state.wrongbook.slice(),
      activity: Object.assign({}, state.activity),
      points: JSON.parse(JSON.stringify(state.points)),
    };
  }

  /* 顶部进度徽标：依赖页面上的 #kb-progress-badge[data-total] */
  function updateBadge() {
    var el = document.getElementById('kb-progress-badge');
    if (!el) return;
    var total = parseInt(el.getAttribute('data-total') || '0', 10);
    var n = learnedCount();
    el.textContent = '已学 ' + n + '/' + (total || '?');
  }

  window.KBStore = {
    recordAnswer: recordAnswer,
    markLearned: markLearned,
    setLearned: setLearned,
    updateSrs: updateSrs,
    upsertWrongbook: upsertWrongbook,
    removeWrongbook: removeWrongbook,
    getPointState: getPointState,
    getAttempt: getAttempt,
    isLearned: isLearned,
    learnedCount: learnedCount,
    stats: stats,
    todayStr: todayStr,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', updateBadge);
  } else {
    updateBadge();
  }
})();

/* SW 注册（推广自标杆 architect-exam-learning app.js:996-998，OPT-01） */
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  try { var __swUrl = new URL('../../sw.js', (document.currentScript && document.currentScript.src) || location.href).pathname;
    navigator.serviceWorker.register(__swUrl).catch(function () {}); } catch (e) {}
}
