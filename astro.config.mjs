// @ts-check
import { appendFile, copyFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
// 让维基链接索引始终从项目根目录读取内容（无论从哪个目录启动 astro）
process.env.MAGUS_ROOT ??= fileURLToPath(new URL('.', import.meta.url));

import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { unified } from '@astrojs/markdown-remark';
import remarkDirective from 'remark-directive';
import remarkWikilinks from './src/plugins/remark-wikilinks.mjs';
import remarkWikiDirectives from './src/plugins/remark-wiki-directives.mjs';
import rehypeWikiTables from './src/plugins/rehype-wiki-tables.mjs';
import { SITE } from './src/config/site.mjs';
import { getCatalogRedirects, watchWikiIndex } from './src/lib/wiki-index.mjs';
import { syncEntryThumbs } from './scripts/entry-thumbs.mjs';

// 预览站或独立部署可用 SITE_URL 覆盖正式域名。
const site = process.env.SITE_URL || SITE.url;
const catalogRedirects = getCatalogRedirects();

export default defineConfig({
  site,
  trailingSlash: 'ignore',
  build: { format: 'directory', redirects: false },
  redirects: catalogRedirects,
  // 用 class 策略做样式作用域：父组件传给子组件的 class 会带上作用域类，便于给装饰组件定位
  scopedStyleStrategy: 'class',
  devToolbar: { enabled: false },
  integrations: [
    mdx(),
    sitemap({ filter: (url) => {
      const pathname = new URL(url).pathname.replace(/\/?$/, '/');
      return !/^\/(?:relations|mysteries|search|404(?:\.html)?)\/$/.test(pathname) && !Object.hasOwn(catalogRedirects, pathname);
    } }),
    {
      name: 'catalog-redirects',
      hooks: {
        'astro:config:setup': async () => {
          await syncEntryThumbs(process.env.MAGUS_ROOT);
        },
        'astro:server:setup': ({ server }) => watchWikiIndex(server.watcher),
        'astro:build:done': async ({ dir }) => {
          // 随自托管字体及浏览器检索程序分发上游许可。
          await mkdir(new URL('licenses/', dir), { recursive: true });
          for (const [source, name] of [
            ['@fontsource-variable/noto-serif-sc/LICENSE', 'noto-serif-sc.txt'],
            ['@fontsource/cormorant-garamond/LICENSE', 'cormorant-garamond.txt'],
            ['pagefind/LICENSE/LICENSE', 'pagefind.txt'],
            ['pagefind/LICENSE/LICENSE-vscode-ripgrep', 'LICENSE-vscode-ripgrep'],
          ]) {
            await copyFile(new URL('./node_modules/' + source, import.meta.url), new URL('licenses/' + name, dir));
          }
          const routes = Object.entries(catalogRedirects);
          const lines = routes.map(([oldUrl, url]) => `${oldUrl} ${url} 301`);
          await appendFile(new URL('_redirects', dir), '\n# 八志旧地址\n' + lines.join('\n') + '\n', 'utf8');
          await Promise.all(routes.map(async ([oldUrl, url]) => {
            const folder = new URL('.' + oldUrl, dir);
            await mkdir(folder, { recursive: true });
            const page = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<title>词条地址已更新</title><meta name="robots" content="noindex">
<link rel="canonical" href="${new URL(url, site)}">
<script>location.replace(${JSON.stringify(url)} + location.search + location.hash);</script>
<noscript><meta http-equiv="refresh" content="0;url=${url}"></noscript></head>
<body><a href="${url}">前往新地址</a></body></html>
`;
            await writeFile(new URL('index.html', folder), page, 'utf8');
          }));
        },
      },
    },
  ],
  markdown: {
    // Astro 7 默认使用 Sätteri；本站需要 remark 生态（维基链接、指令块），因此显式改用 unified 流水线。
    // MDX 会自动继承这里的插件。
    processor: unified({
      remarkPlugins: [remarkDirective, remarkWikiDirectives, remarkWikilinks],
      rehypePlugins: [rehypeWikiTables],
      remarkRehype: {
        footnoteLabel: '注释',
        footnoteLabelTagName: 'h2',
        footnoteBackLabel: '返回正文',
      },
    }),
  },
  vite: {
    build: { assetsInlineLimit: 2048 },
  },
});
