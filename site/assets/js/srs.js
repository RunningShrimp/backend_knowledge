/* srs.js — SM-2 间隔重复调度
   ef ≥ 1.3；quality ≥ 3 时 reps+1，interval 按 1 → 6 → round(interval*ef) 递增，
   due = now + interval 天；quality < 3 时重置 reps=0、interval=1、lapses+1、due=明天。
   对外 API：accuracyToQuality / onPointCompleted(id, quality) / isDue(id) /
             dueList(ids) / upcoming(ids, days) / endOfToday */
(function () {
  'use strict';

  var DAY = 86400000;

  function newState() {
    return { ef: 2.5, interval: 0, reps: 0, due: 0, lapses: 0 };
  }

  function endOfToday() {
    var d = new Date();
    d.setHours(23, 59, 59, 999);
    return d.getTime();
  }

  function accuracyToQuality(acc) {
    if (acc >= 100) return 5;
    if (acc >= 80) return 4;
    if (acc >= 60) return 3;
    return 2;
  }

  /* 纯函数：给定旧 srs 与 quality，返回新 srs */
  function schedule(oldSrs, quality, now) {
    if (now == null) now = Date.now();
    var s = {};
    var base = oldSrs || newState();
    s.ef = typeof base.ef === 'number' ? base.ef : 2.5;
    s.interval = base.interval || 0;
    s.reps = base.reps || 0;
    s.lapses = base.lapses || 0;
    s.due = base.due || 0;

    if (quality >= 3) {
      s.reps += 1;
      if (s.reps === 1) s.interval = 1;
      else if (s.reps === 2) s.interval = 6;
      else s.interval = Math.round(s.interval * s.ef);
      s.due = now + s.interval * DAY;
    } else {
      s.reps = 0;
      s.interval = 1;
      s.lapses += 1;
      s.due = now + DAY;
    }
    s.ef = Math.max(1.3, s.ef + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
    return s;
  }

  function onPointCompleted(id, quality) {
    if (!window.KBStore) return null;
    var p = window.KBStore.getPointState(id);
    var s = schedule(p && p.srs, quality);
    window.KBStore.updateSrs(id, s);
    return s;
  }

  function isDue(id) {
    var p = window.KBStore && window.KBStore.getPointState(id);
    return !!(p && p.srs && p.srs.due && p.srs.due <= endOfToday());
  }

  /* 到期列表：已学且 due ≤ 今日 23:59:59，按最早到期排序 */
  function dueList(ids) {
    var end = endOfToday();
    var out = [];
    (ids || []).forEach(function (id) {
      var p = window.KBStore.getPointState(id);
      if (p && p.srs && p.srs.due && p.srs.due <= end) out.push({ id: id, due: p.srs.due });
    });
    out.sort(function (a, b) { return a.due - b.due; });
    return out.map(function (x) { return x.id; });
  }

  /* 未来 days 天预告：[{date:'YYYY-MM-DD', ids:[...]}]，不含今天 */
  function upcoming(ids, days) {
    var byDate = {};
    (ids || []).forEach(function (id) {
      var p = window.KBStore.getPointState(id);
      if (!p || !p.srs || !p.srs.due) return;
      var d = new Date(p.srs.due);
      function pad(n) { return (n < 10 ? '0' : '') + n; }
      var key = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
      (byDate[key] = byDate[key] || []).push(id);
    });
    var out = [];
    var today = new Date();
    for (var i = 1; i <= days; i++) {
      var d = new Date(today.getTime() + i * DAY);
      function pad2(n) { return (n < 10 ? '0' : '') + n; }
      var key = d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
      out.push({ date: key, ids: (byDate[key] || []).slice() });
    }
    return out;
  }

  window.KBSrs = {
    newState: newState,
    schedule: schedule,
    accuracyToQuality: accuracyToQuality,
    onPointCompleted: onPointCompleted,
    isDue: isDue,
    dueList: dueList,
    upcoming: upcoming,
    endOfToday: endOfToday,
  };
})();
