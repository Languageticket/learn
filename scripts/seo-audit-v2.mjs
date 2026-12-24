#!/usr/bin/env node
/**
 * Comprehensive Learn v2 Auditor (13 languages, sharded sitemaps, zero noindex,
 * zero English-body leak detection, base64 bloat, mojibake, banned terms & CF Pages file cap).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_LANGS, NON_EN_LANGS } from './learn-taxonomy.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LRN_PUB = path.join(ROOT, 'apps', 'learn', 'public');
const BANNED_RE = /\b(?:israel|israeli|tel\s*aviv|jerusalem|haifa|asia\/tel_aviv|\+972|972-)\b|إسرائيل|إسرائيلي|تل\s*أبيب|القدس\s*المحتلة/i;
const BANNED_CURRENCY_RE = /(?<![A-Za-z])(?:ILS|NIS)(?![A-Za-z])/;
const MOJIBAKE_RE = /(?:Ã©|Ã¨|Ãª|Ã¢|Ã§|Ã¶|Ã¼|Ã±|ÃŸ|â€œ|â€™|â€”|â€“|â†’|â„¢|Â·|Â©|ï¿½|Ø§Ù|Ù„Ø)/;
const EN_STOPWORDS = new Set(['the','and','that','with','for','from','your','this','which','their','about','would','could','should','when','have','into','more','than','without','between','every','because','where','while','through','across','these','those','learners','platform','lessons','english','practice','teachers','students']);

function stripProse(html) {
  const m = html.match(/<div class="prose">([\s\S]*?)<\/div>\s*<div class="lt-cta-box">/i)
    || html.match(/<div class="prose">([\s\S]*?)<\/div>\s*(?:<section class="lt-related|<\/article>)/i);
  const src = m ? m[1] : html;
  return src.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function englishLeakRatio(text) {
  const words = text.toLowerCase().replace(/[^\p{L}\s]+/gu, ' ').split(/\s+/).filter((w) => w.length >= 3);
  if (words.length < 30) return 0;
  let hits = 0;
  for (const w of words) if (EN_STOPWORDS.has(w)) hits++;
  return hits / words.length;
}

function shingleSet(text, k = 5) {
  const words = text.toLowerCase().replace(/[^\p{L}\p{N}\s]+/gu, ' ').split(/\s+/).filter(Boolean);
  const s = new Set();
  for (let i = 0; i <= words.length - k; i++) s.add(words.slice(i, i + k).join(' '));
  return s;
}

function countFilesRecursive(dir) {
  let cnt = 0, bytes = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const fp = path.join(dir, e.name);
    if (e.isDirectory()) {
      const sub = countFilesRecursive(fp);
      cnt += sub.cnt; bytes += sub.bytes;
    } else if (e.isFile()) {
      cnt++; bytes += fs.statSync(fp).size;
    }
  }
  return { cnt, bytes };
}

function main() {
  const { cnt: totalFiles, bytes: totalBytes } = countFilesRecursive(LRN_PUB);
  const homeBytes = fs.existsSync(path.join(LRN_PUB, 'index.html')) ? fs.statSync(path.join(LRN_PUB, 'index.html')).size : 0;

  let noindexCount = 0, bannedCount = 0, mojibakeCount = 0, base64BloatCount = 0, enLeakCount = 0, shortCount = 0, missingSourcesCount = 0, missingRingsCount = 0, staleLearnDomainCount = 0;
  const leakSamples = [];
  const countsByLang = {};
  const sitemapUrls = new Set();

  // Read sitemap index & all shards
  const smIdxPath = path.join(LRN_PUB, 'sitemap.xml');
  if (fs.existsSync(smIdxPath)) {
    const smIdx = fs.readFileSync(smIdxPath, 'utf8');
    const childLocs = [...smIdx.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
    for (const cl of childLocs) {
      const base = cl.split('/').pop();
      const fp = path.join(LRN_PUB, base);
      if (fs.existsSync(fp)) {
        const xml = fs.readFileSync(fp, 'utf8');
        for (const m of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) sitemapUrls.add(m[1]);
      } else {
        sitemapUrls.add(cl);
      }
    }
  }

  for (const lObj of ALL_LANGS) {
    const artDir = lObj.code === 'en' ? path.join(LRN_PUB, 'articles') : path.join(LRN_PUB, lObj.code, 'articles');
    let cnt = 0;
    if (!fs.existsSync(artDir)) { countsByLang[lObj.code] = 0; continue; }
    for (const d of fs.readdirSync(artDir, { withFileTypes: true })) {
      if (!d.isDirectory()) continue;
      const idx = path.join(artDir, d.name, 'index.html');
      if (!fs.existsSync(idx)) continue;
      cnt++;
      const html = fs.readFileSync(idx, 'utf8');
      if (/noindex/i.test(html)) noindexCount++;
      if (BANNED_RE.test(html) || BANNED_CURRENCY_RE.test(html.replace(/<script[\s\S]*?<\/script>/gi, ''))) bannedCount++;
      if (MOJIBAKE_RE.test(html)) mojibakeCount++;
      if (/data:image\/[^;]+;base64,[A-Za-z0-9+/=]{8000,}/i.test(html)) base64BloatCount++;
      if (!html.includes('id="lt-verified-sources"')) missingSourcesCount++;
      if ((html.match(/data-lt-ring-card=/g) || []).length < 3) missingRingsCount++;
      if (/https?:\/\/learn\.languageticket\.com\//i.test(html)) staleLearnDomainCount++;
      const prose = stripProse(html);
      const words = prose.split(/\s+/).filter(Boolean).length;
      const isCjk = ['zh-CN', 'ja', 'ko'].includes(lObj.code);
      if (!isCjk && words < 220) shortCount++;
      if (lObj.code !== 'en') {
        const ratio = englishLeakRatio(prose);
        if (ratio > 0.16) {
          enLeakCount++;
          if (leakSamples.length < 10) leakSamples.push(`${lObj.code}/${d.name} (${(ratio * 100).toFixed(1)}%)`);
        }
      }
    }
    countsByLang[lObj.code] = cnt;
  }

  const totalArticles = Object.values(countsByLang).reduce((a, b) => a + b, 0);
  const report = {
    totalFiles,
    cfPagesLimitOk: totalFiles < 19000,
    totalMB: Number((totalBytes / 1024 / 1024).toFixed(2)),
    homeHtmlKB: Number((homeBytes / 1024).toFixed(1)),
    sitemapUrlCount: sitemapUrls.size,
    totalArticles,
    countsByLang,
    defects: {
      noindexCount,
      bannedCount,
      mojibakeCount,
      base64BloatCount,
      enLeakCount,
      shortCount,
      missingSourcesCount,
      missingRingsCount,
      staleLearnDomainCount,
    },
    leakSamples,
  };
  console.log(JSON.stringify(report, null, 2));
  const hasErrors = !report.cfPagesLimitOk || noindexCount > 0 || bannedCount > 0 || mojibakeCount > 0 || base64BloatCount > 0 || enLeakCount > 0 || missingSourcesCount > 0 || missingRingsCount > 0 || staleLearnDomainCount > 0;
  if (hasErrors) process.exitCode = 1;
}

main();
