/* stepper.js — 动画分镜分步播放器
   渲染 KB_PAGE.steps：SVG 舞台 + 标题/描述 + 进度点 + [上一步][自动播放/暂停][下一步]
   自动播放 2.5s/步；prefers-reduced-motion 时禁用自动播放与过渡（静态分步） */
(function () {
  'use strict';

  var STEP_MS = 2500;
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function safeSvg(svg) {
    // 构建期已剔除 <script；此处再兜底一次
    return String(svg || '').replace(/<script[\s\S]*?<\/script\s*>/gi, '');
  }

  function init() {
    var root = document.getElementById('stepper-root');
    var page = window.KB_PAGE;
    if (!root || !page || !Array.isArray(page.steps) || page.steps.length === 0) {
      if (root) root.closest('.card') && (root.style.display = 'none');
      return;
    }
    var steps = page.steps;
    var idx = 0;
    var timer = null;
    var playing = false;

    root.innerHTML =
      '<div class="step-stage" id="step-stage"></div>' +
      '<div class="step-info"><b id="step-title"></b><p id="step-desc"></p></div>' +
      '<div class="step-dots" id="step-dots"></div>' +
      '<div class="step-controls">' +
      '<button class="btn btn-sm" id="step-prev" type="button">上一步</button>' +
      '<button class="btn btn-sm btn-primary" id="step-play" type="button">' + (reduced ? '自动播放不可用' : '自动播放') + '</button>' +
      '<button class="btn btn-sm" id="step-next" type="button">下一步</button>' +
      '<span class="step-count" id="step-count"></span>' +
      '</div>';

    var stage = root.querySelector('#step-stage');
    var titleEl = root.querySelector('#step-title');
    var descEl = root.querySelector('#step-desc');
    var dotsEl = root.querySelector('#step-dots');
    var countEl = root.querySelector('#step-count');
    var prevBtn = root.querySelector('#step-prev');
    var nextBtn = root.querySelector('#step-next');
    var playBtn = root.querySelector('#step-play');

    steps.forEach(function (s, i) {
      var d = document.createElement('span');
      d.className = 'step-dot';
      d.addEventListener('click', function () { go(i); stop(); });
      dotsEl.appendChild(d);
    });

    function render() {
      var s = steps[idx];
      stage.innerHTML = safeSvg(s.svg);
      titleEl.textContent = (idx + 1) + '. ' + s.title;
      descEl.textContent = s.desc || '';
      countEl.textContent = (idx + 1) + ' / ' + steps.length;
      var dots = dotsEl.children;
      for (var i = 0; i < dots.length; i++) dots[i].className = 'step-dot' + (i === idx ? ' on' : '');
      prevBtn.disabled = idx === 0;
      nextBtn.disabled = idx === steps.length - 1;
    }

    function go(i) {
      idx = Math.max(0, Math.min(steps.length - 1, i));
      render();
    }

    function stop() {
      playing = false;
      if (timer) { clearInterval(timer); timer = null; }
      playBtn.textContent = '自动播放';
    }

    function togglePlay() {
      if (reduced) return;
      if (playing) { stop(); return; }
      playing = true;
      playBtn.textContent = '暂停';
      timer = setInterval(function () {
        if (idx >= steps.length - 1) { stop(); return; }
        go(idx + 1);
      }, STEP_MS);
    }

    prevBtn.addEventListener('click', function () { go(idx - 1); stop(); });
    nextBtn.addEventListener('click', function () { go(idx + 1); stop(); });
    playBtn.addEventListener('click', togglePlay);
    if (reduced) playBtn.disabled = true;

    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
