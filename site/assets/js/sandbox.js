/* sandbox.js — code 题沙箱判题（Web Worker，Blob 创建）
   Worker 内先注销 fetch/XMLHttpRequest/WebSocket/importScripts；运行用户代码定义的
   entry 函数，逐 test 调 fn(...input) 与 expect 深比较；主线程 3 秒看门狗 terminate。
   UI：代码编辑区（等宽 16px）、[运行判题][重置][查看参考答案]、每组 test ✔/✘。
   对外 API：KBSandbox.render(el, q, ctx) —— ctx = {onJudge(pass), qKey, pointId} */
(function () {
  'use strict';

  var WATCHDOG_MS = 3000;

  var WORKER_SRC = [
    'self.fetch = undefined;',
    'self.XMLHttpRequest = undefined;',
    'self.WebSocket = undefined;',
    'self.importScripts = undefined;',
    'function deepEqual(a, b) {',
    '  if (a === b) return true;',
    '  if (typeof a === "number" && typeof b === "number" && a !== a && b !== b) return true;',
    '  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") return false;',
    '  if (Array.isArray(a) !== Array.isArray(b)) return false;',
    '  var ka = Object.keys(a), kb = Object.keys(b);',
    '  if (ka.length !== kb.length) return false;',
    '  for (var i = 0; i < ka.length; i++) {',
    '    var k = ka[i];',
    '    if (!Object.prototype.hasOwnProperty.call(b, k)) return false;',
    '    if (!deepEqual(a[k], b[k])) return false;',
    '  }',
    '  return true;',
    '}',
    'function preview(v) {',
    '  try {',
    '    var s = JSON.stringify(v);',
    '    if (s === undefined) s = String(v);',
    '    return s.length > 160 ? s.slice(0, 157) + "..." : s;',
    '  } catch (e) { return String(v); }',
    '}',
    'self.onmessage = function (e) {',
    '  var d = e.data;',
    '  try {',
    '    (0, eval)(d.code);',
    '    var fn = (0, eval)("(function(){ return typeof " + d.entry + " === \'function\' ? " + d.entry + " : null; })()");',
    '    if (typeof fn !== "function") { self.postMessage({ error: "未找到入口函数 " + d.entry }); return; }',
    '    var results = [];',
    '    for (var i = 0; i < d.tests.length; i++) {',
    '      var t = d.tests[i];',
    '      try {',
    '        var input = JSON.parse(JSON.stringify(t.input == null ? [] : t.input));',
    '        var actual = fn.apply(null, input);',
    '        results.push({ pass: !!deepEqual(actual, t.expect), actual: preview(actual), expect: preview(t.expect) });',
    '      } catch (err) {',
    '        results.push({ pass: false, error: String((err && err.message) || err) });',
    '      }',
    '    }',
    '    self.postMessage({ results: results });',
    '  } catch (err) {',
    '    self.postMessage({ error: String((err && err.message) || err) });',
    '  }',
    '};',
  ].join('\n');

  var workerUrl = null;
  function getWorkerUrl() {
    if (!workerUrl) workerUrl = URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }));
    return workerUrl;
  }

  /* 主线程调度：run(code, entry, tests, cb)；cb({results}|{error}) */
  function run(code, entry, tests, cb) {
    var worker;
    try {
      worker = new Worker(getWorkerUrl());
    } catch (e) {
      cb({ error: '无法创建 Web Worker：' + e.message });
      return;
    }
    var done = false;
    var watchdog = setTimeout(function () {
      if (done) return;
      done = true;
      worker.terminate();
      cb({ error: '运行超时（' + (WATCHDOG_MS / 1000) + ' 秒看门狗强制终止），请检查是否存在死循环' });
    }, WATCHDOG_MS);
    worker.onmessage = function (e) {
      if (done) return;
      done = true;
      clearTimeout(watchdog);
      worker.terminate();
      cb(e.data);
    };
    worker.onerror = function (e) {
      if (done) return;
      done = true;
      clearTimeout(watchdog);
      worker.terminate();
      cb({ error: e.message || 'Worker 运行错误' });
    };
    worker.postMessage({ code: code, entry: entry, tests: tests });
  }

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

  /* 渲染一道 code 题。ctx.onJudge(pass) 在每次判题完成后回调（可多次，以最后一次为准） */
  function render(root, q, ctx) {
    root.innerHTML = '';

    var editor = document.createElement('textarea');
    editor.className = 'code-editor';
    editor.spellcheck = false;
    editor.setAttribute('aria-label', '代码编辑区');
    editor.value = q.starter || '';

    var status = el('div', 'code-status');
    var testList = el('ul', 'test-list');

    var runBtn = el('button', 'btn btn-primary', '运行判题');
    var resetBtn = el('button', 'btn', '重置');
    var actions = el('div', 'q-actions');
    actions.appendChild(runBtn);
    actions.appendChild(resetBtn);

    var solutionWrap = el('details', 'ref-block solution-toggle');
    solutionWrap.innerHTML = '<summary>查看参考答案</summary><pre class="solution-pre"><code>' + esc(q.solution || '') + '</code></pre>';

    var hintBox = null;
    if (q.hint) hintBox = el('div', 'hint-box', '提示：' + esc(q.hint));

    root.appendChild(editor);
    root.appendChild(actions);
    root.appendChild(status);
    root.appendChild(testList);
    root.appendChild(hintBox || document.createTextNode(''));
    root.appendChild(solutionWrap);

    resetBtn.addEventListener('click', function () { editor.value = q.starter || ''; status.textContent = ''; testList.innerHTML = ''; });

    runBtn.addEventListener('click', function () {
      var code = editor.value;
      if (!code.trim()) return;
      runBtn.disabled = true;
      runBtn.textContent = '判题中…';
      status.className = 'code-status';
      status.textContent = '沙箱运行中…';
      run(code, q.entry, q.tests || [], function (res) {
        runBtn.disabled = false;
        runBtn.textContent = '运行判题';
        testList.innerHTML = '';
        if (res.error) {
          status.className = 'code-status bad';
          status.textContent = '运行出错：' + res.error;
          if (ctx.onJudge) ctx.onJudge(false, { error: res.error });
          return;
        }
        var passCount = 0;
        (res.results || []).forEach(function (r, i) {
          var t = (q.tests || [])[i] || {};
          var li = el('li');
          var head = r.pass
            ? '<span class="t-pass">✔ 通过</span>'
            : '<span class="t-fail">✘ 失败</span>';
          li.innerHTML = head +
            '<span class="t-name">' + esc(t.name || ('测试 ' + (i + 1))) + '</span>' +
            '<span class="t-detail">输入 ' + esc(JSON.stringify(t.input)) + '</span>';
          if (!r.pass) {
            var detail = r.error
              ? '抛错：' + r.error
              : '期望 ' + r.expect + '，实际 ' + r.actual;
            li.innerHTML += '<span class="t-detail">' + esc(detail) + '</span>';
          }
          testList.appendChild(li);
          if (r.pass) passCount++;
        });
        var allPass = res.results && res.results.length > 0 && passCount === res.results.length;
        status.className = 'code-status ' + (allPass ? 'ok' : 'bad');
        status.textContent = allPass
          ? '全部 ' + res.results.length + ' 组测试通过 🎉'
          : '通过 ' + passCount + ' / ' + res.results.length + ' 组测试，继续加油';
        if (ctx.onJudge) ctx.onJudge(allPass, {
          passCount: passCount,
          total: res.results ? res.results.length : 0,
          results: (res.results || []).map(function (r) { return { pass: !!r.pass }; }),
        });
      });
    });
  }

  window.KBSandbox = { render: render, run: run };
})();
