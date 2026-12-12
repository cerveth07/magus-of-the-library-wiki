# 项目约定与验收指南（《图书馆的大魔法师》中文百科）

本仓库是基于 **Astro 7 + TypeScript + Content Collections + Pagefind** 的静态中文百科站（Node.js ≥ 22.23）。

## 权威参考文件（修改前先查实，不靠记忆猜测）
- 内容模型与字段定义：`src/content.config.ts`
- 八志目录分组注册表：`src/config/sections.mjs`
- 站点配置：`src/config/site.mjs`
- 词条编纂、译名、出处与防剧透规范：`CONTRIBUTING.md`
- 视觉与样式设计规范：`docs/DESIGN.md`
- 分类条目模板参考：`docs/templates/`

## 常用命令
- 本地开发：`npm run dev`（默认 `http://localhost:4321`）
- 类型与 Astro 检查：`npm run check`（`astro check`）
- 完整构建与检索索引：`npm run build`（`astro build && pagefind --site dist`）
- 预览构建产物：`npm run preview`（全文检索依赖构建结果）
- 内容体检：`npm run lint:content`（检查重名、自引用、红链、缺 `summary`、已校缺出处、`sample` 标记）
- 全站浏览器验收：`npm run audit:site -- http://127.0.0.1:4321`（需先 `build` 并启动 `preview`；使用 Playwright + axe-core 检查 `1440 / 1024 / 390` 三端布局、图片、链接、对比度与交互；支持 `--external` 和环境变量 `AUDIT_MATCH`、`AUDIT_REPORT`）
- 新建词条模板：`npm run new -- <模板目录> <slug> <标题>`

## 按任务类型的最小充分验收
不得把“改完代码”或“单靠构建通过”当作全部验证完成；按改动范围执行对应检查：

1. **代码、组件、插件、脚本或 Schema 改动**
   - 运行 `npm run check` 和 `npm run build`。
   - 若改动涉及内容索引、维基语法或数据校验，额外运行 `npm run lint:content`。

2. **布局、样式、页面结构或前端交互改动**
   - 运行 `npm run check` 和 `npm run build`。
   - 启动 `npm run preview`，针对改动路由或全站运行 `npm run audit:site -- http://127.0.0.1:4321`（可用 `AUDIT_MATCH` 缩小范围），确认无报错与布局回归；涉及特定点击/展开/筛选交互时，在浏览器实际操作验证。

3. **百科词条与数据文件改动（`src/content/**`、`src/data/*.yaml`）**
   - 运行 `npm run lint:content`（确保 0 错误，并说明新增或消除的红链）与 `npm run build`（触发 Zod schema 校验）。
   - 严格遵守事实与考据约束：
     - **严禁编造原作剧情、人物关系、话数、页码或译名**。未实际查阅底本/原作核实的细节，必须放进 `:::verify` / `:verify[…]` 或留待核验，且不得将 `status` 设为 `verified`。
     - 标为 `verified` 的条目必须每条事实均有 `sources` 或脚注话数支撑，无 `:::verify` 残留，并移除 `sample: true`。
     - 推测与考据必须放入 `:::kafna` 并写明依据，不得写成原作事实。
     - 译名以已核实的 B 站漫画简中译名为主用名；未核到 B 站写法时保留有来源暂名，不得冒称 B 站译名。
     - 关键揭晓按首次明确揭晓话数做剧透遮罩（`:::spoiler{ch=N}`、`:spoiler[…]{ch=N}`、`infoboxSpoilers`、`relations[].spoiler` 等），标题、摘要和公开索引不得提前泄底。
     - 版权底线：转述为主，不整段转录原作对白；严禁向公开仓库或可部署分支提交原作 PDF、整话或整页扫描图（词条配图仅限低分辨率局部裁切，并填写 `alt` 与规范 `credit`）。

## 交付汇报要求
涉及文件修改、排障或资料核验的任务，结尾简要列出：
1. 实际修改了哪些文件；
2. 实际运行了哪些检查命令及结果（如错误数、提醒数、审计报告问题数）；
3. 还有哪些关键场景未验证（如未启动浏览器交互检查、部分话数原文尚未查阅）。
