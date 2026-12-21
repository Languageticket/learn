/**
 * Shared standalone HTML renderer for LanguageTicket Learn (EN + AR + 12 locales).
 * Used identically by scripts/build-learn-content.mjs and scripts/seo-drip-publish.mjs.
 */
import fs from 'node:fs';
import path from 'node:path';

export const LEARN_ORIGIN = 'https://learn.languageticket.com';
export const SUPPORTED_LOCALES = [
  { code: 'ar', hreflang: 'ar', dir: 'rtl', label: 'العربية' },
  { code: 'fr', hreflang: 'fr', dir: 'ltr', label: 'Français' },
  { code: 'de', hreflang: 'de', dir: 'ltr', label: 'Deutsch' },
  { code: 'es', hreflang: 'es', dir: 'ltr', label: 'Español' },
  { code: 'it', hreflang: 'it', dir: 'ltr', label: 'Italiano' },
  { code: 'pt', hreflang: 'pt', dir: 'ltr', label: 'Português' },
  { code: 'tr', hreflang: 'tr', dir: 'ltr', label: 'Türkçe' },
  { code: 'ru', hreflang: 'ru', dir: 'ltr', label: 'Русский' },
  { code: 'zh-CN', hreflang: 'zh-Hans', dir: 'ltr', label: '简体中文' },
  { code: 'ja', hreflang: 'ja', dir: 'ltr', label: '日本語' },
  { code: 'ko', hreflang: 'ko', dir: 'ltr', label: '한국어' },
  { code: 'hi', hreflang: 'hi', dir: 'ltr', label: 'हिन्दी' },
];

export function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function stripTags(html) {
  return String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export const FAVICON_TAGS = `<link rel="manifest" href="/manifest.webmanifest?v=6">
<link rel="shortcut icon" href="/favicon.ico?v=6">
<link rel="icon" type="image/x-icon" href="/favicon.ico?v=6">
<link rel="icon" type="image/png" sizes="48x48" href="/favicon-48.png?v=6">
<link rel="icon" type="image/png" sizes="96x96" href="/favicon-96.png?v=6">
<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png?v=6">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png?v=6">
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16.png?v=6">
<link rel="icon" type="image/svg+xml" href="/icon.svg?v=6">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=6">`;

const UI_COPY = {
  en: {
    dir: 'ltr',
    siteName: 'LanguageTicket Learn',
    allHubs: 'All Hubs',
    homeHref: '/',
    visuals: '312 Free Visuals',
    tools: 'Free Tools',
    teach: 'Teach With Us',
    ctaNav: 'Free CEFR Check',
    ctaNavHref: 'https://languageticket.app/placement',
    crumbRoot: 'Learn Hub',
    crumbRootHref: '/',
    ctaTitle: 'Practice Live for 60 Full Minutes',
    ctaBody: 'Start with a free 30-minute 1-on-1 CEFR evaluation. Choose Private (350 EGP / $7), Duo (300 EGP / $6), Trio (250 EGP / $5), or Quad (200 EGP / $4).',
    ctaPrimary: 'Book Free CEFR Evaluation →',
    ctaPrimaryHref: 'https://languageticket.app/register/student',
    ctaSecondary: 'Download Free Study Visuals',
    ctaSecondaryHref: 'https://www.languageticket.com/free-visuals/',
    footerBrand: '© 2026 LanguageTicket Learning &amp; Research Hub',
    mainSite: 'Main Site',
    studentApp: 'Student App',
    supportLabel: 'Support:',
    faqHeading: 'Frequently Asked Questions',
    altLangLabel: 'اقرأ بالعربية',
  },
  ar: {
    dir: 'rtl',
    siteName: 'مركز تعلّم LanguageTicket',
    allHubs: 'كل الأدلة',
    homeHref: '/ar/',
    visuals: '312 بطاقة بصرية مجانية',
    tools: 'أدوات مجانية',
    teach: 'درّس معنا',
    ctaNav: 'فحص مستوى CEFR مجاناً',
    ctaNavHref: 'https://languageticket.app/ar/placement',
    crumbRoot: 'المركز العربي',
    crumbRootHref: '/ar/',
    ctaTitle: 'تدرّب مباشرة لمدة 60 دقيقة كاملة',
    ctaBody: 'ابدأ بتقييم CEFR مجاني فردي لمدة 30 دقيقة. اختر الحصة الفردية (350 ج.م / $7)، الثنائية (300 ج.م / $6)، الثلاثية (250 ج.م / $5)، أو الرباعية (200 ج.م / $4).',
    ctaPrimary: 'احجز تقييم CEFR المجاني ←',
    ctaPrimaryHref: 'https://languageticket.app/ar/register/student',
    ctaSecondary: 'حمّل البطاقات البصرية المجانية',
    ctaSecondaryHref: 'https://www.languageticket.com/free-visuals/',
    footerBrand: '© 2026 مركز تعلّم وبحوث LanguageTicket',
    mainSite: 'الموقع الرئيسي',
    studentApp: 'تطبيق الطلاب',
    supportLabel: 'الدعم:',
    faqHeading: 'الأسئلة الشائعة',
    altLangLabel: 'Read in English',
  },
};

export function discoverHreflangs(learnPubDir, slug, pairSlug = null) {
  const tags = [];
  if (!learnPubDir || !slug) return tags;
  const enSlug = pairSlug || slug;
  const enExists = fs.existsSync(path.join(learnPubDir, 'articles', enSlug, 'index.html'));
  if (enExists) {
    tags.push({ hreflang: 'en', href: `${LEARN_ORIGIN}/articles/${enSlug}/`, code: 'en' });
  }
  for (const loc of SUPPORTED_LOCALES) {
    const locSlug = loc.code === 'ar' ? slug : enSlug;
    const p1 = path.join(learnPubDir, loc.code, 'articles', locSlug, 'index.html');
    const p2 = path.join(learnPubDir, loc.code, 'articles', enSlug, 'index.html');
    if (fs.existsSync(p1)) {
      tags.push({ hreflang: loc.hreflang, href: `${LEARN_ORIGIN}/${loc.code}/articles/${locSlug}/`, code: loc.code });
    } else if (locSlug !== enSlug && fs.existsSync(p2)) {
      tags.push({ hreflang: loc.hreflang, href: `${LEARN_ORIGIN}/${loc.code}/articles/${enSlug}/`, code: loc.code });
    }
  }
  if (enExists && tags.length > 1) {
    tags.push({ hreflang: 'x-default', href: `${LEARN_ORIGIN}/articles/${enSlug}/`, code: 'x-default' });
  }
  return tags;
}

export function renderStandaloneArticle({
  slug,
  title,
  eyebrow,
  deck,
  categoryFile,
  categoryName,
  innerHtml,
  datePublished = '2026-12-21',
  dateModified = '2026-12-21',
  lang = 'en',
  ldExtra = {},
  faqEntities = null,
  hreflangs = [],
  canonicalOverride = null,
  rssUrl = `${LEARN_ORIGIN}/rss.xml`,
  switchLink = null,
  robotsMeta = 'index,follow,max-image-preview:large,max-snippet:-1',
}) {
  const ui = UI_COPY[lang] || UI_COPY.en;
  const isRtl = ui.dir === 'rtl';
  const langPrefix = lang === 'en' ? '' : `/${lang}`;
  const canonical = canonicalOverride || `${LEARN_ORIGIN}${langPrefix}/articles/${slug}/`;
  const cleanTitle = title.replace(/\s*\|\s*LanguageTicket Learn\s*$/i, '').trim();
  const cleanDesc = esc((deck || stripTags(innerHtml)).slice(0, 158));
  const categoryHref = categoryFile
    ? (categoryFile.startsWith('/') ? categoryFile : `/${categoryFile}`)
    : ui.homeHref;

  const articleObj = {
    '@type': 'Article',
    headline: cleanTitle,
    description: (deck || cleanTitle).slice(0, 200),
    url: canonical,
    datePublished,
    dateModified,
    inLanguage: lang,
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
    author: { '@type': 'Organization', name: 'LanguageTicket Editorial Team', url: 'https://www.languageticket.com' },
    publisher: {
      '@type': 'EducationalOrganization',
      name: 'LanguageTicket',
      url: 'https://www.languageticket.com',
      logo: { '@type': 'ImageObject', url: 'https://www.languageticket.com/logo.png' },
    },
    ...ldExtra,
  };

  const breadcrumbObj = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: ui.crumbRoot, item: `${LEARN_ORIGIN}${ui.crumbRootHref}` },
      ...(categoryName ? [{ '@type': 'ListItem', position: 2, name: categoryName, item: `${LEARN_ORIGIN}${categoryHref}` }] : []),
      { '@type': 'ListItem', position: categoryName ? 3 : 2, name: cleanTitle, item: canonical },
    ],
  };

  const graph = [articleObj, breadcrumbObj];
  if (Array.isArray(faqEntities) && faqEntities.length) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: faqEntities.map((q) => ({
        '@type': 'Question',
        name: q.name,
        acceptedAnswer: { '@type': 'Answer', text: q.answer },
      })),
    });
  }
  const ldJson = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });

  const hreflangHtml = Array.isArray(hreflangs) && hreflangs.length
    ? hreflangs.map((h) => `<link rel="alternate" hreflang="${esc(h.hreflang)}" href="${esc(h.href)}">`).join('\n')
    : '';

  const navMargin = isRtl ? 'margin-right:auto' : 'margin-left:auto';
  const h3Border = isRtl ? 'border-right:5px solid var(--acid)' : 'border-left:5px solid var(--acid)';
  const calloutBorder = isRtl ? 'border-right:5px solid var(--ink)' : 'border-left:5px solid var(--ink)';
  const thAlign = isRtl ? 'right' : 'left';
  const docTitle = `${esc(cleanTitle)} | ${esc(ui.siteName)}`;

  return `<!doctype html>
<html lang="${esc(lang)}" dir="${ui.dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="${esc(robotsMeta)}">
<title>${docTitle}</title>
<meta name="description" content="${cleanDesc}">
<link rel="canonical" href="${esc(canonical)}">
${hreflangHtml}
<link rel="alternate" type="application/rss+xml" title="${esc(ui.siteName)} RSS" href="${esc(rssUrl)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="${esc(ui.siteName)}">
<meta property="og:title" content="${esc(cleanTitle)}">
<meta property="og:description" content="${cleanDesc}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${LEARN_ORIGIN}/logo.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(cleanTitle)}">
<meta name="twitter:description" content="${cleanDesc}">
<meta name="twitter:image" content="${LEARN_ORIGIN}/logo.png">
<meta name="theme-color" content="#ffffff">
${FAVICON_TAGS}
<script type="application/ld+json">${ldJson}</script>
<style>
  :root{--ink:#050505;--paper:#fff;--cream:#f3f3f0;--acid:#ffc400;--line:#d9d9d4;--muted:#52524c;--sans:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
  *{box-sizing:border-box}
  html,body{max-width:100%;overflow-x:hidden}
  body{margin:0;background:var(--paper);color:var(--ink);font-family:var(--sans);line-height:1.72}
  .masthead{min-height:70px;border-bottom:1px solid var(--ink);display:flex;align-items:center;gap:14px;padding:12px max(4vw,18px);position:sticky;top:0;background:#fffffff2;backdrop-filter:blur(12px);z-index:20;flex-wrap:wrap}
  .masthead a{color:var(--ink);text-decoration:none;font-weight:700;font-size:14px;min-height:44px;display:inline-flex;align-items:center}
  .masthead nav{display:flex;gap:14px;flex-wrap:wrap;${navMargin};align-items:center}
  .btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 16px;border-radius:10px;background:var(--acid);color:#050505;font-weight:800;text-decoration:none;border:1px solid var(--ink)}
  main{max-width:840px;margin:0 auto;padding:34px 18px 70px}
  .crumbs{font-size:13px;color:var(--muted);margin-bottom:18px;display:flex;gap:8px;flex-wrap:wrap;align-items:center}
  .crumbs a{color:var(--ink);text-decoration:underline;min-height:32px;display:inline-flex;align-items:center}
  .eyebrow{display:inline-block;background:var(--acid);color:#050505;padding:3px 10px;border-radius:99px;font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;margin-bottom:10px}
  h1,h2{letter-spacing:-.025em;line-height:1.2}
  h1{font-size:clamp(28px,4.5vw,44px);margin:8px 0 12px}
  .article-deck{font-size:19px;color:#272724;margin:0 0 10px;line-height:1.5}
  small.meta{display:block;color:var(--muted);font-size:13px;margin-bottom:24px}
  .visual{background:#101010;border-radius:16px;overflow:hidden;margin:18px 0 28px;border:1px solid var(--ink)}
  .visual img{display:block;width:100%;height:auto}
  .visual__brand{display:none}
  .prose h2{font-size:26px;margin:34px 0 12px}
  .prose h3{background:#050505;color:var(--acid);padding:10px 14px;${h3Border};font-size:17px;margin:24px 0 12px}
  .prose p,.prose li{font-size:16.5px;color:#1f1f1c}
  .prose ul,.prose ol{padding-inline-start:22px}
  .prose a{color:#050505;text-decoration:underline;text-underline-offset:2px}
  .table-wrap{overflow-x:auto;border:1px solid var(--ink);border-radius:10px;margin:20px 0}
  table{width:100%;border-collapse:collapse;font-size:14.5px;min-width:480px}
  th{background:#050505;color:#fff;text-align:${thAlign};padding:11px 12px}
  td{padding:10px 12px;border-bottom:1px solid var(--line);vertical-align:top}
  .article-callout{background:var(--cream);${calloutBorder};padding:16px 18px;border-radius:8px;margin:24px 0}
  .sources{background:#101010;color:#f7f7f2;padding:18px 20px 18px 34px;border-radius:12px;margin:24px 0}
  .sources li,.sources a{color:#f7f7f2}
  .faq-list details{border:1px solid var(--line);border-radius:10px;padding:12px 16px;margin:10px 0;background:#fafaf7}
  .faq-list summary{font-weight:700;cursor:pointer;min-height:36px;display:flex;align-items:center}
  .faq-list p{margin:10px 0 2px;font-size:15.5px}
  .cta-box{background:#0b0f17;color:#f3f4f6;border-radius:16px;padding:24px;margin-top:34px;border:1px solid var(--ink)}
  .cta-box h2{color:var(--acid);margin:0 0 8px}
  .article-links{display:flex;gap:12px;flex-wrap:wrap;margin-top:18px;padding-top:16px;border-top:1px solid var(--line)}
  .article-links a{text-decoration:underline;font-weight:700;font-size:14px}
  footer{border-top:1px solid var(--ink);padding:28px max(4vw,18px);font-size:13px;color:var(--muted);display:flex;justify-content:space-between;flex-wrap:wrap;gap:14px}
  footer a{color:var(--ink);font-weight:700;text-decoration:none}
</style>
</head>
<body>
<header class="masthead">
  <a href="${esc(ui.homeHref)}">${esc(ui.siteName)}</a>
  <nav>
    <a href="${esc(ui.homeHref)}">${esc(ui.allHubs)}</a>
    ${categoryName ? `<a href="${esc(categoryHref)}">${esc(categoryName)}</a>` : ''}
    ${switchLink ? `<a href="${esc(switchLink.href)}">${esc(switchLink.label)}</a>` : ''}
    <a href="https://www.languageticket.com/free-visuals/">${esc(ui.visuals)}</a>
    <a href="https://www.languageticket.com/tools/">${esc(ui.tools)}</a>
    <a href="https://www.teacher.languageticket.com/">${esc(ui.teach)}</a>
    <a class="btn" href="${esc(ui.ctaNavHref)}">${esc(ui.ctaNav)}</a>
  </nav>
</header>
<main>
  <nav class="crumbs" aria-label="Breadcrumb">
    <a href="${esc(ui.crumbRootHref)}">${esc(ui.crumbRoot)}</a><span>/</span>
    ${categoryName ? `<a href="${esc(categoryHref)}">${esc(categoryName)}</a><span>/</span>` : ''}
    <span>${esc(cleanTitle)}</span>
  </nav>
  <article class="article-entry">
    ${eyebrow ? `<span class="eyebrow">${esc(eyebrow)}</span>` : ''}
    ${innerHtml}
    <div class="cta-box">
      <h2>${esc(ui.ctaTitle)}</h2>
      <p style="margin:0 0 14px;color:#cbd5e1">${esc(ui.ctaBody)}</p>
      <div style="display:flex;gap:12px;flex-wrap:wrap">
        <a class="btn" href="${esc(ui.ctaPrimaryHref)}">${esc(ui.ctaPrimary)}</a>
        <a class="btn" style="background:#fff" href="${esc(ui.ctaSecondaryHref)}">${esc(ui.ctaSecondary)}</a>
      </div>
    </div>
  </article>
</main>
<footer>
  <span>${ui.footerBrand} · <a href="https://www.languageticket.com/">${esc(ui.mainSite)}</a> · <a href="https://languageticket.app/">${esc(ui.studentApp)}</a></span>
  <span>${esc(ui.supportLabel)} <a href="mailto:support@languageticket.com">support@languageticket.com</a></span>
</footer>
</body>
</html>
`;
}

export function renderFaqBlockHtml(faqEntities, heading = 'Frequently Asked Questions') {
  if (!Array.isArray(faqEntities) || !faqEntities.length) return '';
  return `<section class="faq-list"><h2>${esc(heading)}</h2>${faqEntities
    .map(
      (q) =>
        `<details open><summary>${esc(q.name)}</summary><p>${esc(q.answer)}</p></details>`
    )
    .join('\n')}</section>`;
}
