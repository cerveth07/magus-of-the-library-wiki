<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/home-dark.webp">
  <img src="docs/screenshots/home.webp" alt="阿法察克中央图书馆的书架之间，悬着《图书馆的大魔法师》的题签和检索框" width="100%">
</picture>

# 图书馆的大魔法师 · 中文百科

泉光漫画《圕の大魔術師》（*Magus of the Library*）的非官方中文资料站。我们把阿法察克中央图书馆的藏书目录搬上了网页。想找一个人，想知道一座城在哪里，或是想起一段故事却忘了出自哪一话，都可以从这里查起。

[提交勘误](https://github.com/cerveth07/magus-of-the-library-wiki/issues/new?template=correction.yml) · [编纂指南](CONTRIBUTING.md) · [本地运行](#本地运行) · [版权与素材](#版权与素材)

**初次来馆，先在页眉设好阅读进度。** 进度保存在当前浏览器。网站会按首次揭晓的话数遮住已标记的剧情、人物关系和出处说明，也可以逐项展开。直接阅读仓库里的 Markdown 和数据文件会看到完整内容。

## 从哪里查起

| 舆图 · 在阿特拉特纳大陆找到阿法察克 | 人物志 · 夜读西奥·弗密斯的词条 |
| :---: | :---: |
| ![舆图上选中了阿法察克，右侧地名录可以定位或进入词条](docs/screenshots/atlas.webp) | ![夜读模式下西奥的目次、正文、出处与人物信息栏](docs/screenshots/shio.webp) |

- **查名字**　首页书架按八志分藏。检索支持别名和日文原名。读到陌生的词条链接，悬停便能先看一段释义。
- **找出处**　点正文中的话数，跳到出版志。反过来，翻到某一话，展开「关联条目」就能查到哪些词条引用了它。
- **看行程**　在舆图上选一座城，从地名录进入词条。想理清事情的先后，可以对照大陆年表。
- **逛馆外拾遗**　在[馆外拾遗](https://maguslib.top/research/)查阅作者档案、剧情疑点和访谈考据，或到[同人馆](https://maguslib.top/research/#fanworks)欣赏读者创作。页脚的 RSS（`/rss.xml`）可订阅文章和词条更新。

首版收录 **334 条词条**（328 条已校、6 条初稿）和 **11 篇馆外文章**。[出版志](src/data/volumes.yaml)整理了第 1 至 10 卷（第 1 至 49 话），[连载目录](src/config/site.mjs)续列至第 58 话前篇。

## 一起编纂

发现错字、译名差异或遗漏的出处，可以直接[填写读者反馈](https://github.com/cerveth07/magus-of-the-library-wiki/issues/new?template=correction.yml)。写明词条名、所在段落和对应的卷话，方便编者回查。请勿附整页漫画或原作 PDF。

补写词条前，请先看[编纂指南](CONTRIBUTING.md)与[条目模板](docs/templates/)。主用名优先采用已核实的哔哩哔哩漫画简中译名，异译列在别名或译名说明里。未核实的细节标为待核，推测与原作事实分开写。涉及关键揭晓时，请按[防剧透规范](CONTRIBUTING.md#防剧透)标记。

## 本地运行

在仓库根目录执行以下命令。需要 Node.js 22.23.4 或更高版本，推荐使用 [Node.js 24](.node-version)。

```bash
npm ci
npm run dev
```

打开 [本地开发站](http://localhost:4321/)。开发时可用名称检索。要体验 Pagefind 全文检索，请先停止开发服务，再构建和预览。

```bash
npm run build
npm run preview -- --host 127.0.0.1 --port 4321
```

在[本地预览站](http://127.0.0.1:4321/)试试 `/search/`、`/atlas/`、`/chronicle/`、`/volumes/` 和 `/research/`。

<details>
<summary>新建词条与提交前检查</summary>

将示例里的文件名和标题换成要编写的地名。生成的文件在 `src/content/places/`。

```bash
npm run new -- places example-place 示例地名
```

写完后检查重名、红链和出处，再做类型检查和完整构建。

```bash
npm run lint:content
npm run check
npm run build
```

重新启动上面的预览服务，在另一个终端运行全站检查。脚本使用 Chromium 或本机 Chrome。缺少浏览器时可用 `npx playwright install chromium` 安装。

```bash
npm run audit:site -- http://127.0.0.1:4321
```

脚本检查构建后的页面、站内链接、图片、布局、对比度与交互。加上 `--external` 可探测外链。默认报告为系统临时目录中的 `magus-site-audit.json`。用 `AUDIT_MATCH` 按路由正则筛选，用 `AUDIT_REPORT` 指定报告路径。

</details>

<details>
<summary>源码导览</summary>

站点由 Astro 7 和 TypeScript 构建为静态页面。Content Collections 用 Zod 校验内容，remark 插件解析维基链接、话数引用和剧透标记。名称索引 `/search-index.json` 用于别名检索和词条预览，Pagefind 在构建后生成全文索引。

| 要改的内容 | 从这里开始 |
| --- | --- |
| 站点信息、连载进度、首页精选 | [站点配置](src/config/site.mjs) |
| 八志、目录分组、书脊用色 | [分志注册表](src/config/sections.mjs) |
| 词条和馆外文章 | [内容目录](src/content/) · [字段定义](src/content.config.ts) · [模板](docs/templates/) |
| 年表、出版志、舆图、剧情疑点、卡夫那手记 | [结构化数据](src/data/) |
| 维基链接、别名与反向链接 | [词条索引](src/lib/wiki-index.mjs) · [页面工具](src/lib/wiki.ts) · [Markdown 插件](src/plugins/) |
| 路由与页面 | [页面](src/pages/) · [布局](src/layouts/) · [组件](src/components/) |
| 版式、纹样、日夜配色 | [设计规范](docs/DESIGN.md) · [样式](src/styles/) · [纹样](src/components/ornament/) |
| 新建词条、内容检查、浏览器验收 | [维护脚本](scripts/) |

</details>

<details>
<summary>静态部署</summary>

构建命令为 `npm run build`，发布目录为 `dist/`。使用 Cloudflare Pages 时可设置 `NODE_VERSION=24`。构建会生成 Pagefind 索引，将八志旧地址的 301 规则追加到 `dist/_redirects`，并复制 [缓存规则](public/_headers)。

本站默认使用 `https://maguslib.top` 生成规范网址、分享链接、RSS 与站点地图。部署自己的副本时，请在构建前设置 `SITE_URL` 为自己的完整站址，并更新[站点配置](src/config/site.mjs)里的仓库地址和分支。

读者反馈默认提交到项目仓库的 Issues。使用独立反馈仓库时，将[反馈表单](.github/ISSUE_TEMPLATE/correction.yml)放在目标仓库默认分支，启用 Issues，设置 `FEEDBACK_REPO_URL` 为该仓库的 GitHub 地址。联系邮箱可用 `CONTACT_EMAIL` 覆盖。

</details>

## 版权与素材

本站由爱好者非营利维护。《圕の大魔術師》© 泉光／講談社。

- 原创站点代码、构建脚本和原创版式纹样采用 [MIT 许可](LICENSE)。
- 本站原创百科词条正文采用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans)。
- 原作配图、外部照片、书影、第三方作品及其译文的权利归各自权利人所有，均不在上述两项许可范围内。站点截图中出现的第三方内容也遵循这一约定。字体和软件依照各自许可使用。

词条配图仅限低分辨率局部裁切，须填写替代文字 `alt` 和图源 `credit`。请勿提交整页、整话、整卷漫画或原作 PDF。完整许可范围见 [LICENSE](LICENSE)。权利人如需更正或下架，请联系 [magus_library_wiki@163.com](mailto:magus_library_wiki@163.com)。
