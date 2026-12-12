/**
 * 站点级配置。改这里即可影响全站的标题、页脚、仓库链接等。
 * 本文件为纯 JS（带 JSDoc），以便 astro.config.mjs 与构建脚本也能直接读取。
 */
export const SITE = {
  /** 站点正式地址；部署时可用环境变量 SITE_URL 覆盖 */
  url: 'https://maguslib.top',
  name: '图书馆的大魔法师 中文百科',
  title: '图书馆的大魔法师',
  latin: 'Magus of the Library',
  description:
    '《图书馆的大魔法师》（圕の大魔術師）非官方中文百科：汇辑人物、地理、民族、魔术、典籍与编年，以卡夫那治书之道整理阿特拉特纳大陆的万物知识。',
  /** 首页题句：按站长选择保留旧版中文文案，不作为原作引文。 */
  homeMotto: '保护书籍，即是保护世界',
  /** 页脚站点题句，与首页相同，不标作原文直引。 */
  motto: { text: '保护书籍，即是保护世界', source: '站点题句' },
  repo: {
    url: 'https://github.com/cerveth07/magus-of-the-library-wiki',
    branch: 'main',
    /** 内容目录在仓库中的路径，用于生成“在 GitHub 上编辑” */
    contentDir: 'src/content',
  },
  /** 仅适用于本站原创百科词条正文。 */
  license: { name: 'CC BY-NC-SA 4.0', url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans' },
  copyright: '《圕の大魔術師》© 泉光／講談社。',
  /** 公开联系 / 版权下架联络邮箱；也可在部署环境变量 CONTACT_EMAIL 中设置 */
  contactEmail: 'magus_library_wiki@163.com',
  /** 每页 HTML lang */
  lang: 'zh-CN',
  /** 连载话目索引；单行本已收录的话目见 volumes.yaml。 */
  serial: {
    latestChapter: 58,
    magazine: '讲谈社《good! Afternoon》',
    chapters: [
      { no: 50, title: '寻求失落的大海', titleJa: '失われた海を求めて' },
      { no: 51, title: '华丽的首饰', titleJa: '華麗なるティキーカ' },
      { no: 52, title: '司书的图书馆计划', titleJa: '司書の図書館計画' },
      { no: 53, title: '启程', titleJa: '旅立ちぬ' },
      { no: 54, title: '撒谎的大人', titleJa: '嘘をつく大人' },
      { no: 55, title: '面具樵夫', titleJa: '仮面ランバージャック' },
      { no: 56, title: '听不见的海', titleJa: '海はきこえない' },
      { no: 57, title: '旱季的召唤', titleJa: '乾季の呼び声' },
      { no: 58, title: '昏暗的河底', titleJa: '仄暗い川の底', note: '日文前篇刊于 2026-11-09，简中已更新前篇' },
    ],
  },
  /** 舆图底部的考据说明 */
  atlas: {
    credit: '示意舆图 · 依截至第 53 话前篇原作公开画页整合相对位置；未详疆域与无名聚落暂从留白，外缘雾气与古纸渐隐不代表闭合雾界或完整海岸线。',
  },
  /** 首页“馆藏精选”条目（分类/id） */
  featured: 'characters/shio-fumis',
  /** 首页检索框下的推荐词 */
  quickSearch: ['西奥·弗密斯', '卡夫那', '阿法察克', '灵力', '十二贤者'],
};
