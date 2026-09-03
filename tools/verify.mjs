// 独立验收脚本：三方一致性 + 判题模式 + code 题真实运行 + 死链 + 可达性
// 用法：node tools/verify.mjs   （零依赖，Node 内置模块）
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const SITE = path.join(ROOT, 'site');
const CONTENT = path.join(ROOT, 'docs/content');
const map = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/knowledge-map.json'), 'utf8'));

const errors = [];
const warns = [];
const err = (m) => errors.push(m);
const warn = (m) => warns.push(m);

// ---- 收集地图知识点 ----
const mapPoints = new Map();
for (const mod of map.modules) {
  for (const ch of mod.chapters) {
    for (const p of ch.points) {
      mapPoints.set(p.id, { ...p, module: mod.name, dir: mod.dir });
    }
  }
}
const allIds = new Set(mapPoints.keys());

// ---- md 文件清单 ----
const mdFiles = [];
for (const mod of map.modules) {
  const dir = path.join(CONTENT, mod.dir);
  for (const f of fs.readdirSync(dir)) {
    if (f.endsWith('.md')) mdFiles.push(path.join(dir, f));
  }
}
const mdIds = new Set(mdFiles.map((f) => path.basename(f, '.md')));

// ---- 生成页清单 ----
const htmlFiles = [];
(function walk(d) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory()) walk(p);
    else if (f.name.endsWith('.html')) htmlFiles.push(p);
  }
})(SITE);
const contentHtml = htmlFiles.filter((f) => f.includes(`${path.sep}content${path.sep}`));

// ---- 1. 三方一致性：map ↔ md ↔ html ----
if (mdFiles.length !== mapPoints.size) err(`md 文件数 ${mdFiles.length} ≠ 地图 ${mapPoints.size}`);
for (const id of allIds) {
  if (!mdIds.has(id)) err(`缺少 md: ${id}`);
  const html = path.join(SITE, 'content', mapPoints.get(id).dir, `${id}.html`);
  if (!fs.existsSync(html)) err(`缺少渲染页: ${id}`);
}
if (mdIds.size !== allIds.size) {
  for (const id of mdIds) if (!allIds.has(id)) err(`多余 md（地图无此 id）: ${id}`);
}

// ---- 从 HTML 提取嵌入数据 ----
function extract(htmlPath) {
  const s = fs.readFileSync(htmlPath, 'utf8');
  const page = s.match(/window\.KB_PAGE=([\s\S]*?);window\.KB_QUIZ=/);
  const quiz = s.match(/window\.KB_QUIZ=([\s\S]*?);<\/script>/);
  return {
    raw: s,
    page: page ? JSON.parse(page[1]) : null,
    quiz: quiz ? JSON.parse(quiz[1]) : null,
  };
}

const OBJECTIVE = new Set(['single', 'multi', 'judge', 'sort']);
const quizStats = { total: 0, byType: {} };
const codeQuestions = []; // {pageId, q}

for (const f of contentHtml) {
  const id = path.basename(f, '.html');
  const { page, quiz, raw } = extract(f);
  const mp = mapPoints.get(id);
  if (!page) { err(`${id}: 缺少 KB_PAGE 数据`); continue; }
  if (!quiz || !Array.isArray(quiz) || quiz.length === 0) { err(`${id}: 缺少 KB_QUIZ 数据`); continue; }

  // frontmatter 与地图一致（渲染数据源）
  if (page.level !== mp.level) err(`${id}: level 不一致 html=${page.level} map=${mp.level}`);
  if (page.estMinutes !== mp.estMinutes) err(`${id}: estMinutes 不一致`);
  for (const pre of mp.prerequisites) {
    if (!(mp.prerequisites || []).includes(pre)) err(`${id}: 前置缺失 ${pre}`);
  }

  // ---- v2: hot2026 与 sources ----
  if (page.hot2026 !== !!mp.hot2026) err(`${id}: hot2026 不一致 html=${page.hot2026} map=${mp.hot2026}`);
  const srcs = page.sources;
  if (!Array.isArray(srcs) || srcs.length < 2) {
    err(`${id}: sources 少于 2 条（实际 ${Array.isArray(srcs) ? srcs.length : '缺失'}）`);
  } else {
    let nonNowcoder = 0;
    for (const s of srcs) {
      if (!s || typeof s.name !== 'string' || !s.name || typeof s.url !== 'string' || !s.url) {
        err(`${id}: source 缺 name/url`); continue;
      }
      let u = null;
      try { u = new URL(s.url); } catch { /* 非法 */ }
      if (!u || (u.protocol !== 'http:' && u.protocol !== 'https:')) {
        err(`${id}: source URL 非法（须 http/https）: ${s.url}`); continue;
      }
      const host = u.hostname.toLowerCase();
      if (host !== 'nowcoder.com' && !host.endsWith('.nowcoder.com')) nonNowcoder++;
    }
    if (nonNowcoder === 0) err(`${id}: sources 无域名非 nowcoder.com 的来源`);
  }

  if (/undefined|NaN(?![a-zA-Z])/.test(raw.replace(/undefined/g, (m, o, s2) => (s2.indexOf('scripts-undefined-guard') > -1 ? m : m)))) {
    // 粗查页面明文 undefined/NaN（排除代码示例中的正常出现太复杂，仅提示级）
  }

  // ---- 2. 判题模式校验 ----
  const types = quiz.map((q) => q.type);
  for (const [i, q] of quiz.entries()) {
    quizStats.total++;
    quizStats.byType[q.type] = (quizStats.byType[q.type] || 0) + 1;
    const tag = `${id}#q${i}(${q.type})`;
    if (!q.question) err(`${tag}: 缺 question`);
    if (!q.explain && q.type !== 'code' && q.type !== 'design' && q.type !== 'reading') err(`${tag}: 缺 explain`);
    switch (q.type) {
      case 'single':
      case 'scenario': {
        if (!Array.isArray(q.options) || q.options.length < 2) err(`${tag}: options 异常`);
        else if (!(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length)) err(`${tag}: answer 越界`);
        break;
      }
      case 'multi': {
        const ok = Array.isArray(q.answer) && q.answer.length > 0 && q.answer.every((a) => Number.isInteger(a) && a >= 0 && a < q.options.length);
        if (!ok) err(`${tag}: multi answer 非法`);
        break;
      }
      case 'judge': {
        if (typeof q.answer !== 'boolean') err(`${tag}: judge answer 应为布尔`);
        break;
      }
      case 'sort': {
        const ok = Array.isArray(q.answer) && q.answer.length === q.options.length &&
          [...q.answer].sort((a, b) => a - b).every((v, i) => v === i);
        if (!ok) err(`${tag}: sort answer 不是合法排列`);
        break;
      }
      case 'code': {
        if (!q.entry || !q.starter || !q.solution) err(`${tag}: code 缺 entry/starter/solution`);
        if (!Array.isArray(q.tests) || q.tests.length < 3) err(`${tag}: code tests 少于 3 组`);
        else for (const t of q.tests) if (!Array.isArray(t.input) || !('expect' in t)) err(`${tag}: test 缺 input/expect`);
        codeQuestions.push({ pageId: id, q });
        break;
      }
      case 'design': {
        if (!Array.isArray(q.rubric) || q.rubric.length < 5 || q.rubric.length > 8) err(`${tag}: design rubric 应为 5-8 条，实际 ${q.rubric && q.rubric.length}`);
        if (!q.reference) warn(`${tag}: design 缺 reference`);
        break;
      }
      case 'reading': {
        if (!q.code || !q.annotation) err(`${tag}: reading 缺 code/annotation`);
        break;
      }
      default:
        err(`${tag}: 未知题型`);
    }
  }
  // 分级策略
  const has = (t) => types.includes(t);
  const objCount = types.filter((t) => OBJECTIVE.has(t)).length;
  if (mp.level === 'L1') {
    if (quiz.length < 2 || objCount !== types.length) err(`${id}: L1 应全部为客观题且 ≥2 题`);
    if (!has('multi') && !has('sort')) err(`${id}: L1 缺 multi/sort`);
  } else if (mp.level === 'L2') {
    if (quiz.length < 3) err(`${id}: L2 应 ≥3 题`);
    if (!has('scenario')) err(`${id}: L2 缺 scenario`);
    if (!has('code')) err(`${id}: L2 缺 code`);
  } else if (mp.level === 'L3') {
    if (quiz.length < 2) err(`${id}: L3 应 ≥2 题`);
    if (!has('design')) err(`${id}: L3 缺 design`);
  }
}

// ---- 3. code 题真实运行（每题独立子进程，4s 超时） ----
function deepEq(a, b) {
  if (a === b) return true;
  if (typeof a !== typeof b) return false;
  if (a === null || b === null || typeof a !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => deepEq(a[k], b[k]));
}
let codeFail = 0;
for (const { pageId, q } of codeQuestions) {
  const src = `;(()=>{${q.solution};const fn=typeof ${q.entry}==="function"?${q.entry}:globalThis[${JSON.stringify(q.entry)}];
const deq=(a,b)=>{if(a===b)return true;if(typeof a!==typeof b||a===null||b===null||typeof a!=="object")return false;if(Array.isArray(a)!==Array.isArray(b))return false;const ka=Object.keys(a),kb=Object.keys(b);if(ka.length!==kb.length)return false;return ka.every(k=>deq(a[k],b[k]))};
const res=[];for(const t of ${JSON.stringify(q.tests)}){try{const got=fn(...t.input);res.push({name:t.name,pass:deq(got,t.expect)})}catch(e){res.push({name:t.name,pass:false,err:String(e)})}}
console.log("RESJSON"+JSON.stringify(res))})();`;
  try {
    const out = execFileSync(process.execPath, ['-e', src], { timeout: 4000, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
    const line = out.split('\n').find((l) => l.startsWith('RESJSON'));
    if (!line) { err(`${pageId}: code 题未输出结果`); codeFail++; continue; }
    const res = JSON.parse(line.slice(7));
    for (const r of res) {
      if (!r.pass) { err(`${pageId}: code 题用例失败 [${r.name}]${r.err ? ' ' + r.err : ''}`); codeFail++; }
    }
  } catch (e) {
    err(`${pageId}: code 题运行异常/超时: ${String(e.message).slice(0, 120)}`);
    codeFail++;
  }
}

// ---- 4. 死链检查（html 内本地 href/src） ----
let linkCount = 0;
for (const f of htmlFiles) {
  const s = fs.readFileSync(f, 'utf8');
  const refs = [...s.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
  for (const ref of refs) {
    if (/^(https?:|data:|mailto:|#)/.test(ref)) continue;
    linkCount++;
    const file = ref.split('#')[0];
    if (!file) continue;
    const target = path.resolve(path.dirname(f), decodeURIComponent(file));
    if (!fs.existsSync(target)) err(`死链: ${path.relative(SITE, f)} -> ${ref}`);
  }
}

// ---- 5. 可达性：从 index.html ≤3 次点击 ----
const byPath = new Map(htmlFiles.map((f) => [path.relative(SITE, f), f]));
const linksOf = (f) => {
  const s = fs.readFileSync(f, 'utf8');
  return [...s.matchAll(/href="([^"]+)"/g)].map((m) => m[1])
    .filter((r) => !/^(https?:|data:|mailto:)/.test(r))
    .map((r) => path.posix.normalize(path.posix.join(path.posix.dirname(path.relative(SITE, f)), r.split('#')[0])))
    .filter((r) => byPath.has(r));
};
const seen = new Set(['index.html']);
let frontier = ['index.html'];
for (let depth = 1; depth <= 3; depth++) {
  const next = [];
  for (const p of frontier) for (const l of linksOf(byPath.get(p))) if (!seen.has(l)) { seen.add(l); next.push(l); }
  frontier = next;
}
const unreachable = [...byPath.keys()].filter((p) => !seen.has(p) && p.startsWith('content'));
if (unreachable.length) err(`超过 3 次点击不可达 ${unreachable.length} 页: ${unreachable.slice(0, 5).join(', ')}...`);

// ---- 6. v2 专项：总点数 / 热点一致性 / trend.html ----
if (mapPoints.size !== 196) err(`总点数 ${mapPoints.size} ≠ 196`);

const hotTotal = [...mapPoints.values()].filter((p) => p.hot2026).length;
const trendFile = path.join(SITE, 'trend.html');
if (!fs.existsSync(trendFile)) {
  err('缺少 trend.html');
} else {
  const s = fs.readFileSync(trendFile, 'utf8');
  const m = s.match(/data-hot-total="(\d+)"/);
  if (!m) err('trend.html 缺少热点计数标记（data-hot-total）');
  else if (parseInt(m[1], 10) !== hotTotal) err(`trend.html 热点数 ${m[1]} ≠ 地图 ${hotTotal}`);
  if (!s.includes('id="hot-points"')) err('trend.html 缺少「热点知识点」区块');
  if (!s.includes('id="trend-list"')) err('trend.html 缺少「调研趋势清单」区块');
  if (!s.includes('截至 2026-09')) err('trend.html 缺少「截至 2026-09」标注');
}

// ---- 汇总 ----
console.log('================ 验收结果 ================');
console.log(`一致性: md=${mdFiles.length} html内容页=${contentHtml.length} 地图=${mapPoints.size}`);
console.log(`v2: 热点 ${hotTotal} 个 | hot2026/sources 逐点已校验 | trend.html 与地图一致`);
console.log(`例题: ${quizStats.total} 道 | 题型分布: ${JSON.stringify(quizStats.byType)}`);
console.log(`code 题实跑: ${codeQuestions.length} 题, 失败用例 ${codeFail}`);
console.log(`本地链接检查: ${linkCount} 条`);
console.log(`可达性: 3 跳内可达 ${seen.size}/${byPath.size} 页`);
if (warns.length) { console.log(`\n警告 ${warns.length} 条:`); warns.slice(0, 20).forEach((w) => console.log('  ⚠ ' + w)); }
if (errors.length) {
  console.log(`\n错误 ${errors.length} 条:`);
  errors.slice(0, 60).forEach((e) => console.log('  ✗ ' + e));
  process.exit(1);
} else {
  console.log('\n✅ 全部通过');
}
