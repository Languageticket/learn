#!/usr/bin/env node
/**
 * Strict SEO & Editorial Quality Gate for LanguageTicket Learn drip queue.
 *
 * Exports:
 *   validateArticleItem(item, context) -> { ok, errors, warnings, stats }
 *   stripToText(html), countWords(text), hasPriceInSocial(text)
 *
 * CLI:
 *   node scripts/seo-quality-gate.mjs
 *   node scripts/seo-quality-gate.mjs --dir=apps/learn/content-queue
 *   node scripts/seo-quality-gate.mjs --file=apps/learn/content-queue/001-foo.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
export function resolveLearnPaths(customQueueDir = null) {
  // Works both from monorepo root (apps/learn/...) and standalone learn repo (./public, ./content-queue)
  const monorepoLearn = path.resolve(SCRIPT_DIR, '..', 'apps', 'learn');
  const standaloneLearn = path.resolve(SCRIPT_DIR, '..');
  const learnRoot = fs.existsSync(path.join(monorepoLearn, 'public')) ? monorepoLearn : standaloneLearn;
  return {
    learnRoot,
    publicDir: path.join(learnRoot, 'public'),
    queueDir: customQueueDir ? path.resolve(customQueueDir) : path.join(learnRoot, 'content-queue'),
    logPath: fs.existsSync(path.join(monorepoLearn, 'public'))
      ? path.resolve(SCRIPT_DIR, '..', 'reports', 'seo-publish-log.json')
      : path.join(learnRoot, 'reports', 'seo-publish-log.json'),
  };
}

export const BANNED_RE = /\b(?:israel|israeli|tel\s*aviv|jerusalem|haifa|asia\/tel_aviv|\+972|972-|\bILS\b)\b|إسرائيل|إسرائيلي|تل\s*أبيب|القدس\s*المحتلة/i;
export const MOJIBAKE_RE = /(?:Ã©|Ã¨|Ãª|Ã¢|Ã |Ã§|Ã¶|Ã¼|Ã±|ÃŸ|â€œ|â€|â€™|â€”|â€“|â†’|â„¢|Â·|Â©|ï¿½|Ø§Ù|Ù„Ø)/;
export const PLACEHOLDER_RE = /\b(?:TODO|TBD|LOREM\s+IPSUM|PLACEHOLDER|INSERT\s+LINK)\b|href=["'](?:u|t|h|D)["']|\.\s+is often discussed as if one technique|languageticket\.org\b|https?:\/\/languageticket\.com\//i;
export const SOCIAL_PRICE_RE = /(?:\$\s?\d|\b\d+\s?(?:USD|EGP|SAR|AED|QAR|KWD|EUR|GBP|dollars?|pounds?)\b|\b(?:EGP|USD|SAR|AED|QAR|KWD)\s?\d|(?:\d+\s*ج\.?م|(?<![\u0600-\u06FF])ج\.م(?![\u0600-\u06FF])|(?<![\u0600-\u06FF])(?:جنيه|ريال|درهم|دينار)(?![\u0600-\u06FF])))/i;
export const UNVERIFIED_CLAIM_RE = /\b(?:according to a 202[0-6] (?:study|survey|report)|a recent (?:study|survey) (?:found|showed|proves) that \d|research proves \d|survey of \d[\d,]* (?:students|learners|teachers)|\b(?:9[0-9]|8[0-9])% of (?:students|learners|graduates|employers)|guaranteed? (?:band|fluency|score)|#1\s+(?:english|language)\s+(?:school|platform)\s+in\s+the\s+world)\b/i;

export function stripToText(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function countWords(text) {
  const s = String(text || '').trim();
  if (!s) return 0;
  return s.split(/\s+/).filter(Boolean).length;
}

export function shingleSet(text, size = 5) {
  const words = String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const out = new Set();
  for (let i = 0; i <= words.length - size; i++) {
    out.add(words.slice(i, i + size).join(' '));
  }
  return out;
}

export function jaccardSimilarity(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  const [small, big] = a.size < b.size ? [a, b] : [b, a];
  for (const x of small) if (big.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

export function hasPriceInSocial(text) {
  return SOCIAL_PRICE_RE.test(String(text || ''));
}

export function loadExistingCorpus(publicDir) {
  const slugsEn = new Set();
  const slugsAr = new Set();
  const titlesEn = new Set();
  const titlesAr = new Set();
  const descsEn = new Set();
  const descsAr = new Set();

  function scanDir(baseDir, slugSet, titleSet, descSet) {
    if (!fs.existsSync(baseDir)) return;
    for (const entry of fs.readdirSync(baseDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const idx = path.join(baseDir, entry.name, 'index.html');
      if (!fs.existsSync(idx)) continue;
      slugSet.add(entry.name);
      const html = fs.readFileSync(idx, 'utf8');
      const tm = html.match(/<title>([\s\S]*?)<\/title>/i);
      if (tm) {
        const clean = stripToText(tm[1]).replace(/\s*\|\s*(?:LanguageTicket Learn|مركز تعلّم LanguageTicket)\s*$/i, '').trim().toLowerCase();
        if (clean) titleSet.add(clean);
      }
      const dm = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i);
      if (dm) {
        const clean = stripToText(dm[1]).trim().toLowerCase();
        if (clean) descSet.add(clean);
      }
    }
  }

  scanDir(path.join(publicDir, 'articles'), slugsEn, titlesEn, descsEn);
  scanDir(path.join(publicDir, 'ar', 'articles'), slugsAr, titlesAr, descsAr);
  return { slugsEn, slugsAr, titlesEn, titlesAr, descsEn, descsAr };
}

export function validateArticleItem(item, context = {}) {
  const errors = [];
  const warnings = [];
  if (!item || typeof item !== 'object') {
    return { ok: false, errors: ['invalid_json_object'], warnings, stats: {} };
  }

  const lang = item.lang === 'ar' ? 'ar' : (item.lang === 'en' ? 'en' : '');
  if (!lang) errors.push('invalid_lang');

  const slug = String(item.slug || '').trim();
  if (!/^[a-z0-9][a-z0-9-]{4,95}$/.test(slug)) {
    errors.push('invalid_slug_format');
  }

  const title = String(item.title || '').trim();
  if (title.length < 18 || title.length > 90) {
    errors.push(`title_length_out_of_range:${title.length}`);
  }

  const desc = String(item.metaDescription || '').trim();
  if (desc.length < 70 || desc.length > 165) {
    errors.push(`meta_description_length_out_of_range:${desc.length}`);
  }

  if (!String(item.eyebrow || '').trim()) errors.push('missing_eyebrow');
  if (!String(item.deck || '').trim()) errors.push('missing_deck');
  if (!String(item.categoryName || '').trim()) errors.push('missing_category_name');
  if (lang === 'en' && !/^category-[a-z0-9-]+\.html$/.test(String(item.categoryFile || ''))) {
    errors.push('invalid_category_file');
  }

  const bodyHtml = String(item.bodyHtml || '');
  const bodyText = stripToText(bodyHtml);
  const wordCount = countWords(bodyText);
  const minWords = lang === 'ar' ? 750 : 1000;
  if (wordCount < minWords) {
    errors.push(`insufficient_words:${wordCount}<${minWords}`);
  }

  // Structural checks
  const h2Count = (bodyHtml.match(/<h2\b/gi) || []).length;
  if (h2Count < 4) errors.push(`too_few_h2_headings:${h2Count}<4`);
  const hasTableOrList = /<(?:table|ul|ol)\b/i.test(bodyHtml);
  if (!hasTableOrList) errors.push('missing_table_or_checklist');

  // Arabic script check when lang === 'ar'
  if (lang === 'ar') {
    const arChars = (bodyText.match(/[\u0600-\u06FF]/g) || []).length;
    if (arChars < Math.max(800, bodyText.length * 0.45)) {
      errors.push('insufficient_arabic_script');
    }
  }

  // Internal links & conversion link checks
  const hrefs = [...bodyHtml.matchAll(/href=["']([^"'#]+)(?:#[^"']*)?["']/gi)].map((m) => m[1].trim());
  const internalLinks = hrefs.filter((h) =>
    h === '/ar/'
    || h === '/articles/'
    || h.startsWith('/articles/')
    || h.startsWith('/ar/articles/')
    || h.startsWith('/category-')
    || /^https:\/\/learn\.languageticket\.com\//i.test(h)
    || /^https:\/\/www\.languageticket\.com\//i.test(h)
    || /^https:\/\/www\.teacher\.languageticket\.com\//i.test(h)
    || /^https:\/\/parent\.languageticket\.com\//i.test(h)
    || /^https:\/\/languageticket\.app\//i.test(h)
  );
  const uniqueInternal = new Set(internalLinks);
  if (uniqueInternal.size < 3) {
    errors.push(`few_internal_links:${uniqueInternal.size}<3`);
  }
  const hasConversionLink = hrefs.some((h) =>
    /^https:\/\/languageticket\.app\/(?:ar\/)?(?:placement|register\/student)\b/i.test(h)
  );
  if (!hasConversionLink) {
    errors.push('missing_conversion_link');
  }

  // FAQ schema check
  const faqs = Array.isArray(item.faqEntities) ? item.faqEntities : [];
  if (faqs.length < 3) {
    errors.push(`too_few_faqs:${faqs.length}<3`);
  } else {
    for (const q of faqs) {
      if (!q?.name || String(q.name).trim().length < 10 || !q?.answer || String(q.answer).trim().length < 35) {
        errors.push('invalid_faq_entry');
        break;
      }
    }
  }

  // Social blurb check (no prices per GROWTH_PLAYBOOK)
  const socialBlurb = String(item.socialBlurb || '').trim();
  if (socialBlurb.length < 30 || socialBlurb.length > 280) {
    errors.push(`social_blurb_length:${socialBlurb.length}`);
  }
  if (hasPriceInSocial(socialBlurb)) {
    errors.push('price_forbidden_in_social_blurb');
  }

  // Safety, encoding, placeholder, fabricated stats checks
  const fullBlob = `${title}\n${desc}\n${item.deck || ''}\n${bodyHtml}\n${JSON.stringify(faqs)}\n${socialBlurb}`;
  if (BANNED_RE.test(fullBlob)) errors.push('banned_term_detected');
  if (MOJIBAKE_RE.test(fullBlob)) errors.push('mojibake_detected');
  if (PLACEHOLDER_RE.test(fullBlob)) errors.push('placeholder_or_broken_html');
  const claimMatch = fullBlob.match(UNVERIFIED_CLAIM_RE);
  if (claimMatch) {
    errors.push(`unverified_numeric_claim:${claimMatch[0].slice(0, 50)}`);
  }

  // Duplicate checks against existing site and queued peers
  const corpus = context.corpus || null;
  if (corpus && !context.allowExistingSlug) {
    const slugSet = lang === 'ar' ? corpus.slugsAr : corpus.slugsEn;
    const titleSet = lang === 'ar' ? corpus.titlesAr : corpus.titlesEn;
    const descSet = lang === 'ar' ? corpus.descsAr : corpus.descsEn;
    if (slugSet?.has(slug)) errors.push('slug_already_exists');
    if (titleSet?.has(title.toLowerCase())) errors.push('duplicate_title_existing');
    if (descSet?.has(desc.toLowerCase())) errors.push('duplicate_description_existing');
  }

  if (context.queueSlugs?.has(`${lang}:${slug}`)) errors.push('duplicate_slug_in_queue');
  if (context.queueTitles?.has(`${lang}:${title.toLowerCase()}`)) errors.push('duplicate_title_in_queue');
  if (context.queueDescs?.has(`${lang}:${desc.toLowerCase()}`)) errors.push('duplicate_description_in_queue');

  // Near-duplicate check against queue peers (5-gram shingles)
  const myShingles = shingleSet(bodyText, 5);
  let maxSim = 0;
  let simPeer = '';
  if (Array.isArray(context.peerShingles)) {
    for (const peer of context.peerShingles) {
      if (peer.lang !== lang || peer.slug === slug) continue;
      const sim = jaccardSimilarity(myShingles, peer.shingles);
      if (sim > maxSim) {
        maxSim = sim;
        simPeer = peer.slug;
      }
    }
    if (maxSim >= 0.35) {
      errors.push(`near_duplicate_body:${simPeer}:${maxSim.toFixed(3)}`);
    } else if (maxSim >= 0.22) {
      warnings.push(`moderate_similarity:${simPeer}:${maxSim.toFixed(3)}`);
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    stats: {
      lang,
      slug,
      wordCount,
      h2Count,
      internalLinks: uniqueInternal.size,
      faqCount: faqs.length,
      maxPeerJaccard: Number(maxSim.toFixed(3)),
    },
    shingles: myShingles,
  };
}

function runCli() {
  const args = process.argv.slice(2);
  const dirArg = args.find((a) => a.startsWith('--dir='));
  const fileArg = args.find((a) => a.startsWith('--file='));
  const { publicDir, queueDir } = resolveLearnPaths(dirArg ? dirArg.slice(6) : null);
  const corpus = loadExistingCorpus(publicDir);

  let files = [];
  if (fileArg) {
    files = [path.resolve(fileArg.slice(7))];
  } else if (fs.existsSync(queueDir)) {
    files = fs.readdirSync(queueDir)
      .filter((f) => f.endsWith('.json'))
      .sort()
      .map((f) => path.join(queueDir, f));
  }

  if (!files.length) {
    console.log('[seo-quality-gate] No queue JSON files found.');
    process.exit(0);
  }

  const queueSlugs = new Set();
  const queueTitles = new Set();
  const queueDescs = new Set();
  const peerShingles = [];
  let passed = 0;
  let failed = 0;

  for (const fp of files) {
    let item;
    try {
      item = JSON.parse(fs.readFileSync(fp, 'utf8'));
    } catch (e) {
      console.error(`FAIL ${path.basename(fp)}: invalid_json (${e.message})`);
      failed++;
      continue;
    }
    const res = validateArticleItem(item, { corpus, queueSlugs, queueTitles, queueDescs, peerShingles });
    if (res.ok) {
      passed++;
      console.log(`PASS ${path.basename(fp)} [${res.stats.lang}] ${res.stats.wordCount}w links=${res.stats.internalLinks} faqs=${res.stats.faqCount} maxSim=${res.stats.maxPeerJaccard}`);
    } else {
      failed++;
      console.error(`FAIL ${path.basename(fp)}: ${res.errors.join(', ')}`);
    }
    const keyLang = item.lang === 'ar' ? 'ar' : 'en';
    if (item.slug) queueSlugs.add(`${keyLang}:${String(item.slug).trim()}`);
    if (item.title) queueTitles.add(`${keyLang}:${String(item.title).trim().toLowerCase()}`);
    if (item.metaDescription) queueDescs.add(`${keyLang}:${String(item.metaDescription).trim().toLowerCase()}`);
    if (res.shingles?.size) peerShingles.push({ lang: keyLang, slug: item.slug, shingles: res.shingles });
  }

  console.log(`\n[seo-quality-gate] Summary: ${passed} passed, ${failed} failed (total ${files.length}).`);
  if (failed > 0) process.exit(1);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) runCli();
