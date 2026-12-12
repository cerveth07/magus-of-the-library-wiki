# 编纂规范（CONTRIBUTING）

本文件写给所有编者——包括人类编者与负责批量整理、核验、填充资料的 AI 流程（GPT dot）。
字段的权威定义在 `src/content.config.ts`；本文件解释“怎么填”和“填到什么程度算完成”。

---

## 1. 工作流程

```bash
npm run lint:content                                  # ① 查看红链：已被引用、但尚未入藏的名称（优先撰写）
npm run new -- places example-place 示例地名           # ② 替换文件名与标题，按模板新建条目
# ③ 填写 frontmatter 与正文（见下文）
npm run lint:content                                  # ④ 检查断链、重名、缺出处
npm run build                                         # ⑤ schema 校验 + 构建；有错误会指出文件与字段
```

一次提交建议只涉及一个主题（例如“补全实习生 12 人”），提交信息写明依据的话数范围。

## 2. 编纂状态与完成标准

| `status` | 印章 | 含义 | 完成标准 |
| --- | --- | --- | --- |
| `stub` | 待考 | 只有框架 | 有标题、`summary`，正文可为一两句 |
| `draft` | 初稿 | 内容成形，出处不全 | 主要段落已写；不确定处用 `:::verify` 标出 |
| `verified` | 已校 | 可信 | **每一条事实陈述**都能对应到 `sources` 或脚注中的话数；无 `:::verify` 残留；译名已统一 |

- `sample: true` 表示框架阶段的**样板条目**，内容来自编者笔记、**未经核验**。核验完成后删除该字段，并按实际情况设置 `status`。
- 不确定就不写，或写进 `:::verify`。宁缺毋滥。

## 3. 命名约定

### 文件名与目录

- 小写罗马字 + 连字符：`shio-fumis.md`、`sedona-blue.md`、`aftzaak.md`。
- 人名用日文读音的罗马字（姓名两段都写），地名、组织名同理；纯中文概念可用拼音（`yuai-er.md`）。
- 发布后保留文件名。公开网址由分志和文件名组成。
- 根据条目资料选用 `src/content` 下的模板目录。按主题填写 `catalogGroup`，分组名单见 [八志注册表](src/config/sections.mjs)。

### 标题与译名

- 已核实的 **B 站漫画简中译名为全站主用名**，用于条名、摘要、正文、栏目、首页、年表、关系图、地图、搜索展示、SEO 和配图说明。原作引文按已核简中原文注明出处；未核到 B 站写法时保留有来源的暂名，不标成 B 站译名。
- 普通简称、原作别号放入 `aliases`。其他中译及本站旧译放入 `otherTranslations`，信息栏在「别名」行最前面显示并标「（他译）」，然后列外号、简称等。「名称」显示中文主名，日文、罗马字、英语保持原有位置。版本出处仍写在 `translations` 中，例如：
  ```yaml
  title: 苏菲·舒姆
  translations:
    - { source: B 站简中版, name: 苏菲=舒姆 }
  ```
- 中文人名的间隔号用“·”；`original` 保留日文原文写法（如 `シオ＝フミス`，用全角“＝”）。
- `[[…]]` 链接、frontmatter 名称字段、检索都会同时识别标题、别名、他译、原名、罗马字与带来源的译名。改主用名不用改文件名。

## 4. frontmatter 字段

所有分类共有的字段：

| 字段 | 说明 | 示例 |
| --- | --- | --- |
| `title` | 标题（必填） | `西奥·弗密斯` |
| `original` | 日文原名 | `シオ＝フミス` |
| `romaji` | 罗马字 / 英文名 | `Shio Fumis` |
| `aliases` | 原作别号、简称 | `[西奥]` |
| `otherTranslations` | 他译、本站旧译；仍可检索及解析旧名链接 | `[希欧·弗米斯, 希欧]` |
| `translations` | 带来源的译名 | `- { source: B 站简中版, name: … }` |
| `summary` | 一句话公开简介，≤ 60 字 | 用于卡片、检索结果、SEO |
| `catalogGroup` | 八志目录中的分组 | `赴考与实习`、`制书与修复` |
| `catalogOrder` | 有出处或层级依据的目录顺序 | `1` |
| `group` | 舆图地区或年表时代等资料分组 | `休伦自治区`、`古代` |
| `order` | 分组内排序 | `1` |
| `tags` | 标签 | |
| `image` | 配图（仅限低清局部裁切，禁传整页与 PDF） | `{ src: /images/x.webp, alt: …, credit: … }` |
| `firstAppearance` | 初登场话数 | `1`、`'20.5'` |
| `spoiler` | 剧情回顾页的最晚剧透话数，仅用于页首提醒 | `41` |
| `infoboxSpoilers` | 会泄露关键情节的信息栏字段及其揭晓话数 | `{ position: 41 }` |
| `sources` | 出处列表 | `- { chapter: 3, page: 12, note: 外貌描写 }` |
| `status` | `stub` / `draft` / `verified` | |
| `updated` | 最后修订日期 | `2026-12-01` |
| `related` | 相关条目（名称） | `[卡夫那, 阿法察克]` |
| `infobox` | 信息栏追加行 | `- { label: 身高, value: 160cm }` |

> 模板中留空的字段（如 `original:`）会被视为“未填写”，不会报错；可以保留空行，也可以删除。

各模板的专有字段见 `docs/templates/<模板>.md`。

- **人物志 characters**：`catalogPath` 按顺序填该分组下的机构、部门或村镇。例如将 `catalogGroup` 设为 `阿法察克`，将 `catalogPath` 设为 `[中央图书馆, 司书室]`。人物资料字段包括 `peoples` 民族、`affiliation` 所属、`position` 职位、`epithet` 称号、`spirit` 灵力属性（`光 土 水 雷 树 炎 宙 金 不明`）、`age`、`languages`、`abilities`、`stats`（实习生八项能力评定 0–10）、`relations`。
  有原作依据的双重身份可用 `catalogPlacements` 补列目录位置，如 `[{ group: 七大魔法师, spoiler: 13 }]`。每项可填 `path`，与 `catalogGroup` 同组的写法会在指定进度替换该组内原来的位置。公开的日常归属可以直接列出。
- **地理志 places**：`region`、`kind`、`epithet`（别称，如“图书之都”）、`peoples`、`map: { x, y }`（舆图坐标，百分比）。
- **民族 peoples**：`region`、`languages`、`appearance`、`greeting`、`wedding`。
- **机构 organizations**：`kind`、`leader`、`parent`、`seat`、`members`。
- **魔术 magic**：`kind`、`spirit`、`users`。
- **图书志 books**：`kind`、`author`、`heldBy`。
- **史事志 history**：`when`（文字描述）、`year`（排序用，相对本篇开始，过去为负）、`places`、`participants`。填写 `year` 后会自动进入年表。
- **生灵志 creatures**：`kind`、`habitat`、`size`。
- **器物 artifacts**：`kind`、`location`、`owner`。
- **概念与用语 glossary**：`reading`、`kind`。

**名称字段**（`peoples`、`affiliation`、`region`、`related`、`relations.to` 等）直接写条目名称即可：存在则自动链接，不存在则显示为纯文本并计入红链。

### 人物关系

```yaml
relations:
  - { to: 塞德娜·布鲁, type: 憧憬, note: 童年时相遇的卡夫那 }
  - { to: 娜迪迦·库班, type: 同期 }
  - { to: 某人, type: 亲属, spoiler: 41 }   # 第 41 话才揭示的关系
```

- `type` 尽量复用已有词：师徒、同期、亲属、上级、下属、挚友、宿敌、憧憬、引路人、同室……
- 对称关系（同期、挚友）只需在一方写一次，星图会自动去重。

## 5. 正文写法

### 结构建议

- 首段：一两句定义（首字会自动做成下沉大字），说明“是什么、在故事中的位置”。
- 人物：生平 → 外貌与性格 → 能力 → 人物关系 → 轶事。
- 地点：地理 → 历史 → 相关人物。
- 民族：外貌 → 语言 → 习俗 → 历史。
- 二级标题用 `##`，三级用 `###`；目次自动生成。

### 维基语法

| 写法 | 效果 |
| --- | --- |
| `[[阿法察克]]` | 维基链接；目标不存在时显示红链 |
| `[[西奥·弗密斯\|西奥]]` | 自定义显示文字 |
| `[[中央图书馆#组织]]` | 链接到小节 |
| `:ch[20.5]`、`:vol[3]` | 话数 / 卷数引用（链接到出版志） |
| `正文[^1]` … `[^1]: 见 :ch[3]` | 脚注（推荐用于逐句出处） |
| `:::spoiler{ch=41}` … `:::` | 剧透块 |
| `:spoiler[文字]{ch=41}` | 行内剧透 |
| `:::verify` … `:::`、`:verify[文字]` | 待核验 |
| `:::kafna` … `:::` | 卡夫那手记（考据、趣闻） |
| `:::note` … `:::` | 编者按 |
| `:::quote{by="某人" ch=1}` … `:::` | 原作引文 |

### 防剧透

判断标准是读者提前知道这句话，会不会失去原作有意保留的悬念或关键转折的冲击。需要遮罩的包括关键事件的结果、隐藏的身份或关系、真实动机、谜题答案，以及原作刻意延后揭晓的世界真相。剧情前提、公开身份、地理、族俗、馆务规则、常规能力和实习日常可以直接写，即使取材自最新话。

- 遮住必要的句子、段落或字段，保留读懂它所需的公开背景。`ch` 填原作首次明确揭晓的话数；同一段里先后揭晓的信息分别标记。话数、卷数和页码照常留作出处。
- 标题、小标题、摘要、目录、链接预览、插图和图注都应避免提前透露关键信息。涉及身份反转时，链接、关系和出处说明也要使用同一揭晓标准。
- `summary` 是公开简介，供名称检索、全文检索结果、链接预览和 RSS 共用。即使正文设有进度门槛，摘要也只写公开背景。
- 人物关系用 `relations[].spoiler`，具体信息栏字段用 `infoboxSpoilers`。出处名称 `label` 或外链 `url` 会泄露结果时，在该条出处填 `spoiler`。年表标题、时间、概述公开，结局写入 `spoilerDetails`。
- 页首提醒用于以回顾剧情为主的条目。百科条目里的个别揭晓直接在相应位置加遮罩。

### 出处

- 每条事实至少对应一个话数。段落级出处写入 `sources`，句子级出处用脚注。
- 话数按连载话数书写（`12`、`20.5`）；单行本页码写入 `page` 并注明 `volume`。
- 附录或题页的公开名称写入 `label`。校勘说明可写入 `note`。公开仓库只收录可公开核对的版本和出处。
- 来自访谈、官方网站等外部资料时填写 `url`。
- 同人推测、考据结论必须标明是推测（放进 `:::kafna` 并说明依据），不得写成事实。

### 版权与配图

- **转述为主**。原作台词引用须简短（一两句），并注明话数，不整段转录对白。
- **不上传整页扫描或原作 PDF**。词条配图仅限低分辨率局部裁切（3:4 比例、480×640 WebP），用于人物、地点或器物辨识，并务必填写 `src`、`alt` 与 `credit`（如 `泉光／讲谈社《图书馆的大魔法师》第 X 话`；信息栏渲染时会自动清理内部文件注记）。
- 剧透遮罩仅用于读者阅读体验控制，不是图片链接的访问控制；涉及剧透揭晓的画面不要设为公开词条主图。

## 6. 数据文件

| 文件 | 内容 | 关键字段 |
| --- | --- | --- |
| `src/data/chronicle.yaml` | 年表事件 | `id` `era` `when` `year` `title` `summary` `entry` `chapter` `spoilerDetails[{chapter,text}]` |
| `src/data/volumes.yaml` | 单行本与各话 | `id` `no` `jpDate`（日版）、`twDate`（台版繁中）、`cnDate`（简中单行本）、`color`、`chapters[{no,title,titleJa}]` |
| `src/data/notes.yaml` | 首页“卡夫那手记” | `id` `text` `entry` `chapter` `spoiler` |
| `src/config/site.mjs` | 站点设置 | `featured` 首页精选、`serial.latestChapter` 最新话、`atlas.image` 舆图底图 |

每个 YAML 条目都需要唯一的 `id`。

## 7. 提交前检查清单

- [ ] `npm run lint:content` 没有“错误”；新出现的红链是有意为之（打算后续撰写）
- [ ] `npm run build` 通过
- [ ] 用 `npm run preview` 查阅改动页面，检查全文检索
- [ ] `summary` 已填写，≤ 60 字
- [ ] 标为 `verified` 的条目没有 `:::verify` 残留，每条事实都有出处
- [ ] 关键揭晓已按首次揭晓话数标记，摘要、标题和公开索引没有提前写出结果
- [ ] 删除了核验完成条目的 `sample: true`
- [ ] 更新了 `updated` 日期
