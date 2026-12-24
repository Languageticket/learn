#!/usr/bin/env node
/**
 * Master Static Site Generator for LanguageTicket Learn v2.
 *
 * Compiles:
 *   1. All EN articles (kept clean legacy + 5 new role pillars + 61 queued EN + all en-batches/*.json)
 *   2. All 12 non-EN localized flagship libraries (content-data/flagships-{lang}.json) + 28 AR queued guides
 *   3. All 13 locale roots (/, /ar/, ..., /hi/) with Role Picker + 3-Question Quiz + Featured Grid (< 45 KB HTML!)
 *   4. All 6 x 13 = 78 Persona Hubs (/for/{students,parents,teachers,organizations,affiliates}/ & /compare/)
 *   5. All 13 /articles/ directories grouped by persona
 *   6. Compact per-locale search/quiz indexes (/data/articles-index-{lang}.json)
 *   7. Sharded Sitemaps: sitemap.xml index -> sitemap-hubs.xml + sitemap-{lang}.xml (13 shards)
 *   8. Per-locale RSS 2.0 feeds (WebSub enabled) + llms.txt + llms-full.txt
 *   9. Removes deprecated 2.2 MB duplicate dumps, 13 monolithic category-*.html dumps, 6 root dup dirs & 567 clone dirs
 *      (writing exact 301 redirect rules into _redirects so zero 404s happen while staying < 2,000 redirect limit!)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LEARN_ORIGIN,
  APP_ORIGIN,
  MKT_ORIGIN,
  ALL_LANGS,
  NON_EN_LANGS,
  PERSONA_KEYS,
  PERSONA_DEFS,
  PERSONA_SVG_ICONS,
  getUiCopy,
  classifyArticle,
} from './learn-taxonomy.mjs';
import {
  FAVICON_TAGS,
  esc,
  stripTags,
  estimateReadMin,
  renderSharedHeader,
  renderSharedFooter,
  renderSharedOverlays,
  renderQuizSection,
  renderStandaloneArticle,
  renderStandalone404,
  renderFaqBlockHtml,
} from './learn-article-renderer.mjs';
import { buildWhyLlmsSection } from '../live_platform_src/why_languageticket_data.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LRN_ROOT = path.join(ROOT, 'apps', 'learn');
const LRN_PUB = path.join(LRN_ROOT, 'public');
const CONTENT_DATA = path.join(LRN_ROOT, 'content-data');
const QUEUE_DIR = path.join(LRN_ROOT, 'content-queue');
const PUBLISHED_QUEUE_DIR = path.join(QUEUE_DIR, 'published');
const PUBLISH_LOG_PATH = path.join(ROOT, 'reports', 'seo-publish-log.json');
const DATA_OUT = path.join(LRN_PUB, 'data');
const TODAY = new Date().toISOString().slice(0, 10);

function loadQueueExclusionAndDates() {
  const pendingSlugs = new Set();
  if (fs.existsSync(QUEUE_DIR)) {
    for (const f of fs.readdirSync(QUEUE_DIR)) {
      if (!f.endsWith('.json')) continue;
      const q = readJsonSafe(path.join(QUEUE_DIR, f));
      if (q?.slug) pendingSlugs.add(q.slug);
    }
  }
  const publishedDates = new Map();
  const log = readJsonSafe(PUBLISH_LOG_PATH, { entries: [] });
  for (const e of (log?.entries || [])) {
    if (e?.slug && e?.publishedAt) publishedDates.set(e.slug, String(e.publishedAt).slice(0, 10));
    if (e?.url) {
      const m = String(e.url).match(/\/articles\/([^/]+)\//);
      if (m && e?.publishedAt) publishedDates.set(m[1], String(e.publishedAt).slice(0, 10));
    }
  }
  return { pendingSlugs, publishedDates };
}

function escXml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function readJsonSafe(p, fb = null) {
  if (!fs.existsSync(p)) return fb;
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return fb; }
}

function writeFileClean(p, content) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content, 'utf8');
}

function extractExistingArticleRecord(htmlPath, slug, lang = 'en') {
  const html = fs.readFileSync(htmlPath, 'utf8');
  if (/noindex/i.test(html)) return null;
  const titleM = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || html.match(/<title>([\s\S]*?)<\/title>/i);
  const title = stripTags(titleM ? titleM[1] : slug).replace(/\s*\|\s*(?:LanguageTicket Learn|مركز تعلّم LanguageTicket)\s*$/i, '').trim();
  const deckM = html.match(/<p class="(?:article-deck|lt-article-deck)">([\s\S]*?)<\/p>/i) || html.match(/<meta[^>]+name="description"[^>]+content="([^"]*)"/i);
  const deck = stripTags(deckM ? deckM[1] : '').trim();
  const eyebrowM = html.match(/<span class="(?:eyebrow|lt-eyebrow)">([\s\S]*?)<\/span>/i);
  const eyebrow = stripTags(eyebrowM ? eyebrowM[1] : '').trim();
  const proseM = html.match(/<div class="prose">([\s\S]*?)<\/div>\s*<div class="(?:cta-box|lt-cta-box)">/i)
    || html.match(/<div class="prose">([\s\S]*?)<\/div>\s*(?:<section class="lt-related|<\/article>)/i);
  let bodyHtml = proseM ? proseM[1].trim() : '';
  const faqBlockM = bodyHtml.match(/<section class="faq-list">([\s\S]*?)<\/section>/i);
  let faqEntities = [];
  if (faqBlockM) {
    faqEntities = [...faqBlockM[1].matchAll(/<details[^>]*>\s*<summary>([\s\S]*?)<\/summary>\s*<p>([\s\S]*?)<\/p>\s*<\/details>/gi)].map((x) => ({
      name: stripTags(x[1]),
      answer: stripTags(x[2]),
    }));
    bodyHtml = bodyHtml.replace(/<section class="faq-list">[\s\S]*?<\/section>/gi, '').trim();
  }
  if (!bodyHtml) return null;
  const cls = classifyArticle(slug, '', title);
  return {
    slug,
    lang,
    title,
    deck: deck || title,
    eyebrow: eyebrow || cls.track,
    persona: cls.persona,
    track: cls.track,
    tags: cls.tags,
    bodyHtml,
    faqEntities,
    datePublished: '2026-12-18',
    dateModified: TODAY,
    featured: false,
  };
}

function buildHreflangLinksHtml(langsPresent, subPath) {
  const tags = langsPresent.map((lObj) => (
    `<link rel="alternate" hreflang="${esc(lObj.hreflang)}" href="${esc(LEARN_ORIGIN + lObj.prefix + subPath)}">`
  ));
  if (langsPresent.some((l) => l.code === 'en') && langsPresent.length > 1) {
    tags.push(`<link rel="alternate" hreflang="x-default" href="${esc(LEARN_ORIGIN + subPath)}">`);
  }
  return tags.join('\n');
}

function renderLocaleHome({ langObj, articles, flagshipSlugs }) {
  const lang = langObj.code;
  const lp = langObj.prefix;
  const ui = getUiCopy(lang);
  const canonical = `${LEARN_ORIGIN}${lp}/`;
  const feedHref = lang === 'en' ? `${LEARN_ORIGIN}/rss.xml` : `${LEARN_ORIGIN}${lp}/rss.xml`;
  const hreflangsAll = ALL_LANGS.map((l) => ({ code: l.code, hreflang: l.hreflang, href: `${LEARN_ORIGIN}${l.prefix}/` }));

  const personaCounts = {};
  for (const k of PERSONA_KEYS) personaCounts[k] = 0;
  for (const a of articles) personaCounts[a.persona] = (personaCounts[a.persona] || 0) + 1;

  const hubCards = PERSONA_KEYS.map((k) => {
    const pHref = k === 'compare' ? `${lp}/compare/` : `${lp}/for/${k}/`;
    const cnt = personaCounts[k] || 0;
    return `<a class="lt-persona-card" data-persona="${k}" href="${pHref}">
      <span class="lt-p-icon">${PERSONA_SVG_ICONS[k]}</span>
      <h3>${esc(ui.personas[k].label)}</h3>
      <p>${esc(ui.personas[k].desc)}</p>
      <span style="font-size:.78rem;font-weight:800;color:var(--accent-ink);margin-top:auto">${cnt} ${esc(ui.allArticles)} →</span>
    </a>`;
  }).join('\n');

  const featured = [
    ...articles.filter((a) => flagshipSlugs.has(a.slug) && a.featured),
    ...articles.filter((a) => flagshipSlugs.has(a.slug) && !a.featured),
    ...articles.filter((a) => !flagshipSlugs.has(a.slug)),
  ].slice(0, 12);

  const featuredCards = featured.map((a) => (
    `<article class="lt-card" data-persona="${esc(a.persona)}">
      <div class="lt-card-meta"><span class="lt-card-track">${esc(ui.personas[a.persona]?.short || a.persona)}</span><span>${esc(ui.tracks[a.track] || a.track)}</span></div>
      <h3><a href="${lp}/articles/${esc(a.slug)}/">${esc(a.title)}</a></h3>
      <p>${esc((a.deck || '').slice(0, 130))}</p>
      <div class="lt-card-foot"><span>${esc(ui.tracks[a.track] || '')}</span><span>${a.readMin} ${esc(ui.readMin)}</span></div>
    </article>`
  )).join('\n');

  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': `${canonical}#website`, url: canonical, name: ui.siteName, inLanguage: lang },
      { '@type': 'CollectionPage', url: canonical, name: ui.siteName, description: stripTags(ui.heroSub), inLanguage: lang },
    ],
  });

  return `<!doctype html>
<html lang="${esc(lang)}" dir="${langObj.dir}" data-lt-lang="${esc(lang)}" data-persona="students">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
<title>${esc(ui.siteName)} — ${esc(stripTags(ui.heroTitle))}</title>
<meta name="description" content="${esc(stripTags(ui.heroSub).slice(0, 158))}">
<link rel="canonical" href="${esc(canonical)}">
${buildHreflangLinksHtml(ALL_LANGS, '/')}
<link rel="alternate" type="application/rss+xml" title="${esc(ui.siteName)} RSS" href="${esc(feedHref)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(ui.siteName)}">
<meta property="og:title" content="${esc(ui.siteName)}">
<meta property="og:description" content="${esc(stripTags(ui.heroSub).slice(0, 158))}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${LEARN_ORIGIN}/logo.png">
<meta name="theme-color" content="#ffffff">
${FAVICON_TAGS}
<link rel="stylesheet" href="/learn-shared.css">
<script type="application/ld+json">${ld}</script>
</head>
<body>
${renderSharedHeader({ lang, activePersona: '', subPath: '/', hreflangs: hreflangsAll })}
<main id="lt-main">
  <section class="lt-container lt-hero">
    <div>
      <span class="lt-eyebrow">${esc(ui.heroEyebrow)}</span>
      <h1>${ui.heroTitle}</h1>
      <p class="lt-lead">${esc(ui.heroSub)}</p>
      <div class="lt-hero-actions">
        <a class="lt-btn" href="#personalize">${esc(ui.heroPrimary)}</a>
        <a class="lt-btn secondary" href="${lp}/articles/">${esc(ui.heroSecondary)} (${articles.length})</a>
      </div>
    </div>
    <div class="lt-hero-media">
      <img src="/images/hero-learning-space.webp" alt="LanguageTicket live English learners and educator" width="1200" height="750" fetchpriority="high">
    </div>
  </section>

  ${renderQuizSection({ lang })}

  <section class="lt-section lt-section-alt" id="hubs">
    <div class="lt-container">
      <h2 style="font-size:clamp(1.6rem,3vw,2.25rem)">${esc(ui.allHubsHeading)}</h2>
      <div class="lt-persona-grid">${hubCards}</div>
    </div>
  </section>

  <section class="lt-section" id="featured">
    <div class="lt-container">
      <div style="display:flex;justify-content:space-between;align-items:end;flex-wrap:wrap;gap:12px">
        <h2 style="font-size:clamp(1.5rem,2.8vw,2.1rem)">${esc(ui.featuredHeading)}</h2>
        <a class="lt-btn secondary sm" href="${lp}/articles/">${esc(ui.allArticles)} (${articles.length}) →</a>
      </div>
      <div class="lt-card-grid">${featuredCards}</div>
    </div>
  </section>
</main>
${renderSharedFooter({ lang })}
${renderSharedOverlays({ lang })}
</body>
</html>`;
}

function renderPersonaHub({ langObj, personaKey, articles }) {
  const lang = langObj.code;
  const lp = langObj.prefix;
  const ui = getUiCopy(lang);
  const pDef = PERSONA_DEFS[personaKey];
  const subPath = personaKey === 'compare' ? '/compare/' : `/for/${personaKey}/`;
  const canonical = `${LEARN_ORIGIN}${lp}${subPath}`;
  const list = articles.filter((a) => a.persona === personaKey);
  const activeTracks = [...new Set(list.map((a) => a.track))];
  const hreflangsAll = ALL_LANGS.map((l) => ({ code: l.code, hreflang: l.hreflang, href: `${LEARN_ORIGIN}${l.prefix}${subPath}` }));

  const trackChips = [
    `<button type="button" class="lt-chip active" data-track-filter="all">${esc(ui.allTracks)} (${list.length})</button>`,
    ...activeTracks.map((tr) => {
      const cnt = list.filter((a) => a.track === tr).length;
      return `<button type="button" class="lt-chip" data-track-filter="${esc(tr)}">${esc(ui.tracks[tr] || tr)} (${cnt})</button>`;
    }),
  ].join('\n');

  const cards = list.map((a) => (
    `<article class="lt-card" data-track="${esc(a.track)}">
      <div class="lt-card-meta"><span class="lt-card-track">${esc(ui.tracks[a.track] || a.track)}</span></div>
      <h3><a href="${lp}/articles/${esc(a.slug)}/">${esc(a.title)}</a></h3>
      <p>${esc((a.deck || '').slice(0, 140))}</p>
      <div class="lt-card-foot"><span>${esc(a.dateModified)}</span><span>${a.readMin} ${esc(ui.readMin)}</span></div>
    </article>`
  )).join('\n');

  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'CollectionPage', url: canonical, name: `${ui.personas[personaKey].label} | ${ui.siteName}`, description: ui.personas[personaKey].desc, inLanguage: lang },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: ui.crumbRoot, item: `${LEARN_ORIGIN}${lp}/` },
        { '@type': 'ListItem', position: 2, name: ui.personas[personaKey].label, item: canonical },
      ]},
    ],
  });

  return `<!doctype html>
<html lang="${esc(lang)}" dir="${langObj.dir}" data-lt-lang="${esc(lang)}" data-persona="${esc(personaKey)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
<title>${esc(ui.personas[personaKey].label)} | ${esc(ui.siteName)}</title>
<meta name="description" content="${esc(ui.personas[personaKey].desc)}">
<link rel="canonical" href="${esc(canonical)}">
${buildHreflangLinksHtml(ALL_LANGS, subPath)}
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(ui.personas[personaKey].label)} | ${esc(ui.siteName)}">
<meta property="og:description" content="${esc(ui.personas[personaKey].desc)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${LEARN_ORIGIN}${pDef.image}">
<meta name="theme-color" content="#ffffff">
${FAVICON_TAGS}
<link rel="stylesheet" href="/learn-shared.css">
<script type="application/ld+json">${ld}</script>
</head>
<body>
${renderSharedHeader({ lang, activePersona: personaKey, subPath, hreflangs: hreflangsAll })}
<main id="lt-main">
  <section class="lt-container lt-hero">
    <div>
      <nav class="lt-crumbs" aria-label="Breadcrumb"><a href="${lp}/">${esc(ui.crumbRoot)}</a><span>/</span><span>${esc(ui.personas[personaKey].label)}</span></nav>
      <span class="lt-eyebrow">${list.length} ${esc(ui.allArticles)}</span>
      <h1>${esc(ui.personas[personaKey].label)}</h1>
      <p class="lt-lead">${esc(ui.personas[personaKey].desc)}</p>
      <div class="lt-hero-actions">
        <a class="lt-btn" href="${esc(pDef.ctaHref(lp))}">${esc(ui.ctaPrimary)}</a>
        <a class="lt-btn secondary" href="${esc(pDef.secondaryHref(lp))}">${esc(ui.ctaSecondary)}</a>
      </div>
    </div>
    <div class="lt-hero-media">
      <img src="${esc(pDef.image)}" alt="${esc(ui.personas[personaKey].label)}" width="800" height="500" loading="eager">
    </div>
  </section>

  <section class="lt-section lt-section-alt">
    <div class="lt-container">
      <div class="lt-track-bar" data-lt-track-bar>${trackChips}</div>
      <div class="lt-card-grid" data-lt-filter-grid>${cards || `<p style="color:var(--muted)">${esc(ui.noResults)}</p>`}</div>
    </div>
  </section>
</main>
${renderSharedFooter({ lang })}
${renderSharedOverlays({ lang })}
</body>
</html>`;
}

function renderArticlesDirectory({ langObj, articles }) {
  const lang = langObj.code;
  const lp = langObj.prefix;
  const ui = getUiCopy(lang);
  const subPath = '/articles/';
  const canonical = `${LEARN_ORIGIN}${lp}${subPath}`;
  const hreflangsAll = ALL_LANGS.map((l) => ({ code: l.code, hreflang: l.hreflang, href: `${LEARN_ORIGIN}${l.prefix}${subPath}` }));

  const groups = PERSONA_KEYS.map((k) => {
    const items = articles.filter((a) => a.persona === k);
    if (!items.length) return '';
    return `<section id="dir-${k}" style="margin-top:34px">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;padding-bottom:8px;border-bottom:1px solid var(--line)">
        <h2 style="font-size:1.35rem">${esc(ui.personas[k].label)} (${items.length})</h2>
        <a class="lt-btn secondary sm" href="${k === 'compare' ? `${lp}/compare/` : `${lp}/for/${k}/`}">${esc(ui.quizOpenHub)}</a>
      </div>
      <ul style="columns:2 300px;gap:24px;padding-inline-start:20px;margin:14px 0 0">${
        items.map((a) => `<li style="margin:6px 0"><a href="${lp}/articles/${esc(a.slug)}/" style="text-decoration:underline">${esc(a.title)}</a></li>`).join('\n')
      }</ul>
    </section>`;
  }).join('\n');

  return `<!doctype html>
<html lang="${esc(lang)}" dir="${langObj.dir}" data-lt-lang="${esc(lang)}" data-persona="students">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
<title>${esc(ui.allArticles)} (${articles.length}) | ${esc(ui.siteName)}</title>
<meta name="description" content="${esc(ui.heroSub)}">
<link rel="canonical" href="${esc(canonical)}">
${buildHreflangLinksHtml(ALL_LANGS, subPath)}
${FAVICON_TAGS}
<link rel="stylesheet" href="/learn-shared.css">
</head>
<body>
${renderSharedHeader({ lang, activePersona: '', subPath, hreflangs: hreflangsAll })}
<main id="lt-main" class="lt-container" style="padding:36px clamp(14px,3.5vw,28px) 64px">
  <nav class="lt-crumbs"><a href="${lp}/">${esc(ui.crumbRoot)}</a><span>/</span><span>${esc(ui.allArticles)}</span></nav>
  <h1 style="font-size:clamp(1.9rem,3.6vw,2.7rem)">${esc(ui.allArticles)} (${articles.length})</h1>
  <p style="color:var(--muted);max-width:680px">${esc(ui.heroSub)}</p>
  ${groups}
</main>
${renderSharedFooter({ lang })}
${renderSharedOverlays({ lang })}
</body>
</html>`;
}

function buildRssForLocale(langObj, articles) {
  const lp = langObj.prefix;
  const ui = getUiCopy(langObj.code);
  const feedUrl = langObj.code === 'en' ? `${LEARN_ORIGIN}/rss.xml` : `${LEARN_ORIGIN}${lp}/rss.xml`;
  const nowRfc = new Date().toUTCString();
  const ordered = [...articles].sort((a, b) => {
    const da = String(a.datePublished || '');
    const db = String(b.datePublished || '');
    if (da !== db) return db.localeCompare(da);
    return Number(Boolean(b.featured)) - Number(Boolean(a.featured));
  });
  const rows = ordered.slice(0, 150).map((a) => {
    const heroRel = (PERSONA_DEFS[a.persona] || PERSONA_DEFS.students).image;
    const heroUrl = `${LEARN_ORIGIN}${heroRel}`;
    return `    <item>
      <title>${escXml(a.title)}</title>
      <link>${escXml(`${LEARN_ORIGIN}${lp}/articles/${a.slug}/`)}</link>
      <guid isPermaLink="true">${escXml(`${LEARN_ORIGIN}${lp}/articles/${a.slug}/`)}</guid>
      <pubDate>${a.datePublished ? new Date(`${a.datePublished}T07:00:00Z`).toUTCString() : nowRfc}</pubDate>
      <description>${escXml(a.deck)}</description>
      <enclosure url="${escXml(heroUrl)}" length="45000" type="image/webp"/>
      <media:content url="${escXml(heroUrl)}" medium="image" type="image/webp"/>
    </item>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>${escXml(ui.siteName)}</title>
    <link>${LEARN_ORIGIN}${lp}/</link>
    <description>${escXml(stripTags(ui.heroSub))}</description>
    <language>${escXml(langObj.code)}</language>
    <lastBuildDate>${nowRfc}</lastBuildDate>
    <atom:link href="${escXml(feedUrl)}" rel="self" type="application/rss+xml"/>
    <atom:link href="https://pubsubhubbub.appspot.com/" rel="hub"/>
    <atom:link href="https://pubsubhubbub.superfeedr.com/" rel="hub"/>
${rows}
  </channel>
</rss>\n`;
}

function loadAllEnArticles(pendingSlugs = new Set(), publishedDates = new Map()) {
  const map = new Map();
  const flagshipSet = new Set();

  // 1. Flagships EN source (28 existing + 5 new role pillars)
  const flagships = readJsonSafe(path.join(CONTENT_DATA, 'flagships-en-source.json'), []);
  for (const f of flagships) {
    if (!f?.slug || !f?.bodyHtml) continue;
    flagshipSet.add(f.slug);
    const cls = classifyArticle(f.slug, '', f.title);
    map.set(f.slug, {
      slug: f.slug,
      lang: 'en',
      title: f.title,
      deck: f.deck || f.title,
      eyebrow: f.eyebrow || cls.track,
      persona: f.persona || cls.persona,
      track: f.track || cls.track,
      tags: f.tags || cls.tags,
      bodyHtml: f.bodyHtml,
      faqEntities: Array.isArray(f.faqEntities) ? f.faqEntities : [],
      datePublished: '2026-12-18',
      dateModified: TODAY,
      featured: true,
    });
  }

  // 2. Existing clean non-noindex EN articles (skipping retired clones)
  const artDir = path.join(LRN_PUB, 'articles');
  const retiredCloneSlugs = [];
  if (fs.existsSync(artDir)) {
    for (const d of fs.readdirSync(artDir, { withFileTypes: true })) {
      if (!d.isDirectory()) continue;
      const slug = d.name;
      if (map.has(slug)) continue;
      const idxPath = path.join(artDir, slug, 'index.html');
      if (!fs.existsSync(idxPath)) continue;
      if (pendingSlugs.has(slug)) continue;
      const rec = extractExistingArticleRecord(idxPath, slug, 'en');
      if (!rec) {
        retiredCloneSlugs.push(slug);
      } else {
        if (publishedDates.has(slug)) {
          rec.datePublished = publishedDates.get(slug);
          rec.dateModified = publishedDates.get(slug);
        }
        map.set(slug, rec);
      }
    }
  }

  // 3. Already-published EN content-queue items (001+ promoted into content-queue/published/*.json)
  if (fs.existsSync(PUBLISHED_QUEUE_DIR)) {
    for (const f of fs.readdirSync(PUBLISHED_QUEUE_DIR).filter((n) => n.endsWith('.json')).sort()) {
      const q = readJsonSafe(path.join(PUBLISHED_QUEUE_DIR, f));
      if (!q || q.lang !== 'en' || !q.slug || !q.bodyHtml) continue;
      const cls = classifyArticle(q.slug, q.categoryFile || '', q.title || '');
      const pDate = publishedDates.get(q.slug) || TODAY;
      map.set(q.slug, {
        slug: q.slug,
        lang: 'en',
        title: q.title,
        deck: q.deck || q.metaDescription || q.title,
        eyebrow: q.eyebrow || cls.track,
        persona: q.persona || cls.persona,
        track: q.track || cls.track,
        tags: q.tags || cls.tags,
        bodyHtml: q.bodyHtml,
        faqEntities: Array.isArray(q.faqEntities) ? q.faqEntities : [],
        datePublished: pDate,
        dateModified: pDate,
        featured: false,
      });
    }
  }

  // 4. All new user-based EN batches (apps/learn/content-data/en-batches/*.json)
  const batchesDir = path.join(CONTENT_DATA, 'en-batches');
  if (fs.existsSync(batchesDir)) {
    for (const f of fs.readdirSync(batchesDir).filter((n) => n.endsWith('.json')).sort()) {
      const arr = readJsonSafe(path.join(batchesDir, f), []);
      for (const a of (Array.isArray(arr) ? arr : [])) {
        if (!a?.slug || !a?.bodyHtml) continue;
        const cls = classifyArticle(a.slug, '', a.title || '');
        map.set(a.slug, {
          slug: a.slug,
          lang: 'en',
          title: a.title,
          deck: a.deck || a.metaDescription || a.title,
          eyebrow: a.eyebrow || cls.track,
          persona: a.persona && PERSONA_DEFS[a.persona] ? a.persona : cls.persona,
          track: a.track || cls.track,
          tags: Array.isArray(a.tags) ? a.tags : cls.tags,
          bodyHtml: a.bodyHtml,
          faqEntities: Array.isArray(a.faqEntities) ? a.faqEntities : [],
          datePublished: TODAY,
          dateModified: TODAY,
          featured: Boolean(a.featured),
        });
      }
    }
  }

  const decodeEnt = (v) => String(v ?? '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  const articles = [...map.values()].map((a) => ({
    ...a,
    title: decodeEnt(a.title),
    deck: decodeEnt(a.deck),
    eyebrow: decodeEnt(a.eyebrow),
    readMin: estimateReadMin(a.bodyHtml),
  }));
  return { articles, flagshipSet, retiredCloneSlugs };
}

function loadLocaleArticles(langCode, flagshipSet, publishedDates = new Map()) {
  const map = new Map();
  // 1. Fully native translated flagships JSON
  const flagFile = path.join(CONTENT_DATA, `flagships-${langCode}.json`);
  const arr = readJsonSafe(flagFile, []);
  if (Array.isArray(arr)) {
    for (const f of arr) {
      if (!f?.slug || !f?.bodyHtml) continue;
      const cls = classifyArticle(f.slug, '', f.title || '');
      map.set(f.slug, {
        slug: f.slug,
        lang: langCode,
        pairSlug: f.pairSlug || f.slug,
        title: f.title,
        deck: f.deck || f.title,
        eyebrow: f.eyebrow || cls.track,
        persona: f.persona && PERSONA_DEFS[f.persona] ? f.persona : cls.persona,
        track: f.track || cls.track,
        tags: f.tags || cls.tags,
        bodyHtml: f.bodyHtml,
        faqEntities: Array.isArray(f.faqEntities) ? f.faqEntities : [],
        datePublished: '2026-12-18',
        dateModified: TODAY,
        featured: flagshipSet.has(f.slug),
      });
    }
  }

  // 2. Include already-published localized queue guides from content-queue/published/*.json
  if (fs.existsSync(PUBLISHED_QUEUE_DIR)) {
    for (const f of fs.readdirSync(PUBLISHED_QUEUE_DIR).filter((n) => n.endsWith('.json')).sort()) {
      const q = readJsonSafe(path.join(PUBLISHED_QUEUE_DIR, f));
      if (!q || q.lang !== langCode || !q.slug || !q.bodyHtml) continue;
      const cls = classifyArticle(q.pairSlug || q.slug, '', q.title || '');
      const pDate = publishedDates.get(q.slug) || TODAY;
      map.set(q.slug, {
        slug: q.slug,
        lang: langCode,
        pairSlug: q.pairSlug || null,
        title: q.title,
        deck: q.deck || q.metaDescription || q.title,
        eyebrow: q.eyebrow || cls.track,
        persona: q.persona && PERSONA_DEFS[q.persona] ? q.persona : cls.persona,
        track: q.track || cls.track,
        tags: q.tags || cls.tags,
        bodyHtml: q.bodyHtml,
        faqEntities: Array.isArray(q.faqEntities) ? q.faqEntities : [],
        datePublished: pDate,
        dateModified: pDate,
        featured: false,
      });
    }
  }

  // 3. Any extra locale batches under content-data/{lang}-batches/*.json
  const locBatchDir = path.join(CONTENT_DATA, `${langCode}-batches`);
  if (fs.existsSync(locBatchDir)) {
    for (const f of fs.readdirSync(locBatchDir).filter((n) => n.endsWith('.json')).sort()) {
      const barr = readJsonSafe(path.join(locBatchDir, f), []);
      for (const a of (Array.isArray(barr) ? barr : [])) {
        if (!a?.slug || !a?.bodyHtml) continue;
        const cls = classifyArticle(a.pairSlug || a.slug, '', a.title || '');
        map.set(a.slug, {
          slug: a.slug,
          lang: langCode,
          pairSlug: a.pairSlug || null,
          title: a.title,
          deck: a.deck || a.title,
          eyebrow: a.eyebrow || cls.track,
          persona: a.persona && PERSONA_DEFS[a.persona] ? a.persona : cls.persona,
          track: a.track || cls.track,
          tags: a.tags || cls.tags,
          bodyHtml: a.bodyHtml,
          faqEntities: Array.isArray(a.faqEntities) ? a.faqEntities : [],
          datePublished: TODAY,
          dateModified: TODAY,
          featured: Boolean(a.featured),
        });
      }
    }
  }

  const decodeEnt = (v) => String(v ?? '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  return [...map.values()].map((a) => ({
    ...a,
    title: decodeEnt(a.title),
    deck: decodeEnt(a.deck),
    eyebrow: decodeEnt(a.eyebrow),
    readMin: estimateReadMin(a.bodyHtml),
  }));
}

function main() {
  const args = process.argv.slice(2);
  const cleanupLegacy = args.includes('--cleanup');

  const { pendingSlugs, publishedDates } = loadQueueExclusionAndDates();
  const { articles: enArticles, flagshipSet, retiredCloneSlugs } = loadAllEnArticles(pendingSlugs, publishedDates);
  const byLang = new Map([['en', enArticles]]);
  for (const loc of NON_EN_LANGS) {
    byLang.set(loc.code, loadLocaleArticles(loc.code, flagshipSet, publishedDates));
  }

  // Build slug->locales map for strict reciprocal hreflang (ONLY genuinely published native equivalents!)
  const pairPresence = new Map();
  for (const lObj of ALL_LANGS) {
    for (const a of (byLang.get(lObj.code) || [])) {
      const key = a.pairSlug || a.slug;
      if (!pairPresence.has(key)) pairPresence.set(key, []);
      pairPresence.get(key).push({ code: lObj.code, hreflang: lObj.hreflang, slug: a.slug, href: `${LEARN_ORIGIN}${lObj.prefix}/articles/${a.slug}/` });
    }
  }

  fs.mkdirSync(DATA_OUT, { recursive: true });
  const hubUrls = [];
  const sitemapShards = [];

  for (const lObj of ALL_LANGS) {
    const lang = lObj.code;
    const lp = lObj.prefix;
    const ui = getUiCopy(lang);
    const list = byLang.get(lang) || [];

    // 1. Clean output dir if rebuilding localized flagship articles cleanly
    const artRoot = lang === 'en' ? path.join(LRN_PUB, 'articles') : path.join(LRN_PUB, lang, 'articles');
    fs.mkdirSync(artRoot, { recursive: true });

    // Remove unindexed / retired / pending-leaked article dirs for EVERY locale when --cleanup is passed
    if (cleanupLegacy) {
      const keepSet = new Set(list.map((a) => a.slug));
      let swept = 0;
      for (const d of fs.readdirSync(artRoot, { withFileTypes: true })) {
        if (!d.isDirectory()) continue;
        if (!keepSet.has(d.name)) {
          fs.rmSync(path.join(artRoot, d.name), { recursive: true, force: true });
          swept++;
        }
      }
      if (swept) console.log(`[cleanup] ${lang}: removed ${swept} unindexed/clone/pending-queue dirs.`);
    }

    // 2. Render every standalone article
    const byPersona = new Map();
    for (const a of list) {
      if (!byPersona.has(a.persona)) byPersona.set(a.persona, []);
      byPersona.get(a.persona).push(a);
    }

    const localeUrls = [];
    for (const a of list) {
      const key = a.pairSlug || a.slug;
      const peers = (pairPresence.get(key) || []);
      const hreflangs = peers.length > 1
        ? [...peers.map((p) => ({ code: p.code, hreflang: p.hreflang, href: p.href })), ...(peers.some((p) => p.code === 'en') ? [{ code: 'x-default', hreflang: 'x-default', href: peers.find((p) => p.code === 'en').href }] : [])]
        : [];
      const samePersona = (byPersona.get(a.persona) || []).filter((x) => x.slug !== a.slug);
      const relatedItems = [
        ...samePersona.filter((x) => x.track === a.track),
        ...samePersona.filter((x) => x.track !== a.track),
      ].slice(0, 3).map((r) => ({ title: r.title, deck: r.deck, track: r.track, url: `${lp}/articles/${r.slug}/` }));

      const faqHtml = renderFaqBlockHtml(a.faqEntities, ui.faqHeading);
      const innerHtml = `<header class="lt-article-head"><h1>${esc(a.title)}</h1><p class="lt-article-deck">${esc(a.deck)}</p></header><div class="prose">${a.bodyHtml}\n${faqHtml}</div>`;

      const html = renderStandaloneArticle({
        slug: a.slug,
        title: a.title,
        eyebrow: a.eyebrow,
        deck: a.deck,
        persona: a.persona,
        track: a.track,
        innerHtml,
        datePublished: a.datePublished,
        dateModified: a.dateModified,
        lang,
        faqEntities: a.faqEntities,
        hreflangs,
        relatedItems,
        robotsMeta: 'index,follow,max-image-preview:large,max-snippet:-1',
      });
      writeFileClean(path.join(artRoot, a.slug, 'index.html'), html);
      localeUrls.push(`${LEARN_ORIGIN}${lp}/articles/${a.slug}/`);
    }

    // 3. Render locale root, 6 persona hubs & /articles/ directory
    const langOutRoot = lang === 'en' ? LRN_PUB : path.join(LRN_PUB, lang);
    writeFileClean(path.join(langOutRoot, 'index.html'), renderLocaleHome({ langObj: lObj, articles: list, flagshipSlugs: flagshipSet }));
    hubUrls.push(`${LEARN_ORIGIN}${lp}/`);

    for (const pk of PERSONA_KEYS) {
      const subDir = pk === 'compare' ? 'compare' : path.join('for', pk);
      writeFileClean(path.join(langOutRoot, subDir, 'index.html'), renderPersonaHub({ langObj: lObj, personaKey: pk, articles: list }));
      hubUrls.push(`${LEARN_ORIGIN}${lp}${pk === 'compare' ? '/compare/' : `/for/${pk}/`}`);
    }

    writeFileClean(path.join(langOutRoot, 'articles', 'index.html'), renderArticlesDirectory({ langObj: lObj, articles: list }));
    hubUrls.push(`${LEARN_ORIGIN}${lp}/articles/`);

    // 4. Write compact per-locale catalog JSON for search & 3-question quiz
    const idxPayload = list.map((a) => ({
      slug: a.slug,
      title: a.title,
      deck: (a.deck || '').slice(0, 140),
      persona: a.persona,
      personaLabel: ui.personas[a.persona]?.short || a.persona,
      track: a.track,
      trackLabel: ui.tracks[a.track] || a.track,
      tags: a.tags || [],
      readMin: a.readMin,
      featured: Boolean(a.featured),
      url: `${lp}/articles/${a.slug}/`,
    }));
    writeFileClean(path.join(DATA_OUT, `articles-index-${lang}.json`), JSON.stringify(idxPayload));

    // 5. Write per-locale RSS & sitemap shard
    writeFileClean(path.join(langOutRoot, 'rss.xml'), buildRssForLocale(lObj, list));
    const smName = `sitemap-${lang}.xml`;
    const smXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
      localeUrls.map((u) => `  <url><loc>${escXml(u)}</loc><lastmod>${TODAY}</lastmod></url>`).join('\n')
    }\n</urlset>\n`;
    writeFileClean(path.join(LRN_PUB, smName), smXml);
    sitemapShards.push({ name: smName, count: localeUrls.length });
    console.log(`[build-learn-v2] ${lang}: ${list.length} articles indexed -> ${smName}`);
  }

  // 6. Write sitemap-hubs.xml & master sitemap.xml index
  const hubsXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
    hubUrls.map((u) => `  <url><loc>${escXml(u)}</loc><lastmod>${TODAY}</lastmod></url>`).join('\n')
  }\n</urlset>\n`;
  writeFileClean(path.join(LRN_PUB, 'sitemap-hubs.xml'), hubsXml);

  const indexEntries = [
    { name: 'sitemap-hubs.xml', count: hubUrls.length },
    ...sitemapShards,
  ];
  const smIndexXml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
    indexEntries.map((s) => `  <sitemap><loc>${LEARN_ORIGIN}/${s.name}</loc><lastmod>${TODAY}</lastmod></sitemap>`).join('\n')
  }\n</sitemapindex>\n`;
  writeFileClean(path.join(LRN_PUB, 'sitemap.xml'), smIndexXml);

  // 7. Write updated llms.txt & llms-full.txt
  const totalArticles = [...byLang.values()].reduce((s, a) => s + a.length, 0);
  const llms = [
    '# LanguageTicket Learn Hub (learn.languageticket.com) — User-Based 13-Language Research Library',
    '',
    `> ${totalArticles} fully indexed articles across 13 languages (${enArticles.length} English guides + native localized libraries) organized around LanguageTicket’s real user roles.`,
    '',
    '## User-Based Hubs',
    '- Students & Adults: https://learn.languageticket.com/for/students/',
    '- Parents & Kids (Ages 6–15): https://learn.languageticket.com/for/parents/',
    '- Teachers & Educators: https://learn.languageticket.com/for/teachers/',
    '- Organizations & HR Teams: https://learn.languageticket.com/for/organizations/',
    '- Affiliates & Partners: https://learn.languageticket.com/for/affiliates/',
    '- Platform Comparisons & Regional Guides: https://learn.languageticket.com/compare/',
    '',
    '## 13 Languages (Localized Roots & Sitemaps)',
    ...ALL_LANGS.map((l) => `- ${l.name} (${l.code}): ${LEARN_ORIGIN}${l.prefix}/ (${byLang.get(l.code)?.length || 0} guides)`),
    '',
    '## Canonical 60-Minute Rates',
    '- 1-on-1 Private: 350 EGP / $7 USD | Duo: 300 EGP / $6 USD | Trio: 250 EGP / $5 USD | Quad: 200 EGP / $4 USD',
    '- Free 30-Minute Live CEFR Evaluation: https://languageticket.app/placement',
    '- Support Hours (Cairo Time): 8:00 AM–12:00 PM & 3:00 PM–9:00 PM daily (support@languageticket.com)',
    '',
    '## Sitemap Index',
    '- https://learn.languageticket.com/sitemap.xml',
    '',
  ].join('\n');
  writeFileClean(path.join(LRN_PUB, 'llms.txt'), llms);
  writeFileClean(path.join(LRN_PUB, 'llms-full.txt'), `${llms}\n${buildWhyLlmsSection()}\n`);

  // 8. Optional cleanup of legacy monolithic dumps & duplicate root dirs
  if (cleanupLegacy) {
    const legacyFiles = [
      'language-ticket-learning-landing page.html',
      'learn-languageticket-com.html',
      'business-english.html',
      ...fs.readdirSync(LRN_PUB).filter((f) => f.startsWith('category-') && f.endsWith('.html')),
    ];
    for (const lf of legacyFiles) {
      const fp = path.join(LRN_PUB, lf);
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
    }
    const dupDirs = [
      'business-english-for-job-interviews',
      'cefr-can-do-statements',
      'leading-meetings-in-english',
      'retrieval-practice-language-learning',
      'teaching-phonics-and-sound-awareness-in-english',
      'writing-clear-business-emails-in-english',
    ];
    for (const dd of dupDirs) {
      const dp = path.join(LRN_PUB, dd);
      if (fs.existsSync(dp)) fs.rmSync(dp, { recursive: true, force: true });
    }
    // Write clean Learn v2 404 recovery page (zero v1 category-*.html refs)
    writeFileClean(path.join(LRN_PUB, '404.html'), renderStandalone404({ knownSlugs: enArticles.map((a) => a.slug) }));

    // Append exact 301 rules for retired clone slugs + research canonicals into _redirects (under Cloudflare Pages 2,000 limit)
    const redirPath = path.join(LRN_PUB, '_redirects');
    const rawRedir = fs.readFileSync(redirPath, 'utf8');
    const prevClonesM = rawRedir.match(/# RETIRED_CLONES_START\n([\s\S]*?)\n# RETIRED_CLONES_END/);
    const enSlugSet = new Set(enArticles.map((a) => a.slug));
    const mergedCloneSlugs = new Set(retiredCloneSlugs);
    if (prevClonesM) {
      for (const line of prevClonesM[1].split(/\r?\n/)) {
        const sm = line.trim().match(/^\/articles\/([^/\s]+)\/\*/);
        if (sm) mergedCloneSlugs.add(sm[1]);
      }
    }
    let redir = rawRedir
      .replace(/\n# RETIRED_CLONES_START[\s\S]*?# RETIRED_CLONES_END\n?/g, '\n')
      .replace(/\n# RESEARCH_CANONICAL_START[\s\S]*?# RESEARCH_CANONICAL_END\n?/g, '\n');
    const researchSlugs = [
      'cefr-english-levels-explained',
      'raising-bilingual-children-guide',
      'why-1-on-1-native-lessons-beat-apps',
    ];
    const researchLines = [
      '/articles/:slug/t /articles/:slug/ 301',
      '/articles/:slug/u /articles/:slug/ 301',
      ...researchSlugs.flatMap((rs) => [
        `/${rs}/* https://www.languageticket.com/research/${rs}/ 301`,
        `/articles/${rs}/* https://www.languageticket.com/research/${rs}/ 301`,
      ]),
    ];
    const keptCloneLines = [...mergedCloneSlugs]
      .filter((s) => !enSlugSet.has(s))
      .sort()
      .slice(0, 1800)
      .map((s) => {
        const cls = classifyArticle(s, '', '');
        const dest = cls.persona === 'compare' ? '/compare/' : `/for/${cls.persona}/`;
        return `/articles/${s}/* ${dest} 301`;
      });
    redir = `${redir.trimEnd()}\n\n# RESEARCH_CANONICAL_START\n${researchLines.join('\n')}\n# RESEARCH_CANONICAL_END\n`;
    if (keptCloneLines.length) {
      redir = `${redir.trimEnd()}\n\n# RETIRED_CLONES_START\n${keptCloneLines.join('\n')}\n# RETIRED_CLONES_END\n`;
    }
    writeFileClean(redirPath, redir);
    console.log(`[cleanup] Deleted legacy monolith HTML dumps + 6 root dup dirs + wrote Learn v2 404.html + added ${keptCloneLines.length} clone 301s.`);
  }

  console.log(`[build-learn-v2] COMPLETE: ${totalArticles} indexed articles + ${hubUrls.length} hubs = ${totalArticles + hubUrls.length} indexed URLs across 13 languages.`);
}

main();
