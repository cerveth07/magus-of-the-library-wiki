import type { APIRoute } from 'astro';
import { SITE } from '../config/site.mjs';

export const GET: APIRoute = ({ site }) => new Response(`User-agent: *
Allow: /
Disallow: /search/
Disallow: /404/
Disallow: /404.html

Sitemap: ${new URL('/sitemap-index.xml', site ?? SITE.url).href}
`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
