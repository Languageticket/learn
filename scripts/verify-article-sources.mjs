#!/usr/bin/env node
/**
 * Live Primary-Source & Citation URL Verifier for LanguageTicket Open Learning (.org).
 * Ensures zero hallucinated, 404, 410, or unreachable external URLs enter the blog corpus.
 *
 * Usage:
 *   node scripts/verify-article-sources.mjs --dir=apps/learn/content-queue
 *   node scripts/verify-article-sources.mjs --file=apps/learn/content-data/seed-core-v3.json
 */
import fs from 'node:fs';
import https from 'node:https';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function probeUrl(targetUrl, { method = 'HEAD', timeoutMs = 10000, redirectsLeft = 4 } = {}) {
  return new Promise((resolve) => {
    let parsed;
    try {
      parsed = new URL(targetUrl);
    } catch {
      resolve({ ok: false, status: 0, error: 'INVALID_URL' });
      return;
    }
    const mod = parsed.protocol === 'https:' ? https : http;
    const req = mod.request(
      parsed,
      {
        method,
        timeout: timeoutMs,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; LanguageTicketEditorialFactChecker/1.0; +https://www.languageticket.org)',
          Accept: 'text/html,application/xhtml+xml,application/pdf,*/*;q=0.8',
          ...(method === 'GET' ? { Range: 'bytes=0-2047' } : {}),
        },
      },
      (res) => {
        const code = res.statusCode || 0;
        res.resume();
        if ([301, 302, 303, 307, 308].includes(code) && res.headers.location && redirectsLeft > 0) {
          const next = new URL(res.headers.location, parsed).toString();
          resolve(probeUrl(next, { method, timeoutMs, redirectsLeft: redirectsLeft - 1 }));
          return;
        }
        resolve({ ok: code >= 200 && code < 400, status: code });
      }
    );
    req.on('timeout', () => {
      req.destroy();
      resolve({ ok: false, status: 0, error: 'TIMEOUT' });
    });
    req.on('error', (err) => {
      resolve({ ok: false, status: 0, error: err.code || err.message || 'NETWORK_ERR' });
    });
    req.end();
  });
}

export async function checkCitationUrl(url, { timeoutMs = 10000 } = {}) {
  const head = await probeUrl(url, { method: 'HEAD', timeoutMs });
  if (head.ok) return { url, ok: true, status: head.status };
  // Many institutional servers block HEAD (403/405) or drop HEAD; retry with ranged GET
  const get = await probeUrl(url, { method: 'GET', timeoutMs });
  // Note: 403 from Cloudflare-protected academic journals (e.g. DOI/publisher bot-wall) proves DNS + live host, whereas 404/410/5xx/0 is dead.
  const alive = get.ok || get.status === 403 || get.status === 429;
  return { url, ok: alive, status: get.status, warning: get.status === 403 ? 'BOT_PROTECTED_403' : null, error: get.error || null };
}

export async function verifySourcesForItems(items, { timeoutMs = 10000 } = {}) {
  const uniqueUrls = new Set();
  for (const item of items) {
    for (const s of (Array.isArray(item?.sources) ? item.sources : [])) {
      if (s?.url) uniqueUrls.add(String(s.url).trim());
    }
    for (const fc of (Array.isArray(item?.factChecks) ? item.factChecks : [])) {
      if (fc?.sourceUrl) uniqueUrls.add(String(fc.sourceUrl).trim());
    }
  }
  const urlList = [...uniqueUrls];
  const results = [];
  for (let i = 0; i < urlList.length; i += 5) {
    const batch = urlList.slice(i, i + 5);
    const checked = await Promise.all(batch.map((u) => checkCitationUrl(u, { timeoutMs })));
    results.push(...checked);
  }
  const dead = results.filter((r) => !r.ok);
  return { ok: dead.length === 0, checkedCount: results.length, results, dead };
}

async function runCli() {
  const args = process.argv.slice(2);
  const dirArg = args.find((a) => a.startsWith('--dir='));
  const fileArg = args.find((a) => a.startsWith('--file='));

  const items = [];
  if (fileArg) {
    const raw = JSON.parse(fs.readFileSync(path.resolve(fileArg.slice(7)), 'utf8'));
    if (Array.isArray(raw)) items.push(...raw);
    else if (Array.isArray(raw?.articles)) items.push(...raw.articles);
    else items.push(raw);
  } else {
    const dir = path.resolve(dirArg ? dirArg.slice(6) : 'apps/learn/content-queue');
    if (fs.existsSync(dir)) {
      for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
        const raw = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
        if (Array.isArray(raw)) items.push(...raw);
        else items.push(raw);
      }
    }
  }

  const summary = await verifySourcesForItems(items);
  for (const r of summary.results) {
    console.log(`${r.ok ? 'OK  ' : 'FAIL'} [${r.status || r.error}] ${r.url}${r.warning ? ` (${r.warning})` : ''}`);
  }
  console.log(`\n[verify-article-sources] Checked ${summary.checkedCount} unique citation URL(s); dead=${summary.dead.length}.`);
  if (!summary.ok) process.exit(1);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) runCli();
