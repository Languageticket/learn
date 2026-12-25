#!/usr/bin/env node
/**
 * Master Static Site Generator for LanguageTicket Open Learning v3 (https://www.languageticket.org).
 *
 * Anti-Scaled-Content-Abuse & Playable 3-Ring Interactive Edition:
 *   1. Compiles ONLY primary-sourced, fact-checked, 3-Ring interactive guides from
 *      `apps/learn/content-data/seed-core-v3.json` (+ verified `content-queue/published/*.json`),
 *      excluding pending `content-queue/*.json` drip items and quarantined `content-archive/` batches.
 *   2. Renders all 13 locale roots (/, /ar/, ..., /hi/) with Role Picker + 3-Question Quiz + Featured Grid
 *   3. Renders all 6 x 13 = 78 Persona Hubs (/for/{students,parents,teachers,organizations,affiliates}/ & /compare/)
 *   4. Renders all 13 /articles/ directories grouped by persona
 *   5. Writes compact per-locale search/quiz indexes (/data/articles-index-{lang}.json)
 *   6. Writes sharded sitemaps: sitemap.xml index -> sitemap-hubs.xml + sitemap-{lang}.xml (13 shards)
 *   7. Writes per-locale RSS 2.0 feeds (WebSub enabled) + llms.txt + llms-full.txt
 *   8. On --cleanup, prunes all retired unindexed/unsourced HTML directories across all 13 locales and
 *      writes single-hop 301 rules into `_redirects` mapping retired slugs to their matching Persona Hub
 *      (staying well below Cloudflare Pages' 2,000 redirect rule limit).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LEARN_ORIGIN,
  APP_ORIGIN,
  MKT_ORIGIN,
  ALL_LANGS,
  PERSONA_KEYS,
  PERSONA_DEFS,
  PERSONA_SVG_ICONS,
  getUiCopy,
  getRingLabels,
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

function loadQueueExclusionAndDates() {
  const pendingByLang = new Map();
  for (const l of ALL_LANGS) pendingByLang.set(l.code, new Set());
  if (fs.existsSync(QUEUE_DIR)) {
    for (const f of fs.readdirSync(QUEUE_DIR)) {
      if (!f.endsWith('.json')) continue;
      const fp = path.join(QUEUE_DIR, f);
      if (!fs.statSync(fp).isFile()) continue;
      const q = readJsonSafe(fp);
      if (q?.slug) {
        const lc = pendingByLang.has(q.lang) ? q.lang : 'en';
        pendingByLang.get(lc).add(q.slug);
      }
    }
  }
  const publishedDates = new Map();
  const log = readJsonSafe(PUBLISH_LOG_PATH, { entries: [] });
  for (const e of (log?.entries || [])) {
    const lc = e?.lang || 'en';
    if (e?.slug && e?.publishedAt) publishedDates.set(`${lc}:${e.slug}`, String(e.publishedAt).slice(0, 10));
    if (e?.slug && e?.date) publishedDates.set(`${lc}:${e.slug}`, String(e.date).slice(0, 10));
  }
  return { pendingByLang, publishedDates };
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
  const rl = getRingLabels(lang);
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

  const featuredCards = featured.map((a) => {
    const srcCnt = Array.isArray(a.sources) ? a.sources.length : 0;
    const ringCnt = Array.isArray(a.interactiveRings) ? a.interactiveRings.length : 0;
    return `<article class="lt-card" data-persona="${esc(a.persona)}">
      <div class="lt-card-meta">
        <span class="lt-card-track">${esc(ui.personas[a.persona]?.short || a.persona)}</span>
        ${ringCnt ? `<span style="font-weight:700;color:var(--accent-ink)">◉ ${ringCnt} Rings</span>` : `<span>${esc(ui.tracks[a.track] || a.track)}</span>`}
      </div>
      <h3><a href="${lp}/articles/${esc(a.slug)}/">${esc(a.title)}</a></h3>
      <p>${esc((a.deck || '').slice(0, 130))}</p>
      <div class="lt-card-foot"><span>${srcCnt ? `✓ ${esc(rl.factChecked)} (${srcCnt})` : esc(ui.tracks[a.track] || '')}</span><span>${a.readMin} ${esc(ui.readMin)}</span></div>
    </article>`;
  }).join('\n');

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
      <span class="lt-eyebrow">${esc(ui.heroEyebrow)} · ✓ ${esc(rl.factChecked)}</span>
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
  const rl = getRingLabels(lang);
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

  const cards = list.map((a) => {
    const srcCnt = Array.isArray(a.sources) ? a.sources.length : 0;
    return `<article class="lt-card" data-track="${esc(a.track)}">
      <div class="lt-card-meta"><span class="lt-card-track">${esc(ui.tracks[a.track] || a.track)}</span>${srcCnt ? `<span>✓ ${esc(rl.factChecked)}</span>` : ''}</div>
      <h3><a href="${lp}/articles/${esc(a.slug)}/">${esc(a.title)}</a></h3>
      <p>${esc((a.deck || '').slice(0, 140))}</p>
      <div class="lt-card-foot"><span>${esc(a.dateModified)}</span><span>${a.readMin} ${esc(ui.readMin)}</span></div>
    </article>`;
  }).join('\n');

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

function normalizeRecord(raw, publishedDates, defaultFeatured = false) {
  const lang = ALL_LANGS.some((l) => l.code === raw.lang) ? raw.lang : 'en';
  const cls = classifyArticle(raw.pairSlug || raw.slug, raw.categoryFile || '', raw.title || '');
  const decodeEnt = (v) => String(v ?? '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  const pDate = publishedDates.get(`${lang}:${raw.slug}`) || raw.datePublished || TODAY;
  return {
    slug: raw.slug,
    lang,
    pairSlug: raw.pairSlug || (lang === 'en' ? raw.slug : null),
    title: decodeEnt(raw.title),
    deck: decodeEnt(raw.deck || raw.metaDescription || raw.title),
    metaDescription: decodeEnt(raw.metaDescription || raw.deck || raw.title),
    eyebrow: decodeEnt(raw.eyebrow || cls.track),
    persona: raw.persona && PERSONA_DEFS[raw.persona] ? raw.persona : cls.persona,
    track: raw.track || cls.track,
    tags: Array.isArray(raw.tags) ? raw.tags : cls.tags,
    bodyHtml: raw.bodyHtml,
    faqEntities: Array.isArray(raw.faqEntities) ? raw.faqEntities : [],
    informationGain: raw.informationGain || null,
    sources: Array.isArray(raw.sources) ? raw.sources : [],
    factChecks: Array.isArray(raw.factChecks) ? raw.factChecks : [],
    interactiveRings: Array.isArray(raw.interactiveRings) ? raw.interactiveRings : [],
    cheatSheet: raw.cheatSheet || null,
    datePublished: pDate,
    dateModified: raw.dateModified || TODAY,
    featured: raw.featured !== undefined ? Boolean(raw.featured) : defaultFeatured,
    readMin: estimateReadMin(raw.bodyHtml),
  };
}

function loadVerifiedCorpus(pendingByLang, publishedDates) {
  const byLangMaps = new Map();
  for (const l of ALL_LANGS) byLangMaps.set(l.code, new Map());
  const flagshipSet = new Set();

  // 1. Authoritative Day-1 Fact-Checked & 3-Ring Interactive Seed Core
  const seedCore = readJsonSafe(path.join(CONTENT_DATA, 'seed-core-v3.json'), []);
  for (const item of (Array.isArray(seedCore) ? seedCore : [])) {
    if (!item?.slug || !item?.bodyHtml) continue;
    const rec = normalizeRecord(item, publishedDates, true);
    if (pendingByLang.get(rec.lang)?.has(rec.slug)) continue;
    byLangMaps.get(rec.lang).set(rec.slug, rec);
    if (rec.featured) flagshipSet.add(rec.slug);
  }

  // 2. Verified dripped guides in content-queue/published/*.json
  if (fs.existsSync(PUBLISHED_QUEUE_DIR)) {
    for (const f of fs.readdirSync(PUBLISHED_QUEUE_DIR).filter((n) => n.endsWith('.json')).sort()) {
      const q = readJsonSafe(path.join(PUBLISHED_QUEUE_DIR, f));
      if (!q?.slug || !q?.bodyHtml || !Array.isArray(q.sources) || q.sources.length < 2) continue;
      const rec = normalizeRecord(q, publishedDates, false);
      byLangMaps.get(rec.lang).set(rec.slug, rec);
    }
  }

  const byLang = new Map();
  for (const l of ALL_LANGS) {
    byLang.set(l.code, [...byLangMaps.get(l.code).values()]);
  }
  return { byLang, flagshipSet };
}

function buildCleanRedirects({ byLang }) {
  const retiredRegistry = readJsonSafe(path.join(CONTENT_DATA, 'retired-legacy-slugs.json'), {
    historicalEnSlugs: [],
    historicalNonEnSlugs: [],
  });
  const activeEnSlugs = new Set((byLang.get('en') || []).map((a) => a.slug));
  const activeAnyLocaleSlugs = new Set();
  for (const l of ALL_LANGS) {
    if (l.code === 'en') continue;
    for (const a of (byLang.get(l.code) || [])) activeAnyLocaleSlugs.add(a.slug);
  }

  const researchSlugs = new Set([
    'cefr-english-levels-explained',
    'raising-bilingual-children-guide',
    'why-1-on-1-native-lessons-beat-apps',
  ]);

  const headerLines = [
    '# Canonical LanguageTicket Open Learning (www.languageticket.org) Redirects',
    'https://languageticket.org/* https://www.languageticket.org/:splat 301',
    'http://languageticket.org/* https://www.languageticket.org/:splat 301',
    'https://learn.languageticket.com/* https://www.languageticket.org/:splat 301',
    'http://learn.languageticket.com/* https://www.languageticket.org/:splat 301',
    '/brand/language-ticket-logo-v2.png /logo.png 301',
    '',
    '# Malformed trailing source-typo URLs seen in Search Console',
    '/articles/:slug/t /articles/:slug/ 301',
    '/articles/:slug/u /articles/:slug/ 301',
    '',
    '# Legacy landing & root-level paths -> canonical destinations (single-hop)',
    '/language-ticket-learning-landing%20page.html / 301',
    '/learn-languageticket-com.html / 301',
    '/teaching-phonics-and-sound-awareness-in-english/* /articles/teaching-phonics-and-sound-awareness-in-english/ 301',
    '/business-english-for-job-interviews/* /for/students/ 301',
    '/cefr-can-do-statements/* /for/students/ 301',
    '/leading-meetings-in-english/* /for/students/ 301',
    '/retrieval-practice-language-learning/* /for/students/ 301',
    '/writing-clear-business-emails-in-english/* /for/students/ 301',
    '',
    '# Legacy monolithic category-*.html -> user-based persona hubs',
    '/category-business-english.html /for/students/ 301',
    '/category-speaking-pronunciation.html /for/students/ 301',
    '/category-assessment-cefr.html /for/students/ 301',
    '/category-student-success.html /for/students/ 301',
    '/category-learning-tips.html /for/students/ 301',
    '/category-language-learning-science.html /for/students/ 301',
    '/business-english.html /for/students/ 301',
    '/category-young-learners.html /for/parents/ 301',
    '/category-teacher-development.html /for/teachers/ 301',
    '/category-teaching-methodologies.html /for/teachers/ 301',
    '/category-english-teaching.html /for/teachers/ 301',
    '/category-online-teaching.html /for/teachers/ 301',
    '/category-edtech-ai.html /for/teachers/ 301',
    '/category-edtech.html /compare/ 301',
    '',
    '# Canonical marketing research reports preserved on www.languageticket.com',
    ...[...researchSlugs].flatMap((rs) => [
      `/${rs}/* https://www.languageticket.com/research/${rs}/ 301`,
      `/articles/${rs}/* https://www.languageticket.com/research/${rs}/ 301`,
    ]),
  ];

  const retiredEnMap = {};
  for (const s of [...new Set(retiredRegistry.historicalEnSlugs || [])].filter((x) => x && !activeEnSlugs.has(x) && !researchSlugs.has(x)).sort()) {
    const cls = classifyArticle(s, '', '');
    retiredEnMap[s] = cls.persona === 'compare' ? '/compare/' : `/for/${cls.persona}/`;
  }
  const retiredLocaleMap = {};
  for (const s of [...new Set(retiredRegistry.historicalNonEnSlugs || [])].filter((x) => x && !activeAnyLocaleSlugs.has(x) && !researchSlugs.has(x)).sort()) {
    const cls = classifyArticle(s, '', '');
    retiredLocaleMap[s] = cls.persona === 'compare' ? '/compare/' : `/for/${cls.persona}/`;
  }
  // Cloudflare Pages honours only ~100 redirect rules in practice for this project, so the ~1,200 retired
  // slugs are handled by a tiny Pages Function (functions/_middleware.js) instead of _redirects.
  const functionSource = `// Generated by scripts/build-learn-v2.mjs — 301s retired legacy article URLs to their persona hub.
const EN = ${JSON.stringify(retiredEnMap)};
const LOC = ${JSON.stringify(retiredLocaleMap)};
const LANGS = new Set(['ar','fr','de','es','it','pt','tr','ru','zh-CN','ja','ko','hi']);
export async function onRequest(context) {
  const u = new URL(context.request.url);
  const parts = u.pathname.split('/').filter(Boolean);
  if (parts.length === 2 && parts[0] === 'articles' && EN[parts[1]]) {
    return Response.redirect(u.origin + EN[parts[1]], 301);
  }
  if (parts.length === 3 && LANGS.has(parts[0]) && parts[1] === 'articles' && LOC[parts[2]]) {
    return Response.redirect(u.origin + '/' + parts[0] + LOC[parts[2]], 301);
  }
  return context.next();
}
`;
  const retiredEnLines = [];
  const retiredLocaleLines = [];

  const totalRules = headerLines.filter((l) => l && !l.startsWith('#')).length + retiredEnLines.length + retiredLocaleLines.length;
  const out = [
    ...headerLines,
    '',
    '# RETIRED_LOCALIZED_BATCHES_START',
    ...retiredLocaleLines,
    '# RETIRED_LOCALIZED_BATCHES_END',
    '',
    '# RETIRED_CLONES_START',
    ...retiredEnLines,
    '# RETIRED_CLONES_END',
    '',
  ].join('\n');
  return { content: out, totalRules, retiredEnCount: Object.keys(retiredEnMap).length, retiredLocaleCount: Object.keys(retiredLocaleMap).length, functionSource };
}

function main() {
  const args = process.argv.slice(2);
  const cleanupLegacy = args.includes('--cleanup');

  const { pendingByLang, publishedDates } = loadQueueExclusionAndDates();
  const { byLang, flagshipSet } = loadVerifiedCorpus(pendingByLang, publishedDates);
  const enArticles = byLang.get('en') || [];

  // Reciprocal hreflang map across genuinely published native equivalents
  const pairPresence = new Map();
  for (const lObj of ALL_LANGS) {
    for (const a of (byLang.get(lObj.code) || [])) {
      const key = a.pairSlug || a.slug;
      if (!pairPresence.has(key)) pairPresence.set(key, []);
      pairPresence.get(key).push({
        code: lObj.code,
        hreflang: lObj.hreflang,
        slug: a.slug,
        href: `${LEARN_ORIGIN}${lObj.prefix}/articles/${a.slug}/`,
      });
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

    const artRoot = lang === 'en' ? path.join(LRN_PUB, 'articles') : path.join(LRN_PUB, lang, 'articles');
    fs.mkdirSync(artRoot, { recursive: true });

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
      if (swept) console.log(`[cleanup] ${lang}: pruned ${swept} retired unsourced article dirs.`);
    }

    const byPersona = new Map();
    for (const a of list) {
      if (!byPersona.has(a.persona)) byPersona.set(a.persona, []);
      byPersona.get(a.persona).push(a);
    }

    const localeUrls = [];
    for (const a of list) {
      const key = a.pairSlug || a.slug;
      const peers = pairPresence.get(key) || [];
      const hreflangs = peers.length > 1
        ? [
            ...peers.map((p) => ({ code: p.code, hreflang: p.hreflang, href: p.href })),
            ...(peers.some((p) => p.code === 'en')
              ? [{ code: 'x-default', hreflang: 'x-default', href: peers.find((p) => p.code === 'en').href }]
              : []),
          ]
        : [];
      const samePersona = (byPersona.get(a.persona) || []).filter((x) => x.slug !== a.slug);
      const relatedItems = [
        ...samePersona.filter((x) => x.track === a.track),
        ...samePersona.filter((x) => x.track !== a.track),
        ...list.filter((x) => x.slug !== a.slug && x.persona !== a.persona),
      ].slice(0, 3).map((r) => ({ title: r.title, deck: r.deck, track: r.track, url: `${lp}/articles/${r.slug}/` }));

      const faqHtml = renderFaqBlockHtml(a.faqEntities, ui.faqHeading);
      const innerHtml = `<header class="lt-article-head"><h1>${esc(a.title)}</h1><p class="lt-article-deck">${esc(a.deck)}</p></header><div class="prose">${a.bodyHtml}\n${faqHtml}</div>`;

      const html = renderStandaloneArticle({
        slug: a.slug,
        title: a.title,
        eyebrow: a.eyebrow,
        deck: a.deck,
        metaDescription: a.metaDescription,
        persona: a.persona,
        track: a.track,
        innerHtml,
        datePublished: a.datePublished,
        dateModified: a.dateModified,
        lang,
        faqEntities: a.faqEntities,
        informationGain: a.informationGain,
        sources: a.sources,
        factChecks: a.factChecks,
        interactiveRings: a.interactiveRings,
        cheatSheet: a.cheatSheet,
        hreflangs,
        relatedItems,
        robotsMeta: 'index,follow,max-image-preview:large,max-snippet:-1',
      });
      writeFileClean(path.join(artRoot, a.slug, 'index.html'), html);
      localeUrls.push(`${LEARN_ORIGIN}${lp}/articles/${a.slug}/`);
    }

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
      ringCount: Array.isArray(a.interactiveRings) ? a.interactiveRings.length : 0,
      sourceCount: Array.isArray(a.sources) ? a.sources.length : 0,
      featured: Boolean(a.featured),
      url: `${lp}/articles/${a.slug}/`,
    }));
    writeFileClean(path.join(DATA_OUT, `articles-index-${lang}.json`), JSON.stringify(idxPayload));

    writeFileClean(path.join(langOutRoot, 'rss.xml'), buildRssForLocale(lObj, list));
    const smName = `sitemap-${lang}.xml`;
    const smXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
      localeUrls.map((u) => `  <url><loc>${escXml(u)}</loc><lastmod>${TODAY}</lastmod></url>`).join('\n')
    }\n</urlset>\n`;
    writeFileClean(path.join(LRN_PUB, smName), smXml);
    sitemapShards.push({ name: smName, count: localeUrls.length });
    console.log(`[build-learn-v3] ${lang}: ${list.length} verified interactive articles -> ${smName}`);
  }

  const hubsXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
    hubUrls.map((u) => `  <url><loc>${escXml(u)}</loc><lastmod>${TODAY}</lastmod></url>`).join('\n')
  }\n</urlset>\n`;
  writeFileClean(path.join(LRN_PUB, 'sitemap-hubs.xml'), hubsXml);

  const indexEntries = [{ name: 'sitemap-hubs.xml', count: hubUrls.length }, ...sitemapShards];
  const smIndexXml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
    indexEntries.map((s) => `  <sitemap><loc>${LEARN_ORIGIN}/${s.name}</loc><lastmod>${TODAY}</lastmod></sitemap>`).join('\n')
  }\n</sitemapindex>\n`;
  writeFileClean(path.join(LRN_PUB, 'sitemap.xml'), smIndexXml);

  const totalArticles = [...byLang.values()].reduce((s, a) => s + a.length, 0);
  const llms = [
    `# LanguageTicket Open Learning (${LEARN_ORIGIN}) — Fact-Checked 3-Ring Interactive Research Library`,
    '',
    `> ${totalArticles} primary-sourced, fact-checked, playable 3-Ring interactive guides across 13 languages (${enArticles.length} English flagships + staggered native localized editions) organized around LanguageTicket’s 6 user roles.`,
    '',
    '## User-Based Hubs',
    `- Students & Adults: ${LEARN_ORIGIN}/for/students/`,
    `- Parents & Kids (Ages 6–15): ${LEARN_ORIGIN}/for/parents/`,
    `- Teachers & Educators: ${LEARN_ORIGIN}/for/teachers/`,
    `- Organizations & HR Teams: ${LEARN_ORIGIN}/for/organizations/`,
    `- Affiliates & Partners: ${LEARN_ORIGIN}/for/affiliates/`,
    `- Platform Comparisons & Format Guides: ${LEARN_ORIGIN}/compare/`,
    '',
    '## 13 Languages (Localized Roots & Sitemaps)',
    ...ALL_LANGS.map((l) => `- ${l.name} (${l.code}): ${LEARN_ORIGIN}${l.prefix}/ (${byLang.get(l.code)?.length || 0} guides)`),
    '',
    '## Canonical 60-Minute Rates',
    '- 1-on-1 Private: 350 EGP / $7 USD | Duo: 300 EGP / $6 USD | Trio: 250 EGP / $5 USD | Quad: 200 EGP / $4 USD',
    `- Free 30-Minute Live CEFR Evaluation: ${APP_ORIGIN}/register/student`,
    '- Support Hours (Cairo Time): 8:00 AM–12:00 PM & 3:00 PM–9:00 PM daily (support@languageticket.com)',
    '',
    '## Sitemap Index',
    `- ${LEARN_ORIGIN}/sitemap.xml`,
    '',
  ].join('\n');
  writeFileClean(path.join(LRN_PUB, 'llms.txt'), llms);
  writeFileClean(path.join(LRN_PUB, 'llms-full.txt'), `${llms}\n${buildWhyLlmsSection()}\n`);

  writeFileClean(path.join(LRN_PUB, '404.html'), renderStandalone404({ knownSlugs: enArticles.map((a) => a.slug) }));

  if (cleanupLegacy) {
    const redirBuild = buildCleanRedirects({ byLang });
    writeFileClean(path.join(LRN_PUB, '_redirects'), redirBuild.content);
    writeFileClean(path.join(LRN_ROOT, 'functions', '_middleware.js'), redirBuild.functionSource);
    writeFileClean(path.join(LRN_PUB, '_routes.json'), JSON.stringify({ version: 1, include: ['/articles/*', ...['ar','fr','de','es','it','pt','tr','ru','zh-CN','ja','ko','hi'].map((l) => `/${l}/articles/*`)], exclude: [] }) + '\n');
    console.log(`[cleanup] Wrote _redirects with ${redirBuild.totalRules} rules (<2000 limit: ${redirBuild.retiredEnCount} retired EN + ${redirBuild.retiredLocaleCount} retired locale wildcard 301s).`);
  }

  console.log(`[build-learn-v3] COMPLETE: ${totalArticles} verified interactive articles + ${hubUrls.length} hubs = ${totalArticles + hubUrls.length} indexed URLs on ${LEARN_ORIGIN}.`);
}

main();
