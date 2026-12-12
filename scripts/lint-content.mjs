#!/usr/bin/env node
/**
 * 内容体检：npm run lint:content
 *
 * 检查项
 *   ✗ 错误：标题重名、关系 / 名称字段指向自身
 *   ! 提醒：红链（[[…]] 指向不存在的条目）、缺少 summary、
 *           已校条目缺少出处、仍带 sample 标记的条目
 * 并输出各分类、各状态的统计。存在“错误”时以非零码退出，便于接入 CI。
 */
import fs from 'node:fs';
import YAML from 'yaml';
import {
  getWikiIndex,
  resolveName,
  extractWikilinks,
  readWikiDocument,
  wikiDocumentPaths,
  WIKI_REFERENCE_FIELDS,
} from '../src/lib/wiki-index.mjs';
import { SECTIONS } from '../src/config/sections.mjs';

const { entries, collisions } = getWikiIndex();
const errors = [];
const warns = [];
const red = new Map();
const samples = [];

function recordRedLink(name, file) {
  const refs = red.get(name) ?? new Set();
  refs.add(file);
  red.set(name, refs);
}

for (const c of collisions) {
  errors.push(`重名：“${c.name}” 同时是 ${c.a.file} 与 ${c.b.file} 的标题`);
}

for (const e of entries) {
  const { file, data, body } = e;

  if (!data.summary) warns.push(`${e.file}：缺少 summary`);
  if (data.status === 'verified' && !(data.sources?.length) && !/\[\^/.test(body))
    warns.push(`${e.file}：标为“已校”但没有任何出处`);
  if (data.sample) samples.push(e.file);

  const names = [...extractWikilinks(body)];
  for (const k of WIKI_REFERENCE_FIELDS) {
    const v = data[k];
    if (typeof v === 'string') names.push(v);
    else if (Array.isArray(v)) names.push(...v.filter((x) => typeof x === 'string'));
  }
  for (const r of data.relations ?? []) if (r?.to) names.push(r.to);

  for (const n of names) {
    const hit = resolveName(n);
    if (!hit) {
      recordRedLink(n, file);
    } else if (hit === e) {
      errors.push(`${e.file}：引用了自身（“${n}”）`);
    }
  }
}

const researchDir = 'src/content/research';
if (fs.existsSync(researchDir)) {
  for (const file of wikiDocumentPaths(researchDir)) {
    const { data, body } = readWikiDocument(file);
    if (!data.summary) warns.push(`${file}：缺少 summary`);
    for (const n of extractWikilinks(body)) {
      if (!resolveName(n)) recordRedLink(n, file);
    }
  }
}

const mysteriesFile = 'src/data/mysteries.yaml';
if (fs.existsSync(mysteriesFile)) {
  const list = YAML.parse(fs.readFileSync(mysteriesFile, 'utf8')) ?? [];
  for (const item of list) {
    for (const n of item?.related ?? []) {
      if (typeof n === 'string' && !resolveName(n)) recordRedLink(n, mysteriesFile);
    }
  }
}

const by = (s) => entries.filter((e) => (e.data.status ?? 'stub') === s).length;
console.log('\n圕 内容体检\n');
console.log(`条目总数 ${entries.length}　已校 ${by('verified')}　初稿 ${by('draft')}　待考 ${by('stub')}`);
console.log(SECTIONS.map((s) => `${s.name} ${entries.filter((e) => e.section === s.key).length}`).join('　'));

if (red.size) {
  console.log(`\n! 红链 ${red.size} 个（尚未入藏、但已被引用的名称——也是最值得优先撰写的条目）`);
  [...red.entries()]
    .map(([n, files]) => [n, files.size])
    .sort((a, b) => b[1] - a[1])
    .forEach(([n, count]) => console.log(`  ${n}  ← ${count} 个条目引用`));
}
if (samples.length) {
  console.log(`\n! ${samples.length} 个条目仍带 sample（样板）标记——正式核验后请删除该字段`);
  if (process.argv.includes('--verbose')) samples.forEach((f) => console.log('  ' + f));
}
if (warns.length) {
  console.log(`\n! 提醒 ${warns.length} 条`);
  warns.forEach((w) => console.log('  ' + w));
}
if (errors.length) {
  console.log(`\n✗ 错误 ${errors.length} 条`);
  errors.forEach((w) => console.log('  ' + w));
  process.exit(1);
}
console.log('\n✓ 没有发现错误\n');
