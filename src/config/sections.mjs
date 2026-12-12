/**
 * 公开目录按主题分志，内容集合继续按条目资料的类型校验。
 * 每个目录分组只属于一志。词条用 catalogGroup 指定自己的位置。
 *
 * @typedef {{
 *   key: string,
 *   name: string,
 *   short: string,
 *   code: string,
 *   latin: string,
 *   emblem: string,
 *   spine: string,
 *   art: string,
 *   description: string,
 *   view: 'cards' | 'list' | 'directory',
 *   groups: readonly string[],
 * }} SectionDefinition
 */

/** @satisfies {readonly SectionDefinition[]} */
export const SECTIONS = /** @type {const} */ ([
  {
    key: 'characters',
    name: '人物志',
    short: '人物',
    code: '人',
    latin: 'Personae',
    emblem: 'mask',
    spine: '#5e1a1f',
    art: '/images/sec-characters.webp',
    description: '查阅阿特拉特纳大陆的人物，从阿法察克中央图书馆到各自治区、城镇与组织。',
    view: 'directory',
    groups: [
      '阿法察克', '休伦自治区', '拉科塔自治区', '可可帕自治区', '可多自治区', '克里克自治区', '霍比自治区',
      '阿蒙村', '依扎姆纳', '埃斯普勒奥', '卡姆依', '阿信教',
      '魔法学园', '克里克族', '七大魔法师', '其他人物',
    ],
  },
  {
    key: 'places',
    name: '地理志',
    short: '地理',
    code: '地',
    latin: 'Geographia',
    emblem: 'compass',
    spine: '#12444a',
    art: '/images/sec-places.webp',
    description: '从阿蒙村到书之都阿法察克，查阅大陆的政区、城邑、建筑、山川与天象。',
    view: 'cards',
    groups: ['大陆与政区', '城镇村落', '建筑与场所', '山川与道路', '天象'],
  },
  {
    key: 'culture',
    name: '风土志',
    short: '风土',
    code: '俗',
    latin: 'Gentes',
    emblem: 'loom',
    spine: '#6b3218',
    art: '/images/sec-peoples.webp',
    description: '诸民族的源流与日常，兼收语言文字、问候礼俗、宗教教派与神话信仰。',
    view: 'cards',
    groups: ['民族', '语言文字', '礼俗与生活', '宗教与信仰'],
  },
  {
    key: 'society',
    name: '社会志',
    short: '社会',
    code: '社',
    latin: 'Societas',
    emblem: 'arch',
    spine: '#1c1915',
    art: '/images/sec-organizations.webp',
    description: '从中央图书馆的十二室、司书选拔和馆务制度，到各地的公共机构、学校、商号与制书技艺。',
    view: 'cards',
    groups: ['中央图书馆', '各地图书馆', '司书与馆务制度', '政权与公共机构', '教育研究与社团', '商贸与家族', '制书与修复'],
  },
  {
    key: 'history',
    name: '史事志',
    short: '史事',
    code: '史',
    latin: 'Annales',
    emblem: 'sun',
    spine: '#4a3018',
    art: '/images/sec-history.webp',
    description: '收录古代帝国、战争与建馆，以及本篇发生的史事。传说与年代待考的记述另列。',
    view: 'cards',
    groups: ['早期历史', '战争与建馆', '本篇史事', '传说与年代待考'],
  },
  {
    key: 'books',
    name: '图书志',
    short: '图书',
    code: '书',
    latin: 'Libri',
    emblem: 'book',
    spine: '#1b3a28',
    art: '/images/sec-books.webp',
    description: '收录作中典籍、法典、文学与刊物，兼及书架陈列与馆藏编目用语。',
    view: 'list',
    groups: ['文学与期刊', '法典与宣言', '辞书与论著', '典籍与魔法文献', '馆藏整理与书目', '体裁待考'],
  },
  {
    key: 'magic',
    name: '魔导志',
    short: '魔导',
    code: '术',
    latin: 'Ars Magica',
    emblem: 'star',
    spine: '#1e2856',
    art: '/images/sec-magic.webp',
    description: '收录灵力、体质、魔术与仙技，也可查阅魔导器、日用器物和古代遗物。',
    view: 'cards',
    groups: ['灵力与体质', '魔术与仙技', '魔导器', '器用与遗物'],
  },
  {
    key: 'creatures',
    name: '生灵志',
    short: '生灵',
    code: '灵',
    latin: 'Bestiarium',
    emblem: 'horn',
    spine: '#3b1f40',
    art: '/images/sec-creatures.webp',
    description: '收录大陆的动物、精灵、植物和菌类，兼记原作中具名的生灵。',
    view: 'cards',
    groups: ['动物', '精灵', '植物与菌类', '种属待考'],
  },
]);

export const CONTENT_COLLECTIONS = /** @type {const} */ ([
  'characters', 'places', 'peoples', 'organizations', 'magic', 'books', 'history', 'creatures', 'artifacts', 'glossary',
]);

/** @typedef {(typeof CONTENT_COLLECTIONS)[number]} WikiCollection */
/** @typedef {(typeof SECTIONS)[number]} Section */
/** @typedef {Section['groups'][number]} CatalogGroup */

/** @satisfies {Record<WikiCollection, CatalogGroup | undefined>} */
export const DEFAULT_CATALOG_GROUPS = {
  characters: '其他人物',
  places: '城镇村落',
  peoples: '民族',
  organizations: '政权与公共机构',
  magic: '魔术与仙技',
  books: '体裁待考',
  history: '传说与年代待考',
  creatures: '种属待考',
  artifacts: '器用与遗物',
  glossary: undefined,
};

/** @type {Map<string, Section>} */
const sectionsByGroup = new Map();
for (const section of SECTIONS) {
  for (const group of section.groups) {
    if (sectionsByGroup.has(group)) throw new Error(`目录分组重复：${group}`);
    sectionsByGroup.set(group, section);
  }
}

/** @param {string} group */
export function isCatalogGroup(group) {
  return sectionsByGroup.has(group);
}

/**
 * @param {WikiCollection} collection
 * @param {string} [catalogGroup]
 * @returns {{ section: Section, group: string }}
 */
export function getCatalogPlacement(collection, catalogGroup) {
  const group = catalogGroup ?? DEFAULT_CATALOG_GROUPS[collection];
  const section = group ? sectionsByGroup.get(group) : undefined;
  if (!group || !section) throw new Error(`请为 ${collection} 条目填写有效的 catalogGroup${group ? `（当前为 ${group}）` : ''}`);
  return { section, group };
}

export const LEGACY_CATALOGS = {
  '/peoples/': '/culture/',
  '/organizations/': '/society/',
  '/artifacts/': '/magic/',
  '/glossary/': '/search/',
  '/catalog-index/': '/search/',
};
