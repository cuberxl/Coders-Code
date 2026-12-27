#!/usr/bin/env node
/**
 * 生成首页目录、题解目录页与搜索索引。
 *
 * 扫描 Luogu/、Codeforces/ 下的题解，提取标题（### 行）与难度行，生成：
 *   - assets/search-index.json   （首页搜索框使用，site 绝对路径）
 *   - Luogu/index.md、Codeforces/index.md （目录页，供题解的「返回上一页」使用）
 *   - tmp-index-table.md         （首页目录表，供手工贴入 index.md）
 *
 * 用法：node tools/gen-index.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BASEURL = 'https://cuberxl.github.io/Coders-Code';
const SECTIONS = [
  { dir: 'Luogu', label: '洛谷', title: '洛谷题解' },
  { dir: 'Codeforces', label: 'Codeforces', title: 'Codeforces 题解' },
];

const SKIP = new Set(['.git', '.github', 'assets', '_includes', 'vendor', 'node_modules']);

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (e.name.endsWith('.md') && e.name !== 'index.md') out.push(p);
  }
  return out;
}

function extract(file) {
  const text = fs.readFileSync(file, 'utf8');
  const lines = text.split('\n');

  const head = lines.find(l => /^###\s+/.test(l));
  const title = head ? head.replace(/^###\s+/, '').trim() : path.basename(file, '.md');

  const diffLine = lines.find(l => /难度|Rated/.test(l)) || '';
  let difficulty = '';
  const cm = diffLine.match(/\\color\{(\w+)\}\{([^}]*)\}/);
  if (cm) {
    difficulty = cm[2].replace(/\\\s*/g, ' ').replace(/\s+/g, ' ').trim();
  } else if (/Rated/.test(diffLine)) {
    difficulty = 'Rated ' + diffLine.replace(/^.*?Rated\*{2}[：:]\s*/, '').replace(/\*{2}/g, '').trim();
  }

  const rel = path.relative(ROOT, file).split(path.sep).join('/');
  // 页面里用绝对域名链接，保证在任何层级都能正确跳转
  const url = 'https://cuberxl.github.io/Coders-Code/' + rel.replace(/\.md$/, '').replace(/ /g, '%20');

  return { title, difficulty, url, file: rel };
}

/** Markdown 链接文本里的 [ ] | 需要转义，否则会被当作链接/表格语法 */
function esc(text) {
  return text.replace(/\|/g, '\\|').replace(/\[/g, '\\[').replace(/\]/g, '\\]');
}

const items = [];
const perSection = {};

for (const { dir, label, title } of SECTIONS) {
  const base = path.join(ROOT, dir);
  if (!fs.existsSync(base)) continue;

  const list = walk(base)
    .map(extract)
    .map(x => ({ ...x, section: label }))
    .sort((a, b) => a.file.localeCompare(b.file, 'en', { numeric: true }));

  perSection[dir] = list;
  items.push(...list);
}

// 搜索索引：只含标题 / 难度 / 分区，不塞正文（按需求只检索标题）
const index = items.map(x => ({ t: x.title, d: x.difficulty, s: x.section, u: x.url }));
fs.mkdirSync(path.join(ROOT, 'assets'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'assets', 'search-index.json'), JSON.stringify(index), 'utf8');

// 首页目录表：直接回写 index.md 中 <!-- TABLE:START --> 与 <!-- TABLE:END --> 之间的区域
const homeRows = items.map(x => `| ${x.section} | [${esc(x.title)}](${x.url}) | ${x.difficulty || '-'} |`);
const table = [
  '| 来源 | 题目 | 难度 |',
  '| :--- | :--- | :--- |',
  ...homeRows,
  '',
  `共收录 **${items.length}** 篇题解。`,
].join('\n');

const homePath = path.join(ROOT, 'index.md');
if (fs.existsSync(homePath)) {
  let home = fs.readFileSync(homePath, 'utf8');
  const startMarker = '<!-- TABLE:START -->';
  const endMarker = '<!-- TABLE:END -->';
  if (home.includes(startMarker) && home.includes(endMarker)) {
    // 注释与表格之间必须留空行，否则 kramdown 不会把 | 行识别成表格
    home = home.replace(
      new RegExp(`${startMarker}[\\s\\S]*?${endMarker}`),
      `${startMarker}\n\n${table}\n\n${endMarker}`
    );
    fs.writeFileSync(homePath, home, 'utf8');
  }
}

// 各分区目录页
for (const { dir, label, title } of SECTIONS) {
  const list = perSection[dir] || [];
  const rows = list.map(x => `| [${esc(x.title)}](${x.url}) | ${x.difficulty || '-'} |`);

  const body = [
    `## ${title}`,
    '',
    `[**返回上一页**](${BASEURL}/)`,
    '',
    `[**返回首页**](${BASEURL}/)`,
    '',
    '---',
    '',
    `#### ${title}`,
    '',
    `> 共 ${list.length} 篇题解，按题号排列，点击题目进入对应题解。`,
    '',
    '| 题目 | 难度 |',
    '| :--- | :--- |',
    ...rows,
    '',
  ].join('\n');

  fs.writeFileSync(path.join(ROOT, dir, 'index.md'), body, 'utf8');
}

console.log('已生成 search-index.json、各分区目录页与首页目录表，共 ' + items.length + ' 篇');
