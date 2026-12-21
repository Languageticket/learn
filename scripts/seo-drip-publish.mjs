#!/usr/bin/env node
/**
 * Daily Drip Publisher for LanguageTicket Learn (EN + AR).
 * Works identically in monorepo root (apps/learn/...) and standalone learn repo (./public, ./content-queue).
 *
 * Usage:
 *   node scripts/seo-drip-publish.mjs --count=1
 *   node scripts/seo-drip-publish.mjs --dry-run
 *   node scripts/seo-drip-publish.mjs --count=1 --ping --distribute
 *   node scripts/seo-drip-publish.mjs --slug=my-slug --ping
 */
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LEARN_ORIGIN,
  esc,
  stripTags,
  discoverHreflangs,
  renderStandaloneArticle,
  renderFaqBlockHtml,
} from './learn-article-renderer.mjs';
import {
  resolveLearnPaths,
  loadExistingCorpus,
  validateArticleItem,
} from './seo-quality-gate.mjs';

const INDEXNOW_KEY = 'lt2026indexnow8f4c1a9e7b2d503a';
const INDEXNOW_ENGINES = [
  'api.indexnow.org',
  'www.bing.com',
  'yandex.com',
  'searchadvisor.naver.com',
  'search.seznam.cz',
  'indexnow.yep.com',
];

function escXml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isoDate(d = new Date()) {
  return d.toISOString().slice(0, 10);
}

function readJsonSafe(filePath, fallback) {
  if (!fs.existsSync(filePath)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(filePath, obj) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(obj, null, 2) + '\n', 'utf8');
}

function updateSitemapXml(sitemapPath, url, lastmod) {
  let xml = fs.existsSync(sitemapPath)
    ? fs.readFileSync(sitemapPath, 'utf8')
    : '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n</urlset>\n';
  const entry = `  <url><loc>${escXml(url)}</loc><lastmod>${escXml(lastmod)}</lastmod></url>`;
  const escaped = url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const existingRe = new RegExp(`\\s*<url><loc>${escaped}</loc>(?:<lastmod>[^<]*</lastmod>)?</url>`, 'g');
  if (existingRe.test(xml)) {
    xml = xml.replace(existingRe, `\n${entry}`);
  } else {
    xml = xml.replace(/<\/urlset>\s*$/i, `${entry}\n</urlset>\n`);
  }
  fs.writeFileSync(sitemapPath, xml, 'utf8');
}

function updateRssXml(rssPath, newItems) {
  const nowRfc = new Date().toUTCString();
  const freshEntries = newItems.map((it) => `    <item>
      <title>${escXml(it.title)}</title>
      <link>${escXml(it.url)}</link>
      <guid isPermaLink="true">${escXml(it.url)}</guid>
      <pubDate>${escXml(it.pubDate || nowRfc)}</pubDate>
      <description>${escXml(it.metaDescription)}</description>
    </item>`);

  if (!fs.existsSync(rssPath)) {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>LanguageTicket Learning &amp; Research</title>
    <link>${LEARN_ORIGIN}/</link>
    <description>Evidence-informed CEFR English learning guides, platform comparisons, phonics, and business coaching resources.</description>
    <language>en</language>
    <lastBuildDate>${nowRfc}</lastBuildDate>
    <atom:link href="${LEARN_ORIGIN}/rss.xml" rel="self" type="application/rss+xml"/>
    <atom:link href="https://pubsubhubbub.appspot.com/" rel="hub"/>
    <atom:link href="https://pubsubhubbub.superfeedr.com/" rel="hub"/>
${freshEntries.join('\n')}
  </channel>
</rss>
`;
    fs.writeFileSync(rssPath, xml, 'utf8');
    return;
  }

  let xml = fs.readFileSync(rssPath, 'utf8');
  xml = xml.replace(/<lastBuildDate>[^<]*<\/lastBuildDate>/i, `<lastBuildDate>${nowRfc}</lastBuildDate>`);
  const existingItems = [...xml.matchAll(/<item>[\s\S]*?<\/item>/gi)].map((m) => m[0]);
  const newLinks = new Set(newItems.map((i) => i.url));
  const kept = existingItems.filter((raw) => {
    const lm = raw.match(/<link>([^<]+)<\/link>/i);
    return !lm || !newLinks.has(lm[1].trim());
  });
  const combined = [...freshEntries.map((e) => e.trim()), ...kept].slice(0, 200);
  const headerMatch = xml.match(/^[\s\S]*?<atom:link[^>]*superfeedr[^>]*\/>/i)
    || xml.match(/^[\s\S]*?<lastBuildDate>[^<]*<\/lastBuildDate>/i);
  if (!headerMatch) return;
  const out = `${headerMatch[0]}\n${combined.map((i) => `    ${i}`).join('\n')}\n  </channel>\n</rss>\n`;
  fs.writeFileSync(rssPath, out, 'utf8');
}

function updateArticlesDirectory(publicDir, item) {
  if (item.lang === 'ar') {
    const arIdxPath = path.join(publicDir, 'ar', 'index.html');
    if (fs.existsSync(arIdxPath)) {
      let html = fs.readFileSync(arIdxPath, 'utf8');
      const relHref = `/ar/articles/${item.slug}/`;
      if (!html.includes(`href="${relHref}"`)) {
        const card = `<article class="card"><span class="tag">${esc(item.eyebrow)}</span><h2><a href="${esc(relHref)}">${esc(item.title)}</a></h2><p>${esc(item.metaDescription)}</p></article>`;
        if (html.includes('<div class="grid">')) {
          html = html.replace('<div class="grid">', `<div class="grid">\n${card}`);
        } else if (html.includes('</main>')) {
          html = html.replace('</main>', `<section class="grid">${card}</section></main>`);
        }
        fs.writeFileSync(arIdxPath, html, 'utf8');
      }
    }
    return;
  }

  const idxPath = path.join(publicDir, 'articles', 'index.html');
  if (fs.existsSync(idxPath)) {
    let html = fs.readFileSync(idxPath, 'utf8');
    const relHref = `/articles/${item.slug}/`;
    if (!html.includes(`href="${relHref}"`)) {
      const li = `<li><a href="${esc(relHref)}">${esc(item.title)}</a></li>`;
      html = html.replace('<ul>', `<ul>\n${li}`);
      const count = (html.match(/<li><a href="\/articles\//g) || []).length;
      html = html.replace(/Complete Article Archive \(\d+ Guides\)/, `Complete Article Archive (${count} Guides)`);
      html = html.replace(/All \d+ English Learning &amp; Comparison Articles/, `All ${count} English Learning &amp; Comparison Articles`);
      fs.writeFileSync(idxPath, html, 'utf8');
    }
  }
}

function updateLlmsTxt(publicDir, item) {
  const llmsPath = path.join(publicDir, 'llms.txt');
  if (!fs.existsSync(llmsPath)) return;
  let txt = fs.readFileSync(llmsPath, 'utf8');
  const url = item.lang === 'ar'
    ? `${LEARN_ORIGIN}/ar/articles/${item.slug}/`
    : `${LEARN_ORIGIN}/articles/${item.slug}/`;
  if (txt.includes(url)) return;
  const line = `- ${item.title}: ${url}`;
  const header = '## Latest Published Guides';
  if (txt.includes(header)) {
    txt = txt.replace(header, `${header}\n${line}`);
  } else {
    txt = `${txt.trimEnd()}\n\n${header}\n${line}\n`;
  }
  const enCount = fs.existsSync(path.join(publicDir, 'articles'))
    ? fs.readdirSync(path.join(publicDir, 'articles'), { withFileTypes: true }).filter((d) => d.isDirectory()).length
    : 0;
  if (enCount > 0) {
    txt = txt.replace(/\(\d+ standalone English learning guides,/, `(${enCount} standalone English learning guides,`);
  }
  fs.writeFileSync(llmsPath, txt, 'utf8');
}

function syncPartnerHreflang(publicDir, publishedItem) {
  // If Arabic article pairs with an existing English article (or vice versa), update both files reciprocally
  const pairSlug = publishedItem.pairSlug;
  if (!pairSlug) return;
  const partnerPath = publishedItem.lang === 'ar'
    ? path.join(publicDir, 'articles', pairSlug, 'index.html')
    : path.join(publicDir, 'ar', 'articles', pairSlug, 'index.html');
  if (!fs.existsSync(partnerPath)) return;
  let html = fs.readFileSync(partnerPath, 'utf8');
  const altLang = publishedItem.lang;
  const altUrl = publishedItem.lang === 'ar'
    ? `${LEARN_ORIGIN}/ar/articles/${publishedItem.slug}/`
    : `${LEARN_ORIGIN}/articles/${publishedItem.slug}/`;
  if (html.includes(`hreflang="${altLang}"`)) return;
  const tag = `<link rel="alternate" hreflang="${altLang}" href="${altUrl}">`;
  html = html.replace(/<link rel="canonical"[^>]+>/i, (m) => `${m}\n${tag}`);
  if (!html.includes('hreflang="x-default"') && publishedItem.lang === 'ar') {
    const enUrl = `${LEARN_ORIGIN}/articles/${pairSlug}/`;
    html = html.replace(tag, `${tag}\n<link rel="alternate" hreflang="x-default" href="${enUrl}">`);
  }
  fs.writeFileSync(partnerPath, html, 'utf8');
}

function postJson(hostname, reqPath, payload) {
  return new Promise((resolve) => {
    const body = JSON.stringify(payload);
    const req = https.request(
      {
        hostname,
        path: reqPath,
        method: 'POST',
        timeout: 12000,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Length': Buffer.byteLength(body),
        },
      },
      (res) => {
        res.resume();
        res.on('end', () => resolve({ host: hostname, status: res.statusCode || 0 }));
      }
    );
    req.on('timeout', () => { req.destroy(); resolve({ host: hostname, status: 0, error: 'timeout' }); });
    req.on('error', (err) => resolve({ host: hostname, status: 0, error: err?.message || 'err' }));
    req.write(body);
    req.end();
  });
}

function pingWebSub(hubHost, feedUrl) {
  return new Promise((resolve) => {
    const body = `hub.mode=publish&hub.url=${encodeURIComponent(feedUrl)}`;
    const req = https.request(
      {
        hostname: hubHost,
        path: '/',
        method: 'POST',
        timeout: 10000,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': Buffer.byteLength(body),
        },
      },
      (res) => {
        res.resume();
        res.on('end', () => resolve({ hub: hubHost, status: res.statusCode || 0 }));
      }
    );
    req.on('timeout', () => { req.destroy(); resolve({ hub: hubHost, status: 0, error: 'timeout' }); });
    req.on('error', (err) => resolve({ hub: hubHost, status: 0, error: err?.message || 'err' }));
    req.write(body);
    req.end();
  });
}

async function pingSearchEngines(urls) {
  const payload = {
    host: 'learn.languageticket.com',
    key: INDEXNOW_KEY,
    keyLocation: `${LEARN_ORIGIN}/${INDEXNOW_KEY}.txt`,
    urlList: [...new Set([...urls, `${LEARN_ORIGIN}/rss.xml`, `${LEARN_ORIGIN}/sitemap.xml`])],
  };
  const indexNow = await Promise.all(INDEXNOW_ENGINES.map((h) => postJson(h, '/indexnow', payload)));
  const webSub = await Promise.all([
    pingWebSub('pubsubhubbub.appspot.com', `${LEARN_ORIGIN}/rss.xml`),
    pingWebSub('pubsubhubbub.superfeedr.com', `${LEARN_ORIGIN}/rss.xml`),
  ]);
  return { indexNow, webSub };
}

async function sendOptionalAlert(text) {
  const tgToken = process.env.TELEGRAM_BOT_TOKEN;
  const tgChat = process.env.TELEGRAM_FOUNDER_CHAT_ID;
  if (tgToken && tgChat) {
    try {
      await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: tgChat, text, disable_web_page_preview: false }),
      });
    } catch { /* non-fatal */ }
  }
  const dcHook = process.env.DISCORD_ESCALATION_WEBHOOK;
  if (dcHook) {
    try {
      await fetch(dcHook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: text.slice(0, 1900) }),
      });
    } catch { /* non-fatal */ }
  }
}

export async function runDripPublish(options = {}) {
  if (String(process.env.SEO_DRIP_ENABLED || 'true').toLowerCase() === 'false') {
    console.log('[seo-drip] Kill switch SEO_DRIP_ENABLED=false active. Skipping publish.');
    return { skipped: true, reason: 'kill_switch', published: [], failures: [] };
  }

  const count = Math.min(2, Math.max(1, Number(options.count || 1)));
  const dryRun = Boolean(options.dryRun);
  const onlySlug = options.slug || null;
  const doPing = Boolean(options.ping);
  const today = options.today || isoDate();

  const paths = resolveLearnPaths(options.queueDir || null);
  const publicDir = options.publicDir ? path.resolve(options.publicDir) : paths.publicDir;
  const queueDir = paths.queueDir;
  const publishedQueueDir = path.join(queueDir, 'published');
  const logPath = options.logPath ? path.resolve(options.logPath) : paths.logPath;

  if (!fs.existsSync(queueDir)) {
    console.log(`[seo-drip] Queue dir missing: ${queueDir}`);
    return { skipped: true, reason: 'no_queue_dir', published: [], failures: [] };
  }

  const files = fs.readdirSync(queueDir)
    .filter((f) => f.endsWith('.json'))
    .sort();

  if (!files.length) {
    await sendOptionalAlert('⚠️ LanguageTicket SEO Drip: content queue is EMPTY (0 articles left).');
    return { skipped: true, reason: 'empty_queue', published: [], failures: [] };
  }

  const corpus = loadExistingCorpus(publicDir);
  const log = readJsonSafe(logPath, { entries: [], failures: [] });
  const published = [];
  const failures = [];

  for (const file of files) {
    if (published.length >= count) break;
    const fp = path.join(queueDir, file);
    let item;
    try {
      item = JSON.parse(fs.readFileSync(fp, 'utf8'));
    } catch (e) {
      failures.push({ date: today, file, errors: [`invalid_json:${e.message}`] });
      continue;
    }
    if (onlySlug && item.slug !== onlySlug) continue;

    const check = validateArticleItem(item, { corpus });
    if (!check.ok) {
      failures.push({ date: today, file, slug: item.slug, errors: check.errors });
      console.warn(`[seo-drip] Gate FAILED for ${file}: ${check.errors.join(', ')}`);
      continue;
    }

    const lang = item.lang === 'ar' ? 'ar' : 'en';
    const url = lang === 'ar'
      ? `${LEARN_ORIGIN}/ar/articles/${item.slug}/`
      : `${LEARN_ORIGIN}/articles/${item.slug}/`;
    const outDir = lang === 'ar'
      ? path.join(publicDir, 'ar', 'articles', item.slug)
      : path.join(publicDir, 'articles', item.slug);

    const faqHeading = lang === 'ar' ? 'الأسئلة الشائعة' : 'Frequently Asked Questions';
    const metaLabel = lang === 'ar'
      ? `تاريخ النشر ${today} · فريق التحرير في LanguageTicket`
      : `Published ${today} · LanguageTicket Editorial Team`;
    const innerHtml = `<header><h1>${esc(item.title)}</h1><p class="article-deck">${esc(item.deck)}</p><small class="meta">${esc(metaLabel)}</small></header><div class="prose">${item.bodyHtml}\n${renderFaqBlockHtml(item.faqEntities, faqHeading)}</div>`;

    const hreflangs = [];
    if (item.pairSlug) {
      const partnerExists = lang === 'ar'
        ? fs.existsSync(path.join(publicDir, 'articles', item.pairSlug, 'index.html'))
        : fs.existsSync(path.join(publicDir, 'ar', 'articles', item.pairSlug, 'index.html'));
      if (partnerExists) {
        if (lang === 'ar') {
          hreflangs.push(
            { hreflang: 'en', href: `${LEARN_ORIGIN}/articles/${item.pairSlug}/` },
            { hreflang: 'ar', href: url },
            { hreflang: 'x-default', href: `${LEARN_ORIGIN}/articles/${item.pairSlug}/` }
          );
        } else {
          hreflangs.push(
            { hreflang: 'en', href: url },
            { hreflang: 'ar', href: `${LEARN_ORIGIN}/ar/articles/${item.pairSlug}/` },
            { hreflang: 'x-default', href: url }
          );
        }
      }
    }
    if (!hreflangs.length) {
      hreflangs.push(...discoverHreflangs(publicDir, item.slug, item.pairSlug || null));
    }

    const switchLink = item.pairSlug && hreflangs.some((h) => h.hreflang !== lang && h.hreflang !== 'x-default')
      ? (lang === 'ar'
          ? { href: `/articles/${item.pairSlug}/`, label: 'English' }
          : { href: `/ar/articles/${item.pairSlug}/`, label: 'العربية' })
      : null;

    const html = renderStandaloneArticle({
      slug: item.slug,
      title: item.title,
      eyebrow: item.eyebrow,
      deck: item.metaDescription,
      categoryFile: lang === 'ar' ? '/ar/' : item.categoryFile,
      categoryName: item.categoryName,
      innerHtml,
      datePublished: today,
      dateModified: today,
      lang,
      faqEntities: item.faqEntities,
      hreflangs,
      switchLink,
    });

    if (!dryRun) {
      fs.mkdirSync(outDir, { recursive: true });
      fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
      syncPartnerHreflang(publicDir, item);
      updateSitemapXml(path.join(publicDir, 'sitemap.xml'), url, today);
      updateArticlesDirectory(publicDir, item);
      updateLlmsTxt(publicDir, item);
      fs.mkdirSync(publishedQueueDir, { recursive: true });
      fs.renameSync(fp, path.join(publishedQueueDir, file));
      if (lang === 'ar') {
        corpus.slugsAr.add(item.slug);
        corpus.titlesAr.add(item.title.toLowerCase());
        corpus.descsAr.add(item.metaDescription.toLowerCase());
      } else {
        corpus.slugsEn.add(item.slug);
        corpus.titlesEn.add(item.title.toLowerCase());
        corpus.descsEn.add(item.metaDescription.toLowerCase());
      }
    }

    published.push({
      date: today,
      file,
      slug: item.slug,
      lang,
      title: item.title,
      metaDescription: item.metaDescription,
      socialBlurb: item.socialBlurb,
      categoryName: item.categoryName,
      url,
      wordCount: check.stats.wordCount,
      dryRun,
    });
  }

  let pingResults = null;
  if (!dryRun && published.length) {
    updateRssXml(path.join(publicDir, 'rss.xml'), published);
    if (doPing) {
      pingResults = await pingSearchEngines(published.map((p) => p.url));
    }
  }

  const remaining = fs.existsSync(queueDir)
    ? fs.readdirSync(queueDir).filter((f) => f.endsWith('.json')).length
    : 0;

  if (!dryRun) {
    for (const p of published) {
      log.entries.push({ ...p, pingResults: pingResults || undefined });
    }
    for (const f of failures) {
      log.failures.push(f);
    }
    writeJson(logPath, log);

    if (failures.length) {
      await sendOptionalAlert(
        `⚠️ LanguageTicket SEO Drip skipped ${failures.length} item(s):\n${failures.map((f) => `- ${f.file}: ${f.errors.join(', ')}`).join('\n')}`
      );
    }
    if (remaining < 14) {
      await sendOptionalAlert(`⚠️ LanguageTicket SEO Drip queue low: ${remaining} article(s) remaining (~${remaining} days).`);
    }
    if (published.length) {
      await sendOptionalAlert(
        `✅ LanguageTicket SEO Drip published ${published.length} article(s) (${remaining} left):\n${published.map((p) => `- [${p.lang.toUpperCase()}] ${p.title}\n  ${p.url}`).join('\n')}`
      );
    }
  }

  const summary = { published, failures, remaining, pingResults, dryRun };
  console.log(JSON.stringify(summary, null, 2));
  return summary;
}

async function main() {
  const args = process.argv.slice(2);
  const countArg = args.find((a) => a.startsWith('--count='));
  const slugArg = args.find((a) => a.startsWith('--slug='));
  const qArg = args.find((a) => a.startsWith('--queue-dir='));
  const pArg = args.find((a) => a.startsWith('--public-dir='));
  const lArg = args.find((a) => a.startsWith('--log-path='));
  await runDripPublish({
    count: countArg ? Number(countArg.slice(8)) : 1,
    slug: slugArg ? slugArg.slice(7) : null,
    dryRun: args.includes('--dry-run'),
    ping: args.includes('--ping'),
    queueDir: qArg ? qArg.slice(12) : null,
    publicDir: pArg ? pArg.slice(13) : null,
    logPath: lArg ? lArg.slice(11) : null,
  });
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch((err) => {
    console.error('[seo-drip] Fatal:', err);
    process.exit(1);
  });
}
