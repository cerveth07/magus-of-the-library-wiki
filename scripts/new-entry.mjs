#!/usr/bin/env node
/**
 * 新建条目
 *   npm run new -- <分类> <文件名> <标题>
 *   npm run new -- characters shio-fumis 希欧·弗米斯
 *
 * 生成 src/content/<分类>/<文件名>.md，内容为该分类的完整 frontmatter 模板。
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { CONTENT_COLLECTIONS, DEFAULT_CATALOG_GROUPS, SECTIONS, isCatalogGroup } from '../src/config/sections.mjs';
import { renderTemplate } from './templates.mjs';

const { positionals: [section, slug, ...titleParts], values } = parseArgs({
  allowPositionals: true,
  options: { group: { type: 'string' } },
});
const title = titleParts.join(' ').trim();

if (!section || !slug || !title) {
  console.log('用法：npm run new -- <条目模板> <文件名> <标题> [--group 目录分组]');
  console.log(`条目模板：${CONTENT_COLLECTIONS.join(', ')}`);
  process.exit(1);
}
if (!CONTENT_COLLECTIONS.includes(section)) {
  console.error(`未知条目模板“${section}”。可选：${CONTENT_COLLECTIONS.join(', ')}`);
  process.exit(1);
}
const catalogGroup = values.group ?? DEFAULT_CATALOG_GROUPS[section];
if (!catalogGroup || !isCatalogGroup(catalogGroup)) {
  console.error('请用 --group 指定目录分组。');
  for (const { name, groups } of SECTIONS) console.error(`${name} ${groups.join('、')}`);
  process.exit(1);
}
if (!/^[a-z0-9][a-z0-9-/]*$/.test(slug)) {
  console.error('文件名请使用小写字母、数字与连字符，如 shio-fumis');
  process.exit(1);
}

const file = path.resolve('src/content', section, `${slug}.md`);
if (fs.existsSync(file)) {
  console.error(`已存在：${path.relative(process.cwd(), file)}`);
  process.exit(1);
}
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, renderTemplate(section, title, { catalogGroup }), 'utf8');
console.log(`✓ 已创建 ${path.relative(process.cwd(), file)}`);
