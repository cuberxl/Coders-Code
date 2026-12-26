#!/usr/bin/env node
/**
 * 给 Luogu/、Codeforces/ 下每个题解页加上「返回上一页 / 返回首页」导航。
 *
 * - 返回上一页 → 所属目录的索引（Luogu/ 或 Codeforces/ 的 index）
 * - 返回首页   → 站点根目录
 *
 * 插入位置：第一个 `### 标题` 行之后（若有 `---` 则放在它之后）。
 * 已存在 `返回首页` 的文件会跳过，可重复执行。
 *
 * 用法：node tools/add-nav.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BASE = 'https://cuberxl.github.io/Coders-Code';
const HOME = BASE + '/';

const SECTIONS = {
  Luogu: BASE + '/Luogu/',
  Codeforces: BASE + '/Codeforces/',
};

const SKIP = new Set(['.git', '.github', 'assets', '_includes', 'vendor', 'node_modules']);

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (e.name.endsWith('.md')) out.push(p);
  }
  return out;
}

let changed = 0;

for (const [dir, parent] of Object.entries(SECTIONS)) {
  const base = path.join(ROOT, dir);
  if (!fs.existsSync(base)) continue;

  for (const file of walk(base)) {
    const text = fs.readFileSync(file, 'utf8');
    if (text.includes('返回首页')) continue;

    const lines = text.split('\n');
    const headIdx = lines.findIndex(l => /^###\s+/.test(l));
    if (headIdx === -1) continue;

    let insertAt = headIdx + 1;
    if (lines[insertAt] && lines[insertAt].trim() === '---') insertAt++;

    lines.splice(
      insertAt, 0,
      '',
      `[**返回上一页**](${parent})`,
      '',
      `[**返回首页**](${HOME})`,
      ''
    );

    fs.writeFileSync(file, lines.join('\n'), 'utf8');
    changed++;
  }
}

console.log('已为 ' + changed + ' 篇题解添加返回导航');
