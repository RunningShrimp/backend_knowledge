/* mindmap.js — 首页知识导图交互（index 页专用）
   - 滚轮/拖拽/双指 pinch 缩放（0.3–3x）与平移；适配容器与重置视图
   - 节点按 store+srs 染三色（未学灰/已学绿/待复习琥珀）
   - 点击节点弹卡（标题/级别/oneLiner + 进入学习/依赖路径）；依赖路径高亮祖先链
   - 列表视图手风琴与统计条/各域进度条刷新；监听 kb:change 全量刷新 */
(function () {
  'use strict';

  var MIN_SCALE = 0.3;
  var MAX_SCALE = 3;

  var viewport, svg, vpG, pop;
  var view = { x: 0, y: 0, k: 1 };
  var pointers = new Map();
  var lastPinch = null;
  var hlAnchor = null;

  function $(id) { return document.getElementById(id); }

  function apply() {
    // 0.3–3x 的范围钳制只作用于交互缩放（zoomAt）；适配容器/初始适配的结果直接生效，
    // 否则小屏 contain 适配值（可低至 ~0.12）会被强抬到 0.3 造成内容溢出错位
    if (vpG) vpG.setAttribute('transform', 'translate(' + view.x + ',' + view.y + ') scale(' + view.k + ')');
    var label = $('mm-zoom-label');
    if (label) label.textContent = Math.round(view.k * 100) + '%';
  }

  function svgSize() {
    return { w: svg ? parseFloat(svg.getAttribute('width')) || 0 : 0, h: svg ? parseFloat(svg.getAttribute('height')) || 0 : 0 };
  }

  function boxSize() {
    var r = viewport.getBoundingClientRect();
    return { w: r.width, h: r.height };
  }

  function fit() {
    var s = svgSize(), b = boxSize();
    if (!s.w || !s.h || !b.w || !b.h) return;
    view.k = Math.min(b.w / s.w, b.h / s.h);
    view.x = (b.w - s.w * view.k) / 2;
    view.y = (b.h - s.h * view.k) / 2;
    apply();
  }

  /* 初始适配：按内容实际包围盒计算并水平+垂直居中。
     桌面端取 min(高度适配值, 0.8)：内容填满画布高度、无大片留白且节点文字可读（宽度超出部分可平移）；
     移动端保持 contain 适配值（整图可见，可缩放平移）。「适配容器」按钮仍为完整 contain 适配。 */
  function initialFit() {
    if (!vpG || !vpG.getBBox) return;
    var b = boxSize();
    if (!b.w || !b.h) return;
    var bbox;
    try { bbox = vpG.getBBox(); } catch (e) { return; }
    if (!bbox.width || !bbox.height) return;
    var isMobile = window.matchMedia && window.matchMedia('(max-width: 768px)').matches;
    var k = isMobile
      ? Math.min(b.w / bbox.width, b.h / bbox.height)
      : Math.min(b.h / bbox.height, 0.8);
    view.k = k;
    view.x = b.w / 2 - (bbox.x + bbox.width / 2) * k;
    view.y = b.h / 2 - (bbox.y + bbox.height / 2) * k;
    apply();
  }

  function reset() {
    view.k = 1; view.x = 0; view.y = 0;
    apply();
  }

  function zoomAt(cx, cy, factor) {
    var k2 = Math.max(MIN_SCALE, Math.min(MAX_SCALE, view.k * factor));
    factor = k2 / view.k;
    view.x = cx - (cx - view.x) * factor;
    view.y = cy - (cy - view.y) * factor;
    view.k = k2;
    apply();
  }

  /* ---------- 交互 ---------- */

  function bindGestures() {
    viewport.addEventListener('wheel', function (e) {
      e.preventDefault();
      var rect = viewport.getBoundingClientRect();
      zoomAt(e.clientX - rect.left, e.clientY - rect.top, Math.exp(-e.deltaY * 0.0015));
    }, { passive: false });

    viewport.addEventListener('pointerdown', function (e) {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      viewport.setPointerCapture(e.pointerId);
      if (pointers.size === 1) viewport.classList.add('dragging');
      if (pointers.size === 2) {
        var pts = Array.from(pointers.values());
        lastPinch = { dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), cx: (pts[0].x + pts[1].x) / 2, cy: (pts[0].y + pts[1].y) / 2 };
      }
    });

    viewport.addEventListener('pointermove', function (e) {
      if (!pointers.has(e.pointerId)) return;
      var prev = pointers.get(e.pointerId);
      var dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointers.size === 1) {
        view.x += dx; view.y += dy;
        apply();
      } else if (pointers.size === 2 && lastPinch) {
        var pts = Array.from(pointers.values());
        var dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        var rect = viewport.getBoundingClientRect();
        var cx = (pts[0].x + pts[1].x) / 2 - rect.left;
        var cy = (pts[0].y + pts[1].y) / 2 - rect.top;
        if (lastPinch.dist > 0) zoomAt(cx, cy, dist / lastPinch.dist);
        view.x += dx / 2; view.y += dy / 2;
        apply();
        lastPinch = { dist: dist, cx: cx, cy: cy };
      }
    });

    function release(e) {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) lastPinch = null;
      if (pointers.size === 0) viewport.classList.remove('dragging');
    }
    viewport.addEventListener('pointerup', release);
    viewport.addEventListener('pointercancel', release);

    viewport.addEventListener('click', function (e) {
      var nodeG = e.target.closest && e.target.closest('.mm-node');
      if (nodeG) {
        e.stopPropagation();
        showPop(nodeG.getAttribute('data-id'), nodeG);
        return;
      }
      hidePop();
      clearHighlight();
    });
  }

  /* ---------- 弹卡与依赖路径 ---------- */

  function showPop(id, nodeG) {
    var data = window.KB_DATA;
    var p = data.flat[id];
    if (!p || !pop) return;
    $('mm-pop-title').textContent = p.title;
    var lvl = $('mm-pop-level');
    lvl.textContent = p.level;
    lvl.className = 'badge level-' + p.level;
    var hotEl = $('mm-pop-hot');
    if (hotEl) hotEl.hidden = !p.hot2026;
    $('mm-pop-oneliner').textContent = p.oneLiner || '';
    $('mm-pop-go').setAttribute('href', p.href);
    $('mm-pop-path').onclick = function () { highlightAncestors(id); };
    pop.hidden = false;
    // 节点在视口内像素位置（transform translate+scale，原点 0,0）
    var m = nodeG.getAttribute('transform').match(/translate\(([\d.]+),\s*([\d.]+)/);
    var nx = parseFloat(m[1]), ny = parseFloat(m[2]);
    var sx = nx * view.k + view.x;
    var sy = ny * view.k + view.y;
    // 换算为相对 offsetParent（.map-card）的坐标
    var pr = pop.offsetParent ? pop.offsetParent.getBoundingClientRect() : { left: 0, top: 0 };
    var vr = viewport.getBoundingClientRect();
    var baseX = vr.left - pr.left;
    var baseY = vr.top - pr.top;
    var left = baseX + Math.max(8, Math.min(sx, vr.width - pop.offsetWidth - 8));
    var top = baseY + Math.max(8, Math.min(sy + 36 * view.k, vr.height - pop.offsetHeight - 8));
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
  }

  function hidePop() { if (pop) pop.hidden = true; }

  function ancestorsOf(id) {
    var data = window.KB_DATA;
    var seen = [];
    var queue = [id];
    while (queue.length) {
      var cur = queue.shift();
      var pre = (data.flat[cur] && data.flat[cur].prerequisites) || [];
      pre.forEach(function (q) {
        if (seen.indexOf(q) < 0) { seen.push(q); queue.push(q); }
      });
    }
    return seen; // 不含自身
  }

  function highlightAncestors(id) {
    clearHighlight();
    hlAnchor = id;
    var set = ancestorsOf(id);
    set.push(id);
    svg.querySelectorAll('.mm-node').forEach(function (g) {
      if (set.indexOf(g.getAttribute('data-id')) >= 0) g.classList.add('is-hl');
    });
    svg.querySelectorAll('.mm-edge').forEach(function (e2) {
      var from = e2.getAttribute('data-from'), to = e2.getAttribute('data-to');
      if (set.indexOf(from) >= 0 && set.indexOf(to) >= 0) e2.classList.add('is-hl');
    });
  }

  function clearHighlight() {
    if (!svg) return;
    hlAnchor = null;
    svg.querySelectorAll('.is-hl').forEach(function (n) { n.classList.remove('is-hl'); });
  }

  /* ---------- 状态染色与统计 ---------- */

  function stateOf(id) {
    var st = window.KBStore.getPointState(id);
    if (st && st.learned && window.KBSrs.isDue(id)) return 'due';
    if (st && st.learned) return 'learned';
    return 'new';
  }

  function recolor() {
    if (!svg) return;
    svg.querySelectorAll('.mm-node').forEach(function (g) {
      var s = stateOf(g.getAttribute('data-id'));
      g.classList.toggle('is-learned', s === 'learned');
      g.classList.toggle('is-due', s === 'due');
    });
    document.querySelectorAll('.lv-dot[data-point]').forEach(function (d) {
      var s = stateOf(d.getAttribute('data-point'));
      d.className = 'lv-dot' + (s === 'learned' ? ' is-learned' : s === 'due' ? ' is-due' : '');
    });
  }

  function refreshStats() {
    var data = window.KB_DATA;
    var learned = 0, due = 0;
    var modLearned = {}, modTotal = {};
    data.modules.forEach(function (m) {
      modLearned[m.id] = 0;
      modTotal[m.id] = 0;
    });
    Object.keys(data.flat).forEach(function (id) {
      var p = data.flat[id];
      modTotal[p.moduleId]++;
      var s = stateOf(id);
      if (s !== 'new') learned++;
      if (s === 'due') due++;
      if (s !== 'new') modLearned[p.moduleId]++;
    });

    var el1 = $('st-learned'); if (el1) el1.textContent = learned;
    var el2 = $('st-due'); if (el2) el2.textContent = due;

    var wrap = $('domain-progress');
    if (wrap && !wrap.childNodes.length) {
      var html = [];
      data.modules.forEach(function (m) {
        html.push('<div class="dp-row" data-mod="' + m.id + '">' +
          '<span class="dp-name">' + m.name + '</span>' +
          '<span class="dp-bar"><i style="background:' + m.color + '"></i></span>' +
          '<span class="dp-count">0/' + modTotal[m.id] + '</span></div>');
      });
      wrap.innerHTML = html.join('');
    }
    if (wrap) {
      data.modules.forEach(function (m) {
        var row = wrap.querySelector('[data-mod="' + m.id + '"]');
        if (!row) return;
        var n = modLearned[m.id], t = modTotal[m.id] || 1;
        row.querySelector('i').style.width = Math.round((n / t) * 100) + '%';
        row.querySelector('.dp-count').textContent = n + '/' + t;
      });
    }

    // 列表视图模块计数
    document.querySelectorAll('[data-mod-count]').forEach(function (c) {
      var mid = c.getAttribute('data-mod-count');
      var t = modTotal[mid] || 0;
      c.textContent = modLearned[mid] + '/' + t;
    });
  }

  /* ---------- 视图切换 ---------- */

  function bindViewSwitch() {
    var mapView = $('map-view'), listView = $('list-view');
    var btnMap = $('btn-view-map'), btnList = $('btn-view-list');
    if (!mapView || !listView || !btnMap || !btnList) return;

    function show(which) {
      var isMap = which === 'map';
      mapView.hidden = !isMap;
      listView.hidden = isMap;
      btnMap.classList.toggle('active', isMap);
      btnList.classList.toggle('active', !isMap);
      if (isMap) fit();
      try { localStorage.setItem('kb.view', which); } catch (e) { /* 忽略 */ }
    }
    btnMap.addEventListener('click', function () { show('map'); });
    btnList.addEventListener('click', function () { show('list'); });

    var saved = '';
    try { saved = localStorage.getItem('kb.view') || ''; } catch (e) { /* 忽略 */ }
    var prefersList = window.matchMedia && window.matchMedia('(max-width: 768px)').matches;
    // 已有显式偏好则尊重，否则移动端默认列表、桌面默认导图
    var initial = (saved === 'map' || saved === 'list') ? saved : (prefersList ? 'list' : 'map');
    show(initial);
  }

  /* ---------- 启动 ---------- */

  function init() {
    if (!window.KB_DATA) return;
    viewport = $('mindmap-viewport');
    svg = $('mindmap-svg');
    pop = $('mm-pop');
    vpG = svg ? svg.querySelector('#mm-viewport') : null;

    var closeBtn = $('mm-pop-close');
    if (closeBtn) closeBtn.addEventListener('click', function () { hidePop(); clearHighlight(); });
    var fitBtn = $('mm-fit');
    if (fitBtn) fitBtn.addEventListener('click', fit);
    var resetBtn = $('mm-reset');
    if (resetBtn) resetBtn.addEventListener('click', reset);

    if (viewport && svg) {
      bindGestures();
      // 双重 rAF：确保样式与布局就绪后再做初始适配，避免初始视图偏小/不居中
      requestAnimationFrame(function () { requestAnimationFrame(initialFit); });
    }

    bindViewSwitch();
    recolor();
    refreshStats();

    document.addEventListener('kb:change', function () {
      recolor();
      refreshStats();
    });
    window.addEventListener('resize', function () {
      if (viewport && !viewport.hidden) initialFit();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
