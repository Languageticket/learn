/**
 * Submits 100% of LanguageTicket sitemap & localized URLs across all 4 domains to
 * all active IndexNow engines (api.indexnow.org, Bing, Yandex, Naver, Seznam, Yep).
 *
 * Usage: node scripts/submit-indexnow.mjs
 */
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const KEY = 'lt2026indexnow8f4c1a9e7b2d503a';
const LANGS = ['en', 'ar', 'fr', 'de', 'es', 'it', 'pt', 'tr', 'ru', 'zh-CN', 'ja', 'ko', 'hi'];

// Single federated IndexNow endpoint per IndexNow spec (shares automatically across Bing/Yandex/Naver/Seznam/Yep)
const PRIMARY_INDEXNOW_HOST = 'api.indexnow.org';
const FALLBACK_INDEXNOW_HOST = 'www.bing.com';

function getText(url) {
  return new Promise((resolve) => {
    const req = https.get(url, { timeout: 10000 }, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => resolve({ status: res.statusCode, text: data }));
    });
    req.on('error', () => resolve({ status: 0, text: '' }));
    req.on('timeout', () => { req.destroy(); resolve({ status: 0, text: '' }); });
  });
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
        let data = '';
        res.on('data', (c) => { data += c; });
        res.on('end', () => resolve({ status: res.statusCode, body: data.slice(0, 200) }));
      }
    );
    req.on('timeout', () => { req.destroy(); resolve({ status: 0, error: 'timeout' }); });
    req.on('error', (err) => resolve({ status: 0, error: String(err?.message || err) }));
    req.write(body);
    req.end();
  });
}

function extractLocs(xml, prefix = '') {
  const out = [];
  for (const m of String(xml || '').matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
    const url = m[1].trim();
    if (!prefix || url.startsWith(prefix)) out.push(url);
  }
  return out;
}

function readSitemapLocs(filePath, prefix = '', visited = new Set()) {
  if (!fs.existsSync(filePath) || visited.has(filePath)) return [];
  visited.add(filePath);
  const xml = fs.readFileSync(filePath, 'utf8');
  if (/<sitemapindex\b/i.test(xml)) {
    const childUrls = extractLocs(xml);
    const baseDir = path.dirname(filePath);
    const out = [];
    for (const cu of childUrls) {
      const base = cu.split('/').pop();
      if (base && fs.existsSync(path.join(baseDir, base))) {
        out.push(...readSitemapLocs(path.join(baseDir, base), prefix, visited));
      }
    }
    return out;
  }
  return extractLocs(xml, prefix);
}

async function collectHostBatches() {
  const mktRoot = path.join(ROOT, 'apps', 'marketing', 'apps', 'marketing', 'public');
  const tchRoot = path.join(ROOT, 'apps', 'marketing', 'apps', 'teacher-recruitment');
  const lrnRoot = path.join(ROOT, 'apps', 'learn', 'public');

  // 1. Marketing (main + images + tools + localized + rss)
  const mktSet = new Set([
    ...readSitemapLocs(path.join(mktRoot, 'sitemap-main.xml'), 'https://www.languageticket.com'),
    ...readSitemapLocs(path.join(mktRoot, 'sitemap-images.xml'), 'https://www.languageticket.com'),
    'https://www.languageticket.com/tools/',
    'https://www.languageticket.com/free-visuals/',
    'https://www.languageticket.com/press/',
    'https://www.languageticket.com/why-languageticket/',
    'https://www.languageticket.com/courses/',
    'https://www.languageticket.com/methodology/',
    'https://www.languageticket.com/research/',
    'https://www.languageticket.com/organizations/',
    'https://www.languageticket.com/for-parents/',
    'https://www.languageticket.com/rss.xml',
    ...LANGS.filter((l) => l !== 'en').map((l) => `https://www.languageticket.com/${l}/`),
  ]);

  // 2. Platform app (live sitemap.xml + expanded localized fallback)
  const appSet = new Set();
  const liveAppMap = await getText('https://languageticket.app/sitemap.xml');
  for (const u of extractLocs(liveAppMap.text, 'https://languageticket.app')) {
    appSet.add(u);
  }
  const appRoutes = ['/', '/why-languageticket', '/login', '/register', '/register/student', '/register/parent', '/register/organization', '/register/affiliate', '/placement', '/faq', '/resources', '/terms', '/privacy', '/refund-policy'];
  for (const l of LANGS) {
    const pref = l === 'en' ? '' : `/${l}`;
    for (const r of appRoutes) appSet.add(`https://languageticket.app${pref}${r === '/' ? '/' : r}`);
  }

  // 3. Teacher careers
  const tchSet = new Set([
    ...readSitemapLocs(path.join(tchRoot, 'sitemap.xml'), 'https://www.teacher.languageticket.com'),
    'https://www.teacher.languageticket.com/',
    'https://www.teacher.languageticket.com/explore/',
    'https://www.teacher.languageticket.com/explore/curriculum/',
    'https://www.teacher.languageticket.com/explore/teaching-standards/',
    'https://www.teacher.languageticket.com/explore/learning-resources/',
    ...LANGS.filter((l) => l !== 'en').map((l) => `https://www.teacher.languageticket.com/${l}/`),
  ]);

  // 4. Open Learning hub (www.languageticket.org)
  const lrnSet = new Set([
    ...readSitemapLocs(path.join(lrnRoot, 'sitemap.xml'), 'https://www.languageticket.org'),
    'https://www.languageticket.org/',
    'https://www.languageticket.org/rss.xml',
    'https://www.languageticket.org/goggles/languageticket-english-v2.goggle',
    'https://www.languageticket.org/goggles/esl-teaching-v2.goggle',
  ]);

  // 5. Parent space
  const parSet = new Set([
    ...readSitemapLocs(path.join(mktRoot, 'parent', 'sitemap.xml'), 'https://parent.languageticket.com'),
    'https://parent.languageticket.com/',
  ]);

  return [
    { host: 'www.languageticket.com', urls: [...mktSet] },
    { host: 'languageticket.app', urls: [...appSet] },
    { host: 'www.teacher.languageticket.com', urls: [...tchSet] },
    { host: 'www.languageticket.org', urls: [...lrnSet] },
    { host: 'parent.languageticket.com', urls: [...parSet] },
  ];
}

async function main() {
  const batches = await collectHostBatches();
  const totalUrls = batches.reduce((acc, b) => acc + b.urls.length, 0);
  console.log(`[IndexNow] Prepared ${totalUrls} unique URLs across ${batches.length} domains.`);
  for (const b of batches) {
    for (let i = 0; i < b.urls.length; i += 500) {
      const slice = b.urls.slice(i, i + 500);
      const payload = {
        host: b.host,
        key: KEY,
        keyLocation: `https://${b.host}/${KEY}.txt`,
        urlList: slice,
      };
      const r1 = await postJson(PRIMARY_INDEXNOW_HOST, '/indexnow', payload);
      let summary = `${PRIMARY_INDEXNOW_HOST}:${r1.status || r1.error}`;
      if (!r1.status || r1.status < 200 || r1.status >= 300) {
        await new Promise((r) => setTimeout(r, 500));
        const r2 = await postJson(FALLBACK_INDEXNOW_HOST, '/indexnow', payload);
        summary += ` | fallback ${FALLBACK_INDEXNOW_HOST}:${r2.status || r2.error}`;
      }
      console.log(`[IndexNow] ${b.host} (${slice.length} URLs) -> ${summary}`);
      await new Promise((r) => setTimeout(r, 350));
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
