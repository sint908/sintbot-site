#!/usr/bin/env node
// Derive share metadata and structured data from the directly maintained guide pages.
// The changelog pages are generated (scripts/changelog.mjs) and pass through the same guideSeo().
import { readFileSync, writeFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = new URL('../', import.meta.url);
const files = ['guide/install/index.html', 'guide/usage/index.html', 'zh/guide/install/index.html', 'zh/guide/usage/index.html', ...['slack', 'feishu', 'wecom', 'claude-code-codex-chat', 'claude-code-api-key'].flatMap(p => [`guide/${p}/index.html`, `zh/guide/${p}/index.html`]), 'changelog/index.html', 'zh/changelog/index.html'];
const escape = s => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const decode = s => s.replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&lt;', '<');

export function guideSeo(original, file) {
  const title = decode(original.match(/<title>([^<]+)<\/title>/)?.[1] || '');
  const description = decode(original.match(/<meta name="description" content="([^"]+)"/)?.[1] || '');
  const url = original.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  if (!title || !description || !url) throw Error(`Missing guide metadata: ${file}`);
  const zh = file.startsWith('zh/');
  const image = `https://sintbot.com/assets/og-banner${zh ? '-zh' : ''}.png?v=20261129b`;
  const graph = {
    '@context': 'https://schema.org', '@graph': [
      { '@type': 'TechArticle', '@id': `${url}#article`, headline: title, description, url,
        mainEntityOfPage: url, inLanguage: zh ? 'zh-CN' : 'en', image,
        author: { '@type': 'Organization', name: 'SintLab', url: 'https://sintlab.com/' },
        publisher: { '@type': 'Organization', name: 'SintLab', url: 'https://sintlab.com/' } },
      { '@type': 'BreadcrumbList', '@id': `${url}#breadcrumb`, itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'SintBot', item: `https://sintbot.com/${zh ? 'zh/' : ''}` },
        { '@type': 'ListItem', position: 2, name: title, item: url },
      ] },
    ],
  };
  let html = original.replace(/\n?<!-- Guide SEO: generated -->[\s\S]*?<!-- End guide SEO -->\n?/g, '');
  // These tags were absent or pointed at a favicon before the shared image existed.
  html = html.replace(/<meta (?:property="og:image(?::[^\"]*)?"|name="twitter:[^\"]*") content="[^"]*"\s*\/?>(?:\n)?/g, '');
  const tags = `\n<!-- Guide SEO: generated -->\n<meta property="og:image" content="${image}">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta property="og:image:alt" content="${escape(title)}">\n<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:title" content="${escape(title)}">\n<meta name="twitter:description" content="${escape(description)}">\n<meta name="twitter:image" content="${image}">\n<script type="application/ld+json">${JSON.stringify(graph).replaceAll('<', '\\u003c')}</script>\n<!-- End guide SEO -->\n`;
  return html.replace('</head>', tags + '</head>');
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  let stale = false;
  for (const file of files) {
    const target = new URL(file, root);
    const original = readFileSync(target, 'utf8');
    const html = guideSeo(original, file);
    if (html !== original) {
      stale = true;
      if (!check) writeFileSync(target, html);
    }
  }
  if (check && stale) { console.error('Guide SEO is stale: run node scripts/build-guide-seo.mjs'); process.exitCode = 1; }
  else console.log(check ? 'Guide SEO: up to date' : `Guide SEO: generated ${files.length} pages`);
}
