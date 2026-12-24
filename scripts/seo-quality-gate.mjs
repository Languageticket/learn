#!/usr/bin/env node
/**
 * Strict SEO, Primary-Source Fact-Checking, Information-Gain & 3-Ring Interactive Quality Gate
 * for LanguageTicket Open Learning (https://www.languageticket.org).
 *
 * Exports:
 *   validateArticleItem(item, context) -> { ok, errors, warnings, stats, shingles }
 *   stripToText(html), countWords(text), hasPriceInSocial(text), VALID_RING_TYPES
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
export const SUPPORTED_GATE_LANGS = new Set([
  'en', 'ar', 'fr', 'de', 'es', 'it', 'pt', 'tr', 'ru', 'zh-CN', 'ja', 'ko', 'hi',
]);
export const VALID_RING_TYPES = new Set([
  'spot_the_trap',
  'sequence_builder',
  'bucket_sort',
  'audio_ipa_hoop',
  'timed_speed_round',
  'branching_dialogue',
]);

export function resolveLearnPaths(customQueueDir = null) {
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
export const PLACEHOLDER_RE = /\bLOREM\s+IPSUM\b|href=["'](?:u|t|h|D)["']|\.\s+is often discussed as if one technique|https?:\/\/learn\.languageticket\.com\/|https?:\/\/languageticket\.com\//i;
export const SOCIAL_PRICE_RE = /(?:\$\s?\d|\b\d+\s?(?:USD|EGP|SAR|AED|QAR|KWD|EUR|GBP|dollars?|pounds?)\b|\b(?:EGP|USD|SAR|AED|QAR|KWD)\s?\d|(?:\d+\s*ج\.?م|(?<![\u0600-\u06FF])ج\.م(?![\u0600-\u06FF])|(?<![\u0600-\u06FF])(?:جنيه|ريال|درهم|دينار)(?![\u0600-\u06FF])))/i;
export const UNVERIFIED_CLAIM_RE = /\b(?:according to a 202[0-6] (?:study|survey|report)|a recent (?:study|survey) (?:found|showed|proves) that \d|research proves \d|survey of \d[\d,]* (?:students|learners|teachers)|\b(?:9[0-9]|8[0-9])% of (?:students|learners|graduates|employers)|guaranteed? (?:band|fluency|score)|#1\s+(?:english|language)\s+(?:school|platform)\s+in\s+the\s+world)\b/i;

// Case-sensitive so Spanish/Portuguese "todo" is never a false positive
export const PLACEHOLDER_CASE_RE = /\b(?:TODO|TBD|PLACEHOLDER|INSERT LINK)\b/;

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
  const slugsByLang = new Map();
  const titlesByLang = new Map();
  const descsByLang = new Map();
  const shinglesByLang = new Map();

  for (const lang of SUPPORTED_GATE_LANGS) {
    slugsByLang.set(lang, new Set());
    titlesByLang.set(lang, new Set());
    descsByLang.set(lang, new Set());
    shinglesByLang.set(lang, []);
  }

  function scanDir(baseDir, lang) {
    if (!fs.existsSync(baseDir)) return;
    const slugSet = slugsByLang.get(lang);
    const titleSet = titlesByLang.get(lang);
    const descSet = descsByLang.get(lang);
    const shArr = shinglesByLang.get(lang);
    for (const entry of fs.readdirSync(baseDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const idx = path.join(baseDir, entry.name, 'index.html');
      if (!fs.existsSync(idx)) continue;
      slugSet.add(entry.name);
      const html = fs.readFileSync(idx, 'utf8');
      const tm = html.match(/<title>([\s\S]*?)<\/title>/i);
      if (tm) {
        const clean = stripToText(tm[1]).replace(/\s*\|\s*[^|]+$/, '').trim().toLowerCase();
        if (clean) titleSet.add(clean);
      }
      const dm = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i);
      if (dm) {
        const clean = stripToText(dm[1]).trim().toLowerCase();
        if (clean) descSet.add(clean);
      }
      const pm = html.match(/<div class="prose">([\s\S]*?)<\/div>\s*<div class="lt-cta-box">/i);
      if (pm) {
        const sh = shingleSet(stripToText(pm[1]), 5);
        if (sh.size) shArr.push({ lang, slug: entry.name, shingles: sh });
      }
    }
  }

  scanDir(path.join(publicDir, 'articles'), 'en');
  for (const lang of SUPPORTED_GATE_LANGS) {
    if (lang === 'en') continue;
    scanDir(path.join(publicDir, lang, 'articles'), lang);
  }
  return {
    slugsByLang,
    titlesByLang,
    descsByLang,
    shinglesByLang,
    slugsEn: slugsByLang.get('en'),
    slugsAr: slugsByLang.get('ar'),
    titlesEn: titlesByLang.get('en'),
    titlesAr: titlesByLang.get('ar'),
    descsEn: descsByLang.get('en'),
    descsAr: descsByLang.get('ar'),
  };
}

export function validateInteractiveRing(ring, index = 0) {
  const errs = [];
  const prefix = `ring_${index + 1}`;
  if (!ring || typeof ring !== 'object') return [`${prefix}_invalid_object`];
  const type = String(ring.type || '').trim();
  if (!VALID_RING_TYPES.has(type)) errs.push(`${prefix}_unsupported_type:${type}`);
  if (!String(ring.title || '').trim() || String(ring.title).trim().length < 4) errs.push(`${prefix}_missing_title`);
  if (!String(ring.prompt || '').trim() || String(ring.prompt).trim().length < 10) errs.push(`${prefix}_missing_prompt`);

  if (type === 'spot_the_trap') {
    const opts = Array.isArray(ring.options) ? ring.options : [];
    if (opts.length < 3) errs.push(`${prefix}_spot_needs_3_options`);
    if (typeof ring.correctIndex !== 'number' || ring.correctIndex < 0 || ring.correctIndex >= opts.length) {
      errs.push(`${prefix}_spot_invalid_correctIndex`);
    }
    if (!String(ring.explanation || '').trim()) errs.push(`${prefix}_missing_explanation`);
  } else if (type === 'sequence_builder') {
    const tokens = Array.isArray(ring.tokens) ? ring.tokens : [];
    if (tokens.length < 3) errs.push(`${prefix}_sequence_needs_3_tokens`);
    if (!String(ring.explanation || '').trim()) errs.push(`${prefix}_missing_explanation`);
  } else if (type === 'bucket_sort') {
    const buckets = Array.isArray(ring.buckets) ? ring.buckets : [];
    const items = Array.isArray(ring.items) ? ring.items : [];
    if (buckets.length < 2) errs.push(`${prefix}_bucket_needs_2_buckets`);
    if (items.length < 3 || items.some((it) => !it?.text || !buckets.includes(it.bucket))) {
      errs.push(`${prefix}_bucket_invalid_items`);
    }
  } else if (type === 'audio_ipa_hoop') {
    const opts = Array.isArray(ring.options) ? ring.options : [];
    if (!String(ring.utterance || '').trim() || !String(ring.ipa || '').trim()) {
      errs.push(`${prefix}_audio_needs_utterance_and_ipa`);
    }
    if (opts.length < 2 || typeof ring.correctIndex !== 'number' || ring.correctIndex < 0 || ring.correctIndex >= opts.length) {
      errs.push(`${prefix}_audio_invalid_options`);
    }
  } else if (type === 'timed_speed_round') {
    const rounds = Array.isArray(ring.rounds) ? ring.rounds : [];
    if (rounds.length < 3 || rounds.some((r) => !r?.q || !Array.isArray(r.choices) || r.choices.length < 2 || typeof r.answerIdx !== 'number')) {
      errs.push(`${prefix}_speed_invalid_rounds`);
    }
  } else if (type === 'branching_dialogue') {
    const turns = Array.isArray(ring.turns) ? ring.turns : [];
    if (turns.length < 2 || turns.some((t) => !t?.line || !Array.isArray(t.choices) || t.choices.length < 2 || !t.choices.some((c) => c.best === true))) {
      errs.push(`${prefix}_dialogue_invalid_turns`);
    }
  }
  return errs;
}

export function validateSourcesAndFactChecks(item) {
  const errors = [];
  const sources = Array.isArray(item.sources) ? item.sources : [];
  if (sources.length < 2) {
    errors.push(`too_few_primary_sources:${sources.length}<2`);
  }
  const sourceIds = new Set();
  let nonWikiCount = 0;
  for (const s of sources) {
    const id = String(s?.id || '').trim();
    const title = String(s?.title || '').trim();
    const publisher = String(s?.publisher || '').trim();
    const url = String(s?.url || '').trim();
    if (!id || !title || !publisher || !/^https:\/\/[^\s/$.?#].[^\s]*$/i.test(url)) {
      errors.push(`invalid_source_entry:${id || 'unnamed'}`);
      continue;
    }
    let host = '';
    try { host = new URL(url).hostname.toLowerCase(); } catch { errors.push(`malformed_source_url:${id}`); continue; }
    if (/(?:^|\.)languageticket\.(?:com|app|org)$/i.test(host) || /(?:^|\.)(?:example\.com|localhost)$/i.test(host)) {
      errors.push(`self_or_mock_source_forbidden:${host}`);
      continue;
    }
    if (!/wikipedia\.org$/i.test(host)) nonWikiCount++;
    sourceIds.add(id);
  }
  if (sources.length >= 2 && nonWikiCount < 1) {
    errors.push('sources_require_non_wikipedia_primary_authority');
  }

  const factChecks = Array.isArray(item.factChecks) ? item.factChecks : [];
  if (factChecks.length < 2) {
    errors.push(`too_few_fact_checks:${factChecks.length}<2`);
  }
  for (const fc of factChecks) {
    const claim = String(fc?.claim || '').trim();
    const sid = String(fc?.sourceId || '').trim();
    const vAt = String(fc?.verifiedAt || '').trim();
    if (claim.length < 15) errors.push('fact_check_claim_too_short');
    if (!sid || !sourceIds.has(sid)) errors.push(`fact_check_unknown_sourceId:${sid || 'missing'}`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(vAt)) errors.push('fact_check_invalid_verifiedAt');
  }

  const ig = item.informationGain;
  if (!ig || typeof ig !== 'object' || String(ig.title || '').trim().length < 8 || stripToText(ig.summaryHtml || ig.summary || '').length < 25) {
    errors.push('missing_information_gain_addition');
  }

  const rings = Array.isArray(item.interactiveRings) ? item.interactiveRings : [];
  if (rings.length < 3) {
    errors.push(`too_few_interactive_rings:${rings.length}<3`);
  } else {
    rings.forEach((r, idx) => {
      errors.push(...validateInteractiveRing(r, idx));
    });
  }

  const cs = item.cheatSheet;
  if (!cs || typeof cs !== 'object' || !String(cs.title || '').trim() || !Array.isArray(cs.bullets) || cs.bullets.length < 3) {
    errors.push('missing_unlockable_cheat_sheet');
  }

  return errors;
}

export function validateArticleItem(item, context = {}) {
  const errors = [];
  const warnings = [];
  if (!item || typeof item !== 'object') {
    return { ok: false, errors: ['invalid_json_object'], warnings, stats: {} };
  }

  const lang = SUPPORTED_GATE_LANGS.has(item.lang) ? item.lang : '';
  if (!lang) errors.push('invalid_lang');

  const slug = String(item.slug || '').trim();
  if (!/^[a-z0-9][a-z0-9-]{4,95}$/.test(slug)) {
    errors.push('invalid_slug_format');
  }

  const title = String(item.title || '').trim();
  const minTitle = ['zh-CN', 'ja', 'ko'].includes(lang) ? 10 : 18;
  if (title.length < minTitle || title.length > 95) {
    errors.push(`title_length_out_of_range:${title.length}`);
  }

  const desc = String(item.metaDescription || '').trim();
  const minDesc = ['zh-CN', 'ja', 'ko'].includes(lang) ? 35 : 70;
  if (desc.length < minDesc || desc.length > 175) {
    errors.push(`meta_description_length_out_of_range:${desc.length}`);
  }

  if (!String(item.eyebrow || '').trim()) errors.push('missing_eyebrow');
  if (!String(item.deck || '').trim()) errors.push('missing_deck');

  const bodyHtml = String(item.bodyHtml || '');
  const bodyText = stripToText(bodyHtml);
  const wordCount = countWords(bodyText);
  const isCjk = ['zh-CN', 'ja', 'ko'].includes(lang);
  const minWords = isCjk ? 220 : (lang === 'ar' ? 700 : 850);
  if (wordCount < minWords && (!isCjk || bodyText.length < 900)) {
    errors.push(`insufficient_words:${wordCount}<${minWords}`);
  }

  const h2Count = (bodyHtml.match(/<h2\b/gi) || []).length;
  if (h2Count < 4) errors.push(`too_few_h2_headings:${h2Count}<4`);
  const hasTableOrList = /<(?:table|ul|ol)\b/i.test(bodyHtml);
  if (!hasTableOrList) errors.push('missing_table_or_checklist');

  if (lang === 'ar') {
    const arChars = (bodyText.match(/[\u0600-\u06FF]/g) || []).length;
    if (arChars < Math.max(700, bodyText.length * 0.42)) {
      errors.push('insufficient_arabic_script');
    }
  }

  const hrefs = [...bodyHtml.matchAll(/href=["']([^"'#]+)(?:#[^"']*)?["']/gi)].map((m) => m[1].trim());
  const internalLinks = hrefs.filter((h) =>
    /^\/(?:[a-z]{2}(?:-[A-Z]{2})?\/)?(?:articles|for|compare)\b/i.test(h)
    || h === '/ar/'
    || /^https:\/\/www\.languageticket\.org\//i.test(h)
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
    /^https:\/\/languageticket\.app\/(?:[a-z]{2}(?:-[A-Z]{2})?\/)?(?:#\/)?(?:placement|bookings|register\/[a-z]+)\b/i.test(h)
    || /^https:\/\/www\.teacher\.languageticket\.com\//i.test(h)
  );
  if (!hasConversionLink) {
    errors.push('missing_conversion_link');
  }

  const faqs = Array.isArray(item.faqEntities) ? item.faqEntities : [];
  if (faqs.length < 3) {
    errors.push(`too_few_faqs:${faqs.length}<3`);
  } else {
    const minAns = isCjk ? 16 : 30;
    for (const q of faqs) {
      if (!q?.name || String(q.name).trim().length < 6 || !q?.answer || String(q.answer).trim().length < minAns) {
        errors.push('invalid_faq_entry');
        break;
      }
    }
  }

  const socialBlurb = String(item.socialBlurb || '').trim();
  if (socialBlurb.length < 24 || socialBlurb.length > 280) {
    errors.push(`social_blurb_length:${socialBlurb.length}`);
  }
  if (hasPriceInSocial(socialBlurb)) {
    errors.push('price_forbidden_in_social_blurb');
  }

  // Fact-Check, Primary Sources, Information Gain & 3-Ring Interactive Checks
  if (context.requireInteractiveV3 !== false) {
    errors.push(...validateSourcesAndFactChecks(item));
  }

  const fullBlob = `${title}\n${desc}\n${item.deck || ''}\n${bodyHtml}\n${JSON.stringify(faqs)}\n${socialBlurb}\n${JSON.stringify(item.interactiveRings || [])}`;
  if (BANNED_RE.test(fullBlob)) errors.push('banned_term_detected');
  if (MOJIBAKE_RE.test(fullBlob)) errors.push('mojibake_detected');
  if (PLACEHOLDER_RE.test(fullBlob) || PLACEHOLDER_CASE_RE.test(fullBlob)) errors.push('placeholder_or_stale_domain');
  const claimMatch = fullBlob.match(UNVERIFIED_CLAIM_RE);
  if (claimMatch) {
    errors.push(`unverified_numeric_claim:${claimMatch[0].slice(0, 50)}`);
  }

  const corpus = context.corpus || null;
  if (corpus && !context.allowExistingSlug) {
    const slugSet = corpus.slugsByLang?.get(lang);
    const titleSet = corpus.titlesByLang?.get(lang);
    const descSet = corpus.descsByLang?.get(lang);
    if (slugSet?.has(slug)) errors.push('slug_already_exists');
    if (titleSet?.has(title.toLowerCase())) errors.push('duplicate_title_existing');
    if (descSet?.has(desc.toLowerCase())) errors.push('duplicate_description_existing');
  }

  if (context.queueSlugs?.has(`${lang}:${slug}`)) errors.push('duplicate_slug_in_queue');
  if (context.queueTitles?.has(`${lang}:${title.toLowerCase()}`)) errors.push('duplicate_title_in_queue');
  if (context.queueDescs?.has(`${lang}:${desc.toLowerCase()}`)) errors.push('duplicate_description_in_queue');

  const myShingles = shingleSet(bodyText, 5);
  let maxSim = 0;
  let simPeer = '';
  const allPeers = [
    ...(Array.isArray(context.peerShingles) ? context.peerShingles : []),
    ...(!context.allowExistingSlug && corpus?.shinglesByLang?.get(lang) ? corpus.shinglesByLang.get(lang) : []),
  ];
  for (const peer of allPeers) {
    if (peer.lang !== lang || peer.slug === slug) continue;
    const sim = jaccardSimilarity(myShingles, peer.shingles);
    if (sim > maxSim) {
      maxSim = sim;
      simPeer = peer.slug;
    }
  }
  if (maxSim >= 0.20) {
    errors.push(`near_duplicate_body:${simPeer}:${maxSim.toFixed(3)}`);
  } else if (maxSim >= 0.15) {
    warnings.push(`moderate_similarity:${simPeer}:${maxSim.toFixed(3)}`);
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
      sourcesCount: Array.isArray(item.sources) ? item.sources.length : 0,
      ringsCount: Array.isArray(item.interactiveRings) ? item.interactiveRings.length : 0,
      maxPeerJaccard: Number(maxSim.toFixed(3)),
    },
    shingles: myShingles,
  };
}

function runCli() {
  const args = process.argv.slice(2);
  const dirArg = args.find((a) => a.startsWith('--dir='));
  const fileArg = args.find((a) => a.startsWith('--file='));
  const allowExisting = args.includes('--allow-existing');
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
    const items = Array.isArray(item) ? item : [item];
    for (const sub of items) {
      const res = validateArticleItem(sub, { corpus, queueSlugs, queueTitles, queueDescs, peerShingles, allowExistingSlug: allowExisting });
      if (res.ok) {
        passed++;
        console.log(`PASS ${path.basename(fp)}:${sub.slug} [${res.stats.lang}] ${res.stats.wordCount}w src=${res.stats.sourcesCount} rings=${res.stats.ringsCount} maxSim=${res.stats.maxPeerJaccard}`);
      } else {
        failed++;
        console.error(`FAIL ${path.basename(fp)}:${sub?.slug || '?'}: ${res.errors.join(', ')}`);
      }
      const keyLang = sub.lang || 'en';
      if (sub.slug) queueSlugs.add(`${keyLang}:${String(sub.slug).trim()}`);
      if (sub.title) queueTitles.add(`${keyLang}:${String(sub.title).trim().toLowerCase()}`);
      if (sub.metaDescription) queueDescs.add(`${keyLang}:${String(sub.metaDescription).trim().toLowerCase()}`);
      if (res.shingles?.size) peerShingles.push({ lang: keyLang, slug: sub.slug, shingles: res.shingles });
    }
  }

  console.log(`\n[seo-quality-gate] Summary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) runCli();
