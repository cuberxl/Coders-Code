#!/usr/bin/env node
/**
 * 推送前的静态检查：
 *   1. Liquid 语法风险（代码块里的 {{ 或 {%）
 *   2. Markdown 站内链接是否指向存在的文件
 *   3. 搜索索引与目录页是否和题解目录同步
 *
 * 用法：node tools/check-site.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BASE = 'https://cuberxl.github.io/Coders-Code/';
const SKIP = new Set(['.git', '.github', 'assets', '_includes', 'vendor', 'node_modules']);

function allMd(dir = ROOT) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...allMd(p));
    else if (e.name.endsWith('.md')) out.push(p);
  }
  return out;
}

const problems = [];
const files = allMd();

// 1. Liquid 风险
for (const f of files) {
  const lines = fs.readFileSync(f, 'utf8').split('\n');
  let inCode = false;
  lines.forEach((l, i) => {
    if (l.trimStart().startsWith('```')) { inCode = !inCode; return; }
    if (inCode && /\{\{|\{%/.test(l)) {
      problems.push(`Liquid 风险 ${path.relative(ROOT, f)}:${i + 1}`);
    }
  });
}

// 2. 站内链接
const exists = new Set(
  files.map(f => BASE + path.relative(ROOT, f).split(path.sep).join('/').replace(/\.md$/, ''))
);
exists.add(BASE); // 站点首页 index.md
for (const dir of ['Luogu', 'Codeforces']) {
  exists.add(BASE + dir + '/');
}
for (const f of files) {
  const text = fs.readFileSync(f, 'utf8');
  for (const m of text.matchAll(/\]\((https:\/\/cuberxl\.github\.io\/Coders-Code\/[^)\s]*)\)/g)) {
    const url = m[1].replace(/%20/g, ' ');
    if (!exists.has(url)) {
      problems.push(`死链 ${path.relative(ROOT, f)} -> ${m[1]}`);
    }
  }
}

// 3. 索引与目录一致性
const indexPath = path.join(ROOT, 'assets', 'search-index.json');
if (!fs.existsSync(indexPath)) {
  problems.push('缺少 assets/search-index.json');
} else {
  const index = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
  const problemCount = files.filter(f => /Luogu|Codeforces/.test(f) && path.basename(f) !== 'index.md').length;
  if (index.length !== problemCount) {
    problems.push(`搜索索引 ${index.length} 条，题解 ${problemCount} 篇，不一致（请先运行 node tools/gen-index.js）`);
  }
}

if (problems.length === 0) {
  console.log('✓ 静态检查通过（' + files.length + ' 个 md 文件）');
  process.exit(0);
}
console.error('✗ 发现 ' + problems.length + ' 个问题：');
problems.forEach(p => console.error('  ' + p));
process.exit(1);
