#!/usr/bin/env node
/**
 * Cross-Domain Technical SEO, Feed, Sitemap & Drip Health Validator
 * Covers: www.languageticket.com, learn.languageticket.com, www.teacher.languageticket.com,
 *         parent.languageticket.com, languageticket.app, and lt-seo-drip-cron /status.
 * Uses pure Node 20 fetch() (zero curl.exe TLS issues on Windows).
 *
 * Usage:
 *   node scripts/seo-health-check.mjs
 *   node scripts/seo-health-check.mjs --sync-remote
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const INDEXNOW_KEY = 'lt2026indexnow8f4c1a9e7b2d503a';

function loadDevVars() {
  const out = { ...process.env };
  const dv = path.join(ROOT, '.dev.vars');
  if (!fs.existsSync(dv)) return out;
  for (const line of fs.readFileSync(dv, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !out[m[1]]) out[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
  }
  return out;
}

async function fetchUrl(url, method = 'GET', attempt = 0) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(url, {
      method,
      redirect: 'follow',
      signal: ctrl.signal,
      headers: { 'User-Agent': 'LanguageTicket-SEO-HealthCheck/2.0' },
    });
    const text = method === 'HEAD' ? '' : await res.text();
    return { ok: res.ok, status: res.status, url: res.url, text };
  } catch (e) {
    if (attempt < 2) {
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      return fetchUrl(url, method, attempt + 1);
    }
    return { ok: false, status: 0, url, text: '', error: String(e?.message || e) };
  } finally {
    clearTimeout(timer);
  }
}

async function syncRemotePublishLog(env) {
  const token = env.GITHUB_TOKEN;
  if (!token) return { synced: false, reason: 'missing_github_token' };
  const res = await fetch('https://api.github.com/repos/Languageticket/learn/contents/reports/seo-publish-log.json?ref=main', {
    headers: {
      Authorization: `Bearer ${token}`,
      'User-Agent': 'lt-seo-health-check',
      Accept: 'application/vnd.github+json',
    },
  });
  if (!res.ok) return { synced: false, status: res.status };
  const json = await res.json();
  const text = Buffer.from(String(json.content || '').replace(/\s+/g, ''), 'base64').toString('utf8');
  const outPath = path.join(ROOT, 'reports', 'seo-publish-log.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, text, 'utf8');
  let movedQueueFiles = 0;
  try {
    const parsed = JSON.parse(text);
    const pubSlugs = new Set((parsed.entries || []).map((e) => String(e?.slug || '')).filter(Boolean));
    const qDir = path.join(ROOT, 'apps', 'learn', 'content-queue');
    const pubDir = path.join(qDir, 'published');
    if (fs.existsSync(qDir) && pubSlugs.size) {
      fs.mkdirSync(pubDir, { recursive: true });
      for (const f of fs.readdirSync(qDir)) {
        if (!f.endsWith('.json')) continue;
        const raw = JSON.parse(fs.readFileSync(path.join(qDir, f), 'utf8'));
        if (raw?.slug && pubSlugs.has(raw.slug)) {
          fs.renameSync(path.join(qDir, f), path.join(pubDir, f));
          movedQueueFiles++;
        }
      }
    }
  } catch {}
  return { synced: true, bytes: Buffer.byteLength(text, 'utf8'), movedQueueFiles };
}

async function main() {
  const env = loadDevVars();
  const syncRemote = process.argv.includes('--sync-remote');
  const failures = [];
  const warnings = [];
  const passed = [];

  if (syncRemote) {
    const syncRes = await syncRemotePublishLog(env);
    console.log('[seo-health] remote log sync:', syncRes);
  }

  // 1. Core endpoints across all 5 domains
  const endpoints = [
    'https://www.languageticket.com/robots.txt',
    'https://www.languageticket.com/sitemap_index.xml',
    'https://www.languageticket.com/sitemap.xml',
    'https://www.languageticket.com/sitemap-main.xml',
    'https://www.languageticket.com/sitemap-courses.xml',
    'https://www.languageticket.com/sitemap-images.xml',
    'https://www.languageticket.com/research/sitemap.xml',
    'https://www.languageticket.com/rss.xml',
    'https://www.languageticket.com/llms.txt',
    'https://www.languageticket.com/llms-full.txt',
    `https://www.languageticket.com/${INDEXNOW_KEY}.txt`,

    'https://www.languageticket.org/robots.txt',
    'https://www.languageticket.org/sitemap.xml',
    'https://www.languageticket.org/sitemap-hubs.xml',
    'https://www.languageticket.org/sitemap-en.xml',
    'https://www.languageticket.org/sitemap-ar.xml',
    'https://www.languageticket.org/rss.xml',
    'https://www.languageticket.org/ar/rss.xml',
    'https://www.languageticket.org/llms.txt',
    'https://www.languageticket.org/llms-full.txt',
    'https://www.languageticket.org/data/articles-index-en.json',
    `https://www.languageticket.org/${INDEXNOW_KEY}.txt`,

    'https://www.teacher.languageticket.com/robots.txt',
    'https://www.teacher.languageticket.com/sitemap.xml',
    'https://www.teacher.languageticket.com/llms.txt',
    `https://www.teacher.languageticket.com/${INDEXNOW_KEY}.txt`,

    'https://parent.languageticket.com/robots.txt',
    'https://parent.languageticket.com/sitemap.xml',
    'https://parent.languageticket.com/llms.txt',
    `https://parent.languageticket.com/${INDEXNOW_KEY}.txt`,

    'https://languageticket.app/robots.txt',
    'https://languageticket.app/sitemap.xml',
    'https://languageticket.app/llms.txt',
    'https://languageticket.app/llms-full.txt',
    'https://languageticket.app/openapi-tools.json',
    'https://languageticket.app/.well-known/ai-plugin.json',
    'https://languageticket.app/catalog.csv?currency=USD',
    'https://languageticket.app/catalog.csv?currency=EGP',
    `https://languageticket.app/${INDEXNOW_KEY}.txt`,
  ];

  const results = await Promise.all(endpoints.map(async (u) => ({ target: u, ...(await fetchUrl(u)) })));
  const byUrl = new Map(results.map((r) => [r.target, r]));

  for (const r of results) {
    if (!r.ok || r.status !== 200) {
      failures.push(`HTTP_${r.status} on ${r.target}${r.error ? ` (${r.error})` : ''}`);
    } else {
      passed.push(r.target);
    }
  }

  // 2. Validate Sitemap Index hygiene (no noindex legal URLs!)
  for (const idxUrl of ['https://www.languageticket.com/sitemap_index.xml', 'https://www.languageticket.com/sitemap.xml']) {
    const r = byUrl.get(idxUrl);
    if (r?.ok) {
      if (r.text.includes('sitemap-legal.xml')) failures.push(`noindex_sitemap_leak: ${idxUrl} references sitemap-legal.xml`);
      if (!r.text.includes('sitemap-main.xml')) failures.push(`missing_sitemap_main: ${idxUrl}`);
    }
  }
  const mktMain = byUrl.get('https://www.languageticket.com/sitemap-main.xml');
  if (mktMain?.ok) {
    for (const legal of ['/privacy/', '/terms/', '/refund/', '/cookies/', '/teach/', '/zh/']) {
      if (mktMain.text.includes(`https://www.languageticket.com${legal}<`)) {
        failures.push(`forbidden_url_in_sitemap_main: ${legal}`);
      }
    }
  }
  const mktRobots = byUrl.get('https://www.languageticket.com/robots.txt');
  if (mktRobots?.ok && !mktRobots.text.includes('https://www.languageticket.com/sitemap_index.xml')) {
    failures.push('www_robots_missing_sitemap_index');
  }

  // 3. Validate Canonical, Robots & Cross-Domain HTML parity on live key pages
  const pageChecks = [
    { url: 'https://www.languageticket.com/why-languageticket/', expectedCanon: 'https://www.languageticket.com/why-languageticket/', mustNotContain: 'hreflang="fr" href="https://languageticket.app' },
    { url: 'https://www.languageticket.com/research/cefr-english-levels-explained/', expectedCanon: 'https://www.languageticket.com/research/cefr-english-levels-explained/' },
    { url: 'https://www.languageticket.com/research/raising-bilingual-children-guide/', expectedCanon: 'https://www.languageticket.com/research/raising-bilingual-children-guide/' },
    { url: 'https://www.languageticket.com/research/why-1-on-1-native-lessons-beat-apps/', expectedCanon: 'https://www.languageticket.com/research/why-1-on-1-native-lessons-beat-apps/' },
    { url: 'https://www.languageticket.com/organizations/', expectedCanon: 'https://www.languageticket.com/organizations/', requireRobots: true, requireLd: true },
    { url: 'https://www.languageticket.com/explore/', expectedCanon: 'https://www.languageticket.com/explore/', requireRobots: true, requireLd: true },
    { url: 'https://www.languageticket.com/press/', expectedCanon: 'https://www.languageticket.com/press/', requireRobots: true, requireLd: true },
    { url: 'https://www.languageticket.com/customersupport/', expectedCanon: 'https://www.languageticket.com/customersupport/', requireRobots: true, requireLd: true },
    { url: 'https://parent.languageticket.com/', expectedCanon: 'https://parent.languageticket.com/', requireRobots: true, requireLd: true },
    { url: 'https://www.teacher.languageticket.com/', expectedCanon: 'https://www.teacher.languageticket.com/', requireRobots: true, requireLd: true },
    { url: 'https://www.languageticket.org/', expectedCanon: 'https://www.languageticket.org/', requireRobots: true, requireLd: true },
    { url: 'https://www.languageticket.org/for/students/', expectedCanon: 'https://www.languageticket.org/for/students/', requireRobots: true, requireLd: true },
    { url: 'https://www.languageticket.org/ar/', expectedCanon: 'https://www.languageticket.org/ar/', requireRobots: true, requireLd: true },
    { url: 'https://languageticket.app/why-languageticket', expectedCanon: 'https://languageticket.app/why-languageticket', requireRobots: true, requireLd: true },
  ];

  const htmlResults = await Promise.all(pageChecks.map(async (c) => ({ cfg: c, res: await fetchUrl(c.url) })));
  for (const { cfg, res } of htmlResults) {
    if (!res.ok) {
      failures.push(`PAGE_HTTP_${res.status} on ${cfg.url}`);
      continue;
    }
    const canon = res.text.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i)?.[1] || null;
    if (canon !== cfg.expectedCanon) {
      failures.push(`CANONICAL_MISMATCH on ${cfg.url}: got=${canon}, want=${cfg.expectedCanon}`);
    }
    if (cfg.requireRobots && !/<meta[^>]+name=["']robots["'][^>]+index/i.test(res.text)) {
      failures.push(`MISSING_INDEX_ROBOTS on ${cfg.url}`);
    }
    if (cfg.requireLd && !/application\/ld\+json/i.test(res.text)) {
      failures.push(`MISSING_JSONLD on ${cfg.url}`);
    }
    if (cfg.mustNotContain && res.text.includes(cfg.mustNotContain)) {
      failures.push(`CROSS_DOMAIN_LEAK on ${cfg.url}`);
    }
  }

  // 4. Drip Worker /status health & freshness
  let dripStatus = null;
  if (env.SEO_DRIP_WORKER_URL) {
    const st = await fetchUrl(`${env.SEO_DRIP_WORKER_URL.replace(/\/$/, '')}/status`);
    if (!st.ok) {
      failures.push(`DRIP_STATUS_HTTP_${st.status} on ${env.SEO_DRIP_WORKER_URL}`);
    } else {
      try {
        dripStatus = JSON.parse(st.text);
        if (!dripStatus.enabled) warnings.push('drip_worker_disabled');
        if (typeof dripStatus.remainingQueue === 'number' && dripStatus.remainingQueue < 10) {
          warnings.push(`drip_queue_low:${dripStatus.remainingQueue}`);
        }
        if (dripStatus.lastPublished?.date) {
          const ageHours = (Date.now() - new Date(`${dripStatus.lastPublished.date}T07:00:00Z`).getTime()) / 3600000;
          if (ageHours > 48) warnings.push(`drip_last_publish_stale:${dripStatus.lastPublished.date}`);
        }
      } catch {
        failures.push('DRIP_STATUS_INVALID_JSON');
      }
    }
  }

  const report = {
    ok: failures.length === 0,
    checkedAt: new Date().toISOString(),
    endpointPassedCount: passed.length,
    pageChecksCount: pageChecks.length,
    dripStatus,
    warnings,
    failures,
  };
  console.log(JSON.stringify(report, null, 2));
  if (!report.ok) process.exit(1);
}

main().catch((err) => {
  console.error('[seo-health] Fatal:', err);
  process.exit(1);
});
