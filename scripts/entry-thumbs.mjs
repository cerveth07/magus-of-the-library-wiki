import { existsSync } from 'node:fs';
import { mkdir, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ENTRY_PREFIX = '/images/entries/';
const THUMB_PREFIX = '/images/thumbs/';

/**
 * 为 public/images/entries/ 中的词条配图按需生成轻量缩略图（192×256 WebP），
 * 仅在缩略图缺失或原图更新时重新编码，供目录卡片与人物名录使用。
 */
export async function syncEntryThumbs(rootDir = process.env.MAGUS_ROOT ?? process.cwd()) {
  const srcDir = path.join(rootDir, 'public', 'images', 'entries');
  const outDir = path.join(rootDir, 'public', 'images', 'thumbs');
  if (!existsSync(srcDir)) return 0;
  await mkdir(outDir, { recursive: true });

  const files = (await readdir(srcDir)).filter((name) => name.endsWith('.webp'));
  let generated = 0;
  const concurrency = 8;
  const queue = [...files];

  async function worker() {
    while (queue.length) {
      const name = queue.shift();
      if (!name) return;
      const srcPath = path.join(srcDir, name);
      const outPath = path.join(outDir, name);
      const srcStat = await stat(srcPath);
      if (existsSync(outPath)) {
        const outStat = await stat(outPath);
        if (outStat.mtimeMs >= srcStat.mtimeMs && outStat.size > 0) continue;
      }
      await sharp(srcPath)
        .resize({ width: 192, height: 256, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 80 })
        .toFile(outPath);
      generated++;
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, worker));
  return generated;
}

/**
 * 若存在已生成的词条缩略图则返回其 URL，否则安全回退原图路径。
 * @param {string} src
 * @param {string} [rootDir]
 * @returns {string}
 */
export function thumbUrlFor(src, rootDir = process.env.MAGUS_ROOT ?? process.cwd()) {
  if (!src.startsWith(ENTRY_PREFIX) || !src.endsWith('.webp')) return src;
  const file = src.slice(ENTRY_PREFIX.length);
  if (file.includes('/') || file.includes('..')) return src;
  const thumbPath = path.join(rootDir, 'public', 'images', 'thumbs', file);
  return existsSync(thumbPath) ? THUMB_PREFIX + file : src;
}
