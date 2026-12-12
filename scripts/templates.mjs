/**
 * 各分类的条目模板（frontmatter 字段与 src/content.config.ts 的 schema 一一对应）。
 * scripts/new-entry.mjs 用它生成新文件；CONTRIBUTING.md 也引用这里的内容。
 */

const common = (title, today, catalogGroup) => `title: ${JSON.stringify(title)}
original:            # 日文原名，如 シオ＝フミス
romaji:              # 罗马字 / 英文名
aliases: []          # 别名、旧译
translations: []     # 各版本译名：- { source: B 站简中版, name: … }
summary:             # 一句话简介（卡片、搜索结果、SEO 使用）
catalogGroup: ${catalogGroup ?? ''} # 公开目录分组
group:               # 舆图地区或年表时代
tags: []
firstAppearance:     # 初登场话数
spoiler:             # 仅剧情回顾页填写最晚剧透话数
status: stub         # stub 待考 / draft 初稿 / verified 已校
updated: ${today}
sources: []          # - { chapter: 1, page: 23, note: … }
related: []`;

const extra = {
  characters: `catalogPath: []     # 目录分组下的机构、部门或村镇，可逐级填写
peoples: []         # 民族（写条目名即可自动链接）
affiliation: []     # 所属机构 / 部门
position:
epithet:            # 称号
spirit: []          # 灵力属性：光 土 水 雷 树 炎 宙 金 不明
age:
gender:
languages: []
abilities: []
# stats: { 忍耐力: 0, 知识: 0, 处理能力: 0, 体力: 0, 阅读理解: 0, 注意力: 0, 洞察力: 0, 记忆力: 0 }
relations: []       # - { to: 希欧·弗米斯, type: 同期, note: … }`,
  places: `region:
kind:               # 城市 / 村落 / 峡谷 / 遗迹 …
epithet:            # 别称，如 图书之都
peoples: []
# map: { x: 50, y: 50 }   # 舆图坐标（百分比）`,
  peoples: `region: []
languages: []
appearance:
greeting:
wedding:`,
  organizations: `kind:
leader: []
parent:
seat:
members: []`,
  magic: `kind:
spirit: []
users: []`,
  books: `kind:
author:
heldBy:`,
  history: `when:               # 时间描述，如 约 95 年前
year:               # 排序用年份（相对本篇开始，过去为负）
places: []
participants: []`,
  creatures: `kind:
habitat: []
size:`,
  artifacts: `kind:
location:
owner:`,
  glossary: `reading:
kind:`,
};

const bodies = {
  characters: (t) => `**${t}**是……

## 生平

## 外貌与性格

## 能力

## 人物关系
`,
  places: (t) => `**${t}**是……

## 地理

## 历史

## 相关人物
`,
  peoples: (t) => `**${t}**是……

## 外貌

## 语言

## 习俗

## 历史
`,
  history: (t) => `**${t}**是……

## 经过

## 影响
`,
};

/** 去掉空值行，生成干净的 frontmatter */
function tidy(yaml) {
  return yaml
    .split('\n')
    .filter((l) => !/^\w+:\s*(#.*)?$/.test(l))
    .join('\n');
}

export function renderTemplate(section, title, { keepEmpty = true, catalogGroup } = {}) {
  const today = new Date().toISOString().slice(0, 10);
  let fm = `${common(title, today, catalogGroup)}\n${extra[section] ?? ''}`.trim();
  if (!keepEmpty) fm = tidy(fm);
  const body = (bodies[section] ?? ((t) => `**${t}**是……\n`))(title);
  return `---\n${fm}\n---\n\n${body}`;
}
