/**
 * 内容模型（Content Collections）
 * ------------------------------------------------------------------
 * 每个集合对应一种条目模板，一个文件一个条目。公开分志由 catalogGroup 决定。
 * frontmatter 由下面的 schema 校验——字段写错、类型不对时构建会直接报错，
 * 这是保证长期由多人 / AI 协作填充时数据一致性的关键。
 *
 * 字段说明与示例见 CONTRIBUTING.md 与 docs/templates/。
 */
import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob, file } from 'astro/loaders';
import { researchCategories } from './config/research';
import { SECTIONS } from './config/sections.mjs';
import { idFromPath } from './lib/wiki-index.mjs';

/** 话数：允许 12、'20.5'、'50.2' 这类写法 */
const chapter = z.union([z.number(), z.string()]);

/** 名称引用：写条目标题 / 别名即可，存在则自动链接，不存在则显示为纯文本 */
const nameRef = z.string();

const source = z.object({
  /** 话数，如 1、20.5 */
  chapter: chapter.optional(),
  /** 已知题签篇别时，补充在整数话数之后。 */
  part: z.enum(['前篇', '中篇', '中篇 2', '后篇']).optional(),
  /** 单行本卷数 */
  volume: z.number().optional(),
  /** 页码（单行本） */
  page: z.union([z.number(), z.string()]).optional(),
  /** 公开出处名称，如附录、题页或书目名称。 */
  label: z.string().optional(),
  /** 外部资料链接（官方网站、访谈等） */
  url: z.url().optional(),
  note: z.string().optional(),
  /** 出处名称或外链会泄露关键情节时，填首次揭晓的话数。 */
  spoiler: chapter.optional(),
});

const infoboxField = z.enum([
  'peoples', 'languages', 'affiliation', 'assignment', 'position', 'epithet', 'spirit', 'abilities', 'stats', 'leader', 'members',
  'users', 'author', 'heldBy', 'participants', 'owner',
]);

const entryImage = z.object({
  src: z.string().trim().min(1), alt: z.string().trim().min(1), credit: z.string().trim().min(1), color: z.boolean().optional(),
});

/** 所有条目共享的字段 */
const base = z.object({
  /** 条目标题（中文通用译名） */
  title: z.string(),
  /** 日文原名，如 シオ＝フミス */
  original: z.string().optional(),
  /** 罗马字 / 英文名 */
  romaji: z.string().optional(),
  /** 原作别号、通用简称等；异译另存。 */
  aliases: z.array(z.string()).default([]),
  /** 中文他译和本站旧译；保留搜索及旧名链接。 */
  otherTranslations: z.array(z.string()).default([]),
  /** 各版本译名对照：{ source: 'B 站简中版', name: '…' } */
  translations: z.array(z.object({ source: z.string(), name: z.string() })).default([]),
  /** 一句话简介：用于卡片、搜索结果与 SEO 描述 */
  summary: z.string().optional(),
  /** 舆图地区、年表时代等原有资料分组 */
  group: z.string().optional(),
  /** 合并后的正文所在集合与条目 ID，如 places/amun。原文保留，旧地址继续跳转。 */
  mergedInto: z.string().min(1).optional(),
  /** 八志目录里的分组名称 */
  catalogGroup: z.string().optional(),
  /** 有依据的目录顺序，如十二室图表或故事时序 */
  catalogOrder: z.number().optional(),
  /** 分组内排序（越小越靠前） */
  order: z.number().optional(),
  tags: z.array(z.string()).default([]),
  /** 配图：仅限低分辨率局部裁切或有授权的图片，并填写 credit */
  image: entryImage.optional(),
  /** 初登场话数 */
  firstAppearance: chapter.optional(),
  /** 剧情回顾页的页首提示，填该页最晚揭晓的关键信息话数。 */
  spoiler: chapter.optional(),
  /** 会泄露关键情节的信息栏字段，各填首次明确揭晓的话数。 */
  infoboxSpoilers: z.partialRecord(infoboxField, chapter).default({}),
  /** 出处 */
  sources: z.array(source).default([]),
  /** 编纂状态：stub 待考 / draft 初稿 / verified 已校 */
  status: z.enum(['stub', 'draft', 'verified']).default('stub'),
  /** 样板条目（框架演示用，正式填充时请改为 false 或删除） */
  sample: z.boolean().default(false),
  /** 最后更新日期 */
  updated: z.coerce.date().optional(),
  /** 相关条目（名称引用） */
  related: z.array(nameRef).default([]),
  /** 信息栏追加字段：schema 未覆盖的信息写在这里 */
  infobox: z.array(z.object({ label: z.string(), value: z.string() })).default([]),
});

const SPIRIT = ['光', '土', '水', '雷', '树', '炎', '宙', '金', '不明'] as const;

/** 实习生能力评定（原作中的八项数值，0–10） */
const stats = z
  .object({
    忍耐力: z.number().min(0).max(10),
    知识: z.number().min(0).max(10),
    处理能力: z.number().min(0).max(10),
    体力: z.number().min(0).max(10),
    阅读理解: z.number().min(0).max(10),
    注意力: z.number().min(0).max(10),
    洞察力: z.number().min(0).max(10),
    记忆力: z.number().min(0).max(10),
  })
  .partial();

const relation = z.object({
  /** 对方条目（名称引用） */
  to: nameRef,
  /** 关系类型：如 师徒、同期、亲属、上级、宿敌、憧憬 */
  type: z.string(),
  note: z.string().optional(),
  /** 关系在第几话之后才揭示（用于剧透控制） */
  spoiler: chapter.optional(),
});

/** 模板里留空的字段（YAML 读作 null）视为“未填写”，不报错 */
const dropNulls = (v: unknown) =>
  v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null))
    : v;

const collection = <T extends z.ZodRawShape>(key: string, extra: T) =>
  defineCollection({
    loader: glob({
      pattern: '**/[^_]*.{md,mdx}',
      base: `./src/content/${key}`,
      generateId: ({ entry }) => idFromPath(entry),
    }),
    schema: z.preprocess(dropNulls, base.extend(extra)),
  });

const characters = collection('characters', {
  /** 在 catalogGroup 之下依次列出的机构、部门或村镇 */
  catalogPath: z.array(z.string().min(1)).default([]),
  /** 其他有明确依据的目录归属。同组的新路径在揭晓后取代原路径。 */
  catalogPlacements: z.array(z.object({
    group: z.string().refine((group) => SECTIONS.find((section) => section.key === 'characters')?.groups.some((name) => name === group), '未收录的人物志分组'),
    path: z.array(z.string().min(1)).default([]),
    spoiler: chapter.optional(),
  })).refine((placements) => new Set(placements.map(({ group }) => group)).size === placements.length, '同一分组只填写一处归属').default([]),
  /** 民族（名称引用，可多项） */
  peoples: z.array(nameRef).default([]),
  /** 所属机构 / 部门（名称引用） */
  affiliation: z.array(nameRef).default([]),
  /** 实习结束后的分室（名称引用） */
  assignment: nameRef.optional(),
  /** 用 image 作默认立绘，另配一幅有明确阶段的立绘。 */
  portraitPair: z.object({
    primaryLabel: z.string().min(1),
    alternate: entryImage.extend({ label: z.string().min(1) }),
  }).optional(),
  /** 职位 */
  position: z.string().optional(),
  /** 称号，如 “制压者” */
  epithet: z.string().optional(),
  /** 灵力属性 */
  spirit: z.array(z.enum(SPIRIT)).default([]),
  /** 年龄说明，如 “初登场 6 岁 · 本篇 13 岁” */
  age: z.string().optional(),
  gender: z.string().optional(),
  /** 掌握语言 */
  languages: z.array(z.string()).default([]),
  /** 民族和语言列表中单项的揭晓话数，键与原字段中的短语一致。 */
  infoboxItemSpoilers: z.partialRecord(z.enum(['peoples', 'languages']), z.record(z.string(), chapter)).default({}),
  /** 有代表性的特殊能力 / 魔术（名称引用） */
  abilities: z.array(nameRef).default([]),
  stats: stats.optional(),
  relations: z.array(relation).default([]),
});

const places = collection('places', {
  /** 所在地区（名称引用） */
  region: nameRef.optional(),
  /** 类型：城市 / 村落 / 峡谷 / 遗迹 … */
  kind: z.string().optional(),
  /** 别称，如 “图书之都” */
  epithet: z.string().optional(),
  peoples: z.array(nameRef).default([]),
  /** 舆图坐标（百分比，0–100） */
  map: z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) }).optional(),
});

const peoples = collection('peoples', {
  region: z.array(nameRef).default([]),
  languages: z.array(z.string()).default([]),
  /** 外貌特征 */
  appearance: z.string().optional(),
  /** 打招呼方式 */
  greeting: z.string().optional(),
  /** 婚俗 */
  wedding: z.string().optional(),
});

const organizations = collection('organizations', {
  kind: z.string().optional(),
  /** 首长（名称引用） */
  leader: z.array(nameRef).default([]),
  /** 上级机构（名称引用） */
  parent: nameRef.optional(),
  /** 所在地（名称引用） */
  seat: nameRef.optional(),
  members: z.array(nameRef).default([]),
});

const magic = collection('magic', {
  kind: z.string().optional(),
  spirit: z.array(z.enum(SPIRIT)).default([]),
  users: z.array(nameRef).default([]),
});

const books = collection('books', {
  kind: z.string().optional(),
  /** 作中作者（名称引用） */
  author: nameRef.optional(),
  /** 收藏处 */
  heldBy: nameRef.optional(),
});

const history = collection('history', {
  /** 时间描述，如 “约 800 年前” */
  when: z.string().optional(),
  /** 用于排序的年份（相对于本篇开始，过去为负数） */
  year: z.number().optional(),
  places: z.array(nameRef).default([]),
  participants: z.array(nameRef).default([]),
});

const creatures = collection('creatures', {
  kind: z.string().optional(),
  habitat: z.array(nameRef).default([]),
  /** 体型描述 */
  size: z.string().optional(),
});

const artifacts = collection('artifacts', {
  kind: z.string().optional(),
  location: nameRef.optional(),
  owner: nameRef.optional(),
});

const glossary = collection('glossary', {
  /** 读音 / 原文假名 */
  reading: z.string().optional(),
  /** 词类：称谓 / 制度 / 宗教 / 魔术 … */
  kind: z.string().optional(),
});

// ── 数据集合（YAML）──────────────────────────────────────────

/** 年表：src/data/chronicle.yaml */
const chronicle = defineCollection({
  loader: file('src/data/chronicle.yaml'),
  schema: z.object({
    /** 时代（同一时代的事件归为一组） */
    era: z.string(),
    /** 时间描述 */
    when: z.string(),
    /** 排序用年份（相对本篇，过去为负） */
    year: z.number(),
    /** 同一排序年份内的先后 */
    order: z.number().int().default(0),
    title: z.string(),
    summary: z.string().optional(),
    /** 对应条目（名称引用） */
    entry: z.string().optional(),
    chapter: z.union([chapter, z.array(chapter).min(1)]).optional(),
    /** 标题、时间和概述公开，结局等细节按揭晓话数添加。 */
    spoilerDetails: z.array(z.object({ chapter, text: z.string().min(1) })).default([]),
    sources: z.array(z.object({ note: z.string().min(1), url: z.httpUrl(), spoiler: chapter.optional() })).optional(),
    sample: z.boolean().default(false),
  }),
});

/** 出版志：src/data/volumes.yaml */
const volumes = defineCollection({
  loader: file('src/data/volumes.yaml'),
  schema: z.object({
    no: z.number(),
    /** 日版发售日 YYYY-MM-DD */
    jpDate: z.string().optional(),
    /** 简中版发售日 */
    cnDate: z.string().optional(),
    /** 台版繁中发售日 */
    twDate: z.iso.date().optional(),
    /** 封面主色（用于菱形卷标），如 #2f6b3a */
    color: z.string().optional(),
    chapters: z
      .array(
        z.object({
          no: z.number().int().positive(),
          title: z.string().optional(),
          titleJa: z.string().optional(),
        }),
      )
      .default([]),
    sample: z.boolean().default(false),
  }),
});

/** 首页“卡夫那手记”：src/data/notes.yaml */
const notes = defineCollection({
  loader: file('src/data/notes.yaml'),
  schema: z.object({
    text: z.string(),
    entry: z.string().optional(),
    chapter: chapter.optional(),
    spoiler: chapter.optional(),
  }),
});

const archivedResearchCategories = new Set(['作者随笔', '对谈专访', '书评译丛']);

const research = defineCollection({
  loader: glob({
    base: './src/content/research',
    pattern: '**/[^_]*.{md,mdx}',
    generateId: ({ entry }) => idFromPath(entry),
  }),
  schema: z.object({
    title: z.string().min(1),
    category: z.enum(researchCategories),
    summary: z.string().optional(),
    published: z.coerce.date(),
    author: z.string().optional(),
    translator: z.string().optional(),
    originalDate: z.coerce.date().optional(),
    sources: z.array(z.object({ name: z.string().min(1), url: z.httpUrl().optional() })).default([]),
    draft: z.boolean().default(false),
  }).refine(article => article.draft || !archivedResearchCategories.has(article.category) || article.sources.length > 0, {
    message: '作者随笔、对谈专访与书评译丛须注明至少一项原刊或原始出处',
    path: ['sources'],
  }),
});

const mysteries = defineCollection({
  loader: file('src/data/mysteries.yaml'),
  schema: z.object({
    title: z.string(), summary: z.string(), order: z.number(),
    clues: z.array(z.object({ text: z.string(), chapter, spoiler: chapter.optional(), location: z.string().optional() })).min(1),
    unresolved: z.string().optional(),
    related: z.array(nameRef),
  }),
});

export const collections = {
  research,
  mysteries,
  characters,
  places,
  peoples,
  organizations,
  magic,
  books,
  history,
  creatures,
  artifacts,
  glossary,
  chronicle,
  volumes,
  notes,
};
