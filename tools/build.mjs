#!/usr/bin/env node
/**
 * tools/build.mjs — 零依赖静态站点构建脚本
 *
 * 职责：
 *   1. 解析 docs/knowledge-map.json 与 docs/content 下全部 md（自写 mini-YAML / mini-Markdown）
 *   2. 校验数据一致性（错误非零退出，警告继续）
 *   3. 全量重建 site/：全部知识点内容页 + index/path/trend/review/404 + assets + knowledge.js
 *
 * 只使用 Node 内置模块，可重复执行，结果确定。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = path.join(ROOT, 'docs');
const CONTENT_DIR = path.join(DOCS, 'content');
const MAP_FILE = path.join(DOCS, 'knowledge-map.json');
const SITE = path.join(ROOT, 'site');
const ASSETS_SRC = path.join(ROOT, 'tools', 'assets');

const SITE_NAME = '后端知识交互式学习站';
const FOOTER = '本页由 tools/build.mjs 从 Markdown 生成 · 请勿直接修改';

/* ============================================================
 * 工具函数
 * ============================================================ */

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function jsonForScript(obj) {
  // 内嵌 <script> 的 JSON：转义 </ 防止提前闭合标签
  return JSON.stringify(obj).replace(/<\//g, '<\\/');
}

function walkMd(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkMd(p));
    else if (entry.isFile() && entry.name.endsWith('.md')) out.push(p);
  }
  return out;
}

function rmrf(p) {
  if (!fs.existsSync(p)) return;
  fs.rmSync(p, { recursive: true, force: true });
}

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function copyDir(src, dest) {
  ensureDir(dest);
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

/* ============================================================
 * mini-YAML 解析器
 * 仅支持本项目用到的形态：key: value、2 空格嵌套、"- " 列表、
 * 行内数组 [a, b]、|- / | 块标量、true/false/数字/带引号字符串
 * ============================================================ */

class YamlError extends Error {}

// 解析器告警的当前文件定位（逐文件解析期间设置）
let currentParseFile = '';

function parseYaml(text) {
  const lines = text.replace(/\t/g, '  ').split('\n');
  let i = 0;
  let vline = null; // 列表项首行注入的虚拟行 { indent, text }

  function peek() {
    if (vline) return vline;
    while (i < lines.length) {
      const raw = lines[i];
      const t = raw.trim();
      if (t === '' || t.startsWith('#')) { i++; continue; }
      return { indent: raw.length - raw.trimStart().length, text: t };
    }
    return null;
  }

  function take() {
    if (vline) { const v = vline; vline = null; return v; }
    const n = peek();
    if (n) i++;
    return n;
  }

  function parseValue(minIndent) {
    const n = peek();
    if (!n || n.indent < minIndent) return null;
    if (n.text === '-' || n.text.startsWith('- ')) return parseList(n.indent);
    return parseMap(n.indent);
  }

  function parseList(indent) {
    const arr = [];
    while (true) {
      const n = peek();
      if (!n || n.indent !== indent || !(n.text === '-' || n.text.startsWith('- '))) break;
      take();
      const content = n.text === '-' ? '' : n.text.slice(2).trim();
      if (content === '') {
        arr.push(parseValue(indent + 1));
      } else {
        const m = content.match(/^([A-Za-z][A-Za-z0-9_-]*):(?:[ \t]*(.*))?$/);
        if (m && !content.startsWith('[')) {
          // 映射型列表项：把 "- " 后内容当作 indent+2 处的首个键行
          vline = { indent: indent + 2, text: content };
          arr.push(parseMap(indent + 2));
        } else {
          arr.push(parseInlineScalar(content));
        }
      }
    }
    return arr;
  }

  function parseMap(indent) {
    const obj = {};
    while (true) {
      const n = peek();
      if (!n) break;
      if (n.indent < indent) break;
      if (n.text === '-' || n.text.startsWith('- ')) break;
      if (n.indent > indent) throw new YamlError('意外的缩进（期望 ' + indent + '，实际 ' + n.indent + '）: ' + n.text);
      const m = n.text.match(/^([A-Za-z][A-Za-z0-9_-]*):(?:[ \t]*(.*))?$/);
      if (!m) throw new YamlError('无法解析的行: ' + n.text);
      take();
      const key = m[1];
      let rest = m[2] === undefined ? '' : m[2].trim();
      if (rest === '') {
        const child = peek();
        if (child && child.indent > indent) obj[key] = parseValue(indent + 1);
        else obj[key] = null;
      } else if (/^[|>][-++]?$/.test(rest)) {
        obj[key] = parseBlockScalar(indent, rest);
      } else {
        obj[key] = parseInlineScalar(rest);
      }
    }
    return obj;
  }

  function parseBlockScalar(keyIndent, style) {
    const collected = [];
    while (i < lines.length) {
      const line = lines[i];
      if (line.trim() === '') { collected.push(''); i++; continue; }
      const ind = line.length - line.trimStart().length;
      if (ind > keyIndent) { collected.push(line); i++; continue; }
      break;
    }
    while (collected.length && collected[collected.length - 1].trim() === '') collected.pop();
    let minInd = Infinity;
    for (const l of collected) {
      if (l.trim() !== '') minInd = Math.min(minInd, l.length - l.trimStart().length);
    }
    if (!isFinite(minInd)) minInd = 0;
    const body = collected.map((l) => l.slice(minInd)).join('\n');
    return style.includes('-') ? body : body + '\n';
  }

  return parseValue(0);
}

function parseInlineScalar(s) {
  s = s.trim();
  if (s.startsWith('[') && s.endsWith(']')) return parseInlineArray(s);
  if (s.startsWith('{') && s.endsWith('}')) {
    // 标量位置的行内对象（如 code 题 expect/input 元素）：JSON 可解析则解析为对象，
    // 否则保留原字符串并告警（expect: null 与带引号字符串字面量不受影响）
    try {
      return JSON.parse(s);
    } catch (e) {
      warn(currentParseFile, '行内对象不是合法 JSON，按字符串保留: ' + s.slice(0, 80));
      return s;
    }
  }
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (s === 'null' || s === '~' || s === '') return null;
  if (/^-?\d+$/.test(s)) return parseInt(s, 10);
  if (/^-?\d+\.\d+$/.test(s)) return parseFloat(s);
  if ((s.startsWith('"') && s.endsWith('"') && s.length >= 2) || (s.startsWith("'") && s.endsWith("'") && s.length >= 2)) {
    const inner = s.slice(1, -1);
    // YAML 双引号标量需解码转义序列；单引号无反斜杠转义，原样返回
    return s.startsWith('"') ? decodeDoubleQuoted(inner) : inner;
  }
  return s;
}

// YAML 双引号标量的转义解码（\n \t \r \" \\ \/ \0 \b \f \v \uXXXX）；
// 未知转义保底保留该字符本身（与旧行为兼容）
function decodeDoubleQuoted(raw) {
  return raw.replace(/\\(u[0-9a-fA-F]{4}|[\s\S])/g, (m, c) => {
    if (c.length === 5 && c[0] === 'u') return String.fromCharCode(parseInt(c.slice(1), 16));
    switch (c) {
      case 'n': return '\n';
      case 't': return '\t';
      case 'r': return '\r';
      case '0': return '\0';
      case 'b': return '\b';
      case 'f': return '\f';
      case 'v': return '\v';
      case '"': return '"';
      case '\\': return '\\';
      case '/': return '/';
      default: return c;
    }
  });
}

function parseInlineArray(s) {
  let p = 0;
  function skipWs() { while (p < s.length && /\s/.test(s[p])) p++; }
  function parseArr() {
    p++; // '['
    const arr = [];
    skipWs();
    if (s[p] === ']') { p++; return arr; }
    while (true) {
      arr.push(parseVal());
      skipWs();
      if (s[p] === ',') { p++; skipWs(); continue; }
      if (s[p] === ']') { p++; return arr; }
      throw new YamlError('行内数组解析失败: ' + s);
    }
  }
  function parseObj() {
    p++; // '{'
    const obj = {};
    skipWs();
    if (s[p] === '}') { p++; return obj; }
    while (true) {
      skipWs();
      let key;
      if (s[p] === '"' || s[p] === "'") {
        key = parseString();
      } else {
        const start = p;
        while (p < s.length && s[p] !== ':') p++;
        key = s.slice(start, p).trim();
      }
      skipWs();
      if (s[p] !== ':') throw new YamlError('行内对象缺少冒号: ' + s);
      p++;
      obj[key] = parseVal();
      skipWs();
      if (s[p] === ',') { p++; skipWs(); continue; }
      if (s[p] === '}') { p++; return obj; }
      throw new YamlError('行内对象解析失败: ' + s);
    }
  }
  function parseString() {
    const q = s[p];
    const start = p;
    p++;
    while (p < s.length && s[p] !== q) { if (s[p] === '\\') p++; p++; }
    if (p >= s.length) throw new YamlError('行内字符串未闭合: ' + s);
    p++;
    // 与顶层双引号标量一致：解码转义序列（旧实现的朴素去反斜杠会把 \n 破坏成 n）
    return decodeDoubleQuoted(s.slice(start + 1, p - 1));
  }
  function parseVal() {
    skipWs();
    if (s[p] === '[') return parseArr();
    if (s[p] === '{') return parseObj();
    if (s[p] === '"' || s[p] === "'") return parseString();
    const start = p;
    while (p < s.length && s[p] !== ',' && s[p] !== ']' && s[p] !== '}') p++;
    return parseInlineScalar(s.slice(start, p));
  }
  const v = parseArr();
  skipWs();
  if (p < s.length) throw new YamlError('行内数组有多余内容: ' + s);
  return v;
}

/* ============================================================
 * mini-Markdown → HTML 渲染器
 * 支持 ##/###、段落、**加粗**、`行内代码`、无序/有序列表、
 * 引用、表格、```lang 围栏代码；默认 HTML 转义，不透传 HTML
 * ============================================================ */

function inlineMd(s) {
  let out = esc(s);
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  return out;
}

function renderMarkdown(md) {
  const lines = md.split('\n');
  const out = [];
  let i = 0;
  const isListUl = (l) => /^[-*] +/.test(l.trim()) && l.trimStart().startsWith('-');
  const isListOl = (l) => /^\d+\. /.test(l.trim());

  while (i < lines.length) {
    const line = lines[i];
    const t = line.trim();
    if (t === '') { i++; continue; }

    if (/^### /.test(t)) { out.push('<h3>' + inlineMd(t.slice(4)) + '</h3>'); i++; continue; }
    if (/^## /.test(t)) { out.push('<h2>' + inlineMd(t.slice(3)) + '</h2>'); i++; continue; }

    if (t.startsWith('> ')) {
      const buf = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) { buf.push(lines[i].trim().slice(2)); i++; }
      out.push('<blockquote><p>' + buf.map(inlineMd).join('<br>') + '</p></blockquote>');
      continue;
    }

    if (isListUl(t) || isListOl(t)) {
      const ordered = isListOl(t);
      const items = [];
      while (i < lines.length) {
        const lt = lines[i].trim();
        if (ordered && /^\d+\. /.test(lt)) { items.push(lt.replace(/^\d+\. /, '')); i++; }
        else if (!ordered && /^[-*] /.test(lt) && lt.startsWith('-')) { items.push(lt.slice(2)); i++; }
        else if (lt === '' && i + 1 < lines.length && (isListUl(lines[i + 1].trim()) || isListOl(lines[i + 1].trim()))) { i++; }
        else break;
      }
      const tag = ordered ? 'ol' : 'ul';
      out.push('<' + tag + '>' + items.map((it) => '<li>' + inlineMd(it) + '</li>').join('') + '</' + tag + '>');
      continue;
    }

    if (t.startsWith('|') && t.endsWith('|')) {
      const rows = [];
      while (i < lines.length) {
        const lt = lines[i].trim();
        if (lt.startsWith('|') && lt.endsWith('|')) { rows.push(lt); i++; } else break;
      }
      if (rows.length >= 2 && /^\|[\s:|-]+\|$/.test(rows[1])) {
        const cells = (r) => r.slice(1, -1).split('|').map((c) => c.trim());
        const head = cells(rows[0]);
        const bodyRows = rows.slice(2).map(cells);
        out.push('<div class="table-wrap"><table><thead><tr>' + head.map((h) => '<th>' + inlineMd(h) + '</th>').join('') + '</tr></thead><tbody>'
          + bodyRows.map((r) => '<tr>' + r.map((c) => '<td>' + inlineMd(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>');
        continue;
      }
      // 非标准表格，按段落处理
    }

    if (t.startsWith('```')) {
      const buf = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) { buf.push(lines[i]); i++; }
      i++; // 跳过收尾 ```
      out.push('<pre><code>' + esc(buf.join('\n')) + '</code></pre>');
      continue;
    }

    // 段落：连续非空、非块级起始的行
    const buf = [t];
    i++;
    while (i < lines.length) {
      const lt = lines[i].trim();
      if (lt === '' || /^(#{2,3} |> |> ```|\|)/.test(lt) || isListUl(lt) || isListOl(lt)) break;
      buf.push(lt); i++;
    }
    out.push('<p>' + buf.map(inlineMd).join('<br>') + '</p>');
  }
  return out.join('\n');
}

/* ============================================================
 * 加载知识地图
 * ============================================================ */

const map = JSON.parse(fs.readFileSync(MAP_FILE, 'utf8'));

const modulesById = new Map();
for (const mod of map.modules) modulesById.set(mod.id, mod);

// 地图全集 point 元信息
const mapPoints = new Map(); // id -> {meta, mod, chapter, order}
let docOrder = 0;
for (const mod of map.modules) {
  for (const ch of mod.chapters) {
    for (const pt of ch.points) {
      if (mapPoints.has(pt.id)) fail('knowledge-map.json', '知识点 id 重复: ' + pt.id);
      mapPoints.set(pt.id, { meta: pt, mod, chapter: ch, order: docOrder++ });
    }
  }
}

// 热点总数（v2：2026 热点知识点）
const hotTotal = [...mapPoints.values()].filter((x) => x.meta.hot2026 === true).length;

// 模块内扁平顺序（供上一篇/下一篇与拓扑排序）
function moduleFlatPoints(mod) {
  const arr = [];
  for (const ch of mod.chapters) for (const pt of ch.points) arr.push(pt);
  return arr;
}

/* ============================================================
 * 解析 Markdown 文件
 * ============================================================ */

const errors = [];
const warnings = [];
function err(file, reason) { errors.push({ file, reason }); }
function warn(file, reason) { warnings.push({ file, reason }); }
function fail(file, reason) {
  console.error('[构建失败] ' + file + '\n  原因: ' + reason);
  process.exit(1);
}

const QUIZ_TYPES = ['single', 'multi', 'judge', 'sort', 'scenario', 'code', 'design', 'reading'];

function extractFrontmatter(text, file) {
  if (!text.startsWith('---')) fail(file, '缺少 frontmatter（文件须以 --- 开头）');
  const end = text.indexOf('\n---', 3);
  if (end < 0) fail(file, 'frontmatter 未闭合');
  const fmText = text.slice(3, end) + '\n';
  const body = text.slice(end + 4);
  let fm;
  try { fm = parseYaml(fmText); } catch (e) { fail(file, 'frontmatter 解析失败: ' + e.message); }
  if (!fm || typeof fm !== 'object') fail(file, 'frontmatter 解析结果为空');
  return { fm, body };
}

function splitSections(body) {
  // 返回 { 生活类比, 动画分镜, 正文讲解 } 的原始 markdown（已剥离 steps/quiz 围栏）
  let work = body;
  let stepsRaw = null;
  let quizRaw = null;

  const stepsM = work.match(/```steps\n([\s\S]*?)\n```/);
  if (stepsM) { stepsRaw = stepsM[1]; work = work.replace(stepsM[0], ''); }
  const quizM = work.match(/```quiz\n([\s\S]*?)\n```/);
  if (quizM) { quizRaw = quizM[1]; work = work.replace(quizM[0], ''); }

  const sections = {};
  const re = /^## +(.+?)\s*$/gm;
  const marks = [];
  let m;
  while ((m = re.exec(work)) !== null) marks.push({ title: m[1].trim(), start: m.index + m[0].length });
  for (let k = 0; k < marks.length; k++) {
    const end = k + 1 < marks.length ? work.lastIndexOf('\n## ', marks[k + 1].start) : work.length;
    sections[marks[k].title] = work.slice(marks[k].start, k + 1 < marks.length ? end : work.length).trim();
  }
  return { sections, stepsRaw, quizRaw };
}

function parseQuiz(quizRaw, file) {
  let list;
  try { list = parseYaml(quizRaw + '\n'); } catch (e) { err(file, 'quiz 围栏解析失败: ' + e.message); return []; }
  if (!Array.isArray(list)) { err(file, 'quiz 围栏必须是列表'); return []; }
  return list;
}

function validIndexArray(v, len, file, qTag, field) {
  if (!Array.isArray(v) || v.length === 0) { err(file, qTag + field + ' 必须是非空下标数组'); return false; }
  const seen = new Set();
  for (const x of v) {
    if (!Number.isInteger(x) || x < 0 || x >= len) { err(file, qTag + field + ' 含越界下标 ' + JSON.stringify(x) + '（选项数 ' + len + '）'); return false; }
    if (seen.has(x)) { err(file, qTag + field + ' 含重复下标 ' + x); return false; }
    seen.add(x);
  }
  return true;
}

const parsedFiles = [];

for (const filePath of walkMd(CONTENT_DIR)) {
  const rel = path.relative(CONTENT_DIR, filePath);
  currentParseFile = rel;
  const dir = path.dirname(rel);
  const base = path.basename(rel, '.md');
  const text = fs.readFileSync(filePath, 'utf8');
  const { fm, body } = extractFrontmatter(text, rel);
  const { sections, stepsRaw, quizRaw } = splitSections(body);

  // ---- frontmatter 基本字段 ----
  if (fm.id !== base) err(rel, 'frontmatter id "' + fm.id + '" 与文件名不一致');
  const mp = mapPoints.get(fm.id);
  if (!mp) { err(rel, 'frontmatter id "' + fm.id + '" 在知识地图中不存在'); parsedFiles.push({ file: rel, skip: true }); continue; }

  if (fm.level !== mp.meta.level) err(rel, 'level "' + fm.level + '" 与地图 "' + mp.meta.level + '" 不一致');
  if (fm.module !== mp.mod.name) err(rel, 'module "' + fm.module + '" 与地图模块名 "' + mp.mod.name + '" 不一致');

  // prerequisites 与地图一致（集合相等）
  const mdPre = Array.isArray(fm.prerequisites) ? fm.prerequisites : [];
  const mapPre = Array.isArray(mp.meta.prerequisites) ? mp.meta.prerequisites : [];
  const setEq = mdPre.length === mapPre.length && mapPre.every((x) => mdPre.includes(x));
  if (!setEq) err(rel, 'prerequisites [' + mdPre.join(', ') + '] 与地图 [' + mapPre.join(', ') + '] 不一致');

  // 悬空 id：prerequisites + links
  for (const p of mdPre) {
    if (!mapPoints.has(p)) err(rel, 'prerequisites 引用了不存在的 id: ' + p);
  }
  const links = Array.isArray(fm.links) ? fm.links : [];
  for (const l of links) {
    if (!l || typeof l !== 'object' || !l.id) { err(rel, 'links 项缺少 id 字段'); continue; }
    if (!mapPoints.has(l.id)) err(rel, 'links 引用了不存在的 id: ' + l.id);
  }

  // ---- 固定节 ----
  for (const sec of ['生活类比', '动画分镜', '正文讲解']) {
    if (!sections[sec]) err(rel, '缺少固定节「## ' + sec + '」');
  }

  // ---- steps ----
  let steps = [];
  if (!stepsRaw) {
    err(rel, '缺少 ```steps 围栏');
  } else {
    try { steps = parseYaml(stepsRaw + '\n'); } catch (e) { err(rel, 'steps 围栏解析失败: ' + e.message); steps = []; }
    if (!Array.isArray(steps)) { err(rel, 'steps 围栏必须是列表'); steps = []; }
    if (steps.length < 4 || steps.length > 8) warn(rel, 'steps 共 ' + steps.length + ' 步，建议 4-8 步');
    steps.forEach((s, idx) => {
      if (!s || !s.title || !s.desc) err(rel, 'steps[' + idx + '] 缺少 title 或 desc');
    });
  }

  // ---- quiz ----
  let quiz = [];
  if (!quizRaw) {
    warn(rel, '缺少 ```quiz 围栏，该页没有例题');
  } else {
    quiz = parseQuiz(quizRaw, rel);
    quiz.forEach((q, idx) => {
      const qTag = 'quiz[' + idx + '](' + (q && q.type) + '): ';
      if (!q || typeof q !== 'object') { err(rel, 'quiz[' + idx + '] 不是对象'); return; }
      if (!QUIZ_TYPES.includes(q.type)) { err(rel, 'quiz[' + idx + '] 未知题型: ' + JSON.stringify(q.type)); return; }
      if (!q.question) err(rel, qTag + '缺少 question');
      const opts = Array.isArray(q.options) ? q.options : null;

      if (q.type === 'single' || q.type === 'scenario') {
        if (q.type === 'scenario' && !q.scenario) err(rel, qTag + '缺少 scenario');
        if (!opts) { err(rel, qTag + '缺少 options'); return; }
        const a = typeof q.answer === 'string' && /^\d+$/.test(q.answer) ? parseInt(q.answer, 10) : q.answer;
        if (!Number.isInteger(a) || a < 0 || a >= opts.length) err(rel, qTag + 'answer ' + JSON.stringify(q.answer) + ' 越界（选项数 ' + opts.length + '，合法 0..' + (opts.length - 1) + '）');
        if (!q.explain) warn(rel, qTag + '缺少 explain');
      } else if (q.type === 'multi') {
        if (!opts) { err(rel, qTag + '缺少 options'); return; }
        validIndexArray(q.answer, opts.length, rel, qTag, 'answer');
        if (!q.explain) warn(rel, qTag + '缺少 explain');
      } else if (q.type === 'judge') {
        if (typeof q.answer !== 'boolean') err(rel, qTag + 'answer 必须是 true/false，实际 ' + JSON.stringify(q.answer));
        if (!q.explain) warn(rel, qTag + '缺少 explain');
      } else if (q.type === 'sort') {
        if (!opts) { err(rel, qTag + '缺少 options'); return; }
        const ok = validIndexArray(q.answer, opts.length, rel, qTag, 'answer');
        if (ok && Array.isArray(q.answer) && q.answer.length !== opts.length) err(rel, qTag + 'sort answer 长度 ' + q.answer.length + ' 与选项数 ' + opts.length + ' 不符（须为完整排列）');
        if (!q.explain) warn(rel, qTag + '缺少 explain');
      } else if (q.type === 'code') {
        if (!q.entry) err(rel, qTag + '缺少 entry');
        if (!q.solution) err(rel, qTag + '缺少 solution');
        if (!q.starter) warn(rel, qTag + '缺少 starter');
        if (!Array.isArray(q.tests) || q.tests.length === 0) err(rel, qTag + '缺少 tests');
        else {
          if (q.tests.length < 3) warn(rel, qTag + 'tests 仅 ' + q.tests.length + ' 组，建议 ≥3');
          q.tests.forEach((t, ti) => {
            if (!t || !Array.isArray(t.input) || !('expect' in t)) err(rel, qTag + 'tests[' + ti + '] 缺少 input 数组或 expect');
          });
        }
      } else if (q.type === 'design') {
        if (!Array.isArray(q.rubric) || q.rubric.length === 0) err(rel, qTag + '缺少 rubric');
        else if (q.rubric.length < 5 || q.rubric.length > 8) warn(rel, qTag + 'rubric 共 ' + q.rubric.length + ' 条，建议 5-8 条');
        if (!q.reference) err(rel, qTag + '缺少 reference');
      } else if (q.type === 'reading') {
        if (!q.code) err(rel, qTag + '缺少 code');
        if (!q.annotation) err(rel, qTag + '缺少 annotation');
      }
    });
  }

  if (!fm.oneLiner) warn(rel, 'frontmatter 缺少 oneLiner');
  if (!fm.interview || !fm.interview.q || !fm.interview.points) warn(rel, 'frontmatter 缺少 interview.q 或 interview.points');

  // ---- v2：hot2026 与 sources ----
  if (typeof fm.hot2026 !== 'boolean') {
    err(rel, 'frontmatter hot2026 缺失或非布尔（须为 true/false），实际 ' + JSON.stringify(fm.hot2026 === undefined ? '(缺失)' : fm.hot2026));
  } else if (fm.hot2026 !== mp.meta.hot2026) {
    err(rel, 'hot2026 与地图不一致: md=' + fm.hot2026 + ' map=' + mp.meta.hot2026);
  }

  const sources = Array.isArray(fm.sources) ? fm.sources : [];
  if (sources.length < 2) {
    err(rel, 'sources 至少需要 2 条，实际 ' + sources.length + ' 条');
  } else {
    let nonNowcoder = 0;
    sources.forEach((s, i) => {
      if (!s || typeof s !== 'object') { err(rel, 'sources[' + i + '] 不是对象'); return; }
      if (!s.name || typeof s.name !== 'string') err(rel, 'sources[' + i + '] 缺少 name');
      if (!s.url || typeof s.url !== 'string') { err(rel, 'sources[' + i + '] 缺少 url'); return; }
      let u = null;
      try { u = new URL(s.url); } catch (e) { /* 非法 URL */ }
      if (!u || (u.protocol !== 'http:' && u.protocol !== 'https:')) {
        err(rel, 'sources[' + i + '] URL 非法（须为 http/https 绝对地址）: ' + s.url);
        return;
      }
      const host = u.hostname.toLowerCase();
      if (host !== 'nowcoder.com' && !host.endsWith('.nowcoder.com')) nonNowcoder++;
    });
    if (nonNowcoder === 0) err(rel, 'sources 中没有域名非 nowcoder.com 的来源（至少需要 1 条）');
  }

  parsedFiles.push({
    file: rel,
    dir,
    fm,
    mapPoint: mp,
    sections,
    steps: steps.filter((s) => s && s.title && s.desc),
    quiz,
    links: links.filter((l) => l && l.id),
    hot2026: fm.hot2026 === true,
    sources: sources.filter((s) => s && typeof s === 'object' && typeof s.name === 'string' && typeof s.url === 'string'),
  });
}

/* ---- 悬空 id 已在逐文件检查；以下做全集级交叉校验 ---- */
if (errors.length) {
  console.error('[构建失败] 发现 ' + errors.length + ' 处数据错误：');
  for (const e of errors) console.error('  ' + e.file + '\n    - ' + e.reason);
  process.exit(1);
}

/* ============================================================
 * 派生数据：backlinks / 全集索引
 * ============================================================ */

const backlinks = new Map(); // id -> [前置指向它的 id]
for (const [id, mp] of mapPoints) {
  for (const pre of mp.meta.prerequisites || []) {
    if (!backlinks.has(pre)) backlinks.set(pre, []);
    backlinks.get(pre).push(id);
  }
}

function pointHref(id) {
  const mp = mapPoints.get(id);
  return 'content/' + mp.mod.dir + '/' + id + '.html';
}

/* ============================================================
 * 生成 knowledge.js（KB_DATA）
 * ============================================================ */

const flat = {};
for (const parsed of parsedFiles) {
  if (parsed.skip) continue;
  const id = parsed.fm.id;
  const mp = parsed.mapPoint;
  flat[id] = {
    id,
    title: mp.meta.title,
    level: mp.meta.level,
    prerequisites: mp.meta.prerequisites || [],
    estMinutes: mp.meta.estMinutes || 0,
    dir: mp.mod.dir,
    moduleId: mp.mod.id,
    moduleName: mp.mod.name,
    moduleColor: mp.mod.color,
    chapterId: mp.chapter.id,
    chapterTitle: mp.chapter.title,
    oneLiner: parsed.fm.oneLiner || '',
    links: parsed.links.map((l) => ({ id: l.id, reason: l.reason || '' })),
    interview: parsed.fm.interview ? { q: parsed.fm.interview.q, points: parsed.fm.interview.points } : null,
    backlinks: backlinks.get(id) || [],
    quizCount: parsed.quiz.length,
    hot2026: parsed.hot2026,
    sources: parsed.sources,
    href: pointHref(id),
  };
}

const edges = [];
for (const [id, mp] of mapPoints) {
  for (const pre of mp.meta.prerequisites || []) edges.push([pre, id]);
}

const KB_DATA = {
  version: map.version,
  title: map.title,
  levels: map.levels,
  modules: map.modules.map((mod) => ({
    id: mod.id,
    name: mod.name,
    dir: mod.dir,
    type: mod.type,
    color: mod.color,
    summary: mod.summary,
    chapters: mod.chapters.map((ch) => ({
      id: ch.id,
      title: ch.title,
      points: ch.points.map((pt) => ({ id: pt.id, title: pt.title, level: pt.level, prerequisites: pt.prerequisites || [], estMinutes: pt.estMinutes || 0, hot2026: pt.hot2026 === true })),
    })),
  })),
  flat,
  edges,
  total: Object.keys(flat).length,
};

/* ============================================================
 * HTML 页面骨架（公共头尾）
 * ============================================================ */

function pageFooter() {
  return '<footer class="site-footer"><div class="wrap">' + esc(FOOTER) + '</div></footer>';
}

function pageShell({ root, active, total, title, desc, bodyClass, content, scripts, withData }) {
  const items = [['index.html', '知识地图', 'map'], ['path.html', '学习路径', 'path'], ['trend.html', '2026 趋势', 'trend'], ['review.html', '复习中心', 'review']];
  const nav = items.map(([href, label, key]) =>
    '<a href="' + root + href + '"' + (active === key ? ' class="active" aria-current="page"' : '') + '>' + label + '</a>'
  ).join('');
  const header = '<header class="site-header"><div class="wrap header-inner">'
    + '<a class="brand" href="' + root + 'index.html">' + SITE_NAME + '</a>'
    + '<nav class="site-nav" aria-label="主导航">' + nav + '</nav>'
    + '<span class="progress-badge" id="kb-progress-badge" data-total="' + total + '" title="已学知识点数">…</span>'
    + '</div></header>';
  const footer = '<footer class="site-footer"><div class="wrap">' + esc(FOOTER) + '</div></footer>';
  const dataTag = withData ? '<script src="' + root + 'assets/data/knowledge.js"><\/script>\n' : '';
  return '<!DOCTYPE html>\n<html lang="zh-CN">\n<head>\n<meta charset="utf-8">\n'
    + '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
    + '<title>' + esc(title) + ' · ' + SITE_NAME + '</title>\n'
    + (desc ? '<meta name="description" content="' + esc(desc) + '">\n' : '')
    + '<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 32 32\'%3E%3Crect width=\'32\' height=\'32\' rx=\'7\' fill=\'%232563eb\'/%3E%3Ctext x=\'16\' y=\'22\' font-size=\'16\' text-anchor=\'middle\' fill=\'%23fff\' font-family=\'sans-serif\'%3E%E7%9F%A5%3C/text%3E%3C/svg%3E">\n'
    + '<link rel="stylesheet" href="' + root + 'assets/css/style.css">\n'
    + '</head>\n<body class="' + bodyClass + '">\n'
    + header + '\n'
    + '<main class="wrap">\n' + content + '\n</main>\n'
    + footer + '\n'
    + '<script src="' + root + 'assets/js/store.js"><\/script>\n'
    + '<script src="' + root + 'assets/js/srs.js"><\/script>\n'
    + dataTag
    + scripts.map((s) => '<script src="' + root + 'assets/js/' + s + '"><\/script>').join('\n') + '\n'
    + '</body>\n</html>\n';
}

const LEVEL_LABEL = { L1: 'L1 基础', L2: 'L2 进阶', L3: 'L3 架构' };

function levelBadge(level) {
  return '<span class="badge level-' + esc(level) + '">' + esc(LEVEL_LABEL[level] || level) + '</span>';
}

/* ============================================================
 * 1) 知识点内容页 site/content/<dir>/<id>.html
 * ============================================================ */

let totalPages = 0;
let totalQuiz = 0;

ensureDir(path.join(SITE, 'content'));

for (const parsed of parsedFiles) {
  if (parsed.skip) continue;
  const id = parsed.fm.id;
  const mp = parsed.mapPoint;
  const mod = mp.mod;
  const dirOut = path.join(SITE, 'content', mod.dir);
  ensureDir(dirOut);

  const root = '../../';
  totalQuiz += parsed.quiz.length;

  // 同域内顺序（上一篇/下一篇）
  const flatPts = moduleFlatPoints(mod);
  const idx = flatPts.findIndex((p) => p.id === id);
  const prev = idx > 0 ? flatPts[idx - 1] : null;
  const next = idx >= 0 && idx < flatPts.length - 1 ? flatPts[idx + 1] : null;

  // 关联卡片
  const chip = (pid) => {
    const t = mapPoints.get(pid).meta.title;
    return '<a class="chip" href="' + root + pointHref(pid) + '">' + esc(t) + '</a>';
  };
  const prereqChips = (mp.meta.prerequisites || []).map(chip).join('');
  const backChips = (backlinks.get(id) || []).map(chip).join('');
  const linkCards = parsed.links.map((l) => {
    const t = mapPoints.get(l.id) ? mapPoints.get(l.id).meta.title : l.id;
    return '<a class="rel-card" href="' + root + pointHref(l.id) + '"><b>' + esc(t) + '</b><span>' + esc(l.reason || '') + '</span></a>';
  }).join('');

  const hasCode = parsed.quiz.some((q) => q.type === 'code');
  const hasDesign = parsed.quiz.some((q) => q.type === 'design');

  const interviewHtml = parsed.fm.interview
    ? '<section class="card interview-card"><h2>面试问法</h2><p class="interview-q">' + esc(parsed.fm.interview.q) + '</p><ul>'
      + String(parsed.fm.interview.points).split('；').filter(Boolean).map((p) => '<li>' + esc(p.trim()) + '</li>').join('') + '</ul></section>'
    : '';

  // v2：参考来源卡（外链一律新窗打开）
  const sourcesHtml = parsed.sources.length
    ? '<section class="card src-card"><h2>参考来源</h2><ul class="src-list">'
      + parsed.sources.map((s) => '<li><a class="src-link" href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer"><b>' + esc(s.name) + '</b><span class="src-url">' + esc(s.url) + '</span></a></li>').join('')
      + '</ul></section>'
    : '';

  const stepsIntro = renderMarkdown(parsed.sections['动画分镜'] || '');

  const content =
    '<nav class="breadcrumb" aria-label="面包屑"><a href="' + root + 'index.html">知识地图</a> / <a href="' + root + 'index.html#mod-' + esc(mod.id) + '">' + esc(mod.name) + '</a> / <span>' + esc(mp.chapter.title) + '</span></nav>\n'
    + '<div class="page-head"><h1>' + esc(mp.meta.title) + '</h1>'
    + '<div class="head-meta">' + levelBadge(mp.meta.level)
    + (parsed.hot2026 ? '<span class="badge badge-hot" title="2026 热点知识点">🔥 2026 热点</span>' : '')
    + '<span class="chip-plain">约 ' + esc(String(mp.meta.estMinutes)) + ' 分钟</span></div></div>\n'
    + (parsed.fm.oneLiner ? '<section class="card oneliner-card"><p>' + esc(parsed.fm.oneLiner) + '</p></section>' : '')
    + '<section class="card"><h2>生活类比</h2>' + renderMarkdown(parsed.sections['生活类比'] || '') + '</section>\n'
    + '<section class="card"><h2>动画演示</h2>' + stepsIntro
    + '<div id="stepper-root" class="stepper" aria-label="动画分镜播放器"></div></section>\n'
    + '<section class="card"><h2>正文讲解</h2>' + renderMarkdown(parsed.sections['正文讲解'] || '') + '</section>\n'
    + '<section class="card quiz-card" id="quiz"><h2>例题<span class="quiz-progress" id="quiz-progress"></span></h2>'
    + '<div id="quiz-root" class="quiz-root"></div></section>\n'
    + '<section class="card rel-section"><h2>关联知识</h2>'
    + ((mp.meta.prerequisites || []).length ? '<h3>前置知识</h3><div class="chips">' + prereqChips + '</div>' : '')
    + (linkCards ? '<h3>延伸关联</h3><div class="rel-grid">' + linkCards + '</div>' : '')
    + (backChips ? '<h3>后继知识</h3><div class="chips">' + backChips + '</div>' : '')
    + (!prereqChips && !linkCards && !backChips ? '<p class="muted">暂无关联</p>' : '')
    + '</section>\n'
    + interviewHtml + '\n'
    + sourcesHtml + '\n'
    + '<nav class="pager" aria-label="上一篇下一篇">'
    + (prev ? '<a class="pager-item prev" href="' + root + pointHref(prev.id) + '"><span>上一篇</span><b>' + esc(prev.title) + '</b></a>' : '<span class="pager-item prev disabled"></span>')
    + (next ? '<a class="pager-item next" href="' + root + pointHref(next.id) + '"><span>下一篇</span><b>' + esc(next.title) + '</b></a>' : '<span class="pager-item next disabled"></span>')
    + '</nav>';

  const pageData = {
    id,
    title: mp.meta.title,
    moduleId: mod.id,
    moduleDir: mod.dir,
    chapterId: mp.chapter.id,
    level: mp.meta.level,
    estMinutes: mp.meta.estMinutes || 0,
    steps: parsed.steps,
    hasCode,
    hasDesign,
    hot2026: parsed.hot2026,
    sources: parsed.sources,
  };

  const scripts = ['stepper.js'];
  if (hasCode) scripts.push('sandbox.js');
  if (hasDesign) scripts.push('design.js');
  scripts.push('quiz.js');

  const html = pageShell({
    root,
    active: '',
    total: mapPoints.size,
    title: mp.meta.title,
    desc: parsed.fm.oneLiner || '',
    bodyClass: 'page-content',
    content,
    scripts,
  })
    .replace('</body>', '<script>window.KB_PAGE=' + jsonForScript(pageData) + ';window.KB_QUIZ=' + jsonForScript(parsed.quiz) + ';</script>\n</body>');

  fs.writeFileSync(path.join(dirOut, id + '.html'), html);
  totalPages++;
}

/* ============================================================
 * 2) 知识导图首页 site/index.html（SVG 静态布点 + 列视图）
 * ============================================================ */

const COL_W = 196;
const COL_GAP = 44;
const NODE_H = 30;
const NODE_GAP = 8;
const CH_HEAD_H = 26;
const CH_GAP = 18;
const MOD_HEAD_H = 52;

function truncLabel(s, n) {
  s = String(s);
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

function buildMindmapSvg() {
  const nodePos = new Map(); // id -> {x, y, w, h}
  let x = 8;
  let maxH = 0;
  const svgParts = [];

  for (const mod of map.modules) {
    let y = MOD_HEAD_H;
    svgParts.push('<g class="mm-mod-head" transform="translate(' + x + ',14)">'
      + '<rect x="0" y="0" width="' + (COL_W - 16) + '" height="30" rx="8" fill="' + mod.color + '" opacity="0.14"/>'
      + '<circle cx="15" cy="15" r="5" fill="' + mod.color + '"/>'
      + '<text x="28" y="20" class="mm-mod-title">' + esc(truncLabel(mod.name, 11)) + '</text></g>');
    y = MOD_HEAD_H;
    for (const ch of mod.chapters) {
      svgParts.push('<text x="' + (x + 2) + '" y="' + (y + 15) + '" class="mm-ch-title">' + esc(truncLabel(ch.title, 13)) + '</text>');
      y += CH_HEAD_H;
      for (const pt of ch.points) {
        nodePos.set(pt.id, { x: x + 2, y, w: COL_W - 20, h: NODE_H });
        y += NODE_H + NODE_GAP;
      }
      y += CH_GAP - NODE_GAP;
    }
    maxH = Math.max(maxH, y);
    x += COL_W + COL_GAP;
  }

  const width = x - COL_GAP + 8;
  const height = maxH + 12;

  // 依赖线（画在节点层下面）
  const edgeParts = [];
  for (const [from, to] of edges) {
    const a = nodePos.get(from);
    const b = nodePos.get(to);
    if (!a || !b) continue;
    const sx = a.x + a.w, sy = a.y + a.h / 2;
    const tx = b.x, ty = b.y + b.h / 2;
    const dx = (tx - sx) || 24;
    edgeParts.push('<path class="mm-edge" data-from="' + esc(from) + '" data-to="' + esc(to) + '" d="M' + sx + ',' + sy + ' C' + (sx + dx * 0.45) + ',' + sy + ' ' + (tx - dx * 0.45) + ',' + ty + ' ' + tx + ',' + ty + '"/>');
  }

  const nodeParts = [];
  for (const [id, p] of nodePos) {
    const meta = mapPoints.get(id);
    nodeParts.push('<g class="mm-node" data-id="' + esc(id) + '" transform="translate(' + p.x + ',' + p.y + ')">'
      + '<title>' + esc(meta.meta.title) + '</title>'
      + '<rect width="' + p.w + '" height="' + p.h + '" rx="8"/>'
      + '<text x="10" y="20">' + esc(truncLabel(meta.meta.title, 13)) + '</text>'
      + '<text class="mm-node-level" x="' + (p.w - 6) + '" y="20">' + esc(meta.meta.level) + '</text>'
      + (meta.meta.hot2026
        ? '<circle class="mm-node-hot-dot" cx="' + (p.w - 2) + '" cy="0" r="8"/><text class="mm-node-hot" x="' + (p.w - 2) + '" y="3.5" text-anchor="middle">🔥</text>'
        : '')
      + '</g>');
  }

  return '<svg id="mindmap-svg" class="mindmap-svg" width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="知识导图">'
    + '<g id="mm-viewport"><g class="mm-edges">' + edgeParts.join('') + '</g><g class="mm-nodes">' + nodeParts.join('') + '</g></g></svg>';
}

function buildListView() {
  const out = [];
  for (const mod of map.modules) {
    const count = moduleFlatPoints(mod).length;
    out.push('<details class="lv-mod" id="mod-' + esc(mod.id) + '">');
    out.push('<summary><span class="lv-dot" data-mod="' + esc(mod.id) + '"></span><span class="lv-name">' + esc(mod.name) + '</span><span class="lv-count" data-mod-count="' + esc(mod.id) + '">0/' + count + '</span></summary>');
    out.push('<div class="lv-body">');
    for (const ch of mod.chapters) {
      out.push('<div class="lv-chapter"><div class="lv-chapter-title">' + esc(ch.title) + '</div><ul class="lv-points">');
      for (const pt of ch.points) {
        out.push('<li><a href="' + pointHref(pt.id) + '"><span class="lv-dot" data-point="' + esc(pt.id) + '"></span><span class="lv-point-title">' + esc(pt.title) + '</span>'
          + (pt.hot2026 ? '<span class="hot-flag" title="2026 热点">🔥</span>' : '')
          + '<span class="lv-meta">' + esc(pt.level) + ' · ' + esc(String(pt.estMinutes)) + 'min</span></a></li>');
      }
      out.push('</ul></div>');
    }
    out.push('</div></details>');
  }
  return out.join('\n');
}

const indexContent =
  '<section class="hero"><h1>知识地图</h1><p class="muted">' + esc(map.audience || '') + ' · ' + esc(String(mapPoints.size)) + ' 个知识点 · ' + esc(String(totalQuiz)) + ' 道交互例题</p></section>\n'
  + '<section class="stats-bar" id="stats-bar">'
  + '<div class="stat"><b id="st-total">' + mapPoints.size + '</b><span>总点数</span></div>'
  + '<div class="stat"><b id="st-learned">0</b><span>已学</span></div>'
  + '<div class="stat"><b id="st-due">0</b><span>待复习</span></div>'
  + '<div class="stat"><b id="st-hot">' + hotTotal + '</b><span>热点</span></div>'
  + '<div class="stat legend"><span class="dot dot-new"></span>未学 <span class="dot dot-learned"></span>已学 <span class="dot dot-due"></span>待复习</div>'
  + '</section>\n'
  + '<section class="domain-progress" id="domain-progress" aria-label="各域进度"></section>\n'
  + '<div class="view-switch"><button id="btn-view-map" class="btn btn-sm" type="button">导图视图</button><button id="btn-view-list" class="btn btn-sm" type="button">列表视图</button></div>\n'
  + '<section id="map-view" class="card map-card">'
  + '<div class="mindmap-toolbar"><button id="mm-fit" class="btn btn-sm" type="button">适配容器</button><button id="mm-reset" class="btn btn-sm" type="button">重置视图</button><span class="muted" id="mm-zoom-label">100%</span><span class="muted hide-sm">滚轮/双指缩放 · 拖拽平移 · 点击节点查看详情</span></div>'
  + '<div class="mindmap-viewport" id="mindmap-viewport">' + buildMindmapSvg() + '</div>'
  + '<div class="mm-pop" id="mm-pop" hidden>'
  + '<div class="mm-pop-head"><span class="badge" id="mm-pop-level"></span><b id="mm-pop-title"></b><span class="badge badge-hot" id="mm-pop-hot" hidden>🔥 2026 热点</span></div>'
  + '<p id="mm-pop-oneliner" class="muted"></p>'
  + '<div class="mm-pop-actions"><a id="mm-pop-go" class="btn btn-primary btn-sm" href="#">进入学习</a><button id="mm-pop-path" class="btn btn-sm" type="button">依赖路径</button><button id="mm-pop-close" class="btn btn-sm" type="button" aria-label="关闭">✕</button></div>'
  + '</div>'
  + '</section>\n'
  + '<section id="list-view" class="list-view" hidden>' + buildListView() + '</section>\n';

fs.writeFileSync(path.join(SITE, 'index.html'), pageShell({
  root: './',
  active: 'map',
  withData: true,
  total: mapPoints.size,
  title: '知识地图',
  desc: '后端知识全景导图：' + map.modules.length + ' 个领域、' + mapPoints.size + ' 个知识点',
  bodyClass: 'page-index',
  content: indexContent,
  scripts: ['mindmap.js'],
}));

/* ============================================================
 * 3) 学习路径 site/path.html
 * ============================================================ */

function topoSortInModule(mod) {
  // Kahn 拓扑排序：仅考虑模块内先修；外部先修视为已满足（排在更早模块）
  const pts = moduleFlatPoints(mod);
  const inMod = new Set(pts.map((p) => p.id));
  const indeg = new Map();
  const dependents = new Map();
  for (const p of pts) {
    const internal = (p.prerequisites || []).filter((q) => inMod.has(q));
    indeg.set(p.id, internal.length);
    for (const q of internal) {
      if (!dependents.has(q)) dependents.set(q, []);
      dependents.get(q).push(p.id);
    }
  }
  const queue = pts.filter((p) => indeg.get(p.id) === 0).map((p) => p.id);
  const out = [];
  while (queue.length) {
    const id = queue.shift();
    out.push(id);
    for (const nxt of dependents.get(id) || []) {
      indeg.set(nxt, indeg.get(nxt) - 1);
      if (indeg.get(nxt) === 0) queue.push(nxt);
    }
  }
  // 兜底：环或异常时补齐剩余（按地图顺序）
  for (const p of pts) if (!out.includes(p.id)) out.push(p.id);
  return out.map((id) => mapPoints.get(id).meta);
}

function pathItemHtml(pt, mod, externalPre) {
  const chips = (externalPre || []).map((pid) =>
    '<a class="chip chip-pre" href="' + pointHref(pid) + '" title="先修：' + esc(mapPoints.get(pid).meta.title) + '">先修 · ' + esc(truncLabel(mapPoints.get(pid).meta.title, 10)) + '</a>'
  ).join('');
  const hot = pt.hot2026 === true;
  return '<li class="path-item"' + (hot ? ' data-hot="1"' : '') + ' data-point="' + esc(pt.id) + '" data-minutes="' + (pt.estMinutes || 0) + '">'
    + '<label class="path-check"><input type="checkbox" data-learn-toggle="' + esc(pt.id) + '" aria-label="标记已学：' + esc(pt.title) + '"><span class="checkbox-ui" aria-hidden="true"></span></label>'
    + '<a class="path-link" href="' + pointHref(pt.id) + '">' + levelBadge(pt.level) + '<b>' + esc(pt.title) + '</b></a>'
    + (hot ? '<span class="hot-flag" title="2026 热点">🔥</span>' : '')
    + chips
    + '<span class="path-min">' + esc(String(pt.estMinutes || 0)) + ' 分钟</span></li>';
}

const skeletonMods = map.modules.filter((m) => m.type === 'skeleton');
const languageMods = map.modules.filter((m) => m.type === 'language');

const mainSections = [];
for (const mod of skeletonMods) {
  const ordered = topoSortInModule(mod);
  const groups = [['L1', []], ['L2', []], ['L3', []]];
  for (const pt of ordered) {
    const g = groups.find((x) => x[0] === pt.level);
    if (g) g[1].push(pt);
  }
  const body = groups.filter(([, arr]) => arr.length).map(([lv, arr]) =>
    '<div class="path-group"><h4>' + esc(LEVEL_LABEL[lv] || lv) + '</h4><ul class="path-list">'
    + arr.map((pt) => pathItemHtml(pt, mod, [])).join('') + '</ul></div>'
  ).join('');
  mainSections.push('<details class="path-mod" open><summary><span class="lv-dot" data-mod="' + esc(mod.id) + '"></span><b>' + esc(mod.name) + '</b><span class="muted">' + esc(mod.summary || '') + '</span><span class="lv-count" data-mod-count="' + esc(mod.id) + '">0/' + ordered.length + '</span></summary>' + body + '</details>');
}

const langSections = [];
for (const mod of languageMods) {
  const ordered = topoSortInModule(mod);
  const inMod = new Set(moduleFlatPoints(mod).map((p) => p.id));
  const body = '<ul class="path-list">' + ordered.map((pt) => {
    const external = (pt.prerequisites || []).filter((q) => !inMod.has(q) && mapPoints.has(q));
    return pathItemHtml(pt, mod, external);
  }).join('') + '</ul>';
  langSections.push('<details class="path-mod" open><summary><span class="lv-dot" data-mod="' + esc(mod.id) + '"></span><b>' + esc(mod.name) + '</b><span class="muted">' + esc(mod.summary || '') + '</span><span class="lv-count" data-mod-count="' + esc(mod.id) + '">0/' + ordered.length + '</span></summary>' + body + '</details>');
}

// 路径页热点计数（骨架域 + 语言域，AI 域不在路径页中）
const pathHotTotal = skeletonMods.concat(languageMods)
  .reduce((s, m) => s + moduleFlatPoints(m).filter((p) => p.hot2026 === true).length, 0);

const pathContent =
  '<section class="hero"><h1>学习路径</h1><p class="muted">先走完 8 个骨架域打好地基，再任选一条语言线深入</p></section>\n'
  + '<section class="card path-summary"><div class="stat"><b id="path-total-min">' + skeletonMods.reduce((s, m) => s + moduleFlatPoints(m).reduce((a, p) => a + (p.estMinutes || 0), 0), 0) + '</b><span>主线总分钟</span></div>'
  + '<div class="stat"><b id="path-done">0</b><span>已学知识点</span></div>'
  + '<div class="stat"><b id="path-done-min">0</b><span>已学分钟</span></div>'
  + '<div class="path-progress-bar"><div class="bar"><i id="path-bar" style="width:0%"></i></div><span id="path-bar-label" class="muted">0%</span></div></section>\n'
  + '<div class="path-toolbar"><label class="path-check path-filter"><input type="checkbox" id="path-hot-only"><span class="checkbox-ui" aria-hidden="true"></span><span>只看 2026 热点（' + pathHotTotal + '）</span></label></div>\n'
  + '<h2 class="path-line-title">后端主线（8 个骨架域）</h2>\n' + mainSections.join('\n')
  + '<h2 class="path-line-title">语言专线（任选其一深入）</h2>\n' + langSections.join('\n');

fs.writeFileSync(path.join(SITE, 'path.html'), pageShell({
  root: './',
  active: 'path',
  withData: true,
  total: mapPoints.size,
  title: '学习路径',
  desc: '后端主线与语言专线的推荐学习顺序',
  bodyClass: 'page-path',
  content: pathContent,
  scripts: ['path.js'],
}));

/* ============================================================
 * 4) 复习中心 site/review.html（三 Tab，运行时渲染）
 * ============================================================ */

const reviewContent =
  '<section class="hero"><h1>复习中心</h1><p class="muted">SM-2 间隔重复 · 错题本 · 学习统计</p></section>\n'
  + '<div class="tabs" role="tablist">'
  + '<button class="tab-btn active" id="tab-btn-due" data-tab="due" role="tab" aria-selected="true">今日复习</button>'
  + '<button class="tab-btn" id="tab-btn-wrong" data-tab="wrong" role="tab" aria-selected="false">错题本</button>'
  + '<button class="tab-btn" id="tab-btn-stats" data-tab="stats" role="tab" aria-selected="false">学习统计</button>'
  + '</div>\n'
  + '<section class="tab-panel" id="tab-due" role="tabpanel"></section>\n'
  + '<section class="tab-panel" id="tab-wrong" role="tabpanel" hidden></section>\n'
  + '<section class="tab-panel" id="tab-stats" role="tabpanel" hidden></section>\n';

fs.writeFileSync(path.join(SITE, 'review.html'), pageShell({
  root: './',
  active: 'review',
  withData: true,
  total: mapPoints.size,
  title: '复习中心',
  desc: '今日到期复习、错题重做与学习统计',
  bodyClass: 'page-review',
  content: reviewContent,
  scripts: ['review.js'],
}));

/* ============================================================
 * 4.5) 2026 趋势页 site/trend.html
 *   上半部：hot2026 知识点按域聚合；下半部：docs/research/*.md
 *   「## 2026 趋势清单」小节。行格式：
 *   - 趋势名 | 一句话依据 | URL(可多个，；分隔) | 状态(已核验/未直接访问原站)
 *   第 2/4 列可缺省；解析失败的行跳过并计警告，不阻断构建
 * ============================================================ */

const RESEARCH_DIR = path.join(DOCS, 'research');
const TREND_AS_OF = '截至 2026-09';
const TREND_URL_RE = /https?:\/\/[^\s|；;，，（）"'<>]+/g;

function extractTrendSection(text) {
  const lines = text.split('\n');
  let start = -1;
  for (let k = 0; k < lines.length; k++) {
    if (/^## *2026 *趋势清单/.test(lines[k].trim())) { start = k + 1; break; }
  }
  if (start < 0) return null;
  const out = [];
  for (let k = start; k < lines.length; k++) {
    if (/^## /.test(lines[k].trim())) break;
    out.push(lines[k]);
  }
  return out.join('\n');
}

function parseTrendItems(sectionText, fileName) {
  const items = [];
  for (const rawLine of sectionText.split('\n')) {
    const t = rawLine.trim();
    if (!t || !t.startsWith('- ')) continue;
    const content = t.slice(2).trim();
    if (/^趋势名\s*\|/.test(content)) continue; // 格式图例行，静默跳过
    const parts = content.split('|').map((s) => s.trim());
    const urls = [];
    const descs = [];
    let status = '';
    for (let k = 1; k < parts.length; k++) {
      const p = parts[k];
      if (!p) continue;
      const found = p.match(TREND_URL_RE);
      if (found && found.length) { for (const u of found) if (urls.indexOf(u) < 0) urls.push(u); continue; }
      if (/已核验|未直接访问原站/.test(p)) {
        status = p.replace(/^状态\s*[(（]\s*已核验\s*\/\s*未直接访问原站\s*[)）]\s*[:：]?\s*/, '');
        continue;
      }
      descs.push(p.replace(/^(一句话依据|依据|说明)\s*[:：]\s*/, ''));
    }
    if (!parts[0] || urls.length === 0) {
      warn('docs/research/' + fileName, '趋势清单行无法解析（缺少趋势名或 URL），已跳过: ' + t.slice(0, 60));
      continue;
    }
    items.push({
      name: parts[0],
      why: descs.join('；'),
      urls,
      status,
      unverified: /未直接访问原站/.test(status),
    });
  }
  return items;
}

const trendByModule = [];
let trendItemCount = 0;
for (const mod of map.modules) {
  const rf = path.join(RESEARCH_DIR, mod.name + '.md');
  if (!fs.existsSync(rf)) { warn('docs/research', '缺少调研文件 ' + mod.name + '.md，趋势页跳过该域'); continue; }
  const section = extractTrendSection(fs.readFileSync(rf, 'utf8'));
  if (section === null) { warn('docs/research/' + mod.name + '.md', '未找到「## 2026 趋势清单」小节'); continue; }
  const items = parseTrendItems(section, mod.name + '.md');
  trendByModule.push({ mod, items });
  trendItemCount += items.length;
}

const hotSections = [];
for (const mod of map.modules) {
  const pts = [];
  for (const ch of mod.chapters) for (const pt of ch.points) if (pt.hot2026 === true) pts.push(pt);
  if (!pts.length) continue;
  const cards = pts.map((pt) =>
    '<a class="trend-card" href="' + pointHref(pt.id) + '">'
    + '<span class="trend-card-top">' + levelBadge(pt.level) + '<span class="trend-card-min">约 ' + esc(String(pt.estMinutes || 0)) + ' 分钟</span></span>'
    + '<b>' + esc(pt.title) + '</b>'
    + '<span class="trend-oneliner">' + esc((flat[pt.id] && flat[pt.id].oneLiner) || '') + '</span>'
    + '</a>'
  ).join('');
  hotSections.push('<section class="card trend-mod"><h3>' + esc(mod.name)
    + '<span class="badge trend-mod-count">' + pts.length + '</span></h3>'
    + '<div class="trend-grid">' + cards + '</div></section>');
}

const trendSections = trendByModule.filter((x) => x.items.length).map(({ mod, items }) =>
  '<section class="card"><h3>' + esc(mod.name)
  + '<span class="badge trend-mod-count">' + items.length + '</span></h3><ul class="trend-items">'
  + items.map((it) =>
      '<li class="trend-item">'
      + '<div class="trend-item-head"><b class="trend-name">' + esc(it.name) + '</b>'
      + (it.status ? '<span class="trend-status' + (it.unverified ? ' unverified' : '') + '">' + esc(it.status) + '</span>' : '')
      + '</div>'
      + (it.why ? '<p class="trend-why">' + esc(it.why) + '</p>' : '')
      + '<span class="trend-urls">' + it.urls.map((u) => '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(u) + '</a>').join('') + '</span>'
      + (it.unverified ? '<span class="trend-note">注：该条目标注「未直接访问原站」，依据来自检索摘要或第三方转述，请以原文为准。</span>' : '')
      + '</li>'
    ).join('')
  + '</ul></section>'
).join('\n');

const trendContent =
  '<section class="hero"><h1>2026 趋势</h1><p class="muted">2026 热点知识点聚合 · 各域调研趋势清单 · ' + TREND_AS_OF + '</p></section>\n'
  + '<section class="stats-bar">'
  + '<div class="stat"><b data-hot-total="' + hotTotal + '">' + hotTotal + '</b><span>热点知识点</span></div>'
  + '<div class="stat"><b>' + map.modules.length + '</b><span>覆盖领域</span></div>'
  + '<div class="stat"><b>' + trendItemCount + '</b><span>趋势条目</span></div>'
  + '</section>\n'
  + '<h2 id="hot-points" class="trend-section-title">热点知识点（' + hotTotal + '）</h2>\n'
  + hotSections.join('\n') + '\n'
  + '<h2 id="trend-list" class="trend-section-title">调研趋势清单（' + TREND_AS_OF + '）</h2>\n'
  + trendSections + '\n';

fs.writeFileSync(path.join(SITE, 'trend.html'), pageShell({
  root: './',
  active: 'trend',
  total: mapPoints.size,
  title: '2026 趋势',
  desc: '2026 热点知识点与各域调研趋势清单（截至 2026-09）',
  bodyClass: 'page-trend',
  content: trendContent,
  scripts: [],
}));

/* ============================================================
 * 5) 404 回退页
 * ============================================================ */

const notFoundContent =
  '<section class="card notfound"><h1>404</h1><p>这个页面不存在或已被移动。</p>'
  + '<p><a class="btn btn-primary" href="index.html">回到知识地图</a></p></section>';

fs.writeFileSync(path.join(SITE, '404.html'), pageShell({
  root: './',
  active: '',
  total: mapPoints.size,
  title: '页面不存在',
  desc: '',
  bodyClass: 'page-404',
  content: notFoundContent,
  scripts: [],
}));

/* ============================================================
 * 6) knowledge.js 与静态资源
 * ============================================================ */

ensureDir(path.join(SITE, 'assets', 'data'));
fs.writeFileSync(path.join(SITE, 'assets', 'data', 'knowledge.js'),
  '/* 由 tools/build.mjs 生成，请勿直接修改 */\nwindow.KB_DATA=' + jsonForScript(KB_DATA) + ';\n');

copyDir(ASSETS_SRC, path.join(SITE, 'assets'));

/* ============================================================
 * 统计输出
 * ============================================================ */

console.log('构建完成：');
console.log('  知识点内容页: ' + totalPages + ' 个');
console.log('  例题总数: ' + totalQuiz + ' 道');
console.log('  2026 热点: ' + hotTotal + ' 个 / 趋势条目: ' + trendItemCount + ' 条');
console.log('  页面: index.html / path.html / trend.html / review.html / 404.html');
console.log('  数据: assets/data/knowledge.js（' + Object.keys(flat).length + ' 个知识点索引, ' + edges.length + ' 条依赖边）');
console.log('  静态资源: assets/css/style.css + assets/js/*.js');
if (warnings.length) {
  console.log('警告 ' + warnings.length + ' 条：');
  for (const w of warnings) console.log('  ' + w.file + ': ' + w.reason);
} else {
  console.log('警告 0 条');
}
