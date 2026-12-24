#!/usr/bin/env node
/**
 * Fact-Checked 7-Day Interactive Queue Planner & Verified PR Pusher for www.languageticket.org.
 *
 * Anti-Scaled-Content-Abuse Design:
 *   - NEVER auto-spins template or mad-libs prose!
 *   - Audits local + remote `Languageticket/learn/content-queue/` balance against `--min-queue=14` (7 days @ 2 URLs/day).
 *   - Validates every local queue JSON via `validateArticleItem` (`seo-quality-gate.mjs`) AND
 *     live HTTP primary-source verification (`verifySourcesForItems` in `verify-article-sources.mjs`).
 *   - Emits next-week structured research briefs (`reports/next-blog-research-briefs.json`) mapped to the
 *     7-Day Weekly Interactive Format Schedule (`WEEKLY_INTERACTIVE_SCHEDULE`) + staggered 12-locale rotation
 *     whenever queue balance drops below `--min-queue`.
 *   - When `--push-pr` (and optional `--merge`) is passed, syncs ONLY verified local queue JSONs that are not yet
 *     present in `Languageticket/learn/content-queue/` via a clean GitHub PR.
 *
 * Usage:
 *   node scripts/learn-queue-replenish.mjs --min-queue=14
 *   node scripts/learn-queue-replenish.mjs --min-queue=14 --verify-live
 *   node scripts/learn-queue-replenish.mjs --min-queue=14 --verify-live --push-pr --merge
 */
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LEARN_ORIGIN,
  NON_EN_LANGS,
  WEEKLY_INTERACTIVE_SCHEDULE,
} from './learn-taxonomy.mjs';
import {
  validateArticleItem,
  loadExistingCorpus,
  resolveLearnPaths,
  shingleSet,
  jaccardSimilarity,
  stripToText,
} from './seo-quality-gate.mjs';
import { verifySourcesForItems } from './verify-article-sources.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LEARN_OWNER = 'Languageticket';
const LEARN_REPO = 'learn';
const BRIEFS_OUT = path.join(ROOT, 'reports', 'next-blog-research-briefs.json');

const CURATED_RESEARCH_TOPICS = [
  { slug: 'english-connected-speech-linking-and-assimilation-lab', persona: 'students', track: 'speaking-pronunciation', dayIndex: 0, focus: 'Connected speech linking (/r/, /w/, /j/ glides) and listener comprehension in live calls' },
  { slug: 'writing-and-presenting-quarterly-okrs-in-executive-english', persona: 'students', track: 'business-career', dayIndex: 1, focus: 'Concise metric-first OKR updates and defending scope trade-offs in live meetings' },
  { slug: 'ielts-speaking-lexical-resource-collocations-vs-memorized-idioms', persona: 'students', track: 'ielts-exams', dayIndex: 2, focus: 'Why examiner rubrics penalize forced idioms and reward topic-accurate collocations' },
  { slug: 'ages-9-to-12-transitioning-from-phonics-to-academic-paragraph-speech', persona: 'parents', track: 'teens-11-15', dayIndex: 3, focus: 'Scaffolding cause-and-effect spoken explanations for upper-primary bilingual children' },
  { slug: 'handling-technical-incident-bridges-and-client-escalations-in-english', persona: 'organizations', track: 'team-programs', dayIndex: 4, focus: 'Calm status cadence, severity framing, and stakeholder reassurance under outage pressure' },
  { slug: 'solo-private-lessons-vs-peer-duo-trio-pods-retention-and-cost-math', persona: 'compare', track: 'formats-pricing', dayIndex: 5, focus: 'Comparing speaking-minute density, peer listening benefit, and annual credit efficiency' },
  { slug: 'corrective-feedback-timing-immediate-recasts-vs-delayed-error-boards', persona: 'teachers', track: 'lesson-craft', dayIndex: 6, focus: 'When to interrupt phonological fossilization vs hold fluency recasts for minute 50' },
  { slug: 'english-intonation-patterns-falling-certainty-vs-rising-politeness', persona: 'students', track: 'speaking-pronunciation', dayIndex: 0, focus: 'Pitch contour contrasts that prevent unintended bluntness in remote cross-cultural work' },
  { slug: 'job-interview-star-stories-in-english-for-product-and-engineering-roles', persona: 'students', track: 'business-career', dayIndex: 1, focus: 'Structuring 90-second STAR impact narratives without rambling technical digressions' },
  { slug: 'toefl-and-ielts-integrated-speaking-note-taking-symbols-under-time-limits', persona: 'students', track: 'ielts-exams', dayIndex: 2, focus: '15-second shorthand layout for two-speaker campus and academic synthesis prompts' },
  { slug: 'sibling-duo-classes-pairing-close-age-children-under-one-family-wallet', persona: 'parents', track: 'kids-6-10', dayIndex: 3, focus: 'When sibling CEFR proximity accelerates home practice vs when 1-on-1 separation works better' },
  { slug: 'onboarding-multinational-customer-support-teams-to-b2-spoken-english', persona: 'organizations', track: 'team-programs', dayIndex: 4, focus: 'De-escalation phrasing, CSV cohort diagnostics, and QA rubric calibration for support leads' },
  { slug: 'true-cost-of-expired-monthly-language-subscriptions-vs-365-day-credits', persona: 'compare', track: 'formats-pricing', dayIndex: 5, focus: 'Utilization math across holidays, exam seasons, and business travel weeks' },
  { slug: 'using-concept-checking-questions-instead-of-do-you-understand', persona: 'teachers', track: 'lesson-craft', dayIndex: 6, focus: 'Designing binary and contrast CCQs inside 20-slide CEFR A2–B2 live Google Meet lessons' },
];

function getArg(name, defVal = null) {
  const pref = `--${name}=`;
  const hit = process.argv.find((a) => a.startsWith(pref));
  return hit ? hit.slice(pref.length) : defVal;
}

function loadEnvToken() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN.trim();
  const dv = path.join(ROOT, '.dev.vars');
  if (!fs.existsSync(dv)) return '';
  const m = fs.readFileSync(dv, 'utf8').match(/^GITHUB_TOKEN=(.+)$/m);
  return m ? m[1].trim().replace(/^["']|["']$/g, '') : '';
}

async function ghJson(token, method, apiPath, body) {
  return new Promise((resolve, reject) => {
    const payload = body !== undefined ? JSON.stringify(body) : null;
    const req = https.request(
      {
        hostname: 'api.github.com',
        family: 4,
        path: apiPath,
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          'User-Agent': 'lt-learn-queue-planner-v3',
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c) => { data += c; });
        res.on('end', () => {
          let parsed = {};
          try { parsed = data ? JSON.parse(data) : {}; } catch { parsed = {}; }
          if (res.statusCode >= 400) {
            reject(new Error(`GitHub ${method} ${apiPath} -> ${res.statusCode}: ${JSON.stringify(parsed)}`));
            return;
          }
          resolve(parsed);
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function main() {
  const pushPr = process.argv.includes('--push-pr');
  const mergePr = process.argv.includes('--merge');
  const verifyLive = process.argv.includes('--verify-live') || pushPr;
  const checkRemote = process.argv.includes('--remote') || pushPr;
  const minQueue = Math.max(2, Number(getArg('min-queue', 14)));
  const planCount = Math.max(2, Math.min(14, Number(getArg('batch-size', 14))));

  const { publicDir, queueDir } = resolveLearnPaths();
  const corpus = loadExistingCorpus(publicDir);

  const localFiles = fs.existsSync(queueDir)
    ? fs.readdirSync(queueDir).filter((f) => f.endsWith('.json') && fs.statSync(path.join(queueDir, f)).isFile()).sort()
    : [];

  const queueSlugs = new Set();
  const queueTitles = new Set();
  const queueDescs = new Set();
  const queueShingles = [];
  const validItems = [];
  const invalidItems = [];

  for (const file of localFiles) {
    const fp = path.join(queueDir, file);
    let item;
    try {
      item = JSON.parse(fs.readFileSync(fp, 'utf8'));
    } catch (e) {
      invalidItems.push({ file, errors: [`invalid_json:${e.message}`] });
      continue;
    }
    const res = validateArticleItem(item, { corpus, queueSlugs, queueTitles, queueDescs });
    const sh = shingleSet(stripToText(item.bodyHtml || ''), 5);
    for (const prev of queueShingles) {
      if (prev.lang === item.lang) {
        const sim = jaccardSimilarity(sh, prev.shingles);
        if (sim >= 0.20) res.errors.push(`high_queue_similarity:${prev.file}:${sim.toFixed(3)}`);
      }
    }
    if (res.errors.length) {
      invalidItems.push({ file, slug: item.slug, errors: res.errors });
    } else {
      queueSlugs.add(`${item.lang}:${item.slug}`);
      queueTitles.add(`${item.lang}:${String(item.title || '').toLowerCase()}`);
      queueDescs.add(`${item.lang}:${String(item.metaDescription || '').toLowerCase()}`);
      queueShingles.push({ file, lang: item.lang, shingles: sh });
      validItems.push({ file, fullPath: fp, item });
    }
  }

  let liveSourceFailures = [];
  if (verifyLive && validItems.length) {
    const srcReport = await verifySourcesForItems(validItems.map((v) => ({ file: v.file, item: v.item })));
    if (!srcReport.ok) {
      liveSourceFailures = srcReport.failures;
    }
  }

  let remoteFiles = new Set();
  const token = loadEnvToken();
  if (checkRemote && token) {
    try {
      const rem = await ghJson(token, 'GET', `/repos/${LEARN_OWNER}/${LEARN_REPO}/contents/content-queue`);
      if (Array.isArray(rem)) {
        remoteFiles = new Set(rem.filter((x) => x.name.endsWith('.json')).map((x) => x.name));
      }
    } catch {}
  }

  // Generate structured research briefs whenever queue < minQueue (ZERO template-spun prose!)
  let plannedBriefs = [];
  if (validItems.length < minQueue) {
    const deficit = Math.min(planCount, minQueue - validItems.length);
    const usedEn = new Set([...(corpus.slugsByLang.get('en') || []), ...validItems.filter((v) => v.item.lang === 'en').map((v) => v.item.slug)]);
    const availTopics = CURATED_RESEARCH_TOPICS.filter((t) => !usedEn.has(t.slug));
    const enFlagships = [...(corpus.slugsByLang.get('en') || [])];
    let rotIdx = 0;
    for (let i = 0; i < deficit; i++) {
      if (i % 2 === 0 && availTopics.length) {
        const t = availTopics.shift();
        const fmt = WEEKLY_INTERACTIVE_SCHEDULE[t.dayIndex % WEEKLY_INTERACTIVE_SCHEDULE.length];
        plannedBriefs.push({
          slotType: 'english_flagship',
          lang: 'en',
          slug: t.slug,
          persona: t.persona,
          track: t.track,
          focus: t.focus,
          weeklyFormatKey: fmt.key,
          weeklyFormatLabel: fmt.label,
          requiredRings: fmt.defaultRings,
          requirements: [
            'Minimum 2 live-verified external primary sources (coe.int, cambridgeenglish.org, ielts.org, nichd.nih.gov, pubmed.ncbi.nlm.nih.gov,apa.org, etc.)',
            'Minimum 2 explicit factChecks with verifiedAt ISO date',
            'Original Information Gain box (unique calculation, rubric, or L1 contrast matrix)',
            '3 playable interactiveRings + unlockable Pocket Cheat-Sheet',
            'Pairwise 5-gram Jaccard similarity < 0.20 against all existing articles',
          ],
        });
      } else {
        const loc = NON_EN_LANGS[rotIdx % NON_EN_LANGS.length];
        rotIdx++;
        const missingPair = enFlagships.find((s) => !(corpus.slugsByLang.get(loc.code)?.has(s)) && !queueSlugs.has(`${loc.code}:${s}`));
        if (missingPair) {
          plannedBriefs.push({
            slotType: 'staggered_localized_edition',
            lang: loc.code,
            langName: loc.name,
            slug: missingPair,
            pairSlug: missingPair,
            requirements: [
              `Idiomatic native ${loc.name} prose + native L1-to-English phonological/syntactic transfer Information Gain box`,
              'Minimum 2 live-verified external primary sources + localized factChecks',
              `3 localized playable interactiveRings in ${loc.name} + localized Pocket Cheat-Sheet`,
            ],
          });
        }
      }
    }
    fs.mkdirSync(path.dirname(BRIEFS_OUT), { recursive: true });
    fs.writeFileSync(BRIEFS_OUT, JSON.stringify({ generatedAt: new Date().toISOString(), origin: LEARN_ORIGIN, deficit, briefs: plannedBriefs }, null, 2) + '\n', 'utf8');
  }

  let prResult = null;
  if (pushPr && token && invalidItems.length === 0 && liveSourceFailures.length === 0) {
    const unsynced = validItems.filter((v) => !remoteFiles.has(v.file));
    if (unsynced.length > 0) {
      const baseRef = await ghJson(token, 'GET', `/repos/${LEARN_OWNER}/${LEARN_REPO}/git/ref/heads/main`);
      const baseSha = baseRef.object.sha;
      const baseCommit = await ghJson(token, 'GET', `/repos/${LEARN_OWNER}/${LEARN_REPO}/git/commits/${baseSha}`);
      const tree = unsynced.map((u) => ({
        path: `content-queue/${u.file}`,
        mode: '100644',
        type: 'blob',
        content: fs.readFileSync(u.fullPath, 'utf8'),
      }));
      const newTree = await ghJson(token, 'POST', `/repos/${LEARN_OWNER}/${LEARN_REPO}/git/trees`, { base_tree: baseCommit.tree.sha, tree });
      const branch = `feat/verified-interactive-queue-${new Date().toISOString().slice(0, 10)}`;
      const commit = await ghJson(token, 'POST', `/repos/${LEARN_OWNER}/${LEARN_REPO}/git/commits`, {
        message: `feat(queue): add ${unsynced.length} primary-sourced 3-Ring interactive drip guide(s)`,
        tree: newTree.sha,
        parents: [baseSha],
      });
      try {
        await ghJson(token, 'POST', `/repos/${LEARN_OWNER}/${LEARN_REPO}/git/refs`, { ref: `refs/heads/${branch}`, sha: commit.sha });
      } catch {
        await ghJson(token, 'PATCH', `/repos/${LEARN_OWNER}/${LEARN_REPO}/git/refs/heads/${branch}`, { sha: commit.sha, force: true });
      }
      const pr = await ghJson(token, 'POST', `/repos/${LEARN_OWNER}/${LEARN_REPO}/pulls`, {
        title: `feat(queue): ${unsynced.length} fact-checked 3-Ring interactive guide(s) for www.languageticket.org`,
        head: branch,
        base: 'main',
        body: `Adds ${unsynced.length} primary-sourced, live-citation-verified 3-Ring interactive drip article(s) passing \`seo-quality-gate.mjs\` and \`verify-article-sources.mjs\`.`,
      });
      prResult = { prNumber: pr.number, prUrl: pr.html_url, syncedCount: unsynced.length };
      if (mergePr && pr.number) {
        await ghJson(token, 'PUT', `/repos/${LEARN_OWNER}/${LEARN_REPO}/pulls/${pr.number}/merge`, { merge_method: 'squash' });
        prResult.merged = true;
      }
    }
  }

  const report = {
    ok: invalidItems.length === 0 && liveSourceFailures.length === 0,
    origin: LEARN_ORIGIN,
    minQueueTarget: minQueue,
    validLocalQueueCount: validItems.length,
    remoteQueueCount: remoteFiles.size || undefined,
    invalidItems,
    liveSourceFailures,
    plannedResearchBriefsCount: plannedBriefs.length,
    briefsFile: plannedBriefs.length ? BRIEFS_OUT : null,
    prResult,
  };
  console.log(JSON.stringify(report, null, 2));
  if (!report.ok) process.exitCode = 1;
}

main().catch((err) => {
  console.error('[learn-queue-replenish] Fatal:', err);
  process.exit(1);
});
